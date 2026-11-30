import { cameras, shading } from '@typegpu/kit';
import { d, std } from 'typegpu';
import { nightAir } from '../content/night.ts';
import { now } from './surfaces.ts';

/** Two broad bands of moisture moving across the valley on the night breeze. */
export const humidity = (x: number, z: number, seconds: number) => {
  'use gpu';
  const downwind = x * 0.09 + z * 0.046 - seconds * nightAir.drift;
  const across = z * 0.115 - x * 0.038;

  return 1 + nightAir.bandContrast * std.sin(downwind + std.sin(across));
};

export const humidFog = (point: shading.Point) => {
  'use gpu';
  const eye = cameras.current.$.position;
  // Local banks vary along short sightlines. Long rays pass through several banks.
  const midpoint = (eye.xz + point.position.xz) * 0.5;
  const local = 1 - std.smoothstep(35, 110, std.distance(eye, point.position));
  const scale = std.mix(1, humidity(midpoint.x, midpoint.y, now.$), local);
  const through = std.pow(std.saturate(1 - shading.haze(point)), scale);

  return shading.Air({ added: shading.settings().fogColor * (1 - through), through: d.vec3f(through) });
};
