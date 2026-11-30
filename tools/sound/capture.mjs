// Run after npm run build. Each clip records the production canvas and its post-compression mix.
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';

const folder = process.argv[2] ?? 'docs/captures/night-soundscape';
const expected = (await readdir('dist/sound')).filter(file => file.endsWith('.mp3')).length;
const server = await preview({ configFile: false, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--enable-unsafe-webgpu'] });

await mkdir(folder, { recursive: true });

async function capture(name, preset) {
  const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (destination, ...ports) {
      if (destination instanceof AudioDestinationNode) {
        const tap = this.context.createMediaStreamDestination();
        connect.call(this, tap);
        window.gameAudio = tap.stream;
      }

      return connect.call(this, destination, ...ports);
    };
  });
  await page.goto(new URL('/?preset=' + preset + '&seed=42&state', server.resolvedUrls.local[0]).href);
  await page.waitForSelector('canvas[data-ready]', { timeout: 120000 });
  await page.locator('button[aria-label="Sound"]').click();
  await page.waitForFunction(count => document.querySelector('#state').textContent.includes('"loaded":' + count), expected);
  await page.addStyleTag({ content: '#state{opacity:0}' });
  await page.waitForTimeout(2500);
  const trace = [];

  const sample = async () => {
    const raw = await page.locator('#state').textContent();

    const fields = {};

    for (const line of raw.split('\n')) {
      const field = /^(t|at|deep|danger|lastWildlifeCall|sound)  (.+)$/.exec(line);

      if (field) fields[field[1]] = JSON.parse(field[2]);
    }

    trace.push(fields);
  };

  await page.evaluate(() => {
    const stream = document.querySelector('canvas').captureStream(20);
    stream.addTrack(window.gameAudio.getAudioTracks()[0]);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8,opus', videoBitsPerSecond: 650000 });
    const chunks = [];
    recorder.ondataavailable = e => chunks.push(e.data);
    window.finishRecording = () => new Promise(resolve => {
      recorder.onstop = () => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.readAsDataURL(new Blob(chunks));
      };

      recorder.stop();
    });
    recorder.start();
  });
  await sample();
  await page.waitForTimeout(2200);

  if (name === 'pack') {
    await page.keyboard.press('Backquote');
    await page.keyboard.press('w');
  } else {
    if (name === 'forest') await page.keyboard.press('c');
    await page.keyboard.down('w');
  }

  for (let i = 0; i < 14; i++) {
    if (i === 3 && name === 'forest') await page.keyboard.press('c');

    if (i === 5 && name === 'forest') await page.keyboard.down('Shift');

    if (i === 7 && name !== 'pack') {
      await page.keyboard.up('w');
      await page.keyboard.up('Shift');
    }

    await page.waitForTimeout(900);
    await sample();
  }

  const bytes = await page.evaluate(() => window.finishRecording());
  await writeFile(join(folder, name + '.webm'), Buffer.from(bytes, 'base64'));
  await writeFile(join(folder, name + '.json'), JSON.stringify(trace, null, 2) + '\n');

  if (name === 'town' && !trace.some(row => row.sound.beds.window > 0.15)) throw new Error('Window out of earshot');

  if (errors.length) throw new Error(errors.join('\n'));

  if (name === 'pack' && !trace.some(row => row.sound.quiet > 0.5 && row.danger.pack !== 'away'))
    throw new Error('The hunting Pack never came within earshot');
  await page.close();
  console.log('Recorded ' + name);
}

try {
  for (const [name, preset] of [['town', 'town-window'], ['river', '3'], ['forest', '4'], ['pack', '2']]) await capture(name, preset);
} finally {
  await browser.close();
  await server.close();
}
