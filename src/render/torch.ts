import { std } from 'typegpu';

/** Radial reflector cookie. The emitter image sits inside a faint collar and broad spill. */
export const torchCookie = (cosine: number) => {
  'use gpu';
  const radius2 = 2 * (1 - cosine);
  const hot = 1 - std.smoothstep(0.003, 0.039, radius2);
  const collar = 1 - std.smoothstep(0.002, 0.016, std.abs(radius2 - 0.055));

  return 0.29 + 0.64 * hot + 0.10 * collar;
};
