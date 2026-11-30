import { d, std } from 'typegpu';
import { nightPost } from '../content/night.ts';

const black = d.vec3f(...nightPost.black);

const shadowTint = d.vec3f(...nightPost.shadowTint);

export const grade = (color: d.v3f, _uv: d.v2f) => {
  'use gpu';
  // A faint scotopic cast in the toe leaves a lamp's own spectrum in its highlights.
  const luma = std.dot(color, d.vec3f(0.2126, 0.7152, 0.0722));
  const shadow = 1 - std.smoothstep(0.015, 0.32, luma);

  return color * std.mix(d.vec3f(1), shadowTint, shadow) + black * shadow;
};
