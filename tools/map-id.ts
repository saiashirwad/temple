// Says exactly what a map id refers to, from the code, with no browser: its kind, name, where it
// stands, the file that authors it and the line to look at. For an agent that was handed ids from
// the map's Copy IDs button.
//
//   npm run map:id -- viewpoint:church building:house:12 npc:tea_m01:0 planting:42
//   npm run map:id -- --list              every feature id
//
// People's routes (npc:…) and trees (planting:…) live in the baked World pack, so asking for one
// bakes it (about a minute).
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { collectFeatures } from '../src/map/features.ts';
import { describe, resolve } from '../src/map/selection.ts';
import { plantings } from '../src/map/trees.ts';
import { decodeWorldLayout } from '../src/world/layout.ts';

const ids = process.argv.slice(2).filter(arg => arg !== '--');
const viewpoints = readFileSync(new URL('../src/content/viewpoints.ts', import.meta.url), 'utf8');
const needsPack = ids.some(id => id.startsWith('npc:') || id.startsWith('planting:')) || ids.includes('--list');

const layout = needsPack ? await (async () => {
  const { bakeWorldLayout } = await import('./build/world-layout.ts');
  const { source } = bakeWorldLayout(1);
  const bytes = gunzipSync(source);

  return decodeWorldLayout(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
})() : null;

const features = collectFeatures(layout?.plans ?? [], viewpoints);
const byId = new Map(features.map(f => [f.id, f]));
const planted = layout ? plantings(layout) : { count: 0, x: new Float32Array(0), z: new Float32Array(0), r: new Float32Array(0), group: new Uint8Array(0), species: new Uint16Array(0), catalog: [], row: new Uint32Array(0) };

if (ids.includes('--list')) {
  for (const f of features) console.log(f.id);
  process.exit(0);
}

if (!ids.length) throw new Error('Give one or more ids, or --list.');

let missing = 0;

for (const id of ids) {
  const picked = resolve(id, byId, planted);

  if (!picked) {
    console.log(`${id}\n  NOT FOUND: nothing in the map has this id. \`npm run map:id -- --list\` lists them.`);
    missing++;
    continue;
  }

  const row = describe(picked, byId, planted);
  const line = picked.kind === 'feature' && id.startsWith('viewpoint:') ? viewpoints.split('\n').findIndex(l => l.includes(`'${id.slice(10)}':`) || l.trimStart().startsWith(id.slice(10) + ':')) + 1 : 0;
  console.log(`${row.id}\n  type:   ${row.type}\n  name:   ${row.name}\n  where:  ${row.where}\n  source: ${row.source}${line ? `\n  line:   src/content/viewpoints.ts:${line}` : ''}`);
}

process.exit(missing ? 1 : 0);
