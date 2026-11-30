<script lang="ts">
  import { decimals, splitUnit } from './label.ts';

  let { label, value, min, max, step = 1, unit, entry = false, staged = false, oninput, onchange }: {
    label: string; value: number; min?: number; max?: number; step?: number; unit?: string; entry?: boolean; staged?: boolean;
    oninput?: (value: number) => void; onchange?: (value: number) => void;
  } = $props();

  const parts = $derived(splitUnit(label));
  const suffix = $derived(unit ?? parts[1]);
  const bounded = $derived(min !== undefined && max !== undefined && !entry);
  const span = $derived(bounded ? max! - min! : 1);

  // A knob that straddles zero fills from its middle.
  const centred = $derived(bounded && min! < 0 && max! > 0);
  const at = $derived(bounded ? (value - min!) / span : 0);
  const origin = $derived(centred ? -min! / span : 0);
  const reading = $derived(Number.isFinite(value) ? value.toFixed(decimals(step)).replace('-', '−') : '—');
</script>

{#if bounded}
  <label class="knob" class:staged style:--from="{Math.min(origin, at) * 100}%" style:--to="{Math.max(origin, at) * 100}%" style:--at="{at * 100}%">
    <span class="fill" aria-hidden="true"></span>
    <span class="label">{parts[0]}</span>
    <output class="value">{reading}{#if suffix}<small>{suffix}</small>{/if}</output>
    <input type="range" {min} {max} {step} {value} aria-label={parts[0]}
      oninput={e => oninput?.(e.currentTarget.valueAsNumber)} onchange={e => onchange?.(e.currentTarget.valueAsNumber)} />
  </label>
{:else}
  <label class="knob entry" class:staged>
    <span class="label">{parts[0]}</span>
    <input class="field" type="number" {value} {min} {max} step={step === 1 ? 1 : 'any'} required aria-label={parts[0]}
      oninput={e => oninput?.(e.currentTarget.valueAsNumber)} onchange={e => onchange?.(e.currentTarget.valueAsNumber)} />
    {#if suffix}<small>{suffix}</small>{/if}
  </label>
{/if}

<style>
  .knob { position: relative; display: flex; align-items: center; gap: var(--sp-2); min-height: var(--row); padding: 0 var(--sp-2); border-radius: var(--r-2); background: var(--wash); cursor: ew-resize; overflow: hidden; user-select: none; transition: background var(--dur) var(--ease) }
  .knob:hover { background: var(--wash-hi) }
  .knob:focus-within { outline: 1.5px solid var(--torch-line); outline-offset: 1px }
  .fill { position: absolute; top: 0; bottom: 0; left: var(--from); width: calc(var(--to) - var(--from)); background: var(--torch-wash); transition: background var(--dur) var(--ease) }
  .fill::after { content: ""; position: absolute; top: 0; bottom: 0; left: calc(var(--at) - var(--from) - 1px); width: 2px; background: var(--torch); opacity: 0.8; transition: box-shadow var(--dur) var(--ease), opacity var(--dur) var(--ease) }
  .knob:hover .fill::after { opacity: 1 }
  .knob:active .fill { background: var(--torch-fill) }
  .knob:active .fill::after { box-shadow: var(--torch-glow); opacity: 1 }
  .label { position: relative; flex: 1; min-width: 0; overflow: hidden; color: var(--ink-2); text-overflow: ellipsis; white-space: nowrap; pointer-events: none }
  .knob:hover .label { color: var(--ink) }
  .value { position: relative; font: var(--fs-md) var(--font-num); font-variant-numeric: tabular-nums; pointer-events: none }
  .knob:active .value { color: var(--torch-ink) }
  small { color: var(--ink-3); font: var(--fs-sm) var(--font-num); margin-left: 2px }
  input[type=range] { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: ew-resize }
  .staged::after { content: ""; position: absolute; top: calc(50% - 2px); left: 3px; width: 4px; height: 4px; border-radius: 50%; background: var(--torch) }
  .entry { cursor: text }
  .field { width: 84px; height: 20px; padding: 0; border: 0; background: transparent; color: var(--ink); font: var(--fs-md) var(--font-num); font-variant-numeric: tabular-nums; text-align: right; appearance: textfield; outline: 0 }
  .field::-webkit-inner-spin-button { appearance: none }
</style>
