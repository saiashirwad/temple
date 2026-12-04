// The lower-primary school south of the temple (content/school.ts): the long tiled block on its
// laterite plinth facing west over the red-earth yard, the veranda on round pillars, the head
// teacher's office at the north end by the gate and the four classes after it, each seen through
// its barred windows; class I's door left open. One bulb burns on the veranda; the rest is dark.
// Built at bake time into the village's builder; all variation from fixed seeds.

import { Builder, hex, mapV3, P, type Mat, type V3 } from '../../render/geo.ts';
import { rng } from '../../math/random.ts';
import type { Lamp } from '../../render/flicker.ts';
import { M } from '../../content/world.ts';
import { INTERIOR_CEILINGS } from '../../content/interiors.ts';
import { SCHOOL_BUILD as S, SCHOOL_FLAG, SCHOOL_FURNITURE as F, SCHOOL_LAMP, SCHOOL_MATS as C } from '../../content/school.ts';
import { roofUnder, roofUnderY, wallToRoof } from './house-shell.ts';
import { almirah, calendar, firewood, wallClock, woodChair } from './interior/index.ts';
import { heightAt } from '../terrain.ts';
import { SCHOOL } from './town.ts';

const TAU = Math.PI * 2;
const plain = (h: number, rough = 0.6): Mat => ({ color: hex(h), roughness: rough, pattern: P.PLAIN });
const wood = (h: number): Mat => ({ color: hex(h), roughness: 0.6, pattern: P.WOOD });
const shade = (m: Mat, k: number): Mat => ({ ...m, color: mapV3(m.color, (v) => v * k) });

// ---------------------------------------------------------------- lettering

type Pt = [number, number];

/** Block capitals as polylines in a 0.7 x 1 cell, as a sign painter lays them out with a straight edge. */
const LATIN = {
  G: [[[0.7, 0.85], [0.55, 1], [0.15, 1], [0, 0.85], [0, 0.15], [0.15, 0], [0.55, 0], [0.7, 0.15], [0.7, 0.45], [0.4, 0.45]]],
  O: [[[0.15, 0], [0.55, 0], [0.7, 0.15], [0.7, 0.85], [0.55, 1], [0.15, 1], [0, 0.85], [0, 0.15], [0.15, 0]]],
  V: [[[0, 1], [0.35, 0], [0.7, 1]]],
  T: [[[0, 1], [0.7, 1]], [[0.35, 1], [0.35, 0]]],
  L: [[[0, 1], [0, 0], [0.65, 0]]],
  P: [[[0, 0], [0, 1], [0.55, 1], [0.7, 0.86], [0.7, 0.64], [0.55, 0.5], [0, 0.5]]],
  S: [[[0.7, 0.86], [0.55, 1], [0.15, 1], [0, 0.86], [0, 0.64], [0.15, 0.5], [0.55, 0.5], [0.7, 0.36], [0.7, 0.14], [0.55, 0], [0.15, 0], [0, 0.14]]],
  C: [[[0.7, 0.85], [0.55, 1], [0.15, 1], [0, 0.85], [0, 0.15], [0.15, 0], [0.55, 0], [0.7, 0.15]]],
  H: [[[0, 0], [0, 1]], [[0.7, 0], [0.7, 1]], [[0, 0.5], [0.7, 0.5]]],
  I: [[[0.1, 0], [0.1, 1]]],
  F: [[[0, 0], [0, 1], [0.65, 1]], [[0, 0.5], [0.5, 0.5]]],
  E: [[[0.65, 1], [0, 1], [0, 0], [0.65, 0]], [[0, 0.5], [0.5, 0.5]]],
  '.': [[[0.05, 0], [0.12, 0], [0.12, 0.1], [0.05, 0.1], [0.05, 0]]],
} satisfies Record<string, Pt[][]>;

const isLatin = (ch: string): ch is keyof typeof LATIN => Object.hasOwn(LATIN, ch);

const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n = 7): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;

    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });

/**
 * Malayalam's round hand reduced to a few of its recurring shapes, in a 0.8-wide cell on a 0.7
 * body: the closed bowl with its inner tail (va), the open bowl with a tail (ra), the double hump
 * (na), the looped bowl (ka), the cup (pa), the chandrakkala's little hook riding above.
 */
const MAL: Pt[][][] = [
  [arc(0.4, 0.35, 0.34, -Math.PI / 2, TAU - Math.PI / 2, 10), arc(0.4, 0.2, 0.13, -Math.PI / 2, Math.PI, 5)],
  [[...arc(0.4, 0.4, 0.3, Math.PI * 1.15, -Math.PI * 0.4, 9), [0.55, 0]]],
  [[[0, 0], ...arc(0.2, 0.4, 0.2, Math.PI, 0, 5), [0.4, 0.1], ...arc(0.6, 0.4, 0.2, Math.PI, 0, 5), ...arc(0.72, 0.1, 0.1, 0, -Math.PI, 4)]],
  [arc(0.3, 0.35, 0.26, 0, TAU, 9), [[0.56, 0.7], [0.56, 0.05], [0.7, 0.02]]],
  [[[0.05, 0.7], ...arc(0.35, 0.3, 0.3, Math.PI, TAU, 7), [0.65, 0.7]]],
];

const VIRAMA: Pt[] = arc(0.4, 0.95, 0.14, Math.PI * 1.1, Math.PI * 0.1, 4);

/** Painted strokes, each a flat quad `w` wide, on the plane z = `z` in the current frame. */
function strokes(b: Builder, mat: Mat, lines: Pt[][], x0: number, y0: number, size: number, w: number, z: number) {
  for (const line of lines) {
    for (let i = 0; i + 1 < line.length; i++) {
      const [ax, ay] = line[i]!;
      const [bx, by] = line[i + 1]!;
      const dx = bx - ax;
      const dy = by - ay;
      const l = Math.hypot(dx, dy) || 1;
      // A little past each end, so joints close up as the brush does
      const ex = (dx / l) * w * 0.4;
      const ey = (dy / l) * w * 0.4;
      const nx = (-dy / l) * w * 0.5;
      const ny = (dx / l) * w * 0.5;
      const A = (x: number, y: number): V3 => [x0 + x, y0 + y, z];
      const pax = ax * size - ex;
      const pay = ay * size - ey;
      const pbx = bx * size + ex;
      const pby = by * size + ey;
      b.quad(mat, A(pax - nx, pay - ny), A(pbx - nx, pby - ny), A(pbx + nx, pby + ny), A(pax + nx, pay + ny), [0, 0, 1]);
    }
  }
}

/** A word in block capitals, centred at x = 0, its foot at `y`. */
function latinWord(b: Builder, mat: Mat, text: string, y: number, size: number, z: number) {
  const adv = size * 0.95;
  let x = (-text.length * adv) / 2;

  for (const ch of text) {
    if (isLatin(ch)) strokes(b, mat, LATIN[ch], x, y, size, size * 0.13, z);
    x += ch === '.' ? adv * 0.45 : adv;
  }
}

/** A line of Malayalam-looking script, centred at x = 0: `n` glyphs from seeded dice, spaces between words. */
function malayalamLine(b: Builder, r: () => number, mat: Mat, n: number, y: number, size: number, z: number) {
  const adv = size * 0.85;
  const glyphs = Array.from({ length: n }, () => (r() < 0.16 ? -1 : Math.floor(r() * MAL.length)));
  let x = (-n * adv) / 2;

  for (const k of glyphs) {
    if (k >= 0) {
      strokes(b, mat, MAL[k]!, x, y, size, size * 0.1, z);

      if (r() < 0.22) strokes(b, mat, [VIRAMA], x, y, size, size * 0.08, z);
    }

    x += k < 0 ? adv * 0.6 : adv;
  }
}

// ---------------------------------------------------------------- the building

interface Opening { u0: number; u1: number; y0: number; y1: number }

/** The veranda pillars' x, end to end on even centres. */
const pillarX = (i: number) => -S.half + 0.3 + (i * (2 * S.half - 0.6)) / (S.pillars - 1);

/**
 * A plastered laterite wall along x at z = `z` (half thickness T/2) from u0 to u1, cream above
 * the brown band, with openings cut through: full-height piers between them, a sill wall under
 * a window, the lintel band over each, all up to `top`.
 */
function wallRun(b: Builder, z: number, u0: number, u1: number, top: number, holes: Opening[], alongZ = false) {
  const t = S.wall / 2;

  const piece = (a: number, c: number, y0: number, y1: number) => {
    if (c - a < 0.005 || y1 - y0 < 0.005) return;
    const mid = (a + c) / 2;
    const hw = (c - a) / 2;

    const put = (mat: Mat, ya: number, yb: number) => {
      if (yb - ya < 0.005) return;
      const cc: V3 = alongZ ? [z, (ya + yb) / 2, mid] : [mid, (ya + yb) / 2, z];
      const hh: V3 = alongZ ? [t, (yb - ya) / 2, hw] : [hw, (yb - ya) / 2, t];
      b.box(mat, cc, hh);
    };

    put(C.brown, y0, Math.min(y1, S.dado));
    put(C.cream, Math.max(y0, S.dado), y1);
  };

  const sorted = [...holes].sort((a, c) => a.u0 - c.u0);
  let u = u0;

  for (const h of sorted) {
    piece(u, h.u0, 0, top);
    piece(h.u0, h.u1, 0, h.y0);
    piece(h.u0, h.u1, h.y1, top);
    u = h.u1;
  }

  piece(u, u1, 0, top);
}

/** The building, in its own frame: the walled block centred at the origin, the veranda toward +z, the floor at y = 0. */
function building(b: Builder, r: () => number, lamps: Lamp[]) {
  const H = S.half;
  const D = S.depth;
  const T = S.wall;
  const VZ = D + S.veranda;
  const pz = VZ - 0.22;
  // The eaves: past the back wall and past the pillars by the overhang; hips as steep as the sides
  const zb = -D - S.overhang;
  const zf = pz + S.overhang;
  const eave: [number, number] = [H + S.overhang, (zf - zb) / 2];
  const cc: V3 = [0, 0, (zf + zb) / 2];
  const top: [number, number] = [H + S.overhang - eave[1] + 0.1, 0.1];
  const under = (x: number, z: number) => roofUnderY(cc, eave, top, S.eave, S.ridge, 0.06, x, z);
  const wallTop = 2.95;
  const ceil = INTERIOR_CEILINGS.tileRafters;
  const [dw, dh] = S.door;
  const [ww, wh, ws] = S.window;
  const pillarXs = Array.from({ length: S.pillars }, (_, i) => pillarX(i));

  // ---- the roof, its underside on the rafters seen from the rooms and the veranda, the walls carried up to it
  b.roof(M.tile, cc, eave, top, S.eave, S.ridge, { sag: 0.06, rows: 6 });
  roofUnder(b, ceil.underside, ceil.timber, cc, eave, top, S.eave, S.ridge, 0.06, 6, true);
  wallToRoof(b, C.cream, C.creamIn, H, D, wallTop, under);

  // ---- floors: cement in the rooms, red oxide on the veranda, a dark skirting strip at its edge
  b.open(() => {
    b.box(C.floor, [0, 0.01, 0], [H - T, 0.01, D - T]);
    b.box(C.veranda, [0, 0.01, (D + VZ + 0.1) / 2], [H + 0.3, 0.01, (VZ + 0.1 - D) / 2]);
  });

  // ---- rooms along x from the north (+x) end: the office, then classes I to IV
  const edges: number[] = [H];

  for (const w of S.rooms) edges.push(edges[edges.length - 1]! - w);
  const fronts: Opening[] = [];
  const rooms = S.rooms.map((_, i) => ({ i, x1: edges[i]!, x0: edges[i + 1]!, mid: (edges[i]! + edges[i + 1]!) / 2 }));

  for (const room of rooms) {
    const w = room.x1 - room.x0;
    // The door at the room's north end, the windows after it
    const dx = room.x1 - 0.55 - dw / 2;
    fronts.push({ u0: dx - dw / 2, u1: dx + dw / 2, y0: 0, y1: dh });
    const nWin = room.i === 0 ? 1 : 2;

    for (let k = 0; k < nWin; k++) {
      const wx = room.i === 0 ? room.x0 + 1.3 : room.x0 + 0.95 + k * (w - 2.85) / 1.4;
      fronts.push({ u0: wx - ww / 2, u1: wx + ww / 2, y0: ws, y1: ws + wh });
    }
  }

  // The outer walls: the front with its doors and windows, the back blind but for the office's
  // window and a high vent over each class, the two ends
  wallRun(b, D - T / 2, -H, H, wallTop, fronts);
  const backs: Opening[] = [{ u0: edges[1]! + 0.4, u1: edges[1]! + 0.4 + ww, y0: ws, y1: ws + wh }];

  for (const room of rooms.slice(1)) backs.push({ u0: room.x0 + 0.35, u1: room.x0 + 0.95, y0: 2.2, y1: 2.6 });
  wallRun(b, -D + T / 2, -H, H, wallTop, backs);

  for (const s of [-1, 1]) wallRun(b, s * (H - T / 2), -D + T, D - T, wallTop, [], true);
  // The office's wall, laterite to the roof; then wooden plank screens between the classes, 2.4 m,
  // stopping short of the front wall, as most of these schools were one long hall divided later
  wallRun(b, edges[1]!, -D + T, D - T, wallTop, [], true);
  const screen = shade(wood(0x6a4a30), 0.9);

  for (const x of edges.slice(2, -1)) {
    b.box(screen, [x, 1.2, -0.45], [0.025, 1.2, D - T - 0.45]);
    b.open(() => {
      for (let z = -D + T + 0.3; z < D - T - 1; z += 0.9) b.box(shade(screen, 0.8), [x, 1.2, z], [0.035, 1.2, 0.03]);
      b.box(shade(screen, 0.8), [x, 2.42, -0.45], [0.04, 0.03, D - T - 0.45]);
    });
  }

  // ---- weather on the walls the veranda doesn't shelter: grime run down from the back openings'
  // sills and the eave drip, darker where it is wettest (the plaster's own surface, darkened)
  b.open(() => {
    for (const o of backs) {
      const w = (o.u1 - o.u0) * (0.5 + r() * 0.4);
      const mx = (o.u0 + o.u1) / 2 + (r() - 0.5) * 0.2;
      const len = 0.5 + r() * (o.y0 - S.dado - 0.2);

      for (let k = 0; k < 2; k++) {
        const m: Mat = { ...C.cream, color: mapV3(C.cream.color, (v) => v * (0.78 - k * 0.12)) };
        const ww2 = w / 2 * (1 - k * 0.4);
        const zz = -D - 0.003 - k * 0.0015;
        b.quad(m, [mx - ww2, o.y0 - 0.01, zz], [mx + ww2, o.y0 - 0.01, zz], [mx + ww2 * 0.4, o.y0 - len * (1 - k * 0.3), zz], [mx - ww2 * 0.4, o.y0 - len * (1 - k * 0.3), zz], [0, 0, -1]);
      }
    }

    // The school's name painted on the front wall over the middle doors, black on a white band
    b.with({ at: [0, 0, D + 0.004], yaw: 0 }, () => {
      b.quad({ ...M.white, color: hex(0xdcd8cc) }, [-2.6, 3.12, 0], [2.6, 3.12, 0], [2.6, 3.62, 0], [-2.6, 3.62, 0], [0, 0, 1]);
      malayalamLine(b, rng(5), plain(0x1e1c1a, 0.6), 17, 3.38, 0.16, 0.0018);
      latinWord(b, plain(0x1e1c1a, 0.6), 'G.L.P.S.', 3.17, 0.12, 0.0018);
    });
  });

  // ---- doors, windows and the painted plates over the doors
  const bars = plain(0x3a3430, 0.5);
  const frame = shade(C.door, 1.1);

  for (const o of fronts) {
    const door = o.y0 === 0;
    const room = rooms.find((rm) => o.u0 > rm.x0 && o.u1 < rm.x1)!;
    const w = o.u1 - o.u0;
    const mx = (o.u0 + o.u1) / 2;
    b.open(() => {
      // The frame (kattila), proud of the wall on the veranda side
      b.box(frame, [o.u0 - 0.04, (o.y0 + o.y1) / 2, D - T / 2], [0.04, (o.y1 - o.y0) / 2 + 0.04, T / 2 + 0.01]);
      b.box(frame, [o.u1 + 0.04, (o.y0 + o.y1) / 2, D - T / 2], [0.04, (o.y1 - o.y0) / 2 + 0.04, T / 2 + 0.01]);
      b.box(frame, [mx, o.y1 + 0.04, D - T / 2], [w / 2 + 0.08, 0.04, T / 2 + 0.01]);
    });

    if (door) {
      const open = room.i === S.openRoom;

      // Two leaves 2.5 cm thick, ledged and panelled; shut ones locked with a hasp and padlock
      for (const s of [-1, 1]) {
        const hinge = s < 0 ? o.u0 : o.u1;
        const a = open ? -s * (1.35 + r() * 0.15) : 0;
        b.with({ at: [hinge, 0, D - T + 0.03], yaw: a }, () => {
          b.box(C.door, [-s * w / 4, dh / 2 + 0.01, 0], [w / 4 - 0.005, dh / 2 - 0.01, 0.0125]);
          b.open(() => {
            for (const y of [0.45, 1.05, 1.7]) b.box(shade(C.door, 0.85), [-s * w / 4, y, 0.016], [w / 4 - 0.05, 0.03, 0.004]);
          });
        });
      }

      if (!open) {
        b.open(() => {
          b.box(M.steel, [mx, 1.05, D - T + 0.06], [0.07, 0.012, 0.006]);
          b.box(shade(M.brass, 0.7), [mx + 0.02, 0.98, D - T + 0.075], [0.022, 0.03, 0.01]);
        });
      }

      // The class's number over its door, black on a white plate (OFFICE over the head teacher's)
      b.open(() => {
        const label = room.i === 0 ? 'OFFICE' : ['I', 'II', 'III', 'IV'][room.i - 1]!;
        const pw = room.i === 0 ? 0.62 : 0.32;
        b.with({ at: [mx, 0, D + 0.006], yaw: 0 }, () => {
          b.box(plain(0xd8d4c8, 0.6), [0, dh + 0.3, 0], [pw / 2, 0.1, 0.004]);
          latinWord(b, plain(0x1a1a1a, 0.6), label, dh + 0.24, 0.12, 0.006);
        });
      });
      continue;
    }

    // A window: iron bars set in the frame; the classes' unglazed, the office's with shutters shut behind them
    b.open(() => {
      for (let x = o.u0 + S.barGap / 2; x < o.u1; x += S.barGap) b.bar(bars, [x, o.y0, D - T / 2], [x, o.y1, D - T / 2], S.barR);
      b.bar(bars, [o.u0, o.y0 + wh / 2, D - T / 2], [o.u1, o.y0 + wh / 2, D - T / 2], 0.012);

      if (room.i === 0) {
        for (const s of [-1, 1]) b.box(C.door, [mx + s * w / 4, (o.y0 + o.y1) / 2, D - T + 0.02], [w / 4 - 0.005, wh / 2 - 0.01, 0.012]);
      } else if (room.i % 2 === 0 && o.u0 < room.x0 + 0.6) {
        // One class keeps its old shutters, folded back flat on the veranda wall
        for (const s of [-1, 1]) b.box(shade(C.door, 0.9), [s < 0 ? o.u0 - 0.1 - w / 4 : o.u1 + 0.1 + w / 4, (o.y0 + o.y1) / 2, D + 0.03], [w / 4 - 0.005, wh / 2 - 0.01, 0.012]);
      }
    });
  }

  // ---- the veranda: round pillars on square bases, the beam they carry, the steps down
  for (const x of pillarXs) {
    // Each pillar a hand-plastered round, none quite the same girth, its base chipped brown
    const pr = S.pillarR * (0.95 + r() * 0.1);
    b.box(C.brown, [x, 0.2, pz], [0.21, 0.2, 0.21]);
    b.tube(C.cream, [x, 0.4, pz], pr + 0.012, pr, 2.42, 10, { rings: 1 });
    b.open(() => b.box(C.brown, [x, 0.42, pz], [0.18, 0.02, 0.18]));
  }

  b.box(shade(C.cream, 0.95), [0, 2.9, pz], [H + 0.1, 0.08, 0.13]);
  // The bell: a length of old rail on a wire from the beam by the office, its iron striker hung on a nail
  b.open(() => {
    const bx = (pillarXs[7]! + pillarXs[8]!) / 2 + 0.6;
    b.bar(M.dark, [bx, 2.82, pz], [bx, 2.2, pz], 0.004);
    b.box(plain(0x3a302a, 0.5), [bx, 2.14, pz], [0.22, 0.05, 0.03]);
    b.bar(plain(0x3a302a, 0.5), [bx + 0.5, 1.6, D + 0.02], [bx + 0.5, 1.95, D + 0.02], 0.01);
  });

  // ---- the bulb: a batten holder on the front wall's top by class I's door, a 60 W bulb, cobwebbed
  const lx = rooms[1]!.x1 - 0.2;
  b.open(() => {
    b.box(plain(0x2a2a2a, 0.5), [lx, 2.75, D + 0.02], [0.04, 0.04, 0.02]);
    b.blob({ color: [0, 0, 0], roughness: 1, emission: [12, 7, 2.6], pattern: P.BULB }, [lx, 2.64, D + 0.07], [0.03, 0.04, 0.03], 6, 4);
    b.bar(M.dark, [lx + 0.04, 2.75, D + 0.01], [rooms[0]!.mid, 2.75, D + 0.01], 0.004);
  });
  lamps.push({ position: b.worldPoint([lx, 2.55, D + 0.5]), color: SCHOOL_LAMP.color, intensity: SCHOOL_LAMP.intensity, range: SCHOOL_LAMP.range, kind: 'bulb', seed: 0.33 });

  return { rooms, D, T, H, VZ };
}

// ---------------------------------------------------------------- what is on the walls

/** In a wall's frame: the wall face at z = 0, facing +z, x along it, y up from the floor. */
function onWall(b: Builder, at: V3, yaw: number, fn: () => void) {
  b.open(() => b.with({ at, yaw }, fn));
}

const PAPER = plain(0xd8d2c0, 0.8);
const INK = plain(0x24221e, 0.7);
const CHART_INKS = [0xb83a2a, 0x2a6a3a, 0x2a4a8a, 0xd0a030, 0x7a3a8a, 0xc86a2a].map((h) => plain(h, 0.7));

/** A chart on chart paper, taped up a little askew: rows of coloured pictures, each with its letter or word under it. */
function chart(b: Builder, r: () => number, x: number, y: number, w: number, h: number) {
  const tilt = (r() - 0.5) * 0.06;
  b.with({ at: [x, y, 0], yaw: 0 }, () => {
    const c = Math.cos(tilt);
    const s = Math.sin(tilt);

    const q = (mat: Mat, cx: number, cy: number, hw: number, hh: number, z: number) => {
      const p = (u: number, v: number): V3 => [cx + u * c - v * s, cy + u * s + v * c, z];
      b.quad(mat, p(-hw, -hh), p(hw, -hh), p(hw, hh), p(-hw, hh), [0, 0, 1]);
    };

    q(shade(PAPER, 0.85 + r() * 0.15), 0, 0, w / 2, h / 2, 0.004);
    // The title band across the top
    q(CHART_INKS[Math.floor(r() * CHART_INKS.length)]!, 0, h / 2 - 0.06, w / 2 - 0.03, 0.035, 0.006);
    const cols = 4;
    const rows = Math.max(2, Math.round((h - 0.15) / (w / cols)));
    const cw = (w - 0.06) / cols;
    const ch = (h - 0.16) / rows;

    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const cx = -w / 2 + 0.03 + cw * (i + 0.5);
        const cy = h / 2 - 0.12 - ch * (j + 0.5);
        q(CHART_INKS[Math.floor(r() * CHART_INKS.length)]!, cx, cy + ch * 0.12, cw * 0.3, ch * 0.26, 0.006);
        q(INK, cx, cy - ch * 0.3, cw * 0.18, ch * 0.06, 0.006);
      }
    }
  });
}

// India in outline, longitude and latitude in degrees, clockwise from Kashmir: coarse, as a wall map is at four metres
const INDIA: Pt[] = [
  [74.5, 36.8], [77, 35.6], [78.8, 34], [78.6, 32.4], [79.4, 30.8], [81, 30.1], [83.5, 28.6], [86, 27.9], [88.2, 27.6], [88.9, 26.6], [92, 26.9],
  [94.8, 28.9], [97.2, 28.2], [96.2, 26.5], [94.6, 24.6], [93.3, 23.2], [92.5, 22.3], [91.7, 23.9], [90.1, 22.4], [88.6, 21.7], [87.0, 21.1],
  [85.6, 19.8], [84.2, 18.4], [82.4, 16.8], [80.3, 15.5], [80.2, 13.3], [79.8, 11.2], [79.2, 9.6], [78.1, 8.4], [77.5, 8.1], [76.6, 8.9],
  [75.8, 11.2], [74.8, 12.9], [74.1, 14.9], [73.2, 17.4], [72.8, 19.2], [72.8, 20.8], [72.6, 21.8], [70.6, 20.8], [69, 22.4], [68.4, 23.6],
  [70.2, 24.8], [69.6, 27.2], [71.2, 28], [72.4, 29.9], [74.4, 31], [74, 33], [73.8, 34.6],
];

/** The map of India, a printed wall map on wooden rods: blue sea, the land in pale yellow, Sri Lanka below, the title on top. */
function indiaMap(b: Builder, x: number, y: number, size: number) {
  b.with({ at: [x, y, 0], yaw: 0 }, () => {
    const hw = size * 0.42;
    const hh = size * 0.5;
    b.quad(plain(0xd8d4c4, 0.8), [-hw, -hh, 0.004], [hw, -hh, 0.004], [hw, hh, 0.004], [-hw, hh, 0.004], [0, 0, 1]);
    b.quad(plain(0x6a8ab0, 0.8), [-hw + 0.02, -hh + 0.02, 0.006], [hw - 0.02, -hh + 0.02, 0.006], [hw - 0.02, hh - 0.1, 0.006], [-hw + 0.02, hh - 0.1, 0.006], [0, 0, 1]);
    const k = (size * 0.8) / 30;
    const at = ([lon, lat]: Pt, z = 0.008): V3 => [(lon - 82.5) * k, (lat - 22) * k - 0.04, z];
    const land = plain(0xd8c87a, 0.8);
    const mid: Pt = [79, 22];

    for (let i = 0; i < INDIA.length; i++) b.tri(land, at(mid), at(INDIA[i]!), at(INDIA[(i + 1) % INDIA.length]!), [0, 0, 1]);
    b.blob(land, at([80.7, 7.8]), [0.6 * k, 1.1 * k, 0.001], 6, 2);
    // A few states picked out in pink and green, as these maps colour them
    b.blob(plain(0xc88a8a, 0.8), at([76.3, 10.4], 0.0095), [0.5 * k, 1.6 * k, 0.001], 6, 2);
    b.blob(plain(0x8ab07a, 0.8), at([78, 23.5], 0.0095), [3 * k, 2 * k, 0.001], 6, 2);
    b.quad(INK, [-hw * 0.6, hh - 0.08, 0.008], [hw * 0.6, hh - 0.08, 0.008], [hw * 0.6, hh - 0.04, 0.008], [-hw * 0.6, hh - 0.04, 0.008], [0, 0, 1]);

    for (const s of [-1, 1]) b.box(wood(0x5a3a22), [0, s * hh, 0.012], [hw + 0.03, 0.012, 0.012]);
    b.bar(M.dark, [-hw * 0.6, hh, 0.01], [0, hh + 0.15, 0.002], 0.002);
    b.bar(M.dark, [hw * 0.6, hh, 0.01], [0, hh + 0.15, 0.002], 0.002);
  });
}

/**
 * Gandhi, the half-length photograph every Kerala classroom hung: framed and glazed, the sepia
 * print with the bald head, the round glasses, the white shawl, sometimes a dried garland.
 */
function gandhi(b: Builder, r: () => number, x: number, y: number) {
  b.with({ at: [x, y, 0], yaw: 0 }, () => {
    const fw = 0.24;
    const fh = 0.3;
    const fr = wood(0x3a2416);
    b.box(fr, [0, fh, 0.012], [fw + 0.03, 0.02, 0.012]);
    b.box(fr, [0, -fh, 0.012], [fw + 0.03, 0.02, 0.012]);

    for (const s of [-1, 1]) b.box(fr, [s * fw, 0, 0.012], [0.03, fh, 0.012]);
    b.quad(plain(0x6a6050, 0.4), [-fw, -fh, 0.008], [fw, -fh, 0.008], [fw, fh, 0.008], [-fw, fh, 0.008], [0, 0, 1]);
    const skin = plain(0x9a8068, 0.5);
    b.blob(skin, [0, 0.08, 0.012], [0.07, 0.09, 0.004], 8, 3);
    b.blob(plain(0xc8c4b8, 0.6), [0, -0.17, 0.012], [0.18, 0.13, 0.004], 8, 3);
    b.quad(plain(0x1e1a16, 0.5), [-0.05, 0.085, 0.017], [0.05, 0.085, 0.017], [0.05, 0.1, 0.017], [-0.05, 0.1, 0.017], [0, 0, 1]);

    if (r() < 0.5) {
      // The garland from the last Gandhi Jayanti, dried brown
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI * (0.05 + 0.9 * (i / 10));
        b.blob(plain(0x6a4a2a, 0.9), [Math.cos(a) * (fw + 0.02), fh - Math.sin(a) * fh * 1.3, 0.03], [0.022, 0.022, 0.022], 4, 2);
      }
    }

    b.bar(M.dark, [0, fh + 0.02, 0.01], [0, fh + 0.12, 0.002], 0.002);
  });
}

/** The blackboard painted on the wall in its wooden frame, the chalk ledge under it, the day's date and a sum still on it. */
function blackboard(b: Builder, r: () => number) {
  const [w, h, foot] = F.board;
  b.quad(C.board, [-w / 2, foot, 0.003], [w / 2, foot, 0.003], [w / 2, foot + h, 0.003], [-w / 2, foot + h, 0.003], [0, 0, 1]);
  const fr = wood(0x4a3020);

  for (const y of [foot, foot + h]) b.box(fr, [0, y, 0.015], [w / 2 + 0.04, 0.025, 0.015]);

  for (const s of [-1, 1]) b.box(fr, [(s * w) / 2, foot + h / 2, 0.015], [0.025, h / 2, 0.015]);
  b.box(fr, [0, foot - 0.03, 0.05], [w / 2, 0.012, 0.05]);
  b.box(C.chalk, [0.3 + r() * 0.5, foot - 0.012, 0.06], [0.03, 0.006, 0.006]);
  b.box(plain(0x5a4a3a, 0.9), [-0.6, foot - 0.005, 0.06], [0.07, 0.015, 0.03]);
  // The date in the top right corner, lines of the last lesson half wiped, a smudge of rubbing
  const smear = { ...C.board, color: mapV3(C.board.color, (v) => v * 1.35) };
  b.quad(smear, [-0.9, foot + 0.2, 0.005], [0.2, foot + 0.25, 0.005], [0.25, foot + 0.75, 0.005], [-0.95, foot + 0.7, 0.005], [0, 0, 1]);
  const lines = 2 + Math.floor(r() * 3);

  for (let i = 0; i < lines; i++) {
    const y = foot + h - 0.3 - i * 0.18;
    const x0 = -w / 2 + 0.15 + r() * 0.2;
    const len = 0.5 + r() * 1.1;
    b.quad(C.chalk, [x0, y, 0.007], [x0 + len, y + 0.01, 0.007], [x0 + len, y + 0.04, 0.007], [x0, y + 0.03, 0.007], [0, 0, 1]);
  }

  b.quad(C.chalk, [w / 2 - 0.5, foot + h - 0.12, 0.007], [w / 2 - 0.12, foot + h - 0.12, 0.007], [w / 2 - 0.12, foot + h - 0.08, 0.007], [w / 2 - 0.5, foot + h - 0.08, 0.007], [0, 0, 1]);
}

// ---------------------------------------------------------------- furniture

const DESK_WOODS = [0x6a4a2e, 0x5a3c24, 0x7a5434, 0x4e3420].map(wood);

/** A long bench for small children and the desk in front of it, the desk's top sloping a little to them, a shelf for slates and bags. */
function benchDesk(b: Builder, r: () => number, at: V3, yaw: number) {
  const w = DESK_WOODS[Math.floor(r() * DESK_WOODS.length)]!;
  const dark = shade(w, 0.8 - r() * 0.1);
  const { bench: bn, desk: dk } = F;
  b.with({ at, yaw: yaw + (r() - 0.5) * 0.05 }, () => {
    // The desk, toward -z
    const dz = -0.46;
    b.box(w, [0, dk.top, dz], [dk.len / 2, 0.018, dk.depth / 2]);
    b.box(dark, [0, dk.top - 0.12, dz - 0.02], [dk.len / 2 - 0.05, 0.01, dk.depth / 2 - 0.04]);

    for (const s of [-1, 1]) b.box(dark, [s * (dk.len / 2 - 0.05), dk.top / 2, dz], [0.02, dk.top / 2, dk.depth / 2 - 0.02]);
    b.box(dark, [0, dk.top - 0.2, dz - dk.depth / 2 + 0.01], [dk.len / 2 - 0.05, 0.16, 0.01]);
    // The bench, a plank on two boards and a stretcher
    b.box(w, [0, bn.seat, 0], [bn.len / 2, 0.016, bn.depth / 2]);

    for (const s of [-1, 1]) b.box(dark, [s * (bn.len / 2 - 0.12), bn.seat / 2, 0], [0.02, bn.seat / 2, bn.depth / 2 - 0.02]);
    b.box(dark, [0, bn.seat * 0.4, 0], [bn.len / 2 - 0.14, 0.025, 0.01]);

    // What the day left: a slate, a dropped pencil stub, a forgotten tiffin box now and then
    b.open(() => {
      if (r() < 0.3) b.box(plain(0x2e302e, 0.7), [(r() - 0.5) * 1.2, dk.top - 0.1, dz], [0.11, 0.008, 0.08]);

      if (r() < 0.12) b.tube(M.steel, [(r() - 0.5) * 1.2, dk.top - 0.11, dz], 0.06, 0.06, 0.06, 8, { cap: true });
    });
  });
}

/** The teacher's table and chair before the board: register, chalk box, duster, the cane laid across. */
function teacherTable(b: Builder, r: () => number, at: V3) {
  const w = wood(0x4e3220);
  b.with({ at, yaw: 0 }, () => {
    b.box(w, [0, 0.74, 0], [0.55, 0.02, 0.35]);

    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(shade(w, 0.85), [sx * 0.5, 0.36, sz * 0.3], [0.025, 0.36, 0.025]);
    b.box(shade(w, 0.85), [0, 0.65, 0.3], [0.48, 0.06, 0.01]);
    b.open(() => {
      b.box(plain(0x1e3a5a, 0.7), [-0.2, 0.77, 0.05], [0.16, 0.012, 0.11]);
      b.box(plain(0xd8d0b8, 0.8), [0.15, 0.775, -0.05], [0.05, 0.02, 0.04]);
      b.box(plain(0x4a3a2a, 0.9), [0.32, 0.775, 0.08], [0.06, 0.015, 0.03]);
      b.bar(plain(0x8a6a3a, 0.7), [-0.45, 0.77, -0.2], [0.35, 0.77, -0.28], 0.006);
    });
  });
  woodChair(b, r, [at[0], at[1], at[2] - 0.65], 0);
}

// ---------------------------------------------------------------- the compound

export function buildSchool(b: Builder) {
  const r = rng(907);
  const lamps: Lamp[] = [];
  const c = Math.cos(SCHOOL.yaw);
  const s = Math.sin(SCHOOL.yaw);
  // The ground at a point in the compound's frame (x along the wall, z toward the front)
  const g = (lx: number, lz: number) => heightAt(SCHOOL.x + lx * c + lz * s, SCHOOL.z - lx * s + lz * c);
  const HX = SCHOOL.hz;
  const HZ = SCHOOL.hx;
  const BZ = -HZ + 1.3 + S.depth;
  const VZ = S.depth + S.veranda;
  // The floor the plinth's height over the ground under the front half; the ground rises behind,
  // where the builders cut the slope back, so there it stands only a course or so clear
  let front = -Infinity;
  let back = -Infinity;
  let low = Infinity;

  for (let x = -S.half; x <= S.half; x += 1) {
    for (const z of [-S.depth, 0, VZ]) {
      const h = g(x, BZ + z);

      if (z < 0) back = Math.max(back, h);
      else front = Math.max(front, h);
      low = Math.min(low, h);
    }
  }

  const FL = Math.max(front + S.plinth, back + 0.25);
  const rooms: { x0: number; x1: number; mid: number; i: number }[] = [];

  b.with({ at: [SCHOOL.x, 0, SCHOOL.z], yaw: SCHOOL.yaw }, () => {
    // ---- the plinth, laterite blocks in their courses, one mass felt as a block
    const pz0 = -S.depth - 0.3;
    const pz1 = VZ + 0.12;
    const ph = FL - low + 0.3;
    b.open(() => b.box(M.laterite, [0, FL - ph / 2, BZ + (pz0 + pz1) / 2], [S.half + 0.32, ph / 2, (pz1 - pz0) / 2], 'y-'));
    b.block([0, FL - ph / 2 + 0.01, BZ + (pz0 + pz1) / 2], [S.half + 0.32, ph / 2, (pz1 - pz0) / 2]);
    // The coping course in red oxide along the veranda's edge
    b.open(() => b.box(shade(C.veranda, 0.85), [0, FL - 0.04, BZ + pz1 - 0.06], [S.half + 0.34, 0.05, 0.07]));

    // Steps down to the yard between the middle pillars and before the office, laterite, ~16 cm risers
    for (const sx of [(pillarX(4) + pillarX(5)) / 2, (pillarX(8) + pillarX(9)) / 2]) {
      const foot = g(sx, BZ + pz1 + 0.8);
      const n = Math.max(1, Math.round((FL - foot) / 0.16));
      const rise = (FL - foot) / n;

      // Each tread 30 cm, the stack stepping out from the plinth's face; worn hollow ones darker
      for (let i = 1; i <= n; i++) {
        const top = FL - i * rise;
        b.box(i % 2 ? M.laterite : M.lateriteDark, [sx, (top + foot - 0.1) / 2, BZ + pz1 + i * 0.15], [0.9, (top - foot + 0.1) / 2, i * 0.15]);
      }
    }

    b.with({ at: [0, FL, BZ], yaw: 0 }, () => {
      const bl = building(b, r, lamps);
      rooms.push(...bl.rooms);
      const { D, T } = bl;

      // ---- inside: each class with its board on the back wall, benches and desks facing it,
      // the teacher's table, the map and charts, Gandhi over the board
      for (const room of bl.rooms) {
        const backFace = -D + T;
        const rr = rng(911 + room.i * 13);

        if (room.i === 0) {
          // The office: the head teacher's table, chairs, the steel almirah of registers, clock, calendar, Gandhi and a notice board
          teacherTable(b, rr, [room.mid + 0.3, 0, -0.5]);
          woodChair(b, rr, [room.mid - 0.2, 0, 0.55], Math.PI);
          woodChair(b, rr, [room.mid + 0.6, 0, 0.6], Math.PI + 0.2);
          almirah(b, rr, [room.x1 - T - 0.3, 0, -0.6], -Math.PI / 2);
          almirah(b, rr, [room.x1 - T - 0.3, 0, 0.45], -Math.PI / 2);
          onWall(b, [room.mid, 0, backFace], 0, () => {
            gandhi(b, rr, -0.25, 2.05);
            b.box(plain(0x5a4a34, 0.8), [0.85, 1.55, 0.01], [0.45, 0.32, 0.01]);

            for (let i = 0; i < 5; i++) b.quad(PAPER, [0.5 + (i % 3) * 0.25, 1.3 + Math.floor(i / 3) * 0.3, 0.022], [0.67 + (i % 3) * 0.25, 1.3 + Math.floor(i / 3) * 0.3, 0.022], [0.67 + (i % 3) * 0.25, 1.53 + Math.floor(i / 3) * 0.3, 0.022], [0.5 + (i % 3) * 0.25, 1.53 + Math.floor(i / 3) * 0.3, 0.022], [0, 0, 1]);
          });
          wallClock(b, rr, [room.x0 + T / 2 + 0.002, 0, 0.3], Math.PI / 2);
          calendar(b, rr, [room.x0 + T / 2 + 0.002, 0, -1.2], Math.PI / 2);
          continue;
        }

        onWall(b, [room.mid, 0, backFace], 0, () => {
          blackboard(b, rr);
          gandhi(b, rr, 0, 2.45);
          chart(b, rr, -F.board[0] / 2 - 0.55, 1.5, 0.5, 0.7);
          chart(b, rr, F.board[0] / 2 + 0.55, 1.5, 0.5, 0.7);
        });
        // The map of India on one side, more charts on the other (the screen or the end wall)
        onWall(b, [room.x1 - (room.i === 1 ? T / 2 : 0.03), 0, -0.2], -Math.PI / 2, () => indiaMap(b, 0, 1.7, 1.0));
        onWall(b, [room.x0 + (room.i === 4 ? T : 0.03), 0, 0], Math.PI / 2, () => {
          chart(b, rr, -0.7, 1.5, 0.5, 0.7);

          if (rr() < 0.6) chart(b, rr, 0.1, 1.6, 0.6, 0.45);
        });
        teacherTable(b, rr, [room.mid + (rr() - 0.5) * 0.6, 0, backFace + 0.95]);

        // Benches and desks in rows, a middle aisle; small schools never fill every row
        for (let k = 0; k < F.rows; k++) {
          for (const side of [-1, 1]) {
            // The back row by the door is left out to clear the way in; the other back row often too
            if (k === F.rows - 1 && (side > 0 || rr() < 0.4)) continue;
            const x = room.mid + side * (F.bench.len / 2 + 0.35) + (rr() - 0.5) * 0.08;
            benchDesk(b, rr, [x, 0, backFace + 2.05 + k * F.rowStep], 0);
          }
        }

        // The class's own corner: a clay water pot on a stool or a broom against the wall
        b.open(() => {
          if (rr() < 0.5) b.lathe(plain(0x8a4a2a, 0.85), [room.x0 + 0.35, 0, D - T - 0.35], [[0, 0], [0.1, 0.02], [0.16, 0.12], [0.14, 0.24], [0.06, 0.3], [0.07, 0.34], [0, 0.34]], 10);
          else b.bar(plain(0x8a7a4a, 0.9), [room.x0 + 0.25, 0, D - T - 0.15], [room.x0 + 0.2, 0.9, D - T - 0.08], 0.03);
        });
      }

    });

    // ---- the compound wall: bare laterite blocks, a cement coping, the gate in the north wall
    const wallMat = (i: number) => (i % 3 === 0 ? M.lateriteDark : M.laterite);
    const gateZ = HZ - 5;

    const run = (ax: number, az: number, bx: number, bz: number, gap?: [number, number]) => {
      const len = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.round(len / 2.4));
      const along = Math.abs(bx - ax) > Math.abs(bz - az);

      for (let i = 0; i < n; i++) {
        const mx = ax + ((bx - ax) * (i + 0.5)) / n;
        const mz = az + ((bz - az) * (i + 0.5)) / n;

        if (gap && Math.abs(mz - gap[0]) < gap[1]) continue;
        const gg = g(mx, mz);
        const half = len / n / 2 + 0.02;
        b.box(wallMat(i), [mx, gg + 0.5, mz], [along ? half : 0.12, 0.65, along ? 0.12 : half]);
        b.box(M.concrete, [mx, gg + 1.17, mz], [along ? half + 0.02 : 0.16, 0.03, along ? 0.16 : half + 0.02]);
      }
    };

    run(-HX, -HZ, HX, -HZ);
    run(-HX, HZ, HX, HZ);
    run(-HX, -HZ, -HX, HZ);
    run(HX, -HZ, HX, HZ, [gateZ, 1.6]);

    // The gate: two laterite posts, the steel gate standing open
    for (const sz of [-1, 1]) {
      const z = gateZ + sz * 1.45;
      const gg = g(HX, z);
      b.box(M.laterite, [HX, gg + 0.75, z], [0.22, 0.9, 0.22]);
      b.box(M.concrete, [HX, gg + 1.68, z], [0.26, 0.04, 0.26]);
      b.with({ at: [HX, gg, z - sz * 0.22], yaw: sz * 1.9 }, () => {
        const len = 1.2;
        const gm = shade(M.steel, 0.6);
        b.open(() => {
          for (const y of [0.15, 1.05]) b.bar(gm, [0, y, 0], [0, y, -sz * len], 0.015);

          for (let i = 0; i <= 8; i++) b.bar(gm, [0, 0.1, (-sz * len * i) / 8], [0, 1.15, (-sz * len * i) / 8], 0.008);
        });
      });
    }

    // ---- the name board just inside the wall beside the gate, facing the path over it: blue tin on two pipes
    {
      const bx = HX - 0.7;
      const bz = gateZ - 3.4;
      const gg = g(bx, bz);
      b.with({ at: [bx, gg, bz], yaw: Math.PI / 2 }, () => {
        for (const sx of [-1, 1]) b.tube(shade(M.steel, 0.7), [sx * 1.1, 0, -0.02], 0.025, 0.025, 2.4, 6);
        b.box(C.signGround, [0, 1.95, 0], [1.3, 0.38, 0.01]);
        b.open(() => {
          b.box(C.signLetter, [0, 1.95, 0.011], [1.26, 0.34, 0.0005]);
          b.box(C.signGround, [0, 1.95, 0.0115], [1.23, 0.31, 0.0005]);
          malayalamLine(b, rng(4), C.signLetter, 13, 2.03, 0.17, 0.0128);
          latinWord(b, C.signLetter, 'GOVT. L.P. SCHOOL', 1.7, 0.11, 0.0128);

          // Rust bleeding from the bolt holes
          for (const sx of [-1, 1]) b.quad(plain(0x6a3a1e, 0.8), [sx * 1.1 - 0.02, 1.62, 0.0125], [sx * 1.1 + 0.02, 1.62, 0.0125], [sx * 1.1 + 0.015, 2.3, 0.0125], [sx * 1.1 - 0.015, 2.3, 0.0125], [0, 0, 1]);
        });
      });
    }

    // ---- the flagpole in the middle of the yard, before the building's centre: assembly faces it
    {
      const fz = (HZ + BZ + VZ) / 2 + 0.5;
      const gg = g(0, fz);
      let y = gg;

      for (const [i, half] of SCHOOL_FLAG.steps.entries()) {
        b.box(i === 0 ? M.white : shade(M.white, 0.95), [0, y + SCHOOL_FLAG.stepRise / 2 - (i === 0 ? 0.1 : 0), fz], [half, SCHOOL_FLAG.stepRise / 2 + (i === 0 ? 0.1 : 0), half]);
        y += SCHOOL_FLAG.stepRise;
      }

      b.tube(M.steel, [0, y, fz], SCHOOL_FLAG.r * 1.3, SCHOOL_FLAG.r, SCHOOL_FLAG.height, 8);
      b.open(() => {
        b.blob(M.steel, [0, y + SCHOOL_FLAG.height + 0.04, fz], [0.05, 0.05, 0.05], 6, 3);
        // The halyard down to its cleat, tied off
        b.bar(plain(0xc8c0a8, 0.9), [0.05, y + SCHOOL_FLAG.height, fz], [0.05, y + 1.1, fz], 0.003);
        b.box(M.steel, [0.05, y + 1.05, fz], [0.012, 0.04, 0.012]);
      });
    }

    // ---- the well at the yard's south-west corner, a steel mesh lid locked down for the children's safety
    {
      const wx = -HX + 2.4;
      const wz = HZ - 2.4;
      const gg = g(wx, wz);
      b.with({ at: [wx, gg, wz], yaw: 0 }, () => {
        b.tube(M.laterite, [0, -0.3, 0], 0.95, 0.95, 1.15, 16, { smooth: false });
        b.tube(M.dark, [0, -0.3, 0], 0.74, 0.74, 1.16, 16, { smooth: false });
        b.tube(M.concrete, [0, 0.85, 0], 0.98, 0.98, 0.06, 16, { cap: false });
        b.open(() => {
          for (let i = -6; i <= 6; i++) b.bar(shade(M.steel, 0.55), [i * 0.12, 0.92, -Math.sqrt(Math.max(0, 0.8 - (i * 0.12) ** 2))], [i * 0.12, 0.92, Math.sqrt(Math.max(0, 0.8 - (i * 0.12) ** 2))], 0.006);
          b.bar(shade(M.steel, 0.55), [-0.8, 0.93, 0], [0.8, 0.93, 0], 0.01);

          for (const sx of [-1, 1]) b.box(M.wood, [sx * 0.85, 1.55, 0], [0.05, 0.7, 0.05]);
          b.box(M.wood, [0, 2.22, 0], [0.95, 0.05, 0.05]);
          b.tube(shade(M.steel, 0.6), [0, 2.08, 0], 0.08, 0.08, 0.06, 8, { cap: true, bottom: true });
        });
      });
    }

    // ---- the noon-meal kitchen (the kanji pura) at the yard's south end: a tin lean-to on wooden
    // posts over laterite half walls, the hearth of two laterite blocks with the big aluminium
    // cauldron the rice gruel is cooked in for the whole school, firewood stacked by it
    {
      const kx = -HX + 2.3;
      const kz = 1.7;
      const kg0 = g(kx, kz);
      b.with({ at: [kx, kg0, kz], yaw: 0 }, () => {
        const hw = 1.6;
        const hd = 1.1;
        b.open(() => b.box({ ...M.concrete, color: hex(0x5a5650) }, [0, 0.03, 0], [hw, 0.06, hd]));

        // Half walls on the back (south) and the sides, the front open to the yard
        for (const [cx, cz, ex, ez] of [[-hw, 0, 0.1, hd], [hw, 0, 0.1, hd]] as const) b.box(M.laterite, [cx, 0.5, cz], [ex, 0.45, ez]);
        b.box(M.lateriteDark, [0, 0.5, -hd], [hw, 0.45, 0.1]);

        for (const [px, pz] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]] as const) b.box(M.wood, [px, (pz < 0 ? 1.95 : 2.3) / 2, pz], [0.05, (pz < 0 ? 1.95 : 2.3) / 2, 0.05]);
        // The tin sloping down to the back, sooted from below
        const ra: V3 = [-hw - 0.25, 2.32, hd + 0.3];
        const rb: V3 = [hw + 0.25, 2.32, hd + 0.3];
        const rc: V3 = [hw + 0.25, 1.92, -hd - 0.3];
        const rd: V3 = [-hw - 0.25, 1.92, -hd - 0.3];
        b.plane(M.tin, ra, rb, rc, rd, [0, 1, 0]);
        b.plane({ ...M.tin, color: hex(0x3a3430) }, ra, rb, rc, rd, [0, -1, 0]);
        // The hearth and the cauldron, ~0.65 m across, its lid on, the ladle across it
        b.open(() => {
          for (const sx of [-1, 1]) b.box(M.lateriteDark, [sx * 0.26, 0.17, -0.45], [0.08, 0.13, 0.22]);
          b.box(plain(0x2a2622, 0.95), [0, 0.06, -0.45], [0.2, 0.004, 0.2]);
          b.lathe(plain(0x9a9a96, 0.35), [0, 0.3, -0.45], [[0, 0], [0.22, 0.01], [0.31, 0.1], [0.33, 0.24], [0.32, 0.36], [0.34, 0.38], [0, 0.36]], 14);
          b.lathe(plain(0x8a8a86, 0.4), [0, 0.68, -0.45], [[0.33, 0], [0.2, 0.04], [0.03, 0.06], [0.03, 0.1], [0, 0.1]], 12);
          b.bar(plain(0x8a8a86, 0.4), [-0.45, 0.76, -0.4], [0.45, 0.76, -0.5], 0.01);
        });
        firewood(b, r, [0.95, 0, -0.6], 0.1);
        // A row of the children's steel plates drying upside down on the half wall
        b.open(() => {
          for (let i = 0; i < 6; i++) b.lathe(M.steel, [hw, 0.96 + i * 0.004, -0.7 + i * 0.26], [[0, 0.02], [0.11, 0.02], [0.13, 0]], 10);
        });
      });
    }

    // ---- crotons in a bed along the veranda, edged with bricks set on the slant
    b.open(() => {
      const ez = BZ + VZ + 1.1;

      for (let x = -S.half + 1; x < S.half - 3.2; x += 0.3) {
        if (Math.abs(x) < 1.6) continue;
        b.with({ at: [x, g(x, ez), ez], yaw: 0.6 }, () => b.box(shade(M.laterite, 0.8 + r() * 0.2), [0, 0.06, 0], [0.11, 0.1, 0.04], 'y-'));
      }

      for (let x = -S.half + 1.6; x < S.half - 3.6; x += 1.6 + r() * 0.8) {
        if (Math.abs(x) < 1.6) continue;
        const z = ez - 0.45;
        const leaf: Mat = { color: r() < 0.5 ? hex(0x6a5a1e) : hex(0x5a2a1a), roughness: 0.8, pattern: P.PLAIN };
        b.blob(leaf, [x, g(x, z) + 0.35, z], [0.3, 0.35, 0.25], 6, 4, 0.4);
      }
    });
  });

  // The rooms as boxes in the world, to keep the moon's sky light out (village.ts `indoors`)
  const indoors = [+(SCHOOL.x + BZ * s).toFixed(2), +(SCHOOL.z + BZ * c).toFixed(2), S.half, S.depth, +SCHOOL.yaw.toFixed(4), +FL.toFixed(2), +(FL + 4.2).toFixed(2)];

  return { lamps, floor: FL, rooms, indoors };
}
