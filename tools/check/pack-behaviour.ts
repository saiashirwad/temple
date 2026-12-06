// Plays scripted players against the dhole pack, with the real danger transition and steering, and
// prints how each visit went: bites (there are none), how close the dogs came, who followed a runner and
// how soon they stopped. 24 seeds a scenario.
// Run: npx tsx tools/check/pack-behaviour.ts
// One run's intents and distances every half second: ONE=run-into SEED=3 npx tsx tools/check/pack-behaviour.ts
import { encounter, player } from '../../tests/sim.ts';
import { GLADE } from '../../src/world/trail/jungle.ts';

const START = { x: GLADE.x + 400, z: GLADE.z };
const DT = 1 / 30;
const WALK = 2.0;
const RUN = 4.6;
const SEEDS = 24;

const SCENARIOS = [
  'stand-still', 'stand-face', 'stand-back-turned', 'walk-away', 'run-away', 'run-into',
  'run-at-then-away-then-stop', 'run-at-then-away-then-shout', 'natural-walk', 'natural-run',
] as const;

type Scenario = typeof SCENARIOS[number];

interface Visit {
  health: number;
  marks: string;
  length: number;
  closest: number;
  followers: number;
  followed: boolean;
  followSeconds: number;
  haltSeconds: number;
  size: number;
}

type Point = { x: number; z: number };

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

function nearest(dogs: Point[], from: Point) {
  return dogs.length ? dogs.reduce((a, b) => (distance(a, from) < distance(b, from) ? a : b)) : null;
}

function visit(seed: number, scenario: Scenario): Visit {
  const natural = scenario.startsWith('natural');
  const d = encounter(seed);
  const p = player({ ...START, fx: 0, fz: natural ? 1 : -1, torch: true });
  const followers = new Set<number>();
  let started = -1;
  let length = -1;
  let closest = Infinity;
  let followStart = -1;
  let followSeconds = 0;
  let stoppedAt = -1;
  let haltSeconds = -1;
  let followed = false;
  let phase = 'start';
  let phaseAt = 0;

  if (!natural) d.summon();

  for (let t = 0; t < (natural ? 600 : 120); t += DT) {
    const dogs = d.wolves;
    const near = nearest(dogs, p);

    const move = (vx: number, vz: number, running: boolean) => {
      p.running = running;
      p.pace = Math.hypot(vx, vz);
      p.x += vx * DT;
      p.z += vz * DT;
    };

    const faceNear = () => {
      if (!near) return;
      const length = distance(near, p) || 1;
      p.fx = (near.x - p.x) / length;
      p.fz = (near.z - p.z) / length;
    };

    // The pack is placed on the first Tick, relative to the way you face: turn away only after that
    const turned = started >= 0 ? 1 : -1;
    p.running = false;
    p.pace = 0;
    p.voice = false;

    switch (scenario) {
      case 'stand-still': break;
      case 'stand-face': faceNear(); break;
      case 'stand-back-turned': p.fz = -turned; break;
      case 'walk-away': move(0, WALK * turned, false); p.fz = turned; break;
      case 'run-away': move(0, RUN * turned, true); p.fz = turned; break;
      case 'run-into': move(0, -RUN, true); p.fz = -1; break;
      case 'natural-walk': move(0, WALK, false); p.fz = 1; break;
      case 'natural-run': move(0, RUN, true); p.fz = 1; break;
      default: {
        // Run at the nearest dog for 6 s, turn and run away for 5 s, then stop (and shout) facing them
        if (phase === 'start') {
          phase = 'at';
          phaseAt = t;
        }

        const toward = (sign: number) => {
          if (!near) return;
          const length = distance(near, p) || 1;
          move(sign * (near.x - p.x) / length * RUN, sign * (near.z - p.z) / length * RUN, true);
          p.fx = sign * (near.x - p.x) / length;
          p.fz = sign * (near.z - p.z) / length;
        };

        if (phase === 'at') {
          toward(1);

          if (t - phaseAt > 6) {
            phase = 'away';
            phaseAt = t;
          }
        } else if (phase === 'away') {
          toward(-1);

          if (t - phaseAt > 5) {
            phase = 'stopped';
            stoppedAt = t;
          }
        } else {
          p.voice = scenario.endsWith('shout');
          faceNear();
        }
      }
    }

    d.update(DT, p);

    if (started < 0 && d.log.marks.includes('pack')) started = t;

    if (started < 0) continue;

    if (d.debug.pack !== 'away') closest = Math.min(closest, nearest(d.wolves, p) ? distance(nearest(d.wolves, p)!, p) : Infinity);
    const pressing = Object.entries(d.debug.dogs).filter(([, dog]) => dog.intent === 'press').map(([slot]) => Number(slot));

    if (pressing.length) {
      followed = true;
      pressing.forEach(slot => followers.add(slot));

      if (followStart < 0) followStart = t;
      followSeconds = t - followStart;
    }

    if (stoppedAt >= 0 && haltSeconds < 0 && t - stoppedAt > 0.1 && !pressing.length) haltSeconds = t - stoppedAt;

    if (d.debug.pack === 'away') {
      length = t - started;
      break;
    }
  }

  return {
    health: d.health, marks: d.log.marks.filter(m => m !== 'pack').join(',') || '-', length, closest,
    followers: followers.size, followed, followSeconds, haltSeconds, size: d.debug.size,
  };
}

function trace(seed: number, scenario: Scenario) {
  // Re-run with a probe: the same transitions, printed every half second
  const d = encounter(seed);
  d.summon();
  const p = player({ ...START, fx: 0, fz: -1, torch: true });

  for (let t = 0; t < 40; t += DT) {
    if (scenario === 'run-into') {
      p.running = true;
      p.pace = RUN;
      p.z -= RUN * DT;
    }

    d.update(DT, p);

    if (Math.abs(t * 2 - Math.round(t * 2)) < DT) {
      const dogs = d.wolves;
      const intents = Object.entries(d.debug.dogs).map(([slot, dog]) => dog.intent.slice(0, 2) + '@' + distance(dogs[Number(slot)]!, p).toFixed(0));
      console.log(t.toFixed(1), d.debug.pack, intents.join(' '));
    }
  }
}

const mean = (xs: number[]) => (xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : 'n/a');

const only = SCENARIOS.find(name => name === process.env.ONE);

if (only) {
  trace(Number(process.env.SEED), only);
  process.exit(0);
}

for (const scenario of SCENARIOS) {
  const visits = Array.from({ length: SEEDS }, (_, i) => visit(i + 1, scenario));
  const outcomes: Record<string, number> = {};

  for (const v of visits) outcomes[v.marks] = (outcomes[v.marks] ?? 0) + 1;
  const followed = visits.filter(v => v.followed);
  const halted = visits.filter(v => v.haltSeconds >= 0);
  console.log(`\n== ${scenario}`);
  console.log(` min health ${Math.min(...visits.map(v => v.health)).toFixed(2)}; outcomes ${JSON.stringify(outcomes)}; pack sizes ${[...new Set(visits.map(v => v.size))].sort()}`);
  console.log(` visit ${mean(visits.filter(v => v.length >= 0).map(v => v.length))} s; closest dog ${mean(visits.filter(v => isFinite(v.closest)).map(v => v.closest))} m (min ${Math.min(...visits.map(v => v.closest)).toFixed(1)})`);
  console.log(` followed in ${followed.length}/${SEEDS}, by ${mean(followed.map(v => v.followers))} dogs for ${mean(followed.map(v => v.followSeconds))} s; stopped ${mean(halted.map(v => v.haltSeconds))} s after the player did (n=${halted.length})`);
}
