// More cells around the temple and the walkers' nearby hills.
export const GROUND_GRID = { desktop: 384, phone: 256 };

export function groundCoordinate(g: number) {
  'use gpu';
  const s = g * 2 - 1;

  return (0.22 * s + 0.78 * s * s * s) * 480;
}
