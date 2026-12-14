// One row per viewpoint at the same Tick in each period. Run with node --import tsx.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { preview } from 'vite';
import { SPOTS } from '../src/content/viewpoints.ts';
import { TIMES } from '../src/content/time.ts';

const [out, ...keys] = process.argv.slice(2);

if (!out) throw new Error('Supply an output directory and optional viewpoint keys');

const views = new Map();

for (const key of keys.length ? keys : Object.keys(SPOTS)) {
  if (!Object.hasOwn(SPOTS, key)) throw new Error('Unknown viewpoint: ' + key);
  views.set(SPOTS[key].shot, SPOTS[key].at);
}

await mkdir(out, { recursive: true });

const server = await preview({ configFile: false, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--enable-unsafe-webgpu'] });

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(server.resolvedUrls.local[0] + '?harness&seed=42');
  await page.waitForFunction(() => window.harness || document.querySelector('[data-error]'), null, { timeout: 90000 });
  await page.evaluate(() => window.harness.ready());
  const tiles = [];
  const rows = [];

  for (const [name, at] of views) {
    const state = await page.evaluate(at => window.harness.goto(at), at);
    const wildlife = {};

    for (const [column, period] of TIMES.entries()) {
      const shot = await page.evaluate(async period => {
        const h = window.harness;
        h.scene.test.setTime(period);
        await h.settle();

        const image = await h.shot();
        const { timeOfDay, sound, wildlife } = h.scene.inspect();

        return { image, tick: h.state().tick, timeOfDay, audio: sound.period, wildlife };
      }, period);

      if (shot.tick !== state.tick || shot.timeOfDay !== period || shot.audio !== period)
        throw new Error(`${name} ${period}: expected Tick ${state.tick}, got ${shot.tick}, light ${shot.timeOfDay}, sound ${shot.audio}`);
      wildlife[period] = shot.wildlife;
      const image = Buffer.from(shot.image, 'base64');
      await writeFile(join(out, `${name}-${period}.png`), image);
      tiles.push({ input: await sharp(image).resize(352).png().toBuffer(), left: column * 352, top: rows.length * 198 });
    }

    if (errors.length) throw new Error(errors.join('\n'));
    rows.push({ name, at, state, wildlife });
    console.log(name);
  }

  await writeFile(join(out, 'views.json'), JSON.stringify({ columns: TIMES, rows }, null, 2));
  await sharp({ create: { width: TIMES.length * 352, height: rows.length * 198, channels: 3, background: 'black' } })
    .composite(tiles).png().toFile(join(out, 'sheet.png'));
} finally {
  await browser.close();
  await server.close();
}
