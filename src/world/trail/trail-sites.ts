// Places just off the forest path that a watcher's grandson would be shown, or would find
// because he'd been told: the department's old steel watchtower left to rust, a board warning of
// elephants before the place where they cross, what a herd leaves behind (a bamboo clump torn
// apart, a tree debarked by tusks, a salt lick of pawed red earth), an old shrine a strangler fig
// has swallowed, a fig a sloth bear climbs, a hunter's hide left a few monsoons ago rotted half
// out of its tree, a log by the last brook with Mycena glowing faintly on it, and where that
// brook drops off a rock shelf into a pool.
//
// All laid out from the path (trail.ts) and baked with the town; nothing here runs at play.

import { trailSites as T } from '../../content/jungle.ts';
import { M } from '../../content/world.ts';
import { Builder, hex, mapV3, P, type Mat, type V3 } from '../../render/geo.ts';
import { rng } from '../../math/random.ts';
import { heightAt } from '../terrain.ts';
import { SPRAY, speciesOrder } from '../vegetation/leaf-spray.ts';
import { BROOK_HALF, BROOKS, CROSSING, ROCKS, SHRINES, bambooClump, brookDistance, crossingDistance } from './jungle.ts';
import { machanFree } from './machan.ts';
import { trailAt, trailNear, trailWidth } from './trail.ts';

type XZ = [number, number];

/** A place beside the path: where, its ground, and turned so local +z faces the path. */
export interface Site { along: number; x: number; z: number; y: number; yaw: number }

/**
 * Beside the path at about `along`, `off` metres out from its edge on `side`: the nearest spot
 * within a few metres with `room` metres clear of the rocks, shrines, machans and brooks.
 */
function settle(along: number, side: number, off: number, room: number, nearCrossing = false): Site {
  let fallback: Site | null = null;

  for (const da of [0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6, -6, 8, -8]) {
    for (const dOff of [0, 0.8, 1.6]) {
      const s = along + da;
      const p = trailAt(s);
      const d = trailWidth(s) / 2 + off + dOff;
      const x = p.x + Math.cos(p.heading) * side * d;
      const z = p.z - Math.sin(p.heading) * side * d;
      const site = { along: s, x, z, y: heightAt(x, z), yaw: Math.atan2(p.x - x, p.z - z) };
      fallback ??= site;

      if (trailNear(x, z, 20).distance < trailWidth(s) / 2 + off - 0.2) continue;

      if (ROCKS.some((k) => Math.hypot(x - k.x, z - k.z) < k.r + room)) continue;

      if (SHRINES.some((k) => Math.hypot(x - k.x, z - k.z) < room + 2.5)) continue;

      if (!machanFree(x, z, room - 3) || brookDistance(x, z) < BROOK_HALF + room) continue;

      if (!nearCrossing && crossingDistance(x, z) < CROSSING.half + room) continue;

      return site;
    }
  }

  return fallback!;
}

/** Local x, z at a site to world x, z (the Builder's own turn). */
const world = (s: Site, lx: number, lz: number): XZ => {
  const c = Math.cos(s.yaw), n = Math.sin(s.yaw);

  return [s.x + lx * c + lz * n, s.z - lx * n + lz * c];
};

/** The ground under local x, z at a site, as a height in the site's frame (its own ground 0). */
const ground = (s: Site, lx: number, lz: number) => heightAt(...world(s, lx, lz)) - s.y;

/** @bakeWorldValue */
export const SITES = {
  tower: settle(T.tower.along, T.tower.side, T.tower.off, T.tower.foot + 1),
  board: settle(T.board.along, T.board.side, T.board.off, 0.4, true),
  torn: settle(T.torn.along, T.torn.side, T.torn.off, 1.4, true),
  tusked: settle(T.tusked.along, T.tusked.side, T.tusked.off, 0.8, true),
  lick: settle(T.lick.along, T.lick.side, T.lick.off, T.lick.size[0]),
  fig: settle(T.fig.along, T.fig.side, T.fig.off, 1.8),
  clawed: settle(T.clawed.along, T.clawed.side, T.clawed.off, 0.8),
  hide: settle(T.hide.along, T.hide.side, T.hide.off, 2.2),
  log: settle(T.log.along, T.log.side, T.log.off, 1.2),
};

/**
 * The falls: where the brook below the path drops most steeply, the rock shelf's lip, its edge
 * the water leaves, and the pool it falls into.
 */
/** @bakeWorldValue */
export const FALLS = (() => {
  const br = BROOKS[T.falls.brook]!;
  const p = trailAt(br.along);
  let i0 = 0;

  br.pts.forEach((q, i) => {
    if (Math.hypot(q[0] - p.x, q[1] - p.z) < Math.hypot(br.pts[i0]![0] - p.x, br.pts[i0]![1] - p.z)) i0 = i;
  });

  // The steepest three steps (4.5 m) below the path, well clear of its edge
  let lip = i0 + 4;

  for (let i = i0 + 4; i + 3 < br.pts.length && i < i0 + 24; i++) if (br.ys[i]! - br.ys[i + 3]! > br.ys[lip]! - br.ys[lip + 3]!) lip = i;
  const a = br.pts[lip]!, f = br.pts[lip + 3]!;
  const len = Math.hypot(f[0] - a[0], f[1] - a[1]) || 1;
  const u: XZ = [(f[0] - a[0]) / len, (f[1] - a[1]) / len];
  const edge: XZ = [a[0] + u[0] * len * 0.7, a[1] + u[1] * len * 0.7];
  const r = T.falls.poolRadius;
  const top = br.ys[lip]! - 0.02;
  // The hillside here is one even slope, so the pool is a basin dammed by boulders on its low
  // side, short along the flow: the water leaves the lip at ~0.6 m/s and lands just past the face
  const v0 = 0.6;
  const fall = (water: number) => v0 * Math.sqrt((2 * Math.max(top - water, 0.3)) / 9.8);
  let pool: XZ = [edge[0] + u[0] * 0.7, edge[1] + u[1] * 0.7];
  let water = heightAt(...pool) + 0.2;

  for (let k = 0; k < 3; k++) {
    const o = fall(water) + 0.35;
    pool = [edge[0] + u[0] * o, edge[1] + u[1] * o];
    water = heightAt(...pool) + 0.2;
  }

  return { lip: a, edge, pool, u, top, water, r, along: r * 0.6, v0 };
})();

// ---------------------------------------------------------------- what plants leave room for

/** Capsules kept clear: from a to b, `tree` metres for trees and `plant` for small plants. */
/** @bakeWorldValue */
export const SITE_CLEAR = (() => {
  const S = SITES;
  const out: { a: XZ; b: XZ; tree: number; plant: number }[] = [];
  const dot = (s: Site, tree: number, plant: number) => out.push({ a: [s.x, s.z], b: [s.x, s.z], tree, plant });
  dot(S.tower, T.tower.foot * 1.5 + 1.2, T.tower.foot + 1.4);
  dot(S.board, 1.8, 0.7);
  dot(S.torn, 3.2, 2.4);
  dot(S.tusked, 2.6, 0.9);
  dot(S.lick, T.lick.size[0] + 2.5, T.lick.size[0] + 0.5);
  dot(S.fig, 4.5, 2.6);
  dot(S.clawed, 2.8, 0.9);
  dot(S.hide, 3.8, 2.8);
  const [la, lb] = logEnds();
  out.push({ a: la, b: lb, tree: T.log.radius + 2, plant: T.log.radius + 0.35 });
  out.push({ a: FALLS.lip, b: FALLS.pool, tree: FALLS.r + 3, plant: 1.3 });
  out.push({ a: FALLS.pool, b: FALLS.pool, tree: FALLS.r + 3, plant: FALLS.r + 0.35 });

  return out;
})();

/** Whether a tree (or, `low`, a small plant) may grow at x, z, `margin` metres clear. */
export function siteFree(x: number, z: number, margin = 0, low = false) {
  for (const c of SITE_CLEAR) {
    const reach = (low ? c.plant : c.tree) + margin;

    if (Math.abs(x - c.a[0]) > reach + 12 || Math.abs(z - c.a[1]) > reach + 12) continue;
    const dx = c.b[0] - c.a[0], dz = c.b[1] - c.a[1];
    const t = Math.min(1, Math.max(0, ((x - c.a[0]) * dx + (z - c.a[1]) * dz) / (dx * dx + dz * dz || 1)));

    if (Math.hypot(x - c.a[0] - dx * t, z - c.a[1] - dz * t) < reach) return false;
  }

  return true;
}

/** The fallen log's two ends: along the contour, so it lies as it rolled to rest. */
function logEnds(): [XZ, XZ] {
  const s = SITES.log;
  const gx = heightAt(s.x + 0.5, s.z) - heightAt(s.x - 0.5, s.z);
  const gz = heightAt(s.x, s.z + 0.5) - heightAt(s.x, s.z - 0.5);
  const gl = Math.hypot(gx, gz) || 1;
  // Across the slope; of the two ways, the one nearer the path's own run so it lies beside it
  const p = trailAt(s.along);
  let d: XZ = [-gz / gl, gx / gl];

  if (d[0] * Math.sin(p.heading) + d[1] * Math.cos(p.heading) < 0) d = [-d[0], -d[1]];
  const h = T.log.length / 2;

  return [[s.x - d[0] * h, s.z - d[1] * h], [s.x + d[0] * h, s.z + d[1] * h]];
}

// ---------------------------------------------------------------- materials

/** A colour `k` darker and `grey` of the way to its own grey: weathering, each thing its own. */
const tone = (mat: Mat, k: number, grey = 0): Mat => {
  const avg = (mat.color[0] + mat.color[1] + mat.color[2]) / 3;

  return { ...mat, color: mapV3(mat.color, (v) => (v * (1 - grey) + avg * grey) * k) };
};

// Steel left thirty monsoons: flaking orange-brown, nearly black where water stands
const RUST: Mat = { ...M.steel, color: hex(0x6a3a22) };
const RUST_DEEP: Mat = { ...M.steel, color: hex(0x3e2416) };
const RUST_ORANGE: Mat = { ...M.steel, color: hex(0x8a4a24) };
const GI: Mat = { ...M.steel, color: hex(0x7c7e7a) };

// Teak and jungle-wood planks gone silver-grey, the rotted ones dark and soft
const PLANK: Mat = { color: hex(0x6a6458), roughness: 0.85, pattern: P.WOOD };
const ROT: Mat = { color: hex(0x3e382e), roughness: 0.95, pattern: P.WOOD };
const POLE: Mat = { color: hex(0x4c463a), roughness: 0.9, pattern: P.BARK };
const ROPE: Mat = { color: hex(0x5e5440), roughness: 0.95, pattern: P.PLAIN };
const MOSS: Mat = { color: hex(0x34401e), roughness: 0.95, pattern: P.PLAIN };

// Forest bark: dark grey-brown; a fig's smooth pale grey; sapwood bared by tusks, cream turning tan
const BARK: Mat = { color: hex(0x4a4036), roughness: 0.85, pattern: P.BARK };
const FIG_BARK: Mat = { color: hex(0x6c685c), roughness: 0.8, pattern: P.BARK };
const SAPWOOD: Mat = { color: hex(0xc4b088), roughness: 0.7, pattern: P.WOOD };
const SAP_OLD: Mat = { color: hex(0x8a7454), roughness: 0.8, pattern: P.WOOD };
const GOUGE: Mat = { color: hex(0x5a4430), roughness: 0.9, pattern: P.PLAIN };
const SCAR: Mat = { color: hex(0x4c463c), roughness: 0.85, pattern: P.PLAIN };
const SCRATCH: Mat = { color: hex(0xa89878), roughness: 0.8, pattern: P.PLAIN };

// Granite: grey, darker and greener where it stays wet; a laterite bank of raw red earth
const STONE: Mat = { color: hex(0x5a564e), roughness: 0.75, pattern: P.GRANITE };
const STONE_MOSSY: Mat = { color: hex(0x3e4232), roughness: 0.8, pattern: P.GRANITE };
const WET_STONE: Mat = { color: hex(0x2c2a26), roughness: 0.25, pattern: P.GRANITE };
const EARTH: Mat = { ...M.laterite, color: hex(0x7e4026), pattern: P.OUTCROP };
const EARTH_WET: Mat = { ...M.laterite, color: hex(0x55291a), pattern: P.OUTCROP };
const PRINT: Mat = { color: hex(0x2a160c), roughness: 0.6, pattern: P.PLAIN };
const DUNG_OLD: Mat = { color: hex(0x6e6248), roughness: 0.92, pattern: P.BARK };
const WATER: Mat = { color: hex(0x0b1210), roughness: 0.05, pattern: P.BROOK };

// Sindhooram fades from scarlet to a dull brick pink in a season of rain
const VERMILION_OLD: Mat = { color: hex(0x8a3a2c), roughness: 0.8, pattern: P.PLAIN };
const BRONZE_OLD: Mat = { color: hex(0x4a4230), roughness: 0.6, metallic: 0.7, pattern: P.BRASS };
const SOOT: Mat = { color: hex(0x2a1e16), roughness: 0.85, pattern: P.PLAIN };
const CLAY: Mat = { color: hex(0x6a3a22), roughness: 0.85, pattern: P.PLAIN };
const BAMBOO: Mat = { color: hex(0x6a7a2a), roughness: 0.5, pattern: P.PALM_BARK };
const BAMBOO_DRY: Mat = { color: hex(0x8a7a4a), roughness: 0.7, pattern: P.PALM_BARK };
const BAMBOO_SPLIT: Mat = { color: hex(0xcfc290), roughness: 0.6, pattern: P.PLAIN };
const BAMBOO_LEAF: Mat = { color: hex(0x6a7440), roughness: 0.6, pattern: SPRAY + speciesOrder.indexOf('bamboo'), doubleSided: true };
const FUNGUS: Mat = { color: hex(0x9a8a68), roughness: 0.8, pattern: P.PLAIN };
const GLOW: Mat = { color: hex(0xb8c0a0), roughness: 0.7, emission: [...T.log.glow], pattern: P.PLAIN };
const SIGN_WHITE: Mat = { color: hex(0xcfc8b4), roughness: 0.6, pattern: P.PLAIN };
const SIGN_YELLOW: Mat = { color: hex(0xb8962e), roughness: 0.6, pattern: P.PLAIN };
const SIGN_RED: Mat = { color: hex(0x8e1c12), roughness: 0.6, pattern: P.PLAIN };
const SIGN_BLACK: Mat = { color: hex(0x18160f), roughness: 0.6, pattern: P.PLAIN };

/** A blob turned by `yaw` about its own centre (world space). */
function turnedBlob(b: Builder, mat: Mat, at: V3, radii: V3, yaw: number, seg = 7, rings = 4, bump = 0.15) {
  const c = Math.cos(-yaw), s = Math.sin(-yaw);
  b.with({ at: [0, 0, 0], yaw }, () => b.blob(mat, [at[0] * c + at[2] * s, at[1], -at[0] * s + at[2] * c], radii, seg, rings, bump));
}

/**
 * A standing tree's bole in world space: a tapered trunk sunk in the ground with its root flare,
 * forking at the top into `limbs` that run on up into the dark canopy.
 */
function bole(b: Builder, bark: Mat, x: number, z: number, r: number, h: number, seed: number, limbs = 3, sides = 12) {
  const R = rng(seed);
  const y = heightAt(x, z);
  b.tube(bark, [x, y - 0.3, z], r * 1.1, r * 0.72, h + 0.3, sides, { rings: 4 });

  // Root flare: buttressing spurs running out a metre or so and down into the soil
  for (let i = 0, n = 4 + Math.floor(R() * 3); i < n; i++) {
    const a = (i / n) * Math.PI * 2 + R() * 0.6;
    const out = r * (2.4 + R() * 1.6);
    const tx = x + Math.sin(a) * out, tz = z + Math.cos(a) * out;
    b.sweep(bark, [[x + Math.sin(a) * r * 0.6, y + r * (1.4 + R()), z + Math.cos(a) * r * 0.6], [x + Math.sin(a) * r * 1.3, y + r * 0.5, z + Math.cos(a) * r * 1.3], [tx, heightAt(tx, tz) - 0.04, tz]], [r * 0.45, r * 0.32, r * 0.08], 5);
  }

  // Limbs from the top, forking once, thinning into the crown overhead
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * Math.PI * 2 + R() * 1.2;
    const lean = 0.5 + R() * 0.5;
    const L = 4 + R() * 3;
    const y0 = y + h * (0.88 + R() * 0.1);
    const mid: V3 = [x + Math.sin(a) * L * lean * 0.45, y0 + L * 0.5, z + Math.cos(a) * L * lean * 0.45];
    const end: V3 = [x + Math.sin(a) * L * lean, y0 + L * 0.9, z + Math.cos(a) * L * lean];
    b.sweep(bark, [[x, y0 - 0.4, z], mid, end], [r * 0.62, r * 0.42, r * 0.18], 6);
    const a2 = a + (R() - 0.5) * 1.6;
    b.sweep(bark, [mid, [mid[0] + Math.sin(a2) * L * 0.4, mid[1] + L * 0.45, mid[2] + Math.cos(a2) * L * 0.4]], [r * 0.3, r * 0.1], 5);
  }
}

// ---------------------------------------------------------------- the watchtower

/**
 * The department's old steel watchtower: four angle-iron legs on concrete pads, braced in three
 * storeys of crossed angles, a plank deck at 7.5 m with an angle rail and a tin roof over it.
 * Left since the camp moved: braces rusted through and fallen, the ladder's foot snapped off and
 * lying in the litter, deck planks gone, roof sheets torn off in some monsoon.
 */
function watchtower(b: Builder) {
  const s = SITES.tower;
  const { foot: F, top: Tp, deck } = T.tower;
  const r = rng(2141);
  const at = (k: number) => F + (Tp - F) * k;
  const steel = () => [RUST, RUST_DEEP, RUST_ORANGE][Math.floor(r() * 3)]!;
  // The ground's lowest corner sets the deck; the legs run down to each pad's own ground
  const deckY = deck + Math.min(...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([u, v]) => ground(s, u! * F, v! * F)));
  const leg = (u: number, v: number, k: number): V3 => [u * at(k), deckY * k + ground(s, u * F, v * F) * (1 - k) + 0.3 * (1 - k), v * at(k)];

  b.with({ at: [s.x, s.y, s.z], yaw: s.yaw }, () => {
    for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const gy = ground(s, u * F, v * F);
      // A cast pad 50 cm square, standing a hand proud, its edges broken
      b.box(tone(M.concrete, 0.7 + r() * 0.2, 0.3), [u * F, gy + 0.05, v * F], [0.26, 0.25, 0.26]);
      // The leg: an angle, two flanges, running up to the deck and on as a rail post
      const a = leg(u, v, 0), t = leg(u, v, 1);
      const m = steel();
      b.bar(m, a, t, 0.045);
      b.bar(m, [a[0] - u * 0.05, a[1], a[2]], [t[0] - u * 0.05, t[1], t[2]], 0.012);
      b.bar(m, [a[0], a[1], a[2] - v * 0.05], [t[0], t[1], t[2] - v * 0.05], 0.012);
      b.bar(steel(), t, [t[0], t[1] + 1.05, t[2]], 0.03);
      // Bolts at the foot plate
      b.open(() => {
        for (const o of [-0.12, 0.12]) b.box(RUST_DEEP, [u * F + o, gy + 0.31, v * F + o * 0.5], [0.02, 0.02, 0.02]);
      });
    }

    // Three storeys of bracing on each face: a ring at each storey, crossed diagonals between.
    // A third are gone; one hangs from its last bolt; one lies at the foot
    const faces = [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]] as const;
    let hung = false;

    for (const [[ua, va], [ub, vb]] of faces) {
      for (const k of [1 / 3, 2 / 3]) {
        if (r() < 0.2) continue;
        b.bar(steel(), leg(ua, va, k), leg(ub, vb, k), 0.03);
      }

      for (let st = 0; st < 3; st++) {
        const k0 = st / 3 + 0.02, k1 = (st + 1) / 3 - 0.02;

        for (const flip of [0, 1]) {
          const p0 = flip ? leg(ua, va, k0) : leg(ub, vb, k0);
          const p1 = flip ? leg(ub, vb, k1) : leg(ua, va, k1);
          const roll = r();

          if (roll < 0.3) continue;

          if (roll < 0.36 && !hung && st > 0) {
            // Rusted through at one end: swung down from the other, hanging
            hung = true;
            const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
            b.bar(RUST_ORANGE, p1, [p1[0] + (r() - 0.5) * 0.3, p1[1] - L * 0.97, p1[2] + (r() - 0.5) * 0.3], 0.03);
            continue;
          }

          b.bar(steel(), p0, p1, 0.028);
        }
      }
    }

    // Fallen braces lying in the litter, rust-red and half buried
    for (let i = 0; i < 3; i++) {
      const a = r() * Math.PI * 2, o = F * (0.6 + r() * 0.9), L = 1.8 + r() * 1.4, t = r() * Math.PI;
      const x0 = Math.sin(a) * o - Math.cos(t) * L / 2, z0 = Math.cos(a) * o - Math.sin(t) * L / 2;
      const x1 = x0 + Math.cos(t) * L, z1 = z0 + Math.sin(t) * L;
      b.bar(RUST_DEEP, [x0, ground(s, x0, z0) + 0.02, z0], [x1, ground(s, x1, z1) + 0.02, z1], 0.028);
    }

    // The deck: an angle frame, three joists, planks across with gaps where they've gone
    const k = Tp;
    b.open(() => {
      for (const [ax, az, bx, bz] of [[-k, -k, k, -k], [k, -k, k, k], [k, k, -k, k], [-k, k, -k, -k]] as const) b.bar(steel(), [ax, deckY, az], [bx, deckY, bz], 0.035);

      for (const jx of [-k * 0.5, 0, k * 0.5]) b.bar(steel(), [jx, deckY - 0.04, -k], [jx, deckY - 0.04, k], 0.03);
      const n = Math.round((k * 2) / 0.17);

      for (let i = 0; i < n; i++) {
        const z = -k + 0.085 + i * ((k * 2 - 0.17) / (n - 1));
        const roll = r();

        if (roll < 0.32) continue;
        const plank = tone(roll < 0.45 ? ROT : PLANK, 0.8 + r() * 0.35, r() * 0.3);

        if (roll < 0.42) {
          // Broken across, one half fallen through, the other hanging off its last nail
          const hx = -k + r() * k;
          b.box(plank, [(hx - k) / 2, deckY + 0.04, z], [(hx + k) / 2, 0.018, 0.075]);
          b.bar(plank, [hx, deckY + 0.02, z], [hx + 0.2, deckY - 1.0 - r() * 0.4, z + (r() - 0.5) * 0.3], 0.03);
          continue;
        }

        b.with({ at: [(r() - 0.5) * 0.05, 0, z], yaw: (r() - 0.5) * 0.05 }, () => b.box(plank, [0, deckY + 0.04, 0], [k + 0.05, 0.018 + r() * 0.006, 0.075 + r() * 0.01]));
      }

      // The rail: a top angle round three sides; on the fourth bent down where something fell on it
      const rail = deckY + 1.0;

      for (const [ax, az, bx, bz] of [[-k, -k, k, -k], [k, -k, k, k], [-k, k, -k, -k]] as const) {
        b.bar(steel(), [ax, rail, az], [bx, rail, bz], 0.025);
        b.bar(steel(), [ax, deckY + 0.5, az], [bx, deckY + 0.5, bz], 0.018);
      }

      b.sweep(RUST, [[k, rail, k], [k * 0.2, rail - 0.25, k + 0.05], [-k * 0.4, deckY + 0.3, k + 0.25]], [0.025, 0.025, 0.025], 4);

      // The roof: four angle posts to a low-pitched frame, two of its six tin sheets still on, a
      // third torn loose and hanging by a corner over the edge
      const ry = deckY + 2.2, ridge = deckY + 2.7;

      for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) b.bar(steel(), [u * k, rail, v * k], [u * k, ry, v * k], 0.025);
      b.bar(steel(), [-k - 0.2, ridge, 0], [k + 0.2, ridge, 0], 0.025);

      for (const v of [-1, 1]) b.bar(steel(), [-k - 0.2, ry, v * (k + 0.2)], [k + 0.2, ry, v * (k + 0.2)], 0.025);

      const sheet = (x0: number, x1: number, v: number, drop = 0) => {
        const mat = tone(M.tin, 0.4 + r() * 0.2, 0.5);
        const e = v * (k + 0.3);
        b.quad(mat, [x0, ridge + 0.02, 0], [x1, ridge + 0.02, 0], [x1, ry + 0.02 - drop, e], [x0, ry + 0.02 - drop * 0.3, e], [0, 1, 0]);
        b.quad(tone(RUST_DEEP, 0.9), [x0, ridge, 0], [x1, ridge, 0], [x1, ry - drop, e], [x0, ry - drop * 0.3, e], [0, -1, 0]);
      };

      sheet(-k - 0.2, -k + 0.65, -1);
      sheet(k - 0.65, k + 0.2, 1, 0.12);
      sheet(-0.4, 0.45, -1, 0.05);
      // The loose one hanging off the north edge
      const hx = k * 0.3;
      b.quad(tone(M.tin, 0.45, 0.5), [hx, ry, k + 0.2], [hx + 0.8, ry - 0.1, k + 0.25], [hx + 0.95, ry - 1.4, k + 0.55], [hx + 0.1, ry - 1.3, k + 0.5], [0, 0, 1]);
      b.quad(tone(RUST_DEEP, 0.9), [hx, ry, k + 0.2], [hx + 0.8, ry - 0.1, k + 0.25], [hx + 0.95, ry - 1.4, k + 0.55], [hx + 0.1, ry - 1.3, k + 0.5], [0, 0, -1]);
    });

    // The ladder up the face toward the path: flat-bar stringers and round rungs every 30 cm,
    // many rusted out. Its lowest 2.4 m snapped off at a weld and lies in the litter at the foot
    b.open(() => {
      const lad = (k2: number, x: number): V3 => {
        const p = leg(1, 1, k2);

        return [x, p[1], p[2] + 0.12];
      };

      const k0 = 2.4 / deckY;

      for (const x of [0.05, 0.5]) b.bar(RUST, lad(k0, x), lad(1.04, x), 0.022);

      for (let y = 2.55; y < deckY; y += 0.3) {
        if (r() < 0.35) continue;
        const kk = y / deckY;
        b.bar(r() < 0.5 ? RUST_DEEP : RUST, lad(kk, 0.05), lad(kk, 0.5), 0.012);
      }

      // The snapped foot section, fallen out and lying at a slant
      const fx = 0.6, fz = F + 1.0;
      const tx = fx + 0.6, tz = fz + 2.2;

      for (const o of [0, 0.45]) b.bar(RUST_DEEP, [fx + o, ground(s, fx + o, fz) + 0.03, fz], [tx + o, ground(s, tx + o, tz) + 0.03, tz], 0.022);

      for (let i = 1; i < 8; i++) {
        if (r() < 0.3) continue;
        const t = i / 8;
        const x = fx + (tx - fx) * t, z = fz + (tz - fz) * t;
        b.bar(RUST, [x, ground(s, x, z) + 0.04, z], [x + 0.45, ground(s, x + 0.45, z) + 0.04, z], 0.012);
      }
    });
  });

  // Something to bump into at each leg, to the height a walker meets
  for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    const [wx, wz] = world(s, u * F, v * F);
    b.solids.push({ kind: 'cyl', c: [wx, heightAt(wx, wz) - 0.2, wz], r: 0.3, h: 2.6 });
  }
}

// ---------------------------------------------------------------- the warning board

/**
 * The department's board before the crossing: a steel sheet on two galvanised pipes painted in
 * black and white bands, the wild-animal warning in Malayalam and English above an elephant
 * pictogram, the paint chalked and rust running from the bolts. One pipe knocked crooked.
 */
function warningBoard(b: Builder) {
  const s = SITES.board;
  const r = rng(3841);
  const p = trailAt(s.along);
  // Facing down the path, to whoever is coming up it, turned a quarter toward the tread
  const n: XZ = [-Math.sin(p.heading) - Math.cos(p.heading) * T.board.side * 0.3, -Math.cos(p.heading) + Math.sin(p.heading) * T.board.side * 0.3];
  const yaw = Math.atan2(n[0], n[1]);
  b.with({ at: [s.x, s.y, s.z], yaw }, () => {
    b.with({ at: [0, 0, 0], yaw: 0.04 }, () => {
      for (const u of [-0.42, 0.42]) {
        const lean = u > 0 ? 0.05 : 0;
        b.bar(tone(GI, 0.8 + r() * 0.2, 0.2), [u, -0.4, -0.04], [u + lean, 2.3, -0.04 - lean * 0.5], 0.024);

        // Black and white bands on the foot, chalked
        for (let k = 0; k < 4; k++) b.bar(tone(k % 2 ? SIGN_WHITE : SIGN_BLACK, 0.7 + r() * 0.2, 0.3), [u, 0.02 + k * 0.22, -0.04], [u, 0.24 + k * 0.22, -0.04], 0.027);
      }

      // The upper sheet: the warning, lettered (signs atlas cell 11)
      b.box(RUST, [0, 1.95, -0.012], [0.46, 0.36, 0.008]);
      b.board([0, 1.95, 0.0], [0, 0, 1], 0.9, 0.7, 11);
      // The lower sheet: an elephant in black on chalky yellow inside a red border
      b.box(RUST, [0, 1.25, -0.012], [0.36, 0.28, 0.008]);
      b.open(() => {
        const z = 0.0;
        b.box(tone(SIGN_RED, 0.75, 0.2), [0, 1.25, z], [0.35, 0.27, 0.002]);
        b.box(tone(SIGN_YELLOW, 0.8, 0.25), [0, 1.25, z + 0.002], [0.31, 0.23, 0.002]);
        const E = (x: number, y: number, w: number, h: number) => b.blob(SIGN_BLACK, [x, 1.25 + y, z + 0.005], [w, h, 0.002], 8, 3);
        E(0.02, 0.03, 0.15, 0.1);
        E(-0.13, 0.05, 0.07, 0.08);
        E(-0.17, 0.0, 0.05, 0.07);

        for (const lx of [-0.07, -0.01, 0.07, 0.13]) b.box(SIGN_BLACK, [lx, 1.25 - 0.1, z + 0.005], [0.022, 0.06, 0.002]);
        b.sweep(SIGN_BLACK, [[-0.19, 1.27, z + 0.006], [-0.23, 1.2, z + 0.006], [-0.22, 1.12, z + 0.006], [-0.19, 1.1, z + 0.006]], [0.016, 0.014, 0.011, 0.008], 4);

        // Rust come through along the foot of each sheet and at its corners, streaks from the bolts
        for (const [y0, w] of [[1.59, 0.45], [0.97, 0.35]] as const) {
          for (let x = -w; x < w - 0.02;) {
            const len = 0.03 + r() * 0.1;
            b.box(r() < 0.5 ? RUST_DEEP : RUST_ORANGE, [x + len / 2, y0 + 0.01 + r() * 0.015, z + 0.006], [len / 2, 0.008 + r() * 0.02, 0.001]);
            x += len + r() * 0.06;
          }
        }

        for (const [x, y] of [[-0.42, 2.2], [0.42, 2.2], [-0.42, 1.7], [0.42, 1.7], [-0.32, 1.4], [0.32, 1.4], [-0.32, 1.1], [0.32, 1.1]] as const) {
          b.box(RUST_DEEP, [x, y, z + 0.008], [0.01, 0.01, 0.003]);
          const run = 0.04 + r() * 0.12;
          b.box(RUST, [x, y - 0.012 - run / 2, z + 0.007], [0.004, run / 2, 0.001]);
        }
      });
    });
  });
}

// ---------------------------------------------------------------- what the herd left

/**
 * A clump the herd fed on last night: culms pulled over and split, stripped of leaves and
 * chewed, a few snapped off at the height of a trunk's reach, shredded leaves on the ground.
 */
function tornBamboo(b: Builder) {
  const s = SITES.torn;
  const r = rng(4243);
  b.with({ at: [s.x, s.y - 0.05, s.z], yaw: s.yaw }, () => bambooClump(b, r, 0.72));
  b.open(() => b.with({ at: [s.x, s.y, s.z], yaw: s.yaw }, () => {
    // Pulled over toward the path and broken where they bent, lying out across the litter
    for (let i = 0; i < 9; i++) {
      const a = (r() - 0.5) * 2.4;
      const o = 0.3 + r() * 0.3;
      const bend = 0.8 + r() * 1.4;
      const L = 2.4 + r() * 1.6;
      const x0 = Math.sin(a) * o, z0 = Math.cos(a) * o;
      const kx = Math.sin(a) * (o + 0.4), kz = Math.cos(a) * (o + 0.4);
      const ex = Math.sin(a + (r() - 0.5) * 0.4) * (o + L), ez = Math.cos(a + (r() - 0.5) * 0.4) * (o + L);
      const mat = r() < 0.3 ? BAMBOO_DRY : BAMBOO;
      b.sweep(mat, [[x0, -0.05, z0], [kx, bend, kz], [kx * 1.15, bend * 0.75, kz * 1.15], [ex, ground(s, ex, ez) + 0.05, ez]], [0.05, 0.045, 0.042, 0.025], 5);

      // Split at the break, the pale inside showing in splinters
      for (let k = 0; k < 3; k++) {
        const o2 = (k - 1) * 0.03;
        b.sweep(BAMBOO_SPLIT, [[kx + o2, bend, kz], [kx * 1.12 + o2 * 3, bend * 0.82 + (r() - 0.5) * 0.15, kz * 1.12 + (r() - 0.5) * 0.1]], [0.012, 0.003], 3);
      }
    }

    // Snapped off standing, their tops shredded where a trunk wrenched them
    for (let i = 0; i < 6; i++) {
      const a = r() * Math.PI * 2, o = 0.2 + r() * 0.45, h = 0.9 + r() * 1.4;
      const x = Math.sin(a) * o, z = Math.cos(a) * o;
      b.sweep(BAMBOO, [[x, -0.05, z], [x * 1.05, h, z * 1.05]], [0.05, 0.046], 5);

      for (let k = 0; k < 4; k++) {
        const t = (k / 4) * Math.PI * 2;
        b.sweep(BAMBOO_SPLIT, [[x + Math.sin(t) * 0.03, h - 0.02, z + Math.cos(t) * 0.03], [x + Math.sin(t) * 0.06, h + 0.12 + r() * 0.25, z + Math.cos(t) * 0.06]], [0.01, 0.002], 3);
      }
    }

    // Leaves stripped and dropped, still green, and chewed wads of fibre
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI * 2, o = 0.8 + r() * 3.5, t = r() * Math.PI * 2;
      const x = Math.sin(a) * o, z = Math.cos(a) * o, y = ground(s, x, z) + 0.02;
      const L = 0.18 + r() * 0.12, w = 0.02;
      const dx = Math.sin(t) * L, dz = Math.cos(t) * L, nx = Math.cos(t) * w, nz = -Math.sin(t) * w;
      b.card(BAMBOO_LEAF, [x - nx, y, z - nz], [x + nx, y, z + nz], [x + dx + nx, y + 0.01, z + dz + nz], [x + dx - nx, y + 0.01, z + dz - nz], [0, 1, 0], [0, 1, 1, 0]);
    }

    for (let i = 0; i < 5; i++) {
      const a = r() * Math.PI * 2, o = 1 + r() * 2.5;
      const x = Math.sin(a) * o, z = Math.cos(a) * o;
      b.blob(BAMBOO_SPLIT, [x, ground(s, x, z) + 0.02, z], [0.05, 0.02, 0.04], 5, 3, 0.4);
    }
  }));
}

/**
 * A tree the herd has debarked: on its side toward their path a sheet of bark prised off from
 * knee to above head height, the cream sapwood scored by tusk gouges, strips of bark hanging
 * and torn pieces in the litter. An older wound below it, gone tan and callused at the edges.
 */
function tuskedTree(b: Builder) {
  const s = SITES.tusked;
  const R = T.tusked.radius;
  const r = rng(4317);
  const h = 11;
  bole(b, tone(BARK, 0.85 + r() * 0.2, 0.2), s.x, s.z, R, h, 4318, 3, 20);
  // The tube's radius at a height above the ground, to its faces' middle (20 sides)
  const rad = (y: number) => (R * 1.1 + (R * 0.72 - R * 1.1) * ((y + 0.3) / (h + 0.3))) * 0.988;
  // Facing the crossing
  const face = Math.atan2(CROSSING.at[0] - s.x, CROSSING.at[1] - s.z);

  const patch = (mat: Mat, y0: number, y1: number, a0: number, a1: number, lift: number) =>
    b.surface(mat, 6, 4, (u, v) => {
      const y = y0 + (y1 - y0) * v;
      // A ragged edge: the arc narrows and wanders up the wound
      const w = 1 - 0.25 * Math.sin(v * Math.PI * 2.3 + a0 * 3);
      const a = face + (a0 + (a1 - a0) * u) * w;
      const rr = rad(y) + lift;

      return [s.x + Math.sin(a) * rr, s.y + y, s.z + Math.cos(a) * rr];
    });

  patch(SAPWOOD, 0.75, 2.05, -0.9, 1.0, 0.006);
  patch(SAP_OLD, 0.25, 0.7, -0.5, 0.6, 0.005);

  b.open(() => {
    // Tusk gouges: grooves raked up and across the bared wood
    for (let i = 0; i < 6; i++) {
      const a = face + (r() - 0.5) * 1.3;
      const y = 0.9 + r() * 0.9;
      const a2 = a + (r() - 0.5) * 0.3;
      const y2 = y + 0.2 + r() * 0.3;
      b.sweep(GOUGE, [[s.x + Math.sin(a) * (rad(y) + 0.008), s.y + y, s.z + Math.cos(a) * (rad(y) + 0.008)], [s.x + Math.sin(a2) * (rad(y2) + 0.008), s.y + y2, s.z + Math.cos(a2) * (rad(y2) + 0.008)]], [0.008, 0.005], 3);
    }

    // Strips of bark still hanging from the top of the wound, curling out and down
    for (let i = 0; i < 7; i++) {
      const a = face + (-0.85 + (i / 6) * 1.8);
      const y = 2.0 + r() * 0.1;
      const L = 0.3 + r() * 0.7;
      const c = rad(y) + 0.02;
      b.sweep(tone(BARK, 0.8 + r() * 0.3, 0.2), [[s.x + Math.sin(a) * c, s.y + y, s.z + Math.cos(a) * c], [s.x + Math.sin(a) * (c + 0.06), s.y + y - L * 0.5, s.z + Math.cos(a) * (c + 0.06)], [s.x + Math.sin(a) * (c + 0.12 + r() * 0.1), s.y + y - L, s.z + Math.cos(a) * (c + 0.12)]], [0.025, 0.02, 0.012], 3);
    }

    // Torn bark in the litter round the foot, inner side up and pale
    for (let i = 0; i < 9; i++) {
      const a = face + (r() - 0.5) * 2.2, o = R + 0.3 + r() * 1.2;
      const x = s.x + Math.sin(a) * o, z = s.z + Math.cos(a) * o;
      b.with({ at: [x, heightAt(x, z) + 0.015, z], yaw: r() * Math.PI }, () => b.box(r() < 0.5 ? SAP_OLD : tone(BARK, 0.9), [0, 0, 0], [0.04 + r() * 0.04, 0.008, 0.12 + r() * 0.2]));
    }
  });
}

/**
 * The salt lick: a low bank of red earth where the herd digs and licks for its salts, the face
 * gouged by tusks, the floor below it bare, pawed and printed, a few old boluses in it.
 */
function saltLick(b: Builder) {
  const s = SITES.lick;
  const r = rng(4491);
  const [A, B] = T.lick.size;
  // The bank on the uphill side
  const gx = heightAt(s.x + 0.5, s.z) - heightAt(s.x - 0.5, s.z);
  const gz = heightAt(s.x, s.z + 0.5) - heightAt(s.x, s.z - 0.5);
  const gl = Math.hypot(gx, gz) || 1;
  const up: XZ = gl > 0.02 ? [gx / gl, gz / gl] : [-Math.sin(s.yaw), -Math.cos(s.yaw)];
  const across: XZ = [up[1], -up[0]];
  const wob = [r(), r(), r(), r()];
  const edge = (a: number) => 1 + 0.16 * Math.sin(a * 2 + wob[0]! * 6) + 0.1 * Math.sin(a * 3 + wob[1]! * 6) + 0.06 * Math.sin(a * 5 + wob[2]! * 6);

  // The floor: bare earth, the edge feathered down into the litter
  b.surface(EARTH, 28, 5, (u, v) => {
    const a = u * Math.PI * 2;
    const e = edge(a) * v;
    const x = s.x + (Math.cos(a) * across[0] * A + Math.sin(a) * up[0] * B) * e;
    const z = s.z + (Math.cos(a) * across[1] * A + Math.sin(a) * up[1] * B) * e;

    return [x, heightAt(x, z) + (v < 0.99 ? 0.03 : 0.004), z];
  }, true);

  // Darker, damper earth where they've licked deepest, toward the bank
  b.surface(EARTH_WET, 16, 2, (u, v) => {
    const a = u * Math.PI * 2;
    const e = edge(a + 1) * v * 0.45;
    const x = s.x + up[0] * B * 0.45 + (Math.cos(a) * across[0] * A + Math.sin(a) * up[0] * B * 0.6) * e;
    const z = s.z + up[1] * B * 0.45 + (Math.cos(a) * across[1] * A + Math.sin(a) * up[1] * B * 0.6) * e;

    return [x, heightAt(x, z) + 0.036, z];
  }, true);

  // The bank: raw red earth heaped along the uphill edge, its face cut back and gouged
  for (let i = 0; i < 6; i++) {
    const t = (i / 5 - 0.5) * 1.7;
    const x = s.x + across[0] * A * t + up[0] * B * (1.05 - Math.abs(t) * 0.25);
    const z = s.z + across[1] * A * t + up[1] * B * (1.05 - Math.abs(t) * 0.25);
    const h = 0.45 + r() * 0.4 - Math.abs(t) * 0.2;
    turnedBlob(b, i % 2 ? EARTH : tone(EARTH, 0.85), [x, heightAt(x, z) - 0.1, z], [0.7 + r() * 0.3, h, 0.5 + r() * 0.2], Math.atan2(across[0], across[1]), 7, 4, 0.22);
  }

  b.open(() => {
    // Tusk grooves raked down the bank's face
    for (let i = 0; i < 10; i++) {
      const t = (r() - 0.5) * 1.4;
      const x = s.x + across[0] * A * t + up[0] * B * 0.62;
      const z = s.z + across[1] * A * t + up[1] * B * 0.62;
      const y = heightAt(x, z);
      b.sweep(EARTH_WET, [[x + up[0] * 0.25, y + 0.42 + r() * 0.15, z + up[1] * 0.25], [x - up[0] * 0.02, y + 0.06, z - up[1] * 0.02]], [0.02, 0.012], 3);
    }

    // Prints all over the floor, overlapping, some half-scuffed
    for (let i = 0; i < 16; i++) {
      const a = r() * Math.PI * 2, e = Math.sqrt(r()) * 0.8;
      const x = s.x + (Math.cos(a) * across[0] * A + Math.sin(a) * up[0] * B) * e;
      const z = s.z + (Math.cos(a) * across[1] * A + Math.sin(a) * up[1] * B) * e;
      const y = heightAt(x, z) + 0.04;
      const rad = 0.17 + r() * 0.08, sq = 0.85 + r() * 0.3;
      b.surface(PRINT, 10, 1, (u, v) => {
        const q = u * Math.PI * 2;

        return [x + Math.cos(q) * rad * v * sq, y + 0.002 * v, z + Math.sin(q) * rad * v];
      }, true);
    }

    // Old dung, dried grey and broken up by beetles
    for (let i = 0; i < 6; i++) {
      const a = r() * Math.PI * 2, o = A * (0.9 + r() * 0.4);
      const x = s.x + Math.cos(a) * o, z = s.z + Math.sin(a) * o * 0.7;
      const k = 0.08 + r() * 0.04;
      b.blob(DUNG_OLD, [x, heightAt(x, z) + k * 0.3, z], [k * 1.2, k * 0.5, k], 7, 4, 0.4);
    }
  });
}

// ---------------------------------------------------------------- the fig and its shrine

/**
 * An old stone shrine a strangler fig has taken. The fig began as a seed in the crown of a tree
 * long dead; its roots came down round the host and fused into a lattice that stands alone now,
 * hollow, and the roots grew over the little granite shrine at its foot, lifting its roof slab
 * and splitting a wall. The vermilion on the stone is a season's rain old; the bronze lamp
 * inside is green-black; clay lamps of other years lie burnt out on the plinth.
 */
function figShrine(b: Builder) {
  const s = SITES.fig;
  const r = rng(6121);
  // The fig stands behind the shrine, away from the path
  const [fx, fz] = world(s, 0, -1.2);
  const fy = heightAt(fx, fz);
  const RAD = 0.95, H = 9.5;
  const bark = (k = 1) => tone(FIG_BARK, (0.85 + r() * 0.25) * k, r() * 0.2);
  const roots: V3[][] = [];
  const n = 15;
  const faceA = Math.atan2(s.x - fx, s.z - fz);

  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (r() - 0.5) * 0.2;
    const front = Math.abs(Math.atan2(Math.sin(a - faceA), Math.cos(a - faceA))) < 0.75;
    const pts: V3[] = [];

    for (let k = 0; k <= 7; k++) {
      const t = k / 7;
      const y = t * H;
      // Flaring wide at the foot into buttress-roots, wandering as they come down
      const rr = RAD * (1 + 0.8 * Math.pow(1 - t, 3)) + Math.sin(t * 9 + i) * 0.08;
      const aa = a + Math.sin(t * 5 + i * 2.1) * 0.08;
      pts.push([fx + Math.sin(aa) * rr, fy + y - (k === 0 ? 0.25 : 0), fz + Math.cos(aa) * rr]);
    }

    if (front) {
      // Those on the shrine's side come down over it: across the roof slab, down its walls
      const [rx, rz] = world(s, (i % 3 - 1) * 0.35, -0.15);
      // ...to either side of its opening, not across it
      const [ex, ez] = world(s, (i % 2 ? 1 : -1) * (0.52 + r() * 0.15), 0.5 + r() * 0.25);
      pts.splice(0, 2, [ex, heightAt(ex, ez) - 0.1, ez], [rx, s.y + 0.98, rz], [(rx + pts[2]![0]) / 2, s.y + 1.3, (rz + pts[2]![2]) / 2]);
    }

    roots.push(pts);
    b.sweep(bark(), pts, pts.map((_, k) => (k < 2 ? 0.16 : 0.13) * (1 - k / 12) + r() * 0.03), 6);
  }

  // The lattice: roots grown into each other where they touched, slanting from one to the next
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 3; j++) {
      const k = 2 + Math.floor(r() * 5);
      const a = roots[i]![k]!, c = roots[(i + 1) % n]![Math.min(7, k + (r() < 0.5 ? 1 : 0))]!;
      b.sweep(bark(), [a, c], [0.07 + r() * 0.04, 0.06], 5);
    }
  }

  // The crown's limbs from the top of the lattice, and thin aerial roots hanging from them
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + r();
    const L = 5 + r() * 4;
    const end: V3 = [fx + Math.sin(a) * L, fy + H + 2 + r() * 3, fz + Math.cos(a) * L];
    b.sweep(bark(), [[fx, fy + H - 1, fz], [fx + Math.sin(a) * L * 0.5, fy + H + 1.2, fz + Math.cos(a) * L * 0.5], end], [0.4, 0.25, 0.1], 7);

    for (let k = 0; k < 3; k++) {
      const t = 0.35 + r() * 0.5;
      const x = fx + Math.sin(a) * L * t, z = fz + Math.cos(a) * L * t;
      const top = fy + H + 0.5 + t * 2;
      const reach = r() < 0.5 ? heightAt(x, z) + 0.02 : top - 2 - r() * 4;
      b.sweep(bark(0.9), [[x, top, z], [x + 0.05, (top + reach) / 2, z + 0.04], [x + 0.08, reach, z]], [0.02, 0.015, 0.006], 3);
    }
  }

  b.solids.push({ kind: 'cyl', c: [fx, fy - 0.2, fz], r: RAD * 1.3, h: 3 });

  // The shrine: a plinth, three walls of dressed granite, a roof slab lifted and cracked
  b.with({ at: [s.x, s.y, s.z], yaw: s.yaw }, () => {
    const stone = () => tone(r() < 0.5 ? STONE : STONE_MOSSY, 0.75 + r() * 0.25, 0.1);
    b.box(stone(), [0, -0.02, 0], [0.5, 0.28, 0.42], 'y-');
    b.box(stone(), [-0.36, 0.6, -0.05], [0.07, 0.34, 0.32]);
    // The right wall split, its outer half pushed out by a root
    b.box(stone(), [0.34, 0.58, -0.17], [0.07, 0.32, 0.2]);
    b.with({ at: [0.4, 0, 0.12], yaw: -0.12 }, () => b.box(stone(), [0, 0.56, 0], [0.07, 0.3, 0.11]));
    b.box(stone(), [0, 0.6, -0.33], [0.32, 0.34, 0.06]);
    b.open(() => {
      // The roof slab cracked across: one half still on its walls, the other lifted on a root
      // and slewed round
      b.box(stone(), [-0.24, 0.98, -0.02], [0.26, 0.045, 0.44]);
      b.with({ at: [0.27, 0, -0.02], yaw: 0.09 }, () => b.box(stone(), [0, 1.09, 0], [0.23, 0.045, 0.43]));

      // Inside: the deity a rough worn stone, its vermilion faded to brick pink
      b.blob(tone(STONE, 0.7), [0, 0.42, -0.15], [0.1, 0.19, 0.08], 7, 5, 0.18);
      b.blob(VERMILION_OLD, [0, 0.47, -0.1], [0.075, 0.12, 0.04], 6, 4, 0.2);
      b.blob(tone(VERMILION_OLD, 0.8, 0.3), [0.02, 0.38, 0.18], [0.12, 0.012, 0.08], 6, 3, 0.4);
      // A bronze lamp gone green-black, fallen on its side
      b.with({ at: [0.16, 0.27, 0.12], yaw: 0.7 }, () => {
        b.with({ at: [0, 0, 0], yaw: 0 }, () => {
          b.sweep(BRONZE_OLD, [[0, 0.03, -0.12], [0, 0.04, 0.1]], [0.045, 0.012], 7);
          b.lathe(BRONZE_OLD, [0, 0.03, 0.14], [[0, -0.03], [0.05, -0.02], [0.06, 0.0], [0.0, 0.01]], 8);
        });
      });

      // Clay lamps of other years on the plinth's lip, black at the wick
      for (const [x, z] of [[-0.3, 0.32], [-0.18, 0.36], [0.3, 0.33]] as const) {
        b.lathe(r() < 0.5 ? SOOT : CLAY, [x, 0.27, z], [[0.0, 0], [0.045, 0.005], [0.055, 0.02], [0.04, 0.032], [0.0, 0.022]], 7);
      }

      // Smears of vermilion and turmeric-gone-brown on the roots either side, where people touch
      for (const [x, y] of [[-0.55, 0.9], [0.6, 1.05]] as const) b.blob(VERMILION_OLD, [x, y, 0.15], [0.06, 0.09, 0.025], 6, 3, 0.3);

      // Fallen fig leaves and dry figs on the plinth and its step
      for (let i = 0; i < 18; i++) {
        const x = (r() - 0.5) * 1.2, z = 0.1 + r() * 0.6;
        const y = Math.max(z < 0.42 && Math.abs(x) < 0.5 ? 0.265 : 0, ground(s, x, z)) + 0.008;

        if (i % 3) b.with({ at: [x, y, z], yaw: r() * 6.28 }, () => b.box(tone(SAP_OLD, 0.5 + r() * 0.3, 0.2), [0, 0, 0], [0.035, 0.002, 0.06]));
        else b.blob(tone(CLAY, 0.8), [x, y + 0.008, z], [0.012, 0.01, 0.012], 5, 3);
      }
    });

    // A small stone lamp-post (kalvilakku) before it, leaning where the ground has moved
    b.with({ at: [0.55, 0, 0.75], yaw: 0.3 }, () => {
      const gy = ground(s, 0.55, 0.75);
      b.box(stone(), [0, gy + 0.05, 0], [0.12, 0.1, 0.12]);
      b.sweep(stone(), [[0, gy + 0.1, 0], [0.02, gy + 0.55, 0.01], [0.05, gy + 0.72, 0.02]], [0.055, 0.045, 0.045], 6);
      b.lathe(stone(), [0.05, gy + 0.72, 0.02], [[0, 0], [0.1, 0.01], [0.11, 0.05], [0.07, 0.07], [0, 0.06]], 8);
      b.blob(SOOT, [0.05, gy + 0.79, 0.02], [0.06, 0.008, 0.06], 6, 2);
    });
  });
}

/**
 * A big fig a sloth bear climbs for its fruit: its smooth grey bark scored by sets of four or five
 * claw marks, a couple of centimetres apart and ten to twenty long, climbing in alternate hands
 * from knee height up past the first limbs. The highest are fresh and pale; the older ones have
 * healed dark and raised. Figs the bear dropped lie round the foot.
 */
function clawedTree(b: Builder) {
  const s = SITES.clawed;
  const R = T.clawed.radius;
  const r = rng(6623);
  const h = 13;
  bole(b, tone(FIG_BARK, 0.9 + r() * 0.15, 0.1), s.x, s.z, R, h, 6624, 4, 20);
  const rad = (y: number) => (R * 1.1 + (R * 0.72 - R * 1.1) * ((y + 0.3) / (h + 0.3))) * 0.988 + 0.002;
  const face = Math.atan2(trailAt(s.along).x - s.x, trailAt(s.along).z - s.z);

  b.open(() => {
    for (let set = 0; set < 16; set++) {
      // Climbing hand over hand: left, right, a little higher each reach
      const y = 0.45 + set * 0.3 + r() * 0.12;
      const side = set % 2 ? 1 : -1;
      const a0 = face + side * (0.35 + r() * 0.2) + (r() - 0.5) * 0.15;
      const fresh = y > 2.8 || r() < 0.2;
      const mat = fresh ? SCRATCH : SCAR;
      const claws = 4 + Math.floor(r() * 2);
      const L = 0.1 + r() * 0.1;
      const slant = (r() - 0.5) * 0.08;

      for (let c = 0; c < claws; c++) {
        const a = a0 + ((c - claws / 2) * 0.022) / rad(y);
        const y0 = y + Math.sin(c / claws * Math.PI) * 0.015;
        const y1 = y0 - L * (0.8 + r() * 0.3);
        b.sweep(mat, [[s.x + Math.sin(a) * rad(y0), s.y + y0, s.z + Math.cos(a) * rad(y0)], [s.x + Math.sin(a + slant) * rad(y1), s.y + y1, s.z + Math.cos(a + slant) * rad(y1)]], [0.0045, 0.002], 3);
      }
    }

    // Figs dropped round the foot, some bitten
    for (let i = 0; i < 22; i++) {
      const a = r() * Math.PI * 2, o = R + 0.4 + r() * 2.5;
      const x = s.x + Math.sin(a) * o, z = s.z + Math.cos(a) * o;
      const k = 0.012 + r() * 0.006;
      b.blob(tone(CLAY, 0.7 + r() * 0.5, 0.1), [x, heightAt(x, z) + k * 0.7, z], [k, k * 0.9, k], 5, 3, 0.2);
    }
  });
}

// ---------------------------------------------------------------- the hunter's hide

/**
 * A hunter's machan, abandoned a few monsoons back: poles lashed with coir in the fork of a big tree, a pole
 * ladder up to it. The lashings at its outer end rotted and it fell, swinging down from the
 * fork to hang at a steep slant; its ladder snapped and leaning; poles and slats in the litter
 * under it, gone soft and green.
 */
function hunterHide(b: Builder) {
  const s = SITES.hide;
  const r = rng(8361);
  const [tx, tz] = world(s, 0, -1.1);
  const fork = T.hide.fork;
  const R = 0.42;
  bole(b, tone(BARK, 0.8 + r() * 0.2, 0.15), tx, tz, R, fork + 1, 8362, 3);
  const pole = () => tone(r() < 0.4 ? ROT : POLE, 0.75 + r() * 0.3, 0.2);

  b.open(() => b.with({ at: [s.x, s.y, s.z], yaw: s.yaw }, () => {
    // The frame: hung from its inner corners at the fork, its outer edge dropped 1.9 m
    const top = fork + (heightAt(tx, tz) - s.y);

    const hang = (lx: number, d: number): V3 => {
      const t = d / 1.5;

      return [lx + t * 0.25, top - t * 1.9, -1.1 + R + d * 0.62];
    };

    for (const lx of [-0.9, 0.9]) b.sweep(pole(), [hang(lx, 0), hang(lx * 1.05, 1.5)], [0.05, 0.045], 5);
    b.sweep(pole(), [hang(-0.95, 0.05), hang(0.95, 0.05)], [0.05, 0.05], 5);

    // Slats across, a third gone; one hanging by an end
    for (let i = 1; i < 10; i++) {
      if (r() < 0.35) continue;
      const d = i * 0.15;
      const a = hang(-0.95, d), c = hang(0.95, d);

      if (r() < 0.15) {
        b.sweep(pole(), [a, [a[0] + 0.15, a[1] - 1.2, a[2] + 0.1]], [0.03, 0.028], 4);
        continue;
      }

      b.sweep(pole(), [a, c], [0.03 + r() * 0.01, 0.03], 4);
    }

    // Coir lashings at the fork, frayed, and loose ends hanging from where the outer ones were
    for (const lx of [-0.9, 0.9]) {
      const p = hang(lx, 0);
      b.sweep(ROPE, [[p[0], p[1] + 0.06, p[2] - 0.06], [p[0], p[1] - 0.06, p[2] + 0.06]], [0.022, 0.022], 5);
      b.sweep(ROPE, [[p[0] - lx * 0.5, p[1] + 0.3, -1.1 + R * 0.5], [p[0], p[1] + 0.05, p[2]]], [0.01, 0.01], 3);
      const q = hang(lx, 1.5);
      b.sweep(ROPE, [q, [q[0] + 0.03, q[1] - 0.5 - r() * 0.4, q[2] + 0.02]], [0.008, 0.004], 3);
    }

    // The pole ladder: two rails with rungs lashed across, snapped two-thirds up, leaning
    const foot: V3 = [0.35, ground(s, 0.35, 1.4), 1.4];
    const rest: V3 = [0.25, top - 1.6, -1.1 + R + 0.05];

    for (const o of [-0.22, 0.22]) b.sweep(pole(), [[foot[0] + o, foot[1] - 0.05, foot[2]], [rest[0] + o, rest[1], rest[2]]], [0.04, 0.035], 5);

    for (let i = 1; i < 9; i++) {
      if (r() < 0.3) continue;
      const t = i / 9;
      const p: V3 = [foot[0] + (rest[0] - foot[0]) * t, foot[1] + (rest[1] - foot[1]) * t, foot[2] + (rest[2] - foot[2]) * t];
      b.sweep(pole(), [[p[0] - 0.24, p[1], p[2]], [p[0] + 0.24, p[1], p[2]]], [0.022, 0.022], 4);
    }

    // The snapped top of the ladder and fallen poles and slats in the litter, mossed over
    for (let i = 0; i < 8; i++) {
      const a = r() * Math.PI * 2, o = 0.5 + r() * 2.5;
      const x = Math.sin(a) * o, z = Math.cos(a) * o + 0.6;
      const t = r() * Math.PI, L = 0.8 + r() * 1.8;
      const x1 = x + Math.cos(t) * L, z1 = z + Math.sin(t) * L;
      const rr = 0.025 + r() * 0.025;
      b.sweep(pole(), [[x, ground(s, x, z) + rr * 0.5, z], [x1, ground(s, x1, z1) + rr * 0.5, z1]], [rr, rr * 0.9], 5);

      if (r() < 0.6) b.blob(MOSS, [(x + x1) / 2, ground(s, (x + x1) / 2, (z + z1) / 2) + rr * 1.2, (z + z1) / 2], [L * 0.2, 0.008, rr * 1.2], 5, 2, 0.3);
    }
  }));
}

// ---------------------------------------------------------------- the log and its glow

/**
 * A fallen trunk rotting beside the last brook: snapped off at one end, the bark sloughing in
 * places to the brown punky wood, moss along its top, brackets of fungus on its shaded side,
 * and in damp crevices clusters of tiny Mycena caps, each a few millimetres, glowing faintly.
 */
function glowingLog(b: Builder) {
  const r = rng(9411);
  const [a, c] = logEnds();
  const R = T.log.radius;
  const n = 8;

  // Resting along the ground, sagging over its curve the way a soft old trunk settles
  const axis = (t: number): V3 => {
    const x = a[0] + (c[0] - a[0]) * t, z = a[1] + (c[1] - a[1]) * t;

    return [x, heightAt(x, z) + R * 0.72, z];
  };

  const radius = (t: number) => R * (1.05 - t * 0.3) * (1 + 0.05 * Math.sin(t * 17));
  const pts = Array.from({ length: n + 1 }, (_, i) => axis(i / n));
  b.sweep(tone(BARK, 0.7, 0.2), pts, pts.map((_, i) => radius(i / n)), 16);
  const dir = [(c[0] - a[0]) / T.log.length, (c[1] - a[1]) / T.log.length] as const;
  const side: V3 = [-dir[1], 0, dir[0]];

  // A point on the log's skin at t along it, `ang` round from the top (toward `side` positive)
  const skin = (t: number, ang: number, out = 0.004): V3 => {
    // To the middle of the 16-sided skin's faces, so nothing on it floats
    const p = axis(t), rr = radius(t) * 0.98 + out;

    return [p[0] + side[0] * Math.sin(ang) * rr, p[1] + Math.cos(ang) * rr, p[2] + side[2] * Math.sin(ang) * rr];
  };

  // Its end: snapped across, jagged splinters standing out of the broken face
  b.open(() => {
    const e = axis(0);

    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2;
      const from = skin(0.01, ang, -radius(0) * (0.2 + r() * 0.5));
      b.sweep(tone(SAP_OLD, 0.6 + r() * 0.3), [from, [from[0] - dir[0] * (0.15 + r() * 0.35), from[1] + (r() - 0.5) * 0.05, from[2] - dir[1] * (0.15 + r() * 0.35)]], [0.03 + r() * 0.02, 0.004], 3);
    }

    b.blob(tone(SAP_OLD, 0.55), [e[0] - dir[0] * 0.02, e[1], e[2] - dir[1] * 0.02], [radius(0) * 0.95, radius(0) * 0.95, 0.03], 9, 3, 0.25);

    // Bark sloughed off in patches: the punky brown wood beneath
    for (let i = 0; i < 5; i++) {
      const t0 = 0.1 + r() * 0.75, ang = (r() - 0.5) * 2.4;
      b.surface(tone(ROT, 1.2 + r() * 0.3), 3, 3, (u, v) => skin(t0 + v * 0.07, ang + (u - 0.5) * 0.9, 0.006));
    }

    // Moss along the top, thicker toward the damp end
    for (let i = 0; i < 9; i++) {
      const t = 0.08 + (i / 9) * 0.85;
      const p = skin(t, (r() - 0.5) * 0.6, -0.02);
      b.blob(tone(MOSS, 0.8 + r() * 0.4), p, [0.14 + r() * 0.12, 0.025, 0.12], 6, 3, 0.4);
    }

    // Bracket fungi in tiers on the shaded side
    for (let i = 0; i < 7; i++) {
      const t = 0.2 + r() * 0.7, ang = Math.PI * (0.45 + r() * 0.2);
      const p = skin(t, ang, 0.01);
      const k = 0.04 + r() * 0.05;
      b.blob(tone(FUNGUS, 0.7 + r() * 0.4, 0.1), p, [k, k * 0.2, k * 0.8], 6, 3, 0.2);
    }

    // The glow: Mycena in clusters in the damp crevices low on both flanks and at the broken end,
    // each cap 3-10 mm across. Dim enough to need dark-adapted eyes
    let left = T.log.caps;

    while (left > 0) {
      const t = 0.04 + r() * 0.9;
      const ang = (r() < 0.5 ? -1 : 1) * Math.PI * (0.42 + r() * 0.3);
      const count = Math.min(left, 6 + Math.floor(r() * 18));
      left -= count;

      for (let i = 0; i < count; i++) {
        const p = skin(t + (r() - 0.5) * 0.02, ang + (r() - 0.5) * 0.25, 0.006);
        const k = 0.0015 + r() * 0.0035;
        b.blob(GLOW, p, [k, k * 0.55, k], 4, 2);
      }
    }
  });

  // What you bump against: the trunk as one long box
  const m = axis(0.5);
  b.with({ at: m, yaw: Math.atan2(dir[0], dir[1]) }, () => b.block([0, 0, 0], [R * 0.95, R * 0.9, T.log.length / 2]));
}

// ---------------------------------------------------------------- the falls

/**
 * The last brook going over a ledge of charnockite: its water slides across the shelf, leaves
 * the lip in a curtain broken white, and drops two metres into a dark pool held by boulders,
 * the rocks round it black and slick, mossed above the splash line.
 */
function falls(b: Builder) {
  const F = FALLS;
  const r = rng(9551);
  const [ux, uz] = F.u;
  const across: XZ = [-uz, ux];
  const drop = F.top - F.water;
  const g = 9.8, v0 = F.v0;
  const T0 = Math.sqrt((2 * Math.max(drop, 0.3)) / g);
  const reach = v0 * T0;
  const yaw = Math.atan2(across[0], across[1]);

  // The shelf: charnockite breaks along its joints into blocks, so a squared ledge from above
  // the lip out to the edge the water leaves, its face dropping sheer into the pool, a lower
  // block stepped out beside it; worn rounded boulders either side pinch the brook into a notch
  const lip = F.lip, edge = F.edge;
  const span = Math.hypot(edge[0] - lip[0], edge[1] - lip[1]) + 0.6;
  const flow = Math.atan2(ux, uz);
  const base = F.water - 0.45;
  b.with({ at: [edge[0] - ux * span / 2, 0, edge[1] - uz * span / 2], yaw: flow }, () => {
    b.box(tone(STONE, 0.6 + r() * 0.1), [0, (F.top - 0.04 + base) / 2, 0], [1.1, (F.top - 0.04 - base) / 2, span / 2]);
    b.with({ at: [0.9, 0, -0.25], yaw: 0.12 }, () => b.box(tone(STONE_MOSSY, 0.7), [0, (F.top - 0.35 + base) / 2, 0], [0.6, (F.top - 0.35 - base) / 2, span / 2 - 0.2]));
    // The face behind the water, wet and black, a skin proud of the block
    b.open(() => b.box(WET_STONE, [0, (F.top - 0.06 + base) / 2, span / 2 - 0.02], [0.7, (F.top - 0.06 - base) / 2, 0.03]));
  });

  // Flanking blocks that pinch the brook into its notch
  for (const sd of [-1, 1]) {
    const o = 1.05 + r() * 0.2;
    const x = edge[0] + across[0] * sd * o - ux * 0.4, z = edge[1] + across[1] * sd * o - uz * 0.4;
    const h = F.top - heightAt(x, z) + 0.45 + r() * 0.3;
    turnedBlob(b, tone(STONE_MOSSY, 0.7 + r() * 0.2), [x, heightAt(x, z) + h / 2 - 0.2, z], [0.8 + r() * 0.2, h / 2 + 0.2, 0.5], yaw + (r() - 0.5) * 0.3, 8, 5, 0.15);
    b.solids.push({ kind: 'cyl', c: [x, heightAt(x, z) - 0.2, z], r: 0.55, h: h + 0.2 });
  }

  // Water across the shelf, and the curtain off the lip: a ballistic sheet, widening, wavering
  b.surface(WATER, 2, 4, (u, v) => {
    const t = v;
    const x = lip[0] - ux * 0.6 + (edge[0] - lip[0] + ux * 0.6) * t + across[0] * (u - 0.5) * 0.9;
    const z = lip[1] - uz * 0.6 + (edge[1] - lip[1] + uz * 0.6) * t + across[1] * (u - 0.5) * 0.9;

    return [x, F.top + 0.03 - t * 0.04, z];
  });

  for (const back of [0, 1]) {
    b.surface(WATER, 5, 10, (u, v) => {
      const t = v * T0;
      const w = (0.42 + v * 0.18) * (u - 0.5) * 2;
      const sway = Math.sin(u * 7 + v * 4) * 0.025;
      const o = v0 * t + sway - back * 0.05;
      const x = edge[0] + ux * o + across[0] * w, z = edge[1] + uz * o + across[1] * w;

      return [x, F.top - 0.01 - 0.5 * g * t * t, z];
    }, back === 1);
  }

  // Where it hits: churned white water, a heap of foam and spray low over the pool
  const hit: XZ = [edge[0] + ux * reach, edge[1] + uz * reach];

  for (let i = 0; i < 6; i++) {
    const a = r() * Math.PI * 2, o = r() * 0.4;
    const x = hit[0] + Math.cos(a) * o, z = hit[1] + Math.sin(a) * o;
    b.blob(WATER, [x, F.water + 0.03, z], [0.25 + r() * 0.2, 0.06 + r() * 0.08, 0.25 + r() * 0.2], 7, 3, 0.5);
  }

  // The pool: dark, still at its edges, its surface held where the land rises round it
  b.surface(WATER, 20, 3, (u, v) => {
    const a = u * Math.PI * 2;
    const k = v * (1 + 0.1 * Math.sin(a * 3 + 1.3));
    const ca = Math.cos(a) * F.r * k, sa = Math.sin(a) * F.along * k;

    return [F.pool[0] + across[0] * ca + ux * sa, F.water, F.pool[1] + across[1] * ca + uz * sa];
  }, true);

  // Boulders round it: a dam of them on the low side where it spills on down the brook, wet and
  // dark at the water, mossed above
  for (let i = 0; i < 17; i++) {
    const a = (i / 17) * Math.PI * 2 + (r() - 0.5) * 0.2;
    const downstream = Math.sin(a);

    // Leave the spill gap, and the upstream side where the face and the bank are
    if (downstream > 0.97 || downstream < -0.45) continue;
    const o = 1.04 + r() * 0.1;
    const x = F.pool[0] + across[0] * Math.cos(a) * F.r * o + ux * downstream * F.along * o;
    const z = F.pool[1] + across[1] * Math.cos(a) * F.r * o + uz * downstream * F.along * o;
    const gy = heightAt(x, z);
    const k = (downstream > 0.3 ? 0.42 : 0.3) + r() * 0.3;
    const top = Math.max(gy + k * 0.6, F.water + 0.1 + r() * 0.25);
    const h = top - gy + 0.2;
    turnedBlob(b, top - F.water < 0.25 ? WET_STONE : tone(r() < 0.5 ? STONE_MOSSY : STONE, 0.6 + r() * 0.2), [x, gy - 0.2 + h / 2, z], [k * 1.25, h / 2, k], yaw + Math.cos(a) * 1.2 + (r() - 0.5) * 0.4, 8, 5, 0.18);

    if (k > 0.45) b.solids.push({ kind: 'cyl', c: [x, gy - 0.2, z], r: k * 0.9, h });
  }

  // A few stones standing in the pool, wet and black, and wet pebbles at its rim
  for (let i = 0; i < 4; i++) {
    const a = r() * Math.PI * 2, o = 0.35 + r() * 0.45;
    const x = F.pool[0] + across[0] * Math.cos(a) * F.r * o + ux * Math.sin(a) * F.along * o;
    const z = F.pool[1] + across[1] * Math.cos(a) * F.r * o + uz * Math.sin(a) * F.along * o;
    const k = 0.15 + r() * 0.15;
    turnedBlob(b, WET_STONE, [x, F.water + k * 0.2, z], [k * 1.3, k * 0.6, k], r() * 6.28, 7, 4, 0.2);
  }
}

/** Builds them all into the town's builder. Nothing here is lit; the torch finds them. */
export function buildTrailSites(b: Builder) {
  watchtower(b);
  warningBoard(b);
  tornBamboo(b);
  tuskedTree(b);
  saltLick(b);
  figShrine(b);
  clawedTree(b);
  hunterHide(b);
  glowingLog(b);
  falls(b);
}
