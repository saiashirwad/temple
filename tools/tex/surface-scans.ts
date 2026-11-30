// Rebuild the close-range CC0 layers from the original 2K scans.
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { z } from 'zod';
import { scanFile, surfaceScans } from '../../src/content/surface-scans.ts';

const cache = join(tmpdir(), 'temple-surface-scans');

await mkdir(cache, { recursive: true });

await mkdir('public/tex/dressing', { recursive: true });

const download = z.object({ url: z.httpUrl() });
const format = z.union([z.object({ jpg: download }).transform(v => v.jpg.url), z.object({ png: download }).transform(v => v.png.url)]);
const tier = z.object({ '2k': format });
const maps = z.object({ Diffuse: tier, nor_dx: tier, arm: tier });
const side = 2048;

for (const { id, source } of surfaceScans) {
  const names = ['Diffuse', 'nor_dx', 'arm'] as const;
  const locations = names.map(key => join(cache, source + '-' + key + '.jpg'));

  if (!locations.every(path => existsSync(path))) {
    const meta = await fetch('https://api.polyhaven.com/files/' + source);

    if (!meta.ok) throw new Error(source + ': ' + meta.status);
    const urls = maps.parse(await meta.json());

    for (const [i, key] of names.entries()) {
      const response = await fetch(urls[key]['2k']);

      if (!response.ok) throw new Error(source + '/' + key + ': ' + response.status);
      await writeFile(locations[i]!, new Uint8Array(await response.arrayBuffer()));
    }
  }

  const [color, normal, arm] = await Promise.all(locations.map(path =>
    sharp(path).removeAlpha().toColourspace('srgb').resize(side, side).raw().toBuffer()));

  const surface = Buffer.alloc(side * side * 3);

  for (let i = 0; i < surface.length; i += 3) {
    const ao = 0.76 + arm![i]! / 255 * 0.24;
    const luminance = color![i]! * 0.213 + color![i + 1]! * 0.715 + color![i + 2]! * 0.072;

    for (let c = 0; c < 3; c++) {
      // Decomposing blades retain little of their orange dry cuticle. Preserve
      // photographic vein and tear contrast while bringing them into the wet mat.
      const value = id === 'leaf-bed' ? (0.84 * luminance + 0.16 * color![i+c]!) * [0.70, 0.72, 0.72][c]! : color![i+c]!;
      color![i+c] = Math.round(value * ao);
    }

    surface[i] = normal![i]!;
    surface[i+1] = normal![i+1]!;
    surface[i+2] = Math.round(arm![i+1]! * (id === 'leaf-bed' ? 0.69 : 1));
  }

  const image = (bytes: Buffer, size: number) => sharp(bytes, { raw: { width: side, height: side, channels: 3 } }).resize(size, size);

  for (const size of [512, 2048]) await image(color!, size).webp({ quality: 86 }).toFile('public/' + scanFile(id, size, false));

  for (const size of [512, 1024]) await image(surface, size).jpeg({ quality: 91, chromaSubsampling: '4:4:4' }).toFile('public/' + scanFile(id, size, true));
}
