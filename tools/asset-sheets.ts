import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { meshAssets } from '../src/content/asset-manifest.ts';

const { values } = parseArgs({ options: {
  out: { type: 'string', default: 'dist/asset-sheets' },
  species: { type: 'string' },
  kind: { type: 'string' },
  asset: { type: 'string', multiple: true },
} });

const assets = meshAssets.filter(asset =>
  (!values.species || asset.id === 'tree/' + values.species || asset.id.startsWith('tree/' + values.species + '/')) &&
  (!values.kind || asset.kind === values.kind) && (!values.asset || values.asset.includes(asset.id)),
);

for (const id of values.asset ?? []) {
  if (!assets.some(asset => asset.id === id)) throw new Error(`Unknown mesh asset for this selection: ${id}`);
}

if (!assets.length) throw new Error('No meshes selected. Use --kind mesh or --kind skinned.');

const directory = resolve(values.out);

await mkdir(directory, { recursive: true });

const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0 } });
let browser;

try {
  await server.listen();
  browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--enable-unsafe-webgpu'] });
  const page = await browser.newPage();

  for (const asset of assets) {
    const params = new URLSearchParams({ scenario: 'asset.inspect', sheet: '1', asset: asset.id });
    await page.goto(`${server.resolvedUrls!.local[0]}assets.html?${params}`, { waitUntil: 'commit' });
    const workspace = page.locator('#workspace');
    await page.locator('#workspace[data-ready], #workspace[data-error]').waitFor({ state: 'attached', timeout: 180000 });
    const error = await workspace.getAttribute('data-error');

    if (error) throw new Error(`${asset.id}: ${error}`);
    const png = await workspace.getByRole('link', { name: 'Save PNG' }).getAttribute('href');

    if (!png?.startsWith('data:image/png;base64,')) throw new Error(`Missing PNG for ${asset.id}`);
    const path = resolve(directory, asset.id.replaceAll('/', '-') + '.png');
    await writeFile(path, Buffer.from(png.slice(png.indexOf(',') + 1), 'base64'));
    console.log(path);
  }
} finally {
  await browser?.close();
  await server.close();
}
