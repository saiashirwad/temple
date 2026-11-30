import { cameras, images, instances, meshPool } from '@typegpu/kit';
import { d, type TgpuRoot } from 'typegpu';
import { CELL_SIZE, ROW_WORDS, type Placements } from '../world/layout.ts';
import { cellKey, findCell } from '../world/cells.ts';
import type { V3 } from './geo.ts';
import type { Quat } from '../math/quat.ts';
import { defineTree } from '../world/vegetation/trees.ts';
import { defineGrass } from '../world/vegetation/meadow.ts';
import { Q } from './quality.ts';
import type { SpecimenPack } from './specimen-pack.ts';
import { distantTrees } from './distant-trees.ts';
import type { Tex } from './tex.ts';

export { loadSpecimenGeometry } from './specimen-pack.ts';

const reach = Math.ceil(Math.max(Q.lod + Q.lodFade, Q.grassTo + Q.grassFade, Q.underTo + Q.underFade) / CELL_SIZE);

function nearbyCells(p: Placements, cx: number, cz: number, visit: (cell: number) => void) {
  for (let dx = -reach; dx <= reach; dx++) for (let dz = -reach; dz <= reach; dz++) {
    const cell = findCell(p.cells, cellKey(cx + dx, cz + dz));

    if (cell >= 0) visit(cell);
  }
}

function cellMeshes(p: Placements, cell: number, ids: Set<string>) {
  for (let i = p.cells[cell + 1]; i < p.cells[cell + 2]; i++) {
    ids.add(p.catalog[p.rows[p.members[i] * ROW_WORDS + 9]]);
  }
}

export async function preloadVegetation(pack: SpecimenPack, p: Placements, x: number, z: number) {
  const ids = new Set(p.ground.filter(id => id.startsWith('meadow/')));
  nearbyCells(p, Math.floor(x / CELL_SIZE), Math.floor(z / CELL_SIZE), cell => cellMeshes(p, cell, ids));
  await Promise.all([...ids].map(id => pack.load(id)));

  return pack;
}

export async function createVegetation(
  root: TgpuRoot, tex: Tex, p: Placements, pack: SpecimenPack, view: Parameters<typeof cameras.eyeOf>[0],
) {
  const { counts } = p;
  let forest = counts.far + counts.trees + counts.smallTrees;
  let under = counts.plants - counts.smallTrees;
  const sprays = images.array(root, pack.sprays);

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

    return { pool, kind, mesh };
  }

  const reserve = import.meta.env.DEV && new URLSearchParams(location.search).get('scenario') === 'world.edit' ? 16384 : 0;
  const canopy = poolFor(new Set(reserve ? p.catalog.filter(id => id.startsWith('tree/')) : p.canopy));
  const ground = poolFor(new Set(reserve ? p.catalog.filter(id => !id.startsWith('tree/')) : p.ground));
  const Grass = defineGrass(ground.pool);
  const meadow = instances.create(root, ground.pool, { kind: Grass, capacity: counts.grass + 1 + reserve });
  const undergrowth = instances.create(root, ground.pool, { kind: ground.kind, capacity: under + 1 + reserve });
  const near = instances.create(root, canopy.pool, { kind: canopy.kind, capacity: forest + 1 + reserve });
  let loaded = new Uint8Array(p.cells.length / 3);
  let inflight = new Map<number, Promise<void>>();
  const position: V3 = [0, 0, 0], color: V3 = [1, 1, 1], rotation: Quat = [0, 0, 0, 1];
  const scale: V3 = [1, 1, 1];
  const placement = { position, rotation, scale, color, stiff: 1, crown: position, reach: 0 };
  let disposed = false;

  async function loadCell(cell: number, table: Placements) {
    const ids = new Set<string>();
    cellMeshes(table, cell, ids);
    await Promise.all([...ids].map(id => pack.load(id)));

    if (disposed || table !== p) return;

    const { rows } = table;

    for (let i = p.cells[cell + 1]; i < p.cells[cell + 2]; i++) {
      const id = p.members[i], r = id * ROW_WORDS;
      const specimen = p.catalog[rows[r + 9]];
      position[0] = rows[r]; position[1] = rows[r + 1]; position[2] = rows[r + 2];
      scale[0] = scale[1] = scale[2] = rows[r + 3];
      rotation[1] = rows[r + 4]; rotation[3] = rows[r + 5];
      color[0] = rows[r + 6]; color[1] = rows[r + 7]; color[2] = rows[r + 8];

      if (id >= forest + under) {
        meadow.add(ground.mesh(specimen), placement);
        continue;
      }

      const metrics = pack.metrics.get(specimen)!;
      placement.stiff = rows[r + 10]; placement.crown = metrics.crown; placement.reach = metrics.reach;

      if (id < forest) near.add(canopy.mesh(specimen), placement);
      else undergrowth.add(ground.mesh(specimen), placement);
    }
  }

  let lastX = NaN, lastZ = NaN;
  let ready = Promise.resolve();

  const populateAround = (x: number, z: number) => {
    const cx = Math.floor(x / CELL_SIZE), cz = Math.floor(z / CELL_SIZE);

    if (cx === lastX && cz === lastZ) return ready;
    lastX = cx; lastZ = cz;
    const waits: Promise<void>[] = [];

    const pending = inflight, done = loaded;
    nearbyCells(p, cx, cz, cell => {
      if (done[cell / 3]) return;
      let task = pending.get(cell);

      if (!task) {
        task = loadCell(cell, p).then(() => { done[cell / 3] = 1; }).finally(() => { pending.delete(cell); });
        pending.set(cell, task);
      }

      waits.push(task);
    });

    ready = Promise.all(waits).then(() => {});
    // The scene awaits direct entries. A failed streaming cell retries on re-entry.
    void ready.catch(error => console.error('Loading vegetation cell', error));

    return ready;
  };

  const eye: [number, number, number] = [0, 0, 0];
  cameras.eyeOf(view, eye);
  const firstCells = populateAround(eye[0], eye[2]);
  const distant = distantTrees(root, pack, p, forest, reserve);
  await firstCells;

  return {
    refill: import.meta.env.DEV ? async (table: Placements, x: number, z: number) => {
      const { counts } = table;
      const trees = counts.far + counts.trees + counts.smallTrees, plants = counts.plants - counts.smallTrees;

      if (trees > near.capacity || plants > undergrowth.capacity || counts.grass > meadow.capacity)
        throw new Error('Preview capacity reached. Save the current strokes and reload.');
      p = table;
      forest = trees;
      under = plants;
      loaded = new Uint8Array(table.cells.length / 3);
      inflight = new Map();
      near.clear();
      undergrowth.clear();
      meadow.clear();
      distant.fill(table, forest);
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
