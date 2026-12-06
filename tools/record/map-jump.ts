// Opens the game at a link the map made (its "Jump here in game") and the map itself, in one
// browser, and saves what each shows: the game's picture and Model, and the player's position the
// map heard from the game. Needs a GPU for the picture (docs/harness.md): run it on the Mac satellite.
//
//   npx tsx tools/record/map-jump.ts OUTDIR '/?seed=42&preset=church' 'select=viewpoint:church&view=88,0,0.5'
//
// Writes OUTDIR/game.png, state.json, map.png and map-left.txt, and prints the game's position and
// the map's "You" line, which must agree.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const [out = '.amp/recordings/map-jump', jump = '/?seed=42&preset=church', mapQuery = ''] = process.argv.slice(2);

mkdirSync(out, { recursive: true });

const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });

await server.listen();

const base = server.resolvedUrls?.local[0]?.replace(/\/$/, '');

if (!base) throw new Error('No server URL.');

const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist'] });

try {
  // One context, so the game and the map share a BroadcastChannel
  const context = await browser.newContext();
  const game = await context.newPage();
  await game.setViewportSize({ width: 1280, height: 720 });
  const url = new URL(jump, base);
  url.searchParams.set('harness', '');
  await game.goto(url.href, { waitUntil: 'commit' });
  await game.waitForFunction(() => window.harness, null, { timeout: 300_000 });
  await game.evaluate(() => window.harness!.ready());
  const state = await game.evaluate(() => window.harness!.state());
  const png = await game.evaluate(() => window.harness!.shot());
  writeFileSync(join(out, 'game.png'), Buffer.from(png!, 'base64'));
  writeFileSync(join(out, 'state.json'), JSON.stringify({ url: url.pathname + url.search, state }, null, 1));

  const map = await context.newPage();
  await map.setViewportSize({ width: 1440, height: 900 });
  await map.goto(`${base}/map.html?${mapQuery}`);
  await map.waitForSelector('#workspace[data-ready=true]', { state: 'attached', timeout: 120_000 });
  // Each drawn frame tells the map where the player stands
  await game.evaluate(() => window.harness!.advance(0.5));
  await map.waitForTimeout(1500);
  const left = await map.locator('.left').innerText();
  writeFileSync(join(out, 'map-left.txt'), left);
  await map.screenshot({ path: join(out, 'map.png') });
  console.log(JSON.stringify({ game: state.at, map: left.split('\n').filter((line, i, all) => /^\d+\.\d+, /.test(line) && all[i - 1] === 'You') }));
} finally {
  await browser.close();
  await server.close();
}
