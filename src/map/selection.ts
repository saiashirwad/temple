// What a selection looks like in a list and in a message: one row per thing, with the id an agent
// can resolve, what kind of thing it is, its name and where it stands. Also what a box of ground
// contains. Pure: the list, the copy button and the tests all use these.

import { anchorOf, type Feature, type LayerId, type XZ } from './features.ts';
import { selectionId, type Selection } from './ids.ts';
import type { Plantings } from './trees.ts';
import { groupName, plantingLayer } from './trees.ts';

export interface Row {
  id: string;
  /** The kind of thing: a house, a viewpoint, a point of ground. */
  type: string;
  name: string;
  /** Where it stands; lines and regions say what they cover instead. */
  where: string;
  /** Where in the code it is authored and how to find it there. */
  source: string;
}

const at = ([x, z]: XZ) => `x ${x.toFixed(1)}, z ${z.toFixed(1)}`;

/** The counts of plantings inside a box, by group name, for the layers showing. */
export function countIn(p: Plantings, box: readonly [number, number, number, number], shows: (layer: LayerId) => boolean) {
  const counts = new Map<string, number>();

  for (let i = 0; i < p.count; i++) {
    const x = p.x[i]!, z = p.z[i]!;

    if (x < box[0] || x > box[2] || z < box[1] || z > box[3] || !shows(plantingLayer(p.group[i]!))) continue;
    const name = groupName(p, i);
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }

  return counts;
}

/** The selection an id names, or null when nothing in the map has that id. The inverse of selectionId(). */
export function resolve(id: string, byId: ReadonlyMap<string, Feature>, p: Plantings): Selection | null {
  if (byId.has(id)) return { kind: 'feature', id };
  const planting = /^planting:(\d+)$/.exec(id);

  if (planting) return Number(planting[1]) < p.count ? { kind: 'planting', index: Number(planting[1]) } : null;
  const nums = (text: string) => text.split(',').map(Number);
  const point = /^point:(-?[\d.]+,-?[\d.]+)$/.exec(id);

  if (point) {
    const [x, z] = nums(point[1]!);

    return { kind: 'ground', at: [x!, z!] };
  }

  const region = /^region:(-?[\d.]+,-?[\d.]+,-?[\d.]+,-?[\d.]+)$/.exec(id);

  if (region) {
    const [a, b, c, d] = nums(region[1]!);

    return { kind: 'region', box: [a!, b!, c!, d!] };
  }

  return null;
}

export function describe(s: Selection, byId: ReadonlyMap<string, Feature>, p: Plantings): Row {
  const id = selectionId(s);

  if (s.kind === 'feature') {
    const f = byId.get(s.id);

    if (!f) return { id, type: 'unknown', name: s.id, where: '', source: '' };
    const g = f.geometry;
    const where = g.kind === 'line' ? `${g.pts.length} points from ${at(g.pts[0]!)}` : g.kind === 'polygon' ? `around ${at(anchorOf(g))}` : at(g.at);

    return { id, type: f.kind, name: f.name, where, source: `${f.source} · ${f.find}` };
  }

  if (s.kind === 'planting') {
    const species = p.catalog[p.species[s.index]!] ?? 'unknown';

    return { id, type: groupName(p, s.index) === 'understory' ? 'plant' : 'tree', name: species, where: at([p.x[s.index]!, p.z[s.index]!]), source: `row ${s.index} of the baked World placement table (default seed 42)` };
  }

  if (s.kind === 'ground') return { id, type: 'point', name: 'bare ground', where: at(s.at), source: 'literal coordinates' };
  const counts = countIn(p, s.box, () => true);

  return {
    id, type: 'region', name: [...counts].map(([k, n]) => `${n} ${k}`).join(', ') || 'no plantings',
    where: `x ${s.box[0]} to ${s.box[2]}, z ${s.box[1]} to ${s.box[3]}`, source: 'a rectangle of ground, metres',
  };
}

/** The text the Copy IDs button puts on the clipboard: a line for each thing, led by its id. */
export function copyText(rows: readonly Row[]): string {
  const head = `Temple map selection, ${rows.length} ${rows.length === 1 ? 'item' : 'items'}. Each id resolves as docs/map.md says; \`npm run map:id -- <id>\` prints the exact thing.`;

  return [head, ...rows.map(r => `- ${r.id} | ${r.type} | ${r.name} | ${r.where} | ${r.source}`)].join('\n');
}

/** A summary of a selection by type: "3 houses, 1 viewpoint". */
export function summary(rows: readonly Row[]): string {
  const counts = new Map<string, number>();

  for (const r of rows) counts.set(r.type, (counts.get(r.type) ?? 0) + 1);

  return [...counts].map(([type, n]) => `${n} ${type}${n === 1 ? '' : type.endsWith('s') ? '' : 's'}`).join(', ');
}

/** The selections a box of ground contains: features anchored (or, for lines and areas, with a vertex) in it, then the region itself. */
export function inBox(
  box: readonly [number, number, number, number], features: readonly Feature[], p: Plantings,
  shows: (layer: LayerId) => boolean, placed: (f: Feature) => XZ,
): Selection[] {
  const inside = ([x, z]: XZ) => x >= box[0] && x <= box[2] && z >= box[1] && z <= box[3];
  const found: Selection[] = [];

  for (const f of features) {
    if (!shows(f.layer)) continue;
    const g = f.geometry;
    const hit = g.kind === 'line' || g.kind === 'polygon' ? g.pts.some(inside) : inside(placed(f));

    if (hit) found.push({ kind: 'feature', id: f.id });
  }

  const area = (box[2] - box[0]) * (box[3] - box[1]);

  if (area >= 400 && countIn(p, box, shows).size) found.push({ kind: 'region', box: [Math.round(box[0]), Math.round(box[1]), Math.round(box[2]), Math.round(box[3])] });

  return found;
}
