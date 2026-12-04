import { PADDY, POND } from './world.ts';
import { heightAt } from '../world/terrain.ts';
import { BRIDGE } from '../world/trail/bridge.ts';
import { riverLevel, riverLocal, riverPoint } from '../world/trail/river.ts';
import { trailAt } from '../world/trail/trail.ts';

interface MistBed {
  position: [number, number, number];
  area: [number, number, number];
  size: number;
  count: number;
}

export function mistBeds(): MistBed[] {
  const beds: MistBed[] = [
    { position: [POND.x, 0.48, POND.z], area: [8, 0.25, 8], size: 7, count: 18 },
    { position: [PADDY.x, PADDY.y + 0.8, PADDY.z - 12], area: [35, 0.45, 14], size: 12, count: 55 },
    { position: [PADDY.x, PADDY.y + 0.7, PADDY.z + 24], area: [24, 0.4, 6], size: 10, count: 28 },
  ];

  const bridge = riverLocal(BRIDGE.x, BRIDGE.z).s;

  for (let offset = -60; offset <= 60; offset += 12) {
    const s = bridge + offset;
    const [x, z] = riverPoint(s);
    // Thin wisps just over the water, not a bank of fog filling the ravine
    beds.push({ position: [x, riverLevel(s) + 0.4, z], area: [3, 0.18, 3], size: 5, count: 4 });
  }

  for (let s = 260; s <= 900; s += 16) {
    const { x, z, heading } = trailAt(s);
    const verge = 3.5 * Math.cos(s);
    const px = x + verge * Math.cos(heading);
    const pz = z - verge * Math.sin(heading);
    beds.push({ position: [px, heightAt(px, pz) + 1.4, pz], area: [2.5, 0.45, 2.5], size: 5, count: 3 });
  }

  return beds;
}
