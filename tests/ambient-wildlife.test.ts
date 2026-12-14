// Ambient animal routines and alarms from seeded World observations.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TimeOfDay } from '../src/content/time.ts';
import { createAmbientWorld } from '../src/world/ambient-wildlife.ts';
import { createModel, update } from '../src/sim/model.ts';
import { observeHabitat, type WildlifeCall } from '../src/sim/ambient-wildlife.ts';

function habitat(timeOfDay: TimeOfDay) {
  const world = createAmbientWorld(42, { rows: new Float32Array(), trunks: new Uint32Array(), radii: new Float64Array() });

  const model = createModel(42);
  update(model, { kind: 'setTime', period: timeOfDay }, model.tick);

  return { world, model };
}

test('a person freezes the muntjac silently; a nearby active Dhole sounds two distinct alarms once', () => {
  const { world, model } = habitat('Night');
  const [x, , z] = world.position('muntjac');
  const pack = { x: [x], z: [z], yaw: [0], speed: [0], phase: [0] };
  let shown = 0;
  const calls: WildlifeCall[] = [];
  const hear = (tick: number) => observeHabitat(model, world.observe(x + 2.2, z, pack, shown), tick, calls);
  hear(1);
  assert.equal(world.inspect(model)[0]!.behaviour, 'freeze');
  assert.equal(calls.length, 0);
  shown = 1;
  hear(2);
  hear(3);
  hear(25);
  assert.deepEqual(calls.map(f => [f.species, f.tick, f.cause]), [['muntjac', 2, 'pack'], ['langur', 25, 'pack']]);
  pack.x[0]! += 20;
  hear(300);
  pack.x[0] = x;
  hear(301);
  assert.equal(calls.filter(f => f.cause === 'pack').length, 2);
  shown = 0;
  hear(302);
  assert.equal(world.inspect(model)[0]!.behaviour, 'withdraw');
  world.move(model, 1 / 30);
  assert.notDeepEqual(world.position('muntjac'), [x, world.position('muntjac')[1], z]);
  observeHabitat(model, world.observe(x + 12, z, pack, shown), 303, calls);
  assert.equal(world.inspect(model)[0]!.behaviour, 'browse');
});

test('time changes agree for loading, already loaded animals and the langur routine', () => {
  const { world, model } = habitat('Night');

  function check(time: TimeOfDay, away: string[], langur: 'scan' | 'roost') {
    update(model, { kind: 'setTime', period: time }, model.tick);

    for (const [i, animal] of world.inspect(model).entries()) {
      const [x, , z] = animal.at;
      const visible = !away.includes(animal.species);
      assert.equal(world.near(model, i, x, z), visible, animal.species);
      const pose = world.pose(model, i, x, z);
      assert.equal(pose.near, visible, animal.species);

      if (animal.species === 'langur') {
        assert.equal(animal.behaviour, langur);
        assert.equal(pose.clip, langur === 'scan' ? 'alert' : 'roost');
      }
    }
  }

  check('Night', [], 'roost');
  check('Dawn', ['owlet', 'civet'], 'scan');
  check('Day', ['owlet', 'civet', 'flying-fox'], 'scan');
  check('Dusk', [], 'roost');
});

test('the owlet falls silent by dawn and the lapwing calls most often then', () => {
  function callsAt(time: TimeOfDay, bird: 'owlet' | 'lapwing') {
    const { world, model } = habitat(time);
    const [x, , z] = world.position(bird);
    const senses = world.observe(x + 10, z, model.dholes, 0);
    const calls: WildlifeCall[] = [];

    for (let tick = 1; tick <= 2000; tick++) observeHabitat(model, senses, tick, calls);

    assert.ok(calls.every(f => f.species === bird && f.cause === 'contact'));

    return calls.map(f => f.tick);
  }

  assert.deepEqual(callsAt('Night', 'owlet'), [192, 1002, 1812]);
  assert.deepEqual(callsAt('Dawn', 'owlet'), []);
  assert.deepEqual(callsAt('Day', 'owlet'), []);
  assert.ok(callsAt('Dusk', 'owlet').length > 0);
  const dawn = callsAt('Dawn', 'lapwing'), day = callsAt('Day', 'lapwing');
  assert.ok(dawn.length > day.length && day.length > 0);
});
