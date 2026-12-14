// Linear gains at the source. Window speech and temple music were band-limited in the edits.
import type { TimeOfDay } from './time.ts';

export const bedLevels = {
  bed: 0.34, forest: 0.56, river: 0.92, town: 0.22, canopy: 0.09,
  bamboo: 0.42, frogs: 0.64, drops: 0.48, dogs: 0.44, window: 0.64, temple: 0.52,
};

export const soundscape = {
  Dawn: { insects: 0, frogs: 0, breeze: 0.35, temple: 0.55, gap: [1.6, 4] },
  Day: { insects: 0, frogs: 0, breeze: 0.7, temple: 0, gap: [3, 7] },
  Dusk: { insects: 0.45, frogs: 0.55, breeze: 0.25, temple: 1, gap: [6, 14] },
  Night: { insects: 1, frogs: 1, breeze: 0, temple: 1, gap: [16, 45] },
} satisfies Record<TimeOfDay, { insects: number; frogs: number; breeze: number; temple: number; gap: [number, number] }>;

// Start and duration in seconds, then the pitch contour in Hz. The longer dawn
// phrases follow the human-like whistle described in kerala-village-culture.md.
type Note = [start: number, duration: number, firstHz: number, nextHz: number, ...hz: number[]];

export const phrases = {
  thrush: [
    [0, 0.28, 1450, 1740, 1820, 1805, 1730], [0.39, 0.15, 2140, 2290, 1980],
    [0.59, 0.31, 1710, 1490, 1520, 1550, 1420], [1.06, 0.23, 1330, 1620, 2070, 2020],
    [1.34, 0.4, 1810, 1825, 1800, 1820, 1770, 1510],
  ],
  warble: [
    [0, 0.13, 2200, 2960, 2470, 2100], [0.15, 0.09, 1850, 2300, 2930],
    [0.26, 0.17, 2670, 2370, 2940, 1930], [0.51, 0.12, 2160, 2750, 2340],
  ],
  twitter: [
    [0, 0.1, 3300, 4130, 2810], [0.16, 0.09, 3150, 3950, 2630],
    [0.28, 0.07, 3100, 3740, 2820], [0.39, 0.08, 2930, 3580, 2450],
  ],
} satisfies Record<string, Note[]>;

export const footfalls = {
  sneak: { gain: 0.075, rate: 0.91, low: 2300 },
  walk: { gain: 0.16, rate: 1, low: 7500 },
  run: { gain: 0.25, rate: 1.09, low: 11000 },
};
