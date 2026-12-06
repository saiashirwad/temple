// What a recording script can do to the running game, through `window.harness` (src/game/harness.ts):
// enter a state, step the hand-stepped clock, press keys, take screenshots, and read the Model back.
// Everything is counted in game ticks, never wall-clock seconds, so a run is the same every time.
import type { Page } from 'playwright';
import type { Camera } from './scripts.ts';
import type { Command } from '../../src/sim/model.ts';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const TICK = 1 / 30;

export type KeyInit = { meta?: boolean; ctrl?: boolean; alt?: boolean; shift?: boolean; lost?: boolean };

/** `draw` false: states are entered and settled without drawing a frame, for a state check on a software GPU. */
export function createDriver(page: Page, out: string, video: boolean, draw = true) {
  const shots = join(out, 'shots');
  const frames = join(out, 'frames');
  mkdirSync(shots, { recursive: true });

  if (video) mkdirSync(frames, { recursive: true });
  let frameNumber = 0;
  const written: string[] = [];

  const driver = {
    /** Frames written for the video so far. */
    get frames() { return frameNumber; },
    ready: () => page.evaluate(w => window.harness!.ready(w), draw),
    /** Jumps to a viewpoint or an encounter (key, id or shot name) and lets the picture settle. */
    enter: (name: string) => page.evaluate(([n, w]) => window.harness!.enter(n, w), [name, draw] as const),
    /** Jumps to a free camera: x, z, yaw, pitch, eye height. */
    goto: (at: Camera) => page.evaluate(([a, w]) => window.harness!.goto(a, w), [at, draw] as const),
    state: () => page.evaluate(() => window.harness!.state()),
    problems: () => page.evaluate(() => window.harness!.problems()),
    trace: () => page.evaluate(() => window.harness!.trace()),
    send: (command: Command) => page.evaluate(c => window.harness!.send(c), command),
    /** Game seconds on. Drawn frame by frame (and into the video) unless `render` is false. */
    async advance(seconds: number, render = true) {
      if (!render) return page.evaluate(s => window.harness!.advance(s, false), seconds);

      for (let i = 0, n = Math.round(seconds / TICK); i < n; i++) {
        if (video) {
          const png = await page.evaluate(() => window.harness!.frame(true));
          writeFileSync(join(frames, String(frameNumber++).padStart(6, '0') + '.png'), Buffer.from(png!, 'base64'));
        } else await page.evaluate(() => window.harness!.frame());
      }
    },
    key: (type: 'keydown' | 'keyup', name: string, init: KeyInit = {}) => page.evaluate(([t, n, i]) => window.harness!.key(t, n, i), [type, name, init] as const),
    /** Holds keys for a while, then lets go in reverse order. */
    async hold(keys: string[], seconds: number, render = true) {
      for (const key of keys) await driver.key('keydown', key);
      await driver.advance(seconds, render);

      for (const key of keys.toReversed()) await driver.key('keyup', key);
    },
    /** Waits for a species' models, which the game loads once you are in its country. */
    wildlife: (species: 'herd' | 'dholes') => page.evaluate(sp => window.harness!.scene.test.requireWildlife(sp), species),
    blur: () => page.evaluate(() => window.harness!.blur()),
    /** Turns the view by radians, as a mouse turns it. */
    look: (yaw: number, pitch = 0) => page.evaluate(([y, p]) => window.harness!.look(y, p), [yaw, pitch] as const),
    /** The settled picture, read back from the GPU, saved as shots/NAME.png. */
    async shot(name: string) {
      const png = await page.evaluate(() => window.harness!.shot());
      const file = join(shots, name + '.png');
      writeFileSync(file, Buffer.from(png, 'base64'));
      written.push(file);

      return file;
    },
    written,
  };

  return driver;
}

export type Driver = ReturnType<typeof createDriver>;
