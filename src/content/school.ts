// The village's lower-primary school (classes I to IV), as the old government and aided LP schools
// of the Kerala midlands were built from the 1920s to the 1960s: one long single-storey block of
// laterite, plastered and distempered cream above a brown oil-paint band, a hipped roof of
// Mangalore tiles carried out over a veranda on round pillars, a row of class doors and barred
// windows along it, the head teacher's office at one end. Inside: blackboards painted onto the
// wall, rows of low benches and desks for six- to ten-year-olds, the teacher's table and chair,
// the map of India and the charts on the walls, Gandhi's portrait. In front, a red-earth yard
// swept bare by feet, the flagpole on its stepped plinth, the well. Sizes are the real ones
// (verify where marked); the builder is world/town/school.ts, the site town.ts `SCHOOL`.

import { hex, P, type Mat } from '../render/geo.ts';

const paint = (h: number, rough = 0.6): Mat => ({ color: hex(h), roughness: rough, pattern: P.PAINT });
const plaster = (h: number): Mat => ({ color: hex(h), roughness: 0.85, pattern: P.PLASTER });

export const SCHOOL_BUILD = {
  /** Half length and half depth of the walled block (outer faces), and the veranda's depth. */
  half: 13,
  depth: 2.9,
  veranda: 2.5,
  /** Laterite walls ~23 cm with their plaster (a 19 cm block plus render), and the screens between classes. */
  wall: 0.23,
  /** The plinth, at least this far over the highest ground under it. */
  plinth: 0.5,
  /** The wall plate at the eave and the ridge, above the floor; the roof's overhang past the veranda pillars. */
  eave: 2.75,
  ridge: 5.25,
  overhang: 0.55,
  /** The head teacher's office at the north end, then the four classes, I to IV (widths in metres, summing to 2 x half). */
  rooms: [4.4, 5.4, 5.4, 5.4, 5.4] as const,
  /** Which class's door is left open (the walk-in), counting the office as 0. */
  openRoom: 3,
  /** Veranda pillars: round, ~0.3 m across, on ~2.9 m centres. */
  pillarR: 0.15,
  pillars: 10,
  /** The brown band's height inside and out (oil paint is washable and hides chappal scuffs and splash). */
  dado: 0.95,
  /** Doors 1.0 x 2.1 m, windows 1.0 x 1.2 m on a 0.8 m sill, iron bars 12 mm on ~11 cm centres. */
  door: [1.0, 2.1] as const,
  window: [1.0, 1.2, 0.8] as const,
  barR: 0.006,
  barGap: 0.11,
} as const;

/**
 * Classroom furniture for small children (verify): LP benches ~0.33 m seat, desks ~0.55 m, each
 * pair ~1.8 m long seating four or five; three or four rows a side of a middle aisle.
 */
export const SCHOOL_FURNITURE = {
  bench: { len: 1.8, seat: 0.33, depth: 0.24 },
  desk: { len: 1.8, top: 0.56, depth: 0.36 },
  rows: 4,
  rowStep: 0.95,
  /** The blackboard: black paint on the plaster, 2.4 x 1.2 m, its foot at 0.85 m, a wooden frame and chalk ledge. */
  board: [2.4, 1.2, 0.85] as const,
} as const;

export const SCHOOL_MATS = {
  cream: plaster(0xd8c99a),
  /** Cream distemper inside, out of the rain and smudged by hands at child height. */
  creamIn: { color: hex(0xd4c69c), roughness: 0.85, pattern: P.INDOOR } satisfies Mat,
  brown: paint(0x5a3220, 0.5),
  /** Doors and window shutters in the same brown, gone dull. */
  door: paint(0x4e2c1c, 0.55),
  /** Red-oxide cement on the veranda, and a plain cement floor in the rooms, both worn by feet. */
  veranda: { color: hex(0x6a2a1c), roughness: 0.45, pattern: P.CONCRETE } satisfies Mat,
  floor: { color: hex(0x86807a), roughness: 0.8, pattern: P.CONCRETE } satisfies Mat,
  /** Blackboard paint, matt and chalk-ghosted (never truly black). */
  board: { color: hex(0x2e3230), roughness: 0.8, pattern: P.PAINT } satisfies Mat,
  chalk: { color: hex(0xc8c6bc), roughness: 0.9, pattern: P.PLAIN } satisfies Mat,
  /** The name board: white lettering on a blue enamelled tin sheet. */
  signGround: paint(0x23477e, 0.5),
  signLetter: paint(0xe4e0d4, 0.5),
} as const;

/** The flagpole: a galvanised pipe ~6 m, on a three-step plinth painted white; no flag at night (the code lowers it at sunset). */
export const SCHOOL_FLAG = { height: 6.2, r: 0.035, steps: [1.1, 0.8, 0.5] as const, stepRise: 0.22 } as const;

/** The one light left burning: a 60 W bulb in a batten holder on the veranda, warm and dim. */
export const SCHOOL_LAMP = { color: [1, 0.74, 0.42] satisfies [number, number, number], intensity: 1.6, range: 9 } as const;
