<script lang="ts">
  let { label, checked, onchange }: { label: string; checked: boolean; onchange: (checked: boolean) => void } = $props();
</script>

<label class="toggle">
  <span>{label}</span>
  <input type="checkbox" role="switch" {checked} onchange={e => onchange(e.currentTarget.checked)} />
  <i aria-hidden="true"></i>
</label>

<style>
  .toggle { display: flex; align-items: center; gap: var(--sp-2); min-height: var(--row); padding: 0 var(--sp-2); border-radius: var(--r-2); background: var(--wash); color: var(--ink-2); cursor: pointer; transition: background var(--dur) var(--ease) }
  .toggle:hover { background: var(--wash-hi); color: var(--ink) }
  .toggle:focus-within { outline: 1.5px solid var(--torch-line); outline-offset: 1px }
  span { flex: 1 }
  input { position: absolute; opacity: 0; pointer-events: none }
  i { position: relative; width: 24px; height: 14px; border-radius: 7px; background: var(--g-4); transition: background var(--dur) var(--ease) }
  i::after { content: ""; position: absolute; top: 2px; left: 2px; width: 10px; height: 10px; border-radius: 50%; background: var(--g-8); transition: transform var(--dur) var(--ease), background var(--dur) var(--ease) }
  input:checked + i { background: var(--torch-fill) }
  input:checked + i::after { transform: translateX(10px); background: var(--torch); box-shadow: var(--torch-glow) }
</style>
