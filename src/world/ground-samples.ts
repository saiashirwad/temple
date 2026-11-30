import { groundCoordinate } from './ground-grid.ts';
import { PATCH, riverLocal, riverPoint } from './trail/river.ts';

export function groundSamples(n: number, heightAt: (x: number, z: number) => number) {
  const cols = 2 * PATCH.length / PATCH.step, rows = 2 * PATCH.half / PATCH.step;
  const count = (n + 1) ** 2 + (cols + 1) * (rows + 1);
  const words = new Uint32Array(count);
  let i = 0;

  function sample(x: number, z: number, beneath: boolean) {
    const e = 0.35;
    const nx = heightAt(x - e, z) - heightAt(x + e, z);
    const nz = heightAt(x, z - e) - heightAt(x, z + e);
    const length = Math.hypot(nx, 2 * e, nz);
    const h = Math.round((heightAt(x, z) - (beneath ? 40 : 0)) * 256) + 32768;
    words[i] = (h & 65535) | ((Math.round(127 * nx / length) + 128) << 16) | ((Math.round(127 * nz / length) + 128) << 24);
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

  return words;
}
