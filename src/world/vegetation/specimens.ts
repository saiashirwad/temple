import { Builder, mergeModels } from '../../render/geo.ts';
import { rng } from '../../math/random.ts';
import { bambooClump } from '../trail/jungle.ts';
import { arecaPalm, banyan, broadleaf, coconutPalm, rubberTree } from './town-trees.ts';
import { banana, chromolaena, ginger, rattan } from './plants.ts';
import { spikeMoss, wallRunner, peepalShoot, cutBank, jointFern, pennywort } from './surface-colonies.ts';
import { herbs, meadowWidth } from '../../content/plants.ts';
import { meadowPatch } from './meadow-blades.ts';
import { shrub } from './shrubs.ts';
import { cassava, forestFloor, liana, graminoid, swordFern, climber, taro, nestFern, mimosa, leafLitter } from './understory.ts';
import { alstonia, cashew, drumstick, fig, grewia, gulmohar, irul, laurel, papaya, screwpine, silkCotton, tamarind, teak, rosewood, venteak } from './wild-trees.ts';

import { specimenColour, treeForms, type TreeSpecies } from '../../content/trees.ts';
import { SPRAY } from './leaf-spray.ts';
import { TreeBuilder } from './tree-shoots.ts';
import { sapling, snag, windfall } from './windfall.ts';

/** Stable specimen IDs are shared by the bake, the placement table and the inspector. */
function variants(path: string, count: number, seed: number, draw: (b: Builder, r: () => number, variant: number) => void, merged = true) {
  return Array.from({ length: count }, (_, i) => ({
    id: i === 0 ? path : `${path}/${i + 1}`,
    species: path.split('/')[1]!,
    seed: seed + i,
    build(usingSeed = seed + i) {
      const b = new Builder(merged);
      draw(b, rng(usingSeed), i);

      const model = b.model();

      if (!path.startsWith('plant/')) return model;

      // All understory surfaces are opaque. The vegetation shader reads the pattern and
      // colour per vertex, so stems, flowers and leaves can share one instance row.
      const meshes = model.meshes.map(mesh => ({
        ...mesh, material: { ...mesh.material, roughness: 0.68, doubleSided: true },
      }));

      return mergeModels([{ ...model, meshes }]);
    },
  }));
}

function trees(species: TreeSpecies, seed: number, draw: (b: TreeBuilder, r: () => number) => void) {
  const f = treeForms[species];

  return Array.from({ length: f.count }, (_, i) => {
    const id = 'tree/' + species + (i ? '/' + (i + 1) : '');
    const specimenSeed = seed + i * 7919;

    return { id, species, seed: specimenSeed, build(usingSeed = specimenSeed) {
      const b = new TreeBuilder(species);
      const r = rng(usingSeed);
      const maturity = ((i + Math.floor(f.count / 2)) % f.count + 0.5) / f.count;
      const size = f.age[0] + maturity * (f.age[1] - f.age[0]);
      draw(b, r);
      const model = b.model();
      const spread = f.spread * size * (0.91 + maturity * 0.17);
      // Lean along +x, so placement can turn it downhill; how far is the specimen's own
      const lean = 0.01 + r() * 0.1;
      // A colour of its own: leaf value and warmth, and bark value, drawn after the shape
      const leafValue = 1 + (r() - 0.5) * specimenColour.leafValue;
      const warm = (r() - 0.5) * specimenColour.leafWarmth;
      const barkValue = 1 + (r() - 0.5) * specimenColour.barkValue;

      for (const mesh of model.meshes) {
        const p = mesh.positions, n = mesh.normals;
        const pat = mesh.extra?.pat, col = mesh.extra?.col;
        const kind = pat?.[0] ?? 0;

        if (col && (kind >= SPRAY || kind < 0)) {
          const k = kind < 0 ? [barkValue, barkValue, barkValue * 0.98] : [leafValue * (1 + warm), leafValue * (1 + warm * 0.3), leafValue * (1 - warm)];

          for (let j = 0; j < col.length; j += 4) {
            col[j] *= k[0]!; col[j + 1] *= k[1]!; col[j + 2] *= k[2]!;
          }
        }

        for (let j = 0; j < p.length; j += 3) {
          p[j] = p[j]! * spread + p[j + 1]! * lean;
          p[j + 1] *= size;
          p[j + 2] *= spread;
          const x = n[j]! / spread, y = (n[j + 1]! - lean * x) / size, z = n[j + 2]! / spread;
          const norm = Math.hypot(x, y, z) || 1;
          n[j] = x / norm; n[j + 1] = y / norm; n[j + 2] = z / norm;
        }
      }

      const fallenTrunk: [number, number] | undefined = b.fallenTrunk && [b.fallenTrunk[0] * spread, b.fallenTrunk[1] * size];

      return { ...model, fallenTrunk };
    } };
  });
}

export type Specimen = ReturnType<typeof variants>[number];

export const specimens = {
  // Each palm leans along its own +z, so a planting yaw toward the water or the road leans it there
  palms: trees('coconut', 5, (b, r) => coconutPalm(b, r, 11.2, 0)),
  arecas: trees('areca', 12, (b, r) => arecaPalm(b, r, 9.8)),
  mangos: trees('mango', 19, (b, r) => broadleaf(b, r, 1.18, 'mango')),
  jacks: trees('jack', 26, (b, r) => broadleaf(b, r, 1.12, 'jack')),
  banyans: trees('banyan', 33, (b, r) => banyan(b, r)),
  rubbers: trees('rubber', 40, (b, r) => rubberTree(b, r, 1)),
  rosewoods: trees('rosewood', 157, (b, r) => rosewood(b, r, 1)),
  saplings: trees('sapling', 223, sapling),
  logs: trees('fallen-log', 283, windfall),
  snags: trees('snag', 307, snag),
  teaks: trees('teak', 31, (b, r) => teak(b, r, 1)),
  laurels: trees('laurel', 33, (b, r) => laurel(b, r, 1)),
  iruls: trees('irul', 35, (b, r) => irul(b, r, 1)),
  figs: trees('fig', 37, (b, r) => fig(b, r, 1)),
  peepals: trees('peepal', 38, (b, r) => fig(b, r, 1, true)),
  silks: trees('silk-cotton', 39, (b, r) => silkCotton(b, r, 1)),
  alstonias: trees('alstonia', 40, (b, r) => alstonia(b, r, 1)),
  venteaks: trees('venteak', 46, (b, r) => venteak(b, r, 1)),
  grewias: trees('grewia', 48, (b, r) => grewia(b, r, 1)),
  cashews: trees('cashew', 41, (b, r) => cashew(b, r, 1)),
  tamarinds: trees('tamarind', 42, (b, r) => tamarind(b, r, 1)),
  gulmohars: trees('gulmohar', 43, (b, r) => gulmohar(b, r, 1)),
  drumsticks: trees('drumstick', 44, (b, r) => drumstick(b, r, 1)),
  papayas: trees('papaya', 45, (b, r) => papaya(b, r, 1)),
  screwpines: trees('screwpine', 47, (b, r) => screwpine(b, r, 1)),
  bamboos: trees('bamboo', 61, (b, r) => bambooClump(b, r, 1)),
  tufts: variants('plant/tuft', 3, 47, (b, r) => graminoid(b, r, 'tuft')),
  ferns: variants('plant/fern', 3, 54, (b, r) => swordFern(b, r)),
  chethi: variants('plant/chethi', 3, 61, (b, r, i) => shrub(b, r, 'chethi', i)),
  hibiscus: variants('plant/hibiscus', 3, 68, (b, r, i) => shrub(b, r, 'hibiscus', i)),
  jasmine: variants('plant/jasmine', 3, 75, (b, r, i) => shrub(b, r, 'jasmine', i)),
  crotons: variants('plant/croton', 3, 82, (b, r, i) => shrub(b, r, 'croton', i)),
  bananas: variants('plant/banana', 3, 89, (b, r, i) => banana(b, r, i === 0, herbs.banana.height)),
  tulsis: variants('plant/tulsi', 3, 96, (b, r, i) => shrub(b, r, 'tulsi', i)),
  lantanas: variants('plant/lantana', 3, 49, (b, r, i) => shrub(b, r, 'lantana', i)),
  strobilanthes: variants('plant/strobilanthes', 3, 252, (b, r, i) => shrub(b, r, 'strobilanthes', i)),
  chromolaenas: variants('plant/chromolaena', 3, 51, (b, r) => chromolaena(b, r, herbs.chromolaena.height)),
  gingers: variants('plant/ginger', 3, 52, (b, r) => ginger(b, r, herbs.ginger.height)),
  rattans: variants('plant/rattan', 3, 54, (b, r) => rattan(b, r, herbs.rattan.height)),
  sedges: variants('plant/sedge', 3, 102, (b, r) => graminoid(b, r, 'sedge')),
  taros: variants('plant/taro', 3, 107, (b, r) => taro(b, r)),
  turmerics: variants('plant/turmeric', 3, 114, (b, r) => ginger(b, r, herbs.turmeric.height, true)),
  peppers: variants('plant/pepper', 3, 122, (b, r) => climber(b, r, 'pepper')),
  pothos: variants('plant/pothos', 3, 129, (b, r) => climber(b, r, 'pothos')),
  nests: variants('plant/birds-nest', 3, 136, (b, r) => nestFern(b, r)),
  mimosas: variants('plant/mimosa', 3, 143, (b, r) => mimosa(b, r)),
  litter: variants('plant/litter', 3, 150, (b, r) => leafLitter(b, r)),
  cassavas: variants('plant/cassava', 3, 157, cassava),
  lianas: variants('plant/liana', 3, 165, liana),
  floor: variants('plant/forest-floor', 3, 177, forestFloor),
  shortMeadow: variants('meadow/short', 2, 191, (b, r) => meadowPatch(b, r, meadowWidth, 85, 0.22, 0, 2)),
  midMeadow: variants('meadow/mid', 3, 194, (b, r, i) => meadowPatch(b, r, meadowWidth, 85, 0.34, i === 2 ? 5 : 2, i === 1 ? 2 : 0)),
  tallMeadow: variants('meadow/tall', 2, 198, (b, r) => meadowPatch(b, r, meadowWidth, 70, 0.6, 8, 0)),
  pennywort: variants('growth/pennywort', 3, 210, pennywort),
  jointFerns: variants('growth/joint-fern', 2, 212, jointFern),
  spikeMoss: variants('growth/spike-moss', 3, 221, spikeMoss),
  wallRunners: variants('growth/creeping-fig', 3, 225, wallRunner),
  peepalShoots: variants('growth/peepal-shoot', 2, 231, peepalShoot),
  cutBanks: variants('growth/cut-bank', 3, 241, cutBank),
  polePepper: variants('growth/pole-pepper', 1, 249, (b, r) => climber(b, r, 'pepper', false)),
};

export const farSpecimens = {
  palm: specimens.palms[3], broad: specimens.mangos[1],
  areca: specimens.arecas[0], rubber: specimens.rubbers[0],
};
