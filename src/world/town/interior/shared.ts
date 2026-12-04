// The interior kit's shared parts: the options every builder reads, its materials and palettes,
// and the shapes several builders draw (discs, panels, frames, the gods in them).

import { type Builder, hex, mapV3, type Mat, P, type V3 } from '../../../render/geo.ts';
import { M } from '../../../content/world.ts';

/** Options a builder reads, as the inventories in src/content/interiors.ts pass them. */
export type Opts = Readonly<Record<string, number | boolean | undefined>>;

export type PropFn = (b: Builder, r: () => number, at: V3, yaw: number, opts?: Opts) => void;

export const flag = (o: Opts, k: string, dflt = false) => {
  const v = o[k];

  return v === true || v === false ? v : dflt;
};

export const num = (o: Opts, k: string, dflt: number) => {
  const v = o[k];

  return v === undefined || v === true || v === false ? dflt : v;
};

export const pick = <T>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length) % xs.length]!;
export const TAU = Math.PI * 2;

export const plain = (h: number, rough = 0.6, metallic = 0): Mat => ({ color: hex(h), roughness: rough, metallic, pattern: P.PLAIN });
export const paint = (h: number): Mat => ({ color: hex(h), roughness: 0.6, pattern: P.PAINT });
const wood = (h: number): Mat => ({ color: hex(h), roughness: 0.6, pattern: P.WOOD });
export const cloth = (h: number): Mat => ({ color: hex(h), roughness: 0.9, pattern: P.CLOTH, doubleSided: true });
export const glow = (pattern: number, emission: V3): Mat => ({ color: [0, 0, 0], roughness: 1, emission, pattern });

/** A colour gone a little darker or greyer with years of use, per piece (per-vertex colour, no new mesh). */
export const aged = (m: Mat, r: () => number, by = 1): Mat => {
  const dark = 1 - r() * 0.18 * by;
  const fade = r() * 0.25 * by;
  const g = (m.color[0] + m.color[1] + m.color[2]) / 3;

  return { ...m, color: mapV3(m.color, (v) => (v * (1 - fade) + g * fade) * dark) };
};

export const K = {
  teak: M.teak,
  /** Rosewood and old jackwood furniture, oiled dark. */
  rosewood: wood(0x4a2a1c),
  jack: wood(0x7a4a22),
  plank: wood(0x6a5038),
  steel: M.steel,
  brass: M.brass,
  bronze: M.bronze,
  copper: M.copper,
  aluminium: { color: hex(0xb4b4b0), roughness: 0.4, metallic: 1, pattern: P.STEEL },
  // Bright metals on the town's steel texture, so they join its mesh instead of making their own
  chrome: { color: hex(0xc8c8c8), roughness: 0.2, metallic: 1, pattern: P.STEEL },
  mirror: { color: hex(0xb8bcc0), roughness: 0.04, metallic: 1, pattern: P.STEEL },
  glass: plain(0x9aa4a4, 0.06),
  granite: M.granite,
  blackGranite: { color: hex(0x24221f), roughness: 0.3, pattern: P.GRANITE },
  laterite: M.laterite,
  clay: plain(0x8e4a2c, 0.9),
  /** The clay-plastered hearth, gone brown-black with smoke. */
  hearth: plain(0x4a3a2e, 0.95),
  soot: plain(0x1c1916, 0.95),
  ash: plain(0x7a7670, 0.95),
  iron: { color: hex(0x2a2826), roughness: 0.6, metallic: 0.7, pattern: P.STEEL },
  rust: { color: hex(0x5a3a28), roughness: 0.7, metallic: 0.4, pattern: P.TIN },
  black: plain(0x1a1a1a, 0.5),
  bakelite: plain(0x1e1a16, 0.35),
  white: plain(0xe0dcd0, 0.4),
  ivoryPlastic: plain(0xd8d0b8, 0.4),
  dark: M.dark,
  rope: plain(0x8a6a44, 0.95),
  coir: { color: hex(0x7a5a38), roughness: 0.95, pattern: P.CLOTH },
  jute: { color: hex(0x9a8058), roughness: 0.95, pattern: P.CLOTH },
  straw: { color: hex(0xb49a62), roughness: 0.9, pattern: P.CLOTH, doubleSided: true },
  paper: plain(0xd8d2c0, 0.9),
  print: plain(0x3a3836, 0.9),
  gilt: M.gold,
  husk: { color: hex(0x5a3a22), roughness: 0.95, pattern: P.CLOTH },
  shell: plain(0x4a3020, 0.7),
  kernel: plain(0xe8e4d8, 0.6),
  firewood: wood(0x5a4430),
  jasmine: plain(0xece8dc, 0.8),
  marigold: plain(0xe08a1a, 0.8),
  flame: M.flame,
  tube: glow(P.TUBE, [5.5, 7, 7.5]),
  deadTube: plain(0xc8c8c0, 0.3),
  bulb: glow(P.BULB, [12, 7, 2.6]),
  // Glows the town already draws (one mesh per glow), the nearest in colour
  zeroBulb: glow(P.TUBE, [0.672, 0.882, 0.924]),
  redLamp: glow(P.BULB, [8, 0.6, 0.3]),
  tv: glow(P.TV, [0.3, 0.36, 0.45]),
  tvOff: plain(0x2a3030, 0.15),
  ember: glow(P.BULB, [2.2, 1.25, 0.5]),
} satisfies Record<string, Mat>;

export const SHEETS = [0x8a2a4a, 0x2a5a8a, 0xd8c8a0, 0x3a7a5a, 0xc8783a, 0x6a3a7a, 0xb8b0a0].map(cloth);
export const PILLOWS = [0xd8d2c4, 0xc8b8a0, 0xa8c0d0, 0xe0c0c0].map(cloth);
export const CUSHIONS = [0x7a2a24, 0x3a4a6a, 0x8a6a3a, 0x4a5a3a, 0x6a3a4a].map(cloth);
export const REXINE = [0x5a1e1a, 0x3a2418, 0x1e1c1a, 0x6a4a2a, 0x2a2a3a].map((h) => plain(h, 0.35));

/** Godrej Storwel greys, ivory and maroon, and the local copies in the same paints. */
export const ALMIRAH = [0x6e786c, 0xc8c0a8, 0x6a2c2a, 0x5a6670, 0x7a7a70].map(paint);
export const TRUNK = [0x1e2a22, 0x4a1e1e, 0x2a3a5a, 0x3a3a36].map(paint);
export const PLASTIC = [0x2a5ab0, 0xc82a2a, 0x2a8a4a, 0xe0c030, 0xd8d8d0, 0x6a3a8a].map((h) => plain(h, 0.4));
export const CLOTHES = [0xe8e2d4, 0xd8d0bc, 0x2a4a8a, 0x8a2a2a, 0x3a6a4a, 0xd88aa0, 0xc89a4a, 0x5a5a5a, 0x7a9ac0].map(cloth);
export const FAN = [0x5a3a2a, 0xe0dcd0, 0xc8bca0, 0x3a3a3a].map((h) => plain(h, 0.45));
export const VESSEL = [K.steel, K.aluminium, K.aluminium, K.steel];

// ---------------------------------------------------------------- shared shapes

/**
 * A round face (a clock, a plate on edge, a wheel) facing +z: a tri fan at depth z with a rim
 * back to z - depth, centred at (x, y). Lathes only spin about y, so faces need their own.
 */
export function faceDisc(b: Builder, mat: Mat, c: V3, rad: number, depth: number, sides = 14) {
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * TAU;
    const a1 = ((i + 1) / sides) * TAU;
    const p0: V3 = [c[0] + Math.sin(a0) * rad, c[1] + Math.cos(a0) * rad, c[2]];
    const p1: V3 = [c[0] + Math.sin(a1) * rad, c[1] + Math.cos(a1) * rad, c[2]];
    b.tri(mat, c, p0, p1, [0, 0, 1]);

    if (depth > 0) b.quad(mat, p0, p1, [p1[0], p1[1], c[2] - depth], [p0[0], p0[1], c[2] - depth], [Math.sin((a0 + a1) / 2), Math.cos((a0 + a1) / 2), 0]);
  }
}

/** A tilt for something hung forward from a nail or leaned back on a shelf: z at its top, and z out per metre down. */
export interface Tilt {
  top: number;
  z: number;
  k: number;
}

/** A flat panel in a tilted plane, centred at (x, y), half sizes hw, hh, `lift` proud of the plane. */
export function panel(b: Builder, mat: Mat, t: Tilt, x: number, y: number, hw: number, hh: number, lift = 0) {
  const z = (yy: number) => t.z + (t.top - yy) * t.k + lift;
  b.quad(mat, [x - hw, y - hh, z(y - hh)], [x + hw, y - hh, z(y - hh)], [x + hw, y + hh, z(y + hh)], [x - hw, y + hh, z(y + hh)], [0, t.k, 1]);
}

/** A picture's figures: [x, y, half w, half h] as fractions of the print's half sizes, and a colour. */
export type Fig = [number, number, number, number, Mat];

/**
 * A framed print or photo: a frame `border` wide round a ground, figures blocked on it in their
 * colours (from 2 m a Sivakasi print reads as its masses of colour), the frame's edge showing
 * below. Centred at (x, y) in the tilt's plane, `w` by `h`.
 */
export function framed(b: Builder, t: Tilt, x: number, y: number, w: number, h: number, frame: Mat, ground: Mat, figs: Fig[], border = 0.02) {
  const hw = w / 2;
  const hh = h / 2;
  panel(b, frame, t, x, y, hw + border, hh + border, 0);
  panel(b, ground, t, x, y, hw, hh, 0.002);

  for (const [fx, fy, fw, fh, m] of figs) panel(b, m, t, x + fx * hw, y + fy * hh, fw * hw, fh * hh, 0.004);
  // The frame's thickness, along the edge that stands out from the wall: the bottom of one
  // leaned back on a shelf, the top of one hung forward from its nail
  const hung = t.k < 0;
  const yb = hung ? y + hh + border : y - hh - border;
  const zb = t.z + (t.top - yb) * t.k;
  b.quad(frame, [x - hw - border, yb, zb], [x + hw + border, yb, zb], [x + hw + border, yb, zb - 0.015], [x - hw - border, yb, zb - 0.015], [0, hung ? 1 : -1, 0]);
}

export const skin = (r: () => number) => plain(pick(r, [0x8a5a3a, 0x6a4430, 0xa06a48, 0x5a3a2a]), 0.7);

/** Framed god pictures as the Sivakasi presses print them, by their masses of colour. */
export const GODS: (() => [Mat, Fig[]])[] = [
  // Guruvayurappan: the blue child Krishna, four-armed, crowned, garlanded, on a red ground
  () => [plain(0x8a1a12), [[0, 0.62, 0.22, 0.14, K.gilt], [0, 0.05, 0.3, 0.46, plain(0x2a4aa8)], [-0.42, 0.1, 0.1, 0.3, plain(0x2a4aa8)], [0.42, 0.1, 0.1, 0.3, plain(0x2a4aa8)], [0, -0.18, 0.5, 0.08, K.marigold], [0, -0.72, 0.42, 0.2, plain(0xd8a828)]]],
  // Ayyappan seated on his rock in the forest, the band round his knees
  () => [plain(0x2a5a3a), [[0, 0.52, 0.16, 0.13, K.gilt], [0, 0.12, 0.24, 0.32, plain(0x4a5a8a)], [0, -0.32, 0.5, 0.14, plain(0xd86a1a)], [0, -0.75, 0.62, 0.18, plain(0x7a7a70)]]],
  // Lakshmi on her lotus, gold coins falling, the elephants either side
  () => [plain(0xb82a3a), [[0, 0.56, 0.16, 0.12, K.gilt], [0, 0.02, 0.3, 0.46, plain(0x2a8a4a)], [0, -0.72, 0.56, 0.18, plain(0xe07a9a)], [-0.76, -0.1, 0.2, 0.26, plain(0x9a9a9a)], [0.76, -0.1, 0.2, 0.26, plain(0x9a9a9a)]]],
  // Ganapathi, orange on yellow, a red cloth
  () => [plain(0xe0a030), [[0, 0.62, 0.16, 0.12, K.gilt], [0, 0.08, 0.36, 0.42, plain(0xd8785a)], [0, -0.6, 0.5, 0.16, plain(0xb8202a)]]],
  // Saraswathi in white with her veena, on a blue ground
  () => [plain(0x3a6aa8), [[0, 0.58, 0.15, 0.12, K.gilt], [0, 0.02, 0.28, 0.48, plain(0xe8e4dc)], [0.2, 0.0, 0.5, 0.05, plain(0x7a4a2a)], [0, -0.74, 0.5, 0.16, plain(0xe8a0b8)]]],
];

/** Wooden frames and the gilt plastic ones from the festival stalls. */
export const FRAMES = [K.rosewood, K.teak, K.gilt, plain(0x2a2420, 0.4), plain(0x8a1a1a, 0.4)];
