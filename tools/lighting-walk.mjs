// Run against a production build: node tools/lighting-walk.mjs /tmp/lighting-walk
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { installCounters } from './trees/engine/counters.mjs';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { preview } from 'vite';

const { positionals: [output, selected], values } = parseArgs({
  allowPositionals: true,
  options: { dist: { type: 'string', default: 'dist' }, metrics: { type: 'boolean' }, fullhd: { type: 'boolean' } },
});

if (!output) throw new Error('Supply a capture directory');

const width = values.fullhd ? 1920 : 800, height = values.fullhd ? 1080 : 480, tile = 40, threshold = 8, steps = 210;

const walks = {
  'town-edge': [20, 25, 0, -0.04],
  'bridge-path': [-160.5, -113.5, 1.55, -0.06],
  'jungle-up': [48, -394, 0.65, -0.49],
  'bungalow-approach': [45, -391, 0.65, -0.39],
  'jungle-torch': [-8.53, -154.39, 1.73, 0.46],
};

if (selected && !Object.hasOwn(walks, selected)) throw new Error('Unknown walk ' + selected);

async function tileMeans(png) {
  const data = await sharp(png).removeAlpha().raw().toBuffer();
  const means = new Float64Array(width / tile * height / tile * 3);

  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const region = Math.floor(y / tile) * width / tile + Math.floor(x / tile);

    for (let c = 0; c < 3; c++) means[3 * region + c] += data[(y * width + x) * 3 + c] / (tile * tile);
  }

  return means;
}

const server = await preview({ configFile: false, build: { outDir: values.dist }, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--enable-unsafe-webgpu'] });

try {
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  if (values.metrics) await page.addInitScript(installCounters);
  // Expose the host attachment in the measured build only.
  await page.route('**/assets/index-*.js', async route => {
    const response = await route.fetch();
    const source = await response.text();
    await route.fulfill({ response, body: source.replace(/attach:\(\{scene:(\w+)\}\)=>\{/, '$&window.walkScene=$1;') });
  });
  await page.addInitScript(() => {
    const next = requestAnimationFrame.bind(window);
    const pending = new Map();
    let time;
    window.requestAnimationFrame = callback => next(timestamp => {
      if (time === undefined) callback(timestamp);
      else pending.set(callback, callback);
    });
    window.freezeWalk = () => { time = performance.now(); };

    window.advanceWalk = () => new Promise(resolve => next(() => {
      const batch = [...pending.values()];
      pending.clear();
      time += 1000 / 30;

      for (const callback of batch) callback(time);
      next(resolve);
    }));
  });

  async function start() {
    await page.goto(server.resolvedUrls.local[0] + '?seed=42&desktop' + (values.metrics ? '&profile' : ''));
    await page.waitForFunction(() => window.walkScene, undefined, { timeout: 180000 });
    await page.addStyleTag({ content: 'body > :not(canvas){visibility:hidden !important}' });
    await page.evaluate(metrics => {
      window.walkScene.test.timeScale = 0;

      if (metrics) window.advanceWalk = () => new Promise(requestAnimationFrame);
      else window.freezeWalk();
    }, values.metrics);
  }

  await start();

  for (const [name, [x, z, yaw, pitch]] of Object.entries(walks)) {
    if (selected && name !== selected) continue;

    if (name === 'jungle-torch' && selected !== name) await start();
    const dir = join(output, name);
    await mkdir(dir, { recursive: true });
    const initial = [x, z, yaw, pitch, 1.62];
    await page.evaluate(async ({ at, name }) => {
      const scene = window.walkScene;
      await scene.test.prepareView({ shot: 'camera', at });
      scene.send({ kind: 'hold', at });
      scene.test.stepJourney(0);
      scene.view.jump();

      if (name === 'jungle-torch') {
        // Advance the actual seed-42 Model to the first authored torch falter.
        const deadline = scene.model.tick + 30 * 1200;

        while (scene.model.unease.flicker <= 0 && scene.model.tick < deadline) scene.test.stepJourney(1 / 30);

        if (scene.model.unease.flicker <= 0) throw new Error('Torch beat never reached');
      }

      for (let i = 0; i < 45; i++) await window.advanceWalk();
    }, { at: initial, name });

    if (values.metrics) {
      await page.waitForFunction(() => document.querySelector('#perf')?.hasAttribute('data-done'));
      await page.keyboard.press('m');
      await page.waitForFunction(() => document.querySelector('#perf')?.hasAttribute('data-done'));

      const result = await page.evaluate(async () => {
        const gpuMs = [], passes = [], submissions = [];

        for (let i = 0; i < 7; i++) {
          for (let j = 0; j < 10; j++) await window.advanceWalk();
          const frame = window.walkScene.inspect();
          gpuMs.push(frame.gpuMs);
          passes.push(frame.gpu);
        }

        for (let i = 0; i < 9; i++) submissions.push(await window.countTreeFrame());

        return { probe: document.querySelector('#perf').textContent, gpuMs, passes, submissions, canvas: [document.querySelector('canvas').width, document.querySelector('canvas').height], scale: window.walkScene.inspect().scale };
      });

      await writeFile(join(dir, 'metrics.json'), JSON.stringify(result));
      console.log(name, result.gpuMs);
      continue;
    }

    let previous;
    const events = [], trace = [];

    for (let frame = 0; frame < steps; frame++) {
      const stride = Math.min(176, Math.max(0, frame - 16));
      const distance = 0.045 * stride;

      const at = [x - Math.sin(yaw) * distance, z - Math.cos(yaw) * distance,
        yaw + 0.16 * Math.sin(stride / 43), pitch - 0.06 * Math.sin(stride / 38), 1.62];

      const state = await page.evaluate(async at => {
        const scene = window.walkScene;
        scene.send({ kind: 'hold', at });
        scene.test.stepJourney(1 / 30);
        await window.advanceWalk();
        const { gpuMs, scale } = scene.inspect();

        const { target, distance, yaw, pitch } = scene.view.pose;

        const eye = [target[0] + distance * Math.cos(pitch) * Math.sin(yaw), target[1] + distance * Math.sin(pitch),
          target[2] + distance * Math.cos(pitch) * Math.cos(yaw)];

        return { tick: scene.model.tick, torch: scene.model.torch * scene.model.unease.falter, eye, yaw, pitch, gpuMs, scale };
      }, at);

      const png = await page.screenshot({ path: join(dir, String(frame).padStart(3, '0') + '.png') });
      const means = await tileMeans(png);

      const last = trace.at(-1);
      const translation = last ? Math.hypot(...state.eye.map((v, i) => v - last.eye[i])) : 0;
      const rotation = last ? Math.hypot(state.yaw - last.yaw, state.pitch - last.pitch) : 0;
      const eligible = translation <= 0.08 && rotation <= 0.005;

      if (previous && eligible) for (let i = 0; i < means.length; i += 3) {
        const delta = [0, 1, 2].map(c => means[i+c] - previous[i+c]);

        if (Math.max(...delta.map(Math.abs)) >= threshold)
          events.push({ frame, x: i / 3 % (width / tile) * tile, y: Math.floor(i / 3 / (width / tile)) * tile, delta: delta.map(Math.round) });
      }

      previous = means;
      trace.push({ frame, at, ...state, eligible });
    }

    await writeFile(join(dir, 'trace.json'), JSON.stringify({ tile, threshold, events, trace }));
    console.log(name, events.length, 'tile changes');
  }

  if (errors.length) throw new Error(errors.join('\n'));
} finally {
  await browser.close();
  await server.close();
}
