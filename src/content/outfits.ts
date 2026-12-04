import type { AVATARS } from './asset-files.ts';

export type Skirt = { kind: 'mundu' | 'lungi' | 'sari' | 'set-mundu' | 'nightie' | 'kurta'; color: number; border?: number; check?: number; folded?: boolean };

export type Top = { kind: 'bare' | 'shirt' | 'half' | 'banian' | 'blouse' | 'nightie'; color: number; check?: number; floral?: number };

export interface Outfit {
  fabric?: 'synthetic';
  top: Top;
  skirt: Skirt;
  pallu?: { color: number; border: number };
  thorthu?: number;
  cap?: boolean;
  jasmine?: boolean;
  silver?: boolean;
  scarf?: boolean;
  barefoot?: boolean;
  /** Slipper strap and sole colours: black rubber when unset. */
  slippers?: { strap: number; sole: number };
  /** A churidar's leggings, under the kurta. */
  leggings?: number;
  /** Something carried in one hand. */
  carry?: { kind: 'umbrella' | 'bag' | 'tiffin' | 'basket' | 'torch' | 'glass' | 'broom'; side: 'L' | 'R'; color?: number };
}

const KASAVU = 0xeee3c8;
const GOLD = 0xc9993f;
const WHITE = 0xf0ede4;

// The blue-strapped, cream-soled rubber hawai chappal everyone owns; brown leather for going out
const HAWAI = { strap: 0x2a4a9a, sole: 0xd8d2c2 };
const LEATHER = { strap: 0x4a3020, sole: 0x2e2218 };

/** How tall the Rocketbox scans stand, crown to sole, in metres (the head joint is at 1.587 m in
 * the men and 1.522 m in the women). Each person is scaled from this to their own stature. */
export const SCAN_STATURE = { m: 1.80, f: 1.71 } as const;

/** Each townsperson's look: which scan, how tall (m), how broad (`build`, a width and depth factor:
 * under 1 the lean labourer, over 1 the comfortable shopkeeper), cheek colour in sRGB, and what
 * they wear. Kerala adults average about 1.65 m (men, sd ~6 cm) and 1.52 m (women, sd ~5 cm)
 * (NFHS / ICMR-NIN anthropometry); the elderly a few cm less. Several share a scan (see AVATARS),
 * so those differ in height, build, complexion, grey hair and dress to read as other people. */
export const outfits: { name: keyof typeof AVATARS; stature: number; build?: number; skin: number; outfit: Outfit }[] = [
  // Devotees: bare-chested in a kasavu mundu, a thorthu over the shoulder, barefoot
  { name: 'dev_m11', stature: 1.61, skin: 0x825035, outfit: { silver: true, top: { kind: 'bare', color: 0 }, skirt: { kind: 'mundu', color: KASAVU, border: GOLD }, thorthu: 0xe9e2cf, barefoot: true } },
  { name: 'lamp_m08', stature: 1.68, build: 0.95, skin: 0x5e3a28, outfit: { top: { kind: 'bare', color: 0 }, skirt: { kind: 'mundu', color: WHITE, border: GOLD }, thorthu: 0xd9cfb4, barefoot: true } },
  // The tea shop
  { name: 'tea_m15', stature: 1.70, skin: 0x976441, outfit: { top: { kind: 'half', color: 0xd8d2c0, check: 0x9a8a6a }, skirt: { kind: 'lungi', color: 0x2a3e6a, check: 0x6a8ab0, folded: true }, slippers: HAWAI, carry: { kind: 'glass', side: 'R' } } },
  { name: 'home_m12', stature: 1.58, build: 0.96, skin: 0x633d2c, outfit: { silver: true, top: { kind: 'banian', color: 0xe2d9bc }, skirt: { kind: 'mundu', color: WHITE, border: 0x9a8a5a }, thorthu: 0xe9e2cf, barefoot: true } },
  { name: 'tea_m09', stature: 1.64, build: 1.07, skin: 0x8e5c40, outfit: { top: { kind: 'half', color: 0xa9c4dc }, skirt: { kind: 'mundu', color: 0xcfa585, border: 0x753b33, folded: true } } },
  { name: 'tea_m01', stature: 1.66, build: 0.97, skin: 0x89553c, outfit: { top: { kind: 'half', color: 0xc9a77a, check: 0x7a5a3a }, skirt: { kind: 'lungi', color: 0x2f5a3a, check: 0x88a070 }, slippers: { strap: 0x2a2a28, sole: 0x8a8a84 } } },
  { name: 'tea_m17', stature: 1.72, build: 1.04, skin: 0x986648, outfit: { top: { kind: 'shirt', color: 0xeeeeea }, skirt: { kind: 'mundu', color: WHITE, border: GOLD }, slippers: LEATHER } },
  // Walking home
  { name: 'lane_m01', stature: 1.63, build: 0.95, skin: 0x744730, outfit: { top: { kind: 'half', color: 0x5a6a4a }, skirt: { kind: 'lungi', color: 0x4a2a3a, check: 0x9a6a5a, folded: true }, slippers: HAWAI, carry: { kind: 'torch', side: 'R' } } },
  // A bus conductor off his last trip, still in the khaki uniform shirt, his cash bag on his arm
  { name: 'road_m08', stature: 1.67, build: 1.03, skin: 0x80523a, outfit: { top: { kind: 'shirt', color: 0x9c8a5e }, skirt: { kind: 'mundu', color: WHITE, border: 0x9a8a5a }, slippers: LEATHER, carry: { kind: 'bag', side: 'L', color: 0x3a2a20 } } },
  // At the mosque: white, with a crochet thoppi
  { name: 'mosque_m15', stature: 1.60, build: 1.05, skin: 0xa26e4e, outfit: { silver: true, top: { kind: 'shirt', color: 0xf2f0ea }, skirt: { kind: 'mundu', color: WHITE }, cap: true, slippers: LEATHER } },
  { name: 'mosque_m11', stature: 1.69, build: 0.98, skin: 0x936146, outfit: { top: { kind: 'shirt', color: 0xe6e8ea }, skirt: { kind: 'lungi', color: 0x6a2a2a, check: 0x3a2a4a, folded: true }, cap: true, slippers: { strap: 0x2a2a28, sole: 0x2a2a28 } } },
  // At his gate, in a half-sleeve shirt and lungi
  { name: 'home_m09', stature: 1.62, skin: 0x6e4632, outfit: { silver: true, top: { kind: 'half', color: 0x8aa0b0 }, skirt: { kind: 'lungi', color: 0x3a4a7a, check: 0xa0a8c0 }, slippers: HAWAI, carry: { kind: 'umbrella', side: 'R' } } },
  // Women at the temple: the cream and gold set-sari, jasmine in the hair
  { name: 'dev_f15', stature: 1.54, build: 1.04, skin: 0x996447, outfit: { top: { kind: 'blouse', color: 0x2f6a3a }, skirt: { kind: 'set-mundu', color: KASAVU, border: GOLD }, pallu: { color: KASAVU, border: GOLD }, jasmine: true, barefoot: true, carry: { kind: 'basket', side: 'L' } } },
  { name: 'dev_f06', stature: 1.50, build: 0.97, skin: 0xa47152, outfit: { top: { kind: 'blouse', color: 0x7a1f2a }, skirt: { kind: 'set-mundu', color: KASAVU, border: GOLD }, pallu: { color: KASAVU, border: GOLD }, jasmine: true, barefoot: true } },
  { name: 'gate_f02', stature: 1.57, skin: 0x9c684b, outfit: { top: { kind: 'blouse', color: 0xa02a2a }, skirt: { kind: 'sari', color: KASAVU, border: 0xa02a2a }, pallu: { color: KASAVU, border: 0xa02a2a }, jasmine: true, slippers: { strap: 0x8a2a2a, sole: 0xcfc6b4 }, carry: { kind: 'basket', side: 'L' } } },
  { name: 'road_f11', stature: 1.52, build: 1.06, skin: 0x955f40, outfit: { fabric: 'synthetic', top: { kind: 'blouse', color: 0x2a3f8a }, skirt: { kind: 'sari', color: 0x2a3a7a, border: GOLD }, pallu: { color: 0x2a3a7a, border: GOLD }, slippers: { strap: 0x5a3a26, sole: 0x3a2a1e }, carry: { kind: 'tiffin', side: 'L' } } },
  { name: 'sweep_f06', stature: 1.47, build: 0.95, skin: 0x6c4530, outfit: { top: { kind: 'half', color: 0x97513d }, skirt: { kind: 'kurta', color: 0x97513d, folded: true, border: 0xe1aa71 }, leggings: 0x3a2a2a, slippers: HAWAI, carry: { kind: 'broom', side: 'R' } } },
  // At home, lighting the tulsi lamp: one in her nightie, the thorthu towel over her shoulder; one with her head covered
  { name: 'home_f06', stature: 1.55, build: 1.08, skin: 0x9a674b, outfit: { fabric: 'synthetic', top: { kind: 'nightie', color: 0x7a2e4a, floral: 0xd8b060 }, skirt: { kind: 'nightie', color: 0x7a2e4a }, thorthu: 0xe2d8c0, barefoot: true } },
  { name: 'home_f11', stature: 1.51, build: 0.98, skin: 0x885940, outfit: { top: { kind: 'half', color: 0x466c70 }, skirt: { kind: 'kurta', color: 0x466c70, border: 0xcf9965, folded: true }, leggings: 0xd8cdb4, scarf: true, slippers: { strap: 0xb0607a, sole: 0xd8cfc0 } } },
];

/** The scale that brings a person's scan to their stature, and their build across and front to back. */
export function bodyScale(name: keyof typeof AVATARS, sex: 'm' | 'f'): [number, number, number] {
  const o = outfits.find((x) => x.name === name);

  if (!o) return [1, 1, 1];
  const s = o.stature / SCAN_STATURE[sex];
  const b = o.build ?? 1;

  return [s * b, s, s * b];
}
