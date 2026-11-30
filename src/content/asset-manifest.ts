import { fileAssets, type Asset } from './asset-files.ts';
import { proceduralAssets } from './procedural-assets.ts';

export interface ManifestEntry extends Asset {
  build?: (seed?: number) => ReturnType<(typeof proceduralAssets)[number]['build']>;
  seed?: number;
}

export const assetManifest: readonly ManifestEntry[] = [...fileAssets, ...proceduralAssets];

export const meshAssets = assetManifest.filter(asset => asset.kind === 'mesh' || asset.kind === 'skinned');
