import data from '../content/world-edits.json';

export type Grid = Record<string, number>;

export const GROUPS = ['trees', 'ferns', 'understory', 'grass'] as const;

export type Group = typeof GROUPS[number];

export interface Stretch { metres: number; radius: number; wear: number }

export interface GroundData {
  heights: Grid;
  masks: Record<Group, Grid>;
  stretches: Stretch[];
}

export const authored: GroundData = data;
export const CELL = 2;

export function interpolateHeight(x: number, z: number, sample: (i: number, j: number) => number) {
  const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
  const u = x / CELL - i, v = z / CELL - j;

  return (1 - v) * ((1 - u) * sample(i, j) + u * sample(i + 1, j))
    + v * ((1 - u) * sample(i, j + 1) + u * sample(i + 1, j + 1));
}

export function heightDelta(grid: Grid, x: number, z: number) {
  return interpolateHeight(x, z, (i, j) => grid[i + ',' + j] ?? 0);
}

export function stretchWear(base: number, along: number, stretches: readonly Stretch[]) {
  let wear = base;

  for (const stretch of stretches) {
    const amount = Math.min(1, Math.max(0, 2 - 2 * Math.abs(stretch.metres - along) / stretch.radius));
    wear += (stretch.wear - wear) * amount;
  }

  return wear;
}
