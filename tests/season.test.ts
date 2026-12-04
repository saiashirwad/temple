// The season on the houses (village.ts, SEASON in src/content/interiors.ts): Thrikarthika's clay
// lamps keep to three lights a house, the Advent stars are on Christian verandas, and the cooker
// steam leaves by a kitchen window, outward.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildVillage } from '../src/world/town/village/index.ts';
import { PLOTS } from '../src/world/town/town.ts';
import { SEASON } from '../src/content/interiors.ts';

const village = buildVillage();
const nearest = (x: number, z: number) => PLOTS.reduce((best, p, i) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(PLOTS[best]!.x - x, PLOTS[best]!.z - z) ? i : best), 0);
const same = (a: readonly number[], b: readonly number[]) => a.every((v, i) => Math.abs(v - b[i]!) < 1e-6);

test('Karthika lamps: a few Hindu houses, at most three lights each', () => {
  const L = SEASON.karthika.light;
  const per = new Map<number, number>();

  for (const l of village.lamps) {
    if (l.kind !== 'oil' || l.intensity !== L.intensity || l.range !== L.range || !same(l.color, L.color)) continue;
    const i = nearest(l.position[0], l.position[2]);
    per.set(i, (per.get(i) ?? 0) + 1);
  }

  assert.ok(per.size >= 2 && per.size <= 6, `${per.size} houses lit for Karthika`);

  for (const [i, n] of per) {
    assert.ok(n <= 3, `house ${i} has ${n} Karthika lights`);
    assert.equal(PLOTS[i]!.faith, 'hindu');
  }
});

test('Advent stars: Christian houses only, one soft light each', () => {
  const L = SEASON.christmasStar.light;
  const stars = village.lamps.filter((l) => l.kind === 'bulb' && l.intensity === L.intensity && l.range === L.range);
  assert.ok(stars.length >= 2 && stars.length <= 8, `${stars.length} stars`);

  for (const l of stars) {
    const p = PLOTS[nearest(l.position[0], l.position[2])]!;
    assert.equal(p.faith, 'christian');
  }
});

test('cooker steam leaves by a kitchen window, outward, from a lit house', () => {
  assert.ok(village.steam.length >= 3 && village.steam.length <= 12, `${village.steam.length} vents`);

  for (const s of village.steam) {
    assert.ok(Math.abs(Math.hypot(s.out[0], s.out[1]) - 1) < 1e-6, 'out is a unit way');
    const p = PLOTS[nearest(s.at[0], s.at[2])]!;
    assert.ok(p.lit, 'a dark house cooks nothing');
    // Just outside the wall: a step further out is further from the house's middle
    const d0 = Math.hypot(s.at[0] - p.x, s.at[2] - p.z);
    const d1 = Math.hypot(s.at[0] + s.out[0] * 0.5 - p.x, s.at[2] + s.out[1] * 0.5 - p.z);
    assert.ok(d1 > d0, 'steam blows out of the house, not into it');
  }
});
