// The concrete house: flat-roofed in a bright paint, sunshades over grilled windows, a little
// tiled roof over the sit-out and a black water tank on the terrace.

import { M } from '../../../content/world.ts';
import { porchDepth } from '../town.ts';
import type { WinIn } from '../house-shell.ts';
import { BRIGHT, bulb, type Ctx, dish, doorAt, dressShell, GREENS, H, plinth, plotDice, props, slippers, steps, streaks, TRIM, weathered, windowDice } from './shared.ts';

export function concrete(c: Ctx) {
  const { b, r, p } = c;
  const { w, d } = p;
  const wall = weathered(p.faith === 'muslim' && r() < 0.5 ? GREENS[Math.floor(r() * GREENS.length)]! : BRIGHT[Math.floor(r() * BRIGHT.length)]!, r);
  const S = porchDepth.concrete;
  // No two built alike (own dice, so the rest of the village stays as it was): the plan drawn
  // either hand, the sit-out near the middle or out at a corner, and the windows the owner could
  // afford: a 1.0, 1.3 or 1.6 m main window, a narrower one by the sit-out, 0.9-1.2 m at the sides
  const m = plotDice(p, 1) < 0.5 ? 1 : -1;
  const corner = plotDice(p, 2) < 0.45;
  const sx = m * (corner ? -w * 0.4 : -w * 0.15);
  const sh = corner ? w * 0.55 : w * 0.62;
  const k = sh / (w * 0.62);
  const mainW = [0.5, 0.65, 0.8][Math.floor(plotDice(p, 3) * 3)]!;
  const smallW = plotDice(p, 4) < 0.5 ? 0.3 : 0.4;
  const sideW = plotDice(p, 5) < 0.5 ? 0.45 : 0.6;
  plinth(c, M.concrete, -w - 0.15, w + 0.15, -d - 0.15, d + S + 0.1, 0.05);
  b.box(H.ceramic, [sx, 0.06, d + S / 2], [sh - 0.05, 0.012, S / 2]);
  steps(c, sx, d + S + 0.1, 0.8, H.ceramic);
  // The roof slab, its overhang, the parapet round the terrace
  b.box(TRIM, [0, 3.22, 0.1], [w + 0.4, 0.08, d + 0.5]);

  for (const [x, z, hx, hz] of [[0, d + 0.55, w + 0.4, 0.06], [0, -d - 0.35, w + 0.4, 0.06], [w + 0.35, 0.1, 0.06, d + 0.45], [-w - 0.35, 0.1, 0.06, d + 0.45]] as const) {
    b.box(wall, [x, 3.62, z], [hx, 0.32, hz]);
    b.box(TRIM, [x, 3.96, z], [hx + 0.02, 0.03, hz + 0.02]);
  }

  // A few monsoons on: black streaks run down from the coping, and down the bare side walls
  // from under the slab's drip edge
  streaks(c, -w - 0.3, w + 0.3, 3.92, d + 0.61, wall, 2 + Math.floor(r() * 4), 0.62);

  for (const s of [-1, 1]) {
    b.with({ at: [s * (w + 0.41), 0, 0.1], yaw: (s * Math.PI) / 2 }, () => streaks(c, -d - 0.3, d + 0.3, 3.92, 0, wall, 1 + Math.floor(r() * 3), 0.62));
    b.with({ at: [s * w, 0, 0], yaw: (s * Math.PI) / 2 }, () => streaks(c, -d + 0.2, d - 0.2, 3.13, 0, wall, Math.floor(r() * 4), 0.9));
  }

  // The sit-out: a slab on two square pillars under a little tiled roof
  b.box(TRIM, [sx, 3.0, d + S / 2 + 0.1], [sh, 0.08, S / 2 + 0.2]);

  for (const s of [-1, 1]) b.box(wall, [sx + s * sh * 0.887, 1.5, d + S - 0.05], [0.14, 1.45, 0.14]);
  b.box(wall, [sx - m * (sh * 0.887 - 0.6), 0.45, d + S - 0.05], [0.5, 0.4, 0.08]);
  b.with({ at: [sx, 0, d + S / 2 + 0.2], yaw: 0 }, () => {
    b.roof(M.mtile, [0, 0, 0], [w * 0.72 * k, S / 2 + 0.5], [0.15, S / 2 + 0.35], 3.1, 4.15, { rows: 2, sides: [1, 3] });
    b.tri(wall, [-w * 0.7 * k, 3.1, S / 2 + 0.36], [w * 0.7 * k, 3.1, S / 2 + 0.36], [0, 4.15, S / 2 + 0.36], [0, 0, 1]);
    b.box(H.glass, [0, 3.5, S / 2 + 0.38], [0.2, 0.2, 0.01]);
  });
  doorAt(c, [sx, 0.05, d], 1.0, 2.1, c.door, false, true);
  slippers(c, sx, 0.072, d, 1 + Math.floor(r() * 4));

  const wins: WinIn[] = [
    { at: [m * (w - mainW - 0.35), 1.55, d], yaw: 0, hw: mainW, hh: 0.6 },
    { at: [sx - m * sh * 0.5, 1.55, d], yaw: 0, hw: smallW, hh: 0.6 },
    ...[-1, 1].map((s): WinIn => ({ at: [s * w, 1.55, -d * 0.35], yaw: (s * Math.PI) / 2, hw: sideW, hh: 0.6 })),
  ];

  const dice = wins.map((_, i) => windowDice(c, p.lit && r() < [0.7, 0.4, 0.45, 0.45][i]!));
  // The rooms under the slab, the plan drawn the hand the sit-out is on
  dressShell(c, { kind: 'concrete', faith: p.faith, lit: p.lit, w, d, y0: 0.05, top: 3.15, outer: wall, leaf: c.door, windows: wins, fanY: 3.14, frontX: sx, mirror: m < 0, band: { mat: TRIM, y1: 0.35 } }, dice, 'modern');
  // The bathroom's ventilator high up at the back of one side, louvred glass
  b.with({ at: [m * w, 2.25, -d * 0.75], yaw: (m * Math.PI) / 2 }, () => {
    b.box(TRIM, [0, 0, 0.02], [0.28, 0.22, 0.03]);
    b.box(H.glass, [0, 0, 0.035], [0.22, 0.16, 0.01]);

    for (let j = -2; j <= 2; j++) b.box(H.grill, [0, j * 0.065, 0.05], [0.22, 0.008, 0.012]);
  });
  // On the terrace: the stair room and the black water tank on its stand
  const tx = m * w * 0.45;
  const tz = -d * 0.45;

  if (r() < 0.6) {
    b.box(wall, [-m * w * 0.5, 4.4, -d * 0.5], [1.0, 1.15, 1.2], 'y-');
    b.box(TRIM, [-m * w * 0.5, 5.6, -d * 0.5], [1.15, 0.06, 1.35]);
  }

  b.box(M.concrete, [tx, 3.45, tz], [0.5, 0.15, 0.5]);
  b.lathe(H.tank, [tx, 3.6, tz], [[0, 0], [0.55, 0], [0.58, 0.1], [0.58, 1.0], [0.5, 1.12], [0.2, 1.18], [0.2, 1.25], [0, 1.25]], 14);
  bulb(c, [sx, 2.92, d + S * 0.5], 'tube');

  // The DTH dish clamped inside the back parapet, at the corner away from the stair room
  if (plotDice(p, 6) < 0.6) {
    b.box(M.concrete, [m * (w + 0.05), 3.42, -d - 0.05], [0.13, 0.12, 0.13]);
    dish(c, [m * (w + 0.05), 3.54, -d - 0.05], 0);
  }

  props(c, d + S * 0.5, wall, 0.06, sx + m * sh * 0.7, sx, sx + m * (sh * 0.7 - 0.7));
}
