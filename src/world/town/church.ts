// The church on the east side of town, as the old Syrian Christian churches of central Kerala
// stand: a tall white baroque facade with pilasters, cornices and scrolls, a pediment carrying
// the bell and a cross lit in cold neon; a long tiled nave behind it with lower aisles; in front,
// the bronze-ringed flagstaff and the granite open-air cross (kalkurishu) with candles burning at
// its foot; a cemetery of white crosses at the back; and down at the road, the little glass
// wayside shrine (kurishady) with a tube light and candles.

import { Builder, hex, mapV3, P, type Mat, type V3 } from '../../render/geo.ts';
import { rng } from '../../math/random.ts';
import type { Lamp } from '../../render/flicker.ts';
import { M, ROAD } from '../../content/world.ts';
import { INTERIOR_CEILINGS, INTERIOR_FLOORS, WORSHIP, type InteriorLight } from '../../content/interiors.ts';
import { roofUnder, roofUnderY } from './house-shell.ts';
import { ceilingFan, nilavilakku, placeProp, switchBoard, tubeLight } from './interior-props.ts';
import { altar, altarRail, bookTable, offeringBox, candleStand, churchBench, floorMat, font, pulpit, retablo, rodTo, sanctuaryLamp, station, statue, stoup, W } from './worship-props.ts';
import { heightAt, roadZ } from '../terrain.ts';
import { CHURCH } from './town.ts';

const LIME: Mat = { color: hex(0xe9e4d6), roughness: 0.85, pattern: P.PLASTER };
const CREAM: Mat = { color: hex(0xd9cfb6), roughness: 0.85, pattern: P.PLASTER };
const GLASS: Mat = { color: hex(0x0a0c10), roughness: 0.1, pattern: P.GLASS };
const RED_GLOW: Mat = { color: [0, 0, 0], roughness: 1, emission: [0.9, 0.12, 0.05], pattern: P.BULB };
const NEON: Mat = { color: [0, 0, 0], roughness: 1, emission: [3.2, 4.6, 6.5], pattern: P.TUBE };
const TUBE: Mat = { color: [0, 0, 0], roughness: 1, emission: [5, 7, 7.5], pattern: P.TUBE };
const CANDLE: Mat = { color: hex(0xe8e0c8), roughness: 0.5, pattern: P.PLAIN };
const GRAVE: Mat = { color: hex(0xd4d0c4), roughness: 0.8, pattern: P.CONCRETE };
const DOOR: Mat = { color: hex(0x3a1c10), roughness: 0.5, pattern: P.LACQUER };
const DADO: Mat = { color: hex(0x8a9a86), roughness: 0.6, pattern: P.PAINT };
const CRUET: Mat = { color: hex(0xb8c0c0), roughness: 0.06, pattern: P.PLAIN };

/** A flat pane facing +z: a rectangle with a round arch on top, `w` wide, `h` to the springing. */
export function archPane(b: Builder, mat: Mat, x: number, y: number, z: number, w: number, h: number) {
  b.box(mat, [x, y + h / 2, z], [w / 2, h / 2, 0.01]);
  const n = 8;

  for (let i = 0; i < n; i++) {
    const a0 = Math.PI * (i / n);
    const a1 = Math.PI * ((i + 1) / n);
    b.tri(mat, [x, y + h, z + 0.01], [x + Math.cos(a0) * w / 2, y + h + Math.sin(a0) * w / 2, z + 0.01], [x + Math.cos(a1) * w / 2, y + h + Math.sin(a1) * w / 2, z + 0.01], [0, 0, 1]);
  }
}

/** A round window facing +z. */
function rose(b: Builder, mat: Mat, frame: Mat, x: number, y: number, z: number, r: number) {
  const n = 16;

  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    b.tri(mat, [x, y, z], [x + Math.cos(a0) * r, y + Math.sin(a0) * r, z], [x + Math.cos(a1) * r, y + Math.sin(a1) * r, z], [0, 0, 1]);
    b.bar(frame, [x + Math.cos(a0) * r, y + Math.sin(a0) * r, z + 0.03], [x + Math.cos(a1) * r, y + Math.sin(a1) * r, z + 0.03], 0.05);
  }

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI;
    b.bar(frame, [x - Math.cos(a) * r, y - Math.sin(a) * r, z + 0.02], [x + Math.cos(a) * r, y + Math.sin(a) * r, z + 0.02], 0.025);
  }
}

export function buildChurch(b: Builder) {
  const lamps: Lamp[] = [];
  const { x: X, z: Z, hx, hz } = CHURCH;
  const g = (x: number, z: number) => heightAt(X + x, Z + z);
  // The church floor, a little above the highest ground under it
  let top = -Infinity;

  for (const x of [-8, 0, 8]) for (const z of [-15, -4, 9]) top = Math.max(top, g(x, z));
  const F = top + 0.6;
  const gy = (x: number, z: number) => g(x, z) - F;

  const light = (p: V3, color: V3, intensity: number, range: number, kind: Lamp['kind'], seed = 0.3) =>
    lamps.push({ position: [X + p[0], F + p[1], Z + p[2]], color, intensity, range, kind, seed });

  b.with({ at: [X, F, Z], yaw: 0 }, () => {
    const NW = 4.8;
    const AW = 7.6;
    const z0 = -14;
    const fz = 8;
    // The platform and its steps, carried back under the apse
    const pz0 = z0 - 4.6;
    const pz1 = fz + 3;
    // The laterite mass and its granite skin are felt as one block, up to the skin's top
    b.open(() => {
      b.box(M.laterite, [0, -2.5, (pz0 + pz1) / 2], [AW + 0.6, 2.5, (pz1 - pz0) / 2], 'y-');
      b.box(M.granite, [0, 0.02, (pz0 + pz1) / 2], [AW + 0.6, 0.03, (pz1 - pz0) / 2]);
    });
    b.block([0, -2.475, (pz0 + pz1) / 2], [AW + 0.6, 2.525, (pz1 - pz0) / 2]);

    for (let i = 0; i < 4; i++) b.box(M.granite, [0, (-i * 0.15 - 1.6) / 2, fz + 3.15 + i * 0.32], [4, (1.6 - i * 0.15) / 2, 0.16], 'y-');
    // ---- the nave and aisles as a building one walks into (docs/research/kerala-church-mosque-
    // interiors.md): an arcade of plastered pillars and round arches down each side carrying the
    // clerestory wall, the tiles seen from inside on their rafters and king-post trusses, lower
    // aisles under lean-to roofs, the chancel raised behind its rail in the apse with the gilded
    // retablo filling its end wall, and the nave furnished for an ordinary weeknight
    const C = WORSHIP.church;
    const ceil = INTERIOR_CEILINGS.tileRafters;
    const r = rng(83);
    const FL = 0.05;
    const WT = 0.4;
    const AT = 0.5;
    const PL = C.plate;
    const AH = 4.7;
    const zA = z0 + 0.15;
    const bay = (fz - zA) / C.bays;
    const pillarsZ = Array.from({ length: C.bays - 1 }, (_, i) => zA + (i + 1) * bay);
    const bayMid = Array.from({ length: C.bays }, (_, i) => zA + (i + 0.5) * bay);
    const xwAt = (s: number) => s * (AW - WT);
    // The underside of the nave's tiles over x (the gable roof's slope, sag ignored), and of an aisle's
    const naveUnder = (x: number) => roofUnderY([0, 0, (z0 + fz) / 2 - 0.3], [NW + 0.8, (fz - z0) / 2 + 0.3], [0.1, (fz - z0) / 2 + 0.3], 7.4, 11.0, 0.05, x, 0) - 0.01;
    const aisleRoof = (x: number) => 6.6 - ((Math.abs(x) - (NW - 0.05)) * 2.3) / (AW + 0.6 - NW + 0.05);
    const lampOf = (l: InteriorLight, at: V3, seed: number) => lamps.push({ position: at, color: [l.color[0], l.color[1], l.color[2]], intensity: l.intensity, range: l.range, kind: l.kind, seed });

    b.roof(M.tile, [0, 0, (z0 + fz) / 2 - 0.3], [NW + 0.8, (fz - z0) / 2 + 0.3], [0.1, (fz - z0) / 2 + 0.3], 7.4, 11.0, { sag: 0.05, rows: 6, sides: [1, 3] });
    roofUnder(b, ceil.underside, ceil.timber, [0, 0, (z0 + fz) / 2 - 0.3], [NW + 0.8, (fz - z0) / 2 + 0.3], [0.1, (fz - z0) / 2 + 0.3], 7.4, 11.0, 0.05, 6, true, [1, 3]);
    b.tri(LIME, [-NW, 7.5, z0], [NW, 7.5, z0], [0, 10.8, z0], [0, 0, -1]);

    // The floors: mosaic down the nave, worn red oxide in the aisles, the coir runner up the middle
    b.open(() => {
      b.plane(INTERIOR_FLOORS.mosaic, [-NW + AT / 2, FL + 0.002, zA], [NW - AT / 2, FL + 0.002, zA], [NW - AT / 2, FL + 0.002, fz], [-NW + AT / 2, FL + 0.002, fz], [0, 1, 0]);

      for (const s of [-1, 1]) b.plane(INTERIOR_FLOORS.redOxideWorn, [s * (NW - AT / 2), FL + 0.002, z0 + 0.4], [s * (AW - WT), FL + 0.002, z0 + 0.4], [s * (AW - WT), FL + 0.002, fz], [s * (NW - AT / 2), FL + 0.002, fz], [0, 1, 0]);
      b.plane({ color: hex(0x6a2a1e), roughness: 0.9, pattern: P.CLOTH, doubleSided: true }, [-0.55, FL + 0.007, C.chancelFront], [0.55, FL + 0.007, C.chancelFront], [0.55, FL + 0.007, fz - 0.3], [-0.55, FL + 0.007, fz - 0.3], [0, 1, 0]);
    });

    for (const s of [-1, 1]) {
      const xi = s * (NW - AT / 2);
      const xo = s * (NW + AT / 2);

      // The arcade: pillars on moulded bases, round arches between them, responds at the ends
      for (const z of pillarsZ) {
        b.lathe(M.granite, [s * NW, FL, z], [[0.44, 0], [0.44, 0.22], [0.38, 0.3], [0, 0.3]], 12);
        b.lathe(LIME, [s * NW, FL + 0.3, z], [[0.36, 0], [C.pillarR, 0.12], [C.pillarR * 0.96, C.spring - 0.6], [0, C.spring - 0.6]], 12);
        b.open(() => b.lathe(CREAM, [s * NW, FL + C.spring - 0.3, z], [[0.3, 0], [0.36, 0.08], [0.33, 0.12], [0.44, 0.22], [0.46, 0.3], [0, 0.3]], 12));
      }

      for (const z of [zA + 0.12, fz - 0.12]) b.box(CREAM, [s * NW, C.spring / 2, z], [AT / 2 + 0.04, C.spring / 2, 0.12]);
      const Ra = bay / 2 - 0.3;
      const yTop = C.spring + Ra + 0.25;
      b.box(LIME, [s * NW, (yTop + PL) / 2, (zA + fz) / 2], [AT / 2, (PL - yTop) / 2, (fz - zA) / 2]);
      b.open(() => {
        for (const zm of bayMid) {
          const n = 8;
          const c = Array.from({ length: n + 1 }, (_, i): [number, number] => [zm - Math.cos((Math.PI * i) / n) * Ra, C.spring + Math.sin((Math.PI * i) / n) * Ra]);
          const L: [number, number] = [zm - bay / 2, yTop];
          const R: [number, number] = [zm + bay / 2, yTop];

          for (const x of [xi, xo]) {
            const out: V3 = [Math.sign(x - s * NW), 0, 0];
            const p = (q: [number, number]): V3 => [x, q[1], q[0]];

            for (let i = 0; i < n; i++) b.tri(LIME, p(i < n / 2 ? L : R), p(c[i]!), p(c[i + 1]!), out);
            b.tri(LIME, p(L), p(c[n / 2]!), p(R), out);
            b.tri(LIME, p(L), p([zm - bay / 2, C.spring]), p(c[0]!), out);
            b.tri(LIME, p(R), p([zm + bay / 2, C.spring]), p(c[n]!), out);
          }

          for (let i = 0; i < n; i++) {
            const a = (Math.PI * (i + 0.5)) / n;
            const [za, ya] = c[i]!;
            const [zb, yb] = c[i + 1]!;
            b.plane(CREAM, [xi, ya, za], [xo, ya, za], [xo, yb, zb], [xi, yb, zb], [0, -Math.sin(a), Math.cos(a)]);
          }

          // The clerestory window over the bay, painted inside and out
          b.with({ at: [xo, 0, zm], yaw: (s * Math.PI) / 2 }, () => archPane(b, GLASS, 0, 6.65, 0.01, 0.6, 0.35));
          b.with({ at: [xi, 0, zm], yaw: (-s * Math.PI) / 2 }, () => archPane(b, GLASS, 0, 6.65, 0.01, 0.6, 0.35));
        }

        // The wall carried up on the inside to the tiles, and the teak plate along its top
        b.plane(LIME, [xi - s * 0.002, PL, zA], [xi - s * 0.002, PL, fz], [xi - s * 0.002, naveUnder(xi), fz], [xi - s * 0.002, naveUnder(xi), zA], [-s, 0, 0]);
        b.box(ceil.timber, [s * (NW - AT / 2 - 0.09), PL + 0.08, (zA + fz) / 2], [0.09, 0.08, (fz - zA) / 2]);
      });

      // ---- the aisle: its outer wall, the lean-to's underside on rafters, the back wall up to it
      const xw = s * (AW - WT);
      b.box(LIME, [s * (AW - WT / 2), AH / 2, (z0 + fz) / 2], [WT / 2, AH / 2, (fz - z0) / 2]);
      b.plane(M.tile, [s * (NW - 0.05), 6.6, z0 - 0.3], [s * (NW - 0.05), 6.6, fz - 0.2], [s * (AW + 0.6), 4.3, fz - 0.2], [s * (AW + 0.6), 4.3, z0 - 0.3], [s * 0.4, 1, 0]);
      b.box(LIME, [s * (AW - WT + NW + AT / 2) / 2, AH / 2, z0 + 0.2], [(AW - WT - NW - AT / 2) / 2, AH / 2, 0.2]);
      b.open(() => {
        const y = (x: number) => aisleRoof(x) - 0.03;
        b.plane(ceil.underside, [xo, y(xo), z0 + 0.4], [xw, y(xw), z0 + 0.4], [xw, y(xw), fz], [xo, y(xo), fz], [-s * 0.6, -1, 0]);
        b.plane(LIME, [xw - s * 0.002, AH, z0 + 0.4], [xw - s * 0.002, AH, fz], [xw - s * 0.002, y(xw), fz], [xw - s * 0.002, y(xw), z0 + 0.4], [-s, 0, 0]);

        for (const [zz, face] of [[z0 + 0.4, 1], [z0, -1]] as const) b.quad(LIME, [xo, AH - 0.01, zz], [xw, AH - 0.01, zz], [xw, y(xw), zz], [xo, y(xo), zz], [0, 0, face]);

        for (let z = z0 + 0.9; z < fz - 0.2; z += 0.9) b.bar(ceil.timber, [xo, y(xo) - 0.05, z], [xw, y(xw) - 0.05, z], 0.04);
        b.bar(ceil.timber, [(xo + xw) / 2, y((xo + xw) / 2) - 0.1, z0 + 0.4], [(xo + xw) / 2, y((xo + xw) / 2) - 0.1, fz], 0.05);
        // A dado of grey-green oil paint to 1.2 m, where shoulders and benches rub
        b.plane(DADO, [xw - s * 0.003, FL, z0 + 0.4], [xw - s * 0.003, FL, fz], [xw - s * 0.003, 1.2, fz], [xw - s * 0.003, 1.2, z0 + 0.4], [-s, 0, 0]);
      });

      // Windows between the buttresses, painted inside and out; the buttresses at the pillar lines
      bayMid.forEach((z, i) => {
        b.with({ at: [s * AW, 0, z], yaw: (s * Math.PI) / 2 }, () => {
          archPane(b, i === 0 ? RED_GLOW : GLASS, 0, 1.2, 0.01, 1.0, 1.9);
          b.box(CREAM, [0, 1.15, 0.06], [0.65, 0.05, 0.08]);
        });
        b.with({ at: [xw, 0, z], yaw: (-s * Math.PI) / 2 }, () => {
          archPane(b, GLASS, 0, 1.2, 0.012, 1.0, 1.9);
          b.open(() => b.box(CREAM, [0, 1.15, 0.05], [0.6, 0.04, 0.05]));
        });
      });

      for (const z of pillarsZ) b.box(CREAM, [s * (AW + 0.15), 2.0, z], [0.2, 2.0, 0.3]);

      // Trusses over each pair of pillars: the tie beam, king post, principals and struts
      if (s > 0) {
        b.open(() => {
          for (const z of pillarsZ) {
            const top = naveUnder(0) - 0.1;
            b.box(ceil.timber, [0, PL + 0.2, z], [NW - AT / 2, 0.1, 0.08]);
            b.box(ceil.timber, [0, (PL + 0.3 + top) / 2, z], [0.08, (top - PL - 0.3) / 2, 0.08]);

            for (const k of [-1, 1]) {
              const x0 = k * (NW - AT / 2 - 0.1);
              b.bar(ceil.timber, [x0, PL + 0.3, z], [0, top, z], 0.07);
              b.bar(ceil.timber, [0, PL + 0.5, z], [x0 * 0.5, (PL + 0.3 + top) / 2 - 0.05, z], 0.05);
            }
          }
        });
      }
    }

    // ---- the chancel: the arch wall, the half-round apse, its painted ceiling, the raised floor
    const zc = z0 - 0.05;
    const archAt = (x: number) => -1.07 + Math.sqrt(7.27 * 7.27 - x * x) + FL;

    for (const s of [-1, 1]) b.box(LIME, [s * (4.0 + NW + AT / 2) / 2, PL / 2, zc], [(NW + AT / 2 - 4.0) / 2, PL / 2, 0.2]);
    b.open(() => {
      const xs = Array.from({ length: 11 }, (_, i) => -4.0 + i * 0.8);

      for (let i = 0; i < 10; i++) {
        const xa = xs[i]!;
        const xb = xs[i + 1]!;

        for (const [z, face] of [[zc + 0.2, 1], [zc - 0.2, -1]] as const) b.quad(LIME, [xa, archAt(xa), z], [xb, archAt(xb), z], [xb, PL, z], [xa, PL, z], [0, 0, face]);
        b.quad(CREAM, [xa, archAt(xa), zc - 0.2], [xb, archAt(xb), zc - 0.2], [xb, archAt(xb), zc + 0.2], [xa, archAt(xa), zc + 0.2], [0, -1, 0]);
      }

      // The gable carried up inside over the arch, to the tiles
      const xg = NW - AT / 2;
      b.quad(LIME, [-xg, PL - 0.01, zc + 0.2], [xg, PL - 0.01, zc + 0.2], [xg, naveUnder(xg), zc + 0.2], [-xg, naveUnder(xg), zc + 0.2], [0, 0, 1]);
      b.tri(LIME, [-xg, naveUnder(xg), zc + 0.2], [xg, naveUnder(xg), zc + 0.2], [0, naveUnder(0), zc + 0.2], [0, 0, 1]);
      // A gilt band round the arch's face, as many are picked out
      b.sweep(M.gold, xs.map((x): V3 => [x, archAt(x) + 0.08, zc + 0.22]), xs.map(() => 0.04), 4);
    });

    // The apse walls, eight flat faces round a half circle, and its ceiling: night blue with gilt stars
    for (let k = 0; k < 8; k++) {
      const a = ((k + 0.5) / 8) * Math.PI;
      const rm = 4.125 * Math.cos(Math.PI / 16);
      b.with({ at: [Math.cos(a) * rm, 0, z0 - Math.sin(a) * rm], yaw: a + Math.PI / 2 }, () => b.box(LIME, [0, 3.2, 0], [4.125 * Math.sin(Math.PI / 16) + 0.03, 3.2, 0.125]));
    }

    b.open(() => {
      const y = C.apseCeiling;

      for (let k = 0; k < 8; k++) {
        const a0 = (k / 8) * Math.PI;
        const a1 = ((k + 1) / 8) * Math.PI;
        b.tri(W.blue, [0, y, zc - 0.2], [Math.cos(a0) * 4.02, y, z0 - Math.sin(a0) * 4.02], [Math.cos(a1) * 4.02, y, z0 - Math.sin(a1) * 4.02], [0, -1, 0]);
      }

      for (let i = 0; i < 22; i++) {
        const a = r() * Math.PI;
        const d = 0.4 + r() * 3.4;
        const sx = Math.cos(a) * d;
        const sz = z0 - 0.3 - Math.sin(a) * d;
        b.tri(M.gold, [sx - 0.05, y - 0.005, sz], [sx + 0.05, y - 0.005, sz], [sx, y - 0.005, sz + 0.08], [0, -1, 0]);
        b.tri(M.gold, [sx - 0.05, y - 0.005, sz + 0.05], [sx + 0.05, y - 0.005, sz + 0.05], [sx, y - 0.005, sz - 0.03], [0, -1, 0]);
      }
    });

    // The chancel floor, three risers up, marble on top, the rail on its edge with the gap open
    const CH = FL + C.riser * C.risers;
    const platZ = C.chancelFront - 0.3 * (C.risers - 1);

    for (let i = 1; i < C.risers; i++) {
      const zf = C.chancelFront - 0.3 * (i - 1);
      b.box(M.granite, [0, FL + (C.riser * i) / 2, zf - 0.15], [NW - AT / 2, (C.riser * i) / 2, 0.15], 'y-');
    }

    for (const [za, zb, hw] of [[platZ, zA, NW - AT / 2], [zA, zc - 0.2, 4.0], [zc - 0.2, z0 - 1.5, 3.9], [z0 - 1.5, C.retabloZ, 3.3]] as const) {
      b.box(M.marble, [0, (FL + CH) / 2, (za + zb) / 2], [hw, (CH - FL) / 2, Math.abs(za - zb) / 2], 'y-');
    }

    altarRail(b, [0, CH, C.railZ], NW - AT / 2 - 0.02, C.railGate, C.railH);
    retablo(b, r, [0, CH, C.retabloZ], C.retabloHW, 0, C.apseCeiling - CH - 0.02, C.saint);
    altar(b, r, [0, CH, C.retabloZ + 0.85]);
    lampOf(C.lights.sanctuary, sanctuaryLamp(b, [1.75, CH + 2.4, C.retabloZ + 1.7], C.apseCeiling, 0.07), 0.07);

    // The tall brass nilavilakku either side of the altar, unlit on a weeknight, as Kerala churches keep them
    for (const s of [-1, 1]) nilavilakku(b, r, [s * 2.0, CH, C.retabloZ + 1.0], 0, { height: 1.35, lit: false });
    // The credence table with the cruets and the brass bell
    b.with({ at: [-2.9, CH, z0 - 0.6], yaw: Math.PI / 2 - 0.5 }, () => {
      b.box(W.darkTeak, [0, 0.42, 0], [0.4, 0.42, 0.22]);
      b.open(() => {
        b.box(W.linen, [0, 0.845, 0], [0.42, 0.005, 0.24]);
        b.lathe(W.brass, [0.2, 0.85, 0], [[0.05, 0], [0.06, 0.04], [0.03, 0.09], [0.012, 0.12], [0.02, 0.2], [0, 0.2]], 8);

        for (const x of [-0.15, -0.05]) b.lathe(CRUET, [x, 0.85, 0.05], [[0.03, 0], [0.03, 0.08], [0.012, 0.12], [0, 0.12]], 6);
      });
    });

    // ---- the nave furnished: mats in front, benches behind, the side altars, pulpit, stations
    const pulpitZ = pillarsZ[1]!;

    for (const z of C.matRows) {
      for (const s of [-1, 1]) {
        for (const k of [0, 1]) {
          if (s < 0 && k === 1 && z > pulpitZ - 1.9 && z < pulpitZ + 1.1) continue;
          const x = s * (C.walk + 0.85 + k * 1.72 + (r() - 0.5) * 0.08);
          floorMat(b, r, [x, FL, z + (r() - 0.5) * 0.12], (r() - 0.5) * 0.06, 0.82, 0.45, C.mats[Math.floor(r() * C.mats.length)]!);
        }
      }
    }

    for (const z of C.benchRows) for (const s of [-1, 1]) churchBench(b, r, [s * (C.walk + 1.68), FL, z], Math.PI, 3.3);

    // Benches along the aisle walls for the old, under the windows
    for (const s of [-1, 1]) for (const z of [-6.5, -1.5, 2.6]) churchBench(b, r, [s * (AW - WT - 0.3), FL, z], (-s * Math.PI) / 2, 2.0, false);

    // Mary at the end of the left aisle, St Thomas at the right, a stand of candles before each
    statue(b, r, [-6.1, FL, z0 + 0.95], 0, C.mary, true);
    statue(b, r, [6.1, FL, z0 + 0.95], 0, C.saint, false);
    lampOf(C.lights.candles, candleStand(b, r, [-6.1, FL, z0 + 2.1], 0, 0.27), 0.27);
    candleStand(b, r, [6.1, FL, z0 + 2.1], 0, 0.29);

    pulpit(b, r, [-NW + C.pillarR + 0.02, FL, pulpitZ], Math.PI / 2);

    // The Stations of the Cross, I to VII down the right wall from the chancel, VIII to XIV back up the left
    const stops = [...pillarsZ, fz - 0.55];
    stops.forEach((z, i) => {
      station(b, r, [xwAt(1), FL, z], -Math.PI / 2, i + 1);
      station(b, r, [xwAt(-1), FL, stops[stops.length - 1 - i]!], Math.PI / 2, 8 + i);
    });

    // By the door: the font on the left, the stoups, the side table with the books and rosaries
    font(b, [-6.0, FL, fz - 1.4]);

    for (const s of [-1, 1]) stoup(b, [s * 1.55, FL, fz], Math.PI);
    bookTable(b, r, [2.9, FL, fz], Math.PI);
    offeringBox(b, r, [NW + C.pillarR + 0.24, FL, pillarsZ[pillarsZ.length - 1]! + 0.1], 0);
    // A plastic chair the sacristan left by the table
    placeProp(b, r, 'plasticChair', [3.9, FL, fz - 0.9], Math.PI + 0.4);

    // Fans on long rods from the tie beams, all stopped; tubes on the pillars, all but the door's off
    for (const z of pillarsZ.filter((_, i) => i % 2 === 0)) for (const x of [-2.4, 2.4]) ceilingFan(b, r, [x, PL + 0.1, z], 0, { rod: rodTo(PL + 0.1, C.fanY) });
    pillarsZ.forEach((z, i) => {
      for (const s of [-1, 1]) {
        if ((i + (s > 0 ? 1 : 0)) % 2) continue;
        tubeLight(b, r, [s * (NW - AT / 2), FL, z], (-s * Math.PI) / 2, { lit: false, y: 5.4 });
        tubeLight(b, r, [xwAt(s), FL, z], (-s * Math.PI) / 2, { lit: false, y: 3.4 });
      }
    });
    tubeLight(b, r, [-2.3, FL, fz], Math.PI, { lit: true, y: 3.0, seed: 0.33 });
    b.with({ at: [-2.3, FL, fz], yaw: Math.PI }, () => lampOf(C.lights.door, b.worldPoint([0, 2.8, 0.4]), 0.33));
    switchBoard(b, r, [-3.2, FL, fz], Math.PI);

    // The apse's half cone of tiles (only the half behind the chancel arch: the nave is open in front)
    for (let k = 0; k < 16; k++) {
      const a0 = (k / 16) * Math.PI;
      const a1 = ((k + 1) / 16) * Math.PI;
      const P3 = (a: number, rr: number, y: number): V3 => [Math.cos(a) * rr, y, z0 - Math.sin(a) * rr];
      b.plane(M.tile, P3(a0, NW + 0.1, 6.4), P3(a1, NW + 0.1, 6.4), P3(a1, 0.3, 8.6), P3(a0, 0.3, 8.6), [Math.cos((a0 + a1) / 2), 1, -Math.sin((a0 + a1) / 2)]);
    }

    // ---- the facade: wider and far taller than the nave, in three bays
    const FD = 0.7;
    const front = fz + FD;
    // The front wall with the great door's opening through it, 2.2 m wide and 3.35 m to the lintel
    const DW = 1.1;
    const DH = 3.35;

    for (const s of [-1, 1]) b.box(LIME, [(s * (AW + 0.3 + DW)) / 2, 4.5, fz + FD / 2], [(AW + 0.3 - DW) / 2, 4.5, FD / 2]);
    b.box(LIME, [0, (DH + 9) / 2, fz + FD / 2], [DW, (9 - DH) / 2, FD / 2]);
    b.open(() => {
      for (const s of [-1, 1]) b.box(M.teak, [s * (DW - 0.04), DH / 2, fz + FD / 2], [0.04, DH / 2, FD / 2 + 0.01]);
      b.box(M.teak, [0, DH - 0.04, fz + FD / 2], [DW, 0.04, FD / 2 + 0.01]);
    });

    // Its two teak leaves: the left shut, the right swung in against the wall, the door ajar
    // after the rosary while the sacristan tidies up
    const leaf = (at: V3, yaw: number) => b.with({ at, yaw }, () => {
      b.box(DOOR, [0, (DH - 0.1) / 2 + 0.05, 0], [0.5, (DH - 0.1) / 2, 0.045]);
      b.open(() => {
        for (const face of [-1, 1]) for (const [py, ph] of [[0.75, 0.55], [2.3, 0.75]] as const) b.box({ ...DOOR, color: mapV3(DOOR.color, (v) => v * 1.25) }, [0, py + 0.05, face * 0.05], [0.36, ph / 2, 0.008]);
        b.bar(M.brass, [-0.42, 1.1, 0.06], [-0.42, 1.3, 0.06], 0.015);
      });
    });

    leaf([-0.54, 0, fz + 0.12], 0);
    leaf([1.02 + 0.5 * 0.17, 0, fz + 0.05 - 0.5 * 0.985], Math.atan2(0.985, 0.17));
    b.box(LIME, [0, 11.2, fz + FD / 2], [NW + 0.3, 2.2, FD / 2]);

    // The scrolls that step the sides in to the centre
    for (const s of [-1, 1]) {
      b.with({ at: [s * (NW + 1.4), 9.8, fz + FD / 2], yaw: 0 }, () => {
        b.sweep(CREAM, [[s * 1.6, -0.6, 0], [s * 1.1, 0.2, 0], [s * 0.3, 0.9, 0], [-s * 0.6, 1.3, 0], [-s * 1.2, 2.5, 0]], [0.32, 0.3, 0.28, 0.26, 0.2], 6);
        b.blob(CREAM, [s * 1.55, -0.55, 0], [0.35, 0.35, 0.36], 8, 6);
      });
      b.lathe(CREAM, [s * (AW + 0.05), 9.0, fz + FD / 2], [[0.3, 0], [0.22, 0.2], [0.28, 0.5], [0.1, 0.9], [0.12, 1.1], [0, 1.4]], 10);
    }

    // Pilasters and cornices, drawn proud of the wall
    for (const x of [-AW, -NW, -1.8, 1.8, NW, AW]) {
      const tall = Math.abs(x) < NW + 0.1;
      b.box(CREAM, [x, (tall ? 13.2 : 8.8) / 2, front + 0.08], [0.32, (tall ? 13.2 : 8.8) / 2, 0.1]);
      b.box(CREAM, [x, 0.35, front + 0.14], [0.4, 0.35, 0.16]);
    }

    for (const [y, w2] of [[4.6, AW + 0.4], [8.9, AW + 0.45], [13.3, NW + 0.45]] as const) {
      b.box(CREAM, [0, y, front + 0.18], [w2, 0.1, 0.22]);
      b.box(CREAM, [0, y + 0.18, front + 0.12], [w2 - 0.05, 0.08, 0.15]);
    }

    // The pediment with the bell hung in an open arch under it, the cross over all
    b.tri(LIME, [-NW - 0.3, 13.4, front], [NW + 0.3, 13.4, front], [0, 15.9, front], [0, 0, 1]);
    b.bar(CREAM, [-NW - 0.5, 13.35, front + 0.2], [0, 16.05, front + 0.2], 0.12);
    b.bar(CREAM, [NW + 0.5, 13.35, front + 0.2], [0, 16.05, front + 0.2], 0.12);
    archPane(b, M.dark, 0, 10.6, front + 0.02, 1.4, 1.2);
    b.lathe(M.bronze, [0, 11.0, front - 0.25], [[0, 0.75], [0.12, 0.72], [0.2, 0.5], [0.26, 0.15], [0.34, 0], [0, 0.05]], 12);
    b.box(M.wood, [0, 11.85, front - 0.25], [0.7, 0.05, 0.05]);
    b.box(CREAM, [0, 16.2, front - 0.3], [0.4, 0.3, 0.4]);
    b.seeded(0.12, () => {
      b.box(NEON, [0, 17.4, front - 0.3], [0.07, 0.95, 0.07]);
      b.box(NEON, [0, 17.75, front - 0.3], [0.5, 0.07, 0.07]);
    });
    light([0, 17.6, front + 0.6], [0.6, 0.8, 1], 2.0, 9, 'tube', 0.12);
    // Doors: the great arched door in the centre, smaller ones in the side bays
    archPane(b, DOOR, 0, DH, front + 0.01, 2.4, 0.05);
    b.box(CREAM, [0, DH + 0.06, front + 0.06], [1.35, 0.08, 0.06]);

    for (const s of [-1, 1]) {
      archPane(b, DOOR, s * 4.6, 0.05, front + 0.01, 1.4, 2.4);
      // Niches with the saints, and windows above them
      archPane(b, M.dark, s * 3.2, 5.4, front + 0.01, 0.9, 1.6);
      b.lathe(LIME, [s * 3.2, 5.45, front - 0.05], [[0.2, 0], [0.18, 0.6], [0.15, 1.1], [0.1, 1.3], [0.11, 1.45], [0, 1.6]], 8);
      archPane(b, GLASS, s * 6.0, 5.4, front + 0.01, 0.9, 1.8);
    }

    rose(b, GLASS, CREAM, 0, 7.0, front + 0.02, 1.1);
    // The facade's floodlight from the yard, and the warm light over the door
    light([0, 3.2, front + 1.6], [1, 0.82, 0.6], 3.5, 11, 'bulb', 0.2);
    b.blob({ color: [0, 0, 0], roughness: 1, emission: [12, 8, 4], pattern: P.BULB }, [0, 3.6, front + 0.35], [0.08, 0.08, 0.08], 6, 4);

    // ---- in the yard: the flagstaff and the open-air granite cross with its candles
    const yz = fz + 4.2;
    const FX = -5.5;
    b.box(M.granite, [FX, gy(FX, yz) + 0.35, yz], [0.7, 0.4, 0.7]);
    b.lathe(M.granite, [FX, gy(FX, yz) + 0.75, yz], [[0.55, 0], [0.4, 0.2], [0.3, 0.45], [0.2, 0.5], [0, 0.5]], 12);
    b.tube(M.bronze, [FX, gy(FX, yz) + 1.2, yz], 0.16, 0.08, 11, 10, { rings: 1 });

    for (let y = 1.6; y < 11.5; y += 0.55) b.lathe(M.bronze, [FX, gy(FX, yz) + y, yz], [[0, 0], [0.2 - y * 0.009, 0.02], [0.2 - y * 0.009, 0.08], [0, 0.1]], 10);
    b.box(M.bronze, [FX, gy(FX, yz) + 12.5, yz], [0.04, 0.35, 0.04]);
    b.box(M.bronze, [FX, gy(FX, yz) + 12.6, yz], [0.2, 0.04, 0.04]);
    const kz = yz + 4;
    const kg = gy(0, kz);

    for (let i = 0; i < 3; i++) b.box(M.granite, [0, kg + 0.2 + i * 0.4, kz], [1.5 - i * 0.4, 0.2 + (i === 0 ? 0.3 : 0), 1.5 - i * 0.4]);
    b.lathe(M.granite, [0, kg + 1.2, kz], [[0.4, 0], [0.5, 0.15], [0.3, 0.35], [0.2, 0.6], [0, 0.6]], 12);
    b.box(M.granite, [0, kg + 3.0, kz], [0.14, 1.3, 0.14]);
    b.box(M.granite, [0, kg + 3.6, kz], [0.7, 0.14, 0.14]);

    for (const [x, y] of [[0, 4.35], [0.75, 3.6], [-0.75, 3.6]] as const) b.blob(M.granite, [x, kg + y, kz], [0.12, 0.12, 0.12], 6, 4);
    // The candle stand at its foot: rows of thin white candles, most still burning
    b.box(M.steel, [0, kg + 0.75, kz + 1.35], [0.9, 0.02, 0.18]);

    for (const s of [-1, 1]) b.box(M.steel, [s * 0.85, kg + 0.38, kz + 1.35], [0.02, 0.38, 0.02]);
    b.seeded(0.27, () => {
      for (let i = 0; i < 11; i++) {
        const x = -0.8 + i * 0.16;
        const h = 0.08 + ((i * 7) % 5) * 0.03;
        const zz = kz + 1.3 + (i % 2) * 0.08;
        b.tube(CANDLE, [x, kg + 0.77, zz], 0.012, 0.012, h, 6, { rings: 1, cap: true });

        if (i % 4 !== 3) b.flame(M.flame, [x, kg + 0.77 + h, zz], 0.04);
      }
    });
    light([0, kg + 1.0, kz + 1.5], [1, 0.62, 0.28], 1.2, 5, 'oil', 0.27);

    // Candles stuck straight onto the granite where the stand is full, as people do on a feast
    // night: on the bottom step's ledge either side of the stand and on the second step, standing
    // in their own wax. Years of it lie pooled and layered on the stone, run in tongues over the
    // step edges, and the risers behind the flames are smoked black.
    {
      const wr = rng(29);
      const WAX: Mat[] = [0xd8d0b4, 0xc8bc98, 0xb8a888, 0x9a8a6a].map((h) => ({ color: hex(h), roughness: 0.4, pattern: P.PLAIN }));

      // The tops of the bottom and second steps, their half sizes, and the front edge
      const ledges = [
        { y: kg + 0.7, half: 1.5, inner: 1.1 },
        { y: kg + 0.8, half: 1.1, inner: 0.7 },
      ];

      b.open(() => {
        for (const [li, l] of ledges.entries()) {
          // Soot on the riser above the ledge, thickest in the middle where the most burn
          const riser = l.inner;
          const sh = li === 0 ? 0.1 : 0.4;

          // (three layers of the stone's own surface, each smaller and darker, so it fades out at the edges)
          for (let k = 0; k < 3; k++) {
            const sm: Mat = { ...M.granite, color: mapV3(M.granite.color, (v) => v * (0.72 - k * 0.17)) };
            const wdt = riser * (0.85 - k * 0.2);
            const top = l.y + sh * (1 - k * 0.25);
            const zz = kz + riser + 0.003 + k * 0.0015;
            b.quad(sm, [-wdt, l.y + 0.002, zz], [wdt, l.y + 0.002, zz], [wdt * 0.6, top, zz], [-wdt * 0.6, top, zz], [0, 0, 1]);
          }

          // The pooled wax, old layers under newer ones
          for (let i = 0; i < (li === 0 ? 26 : 14); i++) {
            const x = (wr() * 2 - 1) * (l.half - 0.08);
            const z = l.inner + 0.05 + wr() * (l.half - l.inner - 0.1);
            const rad = 0.04 + wr() * 0.1;
            b.blob(WAX[Math.floor(wr() * WAX.length)]!, [x, l.y, kz + z], [rad, 0.006 + wr() * 0.008, rad * (0.6 + wr() * 0.5)], 6, 2, 0, true);
          }

          // Drips run over the front edge and down the riser below
          for (let i = 0; i < (li === 0 ? 9 : 6); i++) {
            const x = (wr() * 2 - 1) * (l.half - 0.1);
            const len = 0.04 + wr() * (li === 0 ? 0.18 : 0.1);
            b.box(WAX[Math.floor(wr() * 2)]!, [x, l.y - len / 2, kz + l.half + 0.004], [0.008 + wr() * 0.012, len / 2, 0.004]);
          }
        }

        // Candles on the stone: thin white ones and fat ones from the parish shop, most burnt low
        b.seeded(0.31, () => {
          for (let i = 0; i < 22; i++) {
            const l = ledges[i < 15 ? 0 : 1]!;
            let x = (wr() * 2 - 1) * (l.half - 0.1);

            // Not under the steel stand, which stands on the bottom ledge
            if (l === ledges[0] && Math.abs(x) < 0.95) x = Math.sign(x || 1) * (0.95 + wr() * 0.45);
            const z = kz + l.inner + 0.08 + wr() * (l.half - l.inner - 0.16);
            const fat = wr() < 0.25;
            const rad = fat ? 0.022 : 0.011;
            const h = (fat ? 0.04 : 0.02) + wr() * (fat ? 0.12 : 0.14);
            b.blob(WAX[0]!, [x, l.y, z], [rad * 2.2, 0.008, rad * 2.2], 6, 2, 0, true);
            b.tube(CANDLE, [x, l.y, z], rad, rad * 0.92, h, 6, { rings: 1, cap: true });

            if (wr() < 0.7) b.flame(M.flame, [x, l.y + h, z], fat ? 0.05 : 0.04);
          }
        });

        // Jasmine and marigold left at the foot of the cross, and an empty candle packet
        for (let i = 0; i < 9; i++) {
          const x = (wr() - 0.5) * 1.2;
          const flower: Mat = { color: hex(i % 3 ? 0xe8a020 : 0xe8e4d4), roughness: 0.7, pattern: P.FLOWER };
          b.blob(flower, [x, kg + 1.21, kz + 0.45 + wr() * 0.2], [0.03, 0.02, 0.03], 5, 2);
        }

        b.box({ color: hex(0xc83a2a), roughness: 0.6, pattern: P.PLAIN }, [1.2, kg + 0.71, kz + 1.4], [0.05, 0.008, 0.03]);
      });
      light([1.25, kg + 0.95, kz + 1.4], [1, 0.6, 0.26], 0.45, 3, 'oil', 0.31);
    }

    // ---- the lourdes grotto by the side of the yard: a cave of heaped rough granite, Mary in
    // white with a blue sash in its mouth, candles and a cold tube over its mouth, as every parish has one
    {
      const GX = 6.3;
      const GZ = yz - 0.6;
      const gg0 = gy(GX, GZ);
      const rr = rng(53);
      b.with({ at: [GX, gg0, GZ], yaw: -0.5 }, () => {
        b.block([0, 0.9, -0.55], [1.45, 0.9, 0.45]);

        // The rocks, smaller toward the crown, leaving an arched mouth ~1.0 m wide and 1.6 m high
        for (let i = 0; i < 26; i++) {
          const a = Math.PI * (i / 25);
          const ring = i % 2 === 0 ? 1.0 : 1.35;
          const size = 0.42 - Math.sin(a) * 0.16 + rr() * 0.1;
          b.blob(M.granite, [Math.cos(a) * ring * 0.85, 0.15 + Math.sin(a) * ring * 1.45, -0.15 - rr() * 0.3], [size * 1.1, size * 0.85, size], 6, 4, 0.35);
        }

        b.blob(M.granite, [0, 0.1, -0.55], [1.6, 0.55, 0.7], 7, 4, 0.3);
        b.box(M.dark, [0, 0.95, -0.62], [0.55, 0.8, 0.02]);
        // The statue on its ledge, 0.9 m tall
        b.box(M.granite, [0, 0.42, -0.4], [0.3, 0.06, 0.18]);
        b.lathe(LIME, [0, 0.48, -0.4], [[0.13, 0], [0.12, 0.3], [0.1, 0.55], [0.08, 0.68], [0.04, 0.72], [0.055, 0.78], [0.05, 0.86], [0, 0.9]], 10);
        b.box({ color: hex(0x3a6ab8), roughness: 0.85, pattern: P.PLASTER }, [0, 0.95, -0.36], [0.1, 0.012, 0.07]);
        b.blob(LIME, [0, 1.33, -0.36], [0.05, 0.06, 0.05], 6, 4);
        // Candles on a steel tray at its foot, a short tube over the mouth
        b.box(M.steel, [0, 0.42, 0.25], [0.45, 0.015, 0.12]);
        b.seeded(0.17, () => {
          for (let i = 0; i < 7; i++) {
            const x = -0.36 + i * 0.12;
            const h = 0.06 + ((i * 5) % 4) * 0.03;
            b.tube(CANDLE, [x, 0.435, 0.25], 0.011, 0.011, h, 6, { rings: 1, cap: true });

            if (i % 3 !== 1) b.flame(M.flame, [x, 0.435 + h, 0.25], 0.035);
          }
        });
        b.box(NEON, [0, 1.95, -0.3], [0.2, 0.015, 0.015]);
      });
      light([GX, gg0 + 0.8, GZ + 0.5], [1, 0.62, 0.28], 0.7, 3.5, 'oil', 0.17);
      light([GX, gg0 + 1.8, GZ], [0.5, 0.65, 1], 0.5, 3.5, 'bulb', 0.17);
    }

    // ---- the cemetery at the back, crosses in rows, no two graves alike. All Souls' Day (2 Nov)
    // was four weeks ago: most graves were limewashed for it and still carry its candle stubs and
    // the brown of its flowers; the old ones nobody tends are blackened by monsoon mould, leaning,
    // an arm broken; two are fresh, a mound of red earth under a painted wooden cross and the
    // funeral's wreaths; on a few, someone has lit candles tonight
    const cr = rng(61);
    const WAX: Mat = { color: hex(0xd0c8ac), roughness: 0.4, pattern: P.PLAIN };
    const WITHERED: Mat[] = [0x6a4a22, 0x7a5430, 0x5a3a1e].map((h) => ({ color: hex(h), roughness: 0.85, pattern: P.FLOWER }));
    const WREATH: Mat[] = [0xe8e4d4, 0xe8a020, 0xb02a2a, 0xe0dcc8].map((h) => ({ color: hex(h), roughness: 0.7, pattern: P.FLOWER }));
    const FERN: Mat = { color: hex(0x2e4a22), roughness: 0.8, pattern: P.PLAIN };
    const RIBBON: Mat = { ...M.cloth, color: hex(0xe8e4dc) };
    const EARTH: Mat = { ...M.laterite, color: mapV3(M.laterite.color, (v) => v * 0.8) };
    const fresh = new Set([5, 18]);
    const lit = [5, 13, 22];

    // A cross, square in section, leaning by `lean` (metres at the top, along x), an arm broken off if `broken`
    const cross = (mat: Mat, ht: number, arm: number, lean: number, broken: boolean, t = 0.055) => {
      b.bar(mat, [0, 0, 0], [lean, ht, 0], t);
      const ay = ht * 0.72;
      const ax = lean * 0.72;
      b.bar(mat, [ax - (broken ? 0.06 : arm), ay, 0], [ax + arm, ay, 0], t);
    };

    // Wax and stubs on a slab's head end, some burning tonight
    const candles = (x: number, y: number, z: number, n: number, burning: boolean) => {
      for (let k = 0; k < n; k++) {
        const cx = x + (k - (n - 1) / 2) * 0.09 + (cr() - 0.5) * 0.03;
        const cz = z + (cr() - 0.5) * 0.08;
        const h = burning ? 0.07 + cr() * 0.08 : 0.01 + cr() * 0.04;
        b.blob(WAX, [cx, y, cz], [0.03 + cr() * 0.02, 0.005, 0.03], 6, 2, 0, true);
        b.tube(CANDLE, [cx, y, cz], 0.011, 0.01, h, 6, { rings: 1, cap: true });

        if (burning) b.flame(M.flame, [cx, y + h, cz], 0.035);
      }
    };

    // (beside the church, west of its plinth: the apse now reaches back almost to the wall)
    for (let i = 0; i < 7; i++) {
      for (let j = 0; j < 4; j++) {
        const n = i * 4 + j;
        const x = -hx + 1.0 + j * 1.45 + (cr() - 0.5) * 0.2;
        const z = -hz + 2 + i * 2.2 + (cr() - 0.5) * 0.25;
        const gg = gy(x, z);
        const age = fresh.has(n) ? 0 : cr();
        const child = cr() < 0.12 ? 0.6 : 1;
        const burning = lit.includes(n);
        const seed = 0.36 + lit.indexOf(n) * 0.03;

        if (fresh.has(n)) {
          // Red earth heaped long, not yet settled, a white-painted wooden cross with the name on a black band
          b.blob(EARTH, [x, gg + 0.02, z + 0.6], [0.42, 0.2, 0.95], 7, 4, 0.25, true);
          b.with({ at: [x, gg, z - 0.25], yaw: (cr() - 0.5) * 0.1 }, () => {
            cross({ ...M.white, color: hex(0xe4e0d6) }, 1.25, 0.3, 0, false, 0.045);
            b.open(() => b.box(M.black, [0, 0.9, 0.037], [0.2, 0.035, 0.004]));
          });
          b.open(() => {
            // Wreaths: rings of flowers on a ferny ground with a ribbon sash, one against the cross, others laid on the mound
            for (let w = 0; w < 3; w++) {
              const up = w === 0;
              const wc: V3 = up ? [x, gg + 0.42, z - 0.12] : [x + (cr() - 0.5) * 0.25, gg + 0.2, z + 0.35 + w * 0.42];
              const R = 0.2 + cr() * 0.06;
              const fl = WREATH[Math.floor(cr() * WREATH.length)]!;

              for (let k = 0; k < 14; k++) {
                const a = (k / 14) * Math.PI * 2;
                const p: V3 = up ? [wc[0] + Math.cos(a) * R, wc[1] + Math.sin(a) * R, wc[2] + 0.02] : [wc[0] + Math.cos(a) * R, wc[1], wc[2] + Math.sin(a) * R];
                b.blob(k % 2 ? FERN : fl, p, [0.05, 0.04, 0.05], 5, 2, 0.3);
              }

              const sash: V3 = up ? [wc[0] + R * 0.5, wc[1] - R * 0.6, wc[2] + 0.04] : [wc[0] + R * 0.6, wc[1] + 0.02, wc[2] + R * 0.5];
              b.box(RIBBON, sash, [0.03, up ? 0.12 : 0.004, up ? 0.004 : 0.12]);
            }
          });
          b.seeded(seed, () => candles(x - 0.2, gg + 0.05, z - 0.05, 3, burning));
          continue;
        }

        // Along the west wall, the family vaults (kallara) the parish builds as space runs out: a
        // whitewashed chamber 0.9 m high with its granite lid, a black granite plate with the
        // family's names in gilt, a small cross on top, the All Souls' stubs on the lid
        if (j === 0 && i > 0) {
          const vault: Mat = { ...GRAVE, color: mapV3(GRAVE.color, (v) => v * (0.95 - age * 0.3)) };
          const vx = x - 0.12;
          b.box(vault, [vx, gg + 0.42, z + 0.55], [0.5, 0.48, 1.0]);
          b.box(M.granite, [vx, gg + 0.92, z + 0.55], [0.54, 0.03, 1.04]);
          b.open(() => {
            b.box({ ...M.granite, color: hex(0x2a2826) }, [vx + 0.505, gg + 0.5, z + 0.55], [0.004, 0.22, 0.42]);

            for (let k = 0; k < 4; k++) b.box({ ...M.gold, color: hex(0xc8a860) }, [vx + 0.51, gg + 0.62 - k * 0.07, z + 0.55], [0.002, 0.008, 0.3 - (k % 2) * 0.08]);
            b.with({ at: [vx, gg + 0.95, z - 0.3], yaw: 0 }, () => cross(vault, 0.45, 0.12, 0, false, 0.035));

            if (age < 0.7) candles(vx + 0.1, gg + 0.95, z + 0.6, 2 + Math.floor(cr() * 3), false);
          });
          continue;
        }

        // Old graves blacken and lean; those tended were limewashed for All Souls'
        const tended = age < 0.65;
        const tone = tended ? 1 - age * 0.12 : 0.62 - (age - 0.65) * 0.9;
        const stone: Mat = { ...GRAVE, color: tended ? mapV3(GRAVE.color, (v) => v * tone) : [GRAVE.color[0] * tone * 0.9, GRAVE.color[1] * tone * 0.95, GRAVE.color[2] * tone * 0.85] };
        const long = 0.75 + cr() * 0.15;
        b.box(stone, [x, gg + 0.1, z + 0.6], [0.35 * child, 0.08 + cr() * 0.1, long * child]);
        const top = gg + 0.2;

        if (cr() < 0.35) b.box(tended && cr() < 0.5 ? { ...M.granite, color: hex(0x3a3836) } : M.granite, [x, top, z + 0.7], [0.3 * child, 0.02, 0.6 * child]);
        b.with({ at: [x, gg, z - 0.2], yaw: (cr() - 0.5) * 0.12 * age }, () => {
          if (cr() < 0.2) {
            // A headstone instead of a cross, its top rounded, the oval porcelain photograph Kerala graves carry
            b.box(stone, [0, 0.35, 0], [0.26, 0.35, 0.05]);
            b.blob(stone, [0, 0.7, 0], [0.26, 0.1, 0.05], 8, 3);
            b.open(() => {
              b.blob({ color: hex(0xd8d0bc), roughness: 0.2, pattern: P.PLAIN }, [0, 0.52, 0.052], [0.05, 0.065, 0.004], 8, 2);
              b.blob({ color: hex(0x5a4a3a), roughness: 0.3, pattern: P.PLAIN }, [0, 0.52, 0.056], [0.035, 0.05, 0.002], 8, 2);
            });
          } else {
            const ht = (0.75 + cr() * 0.45) * child;
            const lean = tended ? (cr() - 0.5) * 0.03 : (cr() - 0.5) * 0.22;
            cross(stone, ht + 0.05, 0.18 + ht * 0.05, lean, !tended && cr() < 0.3);
          }
        });

        // What All Souls' left on the tended ones: stubs in their wax, and a heap of flowers gone brown
        b.open(() => {
          if (tended && !burning && cr() < 0.75) candles(x + (cr() - 0.5) * 0.3, top + 0.02, z + 0.1, 1 + Math.floor(cr() * 4), false);

          if (tended && cr() < 0.5) {
            for (let k = 0; k < 6; k++) b.blob(WITHERED[k % 3]!, [x + (cr() - 0.5) * 0.35, top + 0.02, z + 0.5 + (cr() - 0.5) * 0.6], [0.04, 0.015, 0.04], 5, 2);
          }
        });

        if (burning) b.seeded(seed, () => b.open(() => candles(x, top + 0.02, z + 0.05, 2 + (n % 2), true)));
      }
    }

    // Only the candles burning tonight light anything: each a small warm pool on its grave
    for (const n of lit.slice(0, 2)) {
      const x = -hx + 1.0 + (n % 4) * 1.45;
      const z = -hz + 2 + Math.floor(n / 4) * 2.2;
      light([x, gy(x, z) + 0.35, z + 0.2], [1, 0.6, 0.26], 0.3, 2.4, 'oil', 0.36 + lit.indexOf(n) * 0.03);
    }

    // ---- the compound wall, white, an arched gate in front
    const wall = (ax: number, az: number, bx: number, bz: number, gap = 0) => {
      const len = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.round(len / 2.4));

      for (let i = 0; i < n; i++) {
        const mx = ax + ((bx - ax) * (i + 0.5)) / n;
        const mz = az + ((bz - az) * (i + 0.5)) / n;

        if (gap && Math.abs(mx) < gap) continue;
        const gg = gy(mx, mz);
        const along = Math.abs(bx - ax) > Math.abs(bz - az);
        const half = len / n / 2 + 0.02;
        b.box(LIME, [mx, gg + 0.45, mz], [along ? half : 0.15, 0.9, along ? 0.15 : half]);
        b.box(CREAM, [mx, gg + 1.38, mz], [along ? half + 0.03 : 0.2, 0.05, along ? 0.2 : half + 0.03]);
      }
    };

    wall(-hx, hz, hx, hz, 2.2);
    wall(hx, hz, hx, -hz);
    wall(hx, -hz, -hx, -hz);
    wall(-hx, -hz, -hx, hz);
    const gg = gy(0, hz);

    for (const s of [-1, 1]) {
      b.box(LIME, [s * 2.0, gg + 1.4, hz], [0.35, 1.9, 0.35]);
      b.lathe(CREAM, [s * 2.0, gg + 3.3, hz], [[0.4, 0], [0.3, 0.15], [0.35, 0.3], [0.1, 0.5], [0, 0.7]], 8);
      b.box(CREAM, [s * 2.0, gg + 4.15, hz], [0.03, 0.2, 0.03]);
      b.box(CREAM, [s * 2.0, gg + 4.2, hz], [0.1, 0.03, 0.03]);
    }

    b.sweep(LIME, Array.from({ length: 9 }, (_, i): V3 => [-1.75 + (3.5 * i) / 8, gg + 3.0 + Math.sin((Math.PI * i) / 8) * 0.9, hz]), Array(9).fill(0.22), 6);
  });

  // ---- the wayside shrine down at the road, by the lane
  const sx = 102;
  const sz = roadZ(sx) - ROAD.half - 1.4;
  const sg = heightAt(sx, sz);
  b.with({ at: [sx, sg, sz], yaw: 0 }, () => {
    b.box(M.laterite, [0, 0.3, 0], [0.9, 0.35, 0.7]);
    b.box(LIME, [0, 0.75, 0], [0.8, 0.1, 0.6]);
    b.box(LIME, [0, 1.5, -0.45], [0.75, 0.65, 0.08]);

    for (const s of [-1, 1]) b.box(LIME, [s * 0.72, 1.5, 0], [0.06, 0.65, 0.55]);
    b.box(GLASS, [0, 1.5, 0.52], [0.68, 0.62, 0.008]);
    b.box(M.white, [0, 1.6, -0.3], [0.03, 0.45, 0.03]);
    b.box(M.white, [0, 1.8, -0.3], [0.2, 0.03, 0.03]);
    b.seeded(0.4, () => b.box(TUBE, [0, 2.08, 0.1], [0.45, 0.015, 0.015]));
    b.roof(M.tile, [0, 0, 0], [1.05, 0.9], [0.1, 0.85], 2.15, 2.75, { rows: 1, sides: [1, 3] });
    b.tri(LIME, [-0.95, 2.15, 0.6], [0.95, 2.15, 0.6], [0, 2.75, 0.6], [0, 0, 1]);
    b.box(LIME, [0, 2.95, 0.6], [0.03, 0.2, 0.03]);
    b.box(LIME, [0, 3.0, 0.6], [0.12, 0.03, 0.03]);
    b.box(M.steel, [0, 0.9, 0.85], [0.6, 0.015, 0.15]);
    b.seeded(0.21, () => {
      for (let i = 0; i < 6; i++) {
        const x = -0.5 + i * 0.2;
        b.tube(CANDLE, [x, 0.91, 0.85], 0.012, 0.012, 0.1 + (i % 3) * 0.04, 6, { rings: 1, cap: true });

        if (i !== 2) b.flame(M.flame, [x, 1.01 + (i % 3) * 0.04, 0.85], 0.04);
      }
    });
  });
  lamps.push({ position: [sx, sg + 2.0, sz + 0.2], color: [0.85, 0.95, 1], intensity: 1.6, range: 7, kind: 'tube', seed: 0.4 });
  lamps.push({ position: [sx, sg + 1.1, sz + 1.0], color: [1, 0.62, 0.28], intensity: 0.6, range: 3.5, kind: 'oil', seed: 0.21 });

  // The nave floor's level (its granite skin's top is 5 cm over it), for the walker's tests
  return { lamps, floor: F };
}
