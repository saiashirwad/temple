// The houses are buildings one walks into: every room that can be reached through doorways that
// are not shut doors is reached by the walker's capsule from the front of the house, against the
// real solids; every doorway is big enough for it; and the lights stay a modest few per house.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOUSE_PLANS } from '../src/content/interiors.ts';
import { buildVillage } from '../src/world/town/village/index.ts';
import { PLOTS } from '../src/world/town/town.ts';
import { heightAt } from '../src/world/terrain.ts';

const village = buildVillage();

/** The capsule: 0.28 m round, its foot riding up anything below ~0.36 m, 1.75 m tall. */
const RADIUS = 0.28;
const STEP = 0.36;
const TALL = 1.75;

test('every doorway in the plans lets the walker through', () => {
  for (const [kind, plan] of Object.entries(HOUSE_PLANS)) {
    for (const d of plan.doors) {
      assert.ok(d.width >= 0.8, `${kind} ${d.a}-${d.b} is ${d.width} m wide`);
      assert.ok(d.height >= 1.95, `${kind} ${d.a}-${d.b} is ${d.height} m high`);
    }
  }
});

test('every room one can walk into is reached from the front of its house', () => {
  const missed: string[] = [];

  PLOTS.forEach((p, pi) => {
    const rooms = village.rooms.filter((q) => q.plot === pi);

    if (!rooms.length) return;
    const c = Math.cos(p.yaw);
    const s = Math.sin(p.yaw);
    const toWorld = (x: number, z: number) => [p.x + x * c + z * s, p.z - x * s + z * c] as const;
    let top = -Infinity;

    for (const lx of [-p.w, 0, p.w]) for (const lz of [-p.d, 0, p.d]) top = Math.max(top, heightAt(...toWorld(lx, lz)));
    // The house's floor frame, as village.ts sets it
    const h = Math.abs(Math.sin(p.x * 41.37 + p.z * 17.91) * 24634.6345) % 1;
    const F = top + (p.kind === 'hut' ? 0.2 : p.kind === 'old' ? 0.45 + h * 0.35 : p.kind === 'tharavad' ? 0.45 : 0.3 + h * 0.3);
    const near = village.solids.filter((q) => Math.hypot(q.c[0] - p.x, q.c[2] - p.z) < Math.max(p.w, p.d) + 8);

    const blocked = (lx: number, lz: number, y: number) => {
      const [X, Z] = toWorld(lx, lz);

      for (const q of near) {
        if (q.kind === 'box') {
          if (q.c[1] + q.h[1] < F + y + STEP || q.c[1] - q.h[1] > F + y + TALL) continue;
          const ox = X - q.c[0];
          const oz = Z - q.c[2];
          const bx = ox * Math.cos(q.yaw) - oz * Math.sin(q.yaw);
          const bz = ox * Math.sin(q.yaw) + oz * Math.cos(q.yaw);

          if (Math.hypot(Math.max(Math.abs(bx) - q.h[0], 0), Math.max(Math.abs(bz) - q.h[2], 0)) < RADIUS) return true;
        } else if (q.c[1] + q.h >= F + y + STEP && q.c[1] <= F + y + TALL && Math.hypot(X - q.c[0], Z - q.c[2]) < q.r + RADIUS) return true;
      }

      return false;
    };

    const cell = 0.08;
    const x0 = -p.w - 2.5;
    const z0 = -p.d - 2.6;
    const nx = Math.ceil((2 * p.w + 5) / cell);
    const nz = Math.ceil((2 * p.d + 4.6) / cell);
    const state = new Uint8Array(nx * nz);
    const floorAt = (lx: number, lz: number) => rooms.find((q) => lx > q.x0 && lx < q.x1 && lz > q.z0 && lz < q.z1)?.y ?? rooms[0]!.y;
    const free = (i: number, j: number) => !blocked(x0 + i * cell, z0 + j * cell, floorAt(x0 + i * cell, z0 + j * cell));
    // Start anywhere along the veranda or sit-out just in front of the front wall
    const js = Math.floor((p.d + (p.kind === 'tharavad' ? 1.0 : 0.45) - z0) / cell);
    const stack: number[] = [];

    for (let i = 0; i < nx; i++) {
      if (free(i, js)) {
        stack.push(js * nx + i);
        state[js * nx + i] = 1;
      }
    }

    while (stack.length) {
      const k = stack.pop()!;
      const i = k % nx;
      const j = (k - i) / nx;

      for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]] as const) {
        if (a < 0 || b < 0 || a >= nx || b >= nz || state[b * nx + a]) continue;
        state[b * nx + a] = free(a, b) ? 1 : 2;

        if (state[b * nx + a] === 1) stack.push(b * nx + a);
      }
    }

    for (const q of rooms) {
      if (q.closed || !q.entered) continue;
      let ok = false;

      for (let i = Math.ceil((q.x0 - x0) / cell); i <= (q.x1 - x0) / cell && !ok; i++) {
        for (let j = Math.ceil((q.z0 - z0) / cell); j <= (q.z1 - z0) / cell && !ok; j++) ok = state[j * nx + i] === 1;
      }

      if (!ok) missed.push(`plot ${pi} (${p.kind}) ${q.id}`);
    }
  });

  assert.deepEqual(missed, []);
});

test('the town keeps a modest number of room lights, and none in a dark house', () => {
  const lit = village.rooms.filter((q) => q.lit);
  const houses = new Set(village.rooms.map((q) => q.plot));
  assert.ok(lit.length >= 40 && lit.length <= 110, `${lit.length} lit rooms`);
  assert.ok(lit.length <= houses.size * 3.2, `${lit.length} lit rooms in ${houses.size} houses`);
  // Nobody up in a dark house
  assert.deepEqual(village.rooms.filter((q) => q.lit && !PLOTS[q.plot]!.lit), []);
});

test('the forest bungalow is walked into: front room, bedroom, bath and dining room', async () => {
  const { Builder } = await import('../src/render/geo.ts');
  const { buildBungalow, BUNGALOW } = await import('../src/world/trail/bungalow.ts');
  const { BUNGALOW_INTERIOR } = await import('../src/content/interiors.ts');
  const b = new Builder(true);
  buildBungalow(b);
  const { x, z, yaw, floor } = BUNGALOW;
  const toWorld = (lx: number, lz: number) => [x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z - lx * Math.sin(yaw) + lz * Math.cos(yaw)] as const;
  const F = floor + BUNGALOW_INTERIOR.floorY;

  const blocked = (lx: number, lz: number) => {
    const [X, Z] = toWorld(lx, lz);

    return b.solids.some((q) => {
      if (q.kind !== 'box') return q.c[1] + q.h >= F + STEP && q.c[1] <= F + TALL && Math.hypot(X - q.c[0], Z - q.c[2]) < q.r + RADIUS;

      if (q.c[1] + q.h[1] < F + STEP || q.c[1] - q.h[1] > F + TALL) return false;
      const ox = X - q.c[0];
      const oz = Z - q.c[2];
      const bx = ox * Math.cos(q.yaw) - oz * Math.sin(q.yaw);
      const bz = ox * Math.sin(q.yaw) + oz * Math.cos(q.yaw);

      return Math.hypot(Math.max(Math.abs(bx) - q.h[0], 0), Math.max(Math.abs(bz) - q.h[2], 0)) < RADIUS;
    });
  };

  const cell = 0.08;
  const x0 = -7;
  const z0 = -5;
  const nx = 175;
  const nz = 160;
  const state = new Uint8Array(nx * nz);
  // From the veranda in front of the door
  const stack = [Math.round((5.5 - z0) / cell) * nx + Math.round(-x0 / cell)];
  state[stack[0]!] = 1;

  while (stack.length) {
    const k = stack.pop()!;
    const i = k % nx;
    const j = (k - i) / nx;

    for (const [a, c] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]] as const) {
      if (a < 0 || c < 0 || a >= nx || c >= nz || state[c * nx + a]) continue;
      state[c * nx + a] = blocked(x0 + a * cell, z0 + c * cell) ? 2 : 1;

      if (state[c * nx + a] === 1) stack.push(c * nx + a);
    }
  }

  const reached = BUNGALOW_INTERIOR.rooms.filter((r) => {
    for (let i = Math.ceil((r.x[0] - x0) / cell); i < (r.x[1] - x0) / cell; i++) for (let j = Math.ceil((r.z[0] - z0) / cell); j < (r.z[1] - z0) / cell; j++) if (state[j * nx + i] === 1) return true;

    return false;
  }).map((r) => r.id);

  // The store's door is kept shut
  assert.deepEqual(reached, ['front', 'bed', 'bath', 'dining']);
});
