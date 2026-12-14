// The road outside the gate, as a Kerala village road is at night: concrete poles with curved
// arms, sodium lamps humming orange (one dying and coming back), tube-light poles further out,
// sagging wires and a transformer; the temple's arch over the path, outlined in serial lights;
// black-and-white kerbs; and across the road a row of shops. The tea shop is still open under
// its tube light, with jars of snacks, bananas hanging, the kettle on the boil and the TV on;
// the provision store has its shutter half up; the others are shut, a signboard or a medical
// cross still lit. The junction's bus stop (junction.ts), a parked auto, a scooter, a bicycle.

import { lampColor } from '../../content/night.ts';
import { Builder, hex, mapV3, P, type Mat, type V3 } from '../../render/geo.ts';
import { rng } from '../../math/random.ts';
import type { Lamp, LampKind } from '../../render/flicker.ts';
import { parkedScooter, shops, teaBench, type Shop } from '../../content/shopfront.ts';
import { M, ROAD } from '../../content/world.ts';
import { heightAt, roadZ } from '../terrain.ts';
import { slipperPairs } from './clutter.ts';
import { buildJunction, lettering } from './junction.ts';

const SODIUM = lampColor.sodium;
const TUBE = lampColor.tube;
const WARM: V3 = [1, 0.72, 0.42];

const lit = (pattern: number, emission: V3): Mat => ({ color: [0, 0, 0], roughness: 1, emission, pattern });
const paint = (h: number, rough = 0.75): Mat => ({ color: hex(h), roughness: rough, pattern: P.PAINT });
const plain = (h: number, rough = 0.6, metallic = 0): Mat => ({ color: hex(h), roughness: rough, metallic, pattern: P.PLAIN });

const S = {
  tube: lit(P.TUBE, [5.5, 7, 7.5]),
  tubeBad: lit(P.TUBE_BAD, [5.5, 7, 7.5]),
  cfl: lit(P.CFL, [7, 6.6, 5.8]),
  bulb: lit(P.BULB, [12, 7, 2.6]),
  serial: lit(P.SERIAL, [1, 1, 1]),
  // An old CRT runs ~150-250 cd/m2, a little brighter than the lit box signs (0.18): at 2.2-2.6 it
  // blazed like a tube light
  tv: lit(P.TV, [0.3, 0.36, 0.45]),
  // A backlit box sign is a thin flex or acrylic face over one or two tubes. The tube here is 7,
  // standing for a T8's ~10,000 cd/m2, so 1 unit is ~1,400 cd/m2. Lighting guidance for signs in
  // a dark rural zone (ILP PLG05, zone E2) caps them at ~400 cd/m2, and a dusty village box runs
  // nearer 250, which is 0.18 here. At 1.1 (~1,500 cd/m2) it read as a glowing slab beside a
  // tube-lit painted board, which only reaches ~0.2-0.3 (white enamel ~0.75 at ~1 m from the tube).
  sign: lit(P.SIGN, [0.24, 0.22, 0.17]),
  // The chemist's green acrylic cross, a bulb behind it: ~500 cd/m2 (it was 6, an LED stadium screen)
  cross: lit(P.BULB, [0.05, 0.38, 0.09]),
  glass: { color: [0.02, 0.02, 0.02], roughness: 0.05, pattern: P.GLASS },
  pole: { color: hex(0x8c8a84), roughness: 0.9, pattern: P.CONCRETE },
  rubber: plain(0x111111, 0.8),
  chrome: plain(0xc8c8c8, 0.2, 1),
  black: plain(0x161616, 0.55),
  red: plain(0xb0201a, 0.45),
  blue: plain(0x1e4e9a, 0.45),
  green: plain(0x2a7a3a, 0.5),
  banana: plain(0xd8b830, 0.6),
  bananaGreen: plain(0x8aa030, 0.6),
  aluminium: { color: hex(0xb8b8b4), roughness: 0.35, metallic: 1, pattern: P.STEEL },
  sack: plain(0xc8b898, 0.95),
  rice: plain(0xe8e2d4, 0.9),
} satisfies Record<string, Mat>;

const GOODS = [0xd83020, 0x2050c0, 0xe8c020, 0x30a040, 0xf0f0e8, 0xe07020, 0x8030a0, 0x20a0b0].map((h) => plain(h, 0.5));
const WALLS = [paint(0x3f8a9a), paint(0x7aa85a), paint(0xd8a040), paint(0xc87890), paint(0xe8e0cf), paint(0x4a6ab0)];

/**
 * Which poster from the atlas: Che and the party, films, a coaching ad, the lottery. Cell 1 is
 * the one fresh funeral notice and cell 10 the painted lettering (junction.ts), never random.
 */
const POLITICAL = [0, 2, 3];
const FILMS = [4, 5, 6, 7, 8];
const ADS = [9, 11];
const hashed = (x: number, z: number, k = 0) => Math.abs(Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453) % 1;

/** A paint or sheet aged its own way at `at` (dice from where it stands): darker, or faded toward grey. */
const weathered = (m: Mat, at: number, by = 1): Mat => {
  const dark = 1 - hashed(at, 41) * 0.14 * by;
  const fade = hashed(at, 42) * 0.28 * by;
  const g = (m.color[0] + m.color[1] + m.color[2]) / 3;

  return { ...m, color: mapV3(m.color, (v) => (v * (1 - fade) + g * 0.92 * fade) * dark) };
};

const posterAt = (x: number, z: number, k = 0) => {
  const h = hashed(x, z, k);
  const list = h < 0.38 ? POLITICAL : h < 0.85 ? FILMS : ADS;

  return list[Math.floor(hashed(x, z, k + 1) * list.length)]!;
};

// The upper sheet and sill stay in the street mesh. These slats unroll into the opening.
export function provisionShutter() {
  const b = new Builder(true);
  const count = 12;

  for (let i = 0; i < count; i++) {
    b.box(M.tin, [0, -(i + 0.5) / count, 0], [1.8, 0.5 / count, 0.018]);
    b.box(M.steel, [0, -(i + 1) / count, -0.021], [1.8, 0.009, 0.012]);
  }

  return b.model();
}

type Pole = { px: number; kind: 'sodium' | 'sodiumBad' | 'tube' | 'tubeBad' };

// The pole by the shops stands in the gap between the medical shop's sunshade and the lock-up's
// awning (at x = 12 it stood inside the lock-up's tin)
export const roadPoles: Pole[] = [
  { px: -110, kind: 'tube' }, { px: -78, kind: 'tube' }, { px: -55, kind: 'tubeBad' }, { px: -30, kind: 'sodium' },
  { px: -9, kind: 'sodium' }, { px: 10.4, kind: 'sodium' }, { px: 33, kind: 'sodiumBad' }, { px: 55, kind: 'sodium' },
  { px: 78, kind: 'tube' }, { px: 98, kind: 'tube' },
];

export const poleOffset = ROAD.half + 0.8;

// A wall film poster: 54 x 72 cm, the atlas's 3:4 cell, near the real 20 x 30 in (51 x 76 cm) sheet
const FILM_W = 0.54, FILM_H = 0.72;

export function buildStreet() {
  const b = new Builder(true);
  const lamps: Lamp[] = [];
  const r = rng(29);

  const light = (position: V3, color: V3, intensity: number, range: number, kind: LampKind, seed: number, extra: Partial<Lamp> = {}) =>
    lamps.push({ position, color, intensity, range, kind, seed, ...extra });

  /** The frame of a place beside the road: x along it, -z toward it, y from the ground. */
  const beside = (x: number, off: number, fn: (y: number) => void) => {
    const z = roadZ(x) + off;
    const y = heightAt(x, z);
    const toward = Math.atan2(roadZ(x + 1) - roadZ(x - 1), 2);
    b.with({ at: [x, y, z], yaw: -toward }, () => fn(y));

    return { z, y, yaw: -toward };
  };

  const world = (x: number, off: number, local: V3): V3 => {
    const z = roadZ(x) + off;
    const y = heightAt(x, z);
    const yaw = -Math.atan2(roadZ(x + 1) - roadZ(x - 1), 2);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);

    return [x + local[0] * c + local[2] * s, y + local[1], z - local[0] * s + local[2] * c];
  };

  // ================================================================ poles, lamps and wires
  const tops: V3[][] = [];
  roadPoles.forEach(({ px, kind }, i) => {
    const off = poleOffset;
    const seed = (i * 0.137) % 0.45;
    beside(px, off, () => {
      // A tapered concrete pole, the KSEB kind, with its holes and climbing steps
      b.frustum(S.pole, [0, 0, 0], [0.14, 0.1], [0.07, 0.06], -0.3, 8.4, 'top');

      for (let y = 1.2; y < 7.5; y += 0.6) b.box(M.dark, [0, y, 0.101 - (y / 8.4) * 0.04], [0.03, 0.08, 0.01]);
      // Cross-arm with insulators for the wires
      b.box(M.steel, [0, 8.1, 0], [0.7, 0.03, 0.04]);

      for (const ix of [-0.6, -0.2, 0.2, 0.6]) b.lathe(plain(0xd8d4c8, 0.3), [ix, 8.13, 0], [[0, 0], [0.035, 0], [0.04, 0.04], [0.02, 0.06], [0.03, 0.09], [0, 0.11]], 8);
      // The curved GI arm and the lamp
      b.sweep(M.steel, [[0, 6.9, -0.08], [0, 7.25, -0.6], [0, 7.45, -1.3], [0, 7.5, -2.1]], [0.035, 0.035, 0.032, 0.03], 6);

      if (kind === 'tube' || kind === 'tubeBad') {
        b.box(M.steel, [0, 7.48, -2.1], [0.08, 0.03, 0.62]);
        b.with({ at: [0, 0, 0], yaw: 0 }, () => b.seeded(seed, () => b.box(kind === 'tube' ? S.tube : S.tubeBad, [0, 7.42, -2.1], [0.018, 0.018, 0.58])));
      } else {
        b.lathe(M.steel, [0, 7.42, -2.25], [[0.0, 0.14], [0.2, 0.1], [0.22, 0.04], [0.2, 0.0]], 12);
        b.seeded(seed, () => b.lathe(kind === 'sodium' ? M.sodium : M.sodiumBad, [0, 7.42, -2.25], [[0.18, 0.0], [0.12, -0.07], [0, -0.09]], 12));
      }

      // Notices and a cable-TV junction box strapped on
      if (r() < 0.6) {
        r();
        b.poster([0, 2.2 + r(), -0.13], [0, 0, -1], 0.34, 0.45, posterAt(px, 1), (hashed(px, 2) - 0.5) * 0.12);
      }

      if (r() < 0.5) b.box(plain(0x2a2a2a), [0.12, 5.2, 0], [0.06, 0.12, 0.06]);
    });
    const head = world(px, off, [0, 7.36, kind.startsWith('tube') ? -2.1 : -2.25]);
    const tube = kind.startsWith('tube');
    light(head, tube ? TUBE : SODIUM, tube ? 5.5 : 11, tube ? 12 : 15, kind, seed, { spot: [0.8, 1.3], shadow: px === -9 || px === 10.4 });
    tops.push([-0.6, -0.2, 0.2].map((ix) => world(px, off, [ix, 8.24, 0])));
  });

  // The wires sag between poles; the cable-TV line hangs lower and slacker
  for (let i = 0; i + 1 < roadPoles.length; i++) {
    for (let k = 0; k < 3; k++) {
      const a = tops[i]![k]!;
      const c = tops[i + 1]![k]!;
      const segs = 14;
      const sag = k === 2 ? 1.1 : 0.55;
      const pts: V3[] = [];

      for (let s = 0; s <= segs; s++) {
        const u = s / segs;
        pts.push([a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u - (k === 2 ? 1.2 : 0) - 4 * u * (1 - u) * sag, a[2] + (c[2] - a[2]) * u]);
      }

      b.sweep(M.dark, pts, pts.map(() => (k === 2 ? 0.016 : 0.01)), 3);
    }
  }

  // A transformer on a double pole by the road, west of the shops
  beside(-21, ROAD.half + 2.2, () => {
    b.prop('pole1', [0, 0, 0], 0, 1.3);
    b.box(plain(0xc8b030, 0.6), [0, 1.6, -0.2], [0.22, 0.16, 0.01]);
    b.prop('utility', [1.2, 0, 0.1], -0.3);
  });
  beside(-40, ROAD.half + 2.4, () => b.prop('pole2', [0, 0, 0], 0.2, 1.3));
  beside(44, ROAD.half + 2.4, () => b.prop('pole3', [0, 0, 0], -0.1, 1.3));

  // ================================================================ the temple arch over the path
  {
    const z = roadZ(0) - ROAD.half - 1.2;
    const y = heightAt(0, z);
    b.with({ at: [0, y, z], yaw: 0 }, () => {
      for (const s of [-1, 1]) {
        b.box(M.plaster, [s * 3.3, 2.6, 0], [0.32, 2.6, 0.32], 'y-');
        b.box(M.laterite, [s * 3.3, 0.3, 0], [0.4, 0.4, 0.4], 'y-');
        b.box(M.ochre, [s * 3.3, 5.25, 0], [0.4, 0.12, 0.4]);
        b.lathe(M.gold, [s * 3.3, 5.37, 0], [[0, 0], [0.14, 0.04], [0.1, 0.16], [0.05, 0.22], [0.08, 0.32], [0, 0.55]], 10);
      }

      b.box(M.plaster, [0, 4.75, 0], [3.0, 0.42, 0.26]);
      b.box(M.ochre, [0, 4.3, 0], [3.0, 0.04, 0.3]);
      b.roof(M.tile, [0, 0, 0], [3.8, 0.75], [3.1, 0.05], 5.18, 5.8, { sag: 0.12, rows: 3 });
      b.seeded(0.19, () => b.box(S.sign, [0, 4.75, 0.27], [2.6, 0.32, 0.01]));
      b.seeded(0.19, () => b.box(S.sign, [0, 4.75, -0.27], [2.6, 0.32, 0.01]));

      // Serial lights all round the arch, both faces
      for (const fz of [0.36, -0.36]) {
        for (let i = 0; i <= 44; i++) b.blob(S.serial, [-3.0 + (i / 44) * 6.0, 5.2, fz], [0.025, 0.025, 0.025], 4, 2);

        for (const s of [-1, 1]) for (let i = 0; i <= 26; i++) b.blob(S.serial, [s * 2.95, 0.6 + (i / 26) * 3.65, fz], [0.025, 0.025, 0.025], 4, 2);
      }
    });
    light([0, y + 4.2, z + 0.9], WARM, 1.6, 7, 'bulb', 0.19);
  }

  // Footwear left either side of the path before the gopuram steps by those gone in for the
  // evening worship; nobody walks into a Kerala temple shod
  for (const [x, pairs] of [[-1.9, 4], [1.75, 3]] as const) {
    beside(x, -(ROAD.half + 2.8), () => slipperPairs(b, r, [0, 0, 0], 0, pairs, 0.4));
  }

  // ================================================================ kerbs painted black and white
  for (const side of [-1, 1]) {
    for (let x = -46; x < 46; x += 0.6) {
      if (side < 0 && Math.abs(x) < 2.3) continue;

      // ...and where the forest path leaves the road
      if (side < 0 && Math.abs(x - 20) < 1.4) continue;

      if (side > 0 && x > -17.5 && x < -13.5) continue;

      // ...and at the junction, where the murram lanes leave the road south (x = -30, to the
      // tharavad) and north (x = -44): nobody kerbs a lane mouth, carts and autos turn there
      if ((side < 0 && Math.abs(x + 30) < 2.1) || (side > 0 && Math.abs(x + 44) < 2)) continue;
      const k = Math.round((x + 46) / 0.6);
      beside(x, side * (ROAD.half + 0.12), () => b.box(k % 2 ? M.white : M.black, [0, 0.07, 0], [0.27, 0.11, 0.09], 'y-'));
    }
  }

  // ================================================================ the shops across the road
  const FRONT = ROAD.half + 1.7;

  // The covered drain along the shop fronts: precast slabs, 0.6 m across and laid end to end,
  // each a little proud or sunk and its own shade of grey, one cracked across and patched
  b.open(() => {
    for (let x = -8.6; x < 15; x += 0.92) {
      const k = hashed(x, 7);
      const grey = 0.75 + hashed(x, 8) * 0.3;
      const slab: Mat = { ...M.concrete, color: [M.concrete.color[0] * grey, M.concrete.color[1] * grey, M.concrete.color[2] * grey * 0.97] };
      beside(x + 0.46, ROAD.half + 0.62, () => {
        b.box(slab, [0, 0.03 + (k - 0.5) * 0.02, 0], [0.45, 0.05, 0.31], 'y-');

        if (k < 0.12) b.box(M.dark, [0.05, 0.081 + (k - 0.5) * 0.02, 0], [0.012, 0.002, 0.3]);
      });
    }
  });

  // Service wires sagging from the road poles to the shops' meters
  for (const [px, shop] of [[-9, shops.signboard], [-9, shops.bakery], [10.4, shops.lockup], [10.4, shops.medical]] as const) {
    const sx = shop.x;
    const a = world(px, poleOffset, [0.12, 6.4, 0]);
    const c = world(sx, FRONT, [sx < px ? 1.2 : -1.2, shop.height + 0.15, -0.02]);
    const pts: V3[] = [];

    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      pts.push([a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u - 4 * u * (1 - u) * 0.35, a[2] + (c[2] - a[2]) * u]);
    }

    b.sweep(M.dark, pts, pts.map(() => 0.006), 3);
  }

  /**
   * A shop's shell: plinth, side and back walls, ceiling, and either a Mangalore-tiled roof or a
   * flat RCC slab, with its awning. Returns the ceiling height and where the sign goes.
   */
  const shell = (shop: Shop, wall: Mat) => {
    const { w, depth: D, height: H } = shop;
    const top = 0.25 + H;
    b.box(M.concrete, [0, -0.25, D / 2], [w / 2 + 0.05, 0.5, D / 2 + 0.4], 'y-');

    for (const s of [-1, 1]) b.box(wall, [s * (w / 2 - 0.1), 0.25 + H / 2, D / 2], [0.1, H / 2, D / 2], 'y-');
    b.box(wall, [0, 0.25 + H / 2, D - 0.1], [w / 2, H / 2, 0.1], 'y-');
    b.box(wall, [0, H, 0.1], [w / 2, 0.25, 0.1]);
    b.box(plain(0x8a8478, 0.9), [0, top, D / 2], [w / 2, 0.05, D / 2]);
    b.box(plain(0x3a3632, 0.9), [0, 0.26, D / 2], [w / 2 - 0.2, 0.01, D / 2 - 0.2]);
    const mould: Mat = { ...wall, color: [wall.color[0] * 0.42, wall.color[1] * 0.46, wall.color[2] * 0.38] };
    let streakTop = top;
    let sign = top + 0.25;

    if (shop.roof === 'tile') {
      // Tiles at ~28 deg, whatever the shop's depth
      const rise = (D / 2 + 0.4) * 0.54;
      b.roof(weathered(M.mtile, shop.x, 1.4), [0, 0, D / 2], [w / 2 + 0.35, D / 2 + 0.4], [w / 2 + 0.35, 0.05], top + 0.05, top + 0.05 + rise, { sag: 0.05, rows: 3, sides: [0, 2] });

      for (const s of [-1, 1]) b.tri(wall, [s * (w / 2 - 0.05), top + 0.05, -0.35], [s * (w / 2 - 0.05), top + 0.05, D + 0.35], [s * (w / 2 - 0.05), top + rise + 0.03, D / 2], [s, 0, 0]);
    } else {
      // A flat RCC slab, its edge band, a parapet standing high at the front for the signboard,
      // and the column rods left rusting at the corners for the upper floor the owner means to add
      b.box(M.concrete, [0, top + 0.08, D / 2], [w / 2 + 0.12, 0.08, D / 2 + 0.12]);
      b.box(wall, [0, top + 0.55, -0.06], [w / 2 + 0.12, 0.4, 0.06]);

      for (const s of [-1, 1]) b.box(wall, [s * (w / 2 + 0.06), top + 0.34, D / 2 + 0.03], [0.06, 0.18, D / 2 + 0.09]);
      b.box(wall, [0, top + 0.34, D + 0.06], [w / 2 + 0.12, 0.18, 0.06]);
      const rust: Mat = { ...M.steel, color: hex(0x5a3422) };

      for (const [cx, cz] of [[-1, 0.12], [1, 0.12], [-1, D - 0.12], [1, D - 0.12]] as const) {
        for (const [ox, oz] of [[-0.06, -0.06], [0.06, -0.06], [-0.06, 0.06], [0.06, 0.06]] as const) {
          const x0 = cx * (w / 2 - 0.12) + ox;
          const len = 0.45 + hashed(x0, cz + oz, 21) * 0.45;
          const lean = (hashed(x0, cz, 22) - 0.5) * 0.12;
          b.bar(rust, [x0, top + 0.16, cz + oz], [x0 + lean, top + 0.16 + len, cz + oz + lean * 0.5], 0.006);
        }
      }

      // A black water tank on a few bricks, and its overflow's dark trail down the front
      b.box(M.laterite, [w * 0.22, top + 0.22, D * 0.6], [0.36, 0.06, 0.36]);
      b.lathe(plain(0x121212, 0.45), [w * 0.22, top + 0.28, D * 0.6], [[0, 0], [0.42, 0], [0.45, 0.08], [0.45, 0.8], [0.38, 0.9], [0.16, 0.95], [0.16, 1.0], [0, 1.0]], 14);
      streakTop = top + 0.95;
      sign = top + 0.55;
      b.open(() => {
        for (let k = 0; k < 5; k++) {
          const sx = (hashed(shop.x, k, 23) - 0.5) * (w - 0.2);
          const len = 0.3 + hashed(shop.x, k, 24) * 0.5;
          b.box(mould, [sx, top + 0.95 - len / 2, -0.125], [0.04 + hashed(k, shop.x, 25) * 0.06, len / 2, 0.004]);
        }
      });
    }

    // Black monsoon streaks down the side walls from under the tiles, behind the posters
    b.open(() => {
      for (const s of [-1, 1]) {
        for (let z = 0.3 + hashed(w, s, 11) * 0.6; z < D - 0.2; z += 0.5 + hashed(z, s, 12) * 0.9) {
          const len = 0.4 + hashed(z, s, 13) * 1.4;
          const half = 0.05 + hashed(z, s, 14) * 0.12;
          b.box(mould, [s * (w / 2 + 0.006), streakTop - len * 0.35, z], [0.004, len * 0.35, half]);
          b.box(mould, [s * (w / 2 + 0.006), streakTop - len * 0.82, z], [0.004, len * 0.12, half * 0.45]);
        }
      }
    });
    awning(shop, mould);

    // Posters pasted on the side walls, peeling
    // (often two or three of the same, side by side, the way a film's are pasted up)
    for (let i = 0; i < 3; i++) {
      const s = r() < 0.5 ? -1 : 1;
      r();
      const y = 1.2 + r() * 1.2;
      const z = 0.6 + r() * (D - 1.4);
      const k = posterAt(w * 7.1 + i, z);
      const copies = FILMS.includes(k) && hashed(w, z, 3) < 0.6 ? 2 : 1;

      for (let j = 0; j < copies; j++) {
        const zz = z + (j - (copies - 1) / 2) * 0.57;
        b.poster([s * (w / 2 + 0.012 + i * 0.002), y, zz], [s, 0, 0], FILM_W, FILM_H, k, (hashed(zz, y, 4) - 0.5) * 0.06);
      }
    }

    return { top, sign };
  };

  /** The awning out over the step, on the shop's front: tin, a tarpaulin or a cast sunshade. */
  function awning(shop: Shop, mould: Mat) {
    const { w, height: H, awning: a } = shop;

    if (a.kind === 'tin') {
      // Corrugated GI at ~11 deg, from the lintel out over the step on two GI pipes set in the
      // ground (the old posts started at plinth height, floating past the plinth's edge)
      const d = a.depth;
      const sheet = weathered(a.rust > 0.5 ? { ...M.tin, color: hex(0x6e5a48) } : M.tin, shop.x, 0.6 + a.rust);
      const yu = (z: number) => H + 0.03 + 0.2 * z;
      b.plane(sheet, [-w / 2 - 0.1, yu(-d) + 0.02, -d], [w / 2 + 0.1, yu(-d) + 0.02, -d], [w / 2 + 0.1, H + 0.05, 0], [-w / 2 - 0.1, H + 0.05, 0], [0, 1, -0.2]);
      b.plane(sheet, [-w / 2 - 0.1, yu(-d), -d], [w / 2 + 0.1, yu(-d), -d], [w / 2 + 0.1, H + 0.03, 0], [-w / 2 - 0.1, H + 0.03, 0], [0, -1, 0.2]);

      for (const s of [-1, 1]) b.tube(M.steel, [s * (w / 2 - 0.05), 0, -(d - 0.1)], 0.025, 0.025, yu(-(d - 0.1)), 6);
      b.box(M.steel, [0, yu(-(d - 0.05)) - 0.01, -(d - 0.05)], [w / 2 + 0.05, 0.02, 0.02]);

      // Rust run in brown tongues down the sheet's front edge from the overlaps
      if (a.rust > 0.3) {
        const brown = { ...M.tin, color: hex(0x5a3a26) };

        for (let x = -w / 2 + 0.3; x < w / 2; x += 0.62 + hashed(x, shop.x, 31) * 0.5) {
          const len = 0.15 + hashed(x, shop.x, 32) * 0.35 * a.rust;
          const z0 = -d + 0.01;
          b.plane(brown, [x - 0.07, yu(z0) + 0.024, z0], [x + 0.07, yu(z0) + 0.024, z0], [x + 0.05, yu(z0 + len) + 0.024, z0 + len], [x - 0.05, yu(z0 + len) + 0.024, z0 + len], [0, 1, -0.2]);
        }
      }
    } else if (a.kind === 'tarp') {
      // A tarpaulin tied off the lintel and out to two bamboo poles, sagging between its ties
      const d = a.depth;
      const tarp: Mat = { color: hex(a.color), roughness: 0.7, pattern: P.CLOTH, doubleSided: true };
      const nx = 6;
      const nz = 3;

      const at = (i: number, j: number): V3 => {
        const u = i / nx;
        const v = j / nz;
        const x = (u - 0.5) * (w + 0.2);
        const z = -v * d;

        return [x, H + 0.08 - v * 0.5 - 4 * u * (1 - u) * (0.04 + v * 0.1) - 4 * v * (1 - v) * 0.05, z];
      };

      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < nz; j++) b.plane(tarp, at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j), [0, 1, 0]);
      }

      const bamboo: Mat = { color: hex(0x8a7a52), roughness: 0.6, pattern: P.WOOD };

      for (const s of [-1, 1]) {
        const p = at(s < 0 ? 0 : nx, nz);
        b.tube(bamboo, [p[0], 0, p[2]], 0.035, 0.03, p[1] + 0.18, 6);
        // The nylon cord from the tarp's eyelet round the pole
        b.bar(plain(0xd8c838, 0.7), [p[0], p[1], p[2]], [p[0], p[1] + 0.05, p[2] + 0.02], 0.004);
      }

      // Its front edge folded over and a fade line where the sun has bleached it
      b.bar(tarp, at(0, nz), at(nx, nz), 0.01);
    } else {
      // A cast chajja over the shutter, plastered, a drip groove under its lip, mould on its edge
      const d = a.depth;
      b.open(() => {
        b.box(M.concrete, [0, H + 0.06, -d / 2], [w / 2 + 0.05, 0.06, d / 2]);
        b.box(mould, [0, H + 0.07, -d - 0.004], [w / 2 + 0.05, 0.045, 0.004]);
        b.box(M.dark, [0, H - 0.001, -d + 0.05], [w / 2, 0.002, 0.008]);
      });
    }
  }

  /** A rolling shutter from the floor up to `h`, its slats horizontal. */
  const shutter = (w: number, h: number) => {
    b.plane(M.tin, [-w / 2 + 0.2, 0.26, 0.02], [-w / 2 + 0.2, 0.26 + h, 0.02], [w / 2 - 0.2, 0.26 + h, 0.02], [w / 2 - 0.2, 0.26, 0.02], [0, 0, -1]);
    b.tube(M.tin, [-w / 2 + 0.2, 2.95, -0.05], 0.12, 0.12, 0.01, 12);
    b.box(M.tin, [0, 2.92, -0.06], [w / 2 - 0.2, 0.13, 0.12]);
    b.box(M.steel, [0, 0.32, -0.02], [0.08, 0.04, 0.02]);
  };

  /** Shelves of boxed and bottled goods against the back wall. */
  const shelves = (w: number, z: number) => {
    for (let k = 0; k < 4; k++) {
      const y = 0.7 + k * 0.55;
      b.box(M.teak, [0, y, z], [w / 2 - 0.25, 0.02, 0.22]);

      const count = Math.floor((w - 0.55) / 0.92);

      for (let i = 0; i < count; i++) {
        const x = (i - (count - 1) / 2) * 0.96;
        b.prop('groceries', [x, y + 0.02, z - 0.08], (k + i) % 2 * Math.PI + 0.04 * Math.sin(i + k));
      }
    }
  };

  /**
   * A bunch of bananas hung on coir from `y`: a 70 cm stalk, its hands in tiers, the fingers
   * curving up and out from the stalk as they grow, a few already broken off and sold. `kind`:
   * 0 ripe poovan, 1 nendran going from green, 2 overripe and spotting.
   */
  function bananaBunch(bx: number, y: number, z: number, kind: number) {
    const coir = plain(0x6a5434, 0.9);
    const stalk = plain(0x5a5a2a, 0.8);
    const fruit = [plain(0xd8b830, 0.6), plain(0xb8b03a, 0.6), plain(0xb08a2a, 0.65)][kind]!;
    const len = 0.62 + hashed(bx, kind, 51) * 0.18;
    const hang = 0.12 + hashed(bx, kind, 52) * 0.1;
    b.bar(coir, [bx, y, z], [bx, y - hang, z], 0.006);
    b.bar(stalk, [bx, y - hang, z], [bx + 0.02, y - hang - len - 0.12, z + 0.01], 0.022);
    const hands = 5 + Math.floor(hashed(bx, kind, 53) * 3);

    for (let h = 0; h < hands; h++) {
      const hy = y - hang - 0.08 - (h / hands) * len;
      // Hands get smaller toward the bottom of the bunch
      const size = 1 - (h / hands) * 0.35;
      const facing = h * 2.1 + bx;

      for (let f = 0; f < 11; f++) {
        if (hashed(bx + h, f, 54 + kind) < 0.12 + (h === 0 ? 0.3 : 0)) continue;
        const a = facing + ((f - 5) / 5) * 1.6;
        const ox = Math.sin(a);
        const oz = Math.cos(a);
        const r0 = 0.03;
        const reach = 0.09 * size;
        const base: V3 = [bx + ox * r0, hy, z + oz * r0];
        const mid: V3 = [bx + ox * (r0 + reach * 0.7), hy + 0.03 * size, z + oz * (r0 + reach * 0.7)];
        const tip: V3 = [bx + ox * (r0 + reach), hy + 0.11 * size, z + oz * (r0 + reach)];
        const m = kind === 1 && hashed(f, h, 57) < 0.4 ? S.bananaGreen : fruit;
        b.sweep(m, [base, mid, tip], [0.012, 0.017 * size, 0.008], 4);
      }
    }
  }

  /** The glass-fronted snack cupboard (chillu alamara) on a counter, its foot at `at`. */
  function snackCupboard(at: V3) {
    const [cx, cy, cz] = at;
    const hw = 0.31;
    const hd = 0.22;
    const h = 0.5;
    b.box(S.aluminium, [cx, cy + 0.015, cz], [hw, 0.015, hd]);
    b.box(S.aluminium, [cx, cy + h, cz], [hw, 0.012, hd]);

    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) b.box(S.aluminium, [cx + sx * (hw - 0.01), cy + h / 2, cz + sz * (hd - 0.01)], [0.01, h / 2, 0.01]);
    // Glass on the customer's side and the two ends; the seller's side is a sliding pane
    b.box(S.glass, [cx, cy + h / 2, cz - hd + 0.005], [hw - 0.01, h / 2 - 0.015, 0.003]);
    b.box(S.glass, [cx, cy + h / 2, cz + hd - 0.005], [hw - 0.01, h / 2 - 0.015, 0.003]);

    for (const sx of [-1, 1]) b.box(S.glass, [cx + sx * (hw - 0.005), cy + h / 2, cz], [0.003, h / 2 - 0.015, hd - 0.01]);

    for (const [shelf, sy] of [[0, 0.04], [1, 0.27]] as const) {
      if (shelf) b.box(S.glass, [cx, cy + sy, cz], [hw - 0.012, 0.004, hd - 0.012]);

      for (let k = 0; k < 14; k++) {
        const u = (k % 7) / 6 - 0.5;
        const v = Math.floor(k / 7) - 0.5;
        const p: V3 = [cx + u * (hw * 1.6) + (hashed(k, sy, 61) - 0.5) * 0.02, cy + sy + 0.02, cz + v * hd * 0.8];

        if (shelf === 0 && hashed(k, cx, 62) < 0.3) continue;

        // Banana fritters below, golden and long; lentil vadas and little unniyappams above
        if (shelf === 0) b.blob(plain(0xc08428, 0.7), p, [0.024, 0.018, 0.05], 5, 3, 0.3);
        else if (k < 7) b.blob(plain(0x8a5a22, 0.8), p, [0.035, 0.012, 0.035], 6, 2, 0.4);
        else b.blob(plain(0x4a2810, 0.7), p, [0.022, 0.018, 0.022], 5, 3);
      }
    }
  }

  /** A nylon cord from x0 to x1 at height y, sagging, with packets clipped along it at z. */
  function packetLine(x0: number, x1: number, y: number, z: number) {
    const sag = 0.12;

    const yAt = (x: number) => {
      const u = (x - x0) / (x1 - x0);

      return y - 4 * u * (1 - u) * sag;
    };

    const pts: V3[] = [];

    for (let i = 0; i <= 8; i++) {
      const x = x0 + ((x1 - x0) * i) / 8;
      pts.push([x, yAt(x), z]);
    }

    b.sweep(plain(0xe8e4d8, 0.7), pts, pts.map(() => 0.003), 3);

    for (let x = x0 + 0.12, k = 0; x < x1 - 0.08; k++) {
      const big = hashed(x, z, 81) < 0.55;
      const hw = big ? 0.075 + hashed(x, 82) * 0.02 : 0.035;
      const hh = big ? 0.11 + hashed(x, 83) * 0.03 : 0.05;
      const g = GOODS[Math.floor(hashed(x, 84) * GOODS.length)]!;
      const foil: Mat = { ...g, roughness: 0.3 };
      const top = yAt(x) - 0.01;
      // A strip of sachets hangs four or five deep; a chips packet hangs alone, puffed
      const n = big ? 1 : 4 + Math.floor(hashed(x, 85) * 3);

      for (let j = 0; j < n; j++) b.box(foil, [x, top - hh - j * hh * 2.05, z + (hashed(x, j, 86) - 0.5) * 0.01], [hw, hh, big ? 0.022 : 0.003]);
      b.box(S.aluminium, [x, top + 0.005, z], [0.008, 0.012, 0.006]);
      x += hw * 2 + 0.03 + hashed(x, k, 87) * 0.06;
    }
  }

  /** An upright cold-drinks cooler, door to -z, its foot at `at`: invented brand, red body. */
  function cooler(at: V3) {
    const [cx, cy, cz] = at;
    const hw = 0.3;
    const hd = 0.3;
    const h = 1.72;
    const body = plain(0xa81c18, 0.4);
    b.box(body, [cx, cy + h / 2, cz + 0.02], [hw, h / 2, hd - 0.02]);
    // The door: a frame of the body's colour round a lit glass panel, rows of bottles behind it
    b.box(body, [cx, cy + 0.12, cz - hd + 0.02], [hw, 0.12, 0.02]);
    b.box(body, [cx, cy + h - 0.2, cz - hd + 0.02], [hw, 0.04, 0.02]);

    for (const s of [-1, 1]) b.box(body, [cx + s * (hw - 0.03), cy + h / 2, cz - hd + 0.02], [0.03, h / 2 - 0.1, 0.02]);
    b.seeded(0.17, () => b.box(S.cfl, [cx, cy + 0.95, cz + hd - 0.05], [hw - 0.06, 0.65, 0.004]));

    for (let k = 0; k < 4; k++) {
      const y = cy + 0.32 + k * 0.33;
      b.box(S.aluminium, [cx, y, cz], [hw - 0.06, 0.006, hd - 0.06]);

      for (let i = 0; i < 5; i++) {
        if (hashed(i, k, 71) < 0.15) continue;
        const g = GOODS[(i * 5 + k * 3) % GOODS.length]!;
        const bxx = cx + (i - 2) * 0.1;
        b.tube(g, [bxx, y + 0.006, cz - 0.12], 0.032, 0.032, 0.17, 8, { cap: true });
        b.tube(g, [bxx, y + 0.176, cz - 0.12], 0.032, 0.012, 0.06, 8, { cap: true });
      }
    }

    b.box(S.glass, [cx, cy + h / 2 + 0.02, cz - hd + 0.005], [hw - 0.06, h / 2 - 0.2, 0.004]);
    // The lit header with the brand on it, a chrome handle
    b.seeded(0.21, () => b.box(S.sign, [cx, cy + h - 0.08, cz - hd - 0.005], [hw - 0.02, 0.07, 0.006]));
    b.box(S.aluminium, [cx + hw - 0.08, cy + 0.95, cz - hd - 0.015], [0.01, 0.22, 0.012]);
  }

  // ---------------------------------------------------------------- the tea shop, open
  {
    const shop = shops.tea;
    const { x, w } = shop;
    // The back wall and the ceiling as built: things against them move with them
    const dz = shop.depth - 4;
    const up = shop.height - 3;

    const at = beside(x, FRONT, () => {
      const { sign } = shell(shop, WALLS[2]!);
      shelves(w, 3.6 + dz);
      // Counter with glass jars of snacks and a steel tray of fritters
      b.box(M.teak, [0.4, 0.75, 0.55], [1.6, 0.5, 0.3], 'y-');
      b.box(plain(0xe0dcd0, 0.5), [0.4, 1.27, 0.55], [1.65, 0.02, 0.34]);

      for (let j = 0; j < 7; j++) {
        const jx = -1.0 + j * 0.36;
        b.tube(GOODS[(j * 3) % GOODS.length]!, [jx, 1.29, 0.42], 0.1, 0.1, 0.2, 10, { cap: false });
        b.tube(S.glass, [jx, 1.29, 0.42], 0.11, 0.11, 0.28, 10, { cap: false });
        b.tube(S.aluminium, [jx, 1.57, 0.42], 0.1, 0.1, 0.03, 10, { cap: true });
      }

      b.box(S.aluminium, [0.9, 1.31, 0.72], [0.35, 0.02, 0.15]);

      for (let k = 0; k < 14; k++) b.blob(plain(0xb06818, 0.7), [0.65 + (k % 7) * 0.08, 1.36, 0.65 + Math.floor(k / 7) * 0.12], [0.04, 0.025, 0.04], 5, 3, 0.4);
      // The big kettle on its stove, a blue gas flame under it
      b.box(M.steel, [-1.55, 1.0, 0.7], [0.3, 0.25, 0.25]);
      b.lathe(S.aluminium, [-1.55, 1.25, 0.7], [[0, 0], [0.2, 0.02], [0.24, 0.12], [0.24, 0.4], [0.18, 0.48], [0.06, 0.52], [0.06, 0.58], [0, 0.6]], 16);
      b.sweep(S.aluminium, [[-1.35, 1.45, 0.7], [-1.2, 1.58, 0.68], [-1.1, 1.66, 0.66]], [0.03, 0.025, 0.02], 5);
      b.seeded(0.43, () => {
        for (let i = 0; i < 6; i++) b.flame(M.flame, [-1.55 + Math.sin(i) * 0.08, 1.24, 0.7 + Math.cos(i) * 0.08], 0.03);
      });

      // Glass tumblers upside down on a tray
      for (let k = 0; k < 6; k++) b.tube(S.glass, [-0.4 + k * 0.09, 1.29, 0.68], 0.03, 0.035, 0.1, 8, { cap: true });

      // Bunches of bananas hung on coir from the front beam, the hands broken into where
      // fingers have been sold off one at a time
      for (const [bx, kind] of [[-1.7, 0], [-1.22, 1], [1.95, 2]] as const) bananaBunch(bx, 2.95 + up, -0.1, kind);

      // The glass-fronted snack cupboard at the end of the counter: an aluminium frame, two
      // glass shelves of the evening's pazhampori, parippu vada and unniyappam
      snackCupboard([1.63, 1.29, 0.55]);
      // The cold-drinks cooler by the side wall, its door lit from inside, a lit header on top
      cooler([w / 2 - 0.52, 0.26, 2.3 + dz * 0.5]);

      b.prop('sachets', [-2.0, 2.72 + up, -0.05]);
      // A small TV on a high shelf, its light flickering over the room
      b.prop('tv', [1.6, 2.32, 3.45 + dz], Math.PI, 0.75);
      b.seeded(0.07, () => b.box(S.tv, [1.55, 2.5, 3.27 + dz], [0.15, 0.11, 0.004]));
      // A calendar and a framed picture with a little red bulb under it
      b.box(paint(0xf0ece0), [-1.4, 2.2, 3.79 + dz], [0.22, 0.3, 0.005]);
      b.box(paint(0xc02818), [-1.4, 2.36, 3.785 + dz], [0.2, 0.1, 0.005]);
      b.box(M.gold, [0.2, 2.35, 3.79 + dz], [0.25, 0.3, 0.01]);
      b.box(M.mural, [0.2, 2.35, 3.78 + dz], [0.21, 0.26, 0.005]);
      b.blob(lit(P.BULB, [8, 0.6, 0.3]), [0.2, 1.98, 3.75 + dz], [0.02, 0.025, 0.02], 5, 3);
      // The tube light hung just under the awning, serial lights along its edge, the signboard above
      b.box(M.steel, [0, 2.825 + up, -0.9], [0.62, 0.02, 0.04]);
      b.seeded(0.29, () => b.box(S.tube, [0, 2.79 + up, -0.9], [0.6, 0.018, 0.018]));

      for (let i = 0; i <= 40; i++) b.blob(S.serial, [-w / 2 + (i / 40) * w, 2.72 + up, -1.5], [0.022, 0.022, 0.022], 4, 2);
      b.box(M.steel, [0, sign, -0.02], [w / 2 - 0.1, 0.32, 0.03]);
      // A painted tin name board (tools/posters/signs.ts), lit only by the tube under it, as the
      // village tea shops had in 2005 rather than a backlit box; its two halves are two cells
      b.board([1.05, sign, -0.056], [0, 0, -1], 2.1, 0.56, 13);
      b.board([-1.05, sign, -0.056], [0, 0, -1], 2.1, 0.56, 14);

      // Benches and plastic chairs out front, a newspaper on one
      for (const x of [teaBench.grandfather, teaBench.seller]) b.prop('bench', [x, 0, -0.85], Math.PI, [1, teaBench.seatScaleY, 1]);
      b.prop('monobloc', [-0.2, 0, -2.0], 2.8, 1, [0.62, 0.05, 0.04]);
      b.prop('monobloc', [0.75, 0, -2.25], -2.6, 1, [0.06, 0.16, 0.5]);
      b.prop('monobloc', [-1.9, 0, -2.1], 1.9);
      // The gas tank under the stove, a stool and a crate of empties, the fan and the bottles
      b.prop('lpg', [-1.85, 0.26, 1.05], 0.4, 1, [0.62, 0.08, 0.05]);
      b.prop('stool', [-1.2, 0.26, 1.35], 0.3, 2.4);
      b.prop('crate', [1.7, 0.26, 1.3], 0.1);
      b.prop('crate', [1.7, 0.51, 1.3], -0.05);
      b.prop('fan', [0, 2.7 + up, 2.0], 0.3, 0.8);
      b.prop('bottles', [-1.1, 2.37, 3.62 + dz], 0);
      b.prop('bottles', [0.6, 1.82, 3.62 + dz], 0);
    });

    // Shining down and out over the benches; the tin just above it stays in its own shadow
    light(world(x, FRONT, [0, 2.71 + up, -1.0]), TUBE, 2.6, 9, 'tube', 0.29, { spot: [1.15, 1.5] });
    light(world(x, FRONT, [1.6, 2.4, 2.9 + dz]), [0.6, 0.72, 1], 0.5, 4.5, 'tv', 0.07);
    light(world(x, FRONT, [-1.55, 1.3, 0.4]), [0.6, 0.65, 1], 0.12, 1.5, 'oil', 0.43);
    void at;
  }

  // ---------------------------------------------------------------- the provision store, shutter half up
  {
    const shop = shops.provision;
    const { x, w } = shop;
    beside(x, FRONT, () => {
      shell(shop, WALLS[0]!);
      shelves(w, shop.depth - 0.4);

      for (const s of [-1, 1]) {
        const sx = s * (w / 2 - 0.36);
        b.box(M.teak, [sx + s * 0.2, 1.4, 1.9], [0.025, 1.15, 1.4]);

        for (let k = 0; k < 4; k++) {
          const y = 0.55 + k * 0.50;
          b.box(M.teak, [sx, y, 1.9], [0.21, 0.018, 1.4]);

          for (const z of [0.95, 1.91, 2.87]) b.prop('groceries', [sx, y + 0.018, z], s * Math.PI / 2);
        }
      }

      // The shutter rolled two-thirds up, sacks of rice and a scale at the front
      shutter(w, 0.55);
      b.plane(M.tin, [-w / 2 + 0.2, 1.95, 0.02], [-w / 2 + 0.2, 2.8, 0.02], [w / 2 - 0.2, 2.8, 0.02], [w / 2 - 0.2, 1.95, 0.02], [0, 0, -1]);
      // The fixed sheets are planes. Even fully raised, the shutter leaves only a serving window.
      b.block([0, 0.26 + (2.8 - 0.26) / 2, 0.02], [w / 2 - 0.2, (2.8 - 0.26) / 2, 0.02]);

      for (let k = 0; k < 3; k++) {
        b.blob(S.sack, [-1.1 + k * 0.5, 0.55, 0.45], [0.22, 0.32, 0.2], 8, 5, 0.15);
        b.disc(S.rice, [-1.1 + k * 0.5, 0.86, 0.45], 0.17, 8, 1);
      }

      b.box(S.aluminium, [0.9, 0.95, 0.4], [0.2, 0.06, 0.15]);
      b.prop('crate', [1.2, 0, -0.7], 0.2);
      b.prop('crate', [1.2, 0.25, -0.7], 0.15);
      b.prop('basket', [1.2, 0.5, -0.7], 0.6, 1.3);
      b.prop('gallon', [0.55, 0.26, 0.15], 0.3);
      b.prop('gallon', [0.4, 0.26, 0.3], 1.2);
      b.prop('bleach', [-1.6, 0.26, 0.3], 0.2);
      b.prop('cleaner', [-1.5, 0.26, 0.2], -0.4);
      b.prop('jerrycan', [-1.7, 0, -0.6], 0.9);
      b.lathe(S.aluminium, [0.9, 1.0, 0.4], [[0, 0], [0.2, 0.02], [0.22, 0.06], [0, 0.04]], 12);
      b.prop('sachets', [1.0, 2.72, -0.06]);
      b.seeded(0.17, () => b.box(S.cfl, [0, 3.18, 1.8], [0.35, 0.02, 0.02]));
      b.blob(S.bulb, [-1.3, 2.62, -0.6], [0.04, 0.055, 0.04], 6, 4);
      b.bar(M.dark, [-1.3, 2.68, -0.6], [-1.3, 2.9, -0.6], 0.004);
      // Snack packets clipped along a cord between the awning's pipes, the way a village shop
      // shows them: foil pillows of chips and mixture, sachets of shampoo and coffee in strips
      b.open(() => packetLine(-w / 2 + 0.05, w / 2 - 0.05, 2.3, -(shop.awning.depth - 0.1)));
    });
    light(world(x, FRONT, [0, 2.9, 1.6]), [1, 0.95, 0.85], 1.6, 7, 'bulb', 0.17);
    light(world(x, FRONT, [-1.3, 2.5, -0.8]), WARM, 1.0, 6, 'bulb', 0.3);
  }

  // ---------------------------------------------------------------- shut shops: a signboard, a medical cross
  for (const [shop, wall, lit] of [[shops.signboard, WALLS[3]!, true], [shops.medical, WALLS[1]!, false], [shops.lockup, WALLS[4]!, false]] as const) {
    const { x, w, height: H } = shop;
    beside(x, FRONT, () => {
      const { sign } = shell(shop, weathered(wall, x, 1.2));
      b.prop('shutter', [0, 0.26, 0.05], 0, [(w - 0.4) / 3.08, (H - 0.3) / 2.4, 1], shop.shutter);
      // The shutter model draws no collider of its own: a walker met nothing and went in through it
      b.block([0, 0.26 + (H - 0.3) / 2, 0.05], [w / 2 - 0.2, (H - 0.3) / 2, 0.03]);
      b.box(M.steel, [0, sign, -0.02], [w / 2 - 0.1, 0.3, 0.03]);

      if (lit) b.seeded(0.23, () => b.box(S.sign, [0, sign, -0.06], [w / 2 - 0.2, 0.26, 0.01]));
      else {
        r();
        // Posters pasted across the shut shutter, a row of one film and a party notice
        const film = FILMS[Math.floor(hashed(x, 5) * FILMS.length)]!;
        const n = Math.floor((w - 0.6) / 0.6);

        // The medical shop's painted name board over its shutter
        if (x === 8.2) b.board([0, 3.5, -0.056], [0, 0, -1], w - 0.4, 0.52, 15);

        for (let j = 0; j < n; j++) {
          const k = j === n - 1 ? POLITICAL[Math.floor(hashed(x, 6) * POLITICAL.length)]! : film;
          b.poster([-((n - 1) / 2) * 0.6 + j * 0.6, 1.6 + (hashed(x, j) - 0.5) * 0.08, -0.16], [0, 0, -1], FILM_W, FILM_H, k, (hashed(x, j + 9) - 0.5) * 0.05);
        }
      }
    });
  }

  beside(shops.medical.x, FRONT, () => {
    b.box(M.steel, [1.35, 2.35, -0.2], [0.03, 0.03, 0.2]);
    b.box(S.cross, [1.35, 2.35, -0.42], [0.05, 0.17, 0.03]);
    b.box(S.cross, [1.35, 2.35, -0.42], [0.17, 0.05, 0.03]);
  });
  light(world(shops.medical.x, FRONT, [1.35, 2.35, -0.6]), [0.2, 1, 0.35], 0.12, 2.5, 'bulb', 0.1);
  // ---------------------------------------------------------------- the bakery, shutter half down
  // Shut at nine but not yet locked: the shutter pulled down to chest height, and under it the
  // glass counter, the row of biscuit jars and the cake case, lit by the one zero-watt bulb
  // (~15 W, the night bulb) left on at the back
  {
    const shop = shops.bakery;
    const { x, w, depth: D, height: H } = shop;
    beside(x, FRONT, () => {
      const { sign } = shell(shop, weathered(paint(0xe2d4a0), x, 1.1));
      shelves(w, D - 0.4);
      const drop = 1.15;
      b.prop('shutter', [0, 0.26 + drop, 0.05], 0, [(w - 0.4) / 3.08, (H - 0.3 - drop) / 2.4, 1], shop.shutter);
      b.block([0, 0.26 + drop + (H - 0.3 - drop) / 2, 0.05], [w / 2 - 0.2, (H - 0.3 - drop) / 2, 0.03]);
      b.box(M.steel, [0, 0.26 + drop + 0.02, 0.0], [w / 2 - 0.2, 0.02, 0.025]);

      for (const s of [-0.6, 0.6]) b.box(M.steel, [s, 0.26 + drop - 0.02, -0.02], [0.03, 0.025, 0.008]);
      b.box(M.steel, [0, sign, -0.02], [w / 2 - 0.1, 0.3, 0.03]);
      b.open(() => lettering(b, 'bakery', [0, sign, -0.056], [0, 0, -1], w - 0.4, (w - 0.4) / 5.1));

      // The glass counter along the front: an aluminium frame, two glass shelves of the day's
      // last cream buns, puffs and rusk packets, halwa in slabs
      const cw = w / 2 - 0.75;
      const cx = -0.45;
      b.box(S.aluminium, [cx, 0.3, 0.55], [cw, 0.04, 0.28]);
      b.box(S.aluminium, [cx, 1.27, 0.55], [cw, 0.012, 0.28]);

      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) b.box(S.aluminium, [cx + sx * (cw - 0.01), 0.78, 0.55 + sz * 0.27], [0.012, 0.48, 0.012]);
      b.box(S.glass, [cx, 0.8, 0.275], [cw - 0.01, 0.46, 0.003]);

      for (const [k, sy] of [[0, 0.36], [1, 0.82]] as const) {
        if (k) b.box(S.glass, [cx, sy - 0.01, 0.55], [cw - 0.02, 0.004, 0.26]);

        for (let i = 0; i < 9; i++) {
          const px = cx - cw + 0.14 + i * ((cw * 2 - 0.28) / 8);
          const kind = (i + k * 3) % 4;
          const pz = 0.45 + hashed(i, k, 91) * 0.15;

          if (kind === 0) b.blob(plain(0xc88a40, 0.7), [px, sy + 0.04, pz], [0.05, 0.035, 0.05], 6, 3, 0.2);
          else if (kind === 1) b.box(plain(0xd8a050, 0.65), [px, sy + 0.025, pz], [0.06, 0.025, 0.045]);
          else if (kind === 2) b.box(GOODS[(i + k) % GOODS.length]!, [px, sy + 0.05, pz], [0.05, 0.05, 0.02]);
          else b.box(plain(hashed(i, k, 92) < 0.5 ? 0x7a1a20 : 0x2a6a2a, 0.35), [px, sy + 0.03, pz], [0.07, 0.03, 0.05]);
        }
      }

      // Biscuit jars on the counter, the big plastic ones with red and blue screw lids
      for (let j = 0; j < 6; j++) {
        const jx = cx - cw + 0.16 + j * ((cw * 2 - 0.32) / 5);
        const fillUp = 0.12 + hashed(j, x, 93) * 0.12;
        b.tube(plain([0xc89050, 0xe8d8b0, 0x8a4a22, 0xd8a0a0, 0xc8a040, 0xe0c890][j]!, 0.8), [jx, 1.29, 0.5], 0.085, 0.085, fillUp, 10, { cap: true });
        b.tube(S.glass, [jx, 1.29, 0.5], 0.095, 0.095, 0.28, 10, { cap: false });
        b.tube(plain(j % 3 ? 0xb01a14 : 0x1a3a9a, 0.4), [jx, 1.57, 0.5], 0.07, 0.07, 0.04, 10, { cap: true });
      }

      // The cake case at the far end: a tall glass box, round iced cakes, a cut plum cake
      const kx = w / 2 - 0.55;
      b.box(S.aluminium, [kx, 0.3, 0.6], [0.32, 0.04, 0.28]);
      b.box(S.aluminium, [kx, 1.62, 0.6], [0.32, 0.02, 0.28]);
      b.box(S.glass, [kx, 0.96, 0.32], [0.31, 0.64, 0.003]);

      for (const s of [-1, 1]) b.box(S.glass, [kx + s * 0.315, 0.96, 0.6], [0.003, 0.64, 0.27]);

      for (const [k, sy] of [[0, 0.34], [1, 0.82], [2, 1.24]] as const) {
        if (k) b.box(S.glass, [kx, sy, 0.6], [0.3, 0.004, 0.26]);

        for (const [ox, icing] of [[-0.14, 0xf2ece0], [0.14, k === 1 ? 0xe8a8b8 : 0x4a2a1a]] as const) {
          b.tube(plain(0xd8b070, 0.7), [kx + ox, sy + 0.005, 0.6], 0.11, 0.11, 0.06, 12, { cap: true });
          b.tube(plain(icing, 0.35), [kx + ox, sy + 0.065, 0.6], 0.112, 0.105, 0.025, 12, { cap: true });
          b.blob(plain(0xc01020, 0.3), [kx + ox, sy + 0.1, 0.6], [0.012, 0.012, 0.012], 4, 2);
        }
      }

      b.box(plain(0x5a2a14, 0.7), [kx, 1.27, 0.55], [0.12, 0.04, 0.05]);

      // Sliced loaves in their printed wrappers on top of the cake case, and the bulb on its flex
      for (let k = 0; k < 3; k++) b.box(plain(k % 2 ? 0xe8c040 : 0xd83020, 0.5), [kx - 0.18 + k * 0.18, 1.71, 0.6 + (k - 1) * 0.04], [0.065, 0.07, 0.12]);
      b.bar(M.dark, [0.6, H + 0.25, D - 1.0], [0.6, H - 0.33, D - 1.0], 0.004);
      // (the shop bulbs' glow, smaller: no new mesh for one bulb)
      b.seeded(0.11, () => b.blob(S.bulb, [0.6, H - 0.38, D - 1.0], [0.018, 0.024, 0.018], 6, 4));
    });
    light(world(x, FRONT, [0.6, H - 0.45, D - 1.0]), WARM, 0.35, 4.5, 'bulb', 0.11);
  }

  // The lit signboard, above the tarpaulin
  light(world(shops.signboard.x, FRONT, [0, shops.signboard.height + 0.65, -0.9]), [1, 0.95, 0.85], 0.7, 4.5, 'bulb', 0.23);

  // ---------------------------------------------------------------- the junction and its bus stop
  buildJunction({ b, beside, world, light, pasted: { film: [6, 4, 8, 5, 7], political: [3, 0, 2] } });
  beside(14.6, FRONT + 0.6, () => b.prop('tyre', [0, 0, 0], 0.15, 1));

  // ================================================================ parked: an auto, a scooter, a bicycle
  beside(7.2, ROAD.half + 1.2, () => {
    b.with({ at: [0, 0, -0.1], yaw: Math.PI / 2 }, () => {
      b.prop('rickshaw', [0, 0, 0]);
      b.block([0, 0.57, -0.05], [0.62, 0.34, 1.03]);
    });
  });
  beside(parkedScooter.x, parkedScooter.z - ROAD.z, () => {
    b.prop('scooter', [0, 0, 0], parkedScooter.yaw);
    b.bar(M.steel, [-0.12, 0.30, 0], [-0.28, 0.01, -0.20], 0.012);
  });
  beside(-9, ROAD.half + 0.6, () => b.prop('roadster', [0.25, 0, 0], Math.PI / 2));

  return { model: b.model(), lamps, props: b.props, solids: b.solids };
}
