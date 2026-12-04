import { type Builder, type V3, P, hex } from '../../render/geo.ts';
import { add, lerp } from './foliage.ts';
import { T } from './town-trees.ts';
import { W } from './wild-trees.ts';
import { shoots, type TreeBuilder } from './tree-shoots.ts';

export function sapling(b: Builder, r: () => number) {
  // Regeneration is of the trees round it, not one kind: in a Ghats forest mostly the forest's
  // own (maruthu, irul, ezhilampala, teak), with the odd wild mango and jack the birds sowed
  const kinds = [T.mango, T.teak, W.laurel, W.irul, W.alstonia, T.jack];
  const leaves = kinds[Math.floor(r() * kinds.length)]!;
  const h = 1.8 + r() * 0.8;
  const tip: V3 = [r() * 0.4, h, r() * 0.5];
  b.sweep(T.barkPale, [[0, -0.1, 0], lerp([0, 0, 0], tip, 0.45), tip], [0.036, 0.021, 0.008], 6);

  for (let i = 0; i < 4; i++) {
    const from = lerp([0, 0, 0], tip, 0.46 + i * 0.16);
    const angle = i * 2.4 + r();
    const end = add(from, [0.38 * Math.cos(angle), 0.28, 0.38 * Math.sin(angle)]);
    b.sweep(T.barkPale, [from, end], [0.015, 0.004], 4);
    shoots(b, r, [{ c: end, r: 0.22 }], T.barkPale, leaves, 0.41);
  }
}

// The snapped face of a windfall: pale and fibrous when fresh, silver-grey after a monsoon or
// two, then dark red-brown as fungi soften it
const SNAP = [0x9b744e, 0x8a6a4a, 0x6e675c, 0x5a3c2a].map(h => ({ color: hex(h), pattern: P.WOOD, roughness: 0.95 }));

export function windfall(b: TreeBuilder, r: () => number) {
  const length = 2.6 + r() * 1.8, radius = 0.17 + r() * 0.17;
  b.fallenTrunk = [length, radius];
  // How long it has lain: an old log settles into the soil, loses its twigs, then its branches
  const age = r();
  const decay = Math.min(SNAP.length - 1, Math.floor(age * SNAP.length));
  const wood = SNAP[decay]!;
  const sink = 0.7 - age * 0.22;
  // Few trunks are straight: a gentle crook, and the far end lying a little lower or higher
  const crook = (r() - 0.5) * 0.3, dip = (r() - 0.5) * 0.08;
  const trunk: V3[] = [[0, radius * sink, 0], [crook, radius * (sink + 0.12), length * 0.42], [0.18 + crook * 0.4, radius * (sink * 0.9) + dip, length]];
  b.sweep(T.bark, trunk, [radius, radius * (0.83 + r() * 0.05), radius * (0.58 + r() * 0.06)], 11);

  // The break: splinters longest on the side that tore last (the top, as it went over)
  const tear = r() * Math.PI * 2;

  for (let i = 0; i < 11; i++) {
    const a = Math.PI * 2 * i / 11, next = a + Math.PI * 2 / 11;
    const base: V3 = [radius * Math.cos(a), trunk[0]![1] + radius * Math.sin(a), 0];
    const rim: V3 = [radius * Math.cos(next), trunk[0]![1] + radius * Math.sin(next), 0];
    const reach = (0.12 + 0.3 * (0.5 + 0.5 * Math.cos(a - tear))) * (1 - age * 0.7);
    b.tri(wood, trunk[0]!, rim, base);
    b.tri(wood, base, rim, add(lerp(base, rim, 0.3 + r() * 0.4), [0, 0, -r() * reach - 0.02]));
  }

  // Fresh: whole branches still reaching up; old: only stubs left where they rotted off
  for (let i = 0, n = age < 0.5 ? 4 : 2 + Math.floor(r() * 3); i < n; i++) {
    const from = lerp(trunk[1]!, trunk[2]!, r());
    const reach = age < 0.5 ? 1 : 0.18 + r() * 0.2;
    const end = add(from, [(r() - 0.5) * 1.3 * reach, (0.2 + r() * 0.44) * reach + radius * 0.4, 0.45 * reach]);
    b.sweep(T.bark, [from, end], [radius * (0.25 + r() * 0.15), radius * (age < 0.5 ? 0.1 : 0.2)], 6);
  }

  // Shelf fungi in tiers on the rotting side: cream Trametes, or the brown Ganoderma brackets
  const shelf = { color: hex(r() < 0.6 ? 0xcfc2a2 : 0x6a4a2e), pattern: P.PLAIN, roughness: 0.8 };

  for (let i = Math.floor(r() * 7); i > 0; i--) {
    const t = 0.15 + r() * 0.75, side = r() < 0.5 ? -1 : 1, a = side * (0.6 + r() * 0.9);
    const c = lerp(trunk[0]!, trunk[2]!, t);
    const w = 0.035 + r() * 0.05;
    b.blob(shelf, [c[0] + Math.sin(a) * radius * 0.98, c[1] + Math.cos(a) * radius * 0.6, c[2]], [w * 0.9, w * 0.22, w], 6, 2);
  }
}

/**
 * A standing dead tree: a bole of 4 to 9 m snapped off in a jagged crown of splinters, a few
 * broken stubs of limb, and bark sloughed off in places to the grey weathered wood beneath.
 * In a Ghats forest one stem in a few dozen stands dead like this.
 */
export function snag(b: TreeBuilder, r: () => number) {
  const height = 4 + r() * 5, radius = 0.16 + r() * 0.16;
  const grey = { color: hex([0x8a8072, 0x7a7266, 0x9a8c78][Math.floor(r() * 3)]!), pattern: P.WOOD, roughness: 0.95 };
  const la = r() * Math.PI * 2, lean = r() * 0.06 * height;
  const at = (t: number): V3 => [Math.sin(la) * lean * t * t, -0.2 + (height + 0.2) * t, Math.cos(la) * lean * t * t];
  const bole = [0, 0.1, 0.35, 0.7, 1].map(at);
  const radii = [radius * 1.35, radius * 1.05, radius * 0.9, radius * 0.76, radius * 0.66];
  b.sweep(T.bark, bole.slice(0, 4), radii.slice(0, 4), 10);
  // The upper bole has lost its bark
  b.sweep(grey, bole.slice(2), radii.slice(2).map(x => x * 0.97), 10);
  // Splinters round the break, each a tall thin triangle of wood
  const top = bole[4]!, rim = radii[4]!;

  for (let i = 0; i < 9; i++) {
    const a = Math.PI * 2 * i / 9, next = a + Math.PI * 2 / 9;
    const p0: V3 = add(top, [rim * Math.cos(a), 0, rim * Math.sin(a)]);
    const p1: V3 = add(top, [rim * Math.cos(next), 0, rim * Math.sin(next)]);
    b.tri(grey, p0, p1, add(lerp(p0, p1, 0.5), [(r() - 0.5) * 0.06, 0.15 + r() * 0.7 * radius * 3, (r() - 0.5) * 0.06]));
    b.tri(grey, p1, p0, top);
  }

  // Stubs of the old limbs
  for (let i = 0; i < 1 + Math.floor(r() * 3); i++) {
    const t = 0.5 + r() * 0.4, a = r() * Math.PI * 2;
    const from = at(t), end = add(from, [Math.cos(a) * (0.4 + r()), 0.3 + r() * 0.6, Math.sin(a) * (0.4 + r())]);
    b.sweep(r() < 0.5 ? grey : T.bark, [from, end], [radius * 0.32, radius * 0.12], 6);
  }
}
