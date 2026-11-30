import { fileURLToPath } from 'node:url';
import { parentPort, workerData } from 'node:worker_threads';
import { tsImport } from 'tsx/esm/api';

const files = new Set([fileURLToPath(import.meta.url)]);

const module = await tsImport(workerData.url, {
  parentURL: import.meta.url,
  onImport(url) {
    if (url.startsWith('file:') && !url.includes('/node_modules/')) files.add(fileURLToPath(url));
  },
});

const values = {};

for (const name of workerData.names) {
  if (!(name in module)) throw Error('Missing exported World value ' + name);
  values[name] = JSON.stringify(module[name], (_key, value) => {
    if (value === Infinity || value === -Infinity || Number.isNaN(value)) throw Error('Non-finite World value in ' + name);

    return value;
  });
}

parentPort.postMessage({ values, files: [...files] });
