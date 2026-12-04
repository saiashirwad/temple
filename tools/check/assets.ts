// Every file the game loads exists, and nothing ships that the game never loads. No GPU needed.
//   npx tsx tools/check/assets.ts        (exit 1 on a missing or unused file)
// Uses production asset catalogs and the prop names emitted by the world builders.
import { z } from 'zod';
import { fileURLToPath } from 'node:url';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { assetManifest } from '../../src/content/asset-manifest.ts';
import { buildTemple } from '../../src/world/town/temple.ts';
import { buildStreet } from '../../src/world/town/street.ts';
import { buildGrounds } from '../../src/world/town/grounds.ts';
import { buildVillage } from '../../src/world/town/village/index.ts';
import { TEX_LAYERS } from '../../src/generated/textures.gen.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const PUB = join(ROOT, 'public');
const want = new Set<string>();
const resources = z.array(z.object({ uri: z.string().optional() })).optional();
const modelFiles = z.object({ buffers: resources, images: resources });

if (process.argv.includes('--list')) {
  console.table(assetManifest.map(({ id, kind, file, source, licence, budgets, reference }) => ({ id, kind, file, source, licence, budgets: JSON.stringify(budgets), reference })));
}

const ids = new Set<string>();

for (const asset of assetManifest) {
  if (ids.has(asset.id)) throw new Error(`Duplicate manifest id: ${asset.id}`);
  ids.add(asset.id);

  if (/^(src|tools)\//.test(asset.source) && !existsSync(join(ROOT, asset.source)))
    throw new Error(`Missing source for ${asset.id}: ${asset.source}`);

  for (const file of [asset.file, asset.reference, ...asset.companions ?? []]) {
    if (file) want.add(file);
  }

  const gltf = asset.file;

  if (!gltf?.endsWith('.gltf') || !existsSync(join(PUB, gltf))) continue;
  const model = modelFiles.parse(JSON.parse(readFileSync(join(PUB, gltf), 'utf8')));

  for (const resource of [...model.buffers ?? [], ...model.images ?? []]) {
    if (resource.uri && !resource.uri.startsWith('data:')) want.add(join(dirname(gltf), resource.uri));
  }
}

for (const build of [buildTemple, buildStreet, buildGrounds, buildVillage]) {
  for (const prop of build().props) {
    if (!want.has(`models/${prop.name}.glb`) && !want.has(`models/${prop.name}.gltf`))
      throw new Error(`No manifest entry for placed prop: ${prop.name}`);
  }
}

const have: string[] = [];

const walk = (dir: string) => {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);

    if (statSync(p).isDirectory()) walk(p);
    else have.push(relative(PUB, p));
  }
};

walk(PUB);

const isNote = (f: string) => /^(CREDITS|LICENSE|README)(\.(txt|md))?$/i.test(basename(f));
const missing = [...want].filter((f) => !have.includes(f));
const unused = have.filter((f) => !want.has(f) && !isNote(f));

// Full asset catalog by folder and colour resolution. The first frame uses a subset.
const size = (f: string) => statSync(join(PUB, f)).size;
const mb = (n: number) => (n / 1048576).toFixed(1).padStart(5) + ' MB';
const folders = new Map<string, number>();

for (const f of have) {
  const k = f.split('/').slice(0, f.startsWith('people/clips') ? 2 : 1).join('/');
  folders.set(k, (folders.get(k) ?? 0) + size(f));
}

for (const [k, n] of [...folders].sort((a, b) => b[1] - a[1])) console.log(`${mb(n)}  ${k}`);

const loaded = [...want].filter((f) => have.includes(f));
const total = (skip: string) => loaded.filter((f) => !f.includes(skip)).reduce((n, f) => n + size(f), 0);

console.log(`catalog at one resolution: 1024 colour ${mb(total('_512_c.'))}, 512 colour ${mb(total('_1024_c.'))}, ${loaded.length - TEX_LAYERS.length - 2} files`);

for (const f of missing) console.log(`MISSING ${f}`);

for (const f of unused) console.log(`UNREGISTERED  ${f}`);

if (missing.length || unused.length) process.exit(1);

console.log('assets OK');
