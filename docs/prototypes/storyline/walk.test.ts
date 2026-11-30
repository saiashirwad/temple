import assert from 'node:assert/strict';
import test from 'node:test';
import { COOK_NOTE, EVENTS, FINALE, GUARD_LINES, PATH, TOWN, type StoryEvent } from '../../../src/content/narrative.ts';
import { DEPARTURE_SCRIPT, replayDeparture, type Command, type Fact } from '../../../src/sim/departure.ts';
import { readTicks } from './format.ts';
import { loadStories, walkProgram } from './walk.ts';

const stories = await loadStories();
const program = walkProgram(stories);
const still = { kind: 'observe', along: 0, moving: false, busy: false, reading: false, nearWatcher: false } as const;

type WalkCommand = { kind: 'ask' | 'note' | 'torch' | 'equip' | 'leave' | 'sit' | 'read' | 'talk' | 'down' | 'rest' }
  | { kind: 'address'; speaker: string } | { kind: 'mark'; mark: StoryEvent }
  | { kind: 'observe'; along: number; moving: boolean; busy: boolean; reading: boolean; nearWatcher: boolean };

function rehearsal(start = program) {
  const trace: { tick: number; kind: string; line?: string; text?: string }[] = [];

  const run = start(fact => {
    if (fact.kind !== 'clock') trace.push({ tick: run.model.tick, ...fact });
  }, () => assert.fail('unexpected Command'));

  let near = false;

  function tick(command?: WalkCommand) {
    const model = run.model;
    const next = ++model.tick;

    if (command?.kind === 'mark') run.mark(command.mark);
    else if (command?.kind === 'address') run.address(command.speaker);
    else if (command?.kind === 'observe') {
      near = command.nearWatcher;
      run.observe(next, Math.max(model.along, command.along), command.moving, command.busy, command.reading, near);

      return;
    } else if (command && (command.kind !== 'talk' || near)) run.request(command.kind);
    run.observe(next, model.along, model.moving, model.busy, !!model.reading, near);
  }

  return {
    ...run, trace, tick,
    wait(ticks: number) { for (let i = 0; i < ticks; i++) tick(); },
    lines() { return trace.flatMap(fact => fact.line ? [fact.line] : []); },
  };
}

function name(fact: Fact) {
  switch (fact.kind) {
    case 'denied': return fact.reason.startsWith('The torch') ? 'denied.equip' : 'denied.leave';
    case 'quest': return 'quest.' + fact.state;
    default: return fact.kind + '.' + fact.item;
  }
}

test('departure agrees with the existing transition on every Tick, including acquiring both items before asking', () => {
  const prefix: Command[] = [{ kind: 'equip', item: 'torch' }, { kind: 'leave' }];

  for (const log of [[...prefix, ...DEPARTURE_SCRIPT], [
    ...prefix, ...DEPARTURE_SCRIPT.slice(1, 5), DEPARTURE_SCRIPT[0]!, { kind: 'leave' } as const,
  ]]) {
    const run = rehearsal();

    for (const expected of replayDeparture([...log, { kind: 'leave' }])) {
      const before = run.trace.length;
      run.model.tick = expected.tick;
      run.departure(expected.command);
      run.observe(expected.tick, 0, false, false, false, false);
      const names = run.trace.slice(before).map(f => f.kind).filter(f => /^(acquired|equipped|denied|quest)\./.test(f));
      assert.deepEqual(names, expected.facts.map(name));
    }
  }
});

test('one discovered character file responds to shared Facts and an address Command; file order is immaterial', () => {
  const log: WalkCommand[] = [{ kind: 'address', speaker: 'kettle' }, { kind: 'ask' }, { kind: 'note' },
    { kind: 'torch' }, { kind: 'equip' }, { kind: 'leave' }, { kind: 'address', speaker: 'kettle' },
    { kind: 'address', speaker: 'kettle' }];

  const first = rehearsal();
  const second = rehearsal(walkProgram([...stories].reverse()));
  const original = rehearsal(walkProgram(stories.filter(story => story.id !== 'kettle')));

  for (const cmd of log) {
    first.tick(cmd);
    second.tick(cmd);
    original.tick(cmd);
    assert.deepEqual(first.model, second.model);
  }

  assert.deepEqual(first.trace, second.trace);
  assert.deepEqual(first.lines(), ['kettle.poured', 'kettle.reply']);
  assert.deepEqual(original.lines(), []);
  assert.deepEqual(original.trace, first.trace.filter(f => f.kind !== 'talk.kettle' && !f.line));
});

test('town movement clock, early trail catch-up, stale beats, and busy/urgent line ordering', () => {
  const run = rehearsal();
  run.tick({ ...still, moving: true });
  run.wait(239);
  assert.deepEqual(run.lines(), []);
  run.tick();
  run.wait(900);
  assert.deepEqual(run.lines(), ['town.0']);
  run.tick();
  assert.deepEqual(run.lines(), ['town.0', 'town.1']);

  const walk = rehearsal();
  walk.tick({ ...still, along: 4, busy: true });
  walk.tick({ kind: 'mark', mark: 'stood' });
  walk.tick({ kind: 'mark', mark: 'stood' });
  assert.deepEqual(walk.lines(), []);
  walk.tick({ ...still, along: 4 });
  walk.wait(2000);
  assert.deepEqual(walk.lines(), ['encounter.stood', 'town.0', 'town.1', 'path.00']);
  assert.deepEqual(walk.trace.flatMap(f => f.text ? [f.text] : []), [EVENTS.stood, ...TOWN, PATH[0]!.text]);

  const jump = rehearsal();
  jump.tick({ ...still, along: 195 });
  jump.wait(2000);
  assert.deepEqual(jump.lines(), ['path.01', 'path.02', 'path.03', 'path.04']);
});

test('slow ordinary walk delivers every trail beat in manuscript order', () => {
  const walk = rehearsal();

  for (const beat of PATH) {
    walk.tick({ ...still, along: beat.at });
    walk.wait(1500);
  }

  assert.deepEqual(walk.trace.flatMap(f => f.text ? [f.text] : []), [...TOWN, ...PATH.map(b => b.text)]);
});

test('watcher chooses one caption per visited window, repeats within it and wraps', () => {
  const run = rehearsal();
  run.tick({ kind: 'talk' });
  run.tick({ ...still, nearWatcher: true });

  for (let i = 0; i <= GUARD_LINES.length; i++) {
    run.tick({ kind: 'talk' });
    run.tick({ kind: 'talk' });
    assert.equal(run.trace.at(-1)?.text, GUARD_LINES[i % GUARD_LINES.length]);
    assert.equal(run.trace.at(-3)?.text, GUARD_LINES[i % GUARD_LINES.length]);
    run.wait((i + 1) * 1200 - run.model.tick);
  }

  assert.equal(run.lines().length, (GUARD_LINES.length + 1) * 2);
});

test('bungalow gates the chair; the seated Tick anchors all four lines, lantern and end card', () => {
  const run = rehearsal();
  run.tick({ ...still, along: 960, busy: true, nearWatcher: true });
  run.tick({ kind: 'sit' });
  run.tick({ kind: 'read' });
  assert.equal(run.trace.at(-1)?.text, COOK_NOTE);
  run.wait(30);
  run.tick({ kind: 'sit' });
  assert.deepEqual(run.lines(), ['cook.note']);
  run.tick({ kind: 'read' });
  run.tick({ ...still, along: 960, busy: true, nearWatcher: true });
  run.wait(17);
  run.tick({ kind: 'sit' }); // input at age 19, before the clock unlocks the chair
  assert.deepEqual(run.lines(), ['cook.note', 'cook.note']);
  run.tick({ kind: 'sit' });
  const seated = run.model.tick;
  run.tick({ kind: 'sit' });
  run.wait(22 * 30 - 1);
  run.tick({ kind: 'talk' });
  run.wait(1000);
  const ending = run.trace.filter(f => f.kind === 'sit' || f.kind === 'guardGone' || f.kind === 'end' || f.line?.startsWith('finale.'));
  const final = FINALE.at(-1)!;
  assert.deepEqual(ending.map(f => [f.tick - seated, f.line ?? f.kind]), [
    [0, 'sit'], [0, 'finale.0'], [330, 'finale.1'], [660, 'finale.2'], [660, 'guardGone'],
    [870, 'finale.3'], [870 + readTicks(final.text) + 45, 'end'],
  ]);
  assert.deepEqual(run.lines(), ['cook.note', 'cook.note', 'finale.0', 'finale.1', 'finale.2', 'finale.3']);
  assert.deepEqual(ending.flatMap(f => f.text ? [f.text] : []), FINALE.map(f => f.text));
});

test('a second down restarts the recovery timer and the shrine line holds the ambient queue', () => {
  const run = rehearsal();
  run.tick({ kind: 'down' });
  run.wait(30);
  run.tick({ kind: 'down' });
  run.wait(101);
  assert.deepEqual(run.lines(), []);
  run.tick();
  run.tick({ ...still, along: 2 });
  run.wait(343);
  assert.deepEqual(run.lines(), ['down']);
  run.tick();
  assert.deepEqual(run.lines(), ['down', 'town.0']);
});
