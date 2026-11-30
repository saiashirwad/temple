// The things people leave about: chairs, bottles, gas tanks, brass, poles, ferns. Photo-scanned
// CC0 models from Poly Haven, shrunk by tools/models/fetch.ts into public/models, each drawn
// with its own textures and lit by the lamps and the moon like everything else.
import { gltf, instances, shading, meshPool } from '@typegpu/kit';
import { std } from 'typegpu';
import sizes from 'virtual:temple-prop-sizes';
import { PROP_WORDS, type PropGroup, type PropTable } from '../world/town/props.ts';
import { d } from 'typegpu';

type ModelData = Awaited<ReturnType<typeof gltf.load>>;

/** Fetches every model the placements name, once each. */
export async function loadProps(groups: PropGroup[]) {
  const names = groups.map(p => p.name);
  const base = import.meta.env.BASE_URL;
  // Shared maps have their content hash in the filename, so later variants can reuse the response.
  const fetchModel = (url: string) => fetch(url, url.includes('/shared/') ? { cache: 'force-cache' } : undefined);
  const models = await Promise.all(names.map(n => gltf.load(`${base}models/${sizes[n]!.file}`, { fetch: fetchModel })));

  return new Map<string, ModelData>(names.map((n, i) => [n, models[i]!]));
}

/**
 * A prop's own textures, a little dustier and less shiny than a studio scan: night-time grime
 * that keeps them from looking pasted in.
 */
export const Prop = instances.define('Prop', {
  material: (_pixel, base) => {
    'use gpu';
    const m = shading.Material(base);
    m.roughness = std.min(1, base.roughness * 1.08 + 0.04);
    m.color = base.color * 0.92;

    return m;
  },
});

/** Upload every prop of a selected model using its original placement IDs. */
export function placeProps(pool: meshPool.MeshPool, set: ReturnType<typeof instances.create<typeof Prop>>, models: Map<string, ModelData>, { rows }: PropTable, groups: PropGroup[]) {
  const placement = { position: d.vec3f(), rotation: d.vec4f(), scale: d.vec3f(), color: d.vec3f() };

  const transform = { position: placement.position, rotation: placement.rotation, scale: placement.scale };

  return groups.map(({ name, ids }) => {
    const mesh = pool.add(models.get(name)!);

    for (const id of ids) {
      const i = id * PROP_WORDS;

      for (let j = 0; j < 3; j++) {
        placement.position[j] = rows[i + j];
        placement.scale[j] = rows[i + 3 + j];
        placement.color[j] = rows[i + 8 + j];
      }

      placement.rotation[1] = rows[i + 6]; placement.rotation[3] = rows[i + 7];
      set.add(mesh, rows[i + 8] < 0 ? transform : placement);
    }

    return mesh;
  });
}

/** Reserve one pool for the entire world even when distant models have yet to download. */
export function propBudget(groups: PropGroup[]) {
  const used = groups.map(group => sizes[group.name]!);
  const pool = meshPool.roomFor(used);
  const uvs1 = used.some(size => size.uvs1) ? { uvs1: true as const } : {};

  return { pool: { ...pool, ...uvs1 }, rows: groups.reduce((n, p) => n + sizes[p.name]!.meshes * p.ids.length, 0) };
}

export const propNear = (group: PropGroup, rows: Float32Array, at: readonly number[]) =>
  group.ids.some(id => Math.hypot(rows[id * PROP_WORDS] - at[0], rows[id * PROP_WORDS + 2] - at[1]) <= 180);

export function splitProps({ groups, rows }: PropTable, at?: readonly number[]) {
  const first: PropGroup[] = [], later: PropGroup[] = [];

  for (const g of groups) {
    if (!at || propNear(g, rows, at)) first.push(g);
    else later.push(g);
  }

  return { first, later };
}
