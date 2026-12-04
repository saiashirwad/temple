// The paddy (vayal) west of town, as it lies in Thulavarsham (the north-east monsoon, Oct-Dec):
// the second crop (mundakan) transplanted a few weeks ago, water standing between the young
// rice, the earth bunds (varambu) dividing it into plots, a wider main bund with a coconut-log
// footbridge over the irrigation channel (thodu), a pump house by the road, a scarecrow
// (nokkukutti) and a straw rick from the first crop. Metres, in the field's own frame: u along
// the valley (roughly +x), v across it (roughly +z), centred on PADDY and turned by `yaw`.
//
// Shared by the builder (src/world/town/paddy.ts), the ground shader (src/render/ground.ts:
// the same strips and cross bunds drawn as mud and water) and the fireflies (render/air.ts).

import { PADDY } from './world.ts';

/** The field frame's turn from world x: the valley's plots run a little off the compass. */
export const FIELD_YAW = 0.08;

/**
 * Bund lines across the valley (v), from the hill foot to the road bank and beyond. Real plots
 * are 10-25 m on a side in a Kerala vayal, set by old ownership rather than a grid.
 */
export const STRIPS = [-42, -33.5, -24, -12, -2.5, 6.5, 15.5, 24, 32.5, 41] as const;

/** The main bund (the cart-wide one people walk across the vayal on) is this strip line. */
export const MAIN_STRIP = 3;

/**
 * Cross bunds in each strip (one entry per gap between STRIPS): their spacing along u, where
 * the first one falls, and how far they lean per metre of v, since no two plots are square.
 */
export const CROSS: readonly { span: number; off: number; skew: number }[] = [
  { span: 17, off: 3, skew: 0.06 },
  { span: 21, off: -6, skew: -0.04 },
  { span: 14.5, off: 1.5, skew: 0.09 },
  { span: 19, off: 7, skew: -0.07 },
  { span: 23, off: -2, skew: 0.03 },
  { span: 16, off: 5.5, skew: -0.1 },
  { span: 20, off: -8, skew: 0.05 },
  { span: 13.5, off: 2, skew: -0.02 },
  { span: 18, off: -4, skew: 0.08 },
];

/**
 * Field bunds: about 0.3 m high and 0.3-0.4 m across the top, packed clay from the plot
 * itself, grassed over; the main bund is ~1 m across and higher, the channel's banks steep.
 */
export const BUND = {
  field: { top: 0.19, base: 0.4, height: 0.28 },
  main: { top: 0.5, base: 0.85, height: 0.42 },
  bank: { top: 0.2, base: 0.42, height: 0.4 },
  /** Each bund is laid in pieces this long, each a little off line, height and width. */
  piece: 4.6,
} as const;

/**
 * The irrigation channel along v at `u`, from the pump house's outlet near the road north to
 * the hill foot: water `half` either side of its line, banks just beyond.
 */
export const CHANNEL = { u: 9.5, half: 0.7, bank: 1.05, v0: -42, v1: 4.5 } as const;

/** The pump house by the channel's head, just off the road bank, its door toward the road: brick, plastered, AC-sheet roof (2.3 by 1.9 m, 2.25 m to the eave). */
export const PUMP_HOUSE = { u: 13.2, v: 2.4, w: 2.3, d: 1.9, h: 2.25 } as const;

/** The scarecrow: a whitewashed pot head and an old shirt on a stick, in a plot north of the main bund. */
export const SCARECROW = { u: 3.5, v: -1.2, yaw: 0.6 } as const;

/** Bird scarers: a stick with an old plastic sack or a white rag tied on, field u, v of each. */
export const RAGS: readonly [number, number][] = [[6.5, -6], [-9, 2.5], [16, -16.5], [-22, -6]];

/** Where young rice is drawn hill by hill (as well as in the ground's shading): beside the paddy edge viewpoint. */
export const RICE_PATCHES: readonly { u0: number; u1: number; v0: number; v1: number }[] = [
  { u0: 3, u1: 8, v0: -1.4, v1: 0.4 },
  { u0: 5, u1: 8, v0: -11, v1: -9.6 },
  { u0: 11.1, u1: 15, v0: -11, v1: -9.6 },
];

/** The straw rick (vaikkol thuru) from the first crop, on the dry ground at the field's east edge. */
export const STRAW = { u: 40.5, v: -9, r: 1.7, h: 3.1 } as const;

/**
 * The KSEB LT line carried on west from the town's last road pole (street.ts, x = -110) on the
 * same side of the road: x of each pole, at the 30-35 m spans LT lines use. No street lights out
 * here; the last pole is a dead end, held by a stay wire.
 */
export const PADDY_POLES = [-143, -177, -211] as const;

/**
 * Coconut palms standing on the bunds, where the clay is wide enough: field u, v of each. All in
 * the east half: the west half lies under the town view from the hills (jungle.ts VIEWS), kept
 * clear of trees.
 */
export const BUND_PALMS: readonly [number, number][] = [
  [17.5, -24.2], [22, -2.7], [33.5, -33.7], [35.5, -2.4], [27, -12.1], [40, -41.8],
];

/** The field's frame to world x, z. */
export const fieldToWorld = (u: number, v: number): [number, number] => {
  const c = Math.cos(FIELD_YAW);
  const s = Math.sin(FIELD_YAW);

  return [PADDY.x + u * c - v * s, PADDY.z + u * s + v * c];
};

/**
 * Fireflies (minnaminungu) over the paddy and along the forest brooks: x, z, half sizes and
 * how many are lit at once. They keep low, under a metre and a half, over standing water and
 * damp grass, and thin out where lamps are.
 */
export const FIREFLY_BEDS: readonly { at: [number, number]; y: number; area: [number, number]; count: number }[] = [
  { at: fieldToWorld(-12, -20), y: PADDY.y, area: [26, 16], count: 90 },
  { at: fieldToWorld(18, -28), y: PADDY.y, area: [18, 10], count: 50 },
  { at: fieldToWorld(-30, -2), y: PADDY.y, area: [12, 8], count: 30 },
  { at: fieldToWorld(CHANNEL.u, -24), y: PADDY.y, area: [2.5, 14], count: 30 },
  // The forest brooks below the path (jungle.ts BROOKS), along their beds, the ground's height
  // there measured from terrain.ts heightAt
  { at: [25, -152], y: 2.9, area: [3, 9], count: 24 },
  { at: [15, -137], y: 0.8, area: [5, 5], count: 18 },
  { at: [21, -175], y: 10.6, area: [3, 7], count: 14 },
  { at: [-165, -243], y: 12.9, area: [3, 5], count: 14 },
  { at: [-6, -341], y: 14, area: [4, 4], count: 12 },
  { at: [-21, -353], y: 9.5, area: [5, 4], count: 14 },
  { at: [-34, -366], y: 2, area: [3, 5], count: 12 },
];
