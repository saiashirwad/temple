// The school south of the temple: on a site of its own (no house, lane, grove or the forest path
// inside its wall), walked into from the veranda through class I's open door and not into the
// locked office, with only the one veranda bulb burning.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Builder } from '../src/render/geo.ts';
import type { Solid } from '../src/math/solid.ts';
import { SCHOOL_BUILD } from '../src/content/school.ts';
import { buildSchool } from '../src/world/town/school.ts';
import { GROVES, groveAt, inCompound, inPaddy, LANES, onLane, PLOTS, SCHOOL, yardBounds } from '../src/world/town/town.ts';
import { onRoad } from '../src/world/terrain.ts';
import { trailNear } from '../src/world/trail/trail.ts';

const RADIUS = 0.28;
const STEP = 0.36;
const TALL = 1.75;

/** Flood-fills the walker's capsule over a flat floor at `F` in a frame, from `start`; returns a reach test. */
function reach(solids: Solid[], frame: { x: number; z: number; yaw: number }, F: number, box: [number, number, number, number], start: [number, number]) {
  const c = Math.cos(frame.yaw);
  const s = Math.sin(frame.yaw);
  const near = solids.filter((q) => Math.hypot(q.c[0] - frame.x, q.c[2] - frame.z) < 30);

  const blocked = (lx: number, lz: number) => {
    const X = frame.x + lx * c + lz * s;
    const Z = frame.z - lx * s + lz * c;

    for (const q of near) {
      if (q.kind === 'box') {
        if (q.c[1] + q.h[1] < F + STEP || q.c[1] - q.h[1] > F + TALL) continue;
        const ox = X - q.c[0];
        const oz = Z - q.c[2];
        const bx = ox * Math.cos(q.yaw) - oz * Math.sin(q.yaw);
        const bz = ox * Math.sin(q.yaw) + oz * Math.cos(q.yaw);

        if (Math.hypot(Math.max(Math.abs(bx) - q.h[0], 0), Math.max(Math.abs(bz) - q.h[2], 0)) < RADIUS) return true;
      } else if (q.c[1] + q.h >= F + STEP && q.c[1] <= F + TALL && Math.hypot(X - q.c[0], Z - q.c[2]) < q.r + RADIUS) return true;
    }

    return false;
  };

  const cell = 0.1;
  const [x0, x1, z0, z1] = box;
  const nx = Math.ceil((x1 - x0) / cell) + 1;
  const nz = Math.ceil((z1 - z0) / cell) + 1;
  const state = new Uint8Array(nx * nz);
  const at = (x: number, z: number) => Math.round((z - z0) / cell) * nx + Math.round((x - x0) / cell);
  assert.ok(!blocked(...start), 'the start is free');
  const k0 = at(...start);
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

  return (x: number, z: number, r = 0.3) => {
    for (let dz = -r; dz <= r; dz += cell) for (let dx = -r; dx <= r; dx += cell) if (state[at(x + dx, z + dz)] === 1) return true;

    return false;
  };
}

test('the school stands on its own ground: no house, lane, road, grove, paddy, temple or forest path inside its wall', () => {
  for (const p of PLOTS) {
    const { hw, front } = yardBounds(p);
    const r = Math.hypot(hw, front);
    assert.ok(Math.abs(p.x - SCHOOL.x) > SCHOOL.hx + r * 0.5 || Math.abs(p.z - SCHOOL.z) > SCHOOL.hz + r * 0.5, `house at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
  }

  for (let x = SCHOOL.x - SCHOOL.hx; x <= SCHOOL.x + SCHOOL.hx; x += 1) {
    for (let z = SCHOOL.z - SCHOOL.hz; z <= SCHOOL.z + SCHOOL.hz; z += 1) {
      assert.ok(!onRoad(x, z, 1) && !onLane(x, z, 1) && !groveAt(x, z, 1) && !inPaddy(x, z, 1) && !inCompound(x, z, 2), `${x}, ${z}`);
      assert.ok(trailNear(x, z, 12).distance > 8, `forest path near ${x}, ${z}`);
    }
  }

  assert.ok(LANES.length > 0 && GROVES.length > 0);
});

test('the school is walked into from its veranda through the open door of class I, not into the office', () => {
  const b = new Builder(true);
  const { floor, lamps, rooms, indoors } = buildSchool(b);
  const frame = { x: indoors[0]!, z: indoors[1]!, yaw: SCHOOL.yaw };
  const H = SCHOOL_BUILD.half;
  const D = SCHOOL_BUILD.depth;
  const one = rooms.find((r) => r.i === SCHOOL_BUILD.openRoom)!;
  const office = rooms.find((r) => r.i === 0)!;
  // From the veranda in front of class I's door
  const got = reach(b.solids, frame, floor, [-H, H, -D, D + SCHOOL_BUILD.veranda - 0.3], [one.x1 - 1.05, D + 1.0]);
  assert.ok(got(one.x1 - 1.05, D - 0.6), 'just inside the door');
  assert.ok(got(one.mid, 0.4), "the middle aisle of class I");
  assert.ok(got(-H + 1, D + 1.2), 'the veranda to its far end');
  assert.ok(!got(office.mid, 0), 'the office is locked');
  assert.equal(lamps.length, 1, 'one bulb on the veranda');
});
