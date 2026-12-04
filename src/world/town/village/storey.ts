// The storey house: two floors, a balcony, a sloped roof of Mangalore tiles with a gable to the front.

import { M } from '../../../content/world.ts';
import { porchDepth } from '../town.ts';
import type { ShellSpec, WinIn } from '../house-shell.ts';
import { BRIGHT, bulb, type Ctx, dish, doorAt, dressShell, H, plinth, plotDice, props, slippers, steps, streaks, TRIM, weathered, type WinDice, windowDice } from './shared.ts';

export function storey(c: Ctx) {
  const { b, r, p } = c;
  const { w, d } = p;
  const wall = weathered(BRIGHT[Math.floor(r() * BRIGHT.length)]!, r);
  const accent = weathered(BRIGHT[Math.floor(r() * BRIGHT.length)]!, r);
  const S = porchDepth.storey;
  plinth(c, M.concrete, -w - 0.15, w + 0.15, -d - 0.15, d + S + 0.1, 0.05);
  b.box(H.ceramic, [0, 0.06, d + S / 2], [w, 0.012, S / 2]);
  steps(c, 0, d + S + 0.1, 0.9, H.ceramic);
  b.box(accent, [0, 3.12, 0.05], [w + 0.08, 0.12, d + 0.1]);
  // The roof slab's painted underside over the upper rooms
  b.open(() => b.plane(TRIM, [-w, 6.03, -d], [w, 6.03, -d], [w, 6.03, d], [-w, 6.03, d], [0, -1, 0]));
  // The balcony on the first floor, over the sit-out, on round pillars, a baluster rail
  b.box(TRIM, [0, 3.05, d + S / 2], [w, 0.1, S / 2]);

  for (const s of [-1, 1]) b.tube(TRIM, [s * (w - 0.25), 0, d + S - 0.2], 0.14, 0.14, 2.95, 12, { rings: 1 });

  for (let x = -w + 0.1; x <= w - 0.1; x += 0.18) b.lathe(TRIM, [x, 3.15, d + S - 0.08], [[0.04, 0], [0.025, 0.2], [0.045, 0.45], [0.025, 0.7], [0.04, 0.8], [0, 0.8]], 6);
  b.box(TRIM, [0, 3.98, d + S - 0.08], [w, 0.04, 0.09]);
  doorAt(c, [0, 0.05, d], 1.1, 2.1, c.door, false, true);
  doorAt(c, [0, 3.24, d], 0.9, 2.0, c.door, p.lit && r() < 0.3, true);
  slippers(c, 0.3, 0.072, d, 1 + Math.floor(r() * 4));

  // Water off the floor band and the eaves leaves its marks down the side walls
  for (const s of [-1, 1]) {
    b.with({ at: [s * w, 0, 0], yaw: (s * Math.PI) / 2 }, () => {
      streaks(c, -d + 0.2, d - 0.2, 3.0, 0, wall, Math.floor(r() * 4), 0.9);
      streaks(c, -d + 0.2, d - 0.2, 6.02, 0, wall, Math.floor(r() * 3), 0.5);
    });
  }

  // Window sizes the owner chose (own dice): 1.0-1.4 m in front, the bedrooms upstairs 0.9-1.3 m,
  // and the side windows taller or squatter
  const front = [0.5, 0.6, 0.7][Math.floor(plotDice(p, 3) * 3)]!;
  const upper = plotDice(p, 4) < 0.5 ? 0.45 : 0.65;
  const side = plotDice(p, 5) < 0.5 ? [0.45, 0.6] : [0.6, 0.5];

  // Downstairs the windows open on real rooms (house-shell.ts); upstairs is still solid
  const wins: WinIn[] = [];
  const dice: WinDice[] = [];
  const winsUp: WinIn[] = [];
  const diceUp: WinDice[] = [];

  for (const s of [-1, 1]) {
    wins.push({ at: [s * Math.min(w * 0.62, w - front - 0.3), 1.5, d], yaw: 0, hw: front, hh: 0.6 });
    dice.push(windowDice(c, p.lit && r() < 0.6));
    winsUp.push({ at: [s * Math.min(w * 0.62, w - upper - 0.3), 4.6, d], yaw: 0, hw: upper, hh: 0.6 });
    diceUp.push(windowDice(c, p.lit && r() < 0.5));
    wins.push({ at: [s * w, 1.5, 0], yaw: (s * Math.PI) / 2, hw: side[0]!, hh: side[1]! });
    dice.push(windowDice(c, p.lit && r() < 0.3));
    winsUp.push({ at: [s * w, 4.6, 0], yaw: (s * Math.PI) / 2, hw: side[0]!, hh: side[1]! });
    diceUp.push(windowDice(c, p.lit && r() < 0.3));
  }

  const shell: ShellSpec = { kind: 'storey', faith: p.faith, lit: p.lit, w, d, y0: 0.05, top: 3.0, outer: wall, leaf: c.door, windows: wins, fanY: 3.0, band: { mat: accent, y1: 0.2 } };
  dressShell(c, shell, dice, 'modern');
  // Upstairs on the floor band's slab: the balcony room behind its door, a bedroom either side
  dressShell(c, { ...shell, level: 1, y0: 3.24, top: 6.05, windows: winsUp, fanY: 6.03, band: undefined }, diceUp, 'modern');

  // The sloped concrete roof under Mangalore tiles, a gable to the front
  // ~25 degrees, as a tiled slab roof is cast (it was ~21, flatter than tiles shed water)
  const tile = weathered(M.mtile, r, 1.2);
  b.roof(tile, [0, 0, 0], [w + 0.7, d + 0.7], [w * 0.4, 0.1], 6.05, 6.05 + (d + 0.6) * 0.47, { sag: 0.05, rows: 4 });
  b.frustum(TRIM, [0, 0, 0], [w + 0.7, d + 0.7], [w + 0.66, d + 0.66], 5.98, 6.05, 'bottom');
  b.with({ at: [0, 0, d * 0.4], yaw: 0 }, () => {
    b.roof(tile, [0, 0, 0.3], [2.2, d * 0.6 + 1.0], [0.1, d * 0.6 + 0.9], 6.05, 7.7, { rows: 3, sides: [1, 3] });
    b.tri(accent, [-2.1, 6.05, d * 0.6 + 1.2], [2.1, 6.05, d * 0.6 + 1.2], [0, 7.7, d * 0.6 + 1.2], [0, 0, 1]);

    for (let k = -2; k <= 2; k++) b.box(H.grill, [k * 0.14, 6.6, d * 0.6 + 1.23], [0.04, 0.22, 0.01]);
  });
  bulb(c, [0, 2.9, d + S * 0.5], 'tube');

  if (r() < 0.5) bulb(c, [w * 0.6, 5.8, d + S * 0.5], 'bulb', false);

  // The DTH dish on a bracket off a side wall, under the eave
  if (plotDice(p, 6) < 0.5) {
    const s = plotDice(p, 7) < 0.5 ? 1 : -1;

    for (const y of [4.85, 5.25]) b.box(M.steel, [s * (w + 0.2), y, d - 0.7], [0.2, 0.015, 0.015]);
    dish(c, [s * (w + 0.4), 4.75, d - 0.7], 1);
  }

  props(c, d + S * 0.5, wall, 0.06);
}
