// The daylight mix must never schedule the nocturnal chorus, even in deep forest.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { birdCall } from '../src/audio/birds.ts';
import { soundscape } from '../src/content/soundscape.ts';
import type { TimeOfDay } from '../src/content/time.ts';

function calls(period: TimeOfDay) {
  const heard = new Set<string>();

  for (const forest of [true, false]) {
    for (let i = 0; i < 100; i++) heard.add(birdCall(period, forest, i / 100));
  }

  return heard;
}

test('dawn and day have birds but no night calls, frogs or insect beds', () => {
  for (const period of ['Dawn', 'Day'] as const) {
    const heard = calls(period);
    assert.equal(soundscape[period].insects, 0);
    assert.equal(soundscape[period].frogs, 0);
    assert.ok(heard.has('cuckoo'));

    for (const call of ['nightjar', 'owl', 'scops']) assert.ok(!heard.has(call));
  }

  assert.ok(calls('Dawn').has('thrush'));
  assert.ok(!calls('Day').has('thrush'));
});

test('insects return at dusk and the night birds take over after dark', () => {
  assert.ok(0 < soundscape.Dusk.insects && soundscape.Dusk.insects < soundscape.Night.insects);
  assert.ok(calls('Dusk').has('warble'));
  assert.ok(calls('Night').has('nightjar'));
  assert.ok(!calls('Night').has('warble'));
});
