import { wildlifeSites } from './ambient-wildlife.ts';
import { animalMesh } from '../world/ambient-meshes.ts';
import type { InspectionFrame } from './asset-files.ts';
import { buildVillage } from '../world/town/village.ts';
import { PLOTS } from '../world/town/town.ts';
import { heightAt, roadZ } from '../world/terrain.ts';
import { ROAD } from './world.ts';
import { Builder, mergeModels } from '../render/geo.ts';
import { buildChurch } from '../world/town/church.ts';
import { buildGrounds } from '../world/town/grounds.ts';
import { buildMosque } from '../world/town/mosque.ts';
import { buildPond } from '../world/town/pond.ts';
import { buildStreet } from '../world/town/street.ts';
import { buildTemple } from '../world/town/temple.ts';
import { proceduralVehicle, wheelInto } from '../world/town/vehicle-meshes.ts';
import { buildBungalow } from '../world/trail/bungalow.ts';
import { BRIDGE, buildRiver } from '../world/trail/bridge.ts';
import { lantern } from '../world/trail/lantern.ts';
import { specimens } from '../world/vegetation/specimens.ts';

type Geometry = ReturnType<Builder['model']>;

function assembly(draw: (builder: Builder) => void) {
  return () => {
    const builder = new Builder();
    draw(builder);

    return builder.model();
  };
}

function vehicle(kind: 'scooter' | 'bus') {
  const rider = proceduralVehicle(kind);
  const wheels = new Builder(true);

  for (const wheel of rider.wheels) wheelInto(wheels, wheel.at, wheel.rad, wheel.wid);

  return mergeModels([rider.model, wheels.model()]);
}

function procedural(id: string, source: string, build: (seed?: number) => Geometry, seed?: number) {
  return { id, kind: 'mesh' as const, source: 'src/world/' + source, build, seed, licence: 'Project-authored', budgets: null };
}

// For meshes spanning a whole route, orbit one authored site on that route.
const plot = PLOTS[0];
const shopZ = roadZ(3.4) + ROAD.half + 1.7;
const village: InspectionFrame = { target: [plot.x, heightAt(plot.x, plot.z) + 2, plot.z], span: 22 };
const shop: InspectionFrame = { target: [3.4, heightAt(3.4, shopZ) + 2, shopZ], span: 18 };
const bridge: InspectionFrame = { target: [BRIDGE.x, (BRIDGE.ya + BRIDGE.yb) / 2, BRIDGE.z], span: BRIDGE.a + BRIDGE.b };

export const proceduralAssets = [
  ...wildlifeSites.map(({ species }) => procedural(species, 'ambient-meshes.ts', () => animalMesh(species))),
  ...Object.values(specimens).flat().map(s => procedural(s.id, 'vegetation/specimens.ts', s.build, s.seed)),
  procedural('town/temple', 'town/temple.ts', () => buildTemple().model),
  procedural('town/grounds', 'town/grounds.ts', () => buildGrounds().model),
  { ...procedural('town/street', 'town/street.ts', () => buildStreet().model), framing: shop },
  { ...procedural('town/village', 'town/village.ts', () => buildVillage().model), framing: village },
  procedural('town/pond', 'town/pond.ts', buildPond),
  procedural('town/church', 'town/church.ts', assembly(buildChurch)),
  procedural('town/mosque', 'town/mosque.ts', assembly(buildMosque)),
  procedural('trail/bungalow', 'trail/bungalow.ts', assembly(buildBungalow)),
  { ...procedural('trail/bridge', 'trail/bridge.ts', assembly(buildRiver)), framing: bridge },
  procedural('trail/lantern', 'trail/lantern.ts', lantern),
  ...(['scooter', 'bus'] as const).map(kind => procedural('traffic/' + kind, 'town/vehicle-meshes.ts', () => vehicle(kind))),
];
