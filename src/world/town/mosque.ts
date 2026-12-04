// The mosque on the west side of town, an old Kerala mosque grown the way so many have: the
// prayer hall still under its two tiers of clay tiles with a wooden upper storey and a brass
// finial, but a new white front of pointed arches with green trim, a small green dome over the
// door and two slender minarets, their balconies ringed with green tube lights and loudspeakers.
// Beside it, the ablution tank; in front, a gate arch on the road.

import { Builder, hex, P, type Mat, type V3 } from '../../render/geo.ts';
import { rng } from '../../math/random.ts';
import { slipperPairs } from './clutter.ts';
import type { Lamp } from '../../render/flicker.ts';
import { M } from '../../content/world.ts';
import { INTERIOR_FLOORS, INTERIOR_WALLS, WORSHIP } from '../../content/interiors.ts';
import { ceilingFan, placeProp, switchBoard, tubeLight } from './interior/index.ts';
import { ablutionTaps, mihrabFrame, mimbar, prayerClocks, prayerRow, prayerRug, quranShelf, readerPlace, rodTo, teakPillar, timesBoard, W, wallClockAt, woodCeiling } from './worship-props.ts';
import { heightAt } from '../terrain.ts';
import { MOSQUE } from './town.ts';

const WHITE: Mat = { color: hex(0xeceae2), roughness: 0.8, pattern: P.PLASTER };
const GREEN: Mat = { color: hex(0x1f7a4a), roughness: 0.6, pattern: P.PAINT };
const DOME: Mat = { color: hex(0x2a8a5a), roughness: 0.4, pattern: P.PAINT };
const GLOW: Mat = { color: [0, 0, 0], roughness: 1, emission: [0.6, 5.5, 2.0], pattern: P.TUBE };
const TUBE: Mat = { color: [0, 0, 0], roughness: 1, emission: [5, 7, 7.5], pattern: P.TUBE };
const WATER: Mat = { color: hex(0x060a0c), roughness: 0.05, pattern: P.PLAIN };
const LANTERN: Mat = { color: [0, 0, 0], roughness: 1, emission: [2.2, 1.25, 0.5], pattern: P.BULB };
const BULB: Mat = { color: [0, 0, 0], roughness: 1, emission: [9, 5, 2], pattern: P.BULB };
const GLASS: Mat = { color: hex(0x0a0c10), roughness: 0.1, pattern: P.GLASS };
const GOLD = M.gold;

/** A window lit by the hall's tubes, as the houses' tube-lit windows glow (village.ts). */
const LIT_WINDOW: Mat = { color: [0, 0, 0], roughness: 1, emission: [1.6, 2.1, 2.2], pattern: P.TUBE };
const LIME_IN = INTERIOR_WALLS.lime;

/** The dado of green oil paint round the hall to a metre, and the glazed tiles in the mihrab's foot. */
const DADO: Mat = { color: hex(0x5a7a5e), roughness: 0.6, pattern: P.PAINT };
const Q_TILE: Mat = { color: hex(0x2a6a6a), roughness: 0.3, pattern: P.PLAIN };

/** The points of a pointed (equilateral) arch from springing to springing, `w` wide. */
const arch = (x: number, y: number, z: number, w: number, n = 6): V3[] => {
  const pts: V3[] = [];

  for (let i = 0; i <= n; i++) {
    const t = Math.PI - (i / n) * (Math.PI / 3);
    pts.push([x + w / 2 + Math.cos(t) * w, y + Math.sin(t) * w, z]);
  }

  for (let i = n - 1; i >= 0; i--) {
    const t = (i / n) * (Math.PI / 3);
    pts.push([x - w / 2 + Math.cos(t) * w, y + Math.sin(t) * w, z]);
  }

  return pts;
};

/** A minaret: a square base, an octagonal shaft with two balconies, a dome and crescent. */
function minaret(b: Builder, x: number, z: number, h: number, seed: number) {
  b.box(WHITE, [x, 2.2, z], [0.85, 2.2, 0.85]);
  b.box(GREEN, [x, 4.45, z], [0.92, 0.06, 0.92]);
  b.lathe(WHITE, [x, 4.5, z], [[0.75, 0], [0.62, 0.3], [0.58, h * 0.45], [0.52, h * 0.5]], 8);

  const balcony = (y: number, r: number) => {
    b.lathe(WHITE, [x, y - 0.35, z], [[0.5, 0], [0.8, 0.3], [r, 0.35], [r, 0.42], [0.5, 0.42]], 8);

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      b.bar(WHITE, [x + Math.cos(a) * (r - 0.04), y + 0.05, z + Math.sin(a) * (r - 0.04)], [x + Math.cos(a) * (r - 0.04), y + 0.55, z + Math.sin(a) * (r - 0.04)], 0.03 * Math.SQRT2);
    }

    b.lathe(GREEN, [x, y + 0.55, z], [[r - 0.06, 0], [r, 0], [r, 0.06], [r - 0.06, 0.06]], 16);
    b.seeded(seed, () => b.lathe(GLOW, [x, y - 0.42, z], [[r + 0.01, 0], [r + 0.01, 0.05], [0, 0.05]], 16));
  };

  const y1 = 4.5 + h * 0.5;
  balcony(y1, 1.05);
  b.lathe(WHITE, [x, y1 + 0.42, z], [[0.52, 0], [0.46, h * 0.3]], 8);
  const y2 = y1 + 0.42 + h * 0.3;
  balcony(y2, 0.85);

  // Loudspeakers on the upper balcony, facing the town
  for (const a of [0.4, 2.0, 3.6, 5.2]) {
    b.with({ at: [x + Math.cos(a) * 0.55, y2 + 0.9, z + Math.sin(a) * 0.55], yaw: Math.PI / 2 - a }, () => {
      b.sweep(M.steel, [[0, 0, 0], [0, -0.05, 0.3]], [0.04, 0.16], 8);
    });
  }

  // The lantern, the dome and the crescent
  b.lathe(WHITE, [x, y2 + 0.42, z], [[0.42, 0], [0.42, 1.2], [0.5, 1.3]], 8);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    b.with({ at: [x + Math.cos(a) * 0.4, 0, z + Math.sin(a) * 0.4], yaw: Math.PI / 2 - a }, () => archPaneZ(b, GLASS, 0, y2 + 0.6, 0.01, 0.22, 0.55));
  }

  b.lathe(DOME, [x, y2 + 1.72, z], [[0.55, 0], [0.62, 0.15], [0.6, 0.35], [0.45, 0.6], [0.22, 0.82], [0.06, 1.0], [0.03, 1.2], [0, 1.25]], 14);
  b.lathe(GOLD, [x, y2 + 2.95, z], [[0.05, 0], [0.07, 0.1], [0.03, 0.2], [0, 0.25]], 8);
  const cy = y2 + 3.45;
  const pts: V3[] = [];

  for (let i = 0; i <= 10; i++) {
    const a = -0.6 * Math.PI + (i / 10) * 1.2 * Math.PI;
    pts.push([x + Math.sin(a) * 0.25, cy + Math.cos(a) * 0.25, z]);
  }

  b.sweep(GOLD, pts, pts.map((_, i) => 0.02 + 0.03 * Math.sin((Math.PI * i) / 10)), 5);

  return { top: [x, y1, z] satisfies V3, upper: [x, y2, z] satisfies V3 };
}

/** A pointed-arch pane facing +z, for windows. */
function archPaneZ(b: Builder, mat: Mat, x: number, y: number, z: number, w: number, h: number) {
  b.box(mat, [x, y + h / 2, z], [w / 2, h / 2, 0.01]);
  const pts = arch(x, y + h, z + 0.01, w, 4);

  for (let i = 0; i + 1 < pts.length; i++) b.tri(mat, [x, y + h, z + 0.01], pts[i]!, pts[i + 1]!, [0, 0, 1]);
}

export function buildMosque(b: Builder) {
  const lamps: Lamp[] = [];
  const { x: X, z: Z, yaw, hx, hz } = MOSQUE;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const toWorld = (lx: number, lz: number): [number, number] => [X + lx * c + lz * s, Z - lx * s + lz * c];

  const g = (lx: number, lz: number) => {
    const [x, z] = toWorld(lx, lz);

    return heightAt(x, z);
  };

  let top = -Infinity;

  for (const lx of [-8, 0, 8]) for (const lz of [-8, 0, 8]) top = Math.max(top, g(lx, lz));
  const F = top + 0.6;
  const gy = (lx: number, lz: number) => g(lx, lz) - F;

  const light = (p: V3, color: V3, intensity: number, range: number, kind: Lamp['kind'], seed: number) => {
    const [x, z] = toWorld(p[0], p[2]);
    lamps.push({ position: [x, F + p[1], z], color, intensity, range, kind, seed });
  };

  b.with({ at: [X, F, Z], yaw }, () => {
    const HW = 7;
    const HD = 6;
    const hzc = -1.5;
    // The plinth under hall and veranda
    b.box(M.laterite, [0, -2.2, 0.5], [HW + 1.2, 2.2, HD + 3.8], 'y-');
    b.box(M.granite, [0, 0.02, 0.5], [HW + 1.2, 0.03, HD + 3.8]);

    for (let i = 0; i < 3; i++) b.box(M.granite, [0, (-i * 0.2 - 1.4) / 2, HD + 4.5 + i * 0.32 + 0.0], [3, (1.4 - i * 0.2) / 2, 0.16], 'y-');

    // ---- the old prayer hall, two tiers of tiles, a wooden upper storey
    b.roof(M.tile, [0, 0, hzc], [HW + 1.2, HD + 1.2], [HW - 1.6, HD - 1.6], 4.6, 6.0, { sag: 0.08, rows: 4 });
    b.frustum(M.wood, [0, 0, hzc], [HW + 1.2, HD + 1.2], [HW + 1.12, HD + 1.12], 4.52, 4.6, 'bottom');
    b.box(M.teak, [0, 6.6, hzc], [HW - 1.8, 0.9, HD - 1.8], 'y-');

    for (let x = -HW + 2.6; x <= HW - 2.6; x += 0.25) for (const sz of [-1, 1]) b.box(M.wood, [x, 6.6, hzc + sz * (HD - 1.78)], [0.025, 0.7, 0.02]);
    b.roof(M.tile, [0, 0, hzc], [HW - 0.6, HD - 0.6], [HW * 0.35, 0.12], 7.3, 10.2, { sag: 0.12, rows: 5 });
    b.frustum(M.wood, [0, 0, hzc], [HW - 0.6, HD - 0.6], [HW - 0.68, HD - 0.68], 7.22, 7.3, 'bottom');

    for (const sx of [-1, 1]) b.lathe(M.brass, [sx * HW * 0.35, 10.2, hzc], [[0.1, 0], [0.06, 0.2], [0.11, 0.4], [0.04, 0.65], [0.06, 0.8], [0, 1.0]], 8);

    // ---- the new front: a veranda of pointed arches, a parapet, a dome over the door
    const fz = HD + hzc;
    const vz = fz + 3.2;
    const n = 5;
    const span = (HW * 2) / n;
    const spring = 2.5;
    const apex = spring + span * 0.866 * 0.85;

    for (let i = 0; i <= n; i++) {
      const x = -HW + i * span;
      b.box(M.marble, [x, spring / 2, vz], [0.28, spring / 2, 0.28]);
      b.box(GREEN, [x, spring - 0.05, vz], [0.32, 0.06, 0.32]);
      b.box(GREEN, [x, 0.08, vz], [0.34, 0.08, 0.34]);
      // The wall over the pillar, between the feet of its two arches
      b.box(WHITE, [x, (spring + apex + 0.3) / 2, vz + 0.27], [0.3, (apex + 0.3 - spring) / 2, 0.02]);
    }

    for (let i = 0; i < n; i++) {
      const x = -HW + (i + 0.5) * span;
      const pts = arch(x, spring, vz + 0.29, span - 0.56).map(([px, py, pz]): V3 => [px, spring + (py - spring) * 0.85, pz]);
      b.sweep(GREEN, pts, pts.map(() => 0.06), 4);

      // The spandrels, filled up to the band above
      for (let k = 0; k + 1 < pts.length; k++) {
        const cx = pts[k]![0] < x ? x - span / 2 : x + span / 2;
        b.tri(WHITE, [cx, apex + 0.3, vz + 0.28], pts[k]!, pts[k + 1]!, [0, 0, 1]);
      }

      b.tri(WHITE, [x - span / 2, apex + 0.3, vz + 0.28], [x, apex + 0.3, vz + 0.28], pts[Math.floor(pts.length / 2)]!, [0, 0, 1]);
      b.tri(WHITE, [x, apex + 0.3, vz + 0.28], [x + span / 2, apex + 0.3, vz + 0.28], pts[Math.floor(pts.length / 2)]!, [0, 0, 1]);
    }

    b.box(WHITE, [0, apex + 0.65, vz], [HW + 0.3, 0.35, 0.3]);
    b.box(GREEN, [0, apex + 1.03, vz], [HW + 0.35, 0.04, 0.34]);
    b.box(WHITE, [0, apex + 0.5, (fz + vz) / 2], [HW, 0.1, (vz - fz) / 2]);

    // Crenellated parapet
    for (let x = -HW; x <= HW + 0.01; x += 0.7) {
      b.box(WHITE, [x, apex + 1.3, vz], [0.18, 0.25, 0.2]);
      b.lathe(GREEN, [x, apex + 1.55, vz], [[0.12, 0], [0, 0.18]], 4);
    }

    // ---- the old prayer hall, two tiers of tiles, a wooden upper storey; inside, a hall one
    // walks into through its middle door (docs/research/kerala-church-mosque-interiors.md):
    // 45 cm walls limewashed inside over a green dado, the mihrab's niche in the qibla wall (+x,
    // west), the carved mimbar beside it, teak pillars under a carved timber ceiling, rows of mats
    // across the red oxide floor facing the qibla, the clocks, the board, the Quran shelf
    const Q = WORSHIP.mosque;
    const T = Q.wallT;
    const WH = 4.8;
    const FL = 0.05;
    const r = rng(97);
    const ix = HW - T;
    const zb = hzc - HD + T;
    const zf = hzc + HD - T;
    const fzw = hzc + HD + 0.1;
    const DW = 0.65;
    const DH = 2.15;
    const MZ = hzc;
    const mw = Q.mihrab.w / 2;
    const mSpring = FL + Q.mihrab.h - 0.8;
    const mTop = FL + Q.mihrab.h + 0.15;
    // Back, the -x side, the qibla side round the mihrab's opening, the front round the middle door
    b.box(M.marble, [0, WH / 2, hzc - HD + T / 2], [HW, WH / 2, T / 2]);
    b.box(M.marble, [-HW + T / 2, WH / 2, hzc], [T / 2, WH / 2, HD - T]);
    b.box(M.marble, [HW - T / 2, WH / 2, (zb + MZ - mw) / 2], [T / 2, WH / 2, (MZ - mw - zb) / 2]);
    b.box(M.marble, [HW - T / 2, WH / 2, (MZ + mw + zf) / 2], [T / 2, WH / 2, (zf - MZ - mw) / 2]);
    b.box(M.marble, [HW - T / 2, (mTop + WH) / 2, MZ], [T / 2, (WH - mTop) / 2, mw]);

    for (const s of [-1, 1]) b.box(M.marble, [(s * (HW + DW)) / 2, WH / 2, (zf + fzw) / 2], [(HW - DW) / 2, WH / 2, (fzw - zf) / 2]);
    b.box(M.marble, [0, (DH + WH) / 2, (zf + fzw) / 2], [DW, (WH - DH) / 2, (fzw - zf) / 2]);

    // The mihrab's projection outside the qibla wall: its back and sides, a cornice, a cap of tiles
    const md = Q.mihrab.depth;
    b.box(M.marble, [HW + md - T + 0.15, (mTop + 0.35) / 2, MZ], [0.15, (mTop + 0.35) / 2, mw + 0.3]);

    for (const s of [-1, 1]) b.box(M.marble, [HW + (md - T) / 2, (mTop + 0.35) / 2, MZ + s * (mw + 0.15)], [(md - T) / 2, (mTop + 0.35) / 2, 0.15]);
    b.box(M.marble, [HW + (md - T) / 2, mTop + 0.175, MZ], [(md - T) / 2, 0.175, mw]);
    b.box(GREEN, [HW + (md - T + 0.3) / 2, mTop + 0.39, MZ], [(md - T + 0.3) / 2 + 0.05, 0.04, mw + 0.35]);
    b.roof(M.tile, [HW + (md - T + 0.3) / 2, 0, MZ], [(md - T + 0.3) / 2 + 0.15, mw + 0.45], [(md - T + 0.3) / 2, 0.05], mTop + 0.43, mTop + 0.85, { rows: 1, sides: [0, 1, 2] });

    // The niche's pointed head: soffit from the wall face back to the niche's back, spandrels on the face
    const apts = (inset: number): V3[] => {
      const w = Q.mihrab.w - inset * 2;
      const k = 0.8 / (w * 0.866);

      return [[-w / 2, FL, 0], ...arch(0, mSpring, 0, w, 5).map(([x, y]): V3 => [x, mSpring + (y - mSpring) * k, 0]), [w / 2, FL, 0]];
    };

    b.open(() => {
      const head = apts(0).slice(1, -1);
      const back = HW + md - T;
      b.with({ at: [ix, 0, MZ], yaw: Math.PI / 2 }, () => {
        // In this frame +z is out of the wall toward +x (into the niche is +z), x along -z world
        for (let i = 0; i + 1 < head.length; i++) {
          const [xa, ya] = head[i]!;
          const [xb2, yb2] = head[i + 1]!;
          const cx = (xa + xb2) / 2 < 0 ? -mw : mw;
          b.tri(LIME_IN, [cx, mTop, 0], [xa, ya, 0], [xb2, yb2, 0], [0, 0, -1]);
          b.quad(LIME_IN, [xa, ya, 0], [xb2, yb2, 0], [xb2, yb2, back - ix], [xa, ya, back - ix], [-Math.sign(xa + xb2) * 0.8, -1, 0]);
        }

        b.tri(LIME_IN, [-mw, mTop, 0], [mw, mTop, 0], head[Math.floor(head.length / 2)]!, [0, 0, -1]);
        // A tiled dado round the niche and a hanging brass lamp, unlit
        b.plane(Q_TILE, [-mw, FL, back - ix - 0.005], [mw, FL, back - ix - 0.005], [mw, FL + 1.0, back - ix - 0.005], [-mw, FL + 1.0, back - ix - 0.005], [0, 0, -1]);
      });
    });
    // Its dressing on the hall's face: in the hall's frame turned to face -x (toward the worshippers)
    mihrabFrame(b, r, [ix - 0.005, 0, MZ], -Math.PI / 2, Q.mihrab.w, FL + Q.mihrab.h, (inset) => apts(inset).map(([x, y]): V3 => [x, y, 0]));

    // The windows: lit from the hall as seen outside, the night's dark glass seen in, green frames
    for (const sx of [-1, 1]) {
      for (const lz of [-4.5, -1.5, 1.5]) {
        if (sx > 0 && lz === 1.5) continue;
        b.with({ at: [sx * HW, 0, hzc + lz], yaw: (sx * Math.PI) / 2 }, () => {
          archPaneZ(b, LIT_WINDOW, 0, 1.0, 0.01, 0.9, 1.4);
          b.box(GREEN, [0, 0.95, 0.04], [0.55, 0.04, 0.05]);
          b.open(() => {
            for (const x of [-0.22, 0, 0.22]) b.bar(M.dark, [x, 1.0, 0.03], [x, 2.4, 0.03], 0.012);
          });
        });
        b.with({ at: [sx * ix, 0, hzc + lz], yaw: (-sx * Math.PI) / 2 }, () => {
          archPaneZ(b, GLASS, 0, 1.0, 0.012, 0.9, 1.4);
          b.open(() => {
            b.box(GREEN, [0, 0.96, 0.03], [0.52, 0.03, 0.04]);

            for (const s of [-1, 1]) b.box(GREEN, [s * 0.47, 1.7, 0.02], [0.025, 0.72, 0.025]);
          });
        });
      }
    }

    // Inside: the walls' lime over the dado, the red oxide floor polished by knees and feet
    b.open(() => {
      const faces: [V3, V3, V3][] = [
        [[-ix, 0, zb], [ix, 0, zb], [0, 0, 1]],
        [[-ix, 0, zf], [-DW, 0, zf], [0, 0, -1]],
        [[DW, 0, zf], [ix, 0, zf], [0, 0, -1]],
        [[-ix, 0, zb], [-ix, 0, zf], [1, 0, 0]],
        [[ix, 0, zb], [ix, 0, MZ - mw], [-1, 0, 0]],
        [[ix, 0, MZ + mw], [ix, 0, zf], [-1, 0, 0]],
      ];

      for (const [a, c, out] of faces) {
        for (const [y0, y1, mat] of [[FL, FL + 1.0, DADO], [FL + 1.0, Q.ceiling, LIME_IN]] as const) {
          const o: V3 = [out[0] * 0.004, 0, out[2] * 0.004];
          b.plane(mat, [a[0] + o[0], y0, a[2] + o[2]], [c[0] + o[0], y0, c[2] + o[2]], [c[0] + o[0], y1, c[2] + o[2]], [a[0] + o[0], y1, a[2] + o[2]], out);
        }
      }

      b.plane(LIME_IN, [-DW, DH, zf - 0.004], [DW, DH, zf - 0.004], [DW, Q.ceiling, zf - 0.004], [-DW, Q.ceiling, zf - 0.004], [0, 0, -1]);
      b.plane(LIME_IN, [ix - 0.004, mTop, MZ - mw], [ix - 0.004, mTop, MZ + mw], [ix - 0.004, Q.ceiling, MZ + mw], [ix - 0.004, Q.ceiling, MZ - mw], [-1, 0, 0]);
      b.plane(INTERIOR_FLOORS.redOxide, [-ix, FL + 0.002, zb], [ix, FL + 0.002, zb], [ix, FL + 0.002, zf], [-ix, FL + 0.002, zf], [0, 1, 0]);
    });

    // The carved ceiling on its beams, the teak pillars under the beams
    const beams = [hzc - 3.0, hzc + 3.0];
    woodCeiling(b, -ix, ix, zb, zf, Q.ceiling, beams);

    for (const [px, pz] of Q.pillars) teakPillar(b, r, [px, FL, hzc + pz], Q.ceiling - FL - 0.24);

    // The mimbar at the mihrab's right hand (+z, facing the qibla), its top against the wall
    const mimbarZ = MZ + mw + 0.3 + Q.mimbar.w / 2 + 0.05;
    mimbar(b, r, [ix - 0.62, FL, mimbarZ], -Math.PI / 2, Q.mimbar);
    // The rows of mats facing the qibla, broken round the pillars and the mimbar; the imam's rug
    const keepOut: [number, number, number, number][] = [...Q.pillars.map(([px, pz]): [number, number, number, number] => [px - 0.3, px + 0.3, hzc + pz - 0.3, hzc + pz + 0.3]), [ix - 2.5, ix, mimbarZ - 0.6, mimbarZ + 0.6], [2.0, 2.9, zb, zb + 0.9]];
    Q.rows.forEach((x, i) => {
      const hd = Q.rowDepth / 2 - 0.03;
      const cuts = keepOut.flatMap(([a, c, z0, z1]) => (a < x + hd && c > x - hd ? [[z0, z1] as const] : [])).sort((p, q) => p[0] - q[0]);
      let z = zb + 0.3;

      for (const [c0, c1] of [...cuts, [zf - 0.8, zf] as const]) {
        if (c0 - z > 0.7) prayerRow(b, r, [x, FL, (z + c0) / 2], -Math.PI / 2, (c0 - z) / 2, hd, Q.mats[i % Q.mats.length]!);
        z = Math.max(z, c1);
      }
    });
    prayerRug(b, r, [Q.imamX, FL, MZ], Math.PI / 2, 0x6a1a22);
    // Where one of the men still sits reading against a pillar, his things on the mat
    readerPlace(b, r, [-2.6 + 0.55, FL, hzc + 3.0], Math.PI / 2);

    // On the qibla wall: the clocks set to each prayer high up, the prayer-time board by the mimbar
    prayerClocks(b, r, [ix, FL, hzc - 3.6], -Math.PI / 2, Q.prayerClocks, 3.6);
    timesBoard(b, r, [ix, FL, hzc + 3.0 + 1.2], -Math.PI / 2, 1.85);

    // Framed calligraphy between the windows on the other walls, a Kaaba print among them; an
    // ordinary clock over the door at twenty to nine
    for (const z of [hzc - 3.0, hzc, hzc + 3.0]) placeProp(b, r, 'calligraphy', [-ix, FL, z], Math.PI / 2, { y: 2.3 });

    for (const x of [-1.0, 4.6]) placeProp(b, r, 'calligraphy', [x, FL, zb], 0, { y: 2.3 });
    wallClockAt(b, r, [2.0, FL, zf], Math.PI, 20.65, 2.9);
    // The Quran shelf on the back wall, the rolled spare mats along it, a pile of caps
    quranShelf(b, r, [2.4, FL, zb], 0);

    for (let i = 0; i < 4; i++) placeProp(b, r, 'prayerMatRolled', [-2.2 + i * 0.75, FL, zb + 0.12], (r() - 0.5) * 0.2);
    // The wooden stair to the upper floor along the back wall, up to its hatch in the ceiling
    b.with({ at: [-ix + 0.2, FL, zb + 0.5], yaw: Math.PI / 2 }, () => {
      b.block([0, 1.2, 1.4], [0.42, 1.2, 1.4]);
      b.open(() => {
        const n = 14;

        for (let i = 0; i < n; i++) b.box(W.teak, [0, 0.27 + i * 0.27, 2.8 - (i + 0.5) * (2.6 / n)], [0.38, 0.02, 0.1]);

        for (const s of [-1, 1]) b.bar(W.darkTeak, [s * 0.4, 0, 2.85], [s * 0.4, Q.ceiling - FL, 0.1], 0.04);
        b.bar(W.darkTeak, [0.45, 0.9, 2.85], [0.45, Q.ceiling - FL + 0.8, 0.1], 0.02);
        b.box(M.dark, [0, Q.ceiling - FL - 0.012, 0.55], [0.45, 0.004, 0.5]);
      });
    });

    // Fans from the beams, all stopped now; tubes on the walls, three of them still on
    for (const z of beams) for (const x of [-4.4, 0, 4.4]) ceilingFan(b, r, [x, Q.ceiling - 0.24, z], 0, { rod: rodTo(Q.ceiling - 0.24, 3.0) });

    const tubes: [V3, number, boolean][] = [
      [[0, FL, zb], 0, true],
      [[-ix, FL, hzc], Math.PI / 2, true],
      [[ix, FL, hzc + 3.1], -Math.PI / 2, true],
      [[-ix, FL, hzc - 3.0], Math.PI / 2, false],
      [[-ix, FL, hzc + 3.4], Math.PI / 2, false],
      [[-3.4, FL, zf], Math.PI, false],
      [[3.4, FL, zf], Math.PI, false],
    ];

    for (const [at, ty, lit] of tubes) {
      tubeLight(b, r, at, ty, { lit, y: 3.1, seed: 0.41 });

      if (lit) b.with({ at, yaw: ty }, () => {
        const l = Q.lights.tube;
        lamps.push({ position: b.worldPoint([0, 2.9, 0.5]), color: [l.color[0], l.color[1], l.color[2]], intensity: l.intensity, range: l.range, kind: l.kind, seed: 0.41 });
      });
    }

    switchBoard(b, r, [-1.3, FL, zf], Math.PI);

    // The doors to the hall: the side ones shut, the middle one standing open, its two leaves
    // swung in against the hall
    for (const x of [-3.4, 0, 3.4]) {
      if (x === 0) {
        archPaneZ(b, M.teak, 0, DH, fz + 0.11, 1.4, 0.02);
        b.open(() => {
          for (const side of [-1, 1]) b.box(M.teak, [side * (DW - 0.035), DH / 2, (zf + fzw) / 2], [0.035, DH / 2, (fzw - zf) / 2 + 0.01]);
          b.box(M.teak, [0, DH - 0.035, (zf + fzw) / 2], [DW, 0.035, (fzw - zf) / 2 + 0.01]);
          b.box(M.teak, [0, FL + 0.03, (zf + fzw) / 2], [DW - 0.07, 0.03, (fzw - zf) / 2]);
        });

        for (const side of [-1, 1]) {
          const d: [number, number] = [side * 0.17, -0.985];
          b.with({ at: [side * (DW - 0.07) + d[0] * 0.31, 0, zf + 0.03 + d[1] * 0.31], yaw: Math.atan2(-d[1], d[0]) }, () => {
            b.box(M.wood, [0, FL + 1.04, 0], [0.29, 0.98, 0.025]);
            b.open(() => {
              for (const face of [-1, 1]) for (const y of [0.51, 1.39]) b.box(M.teak, [0, FL + y, face * 0.033], [0.22, 0.36, 0.008]);
            });
          });
        }

        b.box(GREEN, [0, DH + 0.1, fz + 0.14], [0.8, 0.05, 0.04]);
        continue;
      }

      archPaneZ(b, M.teak, x, 0.05, fz + 0.11, 1.4, 2.0);

      for (const side of [-1, 1]) {
        const leaf = x + side * 0.33;
        b.box(M.wood, [leaf, 1.05, fz + 0.15], [0.31, 0.98, 0.025]);

        for (const y of [0.51, 1.39]) b.box(M.teak, [leaf, y, fz + 0.183], [0.235, 0.36, 0.024]);
        b.bar(M.brass, [x + side * 0.095, 0.88, fz + 0.23], [x + side * 0.095, 1.06, fz + 0.23], 0.018);
      }

      b.box(GREEN, [x, 2.05, fz + 0.14], [0.8, 0.05, 0.04]);
    }

    // Footwear left in rows on the plinth before the veranda by the men gone in for isha
    const fr = rng(71);

    for (const [x, pairs] of [[-2.6, 5], [0.2, 3], [2.9, 4]] as const) slipperPairs(b, fr, [x, 0.05, vz + 1.2 + fr() * 0.4], 0, pairs, 0.36);

    // The dome over the central bay
    b.box(WHITE, [0, apex + 1.6, vz - 1.5], [1.6, 0.5, 1.6]);
    b.lathe(DOME, [0, apex + 2.1, vz - 1.5], [[1.55, 0], [1.6, 0.25], [1.5, 0.7], [1.15, 1.25], [0.6, 1.7], [0.15, 1.95], [0, 2.0]], 18);
    b.lathe(GOLD, [0, apex + 4.1, vz - 1.5], [[0.06, 0], [0.09, 0.15], [0.04, 0.3], [0, 0.35]], 8);
    // White tube in the veranda, and green ones on the minarets
    b.seeded(0.36, () => b.box(TUBE, [0, apex - 0.1, vz - 0.6], [0.5, 0.015, 0.015]));
    light([0, apex - 0.4, vz - 0.8], [0.85, 0.95, 1], 2.6, 10, 'tube', 0.36);
    const mz2 = vz + 0.2;

    for (const sx of [-1, 1]) {
      const m = minaret(b, sx * (HW + 0.6), mz2, 15, 0.08 + (sx > 0 ? 0.1 : 0));
      light([m.top[0], m.top[1] - 0.6, m.top[2]], [0.2, 1, 0.45], 1.2, 7, 'tube', 0.08 + (sx > 0 ? 0.1 : 0));
      light([m.upper[0], m.upper[1] - 0.6, m.upper[2]], [0.2, 1, 0.45], 0.9, 6, 'tube', 0.08 + (sx > 0 ? 0.1 : 0));
    }

    // ---- the ablution tank beside the hall, under a little tiled roof
    const tx = HW + 4.5;
    const tz = hzc;
    const tg = gy(tx, tz);
    b.box(M.laterite, [tx, tg + 0.35, tz], [2.2, 0.45, 1.6]);
    b.box(WATER, [tx, tg + 0.75, tz], [1.95, 0.02, 1.35]);
    b.box(M.granite, [tx, tg + 0.82, tz], [2.25, 0.04, 1.65], 'y-');

    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(WHITE, [tx + sx * 2.1, tg + 1.8, tz + sz * 1.5], [0.12, 1.0, 0.12]);
    b.roof(M.tile, [tx, 0, tz], [2.7, 2.1], [1.2, 0.1], tg + 2.8, tg + 3.9, { rows: 2 });

    ablutionTaps(b, r, [tx, tg, tz + 1.6], 0, 7, 3.6);

    // ---- the compound wall and the gate arch on the road
    const wall = (ax: number, az: number, bx: number, bz: number, gap = 0) => {
      const len = Math.hypot(bx - ax, bz - az);
      const k = Math.max(1, Math.round(len / 2.4));

      for (let i = 0; i < k; i++) {
        const mx = ax + ((bx - ax) * (i + 0.5)) / k;
        const mzz = az + ((bz - az) * (i + 0.5)) / k;

        if (gap && Math.abs(mx) < gap) continue;
        const gg = gy(mx, mzz);
        const along = Math.abs(bx - ax) > Math.abs(bz - az);
        const half = len / k / 2 + 0.02;
        b.box(M.marble, [mx, gg + 0.4, mzz], [along ? half : 0.14, 0.8, along ? 0.14 : half]);
        b.box(GREEN, [mx, gg + 1.24, mzz], [along ? half + 0.03 : 0.18, 0.04, along ? 0.18 : half + 0.03]);
      }
    };

    wall(-hx, hz, hx, hz, 2.3);
    wall(hx, hz, hx, -hz);
    wall(hx, -hz, -hx, -hz);
    wall(-hx, -hz, -hx, hz);
    const gg = gy(0, hz);

    for (const sx of [-1, 1]) {
      const post = sx * 2.1;
      b.box(M.granite, [post, gg + 0.16, hz], [0.40, 0.16, 0.40]);
      b.box(M.marble, [post, gg + 0.63, hz], [0.37, 0.31, 0.37]);
      b.box(M.marble, [post, gg + 1.0, hz], [0.40, 0.06, 0.40]);
      b.box(M.marble, [post, gg + 3.01, hz], [0.41, 0.085, 0.41]);
      b.box(M.marble, [post, gg + 5.17, hz], [0.41, 0.09, 0.41]);
      b.box(M.marble, [sx * 2.1, gg + 2.6, hz], [0.32, 2.6, 0.32]);
      b.lathe(DOME, [sx * 2.1, gg + 5.2, hz], [[0.32, 0], [0.34, 0.15], [0.22, 0.4], [0.05, 0.6], [0, 0.65]], 10);
    }

    const gate = arch(0, gg + 3.0, hz, 3.6 * 0.6);
    const opening = gate.map(([x, y, z]): V3 => [x * (1.8 / 1.08), y, z + 0.23]);

    for (let i = 1; i < opening.length; i++) {
      const a = opening[i - 1]!;
      const c = opening[i]!;
      b.plane(M.marble, a, c, [c[0], gg + 5.0, c[2]], [a[0], gg + 5.0, a[2]], [0, 0, 1]);
    }

    b.sweep(M.marble, opening, opening.map(() => 0.17), 8);
    b.sweep(GREEN, opening.map(([x, y, z]): V3 => [x, y + 0.02, z + 0.13]), opening.map(() => 0.055), 8);
    b.box(M.marble, [0, gg + 5.04, hz], [1.86, 0.11, 0.34]);
    b.seeded(0.2, () => b.box(GLOW, [0, gg + 5.04, hz + 0.35], [1.6, 0.03, 0.02]));
    // A brass lantern hung on a chain under the gate arch, its bulb warm through frosted glass:
    // the light the men at the gate stand and talk in
    const ly = gg + 3.55;
    b.bar(M.steel, [0, gg + 4.78, hz], [0, ly + 0.36, hz], 0.008);
    b.lathe(GOLD, [0, ly + 0.26, hz], [[0.13, 0], [0.1, 0.07], [0.03, 0.1], [0, 0.12]], 8);

    for (const [px, pz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) b.bar(GOLD, [px * 0.1, ly - 0.2, hz + pz * 0.1], [px * 0.11, ly + 0.26, hz + pz * 0.11], 0.008);
    b.box(LANTERN, [0, ly + 0.03, hz], [0.095, 0.22, 0.095]);
    b.lathe(GOLD, [0, ly - 0.22, hz], [[0.12, 0], [0.12, 0.03], [0, 0.03]], 8);
    b.blob(BULB, [0, ly + 0.03, hz], [0.04, 0.05, 0.04], 6, 4);
    light([0, ly, hz], [1, 0.6, 0.28], 3.4, 11, 'bulb', 0.52);
  });

  return { lamps, floor: F };
}
