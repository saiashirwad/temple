import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeWorldLayout } from '../tools/build/world-layout.ts';
import { decodeWorldLayout, type WorldLayout } from '../src/world/layout.ts';
import { specimens } from '../src/world/vegetation/specimens.ts';
import { placementTable } from '../src/world/vegetation/placement-table.ts';
import { tourDistance, type Planted } from '../src/world/vegetation/planting.ts';

test('a baked layout restores the authored ground, routes, specimen identities and placement order', () => {
  const tree: Planted = { at: [1, 2, 3], yaw: -1, scale: 0.75, stiff: 2, tint: [1, 0.75, 1.25], specimen: specimens.palms[2] };

  const world: WorldLayout = {
    placements: placementTable( { trees: [tree], plants: [{ ...tree, specimen: specimens.ferns[1] }],
      far: [{ at: tree.at, yaw: 3, scale: 1, tint: tree.tint, kind: 'rubber', canopyWidth: 1.5 }], walked: tourDistance }, [{ at: [4, 5, 6], scale: 1, yaw: 1, length: 'tall' }], () => 0.25),
    grassField: Uint8Array.of(24, 2, 148, 80),
    lineup: [], interests: [], lineupInterests: [],
    kerbs: Float32Array.of(1, 2, 3, 0, 0, 0, 1, 0.25, 0.125, 0.5, 1),
    land: { width: 2, height: 1, pixels: Uint8Array.of(255, 42, 8, 4, 0, 2, 15, 0) },
    plans: [{ kind: 'walk', who: 'dev_m11', route: [[2.125, 4], [8, 6]], speed: 1 }],
  };

  const packed = encodeWorldLayout(world);
  const buffer = Uint8Array.from(packed).buffer;
  const loaded = decodeWorldLayout(buffer);
  assert.deepEqual(loaded, world);
  const p = loaded.placements;
  assert.deepEqual([...p.trunks], [1, 0]);
  assert.deepEqual([...p.radii], [0.25, 0.2]);
  assert.deepEqual([...p.members], [3, 2, 0, 1]);
  assert.equal(p.rows[13], 1.5);
  assert.strictEqual(p.rows.buffer, buffer);
  assert.strictEqual(loaded.grassField.buffer, buffer);
  assert.throws(() => decodeWorldLayout(buffer.slice(0, -1)));
});
