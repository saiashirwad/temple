// The temple yard: the walk round the shrine and round the cloister laid in loose granite slabs
// with grass in the gaps, stone lamps (kalvilakku) along the outer walk, hanging brass lamps on
// the cloister front, the small offering stones round the shrine, a laterite well, a tulsi stand,
// an uruli of floating flowers, and outside the wall a serpent grove with its naga stones.

import { Builder, hex, P, type Mat, type V3 } from '../../render/geo.ts';
import { rng } from '../../math/random.ts';
import type { Lamp } from './temple.ts';
import { heightAt } from '../terrain.ts';
import { floatingLeaf } from '../trail/river-stones.ts';
import { nearestLane } from './town.ts';
import dressing from '../../content/surface-dressing.json';
import { KAVU_FLOOR, KAVU_LAMP, KAVU_MOUND, KAVU_WALL, NAGA_STONES } from '../../content/grove.ts';
import { CLOISTER, COMPOUND, GROUND, M, SHRINE } from '../../content/world.ts';

const OIL: V3 = [1, 0.52, 0.18];
const G = GROUND;

const FLOWERS = [
  { color: hex(0xe8a020), roughness: 0.7, pattern: P.FLOWER },
  { color: hex(0xd8401a), roughness: 0.7, pattern: P.FLOWER },
  { color: hex(0xf0ece0), roughness: 0.7, pattern: P.FLOWER },
];

const WATER = { color: hex(0x050806), roughness: 0.05, pattern: P.PLAIN };
const ROPE = { color: hex(0x6a5a3a), roughness: 0.9, pattern: P.PLAIN };
const VERMILION = { color: hex(0xb01810), roughness: 0.8, pattern: P.PLAIN };

/** The outer walk, inside the compound wall. */
export const OUTER = { x: 11, z0: -12.8, z1: 12.8 };

/** The inner walk, round the shrine inside the cloister. */
export const INNER = { x: 3.5, z0: -5.3, z1: 2.8 };
export const TULSI: V3 = [-3.0, G, 14.6];
export const SERPENT_GROVE: V3 = [-24, G, -10];

export function buildGrounds() {
  const b = new Builder(true);
  const lamps: Lamp[] = [];
  const r = rng(77);
  /** Where grass can grow up through the gaps, for the planting. */
  const gaps: V3[] = [];

  /** A brass cup and its flame; the seed ties the flame to the light it throws. */
  let seed = 0;

  const cup = (p: V3, size = 1) => {
    const s = size;
    b.lathe(M.brass, [p[0], p[1] - 0.035 * s, p[2]], [[0, 0], [0.012 * s, 0], [0.014 * s, 0.008 * s], [0.03 * s, 0.02 * s], [0.036 * s, 0.034 * s], [0.03 * s, 0.036 * s], [0, 0.03 * s]], 8);
    b.seeded(seed, () => b.flame(M.flame, [p[0], p[1] - 0.004 * s, p[2]], 0.05 * s));
  };

  const lit = (s: number) => {
    seed = s;

    return s;
  };

  // ---------------------------------------------------------------- slab walks
  const walk = (a: [number, number], c: [number, number], width: number) => {
    const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const dir = [(c[0] - a[0]) / L, (c[1] - a[1]) / L] as const;
    const yaw = Math.atan2(dir[0], dir[1]);
    let s = 0;

    while (s < L) {
      const l = 0.55 + r() * 0.5;
      const gap = 0.06 + r() * 0.18;
      const rows = width > 1.3 && r() < 0.6 ? 2 : 1;

      for (let k = 0; k < rows; k++) {
        if (r() < 0.07) continue; // a missing slab, earth showing
        const w = rows === 2 ? width / 2 - 0.05 : width;
        const off = rows === 2 ? (k - 0.5) * (width / 2) : 0;
        const m = s + l / 2;
        const cx = a[0] + dir[0] * m + dir[1] * off;
        const cz = a[1] + dir[1] * m - dir[0] * off;
        const top = 0.025 + r() * 0.045;
        b.with({ at: [cx, G, cz], yaw: yaw + (r() - 0.5) * 0.08 }, () => b.box(M.granite, [0, top - 0.06, 0], [(w / 2) * (0.92 + r() * 0.08), 0.06, l / 2], 'y-'));
      }

      const gx = a[0] + dir[0] * (s + l + gap / 2);
      const gz = a[1] + dir[1] * (s + l + gap / 2);

      if (r() < 0.45) gaps.push([gx + dir[1] * (r() - 0.5) * width, G, gz - dir[0] * (r() - 0.5) * width]);
      s += l + gap;
    }
  };

  const { x: ox, z0: oz0, z1: oz1 } = OUTER;
  walk([-ox, oz0], [ox, oz0], 1.5);
  walk([ox, oz0 + 0.9], [ox, oz1], 1.5);
  walk([ox - 0.9, oz1], [1.8, oz1], 1.5);
  walk([-1.8, oz1], [-ox + 0.9, oz1], 1.5);
  walk([-ox, oz1], [-ox, oz0 + 0.9], 1.5);
  walk([-0.0, oz1 + 0.6], [0, COMPOUND.z1 - 2.9], 1.4);
  const { x: ix, z0: iz0, z1: iz1 } = INNER;
  walk([-ix, iz0], [ix, iz0], 1.1);
  walk([ix, iz0 + 0.6], [ix, iz1], 1.1);
  walk([-ix, iz1], [-ix, iz0 + 0.6], 1.1);

  // ---------------------------------------------------------------- stone lamps along the outer walk
  const kal = (x: number, z: number, phase: number) => {
    lit((phase * 0.061) % 0.45);
    b.with({ at: [x, G, z], yaw: 0 }, () => {
      b.box(M.granite, [0, 0.12, 0], [0.32, 0.12, 0.32], 'y-');
      b.tube(M.granite, [0, 0.24, 0], 0.13, 0.11, 1.05, 8, { smooth: false });
      b.lathe(M.granite, [0, 1.29, 0], [[0.1, 0], [0.24, 0.06], [0.26, 0.12], [0.2, 0.14], [0, 0.14]], 10);
      cup([0, 1.46, 0], 1.6);
    });
    lamps.push({ position: [x, G + 1.65, z], color: OIL, intensity: 1.4, range: 6, seed });
  };

  for (const [i, z] of [-9, -1, 7].entries()) {
    kal(-ox - 1.3, z, i);
    kal(ox + 1.3, z, i + 3);
  }

  kal(-6, oz0 - 1.3, 7);
  kal(6, oz0 - 1.3, 8);

  // ---------------------------------------------------------------- hanging lamps on the cloister front
  for (const x of [-5.8, -3.6, 3.6, 5.8]) {
    lit(((x + 6) * 0.037) % 0.45);
    const z = CLOISTER.z1 + 0.9;
    const y = G + CLOISTER.height - 0.05;
    b.tube(M.brass, [x, y - 0.85, z], 0.005, 0.005, 0.85, 3);
    b.lathe(M.brass, [x, y - 1.0, z], [[0, 0], [0.1, 0.04], [0.14, 0.09], [0.12, 0.11], [0.03, 0.12], [0.02, 0.18], [0, 0.18]], 12);

    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      cup([x + Math.sin(a) * 0.12, y - 0.88, z + Math.cos(a) * 0.12], 1.1);
    }

    lamps.push({ position: [x, G + CLOISTER.height - 0.7, z], color: OIL, intensity: 1.2, range: 5, seed });
  }

  // ---------------------------------------------------------------- small offering stones round the shrine
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = SHRINE[0] + Math.sin(a) * 4.2;
    const z = SHRINE[2] + Math.cos(a) * 3.5;

    if (z > 1.6) continue;
    b.with({ at: [x, G, z], yaw: a }, () => {
      b.box(M.granite, [0, 0.06, 0], [0.22, 0.06, 0.22], 'y-');
      b.lathe(M.granite, [0, 0.12, 0], [[0.16, 0], [0.12, 0.06], [0.15, 0.12], [0.06, 0.2], [0, 0.22]], 10);

      // Rice and flowers left on it
      for (let k = 0; k < 3; k++) b.blob(FLOWERS[k % 3]!, [(r() - 0.5) * 0.12, 0.32, (r() - 0.5) * 0.12], [0.025, 0.015, 0.025], 5, 3);
    });
  }

  // ---------------------------------------------------------------- the well, in the north-east corner
  {
    const at: V3 = [12.9, G, -14.9];
    b.with({ at, yaw: 0 }, () => {
      b.tube(M.laterite, [0, -0.6, 0], 0.95, 0.95, 1.45, 18, { smooth: false });
      b.tube(M.dark, [0, -0.6, 0], 0.72, 0.72, 1.46, 18, { smooth: false });
      b.disc(WATER, [0, -0.3, 0], 0.72, 18, 1);
      b.tube(M.granite, [0, 0.85, 0], 0.98, 0.98, 0.06, 18, { cap: false });

      // The pulley frame and its rope and bucket
      for (const s of [-1, 1]) b.box(M.wood, [s * 0.85, 1.6, 0], [0.06, 0.75, 0.06]);
      b.box(M.wood, [0, 2.33, 0], [0.95, 0.05, 0.05]);
      b.tube(M.wood, [0, 2.18, 0], 0.09, 0.09, 0.08, 10, { cap: true, bottom: true });
      b.tube(ROPE, [0.09, 1.3, 0], 0.008, 0.008, 0.9, 3);
      b.tube(M.brass, [0.09, 1.1, 0], 0.08, 0.11, 0.2, 10, { bottom: true });
      b.prop('bucket', [1.35, 0, 0.4], 0.5);
      b.prop('claypot', [-1.3, 0, 0.7], 2.2, 0.7);
    });
  }

  // ---------------------------------------------------------------- the tulsi stand (tulsi thara)
  b.with({ at: TULSI, yaw: 0 }, () => {
    b.box(M.laterite, [0, 0.2, 0], [0.55, 0.2, 0.55], 'y-');
    b.box(M.plaster, [0, 0.6, 0], [0.38, 0.2, 0.38], 'y-');
    b.frustum(M.plaster, [0, 0, 0], [0.42, 0.42], [0.48, 0.48], 0.8, 0.92, '');
    b.box(M.dark, [0, 0.925, 0], [0.4, 0.004, 0.4]);
    // A little niche lamp on its front
    lit(0.21);
    cup([0, 0.48, 0.42], 1.3);
  });
  lamps.push({ position: [TULSI[0], G + 0.6, TULSI[2] + 0.5], color: OIL, intensity: 0.6, range: 3, seed: 0.21 });

  // ---------------------------------------------------------------- the uruli: a wide brass bowl with flowers floating
  b.with({ at: [3.5, G, 7.2], yaw: 0 }, () => {
    b.lathe(M.brass, [0, 0, 0], [[0, 0], [0.2, 0.0], [0.5, 0.08], [0.62, 0.2], [0.64, 0.24], [0.6, 0.25], [0, 0.18]], 22);
    b.disc(WATER, [0, 0.2, 0], 0.58, 18, 1);

    for (let k = 0; k < 30; k++) {
      const a = r() * 6.3;
      const o = Math.sqrt(r()) * 0.5;
      b.blob(FLOWERS[k % 3]!, [Math.sin(a) * o, 0.21, Math.cos(a) * o], [0.04, 0.015, 0.04], 6, 3, 0.3);
    }

    lit(0.27);

    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * 6.3 + 0.4;
      cup([Math.sin(a) * 0.25, 0.25, Math.cos(a) * 0.25], 1.1);
    }
  });
  lamps.push({ position: [3.5, G + 0.5, 7.2], color: OIL, intensity: 0.5, range: 2.5, seed: 0.27 });
  // Brass vessels set down beside it: a lidded pot, a flat pan, a little vase of water
  b.prop('brasspot', [4.45, G, 7.7], 0.4, 0.8);
  b.prop('brasspot2', [4.5, G, 6.7], 1.1);
  b.prop('brassvase', [2.55, G, 7.6], 0, 1.2);
  b.prop('diya', [2.7, G, 6.8], 0.3, 0.9);

  // ---------------------------------------------------------------- the serpent grove (sarpa kavu)
  serpentGrove(b, lamps);

  return { model: b.model(), lamps, gaps, props: b.props, solids: b.solids };
}

// ---------------------------------------------------------------- the serpent grove

// Shaded, damp, never cleaned: the grove's laterite is darker and greener than the temple's
const KAVU_LAT: Mat[] = [0x6e3a26, 0x5e3424, 0x744230, 0x664030, 0x7a3e28].map(h => ({ ...M.lateriteDark, color: hex(h) }));

// Granite naga stones, some near black with oil and age, one or two greyer and newer
const NAGA_GRANITE: Mat[] = [0x5a5650, 0x6a655c, 0x4c4944, 0x77726a].map(h => ({ ...M.granite, color: hex(h) }));

/** Turmeric paste caked on the hoods, from fresh yellow to the dull ochre of old smears. */
const TURMERIC_SMEAR: Mat[] = [0xd8a020, 0xc89018, 0xa87a1e].map(h => ({ color: hex(h), roughness: 0.85, pattern: P.PLAIN }));
const KAVU_MOSS: Mat[] = [0x2a3818, 0x22301a, 0x34401c].map(h => ({ color: hex(h), roughness: 0.95, pattern: P.PLAIN }));

/** Termite-worked laterite earth, redder and finer than the ground round it. */
const EARTH: Mat[] = [0x8a4a30, 0x7a4028, 0x94543a].map(h => ({ ...M.laterite, color: hex(h) }));

/** A cast skin: dry, grey-white, translucent in life but read here as pale paper. */
const SLOUGH: Mat = { color: hex(0xc4bea8), roughness: 0.9, pattern: P.PLAIN };
const OIL_BLACK: Mat = { color: hex(0x1a1612), roughness: 0.5, pattern: P.PLAIN };
const THREAD: Mat[] = [0xc82018, 0xd8a020, 0xe0dcd0, 0x1a1a1a].map(h => ({ color: hex(h), roughness: 0.9, pattern: P.PLAIN }));
const BANANA_LEAF: Mat = { color: hex(0x3a5a22), roughness: 0.35, pattern: P.LILY, doubleSided: true };
const SHELL: Mat = { color: hex(0x4a3020), roughness: 0.9, pattern: P.PLAIN };
const KERNEL: Mat = { color: hex(0xe8e0cc), roughness: 0.7, pattern: P.PLAIN };
const WITHERED: Mat[] = [0x7a4a20, 0x8a5a2a, 0x6a3a1a].map(h => ({ color: hex(h), roughness: 0.8, pattern: P.FLOWER }));

// Leaves fallen year on year: mostly brown and grey-brown rotting, a few just down
const FALLEN: Mat[] = [...dressing.leafColours, '2a2620', '3a3024', dressing.freshLeafColour].map(h => ({ color: hex(parseInt(h, 16)), roughness: 0.35, pattern: P.LILY, doubleSided: true }));

/**
 * The grove wall's line at angle `a` (atan2 z, x) round the grove's centre: wavering as a wall
 * built round old trunks does, and pulled in where the west lane runs past. The planting keeps
 * the grove's trees inside it.
 */
export function kavuRadius(a: number) {
  const c = Math.cos(a), s = Math.sin(a);
  let r = KAVU_WALL.r * (1 + 0.07 * Math.sin(3 * a + 1.3) + 0.04 * Math.sin(5 * a + 0.4));

  for (; r > 3; r -= 0.05) {
    const n = nearestLane(SERPENT_GROVE[0] + c * r, SERPENT_GROVE[2] + s * r);

    if (n.d > n.half + KAVU_WALL.lane + KAVU_WALL.thick / 2) break;
  }

  return r;
}

/** The ground point at angle `a`, `k` of the way out to the grove's wall. */
export const kavuPoint = (a: number, k: number): [number, number] => [SERPENT_GROVE[0] + Math.cos(a) * kavuRadius(a) * k, SERPENT_GROVE[2] + Math.sin(a) * kavuRadius(a) * k];

/** The thara's middle, the way it faces (toward the gap) and its axes: along it (lz, -lx), out (lx, lz). */
export function kavuThara() {
  const { a } = KAVU_WALL.gap;
  const face = Math.atan2(Math.cos(a), Math.sin(a));
  const [x, z] = kavuPoint(a + Math.PI, 0.22);

  return { x, z, face, lx: Math.sin(face), lz: Math.cos(face) };
}

/**
 * Whether a point is on the thara, in the open before it where people stand, or on the way in from
 * the gap: the planting keeps trunks and shrubs off these, and the fallen leaves off the thara.
 */
export function kavuOpen(x: number, z: number, margin = 0) {
  const t = kavuThara();
  const along = (x - t.x) * t.lz - (z - t.z) * t.lx, out = (x - t.x) * t.lx + (z - t.z) * t.lz;

  const mound = Math.hypot(along - KAVU_MOUND.along, out - KAVU_MOUND.out) < KAVU_MOUND.r + 0.3 + margin;

  return mound || (Math.abs(along) < 2.05 + margin && Math.abs(out) < 0.85 + margin) || (out > 0 && out < 9 && Math.abs(along) < 0.9 + margin);
}

/**
 * The serpent grove: a low rubble laterite wall round it with one gap toward the lane, a raised
 * laterite thara with the naga stones in a row facing the gap and their little stone house, one
 * stone lamp burning before them with threads tied round its shaft, offerings at its foot, and
 * the leaves of many years lying where they fell.
 */
function serpentGrove(b: Builder, lamps: Lamp[]) {
  const r = rng(91);
  const { gap } = KAVU_WALL;

  // ---- the wall, run by run round from one side of the gap to the other
  {
    const half = gap.width / 2 / kavuRadius(gap.a);
    const a0 = gap.a + half, sweep = Math.PI * 2 - 2 * half;
    const n = 360;
    const pts: [number, number][] = [];
    const len: number[] = [0];

    for (let k = 0; k <= n; k++) {
      pts.push(kavuPoint(a0 + (k / n) * sweep, 1));

      if (k > 0) len.push(len[k - 1]! + Math.hypot(pts[k]![0] - pts[k - 1]![0], pts[k]![1] - pts[k - 1]![1]));
    }

    const point = (d: number): [number, number] => {
      let k = 1;

      while (k < n && len[k]! < d) k++;
      const t = (d - len[k - 1]!) / (len[k]! - len[k - 1]! || 1);

      return [pts[k - 1]![0] + (pts[k]![0] - pts[k - 1]![0]) * t, pts[k - 1]![1] + (pts[k]![1] - pts[k - 1]![1]) * t];
    };

    const total = len[n]!;
    const { height, thick, run } = KAVU_WALL;

    for (let d = 0; d < total - 0.05;) {
      let l = run[0] + r() * (run[1] - run[0]);

      if (total - d - l < run[0] * 0.6) l = total - d;
      const [ax, az] = point(d), [ex, ez] = point(d + l);
      const mx = (ax + ex) / 2, mz = (az + ez) / 2;
      const g = Math.min(heightAt(ax, az), heightAt(mx, mz), heightAt(ex, ez));
      const fallen = r() < KAVU_WALL.fallen;
      const top = g + height[0] + r() * (height[1] - height[0]) - (fallen ? 0.2 : 0);
      const yaw = Math.atan2(ex - ax, ez - az);
      const mat = KAVU_LAT[Math.floor(r() * KAVU_LAT.length)]!;
      b.with({ at: [mx, 0, mz], yaw }, () => {
        b.box(mat, [(r() - 0.5) * 0.03, (top + g - 0.2) / 2, 0], [thick / 2, (top - g + 0.2) / 2, l / 2 + 0.01], 'y-');

        b.open(() => {
          // Moss along the top where the drip from the crowns keeps it wet
          for (let k = 0; k < 2; k++) b.blob(KAVU_MOSS[Math.floor(r() * KAVU_MOSS.length)]!, [(r() - 0.5) * 0.2, top + 0.005, (r() - 0.5) * l * 0.8], [0.08 + r() * 0.1, 0.02, 0.1 + r() * 0.15], 6, 2, 0.4);

          // The fallen course, a block or two lying in the litter at the wall's foot
          if (fallen) {
            const side = r() < 0.5 ? -1 : 1;

            for (let k = 0; k < 1 + Math.floor(r() * 2); k++) {
              const z = (r() - 0.5) * l * 0.7;
              b.with({ at: [side * (thick / 2 + 0.25 + r() * 0.3), heightAt(mx, mz) + 0.07, z], yaw: r() * 3 }, () => b.box(mat, [0, 0, 0], [0.19, 0.1, 0.1]));
            }
          }
        });
      });
      d += l;
    }

    // The gap's two posts: a block stood on end each side, a little taller than the wall
    for (const s of [-1, 1]) {
      const [px, pz] = kavuPoint(gap.a + s * (half + 0.03), 1);
      const g = heightAt(px, pz);
      b.with({ at: [px, 0, pz], yaw: -gap.a }, () => b.box(KAVU_LAT[s > 0 ? 0 : 2]!, [0, (g - 0.2 + g + height[1] + 0.18) / 2, 0], [0.22, (height[1] + 0.38) / 2, 0.22], 'y-'));
    }
  }

  // ---- the thara and the stones on it, facing the gap
  const { x: tx, z: tz, face, lx, lz } = kavuThara();
  /** A point on the ground `along` the thara's length and `out` toward the gap from its middle. */
  const ground = (along: number, out: number) => heightAt(tx + lz * along + lx * out, tz - lx * along + lz * out);
  const corners = [[-2, -0.8], [2, -0.8], [2, 0.8], [-2, 0.8]].map(([u, v]) => ground(u!, v!));
  const lo = Math.min(...corners), top = Math.max(...corners) + 0.32;

  b.with({ at: [tx, 0, tz], yaw: face }, () => {
    b.box(KAVU_LAT[1]!, [0, (top - 0.06 + lo - 0.15) / 2, 0], [1.95, (top - 0.06 - lo + 0.15) / 2, 0.75], 'y-');

    // Its top course, a darker and rougher row of blocks
    for (let k = 0; k < 5; k++) b.box(KAVU_LAT[(k * 3) % KAVU_LAT.length]!, [-1.6 + k * 0.8, top - 0.03 + (r() - 0.5) * 0.01, 0], [0.4, 0.03, 0.77 + r() * 0.02], 'y-');

    // The stones, in a row toward the back, each a hand's width from the next
    const span = NAGA_STONES.reduce((n, s) => n + s.w + 0.1, -0.1);
    let x = -span / 2 - 0.3;

    for (const s of NAGA_STONES) {
      const sx = x + s.w / 2;
      const t = 0.09 + r() * 0.04;
      const sunk = r() * 0.04;
      const mat = s.laterite ? KAVU_LAT[2]! : NAGA_GRANITE[Math.floor(r() * NAGA_GRANITE.length)]!;
      b.with({ at: [sx, top - sunk, -0.3 + (r() - 0.5) * 0.08], yaw: (r() - 0.5) * 0.25 }, () => {
        const h = s.h;
        b.box(mat, [0, h / 2, 0], [s.w / 2, h / 2, t / 2], 'y-');

        b.open(() => {
          if (s.carved) {
            // The cobra in low relief on the front, its hood spread, worn soft (signs atlas 12)
            b.board([0, h / 2, t / 2 + 0.002], [0, 0, 1], s.w * 0.98, h * 0.98, 12);
          } else {
            // Worn past reading: the hood only a rounded lump on the slab's head
            b.blob(mat, [0, h, 0], [s.w * 0.45, 0.07, t * 0.55], 7, 3, 0.35);
          }

          // Turmeric caked on the hood, older smears dull ochre round the fresh one
          for (let k = 0; k < s.turmeric; k++) {
            const m = TURMERIC_SMEAR[k === 0 ? 0 : 1 + Math.floor(r() * 2)]!;
            b.blob(m, [(r() - 0.5) * s.w * 0.3, h * (0.62 + r() * 0.15), t / 2 + 0.005 + k * 0.002], [s.w * (0.18 + r() * 0.12), h * (0.1 + r() * 0.08), 0.005], 6, 3, 0.4);
          }

          if (s.kumkum) b.blob(VERMILION, [(r() - 0.5) * 0.03, h * 0.72, t / 2 + 0.011], [0.018, 0.022, 0.004], 5, 2);
          // Oil run down from the head where it was anointed
          b.box(OIL_BLACK, [(r() - 0.5) * s.w * 0.5, h * 0.35, t / 2 + 0.003], [0.012, h * 0.25, 0.002]);
        });
      });
      x += s.w + 0.1;
    }

    // The chithrakoodam: a little granite house for the chief naga at the right end of the row
    b.with({ at: [span / 2 + 0.25, top, -0.2], yaw: -0.08 }, () => {
      const stone = NAGA_GRANITE[2]!;
      b.box(stone, [0, 0.05, 0], [0.3, 0.05, 0.26], 'y-');

      for (const [px, pz] of [[-0.22, 0.18], [0.22, 0.18], [-0.22, -0.18], [0.22, -0.18]] as const) b.box(stone, [px, 0.27, pz], [0.035, 0.17, 0.035]);
      b.box(stone, [0, 0.27, -0.2], [0.22, 0.17, 0.02]);
      b.box(M.dark, [0, 0.27, -0.175], [0.19, 0.16, 0.004]);
      b.frustum(stone, [0, 0, 0], [0.34, 0.3], [0.04, 0.04], 0.44, 0.66, 'y-');
      b.lathe(stone, [0, 0.66, 0], [[0.05, 0], [0.04, 0.05], [0.015, 0.09], [0, 0.1]], 6);
      b.box(stone, [0, 0.12, -0.05], [0.07, 0.07, 0.03]);
      b.board([0, 0.25, -0.017], [0, 0, 1], 0.14, 0.2, 12);
      b.blob(TURMERIC_SMEAR[0]!, [0, 0.29, -0.01], [0.04, 0.035, 0.004], 5, 2);
      b.open(() => b.blob(KAVU_MOSS[0]!, [0.1, 0.6, 0.1], [0.12, 0.03, 0.1], 6, 2, 0.4));
    });

    // Older stones, broken or worn blank, set down against the thara's back when the new ones
    // came: half sunk in the litter, mossed, a dried smear of turmeric on one
    for (const [u, w, h, yaw] of [[-1.3, 0.26, 0.34, 0.25], [-0.75, 0.22, 0.24, -0.15], [1.1, 0.3, 0.4, 0.1]] as const) {
      const gy = ground(u, -1.0);
      b.with({ at: [u, gy - 0.1, -0.81], yaw }, () => {
        b.box(NAGA_GRANITE[1]!, [0, h / 2, 0], [w / 2, h / 2, 0.05], 'y-');

        b.open(() => {
          b.blob(NAGA_GRANITE[1]!, [0, h, 0], [w * 0.42, 0.05, 0.055], 6, 3, 0.4);
          b.blob(KAVU_MOSS[1]!, [w * 0.1, h * 0.8, -0.05], [w * 0.35, h * 0.3, 0.012], 6, 2, 0.4);

          if (u > 0) b.blob(TURMERIC_SMEAR[2]!, [0, h * 0.7, 0.054], [w * 0.2, h * 0.12, 0.004], 5, 2, 0.3);
        });
      });
    }

    // Moss and lichen on the thara's face and corners, and leaves blown up onto its top
    b.open(() => {
      for (let k = 0; k < 10; k++) {
        const u = (r() - 0.5) * 3.8, v = r() < 0.5 ? 0.76 : -0.76;
        b.blob(KAVU_MOSS[Math.floor(r() * KAVU_MOSS.length)]!, [u, lo + 0.05 + r() * (top - lo - 0.1), v], [0.1 + r() * 0.12, 0.05 + r() * 0.06, 0.012], 6, 2, 0.4);
      }

      for (let k = 0; k < 40; k++) floatingLeaf(b, FALLEN[Math.floor(r() * FALLEN.length)]!, [(r() - 0.5) * 3.8, top + 0.004 + k * 0.0002, (r() - 0.5) * 1.4], 0.08 + r() * 0.1, r() * 6.28, r);
    });
  });

  // ---- the stone lamp before the stones, lit, threads tied round it, offerings at its foot
  {
    const out = 1.25, along = -0.5;
    const px = tx + lz * along + lx * out, pz = tz - lx * along + lz * out;
    const g = heightAt(px, pz);
    const { height, seed } = KAVU_LAMP;
    const flameAt: V3 = [px, g + height + 0.035, pz];
    b.with({ at: [px, g, pz], yaw: face }, () => {
      const stone = NAGA_GRANITE[0]!;
      b.box(stone, [0, 0.03, 0], [0.18, 0.08, 0.18], 'y-');
      b.tube(stone, [0, 0.11, 0], 0.075, 0.06, height - 0.22, 8, { smooth: false });
      b.lathe(stone, [0, height - 0.11, 0], [[0.06, 0], [0.09, 0.05], [0.13, 0.1], [0.135, 0.12], [0.11, 0.125], [0, 0.1]], 10);

      b.open(() => {
        // Oil black in the bowl and run down the shaft
        b.disc(OIL_BLACK, [0, height + 0.005, 0], 0.1, 10, 1);
        b.box(OIL_BLACK, [0.065, height * 0.55, 0], [0.004, height * 0.25, 0.015]);

        // Threads tied round the shaft for a vow, red, turmeric, white, one black
        for (let k = 0; k < 5; k++) {
          const y = 0.3 + k * 0.045 + r() * 0.02;
          b.tube(THREAD[k % THREAD.length]!, [0, y, 0], 0.07 - y * 0.02 + 0.002, 0.07 - y * 0.02 + 0.002, 0.006, 8, { cap: false });
        }

        // A square of banana leaf with turmeric powder and flowers on it, half a coconut, old
        // flowers gone brown
        b.card(BANANA_LEAF, [-0.42, 0.012, 0.32], [-0.12, 0.012, 0.36], [-0.14, 0.012, 0.1], [-0.42, 0.012, 0.06], [0, 1, 0]);
        b.blob(TURMERIC_SMEAR[0]!, [-0.28, 0.03, 0.22], [0.05, 0.025, 0.05], 6, 3, 0.3);

        for (let k = 0; k < 6; k++) b.blob(k < 3 ? FLOWERS[k % 3]! : WITHERED[k % 3]!, [-0.38 + r() * 0.22, 0.02, 0.1 + r() * 0.22], [0.022, 0.012, 0.022], 5, 2, 0.3);
        b.with({ at: [0.3, 0.004, 0.28], yaw: 0.4 }, () => {
          b.lathe(SHELL, [0, 0, 0], [[0, 0], [0.07, 0.015], [0.085, 0.05], [0.08, 0.06]], 8);
          b.lathe(KERNEL, [0, 0.004, 0], [[0, 0.03], [0.065, 0.038], [0.074, 0.058]], 8);
        });

        for (let k = 0; k < 8; k++) b.blob(WITHERED[k % 3]!, [(r() - 0.5) * 0.7, 0.012, (r() - 0.5) * 0.7], [0.02, 0.008, 0.02], 4, 2, 0.4);
      });
    });
    b.seeded(seed, () => b.flame(M.flame, [flameAt[0], flameAt[1] - 0.03, flameAt[2]], 0.04));
    lamps.push({ position: [flameAt[0], flameAt[1] + 0.06, flameAt[2]], color: OIL, intensity: KAVU_LAMP.intensity, range: KAVU_LAMP.range, seed });
  }

  // ---- the leaves of years, never swept, thickest against the wall and round the thara
  b.open(() => {
    for (let k = 0; k < KAVU_FLOOR.leaves; k++) {
      const a = r() * Math.PI * 2;
      // Drifts against the wall's inside and the roots: more leaves out toward the edge
      const at = k % 3 === 0 ? 0.85 + r() * 0.12 : Math.sqrt(r()) * 0.95;
      const [x, z] = kavuPoint(a, at);
      const du = (x - tx) * lz - (z - tz) * lx, dv = (x - tx) * lx + (z - tz) * lz;

      // Not under the thara, and thinner on the way in where feet scuff them aside
      if ((Math.abs(du) < 2.05 && Math.abs(dv) < 0.85) || (kavuOpen(x, z) && r() < 0.5)) continue;
      floatingLeaf(b, FALLEN[Math.floor(r() * FALLEN.length)]!, [x, heightAt(x, z) + 0.008 + (k % 7) * 0.0006, z], 0.07 + r() * 0.12, r() * 6.28, r);
    }
  });

  // ---- the termite mound beside the thara: red earth worked up into a lumpy cone with a few
  // spires, flowers and turmeric at its foot, a lamp-black smudge where a wick is set some nights
  {
    const { along, out, height, r: rad } = KAVU_MOUND;
    const mx = tx + lz * along + lx * out, mz = tz - lx * along + lz * out;
    const g = heightAt(mx, mz);
    b.with({ at: [mx, g - 0.04, mz], yaw: r() * 6 }, () => {
      b.lathe(EARTH[0]!, [0, 0, 0], [[rad, 0], [rad * 0.85, height * 0.25], [rad * 0.55, height * 0.6], [rad * 0.28, height * 0.85], [0.06, height], [0, height]], 9);

      b.open(() => {
        // Lumps and buttresses round the cone, two spires leaning off its shoulder
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2 + r() * 0.5;
          const y = r() * height * 0.55;
          const o = rad * (1 - y / height) * 0.9;
          b.blob(EARTH[k % EARTH.length]!, [Math.cos(a) * o, y, Math.sin(a) * o], [0.1 + r() * 0.08, 0.12 + r() * 0.1, 0.1 + r() * 0.08], 6, 3, 0.5);
        }

        for (const [a, h] of [[0.6, 0.38], [2.4, 0.26]] as const) b.sweep(EARTH[1]!, [[Math.cos(a) * 0.14, height * 0.55, Math.sin(a) * 0.14], [Math.cos(a) * 0.2, height * 0.55 + h * 0.6, Math.sin(a) * 0.2], [Math.cos(a) * 0.22, height * 0.55 + h, Math.sin(a) * 0.22]], [0.06, 0.04, 0.012], 5);
        b.blob(TURMERIC_SMEAR[1]!, [rad * 0.9, 0.12, 0], [0.012, 0.08, 0.1], 5, 3, 0.3);
        b.blob(OIL_BLACK, [rad * 0.86, 0.3, 0.05], [0.01, 0.07, 0.05], 5, 2);

        for (let k = 0; k < 5; k++) b.blob(k < 2 ? FLOWERS[(k + 1) % 3]! : WITHERED[k % 3]!, [rad + 0.06 + r() * 0.1, 0.015, (r() - 0.5) * 0.3], [0.02, 0.01, 0.02], 5, 2, 0.3);
      });
    });
  }

  // ---- a snake's cast skin, papery and pale, caught along the foot of the wall behind the thara
  b.open(() => {
    const a0 = gap.a + Math.PI + 0.5;
    const pts: V3[] = [];
    const radii: number[] = [];

    for (let k = 0; k <= 9; k++) {
      const t = k / 9;
      const [x, z] = kavuPoint(a0 + t * 0.14 + Math.sin(t * 9) * 0.012, 0.93 + Math.sin(t * 7) * 0.012);
      pts.push([x, heightAt(x, z) + 0.012, z]);
      radii.push(0.013 * Math.sin(Math.PI * Math.min(t * 1.3, 1)) + 0.002);
    }

    b.sweep(SLOUGH, pts, radii, 5);
  });

  // Ferns crowding the thara's back and sides
  b.with({ at: [tx, 0, tz], yaw: face }, () => {
    for (const [u, v, yaw, s] of [[-2.5, -0.6, 0.3, 1], [2.6, -0.9, 2.1, 0.9], [-1.6, -1.6, 4, 1.1], [1.2, -1.8, 1, 1], [2.7, 0.9, 5, 0.8], [-2.8, 1.0, 3, 0.9]] as const) {
      b.prop('fern', [u, ground(u, v), v], yaw, s);
    }
  });
}
