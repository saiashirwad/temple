// What a recording does once the first frame is up. Add one by adding a key; `--script NAME` runs it.
// A script is a state to start in and a few game seconds of input, with screenshots where the picture
// matters. One with `check` runs under `--suite`: the run fails if the harness reported a problem
// (a key stuck down, the feet sliding, an encounter started in the dark), or, with `expect`, if it did not.
import type { Driver } from './driver.ts';

/** A free camera: x, z, yaw, pitch, eye height. */
export type Camera = [number, number, number, number, number];

export interface Script {
  /** The page to start from; `--url` overrides it. `harness` and `state` are always added. */
  url: string;
  /** Where to begin: a viewpoint or encounter name (see `harness.states()`). */
  start?: string;
  /** Where to begin instead: a free camera. */
  camera?: Camera;
  run(d: Driver): Promise<void>;
  /** A suite member. */
  check?: boolean;
  /** A problem this script must provoke (a canary that proves the detector works). */
  expect?: RegExp;
  /** The frames are not recorded to video (it is for a state check). */
  noVideo?: boolean;
}

const pack = '/?seed=42';

/** On the dry path 300 m up, facing up the trail, with the torch settled: the pack is summoned there, crossing 20 m ahead. */
async function packOnTheTrail(d: Driver) {
  await d.send({ kind: 'move', x: 31.4, z: -154.3, yaw: 1.43, fresh: true });
  await d.send({ kind: 'torch', on: true });
  await d.wildlife('dholes');
  await d.advance(3, false);
  await d.send({ kind: 'summon' });
}

/** Turns the view to the nearest dog, as a mouse would; the metres to it, or null when no dog is out. */
async function faceNearestDog(d: Driver) {
  const s = await d.state();
  const nearest = s.dogs.map(([x, z]) => ({ dx: x - s.at[0], dz: z - s.at[1] })).sort((a, b) => Math.hypot(a.dx, a.dz) - Math.hypot(b.dx, b.dz))[0];

  if (!nearest) return null;
  const turn = Math.atan2(-nearest.dx, -nearest.dz) - s.yaw;
  await d.look(Math.atan2(Math.sin(turn), Math.cos(turn)));
  // The view eases to where the mouse sent it
  await d.advance(0.6);

  return Math.hypot(nearest.dx, nearest.dz);
}

/** The glade at four times the night's exposure, so a camera can see the herd; the Model is the same. */
const lit = '/?seed=42&brightness=400';

const defined = {
  /** Just look at the first frame, then keep still: the feet must not move. */
  'idle': { url: pack, check: true, async run(d) {
    await d.shot('first-frame');
    await d.advance(10);
    await d.shot('after-10s');
  } },

  /** Stand and face the pack with no key held: the dholes keep their distance, then leave. */
  'stand-and-face': { url: pack, start: 'stand-your-ground', async run(d) {
    await d.shot('start');
    await d.advance(4);
    await d.shot('t4');
    await d.advance(12);
    await d.shot('t16');
  } },

  /** Walk toward the pack, stop, and let them come: they should be in the torchlight and close. */
  'walk-at-pack': { url: pack, start: 'dhole-pack', async run(d) {
    await d.shot('first-frame');
    await d.advance(2);
    await d.hold(['w'], 4);
    await d.shot('stopped');
    await d.advance(6);
    await d.shot('t+6');
  } },

  /** Stand where you are as the pack crosses the path ahead: a file of dogs, the lead looking, nobody comes near. */
  'stand-still-pack': { url: pack, start: 'forest-trail', async run(d) {
    await packOnTheTrail(d);
    await d.shot('first-frame');
    await d.advance(6);
    await faceNearestDog(d);
    await d.shot('t6');
    await d.advance(8);
    await faceNearestDog(d);
    await d.shot('t14');
    await d.advance(14);
    await d.shot('t28');
  } },

  /** Turn your back on the pack and run: the lead follows a runner it can hear within 35 m until you stop; the rest have business of their own. */
  'run-away-from-pack': { url: pack, start: 'forest-trail', async run(d) {
    await packOnTheTrail(d);
    await d.shot('first-frame');
    await d.look(Math.PI);
    await d.hold(['Shift', 'w'], 8);
    await faceNearestDog(d);
    await d.shot('after-run');
    await d.advance(8);
    await d.shot('aftermath');
  } },

  /** Run straight at the pack: the bold dogs see you off, close behind at your heels but never biting, and stop when you do. */
  'run-at-pack': { url: pack, start: 'forest-trail', async run(d) {
    await packOnTheTrail(d);
    await d.shot('first-frame');
    await d.advance(1.5);
    await d.hold(['Shift', 'w'], 6);
    await faceNearestDog(d);
    await d.shot('after-run');
    await d.advance(1);
    await faceNearestDog(d);
    await d.shot('stopped-1s');
    await d.advance(6);
    await d.shot('aftermath');
  } },

  /** Tap each movement key, then keep still: the feet must stop soon after every key is let go. */
  'keys': { url: pack, start: 'forest-trail', check: true, noVideo: true, async run(d) {
    await d.advance(1, false);

    for (const key of ['a', 'd', 'w', 's']) {
      await d.hold([key], 0.6, false);
      await d.advance(1.5, false);
    }

    await d.hold(['Shift', 'a'], 0.6, false);
    await d.advance(1.5, false);
    await d.hold(['w', 'd'], 0.6, false);
    await d.advance(1.5, false);
    await d.look(1.2);
    await d.hold(['w'], 0.6, false);
    await d.advance(2, false);
  } },

  /** Cmd+A with the key-up of A lost, as macOS does while Cmd is down: the feet must not strafe on. */
  'cmd-a-lost-keyup': { url: pack, start: 'forest-trail', check: true, noVideo: true, async run(d) {
    await d.advance(1, false);
    await d.key('keydown', 'Meta', { meta: true });
    await d.key('keydown', 'a', { meta: true });
    await d.key('keyup', 'a', { meta: true, lost: true });
    await d.key('keyup', 'Meta');
    await d.advance(5, false);
  } },

  /** Strafe, then press Cmd and lose A's key-up: the feet must stop. */
  'cmd-after-strafe': { url: pack, start: 'forest-trail', check: true, noVideo: true, async run(d) {
    await d.advance(1, false);
    await d.key('keydown', 'a');
    await d.advance(0.5, false);
    await d.key('keydown', 'Meta', { meta: true });
    await d.key('keyup', 'a', { meta: true, lost: true });
    await d.key('keyup', 'Meta');
    await d.advance(5, false);
  } },

  /** The window loses focus with keys held: they are let go. */
  'blur-with-keys': { url: pack, start: 'forest-trail', check: true, noVideo: true, async run(d) {
    await d.advance(1, false);
    await d.key('keydown', 'w');
    await d.key('keydown', 'Shift');
    await d.advance(1, false);
    await d.blur();
    await d.advance(4, false);
  } },

  /** Canary: a key-up lost with no Cmd involved leaves the key stuck; the detector must say so. */
  'canary-stuck-key': { url: pack, start: 'forest-trail', check: true, noVideo: true, expect: /stuck key a/, async run(d) {
    await d.advance(1, false);
    await d.key('keydown', 'a');
    await d.advance(0.5, false);
    await d.key('keyup', 'a', { lost: true });
    await d.advance(2, false);
  } },

  /** Canary: a pack let loose while the torch is still easing up is met in the dark; the harness must say so. */
  'canary-dark-summon': { url: pack, start: 'forest-trail', check: true, noVideo: true, expect: /before the torch was up/, async run(d) {
    await d.send({ kind: 'torch', on: false });
    await d.advance(4, false);
    await d.send({ kind: 'torch', on: true });
    await d.send({ kind: 'summon' });
    await d.advance(0.2, false);
  } },

  /** The cow is startled and charges the camera, stops short, and the family settles. */
  'herd-charge': { url: lit, start: 'herd-charge', async run(d) {
    await d.shot('start');

    for (let i = 1; i <= 6; i++) {
      await d.advance(3);
      await d.shot('t' + i * 3);
    }
  } },

  /** Crouched in the grass downwind: the family feeds, notices, warns, and either charges or settles. */
  'herd-warning': { url: lit, start: 'herd-warning', async run(d) {
    await d.shot('start');

    for (let i = 1; i <= 5; i++) {
      await d.advance(9);
      await d.shot('t' + i * 9);
    }
  } },

  /** Stand up and walk at the family: they raise their heads, rumble, display and charge. */
  'herd-approach': { url: lit, start: 'herd-warning', async run(d) {
    await d.key('keydown', 'c');
    await d.key('keyup', 'c');
    await d.shot('start');
    await d.hold(['w'], 5);
    await d.shot('walked');
    await d.advance(15);
    await d.shot('after');
  } },

  /** Startled from the forest side, 22 m back from the glade, away from the path, so the charge runs through the trees. */
  'herd-forest-charge': { url: lit, start: 'herd-warning', async run(d) {
    const [x, z] = [-106.5, -276.3];
    await d.send({ kind: 'move', x, z, yaw: Math.atan2(x + 106.55, z + 254.3), fresh: true });
    await d.advance(1, false);
    await d.shot('start');
    await d.send({ kind: 'startle', level: 1 });

    for (let i = 1; i <= 5; i++) {
      await d.advance(2);
      await d.shot('t' + i * 2);
    }
  } },

  /** The herd's bodies through a warning, a charge and a long feed: none stands in a trunk, a rock or another body, turns faster than it can, or stays stuck. */
  'herd-checks': { url: pack, start: 'herd-charge', check: true, noVideo: true, async run(d) {
    await d.advance(20, false);
    await d.enter('herd-warning');
    await d.advance(90, false);
  } },

  /** The town with its residents, entered by a viewpoint and by a free camera: the same people either way. */
  'town': { url: pack, start: 'tea-shop', check: true, async run(d) {
    const first = (await d.state()).drawnPeople;
    await d.shot('tea-shop');
    await d.goto([-29.7, 27.8, 2.78, 0.03, 1.62]);
    const second = (await d.state()).drawnPeople;

    if (first !== second) throw new Error(`Townsfolk drawn differ: ${first} then ${second}`);

    if (!first) throw new Error('No townsfolk are drawn');
    await d.advance(3);
    await d.shot('free-camera');
  } },
} satisfies Record<string, Script>;

/** Every script by name. */
export const scripts: ReadonlyMap<string, Script> = new Map(Object.entries(defined));
