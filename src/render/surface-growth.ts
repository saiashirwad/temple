import { d, std } from 'typegpu';

/** The substrate's baked grain breaks the margins of the moss and crustose lichen.
 * Colonies favour sheltered faces and upward-facing ledges that retain water. */
export function surfaceGrowth(color: d.v3f, normal: d.v3f, damp: number, grain: number) {
  'use gpu';
  const exposure = normal.z * 0.16 + normal.y * 0.24;
  const colony = damp + exposure + grain * 0.54;
  const moss = std.smoothstep(0.21, 0.43, colony);
  const crust = std.smoothstep(0.09, 0.17, colony) * (1 - std.smoothstep(0.19, 0.29, colony));
  const speckle = std.smoothstep(-0.04, 0.13, grain);
  const lichen = std.mix(color, d.vec3f(0.34, 0.36, 0.23), crust * speckle * 0.67);
  const cushion = std.mix(d.vec3f(0.041, 0.078, 0.019), d.vec3f(0.14, 0.22, 0.047), speckle);

  return std.mix(lichen, cushion, moss * 0.89);
}
