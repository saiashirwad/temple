// The map page (map.html): a top-down view of the whole World, served by the dev server. It loads
// the same baked World pack the game does, and reads positions from the same content modules.

import { flushSync, mount } from 'svelte';
import { loadWorldLayout } from '../world/layout.ts';
import viewpointSource from '../content/viewpoints.ts?raw';
import { collectFeatures } from './features.ts';
import { plantings } from './trees.ts';
import { renderTerrain } from './terrain.ts';
import { MapStore } from './store.svelte.ts';
import View from './Map.svelte';
import './map.css';

const root = document.querySelector<HTMLElement>('#workspace')!;

try {
  const layout = await loadWorldLayout(import.meta.env.BASE_URL + '@temple/layout.bin');
  const features = collectFeatures(layout.plans, viewpointSource);
  const store = new MapStore(features, plantings(layout), new URLSearchParams(location.search));
  mount(View, { target: root, props: { store, terrain: () => renderTerrain() } });
  flushSync();
  root.dataset.ready = 'true';
} catch (error) {
  root.dataset.error = root.textContent = String(error);
}
