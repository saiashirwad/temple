import { cameras, materials, passes, shading } from '@typegpu/kit';
import { randf } from '@typegpu/noise';
import { d, std, type TgpuRoot, type TgpuUniform } from 'typegpu';
import { grassExtent, grassGrid, grassSamples } from '../content/grass.ts';
import { phone } from './quality.ts';

const Corner = d.struct({ position: d.vec4f, world: d.vec3f, color: d.vec3f, normal: d.vec3f });
const Pixel = d.struct({ color: d.vec4f });

/** World-locked tillers. Only the square within walking distance of the eye is submitted.
 * Each instance expands into a fan of different blades from one filtered field sample. */
export function createGrass(root: TgpuRoot, field: Uint8Array, time: TgpuUniform<d.F32>) {
  const tex = root.createTexture({ size: [grassSamples, grassSamples], format: 'rgba8unorm' }).$usage('sampled');
  tex.write(field);
  const map = tex.createView(d.texture2d(d.f32));
  const linear = root.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  const { side, step, blades } = phone ? grassGrid.phone : grassGrid.desktop;
  const reach = side * step * 0.5;

  const drawing: passes.Drawing<typeof Corner, d.Infer<typeof Pixel>> = {
    label: 'near grass',
    Vertex: Corner,
    primitive: { cullMode: 'none' },
    at: (vertex, instance) => {
      'use gpu';
      const eye = cameras.current.$.position.xz;
      const cell = std.floor(eye / step) - side * 0.5 + d.vec2f(d.f32(instance % side), d.f32(instance / side));
      randf.seed2(cell + 511.7);
      const centre = (cell + d.vec2f(randf.sample(), randf.sample())) * step;
      const habitat = std.textureSampleLevel(map.$, linear.$, (centre + grassExtent + 0.5) / grassSamples, 0);
      const distance = std.distance(centre, eye);
      const fade = 1 - std.smoothstep(reach * 0.64, reach, distance);

      if (randf.sample() >= habitat.z * fade) {
        return Corner({ position: d.vec4f(2, 2, 2, 1), world: d.vec3f(0), color: d.vec3f(0), normal: d.vec3f(0, 1, 0) });
      }

      const tussock = randf.sample();
      const phase = randf.sample() * 6.283;
      const blade = d.f32(vertex / 3);
      randf.seed3(d.vec3f(cell, blade + 1));
      const angle = phase + blade * 2.39996 + randf.sample() * 0.54;
      const radial = d.vec2f(std.cos(angle), std.sin(angle));
      const across = d.vec2f(-radial.y, radial.x);
      const base = centre + radial * (0.015 + randf.sample() * 0.095);
      const h = (0.12 + habitat.w * 0.54) * (0.52 + randf.sample() * 0.71) * (0.78 + tussock * 0.4);
      const width = (0.008 + 0.017 * tussock + randf.sample() * 0.007) * (0.8 + habitat.w * 0.37);
      const spread = h * (0.14 + randf.sample() * 0.57);
      const tip = d.f32(vertex % 3 === 2);
      const wind = std.sin(time.$ * 1.35 + centre.x * 0.47 + centre.y * 0.29) * h * 0.12;
      const xz = base + radial * spread * tip + across * width * std.select(-1, 1, vertex % 3 === 1) * (1 - tip) + d.vec2f(wind, wind * 0.47) * tip;
      const y = habitat.x * 255 + habitat.y * (255 / 256) - 64 - 0.045 + h * tip;
      const world = d.vec3f(xz.x, y, xz.y);
      const reed = std.mix(d.vec3f(0.059, 0.133, 0.047), d.vec3f(0.15, 0.192, 0.049), randf.sample() * 0.85 + tussock * 0.15);
      const color = reed * (0.35 + tip * 0.82);
      const normal = std.normalize(d.vec3f(radial.x * 0.32, 1, radial.y * 0.32));

      return Corner({ position: cameras.toClip(world), world, color, normal });
    },
    pixelOf: (v) => {
      'use gpu';
      const light = shading.shade(materials.glossy(v.color, 0.92), shading.pointAt(v.world, v.normal));

      return Pixel({ color: d.vec4f(light, 1) });
    },
    color: passes.shaded,
    draw: pass => pass.draw(blades * 3, side * side),
  };

  return { drawing, instances: side * side, blades, destroy: () => tex.destroy() };
}
