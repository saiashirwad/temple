import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { layerBreaches } from '../tools/check/layers.ts';

function layout(files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), 'temple-layers-'));

  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(root, path, '..'), { recursive: true });
    writeFileSync(join(root, path), text);
  }

  return root;
}

test('sim may not import render, and render may not write a Model column but may write its own copy', (t) => {
  const root = layout({
    'src/sim/model.ts': 'export interface Body { feet: number[]; grounded: boolean }\nexport interface Model { body: Body }\n',
    'src/sim/clean.ts': "import type { Model } from './model.ts';\nexport const read = (m: Model) => m.body.feet[0];\n",
    'src/sim/leak.ts': "import type { Shown } from '../render/shown.ts';\nexport type Leak = Shown;\n",
    'src/render/shown.ts': `import type { Model } from '../sim/model.ts';
export interface Shown { feet: number[] }
export function show(m: Model, previous: Shown) {
  previous.feet[0] = m.body.feet[0]!;
  previous.feet.push(1);
}
export function meddle(m: Model) {
  m.body.feet[0] = 1;
  m.body.grounded = true;
  m.body.feet.push(2);
  m.body.feet[1]++;
  delete m.body.feet[2];
}
`,
  });

  t.after(() => rmSync(root, { recursive: true, force: true }));
  const breaches = layerBreaches(root);

  assert.deepEqual(breaches.map((b) => b.replace(/ \(.*/, '')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })), [
    'src/render/shown.ts:8: render writes a Model column',
    'src/render/shown.ts:9: render writes a Model column',
    'src/render/shown.ts:10: render writes a Model column',
    'src/render/shown.ts:11: render writes a Model column',
    'src/render/shown.ts:12: render writes a Model column',
    'src/sim/leak.ts:1: sim imports render',
  ]);
});
