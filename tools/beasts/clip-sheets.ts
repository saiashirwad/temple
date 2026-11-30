// Render evenly spaced samples of each embedded clip through the workbench studio.
// npx tsx tools/beasts/clip-sheets.ts dhole /tmp/dhole-clips
import { NodeIO } from '@gltf-transform/core';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { meshAssets } from '../../src/content/asset-manifest.ts';
import type { inspectModel } from '../../src/workbench/model.ts';

const [id, directory] = process.argv.slice(2);
const asset = meshAssets.find((a) => a.id === id);

if (!asset?.file || !directory) throw new Error('Expected a file-backed asset ID and output directory.');

const doc = await new NodeIO().read(join('public', asset.file));
const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0 } });

await mkdir(directory, { recursive: true });

const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--enable-unsafe-webgpu'] });

try {
  await server.listen();
  const page = await browser.newPage();
  await page.route('**/studio', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Clip sheet</title>' }),
  );
  await page.goto(server.resolvedUrls!.local[0] + 'studio');

  for (const clip of doc.getRoot().listAnimations()) {
    const name = clip.getName();
    const duration = Math.max(...clip.listSamplers().map((s) => s.getInput()!.getMax([])[0]));

    const png = await page.evaluate(
      async ({ name, duration, file }) => {
        const modulePath = '/src/workbench/model.ts';
        const studio: { inspectModel: typeof inspectModel } = await import(modulePath);
        const canvas = document.createElement('canvas');
        canvas.style.width = '256px';
        canvas.style.height = '192px';
        document.body.append(canvas);
        const sheet = document.createElement('canvas');
        const columns = 8;
        sheet.width = 256 * columns;
        sheet.height = 220;
        const ctx = sheet.getContext('2d')!;
        ctx.fillStyle = '#172024';
        ctx.fillRect(0, 0, sheet.width, sheet.height);
        ctx.font = '14px system-ui';
        ctx.fillStyle = '#fff';

        const stop = await studio.inspectModel(canvas, '/' + file, () => {}, {
          clipName: name,
          turntable(draw) {
            for (let i = 0; i < columns; i++) {
              const time = (duration * i) / columns;
              draw(74, false, false, time);
              ctx.drawImage(canvas, i * 256, 0, 256, 192);
              ctx.fillText(name + '   ' + time.toFixed(2) + ' s', i * 256 + 9, 212);
            }
          },
        });

        stop();
        canvas.remove();

        return sheet.toDataURL('image/png').split(',')[1];
      },
      { name, duration, file: asset.file },
    );

    await writeFile(join(directory, name + '.png'), Buffer.from(png, 'base64'));
    console.log(name);
  }
} finally {
  await browser.close();
  await server.close();
}
