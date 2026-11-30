import { fileAssets, type Asset } from './asset-files.ts';
import { specimens } from '../world/vegetation/specimens.ts';

export const assetManifest: readonly Asset[] = [
  ...fileAssets,
  ...Object.values(specimens).flat().map(({ id }) => ({
    id, kind: 'mesh' as const, source: 'src/world/vegetation/specimens.ts', licence: 'Project-authored', budgets: null,
  })),
];

export const meshAssets = assetManifest.filter(asset => asset.kind === 'mesh' || asset.kind === 'skinned');
