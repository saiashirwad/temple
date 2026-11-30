<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { cameras } from '@typegpu/kit';
  import { authored } from '../world/authored-ground.ts';
  import { checkpoint } from '../scenario/checkpoint.ts';
  import { applyBrush, editedHeight, edits, fields, type Brush } from './scenarios/world.edit.ts';
  import type { GroundPreview } from './ground-preview.ts';
  import Knobs from './Knobs.svelte';

  let { editor, target, active }: { editor: GroundPreview; target: HTMLElement; active: boolean } = $props();
  let tool = $state<Brush['tool']>('terrain');
  const labels = { terrain: 'Terrain', vegetation: 'Vegetation', path: 'Path wear' };

  const defaults = {
    terrain: { mode: 'raise', radius: 4, strength: 1 },
    vegetation: { target: 'ferns', radius: 4, strength: 1 },
    path: { radius: 8, strength: 1 },
  };

  let knobs = $state<Record<string, string | number>>({ ...defaults.terrain });
  let data = $state.raw(authored);
  let strokes = $state.raw<Brush[]>([]);
  let busy = $state(false);
  let feedback = $state('');
  let outline = $state('');
  let x = $state(0), z = $state(0);

  const revision = crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(authored)))
    .then(bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join(''));

  function select(next: Brush['tool']) {
    tool = next;
    knobs = { ...defaults[next] };
  }

  async function apply(brush: Brush) {
    if (strokes.length === 128) throw new Error('Save these strokes before painting more.');
    const next = applyBrush(data, brush);
    const result = await editor.apply(next, brush);
    data = next;
    strokes = [...strokes, brush];
    const { centre, tool: applied, ...values } = brush;
    tool = applied;
    [x, z] = centre;
    knobs = values;
    feedback = '';

    const state = { scenario: 'world.edit', brush, stroke: strokes.length, result, centreHeight: editedHeight(data, x, z),
      heightSamples: Object.keys(data.heights).length, maskCells: Object.values(data.masks).map(grid => Object.keys(grid).length) };

    target.dataset.state = JSON.stringify(state);
    await tick();
    await checkpoint(brush.tool + '-' + strokes.length, state);
  }

  async function paint() {
    if (busy) return;
    busy = true;

    try {
      const parsed = edits.parse([{ tool, ...knobs, centre: [x, z] }]);
      await apply(parsed[0]);
    } catch (error) {
      feedback = String(error);
    } finally {
      busy = false;
    }
  }

  function pick(u: number, v: number) {
    const ray = { origin: [0, 0, 0], direction: [0, 0, 0] };
    const point = [0, 0, 0];
    editor.view.rayAt(u, v, ray);

    if (cameras.hitHeight(ray, (x, z) => editedHeight(data, x, z), point, { reach: 150 }) === undefined) return false;
    x = Math.round(point[0] * 10) / 10;
    z = Math.round(point[2] * 10) / 10;

    return true;
  }

  onMount(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('body > canvas')!;

    const click = (event: MouseEvent) => {
      if (!active || !event.altKey) return;
      event.stopImmediatePropagation();
      event.preventDefault();

      if (busy) return;
      const rect = canvas.getBoundingClientRect();

      if (pick((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height)) void paint();
      else feedback = 'Aim at ground within 150 m.';
    };

    canvas.addEventListener('click', click, true);

    const interval = setInterval(() => {
      if (!active) return;
      const rect = canvas.getBoundingClientRect();
      const points: string[] = [];
      const point = [0, 0, 0];
      let pen = false;

      for (let i = 0; i <= 72; i++) {
        const angle = i * Math.PI / 36;
        const px = x + Number(knobs.radius) * Math.cos(angle), pz = z + Number(knobs.radius) * Math.sin(angle);
        const visible = editor.view.projectAt([px, editedHeight(data, px, pz) + 0.06, pz], point) && point[2] >= 0;

        if (visible) points.push((pen ? 'L' : 'M') + (rect.left + rect.width * point[0]).toFixed(1) + ' ' + (rect.top + rect.height * point[1]).toFixed(1));
        pen = visible;
      }

      outline = points.join(' ');
    }, 80);

    async function start() {
      const params = new URLSearchParams(location.search);
      x = Math.round(editor.view.pose.target[0]);
      z = Math.round(editor.view.pose.target[2]);
      pick(0.5, 0.62);

      if (params.has('edits')) {
        busy = true;

        for (const brush of edits.parse(JSON.parse(params.get('edits')!))) await apply(brush);
        busy = false;
        target.dataset.verdict = 'pass';
      }

      target.dataset.revision = await revision;
      target.dataset.ready = 'true';
    }

    void start().catch(error => { busy = false; target.dataset.error = feedback = String(error); });

    return () => { clearInterval(interval); canvas.removeEventListener('click', click, true); };
  });

  function overGame(node: SVGSVGElement) {
    document.body.append(node);

    return { destroy: () => node.remove() };
  }

  async function save() {
    busy = true;

    const previousUrl = location.href;
    const url = new URL(previousUrl);
    const pose = editor.view.pose;
    url.searchParams.delete('edits');
    url.searchParams.delete('preset');
    url.searchParams.set('at', [pose.target[0], pose.target[2], pose.yaw, pose.pitch, Math.max(0.5, pose.target[1] - editedHeight(data, pose.target[0], pose.target[2]))].join(','));
    // A Vite reload can arrive before the write response. Restore the pose without replaying the list.
    history.replaceState(null, '', url);

    try {
      const response = await fetch(import.meta.env.BASE_URL + '@temple/world-edits', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ edits: strokes, revision: await revision }) });

      if (!response.ok) throw new Error(await response.text());
      location.reload();
    } catch (error) {
      history.replaceState(null, '', previousUrl);
      feedback = String(error);
      busy = false;
    }
  }
</script>

<nav aria-label="Brush">
  {#each Object.entries(labels) as [id, label]}
    <button disabled={busy} aria-pressed={tool === id} onclick={() => select(id as Brush['tool'])}>{label}</button>
  {/each}
</nav>
<form onsubmit={e => { e.preventDefault(); void paint(); }}>
  <fieldset disabled={busy}>
    <Knobs schema={fields[tool]} values={knobs} change={(key, value) => knobs = { ...knobs, [key]: key === 'radius' || key === 'strength' ? Number(value) : value }} />
    <label class="knob"><span>Centre X (m)</span><input type="number" required min="-480" max="480" step="any" bind:value={x} /></label>
    <label class="knob"><span>Centre Z (m)</span><input type="number" required min="-480" max="480" step="any" bind:value={z} /></label>
    <button class="apply">Apply brush</button>
  </fieldset>
</form>
<p class="hint">Alt-click the ground to paint. Collapse the workbench to walk.</p>
<button class="apply" disabled={busy || !strokes.length} onclick={save}>Save{strokes.length ? ' · ' + strokes.length + (strokes.length === 1 ? ' stroke' : ' strokes') : ''}</button>
{#if feedback}<p role="alert">{feedback}</p>{/if}
{#if active}<svg use:overGame class="footprint" aria-hidden="true"><path d={outline} /></svg>{/if}

<style>
  fieldset { margin: 0; padding: 0; border: 0 }
  .hint { color: var(--muted); font-size: 12px }
  .footprint { position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; z-index: 20 }
  path { fill: none; stroke: #f4d686; stroke-width: 1.5; stroke-dasharray: 6 4 }
</style>
