// A house's yard: the laterite wall round it, the gateposts and what stands in the swept yard
// (the well, the clothesline, a tulsi pedestal or a cross, firewood and husks round the back).

import { hex, type Mat, P } from '../../../render/geo.ts';
import { M } from '../../../content/world.ts';
import { SEASON } from '../../../content/interiors.ts';
import { CLOTHS, type Ctx, GLOBE, gy, H, interiorDice, plotDice, TRIM, world } from './shared.ts';

/** A laterite wall round the yard, stepping with the ground, its gate on the front. */
export function yardWall(c: Ctx, hw: number, front: number, back: number, gate: number, plastered: Mat | null, top: number) {
  const { b, r } = c;
  const mat = plastered ?? M.laterite;

  const run = (ax: number, az: number, bx: number, bz: number) => {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / 2.2));

    for (let i = 0; i < n; i++) {
      const t0 = i / n;
      const t1 = (i + 1) / n;
      const mx = ax + (bx - ax) * (t0 + t1) / 2;
      const mz = az + (bz - az) * (t0 + t1) / 2;

      if (Math.abs(mz - front) < 0.01 && Math.abs(mx) < gate / 2 + 0.2) continue;
      const g = gy(c, mx, mz);
      const along = Math.abs(bx - ax) > Math.abs(bz - az);
      const half = (len / n) / 2 + 0.02;
      const hx = along ? half : 0.14;
      const hz = along ? 0.14 : half;
      b.box(mat, [mx, g + (top - 0.4) / 2, mz], [hx, (top + 0.4) / 2, hz]);
      b.box(plastered ? TRIM : M.plaster, [mx, g + top + 0.04, mz], [hx + 0.03, 0.04, hz + 0.03]);

      // A gap broken in an old wall now and then, moss on the coping
      if (!plastered && r() < 0.05) b.box(M.lateriteDark, [mx, g + top + 0.1, mz], [hx * 0.6, 0.06, hz + 0.02]);
    }
  };

  run(-hw, front, hw, front);
  run(hw, front, hw, -back);
  run(hw, -back, -hw, -back);
  run(-hw, -back, -hw, front);
}

/** Gate pillars on the front wall, with globe lamps on the newer houses, and a steel gate. */
export function gatePosts(c: Ctx, front: number, gate: number, globes: boolean, mat: Mat, wallTop: number) {
  const { b, r } = c;
  // The pillars stand a little above the wall either side of them
  const top = Math.max(1.7, wallTop + 0.3);

  for (const s of [-1, 1]) {
    const x = (s * gate) / 2 + s * 0.2;
    const g = gy(c, x, front);
    b.box(mat, [x, g + (top - 0.3) / 2, front], [0.22, (top + 0.3) / 2, 0.22]);
    b.box(TRIM, [x, g + top + 0.04, front], [0.27, 0.05, 0.27]);

    if (globes) b.seeded(r() * 0.45, () => b.blob(GLOBE, [x, g + top + 0.25, front], [0.13, 0.15, 0.13], 8, 6));
  }

  // The gate standing open for the evening, one leaf pushed back further than the other
  const g = gy(c, 0, front);

  for (const s of [-1, 1]) {
    const open = s > 0 ? 1.4 : 1.05 + (c.p.seed % 0.1) * 1.5;
    b.with({ at: [(s * gate) / 2, g, front], yaw: s * open }, () => {
      const w = gate / 2 - 0.05;
      b.box(H.grill, [-s * w / 2, 0.08, 0], [w / 2, 0.02, 0.02]);
      b.box(H.grill, [-s * w / 2, 1.2, 0], [w / 2, 0.02, 0.02]);

      for (let k = 0; k <= 8; k++) b.bar(H.grill, [-s * (k / 8) * w, 0.08, 0], [-s * (k / 8) * w, 1.2, 0], 0.01 * Math.SQRT2);
    });
  }
}

/** The yard's life: a well, a clothesline, firewood and husks, a tulsi pedestal or a cross. */
export function yard(c: Ctx, hw: number, front: number, back: number) {
  const { b, r, p } = c;
  // The well, in a back corner, its pulley on a frame
  const wx = (r() < 0.5 ? -1 : 1) * (hw - 1.6);
  const wz = -back + 1.6;
  const g = gy(c, wx, wz);
  b.with({ at: [wx, g, wz], yaw: 0 }, () => {
    b.lathe(r() < 0.5 ? M.laterite : M.concrete, [0, 0, 0], [[0.82, -0.1], [0.82, 0.85], [0.9, 0.85], [0.9, 0.92], [0.68, 0.92], [0.68, -0.1]], 16);
    b.disc(M.dark, [0, 0.4, 0], 0.68, 16, 1);

    for (const s of [-1, 1]) b.box(M.wood, [s * 0.86, 1.4, 0], [0.05, 0.55, 0.05]);
    b.box(M.wood, [0, 1.95, 0], [0.95, 0.04, 0.04]);
    b.box(H.grill, [0.1, 1.82, 0], [0.03, 0.1, 0.1]);
    b.bar(H.rope, [0.1, 1.72, 0], [0.1, 0.95, 0], 0.006);

    if (r() < 0.5) b.roof(M.tile, [0, 0, 0], [1.15, 0.8], [1.1, 0.05], 2.0, 2.5, { rows: 1 });
  });

  if (r() < 0.8) b.prop('bucket', [wx + 1.1, gy(c, wx + 1.1, wz), wz], r() * 6, 0.8);
  // The clothesline across the side yard, a few clothes left out
  const cx = -Math.sign(wx) * (hw - 0.8);
  const cz0 = -back + 1;
  const cz1 = front - 3.5;
  const h = 1.85;

  for (const z of [cz0, cz1]) b.box(M.wood, [cx, gy(c, cx, z) + h / 2, z], [0.035, h / 2, 0.035]);
  const gl = (gy(c, cx, cz0) + gy(c, cx, cz1)) / 2;
  b.bar(H.rope, [cx, gy(c, cx, cz0) + h, cz0], [cx, gy(c, cx, cz1) + h, cz1], 0.006);
  const rubber = p.x > 60 && r() < 0.6;

  for (let z = cz0 + 0.6; z < cz1 - 0.4; z += 0.5 + r() * 0.9) {
    if (r() < 0.35) continue;
    const t = (z - cz0) / (cz1 - cz0);
    const y = gy(c, cx, cz0) * (1 - t) + gy(c, cx, cz1) * t + h - 0.03;

    if (rubber) b.box(H.sheet, [cx, y - 0.4, z], [0.006, 0.4, 0.28]);
    else {
      const len = 0.4 + r() * 0.6;
      b.box(CLOTHS[Math.floor(r() * CLOTHS.length)]!, [cx, y - len / 2, z], [0.006, len / 2, 0.22 + r() * 0.15]);
    }
  }

  void gl;

  // A man of the house under the 41-day Sabarimala vow: his black mundu folded over the line, his
  // black shirt hung by its shoulders, the saffron or black thorthu, washed at dusk for the morning
  if (p.faith === 'hindu' && p.lit && plotDice(p, 70) < SEASON.sabarimala.odds) {
    const sd = interiorDice(p, 10);
    const S = SEASON.sabarimala;
    const black = (hs: readonly number[]): Mat => ({ color: hex(hs[Math.floor(sd() * hs.length)]!), roughness: 0.95, pattern: P.CLOTH, doubleSided: true });

    const lineY = (z: number) => {
      const t = (z - cz0) / (cz1 - cz0);

      return gy(c, cx, cz0) * (1 - t) + gy(c, cx, cz1) * t + h - 0.01;
    };

    const zm = cz0 + (cz1 - cz0) * (0.35 + sd() * 0.2);
    // The mundu, 1.8 x 1.1 m, folded once and laid over: 0.9 m along the line, 0.55 m down each side
    const mundu = black(S.mundu);
    const ym = lineY(zm);

    for (const s of [-1, 1]) b.box(mundu, [cx + s * 0.018, ym - 0.28, zm], [0.004, 0.27, 0.45]);
    // The shirt beside it: body 0.7 m, shoulders 0.46 m, the half sleeves out to the sides
    const zs = zm + 0.75;

    if (zs < cz1 - 0.3) {
      const shirt = black(S.mundu);
      const ys = lineY(zs);
      b.box(shirt, [cx + 0.03, ys - 0.36, zs], [0.005, 0.34, 0.24]);

      for (const s of [-1, 1]) b.box(shirt, [cx + 0.03, ys - 0.12, zs + s * 0.3], [0.004, 0.1, 0.08]);
    }

    // The thorthu, 0.75 x 1.5 m, hung doubled over
    const zt = zm - 0.75;

    if (zt > cz0 + 0.3) b.box(black(S.towel), [cx - 0.025, lineY(zt) - 0.36, zt], [0.004, 0.36, 0.3]);
  }

  // Firewood under the back eave, coconut husks heaped beside it
  const fx = Math.sign(wx) * -1 * (hw * 0.3);
  const fz = -c.p.d - 0.7;
  const fg = gy(c, fx, fz);

  for (let i = 0; i < 6; i++) b.box(H.firewood, [fx + (r() - 0.5) * 0.15, fg + 0.06 + (i % 3) * 0.11, fz + (r() - 0.5) * 0.1], [0.5 + r() * 0.15, 0.05, 0.05]);

  for (let i = 0; i < 9; i++) b.blob(H.husk, [fx + 1.3 + (r() - 0.5) * 0.7, fg + 0.08 + r() * 0.12, fz + (r() - 0.5) * 0.6], [0.12, 0.09, 0.16], 6, 4, 0.2);

  // A clay pot by the back door for the kitchen water or soaking rice
  if (r() < 0.45) b.prop('claypot', [fx - 0.9, fg, fz + 0.1], r() * 6, 0.8 + r() * 0.3);

  // The household's bicycle, stood in the yard by the side of the house
  if (p.kind !== 'tharavad' && r() < 0.3) {
    const sx = (r() < 0.5 ? -1 : 1) * (p.w + 1.0);
    const sz = p.d - 0.6 - r() * 1.5;
    b.prop('roadster', [sx, gy(c, sx, sz), sz], (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.3);
  }

  // Faith at the front: a tulsi pedestal in the front yard, or a cross over the door
  if (p.faith === 'hindu') {
    const tz = front - 2.6 - (c.p.kind === 'tharavad' ? 1 : 0);
    // In a shallow yard it would stand on the front steps: off to one side of the path instead
    const tx = tz < c.p.d + 4.4 ? 2.0 * (c.p.seed > 0.5 ? 1 : -1) : 0;
    const tg = gy(c, tx, tz);
    b.with({ at: [tx, tg, tz], yaw: 0 }, () => {
      b.box(M.laterite, [0, 0.08, 0], [0.42, 0.1, 0.42]);
      b.frustum(H.tulsiThara, [0, 0, 0], [0.3, 0.3], [0.24, 0.24], 0.16, 0.75, 'top');
      b.box(H.tulsiThara, [0, 0.8, 0], [0.32, 0.05, 0.32]);

      // A little lamp left on its ledge at dusk, still burning
      if (r() < 0.5) {
        b.lathe(M.brass, [0, 0.38, 0.33], [[0, 0], [0.03, 0.01], [0.035, 0.03], [0, 0.025]], 8);
        b.seeded(r() * 0.45, () => b.flame(M.flame, [0, 0.42, 0.33], 0.045));
        const at = world(c, tx, tg + 0.5, tz + 0.4);
        c.lamps.push({ position: at, color: [1, 0.62, 0.28], intensity: 0.35, range: 3, kind: 'oil', seed: 0.2 });
      }
    });
    c.tulsi.push(world(c, tx, tg + 0.85, tz));
    c.tulsiAt = [tx, tg, tz];
  }
}
