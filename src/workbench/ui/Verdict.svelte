<script lang="ts">
  let { verdict }: { verdict: string } = $props();
</script>

<b class="verdict" data-verdict={verdict}>{verdict}</b>

<style>
  .verdict { display: inline-flex; align-items: center; gap: 5px; padding: 1px 7px 1px 6px; border-radius: 99px; background: var(--wash-hi); color: var(--ink); font: 600 var(--fs-xs) var(--font-ui); letter-spacing: 0.08em; text-transform: uppercase }
  .verdict::before { content: ""; width: 5px; height: 5px; border-radius: 50%; background: currentColor }
  .verdict[data-verdict=fail] { background: var(--alarm-wash); color: var(--alarm) }
</style>
