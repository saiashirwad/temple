// Each bake reads current source, including edits to transitive TS and JSON imports.
import { fileURLToPath } from 'node:url';
import { parentPort, workerData } from 'node:worker_threads';
import { tsImport } from 'tsx/esm/api';

const files = new Set([fileURLToPath(import.meta.url)]);

const surface = workerData.pack === 'surface';
const specimens = workerData.pack === 'specimens';

const module = await tsImport(surface ? './ground-pack.ts' : specimens ? './specimen-pack.ts' : './world-layout.ts', {
  parentURL: import.meta.url,
  onImport(url) {
    if (url.startsWith('file:') && !url.includes('/node_modules/')) files.add(fileURLToPath(url));
  },
});

const result = surface ? module.bakeGroundPack() : specimens ? await module.bakeSpecimens(workerData.level) : module.bakeWorldLayout(workerData.level);

parentPort.postMessage({ ...result, files: [...files] });
