import { d, type TgpuRoot } from 'typegpu';
import type { meshPool } from '@typegpu/kit';
import type { V3 } from './geo.ts';

export type MeshTier = 'near' | 'mid';

export interface TreeModule {
  name: string;
  sockets: [number, number, number, number, number, number, number][];
  tiers: Record<MeshTier, { vertices: number; indices: number }>;
}

export interface TreeAsset {
  parts: TreeModule[];
  materials: { leaf: boolean }[];
  centre: V3;
  span: number;
}

export const treeMaterial = {
  color: [1, 1, 1, 1],
  metallic: 0,
  roughness: 0.84,
  emission: [0, 0, 0],
  doubleSided: true,
  textures: {},
} as const;

export async function treeFile(name: string) {
  const response = await fetch(import.meta.env.BASE_URL + 'hero-trees/' + name);

  if (!response.ok) throw new Error('Loading tree asset ' + name);

  return response;
}

export async function treeWind(species: string, tier: MeshTier, asset: TreeAsset) {
  const response = await treeFile(species + '-' + tier + '-wind.bin');
  const buffer = await new Response(response.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  let offset = 0;

  const weights = asset.parts.map(part => {
    const length = part.tiers[tier].vertices * 2;
    const uv = new Uint16Array(buffer, offset, length);
    offset += uv.byteLength;

    return uv;
  });

  if (offset !== buffer.byteLength) throw new Error('Invalid wind weights for ' + species);

  return weights;
}

export async function treeMesh(part: TreeModule, tier: MeshTier, asset: TreeAsset): Promise<meshPool.MeshData> {
  const { vertices, indices } = part.tiers[tier];
  const response = await treeFile(part.name + '-' + tier + '.bin');
  const bytes = await new Response(response.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();

  if (bytes.byteLength !== vertices * 36 + indices * 4) throw new Error('Invalid tree mesh ' + part.name);
  const source = new Float32Array(bytes, 0, vertices * 9);

  const positions = new Float32Array(vertices * 3),
    normals = new Float32Array(vertices * 3),
    uvs = new Float32Array(vertices * 2);

  const surface = new Float32Array(vertices);

  for (let i = 0; i < vertices; i++) {
    const start = i * 9;
    positions.set(source.subarray(start, start + 3), i * 3);
    normals.set(source.subarray(start + 3, start + 6), i * 3);
    uvs.set(source.subarray(start + 6, start + 8), i * 2);
    const layer = source[start + 8]!;
    surface[i] = (layer + 1) * (asset.materials[layer]!.leaf ? -1 : 1);
  }

  return {
    positions,
    normals,
    uvs,
    indices: new Uint32Array(bytes, vertices * 36),
    extra: { surface },
    material: treeMaterial,
  };
}

export function treeCompression(root: TgpuRoot) {
  if (root.device.features.has('texture-compression-bc')) return 'bc7';

  if (root.device.features.has('texture-compression-astc')) return 'astc';
}

export async function treeAtlas(root: TgpuRoot, name: string, srgb: boolean) {
  const bc = treeCompression(root) === 'bc7';

  const format = bc
    ? srgb
      ? 'bc7-rgba-unorm-srgb'
      : 'bc7-rgba-unorm'
    : srgb
      ? 'astc-4x4-unorm-srgb'
      : 'astc-4x4-unorm';

  const data = await (await treeFile(name + (bc ? '-bc7.ktx2' : '-astc.ktx2'))).arrayBuffer();
  const h = new DataView(data);
  const u32 = (offset: number) => h.getUint32(offset, true);

  const width = u32(20),
    layers = u32(32),
    levels = u32(40);

  if (u32(0) !== 0x58544bab || u32(12) !== (bc ? 145 : 157) + Number(srgb) || width !== u32(24) || u32(44) !== 3)
    throw new Error('Unexpected KTX2 tree atlas ' + name);

  const texture = root
    .createTexture({ size: [width, width, layers], format, mipLevelCount: levels })
    .$usage('sampled');

  let bytes = 0;

  try {
    for (let mip = 0; mip < levels; mip++) {
      const side = Math.max(1, width >> mip),
        blocks = Math.ceil(side / 4),
        entry = 80 + mip * 24;

      const offset = Number(h.getBigUint64(entry, true)),
        length = Number(h.getBigUint64(entry + 8, true));

      const rawSize = Number(h.getBigUint64(entry + 16, true));

      if (rawSize !== blocks * blocks * 16 * layers) throw new Error('Invalid KTX2 level ' + name);
      const packed = new Blob([new Uint8Array(data, offset, length)]);

      const level = await new Response(
        packed.stream().pipeThrough(new DecompressionStream('deflate')),
      ).arrayBuffer();

      if (level.byteLength !== rawSize) throw new Error('Incomplete KTX2 level ' + name);
      root.device.queue.writeTexture(
        { texture: root.unwrap(texture), mipLevel: mip },
        level,
        { bytesPerRow: blocks * 16, rowsPerImage: blocks },
        { width: blocks * 4, height: blocks * 4, depthOrArrayLayers: layers },
      );
      bytes += rawSize;
    }

    return { view: texture.createView(d.texture2dArray(d.f32)), bytes, destroy: () => texture.destroy() };
  } catch (error) {
    texture.destroy();
    throw error;
  }
}
