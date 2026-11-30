import { heightAt } from '../../src/world/terrain.ts';
import { trailPatches } from '../../src/world/trail/trail.ts';

export function collisionLand() {
  const extent = 165, spacing = 1.5;

  const landMesh = (x0: number, z0: number, size: number) => {
    const n = Math.floor(size / spacing) + 1;
    const positions = new Float32Array(n * n * 3);

    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const x = x0 + i * spacing;
        const z = z0 + j * spacing;
        const k = (j * n + i) * 3;
        positions[k] = x;
        positions[k + 1] = heightAt(x, z);
        positions[k + 2] = z;
      }

    const indices = new Uint32Array((n - 1) * (n - 1) * 6);
    let t = 0;

    for (let j = 0; j < n - 1; j++)
      for (let i = 0; i < n - 1; i++) {
        const a = j * n + i;
        const b = a + 1;
        const c = a + n;
        const d = c + 1;
        indices[t++] = a;
        indices[t++] = c;
        indices[t++] = b;
        indices[t++] = b;
        indices[t++] = c;
        indices[t++] = d;
      }

    return { positions, indices };
  };

  return [landMesh(-extent, -extent, extent * 2), ...trailPatches(extent).map(([x, z, size]) => landMesh(x, z, size))];
}
