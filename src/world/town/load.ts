import type { buildTown } from './build.ts';
import type { WorldColliders } from '../../physics/physics.ts';
import { fetchPack, readPack } from '../pack.ts';

type Town = ReturnType<typeof buildTown>;

type Geometry = Town['buildings'];


type MeshRecord = { vertices: number; indices: number; material: Geometry['meshes'][number]['material'] };

export interface TownDirectory {
  render: {
    models: MeshRecord[][];
    buildings: number; flames: number; lantern: number; shutter: number;
    occupants: Record<'scooter' | 'auto' | 'bus', number>;
    placed: Town['placed']; lamps: Town['lamps']; streetLights: Town['streetLights'];
  };
  gameplay: Pick<Town, 'solids' | 'feet' | 'gaps' | 'village'> & { land: { positions: number; indices: number }[] };
}

export function decodeTown(buffer: ArrayBuffer) {
  const { directory: { render, gameplay }, take, finish } = readPack<TownDirectory>(buffer, 1);

  const models: Geometry[] = render.models.map(records => ({ images: [], meshes: records.map(({ vertices, indices, material }) => ({
    positions: take(Float32Array, vertices * 3), normals: take(Float32Array, vertices * 3), uvs: take(Float32Array, vertices * 2),
    extra: { pat: take(Float32Array, vertices), col: take(Float32Array, vertices * 4) }, indices: take(Uint32Array, indices), material,
  })) }));

  const land: WorldColliders['land'] = gameplay.land.map(m => ({ positions: take(Float32Array, m.positions), indices: take(Uint32Array, m.indices) }));
  finish();
  const occupants = render.occupants;

  return { ...gameplay, land, placed: render.placed, lamps: render.lamps, streetLights: render.streetLights,
    shutter: models[render.shutter]!, buildings: models[render.buildings]!, flames: models[render.flames]!, lantern: models[render.lantern]!,
    occupants: { scooter: models[occupants.scooter]!, auto: models[occupants.auto]!, bus: models[occupants.bus]! },
  };
}

export type TownData = ReturnType<typeof decodeTown>;

export async function loadTown() {
  return decodeTown(await fetchPack(document.querySelector<HTMLLinkElement>('#world-town')!.href));
}
