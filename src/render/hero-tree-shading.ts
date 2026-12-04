import { cameras, images, instances, meshPool, shading } from '@typegpu/kit';
import { d, std, type TgpuRoot } from 'typegpu';
import { canopyWind, windFrame } from './vegetation-wind.ts';
import { treeMaterial, type treeAtlas } from './hero-tree-assets.ts';

type Atlas = Awaited<ReturnType<typeof treeAtlas>>['view'];

export function moduleSet(
  root: TgpuRoot,
  meshes: meshPool.MeshData[],
  count: number,
  rate: number,
  height: number,
  handoff: number,
  color: Atlas,
  surface: Atlas,
  detail?: Atlas,
) {
  const pool = meshPool.create(root, { ...meshPool.roomFor(meshes), extra: { surface: d.f32 } });
  const sampler = images.sampler(root, { anisotropy: 4 });

  const barkTile = detail
    ? (uv: d.v2f) => {
        'use gpu';

        return std.textureSample(detail.$, sampler.$, uv, 0);
      }
    : (_uv: d.v2f) => {
        'use gpu';

        return d.vec4f(0.5, 0.5, 0.5, 0.5);
      };

  const kind = instances.define('ScannedTreeModule', {
    host: { weight: d.f32, rootAt: d.vec3f },
    carry: (i) => {
      'use gpu';

      return d.vec4f(pool.extra.surface(i), 0, 0, 0);
    },
    bounds: (row, base) => {
      'use gpu';

      return instances.Sphere({ center: base.center, radius: base.radius + std.max(row.scale.x, row.scale.z) * 0.5 });
    },
    visible: (row) => {
      'use gpu';

      return row.weight > 0;
    },
    deform: (v, row) => {
      'use gpu';
      const eye = windFrame.$.xyz - row.rootAt;
      const over = eye.y - std.clamp(eye.y, 0, height);
      const dist = std.length(d.vec3f(eye.x, over, eye.z));
      const strength = 1 - std.smoothstep(handoff * 0.6, handoff, dist);

      return canopyWind(v.position, v.uv, row.rootAt, row.rotation, rate, strength);
    },
    deformShadow: true,
    coverage: (p) => {
      'use gpu';
      const rgba = std.textureSample(color.$, sampler.$, p.point.uv1, d.i32(std.round(std.abs(p.carried.x))) - 1);

      return rgba.w * p.instance.weight;
    },
    surface: (p, base) => {
      'use gpu';
      const layer = d.i32(std.round(std.abs(p.carried.x))) - 1;

      const point = shading.Point(p.point);
      const material = shading.Material(base);

      const rgb = std.textureSample(color.$, sampler.$, point.uv1, layer).xyz;
      const data = std.textureSample(surface.$, sampler.$, point.uv1, layer);
      const xy = data.xy * 2 - 1;
      const n = d.vec3f(xy, std.sqrt(std.max(0.001, 1 - std.dot(xy, xy))));
      const leaf = p.carried.x < 0;

      const dx = std.dpdx(point.position);
      const dy = std.dpdy(point.position);

      const uvx = std.dpdx(point.uv1);
      const uvy = std.dpdy(point.uv1);

      const a = std.cross(dy, point.normal);
      const b = std.cross(point.normal, dx);

      const t = a * uvx.x + b * uvy.x;
      const bt = a * uvx.y + b * uvy.y;

      const scale = std.inverseSqrt(std.max(1e-8, std.max(std.dot(t, t), std.dot(bt, bt))));
      point.normal = std.normalize(point.normal * std.max(0.1, n.z) + (t * n.x + bt * n.y) * scale);
      // Two vertical projections keep grain at a fixed physical scale across the scan's UV seams.
      const wallX = barkTile(point.position.zy * 1.6);
      const wallZ = barkTile(point.position.xy * 1.6);
      const weight = std.abs(point.normal.z) / std.max(0.001, std.abs(point.normal.x) + std.abs(point.normal.z));
      // A second, finer octave a few times smaller and turned, so up close the bark keeps its
      // small fissures and flakes instead of going smooth between the big ones
      const wallX2 = barkTile(point.position.zy * 4.3 + d.vec2f(0.37, 0.61));
      const wallZ2 = barkTile(point.position.xy * 4.3 + d.vec2f(0.37, 0.61));
      const fine = std.mix(wallX, wallZ, weight) * 0.6 + std.mix(wallX2, wallZ2, weight) * 0.4;

      const grain = std.mix(
        d.vec3f(0, wallX.y - 0.5, wallX.x - 0.5),
        d.vec3f(wallZ.x - 0.5, wallZ.y - 0.5, 0),
        weight,
      ) + std.mix(
        d.vec3f(0, wallX2.y - 0.5, wallX2.x - 0.5),
        d.vec3f(wallZ2.x - 0.5, wallZ2.y - 0.5, 0),
        weight,
      ) * 0.6;

      point.normal = std.normalize(
        point.normal + std.select(0.78, 0, leaf) * (grain - point.normal * std.dot(grain, point.normal)),
      );
      material.color = rgb * std.mix(0.64, 1, data.z) * std.select(0.62 + 0.76 * fine.z, 1, leaf);
      material.roughness = std.clamp(std.select(0.71 * data.w + 0.15 * (fine.w - 0.5), data.w, leaf), 0.32, 0.94);
      material.metallic = std.select(0, -0.38, leaf);

      return instances.Shaded({ point, material });
    },
  });

  const parts = meshes.map((mesh) => pool.add({ meshes: [mesh], images: [] }));
  const set = instances.create(root, pool, { kind, capacity: count });

  return { set, parts, pool };
}

export function portraitSet(root: TgpuRoot, count: number, color: Atlas, relief: Atlas) {
  const card = {
    positions: new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]),
    normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]),
    uvs: new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
    material: treeMaterial,
  };

  const pool = meshPool.create(root, meshPool.roomFor([card]));
  const sampler = images.sampler(root, { wrap: 'clamp-to-edge' });

  // A narrow overlap between adjacent portraits avoids an azimuth or elevation snap on a walk.
  const portrait = (atlas: Atlas) => (uv: d.v2f, angles: d.v2f) => {
    'use gpu';
    const left = d.i32(std.floor(angles.x));
    const right = (left + 1) % 8;
    const share = std.smoothstep(0.32, 0.68, std.fract(angles.x));

    const low = std.mix(
      std.textureSample(atlas.$, sampler.$, uv, left),
      std.textureSample(atlas.$, sampler.$, uv, right),
      share,
    );

    const high = std.mix(
      std.textureSample(atlas.$, sampler.$, uv, left + 8),
      std.textureSample(atlas.$, sampler.$, uv, right + 8),
      share,
    );

    return std.mix(low, high, angles.y);
  };

  const pigment = portrait(color);
  const geometry = portrait(relief);

  const kind = instances.define('ScannedTreePortrait', {
    host: { weight: d.f32, yaw: d.f32 },
    bounds: (_row, base) => {
      'use gpu';

      return instances.Sphere({ center: base.center, radius: base.radius + 0.12 });
    },
    visible: (row) => {
      'use gpu';

      return row.weight > 0;
    },
    deform: (v, row) => {
      'use gpu';
      const face = std.normalize(cameras.current.$.position - row.position);
      const side = std.normalize(d.vec3f(face.z, 0, -face.x));

      return side * v.position.x + std.cross(face, side) * v.position.y;
    },
    carry: (_i, row) => {
      'use gpu';
      const face = std.normalize(cameras.current.$.position - row.position);
      const az = std.fract((std.atan2(face.x, face.z) - row.yaw) / 6.2831853 + 1) * 8;

      return d.vec4f(az, std.smoothstep(0.14, 0.29, face.y), std.sin(row.yaw), std.cos(row.yaw));
    },
    coverage: (p) => {
      'use gpu';

      return pigment(p.point.uv, p.carried.xy).w * p.instance.weight;
    },
    surface: (p, base) => {
      'use gpu';

      const point = shading.Point(p.point);
      const material = shading.Material(base);

      const sample = geometry(point.uv, p.carried.xy);
      const n = sample.xyz * 2 - 1;
      point.normal = std.normalize(
        d.vec3f(n.x * p.carried.w + n.z * p.carried.z, n.y, n.z * p.carried.w - n.x * p.carried.z),
      );
      point.position += point.view * ((sample.w - 0.5) * p.instance.scale.x);
      material.color = pigment(point.uv, p.carried.xy).xyz;
      material.metallic = std.select(0, -0.38, material.color.g > material.color.r * 1.12);

      return instances.Shaded({ point, material });
    },
  });

  const part = pool.add({ meshes: [card], images: [] });

  return { pool, set: instances.create(root, pool, { kind, capacity: count }), part };
}
