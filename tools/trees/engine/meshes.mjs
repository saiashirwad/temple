// Run after the bake-off's hero-lods.mjs. All coordinates below are glTF Y-up.
import { mkdir, writeFile, copyFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { transformPrimitive } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const [cache, scratch, out] = process.argv.slice(2);

await Promise.all([
  mkdir(scratch, { recursive: true }),
  mkdir(out, { recursive: true }),
  MeshoptSimplifier.ready,
  MeshoptEncoder.ready,
]);

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

const sources = {
  banyan: [
    ['base', 'tiers/near/base.glb'],
    ['scaffold', 'tiers/mid/scaffold.glb'],
    ['crown', 'tiers/mid/crown.glb'],
  ],
  mango: [['mango', 'mango.glb']],
  coconut: [['coconut', 'coconut.glb']],
};

let seed = 42;
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

function sockets(part) {
  if (part === 'base') return [[-0.4, -0.55, 0.86, 3.3, 4.1, 3.3, 0.22]];

  if (part === 'scaffold')
    return [
      [0, -0.3, 0, 1.32, 0.71, 1.12, -0.18],
      [-6.5, -0.18, -1.7, 0.64, 0.52, 0.56, 2.5],
      [6.2, -0.2, -2, 0.68, 0.52, 0.71, 0.96],
    ];

  if (part !== 'crown') return [[0, 0, 0, 1, 1, 1, 0]];
  const branches = [];

  for (let i = 0; i < 9; i++) {
    const a = (2 * Math.PI * i) / 9 + (random() - 0.5) * 0.26,
      r = 0.76 + 0.24 * random();

    branches.push([
      8.2 * r * Math.cos(a),
      6.2 + 2.1 * random(),
      -5.6 * r * Math.sin(a),
      1.35 + 0.37 * random(),
      0.91 + 0.29 * random(),
      1.23 + 0.34 * random(),
      a + (random() - 0.5) * 1.1,
    ]);
  }

  return [...branches, [0, 9.1, 0, 1.86, 1.18, 1.71, 0.93]];
}

function readGeometry(geometryRoot, materialNames, offset) {
  const primitives = [];

  const lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];

  for (const node of geometryRoot.listNodes())
    for (const original of node.getMesh()?.listPrimitives() ?? []) {
      const p = original.clone();
      transformPrimitive(p, node.getWorldMatrix());

      const xyz = p.getAttribute('POSITION').getArray(),
        normal = p.getAttribute('NORMAL').getArray(),
        uv = p.getAttribute('TEXCOORD_0')?.getArray();

      const mat = p.getMaterial(),
        layer = offset + materialNames.indexOf(mat.getName());

      const transform = mat.getBaseColorTextureInfo()?.getExtension('KHR_texture_transform');

      const scale = transform?.getScale() ?? [1, 1],
        shift = transform?.getOffset() ?? [0, 0];

      for (let i = 0; i < xyz.length; i++) {
        const k = i % 3;
        lo[k] = Math.min(lo[k], xyz[i]);
        hi[k] = Math.max(hi[k], xyz[i]);
      }

      primitives.push({
        xyz,
        normal,
        uv,
        layer,
        scale,
        shift,
        indices: Uint32Array.from(
          p.getIndices()?.getArray() ?? Array.from({ length: xyz.length / 3 }, (_, i) => i),
        ),
      });
    }

  return { primitives, lo, hi };
}

function nearIndices(name, indices, xyz, normal, uv, ratio) {
  if (name === 'base') return indices.slice();

  if (name !== 'crown' && name !== 'scaffold')
    return MeshoptSimplifier.simplify(
      indices,
      xyz,
      3,
      Math.max(3, 3 * Math.floor((indices.length * ratio) / 3)),
      0.012,
      ['Permissive', 'Prune'],
    )[0];
  // Keep folds and vein orientation when reducing the full master. Pruning operates on disconnected leaves.
  const attributes = new Float32Array((xyz.length / 3) * 5);

  for (let i = 0; i < xyz.length / 3; i++) {
    attributes.set(normal.subarray(3 * i, 3 * i + 3), 5 * i);
    attributes[5 * i + 3] = uv[2 * i];
    attributes[5 * i + 4] = uv[2 * i + 1];
  }

  return MeshoptSimplifier.simplifyWithAttributes(
    indices,
    xyz,
    3,
    attributes,
    5,
    [0.15, 0.15, 0.15, 0.12, 0.12],
    null,
    Math.max(3, 3 * Math.floor((indices.length * ratio) / 3)),
    0.018,
    ['Permissive', 'Prune'],
  )[0];
}

for (const [species, files] of Object.entries(sources)) {
  const info = { parts: [], materials: [] };

  for (const [name, file] of files) {
    const doc = await io.read(join(cache, file)),
      root = doc.getRoot();

    const offset = info.materials.length;

    const materialDoc =
      name === 'crown' || name === 'scaffold' ? await io.read(join(cache, 'tiers/near', name + '.glb')) : doc;

    const fullMaterials = materialDoc.getRoot().listMaterials();

    for (const proxy of root.listMaterials()) {
      const mat = fullMaterials.find((item) => item.getName() === proxy.getName());
      const index = info.materials.length;
      const leaf = mat.getAlphaMode() === 'MASK' || (name === 'mango' && mat.getName() === 'Material.001');
      info.materials.push({ leaf, roughness: mat.getRoughnessFactor() });

      for (const [map, texture] of [
        ['color', mat.getBaseColorTexture()],
        ['normal', mat.getNormalTexture()],
        ['orm', mat.getMetallicRoughnessTexture()],
        ['ao', mat.getOcclusionTexture()],
      ]) {
        const path = join(scratch, `${species}-${index}-${map}.png`);

        if (texture) await writeFile(path, await sharp(texture.getImage()).png().toBuffer());
        else await rm(path, {force:true});
      }
    }

    const materialNames = root.listMaterials().map((mat) => mat.getName());
    const mid = readGeometry(root, materialNames, offset);
    const near = materialDoc === doc ? mid : readGeometry(materialDoc.getRoot(), materialNames, offset);
    const { lo, hi } = mid;

    const centre = { base: [0.02, -0.57, 0.1], scaffold: [1.4, -19.86, -0.45], crown: [0, 0.6, 0] }[name] ?? [
      (lo[0] + hi[0]) / 2,
      lo[1],
      (lo[2] + hi[2]) / 2,
    ];

    const unit = species === 'banyan' ? 1 : (species === 'mango' ? 8.5 : 14) / (hi[1] - lo[1]);
    const part = { name, sockets: sockets(name), tiers: {} };
    info.parts.push(part);

    for (const [tier, ratio] of [
      ['near', name === 'scaffold' ? 0.48 : name === 'crown' ? 0.12 : 0.23],
      ['mid', name === 'scaffold' ? 0.4 : 0.045],
    ]) {
      const vertices = [],
        faces = [];

      for (const { xyz, normal, uv, layer, scale, shift, indices } of (tier === 'near' ? near : mid).primitives) {
        const idx =
          tier === 'near'
            ? nearIndices(name, indices, xyz, normal, uv, ratio)
            : MeshoptSimplifier.simplify(
                indices,
                xyz,
                3,
                Math.max(3, 3 * Math.floor((indices.length * ratio) / 3)),
                0.05,
                name === 'base' ? [] : ['Permissive', 'Prune'],
              )[0];

        const [remap, count] = MeshoptEncoder.reorderMesh(idx, true, true);

        const start = vertices.length / 9,
          data = new Float32Array(count * 9);

        for (let i = 0; i < remap.length; i++) {
          const dst = remap[i] * 9;

          if (remap[i] === 0xffffffff) continue;

          for (let k = 0; k < 3; k++) {
            data[dst + k] = (xyz[3 * i + k] - centre[k]) * unit;
            data[dst + 3 + k] = normal[3 * i + k];
          }

          data[dst + 6] = (uv?.[2 * i] ?? 0) * scale[0] + shift[0];
          data[dst + 7] = (uv?.[2 * i + 1] ?? 0) * scale[1] + shift[1];
          data[dst + 8] = layer;
        }

        for (const value of data) vertices.push(value);

        for (const index of idx) faces.push(start + index);
      }

      const bin = Buffer.concat([
        Buffer.from(new Float32Array(vertices).buffer),
        Buffer.from(new Uint32Array(faces).buffer),
      ]);

      part.tiers[tier] = { vertices: vertices.length / 9, indices: faces.length };
      await writeFile(join(out, `${name}-${tier}.bin`), gzipSync(bin, { level: 9 }));
    }
  }

  await writeFile(join(out, species + '.json'), JSON.stringify(info));
}

for (const [kind, file] of [
  ['color', 'diff'],
  ['normal', 'nor_gl'],
  ['orm', 'arm'],
]) {
  await copyFile(
    join(cache, 'island/textures', 'island_tree_01_branches_' + file + '_4k.jpg'),
    join(scratch, 'detail-' + kind + '.jpg'),
  );
}
