import { ROW_WORDS, CELL_SIZE, type Placements } from '../layout.ts';
import { addMember, cellKey, groupCells } from '../cells.ts';
import { bakeCover } from '../../sim/cover.ts';
import { treeForms } from '../../content/trees.ts';
import type { V3 } from '../../render/geo.ts';
import type { plantAll } from './planting.ts';
import { farSpecimens, specimens, type Specimen } from './specimens.ts';
import type { meadowPlaces } from './meadow.ts';

// Used by the World bake and by the workbench when its Control surface changes planting.
export function placementTable(planted: ReturnType<typeof plantAll>, meadow: ReturnType<typeof meadowPlaces>, trunkOf: (s: Specimen) => number): Placements {
  const { far, trees, plants } = planted;
  const small = plants.filter(p => p.specimen.id.startsWith('tree/'));
  const under = plants.filter(p => !p.specimen.id.startsWith('tree/'));
  const counts = { far: far.length, trees: trees.length, smallTrees: small.length, plants: plants.length, grass: meadow.length };
  const catalog = Object.values(specimens).flat().map(s => s.id);
  const indices = new Map(catalog.map((name, i) => [name, i]));
  const canopy = new Set<string>(), ground = new Set(catalog.filter(id => id.startsWith('meadow/')));
  const grass = { short: specimens.shortMeadow, mid: specimens.midMeadow, tall: specimens.tallMeadow };
  const stiffness = new Map(Object.entries(treeForms).map(([s, form]) => [s, form.stiffness]));
  const total = far.length + trees.length + plants.length + meadow.length;
  const rows = new Float32Array(total * ROW_WORDS);
  const groups = new Map<number, number[]>();
  let row = 0;

  function append(at: V3, yaw: number, scale: number, specimen: Specimen, stiff: number, tint: V3 = [1, 1, 1]) {
    const x = Math.fround(at[0]), z = Math.fround(at[2]);
    const angle = Math.fround(yaw);
    const card = row < far.length + trees.length + small.length;
    const sample = !card || Math.hypot(x, z) <= 200 ? -1 : (((Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1) + 1) % 1;
    rows.set([...at, scale, Math.sin(angle / 2), Math.cos(angle / 2), ...tint, indices.get(specimen.id)!, stiffness.get(specimen.species) ?? stiff, card ? Math.cos(angle) : 0, card ? -Math.sin(angle) : 0, sample], row * ROW_WORDS);
    row++;
  }

  for (const p of far) {
    const s = p.specimen ?? farSpecimens[p.kind];
    canopy.add(s.id);
    append(p.at, p.yaw, p.scale, s, 2, p.tint);
  }

  for (const p of [...trees, ...small, ...under]) {
    (p.specimen.id.startsWith('tree/') ? canopy : ground).add(p.specimen.id);
    append(p.at, p.yaw, p.scale, p.specimen, p.stiff, p.tint);
  }

  meadow.forEach((p, i) => {
    const variants = grass[p.length];
    append(p.at, p.yaw, p.scale, variants[i % variants.length]!, 0);
  });

  function indexCells(start: number, end: number) {
    for (let id = start; id < end; id++) {
      const at = id * ROW_WORDS;
      addMember(groups, cellKey(Math.floor(rows[at] / CELL_SIZE), Math.floor(rows[at + 2] / CELL_SIZE)), id);
    }
  }

  const forest = far.length + trees.length + small.length;
  indexCells(forest + under.length, total);
  indexCells(forest, forest + under.length);
  indexCells(0, forest);
  const trunks: number[] = [], radii: number[] = [];
  const colliderTrees: { at: V3; scale: number; trunk: number }[] = [];

  function collider(id: number, radius: number) {
    if (radius <= 0.08) return;
    const i = id * ROW_WORDS;
    trunks.push(id);
    radii.push(radius);
    colliderTrees.push({ at: [rows[i], rows[i + 1], rows[i + 2]], scale: rows[i + 3], trunk: radius });
  }

  trees.forEach((p, i) => collider(far.length + i, trunkOf(p.specimen)));
  far.forEach((p, i) => collider(i, p.specimen ? trunkOf(p.specimen) : 0.2));
  const cover = bakeCover(colliderTrees, plants.filter(p => p.cover !== false).map(p => ({ at: [Math.fround(p.at[0]), Math.fround(p.at[1]), Math.fround(p.at[2])], scale: Math.fround(p.scale) })));

  return { counts, catalog, canopy: [...canopy], ground: [...ground], rows, ...groupCells(groups), trunks: Uint32Array.from(trunks), radii: Float64Array.from(radii), cover };
}
