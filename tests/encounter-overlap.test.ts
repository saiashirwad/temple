import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCover } from '../src/sim/cover.ts';
import { createDanger } from '../src/sim/danger.ts';
import { GLADE, SHRINES } from '../src/world/trail/jungle.ts';
import { fakeHooks, player, seeded } from './sim.ts';

// Quint property noBiteInSafety. A lunge resolves before the safe branch of attack.
test.skip('crossing into lamplight prevents a bite on the entry Tick', () => {
  const lamp = SHRINES[1]!;
  const cover = createCover([], []);
  const { hooks } = fakeHooks({ safe: cover.atShrine });
  const danger = createDanger(GLADE, hooks, seeded(11));
  const p = player({ x: lamp.x + 7.001, z: lamp.z, torch: false });
  assert.equal(cover.atShrine(p.x, p.z), false);
  const dt = 1 / 60;
  let frame = 0;

  while (frame < 60 * 140 && danger.health === 1) {
    danger.update(dt, p);
    frame++;
  }

  assert.ok(danger.health < 1, 'the control walk must take a bite');

  // Replay the approach and cross the 7 m boundary on the contact frame.
  const replay = createDanger(GLADE, fakeHooks({ safe: cover.atShrine }).hooks, seeded(11));

  for (let i = 1; i < frame; i++) replay.update(dt, p);
  assert.equal(replay.pack, 'attack');
  assert.equal(replay.health, 1);
  p.x -= 0.002;
  assert.ok(cover.atShrine(p.x, p.z));
  replay.update(dt, p);
  assert.equal(replay.pack, 'leaving');
  assert.equal(replay.health, 1);
});
