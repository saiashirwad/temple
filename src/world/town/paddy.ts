// The paddy (vayal) west of town at night in Thulavarsham: the earth bunds dividing the flooded
// plots (the water and the rice rows are the ground's shading, render/ground.ts, drawn from the
// same strips), the main bund and its coconut-log footbridge over the channel, the pump house
// with its one bulb, the LT line along the road, a scarecrow, a straw rick and, near the edge
// you look out from, young rice hill by hill. Seeded and baked with the town.

import { Builder, hex, P, type Mat, type V3 } from '../../render/geo.ts';
import { rng } from '../../math/random.ts';
import type { Lamp } from './temple.ts';
import { M, PADDY } from '../../content/world.ts';
import { BUND, CHANNEL, CROSS, MAIN_STRIP, PADDY_POLES, PUMP_HOUSE, RAGS, RICE_PATCHES, SCARECROW, STRAW, STRIPS, FIELD_YAW, fieldToWorld } from '../../content/paddy.ts';
import { heightAt, onRoad, roadZ } from '../terrain.ts';
import { poleOffset, roadPoles } from './street.ts';

const mat = (h: number, roughness: number, pattern: number, extra: Partial<Mat> = {}): Mat => ({ color: hex(h), roughness, pattern, ...extra });

// Bund clay: grey-brown alluvium, darker and wetter at the foot where the water stands. Concrete's
// tile gives it grain and the damp line its grime; the tint carries the mud.
const CLAY = [0x4e4034, 0x56473a, 0x463a30, 0x5a4a3a, 0x4a3e36].map((h) => mat(h, 0.9, P.CONCRETE));

// Grass and moss on the bund tops: the outcrop pattern's full moss coat; the trodden clay is paler
const SWARD = mat(0x3a4a26, 0.9, P.OUTCROP);
const TRODDEN = mat(0x6a5a48, 0.8, P.CONCRETE);

// Bund grass (Cynodon, sedges) and rice: blade colours, young rice a fresher yellow-green
const GRASS = [0x3f5426, 0x4a5c2a, 0x56602e, 0x354a22].map((h) => mat(h, 0.75, P.GRASS, { doubleSided: true }));
const RICE = [0x5d7a2c, 0x67822e, 0x52702a, 0x6e8a34].map((h) => mat(h, 0.7, P.GRASS, { doubleSided: true }));

// Split coconut trunk, weathered silver-brown, and the old wood of the scarecrow
const PALM_LOG = mat(0x6b5c4a, 0.8, P.WOOD);
const STICK = mat(0x5a4a38, 0.85, P.WOOD);

// Cement plaster over brick, a few years unpainted, and the brick where it has spalled
const PLASTER = mat(0x9a948a, 0.9, P.PLASTER);
const BRICK = [0x8a4a34, 0x7e4430, 0x94523a].map((h) => mat(h, 0.9, P.CONCRETE));

// Asbestos-cement sheet: pale grey, darkened by lichen and soot
const AC_SHEET = mat(0x8e8c84, 0.9, P.CONCRETE);
const DOOR = mat(0x3e5a4c, 0.6, P.PAINT);
const PVC = mat(0x5e6466, 0.45, P.PLAIN);
const WELL_WATER = mat(0x080c0b, 0.05, P.PLAIN);
const BULB: Mat = { color: [0, 0, 0], roughness: 1, emission: [12, 7, 2.6], pattern: P.BULB };
const POLE = mat(0x8c8a84, 0.9, P.CONCRETE);
const INSULATOR = mat(0xd8d4c8, 0.3, P.PLAIN);

// The scarecrow: a whitewashed pot, its face in soot, and a man's cast-off shirt and mundu
const POT = mat(0xcfc8b8, 0.8, P.PLASTER);
const SHIRT = [mat(0x5a6e8a, 0.9, P.CLOTH, { doubleSided: true }), mat(0x8a6a4a, 0.9, P.CLOTH, { doubleSided: true })];
const MUNDU = mat(0xb8b0a0, 0.9, P.CLOTH, { doubleSided: true });
const SACK = [mat(0xd8d4c8, 0.7, P.CLOTH, { doubleSided: true }), mat(0x9aa0a8, 0.6, P.CLOTH, { doubleSided: true })];

// Straw a season old: gold inside, weathered grey-brown on the outside of the rick
const STRAW_OLD = mat(0x7a6c52, 0.95, P.PLAIN);
const STRAW_FRESH = mat(0x9a8456, 0.95, P.PLAIN);

const unit = (n: V3): V3 => {
  const l = Math.hypot(n[0], n[1], n[2]) || 1;

  return [n[0] / l, n[1] / l, n[2] / l];
};

const C = Math.cos(FIELD_YAW);
const S = Math.sin(FIELD_YAW);

/** Builder yaw that turns local +z along field direction (du, dv). */
const yawAlong = (du: number, dv: number) => Math.atan2(du * C - dv * S, du * S + dv * C);
const flat = (x: number, z: number) => Math.hypot((x - PADDY.x) / PADDY.rx, (z - PADDY.z) / PADDY.rz) < 0.86 && !onRoad(x, z, 4.5);
const vMain = STRIPS[MAIN_STRIP];

/** How far field point (u, v) is from the nearest bund's centre line, for keeping things off them. */
export function bundDistance(u: number, v: number) {
  let best = Infinity;

  for (const s of STRIPS) best = Math.min(best, Math.abs(v - s));
  const i = STRIPS.findIndex((s, k) => k + 1 < STRIPS.length && v >= s && v < STRIPS[k + 1]!);

  if (i >= 0) {
    const { span, off, skew } = CROSS[i]!;
    const w = (u - off - skew * v) / span;
    best = Math.min(best, (0.5 - Math.abs(w - Math.floor(w) - 0.5)) * span);
  }

  return Math.min(best, Math.abs(Math.abs(u - CHANNEL.u) - CHANNEL.bank));
}

/** Things standing on the field that the bunds and rice keep clear of: u, v, radius. */
const KEEP: [number, number, number][] = [
  [PUMP_HOUSE.u, PUMP_HOUSE.v, 2.2],
  [PUMP_HOUSE.u + 2.6, PUMP_HOUSE.v - 0.5, 1.0],
  [STRAW.u, STRAW.v, STRAW.r + 0.6],
];

const kept = (u: number, v: number) => KEEP.some(([ku, kv, r]) => Math.hypot(u - ku, v - kv) < r);

/** Builds the paddy into the village's builder `b`; returns its one lamp. */
export function buildPaddy(b: Builder) {
  const r = rng(53);
  const lamps: Lamp[] = [];
  const pick = <T>(list: readonly T[]) => list[Math.floor(r() * list.length)]!;

  /** A tuft of grass blades at field-world point `at`, leaning out from the bund by `out`. */
  const tuft = (at: V3, out: [number, number], n: number, list: Mat[], tall: number) => {
    const m = pick(list);

    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const lean = 0.25 + r() * 0.35;
      const h = tall * (0.6 + r() * 0.5);
      const w = 0.006 + r() * 0.006;
      const dx = out[0] * 0.5 + Math.cos(a) * lean;
      const dz = out[1] * 0.5 + Math.sin(a) * lean;
      const bx = at[0] + Math.cos(a) * 0.03;
      const bz = at[2] + Math.sin(a) * 0.03;
      // A tapering blade as a quad closed to a point, lit as a crown is (from above)
      b.card(m, [bx - Math.sin(a) * w, at[1], bz + Math.cos(a) * w], [bx + Math.sin(a) * w, at[1], bz - Math.cos(a) * w], [bx + dx * h, at[1] + h, bz + dz * h], [bx + dx * h, at[1] + h, bz + dz * h], unit([dx * 0.3, 1, dz * 0.3]));
    }
  };

  /**
   * A bund along field direction (du, dv) from (u0, v0), `len` long, laid in pieces each a little
   * off line, height and width, skipping where `skip(u, v)` says, the field ends, or the road is.
   */
  const bund = (u0: number, v0: number, du: number, dv: number, len: number, dims: { top: number; base: number; height: number }, tufts: number, skip: (u: number, v: number) => boolean) => {
    const yaw = yawAlong(du, dv);
    let wob = (r() - 0.5) * 0.1;

    // The runs of it that stand: sampled every 25 cm, broken where the field ends, at the road,
    // the channel and whatever stands in the way, then laid in pieces of about BUND.piece
    const ok = (t: number) => {
      const [x, z] = fieldToWorld(u0 + du * t, v0 + dv * t);

      return flat(x, z) && !skip(u0 + du * t, v0 + dv * t) && !kept(u0 + du * t, v0 + dv * t);
    };

    const pieces: { t: number; step: number }[] = [];
    let start = -1;

    for (let t = 0; t < len + 0.26; t += 0.25) {
      const here = t <= len && ok(t);

      if (here && start < 0) start = t;

      if (!here && start >= 0) {
        // From half a sample before the first that stands to half one past the last
        const run = Math.min(t - 0.125, len) - Math.max(start - 0.125, 0);

        if (run >= 0.5) {
          const n = Math.max(1, Math.round(run / BUND.piece));

          for (let i = 0; i < n; i++) pieces.push({ t: Math.max(start - 0.125, 0) + (i + 0.5) * (run / n), step: run / n });
        }

        start = -1;
      }
    }

    for (const { t, step } of pieces) {
      const u = u0 + du * t;
      const v = v0 + dv * t;
      wob = wob * 0.6 + (r() - 0.5) * 0.08;
      const [x, z] = fieldToWorld(u - dv * wob, v + du * wob);
      const h = dims.height * (0.88 + r() * 0.24);
      const top = dims.top * (0.85 + r() * 0.3);
      const base = dims.base * (0.9 + r() * 0.2);
      const half = step / 2 + 0.06;
      const y = PADDY.y;

      b.with({ at: [x, y, z], yaw: yaw + (r() - 0.5) * 0.03 }, () => {
        b.frustum(pick(CLAY), [0, 0, 0], [base, half], [top, half], -0.12, h);

        if (dims === BUND.main) {
          // Feet have worn a bare line of clay down the middle of the main bund, wandering a little
          const path = 0.13 + r() * 0.05;
          const o = (r() - 0.5) * 0.12;
          b.quad(SWARD, [-top, h, -half], [o - path, h, -half], [o - path, h, half], [-top, h, half], [0, 1, 0]);
          b.quad(TRODDEN, [o - path, h - 0.005, -half], [o + path, h - 0.005, -half], [o + path, h - 0.005, half], [o - path, h - 0.005, half], [0, 1, 0]);
          b.quad(SWARD, [o + path, h, -half], [top, h, -half], [top, h, half], [o + path, h, half], [0, 1, 0]);
        } else {
          b.quad(SWARD, [-top, h, -half], [top, h, -half], [top, h, half], [-top, h, half], [0, 1, 0]);
        }
      });

      // Grass along both shoulders, thicker where people don't tread (the edges, not the middle)
      for (let k = 0; k < tufts * step; k++) {
        const along = (r() - 0.5) * step;
        const side = r() < 0.5 ? -1 : 1;
        const across = side * (top + r() * (base - top) * 0.8);
        const ox = Math.cos(yaw) * across + Math.sin(yaw) * along;
        const oz = -Math.sin(yaw) * across + Math.cos(yaw) * along;
        const lift = h * (1 - (Math.abs(across) - top) / Math.max(base - top, 0.01));
        b.open(() => tuft([x + ox, y + Math.max(lift, 0.02), z + oz], [Math.cos(yaw) * side, -Math.sin(yaw) * side], 2 + Math.floor(r() * 2), GRASS, 0.22));
      }
    }
  };

  const inChannel = (v: number) => v > CHANNEL.v0 - 0.5 && v < CHANNEL.v1 + 0.5;

  // ---- the bunds: strip lines along u, the main one wide; cross bunds in each strip
  STRIPS.forEach((v, i) => {
    const main = i === MAIN_STRIP;
    const gap = main ? CHANNEL.half + 0.05 : CHANNEL.bank + BUND.bank.base * 0.6;
    bund(-PADDY.rx, v, 1, 0, PADDY.rx * 2, main ? BUND.main : BUND.field, main ? 1.4 : 0.35, (u) => inChannel(v) && Math.abs(u - CHANNEL.u) < gap + 0.2);
  });

  for (let i = 0; i + 1 < STRIPS.length; i++) {
    const v0 = STRIPS[i]! + BUND.field.base * 0.6;
    const v1 = STRIPS[i + 1]! - BUND.field.base * 0.6;
    const { span, off, skew } = CROSS[i]!;

    for (let u = off - Math.ceil((PADDY.rx + 10 - off) / span) * span; u < PADDY.rx + 10; u += span) {
      // Its line is u + skew * v, so it runs along (skew, 1), normalised
      const k = Math.hypot(skew, 1);
      bund(u + skew * v0, v0, skew / k, 1 / k, (v1 - v0) * k, BUND.field, 0.35, (uu, vv) => inChannel(vv) && Math.abs(uu - CHANNEL.u) < CHANNEL.bank + 1);
    }
  }

  // ---- the channel's banks, broken where the main bund crosses it
  for (const side of [-1, 1]) {
    bund(CHANNEL.u + side * CHANNEL.bank, CHANNEL.v0, 0, 1, CHANNEL.v1 - CHANNEL.v0, BUND.bank, 0.9, (_, v) => Math.abs(v - vMain) < BUND.main.base + 0.1);
  }

  // ---- the footbridge: two split coconut trunks laid across the channel where it cuts the main
  // bund, flat face up, worn pale along the middle where feet go, their ends bedded in the clay
  {
    const len = CHANNEL.half * 2 + 1.1;

    for (const [k, off] of [[0, -0.16], [1, 0.17]] as const) {
      const ra = 0.13 + r() * 0.03;
      const pts: V3[] = [];
      const radii: number[] = [];

      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        const [x, z] = fieldToWorld(CHANNEL.u - len / 2 + len * t, vMain + off + (r() - 0.5) * 0.02);
        pts.push([x, PADDY.y + BUND.main.height - ra * 0.55 - Math.sin(t * Math.PI) * 0.03, z]);
        // Trunks taper and the top one is a little thicker at one end
        radii.push(ra * (1 + (k ? 0.08 : -0.06) * (t - 0.5)));
      }

      b.open(() => b.sweep(PALM_LOG, pts, radii, 7));
    }

    // What the walker stands on: one plank-like block over both logs
    const [x, z] = fieldToWorld(CHANNEL.u, vMain);
    b.with({ at: [x, PADDY.y, z], yaw: yawAlong(1, 0) }, () => b.block([0, BUND.main.height - 0.08, 0], [0.36, 0.08, len / 2]));
  }

  // ---- rice hill by hill near the edge you look out from: hand-planted ~20 cm apart in rows
  // that wander, a few leaves drawn for each hill's tillers, 25-40 cm high a month after transplanting
  for (const p of RICE_PATCHES) {
    for (let u = p.u0; u < p.u1; u += 0.2) {
      for (let v = p.v0; v < p.v1; v += 0.2) {
        const uu = u + (r() - 0.5) * 0.08;
        const vv = v + (r() - 0.5) * 0.06 + Math.sin(u * 0.7) * 0.05;

        if (bundDistance(uu, vv) < 0.5 || r() < 0.06) continue;
        const [x, z] = fieldToWorld(uu, vv);
        b.open(() => tuft([x, PADDY.y + 0.015, z], [0, 0], 3 + Math.floor(r() * 2), RICE, 0.34));
      }
    }
  }

  pumpHouse(b, r, lamps);
  scarecrow(b, r);
  straw(b, r);
  poles(b);

  return { lamps };
}

/** The pump house by the channel's head: plastered brick, an AC-sheet lean-to roof, a steel door, one bulb. */
function pumpHouse(b: Builder, r: () => number, lamps: Lamp[]) {
  const { w, d, h } = PUMP_HOUSE;
  const [x, z] = fieldToWorld(PUMP_HOUSE.u, PUMP_HOUSE.v);
  const g = Math.min(heightAt(x, z), PADDY.y);
  const t = 0.115; // half of a 9-inch brick wall
  const floor = 0.3;

  b.with({ at: [x, g, z], yaw: -FIELD_YAW }, () => {
    // Plinth of rubble and cement, the walls on it
    b.box(M.concrete, [0, floor / 2 - 0.15, 0], [w / 2 + 0.12, floor / 2 + 0.15, d / 2 + 0.12], 'y-');
    const y0 = floor;
    const wallH = h - floor;
    const mid = y0 + wallH / 2;
    b.box(PLASTER, [0, mid + 0.12, -d / 2 + t], [w / 2, wallH / 2 + 0.12, t], 'y-');

    for (const s of [-1, 1]) b.box(PLASTER, [s * (w / 2 - t), mid + 0.03, 0], [t, wallH / 2 + 0.03, d / 2 - 2 * t], 'y-');
    // The front, with a door 0.8 m wide and 1.85 m high
    const dw = 0.4;
    const dh = 1.85;

    for (const s of [-1, 1]) b.box(PLASTER, [s * (dw + (w / 2 - dw) / 2), mid, d / 2 - t], [(w / 2 - dw) / 2, wallH / 2, t], 'y-');
    b.box(PLASTER, [0, y0 + dh + (wallH - dh) / 2, d / 2 - t], [dw, (wallH - dh) / 2, t]);
    // The steel door, shut and padlocked, its paint gone to rust at the foot
    b.box(DOOR, [0, y0 + dh / 2, d / 2 - t * 0.6], [dw - 0.02, dh / 2, 0.02]);
    b.box(mat(0x5a3a26, 0.8, P.STEEL), [0, y0 + 0.12, d / 2 - t * 0.6 + 0.005], [dw - 0.02, 0.12, 0.02]);
    b.open(() => {
      b.box(M.steel, [dw - 0.12, y0 + 1.0, d / 2 - t * 0.6 + 0.03], [0.07, 0.02, 0.01]);
      b.box(M.brass, [dw - 0.08, y0 + 0.95, d / 2 - t * 0.6 + 0.045], [0.025, 0.03, 0.012]);
    });

    // Plaster spalled off a corner of the side facing the channel, the brick courses showing
    b.open(() => {
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 3; col++) {
          const bz = -0.3 + col * 0.235 + (row % 2) * 0.11;
          b.box(BRICK[Math.floor(r() * BRICK.length)]!, [-w / 2 - 0.004, y0 + 0.35 + row * 0.085, bz], [0.006, 0.036, 0.11]);
        }
      }
    });

    // A small ventilator high on the back wall: an opening and three bars
    b.open(() => {
      b.box(M.dark, [0, y0 + wallH - 0.35, -d / 2 - 0.003], [0.22, 0.12, 0.004]);

      for (const bx of [-0.11, 0, 0.11]) b.box(M.steel, [bx, y0 + wallH - 0.35, -d / 2 - 0.01], [0.006, 0.12, 0.006]);
    });

    // The lean-to roof of corrugated AC sheet, high at the back, run over the front for the rain,
    // two laterite stones on it against the wind
    const over = 0.35;
    const front = d / 2 + over;
    const back = -d / 2 - 0.15;
    const yFront = h + 0.02;
    const yBack = h + 0.34;
    const W = w / 2 + 0.2;

    const sheet = (u: number, v: number, lift: number): V3 => {
      const sx = (u - 0.5) * 2 * W;
      const sz = back + (front - back) * v;

      // 146 mm pitch, 48 mm deep, the profile Everest and Charminar sheets have
      return [sx, yBack + (yFront - yBack) * v + Math.sin((sx / 0.146) * Math.PI * 2) * 0.024 + lift, sz];
    };

    b.open(() => {
      b.surface(AC_SHEET, Math.round((W * 2) / 0.146) * 4, 2, (u, v) => sheet(u, v, 0));
      b.surface(AC_SHEET, Math.round((W * 2) / 0.146) * 4, 2, (u, v) => sheet(u, v, -0.006), true);

      for (const [sx, sv] of [[-0.5, 0.35], [0.6, 0.6]] as const) {
        const p = sheet(0.5 + sx / (2 * W), sv, 0);
        b.box(M.lateriteDark, [p[0], p[1] + 0.07, p[2]], [0.16, 0.07, 0.1]);
      }
    });
    b.block([0, (yFront + yBack) / 2, (front + back) / 2], [W, 0.05, (front - back) / 2]);

    // The starter box and meter board beside the door, a conduit up to where the service wire comes in
    b.box(mat(0x6a6e6a, 0.5, P.STEEL), [-dw - 0.38, y0 + 1.45, d / 2 + 0.05], [0.16, 0.2, 0.06]);
    b.box(mat(0x2e2e2e, 0.5, P.PLAIN), [-dw - 0.38, y0 + 1.82, d / 2 + 0.035], [0.12, 0.1, 0.04]);
    b.open(() => {
      b.bar(PVC, [-dw - 0.38, y0 + 1.92, d / 2 + 0.03], [-dw - 0.38, h - 0.02, d / 2 + 0.03], 0.012);
      b.lathe(INSULATOR, [-dw - 0.38, h + 0.04, d / 2 + 0.18], [[0, 0], [0.03, 0], [0.035, 0.035], [0.018, 0.05], [0, 0.07]], 6);
    });

    // One bare bulb on a bracket over the door, left on all night to keep thieves off the motor
    const bulbAt: V3 = [0.25, h - 0.18, d / 2 + 0.14];
    b.open(() => {
      b.bar(M.steel, [0.25, h - 0.08, d / 2 + 0.01], [0.25, h - 0.08, d / 2 + 0.14], 0.01);
      b.lathe(mat(0x2a2725, 0.6, P.PLAIN), [bulbAt[0], bulbAt[1] + 0.05, bulbAt[2]], [[0.018, -0.04], [0.02, 0], [0.012, 0.05], [0, 0.05]], 8);
      b.seeded(0.27, () => b.blob(BULB, bulbAt, [0.03, 0.04, 0.03], 6, 4));
    });
    lamps.push({ position: b.worldPoint([bulbAt[0], bulbAt[1] - 0.06, bulbAt[2] + 0.05]), color: [1, 0.64, 0.32], intensity: 1.5, range: 9, kind: 'bulb', seed: 0.27 });

    // The delivery pipe out of the wall toward the channel and down into its outlet box
    const toChannel = CHANNEL.u - PUMP_HOUSE.u;
    const pz = CHANNEL.v1 - PUMP_HOUSE.v - 0.2;
    b.open(() => {
      b.sweep(PVC, [[-w / 2 + 0.1, y0 + 0.4, pz * 0.25], [-w / 2 - 0.4, y0 + 0.4, pz * 0.4], [toChannel + 0.5, y0 + 0.35, pz], [toChannel + 0.1, y0 + 0.3, pz], [toChannel, y0 + 0.05, pz]], [0.045, 0.045, 0.045, 0.045, 0.045], 8);

      for (const sx of [-w / 2 - 0.6, toChannel + 0.8]) b.box(BRICK[0]!, [sx, 0.17, pz * 0.6], [0.12, 0.17, 0.12]);
    });
    b.box(M.concrete, [toChannel, -0.02, pz], [0.5, 0.32, 0.45], 'y-');
    b.open(() => b.box(WELL_WATER, [toChannel, 0.26, pz], [0.4, 0.01, 0.35]));

    // The ring well it lifts from: a concrete ring standing 0.7 m proud, the suction pipe down into it
    const wx = 2.6;
    const wz = -0.5;
    b.lathe(M.concrete, [wx, -0.05, wz], [[0.62, 0], [0.66, 0], [0.66, 0.74], [0.62, 0.76], [0.56, 0.76], [0.56, 0.7]], 18);
    b.open(() => {
      b.disc(WELL_WATER, [wx, -0.4, wz], 0.56, 18, 1);
      b.sweep(PVC, [[w / 2 - 0.1, y0 + 0.3, -0.2], [w / 2 + 0.6, y0 + 0.3, -0.3], [wx - 0.1, 0.86, wz], [wx, 0.7, wz], [wx, -0.3, wz]], [0.04, 0.04, 0.04, 0.04, 0.04], 8);
    });
  });
}

/** The scarecrow: a pot with a soot face on a stick, an old shirt on a cross-piece, a torn mundu below. */
function scarecrow(b: Builder, r: () => number) {
  const [x, z] = fieldToWorld(SCARECROW.u, SCARECROW.v);
  const shirt = SHIRT[Math.floor(r() * SHIRT.length)]!;

  b.with({ at: [x, PADDY.y, z], yaw: SCARECROW.yaw }, () => {
    b.tube(STICK, [0, -0.3, 0], 0.03, 0.025, 2.1, 6, { lean: (v) => [v * 0.06, v * 0.02] });
    b.open(() => {
      // Cross-piece for the arms, tied on with coir
      b.bar(STICK, [-0.55, 1.28, 0.02], [0.55, 1.32, 0.02], 0.018);
      // The pot head, upside down on the stick top, whitewashed and painted with soot eyes and moustache
      b.lathe(POT, [0.07, 1.58, 0.03], [[0.04, 0.33], [0.1, 0.3], [0.15, 0.2], [0.16, 0.1], [0.12, 0.02], [0.08, 0]], 12);

      for (const s of [-1, 1]) b.blob(M.dark, [0.07 + s * 0.06, 1.77, 0.185], [0.025, 0.02, 0.01], 5, 3);
      b.bar(M.dark, [0.0, 1.71, 0.19], [0.14, 1.71, 0.19], 0.008);
      b.blob(M.woodRed, [0.07, 1.665, 0.185], [0.03, 0.012, 0.01], 5, 3);
      // The shirt hung on the cross-piece: body, sleeves out along the arms, sagging and torn short
      b.with({ at: [0.02, 0, 0.02], yaw: 0 }, () => {
        b.frustum(shirt, [0, 0, 0], [0.24, 0.06], [0.2, 0.07], 0.72, 1.32);

        for (const s of [-1, 1]) b.frustum(shirt, [s * 0.36, 0, 0], [0.16, 0.06], [0.16, 0.05], 1.12, 1.3);
      });
      // An old mundu tied round below, one end flapping loose
      b.frustum(MUNDU, [0.03, 0, 0.02], [0.2, 0.09], [0.17, 0.07], 0.28, 0.72);
    });
  });

  // Bird scarers: a split-bamboo stick in the plot with a rag or a strip of plastic sack hanging off it
  for (const [u, v] of RAGS) {
    const [sx, sz] = fieldToWorld(u, v);
    const h = 1.3 + r() * 0.4;
    const a = r() * Math.PI * 2;
    const lean = (r() - 0.5) * 0.12;
    const top: V3 = [sx + Math.cos(a) * lean, PADDY.y + h, sz + Math.sin(a) * lean];
    const hang = 0.35 + r() * 0.25;
    const w = 0.12 + r() * 0.1;
    const fx = Math.cos(a + 1.2) * w;
    const fz = Math.sin(a + 1.2) * w;
    b.open(() => {
      b.bar(STICK, [sx, PADDY.y - 0.2, sz], top, 0.012);
      b.card(SACK[Math.floor(r() * SACK.length)]!, top, [top[0] + fx, top[1] - 0.04, top[2] + fz], [top[0] + fx * 0.8, top[1] - hang, top[2] + fz * 0.8 + 0.03], [top[0] + 0.02, top[1] - hang * 0.8, top[2]], unit([-fz, 0.2 * w, fx]));
    });
  }
}

/** The straw rick: a beehive of last crop's straw round a centre pole, a plastic sheet pulled over the top. */
function straw(b: Builder, r: () => number) {
  const [x, z] = fieldToWorld(STRAW.u, STRAW.v);
  const y = heightAt(x, z);
  const { r: R, h } = STRAW;
  const prof: [number, number][] = [[R * 0.82, -0.1], [R * 0.97, 0.4], [R, 1.0], [R * 0.95, 1.6], [R * 0.78, 2.2], [R * 0.48, 2.7], [R * 0.16, h - 0.1], [0, h]];

  b.lathe(STRAW_OLD, [x, y, z], prof, 14);
  b.open(() => {
    b.tube(STICK, [x + 0.02, y + h - 0.3, z], 0.035, 0.03, 0.9, 6);
    // Black plastic sheet over the crown, weighed with a pot
    b.lathe(M.black, [x, y + h - 0.75, z], [[R * 0.42 + 0.03, 0], [R * 0.26, 0.4], [R * 0.08, 0.68], [0, 0.78]], 10);
    // Fresh gold straw where it has been pulled from at the foot, and loose straw scattered round
    b.box(STRAW_FRESH, [x + R * 0.9, y + 0.45, z + 0.2], [0.12, 0.35, 0.4]);

    for (let i = 0; i < 18; i++) {
      const a = r() * Math.PI * 2;
      const d = R + 0.1 + r() * 0.9;
      const sx = x + Math.cos(a) * d;
      const sz = z + Math.sin(a) * d;
      const l = 0.25 + r() * 0.35;
      const t = r() * Math.PI;
      b.bar(r() < 0.5 ? STRAW_FRESH : STRAW_OLD, [sx, y + 0.02, sz], [sx + Math.cos(t) * l, y + 0.03, sz + Math.sin(t) * l], 0.008);
    }
  });
}

/** The LT line along the road: concrete poles, a cross-arm and four wires, the service drop to the pump house. */
function poles(b: Builder) {
  const at = (px: number, local: V3): V3 => {
    const z = roadZ(px) + poleOffset;
    const y = heightAt(px, z);
    const yaw = -Math.atan2(roadZ(px + 1) - roadZ(px - 1), 2);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);

    return [px + local[0] * c + local[2] * s, y + local[1], z - local[0] * s + local[2] * c];
  };

  const arms = [-0.6, -0.2, 0.2, 0.6];
  // The town's last road pole, where this line carries on from
  const first = roadPoles.reduce((a, p) => (p.px < a ? p.px : a), Infinity);
  let prev: V3[] = arms.slice(0, 3).map((ix) => at(first, [ix, 8.24, 0]));

  PADDY_POLES.forEach((px, i) => {
    const z = roadZ(px) + poleOffset;
    const y = heightAt(px, z);
    const yaw = -Math.atan2(roadZ(px + 1) - roadZ(px - 1), 2);

    b.with({ at: [px, y, z], yaw }, () => {
      b.frustum(POLE, [0, 0, 0], [0.14, 0.1], [0.07, 0.06], -0.3, 8.4, 'top');

      for (let hy = 1.2; hy < 7.5; hy += 0.6) b.box(M.dark, [0, hy, 0.101 - (hy / 8.4) * 0.04], [0.03, 0.08, 0.01]);
      b.box(M.steel, [0, 8.1, 0], [0.7, 0.03, 0.04]);
      b.open(() => {
        for (const ix of arms) b.lathe(INSULATOR, [ix, 8.13, 0], [[0, 0], [0.035, 0], [0.04, 0.04], [0.02, 0.06], [0.03, 0.09], [0, 0.11]], 8);
      });
    });
    const tops = arms.map((ix) => at(px, [ix, 8.24, 0]));

    for (let k = 0; k < prev.length; k++) wire(b, prev[k]!, tops[k]!, 0.5 + k * 0.03, 0.01);
    prev = tops;

    // The service drop across the road to the pump house, from the pole nearest it
    if (i === 0) {
      const [hx, hz] = fieldToWorld(PUMP_HOUSE.u, PUMP_HOUSE.v);
      const c = Math.cos(-FIELD_YAW);
      const s = Math.sin(-FIELD_YAW);
      const lx = -0.4 - 0.38;
      const lz = PUMP_HOUSE.d / 2 + 0.18;
      const hook: V3 = [hx + lx * c + lz * s, Math.min(heightAt(hx, hz), PADDY.y) + PUMP_HOUSE.h + 0.1, hz - lx * s + lz * c];
      wire(b, tops[3]!, hook, 0.6, 0.006);
    }
  });

  // The dead end's stay wire, down to an anchor in the verge
  const last = PADDY_POLES[PADDY_POLES.length - 1]!;
  const top = at(last, [0, 7.6, 0]);
  const anchor = at(last - 3.2, [0, 0, 0]);
  b.open(() => b.bar(M.steel, top, [anchor[0], heightAt(anchor[0], anchor[2]) + 0.05, anchor[2]], 0.006));
}

function wire(b: Builder, a: V3, c: V3, sag: number, radius: number) {
  const pts: V3[] = [];

  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    pts.push([a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u - 4 * u * (1 - u) * sag, a[2] + (c[2] - a[2]) * u]);
  }

  b.sweep(M.dark, pts, pts.map(() => radius), 3);
}

