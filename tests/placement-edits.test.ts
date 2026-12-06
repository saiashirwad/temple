import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyMove, applyPlacementEdits, moveViewpoint, placementEdits, viewpointPosition } from '../src/map/edits.ts';
import { moved } from '../src/content/placement-moves.ts';

const source = readFileSync(new URL('../src/content/viewpoints.ts', import.meta.url), 'utf8');

test('a viewpoint move rewrites only that viewpoint\'s x and z, and refuses a stale save', () => {
  const next = moveViewpoint(source, 'church', [88, 42], [103.456, 34.5]);
  const [before, after] = [source.split('\n'), next.split('\n')];
  const changed = after.flatMap((line, i) => line === before[i] ? [] : [line]);
  assert.deepEqual(changed, ["  church: { shot: 'town-church', name: 'the church from the road', at: [103.46, 34.5, 0, -0.1, 1.62] },"]);
  // Keys that are quoted, digits, one letter, and a key that is a prefix of another all find their own line
  assert.deepEqual(viewpointPosition(source, '1'), [122.8, -128.1]);
  assert.deepEqual(viewpointPosition(source, 'tree-roots'), [-160.3939, -105.81]);
  assert.deepEqual(viewpointPosition(source, 'tea'), [7, 32.55]);
  assert.throws(() => moveViewpoint(source, 'church', [90, 42], [1, 1]), /changed on disk/);
  // A position computed from another module is not a literal: the map must not guess
  assert.equal(viewpointPosition(source, '8'), null);
  assert.throws(() => moveViewpoint(source, '8', [0, 0], [1, 1]), /no literal/);
  assert.throws(() => moveViewpoint(source, 'nowhere', [0, 0], [1, 1]), /no literal/);
});

test('a building move keeps where the layout rules put it, and a reset forgets the move', () => {
  const first = applyMove({}, { kind: 'move', id: 'house:3', from: [10, 20], to: [12.345, 21] });
  assert.deepEqual(first, { 'house:3': { x: 12.35, z: 21, from: [10, 20] } });
  const second = applyMove(first, { kind: 'move', id: 'house:3', from: [12.35, 21], to: [30, 40] });
  assert.deepEqual(second['house:3'], { x: 30, z: 40, from: [10, 20] });
  assert.throws(() => applyMove(first, { kind: 'move', id: 'house:3', from: [0, 0], to: [1, 1] }), /changed on disk/);
  assert.deepEqual(applyMove(second, { kind: 'reset', id: 'house:3' }), {});

  const both = applyPlacementEdits({ viewpoints: source, moves: {} }, [
    { kind: 'viewpoint', key: 'tea', from: [7, 32.55], to: [8, 33] }, { kind: 'move', id: 'church', from: [88, 1], to: [90, 2] },
  ]);

  assert.deepEqual(viewpointPosition(both.viewpoints, 'tea'), [8, 33]);
  assert.deepEqual(both.moves.church, { x: 90, z: 2, from: [88, 1] });
  assert.throws(() => placementEdits.parse([{ kind: 'move', id: '../etc', from: [0, 0], to: [1, 1] }]));
});

test('the layout applies a saved move to one position and leaves the rest alone', () => {
  const at = { x: 88, z: -24, yaw: 0, hx: 14, hz: 20 };
  assert.deepEqual(moved({ church: { x: 100, z: -10, from: [88, -24] } }, 'church', at), { ...at, x: 100, z: -10 });
  assert.equal(moved({ church: { x: 100, z: -10, from: [88, -24] } }, 'mosque', at), at);
});
