import { gzipSync } from 'node:zlib';
import { specimens } from '../../src/world/vegetation/specimens.ts';
import type { SpecimenMeshes } from '../../src/render/specimen-pack.ts';

/** A short descriptor table followed by aligned, contiguous mesh-pool input arrays. */
export function bakeSpecimens(level: number) {
  const data: Buffer[] = [];
  const index: SpecimenMeshes[] = [];

  for (const specimen of Object.values(specimens).flat()) {
    const meshes = specimen.build().meshes.map(mesh => {
      for (const array of [mesh.positions, mesh.normals, mesh.uvs, mesh.extra!.pat!, mesh.extra!.col!, mesh.indices]) {
        data.push(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
      }

      return { vertices: mesh.positions.length / 3, indices: mesh.indices.length, material: mesh.material };
    });

    index.push({ id: specimen.id, meshes });
  }

  const json = Buffer.from(JSON.stringify(index));
  const header = Buffer.alloc(4 + Math.ceil(json.length / 4) * 4);
  header.writeUInt32LE(json.length);
  json.copy(header, 4);

  return gzipSync(Buffer.concat([header, ...data]), { level });
}
