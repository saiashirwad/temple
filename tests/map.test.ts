import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { viewpointPosition } from '../src/map/edits.ts';
import { collectFeatures, jumpHref, jumpToPoint, type Feature } from '../src/map/features.ts';
import { createMap, toScreen, toWorld, update, type MapModel } from '../src/map/model.ts';
import { pickFeature } from '../src/map/pick.ts';
import { resolveLaunch } from '../src/game/launch.ts';
import { SPOTS } from '../src/content/viewpoints.ts';
import { PLOTS } from '../src/world/town/town.ts';

const source = readFileSync(new URL('../src/content/viewpoints.ts', import.meta.url), 'utf8');
const features = collectFeatures([], source);

function feature(id: string): Feature {
  const found = features.find(f => f.id === id);

  if (!found) throw new Error('No feature ' + id);

  return found;
}

/** Where a feature's geometry is anchored; the tests only ask about features that have one. */
function anchor(f: Feature): [number, number] {
  if (f.geometry.kind === 'line') throw new Error(f.id + ' is a line');

  return f.geometry.at;
}

const pickId = (m: MapModel, at: [number, number]) => {
  const hit = pickFeature(features, m, at)?.selection;

  return hit?.kind === 'feature' ? hit.id : null;
};

test('every viewpoint is a feature, movable exactly when its position is a literal', () => {
  const views = features.filter(f => f.layer === 'viewpoints');
  assert.equal(views.length, Object.keys(SPOTS).length);
  assert.equal(new Set(features.map(f => f.id)).size, features.length);

  for (const [key, spot] of Object.entries(SPOTS)) {
    const f = feature('viewpoint:' + key);
    assert.deepEqual(anchor(f), [spot.at[0], spot.at[1]]);
    assert.equal(f.mover !== null, viewpointPosition(source, key) !== null, key);
  }

  assert.equal(feature('viewpoint:8').mover, null);
  assert.ok(feature('building:church').mover && feature('building:house:0').mover);
  assert.equal(feature('herd:glade').mover, null);
  assert.equal(features.filter(f => f.id.startsWith('building:house:')).length, PLOTS.length);
});

test('jumping opens the game at the feature, or at the new place once it has moved', () => {
  const saved = new URLSearchParams(jumpHref(feature('viewpoint:church'), [88, 42], false).slice(2));
  assert.equal(resolveLaunch(saved).camera, SPOTS.church.at);
  const [x, z] = [103, 34.5];
  const dragged = resolveLaunch(new URLSearchParams(jumpHref(feature('viewpoint:church'), [x, z], true).slice(2)));
  assert.deepEqual(dragged.camera, [x, z, 0, -0.1, 1.62]);
  assert.equal(resolveLaunch(new URLSearchParams(jumpHref(feature('encounter:herd-warning'), [0, 0], false).slice(2))).wildlife, 'herd');
  assert.deepEqual(resolveLaunch(new URLSearchParams(jumpToPoint([-12.5, 40.25]).slice(2))).camera, [-12.5, 40.25, 0, 0.05, 1.62]);
});

const press = (m: MapModel, sx: number, sy: number, id?: string) => {
  const f = id ? feature(id) : undefined;
  const hit = f ? pickFeature(features, m, toWorld(m, sx, sy)) : null;

  return update(m, { kind: 'down', sx, sy, hit });
};

test('panning keeps the grabbed ground under the pointer and zooming keeps the point under it', () => {
  let m = createMap({ w: 800, h: 600 });
  const grabbed = toWorld(m, 300, 200);
  m = update(update(update(m, { kind: 'down', sx: 300, sy: 200, hit: null }), { kind: 'move', sx: 380, sy: 150 }), { kind: 'up' });
  assert.deepEqual(toWorld(m, 380, 150).map(Math.round), grabbed.map(Math.round));
  const before = toWorld(m, 123, 456);
  m = update(m, { kind: 'wheel', sx: 123, sy: 456, deltaY: -300 });
  assert.ok(m.view.mpp < 0.85);
  assert.deepEqual(toWorld(m, 123, 456).map(n => Math.round(n * 1e6) / 1e6), before.map(n => Math.round(n * 1e6) / 1e6));
  assert.deepEqual(toScreen(m, ...toWorld(m, 10, 20)).map(Math.round), [10, 20]);
});

test('a press on a movable thing selects it, and only a drag moves it', () => {
  let m = createMap({ w: 1000, h: 800 });
  const church = feature('viewpoint:church');
  m = update(m, { kind: 'focus', at: anchor(church), mpp: 0.25 });
  const [cx, cy] = [500, 400];
  const tapped = update(update(press(m, cx, cy, church.id), { kind: 'move', sx: cx + 2, sy: cy + 1 }), { kind: 'up' });
  assert.deepEqual(tapped.selected, { kind: 'feature', id: church.id });
  assert.deepEqual(tapped.moves, {});
  const dragged = update(update(update(press(m, cx, cy, church.id), { kind: 'move', sx: cx + 40, sy: cy + 20 }), { kind: 'move', sx: cx + 80, sy: cy - 40 }), { kind: 'up' });
  const [x, z] = anchor(church);
  assert.deepEqual(dragged.moves[church.id]!.map(n => Math.round(n * 100) / 100), [x + 20, z - 10]);
  assert.deepEqual(dragged.view, tapped.view);
  assert.deepEqual(update(dragged, { kind: 'discard' }).moves, {});
  // Pressing the herd's glade, which the map cannot move, selects it and pans instead
  const glade = feature('herd:glade');
  const there = update(m, { kind: 'focus', at: anchor(glade), mpp: 0.25 });
  const panned = update(press(there, cx, cy, glade.id), { kind: 'move', sx: cx + 30, sy: cy });
  assert.deepEqual(panned.selected, { kind: 'feature', id: glade.id });
  assert.deepEqual(panned.moves, {});
  assert.notDeepEqual(panned.view, there.view);
});

test('a hidden layer cannot be picked, and small things win over the area they stand in', () => {
  let m = createMap({ w: 1000, h: 800 });
  const house = features.find(f => f.id.startsWith('building:house:'))!;
  const at = anchor(house);
  m = update(m, { kind: 'focus', at, mpp: 0.25 });
  assert.equal(pickId(m, at), house.id);
  assert.notEqual(pickId(update(m, { kind: 'toggle', layer: 'town' }), at), house.id);
  const tea = feature('viewpoint:tea');
  assert.equal(pickId(update(m, { kind: 'focus', at: anchor(tea), mpp: 0.25 }), anchor(tea)), tea.id);
});
