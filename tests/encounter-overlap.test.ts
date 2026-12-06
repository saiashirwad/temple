import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCover, bakeCover } from '../src/sim/cover.ts';
import { createModel, update } from '../src/sim/model.ts';
import { observeWorld } from '../src/world/journey.ts';
import { SHRINES } from '../src/world/trail/jungle.ts';

// Quint property noBiteInSafety. No dog bites now, so the property is: a dog at your heels outside the
// light follows you, and the Tick you cross into lamplight the Pack leaves. Nothing hurts either side.
test('crossing into lamplight sends the Pack away on the entry Tick', () => {
  const lamp = SHRINES[1]!;
  const x = lamp.x + 7.001;
  const cover = createCover(bakeCover([], []));
  const model = createModel(11);
  update(model, { kind: 'touch' }, 0);
  update(model, { kind: 'torch', on: false }, 0);
  const feet = model.player.body.feet;
  feet[0] = x;
  feet[2] = lamp.z - 2;
  model.player.pace = 5;
  assert.equal(cover.atShrine(feet[0]!, feet[2]!), false);

  update(model, { kind: 'key', key: 'w', pressed: true }, 0);
  update(model, { kind: 'key', key: 'shift', pressed: true }, 0);
  // Running is read from the keys on an observation, so take one before the dog is there
  update(model, { kind: 'observe', world: observeWorld(model, cover, [0, 0, 0]) }, 1);
  update(model, { kind: 'showPack', at: [{ x: x + 0.6, z: lamp.z, yaw: -Math.PI / 2, speed: 0 }] }, 0);
  update(model, { kind: 'observe', world: observeWorld(model, cover, [0, 0, 0]) }, 2);
  feet[2] = lamp.z;
  const before = structuredClone(model);
  const outside = observeWorld(model, cover, [0, 0, 0]);
  const facts = update(model, { kind: 'observe', world: outside }, 3);
  assert.equal(model.danger.dogs[0]!.intent, 'press');
  assert.equal(model.danger.health, 1);
  assert.ok(!facts.some(f => f.kind === 'shove'));

  before.player.body.feet[0] = before.player.body.feet[0]! - 0.002;
  const inside = observeWorld(before, cover, [0, 0, 0]);
  assert.ok(inside.shrine);
  update(before, { kind: 'observe', world: inside }, 3);
  assert.equal(before.danger.pack, 'leaving');
  assert.equal(before.danger.health, 1);
});
