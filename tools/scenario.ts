// Use the same static game and workbench entries as a human player.
import type { Snapshot } from '../src/scenario/checkpoint.ts';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
import { z } from 'zod';
import { createServer, preview } from 'vite';
import { parseArgs } from 'node:util';
import { mkdir, mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { readFirstFrame, verifyFirstFrame, type FirstFrame } from './scenario/first-frame.ts';
import { encounterFor } from '../src/game/presets.ts';
import { startClip, writeSheet, type Panel } from './scenario/media.ts';

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    help: { type: 'boolean' }, list: { type: 'boolean' }, 'list-shots': { type: 'boolean' }, headed: { type: 'boolean' },
    'save-edits': { type: 'boolean' }, game: { type: 'boolean' }, built: { type: 'boolean' }, out: { type: 'string' }, seed: { type: 'string' },
    param: { type: 'string', multiple: true }, shot: { type: 'string', multiple: true },
    spread: { type: 'boolean' }, target: { type: 'string' }, clip: { type: 'string' }, sheet: { type: 'string' },
  },
});

if (values.help) {
  console.log(`npm run scenario -- <id> [--game] [--seed N] [--param key=value]
  --save-edits            Save the world.edit strokes after the last checkpoint
  --built                 Run against dist/ from npm run build
  --list                  List scenario IDs
  --list-shots            Rehearse this scenario and list its available checkpoints
  --shot NAME             Capture a checkpoint (repeat to select several)
  --spread                Write a labeled PNG sheet (all checkpoints by default)
  --clip SECONDS          Record the page starting at the first selected checkpoint
  --target SELECTOR       Crop stills to one DOM element, e.g. canvas or #workspace
  --out DIR               Save artifacts here (defaults to a temporary folder for captures)
  --headed                Show Chromium during the run
  --sheet FILE DIR...     Combine frames from existing capture directories into one PNG`);
  process.exit(0);
}

interface Shot { name: string; file: string; state?: Snapshot }

if (values.sheet) {
  const savedCapture = z.object({
    scenario: z.string(),
    shots: z.array(z.object({ name: z.string(), file: z.string() })),
  });

  const panels: Panel[] = [];

  for (const folder of positionals) {
    const result = savedCapture.parse(JSON.parse(await readFile(join(folder, 'result.json'), 'utf8')));

    for (const shot of result.shots) panels.push({ label: result.scenario + ' / ' + shot.name, path: join(folder, shot.file) });
  }

  await writeSheet(values.sheet, panels);
  console.log(resolve(values.sheet));
  process.exit(0);
}

const surfaces = (await readdir('src/workbench/scenarios')).filter(f => f.endsWith('.ts')).map(f => f.slice(0, -3)).sort();

const gameScenarios = ['story.bungalow-ending', 'story.village-departure', 'world.walk'];
const ids = [...surfaces, ...gameScenarios, 'asset.inspect'].sort();

if (values.list || !positionals.length) {
  console.log(ids.join('\n'));
  process.exit(0);
}

const [id] = positionals;

if (!id || positionals.length !== 1 || !ids.includes(id)) throw new Error('Expected one scenario ID. Use --list.');

if (values['save-edits'] && id !== 'world.edit') throw new Error('--save-edits requires world.edit.');

if (values.game && !gameScenarios.includes(id))
  throw new Error('Full-game scenarios: ' + gameScenarios.join(', '));

const seconds = Number(values.clip ?? 0);

if (values.clip !== undefined && (!Number.isFinite(seconds) || seconds < 0.25 || seconds > 30))
  throw new Error('--clip takes a duration between 0.25 and 30 seconds.');

const requested = [...new Set(values.shot ?? [])];

if (requested.some(name => !/^[a-z0-9][a-z0-9-]*$/.test(name))) throw new Error('Invalid checkpoint name. Use --list-shots.');

const listing = !!values['list-shots'];
const selection = listing || (values.spread && !requested.length) ? ['*'] : requested.length ? requested : ['ready'];

const params = new URLSearchParams(values.param?.map(pair => {
  const eq = pair.indexOf('=');

  if (eq < 1) throw new Error('Expected --param key=value');

  return [pair.slice(0, eq), pair.slice(eq + 1)];
}));

if (values['save-edits'] && !params.has('edits')) throw new Error('--save-edits requires a JSON edit list in --param edits=…');

params.set('scenario', id);

params.set('run', '1');

if (selection.includes('*')) params.append('shot', '*');
else for (const shot of requested) params.append('shot', shot);

if (values.seed !== undefined) params.set('seed', values.seed);

const game = gameScenarios.includes(id);
const assets = id === 'asset.inspect';

if (values.built && !game) throw new Error(id + ' requires the development server.');

if (!values.game && !values.built && !assets) params.set('workbench', '1');

if (id === 'world.walk' && params.has('view')) params.set('preset', params.get('view')!);

const entry = (assets ? '/assets.html' : '/') + '?' + params;
const capture = !listing && (values.out !== undefined || values.spread || values.target || requested.length > 0 || seconds > 0);
const folder = capture ? (values.out ? resolve(values.out) : await mkdtemp(join(tmpdir(), id + '-'))) : undefined;

if (folder) await mkdir(folder, { recursive: true });

const local = { host: '127.0.0.1', port: 0 };
const server = values.built ? await preview({ preview: local, logLevel: 'error' }) : await createServer({ server: local, logLevel: 'error' });
let browser;

try {
  if ('listen' in server) await server.listen();
  const base = server.resolvedUrls?.local[0];

  if (!base) throw new Error('No local HTTP URL available.');
  const asset = params.get('asset') ?? '';
  const inspectMesh = id === 'asset.inspect' && (await import('../src/content/asset-manifest.ts')).meshAssets.some(entry => entry.id === asset || entry.file === asset);
  const needsGpu = !assets || inspectMesh;
  browser = await chromium.launch({
    headless: !values.headed,
    channel: needsGpu ? 'chromium' : undefined,
    args: ['--enable-unsafe-webgpu'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors: string[] = [], available: string[] = [];
  const shots: Shot[] = [];
  let clip: { file: string; from: string; done: Promise<void> } | undefined;
  let trace: Snapshot | undefined;
  let finalState: Snapshot | undefined;
  let firstFrame: FirstFrame | undefined;
  let status = 'fail';
  let sheet: string | undefined;
  page.on('pageerror', err => errors.push(err.message));

  const collect = async (name: string, state?: Snapshot) => {
    available.push(name);

    if (!folder) return;

    if (!/^[a-z0-9][a-z0-9-]*$/.test(name) || shots.some(shot => shot.name === name))
      throw new Error(`Invalid or repeated checkpoint: ${name}`);
    const file = name === 'ready' ? 'frame.png' : name + '.png';
    const selector = values.target === 'canvas' && !assets ? 'body > canvas' : values.target;
    const subject = selector ? page.locator(selector) : page;
    await subject.screenshot({ path: join(folder, file), timeout: 15000, animations: 'disabled' });
    shots.push({ name, file, state });

    if (seconds && !clip) {
      const video = name + '.webm';
      clip = { file: video, from: name, ...await startClip(page, join(folder, video), seconds) };

      // A tour moves its camera at the next instruction. Keep this viewpoint for the clip.
      if (id === 'world.walk' && !params.has('encounter') && !encounterFor(params.get('preset') ?? '')) await clip.done;
    }
  };

  try {
    if (capture || listing) {
      await page.addInitScript(shots => { window.scenarioShots = shots; }, selection);
      await page.exposeFunction('scenarioCapture', collect);
    }

    await page.goto(new URL(entry, base).href, { timeout: 90000, waitUntil: 'commit' });
    const selector = game ? '#game-replay' : '#workspace';
    const target = page.locator(selector);
    await page.waitForFunction(selector => {
      const el = document.querySelector<HTMLElement>(selector);

      if (document.querySelector('#note[data-error]')) return true;

      if (!el) return false;

      if (el.dataset.error) return true;

      return el.dataset.verdict === undefined ? el.dataset.ready === 'true' : ['pass', 'fail'].includes(el.dataset.verdict);
    }, selector, {timeout: needsGpu ? 180000 : 60000});
    const bootError = await page.locator('#note[data-error]').evaluateAll(nodes => nodes[0]?.getAttribute('data-error'));

    if (bootError) throw new Error(bootError);
    status = await target.evaluate(el => el.dataset.error ?? el.dataset.verdict ?? 'ready');

    if (game && status === 'pass') {
      await page.locator('canvas[data-first-frame]').waitFor();

      const { ms, snapshot } = await page.evaluate(() => ({
        ms: Math.round(performance.getEntriesByName('game:first-frame')[0].startTime),
        snapshot: document.querySelector('canvas')!.dataset.firstFrame!,
      }));

      firstFrame = readFirstFrame(ms, snapshot);
      verifyFirstFrame(params, firstFrame);
    }

    const raw = await page.locator('[data-trace]').first().evaluateAll(nodes => nodes[0]?.textContent);

    if (raw) trace = JSON.parse(raw);
    const snapshot = await target.getAttribute('data-state');

    if (snapshot) finalState = JSON.parse(snapshot);

    if (['ready', 'pass'].includes(status)) {
      if (listing || selection.includes('ready') || (!shots.length && selection.includes('*'))) {
        await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
        await collect('ready', finalState);
      }

      const missing = requested.filter(name => !available.includes(name));

      if (missing.length) throw new Error('Checkpoint not reached: ' + missing.join(', ') + '. Use --list-shots.');
    }

    if (values['save-edits'] && status === 'pass') {
      const response = page.waitForResponse(r => r.url().endsWith('/@temple/world-edits') && r.request().method() === 'POST');
      await page.getByRole('button', { name: /^Save ·/ }).click();
      const saved = await response;

      if (!saved.ok()) throw new Error(await saved.text());
      const content = JSON.parse(await readFile('src/content/world-edits.json', 'utf8'));
      const revision = createHash('sha256').update(JSON.stringify(content)).digest('hex');
      await page.waitForFunction(revision => {
        const dock = document.querySelector<HTMLElement>('#workspace');

        return dock?.dataset.ready === 'true' && dock.dataset.revision === revision && !dock.dataset.verdict && !new URLSearchParams(location.search).has('edits');
      }, revision, { timeout: 180000 });
    }

    if (values.spread && folder && shots.length) {
      await writeSheet(join(folder, 'spread.png'), shots.map(s => ({ label: s.name, path: join(folder, s.file) })));
      sheet = 'spread.png';
    }
  } catch (error) {
    errors.push(String(error));
    status = 'fail';
  } finally {
    try { await clip?.done; } catch (error) { errors.push(String(error)); }

    if (errors.length || !['ready', 'pass'].includes(status)) {
      if (['pass', 'ready'].includes(status)) status = 'fail';
      process.exitCode = 1;

      if (folder) await page.screenshot({ path: join(folder, 'failure.png'), timeout: 5000 }).catch(() => {});
    }

    if (listing && !process.exitCode) console.log(available.join('\n'));
    else {
      const result = { scenario: id, entry, target: values.target, status, firstFrame, finalState, trace, errors, shots, sheet, clip: clip && { file: clip.file, from: clip.from, seconds } };
      const json = JSON.stringify(result, null, 2);

      if (folder) await writeFile(join(folder, 'result.json'), json + '\n');
      console.log(json);

      if (folder) console.error('Capture saved in ' + folder);
    }
  }
} finally {
  await browser?.close();
  await server.close();
}
