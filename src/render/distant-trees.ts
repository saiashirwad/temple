import { cameras, images, instances, meshPool, shading } from '@typegpu/kit';
import { d, std, type TgpuRoot } from 'typegpu';
import type { SpecimenPack } from './specimen-pack.ts';
import { ROW_WORDS, type Placements } from '../world/layout.ts';
import type { V3 } from './geo.ts';
import type { Quat } from '../math/quat.ts';
import { Q } from './quality.ts';

/** Two intersecting axial cutouts retain parallax just outside the mesh radius.
 * A roof cutout connects crowns seen from above. At the horizon one facing cutout remains. */
const card = {
  positions: new Float32Array([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0, 0,0,.5,0,0,-.5,0,1,-.5,0,1,.5,  -.5,.65,-.5,.5,.65,-.5,.5,.65,.5,-.5,.65,.5, 0,.95,0]),
  normals: new Float32Array([0,.8,.6,0,.8,.6,0,.8,.6,0,.8,.6,.6,.8,0,.6,.8,0,.6,.8,0,.6,.8,0, 0,1,0,0,1,0,0,1,0,0,1,0,0,1,0]),
  uvs: new Float32Array([0,1,1,1,1,0,0,0, 0,1,1,1,1,0,0,0, 0,1,1,1,1,0,0,0,.5,.5]),
  indices: new Uint32Array([0,1,2,0,2,3,4,5,6,4,6,7,8,12,9,9,12,10,10,12,11,11,12,8]),
  material: { color: [1,1,1,1], roughness: 0.86, metallic: 0, emission: [0,0,0], doubleSided: true, textures: {} },
} satisfies meshPool.MeshData;

const clusterTo = Q.clusterTo;

export function distantTrees(root: TgpuRoot, pack: SpecimenPack, p: Placements, forest: number, reserve: number) {
  const atlas = images.array(root, pack.portraits);
  const reliefAtlas = images.array(root, pack.crownRelief, { color: 'linear' });
  const slopes = reliefAtlas.createView(d.texture2dArray(d.f32));
  const tiles = atlas.createView(d.texture2dArray(d.f32));
  const smooth = images.sampler(root, { wrap: 'clamp-to-edge' });
  const pool = meshPool.create(root, meshPool.roomFor([card]));
  const mesh = pool.add({ meshes: [card], images: [] });

  const Cards = instances.define('DistantTrees', {
    host: { layer: d.f32, heading: d.vec2f, crownHeight: d.f32, canopyWidth: d.f32 },
    visible: row => {
      'use gpu';

      return row.canopyWidth > 0 || std.distance(cameras.current.$.position, row.position) < clusterTo;
    },
    deform: (vertex, row) => {
      'use gpu';
      const eye = cameras.current.$.position - row.position;
      const distance = std.length(eye);
      const merge = std.smoothstep(clusterTo * 0.72, clusterTo, distance);
      const width = std.mix(1, row.canopyWidth, merge);

      if (vertex.normal.y > 0.95) {
        const roof = row.crownHeight + (1 - row.crownHeight) * (vertex.position.y - 0.35) * 1.4;
        const slope = (eye.y - row.scale.y * roof) / std.max(1, std.length(eye.xz));
        const footprint = width * std.smoothstep(0.16, 0.50, slope);

        return d.vec3f(vertex.position.x * footprint, roof, vertex.position.z * footprint);
      }

      const t = std.smoothstep(68, 96, distance);
      const dx = std.dot(eye.xz, row.heading);
      const dz = std.dot(eye.xz, d.vec2f(-row.heading.y, row.heading.x));
      const direction = d.vec2f(dz, -dx) / std.max(std.length(eye.xz), 0.001);
      const front = std.abs(vertex.normal.z) > 0.3;
      const chosen = front === (std.abs(dz) >= std.abs(dx));
      const sign = std.select(std.sign(dx), std.sign(dz), front);
      const offset = std.select(-vertex.position.z, vertex.position.x, front);
      const turned = direction * sign * offset;
      const target = std.select(d.vec2f(0), turned, chosen);
      const xz = std.mix(vertex.position.xz, target, t) * width;

      return d.vec3f(xz.x, vertex.position.y, xz.y);
    },
    bounds: (row, base) => {
      'use gpu';

      return instances.Sphere({ center: base.center, radius: base.radius * std.max(1, row.canopyWidth) });
    },
    carry: (i, row) => {
      'use gpu';

      return d.vec4f(d.f32(i >= 4) + d.f32(i >= 8), row.layer, row.crownHeight, 0);
    },
    coverage: pixel => {
      'use gpu';
      const uv = d.vec2f((std.clamp(pixel.point.uv.x, 0.006, 0.994) + pixel.carried.x) / 3, pixel.point.uv.y);

      return std.saturate(std.textureSampleBias(tiles.$, smooth.$, uv, d.i32(pixel.carried.y), -0.7).w * 1.42);
    },
    surface: (pixel, base) => {
      'use gpu';
      const uv = d.vec2f((std.clamp(pixel.point.uv.x, 0.006, 0.994) + pixel.carried.x) / 3, pixel.point.uv.y);
      const rgba = std.textureSampleBias(tiles.$, smooth.$, uv, d.i32(pixel.carried.y), -0.7);
      const material = shading.Material(base);
      material.color = base.color * rgba.xyz / std.max(rgba.w, 0.15);

      // Light the cutout as a crown. Its shoulders face sideways and the
      // upper leaves face the moon, even as the distant plane turns to the eye.
      const point = shading.Point(pixel.point);
      const pos = point.position;
      const area = std.dpdx(uv.x) * std.dpdy(uv.y) - std.dpdy(uv.x) * std.dpdx(uv.y);
      const axis = (std.dpdx(pos) * std.dpdy(uv.y) - std.dpdy(pos) * std.dpdx(uv.y)) * std.sign(area);
      const side = axis / std.max(std.length(axis), 1e-7);
      const across = pixel.point.uv.x * 2 - 1;
      const crown = pixel.carried.z;
      const rise = std.clamp((1 - uv.y - crown) / std.max(0.05, 1-crown), -0.48, 1);
      const facing = std.normalize(d.vec3f(point.view.x, 0.01, point.view.z));
      const outward = side * across + facing * std.sqrt(std.max(.04, 1-across*across));
      const shoulder = std.normalize(outward + d.vec3f(0, rise + .26, 0));
      const forward = std.cross(side, d.vec3f(0, 1, 0));
      const roof = std.normalize(d.vec3f(0, 1.2, 0) + side * across + forward * (1 - 2 * uv.y));
      const fromAbove = pixel.carried.x > 1.5;
      const normalTile = std.textureSampleBias(slopes.$, smooth.$, uv, d.i32(pixel.carried.y), -0.7);
      const relief = normalTile.xy / std.max(normalTile.w, 0.15) * 2 - 1;
      const vertical = std.select(d.vec3f(0, 1, 0), forward, fromAbove);
      point.normal = std.normalize(std.select(shoulder, roof, fromAbove) + 1.15 * (side * relief.x + vertical * relief.y));
      material.metallic = std.select(0, -.38, rgba.g > rgba.r * 1.12);

      return instances.Shaded({ point, material });
    },
  });

  const set = instances.create(root, pool, { kind: Cards, capacity: Math.max(1, forest + reserve) });

  const position: V3 = [0, 0, 0], scale: V3 = [1, 1, 1], color: V3 = [1, 1, 1];
  const rotation: Quat = [0, 0, 0, 1], heading: [number, number] = [0, 0];
  const placement = { position, rotation, scale, color, layer: 0, crownHeight: 0, canopyWidth: 1, heading };

  function fill(p: Placements, forest: number) {
    set.clear();
    const rows = p.rows;

    for (let id = 0; id < forest; id++) {
      const r = id * ROW_WORDS;

      placement.canopyWidth = rows[r + 13];
      const info = pack.metrics.get(p.catalog[rows[r + 9]])!;
      position[0] = rows[r]; position[1] = rows[r + 1]; position[2] = rows[r + 2];
      scale[0] = scale[2] = info.width * rows[r + 3]; scale[1] = info.height * rows[r + 3];
      rotation[1] = rows[r + 4]; rotation[3] = rows[r + 5];
      color[0] = rows[r + 6]; color[1] = rows[r + 7]; color[2] = rows[r + 8];
      heading[0] = rows[r + 11]; heading[1] = rows[r + 12]; placement.layer = info.layer;
      placement.crownHeight = info.crown[1] / info.height;
      set.add(mesh, placement);
    }
  }

  fill(p, forest);

  return { set, fill, destroy() { set.destroy(); pool.destroy(); atlas.destroy(); reliefAtlas.destroy(); } };
}
