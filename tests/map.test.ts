import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { viewpointPosition } from '../src/map/edits.ts';
import { collectFeatures, jumpHref, jumpToPoint, planIds, type Feature } from '../src/map/features.ts';
import { createMap, toScreen, toWorld, update, type MapModel } from '../src/map/model.ts';
import { selectionId, toggled, union, idsIn, type Selection } from '../src/map/ids.ts';
import { copyText, describe, inBox, resolve } from '../src/map/selection.ts';
import type { Plantings } from '../src/map/trees.ts';
import type { Plan, Who } from '../src/content/npc-plans.ts';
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
  if (f.geometry.kind === 'line' || f.geometry.kind === 'polygon') throw new Error(f.id + ' has no single anchor');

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

const noPlants: Plantings = { count: 0, x: new Float32Array(0), z: new Float32Array(0), r: new Float32Array(0), group: new Uint8Array(0), species: new Uint16Array(0), catalog: [], row: new Uint32Array(0) };
const byId = new Map(features.map(f => [f.id, f]));

/** A pointer press at the screen point of `id` itself, on a map centred on it. */
function pressOn(m: MapModel, id: string, shift = false) {
  const at = anchor(feature(id));
  const centred = update(m, { kind: 'focus', at, mpp: 0.25 });
  const [sx, sy] = toScreen(centred, at[0], at[1]);

  return { centred, sx, sy, down: update(centred, { kind: 'down', sx, sy, hit: pickFeature(features, centred, at), shift }) };
}

const tap = (m: MapModel, sx: number, sy: number) => update(update(m, { kind: 'move', sx: sx + 1, sy }), { kind: 'up' });

test('panning keeps the grabbed ground under the pointer and zooming keeps the point under it', () => {
  let m = createMap({ w: 800, h: 600 });
  const grabbed = toWorld(m, 300, 200);
  m = update(update(update(m, { kind: 'down', sx: 300, sy: 200, hit: null, shift: false }), { kind: 'move', sx: 380, sy: 150 }), { kind: 'up' });
  assert.deepEqual(toWorld(m, 380, 150).map(Math.round), grabbed.map(Math.round));
  assert.deepEqual(m.selected, []);
  const before = toWorld(m, 123, 456);
  m = update(m, { kind: 'wheel', sx: 123, sy: 456, deltaY: -300 });
  assert.ok(m.view.mpp < 0.85);
  assert.deepEqual(toWorld(m, 123, 456).map(n => Math.round(n * 1e6) / 1e6), before.map(n => Math.round(n * 1e6) / 1e6));
  assert.deepEqual(toScreen(m, ...toWorld(m, 10, 20)).map(Math.round), [10, 20]);
});

test('a click selects one thing, shift-click adds and removes, a click on bare ground selects the ground', () => {
  const church = 'viewpoint:church', tea = 'viewpoint:tea';
  const first = pressOn(createMap({ w: 1000, h: 800 }), church);
  const one = tap(first.down, first.sx, first.sy);
  assert.deepEqual(one.selected, [{ kind: 'feature', id: church }]);
  // Shift-click on a second feature adds it; shift-click on it again takes it out
  assert.deepEqual(toggled(one.selected, { kind: 'feature', id: tea }).map(selectionId), [church, tea]);
  assert.deepEqual(toggled(toggled(one.selected, { kind: 'feature', id: tea }), { kind: 'feature', id: tea }).map(selectionId), [church]);
  const bare = update(createMap({ w: 1000, h: 800 }), { kind: 'down', sx: 3, sy: 3, hit: null, shift: false });
  assert.equal(update(bare, { kind: 'up' }).selected[0]?.kind, 'ground');
});

test('a drag box selects what is in it, and a shift-drag box adds to what is selected', () => {
  const m = update(createMap({ w: 1000, h: 800 }), { kind: 'focus', at: [20, 10], mpp: 0.5 });
  const shows = () => true;
  const placed = (f: Feature) => anchor(f);
  const [x0, z0] = toScreen(m, -60, -40), [x1, z1] = toScreen(m, 40, 50);
  const dragged = update(update(update(m, { kind: 'tool', tool: 'box' }), { kind: 'down', sx: x0, sy: z0, hit: null, shift: false }), { kind: 'move', sx: x1, sy: z1 });
  const g = dragged.gesture;
  assert.equal(g?.kind, 'box');
  const box: [number, number, number, number] = [-60, -40, 40, 50];
  const found = inBox(box, features, noPlants, shows, placed);
  assert.ok(found.some(s => s.kind === 'feature' && s.id === 'building:temple'));
  assert.ok(!found.some(s => s.kind === 'feature' && s.id === 'building:church'));
  const done = update(dragged, { kind: 'up', inBox: found });
  assert.deepEqual(done.selected.map(selectionId), found.map(selectionId));
  assert.equal(done.gesture, null);
  // Shift adds to the selection instead of replacing it
  const extra: Selection = { kind: 'feature', id: 'building:church' };
  const kept = update(update(update({ ...m, selected: [extra] }, { kind: 'down', sx: x0, sy: z0, hit: null, shift: true }), { kind: 'move', sx: x1, sy: z1 }), { kind: 'up', inBox: found });
  assert.deepEqual(kept.selected.map(selectionId), union([extra], found).map(selectionId));
  assert.equal(kept.selected[0], extra);
});

test('dragging moves a movable thing only in edit mode, and a tap never moves it', () => {
  const id = 'viewpoint:church';
  const idle = pressOn(createMap({ w: 1000, h: 800 }), id);
  // Not editing: a drag from the same press only pans
  const panned = update(idle.down, { kind: 'move', sx: idle.sx + 60, sy: idle.sy });
  assert.deepEqual(panned.moves, {});
  assert.notDeepEqual(panned.view, idle.centred.view);
  // Editing: the same drag carries it
  const editing = pressOn(update(createMap({ w: 1000, h: 800 }), { kind: 'edit', on: true }), id);
  const [x, z] = anchor(feature(id));
  const tapped = tap(editing.down, editing.sx, editing.sy);
  assert.deepEqual(tapped.moves, {});
  assert.deepEqual(tapped.selected, [{ kind: 'feature', id }]);
  const dragged = update(update(update(editing.down, { kind: 'move', sx: editing.sx + 40, sy: editing.sy + 20 }), { kind: 'move', sx: editing.sx + 80, sy: editing.sy - 40 }), { kind: 'up' });
  assert.deepEqual(dragged.moves[id]!.map(n => Math.round(n * 100) / 100), [x + 20, z - 10]);
  assert.deepEqual(dragged.view, editing.centred.view);
  assert.deepEqual(update(dragged, { kind: 'edit', on: false }).moves, {});
  // The herd's glade cannot be moved even while editing: pressing it pans
  const glade = pressOn(update(createMap({ w: 1000, h: 800 }), { kind: 'edit', on: true }), 'herd:glade');
  assert.deepEqual(update(glade.down, { kind: 'move', sx: glade.sx + 30, sy: glade.sy }).moves, {});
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

test('every id is unique and resolves to exactly the thing it names', () => {
  assert.equal(new Set(features.map(f => f.id)).size, features.length);

  for (const f of features) {
    assert.deepEqual(resolve(f.id, byId, noPlants), { kind: 'feature', id: f.id });
    assert.equal(describe({ kind: 'feature', id: f.id }, byId, noPlants).id, f.id);
    assert.ok(f.find.length > 0 && f.source.length > 0, f.id);
  }

  // What each id says it is in the code is there
  assert.ok(Object.hasOwn(SPOTS, 'church') && feature('viewpoint:church').find === 'SPOTS["church"]');
  assert.equal(feature('building:house:3').find, 'PLOTS[3] in src/world/town/town.ts');
  assert.ok(feature(`building:house:${PLOTS.length - 1}`));
  assert.equal(byId.get(`building:house:${PLOTS.length}`), undefined);
  // The three other kinds of thing round-trip through their ids
  const spots: Selection[] = [{ kind: 'ground', at: [12.5, -40.2] }, { kind: 'region', box: [-60, -40, 40, 50] }];

  for (const s of spots) assert.deepEqual(resolve(selectionId(s), byId, noPlants), s);
  assert.equal(selectionId({ kind: 'planting', index: 7 }), 'planting:7');
  assert.equal(resolve('planting:7', byId, noPlants), null);
  assert.equal(resolve('viewpoint:nowhere', byId, noPlants), null);
  assert.equal(resolve('nonsense', byId, noPlants), null);
});

test('a person keeps their id when other people\'s plans are reordered', () => {
  const walk = (who: Who): Plan => ({ kind: 'walk', who, route: [[0, 0], [1, 1]], speed: 1 });
  const stay = (who: Who): Plan => ({ kind: 'stay', who, at: [0, 0], yaw: 0, clip: 'idle_neutral_01' });
  const before = planIds([walk('tea_m01'), stay('tea_m17'), stay('tea_m01'), walk('tea_m17')]);
  const after = planIds([stay('tea_m17'), walk('tea_m17'), walk('tea_m01'), stay('tea_m01')]);
  const idOf = (ids: typeof before, who: string, kind: string) => ids.find(i => i.plan.who === who && i.plan.kind === kind)!.id;
  assert.equal(idOf(before, 'tea_m01', 'walk'), 'npc:tea_m01:0');
  assert.equal(idOf(before, 'tea_m01', 'stay'), 'npc:tea_m01:1');
  // Two people's plans swapped places, and each person's own order is what counts
  assert.equal(idOf(after, 'tea_m17', 'stay'), 'npc:tea_m17:0');
  assert.equal(idOf(after, 'tea_m01', 'walk'), 'npc:tea_m01:0');
  assert.deepEqual(new Set(before.map(i => i.id)), new Set(after.map(i => i.id)));
});

test('the copy text leads each line with an id that can be read back out', () => {
  const picked: Selection[] = [{ kind: 'feature', id: 'viewpoint:church' }, { kind: 'feature', id: 'building:house:3' }, { kind: 'ground', at: [1.25, 2.5] }, { kind: 'region', box: [0, 0, 30, 30] }];
  const text = copyText(picked.map(s => describe(s, byId, noPlants)));
  assert.deepEqual(idsIn(text), ['viewpoint:church', 'building:house:3', 'point:1.3,2.5', 'region:0,0,30,30']);
  assert.match(text, /^Temple map selection, 4 items\./);
  assert.match(text, /- viewpoint:church \| viewpoint \| the church from the road \|/);
  // A header line with an id-like word in it must not be read as an id
  assert.deepEqual(idsIn('Temple map selection\n- a:1 | x\nnot - a:2 | x'), ['a:1']);
});
