import { worldValues } from './tools/build/world-values.ts';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import typegpu from 'unplugin-typegpu/vite';
import { defineConfig } from 'vite';

import { worldEdits } from './tools/build/world-edit-plugin.ts';
import { placementEdit } from './tools/build/placement-edit-plugin.ts';
import { materialTiles } from './tools/build/material-tiles.ts';
import { worldLayout } from './tools/build/world-layout-plugin.ts';
import { assetCatalog } from './tools/asset-catalog.ts';
import { gzipModels } from './tools/build/gzip-models.ts';

export default defineConfig({
  plugins: [worldEdits(), placementEdit(), worldValues(), svelte(), typegpu(), assetCatalog(), worldLayout(), worldLayout('specimens'), worldLayout('surface'), materialTiles(), gzipModels()],
  build: {
    rolldownOptions: {
      input: 'index.html',
      // Inline small shared modules into their consumers. Story tools stay lightweight,
      // and opening the game avoids a separate request for every shared world helper.
      output: { codeSplitting: { experimentalInlineCommonChunks: { maxSize: 128 * 1024 } } },
    },
  },
  // Box3D finds its .wasm beside its module; pre-bundling would move the module away from it
  optimizeDeps: { exclude: ['box3d.js'] },
});
