import type { SpecimenPack } from '../render/specimen-pack.ts';
import { placementTable } from '../world/vegetation/placement-table.ts';
import { mount } from 'svelte';
import type { createScene } from '../game/scene.ts';
import { heightAt } from '../world/terrain.ts';
import { groundPreview } from './ground-preview.ts';
import type { WorldLayout } from '../world/layout.ts';
import type { TownData } from '../world/town/load.ts';
import { surfacePlanting } from '../world/vegetation/surface-placement.ts';
import { plantAll } from '../world/vegetation/planting.ts';
import { grassField } from '../world/vegetation/grass-field.ts';
import { meadowPlaces } from '../world/vegetation/meadow.ts';
import { forest, type ForestLayout, type ForestKnobs } from './scenarios/forest.distribution.ts';
import { nightLook } from './scenarios/night.look.ts';
import { readKnobs } from './surface.ts';
import { pack } from './scenarios/pack.temperament.ts';
import { herd } from './scenarios/herd.temperament.ts';
import { temperament } from '../content/wildlife.ts';
import { randomSeed } from '../math/random.ts';
import Dock from './Dock.svelte';

export interface ForestSession {
  knobs: ForestKnobs;
  layout: ForestLayout;
  result: ReturnType<typeof forest.scenario>;
}

function wildlifeSession(params: URLSearchParams, id: string) {
  const seed = randomSeed(params.get('seed'));

  if (id === 'pack.temperament') {
    const knobs = readKnobs(pack.schema, pack.defaults, params);
    const values = pack.resolve(knobs);

    return { id: 'pack.temperament' as const, schema: pack.schema, knobs, seed, drives: { ...temperament, pack: values }, result: pack.scenario(seed, values), encounter: 'stand-your-ground' };
  }

  if (id === 'herd.temperament') {
    const knobs = readKnobs(herd.schema, herd.defaults, params);
    const values = herd.resolve(knobs);

    return { id: 'herd.temperament' as const, schema: herd.schema, knobs, seed, drives: { ...temperament, herd: values }, result: herd.scenario(seed, values), encounter: 'herd-warning' };
  }
}

export type WildlifeSession = NonNullable<ReturnType<typeof wildlifeSession>>;

let night: typeof nightLook.defaults | undefined;

export function nightValues() {
  return night && nightLook.resolve(night);
}

let wildlife: WildlifeSession | undefined;
let editing: { layout: WorldLayout; town: TownData; pack: SpecimenPack } | undefined;
let knobs: ForestKnobs | undefined;
let session: ForestSession | undefined;

export function configure(params: URLSearchParams) {
  const id = params.get('scenario') ?? 'forest.distribution';

  if (id === 'night.look') {
    night = readKnobs(nightLook.schema, nightLook.defaults, params);

    return;
  }

  if (id === 'world.edit') {
    if (!params.has('at') && !params.has('preset')) params.set('preset', 'brook-crossing');

    return;
  }

  if (['story.bungalow-ending', 'story.village-departure', 'world.walk'].includes(id)) return;

  wildlife = wildlifeSession(params, id);

  if (wildlife) {
    params.set('encounter', wildlife.encounter);

    return wildlife.drives;
  }

  if (id !== 'forest.distribution') throw new Error('Unknown workbench scenario: ' + id);
  knobs = readKnobs(forest.schema, forest.defaults, params);
  params.set('seed', String(knobs.seed));

  if (!params.has('preset') && !params.has('at') && !params.has('encounter')) params.set('preset', '2');
}

export function prepare(layout: WorldLayout, town: TownData, pack: SpecimenPack) {
  if (new URLSearchParams(location.search).get('scenario') === 'world.edit') editing = { layout, town, pack };

  if (!knobs) return layout;
  const values = forest.resolve(knobs);
  const { homes, tulsi } = town.village;
  const planted = plantAll(homes, town.gaps, tulsi, values.planting);
  const options = { ...values.planting, excluded: planted.excluded };
  planted.plants.push(...surfacePlanting(town.buildings.meshes, options));
  const grassAt = meadowPlaces(layout.land.pixels, planted.walked, options);
  const world = { planted, grassAt };
  session = { knobs, layout: world, result: forest.scenario(world, values) };

  return { ...layout, grassField: grassField(layout.land.pixels, planted, values.planting.density), placements: placementTable(planted, grassAt, s => pack.metrics.get(s.id)!.trunk) };
}

export function open(scene: Awaited<ReturnType<typeof createScene>>) {
  const target = document.createElement('div');
  target.id = 'workspace';
  document.body.append(target);
  // Form editing must not move the player or fire a torch Command.
  target.addEventListener('keydown', event => event.stopPropagation());
  const editor = editing && groundPreview(scene, editing.layout, editing.town, editing.pack);

  const viewpoint = () => {
    const { target: [x, y, z], yaw, pitch } = scene.view.pose;

    return [x, z, yaw, pitch, Math.max(0.5, y - heightAt(x, z))].join(',');
  };

  mount(Dock, { target, props: { model: scene.model, night, applyNight: scene.applyNight, readNight: scene.readNight, session, wildlife, editor, viewpoint, target } });
}
