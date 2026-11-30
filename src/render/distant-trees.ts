import { cameras, images, instances, meshPool, shading } from '@typegpu/kit';
import { d, std, type TgpuRoot } from 'typegpu';
import type { SpecimenPack } from './specimen-pack.ts';
import type { FarTree } from '../world/vegetation/planting.ts';
import { farSpecimens } from '../world/vegetation/specimens.ts';
import { yawQ } from '../math/quat.ts';
import { Q } from './quality.ts';

/** Two intersecting axial cutouts retain parallax just outside the mesh radius.
 * Beyond the second transition one camera-facing impostor carries the silhouette. */
const card = {
  positions: new Float32Array([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0, 0,0,.5,0,0,-.5,0,1,-.5,0,1,.5]),
  normals: new Float32Array([0,.8,.6,0,.8,.6,0,.8,.6,0,.8,.6,.6,.8,0,.6,.8,0,.6,.8,0,.6,.8,0]),
  uvs: new Float32Array([0,1,1,1,1,0,0,0, 0,1,1,1,1,0,0,0]),
  indices: new Uint32Array([0,1,2,0,2,3,4,5,6,4,6,7]),
  material: { color: [1,1,1,1], roughness: 0.86, metallic: 0, emission: [0,0,0], doubleSided: true, textures: {} },
} satisfies meshPool.MeshData;

export function distantTrees(root: TgpuRoot, pack: SpecimenPack, forest: FarTree[]) {
  const atlas = images.array(root, pack.portraits);
  const tiles = atlas.createView(d.texture2dArray(d.f32));
  const smooth = images.sampler(root, { wrap: 'clamp-to-edge' });
  const pool = meshPool.create(root, meshPool.roomFor([card]));
  const mesh = pool.add({ meshes: [card], images: [] });

  const Cards = instances.define('DistantTrees', {
    host: { layer: d.f32, heading: d.vec2f },
    deform: (vertex, row) => {
      'use gpu';
      const eye = cameras.current.$.position - row.position;
      const t = std.smoothstep(68, 96, std.length(eye));
      const dx = std.dot(eye.xz, row.heading);
      const dz = std.dot(eye.xz, d.vec2f(-row.heading.y, row.heading.x));
      const direction = d.vec2f(dz, -dx) / std.max(std.length(eye.xz), 0.001);
      const front = std.abs(vertex.normal.z) > 0.3;
      const chosen = front === (std.abs(dz) >= std.abs(dx));
      const sign = std.select(std.sign(dx), std.sign(dz), front);
      const offset = std.select(-vertex.position.z, vertex.position.x, front);
      const turned = direction * sign * offset;
      const target = std.select(d.vec2f(0), turned, chosen);
      const xz = std.mix(vertex.position.xz, target, t);

      return d.vec3f(xz.x, vertex.position.y, xz.y);
    },
    bounds: (_row, base) => {
      'use gpu';

      return instances.Sphere(base);
    },
    carry: (i, row) => {
      'use gpu';

      return d.vec4f(d.f32(i >= 4), row.layer, 0, 0);
    },
    coverage: pixel => {
      'use gpu';
      const uv = d.vec2f((std.clamp(pixel.point.uv.x, 0.006, 0.994) + pixel.carried.x) * 0.5, pixel.point.uv.y);

      return std.saturate(std.textureSample(tiles.$, smooth.$, uv, d.i32(pixel.carried.y)).w * 1.8);
    },
    material: (pixel, base) => {
      'use gpu';
      const uv = d.vec2f((std.clamp(pixel.point.uv.x, 0.006, 0.994) + pixel.carried.x) * 0.5, pixel.point.uv.y);
      const rgba = std.textureSample(tiles.$, smooth.$, uv, d.i32(pixel.carried.y));
      const material = shading.Material(base);
      material.color = base.color * rgba.xyz / std.max(rgba.w, 0.15);

      return material;
    },
  });

  const set = instances.create(root, pool, { kind: Cards, capacity: Math.max(1, forest.length) });

  for (const f of forest) {
    if (Q.farCards < 1 && Math.hypot(f.at[0], f.at[2]) > 200 && (((Math.sin(f.at[0] * 12.9898 + f.at[2] * 78.233) * 43758.5453) % 1) + 1) % 1 >= Q.farCards) continue;
    const specimen = f.specimen ?? farSpecimens[f.kind];
    const info = pack.metrics.get(specimen.id)!;
    set.add(mesh, { position: f.at, rotation: yawQ(f.yaw), scale: [info.width * f.scale, info.height * f.scale, info.width * f.scale],
      color: f.tint ?? [1, 1, 1], layer: info.layer, heading: [Math.cos(f.yaw), -Math.sin(f.yaw)] });
  }

  return { set, destroy() { set.destroy(); pool.destroy(); atlas.destroy(); } };
}
