import { cameras, images, instances, meshPool, shading, type OrbitCamera } from '@typegpu/kit';
import { d, std, tgpu, type TgpuRoot } from 'typegpu';
import { DESKTOP_PORTRAIT_VIEWS, PORTRAIT_VIEWS, type SpecimenPack } from './specimen-pack.ts';
import { ROW_WORDS, type Placements } from '../world/layout.ts';
import type { V3 } from './geo.ts';
import type { Quat } from '../math/quat.ts';
import { phone, Q } from './quality.ts';

/** Two intersecting axial cutouts retain parallax just outside the mesh radius.
 * A roof cutout connects the crowns seen from above. */
const card = {
  positions: new Float32Array([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0, 0,0,.5,0,0,-.5,0,1,-.5,0,1,.5,  -.5,.65,-.5,.5,.65,-.5,.5,.65,.5,-.5,.65,.5, 0,.95,0]),
  normals: new Float32Array([0,.8,.6,0,.8,.6,0,.8,.6,0,.8,.6,.6,.8,0,.6,.8,0,.6,.8,0,.6,.8,0, 0,1,0,0,1,0,0,1,0,0,1,0,0,1,0]),
  uvs: new Float32Array([0,1,1,1,1,0,0,0, 0,1,1,1,1,0,0,0, 0,1,1,1,1,0,0,0,.5,.5]),
  indices: new Uint32Array([0,1,2,0,2,3,4,5,6,4,6,7,8,12,9,9,12,10,10,12,11,11,12,8]),
  material: { color: [1,1,1,1], roughness: 0.86, metallic: 0, emission: [0,0,0], doubleSided: true, textures: {} },
} satisfies meshPool.MeshData;

const clusterTo = Q.clusterTo;

export function distantTrees(root: TgpuRoot, pack: SpecimenPack, p: Placements, forest: number, reserve: number, view: OrbitCamera, excluded?: Set<number>) {
  const atlas = images.array(root, pack.portraits);
  const reliefAtlas = images.array(root, pack.crownRelief, { color: 'linear' });
  const slopes = reliefAtlas.createView(d.texture2dArray(d.f32));
  const tiles = atlas.createView(d.texture2dArray(d.f32));
  const smooth = images.sampler(root, { wrap: 'clamp-to-edge', anisotropy: Q.anisotropy });
  const pool = meshPool.create(root, meshPool.roomFor([card]));
  const mesh = pool.add({ meshes: [card], images: [] });

  const portraitUv = (uv: d.v2f, carried: d.v4f, sight: d.v3f) => {
    'use gpu';
    const back = carried.x < 1.5 && std.dot(carried.zw, sight.xz) < 0;
    const panel = carried.x + std.select(0, 3, back);

    return d.vec2f((std.clamp(uv.x, 0.006, 0.994) + panel) / PORTRAIT_VIEWS, uv.y);
  };

  // Logical azimuths, clockwise from +Z, into the two axial bakes. Back
  // panels keep the front panel's U axis, so their horizontal UV is reversed.
  const panels = tgpu.const(d.arrayOf(d.f32, 8), [0, 5, 1, 6, 3, 7, 4, 8]);

  const localSight = (position: d.v3f, rotation: d.v4f) => {
    'use gpu';

    return instances.rotate(d.vec4f(rotation.xyz * -1, rotation.w), cameras.current.$.position - position);
  };

  const Portrait = d.struct({ color: d.vec4f, normal: d.vec3f, offset: d.vec3f });

  const desktopSample = (uv: d.v2f, layer: number, angle: number, index: number, roof: boolean) => {
    'use gpu';
    const side = d.u32(index) % 8;
    const panel = std.select(panels.$[side], 2, roof);
    const flip = std.select(1, -1, !roof && side >= 4);
    const theta = d.f32(side) * (Math.PI / 4);
    const delta = angle - theta;
    const center = uv.x - 0.5;
    const projected = std.select(center * std.cos(delta), center, roof);
    const dx = std.dpdx(uv) / d.vec2f(DESKTOP_PORTRAIT_VIEWS, 1);
    const dy = std.dpdy(uv) / d.vec2f(DESKTOP_PORTRAIT_VIEWS, 1);
    const probe = d.vec2f((0.5 + projected * flip + panel) / DESKTOP_PORTRAIT_VIEWS, uv.y);
    const initial = std.textureSampleGrad(slopes.$, smooth.$, probe, layer, dx, dy);
    const shift = (initial.z / std.max(initial.w, 0.001) - 0.5) * std.sin(delta);
    const x = 0.5 + flip * (projected + std.select(0, shift, !roof && initial.w > 0.25));
    const at = d.vec2f((std.clamp(x, 0.002, 0.998) + panel) / DESKTOP_PORTRAIT_VIEWS, uv.y);
    const color = std.textureSampleGrad(tiles.$, smooth.$, at, layer, dx, dy);
    const data = std.textureSampleGrad(slopes.$, smooth.$, at, layer, dx, dy);
    const relief = data.xyz / std.max(data.w, 0.001);
    const tangent = relief.xy * 2 - 1;
    const forward = std.select(d.vec3f(std.sin(theta), 0, std.cos(theta)), d.vec3f(0, 1, 0), roof);
    const right = std.select(d.vec3f(forward.z, 0, -forward.x) * flip, d.vec3f(1, 0, 0), roof);
    const up = std.select(d.vec3f(0, 1, 0), d.vec3f(0, 0, 1), roof);
    const normal = right * tangent.x + up * tangent.y + forward * std.sqrt(std.max(0.001, 1 - std.dot(tangent, tangent)));

    return Portrait({ color, normal: normal * data.w, offset: forward * (relief.z - std.select(0.5, 0, roof)) });
  };

  const portraitAt = (uv: d.v2f, carried: d.v4f) => {
    'use gpu';
    const azimuth = carried.z;
    const lower = std.floor(azimuth);
    const angle = azimuth * (Math.PI / 4);
    const roof = carried.x > 1.5;
    const a = desktopSample(uv, d.i32(carried.y), angle, lower, roof);
    const b = desktopSample(uv, d.i32(carried.y), angle, lower + 1, roof);
    const mix = std.fract(azimuth);

    return Portrait({ color: std.mix(a.color, b.color, mix), normal: std.mix(a.normal, b.normal, mix), offset: std.mix(a.offset, b.offset, mix) });
  };

  const Cards = instances.define('DistantTrees', {
    host: { layer: d.f32, crownHeight: d.f32, canopyWidth: d.f32 },
    visible: row => {
      'use gpu';

      return row.canopyWidth > 0 || std.distance(view.uniform.$.position, row.position) < clusterTo;
    },
    deform: (vertex, row) => {
      'use gpu';
      const eye = cameras.current.$.position - row.position;
      const distance = std.distance(view.uniform.$.position, row.position);
      const merge = std.smoothstep(clusterTo * 0.72, clusterTo, distance);
      const width = std.mix(1, row.canopyWidth, merge);

      if (vertex.normal.y > 0.95) {
        const roof = row.crownHeight + (1 - row.crownHeight) * (vertex.position.y - 0.35) * 1.4;
        const slope = (eye.y - row.scale.y * roof) / std.max(1, std.length(eye.xz));
        const footprint = width * std.smoothstep(0.16, 0.50, slope);

        return d.vec3f(vertex.position.x * footprint, roof, vertex.position.z * footprint);
      }

      if (!phone) {
        const sight = localSight(row.position, row.rotation);
        const right = d.vec2f(sight.z, -sight.x) / std.max(std.length(sight.xz), 0.001);

        return d.vec3f(right.x * vertex.position.x * width, vertex.position.y, right.y * vertex.position.x * width);
      }

      return d.vec3f(vertex.position.x * width, vertex.position.y, vertex.position.z * width);
    },
    bounds: (row, base) => {
      'use gpu';

      return instances.Sphere({ center: base.center, radius: base.radius * std.max(1, row.canopyWidth) });
    },
    carry: (i, row) => {
      'use gpu';
      const plane = d.f32(i >= 4) + d.f32(i >= 8);

      if (!phone) {
        const sight = localSight(row.position, row.rotation);
        const azimuth = std.fract(std.atan2(sight.x, sight.z) / (2 * Math.PI) + 1) * 8;

        return d.vec4f(plane, row.layer, azimuth, 0);
      }

      const axis = instances.rotate(row.rotation, std.select(d.vec3f(0, 0, 1), d.vec3f(1, 0, 0), i >= 4));

      return d.vec4f(plane, row.layer, axis.x, axis.z);
    },
    coverage: pixel => {
      'use gpu';

      if (!phone) {
        return std.saturate(portraitAt(pixel.point.uv, pixel.carried).color.w * 1.42);
      }

      const uv = portraitUv(pixel.point.uv, pixel.carried, pixel.point.view);

      return std.saturate(std.textureSample(tiles.$, smooth.$, uv, d.i32(pixel.carried.y)).w * 1.42);
    },
    surface: (pixel, base) => {
      'use gpu';
      const point = shading.Point(pixel.point);
      const row = pixel.instance;
      const plane = pixel.carried.x;
      const top = plane > 1.5;
      let rgba = d.vec4f();

      if (!phone) {
        const sample = portraitAt(point.uv, pixel.carried);
        rgba = d.vec4f(sample.color);
        point.normal = std.normalize(instances.rotate(row.rotation, sample.normal + d.vec3f(0, 0.0001, 0)));

        if (top) point.position.y = row.position.y + sample.offset.y * row.scale.y;
        else point.position += instances.rotate(row.rotation, sample.offset) * row.scale.x;
      } else {
        const uv = portraitUv(point.uv, pixel.carried, point.view);
        const layer = d.i32(pixel.carried.y);
        rgba = std.textureSample(tiles.$, smooth.$, uv, layer);
        const tile = std.textureSample(slopes.$, smooth.$, uv, layer);
        const relief = tile.xyz / std.max(tile.w, 0.001);
        const tangent = relief.xy * 2 - 1;
        const axis = std.select(d.vec3f(0, 0, 1), d.vec3f(1, 0, 0), plane > 0.5);
        const sign = std.select(-1, 1, std.dot(pixel.carried.zw, point.view.xz) >= 0);
        const forward = std.select(axis * sign, d.vec3f(0, 1, 0), top);
        const right = std.select(d.vec3f(1, 0, 0), d.vec3f(0, 0, -1), plane === 1);
        const up = std.select(d.vec3f(0, 1, 0), d.vec3f(0, 0, 1), top);
        const local = right * tangent.x + up * tangent.y + forward * std.sqrt(std.max(0.001, 1 - std.dot(tangent, tangent)));
        point.normal = std.normalize(instances.rotate(row.rotation, local));

        if (top) point.position.y = row.position.y + relief.z * row.scale.y;
        else point.position += instances.rotate(row.rotation, forward) * ((relief.z - 0.5) * row.scale.x);

      }

      const material = shading.Material(base);
      material.color = base.color * rgba.xyz / std.max(rgba.w, 0.15);
      const leaf = rgba.g > rgba.r * 1.12;
      material.metallic = std.select(0, -0.48, leaf);
      material.roughness = std.select(0.85, 0.52, leaf);

      return instances.Shaded({ point, material });
    },
  });

  const set = instances.create(root, pool, { kind: Cards, capacity: Math.max(1, forest + reserve) });

  const position: V3 = [0, 0, 0], scale: V3 = [1, 1, 1], color: V3 = [1, 1, 1];
  const rotation: Quat = [0, 0, 0, 1];
  const placement = { position, rotation, scale, color, layer: 0, crownHeight: 0, canopyWidth: 1 };

  function fill(p: Placements, forest: number) {
    set.clear();
    const rows = p.rows;

    for (let id = 0; id < forest; id++) {
      if (excluded?.has(id)) continue;
      const r = id * ROW_WORDS;

      placement.canopyWidth = rows[r + 13];
      const info = pack.metrics.get(p.catalog[rows[r + 9]])!;
      position[0] = rows[r]; position[1] = rows[r + 1]; position[2] = rows[r + 2];
      scale[0] = scale[2] = info.width * rows[r + 3]; scale[1] = info.height * rows[r + 3];
      rotation[1] = rows[r + 4]; rotation[3] = rows[r + 5];
      color[0] = rows[r + 6]; color[1] = rows[r + 7]; color[2] = rows[r + 8];
      placement.layer = info.layer;
      placement.crownHeight = info.crown[1] / info.height;
      set.add(mesh, placement);
    }
  }

  fill(p, forest);

  return { set, fill, destroy() { set.destroy(); pool.destroy(); atlas.destroy(); reliefAtlas.destroy(); } };
}
