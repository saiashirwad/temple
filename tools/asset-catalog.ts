import { fileAssets } from '../src/content/asset-files.ts';
import { readFileSync } from 'node:fs';
import { load } from '@typegpu/kit/gltf';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { roomFor } from '@typegpu/kit/meshPool';
import { resolve, sep } from 'node:path';
import type { Plugin } from 'vite';

export function assetCatalog(): Plugin {
  const propSizes = 'virtual:temple-prop-sizes';
  let directory: string;

  return {
    name: 'temple-asset-catalog',
    configResolved(config) { directory = resolve(config.root, config.publicDir); },
    resolveId(source) { if (source === propSizes) return '\0' + source; },
    async load(source) {
      if (source === '\0' + propSizes) {
        const models = resolve(directory, 'models');
        const files = fileAssets.flatMap(asset => asset.kind === 'mesh' && asset.file?.startsWith('models/') ? [asset.file.slice('models/'.length)] : []);

        const entries = await Promise.all(files.map(async file => {
          const model = await load(pathToFileURL(resolve(models, file)).href, {
            fetch: async url => {
              const path = fileURLToPath(url);
              this.addWatchFile(path);

              return { ok: true, status: 200, arrayBuffer: async () => Uint8Array.from(readFileSync(path)).buffer };
            },
          });

          const { capacity: meshes, ...sizes } = roomFor([model]);

          return [file.slice(0, file.lastIndexOf('.')), { file, meshes, ...sizes }];
        }));

        return 'export default ' + JSON.stringify(Object.fromEntries(entries));
      }
    },
    configureServer(server) {
      const refresh = (file: string) => {
        if (!file.startsWith(directory + sep)) return;
        const module = server.moduleGraph.getModuleById('\0' + propSizes);

        if (module) server.moduleGraph.invalidateModule(module);
      };

      server.watcher.on('add', refresh).on('unlink', refresh).on('change', refresh);
    },
  };
}
