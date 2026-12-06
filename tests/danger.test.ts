import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stepDanger } from '../src/sim/danger.ts';
import { createModel, type Fact, TICK_SECONDS } from '../src/sim/model.ts';
import { createCover, bakeCover } from '../src/sim/cover.ts';
import { herdDistance, herdPoses, placeHerd, steerHerd, stepHerdFree } from '../src/sim/herd.ts';
import { MACHANS } from '../src/world/trail/machan.ts';
import { GLADE_MACHAN } from '../src/content/wildlife.ts';
import { GLADE } from '../src/world/trail/jungle.ts';
import { encounter, player, run } from './sim.ts';

// Far from the herd, so only the pack matters
const P = { x: GLADE.x + 400, z: GLADE.z };

test('a summoned pack comes for you', () => {
  const danger = encounter(1);
  danger.summon();
  const p = player(P);
  run((dt) => danger.update(dt, p), 3);
  assert.ok(danger.hunting, `pack is ${danger.debug.pack}`);
});

test('the same seed replays the same night', () => {
  const night = () => {
    const danger = encounter(7);
    const { log } = danger;
    danger.summon();
    const p = player({ ...P, torch: false, fx: 0, fz: -1 });
    run((dt) => danger.update(dt, p), 40);

    return JSON.stringify([danger.debug, log.marks, log.downs]);
  };

  assert.equal(night(), night());
});

test('standing tall, facing them, torch on: they give up', () => {
  const danger = encounter(3, true);
  const { log } = danger;
  danger.summon();
  const p = player(P);
  // Face whichever dog is nearest, every step
  run((dt) => {
    const live = danger.wolves;

    if (live.length) {
      const w = live.reduce((a, b) => (Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? a : b));
      const d = Math.hypot(w.x - p.x, w.z - p.z) || 1;
      p.fx = (w.x - p.x) / d;
      p.fz = (w.z - p.z) / d;
    }

    danger.update(dt, p);
  }, 60);
  assert.ok(log.marks.includes('stood'), `marks: ${log.marks.join(',')}; ${JSON.stringify(danger.debug)}`);
  assert.equal(log.downs, 0);
});

test('crouched in cover before they find you: you stay hidden', () => {
  const danger = encounter(5, true);
  danger.summon();
  const p = player({ ...P, crouching: true, torch: false });
  let hidden = false;
  run((dt) => (hidden = danger.update(dt, p).hidden), 2);
  assert.ok(hidden);
});

test('going down happens once, and the night is calm after', () => {
  const danger = encounter(2);
  const { log } = danger;
  danger.hurt(2);
  assert.equal(log.downs, 1);
  assert.equal(danger.health, 0.7);
  assert.equal(danger.debug.pack, 'away');
  assert.equal(danger.debug.alarm, 0);
});

test('bold dogs follow a runner and none bites; they hold off the moment you stop', () => {
  const danger = encounter(11);
  danger.summon();
  const p = player({ ...P, torch: false, fz: -1, running: true, pace: 4.6 });
  const pressing = () => Object.values(danger.debug.dogs).filter(dog => dog.intent === 'press').length;
  let followed = 0;
  // Run at the crossing until the dogs come after you, then stop and face them
  run(dt => {
    const dogs = danger.wolves;

    if (!dogs.length) return danger.update(dt, p);
    const near = dogs.reduce((a, b) => (Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? a : b));
    const d = Math.hypot(near.x - p.x, near.z - p.z) || 1;
    p.x += (near.x - p.x) / d * 4.6 * dt;
    p.z += (near.z - p.z) / d * 4.6 * dt;
    danger.update(dt, p);
    followed = Math.max(followed, pressing());
  }, 8);
  assert.ok(followed > 0, 'a runner within range is followed');
  Object.assign(p, { running: false, pace: 0 });
  run(dt => danger.update(dt, p), 2);
  assert.equal(pressing(), 0, 'they stop following once you stop');
  assert.equal(danger.health, 1);
});

test('an unhurried walker is left alone: the pack crosses and goes', () => {
  const danger = encounter(11);
  danger.summon();
  const p = player({ ...P, torch: false, pace: 1.4, fz: -1 });
  run(dt => danger.update(dt, p), 60);
  assert.equal(danger.debug.pack, 'away');
  assert.equal(danger.health, 1);
});

test('Dholes wait below the machan before losing interest', () => {
  const danger = encounter(3);
  const p = player({ ...P, aloft: true });
  danger.summon();
  run(dt => danger.update(dt, p), 14);
  assert.ok(Object.values(danger.debug.dogs).some(dog => dog.intent === 'wait'));
  run(dt => danger.update(dt, p), 40);
  assert.equal(danger.debug.pack, 'away');
  assert.equal(danger.health, 1);
});

test('a startled herd charges; far away it settles', () => {
  const danger = encounter(4);
  const { log } = danger;
  const p = player({ x: GLADE.x + 30, z: GLADE.z });
  danger.startle(1);
  danger.update(1 / 30, p);
  assert.ok(log.marks.includes('charge'));
  danger.startle(0.5);
  const far = player({ x: GLADE.x + 300, z: GLADE.z });
  run((dt) => danger.update(dt, far), 20);
  assert.ok(!danger.threat, JSON.stringify(danger.debug));
});


function herdEncounter(x: number, z: number, wx: number, aloft = false) {
  const { danger } = createModel(8);

  const p = { ...player({ x, z, wx, wz: 0, crouching: true, pace: 0.45, torch: false, aloft }), herdAt: [
    { x: 0, z: 0, yaw: 0 }, { x: 2, z: -4, yaw: 0 }, { x: 0, z: -6, yaw: 0 },
  ], packAt: [], pathX: 0, pathZ: 1, herdDistance: Math.hypot(x, z), gladeRadius: 12, gladeDistance: 12, cover: true, safe: aloft, wild: false };

  const warnings = new Set<number>();
  const facts: Fact[] = [];

  for (let tick = 0; tick < 450; tick++) {
    stepDanger(danger, p, TICK_SECONDS, facts);
    warnings.add(danger.warned);

    if (danger.charge || facts.some(f => f.kind === 'creak')) break;
  }

  return { danger, warnings: [...warnings], facts };
}

test('a quiet approach through cover upwind elicits two warnings then a mock charge', () => {
  const up = herdEncounter(-14, 0, 1);
  assert.deepEqual(up.warnings, [0, 1, 2]);
  assert.equal(up.danger.charge?.mock, true);
  const down = herdEncounter(-14, 0, -1);
  assert.deepEqual(down.warnings, [0]);
  assert.equal(down.danger.alarm, 0);
});

test('crossing the calf corridor triggers defence even before a warning', () => {
  const { danger } = herdEncounter(0, -3.8, 1);
  assert.equal(danger.charge?.mock, false);
});

test('the startled cow can bump a platform and withdraw, leaving its occupant unharmed', () => {
  const { danger, facts } = herdEncounter(1.8, 0, -1, true);
  assert.ok(facts.some(f => f.kind === 'creak'));
  assert.ok(danger.retreat > 0);
  assert.equal(danger.health, 1);
});


test('the glade machan is within reach of a disturbed cow in the World', () => {
  const platform = MACHANS.find(m => m.along === GLADE_MACHAN.along)!;
  const cover = createCover(bakeCover([], []));
  const model = createModel(42, undefined, GLADE);
  const { danger, herd } = model;
  const dx = GLADE.x - platform.x, dz = GLADE.z - platform.z;
  const distance = Math.hypot(dx, dz);

  const p = player({ x: platform.x, z: platform.z, aloft: cover.aloft(platform.x, platform.z, platform.floor),
    fx: dx / distance, fz: dz / distance, wx: dx / distance, wz: dz / distance });

  assert.ok(p.aloft);
  let bumped = false;

  for (let tick = 0; tick < 600 && !bumped; tick++) {
    const facts: Fact[] = [];
    stepDanger(danger, { ...p, herdAt: herdPoses(herd), herdDistance: herdDistance(herd, p.x, p.z), gladeRadius: herd.glade.r, packAt: [], pathX: 0, pathZ: 1, safe: true, cover: false, wild: false, gladeDistance: distance }, TICK_SECONDS, facts);
    steerHerd(herd, danger, p.x, p.z, TICK_SECONDS);
    placeHerd(herd, stepHerdFree(herd, TICK_SECONDS), TICK_SECONDS);
    bumped = facts.some(f => f.kind === 'creak');
  }

  assert.ok(bumped);
  assert.ok(danger.retreat > 0);
  assert.equal(danger.health, 1);
});
