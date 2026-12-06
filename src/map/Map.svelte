<script lang="ts">
  import Panel from '../workbench/ui/Panel.svelte';
  import Section from '../workbench/ui/Section.svelte';
  import Toggle from '../workbench/ui/Toggle.svelte';
  import ToolButton from '../workbench/ui/ToolButton.svelte';
  import Search from '../workbench/ui/Search.svelte';
  import Icon from './Icon.svelte';
  import { anchorOf, type Feature, type FeatureKind, type LayerId, type XZ } from './features.ts';
  import { toWorld } from './model.ts';
  import { pickFeature } from './pick.ts';
  import { nearestPlanting } from './trees.ts';
  import { draw } from './draw.ts';
  import { PALETTE } from './palette.ts';
  import { inBox, summary } from './selection.ts';
  import type { MapStore } from './store.svelte.ts';
  import type { Rasters } from './index.ts';

  let { store, build }: { store: MapStore; build: () => Rasters } = $props();

  const LAYER_NAMES: Record<LayerId, string> = {
    terrain: 'Ground and contours', canopy: 'Forest canopy', understory: 'Understory', water: 'Water', paths: 'Roads and trail',
    town: 'Buildings', props: 'Trail features', viewpoints: 'Viewpoints', encounters: 'Encounters', npcs: 'People routes', vehicles: 'Vehicle routes', player: 'You',
  };

  const GROUPS: { title: string; layers: LayerId[] }[] = [
    { title: 'Ground', layers: ['terrain', 'canopy', 'understory', 'water'] },
    { title: 'Places', layers: ['paths', 'town', 'props'] },
    { title: 'Markers', layers: ['viewpoints', 'encounters', 'player'] },
    { title: 'Movement', layers: ['npcs', 'vehicles'] },
  ];

  const LEGEND: [FeatureKind, string, string][] = [
    ['viewpoint', 'Viewpoint: where the camera stands', PALETTE.viewpoint], ['encounter', 'Encounter starts here', PALETTE.encounter],
    ['dholes', 'Dhole pack spawn ring', PALETTE.encounter], ['herd', 'Elephant herd glade', PALETTE.encounter],
    ['temple', 'Temple', PALETTE.civic], ['church', 'Church', PALETTE.civic], ['mosque', 'Mosque', PALETTE.civic], ['school', 'School', PALETTE.civic], ['bungalow', 'Forest bungalow', PALETTE.civic],
    ['site', 'Trail feature', PALETTE.prop], ['machan', 'Machan (watch platform)', PALETTE.prop], ['shrine', 'Wayside shrine', PALETTE.prop], ['falls', 'Falls pool', PALETTE.waterText],
  ];

  let canvas = $state<HTMLCanvasElement>();
  let rasters = $state.raw<Rasters | null>(null);
  let cursor = $state<XZ | null>(null);
  let query = $state('');
  let copied = $state('');
  let width = $state(1280), height = $state(720);

  const model = $derived(store.model);
  const rows = $derived(store.rows());
  const one = $derived(store.only());
  const pending = $derived(store.pending());
  const matches = $derived(query.trim().length < 2 ? [] : store.features.filter(f => (f.name + ' ' + f.id + ' ' + f.kind).toLowerCase().includes(query.trim().toLowerCase())).slice(0, 8));

  const counts = $derived.by(() => {
    const of = (layer: LayerId) => store.features.filter(f => f.layer === layer).length;
    const under = store.plantings.group.filter(g => g === 3).length;

    return { terrain: 0, canopy: store.plantings.count - under, understory: under, water: of('water'), paths: of('paths'), town: of('town'), props: of('props'),
      viewpoints: of('viewpoints'), encounters: of('encounters'), npcs: of('npcs'), vehicles: of('vehicles'), player: model.player ? 1 : 0 } satisfies Record<LayerId, number>;
  });

  $effect(() => store.dispatch({ kind: 'resize', w: width, h: height }));

  // The rasters take a moment, so the page shows the places first
  $effect(() => { requestAnimationFrame(() => setTimeout(() => { rasters = build(); }, 0)); });

  $effect(() => {
    if (!canvas) return;
    const ratio = devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const ctx = canvas.getContext('2d')!;
    const snapshot = model, made = rasters;
    const frame = requestAnimationFrame(() => draw(ctx, snapshot, { features: store.features, origins: store.origins, plantings: store.plantings, terrain: made?.terrain ?? null, canopy: made?.canopy ?? null, understory: made?.understory ?? null }, ratio));

    return () => cancelAnimationFrame(frame);
  });

  const point = (e: PointerEvent | WheelEvent) => {
    const box = canvas!.getBoundingClientRect();

    return [e.clientX - box.left, e.clientY - box.top] as const;
  };

  /** Trees can only be picked up close, where each is drawn as its own crown. */
  const TREE_PICK = 0.3;

  function down(e: PointerEvent) {
    const [sx, sy] = point(e);
    const at = toWorld(model, sx, sy);
    let hit = pickFeature(store.features, model, at);

    if (!hit && model.layers.canopy && model.view.mpp < TREE_PICK) {
      const i = nearestPlanting(store.plantings, at, Math.max(1.2, 6 * model.view.mpp), j => (store.plantings.group[j] === 3 ? model.layers.understory : model.layers.canopy));

      if (i >= 0) hit = { selection: { kind: 'planting', index: i }, anchor: null };
    }

    canvas!.setPointerCapture(e.pointerId);
    store.dispatch({ kind: 'down', sx, sy, hit, shift: e.shiftKey });
  }

  function move(e: PointerEvent) {
    const [sx, sy] = point(e);
    cursor = toWorld(model, sx, sy);
    store.dispatch({ kind: 'move', sx, sy });
  }

  function up() {
    const g = model.gesture;
    let found;

    if (g?.kind === 'box' && g.moved) {
      const box: [number, number, number, number] = [Math.min(g.from[0], g.to[0]), Math.min(g.from[1], g.to[1]), Math.max(g.from[0], g.to[0]), Math.max(g.from[1], g.to[1])];
      found = inBox(box, store.features, store.plantings, store.layerOn, f => store.at(f));
    }

    store.dispatch({ kind: 'up', inBox: found });
  }

  function wheel(e: WheelEvent) {
    e.preventDefault();
    const [sx, sy] = point(e);
    store.dispatch({ kind: 'wheel', sx, sy, deltaY: e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY });
  }

  const pick = (f: Feature) => {
    store.dispatch({ kind: 'select', selections: [{ kind: 'feature', id: f.id }] });
    store.dispatch({ kind: 'focus', at: anchorOf(f.geometry), mpp: f.geometry.kind === 'line' || f.geometry.kind === 'polygon' ? Math.max(0.5, model.view.mpp) : 0.25 });
    query = '';
  };

  const fmt = (n: number) => n.toFixed(2);

  function place(f: Feature, axis: 0 | 1, value: string) {
    const now = store.at(f);
    const at: XZ = axis === 0 ? [Number(value), now[1]] : [now[0], Number(value)];

    if (Number.isFinite(at[axis])) store.dispatch({ kind: 'place', id: f.id, at });
  }

  async function copy() {
    try {
      const n = await store.copy();
      copied = `Copied ${n} ${n === 1 ? 'ID' : 'IDs'}`;
    } catch {
      copied = 'The browser blocked copying';
    }

    setTimeout(() => (copied = ''), 2200);
  }

  const MAX_ROWS = 150;
</script>

<svelte:window bind:innerWidth={width} bind:innerHeight={height} onkeydown={e => { if (e.key === 'Escape' && !(e.target instanceof HTMLInputElement)) store.dispatch({ kind: 'clear' }); }} />

<canvas bind:this={canvas} style:width="{width}px" style:height="{height}px" class:box={model.tool === 'box'} class:dragging={model.gesture?.kind === 'drag'}
  onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}
  onpointerleave={() => (cursor = null)} onwheel={wheel} data-testid="map"></canvas>

<div class="left">
  <Panel label="Layers">
    {#snippet header()}<strong>Temple map</strong><span class="hint">north is up</span>{/snippet}
    <Search label="Find on the map" placeholder="Find a place, house, route…" bind:value={query} />
    {#if matches.length}
      <ul class="matches">
        {#each matches as f (f.id)}<li><ToolButton variant="ghost" onclick={() => pick(f)}><Icon kind={f.kind} size={16} colour={PALETTE.text} /><span>{f.name}</span><small>{f.kind}</small></ToolButton></li>{/each}
      </ul>
    {/if}
    <div class="tools" role="group" aria-label="Selection tool">
      <ToolButton pressed={model.tool === 'pan'} onclick={() => store.dispatch({ kind: 'tool', tool: 'pan' })}>Click to select</ToolButton>
      <ToolButton pressed={model.tool === 'box'} onclick={() => store.dispatch({ kind: 'tool', tool: 'box' })}>Drag a box</ToolButton>
    </div>
    <p class="note">Click a thing to select it. Shift-click adds or removes one; shift-drag draws a box. Drag the ground to pan, scroll to zoom.</p>
    {#each GROUPS as group (group.title)}
      <Section title={group.title}>
        {#each group.layers as layer (layer)}
          <label class="layer" class:off={!model.layers[layer]}>
            <input type="checkbox" checked={model.layers[layer]} onchange={() => store.dispatch({ kind: 'toggle', layer })} />
            <Icon {layer} size={16} />
            <span>{LAYER_NAMES[layer]}</span>
            {#if counts[layer]}<small>{counts[layer].toLocaleString()}</small>{/if}
          </label>
        {/each}
      </Section>
    {/each}
    <Section title="Legend" collapsible open={false}>
      <ul class="legend">
        {#each LEGEND as [kind, text, colour] (kind)}<li><Icon {kind} size={18} {colour} /><span>{text}</span></li>{/each}
      </ul>
    </Section>
    {#snippet footer()}
      <span class="coords">{cursor ? `x ${fmt(cursor[0])}  z ${fmt(cursor[1])}` : 'x —  z —'}</span>
      {#if model.player}<span class="hint">you: {fmt(model.player.at[0])}, {fmt(model.player.at[1])}</span>{/if}
    {/snippet}
  </Panel>
</div>

<div class="right">
  <Panel label="Selection">
    {#snippet header()}
      <strong>{rows.length ? `${rows.length} selected` : 'Nothing selected'}</strong>
    {/snippet}

    {#if rows.length}
      <p class="note">{summary(rows)}</p>
      <div class="actions">
        <ToolButton variant="primary" onclick={() => void copy()}>{copied || 'Copy IDs'}</ToolButton>
        <ToolButton onclick={() => store.dispatch({ kind: 'clear' })}>Clear</ToolButton>
      </div>
      <ul class="rows" aria-label="Selected things">
        {#each rows.slice(0, MAX_ROWS) as row, i (row.id)}
          <li>
            <div class="top"><code>{row.id}</code><button class="x" aria-label="Remove {row.id}" onclick={() => store.dispatch({ kind: 'deselect', selection: model.selected[i]! })}>×</button></div>
            <div class="what"><b>{row.name}</b><span class="chip">{row.type}</span></div>
            <small>{row.where}</small>
          </li>
        {/each}
        {#if rows.length > MAX_ROWS}<li class="more">…and {rows.length - MAX_ROWS} more. Copy IDs copies all {rows.length}.</li>{/if}
      </ul>

      {#if one}
        <Section title="About">
          <p class="detail">{one.detail}</p>
          <dl>
            <dt>Authored in</dt><dd>{one.source}</dd>
            <dt>Find it</dt><dd>{one.find}</dd>
          </dl>
        </Section>
        {#if model.editing}
          {#if one.mover}
            <div class="fields">
              <label>x <input type="number" step="0.5" value={fmt(store.at(one)[0])} onchange={e => place(one, 0, e.currentTarget.value)} /></label>
              <label>z <input type="number" step="0.5" value={fmt(store.at(one)[1])} onchange={e => place(one, 1, e.currentTarget.value)} /></label>
            </div>
            <p class="note">Drag it, or type a place. Save writes {one.mover.how === 'viewpoint' ? 'its numbers in src/content/viewpoints.ts' : 'src/content/placement-moves.json'}.</p>
          {:else}<p class="note">Read only. {one.why}</p>{/if}
        {/if}
        <div class="actions">
          <ToolButton href={store.jump(one)} label="Jump here in game">Jump here in game</ToolButton>
          {#if model.editing && store.movedId(one)}<ToolButton onclick={() => void store.save([{ kind: 'reset', id: store.movedId(one)! }])}>Put back</ToolButton>{/if}
        </div>
      {:else if rows.length === 1 && model.selected[0]}
        {@const only = model.selected[0]}
        {#if only.kind === 'ground'}<div class="actions"><ToolButton href={store.jumpGround(only.at)} label="Jump here in game">Jump here in game</ToolButton></div>{/if}
      {/if}
    {:else}
      <p class="note">Select things to see their stable IDs here, then Copy IDs and paste them in a message. {model.tool === 'box' ? 'Drag a box over the map to select everything in it.' : 'Click a thing, shift-click for more, or shift-drag a box.'}</p>
    {/if}

    {#snippet footer()}
      <Toggle label="Edit mode" checked={model.editing} onchange={on => store.dispatch({ kind: 'edit', on })} />
      {#if model.editing && pending.length}
        <span class="buttons">
          <ToolButton variant="ghost" onclick={() => store.dispatch({ kind: 'discard' })}>Discard</ToolButton>
          <ToolButton variant="primary" disabled={model.status.kind === 'saving'} onclick={() => void store.save(pending)}>Save {pending.length}</ToolButton>
        </span>
      {:else if model.status.text}<span class="hint" class:warn={model.status.kind === 'error'}>{model.status.text}</span>{/if}
    {/snippet}
  </Panel>
  {#if model.status.kind === 'error'}<p class="error" role="alert">{model.status.text}</p>{/if}
</div>
