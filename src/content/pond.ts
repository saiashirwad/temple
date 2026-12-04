// The temple tank's furniture at night, authored values for src/world/town/pond.ts. Metres.
// Sources: Kerala temple kulams (Vadakkunnathan's, Ambalappuzha's, Thirunakkara's) are laterite
// tanks with granite-faced bathing steps, a low laterite wall round the top of the bank, a small
// lamp niche (vilakku maadam) in that wall and an old granite lamp post at the head of the steps.

/** The low laterite wall round the top of the bank, its foot at `q` (pondQ) from the centre. */
export const TANK_WALL = {
  q: 1.07,
  /** Waist-low, as round most kulams: a kerb to sit on, not a fortification. */
  height: 0.72,
  /** One laterite block's width (blocks are cut ~39 x 19 x 19 cm and laid on their length). */
  thick: 0.4,
  /** Laid in runs of a few blocks; each run a shade of its own from a different cutting. */
  run: [0.8, 1.6] satisfies [number, number],
  /** How far either side of the ghat's middle the wall stops, at the parapets' outer faces. */
  gap: 4.2,
  /** Kept this far (centre line) from the tour's straight legs, stepping in toward the water. */
  clear: 1.3,
};

/** The lamp niche in the wall, as an angle round the tank (radians, atan2 z, x) from the centre. */
export const TANK_NICHE = { a: 3.62, width: 0.9, height: 1.35, opening: [0.34, 0.4] satisfies [number, number], sill: 0.66 };

/** The old granite lamp post at the head of the steps (deepastambham), at the south corner where the wall meets the parapet. */
export const TANK_LAMP_POST = { x: 23.75, z: 3.25, height: 2.3, tiers: 4 };

/**
 * What the evening's bathers left on the steps, by step (0 the top). A small clay lamp still
 * burning on the lowest dry step, soap in a coconut shell and a kindi on the step above the water,
 * a mundu thrown over the north parapet and a towel spread on a dry tread.
 */
export const GHAT_LEFT = {
  /** Step and z off the ghat's middle. Water stands at y = 0: step 2 (top 0.26) is splashed wet. */
  lamp: { step: 1, z: 2.2, intensity: 0.35, range: 2.4, seed: 0.19 },
  soap: { step: 2, z: -1.35 },
  kindi: { step: 2, z: -1.0 },
  towel: { step: 0, z: 2.6 },
  /** A single mundu (about 1.9 x 1.15 m), folded once, over the coping of parapet course 0. */
  mundu: { side: -1, x: 0.75, fold: 0.95, across: 1.15 },
  slippers: { step: 0, z: -0.4, pairs: 2 },
};
