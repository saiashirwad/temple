// The interior kit's kitchen and work area: hearths, the gas slab, vessels, grinding stones,
// pots, the bucket and broom, firewood, the rice sack and the coconut heap.

import type { Builder, V3 } from '../../../render/geo.ts';
import { aged, faceDisc, flag, K, num, type Opts, paint, pick, plain, PLASTIC, TAU, VESSEL } from './shared.ts';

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
