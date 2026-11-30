import { createHash } from 'node:crypto';
import { open, readFile, rename, rm } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { applyBrush, edits } from '../src/workbench/scenarios/world.edit.ts';

const { positionals, values } = parseArgs({ allowPositionals: true, options: { revision: { type: 'string' } } });

if (positionals.length !== 1) throw new Error('Expected a JSON edit-list filename, or - to read stdin.');

async function readInput() {
  if (positionals[0] !== '-') return readFile(positionals[0], 'utf8');
  const chunks: Buffer[] = [];

  for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk));

  return Buffer.concat(chunks).toString('utf8');
}

const input = await readInput();
const file = new URL('../src/content/world-edits.json', import.meta.url);
const lock = new URL(file.href + '.lock');
const handle = await open(lock, 'wx');

try {
  const before = JSON.parse(await readFile(file, 'utf8'));
  const revision = createHash('sha256').update(JSON.stringify(before)).digest('hex');

  if (values.revision && revision !== values.revision) throw new Error('World data changed on disk. Reload before saving.');
  const next = edits.parse(JSON.parse(input)).reduce(applyBrush, before);
  await handle.writeFile(JSON.stringify(next, null, 2) + '\n');
  await handle.close();
  await rename(lock, file);
  console.log('Saved src/content/world-edits.json');
} catch (error) {
  await handle.close();
  await rm(lock, { force: true });
  throw error;
}
