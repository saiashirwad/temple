import { writeFileSync } from 'node:fs';
import { Builder, hex, P, type Mat, type V3 } from '../../src/render/geo.ts';
import { M } from '../../src/content/world.ts';

// A split block with a broken corner, broad weathered bevels and a pitched crown.
// All placements share these two unit meshes.
function kerbStone(moss: boolean) {
  const b = new Builder(true);
  const cap: Mat = { color: hex(moss ? 0x66633d : 0x986849), roughness: 0.88, pattern: P.LATERITE };
  const rim = [[-0.45, -0.49], [0.25, -0.5], [0.5, -0.32], [0.46, 0.4], [0.24, 0.5], [-0.49, 0.43]];
  const top: V3[] = rim.map(([x, z]) => [x * 0.82, 0.78 + z * 0.15 + x * 0.12, z * 0.88]);

  for (let i = 0; i < rim.length; i++) {
    const j = (i + 1) % rim.length;
    const [x, z] = rim[i], [nx, nz] = rim[j];
    b.quad(M.laterite, [x, 0, z], [nx, 0, nz], top[j], top[i], [nz - z, 0.15, x - nx]);
    b.tri(cap, top[i], top[j], [0.04, 1, -0.09], [0, 1, 0]);
  }

  return b.model();
}

const clean = kerbStone(false).meshes[0]!;
const moss = kerbStone(true).meshes[0]!;
const values = (v: Float32Array | Uint32Array) => JSON.stringify(Array.from(v, n => +n.toFixed(6)));

const source = `// Baked by tools/trail/kerbs.ts.
import type { Builder } from '../render/geo.ts';
const positions = new Float32Array(${values(clean.positions)});
const normals = new Float32Array(${values(clean.normals)});
const uvs = new Float32Array(${values(clean.uvs)});
const indices = new Uint32Array(${values(clean.indices)});
const pat = new Float32Array(${values(clean.extra!.pat!)});
export const kerbModels: ReturnType<Builder['model']>[] = [
  new Float32Array(${values(clean.extra!.col!)}),
  new Float32Array(${values(moss.extra!.col!)}),
].map(col => ({
  meshes: [{ positions, normals, uvs, indices, extra: { pat, col }, material: ${JSON.stringify(clean.material)} }],
  images: [],
}));
`;

writeFileSync(new URL('../../src/generated/kerbs.gen.ts', import.meta.url), source);
