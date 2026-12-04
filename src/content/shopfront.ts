import { ROAD } from './world.ts';

// Along this stretch the road is straight. All offsets are measured from the road centre.
// The scanned seat is 0.65 m high. The seated clip rests at 0.44 m with feet on the ground.
export const teaBench = { grandfather: -1.3, seller: 1.25, seatScaleY: 0.44 / 0.65 };
export const provision = { x: -1.6, z: ROAD.z + ROAD.half + 1.7, sill: 0.81, opening: 1.95 };
export const parkedScooter = { x: -0.9, z: ROAD.z + ROAD.half + 0.38, yaw: Math.PI / 2 + 0.25 };

/**
 * How each shop across the road is built. A Kerala roadside row is never one build: an older
 * tiled shop 4-5 m deep, a shallow lock-up 3 m deep, a newer one cast in RCC with a flat slab, a
 * concrete sunshade (chajja) over the shutter and rods left sticking up for a floor never built.
 * `depth` and `height` (plinth top to ceiling) in metres; awnings: corrugated GI sheet on two
 * pipes, a blue tarpaulin tied out to bamboo poles, or the cast chajja. Shutter tints multiply
 * the galvanised shutter model: paint gone chalky, or bare and greyed.
 */
export type Awning = { kind: 'tin'; depth: number; rust: number } | { kind: 'tarp'; depth: number; color: number } | { kind: 'chajja'; depth: number };

export interface Shop {
  x: number;
  w: number;
  depth: number;
  height: number;
  roof: 'tile' | 'slab';
  awning: Awning;
  shutter: [number, number, number];
}

export const shops = {
  // The provision store's front stays as the shutter clip expects (opening top 2.75 m): height 3.0
  provision: { x: provision.x, w: 4, depth: 4.2, height: 3.0, roof: 'tile', awning: { kind: 'tin', depth: 1.4, rust: 0.2 }, shutter: [1, 1, 1] },
  tea: { x: 3.4, w: 4.6, depth: 4.8, height: 3.2, roof: 'tile', awning: { kind: 'tin', depth: 1.5, rust: 0.55 }, shutter: [1, 1, 1] },
  signboard: { x: -6.1, w: 4, depth: 3.5, height: 3.3, roof: 'tile', awning: { kind: 'tarp', depth: 1.5, color: 0x2c5c9c }, shutter: [0.62, 0.78, 0.66] },
  medical: { x: 8.2, w: 4, depth: 3.8, height: 3.55, roof: 'slab', awning: { kind: 'chajja', depth: 0.65 }, shutter: [0.9, 0.92, 0.95] },
  // A 1990s bakery cast in RCC, 3.3 m across between the PCO booth and the signboard shop
  bakery: { x: -10.05, w: 3.3, depth: 4.0, height: 3.1, roof: 'slab', awning: { kind: 'chajja', depth: 0.55 }, shutter: [0.72, 0.84, 0.78] },
  lockup: { x: 12.5, w: 3.6, depth: 3.0, height: 2.85, roof: 'tile', awning: { kind: 'tin', depth: 1.25, rust: 0.9 }, shutter: [0.82, 0.55, 0.45] },
} satisfies Record<string, Shop>;

export function shutterDrop(seconds: number) {
  const pull = Math.max(0, Math.min(1, (seconds - 1.5) / 2.8));

  return (provision.opening - provision.sill) * pull * pull * (3 - 2 * pull);
}

/**
 * The junction west of the shops, where the tharavad lane leaves the road south (x = -30): the
 * bus stop and what gathers round one. Offsets are from the road centre, + toward the shops.
 * - The shed is the panchayat kind: RCC, ~4.6 m by 2 m, a slab sloping from ~2.9 m at its front
 *   lip to ~2.5 m at the back so the rain runs off behind, a cast bench at ~0.42 m.
 * - The STD/ISD/PCO booth: an aluminium-and-glass cabin ~0.9 m square and 2.1 m tall.
 * - The compound wall: laterite, plastered, ~1.6 m, the parties' panels painted on it.
 * - Party flags on bamboo poles at the lane mouth's corners, ~5-6 m tall, the flags ~0.9 x 0.6 m
 *   (red with hammer, sickle and star; the Congress tricolour; the League's green), and strings
 *   of small red paper flags across the road at ~5.5 m, clear of a bus's ~3.3 m roof.
 */
export const junction = {
  shed: { x: -15.5, off: ROAD.half + 1.3, len: 4.6, depth: 1.9, front: 2.9, back: 2.5, bench: 0.42 },
  booth: { x: -12.35, off: ROAD.half + 1.45, w: 0.9, h: 2.1 },
  wall: { x0: -27.3, x1: -22.4, off: ROAD.half + 2.05, height: 1.6 },
  milestone: { x: -26.6, off: -(ROAD.half + 0.95) },
  flags: [
    { x: -27.4, off: -(ROAD.half + 0.75), height: 5.6, kind: 'red' },
    { x: -32.7, off: -(ROAD.half + 0.8), height: 5.0, kind: 'green' },
    { x: -26.6, off: ROAD.half + 1.0, height: 5.3, kind: 'tricolour' },
    { x: -11.6, off: -(ROAD.half + 0.7), height: 5.8, kind: 'red' },
  ],
  /** Strings across the road: from a road pole's (x) cross-arm side to a flag pole on the far verge. */
  bunting: [
    { from: -30, to: -27.4, toOff: -(ROAD.half + 0.75), y: 5.5 },
    { from: -9, to: -11.6, toOff: -(ROAD.half + 0.7), y: 5.7 },
  ],
} as const;

export type FlagKind = (typeof junction.flags)[number]['kind'];
