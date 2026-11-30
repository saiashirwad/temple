// Run with node --import tsx. Export shipped geometry and its linear vertex tint.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { specimens } from '../../../src/world/vegetation/specimens.ts';
import { Document, NodeIO } from '@gltf-transform/core';

const cache = process.argv[2];

const generation = {};

await mkdir(cache, { recursive: true });

for (const [name, variants] of Object.entries({ mango: specimens.mangos, coconut: specimens.palms, banyan: specimens.banyans })) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene();
  const runs = [];
  let specimen;

  for (let i = 0; i < 3; i++) {
    const start = process.cpuUsage();
    specimen = variants[0].build();
    const used = process.cpuUsage(start);
    runs.push((used.user + used.system) / 1e6);
  }

  generation[name] = runs;
  const textures = [];

  for (const image of specimen.images) {
    const png = await sharp(image.pixels, { raw: { width: image.width, height: image.height, channels: 4 } }).png().toBuffer();
    textures.push(doc.createTexture().setImage(png).setMimeType('image/png'));
  }

  for (const part of specimen.meshes) {
    const mat = part.material;
    const material = doc.createMaterial().setBaseColorFactor(mat.color).setDoubleSided(true).setMetallicFactor(0).setRoughnessFactor(mat.roughness);

    if (mat.textures?.color) material.setBaseColorTexture(textures[mat.textures.color.image]);

    if (mat.alpha === 'mask') material.setAlphaMode('MASK').setAlphaCutoff(mat.alphaCutoff);
    const accessor = (array, type) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);

    const primitive = doc.createPrimitive().setMaterial(material).setIndices(accessor(part.indices, 'SCALAR'))
      .setAttribute('POSITION', accessor(part.positions, 'VEC3')).setAttribute('NORMAL', accessor(part.normals, 'VEC3'))
      .setAttribute('TEXCOORD_0', accessor(part.uvs, 'VEC2')).setAttribute('COLOR_0', accessor(part.extra.col, 'VEC4'));

    scene.addChild(doc.createNode().setMesh(doc.createMesh().addPrimitive(primitive)));
  }

  await writeFile(join(cache, 'current-' + name + '.glb'), await new NodeIO().writeBinary(doc));
}

await writeFile(join(cache, 'current-generation.json'), JSON.stringify(generation, null, 2) + '\n');
