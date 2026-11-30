import type { lighting } from '@typegpu/kit';
import type { V3 } from '../render/geo.ts';

/** Linear scene colours shared by the sky, surfaces and airborne moisture. */
export const moon = {
  sunDirection: [-0.55, 0.42, -0.72],
  sunColor: [0.62, 0.77, 1],
  sunIntensity: 0.30,
  skyTop: [0.024, 0.032, 0.054],
  skyBottom: [0.016, 0.015, 0.014],
  skyIntensity: 0.86,
  skyReflection: 1,
  fogColor: [0.018, 0.026, 0.044],
  fogDensity: 0.016,
  fogFalloff: 0.068,
} satisfies lighting.Options['settings'];

export const nightSky = {
  zenith: [0.003, 0.006, 0.014],
  horizon: moon.fogColor,
  villageGlow: [0.033, 0.017, 0.006],
  cloud: [0.013, 0.016, 0.020],
  phaseLight: [-0.48, 0.12, 0.87],
  moonRadius: 0.00455, // sine of the angular radius of a 0.52° disc
  starPeak: 0.82,
  extinction: [0.12, 0.16, 0.22],
  galacticPole: [0.67, 0.35, -0.66],
  galacticLight: [0.0048, 0.0049, 0.0058],
  cloudDrift: [0.00065, -0.00028, 0],
  moonRadiance: [3.9, 3.85, 3.65],
  aureole: [0.074, 0.077, 0.081],
} satisfies Record<string, V3 | number>;

export const lampColor = {
  sodium: [1, 0.39, 0.065],
  tube: [0.77, 1, 0.89],
  led: [0.94, 0.97, 1],
  oil: [1, 0.46, 0.15],
  lantern: [1, 0.62, 0.32],
} satisfies Record<string, V3>;

export const torchBeam = { range: 24, inner: 0.12, outer: 0.52, intensity: 8, nearRadius: 0.85, scatter: 0.006 };

export const nightAir = {
  drift: 0.032,
  bandContrast: 0.45,
  sheetAspect: 0.19,
  sheetOpacity: 0.13,
  sheetAlbedo: 0.46,
  sheetSway: [2.4, 0.1, 0.8] satisfies V3,
  lampDensity: 0.0035,
  moonDensity: 0.0018,
  shaftColor: [0.45, 0.55, 0.74] satisfies V3,
};

export const nightPost = {
  occlusion: { radius: 0.7, power: 3 },
  exposure: { key: 0.030, lowest: 0.86, highest: 2.1, rise: 0.32, fall: 1.7 },
  bloom: { threshold: 1.25, knee: 0.45 },
  finish: { exposure: 1, glowIntensity: 0.16, vignette: 0.24 },
  black: [0.0035, 0.004, 0.0055] satisfies V3,
};
