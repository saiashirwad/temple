// The junction west of the shops, where the tharavad lane leaves the road: the panchayat's bus
// waiting shed with the timetable painted on its back wall and a dying tube, posters pasted over
// posters on every face of it and a fresh funeral notice on its pillar; a plastered compound wall
// the parties paint their panels on, older ones showing through, scrawled names and a heart; a
// milestone in Malayalam and English; party flags on bamboo poles at the lane's corners and
// strings of small red flags across the road for next week's area conference.
//
// Everything is drawn into the street's builder, in its frame helpers (street.ts `beside`).

import { lampColor } from '../../content/night.ts';
import { junction, type FlagKind } from '../../content/shopfront.ts';
import { M, ROAD } from '../../content/world.ts';
import { Builder, hex, P, type Mat, type V3 } from '../../render/geo.ts';
import type { Lamp, LampKind } from '../../render/flicker.ts';
import { heightAt, roadZ } from '../terrain.ts';

export interface Roadside {
  b: Builder;
  /** The frame of a place beside the road: x along it, -z toward it, y from the ground. */
  beside: (x: number, off: number, fn: (y: number) => void) => { z: number; y: number; yaw: number };
  world: (x: number, off: number, local: V3) => V3;
  light: (position: V3, color: V3, intensity: number, range: number, kind: LampKind, seed: number, extra?: Partial<Lamp>) => void;
  /** A poster from the atlas pasted on a face: centre, outward normal, which, skew. */
  pasted: { film: number[]; political: number[] };
}

const cloth = (h: number): Mat => ({ color: hex(h), roughness: 0.85, pattern: P.CLOTH, doubleSided: true });
const paint = (h: number, rough = 0.75): Mat => ({ color: hex(h), roughness: rough, pattern: P.PAINT });
const plain = (h: number, rough = 0.6, metallic = 0): Mat => ({ color: hex(h), roughness: rough, metallic, pattern: P.PLAIN });

// The poster atlas's own material (geo.ts POSTER_MAT): the merged builder puts these in its mesh
const SHEET_MAT: Mat = { color: [1, 1, 1], roughness: 0.7, pattern: P.POSTER, doubleSided: true };
const hashed = (x: number, z: number, k = 0) => Math.abs(Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453) % 1;

const FILM_W = 0.54, FILM_H = 0.72;
const NOTICE = 1;

/**
 * The painted lettering in poster cell 10 (tools/posters/make.ts `paintedSheet`), by pixel rows
 * of its 256 x 341 cell, and columns for the milestone's two faces.
 */
const SHEET = {
  timetable: [0, 136, 0, 256],
  fascia: [136, 176, 0, 256],
  pco: [176, 226, 0, 256],
  bakery: [226, 276, 0, 256],
  stoneA: [276, 341, 0, 128],
  stoneB: [276, 341, 128, 256],
} as const;

/** A part of the painted sheet on a face: centred at `at`, facing `n` (level), `w` by `h` metres. */
export function lettering(b: Builder, part: keyof typeof SHEET, at: V3, n: V3, w: number, h: number) {
  const [y0, y1, x0, x1] = SHEET[part];
  const len = Math.hypot(n[0], n[2]);
  const right: V3 = [n[2] / len, 0, -n[0] / len];
  const corner = (x: number, y: number): V3 => [at[0] + right[0] * x * w / 2, at[1] + y * h / 2, at[2] + right[2] * x * w / 2];
  // Cell 10 is column 2, row 2 of the 4 x 3 atlas; a row is 341 px of the 1024
  const u = (px: number) => (512 + px) / 1024;
  const v = (py: number) => (682 + py) / 1024;
  const e = 1.5 / 1024;
  b.card(SHEET_MAT, corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1), n, [u(x0) + e, -(v(y0) + e), u(x1) - e, -(v(y1) - e)]);
}

// ================================================================ script, painted by hand
type Stroke = [number, number][];

const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 8): Stroke =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;

    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  });

const TAU = Math.PI * 2;

/**
 * Malayalam-looking letters in em units (baseline 0, the round body ~1 high): the script is
 * loops, humps and curled tails, so these few shapes, run together, read as it from the road.
 * Not real spelling: a wall seen at night reads as its shapes. [strokes, advance]
 */
const GLYPHS = {
  // A round body (ഠ, the bowl of ര and റ)
  o: [[arc(0.42, 0.48, 0.38, 0.46, 0, TAU, 14)], 0.9],
  // A small loop at the foot, then a hump down to the line (ന)
  n: [[[...arc(0.16, 0.2, 0.13, 0.16, Math.PI / 2, Math.PI / 2 + TAU, 8), [0.16, 0.55], ...arc(0.47, 0.55, 0.31, 0.42, Math.PI, 0, 8), [0.78, 0]]], 0.95],
  // A loop, a hump and a loop curled in at the other foot (മ)
  m: [[[...arc(0.16, 0.2, 0.13, 0.16, Math.PI / 2, Math.PI / 2 + TAU, 8), [0.16, 0.55], ...arc(0.46, 0.55, 0.3, 0.42, Math.PI, 0, 8), [0.76, 0.25], ...arc(0.62, 0.22, 0.14, 0.17, 0, -TAU * 0.8, 7)]], 0.98],
  // The open bowl with its tail run out to the right (ര)
  r: [[[...arc(0.42, 0.5, 0.36, 0.46, -0.5, TAU - 1.6, 12), [0.9, 0.02]]], 1.0],
  // A round body with a stem through it (വ, ബ)
  v: [[arc(0.4, 0.48, 0.34, 0.44, 0, TAU, 12), [[0.4, 0.04], [0.4, 0.95]]], 0.85],
  // A loop and two humps (ല)
  l: [[[...arc(0.15, 0.2, 0.12, 0.16, Math.PI / 2, Math.PI / 2 + TAU, 8), [0.15, 0.5], ...arc(0.38, 0.5, 0.23, 0.38, Math.PI, 0, 6), ...arc(0.85, 0.5, 0.24, 0.38, Math.PI, 0, 6), [1.09, 0]]], 1.2],
  // Two bowls joined and a loop on top (ക, ത)
  k: [[[...arc(0.28, 0.42, 0.24, 0.38, -Math.PI / 2, TAU - Math.PI / 2, 10), ...arc(0.72, 0.42, 0.24, 0.38, -Math.PI / 2, TAU - Math.PI / 2, 10)], [[0.5, 0.0], [0.5, 1.1], ...arc(0.5, 1.2, 0.1, 0.1, -Math.PI / 2, TAU - Math.PI / 2, 6)]], 1.05],
  // The long vowel sign, a hook down to the line (ാ)
  a: [[[[0.05, 0.6], ...arc(0.22, 0.6, 0.17, 0.32, Math.PI, 0, 6), [0.39, 0]]], 0.5],
  // The i sign curled up over the letter before it (ി)
  i: [[[[0.12, 0.05], [0.12, 0.85], ...arc(-0.12, 0.92, 0.24, 0.25, 0, Math.PI * 0.9, 6)]], 0.3],
  // The e sign before its letter, a curl down the left (െ)
  e: [[[[0.4, 0.88], ...arc(0.27, 0.62, 0.17, 0.26, Math.PI / 2, Math.PI * 1.5, 6), ...arc(0.3, 0.2, 0.14, 0.18, Math.PI / 2, -Math.PI / 2, 5)]], 0.5],
  // The virama, a small stroke over the letter before it (്)
  x: [[arc(-0.25, 1.15, 0.2, 0.1, Math.PI, 0, 4)], 0.05],
  // A space
  ' ': [[], 0.5],
} satisfies Record<string, [Stroke[], number]>;

const isGlyph = (ch: string): ch is keyof typeof GLYPHS => Object.hasOwn(GLYPHS, ch);

/** The glyph for `ch`, or a space where the script has none. */
const glyph = (ch: string) => (isGlyph(ch) ? GLYPHS[ch] : GLYPHS[' ']);

/** How wide `text` runs, in em. */
const measure = (text: string) => [...text].reduce((w, ch) => w + glyph(ch)[1], 0);

/** Script in `mat` on a face at depth `z`, facing -z, from `u0` (to the viewer's right, see strokeLine) at baseline `v0`, letters `size` high. */
function scrawl(b: Builder, mat: Mat, text: string, u0: number, v0: number, size: number, z: number, width = 0.09, slant = 0) {
  let u = u0;

  for (const ch of text) {
    const [strokes, adv] = glyph(ch);

    for (const s of strokes) {
      const pts = s.map(([gx, gy]): [number, number] => [u + (gx + gy * slant) * size, v0 + gy * size]);
      strokeLine(b, mat, pts, width * size, z);
    }

    u += adv * size;
  }

  return u;
}

/**
 * A painted stroke along `pts` in the face's plane at depth `z`, as flat quads, each run on a
 * little to close the joints. Points are as the viewer sees the face from -z: u to their right,
 * which is the frame's -x.
 */
function strokeLine(b: Builder, mat: Mat, pts: [number, number][], w: number, z: number) {
  const hw = w / 2;

  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i]!;
    const [bx, by] = pts[i + 1]!;
    const len = Math.hypot(bx - ax, by - ay);

    if (len < 1e-4) continue;
    const dx = (bx - ax) / len, dy = (by - ay) / len;
    const nx = -dy * hw, ny = dx * hw;
    const ex = dx * hw * 0.6, ey = dy * hw * 0.6;
    b.plane(mat, [-(ax - ex - nx), ay - ey - ny, z], [-(bx + ex - nx), by + ey - ny, z], [-(bx + ex + nx), by + ey + ny, z], [-(ax - ex + nx), ay - ey + ny, z], [0, 0, -1]);
  }
}

/** The hammer, sickle and star, painted `s` across on a face at depth `z`. */
function emblem(b: Builder, mat: Mat, cu: number, cv: number, s: number, z: number) {
  // The sickle's blade, a crescent sweeping round to its handle at lower left
  strokeLine(b, mat, arc(cu + 0.04 * s, cv + 0.02 * s, 0.32 * s, 0.32 * s, -2.4, 1.9, 10), 0.08 * s, z);
  strokeLine(b, mat, [[cu - 0.22 * s, cv - 0.25 * s], [cu - 0.38 * s, cv - 0.42 * s]], 0.1 * s, z);
  // The hammer crossing it, head at upper left
  strokeLine(b, mat, [[cu + 0.3 * s, cv - 0.38 * s], [cu - 0.18 * s, cv + 0.18 * s]], 0.08 * s, z);
  strokeLine(b, mat, [[cu - 0.3 * s, cv + 0.1 * s], [cu - 0.08 * s, cv + 0.34 * s]], 0.14 * s, z);
  // The star above
  const sc: [number, number] = [cu + 0.38 * s, cv + 0.48 * s];
  const star: [number, number][] = [];

  for (let k = 0; k <= 10; k++) {
    const a = Math.PI / 2 + (k * Math.PI) / 5;
    const rr = (k % 2 ? 0.05 : 0.13) * s;
    star.push([sc[0] + Math.cos(a) * rr, sc[1] + Math.sin(a) * rr]);
  }

  for (let k = 0; k < 10; k++) b.tri(mat, [-sc[0], sc[1], z], [-star[k]![0], star[k]![1], z], [-star[k + 1]![0], star[k + 1]![1], z], [0, 0, -1]);
}

// ================================================================ the junction
export function buildJunction({ b, beside, world, light, pasted }: Roadside) {
  const mouldOf = (m: Mat): Mat => ({ ...m, color: [m.color[0] * 0.42, m.color[1] * 0.46, m.color[2] * 0.38] });

  /** Scraps of white backing paper and the torn edges of posters long gone, round a pasted spot. */
  const scraps = (cu: number, cv: number, spread: number, z: number, seed: number) => {
    b.open(() => {
      for (let k = 0; k < 7; k++) {
        const u = cu + (hashed(seed, k, 1) - 0.5) * spread;
        const v = cv + (hashed(seed, k, 2) - 0.5) * spread * 1.2;
        const w = 0.02 + hashed(seed, k, 3) * 0.07;
        const h = 0.015 + hashed(seed, k, 4) * 0.05;
        const tone = 0.72 + hashed(seed, k, 5) * 0.2;
        b.box({ color: [tone, tone * 0.96, tone * 0.86], roughness: 0.9, pattern: P.PLAIN }, [u, v, z], [w, h, 0.0015]);
      }
    });
  };

  // ---------------------------------------------------------------- the bus waiting shed
  {
    const { x, off, len: L, depth: D, front: F, back: Bk, bench } = junction.shed;
    const wall = paint(0xd9cfa6);
    const mould = mouldOf(wall);
    const slope = (z: number) => F + ((Bk - F) * (z + 0.5)) / (D + 0.65);
    beside(x, off, () => {
      // The plinth a step up off the verge, its front edge chipped back to the aggregate
      b.box(M.concrete, [0, 0.0, D / 2 - 0.1], [L / 2 + 0.1, 0.15, D / 2 + 0.2], 'y-');
      b.open(() => b.box(plain(0x5a564e, 0.95), [0.6, 0.12, -0.31], [0.35, 0.03, 0.006]));
      // The back wall and the two ends, plastered and distempered cream, with a blue dado band
      b.box(wall, [0, Bk / 2, D - 0.1], [L / 2, Bk / 2, 0.1], 'y-');

      for (const s of [-1, 1]) {
        b.box(wall, [s * (L / 2 - 0.1), Bk / 2, D / 2], [0.1, Bk / 2, D / 2], 'y-');

        // Up under the slab the end walls follow its slope
        for (const [u, o] of [[L / 2, s], [L / 2 - 0.2, -s]] as const) b.tri(wall, [s * u, Bk, 0], [s * u, Bk, D], [s * u, slope(0), 0], [o, 0, 0]);
        b.plane(wall, [s * (L / 2 - 0.2), Bk, 0], [s * (L / 2), Bk, 0], [s * (L / 2), slope(0), 0], [s * (L / 2 - 0.2), slope(0), 0], [0, 0, -1]);
      }

      b.open(() => {
        b.box(paint(0x2a4e8a), [0, 0.45, D - 0.205], [L / 2 - 0.2, 0.45, 0.004]);

        // Black monsoon streaks down the back wall's inside from the slab's seam, and a damp foot
        for (let k = 0; k < 9; k++) {
          const u = -L / 2 + 0.35 + k * (L - 0.7) / 8 + (hashed(k, x, 6) - 0.5) * 0.2;
          const l = 0.25 + hashed(k, x, 7) * 0.7;
          b.box(mould, [u, Bk - l / 2, D - 0.206], [0.03 + hashed(k, x, 8) * 0.05, l / 2, 0.003]);
        }

        for (const s of [-1, 1]) b.box(mould, [s * (L / 2 + 0.003), 0.2, D / 2], [0.003, 0.2, D / 2]);
      });

      // The sloping RCC slab, 10 cm thick, its lip out over the front by half a metre
      const z0 = -0.5, z1 = D + 0.15, hx = L / 2 + 0.25, t = 0.1;
      const slab = M.concrete;
      b.plane(slab, [-hx, slope(z0) + t, z0], [hx, slope(z0) + t, z0], [hx, slope(z1) + t, z1], [-hx, slope(z1) + t, z1], [0, 1, 0]);
      b.plane(slab, [-hx, slope(z0), z0], [hx, slope(z0), z0], [hx, slope(z1), z1], [-hx, slope(z1), z1], [0, -1, 0]);
      b.plane(slab, [-hx, slope(z0), z0], [hx, slope(z0), z0], [hx, slope(z0) + t, z0], [-hx, slope(z0) + t, z0], [0, 0, -1]);
      b.plane(slab, [-hx, slope(z1), z1], [hx, slope(z1), z1], [hx, slope(z1) + t, z1], [-hx, slope(z1) + t, z1], [0, 0, 1]);

      for (const s of [-1, 1]) b.plane(slab, [s * hx, slope(z0), z0], [s * hx, slope(z1), z1], [s * hx, slope(z1) + t, z1], [s * hx, slope(z0) + t, z0], [s, 0, 0]);
      // A 30 cm upstand along the lip, painted, the panchayat's name lettered on it; moss and
      // grime along its foot where the rain sheets off
      b.open(() => {
        const up = slope(z0) + t;
        b.box(wall, [0, up + 0.15, z0 + 0.05], [hx, 0.15, 0.05]);
        b.box(mouldOf(M.concrete), [0, slope(z0) + 0.05, z0 - 0.004], [hx, 0.045, 0.003]);
        b.box(mould, [0, up + 0.28, z0 - 0.003], [hx, 0.02, 0.003]);
        lettering(b, 'fascia', [0, up + 0.15, z0 - 0.007], [0, 0, -1], 1.75, 0.27);
      });

      // The cast bench along the back wall on three brick piers, its edge worn smooth and dark
      b.box(M.concrete, [0, bench - 0.03, D - 0.42], [L / 2 - 0.3, 0.03, 0.2]);

      for (const u of [-(L / 2 - 0.5), 0, L / 2 - 0.5]) b.box(M.laterite, [u, (bench - 0.06) / 2, D - 0.42], [0.11, (bench - 0.06) / 2, 0.16], 'y-');
      b.open(() => b.box(plain(0x4a4740, 0.5), [0, bench + 0.001, D - 0.6], [L / 2 - 0.32, 0.002, 0.03]));

      // The timetable painted on the back wall's inside above the bench, and the posters
      lettering(b, 'timetable', [-0.55, 1.62, D - 0.212], [0, 0, -1], 1.55, 0.83);
      b.poster([1.25, 1.55, D - 0.214], [0, 0, -1], FILM_W, FILM_H, pasted.film[0]!, -0.03);
      b.poster([1.62, 1.48, D - 0.218], [0, 0, -1], FILM_W, FILM_H, pasted.film[1]!, 0.04);
      scraps(1.4, 1.5, 0.9, D - 0.209, x);

      // Outside the end walls: layers of posters, each newer one pasted half over the last
      for (const s of [-1, 1]) {
        const k0 = s < 0 ? pasted.political[0]! : pasted.film[2]!;
        const k1 = s < 0 ? pasted.film[3]! : pasted.political[1]!;
        const n: V3 = [s, 0, 0];
        b.poster([s * (L / 2 + 0.008), 1.45, 0.75], n, FILM_W, FILM_H, k0, 0.02 * s);
        b.poster([s * (L / 2 + 0.012), 1.62, 1.12], n, FILM_W, FILM_H, k1, -0.04 * s);
        b.poster([s * (L / 2 + 0.016), 1.32, 1.5], n, FILM_W, FILM_H, pasted.film[(s + 5) % pasted.film.length]!, 0.05 * s);
      }

      // The funeral notice, pasted this morning near the front of the west end, at eye height
      // over the older sheets, the way it meets someone walking up from the junction
      b.poster([-(L / 2 + 0.02), 1.5, 0.3], [-1, 0, 0], 0.36, 0.48, NOTICE, 0.015);
      // The tube under the slab, dying, on a GI batten
      b.box(M.steel, [0, slope(0.8) - 0.02, 0.8], [0.62, 0.02, 0.04]);
      b.seeded(0.37, () => b.box({ color: [0, 0, 0], roughness: 1, emission: [5.5, 7, 7.5], pattern: P.TUBE_BAD }, [0, slope(0.8) - 0.06, 0.8], [0.6, 0.018, 0.018]));
      b.prop('trashbag', [L / 2 + 0.45, 0, 0.9], 0.7, 0.9);
      b.open(() => {
        // 'Stick no bills', stencilled in black high on the east end, the posters pasted up to it
        b.with({ at: [L / 2 + 0.004, 2.12, D - 0.25], yaw: -Math.PI / 2 }, () => scrawl(b, plain(0x1a1816, 0.9), 'ivn rax kax', 0, 0, 0.1, 0, 0.12));

        // The day's bus tickets dropped round the bench, small white and pink slips, and a
        // folded newspaper left on the seat
        for (let k = 0; k < 9; k++) {
          const u = (hashed(k, x, 41) - 0.5) * (L - 0.6);
          const zz = 0.3 + hashed(k, x, 42) * (D - 0.8);
          const tone = hashed(k, x, 43) < 0.3 ? 0xe0b0b8 : 0xe8e4d8;
          b.with({ at: [u, 0.151, zz], yaw: hashed(k, x, 44) * 3 }, () => b.box(plain(tone, 0.9), [0, 0, 0], [0.025, 0.001, 0.04]));
        }

        b.with({ at: [0.7, bench + 0.004, D - 0.45], yaw: 0.2 }, () => b.box(plain(0xd8d2c0, 0.9), [0, 0, 0], [0.19, 0.004, 0.14]));
      });
    });
    light(world(x, off, [0, slope(0.8) - 0.25, 0.6]), lampColor.tube, 1.6, 7, 'tubeBad', 0.37);
  }

  // ---------------------------------------------------------------- the compound wall and its slogans
  {
    const { x0, x1, off, height: H } = junction.wall;
    const ax = x0, az = roadZ(x0) + off, bx = x1, bz = roadZ(x1) + off;
    const Lw = Math.hypot(bx - ax, bz - az);
    const yaw = -Math.atan2(bz - az, bx - ax);
    const cx = (ax + bx) / 2, cz = (az + bz) / 2;
    const wall: Mat = { ...M.plaster, color: [M.plaster.color[0] * 0.92, M.plaster.color[1] * 0.9, M.plaster.color[2] * 0.84] };
    const mould = mouldOf(wall);
    const red = paint(0xb01e16, 0.6);
    const lime = paint(0xe6e2d6, 0.85);
    const charcoal = plain(0x1e1c1a, 0.9);
    const face = -0.1;
    b.with({ at: [cx, heightAt(cx, cz), cz], yaw }, () => {
      // Laterite footing a little proud, the plastered wall, a cast coping; a pier at each end and mid-way
      b.box(M.laterite, [0, -0.05, 0], [Lw / 2, 0.25, 0.14], 'y-');
      b.box(wall, [0, H / 2, 0], [Lw / 2, H / 2, 0.1], 'y-');
      b.box(M.concrete, [0, H + 0.03, 0], [Lw / 2 + 0.04, 0.03, 0.13]);

      for (const u of [-Lw / 2, 0, Lw / 2]) b.box(wall, [u, (H + 0.1) / 2, 0], [0.16, (H + 0.1) / 2, 0.15], 'y-');

      b.open(() => {
        // Rising damp at the foot, black streaks from under the coping
        b.box(mould, [0, 0.38, face - 0.002], [Lw / 2, 0.16, 0.002]);

        for (let k = 0; k < 11; k++) {
          const u = -Lw / 2 + 0.2 + k * (Lw - 0.4) / 10 + (hashed(k, 3, 51) - 0.5) * 0.25;
          const l = 0.2 + hashed(k, 3, 52) * 0.6;
          b.box(mould, [u, H - l / 2, face - 0.002], [0.025 + hashed(k, 3, 53) * 0.05, l / 2, 0.002]);
        }

        // An older panel from the last election, its blue gone grey and half painted over: a
        // faded tricolour band along its top and the slogan under it
        const old = paint(0xb8b8ae, 0.85);
        b.box(old, [0.75, 0.9, face - 0.004], [1.15, 0.5, 0.002]);

        for (const [k, c] of [[0, 0xc89a60], [1, 0xd8d4c8], [2, 0x6a8a6a]] as const) b.box(paint(c, 0.85), [0.75, 1.32 - k * 0.07, face - 0.006], [1.1, 0.035, 0.002]);
        scrawl(b, paint(0x6f7e98, 0.85), 'vank mrax', -1.0, 0.88, 0.2, face - 0.006, 0.1);
        scrawl(b, paint(0x6f7e98, 0.85), 'ekn ra vax', -1.6, 0.55, 0.15, face - 0.006, 0.1);

        // (Boxes and posters are placed in the frame's x; strokes as the viewer sees them, u = -x)
        // This year's: a fresh limewashed panel over its west end, the hammer, sickle and star,
        // and the slogan in red, a line in smaller letters under it
        b.box(lime, [-1.2, 0.88, face - 0.008], [1.12, 0.55, 0.002]);
        emblem(b, red, 0.42, 0.98, 0.5, face - 0.01);
        const line = 'ikn a vax';
        const big = Math.min(0.3, 1.35 / measure(line));
        scrawl(b, red, line, 0.78, 0.92, big, face - 0.01, 0.12);
        const small = 'mrax vao ekr';
        scrawl(b, charcoal, small, 0.2, 0.48, Math.min(0.13, 2.0 / measure(small)), face - 0.01, 0.11);

        // A red border, brushed
        for (const v of [0.35, 1.41]) b.box(red, [-1.2, v, face - 0.01], [1.1, 0.012, 0.002]);

        // Boys' charcoal: a name, a heart with an arrow through it, and the wicket they bowl at
        scrawl(b, charcoal, 'rmn', -1.35, 1.32, 0.09, face - 0.008, 0.12, 0.2);
        strokeLine(b, charcoal, [...arc(-1.32, 1.2, 0.06, 0.06, Math.PI * 1.25, 0, 6), ...arc(-1.2, 1.2, 0.06, 0.06, Math.PI, -Math.PI * 0.25, 6), [-1.26, 1.04], [-1.38, 1.164]], 0.012, face - 0.008);
        strokeLine(b, charcoal, [[-1.48, 1.06], [-1.06, 1.3]], 0.008, face - 0.008);

        for (const u of [-0.07, 0, 0.07]) strokeLine(b, charcoal, [[-1.0 + u, 0.24], [-1.0 + u, 0.8]], 0.018, face - 0.008);
        strokeLine(b, charcoal, [[-1.09, 0.83], [-0.91, 0.83]], 0.014, face - 0.008);
      });

      // The funeral notice again, and a film pasted over the old panel's corner
      b.poster([1.35, 0.72, face - 0.012], [0, 0, -1], 0.36, 0.48, NOTICE, -0.02);
      b.poster([2.0, 1.0, face - 0.012], [0, 0, -1], FILM_W, FILM_H, pasted.film[4]!, 0.03);
      scraps(1.85, 0.9, 0.8, face - 0.003, 77);
    });
  }

  // ---------------------------------------------------------------- the milestone
  // A PWD kilometre stone, set square to the road as IRC:8 has them so each face meets the
  // traffic heading its way: a cast slab ~0.5 m wide and 0.16 thick standing ~0.75 m, its round
  // head painted green for a state highway, lettered black on white in Malayalam and English
  {
    const { x, off } = junction.milestone;
    const white = paint(0xe8e4da, 0.8);
    const green = paint(0x1f6a3a, 0.6);
    const R = 0.25, T = 0.08, top = 0.5;
    beside(x, off, () => {
      b.box(M.concrete, [0, -0.02, 0], [0.14, 0.06, 0.32], 'y-');
      b.box(white, [0, top / 2, 0], [T, top / 2, R], 'y-');
      // The round head: a half disc each face and its curved edge
      const n = 8;

      for (let k = 0; k < n; k++) {
        const a0 = (k / n) * Math.PI, a1 = ((k + 1) / n) * Math.PI;
        const p0: [number, number] = [Math.cos(a0) * R, top + Math.sin(a0) * R];
        const p1: [number, number] = [Math.cos(a1) * R, top + Math.sin(a1) * R];

        for (const sx of [-1, 1]) b.tri(green, [sx * T, top, 0], [sx * T, p0[1], p0[0]], [sx * T, p1[1], p1[0]], [sx, 0, 0]);
        b.plane(green, [-T, p0[1], p0[0]], [T, p0[1], p0[0]], [T, p1[1], p1[0]], [-T, p1[1], p1[0]], [0, (p0[1] + p1[1]) / 2 - top, (p0[0] + p1[0]) / 2]);
      }

      b.block([0, top + R / 2, 0], [T, R / 2, R * 0.9]);
      b.open(() => {
        // The faces' lettering, a splash of road mud up the foot, and lichen on the head
        lettering(b, 'stoneA', [T + 0.003, 0.33, 0], [1, 0, 0], 0.44, 0.22);
        lettering(b, 'stoneB', [-T - 0.003, 0.33, 0], [-1, 0, 0], 0.44, 0.22);

        for (const sx of [-1, 1]) b.box(plain(0x5a4a3a, 0.95), [sx * (T + 0.002), 0.07, 0], [0.002, 0.07, R]);
        b.box(mouldOf(green), [0, top + R - 0.03, 0.06], [T + 0.002, 0.015, 0.09]);
      });
    });
  }

  // ---------------------------------------------------------------- party flags and bunting
  const bamboo: Mat = { color: hex(0x9a8a5e), roughness: 0.55, pattern: P.WOOD };
  const node: Mat = { color: hex(0x6a5a3a), roughness: 0.6, pattern: P.WOOD };
  const tops = new Map<number, V3>();

  junction.flags.forEach(({ x, off, height: h, kind }, i) => {
    const fly = i % 2 ? -1 : 1;
    beside(x, off, () => {
      // A green bamboo cut from someone's yard, leaning a little, nodes every ~40 cm, stood in a
      // few laterite stones
      const lean: [number, number] = [(hashed(x, 1, 61) - 0.5) * 0.12, (hashed(x, 2, 61) - 0.5) * 0.12];
      b.tube(bamboo, [0, 0, 0], 0.035, 0.018, h, 7, { lean: (v) => [lean[0] * v, lean[1] * v] });

      for (let y = 0.35 + hashed(x, 3, 61) * 0.1; y < h - 0.2; y += 0.36 + hashed(x, y, 62) * 0.1) {
        const u = y / h;
        b.tube(node, [lean[0] * u, y, lean[1] * u], 0.037 - u * 0.016, 0.037 - u * 0.016, 0.018, 7, { cap: false, lean: () => [0, 0] });
      }

      for (let k = 0; k < 4; k++) {
        const a = k * 1.7 + hashed(x, k, 63);
        b.blob(M.laterite, [Math.cos(a) * 0.12, 0.04, Math.sin(a) * 0.12], [0.08, 0.06, 0.07], 5, 3, 0.3);
      }

      flag(kind, [lean[0], h - 0.04, lean[1]], fly, x);
    });
    tops.set(x, world(x, off, [0, h - 0.12, 0]));
  });

  /**
   * A cloth flag ~0.9 x 0.6 m from its hoist at `top`, flying `fly` along the road: with no wind
   * it hangs limp, its fly end dropped and the cloth in loose folds.
   */
  function flag(kind: FlagKind, top: V3, fly: number, seed: number) {
    const W = 0.9, Hf = 0.6;
    const phase = hashed(seed, 5, 64) * 3;

    const S = (u: number, v: number): V3 => [
      top[0] + fly * u * W * 0.82,
      top[1] - v * Hf - 0.42 * u * u - 0.08 * u * v,
      top[2] + Math.sin(u * Math.PI * 2.6 + phase) * 0.07 * u + 0.02 * Math.sin(v * 3 + phase),
    ];

    const patch = (mat: Mat, u0: number, u1: number, v0: number, v1: number, nu: number, nv: number, lift = 0) => {
      for (let i = 0; i < nu; i++) {
        for (let j = 0; j < nv; j++) {
          const ua = u0 + ((u1 - u0) * i) / nu, ub = u0 + ((u1 - u0) * (i + 1)) / nu;
          const va = v0 + ((v1 - v0) * j) / nv, vb = v0 + ((v1 - v0) * (j + 1)) / nv;
          const q = [S(ua, va), S(ub, va), S(ub, vb), S(ua, vb)].map((p): V3 => [p[0], p[1], p[2] - lift]);
          b.plane(mat, q[0]!, q[1]!, q[2]!, q[3]!, [0, 0, -1]);
        }
      }
    };

    b.open(() => {
      if (kind === 'tricolour') {
        // The Congress flag: saffron, white, green, the hand on the white
        patch(cloth(0xe07a22), 0, 1, 0, 1 / 3, 6, 1);
        patch(cloth(0xeeeae0), 0, 1, 1 / 3, 2 / 3, 6, 1);
        patch(cloth(0x1e7a32), 0, 1, 2 / 3, 1, 6, 1);

        for (const l of [0.004, -0.004]) patch(cloth(0x2a4a8a), 0.42, 0.56, 0.38, 0.62, 1, 1, l);
      } else {
        patch(cloth(kind === 'red' ? 0xc41a12 : 0x147a3a), 0, 1, 0, 1, 6, 2);
        const white = cloth(0xf0ece0);

        for (const l of [0.004, -0.004]) {
          if (kind === 'red') {
            // Hammer, sickle and star small at the hoist's upper corner
            patch(white, 0.12, 0.3, 0.16, 0.22, 1, 1, l);
            patch(white, 0.17, 0.22, 0.12, 0.42, 1, 1, l);
            patch(white, 0.08, 0.13, 0.08, 0.12, 1, 1, l);
          } else {
            // The League's white crescent and star in the upper hoist
            patch(white, 0.1, 0.16, 0.1, 0.36, 1, 1, l);
            patch(white, 0.16, 0.24, 0.3, 0.36, 1, 1, l);
            patch(white, 0.27, 0.32, 0.16, 0.24, 1, 1, l);
          }
        }
      }

      // The cord lashing the hoist to the pole
      b.bar(plain(0xd8d0b8, 0.8), [top[0], top[1] + 0.02, top[2]], [top[0], top[1] - Hf - 0.02, top[2]], 0.006);
    });
  }

  // Strings of small red paper flags across the road for the area conference, from a road
  // pole's arm to a bamboo pole on the far verge, sagging half a metre
  const paper = cloth(0xc8221a);
  const string = plain(0x2a2620, 0.8);

  for (const { from, to, y } of junction.bunting) {
    const a = world(from, ROAD.half + 0.8, [0.12, y, 0]);
    const c = tops.get(to) ?? world(to, 0, [0, y, 0]);
    const segs = 18;
    const pts: V3[] = [];

    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      pts.push([a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u - 4 * u * (1 - u) * 0.5, a[2] + (c[2] - a[2]) * u]);
    }

    b.sweep(string, pts, pts.map(() => 0.004), 3);
    b.open(() => {
      const len = Math.hypot(c[0] - a[0], c[2] - a[2]);
      const count = Math.floor(len / 0.32);

      for (let k = 1; k < count; k++) {
        const u0 = k / count, u1 = u0 + 0.17 / len;
        const at = (u: number): V3 => [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u - 4 * u * (1 - u) * 0.5, a[2] + (c[2] - a[2]) * u];
        const p0 = at(u0), p1 = at(u1);
        // Each hangs ~13 cm, turned a little its own way out of the string's line
        const tw = (hashed(from, k, 65) - 0.5) * 0.08;
        const drop = 0.13;
        b.plane(paper, p0, p1, [p1[0] + tw, p1[1] - drop, p1[2] + tw], [p0[0] + tw, p0[1] - drop, p0[2] + tw], [1, 0, 0]);
      }
    });
  }

  // ---------------------------------------------------------------- the STD/ISD/PCO booth, shut
  // The Gulf call box of 2005: an aluminium-and-glass cabin on its own step, sunmica below the
  // waist and glass above, the yellow board on top; the push-button phone and its call-charge
  // meter on a shelf inside, the door padlocked for the night
  {
    const { x, off, w, h } = junction.booth;
    const al: Mat = { color: hex(0xb4b4ae), roughness: 0.4, metallic: 1, pattern: P.STEEL };
    const glass: Mat = { color: [0.02, 0.02, 0.02], roughness: 0.05, pattern: P.GLASS };
    const sunmica = paint(0xc8b48a, 0.45);
    const step = 0.15, hw = w / 2;
    beside(x, off, () => {
      b.box(M.concrete, [0, step / 2 - 0.05, hw], [hw + 0.06, step / 2 + 0.05, hw + 0.06], 'y-');
      const y0 = step, y1 = step + h;

      for (const [sx, sz] of [[-1, 0], [1, 0], [-1, 1], [1, 1]] as const) b.box(al, [sx * (hw - 0.02), (y0 + y1) / 2, sz * (w - 0.04) + 0.02], [0.02, h / 2, 0.02]);
      b.box(al, [0, y1 + 0.03, hw], [hw + 0.02, 0.03, hw + 0.02]);

      // Four sides: sunmica to the waist, glass above, an aluminium rail between
      const sides: [V3, V3, V3][] = [
        [[0, 0, 0.005], [hw - 0.04, 0, 0.004], [0, 0, -1]],
        [[0, 0, w - 0.005], [hw - 0.04, 0, 0.004], [0, 0, 1]],
        [[-hw + 0.005, 0, hw], [0.004, 0, hw - 0.04], [-1, 0, 0]],
        [[hw - 0.005, 0, hw], [0.004, 0, hw - 0.04], [1, 0, 0]],
      ];

      for (const [c, half] of sides) {
        b.box(sunmica, [c[0], y0 + 0.45, c[2]], [half[0], 0.45, half[2]]);
        b.box(al, [c[0], y0 + 0.92, c[2]], [Math.max(half[0], 0.012), 0.02, Math.max(half[2], 0.012)]);
        b.box(glass, [c[0], y0 + 1.47, c[2]], [half[0], 0.53, half[2]]);
      }

      b.open(() => {
        // The door's handle and the padlock on its hasp, a sticker on the glass
        b.box(al, [hw - 0.1, y0 + 1.0, -0.012], [0.01, 0.08, 0.01]);
        b.box({ ...al, color: hex(0x8a7a3a) }, [hw - 0.1, y0 + 0.88, -0.02], [0.022, 0.028, 0.01]);
        b.box(paint(0xe8c21a, 0.5), [-0.15, y0 + 1.6, -0.002], [0.09, 0.05, 0.001]);
        // The shelf, the phone (cream body, black handset, red buttons) and the meter's dark display
        b.box(M.teak, [0, y0 + 1.0, w - 0.16], [hw - 0.06, 0.012, 0.12]);
        b.box(plain(0xd8ccb0, 0.45), [-0.1, y0 + 1.05, w - 0.17], [0.1, 0.04, 0.09]);
        b.bar(plain(0x1a1a1a, 0.4), [-0.19, y0 + 1.1, w - 0.2], [-0.01, y0 + 1.1, w - 0.2], 0.018);
        b.box(plain(0xa82018, 0.4), [-0.1, y0 + 1.092, w - 0.13], [0.05, 0.002, 0.03]);
        b.box(plain(0x2a2a26, 0.4), [0.17, y0 + 1.06, w - 0.17], [0.07, 0.05, 0.04]);
        b.box(plain(0x0e1410, 0.15), [0.17, y0 + 1.075, w - 0.212], [0.05, 0.018, 0.001]);
        // The coiled cord and a stool pushed under the shelf
        b.sweep(plain(0x1a1a1a, 0.4), [[-0.19, y0 + 1.09, w - 0.2], [-0.24, y0 + 0.98, w - 0.24], [-0.2, y0 + 0.9, w - 0.22], [-0.17, y0 + 1.04, w - 0.18]], [0.006, 0.006, 0.006, 0.006], 3);
      });
      b.prop('stool', [0.05, step, w - 0.4], 0.4, 2.2);

      // The board over the front, on a steel frame
      b.box(paint(0xd8b018, 0.6), [0, y1 + 0.2, -0.03], [hw + 0.06, 0.14, 0.015]);
      lettering(b, 'pco', [0, y1 + 0.2, -0.047], [0, 0, -1], w + 0.08, 0.2);
    });
  }

  // The notice once more on the road pole at the lane mouth, below the older bills, wrapped
  // round the pole's face the way a sheet too wide for it goes on
  beside(-30, ROAD.half + 0.8, () => b.poster([0, 1.6, -0.104], [0, 0, -1], 0.27, 0.36, NOTICE, -0.03));
}

export type { FlagKind };
