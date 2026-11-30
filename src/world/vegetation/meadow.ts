import { excludedGround } from './exclusions.ts';
import { densityCandidates, keepPlacement, masks as authoredMasks } from './density-mask.ts';
import { inPlantingDensity } from './planting.ts';
import { meadowWidth } from '../../content/plants.ts';
import VEGETATION from '../../content/vegetation.json';
// Grass, everywhere grass would grow in Kerala: over every verge and bank and under the palms,
// thick and soft, the red earth showing only on paths, in the swept yards and the temple sand.
// Patches of a metre and a half, each a few dozen curved blades, set out over the whole
// walkable land: short and dense where feet go, longer and seeding in the unkempt corners, with
// the odd tuft of touch-me-not (thottavadi) flowering pink. Wind rolls across in long, slow waves, bending
// each blade from its root, as a field moves.

import { instances, shading, type meshPool } from '@typegpu/kit';
import * as d from 'typegpu/data';
import * as std from 'typegpu/std';
import type { V3 } from '../../render/geo.ts';
import { heightAt, onRoad, pondQ } from '../terrain.ts';
import { trailDistance } from '../trail/trail.ts';
import { plantFree } from '../trail/jungle.ts';
import { CHURCH, LAND, LAND_N, MOSQUE } from '../town/town.ts';
import { BANYAN, COMPOUND, ROAD } from '../../content/world.ts';
import { grassWind } from '../../render/vegetation-wind.ts';

const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

/** Where grass grows, and how long it is let grow: 0 kept short, 1 long. */
export function meadowPlaces(land: Uint8Array, walked: (x: number, z: number) => number, options: { seed?: number; density?: number; excluded?: typeof excludedGround; masks?: typeof authoredMasks } = {}) {
  const excluded = options.excluded ?? excludedGround;
  const masks = options.masks ?? authoredMasks;
  const out: { at: V3; yaw: number; scale: number; length: 'short' | 'mid' | 'tall' }[] = [];
  // Keep the original meadow stream for the authored seed of 5.
  const seed = (options.seed ?? VEGETATION.seed) >>> 0;
  const r = seeded((seed + 11) % 2147483646 + 1);
  const m = LAND_N / (2 * LAND);

  const at = (x: number, z: number, ch: number) => {
    const i = Math.floor((x + LAND) * m);
    const j = Math.floor((z + LAND) * m);

    if (i < 0 || j < 0 || i >= LAND_N || j >= LAND_N) return 0;

    return land[(j * LAND_N + i) * 4 + ch]! / 255;
  };

  const R = 165;
  // Slow waves of long and short over the land, as grazing and cutting leave it
  const unkempt = (x: number, z: number) => Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2) * Math.sin(z * 0.09 + x * 0.03) + Math.sin(x * 0.31 + z * 0.27) * 0.3;

  for (let gz = -R; gz < R; gz += meadowWidth) {
    for (let gx = -R; gx < R; gx += meadowWidth) {
      const x = gx + (r() - 0.5) * meadowWidth * 0.8;
      const z = gz + (r() - 0.5) * meadowWidth * 0.8;

      if (x * x + z * z > R * R) continue;

      if (onRoad(x, z, 0.4)) continue;

      // The sand in the temple, the path to its gate, the shops' forecourts
      if (x > -COMPOUND.x - 0.4 && x < COMPOUND.x + 0.4 && z > COMPOUND.z0 - 0.4 && z < COMPOUND.z1 + 0.4) continue;

      if (Math.abs(x) < 2.2 && z > COMPOUND.z1 && z < ROAD.z) continue;

      if (x > -22 && x < 14 && z > ROAD.z + ROAD.half - 0.5 && z < ROAD.z + ROAD.half + 12) continue;

      if (Math.abs(x - CHURCH.x) < CHURCH.hx && Math.abs(z - CHURCH.z) < CHURCH.hz) continue;

      if (Math.abs(x - MOSQUE.x) < MOSQUE.hx && Math.abs(z - MOSQUE.z) < MOSQUE.hz) continue;

      if (Math.hypot(x - BANYAN[0], z - BANYAN[2]) < 4.4) continue;

      if (pondQ(x, z) < 1.06) continue;

      // Cheap tests first; none of these draws from `r`, so the order doesn't change the layout
      // Swept yards, lanes and paddy
      if (at(x, z, 0) > 0.35 || at(x, z, 1) > 0.3 || at(x, z, 3) > 0.3) continue;
      // Cut laterite banks stay bare
      const h = heightAt(x, z);
      const slope = Math.hypot(heightAt(x + 0.5, z) - h, heightAt(x, z + 0.5) - h) / 0.5;

      if (slope > 0.75) continue;

      // Not on the forest footpath
      if (trailDistance(x, z, 4) < 1.7) continue;

      if (!plantFree(x, z, 0.6)) continue;

      // Thinner under the plantations' litter
      if (at(x, z, 2) > 0.5 && r() < 0.6) continue;
      const worn = walked(x, z) < 1.4 || onRoad(x, z, 1.4);
      const u = unkempt(x, z) + (r() - 0.5) * 0.4;
      const length = worn ? 'short' : u > 0.5 ? 'tall' : u < -0.85 ? 'short' : 'mid';
      out.push({ at: [x, h - 0.01, z], yaw: r() * Math.PI * 2, scale: 0.85 + r() * 0.35, length });
    }
  }

  const density = options.density ?? VEGETATION.density;

  for (const p of densityCandidates(masks.grass, seed + 11, 1)) {
    out.push({ at: [p.x, heightAt(p.x, p.z), p.z], yaw: p.yaw, scale: 1, length: 'mid' });
  }

  return out.filter(p => !excluded(p.at[0], p.at[2], meadowWidth / 2) && keepPlacement(masks.grass, p.at) && (density >= 1 || inPlantingDensity(p.at, density)));
}

/** The grass's own kind: tinted per vertex, bent from the root by rolling waves of wind. */
export function defineGrass(pool: meshPool.MeshPool<{ pat: d.F32; col: d.Vec4f }>) {
  return instances.define('Grass', {
    carry: (vertexIndex) => {
      'use gpu';

      return d.vec4f(pool.extra.pat(vertexIndex), pool.extra.col(vertexIndex).xyz);
    },
    deform: (vertex, patch) => {
      'use gpu';
      const p = vertex.position;
      const at = patch.position.xz + instances.rotate(patch.rotation, p * patch.scale).xz;
      const tip = (vertex.uv.y % 32) / 31;
      const push = grassWind(at, tip * std.max(p.y, 0));
      const wind = d.vec3f(push.x, -std.length(push) * 0.18, push.y);

      return p + instances.rotate(d.vec4f(patch.rotation.xyz * -1, patch.rotation.w), wind);
    },
    deformShadow: true,
    bounds: (_patch, base) => {
      'use gpu';

      return instances.Sphere({ center: base.center, radius: base.radius + 0.3 });
    },
    surface: (pixel, base) => {
      'use gpu';
      const m = shading.Material(base);
      const tint = base.color * pixel.carried.yzw;
      const uv = pixel.point.uv1;
      const p = pixel.point.position;
      // Dark at the root, where the blades shade each other; brighter and yellower at the tips;
      // great slow patches of greener and paler across the field
      const patchy = std.sin(p.x * 0.23 + std.sin(p.z * 0.17) * 1.7) * std.sin(p.z * 0.19 + p.x * 0.05) * 0.5 + 0.5;
      const root = 0.5 + uv.y * 0.75;
      const tip = std.mix(d.vec3f(1), d.vec3f(1.2, 1.15, 0.7), uv.y * uv.y * 0.6);
      m.color = tint * root * tip * (0.78 + patchy * 0.4);
      m.roughness = 0.7;
      // The leaf back-light, as for leaves
      m.metallic = -0.3;
      m.occlusion = 0.55 + uv.y * 0.45;
      // Lit as if facing up, the way a field of blades scatters light: no dark backs
      const lit = shading.Point(pixel.point);
      lit.normal = std.normalize(std.mix(pixel.point.normal * std.sign(std.dot(pixel.point.normal, pixel.point.view) + 0.0001), d.vec3f(0, 1, 0), 0.6));

      return instances.Shaded({ point: lit, material: m });
    },
  });
}
