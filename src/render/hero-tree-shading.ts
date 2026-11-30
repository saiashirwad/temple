import { cameras, images, instances, meshPool, shading } from '@typegpu/kit';
import { d, std, type TgpuRoot } from 'typegpu';
import { now } from './surfaces.ts';
import { treeMaterial, type treeAtlas } from './hero-tree-assets.ts';

type Atlas = Awaited<ReturnType<typeof treeAtlas>>['view'];

export function moduleSet(
  root: TgpuRoot,
  meshes: meshPool.MeshData[],
  count: number,
  color: Atlas,
  normal: Atlas,
) {
  const pool = meshPool.create(root, { ...meshPool.roomFor(meshes), extra: { surface: d.f32 } });
  const sampler = images.sampler(root);

  const kind = instances.define('ScannedTreeModule', {
    host: { weight: d.f32 },
    carry: (i) => {
      'use gpu';

      return d.vec4f(pool.extra.surface(i), 0, 0, 0);
    },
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
      const sway = std.sin(now.$ * 1.65 + row.position.x * 0.71 + v.position.y * 0.6);
      const flex = std.saturate(v.position.y * 0.12) * 0.055;

      return v.position + d.vec3f(sway * flex, 0, sway * flex * 0.32);
    },
    coverage: (p) => {
      'use gpu';
      const rgba = std.textureSample(color.$, sampler.$, p.point.uv, d.i32(p.carried.x));

      return rgba.w * p.instance.weight;
    },
    surface: (p, base) => {
      'use gpu';
      const layer = d.i32(p.carried.x);

      const point = shading.Point(p.point);
      const material = shading.Material(base);

      const rgb = std.textureSample(color.$, sampler.$, point.uv, layer).xyz;
      const n = std.textureSample(normal.$, sampler.$, point.uv, layer).xyz * 2 - 1;

      const dx = std.dpdx(point.position);
      const dy = std.dpdy(point.position);

      const uvx = std.dpdx(point.uv);
      const uvy = std.dpdy(point.uv);

      const a = std.cross(dy, point.normal);
      const b = std.cross(point.normal, dx);

      const t = a * uvx.x + b * uvy.x;
      const bt = a * uvx.y + b * uvy.y;

      const scale = std.inverseSqrt(std.max(1e-8, std.max(std.dot(t, t), std.dot(bt, bt))));
      point.normal = std.normalize(point.normal * std.max(0.1, n.z) + (t * n.x + bt * n.y) * scale);
      material.color = d.vec3f(rgb);
      material.metallic = std.select(0, -0.38, std.fract(p.carried.x) > 0.12);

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
