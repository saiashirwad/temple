import { cameras, images, instances, meshPool } from '@typegpu/kit';
import { d, type TgpuRoot } from 'typegpu';
import { yawQ } from '../math/quat.ts';
import { type FarTree, type Planted, type plantAll } from '../world/vegetation/planting.ts';
import { farSpecimens } from '../world/vegetation/specimens.ts';
import { defineTree } from '../world/vegetation/trees.ts';
import { defineGrass, type meadowPlaces } from '../world/vegetation/meadow.ts';
import { Q } from './quality.ts';
import type { SpecimenPack } from './specimen-pack.ts';
import { distantTrees } from './distant-trees.ts';
import { treeForms } from '../content/trees.ts';
import { speciesOrder } from '../world/vegetation/leaf-spray.ts';
import type { Tex } from './tex.ts';

type Planting = ReturnType<typeof plantAll>;

const farSpecimen = (tree: FarTree) => tree.specimen ?? farSpecimens[tree.kind];

export { loadSpecimenGeometry } from './specimen-pack.ts';

/** Use the same meshes for trunk colliders, visible leaves and shadows. */
export function prepareVegetation(planted: Planting, pack: SpecimenPack) {
  const trees = [...planted.trees, ...planted.far].flatMap(t => {
    const trunk = t.specimen ? pack.metrics.get(t.specimen.id)!.trunk : 0.2;

    return trunk > 0.08 ? [{ at: t.at, scale: t.scale, trunk }] : [];
  });

  return { geometry: pack, trees };
}

const cellSize = 24;
const reach = Math.ceil(Math.max(Q.lod + Q.lodFade, Q.grassTo + Q.grassFade, Q.underTo + Q.underFade) / cellSize);

/** Start the first cell downloads while the World and materials are loading.
 * Use the same cell coordinates as populateAround, including the fade band. */
export async function preloadVegetation(pack: SpecimenPack, planted: Planting, x: number, z: number) {
  const cx = Math.floor(x / cellSize), cz = Math.floor(z / cellSize);
  const ids = new Set([...pack.metrics.keys()].filter(id => id.startsWith('meadow/')));

  for (const list of [planted.trees, planted.plants, planted.far]) {
    for (const t of list) {
      if (Math.abs(Math.floor(t.at[0] / cellSize) - cx) > reach || Math.abs(Math.floor(t.at[2] / cellSize) - cz) > reach) continue;
      ids.add(t.specimen?.id ?? farSpecimens['kind' in t ? t.kind : 'broad'].id);
    }
  }

  await Promise.all([...ids].map(id => pack.load(id)));

  return pack;
}

function separatePlants(planted: Planting) {
  const understory = planted.plants.filter(t => !t.specimen.id.startsWith('tree/'));
  const smallTrees = planted.plants.filter(t => t.specimen.id.startsWith('tree/'));
  const forest = [...planted.far, ...[...planted.trees, ...smallTrees].map(t => ({ ...t, kind: 'broad' as const }))];

  return { understory, forest };
}

/** Upload baked vertex pools as the player approaches their placement cells. */
export async function createVegetation(
  root: TgpuRoot, tex: Tex, planted: Planting, pack: SpecimenPack, grassAt: ReturnType<typeof meadowPlaces>, view: Parameters<typeof cameras.eyeOf>[0],
) {
  const meadowIds = [...pack.metrics.keys()].filter(id => id.startsWith('meadow/'));
  const meadowVariants = (height: string) => meadowIds.filter(id => id === 'meadow/' + height || id.startsWith('meadow/' + height + '/'));
  const grass = { short: meadowVariants('short'), mid: meadowVariants('mid'), tall: meadowVariants('tall') };
  const { understory, forest } = separatePlants(planted);
  const sprays = images.array(root, pack.sprays);
  const stiffBySpecies = new Map<string, number>(speciesOrder.map(s => [s, treeForms[s].stiffness]));

  const sampler = images.sampler(root);
  const sprayView = sprays.createView(d.texture2dArray(d.f32));

  function poolFor(ids: Set<string>) {
    const pool = meshPool.create(root, { ...pack.roomFor(ids), extra: { pat: d.f32, col: d.vec4f } });
    const added = new Map<string, ReturnType<typeof pool.add>>();
    const kind = defineTree(pool, tex, sprayView, sampler);

    function mesh(id: string) {
      let got = added.get(id);

      if (!got) {
        got = pool.add(pack.models.get(id)!);
        added.set(id, got);
      }

      return got;
    }

    function place(set: ReturnType<typeof instances.create<typeof kind>>, t: Planted) {
      const { crown, reach } = pack.metrics.get(t.specimen.id)!;
      set.add(mesh(t.specimen.id), { position: t.at, rotation: yawQ(t.yaw), scale: t.scale, stiff: stiffBySpecies.get(t.specimen.species) ?? t.stiff, crown, reach, color: t.tint ?? [1, 1, 1] });
    }

    return { pool, kind, place, mesh };
  }

  const reserve = import.meta.env.DEV && new URLSearchParams(location.search).get('scenario') === 'world.edit' ? 16384 : 0;
  const catalog = reserve ? [...pack.metrics.keys()] : [];
  const canopy = poolFor(new Set([...forest.map(t => farSpecimen(t).id), ...catalog.filter(id => id.startsWith('tree/'))]));
  const ground = poolFor(new Set([...meadowIds, ...understory.map(t => t.specimen.id), ...catalog.filter(id => id.startsWith('plant/'))]));
  // The meadow: a sparse layer out to the fade, a dense fill near the eye
  const Grass = defineGrass(ground.pool);

  const grassModel = (g: typeof grassAt[number], i: number) => {
    const variants = grass[g.length];

    return variants[i % variants.length]!;
  };


  const meadow = instances.create(root, ground.pool, { kind: Grass, capacity: grassAt.length + 1 + reserve });
  const undergrowth = instances.create(root, ground.pool, { kind: ground.kind, capacity: understory.length + 1 + reserve });
  const near = instances.create(root, canopy.pool, { kind: canopy.kind, capacity: forest.length + 1 + reserve });

  type Cell = { grass: number[]; plants: Planted[]; trees: FarTree[] };

  const pending = new Map<string, Cell>();

  const cellFor = (at: readonly number[]) => {
    const key = Math.floor(at[0] / cellSize) + ',' + Math.floor(at[2] / cellSize);
    let cell = pending.get(key);

    if (!cell) {
      cell = { grass: [], plants: [], trees: [] };
      pending.set(key, cell);
    }

    return cell;
  };

  function fillCells(grassRows: typeof grassAt, plantRows: Planted[], treeRows: FarTree[]) {
    grassAt = grassRows;
    grassRows.forEach((g, i) => cellFor(g.at).grass.push(i));

    for (const p of plantRows) cellFor(p.at).plants.push(p);

    for (const t of treeRows) cellFor(t.at).trees.push(t);
  }

  fillCells(grassAt, understory, forest);
  let generation = 0;
  const inflight = new Map<Cell, Promise<void>>();
  let disposed = false;

  async function loadCell(cell: Cell) {
    const current = generation;
    const ids = new Set<string>();

    for (const i of cell.grass) ids.add(grassModel(grassAt[i], i));

    for (const p of cell.plants) ids.add(p.specimen.id);

    for (const t of cell.trees) ids.add(farSpecimen(t).id);
    await Promise.all([...ids].map(id => pack.load(id)));

    if (disposed || current !== generation) return;

    for (const i of cell.grass) {
      const g = grassAt[i];
      meadow.add(ground.mesh(grassModel(g, i)), { position: g.at, rotation: yawQ(g.yaw), scale: g.scale });
    }

    for (const p of cell.plants) ground.place(undergrowth, p);

    for (const t of cell.trees) canopy.place(near, { ...t, specimen: farSpecimen(t), stiff: 2 });
  }

  let lastX = NaN, lastZ = NaN;
  let ready = Promise.resolve();

  const populateAround = (x: number, z: number) => {
    const cx = Math.floor(x / cellSize), cz = Math.floor(z / cellSize);

    if (cx === lastX && cz === lastZ) return ready;
    lastX = cx; lastZ = cz;
    const waits: Promise<void>[] = [];

    for (let dx = -reach; dx <= reach; dx++) for (let dz = -reach; dz <= reach; dz++) {
      const key = (cx + dx) + ',' + (cz + dz);
      const cell = pending.get(key);

      if (!cell) continue;
      let task = inflight.get(cell);

      if (!task) {
        task = loadCell(cell).then(() => { pending.delete(key); }).finally(() => { inflight.delete(cell); });
        inflight.set(cell, task);
      }

      waits.push(task);
    }

    ready = Promise.all(waits).then(() => {});
    // The scene awaits direct entries. A failed streaming cell retries on re-entry.
    void ready.catch(error => console.error('Loading vegetation cell', error));

    return ready;
  };

  const eye: [number, number, number] = [0, 0, 0];
  cameras.eyeOf(view, eye);
  const firstCells = populateAround(eye[0], eye[2]);
  const distant = distantTrees(root, pack, forest, reserve);
  await firstCells;

  return {
    refill: import.meta.env.DEV ? async (rows: Planting, grassRows: typeof grassAt, x: number, z: number) => {
      const { understory: plants, forest: trees } = separatePlants(rows);

      if (trees.length > near.capacity || plants.length > undergrowth.capacity || grassRows.length > meadow.capacity)
        throw new Error('Preview capacity reached. Save the current strokes and reload.');
      generation++;
      pending.clear();
      near.clear();
      undergrowth.clear();
      meadow.clear();
      distant.fill(trees);
      fillCells(grassRows, plants, trees);
      lastX = NaN;
      await populateAround(x, z);
    } : undefined,
    meshCount: () => canopy.pool.meshes.length + ground.pool.meshes.length, near, undergrowth, meadow, cardSets: [distant.set], populateAround,
    destroy() {
      disposed = true;
      distant.destroy();

      for (const resource of [near, undergrowth, meadow, canopy.pool, ground.pool, sprays]) resource.destroy();
    },
  };
}
