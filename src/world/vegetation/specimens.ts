import { Builder, mergeModels, rng } from '../../render/geo.ts';
import { bambooClump } from '../trail/jungle.ts';
import { arecaPalm, banyan, broadleaf, coconutPalm, rubberTree } from './trees.ts';
import { banana, chromolaena, ginger, rattan } from './plants.ts';
import { herbs, meadowWidth } from '../../content/plants.ts';
import { meadowPatch } from './meadow-blades.ts';
import { shrub } from './shrubs.ts';
import { graminoid, swordFern, climber, taro, nestFern, mimosa, leafLitter } from './understory.ts';
import { alstonia, cashew, drumstick, fig, gulmohar, irul, laurel, papaya, screwpine, silkCotton, tamarind, teak } from './trees2.ts';

/** Layouts keep these small descriptors. Only a renderer or inspector builds geometry. */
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

export type Specimen = ReturnType<typeof variants>[number];

export const specimens = {
  palms: variants('tree/coconut', 6, 5, (b, r, i) => coconutPalm(b, r, 9 + i * 1.3, 0), false),
  arecas: variants('tree/areca', 3, 12, (b, r, i) => arecaPalm(b, r, 9 + i * 1.8)),
  mangos: variants('tree/mango', 2, 19, (b, r, i) => broadleaf(b, r, 1.05 + i * 0.3, 'mango'), false),
  jacks: variants('tree/jack', 2, 26, (b, r, i) => broadleaf(b, r, 0.95 + i * 0.25, 'jack')),
  banyans: variants('tree/banyan', 1, 33, (b, r) => banyan(b, r)),
  rubbers: variants('tree/rubber', 2, 40, (b, r, i) => rubberTree(b, r, 1 + i * 0.15)),
  tufts: variants('plant/tuft', 3, 47, (b, r) => graminoid(b, r, 'tuft')),
  ferns: variants('plant/fern', 3, 54, (b, r) => swordFern(b, r)),
  chethi: variants('plant/chethi', 3, 61, (b, r) => shrub(b, r, 'chethi')),
  hibiscus: variants('plant/hibiscus', 3, 68, (b, r) => shrub(b, r, 'hibiscus')),
  jasmine: variants('plant/jasmine', 3, 75, (b, r) => shrub(b, r, 'jasmine')),
  crotons: variants('plant/croton', 3, 82, (b, r) => shrub(b, r, 'croton')),
  bananas: variants('plant/banana', 3, 89, (b, r, i) => banana(b, r, i === 0, herbs.banana.height)),
  tulsis: variants('plant/tulsi', 3, 96, (b, r) => shrub(b, r, 'tulsi')),
  teaks: variants('tree/teak', 2, 31, (b, r, i) => teak(b, r, 0.95 + i * 0.2)),
  laurels: variants('tree/laurel', 2, 33, (b, r, i) => laurel(b, r, 0.95 + i * 0.15)),
  iruls: variants('tree/irul', 2, 35, (b, r, i) => irul(b, r, 0.95 + i * 0.2)),
  figs: variants('tree/fig', 1, 37, (b, r) => fig(b, r, 1)),
  peepals: variants('tree/peepal', 1, 38, (b, r) => fig(b, r, 1, true)),
  silks: variants('tree/silk-cotton', 1, 39, (b, r) => silkCotton(b, r, 1)),
  alstonias: variants('tree/alstonia', 1, 40, (b, r) => alstonia(b, r, 1)),
  cashews: variants('tree/cashew', 1, 41, (b, r) => cashew(b, r, 1)),
  tamarinds: variants('tree/tamarind', 1, 42, (b, r) => tamarind(b, r, 1)),
  gulmohars: variants('tree/gulmohar', 1, 43, (b, r) => gulmohar(b, r, 1)),
  drumsticks: variants('tree/drumstick', 1, 44, (b, r) => drumstick(b, r, 1)),
  papayas: variants('tree/papaya', 2, 45, (b, r, i) => papaya(b, r, 0.9 + i * 0.2)),
  screwpines: variants('tree/screwpine', 2, 47, (b, r, i) => screwpine(b, r, 0.9 + i * 0.25)),
  lantanas: variants('plant/lantana', 3, 49, (b, r) => shrub(b, r, 'lantana')),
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
  shortMeadow: variants('meadow/short', 2, 191, (b, r) => meadowPatch(b, r, meadowWidth, 85, 0.22, 0, 2)),
  midMeadow: variants('meadow/mid', 3, 194, (b, r, i) => meadowPatch(b, r, meadowWidth, 85, 0.34, i === 2 ? 5 : 2, i === 1 ? 2 : 0)),
  tallMeadow: variants('meadow/tall', 2, 198, (b, r) => meadowPatch(b, r, meadowWidth, 70, 0.6, 8, 0)),
  bamboos: variants('tree/bamboo', 3, 61, (b, r) => bambooClump(b, r, 1)),
  arecaAtlas: variants('tree/areca-atlas', 1, 71, (b, r) => arecaPalm(b, r, 11), false),
  rubberAtlas: variants('tree/rubber-atlas', 1, 72, (b, r) => rubberTree(b, r, 1.05), false),
};

export const farSpecimens = {
  palm: specimens.palms[3], broad: specimens.mangos[1],
  areca: specimens.arecaAtlas[0], rubber: specimens.rubberAtlas[0],
};
