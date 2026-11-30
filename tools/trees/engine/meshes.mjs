// Run after the bake-off's hero-lods.mjs. All coordinates below are glTF Y-up.
import { mkdir, writeFile } from 'node:fs/promises';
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

for (const [species, files] of Object.entries(sources)) {
  const info = { parts: [], materials: [] };

  for (const [name, file] of files) {
    const doc = await io.read(join(cache, file)),
      root = doc.getRoot();

    const offset = info.materials.length;

    for (const mat of root.listMaterials()) {
      const index = info.materials.length;
      const leaf = mat.getAlphaMode() === 'MASK' || (name === 'mango' && mat.getName() === 'Material.001');
      info.materials.push({ leaf });

      for (const [map, texture, background] of [
        ['color', mat.getBaseColorTexture(), 'white'],
        ['normal', mat.getNormalTexture(), '#8080ff'],
      ]) {
        const image = texture?.getImage();

        const pixels = await (
          image ? sharp(image) : sharp({ create: { width: 1, height: 1, channels: 4, background } })
        )
          .resize(512, 512, { fit: 'fill' })
          .ensureAlpha()
          .raw()
          .toBuffer();

        if (leaf && name === 'mango' && map === 'color')
          for (let i = 0; i < pixels.length; i += 4)
            pixels[i + 3] = Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) > 18 ? 255 : 0;
        await sharp(pixels, { raw: { width: 512, height: 512, channels: 4 } })
          .png()
          .toFile(join(scratch, `${species}-${index}-${map}.png`));
      }
    }

    const primitives = [];

    const lo = [Infinity, Infinity, Infinity],
      hi = [-Infinity, -Infinity, -Infinity];

    for (const node of root.listNodes())
      for (const original of node.getMesh()?.listPrimitives() ?? []) {
        const p = original.clone();
        transformPrimitive(p, node.getWorldMatrix());

        const xyz = p.getAttribute('POSITION').getArray(),
          normal = p.getAttribute('NORMAL').getArray(),
          uv = p.getAttribute('TEXCOORD_0')?.getArray();

        const mat = p.getMaterial(),
          layer = offset + root.listMaterials().indexOf(mat);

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

    const centre = { base: [0.02, -0.57, 0.1], scaffold: [1.4, -19.86, -0.45], crown: [0, 0.6, 0] }[name] ?? [
      (lo[0] + hi[0]) / 2,
      lo[1],
      (lo[2] + hi[2]) / 2,
    ];

    const unit = species === 'banyan' ? 1 : (species === 'mango' ? 8.5 : 14) / (hi[1] - lo[1]);
    const part = { name, sockets: sockets(name), tiers: {} };
    info.parts.push(part);

    for (const [tier, ratio] of [
      ['near', name === 'scaffold' ? 1 : 0.23],
      ['mid', name === 'scaffold' ? 0.4 : 0.045],
    ]) {
      const vertices = [],
        faces = [];

      for (const { xyz, normal, uv, layer, scale, shift, indices } of primitives) {
        const [idx] = MeshoptSimplifier.simplify(
          indices,
          xyz,
          3,
          Math.max(3, 3 * Math.floor((indices.length * ratio) / 3)),
          tier === 'near' ? 0.012 : 0.05,
          ['Permissive', 'Prune'],
        );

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
