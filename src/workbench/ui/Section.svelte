<script lang="ts">
  import type { Snippet } from 'svelte';

  let { title, open = true, collapsible = false, aside, children }: { title: string; open?: boolean; collapsible?: boolean; aside?: Snippet; children: Snippet } = $props();
</script>

{#if collapsible}
  <details class="section" {open}>
    <summary><span class="chevron" aria-hidden="true"></span><h3>{title}</h3>{#if aside}<span class="aside">{@render aside()}</span>{/if}</summary>
    <div class="content">{@render children()}</div>
  </details>
{:else}
  <section class="section">
    <div class="heading"><h3>{title}</h3>{#if aside}<span class="aside">{@render aside()}</span>{/if}</div>
    <div class="content">{@render children()}</div>
  </section>
{/if}

<style>
  .section { display: flex; flex-direction: column; gap: var(--sp-1) }
  .heading, summary { display: flex; align-items: center; gap: var(--sp-2); min-height: 20px }
  summary { cursor: pointer; list-style: none; margin: 0 calc(var(--sp-1) * -1); padding: 0 var(--sp-1); border-radius: var(--r-1) }
  summary::-webkit-details-marker { display: none }
  summary:hover { background: var(--wash) }
  summary:focus-visible { outline: 1.5px solid var(--torch-line) }
  h3 { margin: 0; color: var(--ink-2); font-size: var(--fs-sm); font-weight: 600; letter-spacing: 0.02em }
  .aside { margin-left: auto; color: var(--ink-3); font: var(--fs-sm) var(--font-num); font-variant-numeric: tabular-nums }
  .chevron { width: 5px; height: 5px; border-right: 1.5px solid var(--ink-3); border-bottom: 1.5px solid var(--ink-3); transform: rotate(-45deg); transition: transform var(--dur) var(--ease) }
  details[open] > summary .chevron { transform: rotate(45deg) }
  .content { display: flex; flex-direction: column }
</style>
