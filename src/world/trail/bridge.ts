// The river where the path crosses it, and the hanging bridge over the ravine: the kind the
// Forest Department strings across streams in the Ghats. Concrete posts painted green at each
// end, steel cables sagging between them, hangers down to a deck of wooden planks laid across
// steel stringers. Planks are solid one by one, so the deck you walk on sags with the cables,
// and an unseen wall each side at hand height keeps you on it.

import { Builder, hex, P, type Mat, type V3 } from '../../render/geo.ts';
import { rng } from '../../math/random.ts';
import { M } from '../../content/world.ts';
import { heightAt, riverCut } from '../terrain.ts';
import { PATCH, riverLevel, riverPoint, WATER_HALF } from './river.ts';
import { riverStones } from './river-stones.ts';
import { trailAt } from './trail.ts';

const WATER: Mat = { color: hex(0x0b1210), roughness: 0.05, pattern: P.RIVER };
const PLANK: Mat = { color: hex(0x6a5440), roughness: 0.85, pattern: P.WOOD };
const POST: Mat = { color: hex(0x34483a), roughness: 0.85, pattern: P.CONCRETE };
const CABLE: Mat = { color: hex(0x2a2a28), roughness: 0.45, metallic: 0.7, pattern: P.STEEL };
const MESH: Mat = { color: hex(0x6a6c68), roughness: 0.5, metallic: 0.7, pattern: P.STEEL };
const ROCK: Mat = { color: hex(0x4a4640), roughness: 0.7, pattern: P.GRANITE };

/** The bridge: where it starts on the path, which way it runs, and its two ends. */
/** @bakeWorldValue */
export const BRIDGE = (() => {
  const c = trailAt(520);
  const hx = Math.sin(c.heading);
  const hz = Math.cos(c.heading);

  // Out from the river along the path until the ravine is behind, then a metre on firm ground
  const end = (dir: number) => {
    let t = 0;

    while (t < 40 && riverCut(c.x + hx * t * dir, c.z + hz * t * dir) > 0.12) t += 0.25;

    return t + 1.2;
  };

  const a = end(-1);
  const b = end(1);
  const groundAt = (t: number) => heightAt(c.x + hx * t, c.z + hz * t);

  return { x: c.x, z: c.z, heading: c.heading, a, b, ya: groundAt(-a) + 0.14, yb: groundAt(b) + 0.14, half: 0.62 };
})();

/** Along the bridge from its middle, and across it. */
export function bridgeLocal(x: number, z: number) {
  const dx = x - BRIDGE.x;
  const dz = z - BRIDGE.z;
  const s = Math.sin(BRIDGE.heading);
  const c = Math.cos(BRIDGE.heading);

  return { along: dx * s + dz * c, across: dx * c - dz * s };
}

/** Whether x, z is on the bridge's deck. */
export function onBridge(x: number, z: number, margin = 0) {
  const { along, across } = bridgeLocal(x, z);

  return Math.abs(across) < BRIDGE.half + margin && along > -BRIDGE.a - margin && along < BRIDGE.b + margin;
}

/** The deck's height `t` metres along from the middle: straight between the ends, sagging. */
const deckAt = (t: number) => {
  const { a, b, ya, yb } = BRIDGE;
  const f = (t + a) / (a + b);

  return ya + (yb - ya) * f - 0.32 * (1 - (2 * f - 1) ** 2);
};

// Rough-dressed granite for footings, each block a shade of its own
const FOOTING = [0x5a564f, 0x4f4c46, 0x625d55, 0x56524a].map((c): Mat => ({ color: hex(c), roughness: 0.7, pattern: P.GRANITE }));

/**
 * The landing's footing in the bridge's frame: a course of rubble granite under the laterite,
 * the bank soil washed out from its river face so 20-45 cm of it shows, the stones the monsoon
 * has prised loose spilled down the slope below, and a root or two bared by the same erosion.
 * Seen only; the walker's footing stays the landing and the path.
 */
function landingFooting(b: Builder, t: number, dir: number, half: number, groundAt: (lx: number, lz: number) => number) {
  const r = rng(dir > 0 ? 211 : 223);
  const w = half + 0.45;
  const face = t - dir * 1.25;

  b.open(() => {
    // Blocks round the three faces away from the path: the river face and both sides
    const ring: [number, number, number][] = [];

    for (let x = -w; x <= w + 0.01; x += 0.42 + r() * 0.12) ring.push([x, face, 0]);

    for (const side of [-1, 1]) for (let z = 0.2; z < 1.9; z += 0.4 + r() * 0.15) ring.push([side * w, face + dir * z, Math.PI / 2]);

    for (const [x, z, turn] of ring) {
      const g = groundAt(x, z);
      // Deeper scour on the river face than along the sides
      const bared = z === face ? 0.2 + r() * 0.25 : 0.08 + r() * 0.14;
      // Two courses showing where the scour is deepest; the lowest always runs into the soil
      const courses = bared > 0.3 ? 2 : 1;
      const h = (bared + 0.1) / (2 * courses);
      const len = 0.2 + r() * 0.07, deep = 0.16 + r() * 0.08;

      for (let c = 0; c < courses; c++) {
        b.with({ at: [x + c * (r() - 0.5) * 0.1, 0, z - c * dir * 0.03], yaw: turn + (r() - 0.5) * 0.14 }, () =>
          b.box(FOOTING[Math.floor(r() * FOOTING.length)]!, [0, g + bared - h - c * (2 * h + 0.012), 0], [len * (1 - c * 0.1), h, deep]));
      }
    }

    // Loose footing stones and spoil down the slope toward the water
    for (let i = 0; i < 14; i++) {
      const x = (r() - 0.5) * (w * 2 + 1.2);
      const z = face - dir * (0.3 + r() ** 1.6 * 3.5);
      const size = 0.08 + r() * 0.18;
      const g = groundAt(x, z);
      b.with({ at: [x, 0, z], yaw: r() * 6.28 }, () => b.blob(FOOTING[Math.floor(r() * FOOTING.length)]!, [0, g + size * 0.25, 0], [size * (1 + r() * 0.4), size * (0.55 + r() * 0.3), size], 6, 4, 0.2));
    }

    // Roots bared along the scoured face, running under the footing
    for (let i = 0; i < 3; i++) {
      const x0 = (r() - 0.5) * w * 2.4;
      const pts: V3[] = [];

      for (let k = 0; k <= 4; k++) {
        const x = x0 + (k / 4 - 0.5) * (1.4 + r() * 0.8);
        const z = face - dir * (0.08 + r() * 0.12);
        pts.push([x, groundAt(x, z) + 0.03 + Math.sin(k / 4 * Math.PI) * 0.05, z]);
      }

      const girth = 0.025 + r() * 0.035;
      b.sweep(M.wood, pts, [girth, girth, girth * 0.9, girth * 0.7, girth * 0.4], 6);
    }
  });
}

/**
 * The last few metres of path down to each landing, worn into the bank: roots of the bank's
 * trees laid bare across its edges and, polished by feet and half sunk, across the tread itself;
 * stones the rain has washed out of the soil along its sides. Seen only.
 */
function approaches(b: Builder) {
  const r = rng(239);
  const { a, b: bEnd } = BRIDGE;

  b.open(() => {
    for (const [from, to] of [[520 - a - 10, 520 - a - 0.6], [520 + bEnd + 0.6, 520 + bEnd + 10]] as const) {
      for (let t = from; t < to; t += 0.9 + r() * 1.6) {
        const c = trailAt(t);
        const ax = Math.sin(c.heading), az = Math.cos(c.heading);

        const at = (along: number, off: number, lift: number): V3 => {
          const x = c.x + ax * along + az * off, z = c.z + az * along - ax * off;

          return [x, heightAt(x, z) + lift, z];
        };

        const side = r() < 0.5 ? -1 : 1;

        if (r() < 0.55) {
          // A root out of the bank, over the path's edge and down into the tread
          const girth = 0.025 + r() * 0.045;
          const cross = r() < 0.3;
          const skew = (r() - 0.5) * 0.9;
          const pts = [at(0, side * (2.0 + r() * 0.6), girth * 0.4), at(skew * 0.5, side * 1.25, girth * 0.7 + 0.03), at(skew, side * (cross ? -0.9 : 0.65), girth * 0.25)];
          const thin = cross ? Math.min(girth, 0.032) : girth;
          b.sweep(M.wood, pts, [thin * 1.2, thin, thin * 0.6], 6);
        } else {
          // A stone washed out of the soil at the path's side, most of it still in the ground
          const size = 0.07 + r() * 0.2;
          const p = at((r() - 0.5) * 0.6, side * (1.05 + r() * 0.8), 0);
          b.with({ at: [p[0], 0, p[2]], yaw: r() * 6.28 }, () => b.blob(FOOTING[Math.floor(r() * FOOTING.length)]!, [0, p[1] - size * 0.15, 0], [size * (1.1 + r() * 0.4), size * (0.45 + r() * 0.3), size], 6, 4, 0.25));
        }
      }
    }
  });
}

export function buildRiver(b: Builder) {
  // ---- the water: one sheet along the patch, flat across, falling downstream
  const len = PATCH.length;
  const rows = Math.round((len * 2) / 2);
  b.surface(WATER, 3, rows, (u, v) => {
    const s = -len + v * len * 2;
    const [x, z] = riverPoint(s, (u - 0.5) * 2 * (WATER_HALF + 3.2));

    return [x, riverLevel(s), z];
  });
  riverStones(b);
  approaches(b);

  // ---- the bridge, built in its own frame: z along the path, x across
  const { x: bx, z: bz, heading, a, b: bEnd, ya, yb, half } = BRIDGE;
  const cy = Math.cos(heading);
  const sy = Math.sin(heading);
  const world = (lx: number, y: number, lz: number): V3 => [bx + lx * cy + lz * sy, y, bz - lx * sy + lz * cy];

  const groundAt = (lx: number, lz: number) => {
    const [x, , z] = world(lx, 0, lz);

    return heightAt(x, z);
  };

  b.with({ at: [bx, 0, bz], yaw: heading }, () => {
    // Landings of concrete at each end, from the ground up to the deck
    for (const [t, y, dir] of [[-a, ya, -1], [bEnd, yb, 1]] as const) {
      const g = groundAt(0, t);
      const low = Math.min(g, groundAt(0, t - dir)) - 0.4;
      b.box(M.lateriteDark, [0, (y + low) / 2, t - dir * 0.2], [half + 0.35, (y - low) / 2, 1.0], 'y-');
      landingFooting(b, t, dir, half, groundAt);

      // Posts, a beam across their tops, the main cables' anchors behind on the ground
      for (const side of [-1, 1]) {
        b.box(POST, [side * (half + 0.18), y + 1.2, t - dir * 0.6], [0.13, 1.25, 0.13]);
        b.box(POST, [side * (half + 0.18), y + 2.5, t - dir * 0.6], [0.16, 0.06, 0.16]);
        const ax = side * (half + 0.4);
        const az = t + dir * 2.8;
        const ag = groundAt(ax, az);
        // Battered laterite courses, a granite coping and a steel anchor saddle.
        b.block([ax, ag + 0.18, az], [0.37, 0.36, 0.40]);
        b.open(() => {
          for (let course = 0; course < 4; course++) {
            const w = 0.42 - course * 0.022;
            const split = course % 2 === 0 ? -0.07 : 0.10;
            const h = ag - 0.1 + course * 0.165;
            b.box(M.lateriteDark, [ax + (split - w) * 0.5, h, az], [(w + split) * 0.5 - 0.006, 0.08, w], 'y-');
            b.box(M.laterite, [ax + (split + w) * 0.5, h, az], [(w - split) * 0.5 - 0.006, 0.08, w], 'y-');
          }

          b.box(ROCK, [ax, ag + 0.52, az], [0.38, 0.055, 0.38]);
          b.box(M.steel, [ax, ag + 0.59, az], [0.15, 0.022, 0.12]);

          for (const bolt of [-0.10, 0.10]) b.box(CABLE, [ax + bolt, ag + 0.625, az], [0.026, 0.018, 0.026]);
        });
        b.bar(CABLE, [side * (half + 0.18), y + 2.4, t - dir * 0.6], [ax, ag + 0.61, az], 0.018);
      }

      b.box(POST, [0, y + 2.42, t - dir * 0.6], [half + 0.3, 0.08, 0.1]);
    }

    // Steel stringers under the planks, edge to edge, and the planks across them
    const from = -a + 0.6;
    const to = bEnd - 0.6;

    const edge = (side: number, lift: number): V3[] => {
      const pts: V3[] = [];

      for (let i = 0; i <= 24; i++) {
        const t = -a + (i / 24) * (a + bEnd);
        pts.push([side, deckAt(t) + lift, t]);
      }

      return pts;
    };

    for (const side of [-half + 0.05, half - 0.05]) b.sweep(CABLE, edge(side, -0.07), Array.from({ length: 25 }, () => 0.03), 4);
    const plankR = rng(7);
    // Seen only: the walker stands on the level deck pieces below, which cover the same span.
    // Rough-sawn planks as the Forest Department lays them: 18-24 cm wide, 3.5-5 cm thick, gaps
    // of 2-4 cm; years of monsoon turn most of them grey, the replaced ones still brown, some
    // cupped or a little short, nailed down not quite square
    b.open(() => {
      let t = from;

      while (t < to) {
        const w = 0.18 + plankR() * 0.06;
        const m = t + w / 2;
        const tilt = (plankR() - 0.5) * 0.05;
        const age = plankR();
        const grey = age < 0.18 ? 1.08 : 0.75 + plankR() * 0.2;
        const tint: V3 = age < 0.18 ? PLANK.color : [PLANK.color[0] * grey * 0.92, PLANK.color[1] * grey * 0.98, PLANK.color[2] * grey * 1.08];
        const mat: Mat = { ...(age > 0.9 ? M.wood : PLANK), color: age > 0.9 ? M.wood.color : tint };
        const thick = 0.0175 + plankR() * 0.0075;
        const short = plankR() < 0.08 ? 0.06 + plankR() * 0.08 : 0;
        const shift = (plankR() - 0.5) * 0.04;
        b.with({ at: [shift + (plankR() < 0.5 ? short : -short) / 2, 0, Math.min(m, to)], yaw: tilt }, () => b.box(mat, [0, deckAt(m) - thick, 0], [half - short / 2, thick, w / 2]));
        t += w + 0.02 + plankR() * 0.02;
      }
    });
    // The main cables: from post top, sagging to just above hand height in the middle
    const topA = ya + 2.4;
    const topB = yb + 2.4;

    const cableAt = (t: number) => {
      const f = (t + a - 0.6) / (a + bEnd - 1.2);

      return topA + (topB - topA) * f - 1.75 * (1 - (2 * f - 1) ** 2);
    };

    for (const side of [-1, 1]) {
      const x = side * (half + 0.18);
      const main: V3[] = [];
      const rail: V3[] = [];
      const mid: V3[] = [];

      for (let i = 0; i <= 32; i++) {
        const t = -a + 0.6 + (i / 32) * (a + bEnd - 1.2);
        main.push([x, cableAt(t), t]);
        rail.push([x * 0.97, deckAt(t) + 1.0, t]);
        mid.push([x * 0.96, deckAt(t) + 0.5, t]);
      }

      b.sweep(CABLE, main, Array.from({ length: 33 }, () => 0.022), 5);
      b.sweep(CABLE, rail, Array.from({ length: 33 }, () => 0.016), 4);
      b.sweep(CABLE, mid, Array.from({ length: 33 }, () => 0.01), 4);

      // Hangers down from the main cable to the deck's edge, every half metre
      for (let t = -a + 1.1; t < bEnd - 1.0; t += 0.5) {
        const top = cableAt(t);

        if (top < deckAt(t) + 0.3) continue;
        b.bar(CABLE, [x, top, t], [side * (half - 0.02), deckAt(t) - 0.05, t], 0.007);
      }

      // Galvanised diamond wire mesh laced between the deck edge and the hand cable, as the
      // Department's hanging bridges have it so nothing slips through: 25 cm diamonds, gone dull
      b.open(() => {
        const step = 0.25;
        const mx = side * (half + 0.12);

        for (const dir of [1, -1]) {
          for (let t = from - 0.9; t < to; t += step) {
            const t0 = Math.max(from, t);
            const t1 = Math.min(to, t + 0.9);

            if (t1 - t0 < 0.05) continue;
            // Each wire runs 0.9 m along the span as it climbs 0.9 m, cut to the span's ends
            const y = (tt: number) => (dir > 0 ? (tt - t) : (t + 0.9 - tt)) + 0.05;
            b.bar(MESH, [mx, deckAt(t0) + y(t0), t0], [mx, deckAt(t1) + y(t1), t1], 0.0045);
          }
        }
      });
    }
  });

  // Unseen walls each side at hand height, a few metres each, so nobody falls off
  for (let t = -a + 0.6; t < bEnd - 0.6; t += 1.5) {
    const m = t + 0.75;

    for (const side of [-1, 1]) {
      const c = world(side * (half + 0.12), deckAt(m) + 0.6, m);
      b.solids.push({ kind: 'box', c, h: [0.06, 0.75, 0.8], yaw: heading, high: true });
    }
  }

  // The deck as the walker feels it, in short level pieces following the sag; the planks
  // themselves are too high over the ravine floor for the physics to keep
  for (let t = -a + 0.6; t < bEnd - 0.6; t += 0.4) {
    const m = t + 0.2;
    b.solids.push({ kind: 'box', c: world(0, deckAt(m) - 0.06, m), h: [half, 0.06, 0.22], yaw: heading, high: true });
  }
}
