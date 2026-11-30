import { type Builder, type V3, P, hex } from '../../render/geo.ts';
import { add, lerp } from './foliage.ts';
import { T } from './trees.ts';
import { shoots, type TreeBuilder } from './tree-shoots.ts';

export function sapling(b: Builder, r: () => number) {
  const h = 1.8 + r() * 0.8;
  const tip: V3 = [r() * 0.4, h, r() * 0.5];
  b.sweep(T.barkPale, [[0, -0.1, 0], lerp([0, 0, 0], tip, 0.45), tip], [0.036, 0.021, 0.008], 6);

  for (let i = 0; i < 4; i++) {
    const from = lerp([0, 0, 0], tip, 0.46 + i * 0.16);
    const angle = i * 2.4 + r();
    const end = add(from, [0.38 * Math.cos(angle), 0.28, 0.38 * Math.sin(angle)]);
    b.sweep(T.barkPale, [from, end], [0.015, 0.004], 4);
    shoots(b, r, [{ c: end, r: 0.22 }], T.barkPale, T.jack, 0.41);
  }
}

export function windfall(b: TreeBuilder, r: () => number) {
  const length = 2.6 + r() * 1.8, radius = 0.17 + r() * 0.17;
  b.fallenTrunk = [length, radius];
  const wood = { color: hex(0x9b744e), pattern: P.WOOD, roughness: 0.95 };
  const trunk: V3[] = [[0, radius * 0.7, 0], [0.06, radius * 0.84, length * 0.42], [0.18, radius * 0.62, length]];
  b.sweep(T.bark, trunk, [radius, radius * 0.85, radius * 0.61], 11);

  for (let i = 0; i < 11; i++) {
    const a = Math.PI * 2 * i / 11, next = a + Math.PI * 2 / 11;
    const base: V3 = [radius * Math.cos(a), trunk[0]![1] + radius * Math.sin(a), 0];
    const rim: V3 = [radius * Math.cos(next), trunk[0]![1] + radius * Math.sin(next), 0];
    b.tri(wood, trunk[0]!, rim, base);
    b.tri(wood, base, rim, add(lerp(base, rim, 0.45), [0, 0, -r() * 0.34]));
  }

  for (let i = 0; i < 4; i++) {
    const from = lerp(trunk[1]!, trunk[2]!, r());
    const end = add(from, [(r() - 0.5) * 1.3, r() * 0.64, 0.45]);
    b.sweep(T.bark, [from, end], [radius * 0.35, radius * 0.1], 6);
  }
}
