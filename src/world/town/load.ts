import type { V3 } from '../../render/geo.ts';
import type { PropGroup } from './props.ts';
import type { buildTown } from './build.ts';
import type { WorldColliders } from '../../physics/physics.ts';
import { fetchPack, readPack } from '../baked-pack.ts';

type Town = ReturnType<typeof buildTown>;

type Geometry = Town['buildings'];

type MeshRecord = { vertices: number; indices: number; material: Geometry['meshes'][number]['material'] };

export interface TownDirectory {
  render: {
    models: MeshRecord[][];
    buildings: number; flames: number; lantern: number; shutter: number;
    occupants: Record<'scooter' | 'auto' | 'bus', number>;
    props: PropGroup[]; propWords: number; wicks: V3[]; farLights: { at: V3; color: V3; strength: number }[]; lamps: Town['lamps']; streetLights: Town['streetLights'];
  };
  gameplay: Pick<Town, 'feet' | 'gaps' | 'village'> & { staticColliders: number; land: { positions: number; indices: number }[] };
}

export function decodeTown(buffer: ArrayBuffer) {
  const { directory: { render, gameplay }, take, finish } = readPack<TownDirectory>(buffer, 3);

  function indices(count: number) {
    const faces = take(Uint32Array, count);

    for (let i = 1; i < count; i++) faces[i] += faces[i - 1];

    return faces;
  }

  const models: Geometry[] = render.models.map(records => ({ images: [], meshes: records.map(({ vertices, indices: count, material }) => ({
    positions: take(Float32Array, vertices * 3), normals: take(Float32Array, vertices * 3), uvs: take(Float32Array, vertices * 2),
    extra: { pat: take(Float32Array, vertices), col: take(Float32Array, vertices * 4) }, indices: indices(count), material,
  })) }));

  const land: WorldColliders['land'] = gameplay.land.map(m => ({ positions: take(Float32Array, m.positions), indices: indices(m.indices) }));
  const staticColliders = take(Float64Array, gameplay.staticColliders);
  const placed = { groups: render.props, rows: take(Float32Array, render.propWords) };
  finish();
  const occupants = render.occupants;

  return { ...gameplay, land, placed, staticColliders, wicks: render.wicks, farLights: render.farLights, lamps: render.lamps, streetLights: render.streetLights,
    shutter: models[render.shutter]!, buildings: models[render.buildings]!, flames: models[render.flames]!, lantern: models[render.lantern]!,
    occupants: { scooter: models[occupants.scooter]!, auto: models[occupants.auto]!, bus: models[occupants.bus]! },
  };
}

export type TownData = ReturnType<typeof decodeTown>;

export async function loadTown() {
  return decodeTown(await fetchPack(document.querySelector<HTMLLinkElement>('#world-town')!.href));
}
