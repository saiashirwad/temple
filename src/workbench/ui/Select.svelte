<script lang="ts">
  import type { Snippet } from 'svelte';

  let { label, value, onchange, variant = 'row', staged = false, children }: {
    label: string; value: string; onchange: (value: string) => void; variant?: 'row' | 'title' | 'plain'; staged?: boolean; children: Snippet;
  } = $props();
</script>

{#if variant === 'title' || variant === 'plain'}
  <select class={variant} {value} aria-label={label} onchange={e => onchange(e.currentTarget.value)}>{@render children()}</select>
{:else}
  <label class="row" class:staged>
    <span>{label}</span>
    <select {value} onchange={e => onchange(e.currentTarget.value)}>{@render children()}</select>
  </label>
{/if}

<style>
  select { appearance: none; min-width: 0; border: 0; border-radius: var(--r-2); color: var(--ink); font: inherit; cursor: pointer; outline: 0;
    background: transparent url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='5' fill='none' stroke='%238a8985' stroke-width='1.4'%3E%3Cpath d='m1 1 3 3 3-3'/%3E%3C/svg%3E") no-repeat right 8px center }
  select:focus-visible { outline: 1.5px solid var(--torch-line); outline-offset: 1px }
  :global(option), :global(optgroup) { background: var(--g-2); color: var(--ink) }
  :global(optgroup) { color: var(--ink-3); font-style: normal }
  .row { position: relative; display: flex; align-items: center; gap: var(--sp-2); min-height: var(--row); padding: 0 0 0 var(--sp-2); border-radius: var(--r-2); background: var(--wash); color: var(--ink-2); transition: background var(--dur) var(--ease) }
  .row:hover { background: var(--wash-hi); color: var(--ink) }
  .row span { flex: 1 }
  .row select { height: var(--row); padding: 0 24px 0 var(--sp-2); text-align: right; text-align-last: right; text-transform: capitalize; font: var(--fs-md) var(--font-num) }
  .staged::after { content: ""; position: absolute; top: calc(50% - 2px); left: 3px; width: 4px; height: 4px; border-radius: 50%; background: var(--torch) }
  .title { flex: 1; width: 100%; height: 30px; padding: 0 26px 0 var(--sp-2); font-size: var(--fs-lg); font-weight: 600; text-overflow: ellipsis; transition: background var(--dur) var(--ease) }
  .title:hover { background-color: var(--wash) }
  .plain { height: var(--row); padding: 0 24px 0 var(--sp-2); background-color: var(--wash); color: var(--ink-2); transition: background-color var(--dur) var(--ease), color var(--dur) var(--ease) }
  .plain:hover { background-color: var(--wash-hi); color: var(--ink) }
</style>
