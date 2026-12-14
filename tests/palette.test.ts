// Search must reach named-only destinations and encounters whose keys double as debug chords.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPOTS, spotAt } from '../src/content/viewpoints.ts';
import { TIMES } from '../src/content/time.ts';
import { searchPalette } from '../src/game/palette.ts';
import { RUNS } from '../src/game/presets.ts';

test('each distinct shot is offered once and resolves to its authored viewpoint', () => {
  const places = searchPalette('', 'Places');
  const shots = new Set(Object.values(SPOTS).map(spot => spot.shot));
  assert.equal(places.length, shots.size);
  assert.deepEqual(new Set(places.map(place => place.id)), shots);

  for (const place of places) {
    assert.ok(place.group === 'Places');
    assert.equal(spotAt(place.key)?.shot, place.id);
  }
});

test('encounters can be found by ID, including the bus rather than the benchmark', () => {
  for (const [key, run] of Object.entries(RUNS)) {
    const first = searchPalette(run.id)[0];
    assert.ok(first.group === 'Encounters');
    assert.equal(first.key, key);
  }
});

test('search combines words, respects filters and puts an exact match before a substring', () => {
  assert.equal(searchPalette(' GATE  School ')[0].id, 'town-school-yard');
  assert.equal(searchPalette('bridge')[0].id, 'bridge');
  assert.deepEqual(searchPalette('bridge', 'Time'), []);
  assert.deepEqual(searchPalette('', 'Time').map(item => item.name), TIMES);

  for (const time of TIMES) assert.equal(searchPalette(time)[0].group, 'Time');
});
