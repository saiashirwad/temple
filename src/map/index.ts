// The map page (map.html): a top-down view of the whole World, served by the dev server. It loads
// the same baked World pack the game does, and reads positions from the same content modules.

import { flushSync, mount } from 'svelte';
import { loadWorldLayout } from '../world/layout.ts';
import viewpointSource from '../content/viewpoints.ts?raw';
import { collectFeatures } from './features.ts';
import { plantings } from './trees.ts';
import { renderTerrain, type Terrain } from './terrain.ts';
import { canopyRaster, understoryRaster } from './canopy.ts';
import { MapStore } from './store.svelte.ts';
import View from './Map.svelte';
import './map.css';

/** The ground and the forest as rasters: built after the first paint, since they take a moment. */
export interface Rasters { terrain: Terrain; canopy: HTMLCanvasElement; understory: HTMLCanvasElement }

const root = document.querySelector<HTMLElement>('#workspace')!;

try {
  const layout = await loadWorldLayout(import.meta.env.BASE_URL + '@temple/layout.bin');
  const features = collectFeatures(layout.plans, viewpointSource);
  const planted = plantings(layout);
  const store = new MapStore(features, planted, new URLSearchParams(location.search));
  mount(View, { target: root, props: { store, build: (): Rasters => ({ terrain: renderTerrain(), canopy: canopyRaster(planted), understory: understoryRaster(planted) }) } });
  flushSync();
  root.dataset.ready = 'true';
} catch (error) {
  root.dataset.error = root.textContent = String(error);
}
