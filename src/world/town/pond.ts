import { Builder, hex, P } from '../../render/geo.ts';
import { rng } from '../../math/random.ts';
import type { Lamp } from '../../render/flicker.ts';
import { GHAT, heightAt, POND_FLOOR, pondQ, pondR } from '../terrain.ts';
import { floatingLeaf } from '../trail/river-stones.ts';
import { slipperPairs } from './clutter.ts';
import { kindi } from './interior/index.ts';
import dressing from '../../content/surface-dressing.json';
import { lampColor } from '../../content/night.ts';
import { GHAT_LEFT, TANK_LAMP_POST, TANK_NICHE, TANK_WALL } from '../../content/pond.ts';
import { GROUND, M, POND } from '../../content/world.ts';
import { tourPath } from '../../sim/tour.ts';

const LILY = { color: hex(0x1d3a14), roughness: 0.35, pattern: P.LILY, doubleSided: true };

// Pads differ: deep green, bronze-red when just unrolled, yellowing and browning as they die
const LILY_GREEN = [0x1d3a14, 0x24401a, 0x1a3311, 0x2b4a1c].map(h => ({ ...LILY, color: hex(h) }));
const LILY_YOUNG = { ...LILY, color: hex(0x4a2a1a) };
const LILY_OLD = [0x5a5a22, 0x4f3a1c].map(h => ({ ...LILY, color: hex(h) }));

// Leaves blown in from the mango and jack trees round the tank, sodden and darkening
const LEAF = [...dressing.leafColours, dressing.freshLeafColour].map(h => ({ ...LILY, color: hex(parseInt(h, 16)) }));
const LOTUS = { color: hex(0xe8a0b4), roughness: 0.6, pattern: P.PLAIN, doubleSided: true };
const LOTUS_HEART = { color: hex(0xe8c040), roughness: 0.6, pattern: P.PLAIN };

// The tank's laterite: dressed blocks from the same quarry, some redder, some browner, a few
// replaced in granite after a monsoon took them out.
const BLOCK = [0x7d4630, 0x86503a, 0x6f3e2b, 0x7a4a36, 0x8a4a2e, 0x6a4232].map(h => ({ ...M.pondStone, color: hex(h) }));
const REPAIR = { ...M.pondStone, color: hex(0x5d5a55) };

// The parapets are laterite too, carrying the same tide mark and algae as the treads.
const PARAPET = [0x9a4a2c, 0x8c4a30, 0x7e4229].map(h => ({ ...M.pondStone, color: hex(h) }));
const COPING = { ...M.pondStone, color: hex(0x6b3a28) };

// The two dry treads are granite slabs, grey with a brown cast and polished dark by bare feet
const TREAD = [0x8a857c, 0x7f7a72, 0x938d84, 0x77746e, 0x857a6c].map(h => ({ ...M.granite, color: hex(h) }));

// The bank wall: fresh-cut and old laterite runs, a darker top course
const WALL = [0xa25f42, 0x96583e, 0x8c4f36, 0x9e6446, 0x7a3e28].map(h => ({ ...M.laterite, color: hex(h) }));
const WALL_TOP = [0x7a3e28, 0x6e3a26, 0x84462e].map(h => ({ ...M.lateriteDark, color: hex(h) }));

/** Granite blackened by a century of oil and lamp smoke. */
const OILED = { ...M.granite, color: hex(0x5a5650) };
const SOOT = { color: hex(0x16120f), roughness: 0.95, pattern: P.PLAIN };

/** Splashed and dripped-on stone: darker and glossy where the bathers stood. */
const WET = { color: hex(0x1d1915), roughness: 0.1, pattern: P.PLAIN };
const MOSS = [0x2c3a1a, 0x24321a, 0x34421e].map(h => ({ color: hex(h), roughness: 0.95, pattern: P.PLAIN }));
const CLAY = { color: hex(0x9a5032), roughness: 0.85, pattern: P.PLAIN };
const SHELL = { color: hex(0x4a3020), roughness: 0.9, pattern: P.PLAIN };

/** A green herbal soap bar, worn soft-edged. */
const SOAP = { color: hex(0x4a6a3a), roughness: 0.4, pattern: P.PLAIN };
const OIL_BOTTLE = { color: hex(0x2a5aa8), roughness: 0.3, pattern: P.PLAIN };
const CAP = { color: hex(0xe0dcd0), roughness: 0.5, pattern: P.PLAIN };

/** A washed white cotton mundu, never quite white, and its thin coloured kara at the hems. */
const MUNDU = { ...M.cloth, color: hex(0xdcd6c4) };
const KARA = { ...M.cloth, color: hex(0x2a3a6a) };

/** A thin cotton thorthu, cream with red bands toward its ends. */
const THORTHU = { ...M.cloth, color: hex(0xd8ccb0) };
const THORTHU_BAND = { ...M.cloth, color: hex(0xa82a20) };
const FLOWERS = [0xe8a020, 0xd8401a, 0xf0ece0].map(h => ({ color: hex(h), roughness: 0.7, pattern: P.FLOWER }));

/** How far the middle of a dry tread is dished below its ends by bare feet (granite wears 2-4 cm in centuries). */
const hollowAt = (i: number, z: number) => {
  const middle = 1 - Math.min(Math.abs(z - POND.z) / GHAT.half, 1);

  return (i <= 2 ? 0.028 : 0.01) * middle ** 1.5;
};

/** The top of tread `i` at `z`, near enough to set things on. */
const treadTop = (i: number, z: number) => GROUND - i * GHAT.rise - hollowAt(i, z);

/**
 * The bathing ghat on the temple side, lily pads and a few lotus flowers on the water, the low
 * laterite wall round the bank with its lamp niche, the old stone lamp post, and what the
 * evening's bathers left on the steps.
 */
export function buildPond() {
  const b = new Builder(true);
  const r = rng(21);
  const lamps: Lamp[] = [];
  const { x0, step, rise, count, half } = GHAT;

  // The treads are laid open: the walker goes down the ghat on the ground's own cut
  b.open(() => {
    // Each tread is a row of dressed blocks 0.5-1 m long, set a few millimetres proud or low,
    // with thin joints between. Bare feet have rounded the front edge, most in the middle of the
    // flight where everyone goes down, least against the parapets, and the dry treads are dished
    // in the middle. The top two are granite slabs; those the water reaches are laterite.
    for (let i = 0; i <= count; i++) {
      const top = GROUND - i * rise;
      const xa = x0 + i * step;
      const len = i === count ? 2.2 : step;
      let z = POND.z - half;

      while (z < POND.z + half - 0.01) {
        let w = 0.5 + r() * 0.5;

        if (POND.z + half - z - w < 0.35) w = POND.z + half - z;
        const mid = z + w / 2;
        const middle = 1 - Math.min(Math.abs(mid - POND.z) / half, 1);
        const set = top + (r() - 0.5) * 0.014 - hollowAt(i, mid);
        const pick = r() < 0.08 ? REPAIR : BLOCK[Math.floor(r() * BLOCK.length)]!;
        const mat = i <= 1 ? TREAD[Math.floor((((mid * 7.31 + i * 0.37) % 1) + 1) % 1 * TREAD.length)]! : pick;
        const joint = 0.002 + r() * 0.003;
        const nose = i === count ? 0 : 0.05 + r() * 0.03;
        const worn = 0.008 + middle * middle * 0.03 + r() * 0.008;
        const body = len - nose;
        b.box(mat, [xa + body / 2, (set + POND_FLOOR) / 2, mid], [body / 2, (set - POND_FLOOR) / 2, w / 2 - joint], 'y-');

        if (nose > 0) {
          const lip = set - worn;
          b.box(mat, [xa + body + nose / 2, (lip + POND_FLOOR) / 2, mid], [nose / 2, (lip - POND_FLOOR) / 2, w / 2 - joint], 'y-');
          // The rounded arris between the tread and its worn lip
          b.box(mat, [xa + body + 0.01, lip + worn * 0.3, mid], [0.01, worn * 0.3, w / 2 - joint], 'y-');
        }

        z += w;
      }
    }
  });

  // Laterite parapets down both sides, stepping down with the flight, each course a block
  // of its own colour, capped by a darker, slightly wider coping
  for (const s of [-1, 1]) {
    for (let i = 0; i <= count; i++) {
      const top = GROUND - i * rise + 0.55;
      const xa = x0 - 1.2 + i * step;
      const len = i === 0 ? 1.2 + step : step;
      const cap = 0.07 + r() * 0.02;
      const zc = POND.z + s * (half + 0.3);
      b.box(PARAPET[Math.floor(r() * PARAPET.length)]!, [xa + len / 2, (top - cap + POND_FLOOR) / 2, zc], [len / 2 + 0.01, (top - cap - POND_FLOOR) / 2, 0.3], 'y-');
      b.box(COPING, [xa + len / 2, top - cap / 2, zc + (r() - 0.5) * 0.02], [len / 2 + 0.012, cap / 2, 0.32 + r() * 0.01], 'y-');
    }
  }

  // Lily pads in drifts near the banks, each a disc with a notch
  for (let k = 0; k < 9; k++) {
    const a = r() * Math.PI * 2;
    const at = 0.55 + r() * 0.3;
    const cx = POND.x + Math.cos(a) * pondR(a) * at;
    const cz = POND.z + Math.sin(a) * pondR(a) * at;

    if (Math.abs(cz - POND.z) < half + 1.5 && cx < POND.x - 5) continue;
    const n = 16 + Math.floor(r() * 26);
    const spread = 1.6 + r() * 1.6;

    for (let i = 0; i < n; i++) {
      // Thick in the middle of a drift and thinning out, not a square of evenly strewn pads
      const px = cx + (r() + r() - 1) * spread;
      const pz = cz + (r() + r() - 1) * spread;

      if (pondQ(px, pz) > 0.86) continue;
      // Nymphaea pads are 15-40 cm across: many middling, a few big old ones
      const rad = 0.075 + r() * r() * 0.13 + r() * 0.03;
      const turn = r() * Math.PI * 2;
      const y = 0.012 + r() * 0.006;
      const age = r();
      const pad = age < 0.12 ? LILY_YOUNG : age > 0.9 ? LILY_OLD[Math.floor(r() * LILY_OLD.length)]! : LILY_GREEN[Math.floor(r() * LILY_GREEN.length)]!;
      b.surface(pad, 10, 1, (u, v) => {
        const t = turn + 0.35 + u * (Math.PI * 2 - 0.7);
        const rr = rad * v;

        return [px + Math.cos(t) * rr, y + v * v * 0.01, pz + Math.sin(t) * rr];
      });

      if (r() < 0.045) {
        // A lotus: two rings of cupped petals round a golden heart
        const fx = px + 0.1;
        const fz = pz;
        const fy = 0.1;
        b.blob(LOTUS_HEART, [fx, fy + 0.04, fz], [0.035, 0.025, 0.035], 6, 3);

        for (let ring = 0; ring < 2; ring++) {
          const np = ring ? 6 : 8;

          for (let j = 0; j < np; j++) {
            const ta = (j / np) * Math.PI * 2 + ring * 0.4;
            const lean = ring ? 0.35 : 0.8;
            const len = ring ? 0.11 : 0.13;
            b.surface(LOTUS, 3, 3, (u, v) => {
              const w = Math.sin(Math.PI * v) * 0.045 * (1 - u * 0.4);
              const along = u * len;
              const out = Math.sin(lean) * along;
              const up = Math.cos(lean) * along + u * u * 0.02;
              const side = (v - 0.5) * 2 * w;
              const cup = -Math.abs((v - 0.5) * 2) * 0.012;

              return [fx + Math.cos(ta) * (out - cup) - Math.sin(ta) * side, fy + up, fz + Math.sin(ta) * (out - cup) + Math.cos(ta) * side];
            });
          }
        }

        b.tube(LILY, [fx, 0, fz], 0.012, 0.012, fy, 5);
      }
    }
  }

  // The evening breeze off the hills packs fallen leaves against the east bank, away from the
  // swept bathing steps; a few lie out on the open water
  for (let i = 0; i < 70; i++) {
    const lee = i < 50;
    const a = lee ? (r() + r() - 1) * 0.9 : r() * Math.PI * 2;
    const at = lee ? 0.88 + r() * 0.1 : 0.3 + r() * 0.6;
    const x = POND.x + Math.cos(a) * pondR(a) * at, z = POND.z + Math.sin(a) * pondR(a) * at;

    if (heightAt(x, z) > -0.04 || (x < GHAT.x0 + GHAT.step * GHAT.count + 2.4 && Math.abs(z - POND.z) < GHAT.half + 0.4)) continue;
    floatingLeaf(b, LEAF[Math.floor(r() * LEAF.length)]!, [x, 0.006 + i * 0.0002, z], 0.07 + r() * 0.1, r() * 6.28, r);
  }

  tankWall(b);
  lampPost(b);
  leftOnSteps(b, rng(23), lamps);

  return { model: b.model(), lamps, solids: b.solids, props: b.props };
}

/** The x of the middle of tread `i`, clear of its worn nose. */
const treadX = (i: number) => GHAT.x0 + i * GHAT.step + GHAT.step * 0.42;

/** The camera's tour (as walked, a smooth curve) where it passes the tank, every half metre. */
const nearTour = (() => {
  const { sample, total } = tourPath();
  const out: [number, number][] = [];

  for (let d = 0; d < total; d += 0.5) {
    const p = sample(d);

    if (Math.hypot(p[0] - POND.x, p[1] - POND.z) < POND.r * 1.8) out.push(p);
  }

  return out;
})();

/** How far a point is from the camera's tour round the town. */
const tourClear = (x: number, z: number) => nearTour.reduce((m, p) => Math.min(m, Math.hypot(x - p[0], z - p[1])), Infinity);

/** Where the wall's two ends meet the ghat's parapets: the angles round the tank. */
function wallEnds() {
  const solve = (lo: number, hi: number, side: number) => {
    // The bank point at `a` crosses z = POND.z + side * gap once on the west side
    const f = (a: number) => Math.sin(a) * pondR(a) * TANK_WALL.q - side * TANK_WALL.gap;

    for (let k = 0; k < 40; k++) {
      const m = (lo + hi) / 2;

      if (Math.sign(f(m)) === Math.sign(f(lo))) lo = m;
      else hi = m;
    }

    return (lo + hi) / 2;
  };

  return { south: solve(Math.PI / 2, Math.PI, 1), north: solve(Math.PI, Math.PI * 1.5, -1) };
}

/**
 * The low laterite wall round the top of the bank, from the ghat's south parapet the long way
 * round to its north one, laid in runs of a few blocks that follow the bank's curve, each run its
 * own shade, with a darker top course; the lamp niche built into it as a thicker pier.
 */
function tankWall(b: Builder) {
  const r = rng(29);
  const { q, height, thick, run } = TANK_WALL;
  const { south, north } = wallEnds();

  // Where the bank's top comes close to the tour, the wall keeps to the inside edge of it
  const at = (a: number): [number, number] => {
    const c = Math.cos(a), sn = Math.sin(a), R = pondR(a);
    let k = q;

    while (k > 1.0 && tourClear(POND.x + c * R * k, POND.z + sn * R * k) < TANK_WALL.clear) k -= 0.005;

    return [POND.x + c * R * k, POND.z + sn * R * k];
  };

  // The bank as a fine polyline and its length so far, south end first
  const n = 720;
  const pts: [number, number][] = [];
  const len: number[] = [0];

  for (let k = 0; k <= n; k++) {
    pts.push(at(south - (k / n) * (south - (north - Math.PI * 2))));

    if (k > 0) len.push(len[k - 1]! + Math.hypot(pts[k]![0] - pts[k - 1]![0], pts[k]![1] - pts[k - 1]![1]));
  }

  const total = len[n]!;

  const point = (s: number): [number, number] => {
    let k = 1;

    while (k < n && len[k]! < s) k++;
    const t = (s - len[k - 1]!) / (len[k]! - len[k - 1]! || 1);

    return [pts[k - 1]![0] + (pts[k]![0] - pts[k - 1]![0]) * t, pts[k - 1]![1] + (pts[k]![1] - pts[k - 1]![1]) * t];
  };

  // The niche's place along the wall
  let sNiche = 0;
  let best = Infinity;
  const [nx, nz] = at(TANK_NICHE.a);

  for (let k = 0; k <= n; k++) {
    const d = Math.hypot(pts[k]![0] - nx, pts[k]![1] - nz);

    if (d < best) [best, sNiche] = [d, len[k]!];
  }

  const seg = (s0: number, s1: number, fn: (g: number, l: number, out: number) => void) => {
    const [ax, az] = point(s0), [cx, cz] = point(s1);
    const mx = (ax + cx) / 2, mz = (az + cz) / 2;
    const l = Math.hypot(cx - ax, cz - az);
    const yaw = Math.atan2(cx - ax, cz - az);
    // Which way local x points, toward the water or away from it
    const out = Math.sign(Math.cos(yaw) * (mx - POND.x) - Math.sin(yaw) * (mz - POND.z)) || 1;
    const g = Math.min(heightAt(ax, az), heightAt(mx, mz), heightAt(cx, cz));
    b.with({ at: [mx, 0, mz], yaw }, () => fn(g, l, out));
  };

  const half = TANK_NICHE.width / 2;
  let s = 0;
  let washed = false;
  let niched = false;

  while (s < total - 0.05) {
    if (!niched && Math.abs(s - sNiche) < half + 1e-6) {
      niched = true;
      seg(sNiche - half, sNiche + half, (g, w, out) => niche(b, r, g, w, out));
      s = sNiche + half;
      continue;
    }

    let l = run[0] + r() * (run[1] - run[0]);

    if (s < sNiche - half && s + l > sNiche - half) l = sNiche - half - s;

    if (total - s - l < run[0] * 0.6) l = total - s;
    const [mx, mz] = point(s + l / 2);

    // Where the tour crowds the bank the wall breaks off: a way down to the water's edge, a
    // washing stone at the foot of it
    if (tourClear(mx, mz) < TANK_WALL.clear - 0.4) {
      if (!washed) washed = washingStone(b, mx, mz);
      s += l;
      continue;
    }

    seg(s, s + l, (g, ll, out) => {
      const top = g + height + (r() - 0.5) * 0.03;
      const cap = 0.1 + r() * 0.03;
      // Each run leans a hair and sits a centimetre in or out of line: hand-laid, then settled
      const lean = (r() - 0.5) * 0.02;
      b.box(WALL[Math.floor(r() * WALL.length)]!, [lean, (top - cap + g - 0.25) / 2, 0], [thick / 2, (top - cap - g + 0.25) / 2, ll / 2 + 0.004], 'y-');
      b.box(WALL_TOP[Math.floor(r() * WALL_TOP.length)]!, [lean + out * (r() - 0.5) * 0.02, top - cap / 2, 0], [thick / 2 + 0.02, cap / 2, ll / 2 + 0.006], 'y-');
    });
    s += l;
  }
}

/**
 * An alakku kallu: a rough granite slab set leaning at the water's edge, its face worn smooth by
 * clothes beaten on it, on the line from the wall's gap toward the water.
 */
function washingStone(b: Builder, x: number, z: number) {
  const a = Math.atan2(z - POND.z, x - POND.x);
  const R = pondR(a) * 0.92;
  const wx = POND.x + Math.cos(a) * R, wz = POND.z + Math.sin(a) * R;
  b.open(() => b.with({ at: [wx, Math.max(heightAt(wx, wz), 0.04), wz], yaw: Math.atan2(Math.cos(a), Math.sin(a)) + 0.1 }, () => {
    // Local z points away from the water: the slab's high end on the bank, low end at the water
    b.box(M.granite, [0, 0.12, 0.1], [0.45, 0.16, 0.32], 'y-');
    b.surface(OILED, 2, 2, (u, v) => [(u - 0.5) * 0.86, 0.285 + v * 0.05 + Math.sin(u * 3.1) * 0.006, -0.2 + v * 0.6]);
  }));

  return true;
}

/**
 * A vilakku maadam: a laterite pier in the wall, thicker than it and standing above it, with a
 * small opening on the path side for an evening lamp, a sloped cap, soot licked up the face over
 * the opening, an oiled black stone and a few flowers inside.
 */
function niche(b: Builder, r: () => number, g: number, l: number, out: number) {
  const { height, opening: [ow, oh], sill } = TANK_NICHE;
  const t = TANK_WALL.thick / 2 + 0.1;
  // The pier stands a little proud of the wall on the path side, away from the water (+out)
  const xc = out * 0.1;
  const face = xc + out * t;
  const depth = 0.22;
  const lat = WALL[1]!;
  const top = g + height;
  b.box(lat, [xc, (g - 0.25 + g + sill) / 2, 0], [t, (sill + 0.25) / 2, l / 2], 'y-');
  b.box(lat, [xc, (g + sill + oh + top) / 2, 0], [t, (top - g - sill - oh) / 2, l / 2], 'y-');

  for (const s of [-1, 1]) b.box(lat, [xc, g + sill + oh / 2, s * (ow / 2 + (l / 2 - ow / 2) / 2)], [t, oh / 2, (l / 2 - ow / 2) / 2]);
  // The back of the opening
  b.box(lat, [xc - out * depth / 2, g + sill + oh / 2, 0], [t - depth / 2, oh / 2, ow / 2]);
  b.frustum(WALL_TOP[0]!, [xc, 0, 0], [t + 0.03, l / 2 + 0.03], [0.05, l / 2 - 0.18], top, top + 0.2, 'y-');

  b.open(() => {
    // Soot over the opening, widest just above it and fading up the face, and on the recess's back
    b.box(SOOT, [face + out * 0.003, g + sill + oh + 0.1, 0], [0.002, 0.1, ow * 0.4]);
    b.box(SOOT, [face + out * 0.003, g + sill + oh + 0.26, 0], [0.002, 0.07, ow * 0.22]);
    b.box(SOOT, [face - out * (depth - 0.006), g + sill + oh * 0.7, 0], [0.004, oh * 0.3, ow * 0.4]);
    // A smooth black stone, oiled, a smear of sandal paste and kumkum on it
    const inner = face - out * depth * 0.6;
    b.blob(OILED, [inner, g + sill + 0.07, 0], [0.055, 0.08, 0.055], 7, 4, 0.1);
    b.blob(FLOWERS[2]!, [inner + out * 0.05, g + sill + 0.11, 0], [0.006, 0.022, 0.016], 5, 3);
    b.blob(FLOWERS[1]!, [inner + out * 0.055, g + sill + 0.12, 0.005], [0.005, 0.007, 0.006], 4, 2);
    // The evening's clay lamp, burnt out, and flowers dropped on the sill
    b.lathe(CLAY, [face - out * 0.06, g + sill, 0.1], [[0, 0], [0.03, 0.004], [0.042, 0.022], [0.036, 0.024], [0, 0.014]], 8);

    for (let k = 0; k < 5; k++) b.blob(FLOWERS[k % 3]!, [face - out * (0.04 + r() * 0.08), g + sill + 0.01, (r() - 0.5) * ow * 0.8], [0.018, 0.008, 0.018], 5, 2, 0.3);
  });
}

/**
 * The deepastambham at the head of the steps: a granite post on a two-stepped plinth with tiers of
 * little lamp lugs up its octagonal shaft and a bowl on top, black with old oil where the lamps
 * drip, unlit tonight.
 */
function lampPost(b: Builder) {
  const { x, z, height, tiers } = TANK_LAMP_POST;
  const g = heightAt(x, z);
  b.with({ at: [x, g, z], yaw: 0.12 }, () => {
    b.box(M.granite, [0, 0.03, 0], [0.34, 0.11, 0.34], 'y-');
    b.box(OILED, [0, 0.19, 0], [0.24, 0.05, 0.24], 'y-');
    const shaft = height - 0.55;
    b.tube(OILED, [0, 0.24, 0], 0.115, 0.09, shaft, 8, { smooth: false });
    b.lathe(OILED, [0, 0.24 + shaft, 0], [[0.09, 0], [0.12, 0.05], [0.2, 0.14], [0.22, 0.2], [0.19, 0.22], [0, 0.17]], 10);
    b.lathe(OILED, [0, 0.24 + shaft + 0.2, 0], [[0.04, 0], [0.05, 0.05], [0.02, 0.1], [0, 0.11]], 6);

    b.open(() => {
      for (let k = 0; k < tiers; k++) {
        const y = 0.75 + k * ((shaft - 0.6) / tiers);
        const rad = 0.115 - (0.025 * (y - 0.24)) / shaft;
        const lugs = k % 2 ? 6 : 8;

        for (let j = 0; j < lugs; j++) {
          const a = (j / lugs) * Math.PI * 2 + k * 0.3;
          const sx = Math.sin(a), sz = Math.cos(a);
          b.with({ at: [sx * (rad + 0.05), y, sz * (rad + 0.05)], yaw: a }, () => {
            b.box(OILED, [0, 0, 0], [0.025, 0.018, 0.05]);
            b.lathe(OILED, [0, 0.018, 0.03], [[0.012, 0], [0.028, 0.02], [0.022, 0.024], [0, 0.012]], 6);
            // Old oil run down the shaft below the lug
            b.box(SOOT, [0, -0.11, -0.05], [0.012, 0.1, 0.004]);
          });
        }
      }
    });
  });
}

/**
 * What the evening's bathers left: a clay lamp still burning on the lowest dry step, soap in a
 * coconut shell and a kindi on the step above the water, a mundu over the north parapet, a towel
 * spread on the top tread, a couple of pairs of slippers, the wet where people stood dripping,
 * and moss in the corners the feet don't reach.
 */
function leftOnSteps(b: Builder, r: () => number, lamps: Lamp[]) {
  const { lamp, soap, kindi: pot, towel, mundu, slippers } = GHAT_LEFT;
  const zc = POND.z;

  b.open(() => {
    // The lamp: a clay chirath of oil with its wick at the spout
    {
      const x = treadX(lamp.step) + 0.08, z = zc + lamp.z, y = treadTop(lamp.step, z);
      b.lathe(CLAY, [x, y, z], [[0, 0], [0.026, 0.002], [0.044, 0.018], [0.047, 0.028], [0.04, 0.03], [0, 0.02]], 10);
      b.box(CLAY, [x + 0.045, y + 0.022, z], [0.014, 0.004, 0.008]);
      b.seeded(lamp.seed, () => b.flame(M.flame, [x + 0.052, y + 0.026, z], 0.034));
      lamps.push({ position: [x + 0.05, y + 0.09, z], color: lampColor.oil, intensity: lamp.intensity, range: lamp.range, seed: lamp.seed });
      // Its spilt oil darkening the stone
      b.blob(WET, [x + 0.01, y + 0.001, z + 0.02], [0.07, 0.0015, 0.06], 8, 2);
    }

    // Soap in half a coconut shell
    {
      const x = treadX(soap.step) - 0.06, z = zc + soap.z, y = treadTop(soap.step, z);
      b.lathe(SHELL, [x, y, z], [[0, 0], [0.035, 0.004], [0.058, 0.02], [0.066, 0.044], [0.062, 0.047], [0.055, 0.026], [0.03, 0.012], [0, 0.009]], 10);
      b.blob(SOAP, [x, y + 0.026, z], [0.038, 0.013, 0.026], 8, 3);
      // A small blue bottle of coconut oil for the hair, rubbed in before the bath, its cap white
      b.lathe(OIL_BOTTLE, [x + 0.02, y, z - 0.13], [[0, 0], [0.024, 0], [0.026, 0.01], [0.026, 0.075], [0.02, 0.09], [0.011, 0.1], [0, 0.1]], 8);
      b.lathe(CAP, [x + 0.02, y + 0.1, z - 0.13], [[0.012, 0], [0.012, 0.016], [0, 0.017]], 6);
    }

    kindi(b, r, [treadX(pot.step) - 0.02, treadTop(pot.step, zc + pot.z), zc + pot.z], 0.6);

    // A towel spread on the top tread to dry, folded once, rucked where it was thrown down
    {
      const x = treadX(towel.step), z = zc + towel.z, y = treadTop(towel.step, z) + 0.004;
      const w = 0.36, l = 0.74;
      const ruck = (u: number, v: number) => Math.sin(u * 7 + v * 3) * 0.006 + Math.max(0, Math.sin(v * 9.4 + 1)) * 0.008;
      b.surface(THORTHU, 6, 10, (u, v) => [x + (u - 0.5) * w, y + ruck(u, v), z + (v - 0.5) * l]);

      for (const v of [0.08, 0.92]) b.surface(THORTHU_BAND, 6, 1, (u, t) => [x + (u - 0.5) * w, y + ruck(u, v) + 0.0015, z + (v + (t - 0.5) * 0.04 - 0.5) * l]);
    }

    // A mundu thrown over the north parapet's top coping, folded once, one hem hanging on the
    // ghat side, the other over the outside
    {
      const zw = zc + mundu.side * (GHAT.half + 0.3);
      const top = GROUND + 0.55 + 0.006;
      const hw = 0.345;
      const xm = GHAT.x0 - 1.2 + mundu.x;
      const inside = 0.27, outside = mundu.across - inside - 2 * hw;

      // The path across: down the ghat-side face, over the top, down the outside face
      const path = (t: number, u: number): [number, number] => {
        const d = t * mundu.across;
        const sway = 0.008 + 0.012 * Math.sin(u * 11 + 0.7);

        if (d < inside) return [-mundu.side * (hw + sway * (1 - d / inside)), top - (inside - d)];

        if (d < inside + 2 * hw) return [-mundu.side * (hw - (d - inside)), top + Math.sin(u * 8) * 0.004];
        const e = d - inside - 2 * hw;

        return [mundu.side * (hw + sway * (e / outside)), top - e];
      };

      const cloth = (mat: typeof MUNDU, t0: number, t1: number, lift: number) =>
        b.surface(mat, 8, 12, (u, v) => {
          const [dz, y] = path(t0 + (t1 - t0) * v, u);

          return [xm + (u - 0.5) * mundu.fold, y + lift, zw + dz + Math.sign(dz) * lift];
        });

      cloth(MUNDU, 0, 1, 0);
      cloth(KARA, 0.004, 0.018, 0.0015);
      cloth(KARA, 0.982, 0.996, 0.0015);
    }

    slipperPairs(b, r, [GHAT.x0 + slippers.step * GHAT.step + 0.33, treadTop(slippers.step, zc + slippers.z), zc + slippers.z], -Math.PI / 2, slippers.pairs, 0.4);

    // Wet where the bathers stood dripping, thickest on the step above the water, a trail of
    // drying footprints up the middle of the flight
    for (let i = 0; i < 26; i++) {
      const k = i < 10 ? 2 : i < 18 ? 1 : 0;
      const z = zc + (r() + r() - 1) * (k === 2 ? 1.6 : 0.8);
      const big = k === 2 ? 0.08 + r() * 0.16 : 0.05 + r() * 0.04;
      b.blob(WET, [treadX(k) + (r() - 0.5) * 0.3, treadTop(k, z) + 0.001, z], [big, 0.0015, big * (0.6 + r() * 0.6)], 8, 2);
    }

    // Moss cushions in the corners against the parapets and along the joints where feet don't go
    for (let i = 0; i < 18; i++) {
      const k = 2 + Math.floor(r() * 2);
      const s = r() < 0.5 ? -1 : 1;
      const z = zc + s * (GHAT.half - 0.04 - r() * r() * 0.6);
      const x = GHAT.x0 + k * GHAT.step + 0.03 + r() * (GHAT.step - 0.1);
      b.blob(MOSS[Math.floor(r() * MOSS.length)]!, [x, treadTop(k, z) - 0.004, z], [0.04 + r() * 0.07, 0.012 + r() * 0.01, 0.03 + r() * 0.05], 6, 2, 0.4);
    }
  });
}
