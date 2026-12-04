// Gzips each .glb in the release build in place, keeping its name, when that saves at least a
// tenth of its bytes. src/render/model-files.ts recognises the gzip header and unzips it, so the
// game downloads less on any static host. The dev server keeps serving public/ untouched.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import type { Plugin } from 'vite';

const zip = promisify(gzip);

export function gzipModels(): Plugin {
  let outDir = '';

  return {
    name: 'temple-gzip-models',
    apply: 'build',
    configResolved: config => void (outDir = resolve(config.root, config.build.outDir)),
    async closeBundle() {
      const files = (await readdir(outDir, { recursive: true })).filter(f => f.endsWith('.glb'));
      let before = 0, after = 0;

      await Promise.all(files.map(async file => {
        const path = join(outDir, file);
        const raw = await readFile(path);
        const zipped = await zip(raw, { level: 9 });
        before += raw.length;

        if (zipped.length > raw.length * 0.9) {
          after += raw.length;

          return;
        }

        after += zipped.length;
        await writeFile(path, zipped);
      }));
      this.info(`gzipped ${files.length} models: ${(before / 1e6).toFixed(1)} MB to ${(after / 1e6).toFixed(1)} MB`);
    },
  };
}
