import { GROUND_GRID } from '../../src/world/ground-grid.ts';
import { bakeTerrain } from './terrain-grid.ts';
import { bakeTrailPicture } from './trail-picture.ts';

export function bakeGroundPack() {
  const assets = new Map(Object.entries(GROUND_GRID).map(([tier, n]) => ['ground-' + tier + '.bin', bakeTerrain(n)]));

  return { source: bakeTrailPicture(), assets };
}
