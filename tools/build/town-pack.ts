import { gzipSync } from 'node:zlib';
import { buildTown } from '../../src/world/town/build.ts';
import type { TownDirectory } from '../../src/world/town/load.ts';
import { lantern } from '../../src/world/trail/lantern.ts';
import { autoOccupants, scooterOccupants, busOccupants } from '../../src/world/town/vehicle-meshes.ts';
import { provisionShutter } from '../../src/world/town/street.ts';
import { collisionLand } from './collision-land.ts';
import { writePack } from './pack.ts';

export function bakeTown(level: number) {
  const town = buildTown();
  const arrays: ArrayBufferView[] = [];
  const models: TownDirectory['render']['models'] = [];

  function add(model: typeof town.buildings) {
    const id = models.length;
    models.push(model.meshes.map(m => {
      arrays.push(m.positions, m.normals, m.uvs, m.extra!.pat!, m.extra!.col!, m.indices);

      return { vertices: m.positions.length / 3, indices: m.indices.length, material: m.material };
    }));

    return id;
  }

  const { solids, feet, gaps, village, placed, lamps, streetLights } = town;

  const render = { buildings: add(town.buildings), flames: add(town.flames), lantern: add(lantern()),
    occupants: { auto: add(autoOccupants()), scooter: add(scooterOccupants()), bus: add(busOccupants()) },
    shutter: add(provisionShutter()),
    placed, lamps, streetLights, models };

  const land = collisionLand().map(m => {
    arrays.push(m.positions, m.indices);

    return { positions: m.positions.length, indices: m.indices.length };
  });

  const directory: TownDirectory = { render, gameplay: { solids, feet, gaps, village, land } };

  return { source: gzipSync(writePack(1, directory, arrays), { level }), assets: new Map() };
}
