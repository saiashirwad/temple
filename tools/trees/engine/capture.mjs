// Use a clean main build for the control. Both servers expose production assets.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadavg, cpus } from 'node:os';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { installCounters } from './counters.mjs';
import { SPOTS } from '../../../src/content/viewpoints.ts';

const [dist, out, method, ...shots] = process.argv.slice(2);

const server = await preview({
  configFile: false,
  build: { outDir: dist },
  preview: { host: '127.0.0.1', port: 0 },
  logLevel: 'error',
});

const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--enable-unsafe-webgpu'] });

await mkdir(out, { recursive: true });

try {
  for (const shot of shots) {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });

    if (process.env.TREE_ASTC === '1') {
      await page.addInitScript(() => {
        const request = GPUAdapter.prototype.requestDevice;
        GPUAdapter.prototype.requestDevice = function (descriptor) {
          return request.call(this, { ...descriptor, requiredFeatures: [...(descriptor?.requiredFeatures ?? [])].filter(f => f !== 'texture-compression-bc') });
        };
      });
    }

    await page.addInitScript(installCounters);
    const errors = [];
    page.on('requestfailed', (r) => console.error(r.url(), r.failure()));
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.message.slice(0, 800));
    });
    page.on('console', (m) => {
      if (['error', 'warning'].includes(m.type())) {
        errors.push(m.text());
        console.error(m.text().slice(0, 800));
      }
    });
    const spot = SPOTS[shot];
    const params = new URLSearchParams({ seed: '42', state: '', profile: '' });

    if (shot === '1' || shot === '2') params.set('preset', shot);
    else params.set('at', spot.at.join(','));

    if (method === 'slice') params.set('heroTrees', '');
    await page.goto(server.resolvedUrls.local[0] + '?' + params);
    await page.waitForSelector('canvas[data-full-detail]', { timeout: 120000 });
    await page.waitForSelector('#perf[data-done]', { timeout: 60000 });
    await page.addStyleTag({ content: 'body > :not(canvas){visibility:hidden!important}' });
    await page.waitForTimeout(2000);

    if (method === 'slice') {
      await page.waitForFunction(() => {
        const line = document.querySelector('#state').textContent.split('\n').find(row => row.startsWith('heroTrees  '));

        if (!line) return false;
        const scene = JSON.parse(line.slice(line.indexOf('  ') + 2));

        return scene.groups.every(group => group.pending.length === 0);
      });
    }

    await page.keyboard.press('m');
    await page.waitForFunction(() => document.querySelector('#perf')?.hasAttribute('data-done'));

    const result = await page.evaluate(() => {
      const fields = {};

      for (const line of document.querySelector('#state').textContent.split('\n')) {
        const pos = line.indexOf('  ');

        if (pos < 1) continue;

        try {
          fields[line.slice(0, pos)] = JSON.parse(line.slice(pos + 2));
        } catch {}
      }

      const requests = performance.getEntriesByType('resource');

      return {
        fields,
        probe: document.querySelector('#perf').textContent,
        firstFrame: performance.getEntriesByName('game:first-frame')[0]?.startTime,
        transfer: requests.reduce((a, r) => a + r.transferSize, 0),
        heroFiles: requests
          .filter((r) => r.name.includes('/hero-trees/'))
          .map((r) => ({ name: r.name.split('/').pop(), start: r.startTime, bytes: r.encodedBodySize })),
      };
    });

    if (method === 'slice' && (!result.fields.heroTrees || errors.some((e) => e.includes('Streaming tree tier'))))
      throw new Error('Trial did not activate');
    result.countFrames = await page.evaluate(async () => {
      const frames = [];

      for (let i = 0; i < 6; i++) frames.push(await window.countTreeFrame());

      return frames;
    });
    result.counts = [...result.countFrames].sort((a,b) => a.triangles-b.triangles)[2];
    const file = join(out, method + '-' + spot.shot);
    await page.locator('canvas[data-ready]').screenshot({ path: file + '.png' });
    await writeFile(
      file + '.json',
      JSON.stringify({ ...result, load: loadavg(), machine: cpus()[0].model, errors }, null, 2),
    );
    console.log(file, result.fields.gpuMs, result.fields.heroTrees?.textureBytes);

    if (shot === 'tree-walk') {
      await page.evaluate(() => {
        const stream = document.querySelector('canvas[data-ready]').captureStream(20);

        const media = new MediaRecorder(stream, {
          mimeType: 'video/webm;codecs=vp9',
          videoBitsPerSecond: 2500000,
        });

        const chunks = [];
        media.ondataavailable = (e) => chunks.push(e.data);
        window.finishTreeClip = () =>
          new Promise((resolve) => {
            media.onstop = () => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result.split(',')[1]);
              reader.readAsDataURL(new Blob(chunks));
            };

            media.stop();
          });
        media.start();
      });
      await page.keyboard.down('w');
      const walk = [];

      for (let i = 0; i < 32; i++) {
        await page.waitForTimeout(500);
        const state = await page.locator('#state').textContent();
        walk.push(
          Object.fromEntries(
            state
              .split('\n')
              .filter((l) => /^(at|heroTrees)  /.test(l))
              .map((l) => {
                const [k, v] = l.split('  ');

                return [k, JSON.parse(v)];
              }),
          ),
        );
      }

      await page.keyboard.up('w');
      await writeFile(file + '.webm', Buffer.from(await page.evaluate(() => window.finishTreeClip()), 'base64'));
      await writeFile(file + '-motion.json', JSON.stringify(walk));
    }

    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
