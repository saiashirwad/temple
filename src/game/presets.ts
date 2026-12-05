import { TICK_SECONDS } from '../sim/model.ts';
import { footAt } from '../sim/character.ts';
import type { createScene } from './scene.ts';
import { SPOTS, type Spot } from '../content/viewpoints.ts';
import { VEHICLES } from '../content/traffic.ts';
import { roadZ } from '../world/terrain.ts';

export type Scene = Awaited<ReturnType<typeof createScene>>;

type State = ReturnType<Scene['inspect']>;

export type Run = {
  name: string;
  /** Starts it; may return a promise that waits for the world. */
  start(s: Scene): void | Promise<void>;
  /** PASS / FAIL: reason, or null while still waiting; `t` is wall seconds since it started. */
  judge?(st: State, t: number, s: Scene): string | null;
};

/** Held at a spot, then on your feet there (danger only runs while you walk). */
const standAt = (s: Scene, spot: Spot) => {
  s.send({ kind: 'move', x: spot[0], z: spot[1], yaw: spot[2], fresh: true });
  s.test.stepJourney(0);
  s.view.goal.pitch = spot[3];
  s.view.jump();
};

function dholePlacement(x: number, z: number, yaw: number) {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);

  return (ahead: number, side: number, speed: number, turn: number) => ({
    x: x + fx * ahead + fz * side, z: z + fz * ahead - fx * side,
    yaw: Math.atan2(fx, fz) + Math.PI + turn, speed,
  });
}

/** Whether the bus has stopped for you yet, in the encounter now running. */
let busYielded = false;

const pass = (ok: boolean, why: string) => (ok ? 'PASS' : `FAIL: ${why}`);

type Encounter = Run & { id: string; spot?: string; wildlife?: 'herd' | 'dholes' };

export const RUNS = {
  k: {
    id: 'tea-seller', spot: 'tea', name: 'the second glass',
    start(s) {
      standAt(s, SPOTS.tea.at);
      s.send({ kind: 'examine' });
      s.test.stepJourney(0);
      const first = s.model.reading;

      if (!first?.text || first.slot === undefined) throw Error('Tea seller unavailable');
      s.send({ kind: 'close' });
      s.send({ kind: 'examine' });
      s.test.stepJourney(0);

      if (!s.model.reading || s.model.reading.slot !== first.slot || s.model.reading.text === first.text)
        throw Error('Tea seller did not reply');
    },
  },
  // The pack in view, held still: one standing, one stalking, one trotting, one at a gallop
  D: {
    id: 'dholes-up-close', spot: '2', wildlife: 'dholes',
    name: 'dholes up close',
    async start(s) {
      await s.test.requireWildlife('dholes');
      const [x, z, yaw] = SPOTS['2']!.at;
      s.send({ kind: 'hold', at: [x, z, yaw, 0.12, 1.62] });
      s.test.stepJourney(0);
      s.view.jump();
      const at = dholePlacement(x, z, yaw);
      s.send({ kind: 'showPack', at: [at(3.2, -0.9, 0, 0.3), at(4.2, 0.9, 1.2, 1.4), at(5.5, -1.8, 2.4, -1.5), at(7, 1.6, 6.5, 1.6)] });
      s.test.stepJourney(0);
    },
  },
  w: {
    id: 'dhole-pack', spot: '2', wildlife: 'dholes',
    name: 'red dogs',
    async start(s) {
      await s.test.requireWildlife('dholes');

      if (s.model.player.mode === 'held' || Math.hypot(...footAt(s.model.player)) < 150) standAt(s, SPOTS['2']!.at);
      s.send({ kind: 'torch', on: true });

      // The forest exposure eases in and the torch with it. Without a moment to settle the pack
      // arrives in the dark and has gone again before the lamp lights it.
      for (let tick = 0; tick < 90; tick++) s.test.stepJourney(TICK_SECONDS);
      s.send({ kind: 'summon' });
      s.test.stepJourney(TICK_SECONDS);
    },
    judge: (st, t) => (['coming', 'searching', 'attack'].includes(st.danger.pack) ? 'PASS' : t > 6 ? 'FAIL: no pack' : null),
  },
  W: {
    id: 'stand-your-ground', spot: '2', wildlife: 'dholes',
    name: 'stand your ground',
    async start(s) {
      await s.test.requireWildlife('dholes');
      standAt(s, SPOTS['2']!.at);
      s.send({ kind: 'torch', on: true });

      // Let the forest exposure and the player's torch settle before the Pack arrives.
      for (let tick = 0; tick < 90; tick++) s.test.stepJourney(TICK_SECONDS);
      const [x, z, yaw] = SPOTS['2'].at;
      const at = dholePlacement(x, z, yaw);
      s.send({ kind: 'showPack', at: [at(2.85, 0.70, 0, -0.52), at(3.8, -0.55, 1, 0.75), at(5.1, 2.15, 1.5, -1.05)] });
      s.test.timeScale = 1;
      s.test.stepJourney(TICK_SECONDS);
    },
    judge: (st, t) => (st.danger.pack === 'leaving' || st.danger.pack === 'away' && t > 4 ? 'PASS' : t > 14 ? `FAIL: still ${st.danger.pack}, nerve ${st.danger.nerve}` : null),
  },
  // Not `H`: that key is the old tiled house's viewpoint, which the chord and the URL would pick first.
  ';': {
    id: 'herd-warning', spot: '6', wildlife: 'herd',
    name: 'wind across the glade',
    async start(s) {
      await s.test.requireWildlife('herd');
      standAt(s, SPOTS['6']!.at);
      s.send({ kind: 'crouch' });
      s.send({ kind: 'torch', on: true });
      s.test.stepJourney(TICK_SECONDS);
    },
    judge: (st, t) => st.danger.charge === 'mock' || st.danger.retreat > 0 ? 'PASS' : t > 35 ? 'FAIL: no warning charge' : null,
  },
  h: {
    id: 'herd-charge', spot: '6', wildlife: 'herd',
    name: 'herd charge',
    async start(s) {
      await s.test.requireWildlife('herd');
      standAt(s, SPOTS['6']!.at);
      s.send({ kind: 'startle', level: 1 });
      s.test.stepJourney(TICK_SECONDS);
    },
    judge: (st, t) => (st.danger.charge ? 'PASS' : t > 5 ? 'FAIL: no charge' : null),
  },
  f: {
    id: 'bungalow-finale', spot: '8',
    name: 'the ending at 16x',
    async start(s) {
      standAt(s, SPOTS['8']!.at);
      s.test.timeScale = 16;

      // Exercise the same interactions as the player: read, put down, then sit.
      const until = async (id: string) => {
        const deadline = performance.now() + 5000;

        while (s.model.near?.id !== id) {
          if (performance.now() > deadline) throw new Error(`interaction ${id} unavailable`);
          await new Promise((done) => setTimeout(done, 50));
        }

        s.send({ kind: 'examine' });
        s.test.stepJourney(0);

        if (id === 'bungalow.note') s.send({ kind: 'close' });
      };

      await until('bungalow.note');
      await until('bungalow.chair');
    },
    judge: (st, t) => (st.ended && st.guardGone ? 'PASS' : t > 12 ? pass(false, `finale line ${st.story.finale}, guard gone ${st.guardGone}`) : null),
  },
  n: {
    id: 'bungalow-note', spot: '8',
    name: 'the note',
    start(s) {
      standAt(s, SPOTS['8']!.at);
    },
    judge: (st, t) => (st.interactionId === 'bungalow.note' ? 'PASS' : t > 4 ? `FAIL: near ${st.near}` : null),
  },
  d: {
    id: 'knockdown',
    name: 'going down',
    start(s) {
      s.send({ kind: 'touch' });
      s.send({ kind: 'hurt', amount: 2 });
      s.test.stepJourney(TICK_SECONDS);
    },
    judge: (st, t) => (st.downs > 0 && st.danger.health > 0.5 ? 'PASS' : t > 3 ? 'FAIL: not down' : null),
  },
  // You stand in the bus's lane as it comes, walk up to it once it has stopped, then step off the road
  b: {
    id: 'bus-yields', spot: 'town-road', name: 'the bus and you in the road',
    async start(s) {
      busYielded = false;
      standAt(s, SPOTS['town-road'].at);
      s.send({ kind: 'launchVehicle', slot: VEHICLES.findIndex(v => v.kind === 'bus'), metres: 45 });
      s.test.stepJourney(TICK_SECONDS);
      const wait = (ms: number) => new Promise(done => setTimeout(done, ms));
      const bus = () => s.inspect().traffic.find(v => v.kind === 'bus')!;

      void (async () => {
        while (!(bus().held && bus().speed < 0.05)) await wait(100);
        busYielded = true;
        await wait(2000);
        s.send({ kind: 'walkForward', seconds: 3 });
        await wait(4000);
        s.send({ kind: 'key', key: 'd', pressed: true });
        await wait(2200);
        s.send({ kind: 'key', key: 'd', pressed: false });
        // Turn to watch it go by
        s.view.goal.yaw = -Math.PI / 2;
      })();
    },
    judge(st, t) {
      const bus = st.traffic.find(v => v.kind === 'bus')!;
      const half = VEHICLES.find(v => v.kind === 'bus')!.half;
      const gap = bus.x === null ? Infinity : st.at[0] - bus.x - half[2];
      const inLane = Math.abs(st.at[1] - roadZ(st.at[0]) + 1.75) < half[0];

      if (inLane && gap > 0 && gap < 0.25 && bus.speed > 0.5) return 'FAIL: the bus ran into you';

      if (busYielded && bus.x !== null && bus.x > st.at[0] + 8) return 'PASS';

      return t > 45 ? pass(false, busYielded ? 'it stopped but never went on' : 'it never stopped for you') : null;
    },
  },
  g: {
    id: 'walk-forward',
    name: 'walk forward 3 s',
    start(s) {
      s.send({ kind: 'walkForward', seconds: 3 });
      s.test.stepJourney(TICK_SECONDS);
    },
  },
} satisfies Record<string, Encounter>;

function isEncounterKey(key: string): key is keyof typeof RUNS {
  return Object.hasOwn(RUNS, key);
}

export function encounterFor(key: string): Encounter | undefined {
  return isEncounterKey(key) ? RUNS[key] : undefined;
}

export function encounterKeyFor(id: string): string | undefined {
  return Object.entries(RUNS).find(([, run]) => run.id === id)?.[0];
}
