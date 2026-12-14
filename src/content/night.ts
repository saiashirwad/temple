import type { lighting } from '@typegpu/kit';
import type { V3 } from '../render/geo.ts';

/** Linear scene colours shared by the sky, surfaces and airborne moisture. */
export const moon = {
  sunDirection: [-0.55, 0.42, -0.72],
  // Moonlight is sunlight off grey rock; it reads cool only through the eye's night vision, so a
  // pale steel blue, not navy (it was [0.46, 0.62, 1]: the forest read as a blue wash)
  sunColor: [0.6, 0.71, 1],
  sunIntensity: 0.39,
  skyTop: [0.056, 0.082, 0.127],
  skyBottom: [0.023, 0.029, 0.041],
  skyIntensity: 0.86,
  skyReflection: 1,
  // Moonlit haze: a grey-blue, less saturated than the sky above it (was [0.024, 0.04, 0.091])
  fogColor: [0.048, 0.068, 0.094],
  // A clear dry-season night: haze lies in the hollows (fogFalloff), but the far ridge still
  // reads as a ridge; 0.021 flattened everything past ~60 m into one grey sheet
  fogDensity: 0.016,
  fogFalloff: 0.055,
  fogStart: 2.5,
} satisfies lighting.Options['settings'];

export const nightSky = {
  // Deep moonlit blue, not ink-violet: a long-exposure night sky is a dull slate blue overhead
  zenith: [0.0055, 0.009, 0.024],
  // Moonlit horizon: grey-blue with the haze, no violet (was [0.044, 0.038, 0.081])
  horizon: [0.035, 0.041, 0.056],
  // Sodium lamps and cooking fires light the haze over a village a dull orange-brown, not magenta
  villageGlow: [0.05, 0.03, 0.018],
  cloud: [0.027, 0.031, 0.044],
  phaseLight: [-0.48, 0.12, 0.87],
  haloCore: 5, // angular width in disc radii
  haloOuter: 14,
  starPeak: 1.85,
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

// A torch on a dry night shows only a faint beam; at 0.006 the haze lit up like milk and hid the
// ground the beam was on
export const torchBeam = { color: [1, 0.80, 0.58] satisfies V3, range: 24, inner: 0.12, outer: 0.52, intensity: 8, falterSeconds: 0.32, nearRadius: 0.85, scatter: 0.0024 };

// Guard hairs on a dhole's flanks and back scatter light at grazing angles, so a coat shows a
// faint halo of rim where the body turns away from the eye, strongest on the side the moon is on.
// `strength` is linear radiance at the very edge; the moon's side gets `moonShare` more of it.
export const furRim = { strength: 0.2, power: 2, moonShare: 0.7 };

export const nightAir = {
  drift: 0.032,
  bandContrast: 0.62,
  sheetAspect: 0.19,
  sheetOpacity: 0.19,
  sheetAlbedo: 0.46,
  sheetSway: [2.4, 0.1, 0.8] satisfies V3,
  lampDensity: 0.0035,
  // Moonbeams in the trees are a hint, not a fog bank: at 0.0042 a low moon filled the whole
  // ravine with a blue glow
  moonDensity: 0.0035,
  shaftColor: [0.44, 0.52, 0.7] satisfies V3,
};

export const nightPost = {
  occlusion: { radius: 0.7, power: 3 },
  exposure: { key: 0.034, lowest: 0.72, highest: 1.48, rise: 0.42, fall: 1.7 },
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
