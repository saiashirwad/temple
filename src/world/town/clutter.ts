// Small everyday things left about, shared by the town's builders: footwear at a threshold, a
// glass of tea, the newspaper, an umbrella on its nail, a school bag, a towel over a chair.

import { hex, P, type Builder, type Mat, type V3 } from '../../render/geo.ts';

/** Hawaii chappals and rubber slippers, the colours every doorstep in Kerala has. */
const SOLES: Mat[] = [0x1e4e9a, 0x2a6ab8, 0xd8d2c4, 0x161616, 0x6a2418, 0x3a3a3a, 0x2a7a3a].map((h) => ({ color: hex(h), roughness: 0.85, pattern: P.PLAIN }));
const STRAP: Mat = { color: hex(0x2a4e8a), roughness: 0.6, pattern: P.PLAIN };

/**
 * Pairs of slippers in a row along x from `at` (in the current frame), toes toward -z (to the
 * door or the shrine), each pair a little askew, now and then one kicked aside. Seen only.
 */
export function slipperPairs(b: Builder, r: () => number, at: V3, yaw: number, pairs: number, spacing = 0.34) {
  b.open(() => b.with({ at, yaw }, () => {
    for (let i = 0; i < pairs; i++) {
      const px = (i - (pairs - 1) / 2) * spacing + (r() - 0.5) * 0.12;
      const pz = r() * 0.25;
      const sole = SOLES[Math.floor(r() * SOLES.length)]!;
      // A child's pair now and then; most soles 25-27 cm
      const k = r() < 0.2 ? 0.7 : 0.92 + r() * 0.12;
      b.with({ at: [px, 0, pz], yaw: Math.PI + (r() - 0.5) * 0.6 }, () => {
        for (const s of [-1, 1]) {
          const kick = s > 0 && r() < 0.3 ? [0.06, 0.05, 0.5] : [0, 0, 0];
          b.with({ at: [s * 0.055 + kick[0]!, 0, kick[1]!], yaw: kick[2]! + (r() - 0.5) * 0.15 }, () => {
            b.box(sole, [0, 0.008, 0], [0.045 * k, 0.008, 0.13 * k]);
            b.box(sole === SOLES[2] ? STRAP : sole, [0, 0.024, 0.02 * k], [0.04 * k, 0.008, 0.008]);
          });
        }
      });
    }
  }));
}

// ---------------------------------------------------------------- left on a table or a chair

const TEA: Mat = { color: hex(0x8a5a30), roughness: 0.15, pattern: P.PLAIN };
const FROTH: Mat = { color: hex(0xc4a078), roughness: 0.6, pattern: P.PLAIN };
const GLASS_RIM: Mat = { color: hex(0xb8c4c0), roughness: 0.08, pattern: P.PLAIN };
const TUMBLER: Mat = { color: hex(0xa8aaac), roughness: 0.3, metallic: 1, pattern: P.STEEL };
const PAPER: Mat = { color: hex(0xd2ccb8), roughness: 0.9, pattern: P.PLAIN };
const PRINT: Mat = { color: hex(0x3a3836), roughness: 0.9, pattern: P.PLAIN };
const UMBRELLA: Mat = { color: hex(0x1a1a1c), roughness: 0.7, pattern: P.CLOTH };
const CROOK: Mat = { color: hex(0x3a2418), roughness: 0.4, pattern: P.PLAIN };
const NAIL: Mat = { color: hex(0x5a5650), roughness: 0.5, metallic: 0.8, pattern: P.PLAIN };
const BAGS: Mat[] = [0x1e3a7a, 0x8a1e22, 0xc85a8a, 0x222428, 0x2a6a5a, 0x6a3a8a].map((h) => ({ color: hex(h), roughness: 0.7, pattern: P.PLAIN }));
const BOTTLES: Mat[] = [0x2a8ac8, 0xd84a2a, 0x3aa04a].map((h) => ({ color: hex(h), roughness: 0.35, pattern: P.PLAIN }));
const TOWEL: Mat = { color: hex(0xd8d0bc), roughness: 0.95, pattern: P.CLOTH, doubleSided: true };
const BORDERS: Mat[] = [0xa82a20, 0x2a6a3a, 0x2a4a8a, 0xb88a2a].map((h) => ({ color: hex(h), roughness: 0.95, pattern: P.CLOTH, doubleSided: true }));

/**
 * A glass of tea left half drunk on a table top at `at`: a ribbed tea-shop tumbler, 7 cm across and
 * 10 cm tall, the milky tea a finger below the rim with a pale skin on it; or (`steel`) a steel
 * tumbler standing in its davara, the Palakkad way. Within 8 cm of `at`, 13 cm tall.
 */
export function teaGlass(b: Builder, r: () => number, at: V3, yaw: number, opts: { steel?: boolean } = {}) {
  const left = 0.45 + r() * 0.45;
  b.open(() => b.with({ at, yaw }, () => {
    if (opts.steel) {
      // The davara: a wide steel bowl with a rolled lip, 11-12 cm across
      b.lathe(TUMBLER, [0, 0, 0], [[0, 0], [0.04, 0], [0.055, 0.025], [0.058, 0.045], [0.054, 0.046], [0, 0.012]], 14);
      b.lathe(TUMBLER, [0.005, 0.012, 0], [[0, 0], [0.026, 0], [0.034, 0.1], [0.036, 0.105], [0.031, 0.105], [0, 0.02]], 12);
      b.disc(TEA, [0.005, 0.012 + 0.1 * left, 0], 0.024 + 0.008 * left, 10, 1);

      return;
    }

    const h = 0.1;
    b.lathe(TEA, [0, 0, 0], [[0, 0], [0.028, 0], [0.028 + 0.007 * left, h * left], [0, h * left]], 10);
    b.disc(FROTH, [0, h * left + 0.001, 0], 0.026 + 0.007 * left, 10, 1);
    // The empty glass above the tea: only its rim and a faint wall catch the tube light
    b.tube(GLASS_RIM, [0, h * left, 0], 0.029 + 0.007 * left, 0.036, h * (1 - left), 10, { rings: 1 });
  }));
}

/**
 * A folded Malayalam broadsheet (Mathrubhumi, Manorama, Deshabhimani): 38 by 29 cm folded once,
 * a dark masthead band and blocks of columns, lying a little crooked. Within 0.26 m of `at`.
 */
export function newspaper(b: Builder, r: () => number, at: V3, yaw: number) {
  b.open(() => b.with({ at, yaw: yaw + (r() - 0.5) * 0.5 }, () => {
    b.box(PAPER, [0, 0.004, 0], [0.19, 0.004, 0.145]);

    // Second fold half-opened, lifting off the first a little
    if (r() < 0.4) b.box(PAPER, [0.02, 0.011, 0.01], [0.18, 0.002, 0.135]);
    const top = r() < 0.4 ? 0.013 : 0.0085;
    b.box(PRINT, [0, top, -0.115], [0.17, 0.0005, 0.018]);

    for (let i = 0; i < 4; i++) b.box(i === 1 ? PRINT : FROTH, [-0.12 + i * 0.08, top, 0.02], [0.034, 0.0005, 0.08 - (i % 2) * 0.02]);
  }));
}

/**
 * A long black umbrella hung by its cane crook on a nail at about 1.7 m on a wall (the wall at z =
 * 0 in its own frame, `at` at the wall's foot): the canopy furled round the shaft, the ferrule
 * near the floor. Within 8 cm of the nail across, 0.13 m out from the wall.
 */
export function umbrella(b: Builder, r: () => number, at: V3, yaw: number, nail = 1.7) {
  b.open(() => b.with({ at, yaw }, () => {
    const lean = (r() - 0.5) * 0.06;
    b.bar(NAIL, [0, nail, 0], [0, nail + 0.005, 0.04], 0.003);
    // The crook: a J of cane over the nail, hanging away from the wall by its own radius
    const z = 0.055;
    const crook: V3[] = [[0, nail - 0.02, 0.015], [0, nail + 0.025, 0.02], [0, nail + 0.035, z], [0, nail + 0.01, z + 0.03], [0, nail - 0.05, z + 0.03]];
    b.sweep(CROOK, crook, [0.011, 0.011, 0.011, 0.011, 0.011], 6);
    const top: V3 = [lean * 0.1, nail - 0.05, z + 0.03];
    const tip: V3 = [lean, nail - 0.9, z + 0.025];
    b.bar(CROOK, top, [top[0], nail - 0.17, top[2]], 0.008);
    // The furled canopy: fat a third of the way down, gathered at the strap and the ferrule
    const pts: V3[] = [0, 0.15, 0.4, 0.7, 0.92].map((t) => [top[0] + (tip[0] - top[0]) * (0.13 + t * 0.87), top[1] + (tip[1] - top[1]) * (0.13 + t * 0.87), top[2]]);
    b.sweep(UMBRELLA, pts, [0.012, 0.03, 0.036, 0.026, 0.01], 7);
    b.bar(NAIL, pts[4]!, tip, 0.004);
  }));
}

/**
 * A child's school bag set down against a wall or a chair leg: 30 x 14 x 40 cm nylon, a front
 * pocket, the straps flopped forward, now and then a water bottle beside it. Back to -z.
 * Within 0.22 m across, -0.08..0.14 m deep, 0.45 m tall.
 */
export function schoolBag(b: Builder, r: () => number, at: V3, yaw: number) {
  const mat = BAGS[Math.floor(r() * BAGS.length)]!;
  const trim = BAGS[Math.floor(r() * BAGS.length)]!;
  b.open(() => b.with({ at, yaw }, () => {
    // Leaning back on the wall, the base a little out
    b.with({ at: [0, 0, 0.02], yaw: 0 }, () => {
      b.box(mat, [0, 0.19, -0.005], [0.15, 0.19, 0.065]);
      b.box(mat, [0, 0.385, -0.005], [0.13, 0.012, 0.055]);
      b.box(trim, [0, 0.12, 0.07], [0.11, 0.09, 0.02]);
      b.box(PRINT, [0, 0.215, 0.091], [0.1, 0.004, 0.002]);

      for (const s of [-1, 1]) b.sweep(PRINT, [[s * 0.08, 0.37, 0.06], [s * 0.09, 0.3, 0.1], [s * 0.1, 0.12, 0.09], [s * 0.09, 0.04, 0.07]], [0.012, 0.012, 0.012, 0.012], 4);
    });

    if (r() < 0.45) b.lathe(BOTTLES[Math.floor(r() * BOTTLES.length)]!, [0.2, 0, 0.06], [[0, 0], [0.033, 0], [0.033, 0.18], [0.02, 0.2], [0.02, 0.23], [0, 0.23]], 8);
  }));
}

/**
 * A thorthu (thin cotton towel, ~1.5 x 0.75 m, cream with a coloured stripe near each end) folded
 * in half and thrown over a rail running along x at `at` (the rail's top), `w` wide: one end
 * hanging in front, a longer one behind.
 */
export function towelOver(b: Builder, r: () => number, at: V3, yaw: number, w = 0.36) {
  const border = BORDERS[Math.floor(r() * BORDERS.length)]!;
  const front = 0.2 + r() * 0.15;
  const back = 0.3 + r() * 0.12;
  b.open(() => b.with({ at, yaw: yaw + (r() - 0.5) * 0.15 }, () => {
    b.box(TOWEL, [0, 0.012, 0], [w / 2, 0.006, 0.03]);

    for (const [z, len, tilt] of [[0.03, front, 0.08], [-0.03, back, -0.05]] as const) {
      b.box(TOWEL, [0, -len / 2, z + tilt * len], [w / 2, len / 2, 0.003]);
      b.box(border, [0, -len + 0.06, z + tilt * len + Math.sign(z) * 0.004], [w / 2 + 0.002, 0.018, 0.001]);
    }
  }));
}
