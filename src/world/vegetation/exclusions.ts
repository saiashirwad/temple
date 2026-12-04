import type { V3 } from '../../render/geo.ts';
import { BUNGALOW, compoundYards } from '../trail/bungalow.ts';
import { COMPOUND, ROAD } from '../../content/world.ts';
import { onRoad } from '../terrain.ts';
import { inCompound, inFaithGrounds, inShopForecourt, onLane, PLOTS, yardBounds } from '../town/town.ts';
import { onBridge } from '../trail/bridge.ts';
import { inRiver } from '../trail/river.ts';
import { trailNear, trailWidth } from '../trail/trail.ts';

const yards = PLOTS.map(p => ({ ...yardBounds(p), x: p.x, z: p.z, c: Math.cos(p.yaw), s: Math.sin(p.yaw) }));

// Include the veranda and steps in front of the bungalow.
yards.push({ x: BUNGALOW.x, z: BUNGALOW.z, c: Math.cos(BUNGALOW.yaw), s: Math.sin(BUNGALOW.yaw), hw: 7, back: 5, front: 10 });

// And its compound behind and beside it: the kitchen, well, washing, trench and the old jeep.
yards.push(...compoundYards());

/** Ground occupied by streets, buildings, swept yards, water and the trail kerbs.
 * Padding is the reach beyond the sampled point (for example a grass texel). */
export function excludedGround(x: number, z: number, padding = 0, mounted = false) {
  if (onRoad(x, z, 2.4 + padding) || inShopForecourt(x, z)
    || inFaithGrounds(x, z, padding) || onBridge(x, z, 0.25 + padding) || inRiver(x, z, padding)) return true;

  if (Math.abs(x) < 2.2 + padding && z > COMPOUND.z1 && z < ROAD.z) return true;

  const trail = trailNear(x, z, 4 + padding);

  if (trail.distance < trailWidth(trail.along) / 2 + 0.35 + padding || onLane(x, z, 0.6 + padding)) return true;

  // A tulsi on its pedestal or a vine trained on a wall occupies its host.
  if (mounted) return false;

  if (inCompound(x, z, 0.35 + padding)) return true;

  return yards.some(yard => {
    const dx = x - yard.x, dz = z - yard.z;
    const along = dx * yard.s + dz * yard.c;

    return Math.abs(dx * yard.c - dz * yard.s) < yard.hw + 0.2 + padding
      && along < yard.front + 0.2 + padding && along > -yard.back - 0.2 - padding;
  });
}

/** Distant houses follow the authored plots in the village builder's home list.
 * Their largest plinth fits inside an eight metre radius. */
export function plantingExclusion(homes: V3[]) {
  const distant = homes.slice(PLOTS.length);

  return (x: number, z: number, padding = 0, mounted = false) =>
    excludedGround(x, z, padding, mounted) || distant.some(at => Math.abs(x - at[0]) < 8 + padding && Math.abs(z - at[2]) < 8 + padding);
}
