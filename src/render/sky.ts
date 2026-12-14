import { environment, shading } from '@typegpu/kit';
import { perlin2d } from '@typegpu/noise';
import { d, std, tgpu } from 'typegpu';
import { now } from './surfaces.ts';
import { moon, nightSky } from '../content/night.ts';

const axis = std.normalize(d.vec3f(...moon.sunDirection));
const east = std.normalize(std.cross(d.vec3f(0, 1, 0), axis));
const phaseLight = d.vec3f(...nightSky.phaseLight);
const radiance = d.vec3f(...nightSky.moonRadiance);
const aureole = d.vec3f(...nightSky.aureole);
const north = std.cross(axis, east);
const zenith = d.vec3f(...nightSky.zenith);
const horizon = d.vec3f(...nightSky.horizon);
const glow = d.vec3f(...nightSky.villageGlow);
const cloud = d.vec3f(...nightSky.cloud);
const dust = d.vec3f(...nightSky.extinction);
const pole = std.normalize(d.vec3f(...nightSky.galacticPole));
const galacticLight = d.vec3f(...nightSky.galacticLight);
const cloudDrift = d.vec2f(nightSky.cloudDrift[0], nightSky.cloudDrift[1]);
const starAt = environment.stars({ cells: 100, chance: 0.19, size: 0.57 });

export const moonRadius = tgpu.accessor(d.f32);

export const sky = environment.background((look: d.v3f) => {
  'use gpu';
  const up = std.saturate(look.y);
  const clear = std.smoothstep(0.02, 0.28, up);
  const facing = std.saturate(std.dot(look, axis));
  const plane = look.xz / (up + 0.1) + cloudDrift * now.$;
  const vapor = perlin2d.sample(plane * 0.5) * 0.6 + perlin2d.sample(plane * 1.4 + 3) * 0.4;
  const filaments = perlin2d.sample(plane * d.vec2f(1.7, 6) + vapor);
  const cover = std.smoothstep(-0.02, 0.48, vapor + filaments * 0.15) * clear;

  if (moonRadius.$ === 0) {
    const light = shading.settings();
    const sun = std.saturate(std.dot(look, shading.towardsSun()));
    const rim = std.pow(sun, 12);
    const daylight = std.mix(light.fogColor, light.skyTop * d.vec3f(0.52, 0.8, 1.25), std.sqrt(up));
    const silver = light.fogColor + light.sunColor * (0.11 + 0.5 * rim + 0.25 * filaments);
    const glare = rim * 0.36 + std.pow(sun, 280) * 1.2 + std.smoothstep(0.99977, 0.99987, sun) * 9;

    return std.mix(daylight, silver, cover) + light.sunColor * glare * (1 - cover * 0.94);
  }

  let c = std.mix(horizon, zenith, std.sqrt(up));
  c += glow * std.exp(-up * 15) * std.saturate(0.77 + look.z * 0.23);
  c += cloud * cover * (0.55 + 2.2 * std.pow(facing, 8));
  const transmission = 1 - cover * 0.87;
  const star = starAt(look);
  // Sample a magnitude distribution with rising counts per magnitude bin. The
  // brightest few points carry most of the flux, even before extinction.
  const flux = nightSky.starPeak * std.pow(std.mix(1, nightSky.starContrast, star.seed.x), -0.86);
  const tint = std.mix(d.vec3f(1, 0.83, 0.68), d.vec3f(0.84, 0.92, 1), star.seed.y);
  const airMass = 1 / std.sqrt(up * up + 0.0025);
  const stellarAir = std.exp(-dust * airMass) * transmission * clear;
  const shimmer = std.sin(now.$ * (1.8 + 2.1 * star.seed.z) + star.seed.y * 180);
  // Kit sizes a point in render pixels. Conserve its energy as pixels grow
  // under dynamic resolution or in the lower-resolution pond reflection.
  const footprint = std.max(std.length(std.dpdx(look)), std.length(std.dpdy(look)));
  const sampleShare = std.min(1, 0.0013 / std.max(footprint, 0.00001));
  c += tint * stellarAir * (flux * star.disc * sampleShare * sampleShare * (1 + shimmer * (0.025 + 0.055 * (1 - up))));

  const latitude = std.dot(look, pole);
  const band = std.exp(-latitude * latitude * 54);
  const cloudsOfStars = perlin2d.sample((look.xy + look.z * 0.34) * 6);
  const laneOffset = (latitude + cloudsOfStars * 0.045) * 27;
  const dustLane = std.exp(-laneOffset * laneOffset);
  c += galacticLight * stellarAir * (band * (0.8 + 0.5 * cloudsOfStars) * (1 - dustLane * 0.54) * (1 - facing * facing));

  // Project the visible lunar hemisphere onto the sky and light it from one side.
  const radius = moonRadius.$;
  const angle2 = 2 * (1 - facing);

  if (angle2 < radius * radius * 1.2) {
    const p = d.vec2f(std.dot(look, east), std.dot(look, north)) / radius;
    const r2 = std.dot(p, p);
    const normal = d.vec3f(p, std.sqrt(std.saturate(1 - r2)));
    const phase = std.saturate(std.dot(normal, phaseLight));
    const disc = 1 - std.smoothstep(0.84, 1.16, r2);
    const albedo = 0.85 + 0.22 * perlin2d.sample(p * 2.8);
    c += radiance * disc * albedo * (0.025 + phase) * transmission;
  }

  // Forward scatter in the first few degrees around the lunar limb.
  const r2 = angle2 / (radius * radius);
  c += aureole * (std.exp(-r2 / (nightSky.haloCore * nightSky.haloCore)) + 0.28 * std.exp(-r2 / (nightSky.haloOuter * nightSky.haloOuter))) * (0.6 + cover * 0.4);

  return c;
});
