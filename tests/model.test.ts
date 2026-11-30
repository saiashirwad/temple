import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createModel, update, TICK_SECONDS, type Command, type Fact, type Model } from '../src/sim/model.ts';
import { createCover, bakeCover } from '../src/sim/cover.ts';
import { createWildlife } from '../src/world/wildlife.ts';
import { observeWorld, type WorldPose } from '../src/world/journey.ts';
import { NOTE_AT } from '../src/world/trail/bungalow.ts';

test('one Command log replays identical Model and Fact traces, including after a JSON checkpoint', () => {
  const initial = createModel(42);
  const wildlife = createWildlife(42);
  const pose: WorldPose = { x: NOTE_AT.x, z: NOTE_AT.z, eye: [NOTE_AT.x, 2, NOTE_AT.z], fwd: [0, 0, -1], yaw: 0 };
  const cover = createCover(bakeCover([], []));
  const log: { tick: number; command: Command }[] = [];
  const original: string[] = [];

  function record(tick: number, command: Command) {
    // The World reuses its observation columns. Record their values at dispatch.
    log.push({ tick, command: structuredClone(command) });
    const facts = update(initial, command, tick);

    for (const f of facts) wildlife.apply(f);
    original.push(JSON.stringify({ m: initial, facts }));
  }

  for (let tick = 1; tick <= 1220; tick++) {
    if (tick === 1) {
      record(tick, { kind: 'touch' });
      record(tick, { kind: 'summon' });
    }

    if (tick === 2 || tick === 24) record(tick, { kind: 'examine' });

    if (tick === 22) record(tick, { kind: 'close' });

    if (tick === 180) record(tick, { kind: 'hurt', amount: 2 });
    const world = observeWorld(initial, pose, { grounded: true, pace: 0, stepHeight: null }, cover, [0, 0, 0], wildlife);
    record(tick, { kind: 'observe', world });
    wildlife.step(initial.danger, pose.x, pose.z, TICK_SECONDS);
  }

  function replay(m: Model, start = 0) {
    const trace: string[] = [];
    const kinds = new Set<Fact['kind']>();

    for (const { tick, command } of log.slice(start)) {
      const facts = update(m, command, tick);

      for (const fact of facts) kinds.add(fact.kind);
      trace.push(JSON.stringify({ m, facts }));
    }

    return { trace, kinds };
  }

  const first = replay(createModel(42));
  assert.deepEqual(first.trace, original);
  assert.deepEqual(replay(createModel(42)), first);

  for (const kind of ['placeDhole', 'examined', 'closed', 'sit', 'down', 'wake', 'tell', 'guardGone', 'end'] as const)
    assert.ok(first.kinds.has(kind), kind);
  const index = 80;
  assert.deepEqual(replay(JSON.parse(first.trace[index]!).m, index + 1).trace, first.trace.slice(index + 1));
});
