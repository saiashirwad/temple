// Each bake reads current source, including edits to transitive TS and JSON imports.
import { fileURLToPath } from 'node:url';
import { parentPort, workerData } from 'node:worker_threads';
import { tsImport } from 'tsx/esm/api';

const files = new Set([fileURLToPath(import.meta.url)]);

const specimens = workerData.pack === 'specimens';

const surface = workerData.pack === 'surface';

const module = await tsImport(surface ? './ground-pack.ts' : specimens ? './specimen-pack.ts' : './world-layout.ts', {
  parentURL: import.meta.url,
  onImport(url) {
    if (url.startsWith('file:') && !url.includes('/node_modules/')) files.add(fileURLToPath(url));
  },
});

const result = surface ? module.bakeGroundPack() : specimens ? module.bakeSpecimens(workerData.level) : { source: module.bakeWorldLayout(workerData.level), assets: new Map() };

parentPort.postMessage({ ...result, files: [...files] });
