// The temple tank and the serpent grove: the ghat's lamp stands on a dry step, the tank wall
// leaves the bathing steps open, and the grove's wall has a gap a walker can pass from the lane
// to the stone lamp.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Solid } from '../src/math/solid.ts';
import { buildGrounds, kavuOpen, SERPENT_GROVE } from '../src/world/town/grounds.ts';
import { buildPond } from '../src/world/town/pond.ts';
import { GHAT, heightAt } from '../src/world/terrain.ts';
import { onLane } from '../src/world/town/town.ts';
import { POND } from '../src/content/world.ts';
import { SPOTS } from '../src/content/viewpoints.ts';

/** Whether a solid's footprint covers x, z and stands above knee height there. */
const inside = (s: Solid, x: number, z: number) => {
  const g = heightAt(x, z);

  if (s.kind === 'cyl') return Math.hypot(x - s.c[0], z - s.c[2]) < s.r && s.c[1] + s.h > g + 0.4;
  const dx = x - s.c[0], dz = z - s.c[2];
  const c = Math.cos(s.yaw), sn = Math.sin(s.yaw);

  return Math.abs(dx * c - dz * sn) < s.h[0] && Math.abs(dx * sn + dz * c) < s.h[2] && s.c[1] + s.h[1] > g + 0.4;
};

test('the ghat lamp burns on a dry step, small and warm', () => {
  const pond = buildPond();
  assert.equal(pond.lamps.length, 1);
  const [lamp] = pond.lamps;
  assert.ok(lamp!.position[1] > 0.1, 'above the water');
  assert.ok(lamp!.intensity < 0.6 && lamp!.range < 3);
});

test('the tank wall leaves the bathing steps open', () => {
  const { solids } = buildPond();

  for (let x = GHAT.x0; x < GHAT.x0 + GHAT.step * 3; x += 0.1) {
    for (let z = POND.z - GHAT.half + 0.3; z < POND.z + GHAT.half - 0.3; z += 0.1) {
      assert.ok(!solids.some((s) => inside(s, x, z)), `blocked on the steps at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  }
});

test('the grove can be walked into from its viewpoint to the stone lamp', () => {
  const g = buildGrounds();
  const lamp = g.lamps.find((l) => Math.hypot(l.position[0] - SERPENT_GROVE[0], l.position[2] - SERPENT_GROVE[2]) < 8)!;
  assert.ok(lamp, 'a lamp in the grove');
  const [sx, sz] = SPOTS.S.at;
  assert.ok(!onLane(lamp.position[0], lamp.position[2], 1));

  for (let t = 0; t <= 0.9; t += 0.01) {
    const x = sx + (lamp.position[0] - sx) * t, z = sz + (lamp.position[2] - sz) * t;
    assert.ok(!g.solids.some((s) => inside(s, x, z)), `blocked at ${x.toFixed(2)}, ${z.toFixed(2)}`);
  }

  // The lamp's foot stands in the open before the thara, where the planting keeps clear
  assert.ok(kavuOpen(lamp.position[0], lamp.position[2]));
});
