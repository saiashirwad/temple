// The forest river the path crosses about half way up: a stream in a ravine cut through the
// hills, falling in pools and runs from the north-west. Its course is a straight axis with a
// meander laid over it, its water level a table along that axis (tools/river/make.ts) that only
// ever falls downstream. The land is carved to it on the CPU and on the GPU alike.

import { d, std, tgpu } from 'typegpu';
import { channel, crossingBars } from '../../content/river.ts';
import { RIVER, RIVER_LEVEL } from '../../generated/river.gen.ts';

export { RIVER };

/** Half the water's width, how much the bed dips, and how steep the ravine's walls rise. */
export const WATER_HALF = channel.half;

// Each riffle forms around the same stone in the baked mesh and in the water shader.
export function riffleStone(row: number) {
  'use gpu';

  return d.vec2f(row * channel.riffleSpacing + 1.3 * std.sin(row * 2.34), WATER_HALF * 0.71 * std.sin(row * 1.75 + 0.4));
}

/** The finer strip of ground drawn along it, either side of the water and up and down. */
export const PATCH = { length: 150, half: 25, step: 1 };

const [CX, CZ] = RIVER.c;
const [UX, UZ] = RIVER.u;
const L = RIVER.length;
const N = RIVER_LEVEL.length;

const ss = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);

  return t * t * (3 - 2 * t);
};

/** The course's sideways wander off the axis at `s` metres downstream, straight at the bridge. */
export const meander = (s: number) => (5 * Math.sin(s / 41 + 0.4) + 2.5 * Math.sin(s / 17 + 1.9)) * ss(12, 50, Math.abs(s));

/** Downstream along the axis and across from the river's centre, in metres. */
export function riverLocal(x: number, z: number, out = { s: 0, v: 0 }) {
  const dx = x - CX;
  const dz = z - CZ;
  const s = dx * UX + dz * UZ;
  const v = -dx * UZ + dz * UX - meander(s);

  out.s = s;
  out.v = v;

  return out;
}

/** The point `v` across from the centre of the river, `s` downstream. */
export function riverPoint(s: number, v = 0, out: [number, number] = [0, 0]): [number, number] {
  const o = meander(s) + v;

  out[0] = CX + UX * s - UZ * o;
  out[1] = CZ + UZ * s + UX * o;

  return out;
}

/** The water's surface height at `s`. */
export function riverLevel(s: number) {
  const f = Math.min(Math.max((s + L) / RIVER.step, 0), N - 1.001);
  const i = Math.floor(f);

  return RIVER_LEVEL[i]! + (RIVER_LEVEL[i + 1]! - RIVER_LEVEL[i]!) * (f - i);
}

const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;

  return Math.min(a, b) - h * h * k * 0.25;
};

/** The land at height `h` with the ravine cut into it. */
export function carve(h: number, x: number, z: number) {
  const { s, v } = riverLocal(x, z);

  if (Math.abs(s) > L) return h;
  const a = Math.abs(v);
  const level = riverLevel(s);
  // Alternate inside bars and undercut banks. The break in slope leaves small
  // benches for sedges. Keep the crossing on its existing firm abutments.
  const bar = Math.sin(s * 0.12 + 0.8) * Math.sign(v);
  const shore = WATER_HALF - 1.9 * bar + 0.61 * Math.sin(s * 0.56 + v * 0.14);
  const rise = Math.max(a - shore, 0);
  const shelf = ss(0.3, 2.5, rise) * (1.02 + bar * 0.65);
  const bed = channel.depth * (1 - Math.min(a / shore, 1) ** 2);
  const ledges = ss(0, 2.4, rise) * (0.30 * Math.sin(rise * 2.4 + s * 0.38) + 0.18 * Math.sin(s * 1.3));
  let gravel = 0;

  if (a < 7 && s > -20 && s < 32) {
    for (const bar of crossingBars) {
      const u = (s - bar.s) / bar.length;
      const across = (v - bar.v - 0.38 * Math.sin(s * 0.33)) / bar.width;
      gravel += bar.height * (1 - ss(0.04, 1.0, u * u + across * across));
    }
  }

  const profile = level + gravel - 0.14 - bed + rise * (1.16 - bar * 0.32) - shelf + ledges;
  // Keep the old upper rim where the towers stand and the footpath meets them.
  const rim = level - 0.15 + Math.max(a - 4, 0) * 1.3 + Math.max(a - 3.2, 0) * 0.15;
  const cut = smin(h, profile + (rim - profile) * ss(6.4, 9, a) * (1 - ss(3, 13, Math.abs(s))), 0.8);

  return h + (cut - h) * (1 - ss(L - 30, L, Math.abs(s)));
}

/** Whether `s`, `v` is on the dry crown of a gravel bar, where it stands out of the low water. */
export function onBar(s: number, v: number) {
  return crossingBars.some(bar => ((s - bar.s) / bar.length) ** 2 + ((v - bar.v - 0.38 * Math.sin(s * 0.33)) / bar.width) ** 2 < 0.3);
}

/**
 * Whether x, z is in the water, with a margin. In the water itself (no margin) the bars'
 * dry crowns are left out, so the willow-like shrubs rooted in their gravel can stand there.
 */
export function inRiver(x: number, z: number, margin = 0) {
  const { s, v } = riverLocal(x, z);

  return Math.abs(s) < L && Math.abs(v) < WATER_HALF + margin && !(margin <= 0 && onBar(s, v));
}

// ---------------------------------------------------------------- GPU

const levels = tgpu.const(d.arrayOf(d.f32, N), [...RIVER_LEVEL]);

export const meanderGpu = (s: number) => {
  'use gpu';

  return (5 * std.sin(s / 41 + 0.4) + 2.5 * std.sin(s / 17 + 1.9)) * std.smoothstep(12, 50, std.abs(s));
};

/** Downstream and across, as x and y. */
export const riverLocalGpu = (p: d.v2f) => {
  'use gpu';
  const o = p - d.vec2f(CX, CZ);
  const s = o.x * UX + o.y * UZ;

  return d.vec2f(s, -o.x * UZ + o.y * UX - meanderGpu(s));
};

export const riverLevelGpu = (s: number) => {
  'use gpu';
  const f = std.clamp((s + L) / RIVER.step, 0, N - 1.001);
  const i = d.u32(std.floor(f));

  return std.mix(levels.$[i], levels.$[i + 1], f - std.floor(f));
};
