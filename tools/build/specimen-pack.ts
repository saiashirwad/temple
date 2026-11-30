import { gzipSync } from 'node:zlib';
import { crownOf } from '../../src/world/vegetation/trees.ts';
import { specimens, type Specimen } from '../../src/world/vegetation/specimens.ts';
import type { SpecimenMeshes } from '../../src/render/specimen-pack.ts';

/** The 90th percentile of vertices in the collision band around the base. */
function trunkRadius(model: ReturnType<Specimen['build']>) {
  const near: number[] = [];

  for (const mesh of model.meshes) {
    const p = mesh.positions;

    for (let i = 0; i < p.length; i += 3) {
      if (p[i + 1]! <= 0.4 || p[i + 1]! >= 1.3) continue;
      const radius = Math.hypot(p[i]!, p[i + 2]!);

      if (radius < 0.9) near.push(radius);
    }
  }

  near.sort((a, b) => a - b);

  return near.length > 8 ? near[Math.floor(near.length * 0.9)]! : 0;
}

/** A short descriptor table followed by aligned, contiguous mesh-pool input arrays. */
export function bakeSpecimens(level: number) {
  const data: Buffer[] = [];
  const index: SpecimenMeshes[] = [];

  for (const specimen of Object.values(specimens).flat()) {
    const model = specimen.build();

    const meshes = model.meshes.map(mesh => {
      for (const array of [mesh.positions, mesh.normals, mesh.uvs, mesh.extra!.pat!, mesh.extra!.col!, mesh.indices]) {
        data.push(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
      }

      return { vertices: mesh.positions.length / 3, indices: mesh.indices.length, material: mesh.material };
    });

    index.push({ id: specimen.id, ...crownOf(model), trunk: specimen.id.startsWith('tree/') ? trunkRadius(model) : 0, meshes });
  }

  const json = Buffer.from(JSON.stringify(index));
  const header = Buffer.alloc(4 + Math.ceil(json.length / 4) * 4);
  header.writeUInt32LE(json.length);
  json.copy(header, 4);

  return gzipSync(Buffer.concat([header, ...data]), { level });
}
