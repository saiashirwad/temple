// Write independently loadable tiers. Both use the same hierarchy and instance transforms.
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { metalRough, prune, simplify, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const cache = process.argv[2];
const destination = process.argv[3] ?? join(cache, 'tiers');
const cpu = {};
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const sources = { crown: 'island/crown.gltf', scaffold: 'ficus.glb', base: 'trunk-scan.glb' };

await MeshoptSimplifier.ready;

for (const tier of ['near', 'mid']) {
  const start = process.cpuUsage();
  const out = join(destination, tier);
  const records = {};

  await mkdir(out, { recursive: true });

  for (const [part, source] of Object.entries(sources)) {
    const doc = await io.read(join(cache, source));

    if (part === 'scaffold') await doc.transform(metalRough({ encoder: sharp }));

    await doc.transform(prune());

    if (tier === 'mid') {
      await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: .045, error: .045 }),
        textureCompress({ encoder: sharp, resize: [512, 512] }));
    }

    const path = join(out, part + '.glb');
    await io.write(path, doc);

    const triangles = doc.getRoot().listMeshes().flatMap(m => m.listPrimitives())
      .reduce((n, p) => n + p.getIndices().getCount() / 3, 0);

    const textures = doc.getRoot().listTextures();
    records[part] = { bytes: (await stat(path)).size, triangles,
      imageBytes: textures.reduce((n, t) => n + t.getImage().length, 0),
      pixels: textures.reduce((n, t) => n + t.getSize()[0] * t.getSize()[1], 0) };
  }

  await writeFile(join(out, 'inventory.json'), JSON.stringify(records, null, 2));
  const used = process.cpuUsage(start);
  cpu[tier] = (used.user + used.system) / 1e6;
}

await writeFile(join(destination, 'prepare-cpu.json'), JSON.stringify(cpu, null, 2));
