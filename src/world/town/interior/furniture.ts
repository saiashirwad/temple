// The interior kit's furniture: cots, almirahs, trunks, sofas, chairs, tables, the showcase and
// TV stand, the sewing machine, the pathayam and wall shelves with what sits on them.

import { type Builder, type Mat, P, type V3 } from '../../../render/geo.ts';
import { towelOver } from '../clutter.ts';
import { aged, ALMIRAH, cloth, CUSHIONS, faceDisc, flag, framed, FRAMES, glow, K, num, type Opts, pick, PILLOWS, plain, PLASTIC, REXINE, SHEETS, skin, TRUNK, VESSEL } from './shared.ts';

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
