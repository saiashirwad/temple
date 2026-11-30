// Bake against the shipped scan geometry so the original UV charts and meshes stay reusable.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { windCharacter } from '../../../src/content/wind.ts';
import type { TreeAsset } from '../../../src/render/hero-tree-assets.ts';
import { packWindVertex } from '../../build/specimen-wind.ts';

const directory = process.argv[2] ?? 'public/hero-trees';
const clamp = (n: number) => Math.max(0, Math.min(1, n));

for (const species of ['banyan', 'mango', 'coconut']) {
  const asset: TreeAsset = JSON.parse(await readFile(join(directory, species + '.json'), 'utf8'));
  const profile = windCharacter('tree/' + species);

  // Both tiers use the same wood reference, including where a simplified frond
  // overhangs the shorter of the coconut's two leaning stems.
  const wood: number[] = [];

  if (species === 'coconut') {
    const part = asset.parts[0]!;
    const data = gunzipSync(await readFile(join(directory, part.name + '-near.bin')));
    const vertex = new Float32Array(data.buffer, data.byteOffset, part.tiers.near.vertices * 9);

    for (let j = 0; j < vertex.length; j += 9) {
      if (!asset.materials[vertex[j+8]!]!.leaf) wood.push(vertex[j]!, vertex[j+1]!, vertex[j+2]!);
    }
  }

  for (const tier of ['near', 'mid'] as const) {
    const blocks: Buffer[] = [];

    for (const part of asset.parts) {
      const count = part.tiers[tier].vertices;
      const weights = new Uint16Array(count * 2);

      // These two modules meet at multiple differently scaled sockets. Keep their wood rigid.
      if (part.name !== 'base' && part.name !== 'scaffold') {
        const unpacked = gunzipSync(await readFile(join(directory, part.name + '-' + tier + '.bin')));
        const vertex = new Float32Array(unpacked.buffer, unpacked.byteOffset, count * 9);

        for (let i = 0; i < count; i++) {
          const j = i * 9, x = vertex[j]!, y = vertex[j+1]!, z = vertex[j+2]!;
          const leaf = asset.materials[vertex[j+8]!]!.leaf;
          const height = clamp(y / (part.name === 'crown' ? 4.4 : 2 * asset.centre[1]));
          let arm = clamp(Math.hypot(x, z) / (part.name === 'crown' ? 2.5 : 4.2)) * height;

          if (species === 'coconut') {
            // Find the attachment on either leaning stem. A hanging leaf can sit below the fork.
            let nearest = Infinity;

            if (leaf) {
              for (let k = 0; k < wood.length; k += 3) {
                nearest = Math.min(nearest, (x-wood[k]!)**2 + (y-wood[k+1]!)**2 + (z-wood[k+2]!)**2);
              }
            }

            arm = leaf ? clamp(Math.sqrt(nearest) / 4.1) : 0;
          }

          const phase = 0.5 + 0.5 * Math.sin(Math.atan2(z, x) * 3 + y * 0.17);
          const edge = leaf ? arm * (0.3 + 0.7 * Math.abs(Math.sin(vertex[j+6]! * Math.PI))) : 0;
          const stem = part.name === 'crown' ? 0 : height*height*(3-2*height) * profile.stem;
          packWindVertex(weights, i, stem, arm*arm * profile.branch, edge * profile.edge, phase);
        }
      }

      blocks.push(Buffer.from(weights.buffer));
    }

    await writeFile(join(directory, species + '-' + tier + '-wind.bin'), gzipSync(Buffer.concat(blocks), { level: 9 }));
  }
}
