import { Builder, hex, P, rng, type Mat, type V3 } from '../../render/geo.ts';
import { channel, crossingBars } from '../../content/river.ts';
import { heightAt } from '../terrain.ts';
import { PATCH, riverLevel, riverPoint, riffleStone, WATER_HALF } from './river.ts';
import { M } from '../../content/world.ts';

const stone = (color: number): Mat => ({ color: hex(color), roughness: 0.85, pattern: P.RIVER_ROCK });
const BASALT = stone(0x394445);
const MOSS = stone(0x525835);
const COBBLE = [stone(0x726450), stone(0x615e51), stone(0x696865)];

/** A flood sorts coarse stones onto bars and tangles branches in the exposed roots. */
export function riverStones(b: Builder) {
  const r = rng(91);

  const ground = (s: number, v: number, lift: number): V3 => {
    const [x, z] = riverPoint(s, v);

    return [x, heightAt(x, z) + lift, z];
  };

  for (const bar of crossingBars) {
    for (let i = 0; i < 174; i++) {
      const s = bar.s + (r() - 0.5) * bar.length * 1.9;
      const v = bar.v + (r() - 0.5) * bar.width * 1.6;
      const at = ground(s, v, 0.015);

      if (at[1] < riverLevel(s) - 0.1) continue;
      const w = 0.041 + r() ** 2 * 0.14;
      b.blob(COBBLE[i % 3]!, at, [w * 1.6, w * 0.57, w], 5, 2, 0.36, true);
    }

    const fork = ground(bar.s + 0.5, bar.v, 0.12);
    b.sweep(M.wood, [ground(bar.s - 1.4, bar.v + 0.58, 0.10), fork, ground(bar.s + 1.5, bar.v - 0.26, 0.09)], [0.14, 0.10, 0.042], 8);
    b.bar(M.wood, fork, ground(bar.s + 0.94, bar.v + 0.42, 0.40), 0.035);
  }

  const rows = Math.floor(PATCH.length / channel.riffleSpacing);

  for (let row = -rows; row <= rows; row++) {
    const centre = riffleStone(row);
    const [x, z] = riverPoint(centre.x, centre.y);
    const y = riverLevel(centre.x);
    const size = 0.63 + r() * 0.43;
    // The scan is 2.40 × 1.47 × 3.06 m with its origin on the underside.
    // Embed the base below low water so the current divides at the exposed crown.
    b.prop('stream-boulder', [x, y - size * 0.47, z], row * 2.39996, [size * 0.72, size * 0.55, size * 0.64], [0.57, 0.64, 0.64]);

    for (let i = 0; i < 5; i++) {
      const at = ground(centre.x + (r() - 0.46) * 4.3, centre.y + (r() - 0.5) * 3.6, 0.11);
      const w = 0.30 + r() * 0.62;
      b.blob(BASALT, at, [w * 1.3, w * 0.81, w], 7, 4, 0.34);
    }

    const side = Math.sin(centre.x * 0.12 + 0.8) > 0 ? 1 : -1;
    const lip = WATER_HALF + r() * 1.2;

    for (let i = 0; i < 34; i++) {
      const at = ground(centre.x + (r() - 0.5) * 6, side * (lip + (r() - 0.5) * 2.5), 0.01);
      const w = 0.045 + r() ** 2 * 0.27;
      b.blob(COBBLE[i % 3]!, at, [w * 1.5, w * 0.67, w], 5, 2, 0.3, true);
    }

    for (let i = 0; i < 6; i++) {
      const at = ground(centre.x + (r() - 0.5) * 6.4, -side * (lip + r() * 4), -0.04);
      const w = 0.61 + r() * 1.14;

      if (i % 3 === 1) {
        b.prop('stream-boulder', [at[0], at[1] - w * 0.32, at[2]], row * 1.73 + i, [w * 0.72, w * 0.66, w * 0.79], [0.81, 0.86, 0.75]);
      } else b.blob(BASALT, [at[0], at[1] - w * 0.5, at[2]], [w * 1.55, w, w], 7, 4, 0.41);

      if (i % 3 === 0) b.blob(MOSS, [at[0] + w * 0.13, at[1] + w * 0.32, at[2]], [w * 0.77, w * 0.19, w * 0.52], 7, 4, 0.36);
    }

    const rootS = centre.x + 2.2;
    const crown = ground(rootS, -side * (lip + 3.4), 0.04);

    for (let i = 0; i < 5; i++) {
      const spread = (i - 2) * 0.61;
      const elbow = ground(rootS + spread * 0.64, -side * (lip + 2.1), 0.17);
      const toe = ground(rootS + spread * 1.47, -side * (lip + 0.65), 0.05);
      b.sweep(M.wood, [crown, elbow, toe], [0.16, 0.072, 0.018], 6);
    }

    if (row % 3 === 0) {
      const butt = ground(rootS - 1.7, side * (lip + 0.6), 0.08);
      const fork = ground(rootS + 0.7, side * lip, 0.16);
      b.sweep(M.wood, [butt, fork, ground(rootS + 2.9, side * (lip - 0.25), 0.1)], [0.19, 0.12, 0.046], 7);
      b.sweep(M.wood, [fork, ground(rootS + 1.5, side * (lip - 0.75), 0.28)], [0.076, 0.022], 6);
    }
  }
}
