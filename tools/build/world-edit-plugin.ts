import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import type { Plugin } from 'vite';

export function worldEdits(): Plugin {
  return {
    name: 'temple-world-edit',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/@temple/world-edits', async (req, res) => {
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

          const { revision, edits } = z.object({ revision: z.string().regex(/^[a-f0-9]{64}$/), edits: z.array(z.json()) }).parse(JSON.parse(body));

          const script = fileURLToPath(new URL('../world-edit.ts', import.meta.url));
          await new Promise<void>((resolve, reject) => {
            const child = execFile(process.execPath, ['--import', 'tsx', script, '--revision', revision, '-'], (error, _stdout, stderr) =>
              error ? reject(new Error(stderr.match(/^Error: (.+)$/m)?.[1] ?? 'Could not save World data.')) : resolve());

            child.stdin!.on('error', reject);
            child.stdin!.end(JSON.stringify(edits));
          });
          res.writeHead(204).end();
        } catch (error) {
          res.writeHead(400, { 'Content-Type': 'text/plain' }).end(String(error));
        }
      });
    },
  };
}
