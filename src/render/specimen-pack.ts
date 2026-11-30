import type { Specimen } from '../world/vegetation/specimens.ts';

type Geometry = ReturnType<Specimen['build']>;

export interface SpecimenMeshes {
  id: string;
  meshes: { vertices: number; indices: number; material: Geometry['meshes'][number]['material'] }[];
}

export async function loadSpecimenGeometry() {
  const link = document.querySelector<HTMLLinkElement>('#world-specimens');

  if (!link) throw new Error('Missing baked specimens');
  const response = await fetch(link.href);

  if (!response.ok || !response.body) throw new Error('Could not load baked specimens');
  const buffer = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const length = new DataView(buffer).getUint32(0, true);
  const index: SpecimenMeshes[] = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length)));
  let offset = 4 + Math.ceil(length / 4) * 4;

  const floats = (count: number) => {
    const values = new Float32Array(buffer, offset, count);
    offset += count * 4;

    return values;
  };

  const models = new Map<string, Geometry>();

  for (const { id, meshes } of index) {
    models.set(id, { images: [], meshes: meshes.map(({ vertices, indices, material }) => {
      const positions = floats(vertices * 3), normals = floats(vertices * 3), uvs = floats(vertices * 2);
      const extra = { pat: floats(vertices), col: floats(vertices * 4) };
      const faces = new Uint32Array(buffer, offset, indices);
      offset += indices * 4;

      return { positions, normals, uvs, extra, indices: faces, material };
    }) });
  }

  if (offset !== buffer.byteLength) throw new Error('Invalid baked specimen geometry');

  return models;
}
