<script lang="ts">
  import type { Snippet } from 'svelte';

  let { variant = 'plain', type = 'button', pressed, current, disabled = false, label, href, onclick, icon, children }: {
    variant?: 'plain' | 'primary' | 'accent' | 'ghost' | 'icon'; type?: 'button' | 'submit'; pressed?: boolean; current?: boolean; disabled?: boolean; label?: string; href?: string;
    onclick?: (event: MouseEvent) => void; icon?: Snippet; children?: Snippet;
  } = $props();
</script>

{#if href}
  <a class="tool {variant}" {href} aria-label={label}>{#if icon}{@render icon()}{/if}{@render children?.()}</a>
{:else}
  <button class="tool {variant}" {type} {disabled} aria-pressed={pressed} aria-current={current} aria-label={label} title={variant === 'icon' ? label : undefined} {onclick}>
    {#if icon}{@render icon()}{/if}{@render children?.()}
  </button>
{/if}

<style>
  .tool { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: var(--row); padding: 0 var(--sp-3); border: 0; border-radius: var(--r-2); background: var(--wash-hi); color: var(--ink); font: inherit; text-decoration: none; cursor: pointer; transition: background var(--dur) var(--ease), color var(--dur) var(--ease), transform var(--dur) var(--ease) }
  .tool:hover:not(:disabled) { background: rgb(255 255 255 / 0.14) }
  .tool:active:not(:disabled) { transform: translateY(1px) }
  .tool:focus-visible { outline: 1.5px solid var(--torch-line); outline-offset: 1px }
  .tool:disabled { color: var(--ink-3); background: var(--wash); cursor: default }
  .tool[aria-pressed=true], .tool[aria-current=true] { background: var(--torch-wash); color: var(--torch-ink); box-shadow: inset 0 0 0 1px var(--torch-line) }
  .primary { background: var(--torch); color: #21160a; font-weight: 600 }
  .primary:hover:not(:disabled) { background: #ffb866 }
  .primary:disabled { background: var(--wash); color: var(--ink-3) }
  .accent { background: var(--torch-wash); color: var(--torch-ink); box-shadow: inset 0 0 0 1px var(--torch-line) }
  .accent:hover:not(:disabled) { background: var(--torch-fill) }
  .ghost { background: transparent; color: var(--ink-2) }
  .ghost:hover:not(:disabled) { background: var(--wash); color: var(--ink) }
  .icon { width: var(--row); padding: 0; background: transparent; color: var(--ink-2) }
  .icon:hover:not(:disabled) { background: var(--wash); color: var(--ink) }
  .tool :global(svg) { width: 14px; height: 14px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round }
</style>
