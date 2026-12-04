import assert from 'node:assert/strict';
import { test } from 'node:test';
import { specimens } from '../src/world/vegetation/specimens.ts';
import { crownOf } from '../src/world/vegetation/town-trees.ts';
import { specimenWind } from '../tools/build/specimen-wind.ts';

test('coconut wood stays rooted while fronds carry branch phase and tip flexibility', () => {
  const palm = specimens.palms[0];
  const model = palm.build();
  const { crown, reach } = crownOf(model);
  const phases = new Set<number>();
  let maxBranch = 0, maxEdge = 0, stemSamples = 0;

  for (const mesh of model.meshes) {
    const packed = specimenWind(palm.id, mesh, crown, reach, 0.2);

    for (let i = 0; i < packed.length; i += 2) {
      const stem = Math.floor(packed[i]! / 32);
      const branch = Math.floor(packed[i+1]! / 32);
      const flutter = packed[i+1]! % 32;

      if (mesh.positions[i/2*3+1]! < 0) assert.equal(stem, 0);

      if (mesh.extra!.pat![i/2]! < 0) {
        assert.ok(stem <= 11);
        assert.equal(branch, 0);
        assert.equal(flutter, 0);
        stemSamples++;
      }

      if (branch > 32) phases.add(packed[i]! % 32);
      maxBranch = Math.max(maxBranch, branch);
      maxEdge = Math.max(maxEdge, flutter);
    }
  }

  assert.ok(stemSamples > 100);
  assert.ok(phases.size >= 4);
  assert.ok(maxBranch > 50);
  assert.ok(maxEdge > 10);
});
