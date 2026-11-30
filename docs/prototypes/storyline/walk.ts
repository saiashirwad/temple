import { readdirSync } from 'node:fs';
import { EVENTS, GUARD_LINES, REST_TEXT, type StoryEvent } from '../../../src/content/narrative.ts';
import { TICK_SECONDS, hunting, type Command, type Fact, type Model } from '../../../src/sim/model.ts';
import type { Command as DepartureCommand } from '../../../src/sim/departure.ts';
import { compile } from './interpreter.ts';
import type { Storyline } from './format.ts';

export async function loadStories(): Promise<Storyline[]> {
  const directory = new URL('./content/', import.meta.url);
  const stories: Storyline[] = [];

  for (const file of readdirSync(directory).sort()) {
    if (!file.endsWith('.story.ts')) continue;
    const module: { default: Storyline[] } = await import(new URL(file, directory).href);
    stories.push(...module.default);
  }

  return stories;
}

const requests = {
  ask: 'journey.asked', torch: 'take.torch', note: 'take.note', equip: 'equip.requested', leave: 'leave.requested',
  talk: 'watcher.addressed', read: 'note.examined', sit: 'chair.examined', rest: 'rest.requested', down: 'player.down',
};

export function walkProgram(stories: Storyline[]) {
  const marks = Object.keys(EVENTS).map(name => 'encounter.' + name);
  const speakers = stories.flatMap(story => story.speaker ? [story.id] : []);
  const addresses = speakers.map(id => 'talk.' + id);
  const start = compile(stories, [...addresses, 'clock', 'watcher.window', ...Object.values(requests), ...marks]);

  return (report: Parameters<typeof start>[0], defer: (command: Command) => void) => {
    const run = start(report, defer);
    const ids = new Map(Object.entries(requests).map(([name, fact]) => [name, run.input(fact)]));
    const markIds = new Map(Object.keys(EVENTS).map((name, i) => [name, run.input(marks[i]!) ]));
    const speakerIds = new Map(speakers.map((id, i) => [id, run.input(addresses[i]!) ]));
    const windowId = run.input('watcher.window');
    const model = run.model;
    const proximity = { window: -1, lastObservation: -1 };
    const none: number[] = [];

    function request(name: keyof typeof requests) { run.dispatch(ids.get(name)!); }

    function mark(event: StoryEvent) {
      const id = markIds.get(event);

      if (id !== undefined) run.dispatch(id);
    }

    function address(speaker: string) {
      const id = speakerIds.get(speaker);

      if (id !== undefined) run.dispatch(id);
    }

    function observe(tick: number, along: number, moving: boolean, busy: boolean, reading: boolean, near: boolean) {
      const previous = proximity.lastObservation;
      const elapsed = previous < 0 ? Number(tick > 0) : tick - previous;

      if (elapsed < 0 || elapsed > 1) throw Error('World observations must be consecutive');
      proximity.lastObservation = tick;
      model.tick = tick;
      model.along = along;
      model.moving = moving;
      model.busy = busy;
      model.reading = Number(reading);
      const window = Math.floor(tick * TICK_SECONDS / 40);

      if (near && window !== proximity.window) {
        proximity.window = window;
        run.dispatch(windowId);
      }

      run.tick(none, 0, tick, elapsed);
    }

    return {
      model, proximity, address, request, mark, observe,
      departure(command: DepartureCommand) {
        if (command.kind === 'acquire') request(command.item);
        else if (command.kind !== 'wait') request(command.kind);
      },
      // Shadow a production update: consume admitted interactions and upstream Facts.
      // Legacy narration outputs are deliberately absent from the input vocabulary.
      apply(m: Model, command: Command, tick: number, incoming: readonly Fact[]) {
        model.tick = tick;
        let arrivedNow = false;

        for (let i = 0; i < incoming.length; i++) {
          const fact = incoming[i]!;

          switch (fact.kind) {
            case 'arrive': arrivedNow = true; break;
            case 'down': request('down'); break;
            case 'mark': mark(fact.event); break;
            case 'hush': mark('hush'); break;
            case 'howl': mark('howl'); break;
            case 'closed': model.reading = 0; break;
            case 'examined':
              if (fact.spot.id === 'bungalow.note') request('read');
              else if (fact.spot.id === 'bungalow.chair') request('sit');
              else if (fact.spot.text === REST_TEXT) request('rest');
              else if (GUARD_LINES.includes(fact.spot.text)) request('talk');
              break;
          }
        }

        if (command.kind === 'observe') {
          const world = command.world;
          const seconds = tick * TICK_SECONDS;

          if (m.darkFor > 14) mark('dark');

          if (m.metHerd && world.distance < 20 && world.along > world.gladeAlong + 45 && world.gladeDistance > 45) mark('herdPassed');
          const busy = hunting(m) || m.danger.alarm > 0.45 || seconds < m.alertUntil || (!arrivedNow && seconds - m.arrivedAt < 9);
          observe(tick, m.furthest, world.moving || world.pace > 0.3, busy, !!m.reading, !m.guardGone && world.guardDistance < 3.2);
        }
      },
    };
  };
}
