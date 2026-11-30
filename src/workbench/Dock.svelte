<script lang="ts">
  import { onMount, tick, untrack } from 'svelte';
  import { checkpoint, wantsCheckpoint, type Snapshot } from '../scenario/checkpoint.ts';
  import { RUNS } from '../game/presets.ts';
  import { SPOTS } from '../content/viewpoints.ts';
  import type { State as Departure } from '../sim/departure.ts';
  import type { Model } from '../sim/model.ts';
  import { wildlifeSurfaces, type ForestSession, type WildlifeSession } from './index.ts';
  import { forest } from './scenarios/forest.distribution.ts';
  import { drawPlot, survey } from './plot.ts';
  import { readKnobs } from './surface.ts';
  import Brushes from './Brushes.svelte';
  import type { GroundPreview } from './ground-preview.ts';
  import Knobs from './Knobs.svelte';
  import './dock.css';

  let { model, session, wildlife, editor, viewpoint, target }: { model: Model; session?: ForestSession; wildlife?: WildlifeSession; editor?: GroundPreview; viewpoint: () => string; target: HTMLElement } = $props();
  const params = new URLSearchParams(location.search);
  const selected = params.get('scenario') ?? 'forest.distribution';
  let tab = $state<'surface' | 'model'>(selected === 'forest.distribution' || Object.hasOwn(wildlifeSurfaces, selected) ? 'surface' : 'model');
  let closed = $state(false);
  let knobs = $state.raw(untrack(() => session?.knobs));
  let draft = $state<Record<string, string>>({});
  let canvas = $state<HTMLCanvasElement>();
  let snapshot = $state.raw<Model>(untrack(() => structuredClone(model)));
  let feedback = $state('');
  let captured = $state(false);
  let replayVerdict = $state('');
  let departure = $state.raw<Departure>();
  const distribution = $derived(session && knobs ? survey(session.layout, knobs) : undefined);
  const counts = $derived(Object.fromEntries(distribution?.plotted.map(p => [p.key, p.points.length]) ?? []));
  const total = $derived(Object.values(counts).reduce((a, b) => a + b, 0));
  const scenario = selected === 'world.edit' ? selected : params.get('encounter') ?? params.get('preset') ?? selected;

  $effect(() => {
    if (distribution && canvas && !closed && tab === 'surface') drawPlot(canvas, distribution);
  });

  function captureState() {
    const copy: Snapshot = JSON.parse(JSON.stringify(model));

    if (editor && target.dataset.state) {
      const stroke: Snapshot = JSON.parse(target.dataset.state);

      return stroke;
    }

    if (wildlife) return { scenario: selected, knobs: wildlife.knobs, seed: wildlife.seed, ...wildlife.result, model: copy };

    return { scenario: selected, knobs, planting: knobs && forest.resolve(knobs).planting, counts,
      breakdown: distribution && Object.fromEntries(distribution.breakdown), verdict: session?.result.verdict ?? (replayVerdict || undefined), model: copy };
  }

  async function ready() {
    await tick();
    const saved = captureState();
    target.dataset.state = JSON.stringify(saved);

    if (session) {
      await checkpoint('distribution', saved);
      target.dataset.verdict = session.result.verdict;
    }

    if (wildlife) {
      await checkpoint('temperament', saved);
      target.dataset.verdict = wildlife.result.verdict;
    }

    target.dataset.ready = 'true';
  }

  onMount(() => {
    if (!editor) void ready().catch(error => { target.dataset.error = feedback = String(error); });
    const replay = document.getElementById('game-replay');

    const readVerdict = () => {
      replayVerdict = replay?.dataset.verdict ?? '';

      if (replay?.dataset.departure) departure = JSON.parse(replay.dataset.departure);
    };

    const observer = new MutationObserver(readVerdict);

    if (replay) observer.observe(replay, { attributes: true, attributeFilter: ['data-verdict', 'data-departure'] });
    readVerdict();

    const timer = setInterval(() => {
      if (tab === 'model' && !closed) snapshot = structuredClone(model);
    }, 250);

    return () => { observer.disconnect(); clearInterval(timer); };
  });

  function choose(value: string) {
    const next = new URLSearchParams({ workbench: '1' });

    if (params.has('seed')) next.set('seed', params.get('seed')!);

    if (value === 'world.edit') next.set('at', viewpoint());

    if (value === 'world.edit' || Object.hasOwn(wildlifeSurfaces, value) || value === 'forest.distribution' || value === 'story.bungalow-ending' || value === 'story.village-departure' || value === 'world.walk') next.set('scenario', value);
    else {
      next.set('scenario', 'world.walk');

      if (Object.hasOwn(SPOTS, value)) next.set('preset', value);
      else {
        next.set('encounter', value);
        next.set('run', '1');
      }
    }

    location.search = next.toString();
  }

  function apply() {
    const url = new URL(location.href);
    url.searchParams.delete('knobs');

    for (const [key, value] of Object.entries({ ...(wildlife?.knobs ?? knobs), ...draft })) url.searchParams.set(key, String(value));

    try {
      if (wildlife) {
        readKnobs(wildlife.schema, wildlife.knobs, url.searchParams);
        location.assign(url);

        return;
      }

      if (!session || !knobs) return;
      const next = readKnobs(forest.schema, forest.defaults, url.searchParams);

      if (next.seed !== knobs.seed || next.density !== knobs.density) {
        location.assign(url);

        return;
      }

      history.pushState(null, '', url);
      knobs = next;
      draft = {};
      feedback = '';
      void ready();
    } catch (e) {
      feedback = String(e);
    }
  }

  async function capture() {
    const data = captureState();
    await checkpoint('manual', data);

    if (!wantsCheckpoint('manual')) {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      link.download = selected + '-tick-' + model.tick + '.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }

    captured = true;
    setTimeout(() => captured = false, 1800);
  }
</script>

<svelte:window onpopstate={() => location.reload()} />
<div class="workbench">
  {#if closed}
    <button class="restore" onclick={() => closed = false}>Open workbench</button>
  {/if}
  {#if !closed || editor}
    <aside style:display={closed ? 'none' : undefined} class="dock" aria-label="Temple workbench">
      <header>
        <div class="identity"><span class="mark" aria-hidden="true">T</span>Temple</div>
        <button class="fold" aria-label="Collapse workbench" onclick={() => closed = true}>−</button>
      </header>
      <div class="dock-body">
        <h1>Workbench</h1>
        <label class="picker"><span>Scenario</span>
          <select value={scenario} onchange={e => choose(e.currentTarget.value)}>
            <optgroup label="Control surfaces"><option value="world.edit">Edit World</option><option value="forest.distribution">{forest.title}</option>{#each Object.entries(wildlifeSurfaces) as [id, surface]}<option value={id}>{surface.title}</option>{/each}</optgroup>
            <optgroup label="Game"><option value="world.walk">World walk</option><option value="story.bungalow-ending">Bungalow ending</option><option value="story.village-departure">Village departure</option></optgroup>
            <optgroup label="Viewpoints">{#each Object.entries(SPOTS) as [key, spot]}<option value={key}>{spot.name}</option>{/each}</optgroup>
            <optgroup label="Encounters">{#each Object.values(RUNS) as run}<option value={run.id}>{run.name}</option>{/each}</optgroup>
          </select>
        </label>
        {#if editor}
          <Brushes {editor} {target} active={!closed} />
        {:else}
          <nav aria-label="Inspect">
            {#if session || wildlife}<button aria-pressed={tab === 'surface'} onclick={() => tab = 'surface'}>Control surface</button>{/if}
            <button aria-pressed={tab === 'model'} onclick={() => { snapshot = structuredClone(model); tab = 'model'; }}>Model</button>
          </nav>
          {#if tab === 'surface' && ((session && knobs) || wildlife)}
            <form onsubmit={e => { e.preventDefault(); apply(); }}>
              <Knobs schema={wildlife?.schema ?? forest.schema} values={{...(wildlife?.knobs ?? knobs), ...draft}} change={(key, value) => draft = {...draft, [key]: value}} />
              <button class="apply" disabled={!Object.keys(draft).length}>Apply changes</button>
            </form>
            {#if distribution}
              <details class="breakdown">
                <summary>Placement breakdown</summary>
                <dl>{#each distribution.breakdown as [name, count]}<div><dt>{name}</dt><dd>{count.toLocaleString()}</dd></div>{:else}<dt>No placements in this selection.</dt>{/each}</dl>
              </details>
            {/if}
            {#if wildlife}
              <div class="breakdown"><dl aria-label="Fixed encounter verdict">
                {#each Object.entries(wildlife.result.metrics) as [metric, value]}<div><dt>{metric}</dt><dd>{value ?? '—'}</dd></div>{/each}
              </dl></div>
            {/if}
            <div class="verdict"><b>{(wildlife ?? session)?.result.verdict}</b><span>{(wildlife ?? session)?.result.reason}</span></div>
          {:else}
            <div class="tick"><span>Live snapshot</span><strong>Tick {snapshot.tick}</strong></div>
            <div class="snapshot">
              {#each Object.entries(snapshot) as [name, value]}
                {#if value !== null && typeof value === 'object'}
                  <details><summary>{name}</summary><pre>{JSON.stringify(value, null, 2)}</pre></details>
                {:else}
                  <div class="property"><span>{name}</span><code>{String(value)}</code></div>
                {/if}
              {/each}
            </div>
          {/if}
        {/if}
        {#if departure}
          <dl class="breakdown" aria-label="Village departure">
            <div><dt>Inventory</dt><dd>{departure.inventory.join(', ') || 'empty'}</dd></div>
            <div><dt>Equipped</dt><dd>{departure.equipped ?? 'none'}</dd></div>
            <div><dt>Quest</dt><dd>{departure.quest}</dd></div>
          </dl>
        {/if}
        {#if replayVerdict}<div class="verdict"><span>Replay</span><b>{replayVerdict}</b></div>{/if}
        {#if feedback}<p role="alert">{feedback}</p>{/if}
      </div>
      <footer><a href="./assets.html">Asset library ↗</a><button onclick={capture}>{captured ? 'Captured ✓' : 'Capture'}</button></footer>
    </aside>
    {#if distribution && tab === 'surface'}
      <section class="map-card" aria-label="Placement map">
        <canvas bind:this={canvas} width="360" height="360" aria-label="Placement map, north up"></canvas>
        <div class="map-key"><small>Placement map</small><strong>{total.toLocaleString()}</strong>
          {#each distribution.plotted as group}<div><i style:background={group.color}></i>{group.label}<b>{group.points.length.toLocaleString()}</b></div>{/each}
          <small>↑ N · {distribution.map.span} m</small>
        </div>
      </section>
    {/if}
  {/if}
</div>
