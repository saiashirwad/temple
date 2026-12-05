// The vehicles on the town road: where each runs, how fast it cruises, how hard it brakes, how big
// it is. Authored values; sim/traffic.ts moves them, world/town/traffic.ts dresses them.
// Distances are metres, times seconds, speeds metres a second.

export type VehicleKind = 'scooter' | 'auto' | 'bus';

export interface Vehicle {
  kind: VehicleKind;
  /** The speed it keeps when nothing is in its way. */
  cruise: number;
  /** Along x: 1 runs east, -1 runs west; it keeps to the left of its way. */
  dir: 1 | -1;
  /** How far from the road's middle it keeps. */
  lane: number;
  /** Seconds before its first run, and between the end of one run and the start of the next. */
  start: number;
  rest: number;
  /** Half width, half height and half length of its body. Its origin is the middle. */
  half: [number, number, number];
  /** How quickly it gets going, and how hard it brakes when it has room to brake gently. */
  pull: number;
  brake: number;
}

/** Each run covers this much road, from one edge of the stage to the other. */
export const SPAN = 230;

// Timed so that, with nothing in the way, nothing on the same side meets: the bus sets off ten
// seconds behind a scooter, slower than it, and is gone before the next scooter comes.
export const VEHICLES: readonly Vehicle[] = [
  { kind: 'scooter', cruise: 10, dir: 1, lane: 1.6, start: 6, rest: 15, half: [0.36, 0.6, 0.95], pull: 2.2, brake: 4 },
  { kind: 'auto', cruise: 7, dir: -1, lane: 1.5, start: 24, rest: 28, half: [0.72, 0.85, 1.4], pull: 1.6, brake: 3.2 },
  { kind: 'bus', cruise: 9, dir: 1, lane: 1.75, start: 16, rest: 50, half: [1.25, 1.5, 5.3], pull: 1.2, brake: 2.5 },
];

/** Where a vehicle that has run `s` metres is, along x. */
export const vehicleX = (v: Vehicle, s: number) => (v.dir > 0 ? -SPAN / 2 + s : SPAN / 2 - s);

/** Test only (`?park`): every vehicle standing by the tea shop, as the x it stands at. */
export const PARKED: Record<VehicleKind, number> = { scooter: -3, auto: 4, bus: -14 };
