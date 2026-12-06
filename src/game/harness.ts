// The test harness: `?harness` hands the frame loop to `window.harness`, so an agent steps the game
// by hand at a fixed 1/30 s, jumps to any state, waits for the picture to settle and reads the
// finished frame back from the GPU. Same state and seed, same picture, no wall-clock waits.
//
//   await harness.ready()                       first frame is up
//   await harness.enter('dhole-pack')           a viewpoint or encounter by key, id or shot name, then settle
//   await harness.goto([x, z, yaw, pitch, h])   a free camera, then settle
//   await harness.advance(5)                    five game seconds
//   await harness.shot()                        PNG (base64) of the settled, frozen frame
//   await harness.frame(true)                   advance one Tick and return that frame's PNG (for video)
//   harness.key('keydown', 'w')                 a real KeyboardEvent, through the game's own handlers
//   harness.key('keyup', 'a', { lost: true })   the key is let go but its key-up never arrives (macOS under Cmd)
//   harness.trace()                             the state sampled every 0.2 game seconds
//   harness.problems()                          what went wrong: a key stuck down, drift, an encounter in the dark
//
// Pinned for the run: Math.random (seeded in index.ts), the dynamic resolution (always full),
// the clock (hand-stepped), exposure (jumps to its target when settling), and the townsfolk,
// props and pond (waited for before anything is judged).
import { SPOTS, spotAt, type Spot } from '../content/viewpoints.ts';
import { TICK_SECONDS, type Command } from '../sim/model.ts';
import { encounterFor, encounterKeyFor, type Scene } from './presets.ts';
import type { Pixels } from '../render/snapshot.ts';

export interface HarnessHooks {
  scene: Scene;
  loop: { run(seconds: number): boolean };
  device: GPUDevice;
  canvas: HTMLCanvasElement;
  /** Runs a chord's scenario, as if its key had been pressed. */
  enter(key: string, scene: Scene): Promise<boolean | undefined>;
  verdict(): string | null;
  refresh(): void;
}

/** Frames of TAA history that make a still picture independent of what came before it. */
const SETTLE_FRAMES = 16;
const GIVE_UP_FRAMES = 3000;

/** Every state an agent can enter by name: viewpoints and encounters, with the keys that reach them. */
export function stateNames() {
  return [
    ...Object.entries(SPOTS).map(([key, spot]) => ({ kind: 'view', key, id: spot.shot, name: spot.name })),
    ...['k', 'D', 'w', 'W', 'H', 'h', 'f', 'n', 'd', 'g'].map(key => ({ kind: 'encounter', key, id: encounterFor(key)!.id, name: encounterFor(key)!.name })),
  ];
}

function keyFor(name: string) {
  if (spotAt(name) || encounterFor(name)) return name;

  return encounterKeyFor(name) ?? Object.entries(SPOTS).find(([, spot]) => spot.shot === name)?.[0];
}

async function png(pixels: Pixels) {
  const canvas = new OffscreenCanvas(pixels.width, pixels.height);
  // SAFETY: the snapshotter fills `rgba` from `new Uint8Array(length)`, so its buffer is a plain ArrayBuffer, never a SharedArrayBuffer.
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(pixels.rgba.buffer as ArrayBuffer), pixels.width, pixels.height), 0, 0);
  const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer());
  let text = '';

  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));

  return btoa(text);
}

/** Seconds with no key physically down after which a moving body is drifting. */
const DRIFT_GRACE = 1;
const SAMPLE_EVERY = 6;

type Inspected = ReturnType<Scene['inspect']>;

/** The Model as the trace records it, one sample every 0.2 game seconds. */
interface TraceSample {
  t: Inspected['t'];
  mode: Inspected['mode'];
  at: Inspected['at'];
  keys: string[];
  pack: Inspected['danger']['pack'];
  intents: Inspected['danger']['intents'];
  /** Where each dog out is, and its speed: x, z, metres a second. */
  dogs: Inspected['dogs'];
  health: Inspected['danger']['health'];
  /** Where the herd stands (x, z, speed each) and what its alarm has come to. */
  herd: [number, number, number][];
  alarm: Inspected['danger']['alarm'];
  charge: Inspected['danger']['charge'];
  torch: number;
  caption: Inspected['caption'];
}

export function installHarness(hooks: HarnessHooks) {
  const { scene, loop, device, canvas } = hooks;
  const { test } = scene;
  let clock = 0;
  let frames = 0;
  test.pinResolution = true;
  test.offscreen = true;
  /** Keys physically down, as the person at the keyboard sees it: what the Model's key list must match. */
  const down = new Set<string>();
  const trace: TraceSample[] = [];
  const reported = new Set<string>();
  let idle = 0;
  let last = [...scene.model.player.body.feet];

  /** Says a problem once per kind, with the first moment it was seen. */
  const report = (kind: string, problem: string) => {
    if (reported.has(kind)) return;
    reported.add(kind);
    test.problems.push(problem);
  };

  /** Checks what must hold on every Tick: the Model holds no key the person has let go of, and nothing slides on its own. */
  function watch() {
    const { player } = scene.model;
    const stuck = player.keys.filter(k => !down.has(k));

    if (stuck.length) report('stuck ' + stuck.join(','), `stuck key ${stuck.join(',')} at ${scene.model.tick * TICK_SECONDS | 0}s: held by the Model, not by the keyboard`);
    const feet = player.body.feet;
    const moved = Math.hypot(feet[0]! - last[0]!, feet[2]! - last[2]!);
    last = [...feet];
    const still = down.size === 0 && !player.stickX && !player.stickY && player.mode === 'walk';
    idle = still && moved > 0.002 ? idle + TICK_SECONDS : 0;

    if (idle > DRIFT_GRACE) report('drift', `drift: sliding ${(moved / TICK_SECONDS).toFixed(2)} m/s with no key down, at tick ${scene.model.tick}`);

    if (++frames % SAMPLE_EVERY === 0) {
      const s = scene.inspect();
      trace.push({ t: s.t, mode: s.mode, at: s.at, keys: [...player.keys], pack: s.danger.pack, intents: s.danger.intents, dogs: s.dogs, health: s.danger.health, herd: s.herd.map(e => [e.x, e.z, e.speed]), alarm: s.danger.alarm, charge: s.danger.charge, torch: +scene.model.torch.toFixed(2), caption: s.caption });
    }
  }

  /** One frame, a tick long, finished on the GPU. With `snap`, also its picture. */
  async function frame(snap = false) {
    const pixels = snap ? test.snapshot() : undefined;
    loop.run((clock += TICK_SECONDS));

    // A held frame (a screenshot, settling) runs no Tick, so a key just let go has not reached the Model yet
    if (test.timeScale > 0) watch();
    await device.queue.onSubmittedWorkDone();

    return pixels && png(await pixels);
  }

  function key(type: 'keydown' | 'keyup', name: string, init: { meta?: boolean; ctrl?: boolean; alt?: boolean; shift?: boolean; lost?: boolean } = {}) {
    const k = name.toLowerCase();

    if (type === 'keydown') down.add(k);
    else down.delete(k);

    // A lost key-up: the key is up in the world, and the page is never told
    if (init.lost) return;
    window.dispatchEvent(new KeyboardEvent(type, { key: name, bubbles: true, metaKey: init.meta, ctrlKey: init.ctrl, altKey: init.alt, shiftKey: init.shift }));
  }

  /** Frames with the Model's time held, which let the picture catch up without the night moving on. */
  async function frozen(frames: number) {
    const speed = test.timeScale;
    test.timeScale = 0;

    try {
      for (let i = 0; i < frames; i++) await frame();
    } finally {
      test.timeScale = speed;
    }
  }

  /** With `draw` false only the Model settles: no frame is drawn, which is all a software GPU can afford. */
  async function settle(draw = true) {
    await test.villageReady();
    let spent = 0;

    // The torch eases up over Ticks, and everything lit by it waits for that
    for (let i = 0; i < 600 && !test.lit(); i++) test.stepJourney(TICK_SECONDS);

    if (!draw) {
      hooks.refresh();

      return;
    }

    // The pond skips frames while its reflection compiles
    while (!test.drawing && spent++ < GIVE_UP_FRAMES) await frozen(1);

    // Exposure takes its target at once instead of drifting toward it frame by frame
    test.exposureSeconds = 1e9;
    await frozen(1);
    test.exposureSeconds = undefined;
    await frozen(SETTLE_FRAMES);
    hooks.refresh();
  }

  async function ready(draw = true) {
    await test.villageReady();

    for (let i = 0; canvas.dataset.ready === undefined && i < GIVE_UP_FRAMES; i++) await frame();

    if (canvas.dataset.ready === undefined) throw new Error('The first frame never came up');
    await settle(draw);

    return state();
  }

  async function enter(name: string, draw = true) {
    const key = keyFor(name);

    if (!key) throw new Error(`Unknown state ${name}. See harness.states().`);
    await test.villageReady();

    if ((await hooks.enter(key, scene)) === false) throw new Error(hooks.verdict() ?? 'Could not enter ' + name);
    await settle(draw);

    return state();
  }

  async function goto(at: Spot, draw = true) {
    await test.villageReady();
    await test.prepareView({ shot: 'camera', at });
    scene.send({ kind: 'hold', at });
    test.stepJourney(0);
    scene.view.jump();
    await settle(draw);

    return state();
  }

  /** Game seconds on. With `render` false the Model ticks without drawing: fast anywhere, even on a software GPU. */
  async function advance(seconds: number, render = true) {
    for (let i = 0, n = Math.round(seconds / TICK_SECONDS); i < n; i++) {
      if (render) await frame();
      else {
        test.stepJourney(TICK_SECONDS);
        watch();
      }
    }

    hooks.refresh();
  }

  /** The Model and World as numbers, without the timings that differ from run to run. */
  function state() {
    const s = scene.inspect();
    const { body, keys } = scene.model.player;

    const stable = {
      t: s.t, mode: s.mode, solid: s.solid, at: s.at, yaw: s.yaw, along: s.along, deep: s.deep, stamina: s.stamina, torch: s.torch, hidden: s.hidden,
      near: s.near, interactionId: s.interactionId, reading: s.reading, caption: s.caption, arrived: s.arrived, ended: s.ended, downs: s.downs, guardGone: s.guardGone,
      townsfolk: s.townsfolk, dogs: s.dogs, herd: s.herd, herdProbe: s.herdProbe, danger: s.danger, story: s.story, traffic: s.traffic, hiding: s.hiding, heroTrees: s.heroTrees, wildlife: s.wildlife,
      lastWildlifeCall: s.lastWildlifeCall, problems: s.problems, drawnPeople: s.drawnPeople, meshes: s.meshes,
    };

    return { ...stable, tick: scene.model.tick, feet: [...body.feet], keys: [...keys], verdict: hooks.verdict() };
  }

  const harness = {
    ready, enter, goto, advance, settle, state, frame, key,
    states: stateNames,
    /** The window loses focus: keys held are let go, as a browser tab switch does. */
    blur() {
      down.clear();
      window.dispatchEvent(new Event('blur'));
    },
    trace: () => trace.slice(),
    /** Turns the view by radians, as a mouse turns it under pointer lock. */
    look(yaw: number, pitch = 0) {
      const goal = scene.view.goal;
      goal.yaw += yaw;
      goal.pitch = Math.min(1.3, Math.max(-1.1, goal.pitch + pitch));
      scene.send({ kind: 'touch' });
    },
    scene,
    /** The picture of the settled, held frame. */
    async shot() {
      const speed = test.timeScale;
      test.timeScale = 0;

      try {
        return (await frame(true))!;
      } finally {
        test.timeScale = speed;
      }
    },
    /** Advances until the running scenario judges itself, or `limit` game seconds pass. */
    async judge(limit = 20) {
      for (let t = 0; t < limit && hooks.verdict() === null; t += 0.25) await advance(0.25);

      return hooks.verdict();
    },
    send: (command: Command) => scene.send(command),
    problems: () => [...test.problems],
  };

  Object.assign(window, { harness });

  return harness;
}

declare global {
  interface Window { harness?: ReturnType<typeof installHarness> }
}
