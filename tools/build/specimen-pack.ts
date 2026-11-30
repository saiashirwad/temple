import { createHash } from 'node:crypto';
import { MeshoptSimplifier } from 'meshoptimizer';
import { gzipSync } from 'node:zlib';
import { mergeModels, type Builder } from '../../src/render/geo.ts';
import { specimens } from '../../src/world/vegetation/specimens.ts';
import { crownOf } from '../../src/world/vegetation/trees.ts';
import { leafSpray, speciesOrder } from '../../src/world/vegetation/leaf-spray.ts';
import { DESKTOP_PORTRAIT_SIZE, type SpecimenMesh } from '../../src/render/specimen-pack.ts';
import { barkTile } from '../../src/world/vegetation/bark.ts';
import { specimenWind } from './specimen-wind.ts';
import { desktopPortrait, treePortrait } from './tree-portrait.ts';

/** The 90th percentile of vertices in the collision band around the base. */
export function trunkRadius(model: ReturnType<Builder['model']>) {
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

/** One draw slot per specimen. The shader reads bark, leaf and petal colours
 * from the vertex stream, including on a model originally split by material. */
function meshFor(model: ReturnType<Builder['model']>) {
  const material = { ...model.meshes[0]!.material, color: [1, 1, 1, 1] as const, roughness: 0.85, doubleSided: true, textures: {}, alpha: 'opaque' as const };

  const meshes = model.meshes.map(mesh => {
    const col = mesh.extra!.col!;

    for (let i = 0; i < col.length; i++) col[i] *= mesh.material.color[i % 4]!;

    return { ...mesh, material };
  });

  return mergeModels([{ meshes, images: [] }]).meshes[0]!;
}

// Simplify offline, then compact every vertex channel with the same remap.
function middleMesh(mesh: ReturnType<typeof meshFor>) {
  const [indices] = MeshoptSimplifier.simplify(mesh.indices, mesh.positions, 3,
    Math.max(3, Math.floor(mesh.indices.length * 0.12 / 3) * 3), 0.018, ['Permissive', 'Prune']);

  const [remap, count] = MeshoptSimplifier.compactMesh(indices);

  function compact(source: Float32Array, stride: number) {
    const result = new Float32Array(count * stride);

    for (let i = 0; i < remap.length; i++) {
      const slot = remap[i]!;

      if (slot !== 0xffffffff) result.set(source.subarray(i * stride, (i + 1) * stride), slot * stride);
    }

    return result;
  }

  return { ...mesh, indices, positions: compact(mesh.positions, 3), normals: compact(mesh.normals, 3),
    uvs: compact(mesh.uvs, 2), uvs1: mesh.uvs1 && compact(mesh.uvs1, 2), extra: { pat: compact(mesh.extra!.pat!, 1), col: compact(mesh.extra!.col!, 4) } };
}

export async function bakeSpecimens(level: number) {
  await MeshoptSimplifier.ready;
  const pictures: Buffer[] = [];
  const assets = new Map<string, Uint8Array>();
  const index: SpecimenMesh[] = [];

  const write = (data: Buffer[], array: ArrayBufferView) => {
    data.push(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
    const pad = (4 - array.byteLength % 4) % 4;

    if (pad) data.push(Buffer.alloc(pad));
  };

  for (const species of speciesOrder) write(pictures, leafSpray(species).pixels);

  for (const species of speciesOrder) write(pictures, barkTile(species).pixels);

  const desktopPictures = pictures.slice();
  const layers = new Map<string, { layer: number; widthRatio: number }>();
  const desktopIndex: SpecimenMesh[] = [];

  function append(id: string, mesh: ReturnType<typeof meshFor>, trunk: number, crown: ReturnType<typeof crownOf>, portrait: ReturnType<typeof treePortrait> | null) {
    const palette: number[][] = [];
    const colors = new Map<string, number>();

    const paints = Uint32Array.from(mesh.extra!.pat!, (pattern, i) => {
      const col = mesh.extra!.col!.subarray(4*i, 4*i+3);
      const key = pattern + '/' + col.join('/');
      let entry = colors.get(key);

      if (entry === undefined) {
        entry = palette.length;

        colors.set(key, entry);
        palette.push([pattern, ...col]);
      }

      return entry;
    });

    const vertices = paints.length;
    const data: Buffer[] = [];

    if (portrait) {
      write(pictures, portrait.pixels);
      write(pictures, portrait.relief);
    }

    // Keep twigs to the nearest millimetre and UVs to a thousandth of a tile.
    write(data, Int16Array.from(mesh.positions, x => Math.round(x * 1000)));
    write(data, Int8Array.from(mesh.normals, x => Math.round(x * 127)));
    write(data, Int16Array.from(mesh.uvs, x => Math.round(x * 1024)));
    write(data, specimenWind(id.replace(/^mid\//, ''), mesh, crown.crown, crown.reach, trunk));
    write(data, palette.length <= 256 ? Uint8Array.from(paints) : paints);
    write(data, Uint32Array.from(mesh.indices, (v, i) => v - (mesh.indices[i - 1] ?? 0)));
    const bytes = gzipSync(Buffer.concat(data), { level });
    const file = 'mesh-' + createHash('sha256').update(bytes).digest('hex').slice(0, 16) + '.bin';
    assets.set(file, bytes);
    index.push({ id, file, vertices, indices: mesh.indices.length, palette, trunk, ...crown,
      portrait: portrait && [portrait.width, portrait.height] });
  }

  for (const specimen of Object.values(specimens).flat()) {
    const model = specimen.build();
    const portrait = specimen.id.startsWith('tree/') ? treePortrait(model) : null;

    // At the far handoff variants share their species portrait. Keep each
    // placement's own dimensions and both of its individual mesh tiers.
    if (portrait && !layers.has(specimen.species)) {
      const atlas = desktopPortrait(model, DESKTOP_PORTRAIT_SIZE);
      layers.set(specimen.species, { layer: layers.size, widthRatio: atlas.width / portrait.width });
      write(desktopPictures, atlas.pixels);
      write(desktopPictures, atlas.relief);
    }

    const mesh = meshFor(model);
    const crown = crownOf({ meshes: [mesh] });
    const trunk = portrait ? trunkRadius(model) : 0;
    append(specimen.id, mesh, trunk, crown, portrait);

    const entry = index[index.length - 1]!;

    if (portrait) {
      const { layer, widthRatio } = layers.get(specimen.species)!;
      desktopIndex.push({ ...entry, layer, portrait: [portrait.width * widthRatio, portrait.height] });
      append('mid/' + specimen.id, middleMesh(mesh), trunk, crown, null);
      desktopIndex.push(index.pop()!);
    } else desktopIndex.push(entry);
  }

  function pack(entries: SpecimenMesh[], images: Buffer[]) {
    const json = Buffer.from(JSON.stringify(entries));
    const header = Buffer.alloc(4 + Math.ceil(json.length / 4) * 4);
    header.writeUInt32LE(json.length);
    json.copy(header, 4);

    return gzipSync(Buffer.concat([header, ...images]), { level });
  }

  assets.set('specimens-desktop.bin', pack(desktopIndex, desktopPictures));

  return { source: pack(index, pictures), assets };
}
