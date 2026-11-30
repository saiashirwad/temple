<script lang="ts">
  let { label, value = $bindable(), placeholder }: { label: string; value: string; placeholder?: string } = $props();
</script>

<input type="search" bind:value {placeholder} aria-label={label} />

<style>
  input { width: 100%; height: var(--row); padding: 0 var(--sp-2); border: 0; border-radius: var(--r-2); background: var(--wash); color: var(--ink); font: inherit; outline: 0 }
  input::placeholder { color: var(--ink-3) }
  input:focus-visible { background: var(--wash-hi); outline: 1.5px solid var(--torch-line) }
</style>
