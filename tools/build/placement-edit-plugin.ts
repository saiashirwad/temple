// Dev server only: saves the map's moves into src/content/. The page POSTs a list of edits; the
// pure text and JSON changes are in src/map/edits.ts. Vite then sees the content files change,
// so the baked World and the game's next load use the new places.

import { readFile, rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { applyPlacementEdits, placementEdits } from '../../src/map/edits.ts';

const content = (name: string) => fileURLToPath(new URL('../../src/content/' + name, import.meta.url));

async function replace(path: string, text: string) {
  await writeFile(path + '.tmp', text);
  await rename(path + '.tmp', path);
}

export function placementEdit(): Plugin {
  return {
    name: 'temple-placement-edit',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/@temple/placement-edits', async (req, res) => {
        if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json' ||
            !req.headers.host || !['http://' + req.headers.host, 'https://' + req.headers.host].includes(req.headers.origin ?? '')) {
          res.writeHead(403).end();

          return;
        }

        try {
          let body = '';

          for await (const chunk of req) {
            body += chunk;

            if (body.length > 65536) throw new Error('Edit list exceeds 64 KiB.');
          }

          const edits = placementEdits.parse(JSON.parse(body));
          const viewpointsFile = content('viewpoints.ts'), movesFile = content('placement-moves.json');
          const before = { viewpoints: await readFile(viewpointsFile, 'utf8'), moves: JSON.parse(await readFile(movesFile, 'utf8')) };
          const after = applyPlacementEdits(before, edits);

          if (after.viewpoints !== before.viewpoints) await replace(viewpointsFile, after.viewpoints);

          if (JSON.stringify(after.moves) !== JSON.stringify(before.moves)) await replace(movesFile, JSON.stringify(after.moves, null, 2) + '\n');
          res.writeHead(204).end();
        } catch (error) {
          res.writeHead(400, { 'Content-Type': 'text/plain' }).end(error instanceof Error ? error.message : String(error));
        }
      });
    },
  };
}
