// Compare every indexed triangle with the original cell-by-cell vertex order.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groundIndices } from '../src/render/ground.ts';
import { GROUND_GRID } from '../src/world/ground-grid.ts';
import { PATCH } from '../src/world/trail/river.ts';

const corners = [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]] as const;

for (const [cols, rows] of [
  [GROUND_GRID.desktop, GROUND_GRID.desktop],
  [GROUND_GRID.phone, GROUND_GRID.phone],
  [PATCH.length * 2 / PATCH.step, PATCH.half * 2 / PATCH.step],
] as const) {
  test(`ground ${cols} by ${rows} keeps each triangle's winding and diagonal`, () => {
    const indices = groundIndices(cols, rows);
    assert.equal(indices.length, cols * rows * 6);

    for (let i = 0; i < indices.length; i++) {
      const cell = Math.floor(i / 6);
      const [x, z] = corners[i % 6]!;
      const row = Math.floor(cell / cols) + z;
      const col = cell % cols + x;
      assert.equal(indices[i], row * (cols + 1) + col);
    }
  });
}
