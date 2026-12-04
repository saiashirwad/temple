// Build the immutable town once. Keep merged vertex arrays and the gameplay data used on the main thread.
import { mergeModels, P } from '../../render/geo.ts';
import { buildPond } from './pond.ts';
import { footprints } from '../../sim/routes.ts';
import { buildGrounds } from './grounds.ts';
import { buildStreet } from './street.ts';
import { buildTemple } from './temple.ts';
import { buildVillage } from './village/index.ts';

export function buildTown() {
  const temple = buildTemple(), grounds = buildGrounds(), street = buildStreet(), village = buildVillage(), pond = buildPond();
  const models = [temple.model, grounds.model, street.model, village.model, pond.model];
  const solids = [...temple.solids, ...grounds.solids, ...street.solids, ...village.solids, ...pond.solids];
  const meshes = models.flatMap(m => m.meshes);
  const isFlame = (mesh: typeof meshes[number]) => Math.round(mesh.extra?.pat?.[0] ?? 0) === P.FLAME;

  return {
    buildings: mergeModels([{ meshes: meshes.filter(m => !isFlame(m)), images: [] }]),
    flames: mergeModels([{ meshes: meshes.filter(isFlame), images: [] }]),
    placed: [...temple.props, ...street.props, ...grounds.props, ...village.props, ...pond.props],
    solids, feet: footprints(solids),
    lamps: [...temple.lamps, ...grounds.lamps, ...street.lamps, ...village.lamps, ...pond.lamps],
    streetLights: street.lamps.filter(l => l.spot).map(l => l.position),
    gaps: grounds.gaps,
    /** Where people spend the evening indoors, for their plans (baked, not sent in the town pack). */
    evening: { rooms: village.rooms, doorLamps: village.doorLamps, floors: village.worshipFloors },
    village: { homes: village.homes, tulsi: village.tulsi, seats: village.seats, chimneys: village.chimneys, steam: village.steam, indoors: village.indoors },
  };
}
