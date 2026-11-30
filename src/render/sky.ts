import { environment } from '@typegpu/kit';
import { perlin2d } from '@typegpu/noise';
import { d, std } from 'typegpu';
import { moon, nightSky } from '../content/night.ts';

const axis = std.normalize(d.vec3f(...moon.sunDirection));
const east = std.normalize(std.cross(d.vec3f(0, 1, 0), axis));
const phaseLight = d.vec3f(...nightSky.phaseLight);
const north = std.cross(axis, east);
const zenith = d.vec3f(...nightSky.zenith);
const horizon = d.vec3f(...nightSky.horizon);
const glow = d.vec3f(...nightSky.villageGlow);
const cloud = d.vec3f(...nightSky.cloud);
const starAt = environment.stars({ cells: 110, chance: 0.22, size: 0.75 });

export const sky = environment.background((look: d.v3f) => {
  'use gpu';
  const up = std.saturate(look.y);
  const clear = std.smoothstep(0.02, 0.28, up);
  const facing = std.saturate(std.dot(look, axis));
  const plane = look.xz / (up + 0.1);
  const vapor = perlin2d.sample(plane * 0.5) * 0.6 + perlin2d.sample(plane * 1.4 + 3) * 0.4;
  const cover = std.smoothstep(-0.08, 0.46, vapor) * clear;
  let c = std.mix(horizon, zenith, std.sqrt(up));
  c += glow * std.exp(-up * 15) * std.saturate(0.5 + look.z * 0.5);
  c += cloud * cover * (0.55 + 2.2 * std.pow(facing, 8));
  const transmission = 1 - cover * 0.87;
  const star = starAt(look);
  const tint = std.mix(d.vec3f(1, 0.87, 0.75), d.vec3f(0.83, 0.9, 1), star.seed.y);
  c += tint * (std.pow(star.seed.x, 6) * star.disc * 0.28 * clear * transmission);

  // Project the visible lunar hemisphere onto the sky and light it from one side.
  if (facing > 0.9998) {
    const p = d.vec2f(std.dot(look, east), std.dot(look, north)) / nightSky.moonRadius;
    const r2 = std.dot(p, p);
    const normal = d.vec3f(p, std.sqrt(std.saturate(1 - r2)));
    const phase = std.saturate(std.dot(normal, phaseLight));
    const disc = 1 - std.smoothstep(0.84, 1.16, r2);
    c += d.vec3f(2.4, 2.45, 2.5) * disc * (0.012 + phase) * transmission;
  }

  c += cloud * (std.pow(facing, 320) * 2 + std.pow(facing, 16) * 0.38);

  return c;
});
