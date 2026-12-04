import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Builder } from '../src/render/geo.ts';
import { buildPaddy, bundDistance } from '../src/world/town/paddy.ts';
import { CHANNEL, FIREFLY_BEDS, fieldToWorld, PUMP_HOUSE, RICE_PATCHES, SCARECROW, STRIPS } from '../src/content/paddy.ts';
import { PADDY } from '../src/content/world.ts';
import { onRoad } from '../src/world/terrain.ts';
import { SPOTS } from '../src/content/viewpoints.ts';

const built = (() => {
  const b = new Builder(true);
  const { lamps } = buildPaddy(b);
  const verts = b.model().meshes.reduce((n, m) => n + m.positions.length / 3, 0);

  return { lamps, solids: b.solids, verts };
})();

test('the paddy is one bulb, a modest mesh and walkable bunds off the road', () => {
  assert.equal(built.lamps.length, 1, 'only the pump house bulb is lit');
  assert.equal(built.lamps[0]!.kind, 'bulb');
  assert.ok(built.verts < 25_000, `paddy mesh grew to ${built.verts} vertices`);

  const low = built.solids.flatMap((s) => (s.kind === 'box' && s.c[1] < PADDY.y + 0.3 ? [s] : []));
  assert.ok(low.length > 60, 'bunds are solid, to walk on');

  for (const s of low) {
    assert.ok(!onRoad(s.c[0], s.c[2], 3), `a bund at ${s.c[0].toFixed(1)}, ${s.c[2].toFixed(1)} is on the road`);
    // Field bunds stand no higher than real ones: a step up, not a wall
    assert.ok(s.c[1] + s.h[1] < PADDY.y + 0.55, 'a bund is too tall');
  }
});

test('the bunds, the rice and what stands in the field agree', () => {
  for (const v of STRIPS) assert.ok(bundDistance(0, v) < 1e-9);
  assert.ok(bundDistance(CHANNEL.u, -20) > CHANNEL.half, 'the channel is open water, not a bund');
  assert.ok(bundDistance(SCARECROW.u, SCARECROW.v) > 0.8, 'the scarecrow stands in a plot');

  for (const p of RICE_PATCHES) assert.ok(p.u0 < p.u1 && p.v0 < p.v1);
  const [px, pz] = fieldToWorld(PUMP_HOUSE.u, PUMP_HOUSE.v);
  assert.ok(!onRoad(px, pz, 4), 'the pump house is off the road');
  assert.ok(Math.hypot(SPOTS.F.at[0] - px, SPOTS.F.at[1] - pz) < 15, 'the paddy viewpoint sees the pump house bulb');
});

test('fireflies keep to the paddy and the brooks, a few hundred of them', () => {
  const total = FIREFLY_BEDS.reduce((n, b) => n + b.count, 0);
  assert.ok(total > 150 && total < 500, `${total} fireflies`);

  for (const b of FIREFLY_BEDS) {
    const inPaddy = Math.hypot((b.at[0] - PADDY.x) / PADDY.rx, (b.at[1] - PADDY.z) / PADDY.rz) < 1;
    // The forest brooks are all south of the town, up the trail
    assert.ok(inPaddy || b.at[1] < -100, `a firefly bed at ${b.at.join(', ')} is neither paddy nor brook`);
  }
});
