// Power along the lanes: poles, sagging wires, the service drops to the houses, the street tubes,
// and the temple's loudspeaker on its pipe.

import { Builder, hex, type Mat, P, type V3 } from '../../../render/geo.ts';
import type { Lamp } from '../temple.ts';
import { M } from '../../../content/world.ts';
import { heightAt, onRoad, pondQ, roadZ } from '../../terrain.ts';
import { inYard, LANES } from '../town.ts';
import { poleOffset, roadPoles } from '../street.ts';
import { CFL } from './shared.ts';

const POLE: Mat = { color: hex(0x8c8a84), roughness: 0.9, pattern: P.CONCRETE };

const INSULATOR: Mat = { color: hex(0xd8d4c8), roughness: 0.3, pattern: P.PLAIN };

/**
 * The temple's loudspeaker: a 50 mm GI pipe stood outside the front compound wall east of the
 * gopuram, wired to the coping, two grey reflex horns (the 25 W kind, a 0.38 m mouth, 0.45 m
 * long) clamped near its top at about 7 m, one aimed down the road toward the junction, one out
 * over the houses east, both tipped a little down; the cable dropping in a loop to the office.
 * Built open: the walker never reaches it behind the wall's pilasters.
 */
const TEMPLE_HORN = { x: 13.2, z: 17.62, height: 7.2 };

export function templeHorns(b: Builder) {
  const { x, z, height } = TEMPLE_HORN;
  const g = heightAt(x, z);
  const top = g + height;
  b.open(() => {
    b.tube(M.steel, [x, g, z], 0.03, 0.028, height, 6, { rings: 1 });
    // Tied to the wall's coping with wire, and capped
    b.box(M.dark, [x, g + 2.75, z - 0.08], [0.04, 0.03, 0.1]);
    b.lathe(M.steel, [x, top, z], [[0.04, 0], [0.04, 0.04], [0, 0.05]], 6);

    // West down the road to the junction and the bus stop, and east over the road's far houses
    for (const [ax, az, y] of [[-0.97, 0.24, top - 0.35], [0.8, 0.6, top - 0.85]] as const) {
      const n = Math.hypot(ax, az);
      const dx = ax / n;
      const dz = az / n;
      const dip = -0.18;
      // The clamp and bracket out from the pipe, then the horn from its driver back to the mouth
      const back: V3 = [x + dx * 0.12, y, z + dz * 0.12];
      b.bar(M.steel, [x, y, z], back, 0.012);
      const along = (t: number): V3 => [back[0] + dx * t, back[1] + dip * t, back[2] + dz * t];
      const ts = [0, 0.12, 0.2, 0.3, 0.38, 0.45];
      const rs = [0.07, 0.07, 0.05, 0.08, 0.14, 0.19];
      b.sweep(BATTEN, ts.map(along), rs, 10);
      // Its throat seen from in front: dark, the driver deep inside
      b.sweep(M.dark, ts.slice(2).reverse().map(along), rs.slice(2).reverse().map((v) => v - 0.006), 10);
      b.blob(BATTEN, along(0.02), [0.085, 0.085, 0.085], 8, 4);
    }

    // The cable down the pipe and away along the wall to the temple office
    b.bar(M.dark, [x + 0.04, top - 0.3, z], [x + 0.04, g + 2.9, z], 0.005);
    b.bar(M.dark, [x + 0.04, g + 2.9, z], [x - 1.6, g + 2.95, z - 0.3], 0.005);
  });
}

/** A wire hung between two points, sagging by `sag` in the middle. */
function wire(b: Builder, a: V3, c: V3, sag: number, radius = 0.006) {
  const pts: V3[] = [];

  for (let i = 0; i <= 10; i++) {
    const u = i / 10;
    pts.push([a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u - 4 * u * (1 - u) * sag, a[2] + (c[2] - a[2]) * u]);
  }

  b.sweep(M.dark, pts, pts.map(() => radius), 3);
}

/**
 * The KSEB line up each lane: a concrete pole every ~32 m on whichever side is clear of the
 * yards, a cross-arm and two wires; returns the tops of every pole (lane and road) for the
 * service wires to the houses.
 */
/**
 * The panchayat's street lights: a bare 40 W tube in an open batten on a bent GI pipe arm, ~5.6 m
 * up a KSEB pole and reaching out over the lane. Put up on every other pole and, as ever, one in
 * four dead; only `STREET_TUBES_LIT` of them throw light (the lamp budget), the rest dead or gone.
 */
const STREET_TUBE_EVERY = 2;

const STREET_TUBES_LIT = 6;

const DEAD_TUBE: Mat = { color: hex(0xc8c8c0), roughness: 0.3, pattern: P.PLAIN };

const BATTEN: Mat = { color: hex(0xb8b4a8), roughness: 0.6, pattern: P.PAINT };

function streetTube(b: Builder, side: number, lit: boolean, lamps: Lamp[], seed: number) {
  const ax = side * 1.15;
  b.open(() => {
    b.bar(M.steel, [side * 0.07, 5.45, 0], [side * 0.5, 5.62, 0], 0.021);
    b.bar(M.steel, [side * 0.5, 5.62, 0], [ax, 5.78, 0], 0.021);

    // Clamped to the pole with two GI straps
    for (const y of [5.35, 5.55]) b.box(M.steel, [0, y, 0], [0.085, 0.015, 0.075]);
    b.box(BATTEN, [ax, 5.74, 0], [0.035, 0.022, 0.63]);

    if (lit) b.box(CFL, [ax, 5.7, 0], [0.014, 0.014, 0.6]);
    else if (seed > 0.2) b.box(DEAD_TUBE, [ax, 5.7, 0], [0.014, 0.014, 0.6]);
  });

  if (lit) lamps.push({ position: b.worldPoint([ax, 5.55, 0]), color: [0.85, 0.95, 1], intensity: 3.6, range: 15, kind: 'tube', seed });
}

export function lanePower(b: Builder, lamps: Lamp[]): V3[] {
  let poles = 0;
  let fittings = 0;
  let litTubes = 0;

  const tops: V3[] = roadPoles.map(({ px }) => {
    const z = roadZ(px) + poleOffset;

    return [px, heightAt(px, z) + 8.1, z];
  });

  for (const l of LANES) {
    let prev: V3[] | null = null;
    let carry = 10;

    for (let i = 0; i + 1 < l.pts.length; i++) {
      const [ax, az] = l.pts[i]!;
      const [bx, bz] = l.pts[i + 1]!;
      const len = Math.hypot(bx - ax, bz - az);
      const dx = (bx - ax) / len;
      const dz = (bz - az) / len;
      let t = carry;

      for (; t < len; t += 32) {
        const px = ax + dx * t;
        const pz = az + dz * t;
        const off = l.half + 1.0;

        const side = [1, -1].find((sd) => {
          const x = px - dz * sd * off;
          const z = pz + dx * sd * off;

          return !inYard(x, z, 0.4) && !onRoad(x, z, 1.5) && pondQ(x, z) > 1.3;
        });

        if (side === undefined) {
          prev = null;
          continue;
        }

        const x = px - dz * side * off;
        const z = pz + dx * side * off;
        const g = heightAt(x, z);
        let arm: V3[] = [];
        b.with({ at: [x, g, z], yaw: Math.atan2(dx, dz) }, () => {
          b.frustum(POLE, [0, 0, 0], [0.12, 0.09], [0.06, 0.05], -0.3, 7.4, 'top');
          b.box(M.steel, [0, 7.1, 0], [0.45, 0.03, 0.04]);

          for (const ix of [-0.35, 0.35]) b.lathe(INSULATOR, [ix, 7.13, 0], [[0, 0], [0.035, 0], [0.04, 0.04], [0.02, 0.06], [0.03, 0.09], [0, 0.11]], 8);
          arm = [-0.35, 0.35].map((ix) => b.worldPoint([ix, 7.22, 0]));

          if (poles++ % STREET_TUBE_EVERY === 1) {
            // One fitting in four dead, and no more lit than the budget
            const lit = litTubes < STREET_TUBES_LIT && fittings++ % 4 !== 3;
            streetTube(b, side, lit, lamps, ((poles * 0.137) % 1) * 0.45);

            if (lit) litTubes++;
          }
        });

        if (prev) for (let k = 0; k < 2; k++) wire(b, prev[k]!, arm[k]!, 0.45, 0.008);
        prev = arm;
        tops.push([x, g + 7.0, z]);
      }

      carry = t - len;
    }
  }

  return tops;
}

/** Each lit house's service wire, from the nearest pole within reach to its nearer front corner. */
export function serviceWires(b: Builder, tops: V3[], hooks: V3[][]) {
  for (const pair of hooks) {
    let best: { d: number; top: V3; hook: V3 } | null = null;

    for (const hook of pair) {
      for (const top of tops) {
        const d = Math.hypot(top[0] - hook[0], top[2] - hook[2]);

        if (d < 32 && (!best || d < best.d)) best = { d, top, hook };
      }
    }

    if (best) wire(b, best.top, best.hook, 0.15 + best.d * 0.012);
  }
}
