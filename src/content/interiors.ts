// The insides of the town's houses, as a Palakkad/Thrissur foothill village had them around 2005
// (docs/research/kerala-house-interiors.md): per house kind a room plan, per room what is in it
// and how likely, what the floor, walls and ceiling are made of, and which lights burn at 7 PM.
// Authored here, read at build time by the house shells, which place the builders in
// src/world/town/interior-props.ts. Nothing here is random: the shells roll the probabilities
// with each plot's own seeded dice.
//
// Frames: a house's plan is in its own frame (village.ts), x across the front from -w to w, z from
// the back wall (-d) to the front wall (+d), the street side +z. Rooms and doors are fractions of
// the half sizes w and d, so they stretch with each plot's size. A prop is built in its own frame
// at `at` turned by `yaw`: its back is -z (the side that goes to a wall), its front +z, y up from
// where it stands (the floor, a wall foot, the ceiling, or a table top; see `PROP_MOUNT`).

import { hex, P, type Mat, type V3 } from '../render/geo.ts';
import type { LampKind } from '../render/flicker.ts';
import type { Faith, HouseKind } from '../world/town/town.ts';

/** Every furnishing the kit can build, by the name the inventories use. */
export const INTERIOR_PROPS = [
  // Furniture
  'cot', 'ropeCot', 'almirah', 'trunk', 'teakSofa', 'rexineSofa', 'easyChair', 'bench', 'woodChair', 'plasticChair',
  'teapoy', 'diningTable', 'studyTable', 'showcase', 'tvStand', 'sewingMachine', 'pathayam', 'wallShelf',
  // Kitchen and work area
  'aduppu', 'threeStoneHearth', 'gasSlab', 'vesselRack', 'ammikkallu', 'ural', 'chirava', 'wetGrinder', 'mixie',
  'uruli', 'chembu', 'kalam', 'waterPot', 'bucketMug', 'broom', 'firewood', 'riceSack', 'coconutHeap',
  // Prayer
  'nilavilakku', 'poojaShelf', 'kindi', 'sacredHeart', 'crucifix', 'calligraphy', 'rehalQuran', 'prayerMatRolled',
  // On the walls and ceiling
  'calendar', 'wallClock', 'pendulumClock', 'familyPhotos', 'mirrorShelf', 'tubeLight', 'wallBulb', 'pendantBulb',
  'ceilingFan', 'switchBoard', 'umbrella', 'clothesLine',
  // Signs of life
  'teaGlass', 'newspaper', 'radio', 'schoolBag', 'slippers', 'towelChair', 'payaRolled', 'sleepingMat', 'chimmini',
  'mosquitoCoil', 'bharani', 'cassettePlayer', 'invitations',
] as const;

export type InteriorProp = (typeof INTERIOR_PROPS)[number];

/**
 * Where a prop's `at` is: `floor`, standing on the floor; `wall`, the foot of a wall (the prop
 * hangs at its own height on the wall, its back on it); `ceiling`, a point on the ceiling (the
 * prop hangs below it); `surface`, a point on a table, slab or shelf top.
 */
export type Mount = 'floor' | 'wall' | 'ceiling' | 'surface';

export const PROP_MOUNT: Record<InteriorProp, Mount> = {
  cot: 'floor', ropeCot: 'floor', almirah: 'floor', trunk: 'floor', teakSofa: 'floor', rexineSofa: 'floor', easyChair: 'floor',
  bench: 'floor', woodChair: 'floor', plasticChair: 'floor', teapoy: 'floor', diningTable: 'floor', studyTable: 'floor',
  showcase: 'floor', tvStand: 'floor', sewingMachine: 'floor', pathayam: 'floor', wallShelf: 'wall',
  aduppu: 'floor', threeStoneHearth: 'floor', gasSlab: 'floor', vesselRack: 'wall', ammikkallu: 'floor', ural: 'floor',
  chirava: 'floor', wetGrinder: 'floor', mixie: 'surface', uruli: 'floor', chembu: 'surface', kalam: 'floor', waterPot: 'floor',
  bucketMug: 'floor', broom: 'wall', firewood: 'floor', riceSack: 'floor', coconutHeap: 'floor',
  nilavilakku: 'floor', poojaShelf: 'wall', kindi: 'surface', sacredHeart: 'wall', crucifix: 'wall', calligraphy: 'wall',
  rehalQuran: 'surface', prayerMatRolled: 'floor',
  calendar: 'wall', wallClock: 'wall', pendulumClock: 'wall', familyPhotos: 'wall', mirrorShelf: 'wall', tubeLight: 'wall',
  wallBulb: 'wall', pendantBulb: 'ceiling', ceilingFan: 'ceiling', switchBoard: 'wall', umbrella: 'wall', clothesLine: 'wall',
  teaGlass: 'surface', newspaper: 'surface', radio: 'surface', schoolBag: 'floor', slippers: 'floor', towelChair: 'floor',
  payaRolled: 'wall', sleepingMat: 'floor', chimmini: 'surface', mosquitoCoil: 'floor', bharani: 'floor',
  cassettePlayer: 'surface', invitations: 'wall',
};

// ---------------------------------------------------------------- lights

/** The lights a house has on at night, as the shells hand them to the scene's light table. */
export interface InteriorLight {
  kind: LampKind;
  color: V3;
  intensity: number;
  range: number;
}

// Ranges are room sized: lamps cast no shadows, so a longer reach would light the yard through
// the walls; 4-5.5 m fills a 3-4 m room and spills a little out of its door and windows.
export const INTERIOR_LIGHTS = {
  /** A 40 W T12 tube on the wall, the front room's cold white. */
  tube: { kind: 'tube', color: [0.85, 0.95, 1], intensity: 2.2, range: 5.5 },
  /** A 60 W bulb on a batten holder: veranda, front room of an old house. */
  bulb: { kind: 'bulb', color: [1, 0.68, 0.32], intensity: 2.4, range: 5 },
  /** The 40 W kitchen or bedroom bulb, dimmer and smoked. */
  bulb40: { kind: 'bulb', color: [1, 0.64, 0.3], intensity: 1.5, range: 4 },
  /** A 2005 CFL (cool daylight was what the shops sold), whiter than a bulb, greener than a tube. */
  cfl: { kind: 'tube', color: [0.9, 0.95, 0.92], intensity: 1.7, range: 4.5 },
  /** The "zero-watt" night bulb (really ~15 W), blue glass, left on in a bedroom (verify). */
  zero: { kind: 'bulb', color: [0.35, 0.5, 1], intensity: 0.25, range: 2.5 },
  /** Five wicks in coconut oil at the threshold or the pooja shelf. */
  nilavilakku: { kind: 'oil', color: [1, 0.6, 0.26], intensity: 1.1, range: 4 },
  /** A kerosene chimmini, one flat wick in a glass, in a hut or at a power cut. */
  chimmini: { kind: 'oil', color: [1, 0.62, 0.32], intensity: 0.7, range: 3.5 },
  /** The CRT's glow, blue-white and flickering with the serial; reaching the ceiling of a 3 m room. */
  tv: { kind: 'tv', color: [0.6, 0.72, 1], intensity: 0.5, range: 4 },
  /** The Sacred Heart's little red lamp, never switched off. */
  sacredHeart: { kind: 'bulb', color: [1, 0.12, 0.06], intensity: 0.22, range: 1.6 },
} as const satisfies Record<string, InteriorLight>;

export type LightId = keyof typeof INTERIOR_LIGHTS;

// ---------------------------------------------------------------- surfaces

const plain = (h: number, rough: number): Mat => ({ color: hex(h), roughness: rough, pattern: P.PLAIN });
const tex = (h: number, pattern: number): Mat => ({ color: hex(h), roughness: 0.8, pattern });

/** Floors, by what they are made of. Linear albedos are means of the real surface. */
export const INTERIOR_FLOORS = {
  /** Polished red oxide: deep brick red, waxy, nearly black in the foot paths. */
  redOxide: plain(0x6a2216, 0.3),
  /** Red oxide gone dull and dusty in a kitchen or a store. */
  redOxideWorn: plain(0x5a2a1e, 0.6),
  /** Cow-dung slurry on beaten earth, renewed weekly: dull green-brown, matt. */
  cowDung: plain(0x4e4430, 0.95),
  /** Cement screed, grey gone brown. */
  screed: tex(0x6e6456, P.CONCRETE),
  /** Mosaic/terrazzo: cream chips in grey, a 1980s-90s concrete house. */
  mosaic: tex(0xb8ae9c, P.MARBLE),
  /** Pink-chip mosaic, the other common one. */
  mosaicPink: tex(0xc4a49a, P.MARBLE),
  /** 30 cm ceramic tiles, still uncommon in a 2005 village house. */
  ceramic: plain(0xc8c0b0, 0.2),
  /** The tharavad's upper floor: teak planks. */
  planks: tex(0x6a4430, P.WOOD),
} satisfies Record<string, Mat>;

const distemper = (h: number): Mat => ({ color: hex(h), roughness: 0.9, pattern: P.INDOOR });
const limewash = (h: number): Mat => ({ color: hex(h), roughness: 0.92, pattern: P.INDOOR });

/** Inside wall finishes: lime in the old houses, chalky distemper in the concrete ones. */
export const INTERIOR_WALLS = {
  lime: limewash(0xdcd4c2),
  limeBlued: limewash(0xd0d8dc),
  limeGrey: limewash(0xc8c0ae),
  paleBlue: distemper(0xb4ccd8),
  paleGreen: distemper(0xbcd4b0),
  pink: distemper(0xe2c0c0),
  cream: distemper(0xe6dcc0),
  lemon: distemper(0xe6dc9a),
  /** A hut's bare laterite blocks, or the blocks rendered in mud. */
  laterite: tex(0x8a5038, P.LATERITE),
  mud: limewash(0x8a6a4a),
  /** Above a wood hearth: the wall as years of smoke leave it. */
  soot: plain(0x1e1a16, 0.95),
} satisfies Record<string, Mat>;

export type WallId = keyof typeof INTERIOR_WALLS;

export type FloorId = keyof typeof INTERIOR_FLOORS;

/** Ceilings, by kind; each names what the shells build overhead. */
export const INTERIOR_CEILINGS = {
  /** The tile roof from below: rafters and reapers (battens) under the tiles, sooty. */
  tileRafters: { underside: tex(0x6a3a28, P.TILE), timber: tex(0x3e2a1c, P.WOOD) },
  /** A tharavad's wooden plank ceiling on joists. */
  thattu: { underside: tex(0x5a3a26, P.WOOD), timber: tex(0x4a3020, P.WOOD) },
  /** A painted RCC slab, white or the wall's colour, a fan hook in the middle. */
  slab: { underside: distemper(0xe6e2d8), timber: distemper(0xe6e2d8) },
  /** Rusting tin sheets on wooden purlins. */
  tin: { underside: { color: hex(0x5a4a3e), roughness: 0.6, metallic: 0.4, pattern: P.TIN }, timber: tex(0x4a3828, P.WOOD) },
  asbestos: { underside: { color: hex(0x7c7a74), roughness: 0.85, pattern: P.TIN }, timber: tex(0x4a3828, P.WOOD) },
} satisfies Record<string, { underside: Mat; timber: Mat }>;

export type CeilingId = keyof typeof INTERIOR_CEILINGS;

/**
 * The timber under a tiled roof: rafters (kazhukkol) on 0.55 m centres, 5 x 7.5 cm, and reapers
 * (pattika) across them at the tile gauge, ~0.34 m for Mangalore tiles (verify), 5 x 2.5 cm.
 */
export const TILE_CEILING = { rafterSpacing: 0.55, rafterHalf: [0.025, 0.0375], reaperSpacing: 0.34, reaperHalf: [0.025, 0.0125] } as const;

// ---------------------------------------------------------------- plans

export type RoomKind = 'sitout' | 'front' | 'hall' | 'bed' | 'kitchen' | 'work' | 'store' | 'pooja' | 'upper' | 'bath';

export interface Room {
  id: string;
  kind: RoomKind;
  /** Extent as fractions of the house's half width w and half depth d. */
  x: [number, number];
  z: [number, number];
  /** 0 ground, 1 upper floor. */
  level?: 0 | 1;
  /** Odds the house has this room at all; always when left out. */
  optional?: number;
  /** A floor other than the house's (kitchens and stores are often plainer). */
  floor?: FloorId[];
}

/**
 * A doorway. Every one is at least 0.8 m clear and 1.95 m high, so the walker's capsule (0.56 m
 * across, 1.75 m tall) goes through; the oldest houses' low inner doors (~1.8 m) are raised to it.
 */
export interface Doorway {
  /** The rooms either side, or `out` for the yard or veranda. */
  a: string;
  b: string;
  /** The doorway's centre on its wall, fractions of w and d, and the way that wall runs. */
  at: [number, number];
  along: 'x' | 'z';
  /** Clear width and height in metres. */
  width: number;
  height: number;
  /** A wooden door, a cloth hung on a string, or a bare opening. */
  kind: 'door' | 'curtain' | 'opening';
  /** Odds it stands open at 7 PM. */
  open: number;
}

export interface HousePlan {
  /** Floor to ceiling (or to the wall plate under a tiled roof) per level, metres. */
  heights: number[];
  /** Floors, walls and ceilings with odds; the shells pick one per house (walls may differ per room). */
  floors: [FloorId, number][];
  walls: [WallId, number][];
  ceilings: CeilingId[];
  rooms: Room[];
  doors: Doorway[];
}

/**
 * Room plans per house kind, sized to village.ts (old 6.8 x 5.8 m, tharavad 15 x 11, concrete
 * 8.8 x 7.6, storey 9.2 x 8.4, hut 4.8 x 4.2, before each plot's own scale). Concrete plans are
 * drawn with the sit-out on the -x side; mirror x when the plot's sit-out is on +x.
 */
export const HOUSE_PLANS: Record<HouseKind, HousePlan> = {
  old: {
    heights: [3.0],
    floors: [['redOxide', 0.75], ['screed', 0.25]],
    walls: [['lime', 0.35], ['limeBlued', 0.2], ['limeGrey', 0.15], ['paleBlue', 0.15], ['paleGreen', 0.15]],
    ceilings: ['tileRafters'],
    rooms: [
      { id: 'sitout', kind: 'sitout', x: [-1, 1], z: [1, 1.65] },
      { id: 'front', kind: 'front', x: [-0.38, 0.38], z: [0, 1] },
      { id: 'bedL', kind: 'bed', x: [-1, -0.38], z: [0, 1] },
      { id: 'bedR', kind: 'bed', x: [0.38, 1], z: [0, 1] },
      { id: 'hall', kind: 'hall', x: [-0.2, 1], z: [-1, 0] },
      // When the plot has its lean-to kitchen wing behind, this room is the store instead
      { id: 'kitchen', kind: 'kitchen', x: [-1, -0.2], z: [-1, 0], floor: ['redOxideWorn', 'screed'] },
    ],
    doors: [
      { a: 'front', b: 'out', at: [0, 1], along: 'x', width: 1, height: 2.05, kind: 'door', open: 0.85 },
      { a: 'front', b: 'bedL', at: [-0.38, 0.45], along: 'z', width: 0.8, height: 1.95, kind: 'door', open: 0.5 },
      { a: 'front', b: 'bedR', at: [0.38, 0.45], along: 'z', width: 0.8, height: 1.95, kind: 'curtain', open: 0.6 },
      { a: 'front', b: 'hall', at: [0.1, 0], along: 'x', width: 0.85, height: 1.95, kind: 'opening', open: 1 },
      { a: 'hall', b: 'kitchen', at: [-0.2, -0.45], along: 'z', width: 0.8, height: 1.95, kind: 'opening', open: 1 },
      { a: 'kitchen', b: 'out', at: [-0.6, -1], along: 'x', width: 0.8, height: 1.95, kind: 'door', open: 0.6 },
    ],
  },
  tharavad: {
    heights: [3.15, 2.3],
    floors: [['redOxide', 1]],
    walls: [['lime', 0.6], ['limeGrey', 0.4]],
    ceilings: ['thattu', 'tileRafters'],
    rooms: [
      { id: 'veranda', kind: 'sitout', x: [-1, 1], z: [1, 1.4] },
      { id: 'front', kind: 'front', x: [-0.3, 0.3], z: [0.3, 1] },
      { id: 'bed1', kind: 'bed', x: [-1, -0.3], z: [0.3, 1] },
      // The west room where the family lamp is kept (padinjatti, verify which side)
      { id: 'pooja', kind: 'pooja', x: [0.3, 0.62], z: [0.3, 1] },
      { id: 'bed2', kind: 'bed', x: [0.62, 1], z: [0.3, 1] },
      { id: 'hall', kind: 'hall', x: [-0.3, 0.3], z: [-0.4, 0.3] },
      { id: 'granary', kind: 'store', x: [-1, -0.3], z: [-1, 0.3], floor: ['redOxideWorn'] },
      { id: 'kitchen', kind: 'kitchen', x: [0.3, 1], z: [-1, 0.3], floor: ['redOxideWorn', 'screed'] },
      { id: 'work', kind: 'work', x: [-0.3, 0.3], z: [-1, -0.4], floor: ['screed'] },
      { id: 'upper', kind: 'upper', x: [-0.94, 0.94], z: [-0.85, 0.78], level: 1, floor: ['planks'] },
    ],
    doors: [
      { a: 'front', b: 'out', at: [0, 1], along: 'x', width: 1.3, height: 2.3, kind: 'door', open: 0.8 },
      { a: 'front', b: 'bed1', at: [-0.3, 0.65], along: 'z', width: 0.85, height: 2, kind: 'door', open: 0.4 },
      { a: 'front', b: 'pooja', at: [0.3, 0.65], along: 'z', width: 0.8, height: 1.95, kind: 'door', open: 0.7 },
      { a: 'pooja', b: 'bed2', at: [0.62, 0.5], along: 'z', width: 0.8, height: 1.95, kind: 'door', open: 0.3 },
      { a: 'front', b: 'hall', at: [0, 0.3], along: 'x', width: 1, height: 2.1, kind: 'opening', open: 1 },
      { a: 'hall', b: 'granary', at: [-0.3, -0.1], along: 'z', width: 0.85, height: 1.95, kind: 'door', open: 0.2 },
      { a: 'hall', b: 'kitchen', at: [0.3, -0.1], along: 'z', width: 0.9, height: 2, kind: 'opening', open: 1 },
      { a: 'hall', b: 'work', at: [0, -0.4], along: 'x', width: 0.9, height: 2, kind: 'opening', open: 1 },
      { a: 'work', b: 'out', at: [0, -1], along: 'x', width: 0.9, height: 1.95, kind: 'door', open: 0.5 },
    ],
  },
  concrete: {
    heights: [3.05],
    floors: [['mosaic', 0.4], ['mosaicPink', 0.2], ['redOxide', 0.25], ['ceramic', 0.15]],
    walls: [['paleBlue', 0.25], ['paleGreen', 0.2], ['pink', 0.2], ['cream', 0.25], ['lemon', 0.1]],
    ceilings: ['slab'],
    rooms: [
      { id: 'sitout', kind: 'sitout', x: [-0.95, 0.15], z: [1, 1.58] },
      { id: 'hall', kind: 'front', x: [-1, 0.35], z: [0.1, 1] },
      { id: 'bed1', kind: 'bed', x: [0.35, 1], z: [0.1, 1] },
      { id: 'kitchen', kind: 'kitchen', x: [-1, -0.35], z: [-1, 0.1] },
      { id: 'dining', kind: 'hall', x: [-0.35, 0.35], z: [-1, 0.1] },
      { id: 'bed2', kind: 'bed', x: [0.35, 1], z: [-0.5, 0.1] },
      { id: 'bath', kind: 'bath', x: [0.35, 1], z: [-1, -0.5], floor: ['ceramic', 'screed'] },
      // Behind the kitchen under a tin lean-to: the sink, the washing stone, the second hearth
      { id: 'work', kind: 'work', x: [-1, -0.35], z: [-1.4, -1], optional: 0.65, floor: ['screed'] },
    ],
    doors: [
      { a: 'hall', b: 'out', at: [-0.4, 1], along: 'x', width: 1, height: 2.1, kind: 'door', open: 0.85 },
      { a: 'hall', b: 'bed1', at: [0.35, 0.55], along: 'z', width: 0.8, height: 2.05, kind: 'door', open: 0.5 },
      { a: 'hall', b: 'dining', at: [0, 0.1], along: 'x', width: 1.2, height: 2.1, kind: 'opening', open: 1 },
      { a: 'dining', b: 'kitchen', at: [-0.35, -0.4], along: 'z', width: 0.8, height: 2.05, kind: 'door', open: 0.9 },
      { a: 'dining', b: 'bed2', at: [0.35, -0.2], along: 'z', width: 0.8, height: 2.05, kind: 'door', open: 0.4 },
      { a: 'bed2', b: 'bath', at: [0.7, -0.5], along: 'x', width: 0.8, height: 2, kind: 'door', open: 0.2 },
      { a: 'kitchen', b: 'out', at: [-0.7, -1], along: 'x', width: 0.8, height: 2, kind: 'door', open: 0.6 },
    ],
  },
  storey: {
    heights: [2.95, 2.8],
    floors: [['mosaic', 0.45], ['mosaicPink', 0.15], ['ceramic', 0.4]],
    walls: [['paleBlue', 0.2], ['paleGreen', 0.2], ['pink', 0.2], ['cream', 0.3], ['lemon', 0.1]],
    ceilings: ['slab', 'slab'],
    rooms: [
      { id: 'sitout', kind: 'sitout', x: [-1, 1], z: [1, 1.45] },
      { id: 'hall', kind: 'front', x: [-1, 0.3], z: [0, 1] },
      { id: 'bed1', kind: 'bed', x: [0.3, 1], z: [0, 1] },
      { id: 'kitchen', kind: 'kitchen', x: [-1, -0.25], z: [-1, 0] },
      // The dining space with the stair going up along its back wall
      { id: 'dining', kind: 'hall', x: [-0.25, 0.4], z: [-1, 0] },
      { id: 'store', kind: 'store', x: [0.4, 1], z: [-0.45, 0] },
      { id: 'bath', kind: 'bath', x: [0.4, 1], z: [-1, -0.45], floor: ['ceramic'] },
      { id: 'balconyRoom', kind: 'upper', x: [-0.3, 0.3], z: [-0.2, 1], level: 1 },
      { id: 'bedU1', kind: 'bed', x: [-1, -0.3], z: [-0.2, 1], level: 1 },
      { id: 'bedU2', kind: 'bed', x: [0.3, 1], z: [-0.2, 1], level: 1 },
      { id: 'landing', kind: 'upper', x: [-1, 1], z: [-1, -0.2], level: 1 },
    ],
    doors: [
      { a: 'hall', b: 'out', at: [0, 1], along: 'x', width: 1.1, height: 2.1, kind: 'door', open: 0.85 },
      { a: 'hall', b: 'bed1', at: [0.3, 0.5], along: 'z', width: 0.8, height: 2.05, kind: 'door', open: 0.5 },
      { a: 'hall', b: 'dining', at: [0.05, 0], along: 'x', width: 1.2, height: 2.1, kind: 'opening', open: 1 },
      { a: 'dining', b: 'kitchen', at: [-0.25, -0.5], along: 'z', width: 0.8, height: 2.05, kind: 'door', open: 0.9 },
      { a: 'dining', b: 'store', at: [0.4, -0.2], along: 'z', width: 0.8, height: 2, kind: 'door', open: 0.3 },
      { a: 'dining', b: 'bath', at: [0.4, -0.75], along: 'z', width: 0.8, height: 2, kind: 'door', open: 0.2 },
      { a: 'balconyRoom', b: 'out', at: [0, 1], along: 'x', width: 0.9, height: 2, kind: 'door', open: 0.3 },
      { a: 'balconyRoom', b: 'bedU1', at: [-0.3, 0.4], along: 'z', width: 0.8, height: 2, kind: 'door', open: 0.4 },
      { a: 'balconyRoom', b: 'bedU2', at: [0.3, 0.4], along: 'z', width: 0.8, height: 2, kind: 'door', open: 0.4 },
      { a: 'balconyRoom', b: 'landing', at: [0, -0.2], along: 'x', width: 1, height: 2, kind: 'opening', open: 1 },
    ],
  },
  hut: {
    heights: [2.4],
    floors: [['cowDung', 0.6], ['screed', 0.4]],
    walls: [['laterite', 0.7], ['mud', 0.3]],
    ceilings: ['tin', 'asbestos'],
    rooms: [
      { id: 'sitout', kind: 'sitout', x: [-1, 1], z: [1, 1.55] },
      { id: 'room', kind: 'front', x: [-1, 1], z: [-0.1, 1] },
      { id: 'sleep', kind: 'bed', x: [-1, 0.2], z: [-1, -0.1] },
      { id: 'kitchen', kind: 'kitchen', x: [0.2, 1], z: [-1, -0.1] },
    ],
    doors: [
      { a: 'room', b: 'out', at: [-0.3, 1], along: 'x', width: 0.82, height: 1.95, kind: 'curtain', open: 0.5 },
      // A sari or a cut fertiliser sack on a string, or a half wall of blocks
      { a: 'room', b: 'sleep', at: [-0.4, -0.1], along: 'x', width: 0.8, height: 1.95, kind: 'curtain', open: 0.6 },
      { a: 'room', b: 'kitchen', at: [0.6, -0.1], along: 'x', width: 0.8, height: 1.95, kind: 'opening', open: 1 },
    ],
  },
};

// ---------------------------------------------------------------- inventories

/** Where in its room an item goes, as the shells read it. */
export type Place =
  /** Back against the wall opposite the room's door. */
  | 'back'
  /** Against a side wall. */
  | 'side'
  /** In a corner, turned to face the room. */
  | 'corner'
  /** Free-standing in the middle. */
  | 'centre'
  /** By the inside of the door, or (sit-out) on the threshold. */
  | 'door'
  /** Hung on a wall, at the item's own height. */
  | 'wall'
  /** Hung from the ceiling over the middle. */
  | 'ceiling'
  /** On a table, slab, shelf or cot already placed in the room (the first that fits). */
  | 'onTable'
  | 'onSlab'
  | 'onShelf'
  /** On the floor by a cot or a chair already placed. */
  | 'byCot'
  | 'byChair';

export interface Item {
  prop: InteriorProp;
  /** Odds of it being there. */
  p: number;
  place: Place;
  /** How many, inclusive, when it is. */
  count?: [number, number];
  /** Only in these households, or these house kinds. */
  faith?: Faith[];
  kinds?: HouseKind[];
  /** Passed through to the builder (each builder documents its own). */
  opts?: Record<string, number | boolean>;
  /** Items sharing a group are one or the other: the first in the list that rolls true. */
  group?: string;
}

export interface RoomDress {
  items: Item[];
  /**
   * The room light that burns at 7 PM, with its odds (the first that rolls true), and where it
   * hangs. Lit props (the TV, a nilavilakku, the Sacred Heart's lamp, a fire) bring their own.
   */
  lights: { id: LightId; p: number; place: 'wall' | 'ceiling' | 'onShelf' | 'door'; kinds?: HouseKind[] }[];
  /** Shutters at 7 PM: open, half (one leaf), or shut against mosquitoes. */
  shutters: 'open' | 'half' | 'shut';
}

const ALL: Faith[] = ['hindu', 'christian', 'muslim'];
const NEWER: HouseKind[] = ['concrete', 'storey'];
const OLDER: HouseKind[] = ['old', 'tharavad'];

/**
 * What a room of each kind holds at 7 PM. Faith items are in the front room (most houses keep
 * the pictures and lamp there) and the pooja room of a tharavad.
 */
export const ROOM_DRESS: Record<RoomKind, RoomDress> = {
  sitout: {
    items: [
      { prop: 'plasticChair', p: 0.8, place: 'side', count: [1, 2] },
      { prop: 'easyChair', p: 0.35, place: 'side', kinds: OLDER },
      { prop: 'bench', p: 0.3, place: 'back' },
      { prop: 'slippers', p: 0.95, place: 'door', opts: { pairs: 3 } },
      { prop: 'nilavilakku', p: 0.55, place: 'door', faith: ['hindu'], opts: { lit: true } },
      { prop: 'umbrella', p: 0.5, place: 'wall' },
      { prop: 'newspaper', p: 0.4, place: 'onShelf' },
      { prop: 'calendar', p: 0.3, place: 'wall' },
    ],
    lights: [{ id: 'bulb', p: 0.55, place: 'wall' }, { id: 'cfl', p: 0.25, place: 'wall' }],
    shutters: 'open',
  },
  front: {
    items: [
      { prop: 'teakSofa', p: 0.5, place: 'back', kinds: [...OLDER, 'concrete'], group: 'sofa' },
      { prop: 'rexineSofa', p: 0.5, place: 'back', kinds: NEWER, group: 'sofa' },
      { prop: 'plasticChair', p: 0.6, place: 'side', count: [1, 3] },
      { prop: 'woodChair', p: 0.45, place: 'side', count: [1, 2] },
      { prop: 'bench', p: 0.6, place: 'back', kinds: ['hut'] },
      { prop: 'teapoy', p: 0.6, place: 'centre', kinds: [...OLDER, ...NEWER] },
      { prop: 'tvStand', p: 0.75, place: 'side', kinds: [...OLDER, ...NEWER], opts: { on: true } },
      { prop: 'tvStand', p: 0.25, place: 'side', kinds: ['hut'], opts: { on: true } },
      { prop: 'wallShelf', p: 0.5, place: 'wall' },
      // Faith: what is on the front room wall, rolled before the small things so a full room
      // still keeps its god, its Sacred Heart or its calligraphy (the shells' vertex cap)
      { prop: 'poojaShelf', p: 0.75, place: 'wall', faith: ['hindu'], opts: { lit: true } },
      { prop: 'sacredHeart', p: 0.95, place: 'wall', faith: ['christian'] },
      { prop: 'crucifix', p: 0.6, place: 'wall', faith: ['christian'] },
      { prop: 'calligraphy', p: 0.9, place: 'wall', faith: ['muslim'], count: [1, 2] },
      { prop: 'rehalQuran', p: 0.5, place: 'onShelf', faith: ['muslim'] },
      { prop: 'prayerMatRolled', p: 0.6, place: 'corner', faith: ['muslim'] },
      // November to January is the wedding season: the cards stay up long after the day
      { prop: 'invitations', p: 0.45, place: 'wall', kinds: [...OLDER, ...NEWER] },
      { prop: 'invitations', p: 0.2, place: 'wall', kinds: ['hut'] },
      // The glass-fronted showcase is the room's heaviest piece (~1900 vertices); after the
      // faith things so they are not crowded out
      { prop: 'showcase', p: 0.6, place: 'side', kinds: [...OLDER, ...NEWER] },
      { prop: 'radio', p: 0.4, place: 'onShelf' },
      // The two-in-one a son or a brother brought back from the Gulf; most Mappila homes in a
      // Malabar village had someone there, a good share of the others too (Kerala Migration
      // Survey: ~1 emigrant per 4 households in 2003, Malappuram far above that)
      { prop: 'cassettePlayer', p: 0.5, place: 'onShelf', faith: ['muslim'] },
      { prop: 'cassettePlayer', p: 0.3, place: 'onShelf', faith: ['hindu', 'christian'] },
      { prop: 'sewingMachine', p: 0.3, place: 'corner' },
      { prop: 'pendulumClock', p: 0.4, place: 'wall', kinds: OLDER, group: 'clock' },
      { prop: 'wallClock', p: 0.55, place: 'wall', group: 'clock' },
      // Calendars (interior-props.ts `calendar`, `pic`): a god from the Sivakasi presses in a Hindu
      // home, the parish's in a Christian one, the Kaaba from a Gulf shop in a Mappila one; and
      // in every kind of home the big one a Gulf jeweller hands out each December with a bride in
      // her gold, its shops in Dubai and Thrissur (the jewellers' names are invented)
      { prop: 'calendar', p: 0.9, place: 'wall', count: [1, 2], faith: ['hindu'], opts: { pic: 5 } },
      { prop: 'calendar', p: 0.85, place: 'wall', faith: ['christian'], opts: { pic: 2 } },
      { prop: 'calendar', p: 0.7, place: 'wall', faith: ['muslim'], opts: { pic: 3 } },
      { prop: 'calendar', p: 0.45, place: 'wall', opts: { pic: 1 } },
      { prop: 'calendar', p: 0.4, place: 'wall', opts: { pic: 4 } },
      // Many Mappila homes kept no pictures of people (verify how strictly, family by family)
      { prop: 'familyPhotos', p: 0.7, place: 'wall', faith: ['hindu', 'christian'] },
      { prop: 'familyPhotos', p: 0.25, place: 'wall', faith: ['muslim'] },
      { prop: 'switchBoard', p: 0.9, place: 'wall' },
      { prop: 'ceilingFan', p: 0.85, place: 'ceiling', kinds: [...OLDER, ...NEWER] },
      { prop: 'tubeLight', p: 0.75, place: 'wall', kinds: [...OLDER, ...NEWER], group: 'light' },
      { prop: 'wallBulb', p: 0.7, place: 'wall', group: 'light' },
      { prop: 'teaGlass', p: 0.35, place: 'onTable' },
      { prop: 'newspaper', p: 0.4, place: 'onTable' },
      { prop: 'payaRolled', p: 0.45, place: 'corner' },
      { prop: 'mosquitoCoil', p: 0.35, place: 'byChair', opts: { lit: true } },
      { prop: 'sleepingMat', p: 0.5, place: 'centre', kinds: ['hut'] },
      { prop: 'chimmini', p: 0.4, place: 'onShelf', kinds: ['hut'] },
    ],
    // In about a house in four the family watches the 7 PM serial with the tube off, the room
    // lit only by the set: its blue light jumping on the ceiling and walls at every cut
    lights: [{ id: 'tv', p: 0.25, place: 'wall', kinds: [...OLDER, ...NEWER] }, { id: 'tube', p: 0.7, place: 'wall', kinds: [...OLDER, ...NEWER] }, { id: 'bulb', p: 0.75, place: 'wall' }, { id: 'chimmini', p: 0.6, place: 'onShelf', kinds: ['hut'] }],
    shutters: 'half',
  },
  hall: {
    items: [
      { prop: 'diningTable', p: 0.8, place: 'centre', opts: { chairs: 4 } },
      { prop: 'teaGlass', p: 0.5, place: 'onTable', count: [1, 2] },
      { prop: 'schoolBag', p: 0.55, place: 'byChair', count: [1, 2] },
      { prop: 'towelChair', p: 0.3, place: 'side' },
      { prop: 'studyTable', p: 0.2, place: 'side' },
      { prop: 'wallShelf', p: 0.4, place: 'wall' },
      { prop: 'calendar', p: 0.6, place: 'wall' },
      { prop: 'wallClock', p: 0.4, place: 'wall' },
      { prop: 'switchBoard', p: 0.8, place: 'wall' },
      { prop: 'clothesLine', p: 0.25, place: 'wall' },
      { prop: 'ceilingFan', p: 0.6, place: 'ceiling' },
      { prop: 'tubeLight', p: 0.6, place: 'wall', group: 'light' },
      { prop: 'wallBulb', p: 0.6, place: 'wall', group: 'light' },
      { prop: 'sacredHeart', p: 0.3, place: 'wall', faith: ['christian'] },
    ],
    // At 7 PM the family is in the front room before the TV or in the kitchen; the back hall is
    // lit in some houses for homework (tuned to keep ~1 new lamp in 3 rooms town-wide)
    lights: [{ id: 'tube', p: 0.25, place: 'wall' }, { id: 'bulb40', p: 0.1, place: 'wall' }],
    shutters: 'half',
  },
  bed: {
    items: [
      { prop: 'ropeCot', p: 0.4, place: 'back', kinds: ['hut'], group: 'bed' },
      { prop: 'cot', p: 0.9, place: 'back', opts: { net: true }, group: 'bed' },
      { prop: 'sleepingMat', p: 0.4, place: 'centre', kinds: ['hut', 'old'] },
      { prop: 'almirah', p: 0.75, place: 'side', kinds: [...OLDER, ...NEWER] },
      { prop: 'trunk', p: 0.55, place: 'byCot' },
      { prop: 'slippers', p: 0.6, place: 'byCot', opts: { pairs: 1 } },
      { prop: 'clothesLine', p: 0.6, place: 'wall' },
      { prop: 'mirrorShelf', p: 0.6, place: 'wall' },
      { prop: 'calendar', p: 0.4, place: 'wall' },
      { prop: 'schoolBag', p: 0.3, place: 'corner' },
      { prop: 'studyTable', p: 0.3, place: 'side', kinds: NEWER },
      { prop: 'woodChair', p: 0.3, place: 'side' },
      { prop: 'payaRolled', p: 0.4, place: 'corner' },
      { prop: 'ceilingFan', p: 0.7, place: 'ceiling', kinds: [...OLDER, ...NEWER] },
      { prop: 'wallBulb', p: 0.7, place: 'wall' },
      { prop: 'switchBoard', p: 0.8, place: 'wall' },
      { prop: 'prayerMatRolled', p: 0.4, place: 'corner', faith: ['muslim'] },
      { prop: 'mosquitoCoil', p: 0.45, place: 'byCot', opts: { lit: true } },
    ],
    // Bedrooms are mostly dark till bedtime at 9-10 PM
    lights: [{ id: 'zero', p: 0.12, place: 'wall' }, { id: 'bulb40', p: 0.06, place: 'wall' }],
    shutters: 'shut',
  },
  kitchen: {
    items: [
      { prop: 'aduppu', p: 0.75, place: 'back', kinds: [...OLDER, ...NEWER], opts: { fire: true }, group: 'hearth' },
      { prop: 'threeStoneHearth', p: 0.8, place: 'corner', opts: { fire: true }, group: 'hearth' },
      { prop: 'gasSlab', p: 0.6, place: 'side', kinds: NEWER },
      { prop: 'gasSlab', p: 0.25, place: 'side', kinds: OLDER },
      { prop: 'vesselRack', p: 0.85, place: 'wall' },
      { prop: 'mixie', p: 0.5, place: 'onSlab', kinds: [...OLDER, ...NEWER] },
      { prop: 'ammikkallu', p: 0.7, place: 'corner' },
      { prop: 'ural', p: 0.4, place: 'corner', kinds: [...OLDER, 'hut'] },
      { prop: 'chirava', p: 0.8, place: 'side' },
      { prop: 'wetGrinder', p: 0.2, place: 'corner', kinds: NEWER },
      { prop: 'kalam', p: 0.8, place: 'side', count: [1, 3] },
      { prop: 'waterPot', p: 0.6, place: 'corner' },
      { prop: 'chembu', p: 0.4, place: 'onSlab' },
      { prop: 'uruli', p: 0.3, place: 'corner', kinds: OLDER },
      { prop: 'firewood', p: 0.7, place: 'corner', kinds: [...OLDER, 'hut'] },
      { prop: 'coconutHeap', p: 0.35, place: 'corner' },
      { prop: 'broom', p: 0.8, place: 'wall' },
      { prop: 'wallShelf', p: 0.5, place: 'wall' },
      { prop: 'calendar', p: 0.35, place: 'wall' },
      { prop: 'wallBulb', p: 0.85, place: 'wall' },
      { prop: 'teaGlass', p: 0.3, place: 'onSlab' },
    ],
    lights: [{ id: 'bulb40', p: 0.78, place: 'wall' }, { id: 'chimmini', p: 0.1, place: 'onShelf' }],
    shutters: 'open',
  },
  work: {
    items: [
      { prop: 'bucketMug', p: 0.9, place: 'corner', count: [1, 2] },
      { prop: 'threeStoneHearth', p: 0.5, place: 'corner' },
      { prop: 'firewood', p: 0.8, place: 'side' },
      { prop: 'coconutHeap', p: 0.4, place: 'corner' },
      { prop: 'ural', p: 0.3, place: 'corner' },
      { prop: 'broom', p: 0.7, place: 'wall' },
      { prop: 'clothesLine', p: 0.5, place: 'wall' },
      { prop: 'wallBulb', p: 0.6, place: 'wall' },
    ],
    lights: [{ id: 'bulb40', p: 0.25, place: 'wall' }],
    shutters: 'open',
  },
  store: {
    items: [
      { prop: 'pathayam', p: 0.9, place: 'back', kinds: ['tharavad'] },
      { prop: 'pathayam', p: 0.25, place: 'back', kinds: ['old'] },
      { prop: 'riceSack', p: 0.8, place: 'corner', count: [1, 4] },
      { prop: 'bharani', p: 0.6, place: 'side', count: [1, 3] },
      { prop: 'coconutHeap', p: 0.6, place: 'corner' },
      { prop: 'uruli', p: 0.5, place: 'side' },
      { prop: 'trunk', p: 0.4, place: 'side' },
      { prop: 'wallShelf', p: 0.6, place: 'wall' },
      { prop: 'payaRolled', p: 0.4, place: 'corner' },
      { prop: 'wallBulb', p: 0.6, place: 'wall' },
    ],
    lights: [],
    shutters: 'shut',
  },
  pooja: {
    items: [
      { prop: 'poojaShelf', p: 1, place: 'back', faith: ['hindu'], opts: { lit: true } },
      { prop: 'nilavilakku', p: 0.9, place: 'centre', faith: ['hindu'], opts: { lit: true, height: 0.9 } },
      { prop: 'kindi', p: 0.7, place: 'onShelf', faith: ['hindu'] },
      { prop: 'uruli', p: 0.5, place: 'side', faith: ALL },
      { prop: 'payaRolled', p: 0.6, place: 'corner' },
      { prop: 'sacredHeart', p: 1, place: 'back', faith: ['christian'] },
      { prop: 'calligraphy', p: 1, place: 'back', faith: ['muslim'] },
      { prop: 'rehalQuran', p: 0.6, place: 'onShelf', faith: ['muslim'] },
      { prop: 'trunk', p: 0.4, place: 'side' },
    ],
    lights: [],
    shutters: 'shut',
  },
  upper: {
    items: [
      { prop: 'cot', p: 0.6, place: 'back', opts: { net: true } },
      { prop: 'trunk', p: 0.6, place: 'side', count: [1, 3] },
      { prop: 'clothesLine', p: 0.7, place: 'wall' },
      { prop: 'riceSack', p: 0.3, place: 'corner', count: [1, 2] },
      { prop: 'woodChair', p: 0.4, place: 'side' },
      { prop: 'payaRolled', p: 0.5, place: 'corner' },
      { prop: 'wallBulb', p: 0.6, place: 'wall' },
      { prop: 'ceilingFan', p: 0.4, place: 'ceiling', kinds: NEWER },
    ],
    lights: [{ id: 'bulb40', p: 0.2, place: 'wall' }],
    shutters: 'shut',
  },
  bath: {
    items: [
      { prop: 'bucketMug', p: 1, place: 'corner', count: [1, 2] },
      { prop: 'wallBulb', p: 0.8, place: 'wall' },
    ],
    lights: [],
    shutters: 'shut',
  },
};

// ---------------------------------------------------------------- the season at the door

/**
 * The time of year on the houses' fronts (src/world/town/village.ts), the night set early in
 * December: Thrikarthika, the Karthika star in Vrischikam, when Hindu homes set rows of clay
 * lamps (chirath) burning on the compound wall, the steps and the veranda's edge; the Mandala
 * weeks, when a man of the house is under the 41-day Sabarimala vow and his black mundu and
 * shirt dry on the line; Advent, when Christian homes have already hung a paper star on the
 * veranda with a bulb inside. Odds are per lit house of that faith, rolled on the plot's own dice.
 */
export const SEASON = {
  karthika: {
    odds: 0.3,
    /** Lamp to lamp along the wall coping and the veranda edge, metres. */
    spacing: 0.36,
    /** A hand-pressed terracotta chirath: ~7 cm across, 2.5 cm high, its flame 3-4 cm. */
    radius: 0.035,
    flame: [0.03, 0.042] satisfies [number, number],
    /** The veranda row runs this far either side of the steps, past the step's own half width. */
    reach: 0.7,
    /** One light per half wall and one for the steps: a row of tiny flames reads as a soft band. */
    light: { kind: 'oil', color: [1, 0.6, 0.27], intensity: 0.5, range: 3.2 } satisfies InteriorLight,
  },
  sabarimala: {
    odds: 0.15,
    /** A black (or deep blue) mundu folded over the line, a black shirt, a saffron thorthu. */
    mundu: [0x141414, 0x1a1a22, 0x14141e],
    towel: [0xc8601a, 0x141414],
  },
  /**
   * A pressure cooker on the stove for supper's rice: each whistle lets a jet of steam out of the
   * kitchen window, three or four whistles a pot. Odds per house with its kitchen lit and its
   * window open; the puff's length and the gap between whistles, seconds (shortened from the real
   * two or three minutes so a passer-by sees one).
   */
  steam: { odds: 0.6, puff: 2.2, every: [24, 46] satisfies [number, number] },
  christmasStar: {
    odds: 0.5,
    /** Tip to tip, metres: the bamboo-and-paper stars of 2005 were 0.5-0.9 m (verify). */
    size: [0.5, 0.75] satisfies [number, number],
    /**
     * The glazed paper as the bulb inside shows it, by the town's glows it shares (no new mesh):
     * red, the commonest; white-gold; amber. Weights, and the light each throws on the veranda.
     */
    paper: [['red', 0.5, [1, 0.3, 0.22]], ['white', 0.3, [1, 0.85, 0.65]], ['amber', 0.2, [1, 0.62, 0.3]]] satisfies ['red' | 'white' | 'amber', number, [number, number, number]][],
    /** The tissue-paper tails hanging from its lower points, 0.3-0.5 m. */
    tails: [0xc81a1a, 0xe8c83a, 0xe8e4dc, 0x2a6ac8, 0xd85a9a],
    /** Its 40 W bulb through the paper: soft, coloured by it (the colour from `paper`). */
    light: { kind: 'bulb', color: [1, 0.75, 0.55], intensity: 0.45, range: 3 } satisfies InteriorLight,
  },
};

// ---------------------------------------------------------------- the forest bungalow

/** A thing set in the bungalow by hand: which prop, where (its mount point), its turn, options. */
export interface Placed {
  prop: InteriorProp;
  at: V3;
  yaw: number;
  opts?: Record<string, number | boolean>;
}

/**
 * The forest bungalow's insides (src/world/trail/bungalow.ts): a Forest Department inspection
 * bungalow kept for officers on tour, as such rest houses were in the 2000s, with no line up to
 * it, so lit by kerosene. A long front room entered off the veranda (two planter's chairs by the
 * side window, a writing table under the front one with the hurricane lamp on it, the range's
 * map framed on the wall), the bedroom behind it (a teak cot under its mosquito net, a chimmini
 * on the tin trunk beside it), an attached bath with a cement water tank, a dining room on the
 * right and the store behind it, shut. In metres in the bungalow's frame (front +z), its inner
 * wall faces at x ±6.2 and z ±4.2 (the shell's outer line 22 cm beyond, inside the 45 cm walls),
 * y from the floor.
 */
const IB_W = 6.42;
const IB_D = 4.42;

const ibDoor = (a: string, b: string, x: number, z: number, along: 'x' | 'z', width: number, height: number, kind: Doorway['kind'], open: number): Doorway =>
  ({ a, b, at: [x / IB_W, z / IB_D], along, width, height, kind, open });

export const BUNGALOW_INTERIOR = {
  w: IB_W,
  d: IB_D,
  floorY: 0.085,
  ceiling: 3.45,
  rooms: [
    { id: 'front', kind: 'front', x: [-IB_W, 2.2], z: [0, IB_D] },
    { id: 'bed', kind: 'bed', x: [-IB_W, 0.6], z: [-IB_D, 0] },
    { id: 'bath', kind: 'bath', x: [0.6, 2.8], z: [-IB_D, 0], floor: ['screed'] },
    { id: 'dining', kind: 'hall', x: [2.2, IB_W], z: [0, IB_D] },
    { id: 'store', kind: 'store', x: [2.8, IB_W], z: [-IB_D, 0], floor: ['redOxideWorn'] },
  ] satisfies Room[],
  doors: [
    ibDoor('front', 'out', 0, IB_D, 'x', 1.2, 2.3, 'door', 1),
    ibDoor('front', 'bed', -2.6, 0, 'x', 0.85, 2.1, 'door', 1),
    ibDoor('front', 'dining', 2.2, 2.0, 'z', 0.9, 2.1, 'curtain', 1),
    ibDoor('bed', 'bath', 0.6, -3.4, 'z', 0.8, 2.05, 'door', 1),
    ibDoor('dining', 'store', 4.5, 0, 'x', 0.8, 2.05, 'door', 0),
  ],
  props: [
    // Front room: the writing table under the lit front window, its chair, the planter's chairs
    { prop: 'studyTable', at: [-3.2, 0, 3.93], yaw: Math.PI },
    { prop: 'woodChair', at: [-3.25, 0, 3.22], yaw: 0.12 },
    { prop: 'easyChair', at: [-5.55, 0, 3.2], yaw: Math.PI / 2 + 0.12 },
    { prop: 'easyChair', at: [-5.55, 0, 0.85], yaw: Math.PI / 2 - 0.1 },
    { prop: 'teapoy', at: [-5.72, 0, 2.05], yaw: Math.PI / 2 },
    { prop: 'newspaper', at: [-5.72, 0.41, 1.95], yaw: 0.4 },
    { prop: 'trunk', at: [-0.6, 0, 0.3], yaw: 0 },
    { prop: 'wallShelf', at: [2.125, 0, 3.2], yaw: -Math.PI / 2 },
    { prop: 'wallClock', at: [0.4, 0, 0.075], yaw: 0 },
    { prop: 'calendar', at: [1.5, 0, 0.075], yaw: 0 },
    { prop: 'payaRolled', at: [1.8, 0, 0.075], yaw: 0 },
    // Bedroom: the cot's head to the bath wall, the trunk beside it with the chimmini burning
    { prop: 'cot', at: [-0.445, 0, -1.75], yaw: Math.PI, opts: { net: true } },
    { prop: 'trunk', at: [-1.3, 0, -2.95], yaw: 0.05 },
    { prop: 'chimmini', at: [-1.25, 0.37, -2.95], yaw: 0, opts: { lit: true, seed: 0.31 } },
    { prop: 'almirah', at: [-5.92, 0, -3.3], yaw: Math.PI / 2 },
    { prop: 'towelChair', at: [-4.6, 0, -0.45], yaw: Math.PI },
    { prop: 'mirrorShelf', at: [-1.3, 0, -4.2], yaw: 0 },
    { prop: 'clothesLine', at: [-5.0, 0, -4.2], yaw: 0 },
    { prop: 'slippers', at: [-0.9, 0, -0.72], yaw: Math.PI, opts: { pairs: 1 } },
    { prop: 'mosquitoCoil', at: [-1.6, 0, -0.9], yaw: 0, opts: { lit: true } },
    // Bath: a bucket and mug by the tank, a brass pot, the towel on its line
    { prop: 'bucketMug', at: [2.25, 0, -2.6], yaw: 2.1 },
    { prop: 'waterPot', at: [2.4, 0, -0.45], yaw: 0 },
    { prop: 'clothesLine', at: [2.725, 0, -1.8], yaw: -Math.PI / 2 },
    // Dining: the table and its chairs, the glass-fronted cupboard against the side wall
    { prop: 'diningTable', at: [4.25, 0, 2.2], yaw: 0, opts: { chairs: 4 } },
    { prop: 'showcase', at: [5.98, 0, 3.4], yaw: -Math.PI / 2 },
  ] satisfies Placed[],
  /** The hurricane lantern on the writing table, and its light. */
  lantern: { at: [-3.6, 0.75, 3.98] satisfies V3, light: { kind: 'oil', color: [1, 0.64, 0.32], intensity: 1.5, range: 6 } satisfies InteriorLight },
  /** The Forest Department's map of the range, hand-coloured, framed on the front room's back wall. */
  map: { at: [-3.4, 1.9, 0.075] satisfies V3, w: 1.0, h: 0.72 },
  /** The bath's cement water tank in the back corner (centre and half sizes). */
  tank: { at: [2.3, 0.4, -3.75] satisfies V3, half: [0.4, 0.4, 0.4] satisfies V3 },
};

// ---------------------------------------------------------------- the church and the mosque

/**
 * The insides of the parish church and the old mosque on an ordinary weeknight about 2005
 * (docs/research/kerala-church-mosque-interiors.md), read at build time by
 * src/world/town/church.ts and mosque.ts, which place the builders in worship-props.ts. Sizes
 * in metres; frames are each building's own (church: altar toward -z, door +z; mosque: the
 * qibla wall at +x, the doors +z).
 */
export const WORSHIP = {
  church: {
    /** Arcade bays down each side of the nave (the chancel arch to the facade), pillar radius. */
    bays: 7,
    pillarR: 0.32,
    /** Pillar shaft to the arches' springing, and the nave wall plate. */
    spring: 3.6,
    plate: 7.7,
    /** The chancel: three 15 cm risers to the platform, the altar rail 0.85 m on it. */
    riser: 0.15,
    risers: 3,
    chancelFront: -11.0,
    railZ: -11.8,
    railH: 0.85,
    /** The opening left in the rail for the walker and the priest. */
    railGate: 1.1,
    /** The retablo's face and half width (the chord of the apse there) and its top. */
    retabloZ: -16.6,
    retabloHW: 3.05,
    apseCeiling: 6.3,
    /** The nave seating: mats flat on the floor in front, benches with backs behind. */
    matRows: [-10.2, -9.0, -7.8, -6.6, -5.4, -4.2, -3.0],
    benchRows: [-1.6, -0.6, 0.4, 1.4, 2.4, 3.4, 4.4, 5.4],
    /** Half width of the middle aisle between the mats and benches. */
    walk: 0.8,
    /** Mat colours: pale screwpine, coir brown, a faded printed plastic one. */
    mats: [0xb49a62, 0xa08850, 0x8a6a40, 0x7a5a38, 0x5a7a8a, 0x8a3a3a],
    /** The statues in the aisle ends: robe, mantle, and what they hold. */
    mary: { robe: 0xe8e4dc, mantle: 0x2a5aa8, crown: true, height: 1.45 },
    /** St Thomas the Apostle, the Syrian Christians' own: green robe, red mantle, a spear. */
    saint: { robe: 0x2a5a3a, mantle: 0x8a1a1a, crown: false, height: 1.5 },
    /** Fans on long rods from the tie beams, over the nave's middle, at about 4 m. */
    fanY: 4.1,
    lights: {
      /** The red sanctuary lamp: a candle in red glass by the tabernacle, always burning. */
      sanctuary: { kind: 'oil', color: [1, 0.18, 0.08], intensity: 0.7, range: 4.5 },
      /** The one tube left on by the door after the rosary. */
      door: { kind: 'tube', color: [0.85, 0.95, 1], intensity: 2.0, range: 7 },
      /** Candles guttering on the stand before Mary. */
      candles: { kind: 'oil', color: [1, 0.62, 0.3], intensity: 0.9, range: 4 },
    } satisfies Record<string, InteriorLight>,
  },
  mosque: {
    /** Inner faces of the hall's 45 cm laterite walls, half sizes; the ceiling's underside. */
    wallT: 0.45,
    ceiling: 4.2,
    /** The rows of mats, parallel to the qibla wall (x, each 1.05 m deep), the imam's rug ahead. */
    rows: [4.75, 3.6, 2.45, 1.3, 0.15, -1.0, -2.15],
    rowDepth: 1.05,
    imamX: 5.95,
    /** Mat colours by row, as different families gave them in different years. */
    mats: [0x1e5a34, 0x6a1a22, 0x1e5a34, 0x2a3a6a, 0x5a1a2a, 0x2a5a3a, 0x7a5a2a],
    /** Teak pillars carrying the upper floor: x, z offsets from the hall centre. */
    pillars: [[-2.6, -3.0], [-2.6, 3.0], [2.6, -3.0], [2.6, 3.0]] satisfies [number, number][],
    /** The mihrab niche: width, height to the arch's point, depth into its projection. */
    mihrab: { w: 1.3, h: 2.8, depth: 1.15 },
    /** The mimbar's steps: count, rise, tread, width; it stands at the mihrab's right. */
    mimbar: { steps: 7, rise: 0.2, tread: 0.27, w: 0.9 },
    /**
     * The clocks set to each prayer, as many old mosques keep them in a row on the qibla wall
     * (hours past midnight, a Palakkad November, about 10.8 N; verify): subh 4:57, luhr 12:15,
     * asr 3:36, maghrib 6:06, isha 7:15, and the Friday jumu'a at 1:00.
     */
    prayerClocks: [4.95, 12.25, 15.6, 18.1, 19.25, 13.0],
    /** Two or three tubes left on after isha, at hall height. */
    lights: {
      tube: { kind: 'tube', color: [0.85, 0.95, 1], intensity: 2.4, range: 8 },
    } satisfies Record<string, InteriorLight>,
    litTubes: 3,
  },
};
