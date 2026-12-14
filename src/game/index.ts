import { loadWorldLayout } from '../world/layout.ts';
import * as web from '@typegpu/kit/web';
import { loadSpecimenGeometry } from '../render/vegetation.ts';
import { loadPhysics } from '../physics/physics.ts';
import { loadTown } from '../world/town/load.ts';
import { createScene } from './scene.ts';
import { boot } from './boot.ts';
import { resolveLaunch } from './launch.ts';
import { scenarios } from './chords.ts';
import { installPalette } from './palette.ts';
import { createHud, type Hud } from './hud.ts';
import { installHarness } from './harness.ts';
import { mapLink } from './map-link.ts';
import type { Scene } from './presets.ts';
import { randomSeed, rng } from '../math/random.ts';

const canvas = document.querySelector('canvas')!;
const forcedPhone = boot.has('phone');
const coarse = forcedPhone || matchMedia('(pointer: coarse)').matches;

import { moving, threat, TICK_SECONDS, type Command } from '../sim/model.ts';
import { sitting } from '../sim/story.ts';

/** The on-screen stick, wired to the walker. */
function stick(send: (c: Command) => void, hud: Hud) {
  const { pad, knob } = hud;
  let held: number | null = null;

  const at = (e: PointerEvent) => {
    const box = pad.getBoundingClientRect();
    const r = box.width / 2;
    let x = (e.clientX - box.left - r) / r;
    let y = (e.clientY - box.top - r) / r;
    const l = Math.hypot(x, y);

    if (l > 1) {
      x /= l;
      y /= l;
    }

    send({ kind: 'stick', x: Math.abs(x) < 0.15 ? 0 : x, y: Math.abs(y) < 0.15 ? 0 : -y });
    knob.style.transform = `translate(${x * r * 0.6}px, ${y * r * 0.6}px)`;
  };

  pad.addEventListener('pointerdown', (e) => {
    held = e.pointerId;
    pad.setPointerCapture(e.pointerId);
    at(e);
  });
  pad.addEventListener('pointermove', (e) => {
    if (e.pointerId === held) at(e);
  });

  const release = (e?: PointerEvent) => {
    if (held === null || e && e.pointerId !== held) return;
    held = null;
    send({ kind: 'stick', x: 0, y: 0 });
    knob.style.transform = '';
  };

  pad.addEventListener('pointerup', release);
  pad.addEventListener('pointercancel', release);
  pad.addEventListener('lostpointercapture', release);

  return release;
}

/** Runs after each frame once the scene is up: the HUD's per-frame update. */
let hudFrame: (() => void) | null = null;
const note = document.querySelector<HTMLElement>('#note')!;

// Test scenarios by key chord (` then a key), and the state readout they report in
const dock = import.meta.env.DEV && boot.has('workbench') ? await import('../workbench/index.ts') : null;

const { launch, temperament } = (() => {
  try {
    const temperament = dock?.configure(boot);

    return { launch: resolveLaunch(boot), temperament };
  } catch (error) {
    note.dataset.error = note.textContent = String(error);
    throw error;
  }
})();

// `?harness` hands the frames to window.harness (harness.ts): a hand-stepped clock and a seeded Math.random
const harnessed = boot.has('harness');
let steppedScene: Scene | null = null;

if (harnessed) Math.random = rng(randomSeed(boot.get('seed')) + 7);

const tests = scenarios(document.querySelector<HTMLPreElement>('#state')!, launch, harnessed ? () => (steppedScene ? steppedScene.model.tick * TICK_SECONDS : 0) : undefined);

if (boot.has('debug')) {
  addEventListener('error', (e) => (note.textContent = 'ERR ' + String(e.message).slice(0, 3000)));
  addEventListener('unhandledrejection', (e) => (note.textContent = 'REJ ' + String(e.reason?.message ?? e.reason).slice(0, 3000)));
}

// Profiling: ?profile, or the `m chord. Prints measured pass timings on the page.
const profiling = boot.has('profile');
const debug = profiling ? (await import('@typegpu/kit/debug')).gpuDebug : null;
const probe = debug?.install();
let out: HTMLPreElement | null = null;

const report = async (scene: Awaited<ReturnType<typeof createScene>>) => {
  if (!probe || !debug) return;
  const initial = !out;

  if (!out) {
    out = document.createElement('pre');
    out.id = 'perf';
    out.style.cssText = 'position:fixed;left:8px;top:8px;z-index:9;color:#fff;background:#000c;font:11px/1.25 monospace;padding:6px;margin:0;max-height:96vh;overflow:hidden;pointer-events:none';
    document.body.append(out);
  }

  delete out.dataset.done;
  out.textContent = 'measuring…';

  try {
    if (initial) {
      await new Promise(done => setTimeout(done, 1200));
      probe.start();
      await new Promise(done => setTimeout(done, 600));
    }

    const result = await probe.measure({ seconds: 2, detail: 'pass' });
    const state = scene.inspect();
    const rows = Object.entries(state.cpu).map(([name, ms]) => `cpu ${ms}ms ${name}`);
    out.textContent = [debug.measureText(result), ...rows, `scale ${state.scale}, gpu frame ${state.gpuMs ?? '?'}ms`, `canvas ${canvas.width}x${canvas.height}`].join('\n');
  } catch (error) {
    out.textContent = 'measure failed ' + String(error);
  } finally {
    out.dataset.done = '';
  }
};

if (!navigator.gpu) {
  note.dataset.error = 'WebGPU unavailable';
  note.textContent = 'This scene needs WebGPU. Try a recent Chrome, Edge or Safari.';
} else {
  const town = loadTown();
  const layout = loadWorldLayout(document.querySelector<HTMLLinkElement>('#world-layout')!.href);
  const specimensReady = loadSpecimenGeometry();
  const bakedLayout = dock ? Promise.all([layout, town, specimensReady]).then(([world, town, pack]) => dock.prepare(world, town, pack)) : layout;
  const inputs = { night: dock?.nightValues(), launch, temperament, engine: loadPhysics(), specimensReady, town, bakedLayout };
  web.host((root, surface) => createScene(root, surface, inputs), {
    canvas,
    schedule: harnessed ? false : undefined,
    // Phones have small, dense screens and modest GPUs: fewer pixels there go a long way
    maxPixelRatio: coarse ? 1.15 : 1.5,
    optionalFeatures: ['timestamp-query', 'indirect-first-instance', ...(boot.has('heroTrees') ? ['texture-compression-bc', 'texture-compression-astc'] as const : [])],
    attach: ({ scene, loop, root }) => {
      const controls = web.orbitControls(scene.view, canvas, { sensitivity: coarse ? 0.007 : 0.005, onChange: () => scene.send({ kind: 'touch' }) });

      const { model: state, send } = scene;
      const { player, danger } = state;
      const examine = () => send({ kind: 'examine' });
      const jump = () => send({ kind: 'jump' });
      const crouch = () => send({ kind: 'crouch' });
      const torch = () => send({ kind: 'torch' });

      const hud = createHud(
        {
          mode: () => {
            send({ kind: 'above' });

            if (player.mode !== 'above' && document.pointerLockElement) document.exitPointerLock();
          },
          jump,
          crouch,
          torch,
          look: examine,
        },
        coarse,
      );

      const releaseStick = stick(send, hud);

      const releaseInput = () => {
        releaseStick();
        send({ kind: 'releaseKeys' });
      };

      installPalette(releaseInput, () => scene.test.timeOfDay, choice => {
        switch (choice.group) {
          case 'Time': scene.test.setTime(choice.name); break;
          case 'Actions':
            if (choice.id === 'restart') void tests.enter('0', scene);
            else send({ kind: choice.id });
            break;
          case 'Places':
          case 'Encounters':
            send({ kind: 'close' });
            void tests.visit(choice.key, scene).then(ok => {
              if (ok === false) hud.tell('Could not open this scene. Try again.', 4);
            });
            break;
        }
      });
      // Touch layout follows the input in use: a finger on the screen, or a key pressed
      addEventListener('pointerdown', (e) => e.pointerType === 'touch' && hud.setTouch(true), true);
      // On a computer, a click on the scene takes the mouse for looking round, as in any game on
      // foot; Esc gives it back. Where the browser won't, dragging still looks
      canvas.addEventListener('click', () => {
        if (hud.touch || player.mode === 'above' || document.pointerLockElement) return;

        try {
          const p = canvas.requestPointerLock();

          if (p instanceof Promise) p.catch(() => {});
        } catch {}
      });
      addEventListener('mousemove', (e) => {
        if (document.pointerLockElement !== canvas) return;
        const g = scene.view.goal;
        g.yaw -= e.movementX * 0.0022;
        g.pitch = Math.min(1.3, Math.max(-1.1, g.pitch + e.movementY * 0.0022));
        scene.send({ kind: 'touch' });
      });
      // Every key in one place
      const moveKeys = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift']);
      addEventListener('keydown', (e) => {
        if (e.target instanceof HTMLButtonElement && e.key === ' ') return;

        if (!forcedPhone) hud.setTouch(false);
        const k = e.key.toLowerCase();

        // Cmd, Ctrl and Alt chords belong to the browser. macOS never sends the key-up of a key
        // pressed with Cmd held, so a chord like Cmd+A would leave the player strafing for good.
        const chord = e.ctrlKey || e.metaKey || e.altKey;

        if (moveKeys.has(k) && !chord) {
          if (k.startsWith('arrow')) e.preventDefault();

          if (!e.repeat) send({ kind: 'key', key: k, pressed: true });

          return;
        }

        // Leave browser shortcuts (Ctrl+F, Cmd+E…) to the browser
        if (chord) return;

        if (k === ' ' && player.mode !== 'above') e.preventDefault();

        if (e.repeat) return;

        switch (k) {
          case ' ':
            if (player.mode !== 'above') jump();
            break;
          case 'e':
            examine();
            break;
          case 'c':
            crouch();
            break;
          case 'f':
            torch();
            break;
          case 'm':
            if (out) void report(scene);
            break;
        }
      });
      // A key held while Cmd goes down has its key-up swallowed, so letting go of Cmd frees every key
      addEventListener('keyup', (e) => {
        const key = e.key.toLowerCase();

        if (e.key === 'Meta') send({ kind: 'releaseKeys' });
        else if (moveKeys.has(key)) send({ kind: 'key', key, pressed: false });
      });
      // Keys let go while the window was away would otherwise keep you walking
      addEventListener('blur', releaseInput);
      scene.attachHud(f => {
        switch (f.kind) {
          case 'say': hud.say(f.text, f.seconds); break;
          case 'tell': hud.tell(f.text, f.seconds); break;
          case 'end': hud.end(); break;
          case 'arrive': hud.arrive(); break;
          case 'down': hud.down(); break;
          case 'examined':
            hud.caption(f.spot.text);
            window.dispatchEvent(new CustomEvent('temple:examined', { detail: f.spot.id }));
            break;
          case 'closed':
            hud.caption(null);
            window.dispatchEvent(new CustomEvent('temple:closed', { detail: f.id }));
            break;
        }
      });
      const tellMap = mapLink(scene);
      hudFrame = () => {
        tellMap();
        const it = state.near;
        hud.look(!it || state.reading || player.mode === 'above' ? null : (it.label ?? 'Look closer'));
        // The wind on screen: which way it blows, turned to the way you face
        const yaw = scene.view.pose.yaw;
        const [wx, wz] = state.wind;
        const right = wx * Math.cos(yaw) - wz * Math.sin(yaw);
        const ahead = -wx * Math.sin(yaw) - wz * Math.cos(yaw);
        hud.update({
          above: player.mode === 'above',
          forest: state.furthest > 60 || danger.health < 1,
          moving: moving(player),
          health: danger.health,
          stamina: player.stamina,
          winded: player.winded,
          hidden: state.hidden,
          threat: threat(state),
          holding: danger.pack === 'watching' ? danger.nerve : 0,
          sinceHurt: danger.clock - danger.hurtAt,
          windDeg: (Math.atan2(right, ahead) * 180) / Math.PI,
          torchOn: !state.torchOff,
          sneaking: player.sneaking,
        });
      };

      tests.attach(scene);

      if (harnessed) {
        steppedScene = scene;
        installHarness({ scene, loop, device: root.device, canvas, enter: tests.enter, verdict: tests.verdict, refresh: tests.refresh });
      }

      void report(scene);

      return controls;
    },
    onFrame: ({ scene }) => {
      hudFrame?.();
      const viewpoint = tests.takeViewChange();

      if (viewpoint) canvas.dataset.view = viewpoint;

      if (canvas.dataset.ready === undefined && tests.prepared) {
        canvas.dataset.ready = '';
        const pose = scene.view.pose;
        canvas.dataset.firstFrame = JSON.stringify({ at: [pose.target[0], pose.target[2]], yaw: pose.yaw, pitch: pose.pitch, mode: scene.model.player.mode,
          readingNote: scene.model.reading?.id === 'bungalow.note' && document.querySelector('#caption')?.classList.contains('on'), ended: scene.model.ended, guardGone: scene.test.guardGone, sitting: sitting(scene.model.story) });
        performance.mark('game:first-frame');

        dock?.open(scene);
        delete document.body.dataset.starting;
        note.remove();
        canvas.dataset.fullDetail = '';
        performance.mark('game:full-detail-frame');
      }
    },
    onError: (error) => {
      console.error(error);

      if (!note.isConnected) document.body.append(note);
      note.dataset.error = String(error);
      note.textContent = 'The scene could not start on this device.';

      // Always say why, small, so a report from someone's device carries the cause
      const why = document.createElement('small');
      why.style.cssText = 'display:block;margin-top:1em;opacity:.6;font:12px/1.4 monospace;max-width:90vw;white-space:pre-wrap;user-select:text';
      why.textContent = String(error instanceof Error ? error.message : error).slice(0, boot.has('debug') ? 3000 : 600);
      note.append(why);
    },
  });
}
