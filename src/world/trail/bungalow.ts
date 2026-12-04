// The forest bungalow at the end of the path: an old Forest Department inspection bungalow from
// the British years, the kind still kept up in the Ghats. Limewashed walls on a high laterite
// plinth, a deep veranda on square pillars across the front, a hipped roof of Mangalore tiles,
// tall windows with green shutters. Someone's here: the hurricane lantern is lit on the veranda,
// two windows glow, and a lantern on a pole at the edge of the clearing shows the way in from the dark.
// Inside it is a real rest house one walks into through the open front door (house-shell.ts and
// BUNGALOW_INTERIOR in src/content/interiors.ts): the front room with its writing table and the
// hurricane lamp lit on it, the bedroom with a cot under a mosquito net, a bath, a dining room.
// Round it the compound (compound() below): the cook's outhouse kitchen and the well behind, the
// old jeep in the yard, the washing line, a barbed-wire fence with a bamboo gate, the elephant trench.

import { lampColor } from '../../content/night.ts';
import { Builder, hex, P, rng, type Mat, type V3 } from '../../render/geo.ts';
import { slipperPairs } from '../town/clutter.ts';
import type { Lamp } from '../../render/flicker.ts';
import { M } from '../../content/world.ts';
import { BUNGALOW_INTERIOR, INTERIOR_CEILINGS } from '../../content/interiors.ts';
import { houseShell, roofUnder } from '../town/house-shell.ts';
import { placeProp } from '../town/interior-props.ts';
import { heightAt } from '../terrain.ts';
import { CLEARING, TRAIL_LENGTH, trailAt } from './trail.ts';

import placement from '../../content/bungalow-placement.json';

const LIME: Mat = { color: hex(0xe6e0d0), roughness: 0.9, pattern: P.PLASTER };
const SHUTTER: Mat = { color: hex(0x2f5a3a), roughness: 0.65, pattern: P.PAINT };
const FRAME: Mat = { color: hex(0x3a2418), roughness: 0.6, pattern: P.WOOD };
const FLOOR: Mat = { color: hex(0x7a2a1c), roughness: 0.45, pattern: P.PAINT };
const IRON: Mat = { color: hex(0x1c1a18), roughness: 0.5, metallic: 0.6, pattern: P.STEEL };

const LANTERN: Mat = { color: [0, 0, 0], roughness: 1, emission: [2.2, 1.25, 0.5], pattern: P.BULB };
const PAPER: Mat = { color: hex(0xd8d0b8), roughness: 0.9, pattern: P.PLAIN };
const DARK: Mat = { color: hex(0x0a0908), roughness: 1, pattern: P.PLAIN };

/** Where the bungalow stands and which way it faces: back down the path. */
export function placeBungalow(settings = placement) {
  const { x, z, heading } = CLEARING;
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  const bx = x + c * settings.right + s * settings.forward;
  const bz = z - s * settings.right + c * settings.forward;

  return { x: bx, z: bz, yaw: heading + settings.turn * Math.PI / 180, floor: heightAt(bx, bz) + 0.95 };
}

/** @bakeWorldValue */
export const BUNGALOW = placeBungalow();

/** The little table between the cane chairs, with the cook's note on it: in the bungalow's frame. */
const TABLE: [number, number] = [-3.9, 4.5 + 1.95];

export function noteAt({ x, z, yaw } = BUNGALOW) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);

  return { x: x + TABLE[0] * c + TABLE[1] * s, z: z - TABLE[0] * s + TABLE[1] * c };
}

/** @bakeWorldValue */
export const NOTE_AT = noteAt();

export function buildBungalow(b: Builder, building = BUNGALOW) {
  const lamps: Lamp[] = [];
  const { x, z, yaw, floor } = building;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  /** A point in the bungalow's frame (front toward +z), in the world. */
  const world = (lx: number, ly: number, lz: number): V3 => [x + lx * c + lz * s, floor + ly, z - lx * s + lz * c];
  const W = 6.5;
  const D = 4.5;
  const V = 2.6;
  const H = 3.6;
  // The ground under it sloping away: the plinth reaches down to the lowest corner
  let low = Infinity;

  for (const lx of [-W - 0.4, 0, W + 0.4]) {
    for (const lz of [-D - 0.4, 0, D + V + 0.4]) {
      const [wx, , wz] = world(lx, 0, lz);
      low = Math.min(low, heightAt(wx, wz));
    }
  }

  const depth = floor - low + 0.3;

  b.with({ at: [x, floor, z], yaw }, () => {
    // ---- the plinth, a granite coping round its top, steps up to the veranda
    // Plinth, coping and veranda floor are felt as one block, up to the coping's top (the
    // veranda floor sits 1.5 cm proud of it)
    b.open(() => {
      b.box(M.laterite, [0, -depth / 2, V / 2], [W + 0.4, depth / 2, D + V / 2 + 0.4], 'y-');
      b.box(M.granite, [0, 0.03, V / 2], [W + 0.5, 0.04, D + V / 2 + 0.5]);
      b.box(FLOOR, [0, 0.075, D + V / 2], [W + 0.3, 0.01, V / 2 + 0.3]);
    });
    b.block([0, (0.07 - depth) / 2, V / 2], [W + 0.4, (depth + 0.07) / 2, D + V / 2 + 0.4]);
    const out = world(0, 0, D + V + 1.4);
    const drop = floor - heightAt(out[0], out[2]);
    const n = Math.max(1, Math.round(drop / 0.18));

    for (let i = 0; i < n; i++) {
      const top = -((i + 1) * drop) / (n + 1);
      const bottom = -drop - 0.25;
      b.box(M.granite, [0, (top + bottom) / 2, D + V + 0.6 + i * 0.32], [1.3, (top - bottom) / 2, 0.16]);
    }

    // ---- the walls, limewashed, a dark skirting at the foot. Laterite blocks laid 45 cm thick
    // (one block's length, as PWD bungalows of the 1900s were built), the outer face on the line
    // ±W/±D + 15 cm and the extra thickness taken inside, so the windows sit in deep reveals
    const T = 0.225;
    const IN = 0.075;

    const wall = (ax: number, az: number, bx: number, bz: number, gaps: [number, number, number][]) => {
      // gaps: [centre along, half width, sill height]: windows and doors cut as wall pieces round them
      const len = Math.hypot(bx - ax, bz - az);
      const along = (t: number): [number, number] => [ax + ((bx - ax) * t) / len, az + ((bz - az) * t) / len];
      const alongX = Math.abs(bx - ax) > Math.abs(bz - az);

      const piece = (t0: number, t1: number, y0: number, y1: number) => {
        if (t1 - t0 < 0.02 || y1 - y0 < 0.02) return;
        const [ax0, az0] = along((t0 + t1) / 2);
        const cx = alongX ? ax0 : ax0 - Math.sign(ax0) * IN;
        const cz = alongX ? az0 - Math.sign(az0) * IN : az0;
        const h = (t1 - t0) / 2;
        b.box(LIME, [cx, (y0 + y1) / 2, cz], alongX ? [h, (y1 - y0) / 2, T] : [T, (y1 - y0) / 2, h]);
      };

      let t = 0;

      for (const [g, hw, sill] of [...gaps].sort((p, q) => p[0] - q[0])) {
        piece(t, g - hw, 0.08, H);
        piece(g - hw, g + hw, 0.08, sill);
        piece(g - hw, g + hw, sill === 0.08 ? 2.4 : 2.5, H);
        t = g + hw;
      }

      piece(t, len, 0.08, H);
      const [mx, mz] = along(len / 2);
      // The skirting only on the outside face, standing 1.5 cm proud of the limewash
      const sk = 0.0075;
      b.box(M.lateriteDark, alongX ? [mx, 0.2, mz + Math.sign(mz) * (0.15 + sk)] : [mx + Math.sign(mx) * (0.15 + sk), 0.2, mz], alongX ? [len / 2 + 0.16, 0.12, sk] : [sk, 0.12, len / 2 + 0.16]);
    };

    // The four corners, where the walls' thicknesses meet
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(LIME, [sx * (W - IN), (0.08 + H) / 2, sz * (D - IN)], [T, (H - 0.08) / 2, T]);

    const front: [number, number, number][] = [[W - 3.2, 0.55, 0.9], [W, 0.6, 0.08], [W + 3.2, 0.55, 0.9]];
    wall(-W, D, W, D, front);
    wall(-W, -D, W, -D, [[W - 3, 0.55, 0.9], [W + 3, 0.55, 0.9]]);
    wall(-W, -D, -W, D, [[D - 1.6, 0.55, 0.9], [D + 1.6, 0.55, 0.9]]);
    wall(W, -D, W, D, [[D - 1.6, 0.55, 0.9], [D + 1.6, 0.55, 0.9]]);
    // Damp rising out of the laterite into the limewash on the back and sides, out from the
    // veranda: a grey-green band over the skirting, its top ragged, higher at the back corner
    // where the kitchen water is thrown out
    {
      const dr = rng(86);
      const damp: Mat = { ...LIME, color: [LIME.color[0] * 0.62, LIME.color[1] * 0.64, LIME.color[2] * 0.55] };
      const runs: [number, number, number, number][] = [[-W, W, -D, 0], [-D, D, -W, 1], [-D, D, W, 1]];
      b.open(() => {
        for (const [u0, u1, at, alongZ] of runs) {
          const o = Math.sign(at) * 0.152;

          for (let u = u0; u < u1 - 0.05; ) {
            const len = 0.25 + dr() * 0.5;
            const lenC = Math.min(len, u1 - u);
            const corner = Math.min(Math.abs(u - u0), Math.abs(u1 - u));
            const top = 0.42 + dr() * 0.22 + (corner < 1.2 ? 0.2 * (1 - corner / 1.2) : 0) + (at < 0 && !alongZ ? 0.12 : 0);
            const y0 = 0.32;
            const c = u + lenC / 2;
            b.box(damp, alongZ ? [at + o, (y0 + top) / 2, c] : [c, (y0 + top) / 2, at + o], alongZ ? [0.001, (top - y0) / 2, lenC / 2] : [lenC / 2, (top - y0) / 2, 0.001]);
            u += lenC;
          }
        }
      });
    }

    // ---- inside: the rooms, their partitions and doorways (the outer walls are the thick ones
    // above), and the furniture set by hand
    {
      const I = BUNGALOW_INTERIOR;
      const ir = rng(87);
      houseShell(b, ir, { kind: 'old', faith: 'hindu', lit: true, w: I.w, d: I.d, y0: I.floorY, top: I.ceiling, outer: LIME, leaf: SHUTTER, windows: [], fanY: I.ceiling, rooms: I.rooms, doors: I.doors, skip: ['front', 'back', 'left', 'right'], frontDressed: true, bare: true });
      b.with({ at: [0, I.floorY, 0], yaw: 0 }, () => {
        for (const q of I.props) {
          const lamp = placeProp(b, ir, q.prop, q.at, q.yaw, q.opts ?? {});

          if (lamp) lamps.push(lamp);
        }

        // The hurricane lantern on the writing table, lit: a tin fount, the glass globe, its
        // guard wires, the vented cap and the bail folded down
        const [hx, hy, hz] = I.lantern.at;
        b.lathe(IRON, [hx, hy, hz], [[0, 0], [0.075, 0], [0.08, 0.02], [0.065, 0.05], [0.04, 0.065], [0, 0.065]], 10);
        b.blob(LANTERN, [hx, hy + 0.15, hz], [0.055, 0.085, 0.055], 8, 5);

        for (const u of [-1, 1]) b.bar(IRON, [hx + u * 0.065, hy + 0.06, hz], [hx + u * 0.065, hy + 0.25, hz], 0.003);
        b.lathe(IRON, [hx, hy + 0.24, hz], [[0.06, 0], [0.045, 0.04], [0.015, 0.06], [0, 0.065]], 10);
        b.bar(IRON, [hx - 0.07, hy + 0.2, hz], [hx + 0.07, hy + 0.21, hz + 0.06], 0.0025);
        const l = I.lantern.light;
        lamps.push({ position: world(hx, I.floorY + hy + 0.18, hz), color: [l.color[0], l.color[1], l.color[2]], intensity: l.intensity, range: l.range, kind: l.kind, seed: 0.31 });

        // The range map in a teak frame: the forest blocks hand-coloured in greens, the river
        // blue, the reserve boundary in red
        const { at: m, w: mw, h: mh } = I.map;
        const ink = (h: number): Mat => ({ color: hex(h), roughness: 0.9, pattern: P.PLAIN });
        b.open(() => {
          b.box(FRAME, [m[0], m[1], m[2] + 0.012], [mw / 2 + 0.03, mh / 2 + 0.03, 0.012]);
          b.box(PAPER, [m[0], m[1], m[2] + 0.026], [mw / 2, mh / 2, 0.002]);
          const mr = rng(88);

          for (let k = 0; k < 7; k++) {
            const bw = 0.08 + mr() * 0.16;
            const bh = 0.06 + mr() * 0.12;
            b.box(ink(mr() < 0.5 ? 0x7a9a5a : 0x5a7a4a), [m[0] + (mr() - 0.5) * (mw - bw * 2), m[1] + (mr() - 0.5) * (mh - bh * 2), m[2] + 0.029], [bw, bh, 0.0008]);
          }

          for (let k = 0; k < 5; k++) b.box(ink(0x4a6a8a), [m[0] - mw * 0.4 + k * mw * 0.2, m[1] - mh * 0.2 + Math.sin(k * 1.3) * 0.08, m[2] + 0.0305], [mw * 0.11, 0.008, 0.0006]);
          b.box(ink(0x8a2a1a), [m[0], m[1] + mh * 0.4, m[2] + 0.031], [mw * 0.44, 0.004, 0.0005]);
        });

        // The bath's cement tank, its water dark and still
        const { at: ta, half: th } = I.tank;
        b.box(M.concrete, ta, th);
        b.box({ color: hex(0x141818), roughness: 0.3, pattern: P.PLAIN }, [ta[0], ta[1] + th[1] + 0.001 - 0.06, ta[2]], [th[0] - 0.05, 0.001, th[2] - 0.05]);
      });

      // The plank ceiling's cover strips, under the boarded ceiling on its joists
      b.open(() => {
        for (let x = -W + 0.6; x < W - 0.4; x += 0.9) b.box(FRAME, [x, I.ceiling - 0.012, 0], [0.035, 0.012, D - 0.32]);
      });
    }

    // ---- windows: frames, bars, panes lit or dark, shutters folded back. The frame and bars are
    // set 15 cm back from the outer face, so each window sits in a reveal; a granite sill
    // projects at its foot to throw the rain off the wall
    const windowAt = (wx: number, wz: number, facing: 'z' | 'x', sign: number, lit: boolean) => {
      const along = facing === 'z';
      const half = 0.55;
      const off = 0.17 * sign;
      const at = (u: number, y: number, o = 0): V3 => (along ? [wx + u, y, wz + off + o * sign] : [wx + off + o * sign, y, wz + u]);
      const size = (u: number, y: number, o: number): V3 => (along ? [u, y, o] : [o, y, u]);
      const R = -0.17;
      b.box(M.granite, at(0, 0.88, -0.1), size(half + 0.1, 0.03, 0.13));

      // A lit room behind is seen through the open casement; the others are shut, the glass black
      if (!lit) b.box(M.black, at(0, 1.7, R - 0.05), size(half - 0.04, 0.78, 0.01));
      b.box(FRAME, at(0, 0.95, R + 0.02), size(half, 0.04, 0.06));
      b.box(FRAME, at(0, 2.45, R + 0.02), size(half, 0.05, 0.06));

      for (const u of [-half + 0.04, half - 0.04]) b.box(FRAME, at(u, 1.7, R + 0.02), size(0.04, 0.8, 0.06));

      for (let k = -2; k <= 2; k++) b.bar(IRON, at(k * 0.2, 0.97, R + 0.06), at(k * 0.2, 2.43, R + 0.06), 0.008 * Math.SQRT2);
      b.box(FRAME, at(0, 1.95, R + 0.06), size(half - 0.04, 0.02, 0.03));

      // The shutters, folded back flat against the wall either side: louvred, as PWD bungalows
      // have them, a stile each side, rails top, middle and foot, slats tilted between
      for (const u of [-1, 1]) {
        const cu = u * (half + 0.33);

        for (const e of [-1, 1]) b.box(SHUTTER, at(cu + e * 0.245, 1.7, 0.045), size(0.025, 0.8, 0.022));

        for (const y of [0.93, 1.7, 2.47]) b.box(SHUTTER, at(cu, y, 0.045), size(0.22, 0.035, 0.022));

        for (const [y0, y1] of [[0.97, 1.66], [1.74, 2.43]]) {
          for (let y = y0 + 0.03; y < y1; y += 0.055) {
            b.box(SHUTTER, at(cu, y, 0.05), size(0.22, 0.022, 0.006));
            b.box(DARK, at(cu, y - 0.024, 0.032), size(0.22, 0.006, 0.004));
          }
        }

        // Hinges on the window side, and the hook that holds it back
        for (const y of [1.0, 2.4]) b.box(IRON, at(cu - u * 0.27, y, 0.05), size(0.04, 0.015, 0.004));
      }
    };

    windowAt(-3.2, D, 'z', 1, true);
    windowAt(3.2, D, 'z', 1, false);
    windowAt(-3, -D, 'z', -1, false);
    windowAt(3, -D, 'z', -1, false);
    windowAt(-W, -1.6, 'x', -1, true);
    windowAt(-W, 1.6, 'x', -1, false);
    windowAt(W, -1.6, 'x', 1, false);
    windowAt(W, 1.6, 'x', 1, false);
    // The front door, double leaves, both swung in flat against the deep reveals
    b.box(FRAME, [0, 2.4, D + 0.02], [0.68, 0.06, 0.08]);

    for (const u of [-0.64, 0.64]) b.box(FRAME, [u, 1.2, D + 0.02], [0.05, 1.15, 0.08]);

    // Each leaf panelled: stiles and rails proud of four sunk panels, a brass handle
    const leaf = (handle: number) => () => {
      b.box(SHUTTER, [-0.3, 1.2, 0], [0.3, 1.1, 0.02]);

      for (const e of [-0.27, 0.27]) b.box(SHUTTER, [-0.3 + e, 1.2, 0.022], [0.035, 1.1, 0.012]);

      for (const y of [0.14, 1.05, 1.5, 2.26]) b.box(SHUTTER, [-0.3, y, 0.022], [0.24, 0.045, 0.012]);

      for (const [y, hh] of [[0.6, 0.41], [1.88, 0.33]]) b.box(FRAME, [-0.3, y, 0.026], [0.17, hh - 0.02, 0.004]);
      b.box(M.brass, [handle, 1.1, 0.04], [0.012, 0.06, 0.012]);
    };

    for (const u of [-1, 1]) b.with({ at: [u * 0.57, 0, D - 0.02], yaw: -Math.PI / 2 }, leaf(-0.55));

    // ---- the veranda: square pillars on bases, a half wall, a wooden beam
    const front0 = D + V;
    // The pillars' tops: the veranda roof runs out from under the main eaves at ~17 degrees (a
    // lean-to of Mangalore tiles wants 15-20), so its eave comes down to 2.95 m
    const PT = 2.95;

    for (let i = 0; i <= 6; i++) {
      const px = -W + (i / 6) * 2 * W;

      if (Math.abs(px) < 0.6) continue;
      b.box(LIME, [px, (0.08 + PT) / 2, front0 - 0.2], [0.18, (PT - 0.08) / 2, 0.18]);
      b.box(LIME, [px, 0.08 + 0.12, front0 - 0.2], [0.24, 0.12, 0.24]);
      b.box(LIME, [px, PT - 0.02, front0 - 0.2], [0.24, 0.06, 0.24]);
    }

    for (const side of [-1, 1]) b.box(LIME, [side * (W / 2 + 0.8), 0.45, front0 - 0.2], [W / 2 - 1.1, 0.38, 0.12]);

    for (const side of [-1, 1]) b.box(LIME, [side * W, 0.45, D + V / 2], [0.12, 0.38, V / 2 - 0.3]);
    b.box(FRAME, [0, PT + 0.12, front0 - 0.2], [W + 0.2, 0.08, 0.12]);
    // The veranda's own roof, lower, sloping out from under the main eaves
    b.roof(M.tile, [0, 0, D + 0.2], [W + 0.7, V + 0.5], [W + 0.4, 0.15], PT, 3.85, { sides: [0, 1, 3], sag: 0.06 });
    b.box(FRAME, [0, PT + 0.17, D + V / 2 - 0.05], [W + 0.2, 0.02, V / 2 + 0.05]);

    // ---- the main roof: hipped, steep, tiled, a chimney at the back for the dining room's
    // fireplace (Ghats nights are cold in December); the cooking is done in the outhouse
    b.roof(M.tile, [0, 0, 0], [W + 0.9, D + 0.9], [W - 3.0, 0.15], H - 0.1, H + 3.0, { sag: 0.1, rows: 8 });
    b.box(FRAME, [0, H - 0.05, 0], [W + 0.05, 0.1, D + 0.05]);
    // Under the eaves, the tiles from below on their rafters
    roofUnder(b, INTERIOR_CEILINGS.tileRafters.underside, INTERIOR_CEILINGS.tileRafters.timber, [0, 0, 0], [W + 0.9, D + 0.9], [W - 3.0, 0.15], H - 0.1, H + 3.0, 0.1, 8);
    b.box(LIME, [W - 2.2, H + 2.0, -D + 1.6], [0.32, 1.4, 0.32]);
    b.box(M.lateriteDark, [W - 2.2, H + 3.45, -D + 1.6], [0.38, 0.06, 0.38]);

    // ---- on the veranda: the lantern on its hook, two cane chairs, a bench, a nameboard
    b.box(IRON, [-1.4, 2.97, front0 - 0.5], [0.006, 0.15, 0.006]);
    b.lathe(IRON, [-1.4, 2.62, front0 - 0.5], [[0.09, 0], [0.1, 0.02], [0.07, 0.04], [0.05, 0.06]], 10);
    b.lathe(IRON, [-1.4, 2.98, front0 - 0.5], [[0.08, 0], [0.06, 0.05], [0.02, 0.08], [0, 0.09]], 10);
    b.blob(LANTERN, [-1.4, 2.8, front0 - 0.5], [0.07, 0.11, 0.07], 8, 5);

    for (const u of [-1, 1]) b.box(IRON, [-1.4 + u * 0.07, 2.8, front0 - 0.5], [0.006, 0.17, 0.006]);
    lamps.push({ position: world(-1.4, 2.7, front0 - 0.7), color: lampColor.lantern, intensity: 3.2, range: 13, kind: 'oil', seed: 0.27 });
    b.prop('monobloc', [-3.4, 0.09, D + 1.2], 0.3, 1, [0.55, 0.36, 0.18]);
    b.prop('monobloc', [-4.4, 0.09, D + 1.0], -0.2, 1, [0.55, 0.36, 0.18]);
    b.prop('bench', [3.6, 0.09, D + 0.55], 0, 1);
    // A low teak table between the chairs: a steel flask, a tumbler, and a note under a stone
    {
      const [tx, tz] = TABLE;
      b.box(FRAME, [tx, 0.5, tz], [0.32, 0.02, 0.24]);

      for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(FRAME, [tx + u * 0.27, 0.29, tz + v * 0.19], [0.02, 0.2, 0.02]);
      b.tube(M.steel, [tx + 0.16, 0.52, tz - 0.06], 0.045, 0.045, 0.24, 10, { lean: () => [0, 0], cap: true });
      b.tube(M.steel, [tx + 0.06, 0.52, tz + 0.08], 0.03, 0.036, 0.09, 10, { lean: () => [0, 0], cap: true });
      b.box(PAPER, [tx - 0.12, 0.523, tz], [0.1, 0.002, 0.07]);
      b.blob(M.granite, [tx - 0.1, 0.54, tz + 0.02], [0.035, 0.02, 0.03], 6, 4);
    }

    b.box(FRAME, [2.2, 2.6, D + 0.16], [0.42, 0.42, 0.02]);
    b.board([2.2, 2.6, D + 0.19], [0, 0, 1], 0.78, 0.78, 10);
    // The cook's rubber slippers left at the door
    slipperPairs(b, rng(83), [0.9, 0.085, D + 0.15], 0, 1);
    // Firewood split and stacked on the plinth against the back wall, under the eave, for the
    // kitchen: billets 45-60 cm, ends out, a dry stack ~0.8 m high
    {
      const fr = rng(84);
      b.block([W - 3.5, 0.45, -D - 0.2], [1.0, 0.37, 0.18]);
      b.open(() => {
        for (let row = 0; row < 7; row++) {
          for (let k = 0; k < 18; k++) {
            const lx = W - 4.45 + k * 0.105 + (row % 2) * 0.05 + (fr() - 0.5) * 0.02;
            const half = 0.04 + fr() * 0.015;
            b.with({ at: [lx, 0.12 + row * 0.1, -D - 0.21 + (fr() - 0.5) * 0.04], yaw: (fr() - 0.5) * 0.1 }, () => b.box(M.wood, [0, 0, 0], [half, 0.045, 0.22 + fr() * 0.06]));
          }
        }
      });
    }
  });

  // ---- the lantern pole at the edge of the clearing, where the path comes out of the trees
  {
    const px = CLEARING.x + Math.cos(CLEARING.heading) * 1.6;
    const pz = CLEARING.z - Math.sin(CLEARING.heading) * 1.6;
    const g = heightAt(px, pz);
    // Not a lamp post (no line comes up here): a peeled jungle-wood pole the watcher set up, a
    // short arm nailed across its top and his second hurricane lantern hung off it by the bail
    const ox = Math.cos(CLEARING.heading) * 0.42;
    const oz = -Math.sin(CLEARING.heading) * 0.42;
    b.tube(M.wood, [px, g - 0.3, pz], 0.075, 0.06, 3.0, 8);
    b.bar(M.wood, [px - ox * 0.2, g + 2.62, pz - oz * 0.2], [px + ox * 1.15, g + 2.6, pz + oz * 1.15], 0.035);
    const [lx, lz] = [px + ox, pz + oz];
    b.box(IRON, [lx, g + 2.5, lz], [0.004, 0.08, 0.004]);
    b.lathe(IRON, [lx, g + 2.12, lz], [[0.09, 0], [0.1, 0.02], [0.07, 0.04], [0.05, 0.06]], 10);
    b.blob(LANTERN, [lx, g + 2.29, lz], [0.07, 0.11, 0.07], 8, 5);
    b.lathe(IRON, [lx, g + 2.4, lz], [[0.08, 0], [0.06, 0.05], [0.02, 0.08], [0, 0.09]], 10);

    for (const u of [-1, 1]) b.box(IRON, [lx + u * 0.07, g + 2.29, lz], [0.006, 0.17, 0.006]);
    lamps.push({ position: [lx, g + 2.2, lz], color: lampColor.lantern, intensity: 2.6, range: 14, kind: 'oil', seed: 0.33 });
  }

  // ---- the way there: the Forest Department's board where the path leaves the road, a stone
  // every hundred metres saying how far is left, and a warning where the forest begins
  const sr = rng(85);

  /** Paint or limewash a few years out: a little darker, gone toward grey, each its own way. */
  const aged = (m: Mat, by = 1): Mat => {
    const dark = 1 - sr() * 0.16 * by;
    const fade = sr() * 0.3 * by;
    const g = (m.color[0] + m.color[1] + m.color[2]) / 3;

    return { ...m, color: m.color.map((v) => (v * (1 - fade) + g * 0.9 * fade) * dark) as V3 };
  };

  const yawTo = (n: V3) => Math.atan2(n[0], n[2]);
  // Galvanised iron pipe gone dull, the Department's black and white bands on its foot, and
  // the steel of a board left twenty monsoons: rust brown, darker where water stands
  const GI: Mat = { ...M.steel, color: hex(0x8c8e8a) };
  const RUST: Mat = { ...M.steel, color: hex(0x5e3420) };
  const RUST_DEEP: Mat = { ...M.steel, color: hex(0x3e2216) };

  /** A 60 mm GI pipe post `h` tall standing in a concrete collar, banded to 1 m. */
  const giPost = (at: V3, h: number) => {
    const pipe = aged(GI, 0.6);
    b.tube(pipe, [at[0], at[1] - 0.15, at[2]], 0.03, 0.03, h + 0.15, 8);
    b.lathe(pipe, [at[0], at[1] + h, at[2]], [[0, 0], [0.034, 0], [0.034, 0.012], [0, 0.02]], 8);
    b.tube(aged(M.concrete), [at[0], at[1] - 0.08, at[2]], 0.12, 0.1, 0.13, 8, { lean: () => [0, 0], cap: true });
    const white = aged(M.white, 1.4);
    const black = aged(M.black, 1.4);

    for (let k = 0; k < 4; k++) b.tube(k % 2 ? white : black, [at[0], at[1] + 0.05 + k * 0.25, at[2]], 0.032, 0.032, 0.25, 8, { lean: () => [0, 0] });
  };

  /**
   * A painted steel sheet `w` by `h` (centre `y`) bolted to angle irons, in its own frame facing
   * +z: rust coming through along the foot and the edges and running from the bolts.
   */
  const sheet = (w: number, h: number, y: number, which: number, rust: number, posts: number[]) => {
    b.box(RUST, [0, y, -0.012], [w / 2 + 0.01, h / 2 + 0.01, 0.01]);

    for (const v of [-0.33, 0.33]) b.box(RUST_DEEP, [0, y + v * h, -0.035], [w / 2 - 0.02, 0.02, 0.012]);
    b.board([0, y, 0.0], [0, 0, 1], w, h, which);
    b.open(() => {
      const z = 0.0025;

      // The foot, where rain runs off, rusted through in a ragged band
      for (let x = -w / 2; x < w / 2 - 0.01; ) {
        const len = 0.03 + sr() * 0.12;
        const tall = (0.008 + sr() * 0.03) * rust;
        b.box(sr() < 0.4 ? RUST_DEEP : RUST, [x + len / 2, y - h / 2 + tall, z], [len / 2, tall, 0.001]);
        x += len + sr() * 0.05 * (1.4 - rust);
      }

      // Edges and corners, where the paint chipped first
      for (const sx of [-1, 1]) {
        for (let k = 0; k < 3 + Math.round(rust * 4); k++) {
          const yy = y + (sr() - 0.5) * h * 0.95;
          const d = (0.006 + sr() * 0.018) * rust;
          b.box(RUST, [sx * (w / 2 - d), yy, z], [d, 0.01 + sr() * 0.04, 0.001]);
        }
      }

      // Bolts through to the angle irons, each with its streak of rust running down
      for (const px of posts) {
        for (const v of [-0.33, 0.33]) {
          const by = y + v * h;
          b.box(M.steel, [px, by, z + 0.004], [0.011, 0.011, 0.004]);
          const run = (0.04 + sr() * 0.16) * rust;
          b.box(RUST, [px + (sr() - 0.5) * 0.006, by - 0.012 - run / 2, z], [0.004 + sr() * 0.003, run / 2, 0.001]);
        }
      }
    });
  };

  {
    const start = trailAt(3);
    const side = 1.4;
    const bx = start.x + Math.cos(start.heading) * side;
    const bz = start.z - Math.sin(start.heading) * side;
    const g = heightAt(bx, bz);
    // Facing the road, back down the path
    const n: V3 = [-Math.sin(start.heading), 0, -Math.cos(start.heading)];
    const right: V3 = [-n[2], 0, n[0]];
    b.with({ at: [bx, g, bz], yaw: yawTo(n) }, () => {
      for (const u of [-0.55, 0.55]) giPost([u, 0, -0.07], 2.4);
      sheet(1.2, 1.2, 1.85, 0, 0.55, [-0.55, 0.55]);
      // A hurricane lantern hung off a bent rod wired to the post, so the board can be found
      // from the road (local -x is `right`)
      b.bar(IRON, [-0.55, 2.32, -0.04], [-0.8, 2.36, 0.15], 0.008);
      b.box(IRON, [-0.8, 2.3, 0.15], [0.004, 0.06, 0.004]);
      b.lathe(IRON, [-0.8, 1.98, 0.15], [[0.075, 0], [0.085, 0.02], [0.06, 0.035], [0.04, 0.05]], 8);
      b.blob(LANTERN, [-0.8, 2.12, 0.15], [0.06, 0.09, 0.06], 8, 5);
      b.lathe(IRON, [-0.8, 2.21, 0.15], [[0.07, 0], [0.05, 0.04], [0.02, 0.07], [0, 0.08]], 8);
    });
    const lx = bx + right[0] * 0.75 + n[0] * 0.15;
    const lz = bz + right[2] * 0.75 + n[2] * 0.15;
    lamps.push({ position: [lx + n[0] * 0.3, g + 2.2, lz + n[2] * 0.3], color: lampColor.lantern, intensity: 1.4, range: 6, kind: 'oil', seed: 0.29 });
  }

  // The distance stones: dressed granite blocks ~55 cm out of the ground, limewashed each year
  // before the season and the figures painted on. Every stone its own size, set a little off
  // square, the wash chipped off its arrises to the grey stone, mud and moss splashed up its foot
  const stoneAt = (along: number, which: number, side: number) => {
    const p = trailAt(along);
    const sx = p.x + Math.cos(p.heading) * side;
    const sz = p.z - Math.sin(p.heading) * side;
    const g = heightAt(sx, sz);
    const tall = 0.48 + sr() * 0.14;
    const wide = 0.32 + sr() * 0.08;
    const thick = 0.08 + sr() * 0.04;
    // Facing someone coming up the path
    const n: V3 = [-Math.sin(p.heading), 0, -Math.cos(p.heading)];
    const wash = aged(LIME, 1.2);
    const stone = aged(M.granite, 0.5);
    b.with({ at: [sx, g, sz], yaw: yawTo(n) + (sr() - 0.5) * 0.24 }, () => {
      // Body tapering a little up, a bevelled top
      b.frustum(wash, [0, 0, 0], [wide / 2 + 0.012, thick], [wide / 2, thick], -0.2, tall - 0.03);
      b.frustum(wash, [0, 0, 0], [wide / 2, thick], [wide / 2 - 0.035, thick - 0.03], tall - 0.03, tall + 0.02, 'top');
      b.board([(sr() - 0.5) * 0.02, tall * 0.55, thick + 0.003], [0, 0, 1], wide * 0.9, tall * 0.9, which);
      b.open(() => {
        // Chips knocked off the arrises by a passing cart or a mower's blade
        for (let k = 0; k < 2 + Math.floor(sr() * 4); k++) {
          const ex = sr() < 0.5 ? -1 : 1;
          const ez = sr() < 0.7 ? 1 : -1;
          const y = 0.05 + sr() * (tall - 0.1);
          b.box(stone, [ex * (wide / 2 + 0.004), y, ez * (thick - 0.01)], [0.008, 0.015 + sr() * 0.04, 0.012 + sr() * 0.012]);
        }

        if (sr() < 0.6) b.box(stone, [(sr() - 0.5) * wide * 0.6, tall + 0.021, (sr() - 0.5) * thick], [0.02 + sr() * 0.03, 0.002, 0.015 + sr() * 0.02]);
        // Splash and moss at the foot, higher on the side to the forest
        const foot = 0.04 + sr() * 0.06;
        const moss: Mat = { ...wash, color: [wash.color[0] * 0.32, wash.color[1] * 0.36, wash.color[2] * 0.24] };
        b.box(moss, [0, foot / 2 - 0.02, 0], [wide / 2 + 0.014, foot / 2 + 0.02, thick + 0.002], 'y+y-');
      });
    });
  };

  for (let k = 1; k <= 9; k++) {
    const left = 1000 - k * 100;
    const along = TRAIL_LENGTH - left;
    stoneAt(along, k, (k % 2 ? 1 : -1) * (1.4 + sr() * 0.3));
  }

  {
    // The warning where the trees close in: an old enamel-paint board on a single GI post, its
    // steel rusting through, turned a little off the path where someone once backed into it
    const p = trailAt(200);
    const sx = p.x - Math.cos(p.heading) * 1.7;
    const sz = p.z + Math.sin(p.heading) * 1.7;
    const g = heightAt(sx, sz);
    const n: V3 = [-Math.sin(p.heading), 0, -Math.cos(p.heading)];
    b.with({ at: [sx, g, sz], yaw: yawTo(n) + 0.18 }, () => {
      giPost([0, 0, -0.07], 1.95);
      sheet(0.7, 0.7, 1.55, 11, 1, [0]);
      // The top corner bent forward, rust on both faces of the fold
      b.tri(RUST, [0.35, 1.9, 0.004], [0.35, 1.78, 0.004], [0.27, 1.9, 0.03], [0.3, 0, 1]);
    });
  }

  compound(b, building, lamps, { aged, giPost, sheet });

  return { lamps, at: building };
}

const C = placement.compound;

/** The ground under a point in the bungalow's frame, as a height in that frame. */
const groundIn = ({ x, z, yaw, floor } = BUNGALOW) => {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);

  return (lx: number, lz: number) => heightAt(x + lx * c + lz * s, z - lx * s + lz * c) - floor;
};

/**
 * The cook's outhouse kitchen behind the bungalow, in its frame: a laterite room on its own
 * plinth, the floor level with the highest ground under it (the yard climbs to the forest), a
 * hipped tile roof, the hearth along its back wall and the chimney over it.
 */
export function outhouseAt(building = BUNGALOW) {
  const ground = groundIn(building);
  const [cx, cz] = C.outhouse.at as [number, number];
  const [hx, hz] = C.outhouse.half as [number, number];
  let high = -Infinity;
  let low = Infinity;

  for (const u of [-1, -0.5, 0, 0.5, 1]) {
    for (const v of [-1, -0.5, 0, 0.5, 1]) {
      const g = ground(cx + u * (hx + 0.25), cz + v * (hz + 0.25));
      high = Math.max(high, g);
      low = Math.min(low, g);
    }
  }

  const fl = high + 0.12;
  const { x, z, yaw, floor } = building;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const chimney: V3 = [cx + 0.15, fl + 3.35, cz - hz + 0.42];

  return { cx, cz, hx, hz, fl, low, chimney, smoke: [x + chimney[0] * c + chimney[2] * s, floor + chimney[1], z - chimney[0] * s + chimney[2] * c] as V3 };
}

/**
 * Where the outhouse kitchen's chimney lets out its smoke, in the world (render/air.ts).
 * @bakeWorldValue
 */
export const OUTHOUSE_SMOKE = outhouseAt().smoke;

/**
 * The compound's swept ground, kept clear of grass and plants (vegetation/exclusions.ts): the back
 * yard with the kitchen, well and washing, the trench and its bund, and the ground round the jeep.
 * Rectangles in the bungalow's frame as [centre x, centre z, half across, half along].
 */
export function compoundYards(building = BUNGALOW) {
  const { x, z, yaw } = building;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const { right, back } = C.fence;
  const { from, to, far } = C.trench;
  const [jx, jz] = C.jeep.at as [number, number];

  const rects: [number, number, number, number][] = [
    [(right + 0.3 - 1) / 2, (back + -1.5) / 2, (right + 0.3 + 1) / 2, (-1.5 - back) / 2],
    [(from + to) / 2, (back + 0.2 + far - 0.3) / 2, (to - from) / 2 + 0.3, (back + 0.2 - far + 0.3) / 2],
    [jx, jz, 2.3, 1.5],
  ];

  return rects.map(([lx, lz, hw, half]) => ({ x: x + lx * c + lz * s, z: z - lx * s + lz * c, c, s, hw, back: half, front: half }));
}

type Kit = {
  aged: (m: Mat, by?: number) => Mat;
  giPost: (at: V3, h: number) => void;
  sheet: (w: number, h: number, y: number, which: number, rust: number, posts: number[]) => void;
};

// Aluminium cookware, scoured bright: the steel material's mesh in a paler colour
const ALU: Mat = { ...M.steel, color: hex(0xb2b3ae) };
const SOOT: Mat = { color: hex(0x16120f), roughness: 0.95, pattern: P.PLAIN };
const EARTH: Mat = { color: hex(0x5a3424), roughness: 1, pattern: P.PLASTER };
const COIR: Mat = { color: hex(0x7a5a36), roughness: 1, pattern: P.PLAIN };

// The embers glow on the lantern glass's mesh (a new emission would be a new mesh in the pool)
const EMBER = LANTERN;
const ASH: Mat = { color: hex(0x6a6660), roughness: 1, pattern: P.PLAIN };

/** A yaw that turns a frame's +x onto the direction (dx, dz) in its parent. */
export const yawAlong = (dx: number, dz: number) => Math.atan2(-dz, dx);

/**
 * The compound round the bungalow: the cook's outhouse kitchen behind with its fire banked for the
 * night, the well, the Department's old jeep, a clothes line, the visitors' book on the veranda,
 * the barbed-wire fence with its bamboo gate and board, and the elephant trench along the back.
 */
function compound(b: Builder, building: typeof BUNGALOW, lamps: Lamp[], kit: Kit) {
  const { x, z, yaw, floor } = building;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const ground = groundIn(building);
  const world = (lx: number, ly: number, lz: number): V3 => [x + lx * c + lz * s, floor + ly, z - lx * s + lz * c];
  const r = rng(91);

  b.with({ at: [x, floor, z], yaw }, () => {
    outhouse(b, r, ground, lamps, world, kit);
    well(b, r, ground, kit);
    jeep(b, r, ground, kit);
    visitorsBook(b, r, kit);
    clothesLine(b, r, ground, kit);
    fence(b, r, ground, kit);
    trench(b, r, ground);
  });
}

/**
 * The compound's fence: four strands of barbed wire on precast concrete posts ~2.7 m apart, 1.4 m
 * high, the wire rusted brown, a strand sprung loose here and there; a bamboo gate of two leaves
 * on jungle-wood posts where the path comes in, standing open, and the Department's board by it.
 */
function fence(b: Builder, r: () => number, ground: (lx: number, lz: number) => number, kit: Kit) {
  const { left, right, back, front, gate, span } = C.fence;
  const route: [number, number][] = [[-gate, front], [left, front], [left, back], [right, back], [right, front], [gate, front]];
  const wire: Mat = { ...M.steel, color: hex(0x5a3a26) };
  const STRANDS = [0.25, 0.6, 0.95, 1.3];
  const posts: { x: number; z: number; g: number; top: V3 }[] = [];

  for (let k = 0; k < route.length - 1; k++) {
    const [x0, z0] = route[k]!;
    const [x1, z1] = route[k + 1]!;
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / span));

    for (let i = k ? 1 : 0; i <= n; i++) {
      const px = x0 + ((x1 - x0) * i) / n;
      const pz = z0 + ((z1 - z0) * i) / n;
      const g = ground(px, pz);
      // Each post off plumb its own way, a few by a lot where the ground has moved
      const lean = r() < 0.15 ? 0.12 : 0.03;
      posts.push({ x: px, z: pz, g, top: [px + (r() - 0.5) * lean, g + 1.42 + (r() - 0.5) * 0.06, pz + (r() - 0.5) * lean] });
    }
  }

  const concrete = (): Mat => kit.aged(M.concrete, 0.8);
  b.open(() => {
    for (const [k, p] of posts.entries()) {
      // The two at the gate are its wooden posts
      if (k > 0 && k < posts.length - 1) b.bar(concrete(), [p.x, p.g - 0.2, p.z], p.top, 0.045);
      // The corner posts braced with a strut from inside
      const corner = route.findIndex(([cx, cz], i) => i > 0 && i < route.length - 1 && Math.hypot(cx - p.x, cz - p.z) < 0.01);

      if (corner > 0) {
        const [cx, cz] = route[corner]!;
        const ix = cx - Math.sign(cx) * 1.0;
        const iz = cz - Math.sign(cz) * 1.0;
        b.bar(concrete(), [p.x, p.g + 1.0, p.z], [ix, ground(ix, iz) - 0.05, iz], 0.035);
      }

      if (k === 0) continue;
      const q = posts[k - 1]!;
      const len = Math.hypot(p.x - q.x, p.z - q.z);

      // Skip the opening of the gate, between the last post and the first
      if (len > span * 1.5) continue;

      const at = (t: number, h: number, sag: number): V3 => {
        const tx = q.top[0] + (p.top[0] - q.top[0]) * t;
        const tz = q.top[2] + (p.top[2] - q.top[2]) * t;
        const bx = q.x + (p.x - q.x) * t;
        const bz = q.z + (p.z - q.z) * t;
        const g = q.g + (p.g - q.g) * t;
        const top = q.top[1] + (p.top[1] - q.top[1]) * t;
        const f = h / 1.42;

        return [bx + (tx - bx) * f, g + (top - g) * f - sag * 4 * t * (1 - t), bz + (tz - bz) * f];
      };

      // Barbs, a twist of two points every ~30 cm, along the front where they're seen close
      const barbs = Math.abs(p.z - front) < 0.01 && Math.abs(q.z - front) < 0.01;

      for (const h of STRANDS) {
        if (r() < 0.05) {
          // A strand sprung from its staple, hanging in a loop toward the ground
          const mid = at(0.5, h, 0);
          b.sweep(wire, [at(0, h, 0), [mid[0], Math.max(mid[1] - 0.9, ground(mid[0], mid[2]) + 0.05), mid[2]], at(1, h, 0)], [0.0018, 0.0018, 0.0018], 3);
          continue;
        }

        b.sweep(wire, [at(0, h, 0), at(0.5, h, 0.025), at(1, h, 0)], [0.0018, 0.0018, 0.0018], 3);

        if (!barbs) continue;

        for (let t = 0.1; t < 0.95; t += 0.3 / len) {
          const c = at(t, h, 0.025);
          const a = r() * Math.PI;
          const d: V3 = [Math.cos(a) * 0.012, 0.012, Math.sin(a) * 0.012];
          b.bar(wire, [c[0] - d[0], c[1] - d[1], c[2] - d[2]], [c[0] + d[0], c[1] + d[1], c[2] + d[2]], 0.0012);
        }
      }

      // What the walker feels: the wire between the posts, posts and all
      b.with({ at: [(p.x + q.x) / 2, 0, (p.z + q.z) / 2], yaw: yawAlong(p.x - q.x, p.z - q.z) }, () => {
        const lo = Math.min(p.g, q.g) - 0.2;
        const hi = Math.max(p.g, q.g) + 1.45;
        b.block([0, (lo + hi) / 2, 0], [len / 2 + 0.05, (hi - lo) / 2, 0.06]);
      });
    }
  });

  // ---- the gate: two leaves of bamboo, each a frame of three rails and a brace with the
  // uprights lashed to it in coir, hung on peeled jungle-wood posts with loops of wire
  const bamboo = (): Mat => kit.aged({ ...M.wood, color: hex(0x9a8a5e) }, 1.2);
  const W = gate - 0.06;

  for (const side of [-1, 1]) {
    const hx = side * gate;
    const g = ground(hx, front);
    b.tube(kit.aged(M.wood, 1), [hx, g - 0.3, front], 0.08, 0.065, 1.95, 8);
    // Open inward: the left leaf back against the fence, the right only half way
    const yaw = side < 0 ? Math.PI / 2 - 0.1 : Math.PI - 0.95;
    b.with({ at: [hx, g, front], yaw }, () => {
      b.open(() => {
        const m = bamboo();

        for (const y of [0.25, 0.75, 1.25]) b.bar(m, [0.08, y, 0], [W, y + (r() - 0.5) * 0.03, 0], 0.025);
        b.bar(m, [0.1, 0.25, 0.03], [W - 0.04, 1.25, 0.03], 0.02);

        for (let u = 0.1; u <= W; u += 0.14 + r() * 0.03) {
          b.bar(r() < 0.25 ? bamboo() : m, [u, 0.08 + r() * 0.05, -0.035], [u + (r() - 0.5) * 0.02, 1.33 + r() * 0.06, -0.035], 0.018);
        }

        // The lashings where rails cross the stiles, and the wire hinges on the post
        for (const y of [0.25, 0.75, 1.25]) {
          for (const u of [0.1, W - 0.02]) b.blob(COIR, [u, y, -0.01], [0.03, 0.035, 0.035], 5, 2);
        }

        for (const y of [0.4, 1.1]) b.sweep(wire, Array.from({ length: 7 }, (_, j): V3 => [Math.cos((j / 6) * Math.PI * 2) * 0.1, y, Math.sin((j / 6) * Math.PI * 2) * 0.1]), Array(7).fill(0.003), 3);
      });
    });
  }

  // ---- the board by the gate, facing the path: the bungalow's name on the Department's sheet
  {
    const [sx, sz] = C.sign.at as [number, number];
    const g = ground(sx, sz);
    b.with({ at: [sx, g, sz], yaw: (r() - 0.5) * 0.12 }, () => {
      for (const u of [-0.45, 0.45]) kit.giPost([u, 0, -0.07], 2.3);
      kit.sheet(0.95, 0.95, 1.78, 10, 0.75, [-0.45, 0.45]);
    });
  }
}

/**
 * The elephant-proof trench along the back of the compound, where the forest comes down to it:
 * cut 2 m wide and 2 m deep in the laterite, the spoil heaped as a bund on the inside. The ground
 * itself isn't dug (that's the terrain's), so the cut is drawn as its black mouth with the raw red
 * laterite of its lips, and the bund as a long heap of earth.
 */
function trench(b: Builder, r: () => number, ground: (lx: number, lz: number) => number) {
  const { from, to, near, far, bund } = C.trench;
  const raw: Mat = { ...M.laterite, color: hex(0x8a4a2c) };
  const step = 0.8;
  b.open(() => {
    for (let x = from; x < to - 0.01; x += step) {
      const x1 = Math.min(to, x + step);
      // The ends narrow where the digging stopped
      const pinch = (u: number) => Math.min(1, (u - from) / 1.2, (to - u) / 1.2);

      const zs = (u: number) => {
        const p = Math.max(0.15, pinch(u));
        const m = (near + far) / 2;

        return [m + (near - m) * p, m + (near - m) * p * 0.33, m + (far - m) * p * 0.33, m + (far - m) * p];
      };

      const a = zs(x);
      const c = zs(x1);

      for (let k = 0; k < 3; k++) {
        const p = (u: number, z: number): V3 => [u, ground(u, z) + 0.03, z];
        b.quad(DARK, p(x, a[k]!), p(x1, c[k]!), p(x1, c[k + 1]!), p(x, a[k + 1]!), [0, 1, 0]);
      }

      // The lips: the cut laterite raw along the near edge, and the far wall's face, lit, seen
      // down into the mouth from inside the fence, ragged where it crumbles
      for (const [e, wide] of [[0, 0.1], [3, 0.3]] as const) {
        const w0 = wide * (0.7 + r() * 0.6);
        const w1 = wide * (0.7 + r() * 0.6);
        const p = (u: number, z: number): V3 => [u, ground(u, z) + 0.035, z];
        const za = a[e]!;
        const zc = c[e]!;
        b.quad(raw, p(x, za), p(x1, zc), p(x1, zc + w1), p(x, za + w0), [0, 1, 0]);
      }
    }

    // The bund of spoil inside it, ~0.6 m high, gone soft and rounded with the rains
    for (let x = from - 0.4; x < to + 0.4; x += 0.7) {
      const z = bund + (r() - 0.5) * 0.15;
      b.blob(EARTH, [x, ground(x, z) - 0.1, z], [0.55 + r() * 0.2, 0.45 + r() * 0.2, 0.4 + r() * 0.1], 7, 4, 0.15);
    }
  });
}

/**
 * The cook's washing on a blue nylon line strung between two casuarina poles beside the house,
 * left out overnight as it is in the dry months: his mundu folded over the line, a thin cotton
 * thorthu with its red border, a khaki uniform shirt hung by its tail, a checked lungi.
 */
function clothesLine(b: Builder, r: () => number, ground: (lx: number, lz: number) => number, kit: Kit) {
  const [ax, az] = C.line.from as [number, number];
  const [bx, bz] = C.line.to as [number, number];
  const ga = ground(ax, az);
  const gb = ground(bx, bz);
  const pole = kit.aged(M.wood, 1.4);

  for (const [px, pz, g, lean] of [[ax, az, ga, -0.05], [bx, bz, gb, 0.04]] as const) {
    b.tube(pole, [px, g - 0.3, pz], 0.045, 0.035, 2.35, 7, { lean: (v) => [0, v * lean] });
  }

  const len = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / len;
  const uz = (bz - az) / len;
  const H = 1.95;
  // The line sags ~10 cm in the middle under the wet cloth
  const at = (t: number): V3 => [ax + ux * len * t, ga + H + (gb - ga) * t - 0.1 * 4 * t * (1 - t), az + uz * len * t];
  const line: V3[] = Array.from({ length: 9 }, (_, k) => at(k / 8));
  b.open(() => {
    b.sweep({ ...M.white, color: hex(0x2a5a9a) }, line, Array(9).fill(0.003), 4);

    // The ends knotted round the poles
    for (const t of [0, 1]) b.blob({ ...M.white, color: hex(0x2a5a9a) }, at(t), [0.05, 0.012, 0.05], 6, 2);

    /** A cloth `w` wide folded over the line from `t0`, hanging `front` on one side, `back` the other. */
    const hang = (t0: number, w: number, front: number, back: number, m: Mat, border?: Mat) => {
      const t1 = t0 + w / len;
      const p0 = at(t0);
      const p1 = at(t1);
      const mid = at((t0 + t1) / 2);
      const y = (p0[1] + p1[1]) / 2 - 0.004;
      const yaw = yawAlong(ux, uz);
      b.with({ at: [mid[0], y, mid[2]], yaw }, () => {
        // Each fall leaning a little out from the line; cloth hangs a touch slack across its width
        for (const [side, drop] of [[1, front], [-1, back]] as const) {
          const sw = (r() - 0.5) * 0.02;
          b.quad(m, [-w / 2, (p0[1] - p1[1]) / 2, side * 0.006], [w / 2, (p1[1] - p0[1]) / 2, side * 0.006], [w / 2 + sw, -drop, side * (0.03 + r() * 0.02)], [-w / 2 + sw, -drop + (r() - 0.5) * 0.04, side * (0.03 + r() * 0.02)], [0, 0, side]);

          if (border) b.quad(border, [-w / 2 + sw, -drop + 0.06, side * 0.032], [w / 2 + sw, -drop + 0.06, side * 0.032], [w / 2 + sw, -drop, side * 0.032], [-w / 2 + sw, -drop, side * 0.032], [0, 0, side]);
        }
      });
    };

    const cotton = (h: number): Mat => kit.aged({ ...M.cloth, color: hex(h) }, 0.6);
    // The mundu: 1.8 m of white cotton folded double, a thin gold-brown border along its edge
    hang(0.06, 1.0, 0.55, 0.62, cotton(0xd8d4c6), cotton(0x9a7a3a));
    hang(0.3, 0.45, 0.75, 0.72, cotton(0xd0c8b4), cotton(0xa02a22));
    // The uniform shirt by its tail, body and sleeves hanging down
    hang(0.46, 0.55, 0.68, 0.7, cotton(0x8a7a52));
    hang(0.67, 0.9, 0.5, 0.55, cotton(0x2a4a6a), cotton(0x3a6a4a));
  });
}

/**
 * The writing table at the veranda's end with the visitors' book open on it: a foolscap register
 * bound in red rexine (34 by 22 cm a page), forty years of officers' and walkers' entries in blue
 * and black ink, the last on the right-hand page half way down. A ballpoint tied to the table leg
 * with a string so it stays, and the second hurricane lantern, not lit, beside it.
 */
function visitorsBook(b: Builder, r: () => number, kit: Kit) {
  const [dx, dz] = C.desk.at as [number, number];
  const Y0 = 0.085;
  const TOP = Y0 + 0.76;
  const teak = kit.aged(FRAME, 0.6);
  b.with({ at: [dx, 0, dz], yaw: 0 }, () => {
    b.box(teak, [0, TOP - 0.02, 0], [0.45, 0.02, 0.28]);
    b.open(() => {
      for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.frustum(teak, [u * 0.4, 0, v * 0.23], [0.025, 0.025], [0.02, 0.02], Y0, TOP - 0.04);

      for (const v of [-1, 1]) b.box(teak, [0, TOP - 0.09, v * 0.23], [0.38, 0.05, 0.012]);

      for (const u of [-1, 1]) b.box(teak, [u * 0.4, TOP - 0.09, 0], [0.012, 0.05, 0.21]);
    });
    b.open(() => {
      // The book: read facing +x, its spine along x, the old pages piled thick on the left
      const bx = -0.08;
      const rexine: Mat = { ...M.cloth, color: hex(0x5a1a16) };
      b.box(rexine, [bx, TOP + 0.002, 0], [0.175, 0.002, 0.23]);
      b.box(kit.aged(rexine, 1.5), [bx - 0.172, TOP + 0.002, 0], [0.006, 0.003, 0.235]);
      const page = kit.aged(PAPER, 0.8);
      const leftH = 0.022;
      const rightH = 0.008;
      b.box(page, [bx, TOP + 0.004 + leftH / 2, -0.11], [0.168, leftH / 2, 0.105]);
      b.box(page, [bx, TOP + 0.004 + rightH / 2, 0.11], [0.168, rightH / 2, 0.105]);

      // Each page's top surface rises from the gutter and falls a little to its edge
      const lift = (zz: number) => {
        const h = zz < 0 ? leftH : rightH;
        const t = Math.min(1, Math.abs(zz) / 0.215);

        return TOP + 0.004 + h * (0.55 + 0.45 * Math.sin(t * Math.PI * 0.8)) + 0.001;
      };

      for (const side of [-1, 1]) {
        const zs = [0.004, 0.06, 0.15, 0.215].map(v => v * side);

        for (let k = 0; k < zs.length - 1; k++) {
          const z0 = zs[k]!;
          const z1 = zs[k + 1]!;
          b.quad(page, [bx - 0.168, lift(z0), z0], [bx + 0.168, lift(z0), z0], [bx + 0.168, lift(z1), z1], [bx - 0.168, lift(z1), z1], [0, 1, 0]);
        }
      }

      // The entries: a line of a date, a name, a place, a remark; a red margin down each page
      const ink = [hex(0x1a2448), hex(0x14161c), hex(0x223a6a)];

      for (const side of [-1, 1]) {
        const mz = side < 0 ? -0.18 : 0.032;
        b.box({ ...PAPER, color: hex(0x9a3a30) }, [bx, lift(mz) + 0.0006, mz], [0.16, 0.0004, 0.0008]);
        const rows = side < 0 ? 14 : 6;

        for (let k = 0; k < rows; k++) {
          const xr = bx + 0.15 - k * 0.022;
          let zz = side * 0.04 + (side < 0 ? -0.17 : 0.002);
          const m: Mat = { ...PAPER, color: ink[Math.floor(r() * ink.length)]! };

          for (let w = 0; w < 4; w++) {
            const len = 0.012 + r() * 0.035;
            const z = zz + len / 2;

            if (z + len / 2 > (side < 0 ? -0.01 : 0.205)) break;
            b.box(m, [xr, lift(z) + 0.0008, z], [0.0035, 0.0004, len / 2]);
            zz += len + 0.006 + r() * 0.01;
          }
        }
      }

      // The ballpoint across the right page, its cap off on the table, the string to the leg
      const py = lift(0.1) + 0.005;
      b.bar(M.white, [bx + 0.02, py, 0.04], [bx - 0.1, py, 0.15], 0.0045);
      b.bar({ ...M.white, color: hex(0x1a3a8a) }, [bx - 0.1, py, 0.15], [bx - 0.115, py, 0.164], 0.002);
      b.bar({ ...M.white, color: hex(0x1a3a8a) }, [0.15, TOP + 0.005, 0.19], [0.2, TOP + 0.005, 0.2], 0.0055);
      b.bar(M.white, [bx + 0.02, py, 0.04], [0.3, TOP + 0.001, 0.12], 0.0008);
      b.bar(M.white, [0.3, TOP + 0.001, 0.12], [0.4, TOP - 0.06, 0.23], 0.0008);
      // The lantern, not lit: tin fount, the glass globe smoked at its top, guard wires, cap, bail
      const [lx, ly, lz] = [0.3, TOP, -0.17];
      b.lathe(IRON, [lx, ly, lz], [[0, 0], [0.075, 0], [0.08, 0.02], [0.065, 0.05], [0.04, 0.065], [0, 0.065]], 10);
      b.blob({ color: [0.04, 0.035, 0.03], roughness: 0.05, pattern: P.GLASS }, [lx, ly + 0.15, lz], [0.055, 0.085, 0.055], 8, 5);

      for (const u of [-1, 1]) b.bar(IRON, [lx + u * 0.065, ly + 0.06, lz], [lx + u * 0.065, ly + 0.25, lz], 0.003);
      b.lathe(IRON, [lx, ly + 0.24, lz], [[0.06, 0], [0.045, 0.04], [0.015, 0.06], [0, 0.065]], 10);
      const bail = Array.from({ length: 7 }, (_, j): V3 => [lx + Math.cos((j / 6) * Math.PI) * 0.07, ly + 0.3 + Math.sin((j / 6) * Math.PI) * 0.06, lz]);
      b.sweep(IRON, bail, Array(7).fill(0.0025), 4);
      // The box of matches by it
      b.box({ ...PAPER, color: hex(0xb8a050) }, [0.2, TOP + 0.008, -0.05], [0.025, 0.008, 0.018]);
    });
  });
}

/**
 * The range's old jeep, a Mahindra-built Willys CJ (3.3 m long, 2.03 m wheelbase, 1.23 m track,
 * 6.00-16 tyres): pushed off the drive into the yard when the new one came and left, tyres gone
 * flat and perished, the olive paint chalked and rusting through, its canvas top long rotted away,
 * one pane of the windscreen cracked out, leaves drifted on the bonnet and seats. Right-hand drive.
 */
function jeep(b: Builder, r: () => number, ground: (lx: number, lz: number) => number, kit: Kit) {
  const [jx, jz] = C.jeep.at as [number, number];
  const turn = (C.jeep.turn * Math.PI) / 180;
  const fx = Math.cos(turn);
  const fz = -Math.sin(turn);
  const WB = 1.015;
  const TR = 0.615;
  // Sits on its wheels' average ground; each flat tyre settled onto the rim
  let g = 0;

  for (const u of [-1, 1]) for (const v of [-1, 1]) g += ground(jx + fx * u * WB - fz * v * TR, jz + fz * u * WB + fx * v * TR) / 4;
  const olive = kit.aged({ ...SHUTTER, color: hex(0x4b5334) }, 1.6);
  const chalk = kit.aged({ ...olive, color: hex(0x6a6e58) }, 1);
  const rustA = kit.aged({ ...M.steel, color: hex(0x5e3420) }, 0.5);
  const rustB = kit.aged({ ...M.steel, color: hex(0x3e2216) }, 0.5);
  const rubber: Mat = { color: hex(0x22201e), roughness: 0.95, pattern: P.PLAIN };
  const canvas: Mat = { ...M.cloth, color: hex(0x3a3a2c) };
  const leaf: Mat = { color: hex(0x6a4a2a), roughness: 1, pattern: P.PLAIN };
  const W0 = 0.29;

  b.with({ at: [jx, g, jz], yaw: turn }, () => {
    b.block([-0.08, 0.62, 0], [1.68, 0.6, 0.8]);
    b.open(() => {
      /** A tyre gone flat on its rim, the wall bulging where it sits; in the x-y plane at `at`. */
      const tyre = (at: V3, axis: 'z' | 'x') => {
        const pts: V3[] = [];
        const radii: number[] = [];

        for (let k = 0; k <= 14; k++) {
          const t = (k / 14) * Math.PI * 2;
          const y = Math.max(0.1 - at[1], Math.cos(t) * 0.265);
          const across = Math.sin(t) * 0.265;
          pts.push(axis === 'z' ? [at[0] + across, at[1] + y, at[2]] : [at[0], at[1] + y, at[2] + across]);
          radii.push(Math.cos(t) < -0.6 ? 0.11 : 0.095);
        }

        b.sweep(rubber, pts, radii, 6);
        b.blob(olive, at, axis === 'z' ? [0.2, 0.2, 0.05] : [0.05, 0.2, 0.2], 8, 4);
        b.blob(rustB, at, [0.07, 0.07, 0.07], 6, 3);
      };

      for (const u of [-1, 1]) for (const v of [-1, 1]) tyre([u * WB, W0, v * TR], 'z');
      // The spare on its bracket on the tail, as flat as the rest
      tyre([-1.84, 0.82, -0.25], 'x');
      b.box(rustB, [-1.77, 0.82, -0.25], [0.04, 0.04, 0.06]);

      // Chassis rails and the leaf springs under, the axles' differentials
      for (const v of [-0.4, 0.4]) b.box(rustB, [0, 0.36, v], [1.6, 0.06, 0.04]);

      for (const u of [-WB, WB]) {
        b.bar(rustB, [u, W0, -TR + 0.1], [u, W0, TR - 0.1], 0.035);
        b.blob(rustB, [u, W0, 0.1], [0.12, 0.11, 0.1], 6, 3);
      }

      // ---- the tub: floor, sides with the rear wheel arches cut, the tailboard
      const SY0 = 0.42;
      const SY1 = 0.98;
      const BX0 = -1.72;
      const BX1 = 0.3;
      b.box(olive, [(BX0 + BX1) / 2, SY0 + 0.03, 0], [(BX1 - BX0) / 2, 0.03, 0.5]);

      for (const v of [-1, 1]) {
        const z = v * 0.65;
        b.box(olive, [(BX0 + BX1) / 2, (0.68 + SY1) / 2, z], [(BX1 - BX0) / 2, (SY1 - 0.68) / 2, 0.018]);
        b.box(olive, [(BX0 - WB - 0.4) / 2, (SY0 + 0.68) / 2, z], [(-WB - 0.4 - BX0) / 2, (0.68 - SY0) / 2, 0.018]);
        b.box(olive, [(BX1 - WB + 0.4) / 2, (SY0 + 0.68) / 2, z], [(BX1 + WB - 0.4) / 2, (0.68 - SY0) / 2, 0.018]);
        // The rolled top edge, chalked by the sun, and the lower sill rusted out in a ragged band
        // The floor's outer strips either side of the wheel house, the wheel house boxed over the tyre
        b.box(olive, [(BX0 - WB - 0.4) / 2, SY0 + 0.03, v * 0.57], [(-WB - 0.4 - BX0) / 2, 0.03, 0.07]);
        b.box(olive, [(BX1 - WB + 0.4) / 2, SY0 + 0.03, v * 0.57], [(BX1 + WB - 0.4) / 2, 0.03, 0.07]);
        b.box(olive, [-WB, 0.56, v * 0.575], [0.4, 0.12, 0.075]);
        b.box(chalk, [(BX0 + BX1) / 2, SY1 + 0.012, z], [(BX1 - BX0) / 2, 0.014, 0.03]);

        for (let x = BX0; x < BX1 - 0.05; ) {
          const len = 0.06 + r() * 0.22;

          if (Math.abs(x + len / 2 + WB) > 0.45) {
            const tall = 0.02 + r() * 0.09;
            b.box(r() < 0.4 ? rustB : rustA, [x + len / 2, SY0 + tall, z + v * 0.02], [len / 2, tall, 0.002]);
          }

          x += len + r() * 0.12;
        }

        // Rust bubbling through the paint here and there up the sides
        for (let k = 0; k < 4; k++) b.box(rustA, [BX0 + r() * (BX1 - BX0), 0.6 + r() * 0.3, z + v * 0.02], [0.02 + r() * 0.05, 0.015 + r() * 0.03, 0.002]);
        // The step-in cut on the driver's and the passenger's side, the grab handle over it
        b.bar(M.steel, [0.05, SY1 + 0.03, z], [-0.35, SY1 + 0.03, z], 0.008);
      }

      b.box(olive, [BX0, (SY0 + SY1) / 2, 0], [0.018, (SY1 - SY0) / 2, 0.65]);

      for (const v of [-0.5, 0.5]) b.box({ ...M.steel, color: hex(0x5a1810) }, [BX0 - 0.02, 0.82, v], [0.004, 0.035, 0.03]);

      // The rear benches along the sides, their cushions split, and the front seats
      for (const v of [-1, 1]) {
        b.box(canvas, [-1.15, 0.73, v * 0.5], [0.5, 0.05, 0.13]);
        b.box(EARTH, [-1.15 + (r() - 0.5) * 0.4, 0.782, v * 0.5], [0.08 + r() * 0.08, 0.004, 0.06]);
        b.box(canvas, [-0.2, 0.62, v * 0.32], [0.22, 0.07, 0.24]);
        b.with({ at: [-0.44, 0.92, v * 0.32], yaw: 0 }, () => b.box(canvas, [0, 0, 0], [0.04, 0.25, 0.22]));
      }

      // ---- the bonnet, flat, the fenders out over the front wheels, the slotted grille
      const HX1 = 1.43;
      const HY = 1.08;
      b.box(olive, [(BX1 + HX1) / 2, HY, 0], [(HX1 - BX1) / 2, 0.012, 0.44]);

      for (const v of [-1, 1]) {
        b.box(olive, [(BX1 + HX1) / 2, (0.78 + HY) / 2, v * 0.44], [(HX1 - BX1) / 2, (HY - 0.78) / 2, 0.012]);
        b.box(olive, [(BX1 + 1.5) / 2, 0.78, v * 0.6], [(1.5 - BX1) / 2, 0.012, 0.17]);
        b.box(chalk, [(BX1 + 1.5) / 2, 0.795, v * 0.77], [(1.5 - BX1) / 2, 0.006, 0.012]);

        // Rust eating the fender's top where the leaves lay wet
        for (let k = 0; k < 3; k++) b.box(r() < 0.5 ? rustA : rustB, [BX1 + 0.2 + r() * 1.0, 0.793, v * (0.5 + r() * 0.2)], [0.03 + r() * 0.07, 0.002, 0.02 + r() * 0.04]);
        // The bonnet's catch, the fender's lamp, the headlamp in the grille, glass dull
        b.box(M.steel, [HX1 - 0.15, HY - 0.08, v * 0.452], [0.03, 0.04, 0.006]);
        b.blob(M.black, [HX1 + 0.03, 0.92, v * 0.3], [0.03, 0.085, 0.085], 8, 4);
        b.blob({ color: [0.05, 0.05, 0.05], roughness: 0.05, pattern: P.GLASS }, [HX1 + 0.05, 0.92, v * 0.3], [0.012, 0.075, 0.075], 8, 4);
      }

      b.box(olive, [HX1, 0.82, 0], [0.012, 0.27, 0.44]);

      for (let k = -3; k <= 3; k++) b.box(M.black, [HX1 + 0.01, 0.86, k * 0.07], [0.004, 0.16, 0.018]);
      // Bumper, a channel gone to rust, a blank number plate
      b.box(rustA, [1.58, 0.5, 0], [0.05, 0.065, 0.78]);
      b.box(kit.aged(M.white, 2), [1.635, 0.5, 0], [0.003, 0.055, 0.17]);
      // The windscreen frame on the scuttle, the passenger's pane gone, a crack across the other
      b.box(olive, [BX1, (HY + 1.12) / 2, 0], [0.04, 0.05, 0.66]);

      for (const v of [-0.66, 0, 0.66]) b.box(olive, [BX1, 1.35, v], [0.025, 0.25, 0.022]);
      b.box(olive, [BX1, 1.6, 0], [0.025, 0.022, 0.68]);
      b.box({ color: [0.02, 0.025, 0.03], roughness: 0.05, pattern: P.GLASS }, [BX1, 1.35, 0.33], [0.003, 0.23, 0.3]);
      b.tri({ color: [0.02, 0.025, 0.03], roughness: 0.05, pattern: P.GLASS }, [BX1, 1.12, -0.64], [BX1, 1.3, -0.64], [BX1, 1.12, -0.42], [1, 0, 0]);
      b.bar(M.white, [BX1 + 0.004, 1.2, 0.08], [BX1 + 0.004, 1.47, 0.58], 0.0015);

      // The steering wheel and column on the right, the gear and transfer levers by it
      const ring = Array.from({ length: 13 }, (_, k): V3 => {
        const t = (k / 12) * Math.PI * 2;

        return [0.02, 1.12 + Math.cos(t) * 0.2, 0.32 + Math.sin(t) * 0.2];
      });

      // Tilted back toward the driver: the ring's plane leans ~30 degrees off upright
      b.sweep(M.black, ring.map(([px, py, pz]): V3 => [px + (py - 1.12) * 0.5, py, pz]), Array(13).fill(0.012), 5);
      b.bar(M.black, [0.02, 1.12, 0.32], [0.3, 0.8, 0.32], 0.02);

      for (const v of [0, 0.08]) b.bar(M.black, [0.15, 0.5, v], [0.05 + v, 0.85, v - 0.04], 0.008);

      // Leaves drifted on the bonnet, in the tub and on the seats, more where they lie wet
      for (let k = 0; k < 40; k++) {
        const onHood = k < 18;
        const px = onHood ? BX1 + 0.1 + r() * (HX1 - BX1 - 0.15) : BX0 + 0.1 + r() * 1.8;
        const pz = (r() - 0.5) * (onHood ? 0.84 : 1.2);
        // On the bonnet, the front seats, the rear benches, or down on the tub's floor
        const seat = px > -0.42 ? Math.abs(pz) > 0.08 && Math.abs(pz) < 0.56 : px > -1.65 && px < -0.65 && Math.abs(pz) > 0.37;
        const py = onHood ? HY + 0.014 : !seat ? SY0 + 0.062 : px > -0.42 ? 0.692 : 0.782;
        b.with({ at: [px, py, pz], yaw: r() * Math.PI }, () => b.box(r() < 0.3 ? kit.aged(leaf, 2) : leaf, [0, 0, 0], [0.03 + r() * 0.04, 0.002, 0.015 + r() * 0.015]));
      }
    });
  });
}

/**
 * The well behind the house: a shaft ~1.3 m across lined with laterite, its parapet of the same
 * blocks ~80 cm high with a cement coping, a jungle-wood frame over it carrying an iron pulley, the
 * coir rope over the wheel to a galvanised bucket left on the coping and the end tied off to a post.
 */
function well(b: Builder, r: () => number, ground: (lx: number, lz: number) => number, kit: Kit) {
  const [wx, wz] = C.well.at as [number, number];
  const { outer: RO, inner: RI } = C.well;
  let high = -Infinity;
  let low = Infinity;

  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const g = ground(wx + Math.sin(a) * RO, wz + Math.cos(a) * RO);
    high = Math.max(high, g);
    low = Math.min(low, g);
  }

  const top = high + 0.78;
  const mid = (RO + RI) / 2;
  const blocks = 14;
  b.with({ at: [wx, 0, wz], yaw: 0 }, () => {
    // The parapet in blocks, each its own shade, the laterite's pits and the lichen on it
    for (let k = 0; k < blocks; k++) {
      const a = ((k + 0.5) / blocks) * Math.PI * 2;
      const len = Math.PI * 2 * mid / blocks / 2 - 0.004;
      b.with({ at: [Math.sin(a) * mid, 0, Math.cos(a) * mid], yaw: a }, () => {
        b.box(kit.aged(M.laterite, 0.9), [0, (top + low - 0.2) / 2, 0], [len, (top - low + 0.2) / 2, (RO - RI) / 2]);
        // Green damp up the outside foot where the bathwater is thrown
        b.open(() => {
          const damp = 0.15 + r() * 0.25;
          b.box({ ...M.laterite, color: hex(0x3e3a26) }, [0, low + damp / 2 - 0.1, (RO - RI) / 2 + 0.002], [len, damp / 2 + 0.1, 0.002]);
          b.box(kit.aged(M.concrete, 1.3), [0, top + 0.03, 0], [len + 0.008, 0.03, (RO - RI) / 2 + 0.025]);
        });
      });
    }

    // The shaft: black a little way down, the water far below unseen at night
    b.disc(DARK, [0, high + 0.05, 0], RI + 0.01, 16, 1);
    // A granite slab before it to stand on and wash at, worn smooth, the drain cut in its edge
    const sg = ground(wx, wz + RO + 0.55);
    b.box(kit.aged(M.granite, 0.6), [0, sg + 0.04, RO + 0.55], [0.55, 0.1, 0.42]);

    // ---- the frame: two peeled jungle-wood posts and a squared beam across, the pulley hung under
    const BY = top + 1.45;

    for (const u of [-1, 1]) {
      const px = u * (RO + 0.12);
      const g = ground(wx + px, wz);
      b.tube(kit.aged(M.wood, 1), [px, g - 0.3, 0], 0.07, 0.055, BY - g + 0.38, 8);
    }

    b.box(kit.aged(FRAME, 1.2), [0, BY + 0.03, 0], [RO + 0.25, 0.055, 0.06]);
    b.open(() => {
      // The iron pulley: a grooved wheel ~20 cm across in a strap, its axle along the beam
      const W0 = BY - 0.2;
      const ring = (rad: number) => Array.from({ length: 13 }, (_, k): V3 => [0, W0 + Math.cos((k / 12) * Math.PI * 2) * rad, Math.sin((k / 12) * Math.PI * 2) * rad]);
      b.sweep(IRON, ring(0.09), Array(13).fill(0.018), 5);
      b.bar(IRON, [-0.03, W0, 0], [0.03, W0, 0], 0.012);

      for (const u of [-0.03, 0.03]) b.bar(IRON, [u, W0, 0], [u, BY - 0.02, 0], 0.006);
      // The rope: down from the wheel's near side to the bucket on the coping, and from its far
      // side down to where it's tied round the left post, the slack coiled on the coping
      const bz = mid;
      const by = top + 0.06;
      b.bar(COIR, [0, W0, 0.095], [0, by + 0.33, bz], 0.007);
      b.bar(COIR, [0, W0, -0.095], [-(RO + 0.08), top + 0.25, -0.05], 0.007);

      for (let k = 0; k < 3; k++) {
        const rr = 0.13 + k * 0.012;
        const pts = Array.from({ length: 11 }, (_, j): V3 => [-mid * 0.6 + Math.cos((j / 10) * Math.PI * 2) * rr, top + 0.07 + k * 0.012, -mid * 0.8 + Math.sin((j / 10) * Math.PI * 2) * rr]);
        b.sweep(COIR, pts, Array(11).fill(0.007), 4);
      }

      b.bar(COIR, [-(RO + 0.08), top + 0.25, -0.05], [-mid * 0.6 - 0.13, top + 0.07, -mid * 0.8], 0.007);
      // The bucket: galvanised, ~12 litres, dented, its bail up and the rope knotted to it,
      // water left in it dark
      const gi = kit.aged(M.steel, 1.2);
      b.lathe(gi, [0, by, bz], [[0, 0], [0.11, 0], [0.12, 0.01], [0.145, 0.27], [0.152, 0.275], [0.14, 0.27], [0.112, 0.02], [0, 0.02]], 12);
      b.disc(DARK, [0, by + 0.2, bz], 0.135, 12, 1);
      const bail = Array.from({ length: 9 }, (_, j): V3 => [Math.cos((j / 8) * Math.PI) * 0.15, by + 0.27 + Math.sin((j / 8) * Math.PI) * 0.06, bz]);
      b.sweep(M.steel, bail, Array(9).fill(0.004), 4);
      // A steel dipper and a plastic mug on the coping
      b.tube({ color: hex(0x2a6aa0), roughness: 0.5, pattern: P.PLAIN }, [mid * 0.8, top + 0.06, -mid * 0.6], 0.045, 0.05, 0.1, 10, { lean: () => [0, 0], cap: true });
    });
  });
}

function outhouse(b: Builder, r: () => number, ground: (lx: number, lz: number) => number, lamps: Lamp[], world: (lx: number, ly: number, lz: number) => V3, kit: Kit) {
  const { cx, cz, hx, hz, fl, low, chimney } = outhouseAt();
  // Bare laterite blocks pointed with mud, never limewashed: a cook's room, gone dark with smoke
  // up toward the eaves
  const wallM = kit.aged(M.laterite, 0.8);
  const T = 0.1;
  const WH = 2.3;
  const doorZ = cz + 0.55;
  const DOOR = 0.4;
  b.with({ at: [cx, 0, cz], yaw: 0 }, () => {
    // The plinth, its earth floor beaten and dung-washed, felt as one block
    b.box(wallM, [0, (fl + low - 0.2) / 2, 0], [hx + 0.12, (fl - low + 0.2) / 2, hz + 0.12], 'y-');
    b.open(() => b.box(EARTH, [0, fl + 0.004, 0], [hx - T, 0.004, hz - T]));
    b.block([0, (fl + low - 0.2) / 2, 0], [hx + 0.12, (fl - low + 0.2) / 2, hz + 0.12]);
    // The walls: the door in the side toward the bungalow, a small barred opening over the hearth's
    // end for the light and the draught
    const y0 = fl;
    const y1 = fl + WH;
    const dz = doorZ - cz;
    b.box(wallM, [-hx + T, (y0 + y1) / 2, (-hz + dz - DOOR) / 2], [T, WH / 2, (dz - DOOR + hz) / 2]);
    b.box(wallM, [-hx + T, (y0 + y1) / 2, (hz + dz + DOOR) / 2], [T, WH / 2, (hz - dz - DOOR) / 2]);
    b.box(wallM, [-hx + T, (fl + 1.85 + y1) / 2, dz], [T, (y1 - fl - 1.85) / 2, DOOR]);
    b.box(wallM, [hx - T, (y0 + y1) / 2, 0], [T, WH / 2, hz]);
    b.box(wallM, [0, (y0 + y1) / 2, -hz + T], [hx - 2 * T, WH / 2, T]);
    // The front wall with its window: 60 by 45 cm, three iron bars, no glass
    const inX = hx - 2 * T;
    b.box(wallM, [(-inX + 0) / 2, (y0 + y1) / 2, hz - T], [inX / 2, WH / 2, T]);
    b.box(wallM, [(0.6 + inX) / 2, (y0 + y1) / 2, hz - T], [(inX - 0.6) / 2, WH / 2, T]);
    b.box(wallM, [0.3, fl + 0.575, hz - T], [0.3, 0.575, T]);
    b.box(wallM, [0.3, (fl + 1.6 + y1) / 2, hz - T], [0.3, (y1 - fl - 1.6) / 2, T]);
    b.open(() => {
      for (const u of [-0.15, 0, 0.15]) b.bar(IRON, [0.3 + u, fl + 1.15, hz - T], [0.3 + u, fl + 1.6, hz - T], 0.007);
      b.box(FRAME, [-hx + T, fl + 1.88, dz], [T + 0.01, 0.04, DOOR + 0.04]);

      for (const u of [-1, 1]) b.box(FRAME, [-hx + T, fl + 0.93, dz + u * (DOOR - 0.03)], [T + 0.01, 0.93, 0.035]);
      // The plank door swung in flat against the wall, its iron hasp and the padlock hung open on it
      b.box(kit.aged(FRAME, 1.2), [-hx + 2 * T + 0.03, fl + 0.94, dz - DOOR - 0.38], [0.02, 0.9, 0.38]);

      for (const y of [0.35, 1.55]) b.box(FRAME, [-hx + 2 * T + 0.055, fl + y, dz - DOOR - 0.38], [0.008, 0.05, 0.36]);
      b.box(IRON, [-hx + 2 * T + 0.06, fl + 1.0, dz - DOOR - 0.68], [0.006, 0.05, 0.03]);
      // Soot: the wall over the hearth and the eaves inside blackened, the mud floor ashy before it
      b.box(SOOT, [0, fl + 1.55, -hz + 2 * T + 0.002], [hx - 2 * T, 0.75, 0.002]);

      for (const side of [-1, 1]) b.box(SOOT, [side * (hx - 2 * T - 0.002), fl + 2.1, 0], [0.002, 0.2, hz - 2 * T]);
      b.box(ASH, [0.1, fl + 0.01, -hz + 2 * T + 0.85], [0.6, 0.002, 0.2]);
      // Outside, smoke has stained the laterite over the window and up under the eaves
      b.box(SOOT, [0.3, fl + 1.95, hz + 0.002], [0.45, 0.32, 0.002]);
    });

    // ---- the roof: hipped, Mangalore tiles on a light frame, rafters seen from inside
    const R0 = fl + 2.05;
    const R1 = fl + 3.2;
    b.roof(M.tile, [0, 0, 0], [hx + 0.45, hz + 0.45], [0.08, hz - 0.9], R0, R1, { sag: 0.08, rows: 5 });
    roofUnder(b, INTERIOR_CEILINGS.tileRafters.underside, INTERIOR_CEILINGS.tileRafters.timber, [0, 0, 0], [hx + 0.45, hz + 0.45], [0.08, hz - 0.9], R0, R1, 0.08, 5);
    // Wall plates on the side walls; the ends left open under the hips, as kitchens are, to let
    // the smoke out between wall and tiles
    b.open(() => {
      for (const side of [-1, 1]) b.box(FRAME, [side * (hx - T), fl + WH + 0.04, 0], [T, 0.04, hz]);
    });

    // ---- the hearth (aduppu) along the back wall: laterite and mud, waist-low, two fire holes on
    // top with their pots, a mouth below each to feed the wood in; a hood over it gathering the
    // smoke into the chimney
    const HZ = -hz + 2 * T + 0.3;
    const HY = fl + 0.6;
    const mud: Mat = { ...EARTH, color: hex(0x6e4a34) };
    b.box(mud, [0.15, (fl + HY) / 2, HZ], [0.7, (HY - fl) / 2, 0.3]);
    b.open(() => {
      b.box(SOOT, [0.15, HY + 0.002, HZ], [0.7, 0.002, 0.3]);

      for (const u of [-0.25, 0.45]) {
        // The fire mouth, black inside, the glow of the embers banked in it
        b.box(DARK, [u, fl + 0.2, HZ + 0.301], [0.13, 0.13, 0.001]);
        b.seeded(0.21, () => {
          for (let k = 0; k < 5; k++) b.blob(EMBER, [u + (r() - 0.5) * 0.18, fl + 0.1 + r() * 0.04, HZ + 0.2 + r() * 0.08], [0.03 + r() * 0.02, 0.015, 0.025], 5, 3);
        });

        // Two half-burnt billets still in the mouth, their ends charred
        for (const v of [-0.04, 0.05]) {
          const out = 0.25 + r() * 0.15;
          b.bar(M.wood, [u + v, fl + 0.1, HZ], [u + v * 2, fl + 0.07, HZ + 0.3 + out], 0.025);
          b.bar(SOOT, [u + v, fl + 0.101, HZ], [u + v * 1.3, fl + 0.095, HZ + 0.32], 0.027);
        }
      }

      // A last small flame licking up in the left mouth
      b.seeded(0.21, () => b.flame(M.flame, [-0.25, fl + 0.13, HZ + 0.24], 0.06));
    });
    lamps.push({ position: world(cx - 0.05, fl + 0.3, cz + HZ + 0.5), color: [1, 0.42, 0.14], intensity: 1.3, range: 4.5, kind: 'oil', seed: 0.21 });

    // The pots on the fire holes: the big aluminium rice pot (kalam), its foot blackened, its lid
    // on; a smaller one beside it with the water for the morning's tea
    const pot = (px: number, py: number, pz: number, rad: number, tall: number, lid: boolean) => {
      b.lathe(ALU, [px, py, pz], [[0, 0], [rad * 0.75, 0], [rad, tall * 0.35], [rad * 0.96, tall * 0.85], [rad * 0.88, tall], [rad * 0.92, tall + 0.008], [rad * 0.86, tall + 0.006], [0, tall * 0.9]], 14);
      b.lathe(SOOT, [px, py - 0.002, pz], [[0, 0], [rad * 0.77, 0], [rad * 1.01, tall * 0.35], [rad * 1.0, tall * 0.45], [0, tall * 0.45]], 14);

      if (lid) {
        b.lathe(ALU, [px, py + tall - 0.01, pz], [[rad * 0.9, 0], [rad * 0.6, 0.025], [0.02, 0.035], [0.02, 0.055], [0, 0.06]], 12);
      }
    };

    b.open(() => {
      pot(-0.25, HY, HZ, 0.19, 0.24, true);
      pot(0.45, HY, HZ, 0.13, 0.16, false);
      // The chiratta ladle (a coconut shell on a stick) and a steel tumbler on the hearth's end
      b.blob(M.wood, [0.75, HY + 0.03, HZ + 0.05], [0.05, 0.03, 0.05], 6, 3);
      b.bar(M.wood, [0.75, HY + 0.035, HZ + 0.05], [0.8, HY + 0.04, HZ + 0.4], 0.008);
      b.tube(M.steel, [0.62, HY, HZ - 0.15], 0.03, 0.036, 0.1, 10, { lean: () => [0, 0], cap: true });
    });
    // The hood and the chimney stack: lime-plastered once, black now
    const hood: Mat = { ...LIME, color: hex(0x2a2622) };
    b.open(() => b.frustum(hood, [0.15, 0, HZ - 0.05], [0.75, 0.32], [0.22, 0.2], fl + 1.25, fl + 2.0));
    b.box(hood, [chimney[0] - cx, fl + 2.15, chimney[2] - cz], [0.22, 0.2, 0.2]);
    b.box(kit.aged(M.laterite, 1.2), [chimney[0] - cx, (fl + 2.35 + chimney[1]) / 2, chimney[2] - cz], [0.2, (chimney[1] - fl - 2.35) / 2, 0.2]);
    b.box(SOOT, [chimney[0] - cx, chimney[1] + 0.02, chimney[2] - cz], [0.21, 0.025, 0.21]);
    // A tile laid on two bricks over the flue against the rain
    b.open(() => {
      for (const u of [-1, 1]) b.box(M.laterite, [chimney[0] - cx + u * 0.15, chimney[1] + 0.09, chimney[2] - cz], [0.04, 0.045, 0.08]);
      b.box(M.tile, [chimney[0] - cx, chimney[1] + 0.145, chimney[2] - cz], [0.24, 0.01, 0.2]);
    });

    // A plank shelf on the side wall: aluminium pots of three sizes nested, steel plates, jars
    b.open(() => {
      const sx = hx - 2 * T - 0.16;
      b.box(FRAME, [sx, fl + 1.3, 0.3], [0.15, 0.015, 0.7]);

      for (let k = 0; k < 4; k++) {
        const rad = 0.08 + r() * 0.08;
        pot(sx - 0.02, fl + 1.315, -0.25 + k * 0.33, rad, rad * 1.2, r() < 0.4);
      }

      for (let k = 0; k < 5; k++) b.tube(M.steel, [sx, fl + 1.315 + k * 0.012, 0.85], 0.13, 0.13, 0.008, 12, { lean: () => [0, 0], cap: true });
      // The grinding stone (ammikkallu) in the corner on the floor: a granite slab and its roller
      b.box(M.granite, [hx - 2 * T - 0.25, fl + 0.06, hz - 2 * T - 0.35], [0.22, 0.06, 0.3]);
      b.bar(M.granite, [hx - 2 * T - 0.36, fl + 0.155, hz - 2 * T - 0.35], [hx - 2 * T - 0.14, fl + 0.155, hz - 2 * T - 0.35], 0.035);
    });
  });

  // ---- outside: laterite steps up to the door, the wash stone with the pots turned up to dry,
  // and the firewood stacked along the front wall under the eave
  const sx = cx - hx - 0.12;
  const drop = fl - ground(sx - 0.6, doorZ);
  // Steep, rises of ~20 cm, so the flight stays clear of the path between the two buildings
  const n = Math.max(1, Math.round(drop / 0.21) - 1);

  for (let i = 0; i < n; i++) {
    const top = fl - ((i + 1) * drop) / (n + 1);
    const bottom = fl - drop - 0.25;
    b.box(kit.aged(M.laterite, 0.8), [sx - 0.13 - i * 0.26, (top + bottom) / 2, doorZ], [0.13, (top - bottom) / 2, 0.45]);
  }

  {
    const wx = cx - hx - 0.45;
    const wz = doorZ + 1.0;
    const g = ground(wx, wz);
    b.box(kit.aged(M.laterite, 1), [wx, g + 0.1, wz], [0.3, 0.32, 0.45]);
    b.open(() => {
      b.box(M.granite, [wx, g + 0.44, wz], [0.32, 0.025, 0.47]);

      // Upturned to drain: a big pot, a middling one, a dented little one on its side
      const up = (px: number, pz: number, rad: number, tall: number) => {
        b.lathe(ALU, [px, g + 0.465, pz], [[rad * 0.92, 0], [rad * 0.88, 0.006], [rad * 0.96, tall * 0.15], [rad, tall * 0.65], [rad * 0.75, tall], [0, tall]], 14);
        b.lathe(SOOT, [px, g + 0.465 + tall * 0.55, pz], [[rad * 1.005, 0], [rad * 0.76, tall * 0.452], [0, tall * 0.455]], 14);
      };

      up(wx - 0.05, wz - 0.22, 0.17, 0.2);
      up(wx + 0.08, wz + 0.17, 0.12, 0.15);
      b.with({ at: [wx - 0.12, g + 0.53, wz + 0.25], yaw: 0.6 }, () => b.blob(ALU, [0, 0, 0], [0.07, 0.065, 0.05], 8, 4, 0.08));
      // A coir scrubber and a cake of bar soap
      b.blob(COIR, [wx + 0.2, g + 0.48, wz - 0.3], [0.05, 0.02, 0.04], 5, 3, 0.3);
      b.box({ color: hex(0x5a8a5a), roughness: 0.5, pattern: P.PLAIN }, [wx + 0.22, g + 0.475, wz - 0.12], [0.03, 0.01, 0.02]);
    });
  }

  {
    // Billets of fallen jungle wood split 40-60 cm and 11-15 cm thick, stacked ends out against
    // the front wall, ~1 m high, the top course thrown on anyhow
    const fz = cz + hz + 0.25;
    const g0 = ground(cx, fz);
    b.block([cx, g0 + 0.5, fz], [hx - 0.1, 0.5, 0.22]);
    b.open(() => {
      for (let row = 0; row < 8; row++) {
        for (let k = 0; k < 16; k++) {
          const lx = cx - hx + 0.2 + k * 0.155 + (row % 2) * 0.06 + (r() - 0.5) * 0.02;

          if (row === 7 && r() < 0.5) continue;
          const half = 0.055 + r() * 0.02;
          const at: V3 = [lx, Math.max(g0, ground(lx, fz)) + 0.06 + row * 0.12, fz + (r() - 0.5) * 0.05];
          b.with({ at, yaw: (r() - 0.5) * (row === 7 ? 0.8 : 0.12) }, () => b.box(r() < 0.2 ? kit.aged(M.wood, 1.5) : M.wood, [0, 0, 0], [half, 0.055 + r() * 0.01, 0.2 + r() * 0.08]));
        }
      }
    });
  }
}
