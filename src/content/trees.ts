/** Tree Control surface. Age scales height and girth, spread opens the crown.
 * Leaf length and width are in metres. Density controls shoots per branch tip. */
export interface TreeForm {
  count: number;
  age: [number, number];
  spread: number;
  density: number;
  stiffness: number;
  blade: [number, number];
  pairs: number;
}

export const treeForms = {
  coconut: { count: 10, age: [0.66, 1.28], spread: 1, density: 1, stiffness: 0.78, blade: [1.16, 0.098], pairs: 5 },
  areca: { count: 9, age: [0.68, 1.35], spread: 0.92, density: 1, stiffness: 0.66, blade: [0.74, 0.083], pairs: 5 },
  mango: { count: 10, age: [0.7, 1.42], spread: 1.08, density: 1.45, stiffness: 3, blade: [0.48, 0.115], pairs: 5 },
  jack: { count: 6, age: [0.78, 1.48], spread: 0.88, density: 1.55, stiffness: 2.9, blade: [0.36, 0.17], pairs: 6 },
  banyan: { count: 6, age: [0.76, 1.17], spread: 1.12, density: 1.3, stiffness: 5.8, blade: [0.35, 0.18], pairs: 5 },
  rubber: { count: 7, age: [0.77, 1.3], spread: 1, density: 1.3, stiffness: 1.9, blade: [0.35, 0.105], pairs: 3 },
  teak: { count: 10, age: [0.65, 1.43], spread: 1.02, density: 0.76, stiffness: 3.8, blade: [0.6, 0.34], pairs: 4 },
  rosewood: { count: 8, age: [0.69, 1.5], spread: 1.07, density: 1.4, stiffness: 3.5, blade: [0.30, 0.18], pairs: 3 },
  laurel: { count: 7, age: [0.7, 1.35], spread: 1.08, density: 1.1, stiffness: 3.5, blade: [0.31, 0.13], pairs: 5 },
  irul: { count: 7, age: [0.68, 1.42], spread: 1, density: 1.4, stiffness: 2.9, blade: [0.26, 0.11], pairs: 7 },
  fig: { count: 8, age: [0.72, 1.3], spread: 1.16, density: 1.4, stiffness: 4, blade: [0.29, 0.14], pairs: 5 },
  peepal: { count: 3, age: [0.76, 1.34], spread: 1, density: 1.2, stiffness: 3.4, blade: [0.32, 0.18], pairs: 5 },
  'silk-cotton': { count: 6, age: [0.6, 1.15], spread: 0.96, density: 1, stiffness: 4.6, blade: [0.3, 0.1], pairs: 5 },
  alstonia: { count: 6, age: [0.75, 1.3], spread: 1.12, density: 1.2, stiffness: 3.5, blade: [0.32, 0.1], pairs: 5 },
  cashew: { count: 6, age: [0.72, 1.34], spread: 1.18, density: 1.3, stiffness: 2.9, blade: [0.34, 0.19], pairs: 5 },
  tamarind: { count: 6, age: [0.71, 1.38], spread: 1.1, density: 1.8, stiffness: 4.2, blade: [0.17, 0.075], pairs: 9 },
  gulmohar: { count: 6, age: [0.68, 1.4], spread: 1.18, density: 1.5, stiffness: 2.6, blade: [0.29, 0.08], pairs: 8 },
  drumstick: { count: 6, age: [0.7, 1.34], spread: 1, density: 1.4, stiffness: 1.2, blade: [0.24, 0.08], pairs: 7 },
  papaya: { count: 6, age: [0.7, 1.32], spread: 1, density: 1, stiffness: 1, blade: [0.34, 0.12], pairs: 5 },
  screwpine: { count: 6, age: [0.7, 1.35], spread: 1, density: 1, stiffness: 0.9, blade: [1.3, 0.06], pairs: 5 },
  bamboo: { count: 10, age: [0.69, 1.4], spread: 1.1, density: 1, stiffness: 0.55, blade: [0.32, 0.045], pairs: 5 },
  sapling: { count: 8, age: [0.6, 1.48], spread: 0.92, density: 0.48, stiffness: 0.8, blade: [0.13, 0.071], pairs: 3 },
  'fallen-log': { count: 8, age: [0.64, 1.4], spread: 1, density: 1, stiffness: 30, blade: [0, 0], pairs: 5 },
  snag: { count: 4, age: [0.75, 1.3], spread: 1, density: 1, stiffness: 30, blade: [0, 0], pairs: 5 },
  // Venteak (Lagerstroemia microcarpa): tall, clean, often fluted bole, narrow crown, elliptic leaves ~10 cm
  venteak: { count: 6, age: [0.72, 1.4], spread: 0.9, density: 1.2, stiffness: 3.6, blade: [0.22, 0.09], pairs: 4 },
  // Chadachi (Grewia tiliifolia): a medium tree, spreading crown of broad ovate leaves ~12 cm
  grewia: { count: 5, age: [0.7, 1.35], spread: 1.1, density: 1.3, stiffness: 3.2, blade: [0.26, 0.16], pairs: 3 },
} satisfies Record<string, TreeForm>;

export type TreeSpecies = keyof typeof treeForms;

/** Share of leaf sprays that are not mature green, and their colour: yellowing old leaves on
 * the deciduous trees, the coppery new flush of mango and peepal (sRGB, before crown lighting). */
export const leafAge: Partial<Record<TreeSpecies, [number, number]>> = {
  teak: [0.14, 0x8a6a2c], rosewood: [0.07, 0x7e7a32], 'silk-cotton': [0.1, 0x86742e],
  laurel: [0.06, 0x7a5a26], irul: [0.08, 0x846a30], cashew: [0.04, 0x8a7a30],
  mango: [0.07, 0x6a3a24], peepal: [0.06, 0x7a4a30], jack: [0.03, 0x8a7a2a],
  tamarind: [0.04, 0x7a7030], drumstick: [0.08, 0x8a8a38], gulmohar: [0.05, 0x7a7a30],
  fig: [0.03, 0x7a6a2c], alstonia: [0.02, 0x7a7a34], rubber: [0.06, 0x8a4a22],
  venteak: [0.11, 0x9a5a2a], grewia: [0.06, 0x8a7a34],
};

/**
 * The CC0 bark scan (Poly Haven) each species' trunk takes, chosen for the look of the real tree,
 * and the tile's span round and up the stem in metres. The scan's colour is pulled toward grey
 * so the species tint still sets the hue; `keep` is how much of the photo's own hue stays.
 * Species left out keep the painted tile (smooth ringed stems: areca, papaya, bamboo).
 * tools/tex/bark-photos.ts bakes them into tools/tex/bark-tiles.bin.
 */
export const barkPhotos: Partial<Record<TreeSpecies, { photo: string; metres: number; keep: number }>> = {
  // Grey, ringed with old leaf scars
  coconut: { photo: 'palm_bark', metres: 1.0, keep: 0.5 },
  screwpine: { photo: 'palm_bark', metres: 0.7, keep: 0.4 },
  // Near black, fissured into small blocks
  mango: { photo: 'bark_willow', metres: 0.9, keep: 0.4 },
  // Grey-brown, rough with small flakes
  jack: { photo: 'eucalyptus_bark', metres: 1.0, keep: 0.4 },
  // Smooth pale grey, buttressed and lumpy (banyan, peepal, fig, silk-cotton, gulmohar)
  banyan: { photo: 'chinese_hackberry_bark', metres: 1.1, keep: 0.35 },
  peepal: { photo: 'japanese_hackberry_bark', metres: 1.0, keep: 0.3 },
  fig: { photo: 'knotted_pine_bark', metres: 1.0, keep: 0.3 },
  'silk-cotton': { photo: 'bark_bluegum', metres: 1.1, keep: 0.3 },
  gulmohar: { photo: 'japanese_sycamore', metres: 1.0, keep: 0.35 },
  sapling: { photo: 'bark_bluegum', metres: 0.6, keep: 0.3 },
  // Rubber: smooth grey with rows of lenticels across
  rubber: { photo: 'sakura_bark', metres: 0.8, keep: 0.25 },
  // Teak: light grey-brown, fibrous, in long shallow strips
  teak: { photo: 'metasequoia_bark', metres: 1.1, keep: 0.4 },
  rosewood: { photo: 'chinese_cedar_bark', metres: 1.0, keep: 0.35 },
  // Terminalia's crocodile bark: deep fissures round square plates
  laurel: { photo: 'pine_bark', metres: 1.2, keep: 0.35 },
  // Irul: grey flaking in round scales over a pinkish layer
  irul: { photo: 'japanese_zelkova_bark', metres: 1.0, keep: 0.45 },
  alstonia: { photo: 'tree_bark_03', metres: 1.0, keep: 0.35 },
  cashew: { photo: 'trident_maple_bark', metres: 1.0, keep: 0.4 },
  // Tamarind: dark and deeply cracked
  tamarind: { photo: 'jolcham_oak_bark_01', metres: 1.2, keep: 0.35 },
  drumstick: { photo: 'palm_tree_bark', metres: 0.8, keep: 0.3 },
  grewia: { photo: 'bark_brown_01', metres: 1.0, keep: 0.35 },
  // Venteak sheds in plates like a plane tree
  venteak: { photo: 'bark_platanus', metres: 1.2, keep: 0.5 },
  'fallen-log': { photo: 'bark_brown_02', metres: 1.0, keep: 0.5 },
  snag: { photo: 'bark_willow_02', metres: 1.0, keep: 0.25 },
};

/** Per-specimen spread of leaf colour (value, warmth) and bark value, as fractions. Trees of
 * one species differ with soil, water and age; a wild crown varies more than a yard tree. */
export const specimenColour = { leafValue: 0.2, leafWarmth: 0.12, barkValue: 0.24 };

/** Number of plates around and along one repeating bark tile, relief and surface roughness.
 * Ring-scarred stems have zero columns. Smooth species retain shallow lenticels. */
export const barkTraits = {
  coconut: [0, 5, .85, .78], areca: [0, 3, .44, .54],
  mango: [14, 4, .85, .89], jack: [12, 7, .56, .78],
  banyan: [8, 3, .22, .67], rubber: [18, 8, .22, .64],
  teak: [18, 3, .88, .95], rosewood: [10, 4, .82, .92],
  laurel: [7, 5, 1, .95], irul: [8, 7, .72, .83],
  fig: [10, 5, .21, .65], peepal: [12, 5, .38, .75],
  'silk-cotton': [12, 8, .15, .64], alstonia: [16, 4, .46, .78],
  cashew: [10, 4, .77, .88], tamarind: [14, 3, 1, .94],
  gulmohar: [10, 6, .33, .72], drumstick: [10, 3, .62, .84],
  papaya: [0, 6, .67, .6], screwpine: [0, 7, .82, .76],
  bamboo: [0, 1, .12, .45], sapling: [18, 8, .14, .55],
  'fallen-log': [9, 3, 1, .96], snag: [12, 3, .95, .96],
  venteak: [5, 7, .1, .55], grewia: [12, 6, .74, .9],
} satisfies Record<TreeSpecies, [number, number, number, number]>;
