import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { grassExtent, grassSamples } from '../src/content/grass.ts';
import { BANYAN, ROAD } from '../src/content/world.ts';
import { decodeWorldLayout, ROW_WORDS } from '../src/world/layout.ts';
import { roadZ } from '../src/world/terrain.ts';
import { CHURCH, MOSQUE, PLOTS, SCHOOL } from '../src/world/town/town.ts';
import { specimens } from '../src/world/vegetation/specimens.ts';
import { bakeWorldLayout } from '../tools/build/world-layout.ts';

const plots = PLOTS.map(p => ({ ...p, c: Math.cos(p.yaw), s: Math.sin(p.yaw) }));

// Check the physical road and house geometry independently of the planting predicate.
function occupied(x: number, z: number) {
  if (Math.abs(z - roadZ(x)) <= ROAD.half + 1.4) return true;

  // The shop plinths and the bus shelter stand on the north side of the kerb.
  if (x >= -18 && x <= 11 && z >= ROAD.z + ROAD.half && z <= ROAD.z + ROAD.half + 6) return true;

  for (const place of [CHURCH, MOSQUE, SCHOOL]) {
    if (Math.abs(x - place.x) <= place.hx && Math.abs(z - place.z) <= place.hz) return true;
  }

  return plots.some(p => {
    const dx = x - p.x, dz = z - p.z;

    return Math.abs(dx * p.c - dz * p.s) <= p.w && Math.abs(dx * p.s + dz * p.c) <= p.d;
  });
}

for (const seed of [42, 5, 77]) {
  test('baked vegetation and trunk colliders leave town clear, seed ' + seed, () => {
    const bytes = gunzipSync(bakeWorldLayout(1, seed).source);
    const { placements, grassField } = decodeWorldLayout(Uint8Array.from(bytes).buffer);
    const { rows, trunks, radii, catalog } = placements;
    let banyan = -1;

    for (let k = 0; k < rows.length; k += ROW_WORDS) {
      const x = rows[k], z = rows[k + 2];
      assert.ok(!occupied(x, z), catalog[rows[k + 9]] + ' at ' + [x, z]);

      if (catalog[rows[k + 9]] === specimens.banyans[0].id && x === BANYAN[0]) banyan = k;
    }

    for (const [i, id] of trunks.entries()) {
      const k = id * ROW_WORDS, radius = radii[i] * rows[k + 3];

      // Allow for the road curvature over the full cylinder diameter.
      for (const dx of [-radius, 0, radius]) {
        assert.ok(Math.abs(rows[k + 2] - roadZ(rows[k] + dx)) > ROAD.half + radius);
      }
    }

    for (let z = -145; z <= 145; z++) {
      for (let x = -155; x <= 155; x++) {
        const k = ((z + grassExtent) * grassSamples + x + grassExtent) * 4;

        if (grassField[k + 2]) assert.ok(!occupied(x, z), 'grass at ' + [x, z]);
      }
    }

    // A banyan has several grounded pillars metres away from its instance origin.
    assert.notEqual(banyan, -1);
    const yaw = 2 * Math.atan2(rows[banyan + 4], rows[banyan + 5]), scale = rows[banyan + 3];

    for (const mesh of specimens.banyans[0].build().meshes) {
      const v = mesh.positions;

      for (let k = 0; k < v.length; k += 3) {
        if (v[k + 1] * scale > 2.2) continue;
        const x = rows[banyan] + scale * (v[k] * Math.cos(yaw) + v[k + 2] * Math.sin(yaw));
        const z = rows[banyan + 2] + scale * (v[k + 2] * Math.cos(yaw) - v[k] * Math.sin(yaw));
        assert.ok(Math.abs(z - roadZ(x)) > ROAD.half + 2.4, 'roadside banyan pillar at ' + [x, z]);
      }
    }
  });
}
