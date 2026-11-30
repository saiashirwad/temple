<script lang="ts">
  import type { Snippet } from 'svelte';
  import { splitUnit } from './label.ts';

  let { label, value, unit, swatch, children }: { label: string; value?: string | number | null; unit?: string; swatch?: string; children?: Snippet } = $props();

  const parts = $derived(splitUnit(label));
  const suffix = $derived(unit ?? parts[1]);
</script>

<div class="metric">
  <span class="label">{#if swatch}<i style:background={swatch}></i>{/if}{parts[0]}</span>
  <span class="value">{#if children}{@render children()}{:else}{value ?? '—'}{#if suffix && value != null}<small>{suffix}</small>{/if}{/if}</span>
</div>

<style>
  .metric { display: flex; align-items: baseline; justify-content: space-between; gap: var(--sp-3); min-height: 22px; padding: 0 var(--sp-1); border-bottom: 1px solid var(--hairline) }
  .metric:last-child { border-bottom: 0 }
  .label { display: flex; align-items: center; gap: 6px; color: var(--ink-2); min-width: 0 }
  i { width: 6px; height: 6px; flex: none; border-radius: 50% }
  .value { max-width: 62%; font: var(--fs-md) var(--font-num); font-variant-numeric: tabular-nums; text-align: right; overflow-wrap: anywhere }
  small { margin-left: 2px; color: var(--ink-3); font-size: var(--fs-sm) }
</style>
