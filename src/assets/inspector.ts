import { flushSync, mount as svelteMount } from 'svelte';
import { assetManifest } from '../content/asset-manifest.ts';
import { Library } from './library.svelte.ts';
import View from './Library.svelte';
import './assets.css';

export const title = 'Asset inspector';

export async function mount(root: HTMLElement, params: URLSearchParams) {
  if (params.has('sheet')) {
    const key = params.get('asset');
    const asset = assetManifest.find(entry => entry.id === key || entry.file === key);

    if (!asset || (asset.kind !== 'mesh' && asset.kind !== 'skinned')) throw new Error(`Expected a mesh asset: ${key}`);
    const { renderTurntable } = await import('./turntable.ts');
    await renderTurntable(root, asset, params.has('seed') ? Number(params.get('seed')) : undefined);

    return;
  }

  const library = new Library(root, params);
  svelteMount(View, { target: root, props: { library } });
  flushSync();
  await library.start();
}
