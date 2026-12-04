// The junction and its bus stop: the road stays open to traffic, the strings across it clear a
// bus, and its viewpoints stand in the open
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { junction } from '../src/content/shopfront.ts';
import { SPOTS } from '../src/content/viewpoints.ts';
import { ROAD } from '../src/content/world.ts';
import type { Solid } from '../src/render/geo.ts';
import { heightAt, roadZ } from '../src/world/terrain.ts';
import { buildStreet } from '../src/world/town/street.ts';

const street = buildStreet();
const near = (x: number) => x > -36 && x < -8;

test('nothing at the junction stands on the carriageway', () => {
  for (const s of street.solids) {
    const [x, , z] = s.c;

    // The lamp heads up on their arms are solids too, ~7.4 m over the road
    if (!near(x) || s.c[1] - (s.kind === 'box' ? s.h[1] : 0) - heightAt(x, z) > 4.6) continue;
    // How far it reaches across the road (z), turned as it stands
    const reach = s.kind === 'cyl' ? s.r : Math.abs(s.h[0] * Math.sin(s.yaw)) + Math.abs(s.h[2] * Math.cos(s.yaw));
    assert.ok(Math.abs(z - roadZ(x)) - reach > ROAD.half - 0.5, `solid at ${x.toFixed(2)}, ${z.toFixed(2)}`);
  }
});

test('over the carriageway the junction keeps ~4.6 m clear for a bus', () => {
  let strung = 0;

  for (const mesh of street.model.meshes) {
    const v = mesh.positions;

    for (let k = 0; k < v.length; k += 3) {
      const x = v[k]!, y = v[k + 1]!, z = v[k + 2]!;

      if (!near(x) || Math.abs(z - roadZ(x)) > ROAD.half - 0.3) continue;
      const up = y - heightAt(x, z);
      assert.ok(up > 4.6, `${up.toFixed(2)} m up at ${x.toFixed(2)}, ${z.toFixed(2)}`);

      if (up < 6.5) strung++;
    }
  }

  // The paper flags are there at all
  assert.ok(strung > 100);
  assert.equal(junction.bunting.length, 2);
});

const inside = (s: Solid, x: number, z: number) => {
  const g = heightAt(x, z);

  if (s.kind === 'cyl') return Math.hypot(x - s.c[0], z - s.c[2]) < s.r + 0.3 && s.c[1] + s.h > g + 0.4;
  const dx = x - s.c[0], dz = z - s.c[2];
  const c = Math.cos(s.yaw), sn = Math.sin(s.yaw);

  return Math.abs(dx * c - dz * sn) < s.h[0] + 0.3 && Math.abs(dx * sn + dz * c) < s.h[2] + 0.3 && s.c[1] + s.h[1] > g + 0.4 && s.c[1] - s.h[1] < g + 1.8;
};

test('the junction viewpoints stand in the open', () => {
  for (const key of ['J', 'B', 'E'] as const) {
    const [x, z] = SPOTS[key].at;
    assert.ok(!street.solids.some((s) => inside(s, x, z)), key);
  }
});
