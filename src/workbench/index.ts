import { mount } from 'svelte';
import type { Model } from '../sim/model.ts';
import type { WorldLayout } from '../world/layout.ts';
import type { TownData } from '../world/town/load.ts';
import { plantAll } from '../world/vegetation/planting.ts';
import { meadowPlaces } from '../world/vegetation/meadow.ts';
import { forest, type ForestKnobs } from './scenarios/forest.distribution.ts';
import { readKnobs } from './surface.ts';
import Dock from './Dock.svelte';

export interface ForestSession {
  knobs: ForestKnobs;
  layout: WorldLayout;
  result: ReturnType<typeof forest.scenario>;
}

let knobs: ForestKnobs | undefined;
let session: ForestSession | undefined;

export function configure(params: URLSearchParams) {
  const id = params.get('scenario') ?? 'forest.distribution';

  if (['story.bungalow-ending', 'story.village-departure', 'world.walk'].includes(id)) return;

  if (id !== 'forest.distribution') throw new Error('Unknown workbench scenario: ' + id);
  knobs = readKnobs(forest.schema, forest.defaults, params);
  params.set('seed', String(knobs.seed));

  if (!params.has('preset') && !params.has('at') && !params.has('encounter')) params.set('preset', '2');
}

export function prepare(layout: WorldLayout, town: TownData) {
  if (!knobs) return layout;
  const values = forest.resolve(knobs);
  const { homes, tulsi } = town.village;
  const planted = plantAll(homes, town.gaps, tulsi, values.planting);
  const grassAt = meadowPlaces(layout.land.pixels, planted.walked, values.planting);
  const world = { ...layout, planted, grassAt };
  session = { knobs, layout: world, result: forest.scenario(world, values) };

  return world;
}

export function open(model: Model) {
  const target = document.createElement('div');
  target.id = 'workspace';
  document.body.append(target);
  // Form editing must not move the player or fire a torch Command.
  target.addEventListener('keydown', event => event.stopPropagation());
  mount(Dock, { target, props: { model, session, target } });
}
