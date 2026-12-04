// The serpent grove (sarpakavu) beside the west lane, authored values for the grove section of
// src/world/town/grounds.ts and its planting. Metres. A kavu is a scrap of the old forest left
// uncut for the nagas: never swept, never lopped, a low laterite wall round it with one gap, the
// serpent stones (nagakallu, mostly granite, the oldest crude laterite) on a raised thara with a
// little stone house (chithrakoodam), turmeric and vermilion smeared on the hoods, one stone lamp
// lit at dusk. See docs/research/kerala-village-culture.md (Sarpakavu and nagaradhana).

/** The low wall: its line `r` from the grove's centre, wavering, kept off the lane. */
export const KAVU_WALL = {
  r: 7.2,
  /** Knee to waist high rubble laterite, never pointed. */
  height: [0.5, 0.72] satisfies [number, number],
  thick: 0.36,
  run: [0.7, 1.4] satisfies [number, number],
  /** Kept this far (from its centre line) off the lane's edge. */
  lane: 1.0,
  /** The one way in, toward the lane (an angle round the centre, atan2 z, x) and its width. */
  gap: { a: 3.05, width: 1.3 },
  /** Share of runs whose top course has fallen and lies in the litter beside them. */
  fallen: 0.14,
};

/**
 * The serpent stones on the thara, left to right as you face them: width, height (m), whether
 * the carving is still crisp (the board's relief) or worn to a lump, laterite or granite, and
 * how much turmeric (0 none, 1 a smear, 2 caked) and vermilion they carry.
 */
export const NAGA_STONES: { w: number; h: number; carved: boolean; laterite?: boolean; turmeric: number; kumkum: number }[] = [
  { w: 0.3, h: 0.42, carved: false, laterite: true, turmeric: 1, kumkum: 0 },
  { w: 0.36, h: 0.58, carved: true, turmeric: 2, kumkum: 1 },
  { w: 0.28, h: 0.46, carved: true, turmeric: 1, kumkum: 1 },
  { w: 0.44, h: 0.78, carved: true, turmeric: 2, kumkum: 1 },
  { w: 0.3, h: 0.5, carved: true, turmeric: 2, kumkum: 0 },
  { w: 0.34, h: 0.62, carved: true, turmeric: 1, kumkum: 1 },
  { w: 0.26, h: 0.36, carved: false, laterite: true, turmeric: 0, kumkum: 1 },
];

/** The stone lamp before the stones, its wick lit: tiny and warm, the only light in the kavu. */
export const KAVU_LAMP = { height: 0.78, intensity: 0.55, range: 3.6, seed: 0.33 };

/** Leaves on the ground inside the wall (drawn close), and how many more trees crowd in. */
export const KAVU_FLOOR = { leaves: 300, litter: 26, trees: 8, plants: 46, lianas: 4 };

/**
 * The termite mound (puttu) beside the thara, held to be the nagas' own house: where it stands
 * along the thara (m, negative to its left as you face it) and out toward the gap, its height.
 */
export const KAVU_MOUND = { along: -2.85, out: 0.5, height: 0.85, r: 0.42 };
