import { phone } from './quality.ts';
import type { images } from '@typegpu/kit';
import type { Specimen } from '../world/vegetation/specimens.ts';
import type { V3 } from './geo.ts';
import { windCharacter } from '../content/wind.ts';
import { speciesOrder } from '../world/vegetation/leaf-spray.ts';

export const PORTRAIT_SIZE = 96;
export const PORTRAIT_VIEWS = 5;
export const DESKTOP_PORTRAIT_SIZE = 256;
export const DESKTOP_PORTRAIT_VIEWS = 9;

type Geometry = ReturnType<Specimen['build']>;

export interface SpecimenMesh {
  id: string;
  file: string;
  vertices: number;
  indices: number;
  palette: number[][];
  trunk: number;
  crown: V3;
  reach: number;
  layer?: number;
  portrait: [number, number] | null;
}

export async function loadSpecimenGeometry() {
  const link = document.querySelector<HTMLLinkElement>(phone ? '#world-specimens' : '#world-specimens-desktop');

  if (!link) throw new Error('Missing baked specimens');
  const response = await fetch(link.href);

  if (!response.ok || !response.body) throw new Error('Could not load baked specimens');
  const buffer = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const length = new DataView(buffer).getUint32(0, true);
  const index: SpecimenMesh[] = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length)));
  let cursor = 4 + Math.ceil(length / 4) * 4;

  const block = (bytes: number) => {
    const start = cursor;
    cursor += Math.ceil(bytes / 4) * 4;

    return start;
  };

  function picture(width: number, height: number): images.DecodedImage {
    const bytes = width * height * 4;

    return { width, height, pixels: new Uint8Array(buffer, block(bytes), bytes) };
  }

  const sprays = Array.from({ length: 2 * speciesOrder.length }, () => picture(128, 128));
  const portraits: images.DecodedImage[] = [], crownRelief: images.DecodedImage[] = [];
  const models = new Map<string, Geometry>();
  const loading = new Map<string, Promise<Geometry>>();
  const entries = new Map(index.map(entry => [entry.id, entry]));
  const metrics = new Map<string, { trunk: number; crown: V3; reach: number; rate: number; layer: number; width: number; height: number }>();
  const material = { color: [1, 1, 1, 1], roughness: 0.85, metallic: 0, emission: [0, 0, 0], textures: {}, doubleSided: true } as const;

  const width = phone ? PORTRAIT_SIZE : DESKTOP_PORTRAIT_SIZE;
  const views = phone ? PORTRAIT_VIEWS : DESKTOP_PORTRAIT_VIEWS;

  for (const { id, trunk, crown, reach, portrait, layer = portraits.length } of index) {
    metrics.set(id, { trunk, crown, reach, rate: windCharacter(id).rate, layer, width: portrait?.[0] ?? 0, height: portrait?.[1] ?? 0 });

    if (portrait && layer === portraits.length) {
      portraits.push(picture(views * width, width));
      crownRelief.push(picture(views * width / 2, width / 2));
    }
  }

  if (cursor !== buffer.byteLength) throw new Error('Invalid baked specimen index');

  async function read({ vertices, indices, palette, file }: SpecimenMesh): Promise<Geometry> {
    const response = await fetch(new URL(file, link!.href));

    if (!response.ok || !response.body) throw new Error('Could not load specimen mesh ' + file);
    const buffer = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    let offset = 0;

    const block = (n: number) => {
      const start = offset;
      offset += Math.ceil(n / 4) * 4;

      return start;
    };

    const xyz = new Int16Array(buffer, block(vertices * 6), vertices * 3);
    const snorm = new Int8Array(buffer, block(vertices * 3), vertices * 3);
    const texcoords = new Int16Array(buffer, block(vertices * 4), vertices * 2);
    const positions = new Float32Array(xyz.length), normals = new Float32Array(snorm.length), uvs = new Float32Array(texcoords.length);

    for (let i = 0; i < xyz.length; i++) {
      positions[i] = xyz[i]! * 0.001;
      normals[i] = snorm[i]! / 127;
    }

    for (let i = 0; i < uvs.length; i++) uvs[i] = texcoords[i]! / 1024;
    const wind = new Uint16Array(buffer, block(vertices * 4), vertices * 2);
    const paints = palette.length <= 256 ? new Uint8Array(buffer, block(vertices), vertices) : new Uint32Array(buffer, block(vertices * 4), vertices);
    const pat = new Float32Array(vertices), col = new Float32Array(4 * vertices);

    for (let i = 0; i < vertices; i++) {
      const paint = palette[paints[i]!]!;
      pat[i] = paint[0]!; col[i*4] = paint[1]!; col[i*4+1] = paint[2]!; col[i*4+2] = paint[3]!; col[i*4+3] = 1;
    }

    const faces = new Uint32Array(buffer, block(indices * 4), indices);

    for (let i = 1; i < indices; i++) faces[i] += faces[i - 1]!;

    if (offset !== buffer.byteLength) throw new Error('Invalid baked mesh ' + file);

    return { images: [], meshes: [{ positions, normals, uvs: Float32Array.from(wind), uvs1: uvs, extra: { pat, col }, indices: faces, material }] };
  }

  function load(id: string) {
    let pending = loading.get(id);

    if (!pending) {
      pending = read(entries.get(id)!).then(model => {
        models.set(id, model);

        return model;
      }).catch(error => {
        loading.delete(id);
        throw error;
      });
      loading.set(id, pending);
    }

    return pending;
  }

  function roomFor(ids: Set<string>) {
    let vertices = 0, indices = 0;

    for (const id of ids) {
      const entry = entries.get(id)!;
      vertices += entry.vertices;
      indices += entry.indices;
    }

    return { capacity: Math.max(1, ids.size), vertices: Math.max(vertices, 1), indices: Math.max(indices, 1) };
  }

  return { models, load, roomFor, metrics, portraits, crownRelief, sprays };
}

export type SpecimenPack = Awaited<ReturnType<typeof loadSpecimenGeometry>>;
