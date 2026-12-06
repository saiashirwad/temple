<script lang="ts">
  // One of the map's symbols or layer swatches, drawn by the same code the map uses, so the legend cannot disagree with it.
  import { drawIcon, drawSwatch } from './icons.ts';
  import type { FeatureKind, LayerId } from './features.ts';

  let { kind, layer, colour = '#ebe6d8', size = 22 }: { kind?: FeatureKind; layer?: LayerId; colour?: string; size?: number } = $props();
  let canvas = $state<HTMLCanvasElement>();

  $effect(() => {
    if (!canvas) return;
    const ratio = devicePixelRatio || 1;
    canvas.width = size * ratio * 1.6;
    canvas.height = size * ratio;
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, size * 1.6, size);

    if (layer) drawSwatch(ctx, layer, size * 1.6, size);
    else if (kind) drawIcon(ctx, kind, size * 0.8, size / 2, size * 0.4, colour);
  });
</script>

<canvas bind:this={canvas} style:width="{size * 1.6}px" style:height="{size}px" aria-hidden="true"></canvas>

<style>
  canvas { flex: none; display: block }
</style>
