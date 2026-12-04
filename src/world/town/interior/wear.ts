// The interior kit's wear on the walls: damp rising at their foot and soot above a hearth.

import type { Builder, Mat, V3 } from '../../../render/geo.ts';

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
