<script lang="ts">
  import ToolButton from './ToolButton.svelte';

  interface Item { id: string; label: string; icon?: string }

  let { label, items, value, tiles = false, disabled = false, onpick }: { label: string; items: Item[]; value: string; tiles?: boolean; disabled?: boolean; onpick: (id: string) => void } = $props();
</script>

<div class="palette" class:tiles role="group" aria-label={label} style:--n={items.length}>
  {#each items as item (item.id)}
    <ToolButton pressed={value === item.id} {disabled} onclick={() => onpick(item.id)}>
      {#snippet icon()}{#if item.icon}<svg viewBox="0 0 16 16" aria-hidden="true"><path d={item.icon} /></svg>{/if}{/snippet}
      {item.label}
    </ToolButton>
  {/each}
</div>

<style>
  .palette { display: grid; grid-template-columns: repeat(var(--n), 1fr); gap: 2px; padding: 2px; border-radius: var(--r-2); background: var(--wash) }
  .palette :global(.tool) { min-width: 0; padding: 0 var(--sp-2); background: transparent; color: var(--ink-2); box-shadow: none }
  .palette :global(.tool:hover:not(:disabled)) { background: var(--wash); color: var(--ink) }
  .palette :global(.tool[aria-pressed=true]) { background: var(--wash-hi); color: var(--ink); box-shadow: none }
  .tiles { gap: var(--sp-1); padding: 0; background: transparent }
  .tiles :global(.tool) { flex-direction: column; gap: 3px; min-height: 46px; background: var(--wash); font-size: var(--fs-sm) }
  .tiles :global(.tool svg) { width: 16px; height: 16px }
  .tiles :global(.tool[aria-pressed=true]) { background: var(--torch-wash); color: var(--torch-ink); box-shadow: inset 0 0 0 1px var(--torch-line) }
</style>
