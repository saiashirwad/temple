import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { buildTown } from '../src/world/town/build.ts';
import { decodeTown } from '../src/world/town/load.ts';
import { bakeTown } from '../tools/build/town-pack.ts';
import { collisionLand } from '../tools/build/collision-land.ts';
import { PROP_WORDS } from '../src/world/town/props.ts';

test('baked town meshes, terrain triangles and render placement IDs match the builders', () => {
  const original = buildTown();
  const buffer = Uint8Array.from(gunzipSync(bakeTown(original, 1))).buffer;
  const town = decodeTown(buffer);
  assert.deepEqual(town.buildings, original.buildings);
  assert.deepEqual(town.flames, original.flames);
  assert.deepEqual(town.land, collisionLand());
  assert.deepEqual(town.feet, original.feet);
  assert.equal(town.placed.rows.length, original.placed.length * PROP_WORDS);

  for (const group of town.placed.groups) {
    for (const id of group.ids) {
      const p = original.placed[id];
      assert.equal(p.name, group.name);
      const values = [...p.at, ...p.scale, Math.sin(p.yaw / 2), Math.cos(p.yaw / 2), ...(p.color ?? [-1, -1, -1])];
      assert.deepEqual(town.placed.rows.subarray(id * PROP_WORDS, (id + 1) * PROP_WORDS), Float32Array.from(values));
    }
  }

  assert.throws(() => decodeTown(buffer.slice(0, -1)));
});
