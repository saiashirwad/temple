// The townsfolk are bodies in the Model that the solid world (Box3D) stops: no wall, no other
// walker and no one standing still is walked through, and a snapshot of them is plain JSON.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPhysics } from '../src/physics/physics.ts';
import { createModel, update, TICK_SECONDS } from '../src/sim/model.ts';
import { createCrowd } from '../src/world/crowd.ts';
import { heightAt, roadZ } from '../src/world/terrain.ts';
import { collisionLand } from '../tools/build/collision-land.ts';
import { walkersOnRoad, wishes, type WalkPlan } from '../src/sim/townsfolk.ts';
import { rawPlans, type Plan } from '../src/content/npc-plans.ts';
import { gesture } from '../src/content/npc-routines.ts';
import type { TimeOfDay } from '../src/content/time.ts';

const NO_TREES = { trunks: new Uint32Array(0), radii: new Float64Array(0), rows: new Float32Array(0) };
const Z = 40;
const wall = (x: number, hz: number) => [0, x, heightAt(x, Z) + 1, Z, 0.2, 1, hz, 0, -1];

async function town(walls: number[][], plans: WalkPlan[], standing: Plan[] = []) {
  const physics = await createPhysics({ staticColliders: Float64Array.from(walls.flat()), trees: NO_TREES, heightAt, land: collisionLand() });
  const model = createModel(1);
  update(model, { kind: 'population', plans, heights: plans.map(p => heightAt(p.route[0]![0], p.route[0]![1])) }, 0);
  const crowd = createCrowd(model);
  crowd.attach(physics, standing);
  let tick = 0;

  /** Runs `seconds`, calling `each` after every Tick. */
  const run = (seconds: number, each: () => void) => {
    for (let i = 0; i < seconds / TICK_SECONDS; i++) {
      physics.sync(TICK_SECONDS);
      const moved = crowd.move(TICK_SECONDS);

      if (moved) update(model, moved, ++tick);
      crowd.place();
      each();
    }
  };

  return { model, run };
}

test('the temple circuit is brisker at dawn, the road busier by day, and the guard keeps his beat', () => {
  const model = createModel(1);
  const plans = rawPlans([], []).filter(p => p.kind === 'walk');
  update(model, { kind: 'population', plans, heights: plans.map(() => 0) }, 0);
  const pace = (who: string, time: TimeOfDay) => Math.hypot(...wishes(model.townsfolk, time)[plans.findIndex(p => p.who === who)]!);

  assert.ok(pace('dev_f15', 'Dawn') > pace('dev_f15', 'Day'));
  assert.ok(pace('road_m08', 'Day') > pace('road_m08', 'Dusk'));
  assert.ok(pace('road_m08', 'Dusk') > pace('road_m08', 'Dawn'));
  assert.equal(pace('tea_m01', 'Dawn'), pace('tea_m01', 'Night'));

  for (const [i, wish] of wishes(model.townsfolk, 'Night').entries()) {
    assert.ok(Math.abs(Math.hypot(...wish) - plans[i]!.speed) < 1e-6);
  }
});

test('the tea counter is quiet at dawn and the men trade turns faster by day than at dusk', () => {
  const talk = 'gestic_talk_neutral_01', listen = 'idle_neutral_01';
  const pair = (time: TimeOfDay, seconds: number) => [gesture(time, seconds, talk, listen), gesture(time, seconds, listen, talk)];

  assert.deepEqual(pair('Dawn', 5), [listen, listen]);
  assert.deepEqual(pair('Day', 0), [talk, listen]);
  assert.deepEqual(pair('Day', 5), [listen, talk]);
  assert.deepEqual(pair('Dusk', 5), [talk, listen]);
  assert.deepEqual(pair('Dusk', 10), [listen, talk]);
});

test('a walker is stopped by a wall across its route, and turns back instead of passing through it', async () => {
  const { model, run } = await town([wall(40, 6)], [{ route: [[30, Z], [50, Z]], speed: 1.2, pause: 1 }]);
  let furthest = 0;
  let turned = false;

  run(40, () => {
    furthest = Math.max(furthest, model.townsfolk.bodies[0]!.feet[0]!);
    turned ||= model.townsfolk.dir[0] === -1;
  });

  // The wall's face is at 39.8; the body is 0.28 round
  assert.ok(furthest < 39.8 - 0.25, `reached x=${furthest}`);
  assert.ok(furthest > 38, `stopped short at x=${furthest}`);
  assert.ok(turned, 'never turned back');
});

test('two walkers on one road going opposite ways pass each other without overlapping', async () => {
  const { model, run } = await town([], [{ route: [[20, Z], [60, Z]], speed: 1.2, pause: 1 }, { route: [[60, Z], [20, Z]], speed: 1.2, pause: 1 }]);
  let closest = Infinity;
  let passed = false;

  run(45, () => {
    const [a, b] = model.townsfolk.bodies;
    closest = Math.min(closest, Math.hypot(a!.feet[0]! - b!.feet[0]!, a!.feet[2]! - b!.feet[2]!));
    passed ||= a!.feet[0]! > b!.feet[0]! + 1;
  });

  assert.ok(closest > 0.5, `came within ${closest.toFixed(2)} m`);
  assert.ok(passed, 'never got past each other');
});

test('a walker does not walk through someone standing in their way, and a snapshot is JSON', async () => {
  const stands: Plan = { kind: 'stay', who: 'dev_m11', at: [40, Z], yaw: 0, clip: 'idle_neutral_01' };
  const { model, run } = await town([], [{ route: [[30, Z], [50, Z]], speed: 1.2, pause: 1 }], [stands]);
  let closest = Infinity;

  run(30, () => (closest = Math.min(closest, Math.hypot(model.townsfolk.bodies[0]!.feet[0]! - 40, model.townsfolk.bodies[0]!.feet[2]! - Z))));
  assert.ok(closest > 0.45, `came within ${closest.toFixed(2)} m`);
  assert.deepEqual(JSON.parse(JSON.stringify(model.townsfolk)), model.townsfolk);
});

test('the traffic is told of the walkers near the road and of no one else', () => {
  const model = createModel(1);
  const onRoad: [number, number] = [40, roadZ(40) + 2], far: [number, number] = [40, roadZ(40) + 40];
  update(model, { kind: 'population', plans: [{ route: [onRoad, [50, onRoad[1]]], speed: 1 }, { route: [far, [50, far[1]]], speed: 1 }, { route: [onRoad, [50, onRoad[1]]], speed: 1 }], heights: [0, 0, 0] }, 0);
  model.townsfolk.gone[2] = true;
  assert.deepEqual(walkersOnRoad(model.townsfolk), onRoad);
});
