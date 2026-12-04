// The old house: limewashed walls on a laterite plinth, a hipped clay-tile roof run out over a
// veranda of wooden posts with a sloping wooden seat (charupady) between them.

import { M } from '../../../content/world.ts';
import { INTERIOR_CEILINGS, INTERIOR_WALLS } from '../../../content/interiors.ts';
import { houseShell, roofUnder, roofUnderY, type ShellSpec, wallToRoof, type WinIn } from '../house-shell.ts';
import { broom, bulb, type Ctx, damp, dim, doorAt, dressShell, H, interiorDice, OLD_WALLS, plinth, props, record, roofPatches, slippers, steps, weathered, windowDice, world } from './shared.ts';

export function oldHouse(c: Ctx) {
  const { b, r, p } = c;
  const { w, d } = p;
  const base = OLD_WALLS[Math.floor(r() * OLD_WALLS.length)]!;
  const wall = weathered(base, r);
  const V = 1.9;
  plinth(c, M.laterite, -w - 0.3, w + 0.3, -d - 0.3, d + V + 0.1);
  b.box(H.oxide, [0, 0.01, d + V / 2], [w + 0.2, 0.012, V / 2]);
  steps(c, 0, d + V + 0.1, 0.7, M.granite);
  // Veranda posts, and the sloping wooden seat between them at either end
  const posts = [-w + 0.15, -w / 3, w / 3, w - 0.15];

  for (const x of posts) {
    b.tube(M.teak, [x, 0, d + V - 0.1], 0.08, 0.07, 2.75, 8, { rings: 1 });
    b.box(M.granite, [x, 0.06, d + V - 0.1], [0.12, 0.06, 0.12]);
  }

  for (const s of [-1, 1]) {
    const x0 = s > 0 ? w / 3 + 0.1 : -w + 0.25;
    const x1 = s > 0 ? w - 0.25 : -w / 3 - 0.1;
    const mx = (x0 + x1) / 2;
    const hx = (x1 - x0) / 2;
    b.box(wall, [mx, 0.25, d + V - 0.1], [hx, 0.25, 0.12]);
    b.box(M.teak, [mx, 0.52, d + V - 0.25], [hx, 0.025, 0.2]);
    // The charupady's backrest leaning out
    b.with({ at: [mx, 0.85, d + V - 0.02], yaw: 0 }, () => {
      b.box(M.teak, [0, 0.3, 0.06], [hx, 0.03, 0.03]);

      for (let x = -hx + 0.1; x <= hx - 0.05; x += 0.22) b.bar(M.teak, [x, -0.3, -0.02], [x, 0.3, 0.08], 0.018);
    });
  }

  doorAt(c, [0, 0, d], 1.0, 2.05, c.door, r() < 0.3, true);

  const wins: WinIn[] = [
    ...[-1, 1].map((s): WinIn => ({ at: [s * w * 0.62, 1.45, d], yaw: 0, hw: 0.42, hh: 0.5 })),
    ...[-1, 1].map((s): WinIn => ({ at: [s * w, 1.45, -d * 0.3], yaw: (s * Math.PI) / 2, hw: 0.38, hh: 0.45 })),
  ];

  const dice = wins.map((_, i) => windowDice(c, p.lit && r() < (i < 2 ? 0.7 : 0.4)));

  // Damp rising from the ground darkens the foot of the limewash, and where the plaster has
  // blown off it the laterite shows through (sides and back, out from under the veranda)
  if (base !== M.laterite) {
    for (const [x, z, yaw, half] of [[w, 0, Math.PI / 2, d], [-w, 0, -Math.PI / 2, d], [0, -d, Math.PI, w]] as const) {
      b.with({ at: [x, 0, z], yaw }, () => damp(c, half, wall));
    }
  }

  // The hipped roof running out over the veranda, ridge tiles and finials
  // Tiles a shade apart from house to house: new orange, weathered brown, black with lichen
  const tile = weathered(r() < 0.55 ? M.tile : M.mtile, r, 1.6);
  const zc = V / 2;
  // 24-30 degrees, as Mangalore tiles are laid; the eaves 0.75 m out over the walls
  const ridge = 4.65 + r() * 0.55;
  b.roof(tile, [0, 0, zc], [w + 0.75, d + V / 2 + 0.75], [w * 0.42, 0.12], 2.78, ridge, { sag: 0.1, rows: 5 });
  roofPatches(c, 0, [0, 0, zc], [w + 0.75, d + V / 2 + 0.75], [w * 0.42, 0.12], 2.78, ridge, 0.1, 5);
  b.frustum(M.wood, [0, 0, zc], [w + 0.75, d + V / 2 + 0.75], [w + 0.68, d + V / 2 + 0.68], 2.7, 2.78, 'bottom');
  b.box(tile, [0, ridge + 0.05, zc], [w * 0.42 + 0.06, 0.06, 0.1]);

  for (const s of [-1, 1]) b.lathe(M.tile, [s * (w * 0.42 + 0.05), ridge + 0.05, zc], [[0.06, 0], [0.04, 0.12], [0.07, 0.2], [0, 0.3]], 6);
  // From inside and under the veranda: the tiles from below on their rafters and reapers, and
  // the wall plate the rafters sit on, along the top of the walls
  const ceil = INTERIOR_CEILINGS.tileRafters;
  roofUnder(b, ceil.underside, ceil.timber, [0, 0, zc], [w + 0.75, d + V / 2 + 0.75], [w * 0.42, 0.12], 2.78, ridge, 0.1, 5);
  // The walls carried up to the tiles over them, so the rooms are closed under the roof
  const inner = INTERIOR_WALLS.lime;
  wallToRoof(b, wall, inner, w, d, 3.0, (x, z) => roofUnderY([0, 0, zc], [w + 0.75, d + V / 2 + 0.75], [w * 0.42, 0.12], 2.78, ridge, 0.1, x, z) - 0.06);
  b.open(() => {
    for (const s of [-1, 1]) {
      b.box(ceil.timber, [0, 3.06, s * (d - 0.15)], [w - 0.08, 0.07, 0.07]);
      b.box(ceil.timber, [s * (w - 0.15), 3.06, 0], [0.07, 0.07, d - 0.08]);
    }
  });
  const shell: ShellSpec = { kind: 'old', faith: p.faith, lit: p.lit, w, d, y0: 0, top: 3.0, outer: wall, leaf: c.door, windows: wins, fanY: 3.0, ties: true, band: { mat: M.lateriteDark, y1: 0.24 } };

  // A kitchen wing behind with its own lean-to roof and a smoke-blackened chimney
  if (r() < 0.7) {
    const kw = w * 0.55;
    const kx = (r() < 0.5 ? -1 : 1) * (w - kw);
    plinth(c, M.laterite, kx - kw, kx + kw, -d - 2.2, -d, -0.1);
    // The kitchen is out here and the room it would have been inside is the store; the way
    // through is from the back hall where the wing is behind it, else from the store
    const T = 0.22;
    const lo = kx - kw + T + 0.15;
    const hi = kx + kw - T - 0.15;
    const hallLo = -0.2 * w + 0.075 + 0.5;
    const ux = hi > hallLo + 0.1 ? Math.max(lo + 0.45, Math.min(hi - 0.45, Math.max(hallLo, (lo + hi) / 2))) : Math.max(lo + 0.45, Math.min(-0.2 * w - 0.6, (lo + hi) / 2));
    const via = ux > -0.2 * w ? 'hall' : 'kitchen';
    Object.assign(shell, { rename: { kitchen: 'store' }, dropDoors: ['kitchen-out'], addDoors: [{ a: via, b: 'out', at: [ux / w, -1], along: 'x', width: 0.8, height: 1.95, kind: 'opening', open: 1 }] });
    b.with({ at: [kx, 0, -d - 1.1], yaw: 0 }, () => {
      b.plane(tile, [-kw - 0.4, 2.5, 0.3], [kw + 0.4, 2.5, 0.3], [kw + 0.4, 2.0, -1.6], [-kw - 0.4, 2.0, -1.6], [0, 1, -0.3]);
      b.box(M.lateriteDark, [kw * 0.5, 2.7, -0.5], [0.18, 0.5, 0.18]);
      // The lean-to from below, sooted, on three rafters
      b.open(() => {
        b.plane(dim(ceil.underside, 0.55), [-kw, 2.47, 0.3], [kw, 2.47, 0.3], [kw, 1.97, -1.6], [-kw, 1.97, -1.6], [0, -1, -0.3]);

        for (const x of [-kw * 0.66, 0, kw * 0.66]) b.bar(ceil.timber, [x, 2.42, 0.3], [x, 1.92, -1.6], 0.035);
      });
    });
    // Its own shell, open to the house through the back wall, its door out to the yard
    const wd = 1.1 + T / 2;
    b.with({ at: [kx, 0, -d - 2.2 + wd], yaw: 0 }, () => {
      const wing = houseShell(b, interiorDice(p, 1), { ...shell, w: kw, d: wd, y0: -0.1, top: 2.08, windows: [], fanY: 2.08, ties: false, band: undefined, rename: undefined, dropDoors: undefined, skip: ['front'],
        rooms: [{ id: 'kitchen', kind: 'kitchen', x: [-kw, kw], z: [-wd, wd] }],
        addDoors: [
          { a: 'kitchen', b: 'out', at: [-Math.sign(kx) * 0.45, -1], along: 'x', width: 0.8, height: 1.95, kind: 'door', open: 0.6 },
          // The way through from the house, kept clear (its hole is in the house's back wall)
          { a: 'kitchen', b: 'out', at: [(ux - kx) / kw, 1], along: 'x', width: 0.8, height: 1.95, kind: 'opening', open: 1 },
        ] });

      c.lamps.push(...wing.lamps);
      record(c, wing.rooms, -0.1, kx, -d - 2.2 + wd);
    });
    // Supper cooked late on a wood fire in some kitchens: chosen by the plot, not the dice, so
    // the rest of the village stays as it was
    const pick = Math.abs(Math.sin(c.p.x * 12.9898 + c.p.z * 78.233) * 43758.5453) % 1;

    if (p.lit && pick < 0.45) c.chimneys.push(world(c, kx + kw * 0.5, 3.22, -d - 1.6));
  }

  bulb(c, [0, 2.55, d + V * 0.6], 'bulb');
  slippers(c, 0, 0.022, d, 1 + Math.floor(r() * 4));

  if (r() < 0.6) broom(c, -w + 0.45, 0.022, d);
  dressShell(c, shell, dice, 'wood');
  props(c, d + V * 0.5, wall);
}
