// The shape of the land: flat where the temple, the road and the pond were laid out, gently
// rolling between them and rising into wooded hills all round so the horizon is land, not sea.
// The terrain grid baker and World placement both use heightAt.

import { d, std } from 'typegpu';
import { BANYAN, COMPOUND, GROUND, PADDY, POND, ROAD } from '../content/world.ts';
import { carve } from './trail/river.ts';
import { trailAt, trailNear } from './trail/trail.ts';
import { APPROACH_CUTS } from '../content/river.ts';

import { authored, interpolateHeight } from './authored-ground.ts';

// Sorted x, z, height triples let gameplay sample the same heights the ground and collision bakes used.
/** @bakeWorldValue */
export const HEIGHT_EDITS = Object.entries(authored.heights).map(([key, height]) => {
  const [x, z] = key.split(',').map(Number);

  return [x, z, height];
}).sort((a, b) => a[0] - b[0] || a[1] - b[1]).flat();

function sampleEdit(x: number, z: number) {
  let lo = 0, hi = HEIGHT_EDITS.length / 3;

  while (lo < hi) {
    const mid = (lo + hi) >>> 1, at = mid * 3;
    const order = HEIGHT_EDITS[at] - x || HEIGHT_EDITS[at + 1] - z;

    if (order === 0) return HEIGHT_EDITS[at + 2];

    if (order < 0) lo = mid + 1;
    else hi = mid;
  }

  return 0;
}

const PONDS = [2, 0.7, 0.16, 3, 2.1, 0.09, 5, 0.4, 0.05] as const;

/**
 * The temple's bathing ghat: a flight of steps down the pond's west bank. Temple-tank steps are
 * cut 25-35 cm high on treads a little wider than a foot is long; the fourth is just awash.
 */
export const GHAT = { x0: 23.6, step: 0.47, rise: 0.32, count: 7, half: 3.6 };

/** The water's floor, below the surface at y = 0. */
export const POND_FLOOR = -1.6;

// ---------------------------------------------------------------- CPU

const ss = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);

  return t * t * (3 - 2 * t);
};

/** How far the road bends away from the straight run in front of the gate. */
export const roadZ = (x: number) => ROAD.z + ss(18, 55, Math.abs(x)) * (7 * Math.sin(x / 38) + 3 * Math.sin(x / 15 + 1));
const roadY = (x: number) => GROUND + ss(40, 110, Math.abs(x)) * (2.5 + 2.5 * Math.sin(x / 45 + 0.6));

/** The bank's distance from the pond centre at an angle. */
export const pondR = (a: number) =>
  POND.r * (1 + PONDS[2] * Math.sin(PONDS[0] * a + PONDS[1]) + PONDS[5] * Math.sin(PONDS[3] * a + PONDS[4]) + PONDS[8] * Math.sin(PONDS[6] * a + PONDS[7]));

/** 0 at the pond's centre, 1 on its bank. */
export const pondQ = (x: number, z: number) => Math.hypot(x - POND.x, z - POND.z) / pondR(Math.atan2(z - POND.z, x - POND.x));

const hills = (x: number, z: number) =>
  0.5 +
  0.5 *
    (0.5 * Math.sin(x * 0.031 + z * 0.017) +
      0.35 * Math.sin(x * 0.013 - z * 0.029 + 1.3) +
      0.25 * Math.sin(x * 0.071 + 0.5) * Math.sin(z * 0.063) +
      0.15 * Math.sin((x + z) * 0.11));

const boxDistance = (x: number, z: number) => {
  const dx = Math.max(-COMPOUND.x - 4 - x, x - COMPOUND.x - 4, 0);
  const dz = Math.max(COMPOUND.z0 - 4 - z, z - COMPOUND.z1 - 6, 0);

  return Math.hypot(dx, dz);
};

/** The height of the land at x, z, with the river's ravine cut through it. */
export function heightAt(x: number, z: number) {
  return worn(baseHeight(x, z), x, z) + (HEIGHT_EDITS.length ? interpolateHeight(x, z, sampleEdit) : 0);
}

// Where the path traverses the ravine's side down to the bridge, feet and rain have worn it
// into the slope as such paths are: a level tread, a cut bank of earth up its uphill side, the
// downhill edge falling away. Fades out before each landing, so the bridge's ends stay put.
const CUTS = APPROACH_CUTS.map(([from, to]) => {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;

  for (let t = from; t <= to; t += 1) {
    const c = trailAt(t);
    x0 = Math.min(x0, c.x - 4); x1 = Math.max(x1, c.x + 4);
    z0 = Math.min(z0, c.z - 4); z1 = Math.max(z1, c.z + 4);
  }

  return { from, to, x0, x1, z0, z1 };
});

function worn(h: number, x: number, z: number) {
  const cut = CUTS.find(c => x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1);

  if (!cut) return h;
  const near = trailNear(x, z, 4);

  if (near.distance > 3.4 || near.along < cut.from || near.along > cut.to) return h;
  const w = ss(cut.from, cut.from + 4, near.along) * (1 - ss(cut.to - 4, cut.to, near.along));

  if (w <= 0) return h;
  const c = trailAt(near.along);
  const cx = Math.cos(c.heading), cz = -Math.sin(c.heading);
  const off = (x - c.x) * cx + (z - c.z) * cz;
  const centre = baseHeight(c.x, c.z);
  const uphill = Math.sign(baseHeight(c.x + cx * 2, c.z + cz * 2) - baseHeight(c.x - cx * 2, c.z - cz * 2)) || 1;
  const ragged = Math.sin(near.along * 1.7) * 0.12 + Math.sin(near.along * 4.3 + off) * 0.05;
  const tread = centre - 0.08 + ragged * 0.3;
  const dist = Math.abs(off);
  // The tread: level across, worn a little below the old surface
  let out = h + (tread - h) * w * (1 - ss(0.75, 1.15, dist));

  if (off * uphill > 0) {
    // The cut bank: a steep earth face 0.5-0.9 m high, easing back into the slope above
    const bank = tread + 0.62 + ragged;
    out = out + (Math.max(out, bank) - out) * w * ss(0.95, 1.4, dist) * (1 - ss(2.3, 3.3, dist));
  }

  return out;
}

export function baseHeight(x: number, z: number) {
  return carve(landAt(x, z), x, z);
}

/** How deep the river's ravine cuts the land at x, z. */
export const riverCut = (x: number, z: number) => {
  const h = landAt(x, z);

  return h - carve(h, x, z);
};

/** The height of the land at x, z, before the river cut it. */
export function landAt(x: number, z: number) {
  const across = Math.abs(z - roadZ(x));
  const q = pondQ(x, z);

  const flat = Math.max(
    1 - ss(0, 14, boxDistance(x, z)),
    1 - ss(1.0, 1.6, q),
    1 - ss(ROAD.half + 6, ROAD.half + 18, across),
    1 - ss(5, 12, Math.hypot(x - BANYAN[0], z - BANYAN[2])),
  );

  const r = Math.hypot(x, z * 1.1);
  const amp = 1.2 + ss(30, 120, r) * 7 + ss(110, 330, r) * 28;
  const base = GROUND + (roadY(x) - GROUND) * (1 - ss(ROAD.half + 1, ROAD.half + 25, across));
  const hilly = base + (1 - flat) * amp * hills(x, z);
  // The paddy lies level in its valley, the road crossing it on a bank
  const pq = Math.hypot((x - PADDY.x) / PADDY.rx, (z - PADDY.z) / PADDY.rz);
  const paddy = (1 - ss(0.86, 1.08, pq)) * ss(ROAD.half + 0.8, ROAD.half + 4, across);
  const h = hilly + (PADDY.y - hilly) * paddy;
  const pondBed = POND_FLOOR + (h - POND_FLOOR) * ss(0.72, 1.06, q);

  // The ghat is cut into the bank
  if (x > GHAT.x0 - 0.5 && x < GHAT.x0 + GHAT.step * GHAT.count + 1 && Math.abs(z - POND.z) < GHAT.half + 0.6) {
    return Math.min(pondBed, GROUND - Math.max(x - GHAT.x0, 0) * 0.75 - 0.08);
  }

  return pondBed;
}

/** Whether a point is on the road, with a margin either side. */
export const onRoad = (x: number, z: number, margin = 0) => Math.abs(z - roadZ(x)) < ROAD.half + margin;

// ---------------------------------------------------------------- GPU (the same formulas)

const roadZGpu = (x: number) => {
  'use gpu';

  return ROAD.z + std.smoothstep(18, 55, std.abs(x)) * (7 * std.sin(x / 38) + 3 * std.sin(x / 15 + 1));
};

export const pondQGpu = (p: d.v2f) => {
  'use gpu';
  const o = p - d.vec2f(POND.x, POND.z);
  const a = std.atan2(o.y, o.x);

  const r =
    POND.r *
    (1 + PONDS[2] * std.sin(PONDS[0] * a + PONDS[1]) + PONDS[5] * std.sin(PONDS[3] * a + PONDS[4]) + PONDS[8] * std.sin(PONDS[6] * a + PONDS[7]));

  return std.length(o) / r;
};

/** How far the road's centre line is, across it. */
export const acrossRoad = (p: d.v2f) => {
  'use gpu';

  return std.abs(p.y - roadZGpu(p.x));
};
