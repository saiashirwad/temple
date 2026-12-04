import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Builder } from '../src/render/geo.ts';
import { buildBungalow, BUNGALOW, outhouseAt, OUTHOUSE_SMOKE } from '../src/world/trail/bungalow.ts';
import { heightAt } from '../src/world/terrain.ts';
import placement from '../src/content/bungalow-placement.json';

const RADIUS = 0.3;
const b = new Builder(true);
const built = buildBungalow(b);
const { x, z, yaw, floor } = BUNGALOW;
const c = Math.cos(yaw);
const s = Math.sin(yaw);
const toWorld = (lx: number, lz: number) => [x + lx * c + lz * s, z - lx * s + lz * c] as const;

/** Whether a walker standing at `f` here bumps into something put up by the compound (not the house). */
function blocked(lx: number, lz: number, f: number) {
  const [X, Z] = toWorld(lx, lz);

  return b.solids.some((q) => {
    const dx = q.c[0] - x;
    const dz = q.c[2] - z;
    const qx = dx * c - dz * s;
    const qz = dx * s + dz * c;

    // The house, its plinth and front steps are the house-shell test's
    if (Math.abs(qx) < 7.2 && qz > -5 && qz < 11.5) return false;

    if (q.kind !== 'box') return q.c[1] + q.h >= f + 0.36 && q.c[1] <= f + 1.7 && Math.hypot(X - q.c[0], Z - q.c[2]) < q.r + RADIUS;

    if (q.c[1] + q.h[1] < f + 0.36 || q.c[1] - q.h[1] > f + 1.7) return false;
    const ox = X - q.c[0];
    const oz = Z - q.c[2];
    const bx = ox * Math.cos(q.yaw) - oz * Math.sin(q.yaw);
    const bz = ox * Math.sin(q.yaw) + oz * Math.cos(q.yaw);

    return Math.hypot(Math.max(Math.abs(bx) - q.h[0], 0), Math.max(Math.abs(bz) - q.h[2], 0)) < RADIUS;
  });
}

const clear = (pts: [number, number][], f?: number) => {
  const hits: string[] = [];

  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i]!;
    const [bx, bz] = pts[i + 1]!;
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.1);

    for (let k = 0; k <= n; k++) {
      const lx = ax + ((bx - ax) * k) / n;
      const lz = az + ((bz - az) * k) / n;
      const [X, Z] = toWorld(lx, lz);

      if (blocked(lx, lz, f ?? heightAt(X, Z))) hits.push(`${lx.toFixed(1)},${lz.toFixed(1)}`);
    }
  }

  return hits;
};

test('the path comes in through the open gate, and the yard can be walked round to the kitchen and the well', () => {
  assert.deepEqual(clear([[0.25, 20], [0.2, 11.6]]), [], 'through the gate');
  assert.deepEqual(clear([[0, 9], [7.5, 8], [7.6, 0], [7.4, -3.85]]), [], 'round the right side to the kitchen steps');
  assert.deepEqual(clear([[7.4, -2.0], [5, -5.6], [3.4, -6.3]]), [], 'behind the house to the well');
  assert.deepEqual(clear([[0, 9], [-7.5, 8], [-7.6, -5.8], [2, -6.0]]), [], 'round the left side');
});

test('the kitchen is walked into through its door, and its floor is clear to the hearth', () => {
  const o = outhouseAt();
  const F = floor + o.fl;
  assert.deepEqual(clear([[o.cx - o.hx + 0.25, o.cz + 0.55], [o.cx + 0.4, o.cz + 0.55], [o.cx + 0.2, o.cz - 0.5]], F), []);
});

test('the fence keeps the walker in but for the gate', () => {
  const { left, right, back, front } = placement.compound.fence;
  // Out through each side, a little off any post, on the ground there
  const ways: [number, number][][] = [[[-7, 5], [left - 1.5, 5]], [[10, 6], [right + 1.5, 6]], [[-3, -8], [-3, back - 1.5]], [[-5, 11], [-5, front + 1.5]], [[6, 12.5], [9, front + 1.5]]];

  for (const way of ways) assert.ok(clear(way).length > 0, `walked out ${JSON.stringify(way)}`);
});

test('one new light, the embers; the kitchen smoke leaves from the chimney top above its roof', () => {
  assert.equal(built.lamps.length, 6);
  const o = outhouseAt();
  assert.ok(o.chimney[1] - o.fl > 3, 'chimney top over 3 m above the kitchen floor');
  const [X, Z] = toWorld(o.chimney[0], o.chimney[2]);
  assert.ok(Math.hypot(OUTHOUSE_SMOKE[0] - X, OUTHOUSE_SMOKE[2] - Z) < 1e-6);
  assert.ok(OUTHOUSE_SMOKE[1] - heightAt(X, Z) > 3);
});
