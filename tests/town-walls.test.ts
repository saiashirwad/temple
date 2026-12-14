// Walk the Box3D capsule into actual baked walls and through the openings beside them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { provision, shops } from '../src/content/shopfront.ts';
import { COMPOUND } from '../src/content/world.ts';
import { createPhysics } from '../src/physics/physics.ts';
import { newBody, RUN_SPEED, WALK_SPEED } from '../src/sim/character.ts';
import { TICK_SECONDS } from '../src/sim/model.ts';
import { heightAt } from '../src/world/terrain.ts';
import { buildTown } from '../src/world/town/build.ts';
import { PLOTS, plotPoint, yardBounds } from '../src/world/town/town.ts';
import { collisionLand } from '../tools/build/collision-land.ts';
import { bakeColliders } from '../tools/build/static-colliders.ts';

const town = buildTown();

const physics = await createPhysics({
  staticColliders: bakeColliders(town.solids, town.placed), land: collisionLand(), heightAt,
  trees: { trunks: new Uint32Array(), radii: new Float64Array(), rows: new Float32Array() },
});

const self = physics.person();

// Start one metre short of the wall. Return the distance travelled towards it in one second.
function approach(x: number, z: number, yaw: number, speed: number, rayHeight = 0.6) {
  const dx = -Math.sin(yaw), dz = -Math.cos(yaw);
  let body = newBody();
  body.feet = [x, physics.groundAt(x, z, heightAt(x, z) + rayHeight), z];

  for (let i = 0; i < 1 / TICK_SECONDS; i++) {
    physics.place(self, [body.feet[0], body.feet[1], body.feet[2]], yaw);
    physics.sync(TICK_SECONDS);
    body = physics.moveCharacter(body, [dx * speed, dz * speed], TICK_SECONDS, self);
  }

  return (body.feet[0] - x) * dx + (body.feet[2] - z) * dz;
}

for (const speed of [WALK_SPEED, RUN_SPEED]) {
  test(`shop shutters and back walls stop the player at ${speed} m/s`, () => {
    for (const [name, shop] of Object.entries(shops)) {
      const back = approach(shop.x, provision.z + shop.depth + 1, 0, speed);
      assert.ok(back < 0.8, `${name} back: ${back} m`);

      if (shop === shops.tea) continue;
      const front = approach(shop.x, provision.z - 1, Math.PI, speed);
      assert.ok(front < 0.8, `${name} shutter: ${front} m`);
    }
  });

  test(`the raised house wall and yard wall stop the player but the gate admits them at ${speed} m/s`, () => {
    const plot = PLOTS.find(p => p.kind === 'storey' && !p.lit);
    assert.ok(plot);
    const { front } = yardBounds(plot);
    const wall = approach(...plotPoint(plot, 3, front + 1), plot.yaw, speed);
    assert.ok(wall < 0.8, `yard wall: ${wall} m`);
    assert.ok(approach(...plotPoint(plot, 0, front + 1), plot.yaw, speed) > 1.5);
    // The veranda here sits more than two metres above the sloping land.
    const house = approach(...plotPoint(plot, 1.5, plot.d + 1), plot.yaw, speed, 4);
    assert.ok(house < 0.8, `house wall: ${house} m`);
    assert.ok(approach(...plotPoint(plot, 0, plot.d + 1), plot.yaw, speed, 4) < 0.9, 'shut door');

    const open = PLOTS.find(p => p.kind === 'storey' && p.lit);
    assert.ok(open);
    assert.ok(approach(...plotPoint(open, 0, open.d + 1), open.yaw, speed, 2) > 1.5, 'open door');
  });

  test(`the temple compound admits the player through its gate but not its wall at ${speed} m/s`, () => {
    assert.ok(approach(8, COMPOUND.z1 + 1, 0, speed) < 0.8);
    assert.ok(approach(2, COMPOUND.z1 + 1, 0, speed) > 1.5);
  });
}
