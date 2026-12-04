import { siteFree } from '../trail/trail-sites.ts';
import { excludedGround } from './exclusions.ts';
import { grassExtent, grassSamples } from '../../content/grass.ts';
import { authored, CELL, stretchWear, type GroundData } from '../authored-ground.ts';
import vegetation from '../../content/vegetation.json';
import { BANYAN } from '../../content/world.ts';
import { heightAt, pondQ } from '../terrain.ts';
import { LAND, LAND_N } from '../town/town.ts';
import { baseTrailWear, CLEARING, trailNear } from '../trail/trail.ts';
import { grassFree } from '../trail/jungle.ts';
import { PATCH, riverLevel, riverLocal } from '../trail/river.ts';
import type { plantAll } from './planting.ts';

const saturate = (value: number) => Math.max(0, Math.min(1, value));

function swept(x: number, z: number) {
  return Math.hypot(x - BANYAN[0], z - BANYAN[2]) < 4.4
    || Math.hypot(x - CLEARING.x, z - CLEARING.z) < 12;
}

/** RG stores terrain height quantized to 1/64 m, B is tuft cover, A is blade length.
 * Bake under actual crowns so thinning or repainting trees also changes the ground below. */
export function grassField(land: Uint8Array, planted: Pick<ReturnType<typeof plantAll>, 'trees' | 'far'> & { excluded?: typeof excludedGround }, density = vegetation.density,
  data: GroundData = authored, groundAt = heightAt, area = { x: 0, z: 0, width: grassSamples, height: grassSamples }) {
  const excluded = planted.excluded ?? excludedGround;
  const { width, height } = area;
  const out = new Uint8Array(width * height * 4);
  const shade = new Float32Array(width * height);

  for (const tree of [...planted.trees, ...planted.far]) {
    const x = tree.at[0] + grassExtent - area.x, z = tree.at[2] + grassExtent - area.z;
    const r = (tree.specimen?.species === 'areca' ? 1.6 : 3.7) * tree.scale;

    for (let j = Math.max(0, Math.floor(z - r)); j <= Math.min(height - 1, z + r); j++) {
      for (let i = Math.max(0, Math.floor(x - r)); i <= Math.min(width - 1, x + r); i++) {
        shade[j * width + i] += Math.max(0, 1 - ((i - x) ** 2 + (j - z) ** 2) / (r * r));
      }
    }
  }

  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const x = area.x + i - grassExtent, z = area.z + j - grassExtent;
      const k = (j * width + i) * 4;
      const h = groundAt(x, z);
      const encoded = Math.round((h + 64) * 64) * 4;
      out[k] = encoded >>> 8;
      out[k + 1] = encoded & 255;

      if (Math.hypot(x, z) >= grassExtent - 1 || swept(x, z) || excluded(x, z, Math.SQRT2) || pondQ(x, z) < 1.05) continue;
      const soilX = Math.floor((x + LAND) * LAND_N / (2 * LAND));
      const soilZ = Math.floor((z + LAND) * LAND_N / (2 * LAND));
      const soil = (soilZ * LAND_N + soilX) * 4;
      let litter = 0;

      if (soilX >= 0 && soilZ >= 0 && soilX < LAND_N && soilZ < LAND_N) {
        if (Math.max(land[soil], land[soil + 1], land[soil + 3]) > 77) continue;
        litter = land[soil + 2] / 255;
      }

      const trail = trailNear(x, z, 5);

      if (trail.distance < 1.15 || !grassFree(x, z, 0.1) || !siteFree(x, z, 0, true)) continue;
      const { s, v } = riverLocal(x, z);
      const bank = Math.abs(s) < PATCH.length && Math.abs(v) < PATCH.half;

      // Below the monsoon flood line (2.1 m over low water) the bank is scoured: shingle, silt
      // and wrack, no tufts; they thin out over the half metre above it
      if (bank && h <= riverLevel(s) + 2.1 + (Math.sin(s * 0.7) * 0.25)) continue;

      if (bank && h <= riverLevel(s) + 2.6 && Math.sin(x * 3.1 + z * 2.3) > 0) continue;
      const slope = Math.hypot(groundAt(x + 0.5, z) - h, groundAt(x, z + 0.5) - h) * 2;
      const patch = 0.5 + 0.5 * Math.sin(x * 0.43 + Math.sin(z * 0.27)) * Math.sin(z * 0.38 + x * 0.12);
      const traffic = trail.distance < 3 ? stretchWear(baseTrailWear(trail.along), trail.along, data.stretches) : 0;
      const wear = saturate((trail.distance - 1.15 - traffic * 0.32) / (0.74 + traffic * 0.92));
      const light = saturate(1 - 0.70 * shade[j * width + i] - 0.32 * litter);
      const growth = (0.82 + 0.18 * patch) * light * saturate(1.64 - slope * 0.43);
      const paint = data.masks.grass[Math.floor(x / CELL) + ',' + Math.floor(z / CELL)] ?? 0;
      out[k + 2] = Math.round(31 * saturate(growth + paint) * wear * density) * 8;
      out[k + 3] = Math.round(31 * saturate(0.21 + 0.46 * patch + (bank ? 0.3 : 0.08) - 0.31 * (1 - light)) * wear) * 8;
    }
  }

  return out;
}
