import type { lighting } from '@typegpu/kit';
import type { V3 } from '../render/geo.ts';

/** Linear scene colours shared by the sky, surfaces and airborne moisture. */
export const moon = {
  sunDirection: [-0.55, 0.42, -0.72],
  sunColor: [0.46, 0.62, 1],
  sunIntensity: 0.245,
  skyTop: [0.023, 0.033, 0.068],
  skyBottom: [0.010, 0.011, 0.018],
  skyIntensity: 0.86,
  skyReflection: 1,
  fogColor: [0.024, 0.04, 0.091],
  fogDensity: 0.021,
  fogFalloff: 0.055,
  fogStart: 2.5,
} satisfies lighting.Options['settings'];

export const nightSky = {
  zenith: [0.004, 0.008, 0.031],
  horizon: [0.044, 0.038, 0.081],
  villageGlow: [0.056, 0.023, 0.038],
  cloud: [0.025, 0.031, 0.052],
  phaseLight: [-0.48, 0.12, 0.87],
  haloCore: 5, // angular width in disc radii
  haloOuter: 14,
  starPeak: 1.2,
  starContrast: 65,
  extinction: [0.12, 0.16, 0.22],
  galacticPole: [0.67, 0.35, -0.66],
  galacticLight: [0.0048, 0.0049, 0.0058],
  cloudDrift: [0.00065, -0.00028, 0],
  moonRadiance: [4.5, 3.25, 1.95],
  aureole: [0.27, 0.20, 0.14],
} satisfies Record<string, V3 | number>;

export const lampColor = {
  sodium: [1, 0.39, 0.065],
  tube: [0.77, 1, 0.89],
  led: [0.94, 0.97, 1],
  oil: [1, 0.46, 0.15],
  lantern: [1, 0.62, 0.32],
} satisfies Record<string, V3>;

export const torchBeam = { color: [1, 0.80, 0.58] satisfies V3, range: 24, inner: 0.12, outer: 0.52, intensity: 8, falterSeconds: 0.32, nearRadius: 0.85, scatter: 0.006 };

export const nightAir = {
  drift: 0.032,
  bandContrast: 0.62,
  sheetAspect: 0.19,
  sheetOpacity: 0.13,
  sheetAlbedo: 0.46,
  sheetSway: [2.4, 0.1, 0.8] satisfies V3,
  lampDensity: 0.0035,
  moonDensity: 0.0042,
  shaftColor: [0.29, 0.46, 0.85] satisfies V3,
};

export const nightPost = {
  occlusion: { radius: 0.7, power: 3 },
  exposure: { key: 0.024, lowest: 0.67, highest: 1.12, rise: 0.32, fall: 1.7 },
  bloom: { threshold: 1.25, knee: 0.45 },
  finish: { exposure: 1, glowIntensity: 0.22, vignette: 0.30 },
  shadowTint: [0.84, 0.92, 1.08] satisfies V3,
  black: [0.0025, 0.0032, 0.006] satisfies V3,
};

export const nightKnobs = { moonDegrees: 2.1, fog: 100, shafts: 100, brightness: 100 };

export function resolveNight(knobs: typeof nightKnobs) {
  const exposure = knobs.brightness / 100;

  return {
    moonRadius: Math.sin(knobs.moonDegrees * Math.PI / 360),
    fogDensity: moon.fogDensity * knobs.fog / 100,
    moonDensity: nightAir.moonDensity * knobs.shafts / 100,
    lowest: nightPost.exposure.lowest * exposure,
    highest: nightPost.exposure.highest * exposure,
  };
}
