import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCover, bakeCover } from '../src/sim/cover.ts';
import { createModel, update } from '../src/sim/model.ts';
import { observeWorld } from '../src/world/journey.ts';
import { SHRINES } from '../src/world/trail/jungle.ts';
import { createWildlife } from '../src/world/wildlife.ts';

// Quint property noBiteInSafety. Replay identical contact just outside and inside the light.
test('crossing into lamplight prevents a bite on the entry Tick', () => {
  const lamp = SHRINES[1]!;
  const x = lamp.x + 7.001;
  const cover = createCover(bakeCover([], []));
  const model = createModel(11);
  const wildlife = createWildlife(11);
  update(model, { kind: 'touch' }, 0);
  update(model, { kind: 'torch', on: false }, 0);
  const feet = model.player.body.feet;
  feet[0] = x;
  feet[2] = lamp.z - 2;
  model.player.pace = 5;
  assert.equal(cover.atShrine(feet[0]!, feet[2]!), false);

  update(model, { kind: 'key', key: 'w', pressed: true }, 0);
  update(model, { kind: 'key', key: 'shift', pressed: true }, 0);
  const placed = update(model, { kind: 'showPack', at: [{ x: x + 0.6, z: lamp.z, yaw: -Math.PI / 2, speed: 0 }] }, 0);

  for (const f of placed) wildlife.apply(f);
  update(model, { kind: 'observe', world: observeWorld(model, cover, [0, 0, 0], wildlife) }, 1);
  // Both final positions reach the same Dhole. Only the second enters the light.
  feet[2] = lamp.z;
  const before = structuredClone(model);
  const outside = observeWorld(model, cover, [0, 0, 0], wildlife);
  const contact = update(model, { kind: 'observe', world: outside }, 2);
  assert.ok(contact.some(f => f.kind === 'mark' && f.event === 'bitten'));
  assert.ok(model.danger.health < 1);

  before.player.body.feet[0] = before.player.body.feet[0]! - 0.002;
  const inside = observeWorld(before, cover, [0, 0, 0], wildlife);
  assert.ok(inside.shrine);
  const safe = update(before, { kind: 'observe', world: inside }, 2);
  assert.equal(before.danger.pack, 'leaving');
  assert.equal(before.danger.health, 1);
  assert.ok(!safe.some(f => f.kind === 'shove' || f.kind === 'mark' && f.event === 'bitten'));
});
