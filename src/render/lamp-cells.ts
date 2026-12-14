// Fixed lamps can flicker, but the cells their light reaches never change.
import { lighting } from '@typegpu/kit';
import { d, std, tgpu, type TgpuRoot } from 'typegpu';
import type { Lamp } from './flicker.ts';

const metres = 4;

export function lampCells(lamps: readonly Pick<Lamp, 'position' | 'range'>[], slots: number[], moving: number[]) {
  const bounds = (axis: 0 | 2) => {
    const low = Math.floor(Math.min(...lamps.map(l => l.position[axis] - l.range)) / metres);
    const high = Math.floor(Math.max(...lamps.map(l => l.position[axis] + l.range)) / metres);

    return { origin: low * metres, size: high - low + 1 };
  };

  const x = bounds(0), z = bounds(2);
  const cells: number[][] = Array.from({ length: x.size * z.size }, () => []);

  lamps.forEach(({ position, range }, i) => {
    const px = position[0] - x.origin, pz = position[2] - z.origin;

    for (let row = Math.floor((pz - range) / metres); row <= Math.floor((pz + range) / metres); row++) {
      for (let col = Math.floor((px - range) / metres); col <= Math.floor((px + range) / metres); col++) {
        cells[row * x.size + col]!.push(slots[i]!);
      }
    }
  });
  // Adjacent offsets delimit one cell's slots. The moving lights follow the last cell.
  const data = new Uint32Array(cells.length + 1 + cells.reduce((n, cell) => n + cell.length, 0) + moving.length);
  let next = cells.length + 1;
  cells.forEach((cell, i) => {
    data[i] = next;
    data.set(cell, next);
    next += cell.length;
  });
  data[cells.length] = next;
  data.set(moving, next);

  return { x, z, data, next };
}

export function createLampCells(root: TgpuRoot, lamps: Lamp[], slots: number[], moving: number[]) {
  const { x, z, data, next } = lampCells(lamps, slots, moving);
  const buffer = root.createBuffer(d.arrayOf(d.u32, data.length), mapped => mapped.write(data)).$usage('storage');
  const list = buffer.as('readonly');
  const origin = d.vec2f(x.origin, z.origin);
  const size = d.vec2f(x.size, z.size);
  const count = moving.length;

  const range = tgpu.fn([d.vec3f, d.u32], lighting.Span)((position, r) => {
    'use gpu';

    if (r === 1) return lighting.Span({ first: next, count });
    const cell = std.floor((position.xz - origin) / metres);

    if (cell.x < 0 || cell.y < 0 || cell.x >= size.x || cell.y >= size.y) return lighting.Span({ first: 0, count: 0 });
    const i = d.u32(cell.y * size.x + cell.x);
    const first = list.$[i]!;

    return lighting.Span({ first, count: list.$[i + 1]! - first });
  });

  const slot = tgpu.fn([d.u32], d.u32)(i => {
    'use gpu';

    return list.$[i]!;
  });

  return { buffer, candidates: { ranges: 2, range, slot } };
}
