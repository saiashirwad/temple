// Export the silhouette and planting of the real town for a matched offline hilltop test.
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { buildTown } from '../../../src/world/town/build.ts';
import { heightAt } from '../../../src/world/terrain.ts';
import { plantAll } from '../../../src/world/vegetation/planting.ts';
import { SPOTS } from '../../../src/content/viewpoints.ts';

const cache = process.argv[2];
const town = buildTown();
const doc = new Document();
const scene = doc.createScene();
const buffer = doc.createBuffer();
const data = (array, type) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);

for (const model of [town.buildings, town.flames]) {
  for (const mesh of model.meshes) {
    const mat = doc.createMaterial().setDoubleSided(true).setBaseColorFactor(mesh.material.color).setMetallicFactor(0);

    if (model === town.flames) mat.setEmissiveFactor([1, .48, .1]);

    const prim = doc.createPrimitive().setMaterial(mat).setAttribute('POSITION', data(mesh.positions, 'VEC3'))
      .setAttribute('NORMAL', data(mesh.normals, 'VEC3')).setAttribute('COLOR_0', data(mesh.extra.col, 'VEC4'))
      .setIndices(data(mesh.indices, 'SCALAR'));

    scene.addChild(doc.createNode().setMesh(doc.createMesh().addPrimitive(prim)));
  }
}

await new NodeIO().write(join(cache, 'town.glb'), doc);

const planted = plantAll(town.village.homes, town.gaps, town.village.tulsi);
const [x, z, yaw, pitch, eye] = SPOTS['1'].at;
const camera = { position: [x, -z, heightAt(x, z) + eye], yaw, pitch };

const foliage = [...planted.trees, ...planted.far].map(p => ({
  at: [p.at[0], -p.at[2], p.at[1]], scale: p.scale, yaw: p.yaw,
  palm: ['areca', 'coconut'].includes(p.specimen?.species) || p.kind === 'palm' || p.kind === 'areca',
}));

const offsets = Array.from({ length: 141 }, (_, i) => (i - 70) * 5);
const ground = offsets.map(y => offsets.map(gx => heightAt(gx, -y)));
const lamps = town.lamps.map(l => ({ at: [l.position[0], -l.position[2], l.position[1]], color: l.color }));

await writeFile(join(cache, 'overlook.json'), JSON.stringify({ camera, offsets, ground, foliage, lamps }));
