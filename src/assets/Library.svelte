<script lang="ts">
  import Knob from '../workbench/ui/Knob.svelte';
  import Panel from '../workbench/ui/Panel.svelte';
  import Search from '../workbench/ui/Search.svelte';
  import Select from '../workbench/ui/Select.svelte';
  import ToolButton from '../workbench/ui/ToolButton.svelte';
  import type { Library } from './library.svelte.ts';

  let { library }: { library: Library } = $props();
  let list = $state<HTMLElement>();

  // Keep the open asset in sight when the page arrives with one already chosen.
  $effect(() => {
    if (library.selected) list?.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'center' });
  });
</script>

<div class="library">
  <div class="list">
    <Panel label="Assets">
      {#snippet header()}
        <Search label="Filter assets" placeholder="Filter" bind:value={library.search} />
        <Select variant="plain" label="Asset type" value={library.type} onchange={value => library.type = value}>
          <option value="">All</option><option value="model">Models</option><option value="image">Textures</option><option value="audio">Audio</option><option value="specimen">Procedural meshes</option>
        </Select>
      {/snippet}
      <ul bind:this={list}>
        {#each library.paths as path (path)}
          <li><ToolButton variant="ghost" current={path === library.selected} onclick={() => void library.load(path)}>{path}</ToolButton></li>
        {/each}
      </ul>
      {#snippet footer()}<span class="count">{library.paths.length.toLocaleString()}</span>{/snippet}
    </Panel>
  </div>
  <article>
    {#if library.asset}
      <header>
        <h1>{library.selected}</h1>
        <p class="meta">{library.meta}</p>
      </header>
      <div class="controls">
        {#if library.shows3d}
          <Select variant="plain" label="Lighting" value={library.night ? 'night' : 'neutral'} onchange={value => { library.night = value === 'night'; void library.load(library.selected); }}>
            <option value="neutral">Neutral light</option><option value="night">Night light</option>
          </Select>
        {/if}
        {#if library.seeded}
          <div class="seed"><Knob label="Seed" value={library.seed ?? library.asset.seed ?? 0} entry onchange={value => library.setSeed(value)} /></div>
        {/if}
        {#if library.picksClip}
          <Select variant="plain" label="Animation clip" value={library.clip} onchange={value => { library.clip = value; void library.load(library.selected); }}>
            <option value="">Rest pose</option>{#each library.clips as clip}<option value={clip.path}>{clip.name}</option>{/each}
          </Select>
        {/if}
        {#if library.turntable}<ToolButton href={library.sheet}>Turntable sheet</ToolButton>{/if}
      </div>
    {:else}
      <header><h1 class="empty">Select an asset</h1></header>
    {/if}
    <div class="preview" bind:this={library.preview}></div>
    {#if library.asset}
      <footer>
        <span>{library.asset.source}</span><span>{library.asset.licence}</span>
        {#if library.link}<a href={library.link} target="_blank" rel="noopener">Open asset</a>{/if}
      </footer>
    {/if}
  </article>
</div>

<style>
  .library { display: grid; grid-template-columns: minmax(200px, 300px) minmax(0, 1fr); gap: var(--gap); height: 100dvh; min-height: 400px; padding: var(--gap) }
  .list { min-height: 0; display: flex; flex-direction: column }
  .list :global(.panel) { height: 100% }
  .list :global(header) { padding: var(--sp-2) }
  .list :global(header > :first-child) { flex: 1; min-width: 0 }
  .list :global(.body) { padding: var(--sp-1) }
  ul { margin: 0; padding: 0; list-style: none }
  li :global(.tool) { width: 100%; justify-content: flex-start; min-height: 24px; padding: 0 var(--sp-2); font: var(--fs-sm) var(--font-num); text-align: left; overflow-wrap: anywhere }
  .count { color: var(--ink-3); font: var(--fs-sm) var(--font-num); font-variant-numeric: tabular-nums }
  article { display: flex; flex-direction: column; gap: var(--sp-3); min-width: 0; min-height: 0; padding: var(--sp-2) var(--sp-2) 0 }
  h1 { margin: 0; font: 600 var(--fs-lg) var(--font-num); overflow-wrap: anywhere }
  .empty { color: var(--ink-3); font: var(--fs-lg) var(--font-ui) }
  .meta { margin: var(--sp-1) 0 0; color: var(--ink-2); font-size: var(--fs-sm); min-height: 1.4em }
  .controls { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-2) }
  .controls:empty { display: none }
  .seed { width: 140px }
  .preview { flex: 1; min-height: 240px; border-radius: var(--r-3); background: radial-gradient(ellipse at 50% 40%, var(--g-3), var(--g-0)); overflow: hidden }
  .preview:empty { display: none }
  .preview :global(canvas), .preview :global(img) { display: block; width: 100%; height: 100%; object-fit: contain; touch-action: none; cursor: grab }
  .preview :global(img) { cursor: default }
  .preview :global(audio) { display: block; width: min(100%, 600px); margin: var(--sp-5) auto }
  footer { display: flex; flex-wrap: wrap; gap: var(--sp-1) var(--sp-3); padding-bottom: var(--sp-2); color: var(--ink-3); font-size: var(--fs-sm) }
  footer a { color: var(--torch-ink); text-underline-offset: 3px }
  @media (max-width: 600px) { .library { grid-template-columns: 150px minmax(0, 1fr) } }
</style>
