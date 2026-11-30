// The avatar bake stores exposed skin and cloth nap in the second UV set.
// Both the workbench and the World shade them under their own lights.
import { shading } from '@typegpu/kit';
import { d, std } from 'typegpu';

export const reflectPerson: shading.ReflectHook = (material, point, direction, radiance) => {
  'use gpu';
  const facing = std.dot(point.normal, direction);
  const diffuse = std.max(0, facing);
  const wrapped = std.max(0, (facing + 0.38) / 1.38);
  const scatter = (wrapped - diffuse) * point.uv1.x * d.vec3f(0.48, 0.24, 0.14);
  const grazing = 1 - std.saturate(std.dot(point.normal, point.view));
  const nap = point.uv1.y * diffuse * grazing * grazing;

  return shading.pbr(material, point, direction, radiance) + radiance * (material.color * scatter + nap * d.vec3f(0.16, 0.15, 0.14));
};
