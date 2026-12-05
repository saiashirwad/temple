import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createModel, update, TICK_SECONDS, type Command, type Fact, type Model } from '../src/sim/model.ts';
import type { Body } from '../src/sim/character.ts';
import { createCover, bakeCover } from '../src/sim/cover.ts';
import { stepHerdFree } from '../src/sim/herd.ts';
import { observeWorld } from '../src/world/journey.ts';
import { NOTE_AT } from '../src/world/trail/bungalow.ts';

test('one Command log replays identical Model and Fact traces, including after a JSON checkpoint', () => {
  const initial = createModel(42);
  const cover = createCover(bakeCover([], []));
  const log: { tick: number; command: Command }[] = [];
  const original: string[] = [];

  function record(tick: number, command: Command) {
    // The World reuses its observation columns. Record their values at dispatch.
    log.push({ tick, command: structuredClone(command) });
    const facts = update(initial, command, tick);

    original.push(JSON.stringify({ m: initial, facts }));
  }

  // Box3D is not here: each Tick's `moved` result is what the Model is given, as the game logs it.
  // The player shuffles about the note, so there is pace, footfalls and a look to replay.
  const stood = (tick: number): Body => ({ feet: [NOTE_AT.x + Math.sin(tick / 9) * 0.3, 0, NOTE_AT.z], velocity: [0, 0, 0], spring: 0, grounded: true });

  record(0, { kind: 'move', x: NOTE_AT.x, z: NOTE_AT.z, yaw: 0, fresh: true });

  for (let tick = 1; tick <= 1220; tick++) {
    if (tick === 1) {
      record(tick, { kind: 'touch' });
      record(tick, { kind: 'summon' });
    }

    if (tick === 2 || tick === 24) record(tick, { kind: 'examine' });

    if (tick === 22) record(tick, { kind: 'close' });

    if (tick === 180) record(tick, { kind: 'hurt', amount: 2 });
    record(tick, { kind: 'look', yaw: Math.sin(tick / 40) * 0.2, pitch: 0 });
    record(tick, { kind: 'moved', dt: TICK_SECONDS, body: stood(tick), drive: [0, 0], tour: 0 });
    const world = observeWorld(initial, cover, [0, 0, 0]);
    record(tick, { kind: 'observe', world });

    // No solid world here either: the herd, if awake, takes the step nothing stands in the way of, as a `herdMoved` the log keeps
    if (initial.herd.live) record(tick, { kind: 'herdMoved', dt: TICK_SECONDS, step: stepHerdFree(initial.herd, TICK_SECONDS) });
  }

  function replay(m: Model, start = 0) {
    const trace: string[] = [];
    const kinds = new Set<Fact['kind']>();
    let steered = false;

    for (const { tick, command } of log.slice(start)) {
      const facts = update(m, command, tick);

      for (const fact of facts) kinds.add(fact.kind);
      trace.push(JSON.stringify({ m, facts }));
      steered ||= m.dholes.speed.some(speed => speed > 0);
    }

    return { trace, kinds, steered };
  }

  // A typed array would serialize as an object keyed by index and break the checkpoint
  assert.ok(Array.isArray(initial.player.body.feet) && Array.isArray(initial.player.drive));

  const first = replay(createModel(42));
  assert.deepEqual(first.trace, original);
  assert.deepEqual(replay(createModel(42)), first);
  // The pack moves in update alone: the replay has no World to steer it
  assert.ok(first.steered);

  for (const kind of ['placeDhole', 'step', 'examined', 'closed', 'sit', 'down', 'wake', 'tell', 'guardGone', 'end'] as const)
    assert.ok(first.kinds.has(kind), kind);
  const index = 80;
  assert.deepEqual(replay(JSON.parse(first.trace[index]!).m, index + 1).trace, first.trace.slice(index + 1));
});
