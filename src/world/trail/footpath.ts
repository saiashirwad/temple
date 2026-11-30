// Bake the uneven setting of the laterite kerbs into the World layout.
import { rng } from '../../render/geo.ts';
import { qmul, xQ, yawQ } from '../../math/quat.ts';
import { heightAt, riverCut } from '../terrain.ts';
import { TRAIL_LENGTH, trailAt, trailNear, trailWear, trailWidth } from './trail.ts';
import { onBridge } from './bridge.ts';
import { BUNGALOW } from './bungalow.ts';
import { BROOK_HALF, brookDistance } from './jungle.ts';

export const KERB_WORDS = 11; // position.xyz, rotation.xyzw, scale.xyz, mossy cap

export function kerbPlacements() {
  const random = rng(303);
  const rows: number[] = [];

  for (const side of [-1, 1]) {
    for (let s = 4; s < TRAIL_LENGTH - 2;) {
      const length = 0.36 + random() * 0.34;
      s += length + 0.04 + random() * 0.13;
      const wear = trailWear(s);

      if (random() < 0.04 + (1 - wear) * 0.36) continue;
      const p = trailAt(s);
      const half = trailWidth(s) / 2 + 0.05 + (random() - 0.45) * 0.18;
      const x = p.x + Math.cos(p.heading) * half * side;
      const z = p.z - Math.sin(p.heading) * half * side;

      if (onBridge(x, z, 2) || riverCut(x, z) > 0.2 || brookDistance(x, z) < BROOK_HALF + 0.5 ||
          trailNear(x, z, 4).distance < half - 0.15 || Math.hypot(x - BUNGALOW.x, z - BUNGALOW.z) < 9) continue;

      const yaw = p.heading + (random() - 0.5) * (0.2 + (1 - wear) * 0.6);
      const dx = Math.sin(yaw) * length / 2, dz = Math.cos(yaw) * length / 2;
      const rise = heightAt(x + dx, z + dz) - heightAt(x - dx, z - dz);
      const rotation = qmul(yawQ(yaw), xQ(-Math.atan2(rise, length)));
      const height = 0.10 + wear * 0.05 + random() * 0.07;
      const sunk = 0.04 + (1 - wear) * 0.07 + random() * 0.035;
      rows.push(x, heightAt(x, z) - sunk, z, ...rotation, 0.17 + random() * 0.13, height, length, Number(random() > wear * 0.9));
    }
  }

  return new Float32Array(rows);
}
