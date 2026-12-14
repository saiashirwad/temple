// Lighting along the walk. The Storyline clock stays independent of the light.
import { moon } from './night.ts';

export const TIMES = ['Dawn', 'Day', 'Dusk', 'Night'] as const;

export type TimeOfDay = typeof TIMES[number];

export const sunlight = {
  Dawn: {
    sunDirection: [0.88, 0.22, -0.42], sunColor: [1, 0.62, 0.32], sunIntensity: 2.6,
    skyTop: [0.22, 0.32, 0.48], skyBottom: [0.14, 0.11, 0.09],
    fogColor: [0.62, 0.48, 0.39], fogDensity: 0.021, fogFalloff: 0.042,
  },
  Day: {
    sunDirection: [0.43, 0.86, -0.32], sunColor: [1, 0.92, 0.76], sunIntensity: 2.55,
    skyTop: [0.26, 0.42, 0.68], skyBottom: [0.19, 0.19, 0.14],
    fogColor: [0.54, 0.68, 0.79], fogDensity: 0.0045, fogFalloff: 0.028,
  },
  Dusk: {
    sunDirection: [-0.76, 0.13, 0.64], sunColor: [1, 0.39, 0.12], sunIntensity: 1.9,
    skyTop: [0.115, 0.14, 0.27], skyBottom: [0.09, 0.055, 0.055],
    fogColor: [0.39, 0.19, 0.145], fogDensity: 0.009, fogFalloff: 0.035,
  },
  Night: moon,
} satisfies Record<TimeOfDay, Partial<typeof moon>>;
