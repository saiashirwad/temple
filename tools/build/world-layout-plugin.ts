import { createHash } from 'node:crypto';
import { Worker } from 'node:worker_threads';
import type { Plugin } from 'vite';

interface Bake { source: Uint8Array; files: string[]; assets: Map<string, Uint8Array> }

type Pack = 'layout' | 'specimens' | 'surface';

function bake(pack: Pack, level: number): Promise<Bake> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./world-layout-worker.mjs', import.meta.url), { workerData: { pack, level } });
    worker.once('message', resolve);
    worker.once('error', reject);
    worker.once('exit', code => reject(new Error(`Layout worker exited with code ${code}`)));
  });
}

const digest = (source: Uint8Array) => createHash('sha256').update(source).digest('hex').slice(0, 12);

export function worldLayout(pack: Pack = 'layout'): Plugin {
  let desktopSpecimens = '@temple/specimens-desktop.bin';
  let townFile = '@temple/town.bin';
  let file = `@temple/${pack}.bin`;
  const groundFiles = new Map(['desktop', 'phone'].map(tier => ['ground-' + tier, '@temple/ground-' + tier + '.bin']));
  let base: string;
  let production: boolean;

  return {
    name: `temple-world-${pack}`,
    configResolved(config) { base = config.base; production = config.command === 'build'; },
    async buildStart() {
      if (!production) return;
      const { source, files, assets } = await bake(pack, pack === 'layout' ? 9 : 6);

      for (const [name, bytes] of assets) {
        let fileName = 'assets/' + name;

        if (name === 'specimens-desktop.bin') {
          desktopSpecimens = 'assets/specimens-desktop-' + digest(bytes) + '.bin';
          fileName = desktopSpecimens;
        } else if (name === 'town.bin') {
          townFile = 'assets/town-' + digest(bytes) + '.bin';
          fileName = townFile;
        } else if (pack === 'surface') {
          const key = name.split('.')[0];
          fileName = 'assets/' + key + '-' + digest(bytes) + '.bin';
          groundFiles.set(key, fileName);
        }

        this.emitFile({ type: 'asset', fileName, source: bytes });
      }

      files.forEach(path => this.addWatchFile(path));
      file = `assets/${pack}-${digest(source)}.bin`;
      this.emitFile({ type: 'asset', fileName: file, source });
    },
    configureServer(server) {
      let cached: Promise<{ source: Uint8Array; etag: string; assets: Map<string, Uint8Array> }> | undefined;
      let inputs = new Set<string>();
      let duringBake: Set<string> | undefined;
      const affectsLayout = (path: string) => pack === 'layout' && path.endsWith('.story.ts') && path.includes('/src/content/storylines/');

      server.watcher.on('all', (_event, path: string) => {
        if (duringBake) duringBake.add(path);
        else if (inputs.has(path) || affectsLayout(path)) cached = undefined;
      });

      function current(): NonNullable<typeof cached> {
        if (cached) return cached;
        const edits = duringBake = new Set<string>();
        cached = bake(pack, 1).then(({ source, files, assets }) => {
          inputs = new Set(files);
          server.watcher.add(files);
          duringBake = undefined;

          // An edit can arrive while the worker is reading its dependency graph.
          if (files.some(path => edits.has(path)) || [...edits].some(affectsLayout)) {
            cached = undefined;

            return current();
          }

          return { source, assets, etag: '"' + digest(source) + '"' };
        }).catch(error => {
          cached = undefined;
          duringBake = undefined;
          throw error;
        });

        return cached;
      }

      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0];
        const ground = pack === 'surface' && [...groundFiles.values()].some(file => path === base + file);
        const mesh = ground ? path!.split('/').at(-1) : pack === 'specimens' && path?.startsWith(base + '@temple/mesh-') ? path.slice((base + '@temple/').length) : undefined;

        const asset = pack === 'specimens' && path === base + desktopSpecimens ? 'specimens-desktop.bin' : pack === 'layout' && path === base + townFile ? 'town.bin' : mesh;

        if (!asset && path !== base + file) return next();
        void current().then(({ source, etag, assets }) => {
          if (asset) {
            const bytes = assets.get(asset);

            if (!bytes) {
              res.writeHead(404).end();

              return;
            }

            res.setHeader('Cache-Control', 'no-cache');
            res.setHeader('Content-Type', 'application/octet-stream');
            res.end(bytes);

            return;
          }

          res.setHeader('Cache-Control', 'no-cache');
          res.setHeader('ETag', etag);

          if (req.headers['if-none-match'] === etag) {
            res.writeHead(304).end();

            return;
          }

          res.setHeader('Content-Type', 'application/octet-stream');
          res.end(source);
        }).catch(next);
      });
    },
    transformIndexHtml(_html, context) {
      if (context.path !== '/index.html') return;

      if (pack === 'surface') return [...groundFiles, ['trail-picture', file]].map(([id, href]) => ({
        tag: 'link', attrs: { id, href: base + href }, injectTo: 'head-prepend' as const,
      }));

      if (pack === 'specimens') return [[pack, file], ['specimens-desktop', desktopSpecimens]].map(([id, path]) => ({
        tag: 'link', attrs: { id: 'world-' + id, href: base + path }, injectTo: 'head-prepend' as const,
      }));

      const files = pack === 'layout' ? [[pack, file], ['town', townFile]] : [[pack, file]];

      return files.map(([id, path]) => ({ tag: 'link', attrs: { id: 'world-' + id, rel: 'preload', as: 'fetch', crossorigin: 'anonymous', href: base + path }, injectTo: 'head-prepend' }));
    },
  };
}
