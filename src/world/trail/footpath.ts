// Bake the uneven setting of the laterite kerbs into the World layout.
import { rng } from '../../math/random.ts';
import { qmul, xQ, yawQ } from '../../math/quat.ts';
import { heightAt, riverCut } from '../terrain.ts';
import { baseTrailWear, TRAIL_LENGTH, trailAt, trailNear, trailWear, trailWidth } from './trail.ts';
import { onBridge } from './bridge.ts';
import { BUNGALOW } from './bungalow.ts';
import { BROOK_HALF, brookDistance, crossingDistance, CROSSING } from './jungle.ts';

/** Where the tread may take a step or a stone: clear of the bridge, the river, the brooks,
 * the elephant crossing's prints and the bungalow's yard. */
export const treadFree = (x: number, z: number) => !onBridge(x, z, 3) && riverCut(x, z) < 0.15 && brookDistance(x, z) > BROOK_HALF + 1.2 &&
  crossingDistance(x, z) > CROSSING.half + 1 && Math.hypot(x - BUNGALOW.x, z - BUNGALOW.z) > 10;


export function kerbPlacements(wearAt = trailWear, groundAt = heightAt) {
  const random = rng(303);
  const rows: number[] = [];

  for (const side of [-1, 1]) {
    for (let s = 4; s < TRAIL_LENGTH - 2;) {
      const length = 0.36 + random() * 0.34;
      s += length + 0.04 + random() * 0.13;
      const wear = wearAt(s);

      const roll = random();
      const missing = roll < 0.04 + (1 - wear) * 0.36;
      const originallyMissing = roll < 0.04 + (1 - baseTrailWear(s)) * 0.36;

      if (missing && originallyMissing) continue;
      // A newly exposed stone needs its own draws to keep downstream stones stationary.
      const stoneRandom = originallyMissing ? rng(Math.round(s * 10000) + side) : random;
      const p = trailAt(s);
      const half = trailWidth(s) / 2 + 0.05 + (stoneRandom() - 0.45) * 0.18;
      const x = p.x + Math.cos(p.heading) * half * side;
      const z = p.z - Math.sin(p.heading) * half * side;

      if (onBridge(x, z, 2) || riverCut(x, z) > 0.2 || brookDistance(x, z) < BROOK_HALF + 0.5 ||
          trailNear(x, z, 4).distance < half - 0.15 || Math.hypot(x - BUNGALOW.x, z - BUNGALOW.z) < 9) continue;

      const yaw = p.heading + (stoneRandom() - 0.5) * (0.2 + (1 - wear) * 0.6);
      const dx = Math.sin(yaw) * length / 2, dz = Math.cos(yaw) * length / 2;
      const rise = groundAt(x + dx, z + dz) - groundAt(x - dx, z - dz);
      const rotation = qmul(yawQ(yaw), xQ(-Math.atan2(rise, length)));
      const height = 0.10 + wear * 0.05 + stoneRandom() * 0.07;
      // Set stones settle: most are half buried in the path's soil, and leaf litter covers their feet
      const sunk = 0.06 + (1 - wear) * 0.08 + stoneRandom() * 0.04;
      const width = 0.17 + stoneRandom() * 0.13, moss = Number(stoneRandom() > wear * 0.9);

      if (!missing) rows.push(x, groundAt(x, z) - sunk, z, ...rotation, width, height, length, moss);
    }
  }

  checkSteps(rows, wearAt, groundAt);
  looseStones(rows, wearAt, groundAt);

  return new Float32Array(rows);
}

/** One kerb-mesh block `length` long on yaw `yaw`, pitched to the ground along it. */
function block(rows: number[], groundAt: (x: number, z: number) => number, x: number, z: number, yaw: number, width: number, height: number, length: number, sunk: number, moss: number) {
  const dx = Math.sin(yaw) * length / 2, dz = Math.cos(yaw) * length / 2;
  const rise = groundAt(x + dx, z + dz) - groundAt(x - dx, z - dz);
  rows.push(x, groundAt(x, z) - sunk, z, ...qmul(yawQ(yaw), xQ(-Math.atan2(rise, length))), width, height, length, moss);
}

/**
 * On the steep pitches, laterite blocks set across the tread every couple of metres: check
 * steps that hold the murram and turn the runoff off the path, as forest-department paths in
 * the Ghats have. Some square across as steps, some skewed 15-30 degrees as water bars. They
 * stand 5-9 cm proud; the walker's capsule rides over that.
 */
function checkSteps(rows: number[], wearAt: (s: number) => number, groundAt: (x: number, z: number) => number) {
  const random = rng(311);

  const grade = (s: number) => {
    const a = trailAt(s - 1), b = trailAt(s + 1);

    return Math.abs(groundAt(b.x, b.z) - groundAt(a.x, a.z)) / 2;
  };

  for (let s = 12; s < TRAIL_LENGTH - 12;) {
    const g = grade(s);

    // Only where it's steep enough that feet slip in the wet, and not where it's a cliff (the ravine)
    if (g < 0.15 || g > 0.45) {
      s += 1;
      continue;
    }

    const p = trailAt(s);
    const wear = wearAt(s);

    // A step a riser's height above the last: closer together the steeper it is
    s += Math.min(Math.max(0.16 / g, 1.2), 2.6) + random() * 0.5;

    if (!treadFree(p.x, p.z) || random() < 0.12) continue;
    const across = p.heading + Math.PI / 2 + (random() < 0.45 ? (random() < 0.5 ? -1 : 1) * (0.26 + random() * 0.26) : (random() - 0.5) * 0.12);
    const span = trailWidth(s) * 0.92 / Math.abs(Math.cos(across - p.heading - Math.PI / 2));
    const ax = Math.sin(across), az = Math.cos(across);
    let t = -span / 2;

    while (t < span / 2 - 0.15) {
      const length = Math.min(0.42 + random() * 0.3, span / 2 - t);
      const c = t + length / 2;
      // Worn paths have lost blocks from their steps; the well-kept stretches keep them
      const keep = random() > (1 - wear) * 0.35;
      const width = 0.16 + random() * 0.08;
      const height = 0.15 + random() * 0.05;

      if (keep) block(rows, groundAt, p.x + ax * c, p.z + az * c, across + (random() - 0.5) * 0.08, width, height, length - 0.03, 0.065 + random() * 0.03, Number(random() > 0.75 + wear * 0.2));
      t += length + 0.01 + random() * 0.03;
    }
  }
}

/**
 * Stones loosened from the murram and the laterite underneath: 4-12 cm, kicked to the sides
 * of the tread by feet, thicker where the path is least used and the monsoon has washed it.
 */
function looseStones(rows: number[], wearAt: (s: number) => number, groundAt: (x: number, z: number) => number) {
  const random = rng(317);

  for (let s = 8; s < TRAIL_LENGTH - 10; s += 0.8 + random() * 1.6) {
    const wear = wearAt(s);

    if (random() > 0.75 - wear * 0.45) continue;
    const p = trailAt(s);
    // Mostly near the edges, where feet have pushed them: |u| toward 1
    const u = (random() < 0.5 ? -1 : 1) * Math.sqrt(random()) * 0.9;
    const off = u * trailWidth(s) / 2;
    const x = p.x + Math.cos(p.heading) * off, z = p.z - Math.sin(p.heading) * off;

    if (!treadFree(x, z)) continue;
    const z0 = Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
    const size = Math.min(Math.max(0.065 * Math.exp(0.45 * z0), 0.035), 0.14);
    const height = size * (0.6 + random() * 0.4);
    block(rows, groundAt, x, z, random() * Math.PI * 2, size * (0.7 + random() * 0.3), height, size * (1 + random() * 0.4), height * (0.25 + random() * 0.2), Number(random() > 0.8 + wear * 0.15));
  }
}
