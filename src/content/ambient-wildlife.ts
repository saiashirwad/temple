// One site per species. Distances in metres, angles in radians.
import type { TimeOfDay } from './time.ts';

export const wildlifeSites = [
  { species: 'muntjac', x: -164.4, z: -112.8, yaw: 0.95, wariness: 3, routine: 'browse', retreat: [1.4, 4.2] },
  { species: 'langur', x: -167, z: -117, yaw: 0.6, wariness: 5, routine: 'roost' },
  { species: 'lapwing', x: -175.16, z: -114.59, yaw: 2, wariness: 3, routine: 'probe' },
  { species: 'flying-fox', x: -180, z: -115, yaw: 0, wariness: 7, routine: 'circle' },
  { species: 'civet', x: 21.8, z: 2.7, yaw: -1, wariness: 3, routine: 'sniff', retreat: [-0.5, 2.8] },
  { species: 'owlet', x: 23, z: 1.9, yaw: -1.9, wariness: 3, routine: 'watch' },
] as const;

export type Species = typeof wildlifeSites[number]['species'];

export type Routine = typeof wildlifeSites[number]['routine'];

export const warningRadius = 18;

export const langurScanRate = 0.4;

function away(...species: Species[]) {
  return wildlifeSites.reduce((mask, site, i) => species.includes(site.species) ? mask | (1 << i) : mask, 0);
}

// Flying foxes cross the river on their way back to roost at dawn.
// Contact intervals are in Ticks. Pack alarms follow the Pack, not the clock.
export const activity = {
  Dawn: { away: away('civet', 'owlet'), langur: 'scan', contactInterval: 300 },
  Day: { away: away('civet', 'owlet', 'flying-fox'), langur: 'scan', contactInterval: 600 },
  Dusk: { away: 0, langur: 'roost', contactInterval: 450 },
  Night: { away: 0, langur: 'roost', contactInterval: 810 },
} satisfies Record<TimeOfDay, { away: number; langur: 'scan' | 'roost'; contactInterval: number }>;
