// The tharavad, the old family house: a high laterite plinth, a pillared porch with its own gable,
// a wooden upper floor under a steeper roof with lattice gables, and the gatehouse (padippura).

import { M } from '../../../content/world.ts';
import { INTERIOR_CEILINGS } from '../../../content/interiors.ts';
import { roofUnder, type WinIn } from '../house-shell.ts';
import { type Ctx, doorAt, dressShell, gy, H, plinth, props, roofPatches, slippers, steps, weathered, WINDOW, windowDice, world } from './shared.ts';

export function tharavad(c: Ctx) {
  const { b, r, p } = c;
  const { w, d } = p;
  const pl = 0.9;
  const tile = weathered(M.tile, r, 1.4);
  const lime = weathered(M.plaster, r, 0.6);
  // The high plinth with its moulded granite edge
  plinth(c, M.laterite, -w - 0.4, w + 0.4, -d - 0.4, d + 2.4, pl);
  b.box(M.granite, [0, pl + 0.04, d / 2 + 1], [w + 0.5, 0.05, d + 1.5]);
  b.box(H.oxide, [0, pl + 0.1, d + 1.2], [w + 0.2, 0.02, 1.15]);
  // Ground floor: thick white walls round the rooms of the plan, on a red oxide floor laid over
  // the plinth, under a ceiling of teak planks on joists (thattu) that carries the upper floor
  doorAt(c, [0, pl + 0.1, d], 1.3, 2.3, c.door, false, true);
  slippers(c, 0, pl + 0.12, d, 2 + Math.floor(r() * 4));

  const wins: WinIn[] = [
    ...[-w * 0.7, -w * 0.35, w * 0.35, w * 0.7].map((x): WinIn => ({ at: [x, pl + 1.6, d], yaw: 0, hw: 0.42, hh: 0.55 })),
    ...[-1, 1].flatMap((s) => [-d * 0.5, d * 0.3].map((z): WinIn => ({ at: [s * w, pl + 1.6, z], yaw: (s * Math.PI) / 2, hw: 0.42, hh: 0.55 }))),
  ];

  const dice = wins.map((_, i) => windowDice(c, p.lit && r() < (i < 4 ? 0.45 : 0.3)));
  b.box(H.oxide, [0, pl + 0.05, 0], [w - 0.1, 0.05, d - 0.1], 'y-');
  const thattu = INTERIOR_CEILINGS.thattu;
  b.open(() => {
    b.plane(thattu.underside, [-w, pl + 3.24, -d], [w, pl + 3.24, -d], [w, pl + 3.24, d], [-w, pl + 3.24, d], [0, -1, 0]);

    for (let x = -w + 0.5; x < w - 0.3; x += 0.6) b.box(thattu.timber, [x, pl + 3.17, 0], [0.05, 0.07, d - 0.2]);
  });
  dressShell(c, { kind: 'tharavad', faith: p.faith, lit: p.lit, w, d, y0: pl + 0.1, top: pl + 3.25, outer: lime, leaf: c.door, windows: wins, fanY: pl + 3.24 }, dice, 'wood');

  // The long veranda of round posts, the lower roof skirting the whole house
  for (let i = 0; i <= 8; i++) {
    const x = -w + 0.1 + (i / 8) * (w * 2 - 0.2);
    b.tube(M.teak, [x, pl + 0.1, d + 2.2], 0.09, 0.08, 2.75, 10, { rings: 1 });
    b.lathe(M.granite, [x, pl + 0.1, d + 2.2], [[0.15, 0], [0.15, 0.12], [0.1, 0.16], [0, 0.16]], 8);
  }

  b.roof(tile, [0, 0, 1.1], [w + 0.9, d + 2.0], [w - 0.2, d - 0.9], pl + 2.9, pl + 4.3, { sag: 0.08, rows: 4 });
  roofPatches(c, 1, [0, 0, 1.1], [w + 0.9, d + 2.0], [w - 0.2, d - 0.9], pl + 2.9, pl + 4.3, 0.08, 4);
  b.frustum(M.wood, [0, 0, 1.1], [w + 0.9, d + 2.0], [w + 0.82, d + 1.92], pl + 2.82, pl + 2.9, 'bottom');
  // The veranda's roof from below, on its rafters
  roofUnder(b, INTERIOR_CEILINGS.tileRafters.underside, INTERIOR_CEILINGS.tileRafters.timber, [0, 0, 1.1], [w + 0.9, d + 2.0], [w - 0.2, d - 0.9], pl + 2.9, pl + 4.3, 0.08, 4);
  // The upper floor: teak walls with lattice windows, set in from the lower walls
  const uw = w - 0.4;
  const ud = d - 1.0;
  b.box(M.teak, [0, pl + 4.4, -0.2], [uw, 1.15, ud], 'y-');

  for (let x = -uw + 0.8; x < uw - 0.5; x += 1.25) {
    const glow = p.lit && r() < 0.3;
    b.seeded(r() * 0.45, () => b.box(glow ? WINDOW : M.dark, [x, pl + 4.45, ud - 0.18], [0.35, 0.45, 0.01]));

    for (let k = -3; k <= 3; k++) b.box(M.wood, [x + k * 0.1, pl + 4.45, ud - 0.16], [0.012, 0.45, 0.012]);

    for (let k = -2; k <= 2; k++) b.box(M.wood, [x, pl + 4.45 + k * 0.18, ud - 0.16], [0.35, 0.012, 0.012]);
  }

  // The upper roof, steep, its gables at either end in carved lattice with brass finials
  const y0 = pl + 5.5;
  const y1 = pl + 8.2;
  b.roof(tile, [0, 0, -0.2], [uw + 1.0, ud + 1.0], [uw * 0.55, 0.12], y0, y1, { sag: 0.14, rows: 6 });
  b.frustum(M.wood, [0, 0, -0.2], [uw + 1.0, ud + 1.0], [uw + 0.92, ud + 0.92], y0 - 0.08, y0, 'bottom');

  for (const s of [-1, 1]) {
    const gx = s * uw * 0.55;
    b.with({ at: [gx, 0, -0.2], yaw: (s * Math.PI) / 2 }, () => {
      const gh = (y1 - y0) * 0.55;
      b.tri(M.woodRed, [-0.9, y1 - gh, 0.02], [0.9, y1 - gh, 0.02], [0, y1, 0.02], [0, 0, 1]);

      for (let k = -3; k <= 3; k++) b.box(M.gold, [k * 0.2, y1 - gh * 0.55, 0.04], [0.01, gh * 0.35 * (1 - Math.abs(k) / 4.5), 0.01]);
      b.bar(M.wood, [-1.0, y1 - gh - 0.05, 0.05], [0, y1 + 0.05, 0.05], 0.04);
      b.bar(M.wood, [1.0, y1 - gh - 0.05, 0.05], [0, y1 + 0.05, 0.05], 0.04);
    });
    b.lathe(M.brass, [gx, y1, -0.2], [[0.08, 0], [0.05, 0.12], [0.09, 0.24], [0.03, 0.38], [0, 0.5]], 8);
  }

  b.box(tile, [0, y1 + 0.04, -0.2], [uw * 0.55, 0.06, 0.1]);
  // The front porch (poomukham) out in front, with its own gable to the yard
  const pz = d + 2.2;
  b.box(H.oxide, [0, pl + 0.12, pz + 1.2], [2.0, 0.02, 1.2]);
  plinth(c, M.laterite, -2.1, 2.1, pz, pz + 2.6, pl + 0.1);

  for (const s of [-1, 1]) for (const z of [pz + 0.2, pz + 2.35]) {
    b.tube(M.teak, [s * 1.85, pl + 0.12, z], 0.1, 0.09, 2.6, 10, { rings: 1 });
  }

  b.with({ at: [0, 0, pz + 1.3], yaw: 0 }, () => {
    b.roof(tile, [0, 0, 0], [2.4, 1.7], [0.1, 1.6], pl + 2.75, pl + 4.4, { rows: 3, sides: [1, 3] });
    b.tri(M.woodRed, [-2.3, pl + 2.75, 1.62], [2.3, pl + 2.75, 1.62], [0, pl + 4.4, 1.62], [0, 0, 1]);

    for (let k = -5; k <= 5; k++) b.box(M.gold, [k * 0.36, pl + 3.05 + (1 - Math.abs(k) / 6) * 0.5, 1.66], [0.012, (1 - Math.abs(k) / 6) * 0.45, 0.012]);
    b.lathe(M.brass, [0, pl + 4.4, 1.62], [[0.07, 0], [0.04, 0.1], [0.07, 0.2], [0, 0.4]], 8);
  });
  steps(c, 0, pz + 2.6, 0.9, M.granite, pl + 0.1);
  // A brass lamp hanging in the porch, lit
  b.bar(M.brass, [0, pl + 2.75, pz + 1.3], [0, pl + 2.2, pz + 1.3], 0.006);
  b.lathe(M.brass, [0, pl + 2.0, pz + 1.3], [[0, 0], [0.1, 0.02], [0.14, 0.08], [0.1, 0.1], [0.03, 0.12], [0.03, 0.2], [0, 0.22]], 10);
  b.seeded(0.33, () => {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      b.flame(M.flame, [Math.sin(a) * 0.12, pl + 2.1, pz + 1.3 + Math.cos(a) * 0.12], 0.05);
    }
  });
  c.lamps.push({ position: world(c, 0, pl + 2.2, pz + 1.3), color: [1, 0.6, 0.26], intensity: 1.6, range: 7, kind: 'oil', seed: 0.33 });
  props(c, d + 1.2, lime, pl + 0.1);
}

export function gatehouse(c: Ctx, front: number) {
  // The padippura: a gate passage in the wall under its own tiled roof, a lamp burning in it
  const { b } = c;
  const g = gy(c, 0, front);
  b.with({ at: [0, g, front], yaw: 0 }, () => {
    for (const s of [-1, 1]) {
      b.box(M.laterite, [s * 1.45, 0.9, 0], [0.75, 0.9, 0.9]);
      b.box(M.plaster, [s * 1.45, 1.84, 0], [0.78, 0.04, 0.93]);
    }

    b.box(M.granite, [0, 0.05, 0], [0.7, 0.05, 0.9]);

    for (const s of [-1, 1]) for (const z of [-0.8, 0.8]) b.box(M.teak, [s * 0.72, 2.2, z], [0.06, 0.4, 0.06]);
    b.roof(M.tile, [0, 0, 0], [2.6, 1.6], [1.0, 0.1], 2.55, 3.9, { rows: 3 });
    b.frustum(M.wood, [0, 0, 0], [2.6, 1.6], [2.52, 1.52], 2.48, 2.55, 'bottom');
    b.box(M.teak, [0, 2.5, 0], [1.4, 0.06, 1.0]);
    // A wick lamp in a niche of the gate wall
    b.box(M.dark, [-0.72, 1.3, 0.4], [0.03, 0.18, 0.12]);
    b.lathe(M.brass, [-0.69, 1.14, 0.4], [[0, 0], [0.04, 0.01], [0.04, 0.03], [0, 0.03]], 8);
    b.seeded(0.18, () => b.flame(M.flame, [-0.67, 1.18, 0.4], 0.05));
  });
  c.lamps.push({ position: world(c, -0.5, g + 1.3, front + 0.4), color: [1, 0.6, 0.26], intensity: 0.7, range: 4.5, kind: 'oil', seed: 0.18 });
}
