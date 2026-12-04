// The interior kit's signs of life: what people leave about (a tea glass, the paper, the radio,
// a school bag, slippers, a towel on a chair, mats, the chimmini, a mosquito coil, a pickle jar).

import type { Builder, V3 } from '../../../render/geo.ts';
import { newspaper, schoolBag, slipperPairs, teaGlass } from '../clutter.ts';
import { aged, cloth, faceDisc, flag, K, num, type Opts, panel, pick, PILLOWS, plain, SHEETS, TAU, type Tilt } from './shared.ts';
import { woodChair } from './furniture.ts';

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
