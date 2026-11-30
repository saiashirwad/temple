import { textureRecipes } from '../../src/content/texture-layers.ts';
import { writeFileSync } from 'node:fs';

export interface TextureLayer {
  name: string;
  metres: number;
  metal: boolean;
  mean: readonly number[];
  photo?: string;
}

export function writeTextureIndex(baked: readonly TextureLayer[]) {
  const layers = textureRecipes.map(({ name }) => {
    const layer = baked.find(entry => entry.name === name);

    if (!layer) throw new Error(`No baked material for manifest layer: ${name}`);

    return layer;
  });

  const indices = Object.fromEntries(layers.map((layer, i) => [layer.name, i]));

  const source = `// Baked by tools/tex/bake.ts: the texture array's layers, their tile sizes and mean colours.
export const TEX = ${JSON.stringify(indices)} as const;
export const TEX_LAYERS = ${JSON.stringify(layers)} as const;
`;

  writeFileSync(new URL('../../src/generated/textures.gen.ts', import.meta.url), source);
}
