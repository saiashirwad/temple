// The interior kit's walls and ceiling: calendars, clocks, family photos, the mirror shelf,
// tube lights and bulbs, the ceiling fan, the switchboard, the umbrella nail and clothes line.

import type { Builder, Mat, V3 } from '../../../render/geo.ts';
import { towelOver, umbrella } from '../clutter.ts';
import { aged, CLOTHES, faceDisc, FAN, type Fig, flag, framed, FRAMES, GODS, K, num, type Opts, panel, pick, plain, PLASTIC, skin, TAU, type Tilt } from './shared.ts';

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
