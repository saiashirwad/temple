import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCover } from '../src/sim/cover.ts';
import { createModel, update, TICK_SECONDS } from '../src/sim/model.ts';
import { observeWorld, type WorldPose } from '../src/world/journey.ts';
import { SHRINES } from '../src/world/trail/jungle.ts';
import { createWildlife } from '../src/world/wildlife.ts';

// Quint property noBiteInSafety. A lunge resolves before the safe branch of attack.
test.skip('crossing into lamplight prevents a bite on the entry Tick', () => {
  const lamp = SHRINES[1]!;
  const x = lamp.x + 7.001;
  const pose: WorldPose = { x, z: lamp.z, eye: [x, 2, lamp.z], fwd: [0, 0, 1], yaw: 0 };
  const walker = { grounded: true, pace: 0, stepHeight: null };
  const cover = createCover([], []);
  const model = createModel(11);
  const wildlife = createWildlife(11);
  update(model, { kind: 'touch' }, 0);
  update(model, { kind: 'torch', on: false }, 0);
  assert.equal(cover.atShrine(pose.x, pose.z), false);

  for (let tick = 1; tick <= 140 / TICK_SECONDS; tick++) {
    const before = model.danger.pack === 'attack' ? structuredClone(model) : null;
    const world = observeWorld(model, pose, walker, cover, [0, 0, 0], wildlife);
    const facts = update(model, { kind: 'observe', world }, tick);

    if (facts.some((fact) => fact.kind === 'sound' && fact.call === 'bite')) {
      assert.ok(before);
      assert.equal(before.danger.health, 1);
      // Replay just the contact Tick, before the World consumes its Facts.
      pose.x -= 0.002;
      pose.eye[0] = pose.x;
      const inside = observeWorld(before, pose, walker, cover, [0, 0, 0], wildlife);
      assert.ok(inside.shrine);
      update(before, { kind: 'observe', world: inside }, tick);
      assert.equal(before.danger.pack, 'leaving');
      assert.equal(before.danger.health, 1);

      return;
    }

    for (const fact of facts) wildlife.apply(fact);
    wildlife.step(model.danger, pose.x, pose.z, TICK_SECONDS);
  }

  assert.fail('the control walk must take a bite');
});
