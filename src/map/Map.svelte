<script lang="ts">
  import Panel from '../workbench/ui/Panel.svelte';
  import Section from '../workbench/ui/Section.svelte';
  import Toggle from '../workbench/ui/Toggle.svelte';
  import ToolButton from '../workbench/ui/ToolButton.svelte';
  import Metric from '../workbench/ui/Metric.svelte';
  import Search from '../workbench/ui/Search.svelte';
  import { LAYERS, anchorOf, type Feature, type LayerId, type XZ } from './features.ts';
  import { toWorld } from './model.ts';
  import { pickFeature } from './pick.ts';
  import { nearestPlanting, groupName } from './trees.ts';
  import { draw } from './draw.ts';
  import type { MapStore } from './store.svelte.ts';
  import type { Terrain } from './terrain.ts';

  let { store, terrain }: { store: MapStore; terrain: () => Terrain } = $props();

  const names: Record<LayerId, string> = {
    paths: 'Paths, road and water', town: 'Town and buildings', props: 'Trail props', viewpoints: 'Viewpoints', encounters: 'Encounters',
    npcs: 'NPC routes', vehicles: 'Vehicle routes', trees: 'Trees', far: 'Distant forest', plants: 'Understory', player: 'Player',
  };

  let canvas = $state<HTMLCanvasElement>();
  let ground = $state.raw<Terrain | null>(null);
  let cursor = $state<[number, number] | null>(null);
  let query = $state('');
  let width = $state(1280), height = $state(720);

  const model = $derived(store.model);
  const selected = $derived(model.selected?.kind === 'feature' ? store.byId.get(model.selected.id) : undefined);
  const pending = $derived(store.pending());
  const matches = $derived(query.trim().length < 2 ? [] : store.features.filter(f => (f.name + ' ' + f.id).toLowerCase().includes(query.trim().toLowerCase())).slice(0, 8));
  const counts = $derived(Object.fromEntries(LAYERS.map(l => [l, l === 'trees' ? store.plantings.group.filter(g => g === 1 || g === 2).length : l === 'far' ? store.plantings.group.filter(g => g === 0).length : l === 'plants' ? store.plantings.group.filter(g => g === 3).length : l === 'player' ? (model.player ? 1 : 0) : store.features.filter(f => f.layer === l).length])));

  $effect(() => store.dispatch({ kind: 'resize', w: width, h: height }));

  // The raster takes a moment, so the page shows the features first
  $effect(() => { requestAnimationFrame(() => setTimeout(() => { ground = terrain(); }, 0)); });

  $effect(() => {
    if (!canvas) return;
    const ratio = devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const ctx = canvas.getContext('2d')!;
    const snapshot = model, land = ground;
    const frame = requestAnimationFrame(() => draw(ctx, snapshot, { features: store.features, origins: store.origins, plantings: store.plantings, terrain: land }, ratio));

    return () => cancelAnimationFrame(frame);
  });

  const point = (e: PointerEvent | WheelEvent) => {
    const box = canvas!.getBoundingClientRect();

    return [e.clientX - box.left, e.clientY - box.top] as const;
  };

  function down(e: PointerEvent) {
    const [sx, sy] = point(e);
    const at = toWorld(model, sx, sy);
    let hit = pickFeature(store.features, model, at);

    if (!hit) {
      const layerOf = (j: number) => (['far', 'trees', 'trees', 'plants'] as const)[store.plantings.group[j]!]!;
      const i = nearestPlanting(store.plantings, at, Math.max(1.5, 6 * model.view.mpp), j => model.layers[layerOf(j)]);

      if (i >= 0) hit = { selection: { kind: 'planting', index: i }, anchor: null };
    }

    canvas!.setPointerCapture(e.pointerId);
    store.dispatch({ kind: 'down', sx, sy, hit });
  }

  function move(e: PointerEvent) {
    const [sx, sy] = point(e);
    cursor = [toWorld(model, sx, sy)[0], toWorld(model, sx, sy)[1]];
    store.dispatch({ kind: 'move', sx, sy });
  }

  function wheel(e: WheelEvent) {
    e.preventDefault();
    const [sx, sy] = point(e);
    store.dispatch({ kind: 'wheel', sx, sy, deltaY: e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY });
  }

  const pick = (f: Feature) => {
    store.dispatch({ kind: 'select', selection: { kind: 'feature', id: f.id } });
    store.dispatch({ kind: 'focus', at: anchorOf(f.geometry), mpp: f.geometry.kind === 'line' ? Math.max(0.5, model.view.mpp) : 0.25 });
    query = '';
  };

  const fmt = (n: number) => n.toFixed(2);

  function place(f: Feature, axis: 0 | 1, value: string) {
    const now = store.at(f);
    const at: XZ = axis === 0 ? [Number(value), now[1]] : [now[0], Number(value)];

    if (Number.isFinite(at[axis])) store.dispatch({ kind: 'place', id: f.id, at });
  }

  async function reset(id: string) {
    await store.save([{ kind: 'reset', id }]);
  }
</script>

<svelte:window bind:innerWidth={width} bind:innerHeight={height} />

<canvas bind:this={canvas} style:width="{width}px" style:height="{height}px" class:dragging={model.gesture?.kind === 'drag'}
  onpointerdown={down} onpointermove={move} onpointerup={() => store.dispatch({ kind: 'up' })} onpointercancel={() => store.dispatch({ kind: 'up' })}
  onpointerleave={() => (cursor = null)} onwheel={wheel} data-testid="map"></canvas>

<div class="left">
  <Panel label="Layers">
    {#snippet header()}<strong>Map</strong><span class="hint">drag to pan · scroll to zoom</span>{/snippet}
    <Search label="Find on the map" placeholder="Find a viewpoint, house, route…" bind:value={query} />
    {#if matches.length}
      <ul class="matches">
        {#each matches as f (f.id)}<li><ToolButton variant="ghost" onclick={() => pick(f)}>{f.name}</ToolButton></li>{/each}
      </ul>
    {/if}
    <Section title="Layers">
      {#each LAYERS as layer (layer)}
        <Toggle label="{names[layer]} · {counts[layer]}" checked={model.layers[layer]} onchange={() => store.dispatch({ kind: 'toggle', layer })} />
      {/each}
    </Section>
    {#if model.player}<Metric label="You" value={`${fmt(model.player.at[0])}, ${fmt(model.player.at[1])}`} />{/if}
    {#snippet footer()}
      <span class="coords">{cursor ? `x ${fmt(cursor[0])}  z ${fmt(cursor[1])}` : 'x —  z —'}</span>
      <span class="hint">north is up</span>
    {/snippet}
  </Panel>
</div>

<div class="right">
  <Panel label="Selection">
    {#snippet header()}<strong>{selected ? selected.name : model.selected?.kind === 'planting' ? 'Planting' : model.selected?.kind === 'ground' ? 'Ground' : 'Nothing selected'}</strong>{/snippet}

    {#if selected}
      <p class="detail">{selected.detail}</p>
      <Section title="Place">
        <Metric label="Id" value={selected.id} />
        <Metric label="Authored in" value={selected.source} />
        {#if selected.mover}
          <div class="fields">
            <label>x <input type="number" step="0.5" value={fmt(store.at(selected)[0])} onchange={e => place(selected, 0, e.currentTarget.value)} /></label>
            <label>z <input type="number" step="0.5" value={fmt(store.at(selected)[1])} onchange={e => place(selected, 1, e.currentTarget.value)} /></label>
          </div>
          <p class="note">Drag it on the map, or type a place. Save writes {selected.mover.how === 'viewpoint' ? 'the viewpoint’s numbers in src/content/viewpoints.ts' : 'src/content/placement-moves.json'}.</p>
        {:else}
          <Metric label="At" value={selected.geometry.kind === 'line' ? `${selected.geometry.pts.length} points` : `${fmt(selected.geometry.at[0])}, ${fmt(selected.geometry.at[1])}`} />
          <p class="note">Read only. {selected.why}</p>
        {/if}
      </Section>
      <div class="actions">
        <ToolButton variant="primary" href={store.jump(selected)} label="Jump here in game">Jump here in game</ToolButton>
        {#if store.movedId(selected)}<ToolButton onclick={() => void reset(store.movedId(selected)!)}>Put back</ToolButton>{/if}
      </div>
      {#if selected.id in model.moves}<p class="note warn">Moved on the map, not saved. Jump opens the game at the new place.</p>{/if}
    {:else if model.selected?.kind === 'planting'}
      {@const i = model.selected.index}
      <Metric label="Species" value={store.plantings.catalog[store.plantings.species[i]!]} />
      <Metric label="Group" value={groupName(store.plantings, i)} />
      <Metric label="At" value={`${fmt(store.plantings.x[i]!)}, ${fmt(store.plantings.z[i]!)}`} />
      <p class="note">Read only. Seeded planting puts it here; the vegetation brush in Edit World changes where trees grow.</p>
      <div class="actions"><ToolButton variant="primary" href={store.jumpGround([store.plantings.x[i]! + 4, store.plantings.z[i]! + 4])} label="Jump here in game">Jump here in game</ToolButton></div>
    {:else if model.selected?.kind === 'ground'}
      <Metric label="At" value={`${fmt(model.selected.at[0])}, ${fmt(model.selected.at[1])}`} />
      <div class="actions"><ToolButton variant="primary" href={store.jumpGround(model.selected.at)} label="Jump here in game">Jump here in game</ToolButton></div>
    {:else}
      <p class="note">Click a thing to see what it is. Drag a viewpoint, house, the church, the mosque or the school to move it.</p>
    {/if}

    {#snippet footer()}
      {#if pending.length}
        <span class="warn">{pending.length} unsaved {pending.length === 1 ? 'move' : 'moves'}</span>
        <span class="buttons">
          <ToolButton variant="ghost" onclick={() => store.dispatch({ kind: 'discard' })}>Discard</ToolButton>
          <ToolButton variant="primary" disabled={model.status.kind === 'saving'} onclick={() => void store.save(pending)}>Save</ToolButton>
        </span>
      {:else}
        <span class:warn={model.status.kind === 'error'} class="hint">{model.status.text || 'No unsaved moves'}</span>
      {/if}
    {/snippet}
  </Panel>
  {#if model.status.kind === 'error'}<p class="error" role="alert">{model.status.text}</p>{/if}
</div>
