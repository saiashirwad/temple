// Heights and leaf lengths in metres. Reach is the spread of a shoot relative to its height.
export const shrubs = {
  chethi: { height: 1.15, reach: 0.51, leaf: 0.145, width: 0.53, shoots: 7, paired: true, leaves: [0x346332, 0x47783e], bloom: 0xe54624 },
  hibiscus: { height: 1.72, reach: 0.57, leaf: 0.175, width: 0.62, shoots: 5, paired: false, leaves: [0x376c38, 0x54833a], bloom: 0xf03847 },
  jasmine: { height: 1.13, reach: 0.82, leaf: 0.115, width: 0.59, shoots: 5, paired: true, leaves: [0x315f28, 0x579342], bloom: 0xfff5dc },
  croton: { height: 1.04, reach: 0.4, leaf: 0.315, width: 0.31, shoots: 4, paired: false, leaves: [0x82592c, 0x6c8339, 0xb15b33], bloom: 0 },
  lantana: { height: 0.92, reach: 1.0, leaf: 0.135, width: 0.66, shoots: 5, paired: true, leaves: [0x487435, 0x4e8639], bloom: 0xf09655 },
  tulsi: { height: 0.62, reach: 0.44, leaf: 0.078, width: 0.53, shoots: 5, paired: true, leaves: [0x537e49, 0x606d47], bloom: 0xa16a87 },
};

export type Shrub = keyof typeof shrubs;

export const herbs = {
  tuft: { height: 0.78, blades: 32, width: 0.029 },
  sedge: { height: 0.48, blades: 16, width: 0.018 },
  fern: { length: 0.88, pinnae: 13 },
  taro: { height: 0.88, leaf: 0.54 },
  turmeric: { height: 1.08 },
  ginger: { height: 1.18 },
  banana: { height: 2.95 },
  chromolaena: { height: 1.05 },
  rattan: { height: 0.84 },
  nest: { length: 0.68, leaves: 13 },
  mimosa: { length: 0.48, runners: 5 },
  pepper: { height: 2.4, nodes: 16 },
  pothos: { height: 2.1, nodes: 11 },
};

/** Minimum centre spacing at adult scale. The larger neighbour sets the clearance. */
const widths = new Map(Object.entries({
  tuft: 0.68, sedge: 0.42, fern: 1.3, mimosa: 0.66, litter: 0.75,
  taro: 1.24, ginger: 0.92, turmeric: 0.88, banana: 2.65, rattan: 2.15,
  'birds-nest': 1.25, pepper: 0.84, chethi: 1.16, hibiscus: 1.58, lantana: 1.46,
  croton: 0.91, jasmine: 1.12, tulsi: 0.42, chromolaena: 1.16,
}));

export function plantSpread(species: string) {
  return widths.get(species) ?? 0.9;
}

export const meadowWidth = 1.5;
