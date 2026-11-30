import { instances } from '@typegpu/kit';
import { d, std, tgpu } from 'typegpu';
import { nightWind } from '../content/wind.ts';

// Camera position and seconds at the last two presented World frames.
export const windFrame = tgpu.accessor(d.vec4f);
const prevailing = d.vec2f(nightWind.directionX, nightWind.directionZ);

export function gustAt(at: d.v2f, time: number) {
  'use gpu';
  const front = time * nightWind.frontFrequency - std.dot(at, prevailing) * nightWind.frontSpacing;
  const crest = std.sin(front + std.sin(front * 0.41 + at.y * 0.023) * 0.8);
  const pulse = std.smoothstep(0.18, 0.97, crest);
  const eddy = std.sin(at.x * 0.37 - at.y * 0.24 - time * 1.4);

  return nightWind.strength * (nightWind.lull + pulse * (1 - nightWind.turbulence + eddy * nightWind.turbulence));
}

export function grassWind(at: d.v2f, weight: number) {
  'use gpu';

  return prevailing * (gustAt(at, windFrame.$.w) * nightWind.grassBend * weight);
}

/** Baked stem and branch displacement in metres, plus phase and edge flexibility. */
export function canopyWind(p: d.v3f, uv: d.v2f, at: d.v3f, rotation: d.v4f, rate: number, strength: number) {
  'use gpu';
  const t = windFrame.$.w;
  const gust = gustAt(at.xz, t) * strength;
  const stem = std.floor(uv.x / 32) * (0.20 / 63);
  const phase = (uv.x % 32) * (6.283 / 31) + std.dot(at.xz, d.vec2f(0.31, 0.19));
  const branch = std.floor(uv.y / 32) * (0.33 / 63);
  const edge = (uv.y % 32) * (0.07 / 31);
  const bounce = std.sin(t * rate + phase);
  const flutter = std.sin(t * rate * 4.2 + phase + std.dot(p, d.vec3f(1.1, 0.4, 0.8)));
  const along = stem + branch * (0.72 + 0.28 * bounce);
  const world = d.vec3f(prevailing.x * along, branch * bounce * 0.44 + edge * flutter, prevailing.y * along);
  const inverse = d.vec4f(rotation.xyz * -1, rotation.w);

  return p + instances.rotate(inverse, world * gust);
}
