// The interior kit's prayer things: the nilavilakku and kindi, the pooja shelf, the Sacred Heart
// and crucifix, the calligraphy, the rehal with its Quran and the rolled prayer mat.

import { type Builder, hex, type V3 } from '../../../render/geo.ts';
import { M } from '../../../content/world.ts';
import { aged, cloth, flag, framed, FRAMES, GODS, K, num, type Opts, pick, plain, TAU, type Tilt } from './shared.ts';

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
