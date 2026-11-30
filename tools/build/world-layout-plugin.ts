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
        const key = name.split('.')[0];
        const fileName = pack === 'surface' ? 'assets/' + key + '-' + digest(bytes) + '.bin' : 'assets/' + name;
        this.emitFile({ type: 'asset', fileName, source: bytes });

        if (pack === 'surface') groundFiles.set(key, fileName);
      }

      files.forEach(path => this.addWatchFile(path));
      file = `assets/${pack}-${digest(source)}.bin`;
      this.emitFile({ type: 'asset', fileName: file, source });
    },
    configureServer(server) {
      let cached: Promise<{ source: Uint8Array; etag: string; assets: Map<string, Uint8Array> }> | undefined;
      let inputs = new Set<string>();
      let duringBake: Set<string> | undefined;
      server.watcher.on('all', (_event, path: string) => {
        if (duringBake) duringBake.add(path);
        else if (inputs.has(path)) cached = undefined;
      });

      function current(): NonNullable<typeof cached> {
        if (cached) return cached;
        const edits = duringBake = new Set<string>();
        cached = bake(pack, 1).then(({ source, files, assets }) => {
          inputs = new Set(files);
          server.watcher.add(files);
          duringBake = undefined;

          // An edit can arrive while the worker is reading its dependency graph.
          if (files.some(path => edits.has(path))) {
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

        if (!mesh && path !== base + file) return next();
        void current().then(({ source, etag, assets }) => {
          if (mesh) {
            const bytes = assets.get(mesh);

            if (!bytes) {
              res.writeHead(404).end();

              return;
            }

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

      return [{ tag: 'link', attrs: { id: `world-${pack}`, rel: 'preload', as: 'fetch', crossorigin: 'anonymous', href: base + file }, injectTo: 'head-prepend' }];
    },
  };
}
