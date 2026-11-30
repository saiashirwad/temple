import { trailAt, TRAIL_LENGTH } from '../world/trail/trail.ts';
import { forest, placementGroups, type ForestKnobs } from './scenarios/forest.distribution.ts';
import type { WorldLayout } from '../world/layout.ts';

export const legend = { trees: ['Trees', '#9fcd94'], far: ['Far trees', '#5b9b86'], plants: ['Plants', '#e1bc72'], grass: ['Grass', '#8b9556'] } as const;

export function survey(layout: WorldLayout, knobs: ForestKnobs) {
  const { map } = forest.resolve(knobs);
  const groups = placementGroups(layout);

  const plotted = Object.entries(legend).map(([key, [label, color]]) => {
    // SAFETY: The legend is keyed by the same four placement groups as the World layout.
    const rows = groups[key as keyof typeof groups];
    const visible = (map.group === 'all' || map.group === key) && (map.grass || key !== 'grass');
    const points = visible ? rows.filter(({ at }) => Math.abs(at[0] - map.x) <= map.span / 2 && Math.abs(at[2] - map.z) <= map.span / 2) : [];

    return { key, label, color, points };
  });

  const breakdown = new Map<string, number>();

  for (const group of plotted) {
    for (const point of group.points) {
      const species = 'length' in point ? point.length : point.specimen?.species ?? ('kind' in point ? point.kind : '');
      const label = species + ' · ' + group.label;
      breakdown.set(label, (breakdown.get(label) ?? 0) + 1);
    }
  }

  return { map, plotted, breakdown: [...breakdown].sort((a, b) => b[1] - a[1]) };
}

export function drawPlot(canvas: HTMLCanvasElement, result: ReturnType<typeof survey>) {
  const { map, plotted } = result;
  const ctx = canvas.getContext('2d')!;
  const size = canvas.width;
  const pixel = (coordinate: number, origin: number) => size * (0.5 + (coordinate - origin) / map.span);
  ctx.fillStyle = '#23332e';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#3a4943';

  for (let i = size / 4; i < size; i += size / 4) {
    ctx.fillRect(i, 0, 1, size);
    ctx.fillRect(0, i, size, 1);
  }

  for (const group of plotted) {
    ctx.fillStyle = group.color;

    for (const { at } of group.points) ctx.fillRect(pixel(at[0], map.x), pixel(at[2], map.z), 1.5, 1.5);
  }

  ctx.strokeStyle = '#f8e4bc';
  ctx.lineWidth = 2;
  ctx.beginPath();

  for (let d = 0; d <= TRAIL_LENGTH; d += 3) {
    const { x, z } = trailAt(d);
    ctx.lineTo(pixel(x, map.x), pixel(z, map.z));
  }

  ctx.stroke();
}
