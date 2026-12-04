import { Builder, hex, P, type Mat } from '../../render/geo.ts';
import { treeForms, barkTraits, leafAge, type TreeSpecies } from '../../content/trees.ts';
import { SPRAY, speciesOrder, leafSpray } from './leaf-spray.ts';
import { barkMetres, barkTile } from './bark.ts';
import { add, crs, lerp, nrm, sc, type Clump } from './foliage.ts';

export class TreeBuilder extends Builder {
  fallenTrunk?: [number, number]; // unscaled length and radius
  constructor(readonly species: TreeSpecies) { super(true); }
  override model(): ReturnType<Builder['model']> {
    const model = super.model();
    const layer = speciesOrder.indexOf(this.species);
    const roughness = barkTraits[this.species][3];
    const span = barkMetres(this.species);

    const meshes = model.meshes.map(mesh => {
      const patterns = mesh.extra!.pat!;
      const pattern = patterns[0];

      if (pattern === P.BARK || pattern === P.PALM_BARK) {
        patterns.fill(-(1 + layer + roughness * 0.5));
        // Sweep UVs run once round each limb and in metres along it. Fit whole
        // tiles around the base ring so the relief meets at the cylinder seam.
        let repeats = 1;

        for (let i = 0; i < mesh.uvs.length; i += 2) {
          if (mesh.uvs[i] === 0 && mesh.uvs[i+1] === 0 && mesh.uvs[i+2]! > 0) {
            const p = i / 2 * 3, xyz = mesh.positions;
            const chord = Math.hypot(xyz[p+3]! - xyz[p]!, xyz[p+4]! - xyz[p+1]!, xyz[p+5]! - xyz[p+2]!);
            repeats = Math.max(1, Math.round(chord / mesh.uvs[i+2]! / span));
          }

          mesh.uvs[i] *= repeats;
          mesh.uvs[i+1] /= span;
        }

        return { ...mesh, material: { ...mesh.material, roughness, textures: { color: { image: 1 } } } };
      }

      if (pattern === P.FROND && (this.species === 'coconut' || this.species === 'areca' || this.species === 'screwpine')) {
        patterns.fill(SPRAY + layer);
      } else if (pattern! < SPRAY) return mesh;

      return { ...mesh, material: { ...mesh.material, alpha: 'mask' as const, alphaCutoff: 0.36, textures: { color: { image: 0 } } } };
    });

    return { images: [leafSpray(this.species), barkTile(this.species)], meshes };
  }
}

/** Scaffold ends divide into fans of woody shoots. Leaves grow along the curved
 * shoot axis on folded cutout cards, with progressively shorter terminal blades. */
export function shoots(b: Builder, r: () => number, clumps: Clump[], bark: Mat, leaves: Mat[], droop: number) {
  if (!(b instanceof TreeBuilder)) throw new Error('Tree shoots require a species');
  const f = treeForms[b.species];

  const bottom = Math.min(...clumps.map(k => k.c[1] - k.r));
  const top = Math.max(...clumps.map(k => k.c[1] + k.r));
  const radius = Math.max(...clumps.map(k => Math.hypot(k.c[0],k.c[2]) + k.r));

  for (const clump of clumps) {
    // Integrate the solid angle of crowns above this shoot once at bake time.
    // An isolated leader sees the sky; a low branch beneath two lobes sees little.
    let shelter = 0;

    for (const neighbor of clumps) {
      const height = neighbor.c[1] - clump.c[1];

      if (height <= 0) continue;
      const distance = Math.hypot(neighbor.c[0]-clump.c[0], height, neighbor.c[2]-clump.c[2]);
      shelter += Math.min(1, (neighbor.r / distance) ** 2) * height / distance;
    }

    const skylight = 1 / (1 + shelter * .38);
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
        const pickLeaf = leaves[Math.floor(r() * leaves.length)]!;
        // Hashed from the spray's place, not drawn, so the branching stays as it was
        const age = leafAge[b.species];
        const h = Math.abs(Math.sin(start[0] * 12.9898 + start[1] * 78.233 + start[2] * 37.719) * 43758.5453) % 1;
        const leaf = age && h < age[0] ? { ...pickLeaf, color: hex(age[1]) } : pickLeaf;
        const outer = Math.hypot(start[0], start[2]) / radius;
        const sky = (start[1] - bottom) / (top - bottom);
        // Quantized openness keeps the baked palette compact for streaming.
        const openness = Math.min(1, Math.max(0, (.68 * outer + .76 * sky - .18) * skylight));
        const light = .33 + Math.round(openness * 8) * .102;
        const mat = { ...leaf, color: sc(leaf.color, light), pattern: SPRAY + speciesOrder.indexOf(b.species) };
        b.card(mat, add(start, sc(width, -1)), add(start, width), add(middle, width), add(middle, sc(width, -1)), up, [0, 1, 1, 0.5]);
        b.card(mat, add(middle, sc(width, -1)), add(middle, width), add(tip, width), add(tip, sc(width, -1)), nrm(add(up, sc(forward, 0.45))), [0, 0.5, 1, 0]);
      }
    }
  }
}
