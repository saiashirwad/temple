/**
 * Weathering tools/tex/photo.ts paints over a photo tile, in the tile's own space (rows run down
 * the wall or the roof slope). `streaks`: runs of black algae and dirt washed down from ledges,
 * `perMetre` lanes across a metre, each `length` metres long (min, max), at most `dark` of the
 * way to `colour` (sRGB). `rust`: red rust run down the valleys of corrugated sheet from the nail
 * row at each purlin, on about `share` of the valleys.
 */
export interface Weathering {
  streaks?: { dark: number; perMetre: number; length: readonly [number, number]; colour: number };
  rust?: { share: number; length: readonly [number, number] };
  /** Laterite's vesicles, `size` metres across, on about `share` of the places they could be. */
  vesicles?: { share: number; size: number };
}

/**
 * GPU array order and optional Poly Haven replacements for the procedural tiles. A tiled
 * material's roughness comes from its tile alone (the Mat's is ignored), so `rough` sets it:
 * the photo's roughness map is moved to `mean` and its spread about the mean scaled by `spread`.
 */
export const textureRecipes: readonly {
  name: string;
  photo?: string;
  metres?: number;
  rough?: { mean: number; spread: number };
  /** Pull the photo toward its own mean colour (1 = as shot): close-up stains read too strong once tiled. */
  contrast?: number;
  weather?: Weathering;
}[] = [
  // Cut laterite is porous and dead matte, ~0.9; the sandstone scan read a touch glossy at 0.83.
  // Courses come out ~22 cm, a 19-20 cm block and its joint. The scan is sandstone, so laterite's
  // vesicles (0.5-3 cm hollows) and purple-ochre mottle are painted into it.
  { name: 'laterite', photo: 'red_sandstone_wall', metres: 2, contrast: 0.7, rough: { mean: 0.9, spread: 1.4 },
    weather: { vesicles: { share: 0.32, size: 0.022 }, streaks: { dark: 0.55, perMetre: 9, length: [0.3, 1.3], colour: 0x2a2620 } } },
  // Lime wash is chalky (~0.9) but rain-washed runs and patches go a little smoother
  { name: 'plaster', photo: 'painted_plaster_wall', metres: 2, rough: { mean: 0.9, spread: 2.5 },
    weather: { streaks: { dark: 0.65, perMetre: 11, length: [0.25, 1.6], colour: 0x4a4a40 } } },
  // Distemper and emulsion on shop and house walls: ~0.8, chalked by the sun. Worn lime-white paint
  // with dirt and damp stains (peeling_painted_wall's all-over crackle read as a giant repeating craze)
  { name: 'paint', photo: 'concrete_wall_003', metres: 3, contrast: 0.5, rough: { mean: 0.8, spread: 2 },
    weather: { streaks: { dark: 0.45, perMetre: 8, length: [0.2, 1.0], colour: 0x4e4234 } } },
  // Cast concrete and cement render: ~0.9 (the scan's 0.73 made poles and kerbs sheen)
  { name: 'concrete', photo: 'concrete_wall_008', metres: 2.71, rough: { mean: 0.88, spread: 2 },
    weather: { streaks: { dark: 0.55, perMetre: 7, length: [0.3, 1.5], colour: 0x2e2c28 } } },
  // Shrine granite, oiled and worn by hands and feet: ~0.7
  { name: 'granite', photo: 'granite_wall', metres: 1.9, rough: { mean: 0.72, spread: 1.4 } },
  { name: 'ctile', photo: 'roof_tiles_14', metres: 1.5 },
  // Machine-pressed Mangalore tile is smoother than hand-made country tile: ~0.85
  { name: 'mtile', photo: 'clay_roof_tiles_02', metres: 2.5, rough: { mean: 0.85, spread: 1.2 } },
  { name: 'copper' },
  // Galvanised sheet a few monsoons old, zinc dulled to ~0.55-0.6; ribs at the real 76 mm pitch
  { name: 'tin', photo: 'corrugated_iron', metres: 1.12, rough: { mean: 0.6, spread: 1.6 },
    weather: { rust: { share: 0.45, length: [0.08, 0.7] } } },
  // Oiled and handled teak and jackwood doors, posts and benches: ~0.65-0.7, not raw sawn 0.88
  { name: 'teak', photo: 'fine_grained_wood', metres: 0.6, rough: { mean: 0.68, spread: 1.3 } },
  { name: 'lacquer' },
  { name: 'brass' },
  { name: 'steel' },
  { name: 'cloth' },
  { name: 'mural' },
  { name: 'sand', photo: 'red_dirt_mud_01', metres: 1.5 },
  { name: 'earth', photo: 'roots', metres: 2.8 },
  { name: 'grass', photo: 'sparse_grass', metres: 2 },
  { name: 'asphalt', photo: 'asphalt_02', metres: 3 },
  // Red murram with its laterite stones half bedded, as the paths and yards are (red_laterite_soil_stones
  // read as a flat dark stain at night)
  { name: 'gravel', photo: 'red_mud_stones', metres: 1.5 },
  { name: 'bark', photo: 'bark_brown_02', metres: 1 },
  { name: 'palmbark', photo: 'palm_tree_bark', metres: 1.3 },
  { name: 'marble' },
  { name: 'litter' },
  { name: 'riverstone', photo: 'rock_boulder_cracked', metres: 1.39 },
  { name: 'shingle', photo: 'ganges_river_pebbles', metres: 2.16 },
];
