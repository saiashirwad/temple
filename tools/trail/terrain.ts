// A four-byte grid vertex: 16-bit height in 1/256 m, then signed normal x and z.
import { gzipSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { heightAt } from '../../src/world/terrain.ts';
import { GROUND_GRID, groundCoordinate } from '../../src/world/ground-grid.ts';
import { PATCH, riverLocal, riverPoint } from '../../src/world/trail/river.ts';

for (const [tier, n] of Object.entries(GROUND_GRID)) {
  const cols = 2 * PATCH.length / PATCH.step, rows = 2 * PATCH.half / PATCH.step;
  const count = (n + 1) ** 2 + (cols + 1) * (rows + 1);
  const bytes = new Uint8Array(count * 4);
  let i = 0;

  function sample(x: number, z: number, beneath: boolean) {
    const e = 0.35;
    const nx = heightAt(x - e, z) - heightAt(x + e, z);
    const nz = heightAt(x, z - e) - heightAt(x, z + e);
    const length = Math.hypot(nx, 2 * e, nz);
    const h = Math.round((heightAt(x, z) - (beneath ? 40 : 0)) * 256) + 32768;
    bytes[i] = h;
    bytes[count + i] = h >>> 8;
    bytes[2 * count + i] = Math.round(127 * nx / length) + 128;
    bytes[3 * count + i] = Math.round(127 * nz / length) + 128;
    i++;
  }

  for (let row = 0; row <= n; row++) {
    for (let col = 0; col <= n; col++) {
      const x = groundCoordinate(col / n), z = groundCoordinate(row / n);
      const { s, v } = riverLocal(x, z);
      sample(x, z, Math.abs(s) < PATCH.length - 3 && Math.abs(v) < PATCH.half - 5);
    }
  }

  for (let row = 0; row <= rows; row++) {
    for (let col = 0; col <= cols; col++) {
      const [x, z] = riverPoint(-PATCH.length + col * PATCH.step, -PATCH.half + row * PATCH.step);
      sample(x, z, false);
    }
  }

  // Neighbouring samples change slowly. Delta each byte plane before gzip.
  for (let k = bytes.length - 1; k > 0; k--) bytes[k] -= bytes[k - 1];
  const path = new URL('../../src/generated/ground-' + tier + '.bin', import.meta.url);
  writeFileSync(path, gzipSync(bytes, { level: 9 }));
}
