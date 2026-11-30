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
  /** Something carried in one hand. */
  carry?: { kind: 'umbrella' | 'bag' | 'tiffin' | 'basket' | 'torch' | 'glass' | 'broom'; side: 'L' | 'R'; color?: number };
}

const KASAVU = 0xeee3c8;
const GOLD = 0xc9993f;
const WHITE = 0xf0ede4;

/** Each townsperson's look: which scan, cheek colour in sRGB, and what they wear. */
export const outfits: { name: keyof typeof AVATARS; skin: number; outfit: Outfit }[] = [
  // Devotees: bare-chested in a kasavu mundu, a thorthu over the shoulder, barefoot
  { name: 'dev_m11', skin: 0x825035, outfit: { top: { kind: 'bare', color: 0 }, skirt: { kind: 'mundu', color: KASAVU, border: GOLD }, thorthu: 0xe9e2cf, barefoot: true } },
  { name: 'lamp_m08', skin: 0x75472f, outfit: { top: { kind: 'bare', color: 0 }, skirt: { kind: 'mundu', color: WHITE, border: GOLD }, thorthu: 0xd9cfb4, barefoot: true } },
  // The tea shop
  { name: 'tea_m15', skin: 0x976441, outfit: { top: { kind: 'half', color: 0xd8d2c0, check: 0x9a8a6a }, skirt: { kind: 'lungi', color: 0x2a3e6a, check: 0x6a8ab0, folded: true }, carry: { kind: 'glass', side: 'R' } } },
  { name: 'home_m12', skin: 0x633d2c, outfit: { silver: true, top: { kind: 'banian', color: 0xe2d9bc }, skirt: { kind: 'mundu', color: WHITE, border: 0x9a8a5a }, thorthu: 0xe9e2cf, barefoot: true } },
  { name: 'tea_m09', skin: 0x704631, outfit: { top: { kind: 'half', color: 0xa9c4dc }, skirt: { kind: 'mundu', color: 0xcfa585, border: 0x753b33, folded: true } } },
  { name: 'tea_m01', skin: 0x89553c, outfit: { top: { kind: 'half', color: 0xc9a77a, check: 0x7a5a3a }, skirt: { kind: 'lungi', color: 0x2f5a3a, check: 0x88a070 } } },
  { name: 'tea_m17', skin: 0x986648, outfit: { top: { kind: 'shirt', color: 0xeeeeea }, skirt: { kind: 'mundu', color: WHITE, border: GOLD } } },
  // Walking home
  { name: 'lane_m01', skin: 0x744730, outfit: { top: { kind: 'half', color: 0x5a6a4a }, skirt: { kind: 'lungi', color: 0x4a2a3a, check: 0x9a6a5a, folded: true }, carry: { kind: 'torch', side: 'R' } } },
  { name: 'road_m08', skin: 0x80523a, outfit: { top: { kind: 'shirt', color: 0x7a3038 }, skirt: { kind: 'mundu', color: WHITE, border: 0x9a8a5a }, carry: { kind: 'bag', side: 'L', color: 0x2a6ab0 } } },
  // At the mosque: white, with a crochet thoppi
  { name: 'mosque_m15', skin: 0x8a5a41, outfit: { top: { kind: 'shirt', color: 0xf2f0ea }, skirt: { kind: 'mundu', color: WHITE }, cap: true } },
  { name: 'mosque_m11', skin: 0x936146, outfit: { top: { kind: 'shirt', color: 0xe6e8ea }, skirt: { kind: 'lungi', color: 0x6a2a2a, check: 0x3a2a4a, folded: true }, cap: true } },
  // At his gate, in a half-sleeve shirt and lungi
  { name: 'home_m09', skin: 0x754b36, outfit: { top: { kind: 'half', color: 0x8aa0b0 }, skirt: { kind: 'lungi', color: 0x3a4a7a, check: 0xa0a8c0 }, carry: { kind: 'umbrella', side: 'R' } } },
  // Women at the temple: the cream and gold set-sari, jasmine in the hair
  { name: 'dev_f15', skin: 0x996447, outfit: { top: { kind: 'blouse', color: 0x2f6a3a }, skirt: { kind: 'set-mundu', color: KASAVU, border: GOLD }, pallu: { color: KASAVU, border: GOLD }, jasmine: true, barefoot: true, carry: { kind: 'basket', side: 'L' } } },
  { name: 'dev_f06', skin: 0x84533b, outfit: { top: { kind: 'blouse', color: 0x7a1f2a }, skirt: { kind: 'set-mundu', color: KASAVU, border: GOLD }, pallu: { color: KASAVU, border: GOLD }, jasmine: true, barefoot: true } },
  { name: 'gate_f02', skin: 0x9c684b, outfit: { top: { kind: 'blouse', color: 0xa02a2a }, skirt: { kind: 'sari', color: KASAVU, border: 0xa02a2a }, pallu: { color: KASAVU, border: 0xa02a2a }, jasmine: true, carry: { kind: 'basket', side: 'L' } } },
  { name: 'road_f11', skin: 0x955f40, outfit: { fabric: 'synthetic', top: { kind: 'blouse', color: 0x2a3f8a }, skirt: { kind: 'sari', color: 0x2a3a7a, border: GOLD }, pallu: { color: 0x2a3a7a, border: GOLD }, carry: { kind: 'tiffin', side: 'L' } } },
  { name: 'sweep_f06', skin: 0x86583f, outfit: { top: { kind: 'half', color: 0x97513d }, skirt: { kind: 'kurta', color: 0x97513d, folded: true, border: 0xe1aa71 }, carry: { kind: 'broom', side: 'R' } } },
  // At home, lighting the tulsi lamp in a nightie, one with her head covered
  { name: 'home_f06', skin: 0x9a674b, outfit: { fabric: 'synthetic', top: { kind: 'nightie', color: 0x7a2e4a, floral: 0xd8b060 }, skirt: { kind: 'nightie', color: 0x7a2e4a }, barefoot: true } },
  { name: 'home_f11', skin: 0x885940, outfit: { top: { kind: 'half', color: 0x466c70 }, skirt: { kind: 'kurta', color: 0x466c70, border: 0xcf9965, folded: true }, scarf: true } },
];
