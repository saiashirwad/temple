import { authored, CELL, type Grid } from '../authored-ground.ts';
import { rng } from '../../math/random.ts';

/** Each mask cell owns one seeded candidate. Changing a neighbour leaves it in place. */
export function densityCandidates(mask: Grid, seed: number, rate: number) {
  const out = [];

  for (const [key, density] of Object.entries(mask)) {
    if (density <= 0) continue;
    const [i, j] = key.split(',').map(Number);
    const random = rng(seed ^ Math.imul(i, 73856093) ^ Math.imul(j, 19349663));

    if (random() >= density * rate) continue;
    out.push({ x: (i + random()) * CELL, z: (j + random()) * CELL, yaw: random() * 2 * Math.PI, variant: random() });
  }

  return out;
}

export const masks = authored.masks;

export function keepPlacement(mask: Grid, at: readonly number[]) {
  const density = mask[Math.floor(at[0] / CELL) + ',' + Math.floor(at[2] / CELL)] ?? 0;

  if (density >= 0) return true;
  const hash = Math.sin(at[0] * 12.9898 + at[2] * 78.233) * 43758.5453;

  return hash - Math.floor(hash) < 1 + density;
}
