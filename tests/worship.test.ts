// The church and the mosque are buildings one walks into from the street: the walker's capsule,
// against the real solids, gets from the door to the far end of each (the chancel before the
// altar, the hall before the mihrab), and their lights stay a modest few.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Builder } from '../src/render/geo.ts';
import type { Solid } from '../src/math/solid.ts';
import { WORSHIP } from '../src/content/interiors.ts';
import { buildChurch } from '../src/world/town/church.ts';
import { buildMosque } from '../src/world/town/mosque.ts';
import { CHURCH, MOSQUE } from '../src/world/town/town.ts';

/** The capsule: 0.28 m round, its foot riding up anything below ~0.36 m, 1.75 m tall. */
const RADIUS = 0.28;
const STEP = 0.36;
const TALL = 1.75;

/**
 * Flood-fills the walker over a building's floor from `start` (local x, z), in a grid over
 * [x0, x1] x [z0, z1]; `floorAt` gives the local floor height under a point. Returns a reach test.
 */
function reach(solids: Solid[], frame: { x: number; z: number; yaw: number }, F: number, box: [number, number, number, number], floorAt: (x: number, z: number) => number, start: [number, number]) {
  const c = Math.cos(frame.yaw);
  const s = Math.sin(frame.yaw);
  const toWorld = (lx: number, lz: number) => [frame.x + lx * c + lz * s, frame.z - lx * s + lz * c] as const;
  const near = solids.filter((q) => Math.hypot(q.c[0] - frame.x, q.c[2] - frame.z) < 30);

  const blocked = (lx: number, lz: number) => {
    const y = F + floorAt(lx, lz);
    const [X, Z] = toWorld(lx, lz);

    for (const q of near) {
      if (q.kind === 'box') {
        if (q.c[1] + q.h[1] < y + STEP || q.c[1] - q.h[1] > y + TALL) continue;
        const ox = X - q.c[0];
        const oz = Z - q.c[2];
        const bx = ox * Math.cos(q.yaw) - oz * Math.sin(q.yaw);
        const bz = ox * Math.sin(q.yaw) + oz * Math.cos(q.yaw);

        if (Math.hypot(Math.max(Math.abs(bx) - q.h[0], 0), Math.max(Math.abs(bz) - q.h[2], 0)) < RADIUS) return true;
      } else if (q.c[1] + q.h >= y + STEP && q.c[1] <= y + TALL && Math.hypot(X - q.c[0], Z - q.c[2]) < q.r + RADIUS) return true;
    }

    return false;
  };

  const cell = 0.1;
  const [x0, x1, z0, z1] = box;
  const nx = Math.ceil((x1 - x0) / cell);
  const nz = Math.ceil((z1 - z0) / cell);
  const state = new Uint8Array(nx * nz);
  const at = (x: number, z: number) => Math.round((z - z0) / cell) * nx + Math.round((x - x0) / cell);
  const k0 = at(...start);
  assert.ok(!blocked(...start), 'the start is free');
  state[k0] = 1;
  const stack = [k0];

  while (stack.length) {
    const k = stack.pop()!;
    const i = k % nx;
    const j = (k - i) / nx;

    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]] as const) {
      if (a < 0 || b < 0 || a >= nx || b >= nz || state[b * nx + a]) continue;
      state[b * nx + a] = blocked(x0 + a * cell, z0 + b * cell) ? 2 : 1;

      if (state[b * nx + a] === 1) stack.push(b * nx + a);
    }
  }

  /** Whether the walker got within `r` of (x, z). */
  return (x: number, z: number, r = 0.3) => {
    for (let dz = -r; dz <= r; dz += cell) for (let dx = -r; dx <= r; dx += cell) if (state[at(x + dx, z + dz)] === 1) return true;

    return false;
  };
}

test('the church is walked into through its door, up the nave and aisles to the altar rail and the altar', () => {
  const b = new Builder(true);
  const { floor, lamps } = buildChurch(b);
  const C = WORSHIP.church;
  const FL = 0.05;
  const platZ = C.chancelFront - 0.3 * (C.risers - 1);

  const floorAt = (x: number, z: number) => {
    if (Math.abs(x) > 4.55 || z > C.chancelFront) return FL;
    const k = z < platZ ? C.risers : Math.min(C.risers, Math.ceil((C.chancelFront - z) / 0.3));

    return FL + k * C.riser;
  };

  // From the porch just outside the door, inside the facade's thickness
  const got = reach(b.solids, CHURCH, floor, [-8.5, 8.5, -18.5, 8.65], floorAt, [0.5, 8.55]);
  assert.ok(got(0, 6), 'just inside the door');
  assert.ok(got(0, -2), 'the middle of the nave');
  assert.ok(got(6.2, -5) && got(-6.2, -5), 'both aisles');
  assert.ok(got(-6.1, -11.2), "before Mary's candles");
  assert.ok(got(0, -11.2), 'the altar rail');
  assert.ok(got(0, -14.8), 'the altar, through the rail');
  assert.ok(!got(8.2, 0), 'not through the side wall');
  const inside = lamps.filter((l) => Math.abs(l.position[0] - CHURCH.x) < 7.6 && l.position[2] - CHURCH.z < 8 && l.position[2] - CHURCH.z > -18.5);
  assert.ok(inside.length >= 3 && inside.length <= 5, `${inside.length} lamps inside the church`);
});

test('the mosque hall is walked into through its middle door, along the rows to the imam\'s place before the mihrab', () => {
  const b = new Builder(true);
  const { floor, lamps } = buildMosque(b);
  const Q = WORSHIP.mosque;
  // From the veranda just before the door (local +z is the front)
  const got = reach(b.solids, MOSQUE, floor, [-6.6, 6.6, -7.1, 5.2], () => 0.05, [0, 5.0]);
  assert.ok(got(0, 3.5), 'just inside the door');
  assert.ok(got(Q.imamX - 0.3, -1.5), "the imam's place before the mihrab");
  assert.ok(got(-5, -5) && got(5, 3), 'the far corners of the hall');
  assert.ok(!got(Q.imamX, 0.3, 0.1), 'not up the mimbar');

  const inside = lamps.filter((l) => {
    const dx = l.position[0] - MOSQUE.x;
    const dz = l.position[2] - MOSQUE.z;
    const c = Math.cos(MOSQUE.yaw);
    const s = Math.sin(MOSQUE.yaw);

    return Math.abs(dx * c - dz * s) < 6.6 && Math.abs(dx * s + dz * c + 1.5) < 5.6;
  });

  assert.equal(inside.length, Q.litTubes, `${inside.length} lamps in the hall`);
});
