// Low water in the forest reach. Distances are metres in downstream/across coordinates.
export const channel = { half: 5.3, depth: 0.95, riffleSpacing: 8.7 };

// Bamboo brakes framing the span. The middle of each landing stays open.
export const bridgeBamboo = [[9.3, 10.6, 1.16], [11.6, 8.4, 0.83],
  [-9.7, -8.1, 0.82], [-14.2, -10.2, 1.12], [19, -7.8, 0.94]] as const;

// The banks either side of the crossing, as a Ghats stream's are (Ochlandra and Pandanus
// brakes, Homonoia riparia on the rocks; Kerala Forest Research Institute riparian surveys):
// - screwpine thickets at the waterline, `screwpine.gap` metres apart on average, 2-4 a thicket;
// - reed bamboo (Ochlandra travancorica, culms 3-6 m, so the 7-12 m thorny bamboo specimen at
//   `reedBamboo.scale`) in clumps up the bank;
// - wild cane (Calamus) thickets on the lip, the rattan specimen grown to `cane.scale`;
// - Homonoia, a willow-leaved shrub 1-3 m that roots in the bars and in rock joints and bends
//   flat under floods (the strobilanthes shrub stands in), `homonoia.perBar` to a gravel bar.
export const bankPlanting = {
  reach: 60,
  screwpine: { gap: 6, scale: [0.8, 1.25] },
  reedBamboo: { gap: 8, scale: [0.4, 0.56], rise: [0.8, 6] },
  // Kept near natural size: scaled up, the rattan leaflets read as big flat wedges up close
  cane: { gap: 7, scale: [0.95, 1.3], rise: [2, 7] },
  homonoia: { perBar: 4, scale: [0.75, 1.25] },
} as const;

// Big riverside trees on the rim, roots gripping a boulder at the bank's foot: maruthu
// (Terminalia arjuna, the laurel specimen) above all, the commonest tree of Kerala's stream
// banks, and a wild fig. Each stands where the bank is `rise` metres over low water.
export const riversideTrees = [
  { s: -26, side: -1, rise: 3.6, kind: 'laurels', scale: 1.15, boulder: 1.5 },
  { s: -44.5, side: -1, rise: 3.2, kind: 'figs', scale: 1.0, boulder: 1.3 },
  { s: 19.5, side: 1, rise: 3.8, kind: 'laurels', scale: 1.25, boulder: 1.7 },
  { s: 41, side: -1, rise: 3.4, kind: 'laurels', scale: 0.95, boulder: 1.2 },
] as const;

// Elongated point bars expose sand and shingle on the inside of the bend.
export const crossingBars = [
  { s: 4.3, v: -3.5, length: 7.3, width: 2.15, height: 1.02 },
  { s: -12.7, v: 4.3, length: 5.2, width: 1.7, height: 0.87 },
  { s: 23.2, v: 2.8, length: 6.6, width: 1.94, height: 1.12 },
];

// Sheet-jointed gneiss breaking the low water in steps, each projecting from one bank. The
// stream has cut the bed down to bedrock here, as Ghats streams do between their gravel reaches.
// `along` and `across` are half sizes of the top step in metres; each step downstream sits
// `drop` lower than the last (field photos of Ghats streams show 15-40 cm steps); `top` is the
// first step's height above low water. `strike` turns the joints off square to the flow.
export const bedrockShelves = [
  { s: -31, v: -3.5, along: 1.5, across: 2.4, steps: 3, drop: 0.2, top: 0.32, strike: 0.25 },
  { s: 12.6, v: 3.2, along: 1.9, across: 2.0, steps: 2, drop: 0.18, top: 0.4, strike: -0.3 },
  { s: 38.6, v: -2.7, along: 1.7, across: 2.6, steps: 3, drop: 0.22, top: 0.46, strike: 0.15 },
  { s: -49.5, v: 3.3, along: 1.6, across: 2.2, steps: 2, drop: 0.24, top: 0.28, strike: -0.2 },
] as const;

// Big rounded boulders rolled in by the monsoon floods, 1.4-2.8 m across (`size`), standing
// out of the low water. `show` is the share of their height above it.
export const bigBoulders = [
  { s: -21, v: -4.4, size: 2.6, show: 0.6 },
  { s: -17.6, v: -1.6, size: 1.8, show: 0.5 },
  { s: 30.4, v: 4.1, size: 2.2, show: 0.62 },
  { s: 32.6, v: 1.5, size: 1.6, show: 0.5 },
  { s: -57.5, v: -2.1, size: 2.8, show: 0.58 },
  { s: 47.2, v: -0.6, size: 2.0, show: 0.52 },
  { s: 20.2, v: -4.5, size: 1.7, show: 0.66 },
  { s: -5.6, v: -4.9, size: 1.5, show: 0.7 },
  { s: -39.4, v: 1.2, size: 1.4, show: 0.48 },
] as const;

// Drift logs left by the last spate, bark long gone, bleached grey: each lies on two of the big
// boulders above (by index), running `over` metres past them at each end.
export const driftLogs = [
  { on: [0, 1], over: [1.6, 1.2], girth: 0.21 },
  { on: [3, 2], over: [0.9, 2.6], girth: 0.17 },
] as const;

/** Path stretches (metres along the trail) worn into the ravine side above each bridge landing
 * (the landings sit at about 509.5 and 531.2 m); see `worn` in terrain.ts. */
export const APPROACH_CUTS: readonly (readonly [number, number])[] = [[494, 507.5], [533.2, 548]];
