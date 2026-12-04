// Weathering painted over a photo tile in its own space, u across and v down the wall or slope,
// seamless like the tile: algae and dirt washed down in runs, and rust run down sheet valleys.
// Recipes live in src/content/texture-layers.ts.

import type { Weathering } from '../../src/content/texture-layers.ts';
import { clamp, fbm, fract, hash, hex, noise, smooth, worley } from './noise.ts';

/**
 * How strongly a run of washed-down dirt covers (u, v), 0..1. Lanes `1 / perMetre` apart, each
 * one wandering, starting at its own height (a sill, a joint, a ledge), strongest at its head,
 * thinning and breaking up as it goes down, widening a little where it spreads.
 */
export function runs(u: number, v: number, metres: number, perMetre: number, length: readonly [number, number], seed: number) {
  const lanes = Math.max(1, Math.round(metres * perMetre));
  // Water runs nearly plumb, wobbling a centimetre or two round the grain of the surface
  const wander = noise(u, v, 3, Math.max(1, Math.round(metres * 2)), seed) * 0.35 + noise(u, v, 7, Math.max(1, Math.round(metres * 6)), seed + 1) * 0.1;
  const x = u * lanes + wander;
  const lane = Math.floor(x);
  const k = ((lane % lanes) + lanes) % lanes;

  if (hash(k, 0, seed) < 0.4) return 0;
  const start = hash(k, 2, seed);
  const long = (length[0] + (length[1] - length[0]) * hash(k, 3, seed) ** 1.5) / metres;
  const down = fract(v - start);

  if (down > long) return 0;
  const t = down / long;
  // From a 5 mm trickle at the head to a few centimetres where it fans out
  const half = (0.005 + (0.012 + hash(k, 1, seed) * 0.025) * Math.sqrt(t)) / (metres / lanes);
  const across = smooth(half, half * 0.35, Math.abs(x - lane - 0.5));
  const broken = smooth(-0.35, 0.25, noise(u, v, lanes, Math.max(1, Math.round(metres * 18)), seed + 7));
  const fade = (1 - t) ** 1.4 * (0.45 + 0.55 * hash(k, 4, seed));

  return across * fade * (0.35 + 0.65 * broken);
}

export interface Texel {
  /** Linear colour. */
  c: number[];
  rough: number;
  /** Alpha: metalness on metal layers, else how much the mesh's tint applies. */
  alpha: number;
  /** Metres added to the surface's height (negative is a hollow), for the normals. */
  height: number;
}

/**
 * Laterite's vesicles: the hollows and tubes left where clay washed out of the iron crust,
 * `size` metres across (0.5-3 cm in real blocks), on about `share` of the cells; 0..1 deep.
 */
export function vesicles(u: number, v: number, metres: number, share: number, size: number) {
  const cells = Math.max(1, Math.round(metres / size));
  // Warped and stretched a little sideways, as the tubes run in the bed
  const wu = u + fbm(u, v, 9, 9, 3, 71) * (0.6 / cells);
  const wv = v + fbm(u, v, 9, 9, 3, 73) * (0.6 / cells);
  const cell = worley(wu, wv, cells, Math.round(cells * 1.3), 75);

  if (cell.id > share) return 0;
  const r = 0.22 + 0.2 * hash(Math.floor(cell.id * 1e6), 1, 77);

  return smooth(r, r * 0.45, cell.f1);
}

/**
 * Weather one texel. `valley` is 0..1, how far the texel lies down in a corrugation (from the
 * photo's occlusion), so rust follows where water runs.
 */
export function weather(w: Weathering, u: number, v: number, metres: number, valley: number, o: Texel) {
  if (w.vesicles) {
    const { share, size } = w.vesicles;
    // Mottled purple and ochre through the crust, the hollows dark with an ochre limonite lining
    const mottle = smooth(0.1, 0.6, fbm(u, v, Math.max(1, Math.round(metres * 2.5)), Math.max(1, Math.round(metres * 2.5)), 4, 79));
    const purple = [0.16, 0.07, 0.075];

    for (let i = 0; i < 3; i++) o.c[i] = o.c[i]! + (purple[i]! - o.c[i]!) * mottle * 0.3;
    const pit = Math.max(vesicles(u, v, metres, share, size), vesicles(u + 0.37, v + 0.61, metres, share * 0.6, size * 0.45) * 0.8);
    const lining = smooth(0.0, 0.35, pit) * (1 - smooth(0.5, 0.9, pit));
    const hollow = [0.025, 0.016, 0.011];
    const ochre = [0.32, 0.17, 0.06];

    for (let i = 0; i < 3; i++) {
      o.c[i] = o.c[i]! + (ochre[i]! - o.c[i]!) * lining * 0.45;
      o.c[i] = o.c[i]! + (hollow[i]! - o.c[i]!) * smooth(0.45, 0.95, pit);
    }

    o.alpha *= 1 - smooth(0.3, 0.9, pit) * 0.85;
    o.height -= pit * size * 0.5;
    o.rough = Math.min(1, o.rough + pit * 0.06);
  }

  if (w.streaks) {
    const s = w.streaks;
    // Two sets of lanes at unrelated spacings, so the runs never fall into a grid
    const a = Math.max(runs(u, v, metres, s.perMetre, s.length, 11), runs(u, v, metres, s.perMetre * 0.61, s.length, 23) * 0.8);
    const k = clamp(a * s.dark);
    const to = hex(s.colour);

    for (let i = 0; i < 3; i++) o.c[i] = o.c[i]! + (Math.min(to[i]!, o.c[i]!) - o.c[i]!) * k;
    // Algae and dirt are their own colour, not the wall's paint
    o.alpha *= 1 - k * 0.8;
    o.rough = Math.min(1, o.rough + k * 0.04);
  }

  if (w.rust) {
    // One nail row per purlin across the tile: rust bleeds from under some nail heads down the
    // valley; the flakier ones bloom wider and darker
    const ribs = Math.max(1, Math.round(metres / 0.076));
    const x = u * ribs;
    const rib = Math.floor(x);
    const k = ((rib % ribs) + ribs) % ribs;
    let rust = 0;

    if (hash(k, 5, 31) < w.rust.share) {
      const row = 0.08 + (hash(k, 6, 31) - 0.5) * 0.02;
      const long = (w.rust.length[0] + (w.rust.length[1] - w.rust.length[0]) * hash(k, 7, 31) ** 1.3) / metres;
      const down = fract(v - row);
      const t = down / long;

      if (t < 1) {
        const broken = smooth(-0.4, 0.3, noise(u, v, ribs * 2, Math.round(metres * 30), 33));
        rust = (1 - t) ** 1.2 * (0.4 + 0.6 * broken) * (0.5 + 0.5 * valley);
      }

      // The nail head itself and the ring of rust round it
      const head = Math.hypot((x - rib - 0.5) * (metres / ribs), (fract(v - row + 0.5) - 0.5) * metres);
      rust = Math.max(rust, smooth(0.012, 0.004, head));
    }

    rust = clamp(rust * (0.7 + 0.3 * hash(k, 8, 31)));
    const tone = noise(u, v, 40, 40, 35) * 0.5 + 0.5;
    const red = [0.2 - tone * 0.1, 0.068 - tone * 0.03, 0.028 - tone * 0.012];

    for (let i = 0; i < 3; i++) o.c[i] = o.c[i]! + (red[i]! - o.c[i]!) * rust;
    o.alpha *= 1 - rust;
    o.rough = o.rough + (0.88 - o.rough) * rust;
  }
}
