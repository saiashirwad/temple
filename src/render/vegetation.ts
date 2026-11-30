import { cameras, images, instances, meshPool, type OrbitCamera } from '@typegpu/kit';
import { d, type TgpuRoot } from 'typegpu';
import { CELL_SIZE, ROW_WORDS, type Placements } from '../world/layout.ts';
import { cellKey, findCell } from '../world/cells.ts';
import type { V3 } from './geo.ts';
import type { Quat } from '../math/quat.ts';
import { defineTree } from '../world/vegetation/trees.ts';
import { defineGrass } from '../world/vegetation/meadow.ts';
import { phone, Q } from './quality.ts';
import type { SpecimenPack } from './specimen-pack.ts';
import { distantTrees } from './distant-trees.ts';
import type { Tex } from './tex.ts';

export { loadSpecimenGeometry } from './specimen-pack.ts';

const meshReach = Math.max(Q.lod + Q.lodFade, Q.underTo + Q.underFade);
const grassReach = Q.grassTo + Q.grassFade;

// Measure from the nearest two cell edges. A walker at the very corner of a
// cell must still see every instance in its fade band.
function nearbyCells(p: Placements, cx: number, cz: number, radius: number, visit: (cell: number) => void) {
  const reach = Math.ceil(radius / CELL_SIZE) + 1;

  for (let dx = -reach; dx <= reach; dx++) for (let dz = -reach; dz <= reach; dz++) {
    const x = Math.max(0, Math.abs(dx) - 1), z = Math.max(0, Math.abs(dz) - 1);

    if ((x*x + z*z) * CELL_SIZE * CELL_SIZE > radius * radius) continue;
    const cell = findCell(p.cells, cellKey(cx + dx, cz + dz));

    if (cell >= 0) visit(cell);
  }
}

function cellMeshes(p: Placements, cell: number, grass: boolean, ids: Set<string>) {
  const meadow = p.counts.far + p.counts.trees + p.counts.plants;

  for (let i = p.cells[cell + 1]; i < p.cells[cell + 2]; i++) {
    const id = p.members[i];

    if ((id >= meadow) !== grass) continue;
    const specimen = p.catalog[p.rows[id * ROW_WORDS + 9]];
    ids.add(specimen);

  }
}

export async function preloadVegetation(pack: SpecimenPack, p: Placements, x: number, z: number) {
  const ids = new Set(p.ground.filter(id => id.startsWith('meadow/')));
  nearbyCells(p, Math.floor(x / CELL_SIZE), Math.floor(z / CELL_SIZE), meshReach, cell => cellMeshes(p, cell, false, ids));
  await Promise.all([...ids].map(id => pack.load(id)));

  return pack;
}

export async function createVegetation(
  root: TgpuRoot, tex: Tex, p: Placements, pack: SpecimenPack, view: OrbitCamera, excluded?: Set<number>,
) {
  const { counts } = p;
  let forest = counts.far + counts.trees + counts.smallTrees;
  let under = counts.plants - counts.smallTrees;
  const sprays = images.array(root, pack.sprays);

  const sampler = images.sampler(root);
  const sprayView = sprays.createView(d.texture2dArray(d.f32));

  function poolFor(ids: Set<string>) {
    const pool = meshPool.create(root, { ...pack.roomFor(ids), uvs1: true, extra: { pat: d.f32, col: d.vec4f } });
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
  const trees = reserve ? p.catalog.filter(id => id.startsWith('tree/')) : p.canopy;
  const canopy = poolFor(new Set(trees));
  const middle = phone ? undefined : poolFor(new Set(trees.map(id => 'mid/' + id)));
  const ground = poolFor(new Set(reserve ? p.catalog.filter(id => !id.startsWith('tree/')) : p.ground));
  const Grass = defineGrass(ground.pool);
  const meadow = instances.create(root, ground.pool, { kind: Grass, capacity: counts.grass + 1 + reserve });
  const undergrowth = instances.create(root, ground.pool, { kind: ground.kind, capacity: under + 1 + reserve });
  const near = instances.create(root, canopy.pool, { kind: canopy.kind, capacity: forest + 1 + reserve });
  const mid = middle && instances.create(root, middle.pool, { kind: middle.kind, capacity: forest + 1 + reserve });
  let loaded = new Uint8Array(p.cells.length / 3 * 2);
  let inflight = new Map<number, Promise<void>>();
  const position: V3 = [0, 0, 0], color: V3 = [1, 1, 1], rotation: Quat = [0, 0, 0, 1];
  const scale: V3 = [1, 1, 1];
  const placement = { position, rotation, scale, color, stiff: 1, rate: 0, fullHeight: 0 };
  let disposed = false;

  async function loadCell(cell: number, table: Placements, grass: boolean) {
    const ids = new Set<string>();
    cellMeshes(table, cell, grass, ids);
    await Promise.all([...ids].map(id => pack.load(id)));

    if (disposed || table !== p) return;

    for (let i = p.cells[cell + 1]; i < p.cells[cell + 2]; i++) {
      const id = p.members[i];

      if ((id >= forest + under) !== grass || excluded?.has(id)) continue;
      const specimen = place(id);

      if (grass) meadow.add(ground.mesh(specimen), placement);
      else if (id < forest) near.add(canopy.mesh(specimen), placement);
      else undergrowth.add(ground.mesh(specimen), placement);
    }
  }

  function place(id: number) {
    const r = id * ROW_WORDS, rows = p.rows;
    const specimen = p.catalog[rows[r + 9]];
    position[0] = rows[r]; position[1] = rows[r + 1]; position[2] = rows[r + 2];
    scale[0] = scale[1] = scale[2] = rows[r + 3];
    rotation[1] = rows[r + 4]; rotation[3] = rows[r + 5];
    color[0] = rows[r + 6]; color[1] = rows[r + 7]; color[2] = rows[r + 8];

    if (id < forest + under) {
      const metrics = pack.metrics.get(specimen)!;
      placement.stiff = rows[r + 10]; placement.rate = metrics.rate;
      placement.fullHeight = metrics.height * rows[r + 3];
    }

    return specimen;
  }

  // The middle mesh casts the moon shadow throughout the World. Loading it
  // once keeps a walking player's colour LOD and cell streaming out of the map.
  async function fillMiddle(table: Placements) {
    if (!mid || !middle) return;
    await Promise.all(table.canopy.map(id => pack.load('mid/' + id)));

    if (disposed || p !== table) return;
    mid.clear();

    for (let id = 0; id < forest; id++) {
      if (excluded?.has(id)) continue;
      const specimen = place(id);
      mid.add(middle.mesh('mid/' + specimen), placement);
    }
  }

  let lastX = NaN, lastZ = NaN, lastAheadX = NaN, lastAheadZ = NaN;
  let previousX = NaN, previousZ = NaN;
  let ready = Promise.resolve();

  const populateAround = (x: number, z: number, yaw = 0, frameSeconds = 0) => {
    const cx = Math.floor(x / CELL_SIZE), cz = Math.floor(z / CELL_SIZE);

    // Keep the entire current neighbourhood on turns and while walking backwards.
    // Direct entries start a new trajectory, so a jump never predicts across the map.
    const dx = x - previousX, dz = z - previousZ;
    const distance = Math.hypot(dx, dz);
    const moving = frameSeconds > 0 && distance > 0.001 && distance < CELL_SIZE;
    const lead = moving ? Math.min(2 * CELL_SIZE, 4 * distance / frameSeconds) / distance : 0;
    const facing = frameSeconds > 0 ? CELL_SIZE : 0;
    const ax = Math.floor((x + (moving ? dx * lead : 0) - Math.sin(yaw) * facing) / CELL_SIZE);
    const az = Math.floor((z + (moving ? dz * lead : 0) - Math.cos(yaw) * facing) / CELL_SIZE);
    previousX = x; previousZ = z;

    if (cx === lastX && cz === lastZ && ax === lastAheadX && az === lastAheadZ) return ready;
    lastX = cx; lastZ = cz; lastAheadX = ax; lastAheadZ = az;
    const waits: Promise<void>[] = [];

    const pending = inflight, done = loaded;

    function populate(x: number, z: number, radius: number, grass: boolean) {
      nearbyCells(p, x, z, radius, cell => {
        const key = (cell / 3) * 2 + Number(grass);

        if (done[key]) return;
        let task = pending.get(key);

        if (!task) {
          task = loadCell(cell, p, grass).then(() => { done[key] = 1; }).finally(() => { pending.delete(key); });
          pending.set(key, task);
        }

        waits.push(task);
      });
    }

    populate(cx, cz, meshReach, false);
    populate(cx, cz, grassReach, true);

    if (cx !== ax || cz !== az) {
      populate(ax, az, meshReach, false);
      populate(ax, az, grassReach, true);
    }

    ready = Promise.all(waits).then(() => {});
    // The scene awaits direct entries. A failed streaming cell retries on re-entry.
    void ready.catch(error => console.error('Loading vegetation cell', error));

    return ready;
  };

  const eye: [number, number, number] = [0, 0, 0];
  cameras.eyeOf(view.pose, eye);
  const firstCells = populateAround(eye[0], eye[2]);
  const distant = distantTrees(root, pack, p, forest, reserve, view, excluded);
  await Promise.all([firstCells, fillMiddle(p)]);

  return {
    refill: import.meta.env.DEV ? async (table: Placements, x: number, z: number) => {
      const { counts } = table;
      const trees = counts.far + counts.trees + counts.smallTrees, plants = counts.plants - counts.smallTrees;

      if (trees > near.capacity || plants > undergrowth.capacity || counts.grass > meadow.capacity)
        throw new Error('Preview capacity reached. Save the current strokes and reload.');
      p = table;
      forest = trees;
      under = plants;
      loaded = new Uint8Array(table.cells.length / 3 * 2);
      inflight = new Map();
      near.clear();
      undergrowth.clear();
      meadow.clear();
      distant.fill(table, forest);
      lastX = NaN;
      await Promise.all([populateAround(x, z), fillMiddle(table)]);
    } : undefined,
    meshCount: () => canopy.pool.meshes.length + ground.pool.meshes.length + (middle?.pool.meshes.length ?? 0), near, mid, undergrowth, meadow, cardSets: [distant.set], populateAround,
    destroy() {
      disposed = true;
      distant.destroy();
      mid?.destroy();
      middle?.pool.destroy();

      for (const resource of [near, undergrowth, meadow, canopy.pool, ground.pool, sprays]) resource.destroy();
    },
  };
}
