<script lang="ts">
  import { onMount, tick, untrack } from 'svelte';
  import { checkpoint, wantsCheckpoint, type Snapshot } from '../scenario/checkpoint.ts';
  import { RUNS } from '../game/presets.ts';
  import { SPOTS } from '../content/viewpoints.ts';
  import type { State as Departure } from '../sim/departure.ts';
  import type { Model } from '../sim/model.ts';
  import type { ForestSession, WildlifeSession } from './index.ts';
  import { wildlifeSurfaces, type Judgement } from './wildlife.ts';
  import { nightLook } from './scenarios/night.look.ts';
  import { forest } from './scenarios/forest.distribution.ts';
  import { drawPlot, survey } from './plot.ts';
  import { readKnobs, type KnobValues } from './surface.ts';
  import { livePreview } from './preview.ts';
  import Brushes from './Brushes.svelte';
  import type { GroundPreview } from './ground-preview.ts';
  import Knobs from './Knobs.svelte';
  import Metric from './ui/Metric.svelte';
  import Palette from './ui/Palette.svelte';
  import Panel from './ui/Panel.svelte';
  import Section from './ui/Section.svelte';
  import Select from './ui/Select.svelte';
  import ToolButton from './ui/ToolButton.svelte';
  import Verdict from './ui/Verdict.svelte';
  import './ui/tokens.css';
  import './dock.css';

  let { model, session, wildlife, editor, night, applyNight, readNight, viewpoint, target }: {
    model: Model;
    session?: ForestSession;
    wildlife?: WildlifeSession;
    editor?: GroundPreview;
    night?: typeof nightLook.defaults;
    applyNight: (values: ReturnType<typeof nightLook.resolve>) => void;
    readNight: () => Promise<ReturnType<typeof nightLook.resolve>>;
    viewpoint: () => string;
    target: HTMLElement;
  } = $props();

  const params = new URLSearchParams(location.search);
  const selected = params.get('scenario') ?? 'forest.distribution';
  let tab = $state<'surface' | 'model'>(selected === 'night.look' || selected === 'forest.distribution' || Object.hasOwn(wildlifeSurfaces, selected) ? 'surface' : 'model');
  let closed = $state(false);
  let knobs = $state.raw(untrack(() => session?.knobs));
  let nightKnobs = $state.raw(untrack(() => night));
  let nightResult = $state<ReturnType<typeof nightLook.scenario>>();
  let values = $state.raw<KnobValues>(untrack(() => ({ ...(night ?? wildlife?.knobs ?? session?.knobs) })));
  let canvas = $state<HTMLCanvasElement>();
  let snapshot = $state.raw<Model>(untrack(() => structuredClone(model)));
  let feedback = $state('');
  let captured = $state(false);
  let replayVerdict = $state('');
  let departure = $state.raw<Departure>();
  let judgement = $state.raw<Judgement | undefined>(untrack(() => wildlife?.result));
  let preview: ReturnType<typeof livePreview> | undefined;
  const distribution = $derived(session && knobs ? survey(session.layout, knobs) : undefined);
  const counts = $derived(Object.fromEntries(distribution?.plotted.map(p => [p.key, p.points.length]) ?? []));
  const total = $derived(Object.values(counts).reduce((a, b) => a + b, 0));
  const scenario = selected === 'night.look' || selected === 'world.edit' ? selected : params.get('encounter') ?? params.get('preset') ?? selected;

  // The seed and density decide the layout and the wildlife drives are fixed at boot. Those wait for a restart.
  const restartKeys = untrack(() => night ? [] : Object.keys(wildlife?.knobs ?? { seed: 0, density: 0 }));
  const committed: KnobValues = $derived({ ...(wildlife?.knobs ?? knobs) });
  const staged = $derived(restartKeys.filter(key => String(values[key]) !== String(committed[key])));
  const metrics = $derived(Object.entries(judgement?.metrics ?? {}));

  $effect(() => {
    if (distribution && canvas && !closed && tab === 'surface') drawPlot(canvas, distribution);
  });

  function captureState() {
    const copy: Snapshot = JSON.parse(JSON.stringify(model));

    if (editor && target.dataset.state) {
      const stroke: Snapshot = JSON.parse(target.dataset.state);

      return stroke;
    }

    if (nightKnobs) return { scenario: selected, knobs: nightKnobs, look: nightLook.resolve(nightKnobs), ...nightResult, model: copy };

    if (wildlife) return { scenario: selected, knobs: wildlife.knobs, seed: wildlife.seed, ...wildlife.result, model: copy };

    return { scenario: selected, knobs, planting: knobs && forest.resolve(knobs).planting, counts,
      breakdown: distribution && Object.fromEntries(distribution.breakdown), verdict: session?.result.verdict ?? (replayVerdict || undefined), model: copy };
  }

  async function ready() {
    await tick();

    if (nightKnobs) {
      const expected = nightKnobs;
      const installed = await readNight();

      if (expected !== nightKnobs) return;
      nightResult = nightLook.scenario(installed, nightLook.resolve(expected));
    }

    const saved = captureState();
    target.dataset.state = JSON.stringify(saved);

    if (nightResult) {
      await checkpoint('night', saved);
      target.dataset.verdict = nightResult.verdict;
    }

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

    if (wildlife) preview = livePreview(wildlife.id, wildlife.seed, result => judgement = result, message => feedback = message);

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

    return () => { observer.disconnect(); clearInterval(timer); preview?.stop(); };
  });

  function choose(value: string) {
    const next = new URLSearchParams({ workbench: '1' });

    if (params.has('seed')) next.set('seed', params.get('seed')!);

    if (value === 'world.edit' || value === 'night.look') next.set('at', viewpoint());

    if (value === 'night.look' || value === 'world.edit' || Object.hasOwn(wildlifeSurfaces, value) || value === 'forest.distribution' || value === 'story.bungalow-ending' || value === 'story.village-departure' || value === 'world.walk') next.set('scenario', value);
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

  /** A knob moved. Map knobs reach the World at once, and the wildlife trials re-run for the new drives. */
  function move(key: string, value: string | number | boolean) {
    values = { ...values, [key]: value };

    if (nightKnobs) {
      nightKnobs = nightLook.schema.parse(values);
      applyNight(nightLook.resolve(nightKnobs));
    } else if (wildlife) preview?.ask(values);
    else if (!restartKeys.includes(key)) knobs = forest.schema.parse({ ...knobs, [key]: value });
  }

  /** The pointer lifted: record the live knobs in the address and observe the settled state. */
  function settle(key: string) {
    if (wildlife || restartKeys.includes(key)) return;
    const url = new URL(location.href);
    url.searchParams.delete('knobs');

    for (const [name, value] of Object.entries(nightKnobs ?? { ...knobs })) url.searchParams.set(name, String(value));
    history.pushState(null, '', url);
    feedback = '';
    void ready().catch(error => { target.dataset.error = feedback = String(error); });
  }

  function restart() {
    const url = new URL(location.href);
    url.searchParams.delete('knobs');

    for (const [key, value] of Object.entries(values)) url.searchParams.set(key, String(value));

    try {
      if (wildlife) readKnobs(wildlife.schema, wildlife.knobs, url.searchParams);
      else readKnobs(forest.schema, forest.defaults, url.searchParams);
      location.assign(url);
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
<div class="wb">
  {#if closed}
    <div class="restore">
      <ToolButton variant="icon" label="Open workbench" onclick={() => closed = false}>
        {#snippet icon()}<svg viewBox="0 0 16 16"><path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" /><circle cx="10" cy="4.5" r="1.4" /><circle cx="5.5" cy="8" r="1.4" /><circle cx="11" cy="11.5" r="1.4" /></svg>{/snippet}
      </ToolButton>
    </div>
  {/if}
  {#if !closed || editor}
    <div class="dock" style:display={closed ? 'none' : undefined}>
      <Panel label="Temple workbench">
        {#snippet header()}
          <Select variant="title" label="Scenario" value={scenario} onchange={choose}>
            <optgroup label="Control surfaces"><option value="night.look">{nightLook.title}</option><option value="world.edit">Edit World</option><option value="forest.distribution">{forest.title}</option>{#each Object.entries(wildlifeSurfaces) as [id, surface]}<option value={id}>{surface.title}</option>{/each}</optgroup>
            <optgroup label="Game"><option value="world.walk">World walk</option><option value="story.bungalow-ending">Bungalow ending</option><option value="story.village-departure">Village departure</option></optgroup>
            <optgroup label="Viewpoints">{#each Object.entries(SPOTS) as [key, spot]}<option value={key}>{spot.name}</option>{/each}</optgroup>
            <optgroup label="Encounters">{#each Object.values(RUNS) as run}<option value={run.id}>{run.name}</option>{/each}</optgroup>
          </Select>
          <ToolButton variant="icon" label="Collapse workbench" onclick={() => closed = true}>
            {#snippet icon()}<svg viewBox="0 0 16 16"><path d="M3.5 8h9" /></svg>{/snippet}
          </ToolButton>
        {/snippet}
        {#if departure}
          <div class="rows" role="group" aria-label="Village departure">
            <Metric label="Inventory" value={departure.inventory.join(', ') || '—'} />
            <Metric label="Equipped" value={departure.equipped ?? '—'} />
            <Metric label="Quest" value={departure.quest} />
          </div>
        {/if}
        {#if replayVerdict}<Metric label="Replay"><Verdict verdict={replayVerdict} /></Metric>{/if}
        {#if editor}
          <Brushes {editor} {target} active={!closed} />
        {:else}
          {#if session || wildlife || nightKnobs}
            <Palette label="Inspect" items={[{ id: 'surface', label: 'Control surface' }, { id: 'model', label: 'Model' }]} value={tab}
              onpick={id => { snapshot = structuredClone(model); tab = id === 'model' ? 'model' : 'surface'; }} />
          {/if}
          {#if tab === 'surface' && ((session && knobs) || wildlife || nightKnobs)}
            <form class="knobs" onsubmit={e => { e.preventDefault(); if (staged.length) restart(); }}>
              <Knobs schema={nightKnobs ? nightLook.schema : wildlife?.schema ?? forest.schema} {values} {staged} input={move} commit={settle} />
              {#if staged.length}<ToolButton variant="accent" type="submit">Restart to apply</ToolButton>{/if}
            </form>
            {#if nightResult}
              <Metric label="Verdict"><Verdict verdict={nightResult.verdict} /></Metric>
              {#if nightResult.verdict === 'fail'}<p class="alert">{nightResult.reason}</p>{/if}
            {/if}
            {#if distribution && session}
              <Section title="Placements" collapsible open={false}>
                {#snippet aside()}{total.toLocaleString()}{/snippet}
                <div class="rows">
                  {#each distribution.breakdown as [name, count]}<Metric label={name} value={count.toLocaleString()} />{:else}<Metric label="None in this selection" />{/each}
                </div>
              </Section>
              <Metric label="Verdict"><Verdict verdict={session.result.verdict} /></Metric>
              {#if session.result.verdict === 'fail'}<p class="alert">{session.result.reason}</p>{/if}
            {/if}
            {#if wildlife && judgement}
              {@const outcome = judgement.verdict}
              <Section title="Verdict">
                {#snippet aside()}<Verdict verdict={outcome} />{/snippet}
                <div class="rows" aria-label="Encounter verdict">
                  {#each metrics as [metric, value]}<Metric label={metric} {value} />{/each}
                </div>
              </Section>
            {/if}
          {:else}
            <div class="rows">
              {#each Object.entries(snapshot) as [name, value]}
                {#if value !== null && typeof value === 'object'}
                  <Section title={name} collapsible open={false}><pre>{JSON.stringify(value, null, 2)}</pre></Section>
                {:else}
                  <Metric label={name} value={typeof value === 'number' ? String(Number(value.toFixed(3))) : String(value)} />
                {/if}
              {/each}
            </div>
          {/if}
        {/if}
        {#if feedback}<p class="alert" role="alert">{feedback}</p>{/if}
        {#snippet footer()}
          <ToolButton variant="ghost" href="./assets.html">Asset library</ToolButton>
          <ToolButton onclick={capture}>{captured ? 'Captured ✓' : 'Capture'}</ToolButton>
        {/snippet}
      </Panel>
    </div>
    {#if distribution && tab === 'surface'}
      <div class="map">
        <Panel label="Placement map">
          <div class="plot">
            <canvas bind:this={canvas} width="360" height="360" aria-label="Placement map, north up"></canvas>
            <div class="key">
              <Metric label="Total" value={total.toLocaleString()} />
              {#each distribution.plotted as group}<Metric label={group.label} value={group.points.length.toLocaleString()} swatch={group.color} />{/each}
              <small>↑N · {distribution.map.span} m</small>
            </div>
          </div>
        </Panel>
      </div>
    {/if}
  {/if}
</div>
