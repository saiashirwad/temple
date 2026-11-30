<script lang="ts">
  import type { Snippet } from 'svelte';

  let { label, header, footer, children }: { label: string; header?: Snippet; footer?: Snippet; children: Snippet } = $props();
</script>

<aside class="panel" aria-label={label}>
  {#if header}<header>{@render header()}</header>{/if}
  <div class="body">{@render children()}</div>
  {#if footer}<footer>{@render footer()}</footer>{/if}
</aside>

<style>
  .panel {
    display: flex; flex-direction: column; max-height: inherit; overflow: hidden; border: 1px solid var(--hairline); border-radius: var(--r-3);
    background: var(--glass); backdrop-filter: var(--blur); box-shadow: var(--shadow);
    transition: background var(--dur) var(--ease), border-color var(--dur) var(--ease);
  }
  .panel:hover, .panel:focus-within { background: var(--glass-hi); border-color: var(--hairline-hi) }
  header, footer { display: flex; align-items: center; gap: var(--sp-2); padding: var(--sp-2) var(--sp-3) }
  header { border-bottom: 1px solid var(--hairline) }
  footer { justify-content: space-between; border-top: 1px solid var(--hairline) }
  .body { display: flex; flex-direction: column; gap: var(--sp-3); padding: var(--sp-3); overflow: auto; scrollbar-width: thin; scrollbar-color: var(--g-5) transparent }
</style>
