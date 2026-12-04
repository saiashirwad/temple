// People at home at 7 PM: in lit rooms only, on the floor they are in, out of the doorways
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { homePlans, roomFor } from '../src/content/npc-homes.ts';
import { buildVillage } from '../src/world/town/village/index.ts';
import { PLOTS } from '../src/world/town/town.ts';
import { heightAt } from '../src/world/terrain.ts';

const village = buildVillage();
const evening = { rooms: village.rooms, doorLamps: village.doorLamps, floors: village.worshipFloors };
const plans = homePlans(evening, village.seats, []);
const stays = plans.flatMap((p) => (p.kind === 'stay' ? [p] : []));

/** A world point in a plot's own frame (plotPoint backwards). */
const local = (plot: number, x: number, z: number): [number, number] => {
  const p = PLOTS[plot]!;
  const c = Math.cos(p.yaw);
  const s = Math.sin(p.yaw);
  const dx = x - p.x;
  const dz = z - p.z;

  return [dx * c - dz * s, dx * s + dz * c];
};

const roomOf = (x: number, z: number) =>
  village.rooms.find((q) => {
    const [lx, lz] = local(q.plot, x, z);

    return lx > q.x0 && lx < q.x1 && lz > q.z0 && lz < q.z1 && Math.abs(q.floor - heightAt(x, z)) < 4;
  });

test('twenty to thirty-five people indoors', () => {
  assert.ok(stays.length >= 20 && stays.length <= 35, `${stays.length} people`);
});

test('everyone in a house is in a lit room, on its floor, clear of its doorways', () => {
  const inHouses = stays.filter((p) => !village.doorLamps.some((l) => Math.hypot(l.at[0] - p.at[0], l.at[2] - p.at[1]) < 1));
  let housed = 0;

  for (const p of inHouses) {
    const q = roomOf(p.at[0], p.at[1]);

    // The church and the mosque are not houses
    if (!q) continue;
    housed++;
    assert.ok(q.lit, `${p.who} in a dark ${q.kind}`);
    const y = heightAt(p.at[0], p.at[1]) + (p.lift ?? 0);
    assert.ok(Math.abs(y - q.floor) < 0.12, `${p.who} ${(y - q.floor).toFixed(2)} m off the ${q.kind} floor`);
    const [lx, lz] = local(q.plot, p.at[0], p.at[1]);
    assert.ok(!q.doorways.some((d) => lx > d.x0 - 0.1 && lx < d.x1 + 0.1 && lz > d.z0 - 0.1 && lz < d.z1 + 0.1), `${p.who} in a doorway of the ${q.kind}`);

    // The cook stands at her stove: clear of the walls and everything else
    const stove = q.things.find((t) => ['aduppu', 'gasSlab', 'threeStoneHearth'].includes(t.name) && Math.hypot(t.at[0] - lx, t.at[2] - lz) < 1);

    if (!p.clip.startsWith('sit_')) assert.ok(roomFor(q, lx, lz, 0.2, stove), `${p.who} against the wall or furniture of the ${q.kind}`);
  }

  assert.ok(housed >= 15, `${housed} in houses`);
});

test('the women at the door lamps keep the doorway clear', () => {
  for (const l of village.doorLamps) {
    const p = stays.find((s) => Math.hypot(l.at[0] - s.at[0], l.at[2] - s.at[1]) < 1);

    if (!p) continue;
    // A door is at most 1.3 m wide: 0.65 to its jamb, and her 0.3 m beyond
    assert.ok(Math.hypot(p.at[0] - l.door[0], p.at[1] - l.door[1]) > 0.95, `${p.who} in the doorway`);
  }
});

test('no look is cast indoors more than three times', () => {
  const times = new Map<string, number>();

  for (const p of stays) times.set(p.who, (times.get(p.who) ?? 0) + 1);
  assert.ok([...times.values()].every((n) => n <= 3), JSON.stringify([...times]));
});
