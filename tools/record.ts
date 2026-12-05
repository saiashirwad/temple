// Plays the game in a real browser with WebGPU under a hand-stepped clock, and records it: video,
// screenshots and the Model sampled every 0.2 game seconds. The same state and seed give the same
// frames every time, because nothing waits on the wall clock (src/game/harness.ts).
//
//   npm run record -- --doctor                          what this machine can do
//   npm run record -- --list                            scripts and the states `--start` takes
//   npm run record -- --script run-at-pack --out DIR    a script from tools/record/scripts.ts
//   npm run record -- --start dhole-pack --advance 6 --out DIR       jump to a state, play 6 s, record it
//   npm run record -- --at -29.7,27.8,2.78,0.03,1.62 --out DIR       a free camera, in the town too
//   npm run record -- --suite --built                   every state check; exits 1 on a problem
// --built serves dist/ (run `npx vite build` first); --base http://host:port uses a server already up.
// On a machine with no GPU (an Amp orb) the browser falls back to software WebGPU, which draws a frame
// in minutes: only state checks run there (`--suite`); video and screenshots need a GPU (docs/harness.md).
import { parseArgs } from 'node:util';
import { createServer as createHttp } from 'node:http';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser } from 'playwright';
import { createServer, preview } from 'vite';
import { createDriver } from './record/driver.ts';
import { scripts, type Camera, type Script } from './record/scripts.ts';

const { values } = parseArgs({ options: {
  url: { type: 'string' }, script: { type: 'string' }, start: { type: 'string' }, at: { type: 'string' }, advance: { type: 'string' }, out: { type: 'string', default: '.amp/recordings/latest' },
  base: { type: 'string' }, doctor: { type: 'boolean' }, built: { type: 'boolean' }, list: { type: 'boolean' }, suite: { type: 'boolean' }, 'no-video': { type: 'boolean' },
  width: { type: 'string', default: '1280' }, height: { type: 'string', default: '720' }, 'ready-seconds': { type: 'string', default: '300' },
} });

const FLAGS = ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist'];
const launch = () => chromium.launch({ channel: 'chromium', headless: true, args: FLAGS });

async function adapterOf(browser: Browser) {
  // navigator.gpu exists only in a secure context, and about:blank is not one: ask a page on localhost
  const blank = createHttp((_, response) => { response.setHeader('content-type', 'text/html'); response.end('<!doctype html><title>doctor</title>'); }).listen(0, '127.0.0.1');
  await new Promise(done => blank.once('listening', done));
  const page = await browser.newPage();
  // SAFETY: the server listens on a TCP port, so address() is an AddressInfo and never a pipe path string or null.
  await page.goto(`http://127.0.0.1:${(blank.address() as { port: number }).port}/`);

  const found = await page.evaluate(async () => {
    const a = await navigator.gpu?.requestAdapter();

    return a ? { vendor: a.info.vendor, architecture: a.info.architecture, description: a.info.description, software: a.info.architecture === 'swiftshader' } : null;
  });

  await page.close();
  blank.close();

  return found;
}

if (values.list) {
  const { stateNames } = await import('../src/game/harness.ts').catch(() => ({ stateNames: () => [] }));
  console.log('scripts:\n' + [...scripts].map(([name, s]) => `  ${name}${s.check ? '  (suite)' : ''}`).join('\n'));
  console.log('\nstates for --start (key, id or shot name):\n' + stateNames().map(s => `  ${s.id}  [${s.key}]  ${s.name}`).join('\n'));
  process.exit(0);
}

const browser = await launch();
const adapter = await adapterOf(browser);

if (values.doctor) {
  await browser.close();
  const ffmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
  console.log(`WebGPU adapter: ${adapter ? `${adapter.vendor} ${adapter.architecture} ${adapter.description}`.trim() : 'none'}`);
  console.log(`mode: ${!adapter ? 'none: no recording possible' : adapter.software ? 'software (state checks only; a frame takes minutes)' : 'gpu (video, screenshots and state checks)'}`);
  console.log(`ffmpeg: ${ffmpeg ? 'yes' : 'no (frames only, no mp4)'}`);
  process.exit(adapter ? 0 : 1);
}

if (!adapter) throw new Error('This browser has no WebGPU adapter at all.');

const software = adapter.software;

const server = values.base ? undefined : values.built ? await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' }) : await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });

if (server && 'listen' in server) await server.listen();

const base = values.base ?? server?.resolvedUrls?.local[0]?.replace(/\/$/, '');

if (!base) throw new Error('No server URL.');

interface Result { name: string; ok: boolean; problems: string[]; note: string }

async function run(name: string, script: Script, out: string): Promise<Result> {
  const video = !values['no-video'] && !script.noVideo;

  if (video && software) throw new Error(`${name} records video, and this machine has only a software GPU. Run it on the Mac satellite (docs/harness.md).`);
  const url = new URL(values.url ?? script.url, base);
  url.searchParams.set('harness', '');

  if (!url.searchParams.has('state')) url.searchParams.set('state', '');
  mkdirSync(out, { recursive: true });
  const size = video || !software ? { width: Number(values.width), height: Number(values.height) } : { width: 192, height: 108 };
  const page = await browser.newPage({ viewport: size });
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push('pageerror: ' + error.message));
  page.on('console', message => { if (message.type() === 'error') pageErrors.push('console: ' + message.text()); });
  const began = Date.now();

  try {
    await page.goto(url.href, { waitUntil: 'commit' });
    await page.waitForFunction(() => window.harness, null, { timeout: Number(values['ready-seconds']) * 1000 });
    const driver = createDriver(page, out, video, !script.noVideo && !software);
    await driver.ready();


    if (script.start) await driver.enter(script.start);
    else if (script.camera) await driver.goto(script.camera);
    await script.run(driver);
    const samples = await driver.trace();
    const problems = [...await driver.problems(), ...pageErrors];
    const expected = script.expect;
    const found = expected ? problems.filter(p => expected.test(p)) : [];
    const ok = expected ? found.length > 0 : problems.length === 0;
    writeFileSync(join(out, 'samples.json'), JSON.stringify({ url: url.pathname + url.search, script: name, state: await driver.state(), samples, problems }, null, 1));
    const mp4 = video && driver.frames ? await encode(out) : undefined;

    return { name, ok, problems, note: `${((Date.now() - began) / 1000).toFixed(0)}s${mp4 ? ', ' + mp4 : ''}${expected ? `, canary ${found.length ? 'caught' : 'MISSED'}` : ''}` };
  } finally {
    await page.close();
  }
}

/** Parses `--at x,z,yaw,pitch,height`. */
function cameraOf(text: string): Camera {
  const [x, z, yaw, pitch, height, ...extra] = text.split(',').map(Number);

  if (x === undefined || z === undefined || yaw === undefined || pitch === undefined || height === undefined || extra.length) throw new Error('--at takes x,z,yaw,pitch,height');

  return [x, z, yaw, pitch, height];
}

/** Turns frames/ into clip.mp4 and a contact sheet, and removes the frames. */
async function encode(out: string) {
  const frames = join(out, 'frames');
  const mp4 = join(out, 'clip.mp4');
  const made = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', join(frames, '%06d.png'), '-pix_fmt', 'yuv420p', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', mp4]).status === 0;

  if (made) {
    spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', mp4, '-vf', 'fps=1/3,scale=640:-1,tile=3x3', '-frames:v', '1', join(out, 'sheet.png')]);
    rmSync(frames, { recursive: true });
  }

  return made ? mp4 : `${readdirSync(frames).length} frames in ${frames} (no ffmpeg)`;
}

const results: Result[] = [];
let failed = false;

try {
  if (values.suite) {
    for (const [name, script] of scripts) {
      if (script.check && software && !script.noVideo) results.push({ name, ok: true, problems: [], note: 'skipped: draws frames, and this machine has only a software GPU' });
      else if (script.check) results.push(await run(name, script, join(resolve(values.out!), name)).catch(error => ({ name, ok: false, problems: [String(error)], note: '' })));
    }
  } else {
    const name = values.script ?? 'custom';
    const known = scripts.get(name);

    if (values.script && !known) throw new Error(`Unknown script ${name}. Use --list.`);
    const base: Script = known ?? { url: '/?seed=42', async run() {} };
    const at = values.at ? cameraOf(values.at) : undefined;
    const seconds = Number(values.advance ?? 0);

    const run1: Script = {
      ...base,
      start: at ? undefined : values.start ?? base.start,
      camera: at ?? (values.start ? undefined : base.camera),
      async run(d) {
        if (!values.script) await d.shot('start');
        await base.run(d);

        if (seconds) await d.advance(seconds);

        if (!values.script) await d.shot('end');
      },
    };

    results.push(await run(name, run1, resolve(values.out!)));
  }
} finally {
  await browser.close();
  await server?.close();
}

for (const r of results) {
  console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.name}  ${r.note}${r.problems.length ? '\n       ' + r.problems.slice(0, 6).join('\n       ') : ''}`);
  failed ||= !r.ok;
}

console.log(`output: ${resolve(values.out!)}`);

process.exit(failed ? 1 : 0);
