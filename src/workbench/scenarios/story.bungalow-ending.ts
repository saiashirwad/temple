import { bungalowInteraction, createModel, update, TICK_SECONDS, type BungalowInteraction, type Command } from '../../sim/model.ts';
import { observeWorld, type WorldPose } from '../../world/journey.ts';
import { createWildlife } from '../../world/wildlife.ts';
import { createCover } from '../../sim/cover.ts';
import { NOTE_AT } from '../../world/trail/bungalow.ts';

export type Trace = { at: number; event: string; detail?: string };

/** CPU-only rehearsal using the game's interaction state and story clock. */
export function rehearseBungalow() {
  const trace: Trace[] = [];
  let time = 0;

  const add = (event: string, detail?: string) => {
    const entry: Trace = { at: +time.toFixed(2), event };

    if (detail !== undefined) entry.detail = detail;
    trace.push(entry);
  };

  const m = createModel(42);
  const world = createWildlife(42);
  const cover = createCover([], []);
  const pose: WorldPose = { seconds: 0, dt: 0, x: NOTE_AT.x, z: NOTE_AT.z, eye: [NOTE_AT.x, 0, NOTE_AT.z], fwd: [0, 0, -1], yaw: 0 };
  const observe = (tick: number) => send({ kind: 'observe', world: observeWorld(m, pose, { grounded: true, pace: 0 }, cover, [0, 0, 0], world) }, tick);

  function send(c: Command, tick = m.tick) {
    for (const fact of update(m, c, tick)) {
      if (fact.kind === 'tell') add('line', fact.text);

      if (fact.kind === 'sit') add('sit');

      if (fact.kind === 'guardGone') add('guard gone');

      if (fact.kind === 'end') add('end');
    }
  }

  observe(0);

  const step = (dt: number, reading = false) => {
    if (!reading) send({ kind: 'close' });
    time += dt;
    const until = Math.round(time / TICK_SECONDS);

    while (m.tick < until) observe(m.tick + 1);
  };

  const examine = (id: BungalowInteraction) => {
    const accepted = id === bungalowInteraction(m) && id === m.near?.id;

    if (accepted) send({ kind: 'examine' });
    add(accepted ? 'examine' : 'rejected', id);

    return accepted;
  };

  return { trace, step, examine, get interaction() { return bungalowInteraction(m); }, get sitting() { return m.story.finaleAt >= 0; } };

}

/** Replays the same deterministic sequence each time, without WebGPU. */
export function replayBungalow() {
  const run = rehearseBungalow();
  run.examine('bungalow.note');
  run.step(1, true);
  run.step(0.1);
  run.examine('bungalow.chair');

  for (let i = 0; i < 440; i++) run.step(0.1);

  return run;
}

export const title = 'Bungalow ending';

export function mount(root: HTMLElement, params: URLSearchParams) {
  const game = document.createElement('a');
  game.href = './?scenario=story.bungalow-ending';
  game.textContent = 'Replay in the full game ↗';
  const output = document.createElement('pre');
  output.setAttribute('aria-live', 'polite');
  output.dataset.trace = '';
  let run = rehearseBungalow();
  let reading = false;

  const show = () => {
    const events = run.trace.map((entry) => entry.event);
    const sit = events.indexOf('sit');
    const gone = events.indexOf('guard gone');
    const end = events.indexOf('end');
    root.dataset.verdict = sit >= 0 && gone > sit && end > gone && events.slice(sit + 1).filter((e) => e === 'line').length === 4 ? 'pass' : 'running';
    output.textContent = JSON.stringify(run.trace, null, 2);
  };

  const button = (label: string, action: () => void) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.addEventListener('click', () => { action(); show(); });

    return b;
  };

  const note = button('Read note', () => { if (run.examine('bungalow.note')) reading = true; });
  const close = button('Put note down', () => { reading = false; run.step(1, false); });
  const chair = button('Sit in chair', () => { run.examine('bungalow.chair'); });
  const advance = button('Advance 10 seconds', () => { for (let i = 0; i < 100; i++) run.step(0.1, reading); });
  const reset = button('Reset', () => { run = rehearseBungalow(); reading = false; });

  const replay = button('Replay', () => {
    run = replayBungalow();
    reading = false;
  });

  root.replaceChildren(game, note, close, chair, advance, reset, replay, output);

  if (params.get('run') === '1') replay.click();
  else show();
}
