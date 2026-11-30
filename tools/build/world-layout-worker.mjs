// Each bake reads current source, including edits to transitive TS and JSON imports.
import { fileURLToPath } from 'node:url';
import { parentPort, workerData } from 'node:worker_threads';
import { tsImport } from 'tsx/esm/api';

const files = new Set([fileURLToPath(import.meta.url)]);

const town = workerData.pack === 'town';
const specimens = workerData.pack === 'specimens';

const module = await tsImport(town ? './town-pack.ts' : specimens ? './specimen-pack.ts' : './world-layout.ts', {
  parentURL: import.meta.url,
  onImport(url) {
    if (url.startsWith('file:') && !url.includes('/node_modules/')) files.add(fileURLToPath(url));
  },
});

const result = town ? module.bakeTown(workerData.level) : specimens ? module.bakeSpecimens(workerData.level) : { source: module.bakeWorldLayout(workerData.level), assets: new Map() };

parentPort.postMessage({ ...result, files: [...files] });
