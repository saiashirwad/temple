import { pack } from './scenarios/pack.temperament.ts';
import { herd } from './scenarios/herd.temperament.ts';
import type { KnobValues } from './surface.ts';

export const wildlifeSurfaces = { 'pack.temperament': pack, 'herd.temperament': herd };

export type WildlifeId = keyof typeof wildlifeSurfaces;

/** Run one surface's trials on these knobs. Pure, so a worker can do it while the page keeps moving. */
export function judge(id: WildlifeId, seed: number, knobs: KnobValues) {
  if (id === 'pack.temperament') return pack.scenario(seed, pack.resolve(pack.schema.parse(knobs)));

  return herd.scenario(seed, herd.resolve(herd.schema.parse(knobs)));
}

export type Judgement = ReturnType<typeof judge>;
