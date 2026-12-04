// The hut: bare laterite blocks under a rusting tin roof, a cloth or plank door.

import { hex, type Mat, P, type V3 } from '../../../render/geo.ts';
import { M } from '../../../content/world.ts';
import type { WinIn } from '../house-shell.ts';
import { bulb, CLOTHS, type Ctx, dressShell, H, lime, plinth, slippers, weathered, windowDice, world } from './shared.ts';

/** Cement screed on a hut's floor and sit-out: grey gone brown with the yard's dust, or red oxide. */
const SCREED: Mat[] = [0x6e6456, 0x5e564a, 0x6a3426].map((h) => ({ color: hex(h), roughness: 0.8, pattern: P.CONCRETE }));

/** A cloth faded by sun and washing: pulled toward a dusty grey. */
const faded = (m: Mat, k: number): Mat => ({ ...m, color: [m.color[0] * (1 - k) + 0.32 * k, m.color[1] * (1 - k) + 0.29 * k, m.color[2] * (1 - k) + 0.25 * k] });

/**
 * A hut's doorway facing +z, `w` by `h` at the floor `at`: a teak frame round the opening into
 * the room (house-shell.ts), a raised sill, and a curtain on a string across it, hanging in folds a hand short of the floor,
 * now and then caught back to one side.
 */
function hutDoor(c: Ctx, at: V3, w: number, h: number) {
  const { b, r } = c;
  const cloth = faded(CLOTHS[Math.floor(r() * CLOTHS.length)]!, 0.25 + r() * 0.35);
  b.with({ at, yaw: 0 }, () => {
    // Jambs, lintel and a worn sill a few cm proud
    for (const s of [-1, 1]) b.box(M.teak, [s * (w / 2 + 0.04), h / 2 + 0.03, 0.01], [0.045, h / 2 + 0.03, 0.07]);
    b.box(M.teak, [0, h + 0.07, 0.01], [w / 2 + 0.09, 0.05, 0.075]);
    b.box(M.teak, [0, 0.025, 0.02], [w / 2 + 0.02, 0.025, 0.08]);
    // The string, and the folds: narrow strips at alternating depth and a slight turn, so the
    // light catches one side of each fold
    b.bar(M.dark, [-w / 2, h - 0.04, 0.085], [w / 2, h - 0.04, 0.085], 0.004);
    const tied = r() < 0.35;
    const folds = 9;
    const hem = 0.12 + r() * 0.1;

    for (let i = 0; i < folds; i++) {
      const t = (i + 0.5) / folds;
      // Caught back: the folds bunch toward the jamb and the free edge lifts, showing the dark room
      const u = tied ? -w / 2 + t * w * 0.55 : -w / 2 + t * w;
      const fw = (tied ? w * 0.55 : w) / folds / 2 + 0.006;
      const lift = tied ? t * t * 0.5 : (r() - 0.5) * 0.03;
      const len = h - 0.04 - hem - lift;
      b.with({ at: [u, h - 0.04 - len / 2, 0.075 + (i % 2) * 0.014 + r() * 0.006], yaw: (i % 2 ? 1 : -1) * (0.12 + r() * 0.1) }, () =>
        b.box(cloth, [0, 0, 0], [fw, len / 2, 0.003]));
    }
  });
}

export function hut(c: Ctx) {
  const { b, r, p } = c;
  const { w, d } = p;
  plinth(c, M.lateriteDark, -w - 0.1, w + 0.1, -d - 0.1, d + 1.2, 0);
  // Bare laterite blocks, or the blocks rendered over in mud gone the colour of the yard
  const wall = weathered(r() < 0.3 ? lime(0x9a7050) : M.laterite, r);
  // The sit-out and floor: cement screed over the blocks, gone dull and patchy, not the bare stone
  b.open(() => b.box(SCREED[Math.floor(r() * SCREED.length)]!, [0, 0.006, d + 0.55], [w + 0.08, 0.006, 0.62]));
  // Door with a cloth hung over it, a single window
  hutDoor(c, [-w * 0.3, 0, d], 0.82, 1.95);
  const wins: WinIn[] = [{ at: [w * 0.5, 1.4, d], yaw: 0, hw: 0.3, hh: 0.35 }];
  const dice = [windowDice(c, p.lit && r() < 0.6)];
  dressShell(c, { kind: 'hut', faith: p.faith, lit: p.lit, w, d, y0: 0, top: 2.4, outer: wall, leaf: c.door, windows: wins, fanY: 2.35, frontDressed: true }, dice, 'wood');
  slippers(c, -w * 0.3, 0, d + 0.1, 1 + Math.floor(r() * 2));
  // The tin roof, one slope, rusting, held down with stones: ~6 degrees, as shallow as sheets
  // are laid on a lean-to, front 0.6 m above the back
  const roof = weathered(r() < 0.6 ? H.rust : H.asbestos, r, 1.5);
  const yf = 2.95;
  const yb = 2.35;
  const roofY = (lz: number) => yb + ((lz + d + 0.5) / (2 * d + 1.8)) * (yf - yb);
  b.plane(roof, [-w - 0.5, yf, d + 1.3], [w + 0.5, yf, d + 1.3], [w + 0.5, yb, -d - 0.5], [-w - 0.5, yb, -d - 0.5], [0, 1, 0.2]);
  b.plane(roof, [-w - 0.5, yf - 0.01, d + 1.3], [w + 0.5, yf - 0.01, d + 1.3], [w + 0.5, yb - 0.01, -d - 0.5], [-w - 0.5, yb - 0.01, -d - 0.5], [0, -1, -0.2]);
  b.box(wall, [0, (2.4 + roofY(d)) / 2, d], [w, (roofY(d) - 2.4) / 2 + 0.02, 0.1]);

  for (const s of [-1, 1]) b.box(M.wood, [s * w, roofY(d + 1.2) / 2, d + 1.2], [0.05, roofY(d + 1.2) / 2, 0.05]);

  for (let i = 0; i < 4; i++) {
    const lz = (r() - 0.5) * d * 1.4;
    b.blob(M.granite, [(r() - 0.5) * w * 1.6, roofY(lz) + 0.04 + r() * 0.02, lz], [0.14, 0.08, 0.12], 6, 3, 0.3);
  }

  if (p.lit) bulb(c, [0, 2.3, d + 0.6], 'bulb');

  // A short clay pipe at the back of the roof, over the hearth, its smoke rising into the night
  if (p.lit) {
    b.lathe(M.lateriteDark, [w * 0.55, 2.3, -d * 0.6], [[0.1, 0], [0.09, 0.45], [0.11, 0.5], [0, 0.5]], 8);
    c.chimneys.push(world(c, w * 0.55, 2.85, -d * 0.6));
  }
}
