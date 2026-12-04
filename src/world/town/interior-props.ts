// The furnishing kit for the insides of the town's houses (docs/research/kerala-house-interiors.md,
// src/content/interiors.ts): one builder per thing a Palakkad village house had around 2005, at
// its real size in metres, low in polygons but shaped and worn so it holds up at 2 m under a tube
// light. Built at bake time into the houses' own builders; every variation (colours, wear, what
// is left on top) comes from the plot's seeded dice `r`, never at play.
//
// Every builder is `(b, r, at, yaw, opts)` and draws in its own frame at `at` turned by `yaw`:
// the back (the side that goes to a wall) toward -z, the front +z, y up from where it is mounted
// (`PROP_MOUNT`: the floor, the foot of a wall with the wall at z = 0, a ceiling point with the
// thing hanging below, or a table top). Big furniture is solid; small things are built `open`,
// for the walker to step over or ignore. `INTERIOR_KIT` lists each with its footprint.

import { hex, mapV3, P, type Builder, type Mat, type V3 } from '../../render/geo.ts';
import type { Lamp } from '../../render/flicker.ts';
import { M } from '../../content/world.ts';
import { INTERIOR_LIGHTS, ROOM_DRESS, type InteriorProp, type LightId, type Place, type RoomKind } from '../../content/interiors.ts';
import type { Faith, HouseKind } from './town.ts';
import { newspaper, schoolBag, slipperPairs, teaGlass, towelOver, umbrella } from './clutter.ts';

/** Options a builder reads, as the inventories in src/content/interiors.ts pass them. */
export type Opts = Readonly<Record<string, number | boolean | undefined>>;

export type PropFn = (b: Builder, r: () => number, at: V3, yaw: number, opts?: Opts) => void;

const flag = (o: Opts, k: string, dflt = false) => {
  const v = o[k];

  return v === true || v === false ? v : dflt;
};

const num = (o: Opts, k: string, dflt: number) => {
  const v = o[k];

  return v === undefined || v === true || v === false ? dflt : v;
};

const pick = <T>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length) % xs.length]!;
const TAU = Math.PI * 2;

const plain = (h: number, rough = 0.6, metallic = 0): Mat => ({ color: hex(h), roughness: rough, metallic, pattern: P.PLAIN });
const paint = (h: number): Mat => ({ color: hex(h), roughness: 0.6, pattern: P.PAINT });
const wood = (h: number): Mat => ({ color: hex(h), roughness: 0.6, pattern: P.WOOD });
const cloth = (h: number): Mat => ({ color: hex(h), roughness: 0.9, pattern: P.CLOTH, doubleSided: true });
const glow = (pattern: number, emission: V3): Mat => ({ color: [0, 0, 0], roughness: 1, emission, pattern });

/** A colour gone a little darker or greyer with years of use, per piece (per-vertex colour, no new mesh). */
const aged = (m: Mat, r: () => number, by = 1): Mat => {
  const dark = 1 - r() * 0.18 * by;
  const fade = r() * 0.25 * by;
  const g = (m.color[0] + m.color[1] + m.color[2]) / 3;

  return { ...m, color: mapV3(m.color, (v) => (v * (1 - fade) + g * fade) * dark) };
};

const K = {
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

const SHEETS = [0x8a2a4a, 0x2a5a8a, 0xd8c8a0, 0x3a7a5a, 0xc8783a, 0x6a3a7a, 0xb8b0a0].map(cloth);
const PILLOWS = [0xd8d2c4, 0xc8b8a0, 0xa8c0d0, 0xe0c0c0].map(cloth);
const CUSHIONS = [0x7a2a24, 0x3a4a6a, 0x8a6a3a, 0x4a5a3a, 0x6a3a4a].map(cloth);
const REXINE = [0x5a1e1a, 0x3a2418, 0x1e1c1a, 0x6a4a2a, 0x2a2a3a].map((h) => plain(h, 0.35));

/** Godrej Storwel greys, ivory and maroon, and the local copies in the same paints. */
const ALMIRAH = [0x6e786c, 0xc8c0a8, 0x6a2c2a, 0x5a6670, 0x7a7a70].map(paint);
const TRUNK = [0x1e2a22, 0x4a1e1e, 0x2a3a5a, 0x3a3a36].map(paint);
const PLASTIC = [0x2a5ab0, 0xc82a2a, 0x2a8a4a, 0xe0c030, 0xd8d8d0, 0x6a3a8a].map((h) => plain(h, 0.4));
const CLOTHES = [0xe8e2d4, 0xd8d0bc, 0x2a4a8a, 0x8a2a2a, 0x3a6a4a, 0xd88aa0, 0xc89a4a, 0x5a5a5a, 0x7a9ac0].map(cloth);
const FAN = [0x5a3a2a, 0xe0dcd0, 0xc8bca0, 0x3a3a3a].map((h) => plain(h, 0.45));
const VESSEL = [K.steel, K.aluminium, K.aluminium, K.steel];

// ---------------------------------------------------------------- shared shapes

/**
 * A round face (a clock, a plate on edge, a wheel) facing +z: a tri fan at depth z with a rim
 * back to z - depth, centred at (x, y). Lathes only spin about y, so faces need their own.
 */
function faceDisc(b: Builder, mat: Mat, c: V3, rad: number, depth: number, sides = 14) {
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
interface Tilt {
  top: number;
  z: number;
  k: number;
}

/** A flat panel in a tilted plane, centred at (x, y), half sizes hw, hh, `lift` proud of the plane. */
function panel(b: Builder, mat: Mat, t: Tilt, x: number, y: number, hw: number, hh: number, lift = 0) {
  const z = (yy: number) => t.z + (t.top - yy) * t.k + lift;
  b.quad(mat, [x - hw, y - hh, z(y - hh)], [x + hw, y - hh, z(y - hh)], [x + hw, y + hh, z(y + hh)], [x - hw, y + hh, z(y + hh)], [0, t.k, 1]);
}

/** A picture's figures: [x, y, half w, half h] as fractions of the print's half sizes, and a colour. */
type Fig = [number, number, number, number, Mat];

/**
 * A framed print or photo: a frame `border` wide round a ground, figures blocked on it in their
 * colours (from 2 m a Sivakasi print reads as its masses of colour), the frame's edge showing
 * below. Centred at (x, y) in the tilt's plane, `w` by `h`.
 */
function framed(b: Builder, t: Tilt, x: number, y: number, w: number, h: number, frame: Mat, ground: Mat, figs: Fig[], border = 0.02) {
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

const skin = (r: () => number) => plain(pick(r, [0x8a5a3a, 0x6a4430, 0xa06a48, 0x5a3a2a]), 0.7);

/** Framed god pictures as the Sivakasi presses print them, by their masses of colour. */
const GODS: (() => [Mat, Fig[]])[] = [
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
const FRAMES = [K.rosewood, K.teak, K.gilt, plain(0x2a2420, 0.4), plain(0x8a1a1a, 0.4)];

// ---------------------------------------------------------------- furniture

/**
 * A kattil: a teak cot 1.9 x 0.9 m (`wide`, 1.35 m for a couple), the frame 0.45 m to the top of
 * the mattress, turned legs, a low headboard at -x and a lower one at the foot, a cotton or coir
 * mattress under a printed sheet, a pillow, sometimes a folded sheet at the foot, and (`net`) the
 * mosquito net knotted up over it from its string, as it hangs till bedtime.
 */
export function cot(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const L = 1.9;
  const W = flag(o, 'wide') ? 1.35 : 0.9;
  const frame = aged(pick(r, [K.teak, K.rosewood, K.jack]), r, 0.6);
  const hx = L / 2 - 0.04;
  const hz = W / 2 - 0.04;
  b.with({ at, yaw }, () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const top = sx < 0 ? 0.82 : 0.62;
      b.lathe(frame, [sx * hx, 0, sz * hz], [[0.035, 0], [0.028, 0.06], [0.038, 0.14], [0.03, 0.2], [0.032, top - 0.06], [0.04, top - 0.03], [0, top]], 6);
    }

    for (const sz of [-1, 1]) b.box(frame, [0, 0.31, sz * hz], [hx - 0.03, 0.05, 0.022]);

    for (const sx of [-1, 1]) b.box(frame, [sx * hx, 0.31, 0], [0.022, 0.05, hz - 0.03]);
    // The head and foot boards between the posts
    b.box(frame, [-hx, 0.62, 0], [0.018, 0.13, hz - 0.03]);
    b.box(frame, [hx, 0.5, 0], [0.018, 0.06, hz - 0.03]);
    b.box(K.plank, [0, 0.34, 0], [hx - 0.04, 0.01, hz - 0.03]);
    b.open(() => {
      const sheet = aged(pick(r, SHEETS), r);
      b.box(aged(K.coir, r), [0, 0.38, 0], [hx - 0.04, 0.04, hz - 0.03]);
      // The sheet over it, rucked, a little off square, a hand down the sides
      b.with({ at: [(r() - 0.5) * 0.04, 0, (r() - 0.5) * 0.04], yaw: (r() - 0.5) * 0.03 }, () => b.box(sheet, [0, 0.425, 0], [hx - 0.05, 0.026, hz - 0.035]));
      const pillow = pick(r, PILLOWS);
      b.blob(pillow, [-hx + 0.24, 0.49, (r() - 0.5) * 0.1], [0.18, 0.055, Math.min(0.3, hz - 0.08)], 8, 4);

      if (W > 1) b.blob(pick(r, PILLOWS), [-hx + 0.24, 0.49, hz * 0.5], [0.18, 0.055, 0.24], 8, 4);

      if (r() < 0.5) b.box(pick(r, SHEETS), [hx - 0.3, 0.47, (r() - 0.5) * 0.2], [0.16, 0.022, 0.22]);

      if (flag(o, 'net')) {
        // Knotted up from a string to the rafters or a nail: a bunch of white netting overhead
        const nx = -hx * 0.4;
        b.bar(K.rope, [nx, 1.6, 0], [nx, 1.95, 0], 0.003);
        b.blob(cloth(0xd8d8d0), [nx, 1.48, 0], [0.1, 0.22, 0.1], 7, 4, 0.25);
        b.blob(cloth(0xd8d8d0), [nx, 1.25, 0.02], [0.05, 0.08, 0.05], 6, 3);
      }
    });
  });
}

/**
 * A kayarukattil: the rope cot of a hut, a light frame of round poles 1.85 x 0.8 m strung with
 * coir in a lattice, a rolled mat or a pillow on it.
 */
export function ropeCot(b: Builder, r: () => number, at: V3, yaw: number) {
  const pole = aged(pick(r, [K.firewood, K.jack]), r);
  const hx = 0.9;
  const hz = 0.38;
  b.with({ at, yaw }, () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.tube(pole, [sx * (hx - 0.03), 0, sz * (hz - 0.03)], 0.035, 0.03, 0.42, 6);

    for (const sz of [-1, 1]) b.bar(pole, [-hx, 0.38, sz * hz], [hx, 0.38, sz * hz], 0.03);

    for (const sx of [-1, 1]) b.bar(pole, [sx * hx, 0.38, -hz], [sx * hx, 0.38, hz], 0.028);
    b.block([0, 0.21, 0], [hx, 0.21, hz]);
    b.open(() => {
      // The lattice, sagging a little to the middle
      for (let i = -7; i <= 7; i++) {
        const x = (i / 7) * (hx - 0.13);
        b.sweep(K.rope, [[x - 0.12, 0.38, -hz], [x, 0.35, 0], [x + 0.12, 0.38, hz]], [0.006, 0.006, 0.006], 4);
        b.sweep(K.rope, [[x + 0.12, 0.381, -hz], [x, 0.351, 0], [x - 0.12, 0.381, hz]], [0.006, 0.006, 0.006], 4);
      }

      if (r() < 0.6) b.blob(pick(r, PILLOWS), [-hx + 0.25, 0.42, 0], [0.16, 0.05, 0.25], 8, 4);
      else b.sweep(K.straw, [[-hx + 0.2, 0.42, -0.3], [-hx + 0.2, 0.42, 0.3]], [0.06, 0.06], 8);
    });
  });
}

/**
 * The steel almirah: 0.9 x 0.5 x 1.8 m (some 1.98 m, as the Storwel is), two doors with pressed
 * ribs, a mirror on the left door, the handle-lock on the right, a brand plate, on short feet;
 * on top the suitcase that came back from the Gulf or a carton of old papers.
 */
export function almirah(b: Builder, r: () => number, at: V3, yaw: number) {
  const H = r() < 0.4 ? 1.98 : 1.8;
  const body = aged(pick(r, ALMIRAH), r, 0.7);
  b.with({ at, yaw }, () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(K.iron, [sx * 0.41, 0.025, sz * 0.21], [0.03, 0.025, 0.03]);
    b.box(body, [0, 0.05 + H / 2, 0], [0.45, H / 2, 0.25]);
    b.box(body, [0, 0.05 + H - 0.02, 0.005], [0.455, 0.02, 0.255]);
    b.open(() => {
      // The gap between the doors and the ribs pressed into them
      b.box(K.dark, [0, 0.05 + H / 2, 0.251], [0.003, H / 2 - 0.03, 0.002]);

      for (const sx of [-1, 1]) for (const y of [0.25, H - 0.2]) b.box(body, [sx * 0.225, y, 0.256], [0.19, 0.012, 0.005]);
      b.box(K.mirror, [-0.225, 0.05 + H * 0.55, 0.258], [0.16, H * 0.3, 0.003]);
      b.box(K.dark, [-0.225, 0.05 + H * 0.55, 0.256], [0.17, H * 0.31, 0.002]);
      b.box(K.chrome, [0.04, 0.05 + H * 0.5, 0.27], [0.012, 0.09, 0.015]);
      b.box(K.bakelite, [0.04, 0.05 + H * 0.5 + 0.12, 0.262], [0.01, 0.012, 0.006]);
      b.box(K.gilt, [0.225, 0.05 + H - 0.12, 0.256], [0.05, 0.012, 0.002]);

      if (r() < 0.55) {
        const s = pick(r, [plain(0x1e2a4a, 0.4), plain(0x5a1e1a, 0.4), plain(0x2a2a2a, 0.4), plain(0x6a5a40, 0.6)]);
        b.with({ at: [(r() - 0.5) * 0.08, 0.05 + H, (r() - 0.5) * 0.04], yaw: (r() - 0.5) * 0.15 }, () => b.box(s, [0, 0.1, 0], [0.33, 0.1, 0.22]));
      } else if (r() < 0.6) b.box(plain(0x9a7a52, 0.9), [0.1, 0.05 + H + 0.13, 0], [0.22, 0.13, 0.18]);
    });
  });
}

/**
 * A petti: a painted tin trunk (or a wooden box) 0.7 x 0.4 x 0.35 m with the lid's rim, carrying
 * handles at the ends and a hasp with a padlock, kept under the cot or in the store.
 */
export function trunk(b: Builder, r: () => number, at: V3, yaw: number) {
  const tin = r() < 0.7;
  const body = aged(tin ? pick(r, TRUNK) : K.teak, r);
  b.with({ at, yaw }, () => {
    b.box(body, [0, 0.16, 0], [0.35, 0.16, 0.2]);
    b.box(body, [0, 0.335, 0], [0.355, 0.03, 0.205]);
    b.open(() => {
      if (tin) for (const x of [-0.25, 0.25]) b.box(aged(body, r, 2), [x, 0.17, 0.202], [0.012, 0.15, 0.003]);
      b.box(K.iron, [0, 0.29, 0.21], [0.025, 0.04, 0.006]);
      b.box(K.brass, [0, 0.24, 0.222], [0.02, 0.025, 0.008]);

      for (const s of [-1, 1]) b.sweep(K.iron, [[s * 0.352, 0.24, -0.06], [s * 0.372, 0.24, -0.04], [s * 0.372, 0.24, 0.04], [s * 0.352, 0.24, 0.06]], [0.006, 0.006, 0.006, 0.006], 4);
    });
  });
}

/** The seat frame of a sofa or chair, seats side by side along x, its back to -z. */
function seatRow(b: Builder, n: number, legs: Mat) {
  const w = n * 0.58 + 0.2;
  const hw = w / 2;

  for (const sx of [-1, 1]) for (const z of [-0.3, 0.3]) b.box(legs, [sx * (hw - 0.04), 0.09, z], [0.025, 0.09, 0.025]);

  return hw;
}

/**
 * A teak sofa as every 1980s front room had: `seats` places (3, or 1 for the chairs of the set),
 * a frame of square teak with slatted back and flat arms, loose cloth-covered foam cushions,
 * now and then a crocheted cloth over the back.
 */
export function teakSofa(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const n = Math.round(num(o, 'seats', 3));
  const frame = aged(pick(r, [K.teak, K.rosewood]), r, 0.5);
  const cushion = aged(pick(r, CUSHIONS), r);
  b.with({ at, yaw }, () => {
    const hw = seatRow(b, n, frame);
    b.box(frame, [0, 0.27, 0], [hw - 0.02, 0.04, 0.34]);

    for (const sx of [-1, 1]) {
      b.box(frame, [sx * (hw - 0.04), 0.4, 0.3], [0.03, 0.22, 0.03]);
      b.box(frame, [sx * (hw - 0.05), 0.63, 0.02], [0.05, 0.02, 0.37]);
      b.box(frame, [sx * (hw - 0.04), 0.5, -0.33], [0.03, 0.36, 0.03]);
    }

    b.box(frame, [0, 0.83, -0.34], [hw - 0.02, 0.035, 0.03]);

    for (let x = -hw + 0.14; x < hw - 0.1; x += 0.13) b.box(frame, [x, 0.6, -0.345], [0.025, 0.2, 0.012]);
    b.open(() => {
      for (let i = 0; i < n; i++) {
        const x = -hw + 0.1 + 0.58 * (i + 0.5) + 0.0;
        const sag = r() * 0.015;
        b.box(cushion, [x, 0.36 - sag, 0.02], [0.275, 0.05, 0.3]);
        b.box(cushion, [x, 0.58, -0.28], [0.27, 0.19, 0.045]);
      }

      if (r() < 0.4) b.box(cloth(0xe8e4d8), [(r() - 0.5) * 0.3, 0.8, -0.32], [0.22, 0.07, 0.05]);
    });
  });
}

/**
 * A rexine sofa, the 1990s kind: boxy foam upholstery in maroon, brown or black leatherette,
 * rolled arms, button-tufted back, `seats` places, a split on one arm with the yellow foam showing.
 */
export function rexineSofa(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const n = Math.round(num(o, 'seats', 3));
  const skin_ = aged(pick(r, REXINE), r, 0.6);
  b.with({ at, yaw }, () => {
    const hw = seatRow(b, n, K.black);
    b.box(skin_, [0, 0.29, 0], [hw - 0.02, 0.11, 0.36]);

    for (const sx of [-1, 1]) {
      b.box(skin_, [sx * (hw - 0.09), 0.48, 0.02], [0.08, 0.2, 0.36]);
      b.sweep(skin_, [[sx * (hw - 0.09), 0.62, -0.3], [sx * (hw - 0.09), 0.62, 0.3]], [0.085, 0.085], 8);
    }

    b.box(skin_, [0, 0.6, -0.31], [hw - 0.02, 0.24, 0.08]);
    b.open(() => {
      for (let i = 0; i < n; i++) {
        const x = -hw + 0.1 + 0.58 * (i + 0.5);
        b.box(skin_, [x, 0.43, 0.03], [0.27, 0.035, 0.31]);
        b.box(K.dark, [x + 0.275, 0.44, 0.03], [0.004, 0.03, 0.3]);

        for (const bx of [-0.12, 0.12]) b.blob(K.black, [x + bx, 0.68, -0.229], [0.01, 0.01, 0.006], 4, 2);
      }

      if (r() < 0.35) {
        const s = r() < 0.5 ? -1 : 1;
        b.box(plain(0xd8b850, 0.95), [s * (hw - 0.09), 0.685, 0.15], [0.05, 0.006, 0.07]);
      }
    });
  });
}

/**
 * A chaarukasera: the easy chair of the veranda, the grandfather's. A teak frame, a canvas sling
 * from the top bar to the seat rail, long flat arms reaching forward to rest the legs on. 0.62 m
 * wide, 1.2 m deep.
 */
export function easyChair(b: Builder, r: () => number, at: V3, yaw: number) {
  const frame = aged(pick(r, [K.teak, K.rosewood]), r, 0.6);
  const canvas = aged(cloth(pick(r, [0xc8b890, 0x8a6a4a, 0x4a6a5a, 0xb8a8a0])), r, 1.4);
  b.with({ at, yaw }, () => {
    for (const sx of [-1, 1]) {
      const x = sx * 0.28;
      b.bar(frame, [x, 0, 0.3], [x, 0.56, 0.3], 0.025);
      b.bar(frame, [x, 0, -0.1], [x, 0.95, -0.58], 0.025);
      b.bar(frame, [x, 0.58, -0.36], [x, 0.58, 0.6], 0.03);
    }

    for (const [y, z] of [[0.95, -0.58], [0.38, 0.3], [0.12, 0.3], [0.12, -0.15]] as const) b.bar(frame, [-0.28, y, z], [0.28, y, z], 0.02);
    // Bars and slings aren't solid by themselves: one box for the walker to bump
    b.block([0, 0.45, 0], [0.3, 0.45, 0.5]);
    b.open(() => b.surface(canvas, 4, 8, (u, v) => {
      const x = (u - 0.5) * 0.5;
      const y = 0.93 + (0.4 - 0.93) * v - Math.sin(v * Math.PI) * 0.2;
      const z = -0.56 + 0.84 * v;

      return [x, y - Math.cos((u - 0.5) * Math.PI) * 0.02, z];
    }));
  });
}

/** A plank bench, 1.5 x 0.3 m, 0.45 m high, on two splayed trestles: a sit-out or a hut's seat. */
export function bench(b: Builder, r: () => number, at: V3, yaw: number) {
  const w = aged(pick(r, [K.jack, K.teak, K.plank]), r);
  b.with({ at, yaw }, () => {
    b.box(w, [0, 0.43, 0], [0.75, 0.025, 0.15]);

    for (const sx of [-1, 1]) {
      b.box(w, [sx * 0.58, 0.21, 0], [0.025, 0.2, 0.13]);
      b.box(w, [sx * 0.58, 0.08, 0], [0.03, 0.025, 0.15]);
    }

    b.box(w, [0, 0.3, 0], [0.56, 0.035, 0.015]);
  });
}

/**
 * A plain wooden chair, 0.44 x 0.46 m, seat at 0.45, back to 0.92 m, three back slats; with
 * `towel`, a thorthu thrown over its back.
 */
export function woodChair(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const w = aged(pick(r, [K.teak, K.rosewood, K.jack]), r, 0.7);
  b.with({ at, yaw }, () => {
    for (const sx of [-1, 1]) {
      b.box(w, [sx * 0.195, 0.22, 0.19], [0.02, 0.22, 0.02]);
      b.box(w, [sx * 0.195, 0.46, -0.2], [0.02, 0.46, 0.02]);
    }

    b.box(w, [0, 0.45, 0], [0.22, 0.018, 0.23]);
    b.box(w, [0, 0.88, -0.2], [0.21, 0.04, 0.015]);

    for (const x of [-0.08, 0, 0.08]) b.box(w, [x, 0.66, -0.2], [0.02, 0.18, 0.008]);

    for (const sx of [-1, 1]) b.box(w, [sx * 0.195, 0.12, 0], [0.012, 0.012, 0.18]);

    if (flag(o, 'towel')) towelOver(b, r, [0, 0.92, -0.2], 0, 0.34);
  });
}

/** A monobloc plastic chair, the same model the verandas use (facing +z as they do there): white gone grey, green or maroon. */
export function plasticChair(b: Builder, r: () => number, at: V3, yaw: number) {
  const tint: V3 = r() < 0.5 ? [0.85, 0.83, 0.78] : r() < 0.5 ? [0.08, 0.2, 0.12] : [0.5, 0.08, 0.06];
  b.with({ at, yaw }, () => b.prop('monobloc', [0, 0, 0], (r() - 0.5) * 0.3, 1, tint));
}

/**
 * The teapoy: a low centre table 0.75 x 0.45 m, 0.42 m high, a glass top on a wooden frame or a
 * plain wooden one, a shelf under it with old magazines, a crocheted cloth in the middle.
 */
export function teapoy(b: Builder, r: () => number, at: V3, yaw: number) {
  const w = aged(pick(r, [K.teak, K.rosewood]), r, 0.6);
  const glassTop = r() < 0.5;
  b.with({ at, yaw }, () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(w, [sx * 0.34, 0.2, sz * 0.19], [0.022, 0.2, 0.022]);
    b.box(w, [0, 0.39, 0], [0.375, 0.02, 0.225]);

    if (glassTop) b.box(K.glass, [0, 0.415, 0], [0.33, 0.005, 0.18]);
    b.box(w, [0, 0.1, 0], [0.33, 0.012, 0.18]);
    b.open(() => {
      if (r() < 0.6) b.box(pick(r, [plain(0xc83a2a), plain(0x2a6aa8), plain(0xe0c040)]), [0.1, 0.12, 0.02], [0.13, 0.008, 0.1]);

      if (r() < 0.6) b.box(cloth(0xece8dc), [0, 0.422, 0], [0.16, 0.002, 0.12]);
    });
  });
}

/**
 * The dining table: 1.2 x 0.75 m, 0.76 m high, an oilcloth over it hanging a hand down the sides,
 * a steel jug of water, a covered plate, the hotcase for chapathis; with `chairs`, up to four
 * wooden chairs pulled in along the long sides at their own angles.
 */
export function diningTable(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const w = aged(pick(r, [K.teak, K.rosewood, K.jack]), r, 0.6);
  const chairs = Math.min(4, Math.round(num(o, 'chairs', 0)));
  b.with({ at, yaw }, () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(w, [sx * 0.55, 0.36, sz * 0.32], [0.025, 0.36, 0.025]);
    b.box(w, [0, 0.68, 0], [0.57, 0.04, 0.34]);
    b.box(w, [0, 0.74, 0], [0.6, 0.015, 0.375]);
    b.open(() => {
      if (r() < 0.8) {
        const oil = aged(cloth(pick(r, [0xc83a3a, 0x3a6ab0, 0xd8c070, 0x4a8a5a, 0xe8e0d0])), r);
        b.box(oil, [0, 0.757, 0], [0.62, 0.002, 0.395]);

        for (const s of [-1, 1]) {
          b.box(oil, [0, 0.7, s * 0.396], [0.62, 0.058, 0.002]);
          b.box(oil, [s * 0.621, 0.7, 0], [0.002, 0.058, 0.395]);
        }
      }

      const top = 0.76;
      b.lathe(K.steel, [0.35, top, -0.15], [[0, 0], [0.06, 0], [0.065, 0.12], [0.05, 0.19], [0.055, 0.2], [0, 0.2]], 12);

      if (r() < 0.6) b.lathe(pick(r, PLASTIC), [-0.3, top, -0.1], [[0, 0], [0.12, 0], [0.13, 0.1], [0.12, 0.12], [0.03, 0.14], [0, 0.15]], 12);

      if (r() < 0.6) {
        b.lathe(K.steel, [0.05, top, 0.15], [[0, 0], [0.13, 0.005], [0.14, 0.02], [0, 0.02]], 14);
        b.lathe(K.steel, [0.05, top + 0.02, 0.15], [[0.13, 0], [0.1, 0.04], [0, 0.05]], 14);
      }
    });

    for (let i = 0; i < chairs; i++) {
      const s = i % 2 === 0 ? 1 : -1;
      const x = i < 2 ? -0.28 : 0.28;
      woodChair(b, r, [x + (r() - 0.5) * 0.08, 0, s * (0.5 + r() * 0.12)], (s > 0 ? Math.PI : 0) + (r() - 0.5) * 0.3);
    }
  });
}

/**
 * A child's study table, 0.9 x 0.5 m: a drawer, a stack of textbooks covered in brown paper, an
 * open notebook, a pen stand, a steel water bottle.
 */
export function studyTable(b: Builder, r: () => number, at: V3, yaw: number) {
  const w = aged(pick(r, [K.teak, K.jack, K.plank]), r);
  b.with({ at, yaw }, () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(w, [sx * 0.42, 0.36, sz * 0.21], [0.022, 0.36, 0.022]);
    b.box(w, [0, 0.735, 0], [0.45, 0.015, 0.25]);
    b.box(w, [0.15, 0.66, 0.0], [0.25, 0.05, 0.22]);
    b.open(() => {
      b.box(K.brass, [0.15, 0.66, 0.224], [0.03, 0.008, 0.006]);
      let y = 0.75;

      for (let i = 0; i < 2 + Math.floor(r() * 4); i++) {
        const t = 0.008 + r() * 0.014;
        b.with({ at: [-0.28, 0, -0.1], yaw: (r() - 0.5) * 0.3 }, () => b.box(pick(r, [plain(0x9a7a52, 0.9), plain(0x2a4a8a), plain(0xc83a2a), plain(0xd8d2c0, 0.9)]), [0, y + t, 0], [0.11, t, 0.14]));
        y += t * 2;
      }

      b.box(K.paper, [0.12, 0.753, 0.08], [0.15, 0.003, 0.1]);
      b.box(K.dark, [0.12, 0.756, 0.08], [0.002, 0.001, 0.1]);
      b.lathe(pick(r, PLASTIC), [0.36, 0.75, -0.15], [[0, 0], [0.035, 0], [0.035, 0.1], [0, 0.1]], 8);

      for (let i = 0; i < 3; i++) b.bar(pick(r, PLASTIC), [0.36 + (i - 1) * 0.012, 0.8, -0.15], [0.36 + (i - 1) * 0.02, 0.92, -0.15 + (i - 1) * 0.01], 0.004);
    });
  });
}

/**
 * A glass-fronted showcase, 1.2 x 0.4 m, 1.7 m high: a closed cupboard below, two glass shelves
 * above (the glass shows as its rims) with what every house kept in one: dolls, sports-day cups,
 * a tea set never used, plastic flowers, a wedding photo, a souvenir from the Gulf.
 */
export function showcase(b: Builder, r: () => number, at: V3, yaw: number) {
  const w = aged(pick(r, [K.teak, K.rosewood, K.jack]), r, 0.5);
  b.with({ at, yaw }, () => {
    b.box(w, [0, 0.42, 0], [0.6, 0.42, 0.2]);
    b.box(w, [0, 1.25, -0.19], [0.6, 0.41, 0.01]);

    for (const sx of [-1, 1]) b.box(w, [sx * 0.59, 1.25, 0], [0.012, 0.41, 0.2]);
    b.box(w, [0, 1.68, 0], [0.61, 0.02, 0.205]);
    b.open(() => {
      for (const sx of [-1, 1]) {
        b.box(K.dark, [sx * 0.3, 0.42, 0.201], [0.28, 0.37, 0.002]);
        b.box(K.brass, [sx * 0.03, 0.5, 0.21], [0.006, 0.03, 0.008]);
      }

      for (const y of [1.12, 1.4]) b.box(K.glass, [0, y, 0], [0.58, 0.004, 0.18]);

      for (const y of [0.86, 1.66]) b.box(K.chrome, [0, y, 0.19], [0.58, 0.006, 0.006]);
      b.box(K.chrome, [0, 1.26, 0.19], [0.006, 0.4, 0.004]);

      // What stands on each shelf, left to right
      for (const y of [0.84, 1.124, 1.404]) {
        let x = -0.52 + r() * 0.05;

        while (x < 0.36) {
          const k = r();
          const z = -0.06 + r() * 0.1;

          if (k < 0.25) {
            // A doll: a frock, a head
            const fr = pick(r, PLASTIC);
            b.lathe(fr, [x, y, z], [[0, 0], [0.04, 0], [0.025, 0.08], [0.015, 0.1], [0, 0.1]], 6);
            b.blob(skin(r), [x, y + 0.12, z], [0.022, 0.025, 0.022], 6, 4);
            x += 0.1;
          } else if (k < 0.45) {
            // A sports-day cup
            b.lathe(K.gilt, [x, y, z], [[0, 0], [0.035, 0], [0.012, 0.03], [0.012, 0.07], [0.04, 0.1], [0.045, 0.15], [0, 0.15]], 8);
            x += 0.11;
          } else if (k < 0.65) {
            // Cups of a tea set
            for (let i = 0; i < 3; i++) b.lathe(K.white, [x + i * 0.06, y, z], [[0, 0], [0.02, 0], [0.03, 0.05], [0, 0.05]], 6);
            x += 0.2;
          } else if (k < 0.8) {
            // A photo in a frame, leaned back on the shelf
            framed(b, { top: y + 0.18, z: -0.14, k: 0.18 }, x + 0.05, y + 0.09, 0.1, 0.14, pick(r, FRAMES), plain(0x8a7a6a), [[0, 0.1, 0.5, 0.6, plain(0x5a4a3a)]], 0.012);
            x += 0.16;
          } else {
            // Plastic flowers in a vase
            b.lathe(K.glass, [x, y, z], [[0, 0], [0.03, 0], [0.025, 0.12], [0, 0.12]], 6);

            for (let i = 0; i < 4; i++) b.blob(pick(r, [plain(0xd82a4a), plain(0xe0c030), plain(0xe8e0e8)]), [x + (r() - 0.5) * 0.08, y + 0.15 + r() * 0.06, z + (r() - 0.5) * 0.05], [0.025, 0.02, 0.025], 6, 3);
            x += 0.13;
          }
        }
      }
    });
  });
}

/**
 * A CRT television (a 20-21" Onida, BPL or Videocon, 0.6 x 0.48 x 0.47 m) on its wooden stand, a
 * VCD player on the shelf under it. On (`on`, the 7 PM serial), the screen glows and the lace
 * cloth is folded back on top; off, the cloth hangs over the screen.
 */
export function tvStand(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const w = aged(pick(r, [K.teak, K.rosewood, K.jack]), r, 0.5);
  const on = flag(o, 'on');
  const shell = pick(r, [plain(0x2a2a2c, 0.35), plain(0x3a3a3c, 0.35), plain(0x8a8a86, 0.35)]);
  b.with({ at, yaw }, () => {
    for (const sx of [-1, 1]) b.box(w, [sx * 0.37, 0.3, 0], [0.025, 0.3, 0.22]);
    b.box(w, [0, 0.585, 0], [0.4, 0.015, 0.225]);
    b.box(w, [0, 0.08, 0], [0.36, 0.012, 0.21]);
    b.box(w, [0, 0.3, -0.21], [0.36, 0.28, 0.01]);
    // The tube: a front case and the bulging back
    b.box(shell, [0, 0.6 + 0.235, 0.12], [0.3, 0.235, 0.1]);
    b.box(shell, [0, 0.6 + 0.21, -0.07], [0.23, 0.19, 0.1]);
    b.open(() => {
      if (on) b.seeded(num(o, 'seed', 0.07), () => b.box(K.tv, [-0.03, 0.85, 0.221], [0.22, 0.17, 0.002]));
      else b.box(K.tvOff, [-0.03, 0.85, 0.221], [0.22, 0.17, 0.002]);
      b.box(K.black, [0.25, 0.85, 0.221], [0.035, 0.16, 0.002]);

      for (let i = 0; i < 4; i++) b.box(K.chrome, [0.25, 0.72 + i * 0.03, 0.223], [0.01, 0.006, 0.002]);
      // The VCD player on the shelf
      b.box(plain(0x1a1a1c, 0.4), [0, 0.12, 0.02], [0.2, 0.03, 0.15]);
      b.box(glow(P.BULB, [0.05, 0.38, 0.09]), [0.1, 0.125, 0.172], [0.025, 0.006, 0.001]);
      // The lace cloth
      const lace = cloth(pick(r, [0xe8e4d8, 0xd8c8b0, 0xc8d8e0]));

      if (on) b.box(lace, [0, 1.074, -0.02], [0.24, 0.004, 0.18]);
      else {
        b.box(lace, [0, 1.074, 0.02], [0.32, 0.004, 0.22]);
        b.box(lace, [0, 0.93, 0.224], [0.32, 0.14, 0.003]);
      }

      // A showpiece on top, and the cable down the back
      if (r() < 0.6) b.lathe(pick(r, [K.brass, K.white, plain(0x2a6aa8)]), [0.18, 1.078, 0], [[0, 0], [0.03, 0], [0.02, 0.06], [0.03, 0.1], [0, 0.12]], 8);
      b.bar(K.black, [0.1, 0.7, -0.17], [0.15, 0.1, -0.2], 0.004);
    });
  });
}

/**
 * A treadle sewing machine (Usha, Singer): its black head with the gold decal on a wooden top 0.9
 * x 0.45 m at 0.75 m, a drawer, the cast-iron stand and treadle; half the time a cloth cover over the head.
 */
export function sewingMachine(b: Builder, r: () => number, at: V3, yaw: number) {
  const w = aged(pick(r, [K.teak, K.rosewood]), r, 0.6);
  b.with({ at, yaw }, () => {
    for (const sx of [-1, 1]) {
      b.box(K.iron, [sx * 0.4, 0.36, 0], [0.02, 0.36, 0.2]);
      b.box(K.iron, [sx * 0.4, 0.03, 0], [0.04, 0.03, 0.21]);
    }

    b.box(K.iron, [0, 0.09, 0.05], [0.25, 0.012, 0.12]);
    b.box(w, [0, 0.74, 0], [0.45, 0.02, 0.225]);
    b.box(w, [-0.3, 0.66, 0], [0.12, 0.06, 0.2]);
    b.open(() => {
      if (r() < 0.5) {
        b.box(cloth(pick(r, [0xc8b8a0, 0x8a3a3a, 0x3a5a7a])), [0.03, 0.92, 0], [0.24, 0.16, 0.12]);

        return;
      }

      b.box(K.black, [0, 0.78, 0], [0.2, 0.025, 0.09]);
      b.box(K.black, [0.15, 0.89, 0], [0.04, 0.11, 0.06]);
      b.box(K.black, [-0.02, 0.98, 0], [0.19, 0.035, 0.045]);
      b.box(K.black, [-0.18, 0.88, 0], [0.025, 0.09, 0.03]);
      b.box(K.gilt, [0, 0.98, 0.046], [0.12, 0.012, 0.001]);
      b.bar(K.chrome, [-0.18, 0.79, 0], [-0.18, 0.75, 0], 0.003);
      b.with({ at: [0.21, 0.9, 0], yaw: Math.PI / 2 }, () => faceDisc(b, K.black, [0, 0, 0.02], 0.06, 0.03, 12));
      b.bar(plain(0x6a4a2a, 0.9), [0.22, 0.86, 0], [0.38, 0.14, 0.08], 0.003);
    });
  });
}

/**
 * The pathayam: a teak granary box for the family's paddy, 2 x 0.9 m and 1.1 m high on short legs
 * clear of rats and damp, framed and panelled, two lids on top with iron hasps and padlocks. Its
 * top was a bed for whoever slept in the store.
 */
export function pathayam(b: Builder, r: () => number, at: V3, yaw: number) {
  const w = aged(pick(r, [K.teak, K.rosewood]), r, 0.8);
  b.with({ at, yaw }, () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(w, [sx * 0.97, 0.55, sz * 0.42], [0.05, 0.55, 0.05]);
    b.box(w, [0, 0.63, 0], [0.95, 0.45, 0.4]);
    b.box(w, [0, 1.11, 0], [1.0, 0.04, 0.45]);
    b.open(() => {
      // Rails and panels on the front, each a shade apart
      for (const y of [0.2, 0.62, 1.04]) b.box(w, [0, y, 0.41], [0.94, 0.035, 0.012]);

      for (let x = -0.9; x <= 0.91; x += 0.3) b.box(aged(w, r, 0.4), [x, 0.62, 0.412], [0.13, 0.38, 0.006]);

      b.box(K.dark, [0, 1.152, 0], [0.004, 0.003, 0.44]);

      for (const sx of [-0.5, 0.5]) {
        b.box(K.iron, [sx, 1.1, 0.455], [0.025, 0.06, 0.005]);
        b.box(K.iron, [sx, 1.02, 0.47], [0.022, 0.025, 0.012]);
      }
    });
  });
}

/**
 * A wooden wall shelf 0.8 x 0.22 m on two brackets at `y` (1.5 m) with what collects on one:
 * steel tins, a coconut oil bottle, a bottle of something, a few books, a torch, an alarm clock.
 */
export function wallShelf(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const y = num(o, 'y', 1.5);
  const w = aged(pick(r, [K.teak, K.plank, K.jack]), r);
  b.open(() => b.with({ at, yaw }, () => {
    b.box(w, [0, y, 0.11], [0.4, 0.012, 0.11]);

    for (const sx of [-1, 1]) {
      b.box(w, [sx * 0.3, y - 0.1, 0.012], [0.012, 0.1, 0.012]);
      b.bar(w, [sx * 0.3, y - 0.18, 0.015], [sx * 0.3, y - 0.01, 0.18], 0.01);
    }

    shelfGoods(b, r, y + 0.012, 0.38);
  }));
}

/** Small things along a shelf top at `y`, from -hw to hw across, 0.03-0.2 m out from the wall. */
function shelfGoods(b: Builder, r: () => number, y: number, hw: number) {
  let x = -hw + 0.04;

  // Each thing is at most 0.26 m wide, so it ends inside the shelf
  while (x < hw - 0.26) {
    const k = r();
    const z = 0.08 + r() * 0.05;

    if (k < 0.3) {
      const h = 0.08 + r() * 0.1;
      b.lathe(pick(r, VESSEL), [x, y, z], [[0, 0], [0.045, 0], [0.045, h], [0.04, h + 0.01], [0, h + 0.01]], 10);
      x += 0.11;
    } else if (k < 0.45) {
      // Parachute coconut oil: the blue bottle
      b.lathe(plain(0x2a5ab8, 0.3), [x, y, z], [[0, 0], [0.03, 0], [0.032, 0.12], [0.015, 0.15], [0.015, 0.17], [0, 0.17]], 8);
      x += 0.08;
    } else if (k < 0.65) {
      for (let i = 0; i < 2 + Math.floor(r() * 3); i++) {
        b.box(pick(r, [plain(0x9a7a52, 0.9), plain(0x2a4a8a), plain(0x8a2a2a), plain(0x3a5a3a)]), [x + i * 0.03, y + 0.1, 0.1], [0.012, 0.1, 0.07]);
      }

      x += 0.14;
    } else if (k < 0.8) {
      // The torch every house has by the door, three cells long
      b.sweep(pick(r, [K.chrome, plain(0x1e3a7a, 0.3), plain(0x8a1a1a, 0.3)]), [[x, y + 0.02, z], [x + 0.17, y + 0.02, z]], [0.02, 0.02], 8);
      b.sweep(K.chrome, [[x + 0.17, y + 0.025, z], [x + 0.22, y + 0.025, z]], [0.03, 0.03], 8);
      x += 0.26;
    } else {
      // A wind-up alarm clock
      b.with({ at: [x, y + 0.055, z], yaw: 0 }, () => faceDisc(b, pick(r, [plain(0xc82a2a), plain(0x2a6aa8), K.chrome]), [0, 0, 0.02], 0.05, 0.04, 12));
      b.with({ at: [x, y + 0.055, z], yaw: 0 }, () => faceDisc(b, K.white, [0, 0, 0.021], 0.042, 0, 12));
      x += 0.12;
    }
  }
}

// ---------------------------------------------------------------- kitchen and work area

/** A cooking pot: an aluminium kalam, a steel one, or a clay manchatti, black where the fire licks. */
function pot(b: Builder, r: () => number, c: V3, rad: number, sooty: boolean) {
  const kind = r();
  const mat = kind < 0.45 ? aged(K.aluminium, r) : kind < 0.65 ? K.steel : aged(K.clay, r);
  const h = rad * (0.9 + r() * 0.4);
  // Down the inside to whatever is in it, so an open pot isn't a hole seen from above
  b.lathe(mat, c, [[0, 0], [rad * 0.6, 0], [rad, h * 0.4], [rad * 0.85, h * 0.85], [rad * 0.8, h], [rad * 0.86, h * 1.04], [rad * 0.76, h * 1.04], [rad * 0.74, h * 0.9], [rad * 0.6, h * 0.62], [0, h * 0.58]], 12);

  if (sooty) b.lathe(K.soot, [c[0], c[1] - 0.002, c[2]], [[0, 0], [rad * 0.62, 0], [rad * 1.01, h * 0.4], [rad * 0.98, h * 0.5]], 12);

  // A lid, or a steel plate for one
  if (r() < 0.6) b.lathe(kind < 0.65 ? mat : K.aluminium, [c[0], c[1] + h * 1.0, c[2]], [[rad * 0.82, 0], [rad * 0.4, 0.02], [0.012, 0.03], [0.012, 0.045], [0, 0.045]], 12);
}

/**
 * The aduppu: a wood-fired hearth on a platform of laterite plastered in clay, 1.3 x 0.65 m and
 * 0.7 m high, two fire mouths in front with sticks in them, pots on the holes, the hood over it
 * rising to a flue, the wall behind and the hood black with years of smoke, ash in the mouths.
 * With `fire`, the evening's rice on: flames in one mouth.
 */
export function aduppu(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const top = 0.7;
  const plaster = aged(K.hearth, r, 0.5);
  b.with({ at, yaw }, () => {
    b.box(plaster, [0, top / 2, 0], [0.65, top / 2, 0.32]);
    b.box(aged(K.hearth, r, 1.5), [0, top + 0.03, -0.02], [0.66, 0.03, 0.3]);
    // The hood on two brackets, its sloping sides up to a square flue through the roof
    b.frustum(K.soot, [0, 0, -0.08], [0.6, 0.25], [0.14, 0.12], 1.75, 2.35, 'bottom');
    b.box(K.soot, [0, 2.65, -0.16], [0.14, 0.3, 0.14]);

    for (const sx of [-1, 1]) b.bar(K.iron, [sx * 0.55, 1.75, 0.15], [sx * 0.6, 1.4, -0.3], 0.012);
    b.open(() => {
      // Smoke on the wall behind, darkest above the hood, fading out sideways
      b.box(K.soot, [0, 1.55, -0.325], [0.75, 0.85, 0.004]);
      b.box(aged(K.soot, r), [0, 1.2, -0.323], [0.95, 0.4, 0.002]);

      for (const sx of [-1, 1]) {
        const x = sx * 0.32;
        b.box(K.soot, [x, 0.42, 0.322], [0.13, 0.12, 0.004]);
        b.box(K.ash, [x, 0.31, 0.25], [0.11, 0.01, 0.07]);

        for (let i = 0; i < 3; i++) b.bar(K.firewood, [x + (i - 1) * 0.05, 0.33, 0.1], [x + (i - 1) * 0.07 + (r() - 0.5) * 0.05, 0.3 + r() * 0.05, 0.6 + r() * 0.1], 0.016);
        pot(b, r, [x, top + 0.06, -0.02], 0.13 + r() * 0.04, true);
      }

      if (flag(o, 'fire')) {
        b.seeded(num(o, 'seed', 0.21), () => {
          b.box(K.ember, [-0.32, 0.33, 0.27], [0.08, 0.02, 0.04]);

          for (const dx of [-0.04, 0.03]) b.flame(K.flame, [-0.32 + dx, 0.33, 0.28], 0.09 + r() * 0.04);
        });
      }
    });
  });
}

/**
 * The three-stone hearth (moonnu kallu aduppu) of a hut or a work area: three laterite stones on
 * a patch of ash, a sooty pot on them, sticks pushed in from the front.
 */
export function threeStoneHearth(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  b.open(() => b.with({ at, yaw }, () => {
    b.box(K.ash, [0, 0.005, 0.02], [0.28, 0.005, 0.26]);

    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + Math.PI / 3;
      b.blob(aged(K.laterite, r, 2), [Math.sin(a) * 0.15, 0.08, Math.cos(a) * 0.15], [0.07, 0.09, 0.07], 6, 3, 0.25);
    }

    pot(b, r, [0, 0.16, 0], 0.15, true);

    for (let i = 0; i < 3; i++) b.bar(K.firewood, [(i - 1) * 0.04, 0.04, 0.02], [(i - 1) * 0.12, 0.03, 0.3 + r() * 0.05], 0.015);

    if (flag(o, 'fire')) b.seeded(num(o, 'seed', 0.24), () => b.flame(K.flame, [0, 0.03, 0.03], 0.1));
  }));
}

/**
 * The cooking slab of a newer kitchen: black granite or polished red oxide, 1.5 x 0.6 m at 0.8 m,
 * on block supports with an open shelf under, a two-burner LPG stove with the pressure cooker on,
 * the red 14.2 kg cylinder beneath with its orange hose, a strip of white tiles on the wall.
 */
export function gasSlab(b: Builder, r: () => number, at: V3, yaw: number) {
  const top = 0.8;
  const slab = r() < 0.6 ? K.blackGranite : plain(0x6a2216, 0.3);
  const support = aged(paint(pick(r, [0xd8d0c0, 0xb4ccd8, 0xbcd4b0])), r);
  b.with({ at, yaw }, () => {
    b.box(slab, [0, top - 0.025, 0], [0.75, 0.025, 0.3]);

    for (const sx of [-1, 0.2, 1]) b.box(support, [sx * 0.7, (top - 0.05) / 2, 0], [0.05, (top - 0.05) / 2, 0.28]);
    b.box(support, [0.47, 0.3, 0], [0.26, 0.015, 0.28]);
    b.open(() => {
      if (r() < 0.5) b.box(K.white, [0, top + 0.3, -0.297], [0.75, 0.3, 0.003]);
      // The stove: a steel body, a black top, two burners, knobs
      const sx = -0.15;
      b.box(K.steel, [sx, top + 0.045, 0.02], [0.34, 0.045, 0.2]);
      b.box(K.black, [sx, top + 0.091, 0.02], [0.33, 0.002, 0.19]);

      for (const bx of [-0.17, 0.17]) {
        b.lathe(K.iron, [sx + bx, top + 0.092, 0.0], [[0.06, 0], [0.05, 0.015], [0, 0.015]], 10);

        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * TAU + 0.4;
          b.bar(K.iron, [sx + bx + Math.sin(a) * 0.05, top + 0.11, Math.cos(a) * 0.05], [sx + bx + Math.sin(a) * 0.1, top + 0.11, Math.cos(a) * 0.1], 0.004);
        }

        b.blob(K.black, [sx + bx, top + 0.045, 0.225], [0.016, 0.016, 0.012], 6, 3);
      }

      // The pressure cooker on the left burner, the whistle on its lid; a pan on the right
      const cx = sx - 0.17;
      b.lathe(aged(K.aluminium, r), [cx, top + 0.115, 0], [[0, 0], [0.1, 0], [0.11, 0.02], [0.11, 0.17], [0.1, 0.18], [0.03, 0.19], [0, 0.19]], 14);
      b.bar(K.black, [cx + 0.09, top + 0.29, 0], [cx + 0.26, top + 0.29, 0.02], 0.014);
      b.lathe(K.black, [cx, top + 0.305, 0], [[0.012, 0], [0.012, 0.035], [0, 0.04]], 6);

      if (r() < 0.6) pot(b, r, [sx + 0.17, top + 0.115, 0], 0.1, false);
      // The cylinder under the slab, the regulator and the hose up to the stove
      const gx = -0.42;
      b.lathe(aged(plain(0xb8201a, 0.45), r), [gx, 0, 0.02], [[0, 0], [0.15, 0], [0.16, 0.06], [0.16, 0.46], [0.13, 0.52], [0.05, 0.54], [0, 0.54]], 14);
      b.lathe(plain(0xb8201a, 0.45), [gx, 0.53, 0.02], [[0.1, 0], [0.1, 0.06], [0.09, 0.06], [0.09, 0.01], [0, 0.01]], 10);
      b.box(K.black, [gx, 0.6, 0.02], [0.03, 0.025, 0.03]);
      b.sweep(plain(0xe0601a, 0.6), [[gx, 0.6, 0.05], [gx + 0.05, 0.66, 0.2], [sx + 0.05, top - 0.1, 0.26], [sx + 0.3, top + 0.03, 0.16]], [0.008, 0.008, 0.008, 0.008], 5);

      // Vessels on the shelf
      for (let i = 0; i < 3; i++) pot(b, r, [0.3 + i * 0.13, 0.315, (r() - 0.5) * 0.15], 0.06 + r() * 0.03, false);
    });
  });
}

/**
 * The vessel rack on the kitchen wall, 0.9 m wide: two slatted shelves at 1.2 and 1.55 m, steel
 * plates standing on edge along the back, tumblers in a row, bowls upside down, ladles hung from
 * hooks under the bottom shelf.
 */
export function vesselRack(b: Builder, r: () => number, at: V3, yaw: number) {
  const steelRack = r() < 0.5;
  const frame = steelRack ? K.steel : aged(K.plank, r);
  b.open(() => b.with({ at, yaw }, () => {
    for (const sx of [-1, 1]) b.box(frame, [sx * 0.45, 1.38, 0.12], [0.012, 0.3, 0.012]);

    for (const y of [1.2, 1.55]) {
      for (let k = 0; k < 4; k++) b.box(frame, [0, y, 0.035 + k * 0.06], [0.45, 0.008, 0.012]);
      // Plates on edge against the wall, each leaning on the last
      const plates = 3 + Math.floor(r() * 5);

      for (let i = 0; i < plates; i++) b.with({ at: [-0.33 + i * 0.022, y + 0.12, 0.035], yaw: 0 }, () => faceDisc(b, K.steel, [0, 0, 0.003 + i * 0.0004], 0.12 - (i % 3) * 0.008, 0, 8));
      let x = -0.33 + plates * 0.022 + 0.13;

      while (x < 0.4) {
        if (r() < 0.6) b.lathe(K.steel, [x, y + 0.008, 0.13], [[0, 0], [0.025, 0], [0.034, 0.1], [0, 0.1]], 8);
        else b.lathe(pick(r, VESSEL), [x, y + 0.008, 0.13], [[0.055, 0], [0.04, 0.04], [0, 0.05]], 8);
        x += 0.09;
      }
    }

    for (let i = 0; i < 3 + Math.floor(r() * 3); i++) {
      const x = -0.3 + i * 0.13;
      b.bar(K.steel, [x, 1.18, 0.2], [x, 0.98, 0.2], 0.004);
      b.lathe(K.steel, [x, 0.94, 0.2], [[0, 0], [0.035, 0.015], [0.04, 0.04], [0, 0.04]], 8);
    }
  }));
}

/**
 * The ammikkallu: a flat granite grinding slab, 0.5 x 0.3 m and 10 cm thick, worn hollow in the
 * middle, with its roller (kuzhavi) lying across it, a smear of chutney.
 */
export function ammikkallu(b: Builder, r: () => number, at: V3, yaw: number) {
  b.with({ at, yaw }, () => {
    b.box(aged(K.granite, r), [0, 0.05, 0], [0.25, 0.05, 0.15]);
    b.open(() => {
      b.box(aged(K.granite, r, 2), [0, 0.1005, 0], [0.18, 0.0005, 0.1]);
      const z = (r() - 0.5) * 0.12;
      b.sweep(K.granite, [[-0.15, 0.145, z], [0.15, 0.145, z + 0.02]], [0.045, 0.045], 8);

      if (r() < 0.5) b.box(plain(0xd8d0a0, 0.6), [0.05, 0.101, -0.04], [0.06, 0.001, 0.04]);
    });
  });
}

/**
 * The ural and ulakka: a granite mortar 0.35 m across and 0.4 m high with its worn hollow, and the
 * wooden pestle, 1.6 m with iron bands on both ends, leaning on the wall behind it.
 */
export function ural(b: Builder, r: () => number, at: V3, yaw: number) {
  b.with({ at, yaw }, () => {
    b.lathe(aged(K.granite, r), [0, 0, 0], [[0, 0], [0.15, 0], [0.13, 0.12], [0.14, 0.3], [0.17, 0.38], [0.17, 0.4], [0.08, 0.4], [0.06, 0.32], [0, 0.3]], 14);
    b.open(() => {
      const foot: V3 = [0.24, 0, 0.08];
      const head: V3 = [0.29, 1.56, -0.19];
      const p = (t: number): V3 => [foot[0] + (head[0] - foot[0]) * t, foot[1] + (head[1] - foot[1]) * t, foot[2] + (head[2] - foot[2]) * t];
      b.sweep(aged(K.jack, r), [p(0.05), p(0.95)], [0.034, 0.034], 8);
      b.sweep(K.iron, [p(0), p(0.06)], [0.036, 0.036], 8);
      b.sweep(K.iron, [p(0.94), p(1)], [0.036, 0.036], 8);
    });
  });
}

/**
 * The chirava: a coconut scraper, a low plank seat 0.45 m long you sit astride, its serrated iron
 * blade sticking out of the front end, a split coconut and a plate of scraped flesh beside it.
 */
export function chirava(b: Builder, r: () => number, at: V3, yaw: number) {
  const w = aged(pick(r, [K.jack, K.plank]), r);
  b.open(() => b.with({ at, yaw }, () => {
    b.box(w, [-0.04, 0.15, 0], [0.22, 0.02, 0.07]);

    for (const sx of [-1, 1]) b.box(w, [-0.04 + sx * 0.17, 0.065, 0], [0.025, 0.065, 0.06]);
    b.box(K.iron, [0.2, 0.18, 0], [0.04, 0.008, 0.012]);
    b.with({ at: [0.24, 0.19, 0], yaw: Math.PI / 2 }, () => faceDisc(b, K.iron, [0, 0, 0.005], 0.025, 0.006, 8));
    b.lathe(K.husk, [0.12, 0, 0.17], [[0, 0], [0.04, 0.005], [0.07, 0.04], [0.065, 0.045], [0, 0.03]], 10);
    b.disc(K.kernel, [0.12, 0.031, 0.17], 0.058, 10, 1);
    b.lathe(K.steel, [0.29, 0, 0.06], [[0, 0], [0.09, 0.005], [0.1, 0.015], [0, 0.015]], 12);
    b.blob(K.kernel, [0.29, 0.02, 0.06], [0.06, 0.02, 0.06], 6, 3, 0.4);
  }));
}

/** A table-top wet grinder (Palakkad): a steel drum on a motor base, the stone roller inside. */
export function wetGrinder(b: Builder, r: () => number, at: V3, yaw: number) {
  b.with({ at, yaw }, () => {
    b.box(pick(r, [K.ivoryPlastic, plain(0x8a1a1a, 0.4), plain(0x2a2a2c, 0.4)]), [0, 0.09, 0], [0.18, 0.09, 0.16]);
    b.lathe(K.steel, [0, 0.18, 0], [[0, 0], [0.15, 0], [0.16, 0.2], [0.15, 0.2], [0, 0.05]], 14);
    b.open(() => {
      b.lathe(K.granite, [0.04, 0.24, 0], [[0, 0], [0.05, 0], [0.05, 0.12], [0, 0.12]], 8);
      b.bar(K.steel, [-0.1, 0.4, 0], [0.12, 0.4, 0], 0.01);
      b.blob(K.black, [0.1, 0.1, 0.165], [0.015, 0.015, 0.01], 6, 3);
    });
  });
}

/**
 * The mixie (Sumeet, Preethi) on a slab: a plastic base 0.2 m square with its speed knob, a steel
 * jar with a black lid and handle on top. `at` is the slab top.
 */
export function mixie(b: Builder, r: () => number, at: V3, yaw: number) {
  b.open(() => b.with({ at, yaw }, () => {
    b.box(pick(r, [K.ivoryPlastic, K.white, plain(0x6a6a6a, 0.4)]), [0, 0.1, 0], [0.1, 0.1, 0.085]);
    b.blob(K.black, [0, 0.07, 0.09], [0.02, 0.02, 0.012], 6, 3);
    b.lathe(K.steel, [0, 0.2, 0], [[0, 0], [0.05, 0], [0.065, 0.16], [0.06, 0.17], [0, 0.17]], 12);
    b.lathe(K.black, [0, 0.37, 0], [[0.062, 0], [0.04, 0.02], [0.015, 0.03], [0, 0.03]], 10);
    b.sweep(K.black, [[0.06, 0.34, 0], [0.11, 0.33, 0], [0.11, 0.23, 0], [0.055, 0.22, 0]], [0.01, 0.01, 0.01, 0.01], 4);
  }));
}

/** An uruli: the wide shallow bell-metal pan, 0.45-0.6 m across, two small ring handles. */
export function uruli(b: Builder, r: () => number, at: V3, yaw: number) {
  const rad = 0.22 + r() * 0.07;
  b.open(() => b.with({ at, yaw }, () => {
    b.lathe(aged(K.bronze, r, 0.6), [0, 0, 0], [[0, 0], [rad * 0.5, 0], [rad * 0.9, rad * 0.22], [rad, rad * 0.4], [rad * 1.04, rad * 0.44], [rad * 0.96, rad * 0.42], [rad * 0.85, rad * 0.25], [0, rad * 0.06]], 18);

    for (const s of [-1, 1]) b.sweep(K.bronze, [[s * rad * 0.98, rad * 0.4, -0.03], [s * (rad + 0.03), rad * 0.42, 0], [s * rad * 0.98, rad * 0.4, 0.03]], [0.006, 0.006, 0.006], 4);
  }));
}

/** A chembu: the round copper (or brass) water pot with its flared neck, 0.25 m across. */
export function chembu(b: Builder, r: () => number, at: V3, yaw: number) {
  const mat = aged(r() < 0.6 ? K.copper : K.brass, r, 0.6);
  b.open(() => b.with({ at, yaw }, () => b.lathe(mat, [0, 0, 0], [[0, 0], [0.07, 0], [0.12, 0.07], [0.115, 0.13], [0.06, 0.18], [0.05, 0.2], [0.075, 0.23], [0.068, 0.235], [0, 0.2]], 14)));
}

/** A cooking pot standing on the floor by the hearth: aluminium, steel or clay. */
export function kalam(b: Builder, r: () => number, at: V3, yaw: number) {
  b.open(() => b.with({ at, yaw }, () => pot(b, r, [0, 0, 0], 0.12 + r() * 0.07, r() < 0.6)));
}

/**
 * A kudam of drinking water on the floor: brass, aluminium or (by 2005) red or blue plastic,
 * 0.3 m across, a steel mug upturned on its mouth.
 */
export function waterPot(b: Builder, r: () => number, at: V3, yaw: number) {
  const mat = pick(r, [aged(K.brass, r), aged(K.aluminium, r), PLASTIC[0]!, PLASTIC[1]!]);
  b.open(() => b.with({ at, yaw }, () => {
    b.lathe(mat, [0, 0, 0], [[0, 0], [0.09, 0], [0.15, 0.12], [0.14, 0.22], [0.07, 0.3], [0.055, 0.33], [0.075, 0.36], [0, 0.33]], 14);
    b.lathe(K.steel, [0, 0.36, 0], [[0.04, 0], [0.035, 0.06], [0, 0.06]], 8);
  }));
}

/** A 20 litre plastic bucket with its wire handle, the plastic mug in it or beside it. */
export function bucketMug(b: Builder, r: () => number, at: V3, yaw: number) {
  const mat = pick(r, PLASTIC);
  b.open(() => b.with({ at, yaw }, () => {
    b.lathe(mat, [0, 0, 0], [[0, 0], [0.13, 0], [0.155, 0.3], [0.165, 0.31], [0.15, 0.31], [0.13, 0.02], [0, 0.02]], 14);
    b.sweep(K.steel, [[-0.158, 0.28, 0], [-0.1, 0.38, 0], [0.1, 0.38, 0], [0.158, 0.28, 0]], [0.003, 0.003, 0.003, 0.003], 4);
    const inside = r() < 0.5;
    const mug = pick(r, PLASTIC);
    const c: V3 = inside ? [0.03, 0.18, 0.02] : [0.21, 0, 0.08];
    b.lathe(mug, c, [[0, 0], [0.055, 0], [0.065, 0.11], [0.055, 0.11], [0, 0.01]], 10);
    b.sweep(mug, [[c[0] + 0.06, c[1] + 0.09, c[2]], [c[0] + 0.1, c[1] + 0.07, c[2]], [c[0] + 0.1, c[1] + 0.03, c[2]], [c[0] + 0.058, c[1] + 0.02, c[2]]], [0.008, 0.008, 0.008, 0.008], 4);
  }));
}

/** An eerkil choolu: the broom of coconut-leaf midribs, tied with a strip, leaning bristles down on the wall. */
export function broom(b: Builder, r: () => number, at: V3, yaw: number) {
  b.open(() => b.with({ at, yaw: yaw + (r() - 0.5) * 0.3 }, () => {
    const top: V3 = [0, 0.72, 0.02];
    const tie: V3 = [0, 0.5, 0.06];

    for (let i = 0; i < 14; i++) {
      const a = (i / 14 - 0.5) * 1.2;
      b.bar(K.straw, top, [Math.sin(a) * 0.1, 0.01, 0.12 + Math.cos(a * 3) * 0.04], 0.003);
    }

    b.sweep(plain(0x6a4a2a, 0.9), [top, tie], [0.025, 0.03], 6);
  }));
}

/** Split firewood and dry coconut-frond stems stacked in a corner, 0.9 x 0.5 m, knee high. */
export function firewood(b: Builder, r: () => number, at: V3, yaw: number) {
  b.with({ at, yaw }, () => {
    b.block([0, 0.18, 0], [0.42, 0.18, 0.22]);
    b.open(() => {
      for (let layer = 0; layer < 5; layer++) {
        const y = 0.04 + layer * 0.07;

        for (let i = 0; i < 6 - layer; i++) {
          const z = -0.17 + (i + layer * 0.5) * 0.065;
          const len = 0.35 + r() * 0.08;
          const dz = (r() - 0.5) * 0.06;
          b.bar(aged(K.firewood, r), [-len, y, z], [len, y + (r() - 0.5) * 0.03, z + dz], 0.025 + r() * 0.012);
        }
      }

      if (r() < 0.6) for (let i = 0; i < 3; i++) b.bar(aged(K.husk, r), [-0.4, 0.38 + i * 0.015, -0.1 + i * 0.07], [0.42, 0.37, -0.08 + i * 0.07], 0.012);
    });
  });
}

/**
 * A jute sack of rice (25 kg, 0.7 m tall standing) or paddy, the mouth folded and tied, the
 * mill's stencil on its side; now and then one lying on its side.
 */
export function riceSack(b: Builder, r: () => number, at: V3, yaw: number) {
  const mat = aged(r() < 0.7 ? K.jute : plain(0xd8d4c4, 0.9), r);
  b.with({ at, yaw }, () => {
    if (r() < 0.3) {
      b.sweep(mat, [[-0.3, 0.17, 0], [-0.2, 0.2, 0], [0.15, 0.2, 0], [0.32, 0.12, 0]], [0.14, 0.2, 0.2, 0.08], 10);

      return;
    }

    b.lathe(mat, [0, 0, 0], [[0, 0], [0.2, 0], [0.24, 0.12], [0.23, 0.45], [0.18, 0.58], [0.08, 0.64], [0.05, 0.7], [0, 0.72]], 12);
    b.open(() => b.box(pick(r, [plain(0x2a4a8a), plain(0x8a2a2a), K.print]), [0, 0.32, 0.237], [0.1, 0.07, 0.002]));
  });
}

/** A heap of husked coconuts (or bare nuts) in a corner, 12 to 30 of them, up to 1.1 m across. */
export function coconutHeap(b: Builder, r: () => number, at: V3, yaw: number) {
  const n = 12 + Math.floor(r() * 18);
  const husked = r() < 0.6;
  b.with({ at, yaw }, () => {
    b.block([0, 0.15, 0], [0.4, 0.15, 0.4]);
    b.open(() => {
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const ring = Math.sqrt(1 - t) * 0.42;
        const a = i * 2.4 + r();
        const s = husked ? 0.1 + r() * 0.02 : 0.065 + r() * 0.01;
        b.blob(aged(husked ? K.husk : plain(0x6a4a2a, 0.8), r, 1.5), [Math.sin(a) * ring, s * 0.8 + t * 0.3, Math.cos(a) * ring], [s, s * 0.85, s * 1.1], 6, 4, 0.12);
      }
    });
  });
}

// ---------------------------------------------------------------- prayer

/** The nilavilakku's profile, 1.62 units tall (as the temple's), its wick dish at 1.355. */
const LAMP_PROFILE: [number, number][] = [
  [0, 0], [0.26, 0], [0.28, 0.03], [0.24, 0.06], [0.16, 0.09], [0.1, 0.13], [0.12, 0.17], [0.06, 0.22],
  [0.045, 0.3], [0.06, 0.34], [0.04, 0.38], [0.042, 0.7], [0.07, 0.74], [0.04, 0.78], [0.042, 1.1], [0.075, 1.14],
  [0.045, 1.18], [0.06, 1.24], [0.2, 1.3], [0.24, 1.33], [0.23, 1.36], [0.05, 1.37], [0.05, 1.42], [0.09, 1.46],
  [0.04, 1.5], [0.06, 1.56], [0.0, 1.62],
];

/** Where a nilavilakku `height` tall has its flames, above its foot. */
export const wickHeight = (height: number) => (1.355 * height) / 1.62 + 0.02;

/** A brass nilavilakku `height` tall (0.6 m; a house's lamps run 0.3-1 m), five wicks, lit with `lit`. */
function lampAt(b: Builder, c: V3, height: number, lit: boolean, seed: number) {
  const k = height / 1.62;
  // A small lamp drops every other ring of the profile: its mouldings are millimetres
  const prof = height < 0.4 ? LAMP_PROFILE.filter((_, i) => i % 2 === 0 || i === LAMP_PROFILE.length - 1) : LAMP_PROFILE;
  b.lathe(M.brass, c, prof.map(([x, y]): [number, number] => [x * k, y * k]), height < 0.4 ? 8 : 12);

  if (!lit) return;
  // Wick flames 2.5-4 cm whatever the lamp's size: the wick, not the lamp, sets them
  b.seeded(seed, () => {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.3;
      b.flame(K.flame, [c[0] + Math.sin(a) * 0.205 * k, c[1] + 1.355 * k, c[2] + Math.cos(a) * 0.205 * k], Math.min(0.04, Math.max(0.025, 0.06 * k)));
    }
  });
}

/**
 * The nilavilakku set out at dusk at the threshold or before the pooja shelf: `height` (0.6 m),
 * five wicks, `lit`, on a low wooden stand (peedam) or a brass plate with a few flowers.
 */
export function nilavilakku(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const h = num(o, 'height', 0.6);
  b.open(() => b.with({ at, yaw }, () => {
    const onStand = r() < 0.5;
    const y = onStand ? 0.05 : 0.012;

    if (onStand) b.box(aged(K.jack, r), [0, 0.025, 0], [0.16, 0.025, 0.16]);
    else {
      b.lathe(K.brass, [0, 0, 0], [[0, 0], [0.16, 0], [0.17, 0.012], [0, 0.008]], 16);

      for (let i = 0; i < 4; i++) b.blob(i % 2 ? K.marigold : K.jasmine, [Math.sin(i * 1.7) * 0.12, 0.015, Math.cos(i * 1.7) * 0.12], [0.012, 0.008, 0.012], 4, 2);
    }

    lampAt(b, [0, y, 0], h, flag(o, 'lit'), num(o, 'seed', 0.31));
  }));
}

/** A kindi: the spouted brass water vessel of the pooja, 0.15 m across, 0.2 m high. */
export function kindi(b: Builder, r: () => number, at: V3, yaw: number) {
  b.open(() => b.with({ at, yaw }, () => {
    b.lathe(aged(K.brass, r, 0.5), [0, 0, 0], [[0, 0], [0.045, 0], [0.04, 0.02], [0.075, 0.07], [0.065, 0.11], [0.025, 0.14], [0.02, 0.17], [0.035, 0.2], [0.03, 0.2], [0, 0.17]], 12);
    b.sweep(K.brass, [[0.06, 0.09, 0], [0.1, 0.12, 0], [0.12, 0.15, 0]], [0.012, 0.008, 0.005], 6);
  }));
}

/**
 * The pooja shelf on the front room wall: a wooden shelf 0.7 x 0.25 m at `y` (1.15 m) on brackets,
 * two or three god pictures standing on it leaned on the wall, a garland of jasmine and marigold
 * on the middle frame, a small nilavilakku (`lit`), a kindi, a bell, incense sticks in a holder,
 * the plate of sandal paste and kumkum.
 */
export function poojaShelf(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const y = num(o, 'y', 1.15);
  const w = aged(pick(r, [K.teak, K.rosewood]), r, 0.5);
  b.open(() => b.with({ at, yaw }, () => {
    b.box(w, [0, y, 0.125], [0.35, 0.015, 0.125]);

    for (const sx of [-1, 1]) b.bar(w, [sx * 0.28, y - 0.18, 0.015], [sx * 0.28, y - 0.015, 0.2], 0.012);
    const n = r() < 0.5 ? 3 : 2;
    const gods = [...GODS].sort(() => r() - 0.5);

    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * (n === 3 ? 0.22 : 0.28);
      const big = i === Math.floor(n / 2);
      const pw = big ? 0.24 : 0.19;
      const ph = big ? 0.32 : 0.25;
      const [ground, figs] = gods[i]!();
      const top = y + 0.015 + ph + 0.04;
      framed(b, { top, z: 0.02, k: 0.12 }, x, y + 0.015 + ph / 2 + 0.02, pw, ph, pick(r, FRAMES), ground, figs);

      if (big) {
        // The garland draped over the frame's top corners, sagging in front
        const pts = Array.from({ length: 11 }, (_, j): V3 => {
          const t = j / 10;

          return [x + (t - 0.5) * (pw + 0.04), top - 0.02 - Math.sin(t * Math.PI) * ph * 0.55, 0.03 + Math.sin(t * Math.PI) * ph * 0.08];
        });

        b.sweep(K.jasmine, pts, pts.map(() => 0.011), 5);

        for (let j = 1; j < pts.length; j += 3) b.blob(K.marigold, pts[j]!, [0.016, 0.016, 0.016], 4, 2);
      }
    }

    const sy = y + 0.015;
    lampAt(b, [0.24, sy, 0.17], 0.3, flag(o, 'lit'), num(o, 'seed', 0.29));
    kindi(b, r, [-0.25, sy, 0.17], 0);
    b.lathe(K.bronze, [-0.12, sy, 0.2], [[0, 0], [0.025, 0], [0.03, 0.005], [0.022, 0.05], [0.006, 0.06], [0.006, 0.1], [0, 0.1]], 8);
    b.lathe(K.brass, [0.08, sy, 0.2], [[0, 0], [0.04, 0], [0.045, 0.006], [0, 0.006]], 10);
    b.blob(plain(0xc8201a, 0.8), [0.07, sy + 0.008, 0.2], [0.012, 0.004, 0.012], 4, 2);
    b.blob(plain(0xd8b880, 0.8), [0.095, sy + 0.008, 0.205], [0.012, 0.004, 0.012], 4, 2);

    for (let i = 0; i < 3; i++) {
      const tip: V3 = [-0.05 + (i - 1) * 0.015, sy + 0.2, 0.22];
      b.bar(plain(0x3a2418, 0.9), [-0.05, sy + 0.01, 0.22], tip, 0.0015);
      b.blob(K.ember, tip, [0.003, 0.004, 0.003], 4, 2);
    }
  }));
}

/**
 * The Sacred Heart (Thiruhrudayam) in its gilt frame, 0.36 x 0.48 m, hung high at 1.85 m and
 * tilted forward from its nail, the little red lamp on a bracket under it that is never switched
 * off, often a Palm Sunday palm cross tucked behind the frame.
 */
export function sacredHeart(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const y = num(o, 'y', 1.85);
  b.open(() => b.with({ at, yaw }, () => {
    // Hung from its nail, the top leans out ~8 degrees and the bottom rests on the wall
    const t: Tilt = { top: y + 0.26, z: 0.085, k: -0.14 };
    framed(b, t, 0, y, 0.36, 0.48, pick(r, [K.gilt, K.gilt, K.rosewood]), plain(0x3a3048), [
      [0, 0.66, 0.3, 0.24, K.gilt], [0, 0.64, 0.13, 0.13, plain(0xc8906a, 0.7)], [0, 0.05, 0.36, 0.5, plain(0xd8d0c0)],
      [0.14, -0.05, 0.22, 0.45, plain(0xa81a1a)], [0, 0.18, 0.08, 0.07, plain(0xd8201a)], [0, -0.75, 0.3, 0.2, plain(0xd8d0c0)],
    ], 0.025);
    b.bar(K.dark, [0, y + 0.26, 0.08], [0, y + 0.33, 0.004], 0.0015);

    if (r() < 0.6) {
      b.bar(plain(0xa8a070, 0.8), [0.2, y + 0.3, 0.008], [0.2, y + 0.12, 0.008], 0.006);
      b.bar(plain(0xa8a070, 0.8), [0.15, y + 0.25, 0.008], [0.25, y + 0.25, 0.008], 0.006);
    }

    // The lamp: a bracket, a little glass shade, the red bulb glowing in it
    const ly = y - 0.34;
    b.box(K.brass, [0, ly - 0.02, 0.04], [0.03, 0.006, 0.04]);
    b.box(K.brass, [0, ly + 0.01, 0.003], [0.02, 0.035, 0.003]);
    b.seeded(num(o, 'seed', 0.05), () => b.blob(K.redLamp, [0, ly + 0.02, 0.06], [0.018, 0.025, 0.018], 6, 4));
    b.lathe(plain(0xb02020, 0.1), [0, ly - 0.014, 0.06], [[0.03, 0], [0.036, 0.04], [0.03, 0.065]], 10);
  }));
}

/**
 * A crucifix on the wall at 1.75 m: a dark wooden cross 0.18 x 0.3 m with the pale corpus, and
 * half the time a rosary hung from its arm.
 */
export function crucifix(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const y = num(o, 'y', 1.75);
  const w = pick(r, [K.rosewood, K.teak, plain(0x2a1e18, 0.5)]);
  b.open(() => b.with({ at, yaw }, () => {
    b.box(w, [0, y, 0.01], [0.015, 0.15, 0.01]);
    b.box(w, [0, y + 0.07, 0.01], [0.09, 0.015, 0.01]);
    const body = plain(0xd8ccb0, 0.5);
    b.box(body, [0, y - 0.01, 0.024], [0.01, 0.07, 0.004]);
    b.box(body, [0, y + 0.065, 0.024], [0.07, 0.006, 0.003]);

    if (r() < 0.5) {
      for (let i = 0; i <= 20; i++) {
        const a = (i / 20) * Math.PI;
        b.blob(plain(0x3a2a2a, 0.4), [0.07 - Math.cos(a) * 0.035, y + 0.06 - Math.sin(a) * 0.2, 0.026], [0.005, 0.005, 0.005], 4, 2);
      }

      b.box({ ...K.chrome, color: hex(0xc8c0a8) }, [0.07, y - 0.17, 0.026], [0.006, 0.014, 0.002]);
    }
  }));
}

/**
 * A framed Bismillah, Ayat al-Kursi or Masha'Allah in gold on green, black or maroon, 0.5 x 0.35
 * m at 1.85 m; or, now and then, a print of the Kaaba among the pilgrims.
 */
export function calligraphy(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const y = num(o, 'y', 1.85);
  b.open(() => b.with({ at, yaw }, () => {
    const t: Tilt = { top: y + 0.2, z: 0.034, k: -0.06 };
    const ground = pick(r, [plain(0x1a4a2a, 0.4), plain(0x18181a, 0.4), plain(0x4a1a1e, 0.4)]);

    if (r() < 0.25) {
      framed(b, t, 0, y, 0.5, 0.35, pick(r, FRAMES), plain(0xc8b89a), [[0, 0.2, 0.9, 0.5, plain(0x8a8a90)], [0, -0.1, 0.3, 0.38, K.black], [0, 0.05, 0.3, 0.06, K.gilt], [0, -0.7, 0.9, 0.2, plain(0xe8e4dc)]], 0.025);

      return;
    }

    framed(b, t, 0, y, 0.5, 0.35, pick(r, [K.gilt, K.rosewood, K.gilt]), ground, [], 0.025);
    // Two or three lines of script: gold strokes swelling and dipping along each line
    const lines = 1 + Math.floor(r() * 3);
    const zAt = (yy: number) => t.z + (t.top - yy) * t.k + 0.007;

    for (let l = 0; l < lines; l++) {
      const ly = y + (lines === 1 ? 0 : (0.5 - l / (lines - 1)) * 0.16);
      const ph = r() * 6;

      const pts: V3[] = Array.from({ length: 16 }, (_, i) => {
        const x = -0.2 + (i / 15) * 0.4;
        const yy = ly + Math.sin(i * 1.9 + ph) * 0.03 * (lines === 1 ? 1.8 : 1);

        return [x, yy, zAt(yy)];
      });

      b.sweep(K.gilt, pts, pts.map((_, i) => 0.0035 + (i % 3) * 0.0012), 4);

      for (let i = 0; i < 5; i++) b.blob(K.gilt, [-0.18 + r() * 0.36, ly + 0.05, zAt(ly + 0.05)], [0.005, 0.005, 0.002], 4, 2);
    }
  }));
}

/**
 * The Quran open on its rehal: a folding stand of two crossed boards in a V, 0.3 m long, on a
 * shelf or the floor, the pages cream, the cloth it is wrapped in folded beside it.
 */
export function rehalQuran(b: Builder, r: () => number, at: V3, yaw: number) {
  const w = { ...aged(pick(r, [K.teak, K.rosewood]), r, 0.5), doubleSided: true };
  b.open(() => b.with({ at, yaw }, () => {
    // The two boards, crossed in an X through their middles, the upper halves a V for the book
    for (const s of [-1, 1]) b.quad(w, [-0.15, 0, s * 0.1], [0.15, 0, s * 0.1], [0.15, 0.2, -s * 0.1], [-0.15, 0.2, -s * 0.1], [0, 1, s]);

    const page = plain(0xe0d4b0, 0.9);
    b.quad(page, [-0.12, 0.09, 0.012], [0.12, 0.09, 0.012], [0.12, 0.2, 0.105], [-0.12, 0.2, 0.105], [0, 1, -1]);
    b.quad(page, [-0.12, 0.09, -0.012], [0.12, 0.09, -0.012], [0.12, 0.2, -0.105], [-0.12, 0.2, -0.105], [0, 1, 1]);
    b.box(cloth(pick(r, [0x1a5a2a, 0x2a6a4a, 0x6a1a2a])), [0.0, 0.01, 0.0], [0.13, 0.008, 0.05]);
  }));
}

/** A musalla, the prayer mat, rolled: lying along a wall or stood in a corner, maroon or green with its border. */
export function prayerMatRolled(b: Builder, r: () => number, at: V3, yaw: number) {
  const mat = cloth(pick(r, [0x6a1a22, 0x1a4a2a, 0x2a3a6a, 0x8a5a2a]));
  const border = cloth(pick(r, [0xc8a040, 0xe0d8c0]));
  b.open(() => b.with({ at, yaw }, () => {
    if (r() < 0.5) {
      b.sweep(mat, [[-0.34, 0.055, 0], [0.34, 0.055, 0]], [0.055, 0.055], 10);

      for (const x of [-0.3, 0.3]) b.sweep(border, [[x - 0.02, 0.055, 0], [x + 0.02, 0.055, 0]], [0.057, 0.057], 10);
    } else {
      b.tube(mat, [0, 0, 0], 0.055, 0.055, 0.68, 10, { cap: true, lean: (v) => [0, -v * 0.08] });
      b.tube(border, [0, 0.6, -0.07], 0.057, 0.057, 0.04, 10, { lean: () => [0, 0] });
    }
  }));
}

// ---------------------------------------------------------------- walls and ceiling

/** A jeweller's bride in her gold: a red silk sari, the gold collar, the jasmine in her hair. */
const BRIDE = (): [Mat, Fig[]] => [plain(0xd8b88a), [[0, 0.1, 0.4, 0.7, plain(0xb81a2a)], [0, 0.5, 0.16, 0.14, plain(0xa06a48, 0.7)], [0, 0.15, 0.3, 0.1, K.gilt], [0, 0.32, 0.2, 0.06, K.gilt], [0.12, 0.62, 0.05, 0.12, K.jasmine]]];

/** The parish church's white facade under a blue sky, its belfry; or Mary in blue with the Child. */
const PARISH: (() => [Mat, Fig[]])[] = [
  () => [plain(0x8ab0d8), [[0, -0.2, 0.35, 0.6, plain(0xe8e4dc)], [0, 0.5, 0.06, 0.25, plain(0xe8e4dc)], [0, -0.55, 0.12, 0.25, plain(0x3a2a20)], [0, -0.85, 1, 0.15, plain(0x5a7a3a)]]],
  () => [plain(0xe8dcc0), [[0, 0.02, 0.36, 0.62, plain(0x2a5aa8)], [0, 0.48, 0.14, 0.12, plain(0xa06a48, 0.7)], [0, 0.66, 0.24, 0.06, K.gilt], [0.12, 0.05, 0.14, 0.16, plain(0xe8e4dc)]]],
];

/**
 * The Kaaba in its black kiswa with the gold band, the white courtyard and the crowd round it:
 * the calendar a Gulf shop or the mahallu committee gives Mappila homes.
 */
const KAABA = (): [Mat, Fig[]] => [plain(0xd8d4c8), [[0, 0.75, 1, 0.25, plain(0x7aa0c8)], [0, 0.05, 0.3, 0.36, plain(0x141414)], [0, 0.28, 0.3, 0.04, K.gilt], [0, -0.55, 0.9, 0.12, plain(0x8a8478)], [-0.7, 0.2, 0.14, 0.5, plain(0xc8c0b0)], [0.7, 0.2, 0.14, 0.5, plain(0xc8c0b0)]]];

/** Pictures any household hangs: a hill landscape with its waterfall, a baby, a paddy at sunset. */
const SECULAR: (() => [Mat, Fig[]])[] = [
  () => [plain(0x6a9ac8), [[0, -0.5, 1, 0.5, plain(0x3a7a3a)], [0.3, -0.1, 0.4, 0.3, plain(0x4a6a4a)], [-0.35, -0.2, 0.05, 0.35, plain(0xd8e0e8)]]],
  () => [plain(0xe0d8d0), [[0, -0.1, 0.45, 0.55, plain(0xd8a890, 0.7)]]],
  () => [plain(0xd88a3a), [[0, -0.55, 1, 0.45, plain(0x4a6a2a)], [0.4, 0.3, 0.12, 0.12, plain(0xf0d070)], [-0.6, -0.1, 0.03, 0.4, plain(0x2a2418)]]],
];

/**
 * Calendar pictures by theme, as `calendar`'s `pic` names them: any household's (0, a shop's
 * bride or a landscape), jeweller (1), parish (2), Kaaba (3), secular (4), the gods (5).
 */
const CALENDAR_PICS: (() => [Mat, Fig[]])[][] = [
  [BRIDE, ...SECULAR],
  [BRIDE],
  PARISH,
  [KAABA],
  SECULAR,
  GODS,
];

/** The giver's band under the picture: a jeweller's maroon or gold, a bank's blue, the parish's green. */
const BANDS = [plain(0xb81a1a), plain(0x1a3a8a), plain(0x1a6a3a)];
const JEWELLER_BANDS = [plain(0x6a0e16), plain(0xb88a2a), plain(0x8a1a1a)];

/**
 * A wall calendar from the jeweller, the bank, the textile shop or the parish, hung by its string
 * from a nail at `y` (1.6 m, its centre): the picture over the shop's red band and the month's
 * grid of dates; `big` (one in three), the 0.42 x 0.6 m jeweller's kind. `pic` picks the theme
 * (CALENDAR_PICS): a Gulf jeweller's (1, always big, its shops in Dubai and Thrissur printed in
 * two lines under the bride), the parish's (2), the Kaaba (3), a landscape or baby (4), a god (5).
 */
export function calendar(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const y = num(o, 'y', 1.6);
  const theme = Math.max(0, Math.min(CALENDAR_PICS.length - 1, Math.round(num(o, 'pic', 0))));
  const jeweller = theme === 1;
  const big = jeweller || flag(o, 'big', r() < 0.33);
  const w = big ? 0.42 : 0.3;
  const h = big ? 0.6 : 0.45;
  b.open(() => b.with({ at, yaw }, () => {
    const t: Tilt = { top: y + h / 2, z: 0.004, k: 0.03 };
    panel(b, K.paper, t, 0, y, w / 2, h / 2);
    const [ground, figs] = pick(r, CALENDAR_PICS[theme]!)();
    framed(b, { ...t, z: t.z + 0.001 }, 0, y + h * 0.2, w * 0.9, h * 0.5, K.paper, ground, figs, 0.0);
    panel(b, pick(r, jeweller ? JEWELLER_BANDS : BANDS), t, 0, y - h * 0.1, w * 0.45, h * 0.04, 0.002);

    // The jeweller's two addresses in gold on the band, as the Gulf jewellers print them
    if (jeweller) for (const dy of [0.012, -0.012]) panel(b, K.gilt, t, 0, y - h * 0.1 + dy * h, w * 0.3, h * 0.005, 0.003);

    for (let row = 0; row < 5; row++) panel(b, K.print, t, 0, y - h * 0.2 - row * h * 0.055, w * 0.4, h * 0.008, 0.002);
    b.bar(K.dark, [0, y + h / 2, 0.004], [0, y + h / 2 + 0.06, 0.003], 0.001);
    b.bar(K.iron, [0, y + h / 2 + 0.06, 0], [0, y + h / 2 + 0.06, 0.012], 0.002);
  }));
}

/** A round quartz wall clock, 0.3 m across, at `y` (2.1 m), its plastic rim, white face, hands at some hour. */
export function wallClock(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const y = num(o, 'y', 2.1);
  b.open(() => b.with({ at, yaw }, () => {
    faceDisc(b, pick(r, [plain(0x8a1a1a, 0.4), plain(0x1e3a6a, 0.4), K.white, plain(0x3a2a1e, 0.4), K.gilt]), [0, y, 0.04], 0.15, 0.04, 16);
    faceDisc(b, plain(0xe8e4d8, 0.3), [0, y, 0.042], 0.13, 0, 16);

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      b.box(K.print, [Math.sin(a) * 0.115, y + Math.cos(a) * 0.115, 0.044], [0.004, 0.004, 0.001]);
    }

    // About seven: the hour hand near VII, the minute hand wherever
    const hr = (7 + r() * 0.6) / 12;
    const mn = r();

    for (const [f, len, wd] of [[hr, 0.07, 0.005], [mn, 0.11, 0.003]] as const) {
      const a = f * TAU;
      b.quad(K.print, [-wd * Math.cos(a), y + wd * Math.sin(a), 0.045], [wd * Math.cos(a), y - wd * Math.sin(a), 0.045], [Math.sin(a) * len + wd * Math.cos(a), y + Math.cos(a) * len - wd * Math.sin(a), 0.045], [Math.sin(a) * len - wd * Math.cos(a), y + Math.cos(a) * len + wd * Math.sin(a), 0.045], [0, 0, 1]);
    }
  }));
}

/**
 * A pendulum clock (Ajanta, or the older key-wound kind) in its wooden case, 0.3 x 0.7 m at `y`
 * (1.9 m, its centre): a round dial at the top, the brass pendulum behind the glass door.
 */
export function pendulumClock(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const y = num(o, 'y', 1.9);
  const w = aged(pick(r, [K.teak, K.rosewood, plain(0x3a2418, 0.4)]), r, 0.5);
  b.open(() => b.with({ at, yaw }, () => {
    b.box(w, [0, y, 0.06], [0.15, 0.35, 0.06]);
    b.box(w, [0, y + 0.37, 0.065], [0.17, 0.025, 0.065]);
    b.box(K.dark, [0, y - 0.1, 0.121], [0.11, 0.2, 0.001]);
    faceDisc(b, plain(0xe8e0c8, 0.3), [0, y + 0.2, 0.122], 0.11, 0, 16);
    const swing = (r() - 0.5) * 0.06;
    b.bar(K.brass, [0, y + 0.08, 0.11], [swing, y - 0.18, 0.11], 0.003);
    faceDisc(b, K.brass, [swing * 1.1, y - 0.2, 0.113], 0.04, 0.004, 12);

    for (const [f, len] of [[(7 + r() * 0.6) / 12, 0.06], [r(), 0.09]] as const) {
      const a = f * TAU;
      b.bar(K.print, [0, y + 0.2, 0.124], [Math.sin(a) * len, y + 0.2 + Math.cos(a) * len, 0.124], 0.002);
    }
  }));
}

/**
 * Family photos in a row from their nails at about 2 m, each frame tilted forward on its string as
 * Kerala houses hang them: the grandparents in black and white, a wedding in colour, a studio
 * portrait against the blue backdrop, a child in school uniform; now and then a sandal garland on
 * the oldest one, for someone gone.
 */
export function familyPhotos(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const y = num(o, 'y', 2.0);
  const n = 2 + Math.floor(r() * 3);
  b.open(() => b.with({ at, yaw }, () => {
    let x = -0.5;
    const gap = 1.0 / n;

    for (let i = 0; i < n; i++) {
      const bw = i === 0 || r() < 0.3;
      const pw = 0.2 + r() * 0.1;
      const ph = pw * (1.2 + r() * 0.2);
      const cx = x + gap / 2;
      const people = 1 + Math.floor(r() * 3);
      const figs: Fig[] = [];

      for (let p = 0; p < people; p++) {
        const fx = people === 1 ? 0 : (p / (people - 1) - 0.5) * 1.1;
        figs.push([fx, -0.3, 0.45 / people + 0.08, 0.6, bw ? plain(pick(r, [0x2a2a2a, 0x4a4a48, 0x6a6a66])) : pick(r, CLOTHES)]);
        figs.push([fx, 0.45, 0.1 + 0.08 / people, 0.13, bw ? plain(0x9a9690) : skin(r)]);
      }

      const ground = bw ? plain(0x8a8680) : plain(pick(r, [0x6a8aa8, 0x8a6a5a, 0xa8a090, 0x4a6a8a]));
      const top = y + ph / 2 + 0.03;
      // Tilted forward on the string, the top ~10 degrees out, the bottom edge on the wall
      const tz = 0.008 + (ph + 0.06) * 0.18;
      framed(b, { top, z: tz, k: -0.18 }, cx, y, pw, ph, pick(r, FRAMES), ground, figs, 0.025);
      b.bar(K.dark, [cx - pw * 0.3, top, tz - 0.004], [cx, top + 0.06, 0.004], 0.001);
      b.bar(K.dark, [cx + pw * 0.3, top, tz - 0.004], [cx, top + 0.06, 0.004], 0.001);

      if (i === 0 && r() < 0.4) {
        for (let j = 0; j <= 8; j++) {
          const tt = j / 8;
          const gy = top - 0.03 - Math.sin(tt * Math.PI) * ph * 0.6;
          b.blob(plain(0xc8a070, 0.8), [cx + (tt - 0.5) * (pw + 0.04), gy, tz - (top - gy) * 0.18 + 0.012], [0.01, 0.01, 0.01], 4, 2);
        }
      }

      x += gap;
    }
  }));
}

/**
 * A small mirror on the bedroom wall at 1.55 m with the shelf under it: a comb, the kumkum box,
 * a talcum tin, the blue coconut oil bottle, a kanmashi (kohl) pot.
 */
export function mirrorShelf(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const y = num(o, 'y', 1.55);
  b.open(() => b.with({ at, yaw }, () => {
    const frame = pick(r, [plain(0xd86a1a, 0.4), plain(0x2a6aa8, 0.4), K.teak, plain(0xe0d8c8, 0.4)]);
    b.box(frame, [0, y, 0.008], [0.16, 0.21, 0.008]);
    b.box(K.mirror, [0, y, 0.017], [0.14, 0.19, 0.001]);
    const sy = y - 0.28;
    b.box(aged(K.plank, r), [0, sy, 0.06], [0.2, 0.01, 0.06]);
    b.box(pick(r, PLASTIC), [-0.12, sy + 0.014, 0.08], [0.06, 0.004, 0.012]);
    b.lathe(plain(0xe0d8e0, 0.4), [0.12, sy + 0.01, 0.06], [[0, 0], [0.025, 0], [0.025, 0.11], [0.012, 0.12], [0, 0.12]], 8);
    b.lathe(plain(0x2a5ab8, 0.3), [0.05, sy + 0.01, 0.06], [[0, 0], [0.022, 0], [0.024, 0.09], [0.01, 0.11], [0, 0.11]], 8);
    b.lathe(plain(0x8a1a1a, 0.4), [-0.04, sy + 0.01, 0.07], [[0, 0], [0.018, 0], [0.018, 0.02], [0, 0.02]], 8);
    b.lathe(K.black, [-0.08, sy + 0.01, 0.05], [[0, 0], [0.012, 0], [0.012, 0.025], [0, 0.025]], 6);
  }));
}

/**
 * A 4 ft tube light on the wall at `y` (2.4 m): the white steel channel holding the choke, the
 * tube under it in its end caps, glowing when `lit`, dead grey when not.
 */
export function tubeLight(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const y = num(o, 'y', 2.4);
  b.open(() => b.with({ at, yaw }, () => {
    b.box(aged(K.white, r, 1.5), [0, y + 0.02, 0.025], [0.62, 0.022, 0.025]);

    for (const s of [-1, 1]) b.box(K.white, [s * 0.6, y - 0.012, 0.05], [0.012, 0.022, 0.016]);

    if (flag(o, 'lit', true)) b.seeded(num(o, 'seed', 0.13), () => b.box(K.tube, [0, y - 0.016, 0.05], [0.588, 0.0125, 0.0125]));
    else b.box(K.deadTube, [0, y - 0.016, 0.05], [0.588, 0.0125, 0.0125]);
    b.box(K.dark, [-0.66, y + 0.01, 0.01], [0.04, 0.004, 0.004]);
  }));
}

/**
 * A bulb on a bakelite batten holder screwed to a round wooden block on the wall at `y` (2.3 m),
 * pointing out and down: a 40-60 W bulb glowing when `lit`, or (`zero`) the blue night bulb.
 */
export function wallBulb(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const y = num(o, 'y', 2.3);
  const zero = flag(o, 'zero');
  b.open(() => b.with({ at, yaw }, () => {
    b.with({ at: [0, y, 0.01], yaw: 0 }, () => faceDisc(b, aged(K.teak, r), [0, 0, 0.01], 0.06, 0.02, 8));
    b.box(K.bakelite, [0, y - 0.01, 0.05], [0.022, 0.022, 0.03]);
    const mat = !flag(o, 'lit', true) ? K.glass : zero ? K.zeroBulb : K.bulb;
    b.seeded(num(o, 'seed', 0.17), () => b.blob(mat, [0, y - 0.04, 0.11], zero ? [0.022, 0.022, 0.03] : [0.03, 0.032, 0.045], 6, 4));
  }));
}

/** A bulb on its flex from a ceiling rose, 0.5 m down, lit when `lit`. `at` is the ceiling. */
export function pendantBulb(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const drop = num(o, 'drop', 0.45);
  b.open(() => b.with({ at, yaw }, () => {
    b.lathe(K.white, [0, -0.03, 0], [[0, 0], [0.045, 0], [0.045, 0.03], [0, 0.03]], 8);
    b.bar(K.dark, [0, -0.03, 0], [(r() - 0.5) * 0.02, -drop, 0], 0.003);
    b.lathe(K.bakelite, [0, -drop - 0.05, 0], [[0.012, 0], [0.018, 0.02], [0.018, 0.05], [0, 0.05]], 8);
    b.seeded(num(o, 'seed', 0.19), () => b.blob(flag(o, 'lit', true) ? K.bulb : K.glass, [0, -drop - 0.09, 0], [0.03, 0.04, 0.03], 6, 4));
  }));
}

/**
 * A ceiling fan, 1200 mm sweep: the canopy, a 0.3 m downrod, the motor housing, three blades on
 * their arms, at some stopped angle (fans don't turn in a baked world; the shells may hide it
 * behind the blades' blur later). Brown, white or ivory, the tops of the blades dusty. `at` is
 * the ceiling.
 */
export function ceilingFan(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const rod = num(o, 'rod', 0.3);
  const body = aged(pick(r, FAN), r, 0.6);
  const turn = r() * TAU;
  b.open(() => b.with({ at, yaw }, () => {
    b.lathe(body, [0, -0.08, 0], [[0, 0], [0.04, 0], [0.065, 0.06], [0.065, 0.08], [0, 0.08]], 8);
    b.tube(K.white, [0, -0.08 - rod, 0], 0.012, 0.012, rod, 6, { lean: () => [0, 0] });
    const my = -0.08 - rod;
    b.lathe(body, [0, my - 0.13, 0], [[0, 0], [0.06, 0.0], [0.1, 0.04], [0.11, 0.08], [0.09, 0.12], [0.03, 0.13], [0, 0.13]], 10);
    b.with({ at: [0, 0, 0], yaw: turn }, () => {
      for (let i = 0; i < 3; i++) {
        b.with({ at: [0, 0, 0], yaw: (i / 3) * TAU }, () => {
          b.box(K.chrome, [0.15, my - 0.06, 0], [0.06, 0.006, 0.018]);
          b.box(body, [0.385, my - 0.065, 0], [0.205, 0.003, 0.055]);
          b.box(aged(body, r, 1.8), [0.4, my - 0.061, 0], [0.17, 0.001, 0.045]);
        });
      }
    });
  }));
}

/**
 * The switchboard at shoulder height (1.35 m): an old wooden board with black piano switches or a
 * white plastic one, the fan regulator's knob, a socket; above it the wiring running up the wall in
 * its wooden batten (old house) or white casing (newer) to `up` (2.7 m).
 */
export function switchBoard(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const y = num(o, 'y', 1.35);
  const old = r() < 0.5;
  const face = old ? aged(K.teak, r) : aged(K.ivoryPlastic, r, 0.8);
  b.open(() => b.with({ at, yaw }, () => {
    b.box(face, [0, y, 0.025], [0.13, 0.075, 0.025]);
    const n = 3 + Math.floor(r() * 3);

    for (let i = 0; i < n; i++) {
      const on = r() < 0.4;
      b.box(old ? K.bakelite : K.white, [-0.1 + i * 0.035, y + 0.02 + (on ? -0.004 : 0.004), 0.054], [0.011, 0.018, 0.004]);
    }

    b.with({ at: [0.075, y - 0.035, 0.05], yaw: 0 }, () => faceDisc(b, K.bakelite, [0, 0, 0.012], 0.022, 0.012, 6));
    b.box(old ? K.bakelite : K.white, [-0.06, y - 0.04, 0.052], [0.025, 0.022, 0.003]);
    const up = num(o, 'up', 2.7);
    b.box(old ? aged(K.teak, r) : K.white, [0, (y + 0.075 + up) / 2, 0.008], [0.015, (up - y - 0.075) / 2, 0.008]);
  }));
}

/** A black umbrella hung by its crook on a nail (clutter.ts), at the foot of the wall here. */
export function umbrellaNail(b: Builder, r: () => number, at: V3, yaw: number) {
  umbrella(b, r, at, yaw);
}

/**
 * A clothes line `len` (2.4 m) long across the room `out` (0.35 m) from the wall at `y` (1.95 m),
 * sagging, with the day's washing on it: mundus, a shirt, a nighty, a thorthu, a uniform.
 */
export function clothesLine(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const len = num(o, 'len', 2.4);
  const y = num(o, 'y', 1.95);
  const z = num(o, 'out', 0.35);
  const sag = 0.05 + r() * 0.04;
  const lineY = (x: number) => y - sag * (1 - (2 * x / len) ** 2);
  b.open(() => b.with({ at, yaw }, () => {
    b.sweep(K.rope, Array.from({ length: 9 }, (_, i): V3 => {
      const x = (i / 8 - 0.5) * len;

      return [x, lineY(x), z];
    }), Array<number>(9).fill(0.003), 4);
    let x = -len / 2 + 0.15;

    while (x < len / 2 - 0.25) {
      const k = r();
      const mat = pick(r, CLOTHES);
      const w = k < 0.3 ? 0.4 + r() * 0.25 : k < 0.55 ? 0.24 : 0.3;
      const cx = x + w / 2;

      if (cx + w / 2 > len / 2 - 0.05) break;

      if (k < 0.3) {
        // A mundu folded over the line, both halves hanging
        for (const s of [-1, 1]) b.box(mat, [cx, lineY(cx) - 0.32, z + s * 0.012], [w / 2, 0.32, 0.002]);
      } else if (k < 0.55) {
        // A shirt hung by its tail, sleeves down
        b.box(mat, [cx, lineY(cx) - 0.3, z], [w / 2, 0.3, 0.004]);

        for (const s of [-1, 1]) b.box(mat, [cx + s * (w / 2 + 0.05), lineY(cx) - 0.5, z], [0.05, 0.14, 0.003]);
      } else if (k < 0.75) {
        towelOver(b, r, [cx, lineY(cx), z], 0, w);
      } else {
        // A long nighty or a sari folded lengthwise
        for (const s of [-1, 1]) b.box(mat, [cx, lineY(cx) - 0.45, z + s * 0.01], [w / 2, 0.45, 0.002]);
      }

      x += w + 0.06 + r() * 0.12;
    }
  }));
}

// ---------------------------------------------------------------- signs of life

/** A tea glass or steel tumbler on a table top (clutter.ts); steel half the time in Palakkad. */
export function teaGlassOn(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  teaGlass(b, r, at, yaw, { steel: flag(o, 'steel', r() < 0.5) });
}

/** The day's paper folded on a table, a bench or the sit-out's seat (clutter.ts). */
export function newspaperOn(b: Builder, r: () => number, at: V3, yaw: number) {
  newspaper(b, r, at, yaw);
}

/**
 * A transistor radio (Philips, Murphy, the two-band kind) 0.26 x 0.09 x 0.16 m in its leather
 * case or plastic, the speaker grille, the dial strip, the antenna pulled out at a slant.
 */
export function radio(b: Builder, r: () => number, at: V3, yaw: number) {
  b.open(() => b.with({ at, yaw }, () => {
    b.box(pick(r, [plain(0x5a3a22, 0.6), plain(0x2a2a2c, 0.4), plain(0x8a1a1a, 0.4), plain(0xc8c0a8, 0.4)]), [0, 0.08, 0], [0.13, 0.08, 0.045]);
    b.box(K.dark, [-0.04, 0.075, 0.046], [0.07, 0.06, 0.001]);
    b.box(plain(0xd8d0a0, 0.3), [0.075, 0.12, 0.046], [0.04, 0.018, 0.001]);

    for (const x of [0.06, 0.1]) b.blob(K.black, [x, 0.05, 0.05], [0.012, 0.012, 0.008], 6, 3);

    if (r() < 0.7) b.bar(K.chrome, [0.11, 0.16, -0.03], [0.22, 0.42, -0.04], 0.002);
  }));
}

/**
 * A Gulf-made two-in-one radio cassette player (National Panasonic, Sanyo, Sony, carried home in
 * a relative's suitcase from Dubai or Muscat and kept for years): a mono set 0.34 m wide with one
 * speaker, or a stereo one 0.42 m with two, 0.2 m high and 0.1 m deep, silver or black plastic,
 * the cassette door between the speakers, the piano keys along the top, the carrying handle, the
 * aerial; often a crocheted cover over its top, and a cassette or two in their cases beside it.
 */
export function cassettePlayer(b: Builder, r: () => number, at: V3, yaw: number) {
  const stereo = r() < 0.45;
  const hw = stereo ? 0.21 : 0.17;
  const body = aged(pick(r, [plain(0xa8a8a4, 0.35), plain(0x8a8a88, 0.35), plain(0x1e1e20, 0.35), plain(0x2a2a2c, 0.4)]), r, 0.6);
  b.open(() => b.with({ at, yaw }, () => {
    b.box(body, [0, 0.1, 0], [hw, 0.1, 0.05]);
    // The speaker grilles, and the cassette door with its little window
    const spk = stereo ? [-hw + 0.075, hw - 0.075] : [-hw + 0.08];

    for (const x of spk) faceDisc(b, K.dark, [x, 0.095, 0.0505], 0.06, 0, 10);
    const dx = stereo ? 0 : 0.07;
    b.box(K.black, [dx, 0.085, 0.0505], [0.06, 0.04, 0.001]);
    b.box(K.glass, [dx, 0.092, 0.052], [0.035, 0.012, 0.001]);
    // The tuning dial strip above, the keys along the top
    b.box(plain(0xd8d0a0, 0.3), [0, 0.17, 0.0505], [hw - 0.03, 0.012, 0.001]);

    b.box(K.chrome, [dx, 0.203, 0.02], [0.06, 0.004, 0.02]);
    b.bar(K.chrome, [-hw + 0.04, 0.2, 0], [-hw + 0.04, 0.24, 0], 0.006);
    b.bar(K.chrome, [hw - 0.04, 0.2, 0], [hw - 0.04, 0.24, 0], 0.006);
    b.bar(K.chrome, [-hw + 0.04, 0.24, 0], [hw - 0.04, 0.24, 0], 0.008);

    if (r() < 0.6) b.bar(K.chrome, [hw - 0.02, 0.2, -0.04], [hw - 0.06, 0.42, -0.045], 0.002);

    // A crocheted cover laid over its top, hanging a little down the front and back
    if (r() < 0.4) {
      const lace = cloth(pick(r, [0xe8e2d4, 0xd8c8a8, 0xc8a0a8]));
      b.box(lace, [0, 0.202, 0], [hw * 0.8, 0.002, 0.053]);
      b.box(lace, [0, 0.18, 0.054], [hw * 0.8, 0.022, 0.002]);
    }

    // Cassettes in their cases beside it: a film's songs, a devotional, the one a son recorded
    if (r() < 0.7) for (let k = 0; k < 1 + Math.floor(r() * 2); k++) b.box(pick(r, [K.black, plain(0xe0dcd0, 0.3), plain(0x8a1a1a, 0.4)]), [hw + 0.06, 0.009 + k * 0.018, 0.01], [0.055, 0.0085, 0.035]);
  }));
}

/**
 * Wedding invitations tucked behind the wiring batten on a front room wall, kept for weeks after
 * as people do: two to four folded cards, 0.15 x 0.21 m, a Hindu one in maroon or saffron with a
 * Ganapathi in gold, a Christian one in ivory with its bells, a Mappila one in green with the
 * crescent in gold, each hanging a little forward from where the batten pins its top.
 */
export function invitations(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const y = num(o, 'y', 1.95);
  const n = 2 + Math.floor(r() * 3);
  const CARDS: [number, number][] = [[0x6a0e1e, 0], [0xc8601a, 0], [0x8a1a2a, 0], [0xe8e0c8, 1], [0xf0ece0, 1], [0x1e5a34, 2], [0x2a3a6a, 0]];
  b.open(() => b.with({ at, yaw }, () => {
    // The batten: the teak strip the wiring runs in, across the wall
    b.box(aged(K.teak, r), [0, y, 0.01], [0.32, 0.012, 0.01]);

    for (let k = 0; k < n; k++) {
      const [h, motif] = pick(r, CARDS);
      const x = -0.22 + (k / Math.max(1, n - 1)) * 0.44 + (r() - 0.5) * 0.04;
      const cw = 0.07 + r() * 0.015;
      const ch = 0.1 + r() * 0.015;
      const t: Tilt = { top: y + 0.02, z: 0.021 + k * 0.001, k: 0.08 + r() * 0.08 };
      const cy = y + 0.02 - ch;
      panel(b, plain(h, 0.5), t, x, cy, cw, ch);
      // The gold border, and the motif: Ganapathi, the church bells, the crescent and star
      panel(b, K.gilt, t, x, cy - ch * 0.82, cw * 0.86, 0.004, 0.001);
      panel(b, motif === 1 ? plain(0xb89a4a, 0.4) : K.gilt, t, x, cy + ch * 0.2, cw * 0.3, ch * 0.22, 0.001);

      for (let l = 0; l < 3; l++) panel(b, motif === 1 ? K.print : K.gilt, t, x, cy - ch * (0.25 + l * 0.15), cw * 0.6, 0.002, 0.001);
    }
  }));
}

/** A child's school bag set down (clutter.ts). */
export function schoolBagDown(b: Builder, r: () => number, at: V3, yaw: number) {
  schoolBag(b, r, at, yaw);
}

/** Slippers by a cot or at the door (clutter.ts): `pairs` (1) pairs, toes away. */
export function slippers(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  slipperPairs(b, r, at, yaw, Math.max(1, Math.round(num(o, 'pairs', 1))));
}

/** A wooden chair with a thorthu thrown over its back. */
export function towelChair(b: Builder, r: () => number, at: V3, yaw: number) {
  woodChair(b, r, at, yaw, { towel: true });
}

/**
 * Two or three rolled paya (screwpine or korai grass mats, 0.9 m wide rolled to 10 cm) stood in a
 * corner, leaning on the wall, the dyed band near each end.
 */
export function payaRolled(b: Builder, r: () => number, at: V3, yaw: number) {
  const n = 2 + Math.floor(r() * 2);
  b.open(() => b.with({ at, yaw }, () => {
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.12 + (r() - 0.5) * 0.03;
      const lean = 0.09 + r() * 0.06;
      const mat = aged(K.straw, r, 0.8);
      const band = cloth(pick(r, [0xa82a2a, 0x2a6a3a, 0x6a2a6a]));
      b.tube(mat, [x, 0, 0.2], 0.05, 0.05, 0.9, 10, { cap: true, lean: (v) => [lean * v * 0.3, -lean * v] });

      for (const v of [0.12, 0.85]) b.tube(band, [x + lean * v * 0.3, v * 0.9, 0.2 - lean * v], 0.052, 0.052, 0.03, 10, { lean: () => [0, 0] });
    }
  }));
}

/**
 * A paya unrolled on a hut's floor for the night, 1.8 x 0.9 m, a pillow and a folded sheet at its head.
 */
export function sleepingMat(b: Builder, r: () => number, at: V3, yaw: number) {
  b.open(() => b.with({ at, yaw: yaw + (r() - 0.5) * 0.1 }, () => {
    b.box(aged(K.straw, r), [0, 0.004, 0], [0.9, 0.004, 0.45]);
    b.box(cloth(pick(r, [0xa82a2a, 0x2a6a3a])), [0, 0.0045, 0.4], [0.9, 0.0045, 0.02]);
    b.blob(pick(r, PILLOWS), [-0.68, 0.05, 0], [0.16, 0.045, 0.27], 8, 4);

    if (r() < 0.6) b.box(pick(r, SHEETS), [-0.3, 0.03, 0.1], [0.2, 0.025, 0.25]);
  }));
}

/**
 * A chimmini: the kerosene lamp of a hut or a power cut, a tin font 8 cm across, its glass
 * chimney, the flat wick's flame when `lit`. `at` is a shelf or the floor.
 */
export function chimmini(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  b.open(() => b.with({ at, yaw }, () => {
    b.lathe(aged(K.aluminium, r, 1.5), [0, 0, 0], [[0, 0], [0.04, 0], [0.042, 0.05], [0.02, 0.065], [0.018, 0.075], [0, 0.075]], 10);
    b.lathe(K.glass, [0, 0.075, 0], [[0.022, 0], [0.032, 0.04], [0.02, 0.1], [0.016, 0.12]], 10);

    if (flag(o, 'lit', true)) b.seeded(num(o, 'seed', 0.27), () => b.flame(K.flame, [0, 0.08, 0], 0.035));
  }));
}

/**
 * A mosquito coil burning on its little tin stand on the floor, the evening's first defence: a
 * green double spiral 12 cm across, a third of it already ash on the floor under it, the tip glowing.
 */
export function mosquitoCoil(b: Builder, r: () => number, at: V3, yaw: number, o: Opts = {}) {
  const burnt = 0.15 + r() * 0.5;
  b.open(() => b.with({ at, yaw: yaw + r() * TAU }, () => {
    b.lathe(aged(K.aluminium, r, 2), [0, 0, 0], [[0, 0], [0.035, 0], [0.035, 0.004], [0, 0.004]], 8);
    b.bar(K.iron, [0, 0.004, 0], [0, 0.016, 0], 0.0015);
    const turns = 2.6;
    const pts: V3[] = [];
    const ash: V3[] = [];

    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const a = t * turns * TAU;
      const rad = 0.012 + (1 - t) * 0.048;
      const p: V3 = [Math.sin(a) * rad, 0.014, Math.cos(a) * rad];

      // The outer end burns first, so what's left runs from the centre out to `burnt`
      if (t >= burnt) pts.push(p);
      else ash.push([p[0], 0.002, p[2]]);
    }

    if (pts.length > 1) b.sweep(plain(0x2a5a2a, 0.8), pts, pts.map(() => 0.003), 4);

    for (let i = 0; i < ash.length; i += 5) b.box(K.ash, ash[i]!, [0.004, 0.0015, 0.004]);

    if (flag(o, 'lit', true) && pts.length > 0) b.seeded(num(o, 'seed', 0.4), () => b.blob(K.ember, pts[0]!, [0.0035, 0.0035, 0.0035], 4, 2));
  }));
}

/**
 * A bharani: the glazed stoneware pickle jar of the store room, mango or lime pickle for the year,
 * 0.3 m across and 0.36 m high, a cloth tied over its mouth with string.
 */
export function bharani(b: Builder, r: () => number, at: V3, yaw: number) {
  const glaze = aged(plain(pick(r, [0x5a3a22, 0x6a4a2a, 0x3a2a1e, 0x8a6a3a]), 0.2), r, 0.6);
  const k = 0.75 + r() * 0.35;
  b.with({ at, yaw }, () => {
    b.lathe(glaze, [0, 0, 0], [[0, 0], [0.1, 0], [0.14, 0.08], [0.15, 0.18], [0.12, 0.28], [0.07, 0.32], [0.07, 0.34], [0, 0.34]].map(([x, y]): [number, number] => [x! * k, y! * k]), 12);
    b.open(() => {
      b.lathe(cloth(pick(r, [0xe0d8c8, 0xc8b8a0, 0xa82a2a])), [0, 0.3 * k, 0], [[0.078 * k, 0], [0.08 * k, 0.045 * k], [0.04 * k, 0.055 * k], [0, 0.058 * k]], 10);
      b.lathe(K.rope, [0, 0.315 * k, 0], [[0.081 * k, 0], [0.081 * k, 0.006], [0, 0.006]], 10);
    });
  });
}

// ---------------------------------------------------------------- wear on the walls

/** A wall's own colour gone dark: damp, or smoke (per-vertex colour, the wall's own mesh). */
const darkened = (wall: Mat, k: number, warm: number): Mat => ({
  ...wall,
  color: [wall.color[0] * k * (1 + warm), wall.color[1] * k, wall.color[2] * k * (1 - warm)],
});

/**
 * Rising damp along the foot of an inside wall `len` long (centred on `at`, the wall at z = 0): the
 * wall's colour gone dull and dark to an uneven tide-mark 0.25-0.6 m up, a paler salt line at its
 * edge, worst in old houses and huts after the monsoon. Not in the kit table, as it needs the
 * wall's material.
 */
export function dampFoot(b: Builder, r: () => number, at: V3, yaw: number, wall: Mat, len: number) {
  const n = Math.max(2, Math.round(len / 0.35));
  const step = len / n;
  b.open(() => b.with({ at, yaw }, () => {
    let h = 0.25 + r() * 0.3;

    for (let i = 0; i < n; i++) {
      h = Math.min(0.62, Math.max(0.18, h + (r() - 0.5) * 0.14));
      const x = -len / 2 + step * (i + 0.5);
      b.box(darkened(wall, 0.62 + r() * 0.08, 0.04), [x, h / 2, 0.002], [step / 2 + 0.002, h / 2, 0.002]);
      b.box(darkened(wall, 1.08, -0.02), [x, h + 0.012, 0.0015], [step / 2 + 0.002, 0.012, 0.0015]);
    }
  }));
}

/**
 * Soot on a wall over where a lamp or a chimmini has burned every evening for years: a dark smudge
 * `w` wide rising from `y`, widest and faintest at its top. Not in the kit table, as it needs the
 * wall's material.
 */
export function sootAbove(b: Builder, r: () => number, at: V3, yaw: number, wall: Mat, y: number, w = 0.25) {
  b.open(() => b.with({ at, yaw }, () => {
    for (let i = 0; i < 4; i++) {
      const t = i / 3;
      b.box(darkened(wall, 0.35 + t * 0.4 + r() * 0.05, 0.05), [(r() - 0.5) * 0.03, y + 0.08 + t * 0.22, 0.002 + i * 0.0004], [w * (0.35 + t * 0.4), 0.06 + t * 0.05, 0.0015]);
    }
  }));
}

// ---------------------------------------------------------------- the kit

export interface PropSpec {
  build: PropFn;
  /** The footprint in the prop's own frame (yaw 0, `at` at the origin), metres. */
  min: V3;
  max: V3;
  /** The light it carries, if it is lit, and where (its own frame), for `propLamp`. */
  lamp?: (o: Opts) => { light: LightId; at: V3; seed: number } | null;
}

const lit = (o: Opts, dflt: boolean) => flag(o, 'lit', dflt);

/** Every builder with its footprint, by the names `src/content/interiors.ts` uses. */
export const INTERIOR_KIT: Record<InteriorProp, PropSpec> = {
  cot: { build: cot, min: [-0.97, 0, -0.69], max: [0.97, 1.96, 0.69] },
  ropeCot: { build: ropeCot, min: [-0.94, 0, -0.42], max: [0.94, 0.5, 0.42] },
  almirah: { build: almirah, min: [-0.46, 0, -0.27], max: [0.46, 2.3, 0.3] },
  trunk: { build: trunk, min: [-0.38, 0, -0.22], max: [0.38, 0.37, 0.24] },
  teakSofa: { build: teakSofa, min: [-1.0, 0, -0.4], max: [1.0, 0.88, 0.4] },
  rexineSofa: { build: rexineSofa, min: [-1.0, 0, -0.4], max: [1.0, 0.85, 0.4] },
  easyChair: { build: easyChair, min: [-0.32, 0, -0.62], max: [0.32, 0.98, 0.64] },
  bench: { build: bench, min: [-0.76, 0, -0.16], max: [0.76, 0.46, 0.16] },
  woodChair: { build: woodChair, min: [-0.24, 0, -0.26], max: [0.24, 0.94, 0.25] },
  plasticChair: { build: plasticChair, min: [-0.3, 0, -0.3], max: [0.3, 0.85, 0.3] },
  teapoy: { build: teapoy, min: [-0.38, 0, -0.23], max: [0.38, 0.43, 0.23] },
  diningTable: { build: diningTable, min: [-0.64, 0, -0.92], max: [0.64, 0.97, 0.92] },
  studyTable: { build: studyTable, min: [-0.46, 0, -0.26], max: [0.46, 0.95, 0.26] },
  showcase: { build: showcase, min: [-0.62, 0, -0.21], max: [0.62, 1.71, 0.22] },
  tvStand: { build: tvStand, min: [-0.41, 0, -0.23], max: [0.41, 1.21, 0.23], lamp: (o) => (flag(o, 'on') ? { light: 'tv', at: [0, 0.85, 0.45], seed: num(o, 'seed', 0.07) } : null) },
  sewingMachine: { build: sewingMachine, min: [-0.46, 0, -0.23], max: [0.46, 1.1, 0.23] },
  pathayam: { build: pathayam, min: [-1.02, 0, -0.47], max: [1.02, 1.16, 0.48] },
  wallShelf: { build: wallShelf, min: [-0.41, 1.3, 0], max: [0.41, 1.75, 0.23] },
  aduppu: { build: aduppu, min: [-0.96, 0, -0.33], max: [0.96, 2.96, 0.8], lamp: (o) => (flag(o, 'fire') ? { light: 'chimmini', at: [-0.32, 0.45, 0.45], seed: num(o, 'seed', 0.21) } : null) },
  threeStoneHearth: { build: threeStoneHearth, min: [-0.3, 0, -0.27], max: [0.3, 0.5, 0.4], lamp: (o) => (flag(o, 'fire') ? { light: 'chimmini', at: [0, 0.2, 0.15], seed: num(o, 'seed', 0.24) } : null) },
  gasSlab: { build: gasSlab, min: [-0.76, 0, -0.31], max: [0.76, 1.42, 0.31] },
  vesselRack: { build: vesselRack, min: [-0.47, 0.9, 0], max: [0.47, 1.8, 0.25] },
  ammikkallu: { build: ammikkallu, min: [-0.26, 0, -0.16], max: [0.26, 0.2, 0.16] },
  ural: { build: ural, min: [-0.18, 0, -0.23], max: [0.33, 1.6, 0.18] },
  chirava: { build: chirava, min: [-0.27, 0, -0.12], max: [0.4, 0.23, 0.25] },
  wetGrinder: { build: wetGrinder, min: [-0.19, 0, -0.17], max: [0.19, 0.42, 0.18] },
  mixie: { build: mixie, min: [-0.12, 0, -0.09], max: [0.13, 0.41, 0.1] },
  uruli: { build: uruli, min: [-0.34, 0, -0.3], max: [0.34, 0.14, 0.3] },
  chembu: { build: chembu, min: [-0.13, 0, -0.13], max: [0.13, 0.24, 0.13] },
  kalam: { build: kalam, min: [-0.2, 0, -0.2], max: [0.2, 0.37, 0.2] },
  waterPot: { build: waterPot, min: [-0.16, 0, -0.16], max: [0.16, 0.43, 0.16] },
  bucketMug: { build: bucketMug, min: [-0.17, 0, -0.17], max: [0.33, 0.39, 0.17] },
  broom: { build: broom, min: [-0.16, 0, 0], max: [0.16, 0.76, 0.2] },
  firewood: { build: firewood, min: [-0.5, 0, -0.27], max: [0.5, 0.43, 0.27] },
  riceSack: { build: riceSack, min: [-0.5, 0, -0.25], max: [0.5, 0.73, 0.25] },
  coconutHeap: { build: coconutHeap, min: [-0.56, 0, -0.56], max: [0.56, 0.5, 0.56] },
  nilavilakku: { build: nilavilakku, min: [-0.17, 0, -0.17], max: [0.17, 1.1, 0.17], lamp: (o) => (lit(o, false) ? { light: 'nilavilakku', at: [0, 0.03 + wickHeight(num(o, 'height', 0.6)), 0], seed: num(o, 'seed', 0.31) } : null) },
  poojaShelf: { build: poojaShelf, min: [-0.36, 0.95, 0], max: [0.36, 1.62, 0.26], lamp: (o) => (lit(o, false) ? { light: 'nilavilakku', at: [0.24, num(o, 'y', 1.15) + 0.015 + wickHeight(0.3), 0.17], seed: num(o, 'seed', 0.29) } : null) },
  kindi: { build: kindi, min: [-0.08, 0, -0.08], max: [0.13, 0.21, 0.08] },
  sacredHeart: { build: sacredHeart, min: [-0.22, 1.45, 0], max: [0.27, 2.19, 0.12], lamp: (o) => ({ light: 'sacredHeart', at: [0, num(o, 'y', 1.85) - 0.32, 0.08], seed: num(o, 'seed', 0.05) }) },
  crucifix: { build: crucifix, min: [-0.1, 1.55, 0], max: [0.12, 1.91, 0.04] },
  calligraphy: { build: calligraphy, min: [-0.28, 1.6, 0], max: [0.28, 2.1, 0.06] },
  rehalQuran: { build: rehalQuran, min: [-0.16, 0, -0.12], max: [0.16, 0.21, 0.12] },
  prayerMatRolled: { build: prayerMatRolled, min: [-0.35, 0, -0.13], max: [0.35, 0.69, 0.06] },
  calendar: { build: calendar, min: [-0.22, 1.25, 0], max: [0.22, 1.98, 0.04] },
  wallClock: { build: wallClock, min: [-0.16, 1.94, 0], max: [0.16, 2.26, 0.05] },
  pendulumClock: { build: pendulumClock, min: [-0.18, 1.5, 0], max: [0.18, 2.3, 0.14] },
  familyPhotos: { build: familyPhotos, min: [-0.55, 1.75, 0], max: [0.55, 2.3, 0.12] },
  mirrorShelf: { build: mirrorShelf, min: [-0.21, 1.25, 0], max: [0.21, 1.77, 0.13] },
  tubeLight: { build: tubeLight, min: [-0.71, 2.36, 0], max: [0.63, 2.45, 0.07], lamp: (o) => (lit(o, true) ? { light: 'tube', at: [0, num(o, 'y', 2.4) - 0.1, 0.25], seed: num(o, 'seed', 0.13) } : null) },
  wallBulb: { build: wallBulb, min: [-0.06, 2.22, 0], max: [0.06, 2.37, 0.16], lamp: (o) => (lit(o, true) ? { light: flag(o, 'zero') ? 'zero' : 'bulb', at: [0, num(o, 'y', 2.3) - 0.08, 0.22], seed: num(o, 'seed', 0.17) } : null) },
  pendantBulb: { build: pendantBulb, min: [-0.05, -0.59, -0.05], max: [0.05, 0, 0.05], lamp: (o) => (lit(o, true) ? { light: 'bulb', at: [0, -num(o, 'drop', 0.45) - 0.15, 0], seed: num(o, 'seed', 0.19) } : null) },
  ceilingFan: { build: ceilingFan, min: [-0.61, -0.52, -0.61], max: [0.61, 0, 0.61] },
  switchBoard: { build: switchBoard, min: [-0.14, 1.27, 0], max: [0.14, 2.7, 0.06] },
  umbrella: { build: umbrellaNail, min: [-0.08, 0.75, 0], max: [0.08, 1.75, 0.13] },
  clothesLine: { build: clothesLine, min: [-1.2, 0.95, 0.27], max: [1.2, 1.98, 0.43] },
  teaGlass: { build: teaGlassOn, min: [-0.07, 0, -0.07], max: [0.07, 0.13, 0.07] },
  newspaper: { build: newspaperOn, min: [-0.24, 0, -0.24], max: [0.24, 0.02, 0.24] },
  radio: { build: radio, min: [-0.14, 0, -0.06], max: [0.23, 0.43, 0.06] },
  cassettePlayer: { build: cassettePlayer, min: [-0.22, 0, -0.06], max: [0.33, 0.43, 0.06] },
  invitations: { build: invitations, min: [-0.33, 1.7, 0], max: [0.33, 1.98, 0.07] },
  schoolBag: { build: schoolBagDown, min: [-0.17, 0, -0.07], max: [0.24, 0.41, 0.14] },
  slippers: { build: slippers, min: [-0.75, 0, -0.2], max: [0.75, 0.04, 0.5] },
  towelChair: { build: towelChair, min: [-0.26, 0, -0.29], max: [0.26, 0.95, 0.25] },
  payaRolled: { build: payaRolled, min: [-0.24, 0, 0], max: [0.24, 0.92, 0.26] },
  sleepingMat: { build: sleepingMat, min: [-0.95, 0, -0.52], max: [0.95, 0.1, 0.52] },
  mosquitoCoil: { build: mosquitoCoil, min: [-0.065, 0, -0.065], max: [0.065, 0.02, 0.065] },
  bharani: { build: bharani, min: [-0.17, 0, -0.17], max: [0.17, 0.43, 0.17] },
  chimmini: { build: chimmini, min: [-0.05, 0, -0.05], max: [0.05, 0.2, 0.05], lamp: (o) => (lit(o, true) ? { light: 'chimmini', at: [0, 0.12, 0], seed: num(o, 'seed', 0.27) } : null) },
};

/**
 * A lamp for the scene's light table, from a light in src/content/interiors.ts, at `at` in the
 * builder's current frame (inside a house's or a prop's `with`). `seed` matches the glowing
 * surface's flicker seed.
 */
export function interiorLamp(b: Builder, light: LightId, at: V3, seed = 0): Lamp {
  const l = INTERIOR_LIGHTS[light];

  return { position: b.worldPoint(at), color: [l.color[0], l.color[1], l.color[2]], intensity: l.intensity, range: l.range, kind: l.kind, seed };
}

/**
 * Builds prop `name` at `at`, `yaw` and returns its lamp, if it carries a lit one, placed where
 * its flame or bulb is: the one call the house shells need for a lit thing.
 */
export function placeProp(b: Builder, r: () => number, name: InteriorProp, at: V3, yaw: number, opts: Opts = {}): Lamp | null {
  const spec = INTERIOR_KIT[name];
  spec.build(b, r, at, yaw, opts);
  const l = spec.lamp?.(opts);

  if (!l) return null;
  let lamp: Lamp | null = null;
  b.with({ at, yaw }, () => {
    lamp = interiorLamp(b, l.light, l.at, l.seed);
  });

  return lamp;
}

/** One thing a room holds, rolled from its inventory: what, where, with which options. */
export interface Rolled {
  prop: InteriorProp;
  place: Place;
  opts: Opts;
}

/**
 * What a room of `kind` in a `house` of a `faith` household holds tonight, rolled from
 * ROOM_DRESS with the plot's own dice `r`: faith and kind filters applied, counts expanded, one
 * of each group. The shells place the result; the order is the inventory's (big things first).
 */
export function rollRoom(kind: RoomKind, house: HouseKind, faith: Faith, r: () => number): Rolled[] {
  const out: Rolled[] = [];
  const taken = new Set<string>();

  for (const it of ROOM_DRESS[kind].items) {
    if (it.faith && !it.faith.includes(faith)) continue;

    if (it.kinds && !it.kinds.includes(house)) continue;

    if (it.group && taken.has(it.group)) continue;

    if (r() >= it.p) continue;

    if (it.group) taken.add(it.group);
    const [lo, hi] = it.count ?? [1, 1];
    const n = lo + Math.floor(r() * (hi - lo + 1));

    for (let i = 0; i < n; i++) out.push({ prop: it.prop, place: it.place, opts: { ...it.opts, seed: Math.round(r() * 45) / 100 } });
  }

  return out;
}

/** The light a room has on at 7 PM, the first of its lights that rolls true, or none. */
export function rollRoomLight(kind: RoomKind, house: HouseKind, r: () => number) {
  for (const l of ROOM_DRESS[kind].lights) if ((!l.kinds || l.kinds.includes(house)) && r() < l.p) return l;

  return null;
}
