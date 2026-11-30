import { writeFileSync } from 'node:fs';
import { bakeTerrain } from '../build/terrain-grid.ts';
import { GROUND_GRID } from '../../src/world/ground-grid.ts';

for (const [tier, n] of Object.entries(GROUND_GRID)) {
  writeFileSync(new URL('../../src/generated/ground-' + tier + '.bin', import.meta.url), bakeTerrain(n));
}
