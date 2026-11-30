import { Builder, type Mat } from '../../render/geo.ts';
import { treeForms, type TreeSpecies } from '../../content/trees.ts';
import { SPRAY, speciesOrder, leafSpray } from './leaf-spray.ts';
import { add, crs, lerp, nrm, sc, type Clump } from './foliage.ts';

export class TreeBuilder extends Builder {
  constructor(readonly species: TreeSpecies) { super(true); }
  override model(): ReturnType<Builder['model']> {
    const model = super.model();
    const painted = model.meshes.some(mesh => mesh.extra!.pat![0]! >= SPRAY);

    if (!painted) return model;

    return { images: [leafSpray(this.species)], meshes: model.meshes.map(mesh => mesh.extra!.pat![0]! < SPRAY ? mesh : {
      ...mesh, material: { ...mesh.material, alpha: 'mask', alphaCutoff: 0.36, textures: { color: { image: 0 } } },
    }) };
  }
}

/** Scaffold ends divide into fans of woody shoots. Leaves grow along the curved
 * shoot axis on folded cutout cards, with progressively shorter terminal blades. */
export function shoots(b: Builder, r: () => number, clumps: Clump[], bark: Mat, leaves: Mat[], droop: number) {
  if (!(b instanceof TreeBuilder)) throw new Error('Tree shoots require a species');
  const f = treeForms[b.species];

  for (const clump of clumps) {
    const scale = clump.s ?? [1, 0.82, 1];
    const phase = r() * Math.PI * 2;
    const count = Math.ceil((7 + clump.r * 6) * f.density);

    for (let i = 0; i < count; i++) {
      const a = phase + i * 2.39996 + r() * 0.42;
      const lift = i / count * 1.8 - 0.65;
      const reach = clump.r * (0.76 + r() * 0.45) * Math.sqrt(Math.max(0.16, 1 - lift * lift));
      const end = add(clump.c, [Math.cos(a) * reach * scale[0], lift * clump.r * scale[1], Math.sin(a) * reach * scale[2]]);
      const mid = add(lerp(clump.c, end, 0.55), [0, clump.r * 0.18, 0]);
      b.sweep(bark, [clump.c, mid, end], [0.018, 0.01, 0.002], 3);

      // Side shoots alternate along the axis. Each spray twists independently
      // so the underside shows between sun-facing rows of blades.
      for (let tier = 0; tier < 3; tier++) {
        const angle = a + (tier === 2 ? 0 : (tier ? -1 : 1) * (0.62 + r() * 0.42));
        const up = nrm([(0.3 + r()) * Math.cos(angle), 1, (0.3 + r()) * Math.sin(angle)]);
        const forward = nrm([Math.cos(angle), lift * 0.4 - droop * (0.4 + r() * 0.6), Math.sin(angle)]);
        const width = sc(nrm(crs(forward, up)), f.blade[0] * (0.82 + r() * 0.35));
        const start = tier === 0 ? lerp(clump.c, mid, 0.72) : lerp(mid, end, tier === 1 ? 0.4 : 1);
        const length = f.blade[0] * (1.55 + 0.21 * f.pairs);
        const middle = add(start, sc(forward, length * 0.53));
        const tip = add(add(start, sc(forward, length)), [0, -length * 0.25, 0]);
        const mat = { ...leaves[Math.floor(r() * leaves.length)]!, pattern: SPRAY + speciesOrder.indexOf(b.species) };
        b.card(mat, add(start, sc(width, -1)), add(start, width), add(middle, width), add(middle, sc(width, -1)), up, [0, 1, 1, 0.5]);
        b.card(mat, add(middle, sc(width, -1)), add(middle, width), add(tip, width), add(tip, sc(width, -1)), nrm(add(up, sc(forward, 0.45))), [0, 0.5, 1, 0]);
      }
    }
  }
}
