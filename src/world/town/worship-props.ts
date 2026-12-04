// The furnishings of the parish church and the old mosque (docs/research/kerala-church-mosque-
// interiors.md, authored values in WORSHIP in src/content/interiors.ts): the retablo, altar,
// altar rail, pulpit, statues, candle stands, Stations of the Cross, font, benches and mats of a
// Syro-Malabar church; the mimbar, mihrab dressing, prayer rows, clocks, prayer-time board,
// Quran shelf, teak pillars, carved ceiling and ablution taps of a Kerala mosque. Built at bake
// time into the buildings' own builders with their seeded dice `r`, never at play.
//
// As in interior-props.ts every builder draws in its own frame at `at` turned by `yaw`: the back
// (the side that goes to a wall) toward -z, the front +z, y up from the floor or wall foot it is
// mounted on. Big pieces are solid through the Builder; small things are built `open`. Colours
// vary per piece on the existing materials (per-vertex colour in the town's merged builder), so
// these add no meshes beyond the patterns the town already draws.

import { hex, P, type Builder, type Mat, type V3 } from '../../render/geo.ts';
import { M } from '../../content/world.ts';
import { rehalQuran } from './interior-props.ts';

const TAU = Math.PI * 2;
const pick = <T>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length) % xs.length]!;
const plain = (h: number, rough = 0.6): Mat => ({ color: hex(h), roughness: rough, pattern: P.PLAIN });
const paint = (h: number): Mat => ({ color: hex(h), roughness: 0.6, pattern: P.PAINT });
const wood = (h: number): Mat => ({ color: hex(h), roughness: 0.6, pattern: P.WOOD });
const cloth = (h: number): Mat => ({ color: hex(h), roughness: 0.9, pattern: P.CLOTH, doubleSided: true });
const glow = (pattern: number, emission: V3): Mat => ({ color: [0, 0, 0], roughness: 1, emission, pattern });
const dim = (m: Mat, k: number): Mat => ({ ...m, color: [m.color[0] * k, m.color[1] * k, m.color[2] * k] });

/** Gold leaf gone dull with a century of candle smoke, unevenly: a little darker piece by piece. */
const smoked = (r: () => number) => dim(M.gold, 0.62 + r() * 0.3);

export const W = {
  teak: M.teak,
  /** Old church and mosque teak, oiled and lacquered near black. */
  darkTeak: wood(0x3a2216),
  rosewood: wood(0x4a2a1c),
  brass: M.brass,
  gold: M.gold,
  iron: { color: hex(0x2a2826), roughness: 0.6, metallic: 0.7, pattern: P.STEEL } satisfies Mat,
  steel: M.steel,
  granite: M.granite,
  lime: { color: hex(0xe9e4d6), roughness: 0.85, pattern: P.PLASTER } satisfies Mat,
  /** The retablo's painted grounds behind the gilding: oxblood red and a deep green. */
  red: paint(0x5a1612),
  green: paint(0x1a3e2a),
  /** The chancel's painted ceiling: night blue. */
  blue: paint(0x1a2e5a),
  white: plain(0xe0dcd0, 0.4),
  linen: cloth(0xe6e2d6),
  wax: plain(0xe8e0c8, 0.5),
  sand: plain(0x8a7a5a, 0.9),
  paper: plain(0xd8d2c0, 0.9),
  print: plain(0x3a3836, 0.9),
  dark: M.dark,
  flame: M.flame,
  /** The glows the town already draws: the red bulb of the kit's Sacred Heart lamp, the tube. */
  redLamp: glow(P.BULB, [8, 0.6, 0.3]),
  tube: glow(P.TUBE, [5.5, 7, 7.5]),
  deadTube: plain(0xc8c8c0, 0.3),
} satisfies Record<string, Mat>;

const skin = (r: () => number) => plain(pick(r, [0xc8906a, 0xb07a58, 0xd0a080]), 0.5);

// ---------------------------------------------------------------- shared shapes

/** A flat disc facing +z at `c` (a clock face, a halo, a rosette). */
export function disc(b: Builder, mat: Mat, c: V3, rad: number, sides = 12) {
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * TAU;
    const a1 = ((i + 1) / sides) * TAU;
    b.tri(mat, c, [c[0] + Math.sin(a0) * rad, c[1] + Math.cos(a0) * rad, c[2]], [c[0] + Math.sin(a1) * rad, c[1] + Math.cos(a1) * rad, c[2]], [0, 0, 1]);
  }
}

/** The points of a round arch facing +z, from springing to springing, centred at x, `w` wide. */
const roundArch = (x: number, y: number, z: number, w: number, n = 8): V3[] =>
  Array.from({ length: n + 1 }, (_, i) => [x - Math.cos((Math.PI * i) / n) * (w / 2), y + Math.sin((Math.PI * i) / n) * (w / 2), z]);

/** A picture's figures: [x, y, half w, half h] as fractions of the picture's half sizes, a colour. */
type Fig = [number, number, number, number, Mat];

/** A framed picture flat on the wall facing +z, its frame `border` wide and 3 cm deep. */
export function framedPic(b: Builder, x: number, y: number, w: number, h: number, frame: Mat, ground: Mat, figs: Fig[], border = 0.03) {
  const hw = w / 2;
  const hh = h / 2;
  b.open(() => {
    b.box(frame, [x, y, 0.015], [hw + border, hh + border, 0.015]);
    b.plane(ground, [x - hw, y - hh, 0.032], [x + hw, y - hh, 0.032], [x + hw, y + hh, 0.032], [x - hw, y + hh, 0.032], [0, 0, 1]);

    for (const [fx, fy, fw, fh, m] of figs) {
      const cx = x + fx * hw;
      const cy = y + fy * hh;
      b.plane(m, [cx - fw * hw, cy - fh * hh, 0.034], [cx + fw * hw, cy - fh * hh, 0.034], [cx + fw * hw, cy + fh * hh, 0.034], [cx - fw * hw, cy + fh * hh, 0.034], [0, 0, 1]);
    }
  });
}

/**
 * A painted wooden statue `h` tall standing at the origin facing +z: the robe to the feet, the
 * mantle over the shoulders open down the front (the robe showing), hands joined or one raised,
 * the head with its hair or veil, and a gilt halo or crown.
 */
export function figure(b: Builder, r: () => number, h: number, robe: Mat, mantle: Mat, o: { crown?: boolean; veil?: boolean; staff?: boolean } = {}) {
  const k = h / 1.5;
  b.open(() => {
    b.lathe(robe, [0, 0, 0], [[0.15 * k, 0], [0.16 * k, 0.05 * k], [0.13 * k, 0.5 * k], [0.1 * k, 0.85 * k], [0.12 * k, 1.1 * k], [0.13 * k, 1.22 * k], [0.06 * k, 1.3 * k], [0, 1.3 * k]], 10);
    // The mantle: a cone from the shoulders to the knees, the robe's front panel standing proud of it
    b.lathe(mantle, [0, 0.42 * k, -0.012 * k], [[0.165 * k, 0], [0.15 * k, 0.35 * k], [0.13 * k, 0.7 * k], [0.142 * k, 0.82 * k], [0.08 * k, 0.88 * k], [0, 0.88 * k]], 10);
    b.box(robe, [0, 0.78 * k, 0.13 * k], [0.05 * k, 0.4 * k, 0.03 * k]);
    const face = skin(r);
    b.blob(face, [0, 1.38 * k, 0.01 * k], [0.065 * k, 0.085 * k, 0.07 * k], 8, 5);
    b.blob(o.veil ? mantle : plain(pick(r, [0x2a1e16, 0x4a3020]), 0.7), [0, 1.41 * k, -0.012 * k], [0.072 * k, 0.088 * k, 0.07 * k], 8, 5);
    // Hands joined at the breast, or the right raised in blessing
    b.blob(face, [0, 1.0 * k, 0.15 * k], [0.03 * k, 0.045 * k, 0.03 * k], 6, 4);

    if (o.staff) b.bar(dim(M.teak, 0.7), [0.13 * k, 0.05 * k, 0.12 * k], [0.15 * k, 1.75 * k, 0.12 * k], 0.012 * k);

    if (o.crown) {
      b.lathe(M.gold, [0, 1.47 * k, -0.01 * k], [[0.05 * k, 0], [0.065 * k, 0.07 * k], [0.03 * k, 0.09 * k], [0, 0.11 * k]], 8);
    } else {
      b.with({ at: [0, 1.4 * k, -0.08 * k], yaw: 0 }, () => disc(b, M.gold, [0, 0, 0], 0.13 * k, 12));
    }
  });
}

// ---------------------------------------------------------------- the church

/**
 * A church bench of the 1960s kind, 0.45 m to the seat, a plain back to 0.85 m, three end and
 * middle boards for legs, a kneeling rail at the back for the row behind (`kneeler`), `len` long. The sitter
 * faces +z (turn it to the altar). Old teak, the seat rubbed pale in the middle.
 */
export function churchBench(b: Builder, r: () => number, at: V3, yaw: number, len: number, kneeler = true) {
  const w = dim(pick(r, [W.teak, W.rosewood, W.darkTeak]), 0.85 + r() * 0.2);
  const hl = len / 2;
  b.with({ at, yaw }, () => {
    b.box(w, [0, 0.43, 0], [hl, 0.022, 0.19]);
    b.open(() => b.box(dim(w, 1.15), [0, 0.453, 0.02], [hl * 0.6, 0.001, 0.12]));
    b.box(w, [0, 0.72, -0.2], [hl, 0.1, 0.018]);
    b.box(w, [0, 0.86, -0.19], [hl + 0.02, 0.018, 0.035]);

    for (const x of [-hl + 0.05, 0, hl - 0.05]) b.box(w, [x, 0.21, -0.04], [0.025, 0.21, 0.17]);
    b.box(w, [0, 0.12, -0.04], [hl - 0.05, 0.03, 0.012]);

    // The kneeler behind, on its two brackets
    if (kneeler) b.open(() => {
      b.box(w, [0, 0.15, -0.42], [hl - 0.08, 0.025, 0.06]);

      for (const x of [-hl + 0.1, hl - 0.1]) b.box(w, [x, 0.08, -0.33], [0.02, 0.08, 0.12]);
    });
  });
}

/**
 * A mat laid flat on the floor, `hw` by `hd` (half sizes): screwpine or coir in its own colour, a
 * darker binding round the edge, now and then a second one half over it, or one rolled.
 */
export function floorMat(b: Builder, r: () => number, at: V3, yaw: number, hw: number, hd: number, colour: number) {
  const m = cloth(colour);
  const edge = dim(m, 0.7);
  b.open(() => b.with({ at, yaw }, () => {
    const y = 0.008 + r() * 0.003;
    b.plane(m, [-hw, y, -hd], [hw, y, -hd], [hw, y, hd], [-hw, y, hd], [0, 1, 0]);

    for (const s of [-1, 1]) b.plane(edge, [-hw, y + 0.002, s * hd - 0.03], [hw, y + 0.002, s * hd - 0.03], [hw, y + 0.002, s * hd + 0.005], [-hw, y + 0.002, s * hd + 0.005], [0, 1, 0]);
  }));
}

/**
 * The altar rail along x at the chancel's edge, `hw` each side of a `gate` gap: turned teak
 * balusters at 0.2 m under a broad top rail with its white cloth for communion, `h` high, and a
 * base rail on the floor. Solid; the gap stays open.
 */
export function altarRail(b: Builder, at: V3, hw: number, gate: number, h: number) {
  const w = W.darkTeak;
  b.with({ at, yaw: 0 }, () => {
    for (const s of [-1, 1]) {
      const x0 = s * gate / 2;
      const x1 = s * hw;
      const mx = (x0 + x1) / 2;
      const len = Math.abs(x1 - x0) / 2;
      b.box(w, [mx, h - 0.04, 0], [len, 0.04, 0.1]);
      b.open(() => {
        b.box(W.linen, [mx, h + 0.003, 0.02], [len - 0.02, 0.003, 0.1]);
        b.box(w, [mx, 0.04, 0], [len, 0.04, 0.07]);
        const n = Math.floor((len * 2) / 0.2);

        for (let i = 0; i <= n; i++) {
          const x = Math.min(x0, x1) + (i * len * 2) / n;
          b.lathe(w, [x, 0.08, 0], [[0.035, 0], [0.03, 0.08], [0.05, 0.22], [0.022, 0.42], [0.03, 0.56], [0.02, 0.62], [0.035, h - 0.16], [0, h - 0.16]], 6);
        }
      });

      // The newel posts at the gate and the ends, with brass knobs
      for (const x of [x0, x1]) {
        b.box(w, [x, h / 2, 0], [0.06, h / 2, 0.08]);
        b.open(() => b.lathe(W.brass, [x, h, 0], [[0.04, 0], [0.05, 0.04], [0.02, 0.08], [0, 0.1]], 8));
      }

      b.block([mx, h / 2, 0], [len, h / 2, 0.08]);
    }
  });
}

/**
 * A twisted (Solomonic) column from y0 to y1, its shaft two gilt strands wound round a red core,
 * a turned base and a capital. Small things: not solid.
 */
function solomonic(b: Builder, r: () => number, x: number, y0: number, y1: number, z: number, rad: number) {
  const g = smoked(r);
  b.open(() => {
    b.lathe(g, [x, y0, z], [[rad * 1.5, 0], [rad * 1.5, 0.06], [rad * 1.2, 0.1], [rad * 1.3, 0.14], [rad, 0.16], [0, 0.16]], 8);
    b.tube(W.red, [x, y0 + 0.16, z], rad * 0.55, rad * 0.55, y1 - y0 - 0.36, 6);
    const n = 18;
    const turns = 3;

    for (const ph of [0, Math.PI]) {
      const pts: V3[] = Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n;
        const a = t * turns * TAU + ph;

        return [x + Math.cos(a) * rad * 0.55, y0 + 0.16 + t * (y1 - y0 - 0.36), z + Math.sin(a) * rad * 0.55];
      });

      b.sweep(g, pts, pts.map(() => rad * 0.42), 5);
    }

    b.lathe(g, [x, y1 - 0.2, z], [[rad * 0.9, 0], [rad * 1.1, 0.06], [rad * 1.4, 0.13], [rad * 1.7, 0.17], [rad * 1.7, 0.2], [0, 0.2]], 8);
  });
}

/** A niche in a retablo face (at z = 0): a dark ground, its round head with a gilt scallop hood, a corbel, a saint. */
function niche(b: Builder, r: () => number, x: number, y0: number, w: number, h: number, ground: Mat, saint: (() => void) | null) {
  const g = smoked(r);
  const hw = w / 2;
  const spring = y0 + h - hw;
  b.open(() => {
    b.plane(ground, [x - hw, y0, 0.01], [x + hw, y0, 0.01], [x + hw, spring, 0.01], [x - hw, spring, 0.01], [0, 0, 1]);
    // The scallop shell in the head: gilt ribs fanned from the springing's centre
    const head = roundArch(x, spring, 0.012, w, 8);

    for (let i = 0; i + 1 < head.length; i++) b.tri(i % 2 ? g : dim(g, 0.75), [x, spring, 0.03], head[i]!, head[i + 1]!, [0, 0, 1]);
    b.sweep(g, roundArch(x, spring, 0.06, w + 0.08, 10), Array(11).fill(0.035), 5);

    for (const s of [-1, 1]) b.box(g, [x + s * (hw + 0.04), (y0 + spring) / 2, 0.05], [0.035, (spring - y0) / 2, 0.035]);
    // The corbel the saint stands on
    b.lathe(g, [x, y0 - 0.02, 0.14], [[0.04, 0], [0.12, 0.06], [0.16, 0.1], [0.16, 0.13], [0, 0.13]], 8);
  });

  if (saint) b.with({ at: [x, y0 + 0.11, 0.14], yaw: 0 }, saint);
}

/**
 * The retablo: the carved and gilded wooden screen filling the chancel's end wall, `hw` each side
 * of the middle, from `y0` (the chancel floor) to `y1` (its ceiling), facing +z at the origin. A
 * predella behind the altar; two tiers of round-headed niches between twisted columns, the
 * patron saint in the great middle niche of the lower tier, Mary over him, four saints either
 * side; heavy gilt cornices; a crown of scrolls round the crucifix in its sunburst at the top.
 */
export function retablo(b: Builder, r: () => number, at: V3, hw: number, y0: number, y1: number, patron: { robe: number; mantle: number }) {
  b.with({ at, yaw: 0 }, () => {
    // The carcass: the boarded back, solid to the walker, the wall behind the chancel
    b.box(W.red, [0, (y0 + y1) / 2, -0.15], [hw, (y1 - y0) / 2, 0.15], 'z-');
    const P0 = y0 + 1.05;
    const T1 = P0 + 2.0;
    const T2 = T1 + 0.2 + 1.6;
    const g = () => smoked(r);
    // The predella: gilt panels in mouldings behind the altar, the tabernacle's niche in the middle
    b.box(g(), [0, P0 - 0.04, 0.12], [hw, 0.05, 0.12]);
    b.box(W.green, [0, (y0 + P0) / 2, 0.02], [hw, (P0 - y0) / 2 - 0.05, 0.02]);
    b.open(() => {
      for (let i = 0; i < 6; i++) {
        const x = -hw + 0.5 + (i * (hw * 2 - 1)) / 5;
        b.box(g(), [x, (y0 + P0) / 2 + 0.05, 0.05], [0.22, 0.3, 0.012]);
        b.box(W.red, [x, (y0 + P0) / 2 + 0.05, 0.063], [0.17, 0.25, 0.002]);
        b.blob(g(), [x, (y0 + P0) / 2 + 0.05, 0.07], [0.06, 0.06, 0.03], 6, 3);
      }
    });

    // The columns and niches of the two tiers: outer niches at +-1.5, the middle 1.4 wide
    const cols = [-2.2, -0.85, 0.85, 2.2];
    const saintsHue = [0x8a2a1a, 0x2a4a7a, 0x5a3a6a, 0xa86a2a, 0x2a5a3a, 0x7a1a2a];

    for (const [yb, yt, tier] of [[P0 + 0.05, T1, 0], [T1 + 0.2, T2, 1]] as const) {
      for (const x of cols) solomonic(b, r, x, yb, yt, 0.22, 0.075);
      // The gilt pilaster strips behind the columns
      b.open(() => {
        for (const x of cols) b.box(g(), [x, (yb + yt) / 2, 0.06], [0.14, (yt - yb) / 2, 0.06]);
      });

      for (const s of [-1, 1]) {
        const hue = saintsHue[(tier * 2 + (s > 0 ? 1 : 0)) % saintsHue.length]!;
        niche(b, r, s * 1.525, yb + 0.15, 0.85, yt - yb - 0.3, W.red, () => figure(b, r, tier ? 0.85 : 1.0, paint(hue), paint(saintsHue[(tier * 3 + (s > 0 ? 2 : 4)) % saintsHue.length]!), { staff: r() < 0.4 }));
        // The wings beyond the outer columns: gilt scrolls on the green
        b.open(() => {
          b.box(W.green, [s * (2.2 + (hw - 2.2) / 2 + 0.07), (yb + yt) / 2, 0.02], [(hw - 2.2) / 2 - 0.07, (yt - yb) / 2, 0.02]);
          const sx = s * (2.35 + (hw - 2.35) * 0.4);

          const pts: V3[] = Array.from({ length: 9 }, (_, i) => {
            const t = i / 8;

            return [sx + s * Math.sin(t * TAU * 0.75) * 0.18, yb + 0.15 + t * (yt - yb - 0.3), 0.06 + Math.cos(t * TAU * 0.75) * 0.03];
          });

          b.sweep(g(), pts, pts.map((_, i) => 0.03 + (i % 2) * 0.015), 5);
        });
      }

      if (tier === 0) niche(b, r, 0, yb + 0.15, 1.3, yt - yb - 0.25, W.green, () => figure(b, r, 1.35, paint(patron.robe), paint(patron.mantle), { staff: true }));
      else niche(b, r, 0, yb + 0.12, 1.2, yt - yb - 0.2, W.blue, () => figure(b, r, 1.15, paint(0xe8e4dc), paint(0x2a5aa8), { crown: true, veil: true }));

      // The cornice over the tier: a broad gilt shelf, its frieze, the egg-and-dart of blobs
      b.box(g(), [0, yt + 0.06, 0.2], [hw + 0.06, 0.06, 0.2]);
      b.open(() => {
        b.box(W.red, [0, yt + 0.15, 0.12], [hw + 0.02, 0.03, 0.12]);
        b.box(g(), [0, yt + 0.2, 0.22], [hw + 0.08, 0.02, 0.22]);

        for (let x = -hw + 0.15; x < hw; x += 0.3) b.blob(g(), [x, yt + 0.15, 0.25], [0.04, 0.03, 0.02], 5, 3);
      });
    }

    // The crown: the crucifix in a gilt sunburst inside an arched frame, scrolls stepping down to the sides
    const cy = (T2 + 0.25 + y1) / 2;
    const ch = Math.min(1.0, y1 - T2 - 0.35);
    b.open(() => {
      b.box(W.green, [0, cy, 0.02], [1.6, (y1 - T2 - 0.25) / 2, 0.02]);
      b.sweep(g(), roundArch(0, T2 + 0.3, 0.08, 1.5, 10).map(([x, y, z]): V3 => [x, T2 + 0.3 + (y - T2 - 0.3) * ((y1 - T2 - 0.4) / 0.75), z]), Array(11).fill(0.04), 5);

      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU;
        const len = i % 2 ? 0.28 : 0.4;
        b.tri(g(), [Math.cos(a + 0.06) * 0.08, cy + Math.sin(a + 0.06) * 0.08, 0.06], [Math.cos(a - 0.06) * 0.08, cy + Math.sin(a - 0.06) * 0.08, 0.06], [Math.cos(a) * len, cy + Math.sin(a) * len, 0.06], [0, 0, 1]);
      }

      b.box(W.darkTeak, [0, cy - 0.05, 0.1], [0.025, ch * 0.45, 0.02]);
      b.box(W.darkTeak, [0, cy + ch * 0.18, 0.1], [ch * 0.25, 0.025, 0.02]);
      b.box(plain(0xd8ccb0, 0.5), [0, cy + 0.0, 0.125], [0.018, ch * 0.18, 0.008]);
      b.box(plain(0xd8ccb0, 0.5), [0, cy + ch * 0.17, 0.125], [ch * 0.2, 0.012, 0.006]);

      for (const s of [-1, 1]) {
        const pts: V3[] = [[s * 1.65, T2 + 0.35, 0.08], [s * 2.2, T2 + 0.45, 0.1], [s * 2.6, T2 + 0.3, 0.08], [s * (hw - 0.1), T2 + 0.25, 0.06]];
        b.sweep(g(), pts, [0.06, 0.08, 0.06, 0.03], 5);
        b.blob(g(), [s * 1.7, T2 + 0.6, 0.1], [0.09, 0.12, 0.05], 6, 4);
        // A pair of urn finials on the cornice
        b.lathe(g(), [s * 2.2, T2 + 0.22, 0.25], [[0.06, 0], [0.1, 0.1], [0.07, 0.2], [0.03, 0.25], [0.05, 0.3], [0, 0.38]], 8);
      }
    });
  });
}

/**
 * The altar against the retablo: a block 2.4 x 0.9 m, 1 m high, under its linen with the lace
 * hanging at the front and an embroidered frontal; the step (gradine) at the back with six tall
 * brass candlesticks, unlit; the gilt tabernacle in the middle with its domed top and the cross
 * on it; the missal on its stand; brass vases of white flowers going over.
 */
export function altar(b: Builder, r: () => number, at: V3) {
  b.with({ at, yaw: 0 }, () => {
    b.box(W.lime, [0, 0.5, 0], [1.2, 0.5, 0.45]);
    b.open(() => {
      b.box(W.linen, [0, 1.005, 0.01], [1.24, 0.006, 0.47]);
      b.plane(W.linen, [-1.24, 0.75, 0.482], [1.24, 0.75, 0.482], [1.24, 1.0, 0.482], [-1.24, 1.0, 0.482], [0, 0, 1]);
      b.plane(cloth(0x8a1a1a), [-0.9, 0.08, 0.455], [0.9, 0.08, 0.455], [0.9, 0.74, 0.455], [-0.9, 0.74, 0.455], [0, 0, 1]);
      b.box(smoked(r), [0, 0.42, 0.46], [0.03, 0.22, 0.004]);
      b.box(smoked(r), [0, 0.5, 0.46], [0.14, 0.03, 0.004]);
      // The gradine at the back, the candlesticks on it
      b.box(smoked(r), [0, 1.08, -0.33], [1.1, 0.07, 0.1]);

      for (let i = 0; i < 6; i++) {
        const x = (i < 3 ? -1 : 1) * (0.42 + (i % 3) * 0.26);
        const tall = 0.55 - (i % 3) * 0.06;
        b.lathe(W.brass, [x, 1.15, -0.33], [[0.07, 0], [0.06, 0.03], [0.025, 0.08], [0.04, 0.14], [0.015, 0.2], [0.02, tall * 0.6], [0.012, tall * 0.9], [0.04, tall], [0, tall]], 8);
        b.tube(W.wax, [x, 1.15 + tall, -0.33], 0.014, 0.014, 0.18 + r() * 0.08, 6, { cap: true });
      }

      // Brass vases of jasmine and white lilies
      for (const s of [-1, 1]) {
        b.lathe(W.brass, [s * 0.95, 1.01, 0.1], [[0.05, 0], [0.08, 0.08], [0.05, 0.18], [0.07, 0.24], [0, 0.24]], 8);

        for (let k = 0; k < 7; k++) b.blob(W.white, [s * 0.95 + (r() - 0.5) * 0.2, 1.3 + r() * 0.15, 0.1 + (r() - 0.5) * 0.15], [0.035, 0.03, 0.035], 4, 3);
      }

      // The missal stand and the book open on it, its ribbons hanging
      b.quad(W.brass, [0.35, 1.02, 0.2], [0.65, 1.02, 0.2], [0.65, 1.14, 0.05], [0.35, 1.14, 0.05], [0, 1, 1]);
      b.quad(W.paper, [0.37, 1.035, 0.2], [0.63, 1.035, 0.2], [0.63, 1.15, 0.06], [0.37, 1.15, 0.06], [0, 1, 1]);
      b.bar(cloth(0xb81a1a), [0.5, 1.035, 0.2], [0.5, 0.96, 0.22], 0.004);
    });
    // The tabernacle: a gilt cupboard 0.5 m wide with its veiled door, a dome, a cross
    const g = smoked(r);
    b.box(g, [0, 1.36, -0.2], [0.26, 0.3, 0.2]);
    b.open(() => {
      b.box(dim(g, 1.2), [0, 1.33, 0.005], [0.14, 0.2, 0.006]);
      b.box(cloth(0xe6e2d6), [0, 1.36, 0.012], [0.1, 0.16, 0.003]);

      for (const s of [-1, 1]) b.lathe(g, [s * 0.24, 1.06, 0.01], [[0.03, 0], [0.025, 0.3], [0.035, 0.55], [0, 0.6]], 6);
      b.lathe(g, [0, 1.66, -0.2], [[0.26, 0], [0.24, 0.06], [0.18, 0.18], [0.08, 0.28], [0.03, 0.32], [0, 0.34]], 10);
      b.box(g, [0, 2.1, -0.2], [0.012, 0.1, 0.012]);
      b.box(g, [0, 2.14, -0.2], [0.05, 0.012, 0.012]);
    });
  });
}

/**
 * The sanctuary lamp hung on its chains from `top` (a ceiling point above `at`): a brass bowl
 * holding the red glass with the candle burning in it. Returns the glass's centre in the world.
 */
export function sanctuaryLamp(b: Builder, at: V3, top: number, seed: number): V3 {
  const [x, y, z] = at;
  b.open(() => {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      b.bar(W.brass, [x + Math.cos(a) * 0.13, y + 0.06, z + Math.sin(a) * 0.13], [x, y + 0.55, z], 0.003);
    }

    b.bar(W.brass, [x, y + 0.55, z], [x, top, z], 0.004);
    b.lathe(W.brass, [x, y + 0.5, z], [[0, 0], [0.04, 0.02], [0.03, 0.06], [0, 0.08]], 8);
    b.lathe(W.brass, [x, y - 0.12, z], [[0, 0], [0.03, 0.02], [0.08, 0.08], [0.15, 0.14], [0.16, 0.17], [0.13, 0.17]], 12);
    b.lathe(W.brass, [x, y - 0.18, z], [[0, 0], [0.025, 0.02], [0.012, 0.07], [0, 0.07]], 6);
    b.seeded(seed, () => b.blob(W.redLamp, [x, y + 0.08, z], [0.05, 0.07, 0.05], 8, 4));
  });

  return b.worldPoint([x, y + 0.08, z]);
}

/**
 * The candle stand before a statue: a black iron frame 0.9 m high carrying a sloped tray of sand
 * 0.8 x 0.35 m with a dozen thin candles stuck in it at all heights, most burning, some burnt
 * down to stubs, wax gone over the tray's lip. Returns where its light sits.
 */
export function candleStand(b: Builder, r: () => number, at: V3, yaw: number, seed: number): V3 {
  let light: V3 = at;
  b.with({ at, yaw }, () => {
    light = b.worldPoint([0, 1.1, 0.1]);
    b.box(W.iron, [0, 0.45, 0], [0.4, 0.45, 0.16]);
    b.open(() => {
      b.box(W.sand, [0, 0.905, 0], [0.38, 0.006, 0.15]);
      b.seeded(seed, () => {
        for (let i = 0; i < 14; i++) {
          const x = -0.34 + (i % 7) * 0.113 + (r() - 0.5) * 0.03;
          const z = i < 7 ? -0.07 : 0.06;
          const h = 0.03 + r() * 0.18;
          b.tube(W.wax, [x, 0.91, z], 0.01, 0.01, h, 6, { cap: true });

          if (r() < 0.75) b.flame(W.flame, [x, 0.91 + h + 0.005, z], 0.04);
        }
      });

      for (let i = 0; i < 6; i++) b.blob(W.wax, [-0.36 + r() * 0.72, 0.9, 0.16], [0.02, 0.025, 0.01], 4, 2);
    });
  });

  return light;
}

/** A statue on its pedestal: a granite or plastered block 0.9 m, a moulded top, the figure on it. */
export function statue(b: Builder, r: () => number, at: V3, yaw: number, spec: { robe: number; mantle: number; crown: boolean; height: number }, veil: boolean) {
  b.with({ at, yaw }, () => {
    b.box(W.lime, [0, 0.45, 0], [0.3, 0.45, 0.3]);
    b.open(() => {
      b.box(dim(W.lime, 0.85), [0, 0.92, 0], [0.34, 0.03, 0.34]);
      b.box(dim(W.lime, 0.85), [0, 0.04, 0], [0.34, 0.04, 0.34]);

      // A garland of plastic flowers over the pedestal's top and a rosary hung on the hands
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        b.blob(pick(r, [paint(0xd84a2a), paint(0xe8c040), W.white]), [-0.3 + t * 0.6, 0.9 - Math.sin(t * Math.PI) * 0.2, 0.33], [0.03, 0.03, 0.02], 4, 2);
      }
    });
    b.with({ at: [0, 0.95, 0], yaw: 0 }, () => figure(b, r, spec.height, paint(spec.robe), paint(spec.mantle), { crown: spec.crown, veil, staff: !veil }));
  });
}

/**
 * The pulpit on the nave's arcade, its back to the pillar (-z): an octagonal teak tub 1 m high
 * on a turned stem, its floor at 1.5 m, gilt panels round it; the sounding board over it; a
 * narrow stair rising along +x. The walker is kept out of it.
 */
export function pulpit(b: Builder, r: () => number, at: V3, yaw: number) {
  const w = W.darkTeak;
  b.with({ at, yaw }, () => {
    b.block([0.4, 1.0, 0.45], [1.15, 1.0, 0.5]);
    b.open(() => {
      b.lathe(w, [0, 0, 0.45], [[0.2, 0], [0.12, 0.1], [0.08, 0.6], [0.14, 1.1], [0.45, 1.45], [0.5, 1.5], [0.48, 2.5], [0.54, 2.55], [0, 2.55]], 8);

      // Gilt panel mouldings round the tub
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + TAU / 16;

        if (Math.cos(a) < -0.5) continue;
        b.with({ at: [Math.sin(a) * 0.5, 0, 0.45 + Math.cos(a) * 0.5], yaw: a }, () => b.box(smoked(r), [0, 2.0, 0.005], [0.12, 0.3, 0.008]));
      }

      b.box(W.linen, [0, 2.56, 0.85], [0.3, 0.005, 0.12]);
      // The sounding board on its back post
      b.box(w, [0, 3.0, 0.02], [0.08, 1.0, 0.04]);
      b.lathe(w, [0, 3.8, 0.45], [[0.62, 0], [0.62, 0.08], [0.3, 0.2], [0.08, 0.35], [0, 0.35]], 8);
      b.lathe(smoked(r), [0, 4.15, 0.45], [[0.05, 0], [0.07, 0.08], [0.02, 0.16], [0, 0.24]], 6);

      // The stair: six steps up along +x to the tub's door, a rail on its posts
      for (let i = 0; i < 6; i++) b.box(w, [0.55 + (5 - i) * 0.24, 0.125 + i * 0.125, 0.75], [0.12, 0.125 + i * 0.125, 0.25]);
      b.bar(w, [1.85, 0.95, 1.0], [0.55, 2.4, 1.0], 0.025);
      b.bar(w, [1.85, 0.0, 1.0], [1.85, 0.95, 1.0], 0.025);
    });
  });
}

/** The fourteen Stations of the Cross: where Christ is in each, and how many stand round him. */
const STATION_SCENE = (n: number, r: () => number): Fig[] => {
  const robe = paint(0xc8b8a8);
  const red = paint(0x8a1a1a);
  const cross = wood(0x4a3020);
  const sky = n >= 12 ? paint(0x3a3a4a) : paint(0x6a8aa8);
  const figs: Fig[] = [[0, 0.55, 1, 0.45, sky], [0, -0.6, 1, 0.4, paint(0x7a6a4a)]];
  const cx = -0.3 + r() * 0.6;

  if (n >= 11) {
    // On the cross, taken down, laid in the tomb
    figs.push([cx, 0.05, 0.06, 0.8, cross], [cx, 0.45, 0.5, 0.05, cross], [cx, 0.15, 0.08, 0.35, robe]);
  } else {
    // Carrying the cross, fallen under it, meeting his mother, the women, Veronica
    const fallen = n === 3 || n === 7 || n === 9;
    figs.push([cx, fallen ? -0.35 : -0.05, 0.12, fallen ? 0.15 : 0.45, red], [cx, fallen ? -0.2 : 0.42, 0.07, 0.08, robe]);

    if (n > 1) figs.push([cx + 0.15, fallen ? -0.15 : 0.2, 0.5, 0.05, cross]);
  }

  const others = 1 + Math.floor(r() * 3);

  for (let i = 0; i < others; i++) {
    const ox = (i % 2 ? 1 : -1) * (0.45 + r() * 0.35);
    figs.push([ox, -0.1, 0.12, 0.42, paint(pick(r, [0x2a4a7a, 0x6a5a3a, 0x8a6a2a, 0x4a4a4a, 0x7a2a4a]))], [ox, 0.37, 0.07, 0.08, skin(r)]);
  }

  return figs;
};

/** A Station of the Cross on the wall at 2.2 m: a carved dark frame 0.45 x 0.55 m, the scene, the little cross above. */
export function station(b: Builder, r: () => number, at: V3, yaw: number, n: number) {
  b.with({ at, yaw }, () => {
    framedPic(b, 0, 2.2, 0.42, 0.52, W.darkTeak, paint(0x8a7a5a), STATION_SCENE(n, r), 0.05);
    b.open(() => {
      b.box(smoked(r), [0, 2.2, 0.03], [0.24, 0.3, 0.004]);
      b.box(W.darkTeak, [0, 2.6, 0.02], [0.012, 0.07, 0.012]);
      b.box(W.darkTeak, [0, 2.62, 0.02], [0.04, 0.012, 0.012]);
    });
  });
}

/** The baptismal font by the door: a granite bowl on a stem 1 m high, its wooden lid and brass knob. */
export function font(b: Builder, at: V3) {
  b.with({ at, yaw: 0 }, () => {
    b.lathe(W.granite, [0, 0, 0], [[0.35, 0], [0.35, 0.1], [0.22, 0.16], [0.13, 0.25], [0.12, 0.62], [0.2, 0.7], [0.38, 0.82], [0.42, 0.95], [0.4, 0.98], [0, 0.98]], 12);
    b.open(() => {
      b.lathe(W.darkTeak, [0, 0.98, 0], [[0.43, 0], [0.43, 0.04], [0.3, 0.1], [0.08, 0.16], [0, 0.16]], 12);
      b.lathe(W.brass, [0, 1.13, 0], [[0.03, 0], [0.04, 0.03], [0, 0.07]], 6);
    });
  });
}

/**
 * The table by the door with what the parish leaves on it: stacks of the hymn and prayer books in
 * their maroon and black covers, rosaries in a heap, the box of candles for sale, the register;
 * the notice board on the wall above with the week's notices and a calendar.
 */
export function bookTable(b: Builder, r: () => number, at: V3, yaw: number) {
  const w = pick(r, [W.teak, W.rosewood]);
  b.with({ at, yaw }, () => {
    b.box(w, [0, 0.74, 0.3], [0.6, 0.02, 0.28]);

    for (const [x, z] of [[-0.55, 0.06], [0.55, 0.06], [-0.55, 0.54], [0.55, 0.54]] as const) b.box(w, [x, 0.36, z], [0.025, 0.36, 0.025]);
    b.open(() => {
      for (let s = 0; s < 4; s++) {
        const n = 3 + Math.floor(r() * 6);
        const cover = paint(pick(r, [0x5a1a1a, 0x1e1c1a, 0x2a3a5a, 0x6a1a2a]));

        for (let i = 0; i < n; i++) b.box(i % 3 === 2 ? dim(cover, 0.8) : cover, [-0.42 + s * 0.24 + (r() - 0.5) * 0.02, 0.77 + i * 0.024, 0.3 + (r() - 0.5) * 0.03], [0.07, 0.011, 0.1]);
      }

      // Rosaries in a heap: little loops of beads, a cross at each tail
      for (let k = 0; k < 4; k++) {
        const cx = 0.3 + (r() - 0.5) * 0.2;
        const cz = 0.15 + r() * 0.15;
        const bead = plain(pick(r, [0x3a2a2a, 0xd8d0c0, 0x5a3a6a, 0x2a2a3a]), 0.4);

        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * TAU;
          b.box(bead, [cx + Math.cos(a) * 0.05, 0.765, cz + Math.sin(a) * 0.035], [0.005, 0.005, 0.005]);
        }

        b.box(M.brass, [cx, 0.763, cz + 0.07], [0.006, 0.002, 0.014]);
      }

      b.box(paint(0xd8c890), [0.45, 0.82, 0.42], [0.1, 0.06, 0.06]);
      b.box(W.paper, [0.0, 0.77, 0.5], [0.16, 0.012, 0.08]);
      // The notice board, its papers pinned at angles
      b.box(w, [0, 1.65, 0.015], [0.55, 0.38, 0.015]);
      b.box(plain(0x4a3a2a, 0.9), [0, 1.65, 0.031], [0.5, 0.33, 0.002]);

      for (let i = 0; i < 6; i++) {
        const x = -0.38 + (i % 3) * 0.38 + (r() - 0.5) * 0.06;
        const y = 1.8 - Math.floor(i / 3) * 0.3 + (r() - 0.5) * 0.04;
        b.with({ at: [x, y, 0.035], yaw: 0 }, () => b.plane(pick(r, [W.paper, plain(0xe8e0a8, 0.9), plain(0xc8d8e0, 0.9)]), [-0.09, -0.12, 0], [0.09, -0.12, 0], [0.09, 0.12, 0], [-0.09, 0.12, 0], [0, 0, 1]));
      }
    });
  });
}

/**
 * The offering box (nercha petti) by the door: an iron-strapped teak box with its slot and
 * padlock on a turned post 0.9 m high, chained to the pillar or wall behind.
 */
export function offeringBox(b: Builder, r: () => number, at: V3, yaw: number) {
  const w = pick(r, [W.darkTeak, W.rosewood]);
  b.with({ at, yaw }, () => {
    b.lathe(w, [0, 0, 0], [[0.16, 0], [0.12, 0.06], [0.06, 0.12], [0.05, 0.75], [0.1, 0.8], [0, 0.8]], 8);
    b.box(w, [0, 0.98, 0], [0.2, 0.18, 0.16]);
    b.open(() => {
      for (const x of [-0.14, 0.14]) b.box(W.iron, [x, 0.98, 0], [0.015, 0.185, 0.165]);
      b.box(W.dark, [0, 1.165, 0], [0.08, 0.002, 0.008]);
      b.box(W.brass, [0, 0.93, 0.17], [0.025, 0.035, 0.01]);
      b.bar(W.iron, [0.2, 0.9, -0.05], [0.2, 0.6, -0.22], 0.006);
    });
  });
}

/**
 * Someone's things left by a pillar where he sits after isha: a Quran open on its rehal on the
 * floor, his white cap beside it, the string of prayer beads, a folded towel.
 */
export function readerPlace(b: Builder, r: () => number, at: V3, yaw: number) {
  rehalQuran(b, r, at, yaw);
  b.open(() => b.with({ at, yaw }, () => {
    b.lathe(W.white, [0.32, 0, -0.05], [[0.09, 0], [0.09, 0.05], [0.06, 0.075], [0, 0.08]], 10);

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      b.box(plain(pick(r, [0x2a2420, 0x6a4a2a]), 0.4), [-0.3 + Math.cos(a) * 0.06, 0.006, 0.1 + Math.sin(a) * 0.09], [0.006, 0.006, 0.006]);
    }

    b.box(cloth(pick(r, [0xe0dcd0, 0xc8b89a, 0x7a9ac0])), [-0.28, 0.02, -0.2], [0.14, 0.02, 0.09]);
  }));
}

/** The holy-water stoup by the door: a brass bowl on a wall bracket at 1.1 m. */
export function stoup(b: Builder, at: V3, yaw: number) {
  b.open(() => b.with({ at, yaw }, () => {
    b.box(W.granite, [0, 1.0, 0.04], [0.1, 0.12, 0.04]);
    b.lathe(W.brass, [0, 1.06, 0.12], [[0, 0], [0.05, 0.01], [0.09, 0.06], [0.1, 0.08], [0.085, 0.08]], 10);
  }));
}

// ---------------------------------------------------------------- the mosque

/**
 * The mimbar, the old Kerala kind: a stair of `steps` between carved teak side panels up to the
 * seat at the top under its little canopy on turned posts, a pointed arch over the foot of the
 * stair, brass finials, green and red grounds in the carving's panels. Its back (the top) to the
 * qibla wall at -z, the stair coming down toward +z, `w` wide. The walker is kept off it.
 */
export function mimbar(b: Builder, r: () => number, at: V3, yaw: number, spec: { steps: number; rise: number; tread: number; w: number }) {
  const { steps, rise, tread } = spec;
  const hw = spec.w / 2;
  const top = steps * rise;
  const plat = 0.6;
  const run = (steps - 1) * tread;
  const w = W.darkTeak;
  const g = () => (r() < 0.5 ? smoked(r) : W.brass);
  b.with({ at, yaw }, () => {
    b.block([0, top / 2 + 0.3, (run - plat) / 2], [hw + 0.08, top / 2 + 0.3, (run + plat) / 2 + 0.1]);
    b.open(() => {
      // The platform at the top and the steps, each a solid riser of boards
      b.box(w, [0, top / 2, -plat / 2], [hw, top / 2, plat / 2]);

      for (let i = 0; i < steps - 1; i++) {
        const y = (i + 1) * rise;
        const z = run - (i + 0.5) * tread;
        b.box(w, [0, y / 2, z], [hw - 0.02, y / 2, tread / 2]);
        b.box(dim(w, 1.3), [0, y + 0.003, z + 0.02], [hw - 0.06, 0.003, tread / 2 - 0.04]);
      }

      // The side panels: a trapezium following the stair, carved in rows of little squares
      for (const s of [-1, 1]) {
        const x = s * (hw + 0.03);
        const lo = 0.0;
        const hiAt = (z: number) => Math.min(top, ((run - z) / run) * (top - rise) + rise) + 0.75;
        const nz = 6;

        for (let k = 0; k < nz; k++) {
          const za = run + 0.1 - (k / nz) * (run + plat + 0.1);
          const zb = run + 0.1 - ((k + 1) / nz) * (run + plat + 0.1);
          b.plane(w, [x, lo, za], [x, lo, zb], [x, hiAt(zb), zb], [x, hiAt(za), za], [s, 0, 0]);
          b.plane(w, [x - s * 0.04, lo, za], [x - s * 0.04, lo, zb], [x - s * 0.04, hiAt(zb), zb], [x - s * 0.04, hiAt(za), za], [-s, 0, 0]);
          // The carved panel in this bay: a coloured ground, a gilt rosette
          const zm = (za + zb) / 2;
          const ym = hiAt(zm) * 0.5;
          b.box(k % 2 ? W.green : W.red, [x + s * 0.004, ym, zm], [0.002, ym * 0.6, Math.abs(za - zb) * 0.32]);
          b.with({ at: [x + s * 0.008, ym, zm], yaw: (s * Math.PI) / 2 }, () => disc(b, g(), [0, 0, 0], 0.06, 8));
        }

        // The handrail along the top, a turned post at the foot and at the canopy
        const rail: V3[] = [[x, rise + 0.85, run + 0.1], [x, (top + rise) / 2 + 0.8, run / 2], [x, top + 0.75, 0], [x, top + 0.75, -plat]];
        b.sweep(w, rail, rail.map(() => 0.035), 6);
        b.lathe(w, [x, 0, run + 0.12], [[0.07, 0], [0.06, 0.15], [0.04, 0.6], [0.06, 1.1], [0.04, 1.7], [0.055, 1.8], [0, 1.85]], 8);
        b.lathe(W.brass, [x, 1.85, run + 0.12], [[0.04, 0], [0.05, 0.05], [0.015, 0.12], [0, 0.18]], 6);
      }

      // The pointed arch over the stair's foot, cusped, green inside a gilt edge
      const ap: V3[] = [];

      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const x = -hw + t * 2 * hw;
        const y = 1.55 + Math.pow(Math.sin(t * Math.PI), 0.7) * 0.32 + (i === 5 ? 0.05 : 0);
        ap.push([x, y, run + 0.12]);
      }

      b.sweep(g(), ap, ap.map(() => 0.03), 5);
      b.box(W.green, [0, 1.86, run + 0.12], [hw, 0.14, 0.015]);
      b.box(g(), [0, 2.01, run + 0.12], [hw + 0.05, 0.02, 0.04]);

      // The seat at the top, and the canopy over it on four turned posts
      b.box(w, [0, top + 0.22, -plat + 0.12], [hw - 0.08, 0.22, 0.04]);
      b.box(cloth(0x1e5a34), [0, top + 0.01, -plat / 2], [hw - 0.06, 0.012, plat / 2 - 0.06]);

      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        b.lathe(w, [sx * (hw - 0.02), top, sz > 0 ? -0.02 : -plat + 0.02], [[0.035, 0], [0.03, 0.4], [0.045, 0.7], [0.03, 1.1], [0.04, 1.4], [0, 1.4]], 6);
      }

      const cy = top + 1.4;
      b.box(w, [0, cy + 0.04, -plat / 2], [hw + 0.06, 0.04, plat / 2 + 0.06]);
      b.box(W.green, [0, cy - 0.06, -plat / 2], [hw + 0.04, 0.06, plat / 2 + 0.04], 'y+y-');
      b.lathe(w, [0, cy + 0.08, -plat / 2], [[hw + 0.1, 0], [hw * 0.8, 0.12], [0.2, 0.32], [0.05, 0.42], [0, 0.42]], 8);
      b.lathe(W.brass, [0, cy + 0.48, -plat / 2], [[0.04, 0], [0.06, 0.06], [0.03, 0.14], [0.04, 0.2], [0, 0.32]], 8);
    });
  });
}

/**
 * The dressing of the mihrab niche (its opening `w` wide and `h` to the point, at z = 0 on the
 * qibla wall's face, facing +z): a carved frame of a green band inside gilt mouldings following
 * the pointed arch, two little columns at the sides, a calligraphy panel over the arch in gold on
 * green. No figures.
 */
export function mihrabFrame(b: Builder, r: () => number, at: V3, yaw: number, w: number, h: number, archPts: (inset: number) => V3[]) {
  b.open(() => b.with({ at, yaw }, () => {
    const outer = archPts(-0.12);
    const inner = archPts(-0.02);
    b.sweep(smoked(r), outer, outer.map(() => 0.03), 5);
    b.sweep(W.green, inner.map(([x, y]): V3 => [x, y, 0.02]), inner.map(() => 0.045), 4);
    b.sweep(W.brass, inner.map(([x, y]): V3 => [x, y, 0.04]), inner.map(() => 0.015), 4);

    for (const s of [-1, 1]) {
      b.lathe(W.lime, [s * (w / 2 + 0.07), 0, 0.06], [[0.08, 0], [0.08, 0.12], [0.05, 0.18], [0.045, h * 0.55], [0.07, h * 0.6], [0.07, h * 0.62], [0, h * 0.62]], 8);
      b.lathe(smoked(r), [s * (w / 2 + 0.07), h * 0.55, 0.06], [[0.05, 0], [0.075, 0.04], [0.075, 0.07], [0, 0.07]], 8);
    }

    // The panel over it: gold script along two lines on the green, bordered
    const py = h + 0.35;
    b.box(smoked(r), [0, py, 0.01], [w / 2 + 0.25, 0.22, 0.01]);
    b.box(W.green, [0, py, 0.022], [w / 2 + 0.2, 0.18, 0.002]);

    for (const ly of [py + 0.07, py - 0.07]) {
      const ph = r() * 6;
      const pts: V3[] = Array.from({ length: 18 }, (_, i) => [-(w / 2 + 0.12) + (i / 17) * (w + 0.24), ly + Math.sin(i * 1.7 + ph) * 0.03, 0.03]);
      b.sweep(M.gold, pts, pts.map((_, i) => 0.006 + (i % 3) * 0.002), 4);
    }
  }));
}

/**
 * A row of mats across the hall, along x, `hw` each side of its middle and `hd` deep, the
 * worshippers facing +z: woven green or maroon with a lighter border, a line marking each place
 * every 0.7 m, and a little arch at the head of each place.
 */
export function prayerRow(b: Builder, r: () => number, at: V3, yaw: number, hw: number, hd: number, colour: number) {
  const m = cloth(colour);
  const border = cloth(pick(r, [0xc8a040, 0xe0d8c0, 0xa88a3a]));
  b.open(() => b.with({ at, yaw }, () => {
    const y = 0.008;
    b.plane(m, [-hw, y, -hd], [hw, y, -hd], [hw, y, hd], [-hw, y, hd], [0, 1, 0]);

    for (const z of [-hd + 0.04, hd - 0.04]) b.plane(border, [-hw, y + 0.002, z - 0.025], [hw, y + 0.002, z - 0.025], [hw, y + 0.002, z + 0.025], [-hw, y + 0.002, z + 0.025], [0, 1, 0]);
    const n = Math.floor((hw * 2) / 0.7);

    for (let i = 0; i <= n; i++) {
      const x = -hw + (i * hw * 2) / n;
      b.plane(border, [x - 0.012, y + 0.002, -hd + 0.06], [x + 0.012, y + 0.002, -hd + 0.06], [x + 0.012, y + 0.002, hd - 0.06], [x - 0.012, y + 0.002, hd - 0.06], [0, 1, 0]);

      if (i < n) {
        const cx = x + hw / n;
        b.tri(border, [cx - 0.16, y + 0.003, hd - 0.18], [cx + 0.16, y + 0.003, hd - 0.18], [cx, y + 0.003, hd - 0.06], [0, 1, 0]);
      }
    }
  }));
}

/**
 * A musalla laid alone (the imam's, before the mihrab): 0.65 x 1.15 m, its niche woven at the
 * head (+z), fringes at both ends.
 */
export function prayerRug(b: Builder, r: () => number, at: V3, yaw: number, colour: number) {
  const m = cloth(colour);
  const motif = cloth(pick(r, [0xc8a040, 0xe0d8c0, 0x8a1a1a]));
  b.open(() => b.with({ at, yaw }, () => {
    const y = 0.013;
    b.plane(m, [-0.33, y, -0.58], [0.33, y, -0.58], [0.33, y, 0.58], [-0.33, y, 0.58], [0, 1, 0]);

    const arch: V3[] = Array.from({ length: 9 }, (_, i) => {
      const t = i / 8;

      return [-0.22 + t * 0.44, y + 0.001, 0.15 + Math.pow(Math.sin(t * Math.PI), 0.6) * 0.3];
    });

    for (let i = 0; i + 1 < arch.length; i++) b.tri(motif, [0, y + 0.001, 0.05], arch[i]!, arch[i + 1]!, [0, 1, 0]);

    for (const z of [-0.6, 0.6]) b.plane(W.white, [-0.33, y, z - 0.02], [0.33, y, z - 0.02], [0.33, y, z + 0.02], [-0.33, y, z + 0.02], [0, 1, 0]);
  }));
}

/** A clock face at (x, y) facing +z showing `hour` (0-24, hours and minutes as a fraction). */
function clockFace(b: Builder, r: () => number, x: number, y: number, z: number, rad: number, hour: number) {
  b.with({ at: [x, y, z], yaw: 0 }, () => {
    disc(b, pick(r, [W.white, plain(0xe8e0c8, 0.4)]), [0, 0, 0.002], rad, 14);
    b.lathe(pick(r, [paint(0x1e3a6a), paint(0x8a1a1a), M.gold, paint(0x1e1c1a)]), [0, 0, 0], [[rad + 0.015, 0], [rad + 0.015, 0.01], [0, 0.01]], 14);

    for (let i = 0; i < 12; i++) b.box(W.print, [Math.sin((i / 12) * TAU) * rad * 0.85, Math.cos((i / 12) * TAU) * rad * 0.85, 0.004], [0.003, 0.003, 0.001]);
    const h = (hour % 12) / 12;
    const m = hour % 1;

    for (const [f, len] of [[h, rad * 0.55], [m, rad * 0.85]] as const) {
      const a = f * TAU;
      b.bar(W.print, [0, 0, 0.006], [Math.sin(a) * len, Math.cos(a) * len, 0.006], 0.0025);
    }
  });
}

/**
 * The clocks set to each prayer, in a row on a teak board on the qibla wall at `y`: a clock for
 * each with the prayer's name on a white plate under it (shown as its strokes).
 */
export function prayerClocks(b: Builder, r: () => number, at: V3, yaw: number, hours: number[], y = 2.75) {
  const gap = 0.36;
  const hw = (hours.length * gap) / 2 + 0.06;
  b.open(() => b.with({ at, yaw }, () => {
    b.box(W.darkTeak, [0, y - 0.06, 0.012], [hw, 0.24, 0.012]);
    hours.forEach((hr, i) => {
      const x = -hw + 0.06 + (i + 0.5) * gap;
      b.with({ at: [0, 0, 0.026], yaw: 0 }, () => clockFace(b, r, x, y, 0, 0.13, hr));
      b.box(W.white, [x, y - 0.22, 0.026], [0.12, 0.035, 0.002]);
      b.bar(W.print, [x - 0.08, y - 0.22 + (r() - 0.5) * 0.01, 0.03], [x + 0.08, y - 0.22, 0.03], 0.004);
    });
  }));
}

/** An ordinary wall clock showing `hour`, on its nail at `y`. */
export function wallClockAt(b: Builder, r: () => number, at: V3, yaw: number, hour: number, y = 2.5) {
  b.open(() => b.with({ at, yaw }, () => clockFace(b, r, 0, y, 0.04, 0.16, hour)));
}

/**
 * The prayer-time board: a black board 0.6 x 0.9 m at `y`, the mosque's name painted across the
 * top in white, five rows of a prayer's name and its hours and minutes in plug-in white numbers.
 */
export function timesBoard(b: Builder, r: () => number, at: V3, yaw: number, y = 1.8) {
  b.open(() => b.with({ at, yaw }, () => {
    b.box(W.teak, [0, y, 0.012], [0.32, 0.47, 0.012]);
    b.box(plain(0x161816, 0.5), [0, y, 0.025], [0.29, 0.44, 0.002]);
    b.bar(W.white, [-0.22, y + 0.36, 0.03], [0.22, y + 0.36, 0.03], 0.012);

    for (let i = 0; i < 6; i++) {
      const ry = y + 0.22 - i * 0.12;
      b.bar(W.white, [-0.24, ry, 0.03], [-0.24 + 0.1 + r() * 0.08, ry, 0.03], 0.007);

      for (let d = 0; d < 4; d++) b.box(W.white, [0.06 + d * 0.05 + (d > 1 ? 0.02 : 0), ry, 0.03], [0.016, 0.028, 0.002]);
    }
  }));
}

/**
 * The Quran shelf: an open teak case 1.2 m wide on the wall from 1.0 to 1.9 m, two shelves of
 * Qurans in their cloth wraps, a pile of rehals folded flat; on the low desk before it, one
 * open on its stand.
 */
export function quranShelf(b: Builder, r: () => number, at: V3, yaw: number) {
  const w = pick(r, [W.teak, W.darkTeak]);
  b.with({ at, yaw }, () => {
    b.box(w, [0, 1.45, 0.15], [0.6, 0.45, 0.15], 'z+');
    b.open(() => {
      for (const sy of [1.05, 1.5]) {
        b.box(dim(w, 1.1), [0, sy, 0.17], [0.57, 0.015, 0.13]);
        let x = -0.54;

        while (x < 0.5) {
          const t = 0.03 + r() * 0.04;
          const h = 0.18 + r() * 0.08;
          const wrap = cloth(pick(r, [0x1e5a34, 0x6a1a22, 0xe0dcd0, 0x2a3a6a, 0x1e5a34, 0x8a6a2a]));
          b.box(wrap, [x + t, sy + 0.015 + h / 2, 0.16], [t, h / 2, 0.1]);
          x += t * 2 + 0.008;
        }
      }

      for (let i = 0; i < 4; i++) b.box(dim(w, 0.9), [0, 1.885 - 0.0 + i * 0.02, 0.15], [0.16, 0.009, 0.1]);
      // The low desk before it with an open Quran
      b.box(w, [0, 0.3, 0.6], [0.3, 0.02, 0.2]);

      for (const s of [-1, 1]) b.box(w, [s * 0.27, 0.15, 0.6], [0.02, 0.15, 0.17]);
    });
    rehalQuran(b, r, [0, 0.32, 0.6], 0);
  });
}

/**
 * A pillar of the old hall from the floor to the ceiling at `h`: a moulded granite base, the
 * teak post 0.3 m square, its corners chamfered with a gilt bead, and the carved brackets (the
 * Kerala lotus-bud corbels) under the beam it carries along x.
 */
export function teakPillar(b: Builder, r: () => number, at: V3, h: number) {
  const w = dim(W.teak, 0.75 + r() * 0.15);
  b.with({ at, yaw: 0 }, () => {
    b.box(W.granite, [0, 0.2, 0], [0.24, 0.2, 0.24]);
    b.open(() => b.lathe(W.granite, [0, 0.4, 0], [[0.24, 0], [0.2, 0.06], [0.17, 0.1], [0, 0.1]], 4));
    b.box(w, [0, (h + 0.5) / 2, 0], [0.15, (h - 0.5) / 2, 0.15]);
    b.open(() => {
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) b.box(dim(w, 0.8), [sx * 0.15, (h + 0.5) / 2, sz * 0.15], [0.012, (h - 0.7) / 2, 0.012]);
      // The capital and the corbels either way along the beam
      b.box(w, [0, h - 0.35, 0], [0.19, 0.05, 0.19]);

      for (const s of [-1, 1]) {
        const pts: V3[] = [[0, h - 0.3, 0], [s * 0.25, h - 0.27, 0], [s * 0.45, h - 0.2, 0], [s * 0.6, h - 0.1, 0]];
        b.sweep(w, pts, [0.11, 0.09, 0.07, 0.05], 4);
        b.lathe(M.brass, [s * 0.38, h - 0.42, 0], [[0, 0], [0.03, 0.02], [0.035, 0.06], [0.02, 0.1], [0, 0.11]], 6);
      }
    });
  });
}

/**
 * The carved timber ceiling of the old hall at `y` over x0..x1, z0..z1: teak boards seen from
 * below, the main beams along x at `beams` (z), joists across them at 0.55 m, and in the middle
 * bays a lotus boss carved where the joists cross.
 */
export function woodCeiling(b: Builder, x0: number, x1: number, z0: number, z1: number, y: number, beams: number[]) {
  const board = wood(0x4a3020);
  const w = dim(W.teak, 0.7);
  b.open(() => {
    b.plane(board, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, -1, 0]);

    for (const z of beams) b.box(w, [(x0 + x1) / 2, y - 0.12, z], [(x1 - x0) / 2, 0.12, 0.13], 'y+');
    b.box(w, [(x0 + x1) / 2, y - 0.07, z0 + 0.08], [(x1 - x0) / 2, 0.07, 0.08], 'y+');
    b.box(w, [(x0 + x1) / 2, y - 0.07, z1 - 0.08], [(x1 - x0) / 2, 0.07, 0.08], 'y+');
    const n = Math.floor((x1 - x0) / 0.55);

    for (let i = 1; i < n; i++) {
      const x = x0 + (i * (x1 - x0)) / n;
      b.box(w, [x, y - 0.045, (z0 + z1) / 2], [0.04, 0.045, (z1 - z0) / 2], 'y+');
    }

    // Lotus bosses in the panels between the beams, brass-tipped
    const mid = beams.length >= 2 ? [Math.min(...beams), Math.max(...beams)] : [z0, z1];

    for (let i = 2; i < n - 1; i += 3) {
      const x = x0 + ((i + 0.5) * (x1 - x0)) / n;

      for (const z of [(mid[0]! + mid[1]!) / 2 - 1.2, (mid[0]! + mid[1]!) / 2, (mid[0]! + mid[1]!) / 2 + 1.2]) {
        b.lathe(w, [x, y - 0.12, z], [[0, 0], [0.05, 0.02], [0.1, 0.07], [0.12, 0.12], [0, 0.12]], 8);
        b.lathe(W.brass, [x, y - 0.16, z], [[0, 0], [0.025, 0.02], [0.02, 0.04], [0, 0.045]], 6);
      }
    }
  });
}

/**
 * The taps along the front of the ablution tank, `n` of them on a galvanised pipe at 0.6 m over
 * the drain: a brass tap and its spout each, a granite seat stone before every one, the drain
 * channel wet under them. In the frame of the tank's wall foot, facing +z.
 */
export function ablutionTaps(b: Builder, r: () => number, at: V3, yaw: number, n: number, span: number) {
  b.open(() => b.with({ at, yaw }, () => {
    b.bar(W.steel, [-span / 2, 0.62, 0.06], [span / 2, 0.62, 0.06], 0.02);
    b.box(plain(0x2a2a28, 0.15), [0, 0.02, 0.22], [span / 2 + 0.1, 0.02, 0.12]);

    for (let i = 0; i < n; i++) {
      const x = -span / 2 + 0.2 + (i * (span - 0.4)) / Math.max(1, n - 1);
      const tap = r() < 0.6 ? W.brass : W.steel;
      b.box(tap, [x, 0.6, 0.1], [0.02, 0.04, 0.03]);
      b.bar(tap, [x, 0.58, 0.12], [x, 0.53, 0.17], 0.01);
      b.bar(tap, [x - 0.04, 0.66, 0.1], [x + 0.04, 0.66, 0.1], 0.006);
      b.box(W.granite, [x, 0.12, 0.6], [0.14, 0.12, 0.14]);
    }
  }));
}

/** A ceiling or tie-beam point's downrod length so the fan's blades sit at `blades` (m). */
export const rodTo = (from: number, blades: number) => Math.max(0.3, from - blades - 0.14);
