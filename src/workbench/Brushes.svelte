<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { cameras } from '@typegpu/kit';
  import { authored } from '../world/authored-ground.ts';
  import { checkpoint } from '../scenario/checkpoint.ts';
  import { applyBrush, editedHeight, edits, fields, type Brush } from './scenarios/world.edit.ts';
  import type { GroundPreview } from './ground-preview.ts';
  import Knobs from './Knobs.svelte';
  import type { KnobValues } from './surface.ts';
  import Knob from './ui/Knob.svelte';
  import Palette from './ui/Palette.svelte';
  import ToolButton from './ui/ToolButton.svelte';

  let { editor, target, active }: { editor: GroundPreview; target: HTMLElement; active: boolean } = $props();
  let tool = $state<Brush['tool']>('terrain');

  const tools = [
    { id: 'terrain', label: 'Terrain', icon: 'M1.5 13 5.5 5.5l3 4.5 2-3 3.5 6z' },
    { id: 'vegetation', label: 'Vegetation', icon: 'M8 14V8.5M8 10C8 7 5.5 5.5 2.5 5.5c0 3 1.5 4.5 5.5 4.5M8 8.5c0-3 2-5 5.5-5 0 3.5-2 5-5.5 5' },
    { id: 'path', label: 'Path wear', icon: 'M5 14.5c-2-3 6-3.5 6-7S6 5.5 7 1.5' },
  ];

  const defaults = {
    terrain: { mode: 'raise', radius: 4, strength: 1 },
    vegetation: { target: 'ferns', radius: 4, strength: 1 },
    path: { radius: 8, strength: 1 },
  };

  let knobs = $state<KnobValues>({ ...defaults.terrain });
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

<Palette label="Brush" tiles items={tools} value={tool} disabled={busy} onpick={id => select(id === 'terrain' || id === 'vegetation' || id === 'path' ? id : tool)} />
<form class="brush" onsubmit={e => { e.preventDefault(); void paint(); }}>
  <fieldset disabled={busy}>
    <Knobs schema={fields[tool]} values={knobs} input={(key, value) => knobs = { ...knobs, [key]: value }} />
    <div class="centre">
      <Knob label="X" unit="m" value={x} min={-480} max={480} step={0.1} entry oninput={value => x = value} />
      <Knob label="Z" unit="m" value={z} min={-480} max={480} step={0.1} entry oninput={value => z = value} />
    </div>
    <ToolButton type="submit">Apply brush</ToolButton>
  </fieldset>
</form>
<p class="hint">Alt-click the ground to paint.</p>
<ToolButton variant="primary" disabled={busy || !strokes.length} onclick={save}>Save{strokes.length ? ' · ' + strokes.length + (strokes.length === 1 ? ' stroke' : ' strokes') : ''}</ToolButton>
{#if feedback}<p class="alert" role="alert">{feedback}</p>{/if}
{#if active}<svg use:overGame class="wb footprint" aria-hidden="true"><path d={outline} /></svg>{/if}

<style>
  fieldset { display: flex; flex-direction: column; gap: var(--sp-1); margin: 0; padding: 0; border: 0 }
  .brush { display: contents }
  .centre { display: grid; grid-template-columns: 1fr 1fr; gap: var(--sp-1) }
  .hint { margin: 0; color: var(--ink-3); font-size: var(--fs-sm) }
  .alert { margin: 0; color: var(--alarm); overflow-wrap: anywhere }
  .footprint { position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; z-index: 20 }
  path { fill: none; stroke: var(--torch-ink); stroke-width: 1.5; stroke-dasharray: 6 4 }
</style>
