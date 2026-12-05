// Now and then something passes on the road: a scooter heading home, a woman riding side-saddle
// behind her husband; a yellow-and-black autorickshaw puttering the other way, its driver in
// khaki; and the last red KSRTC bus of the evening, its tube lights glowing green-white through
// open windows, a few tired heads inside. Each keeps to the left, follows the road's bends and
// rises, and carries its headlamp and tail light with it; the bus also lights the road beside it.
// Where each is and how fast it goes is the Model's (sim/traffic.ts); this file dresses them.

import type { ModelData } from '@typegpu/kit/gltf';
import { loadModel } from '../../render/model-files.ts';
import type { autoOccupants } from './vehicle-meshes.ts';
import type { V3 } from '../../render/geo.ts';
import { heightAt, roadZ } from '../terrain.ts';
import { VEHICLES, vehicleX, type Vehicle, type VehicleKind } from '../../content/traffic.ts';

// Keep the axles in mesh space. The parked auto uses the same file with the three nodes attached.
const autoAxles = ['wheel-front', 'wheel-left', 'wheel-right'] as const;
const scooterAxles = ['wheel-front', 'wheel-rear'] as const;

const busAxles = ['wheel-front-left', 'wheel-front-right', 'wheel-rear-left', 'wheel-rear-right'] as const;

const [rickshaw, scooter, bus] = await Promise.all([
  loadModel(import.meta.env.BASE_URL + 'models/rickshaw.glb', { parts: autoAxles }),
  loadModel(import.meta.env.BASE_URL + 'models/scooter.glb', { parts: scooterAxles }),
  loadModel(import.meta.env.BASE_URL + 'models/bus.glb', { parts: busAxles }),
]);

function occupiedVehicle<N extends string>(asset: ModelData<N>, axles: readonly [N, ...N[]], occupants: ReturnType<typeof autoOccupants>) {
  const wheels = axles.map(axle => {
    const at: V3 = [...asset.parts[axle].position];

    return { at, rad: at[1] };
  });

  const meshes = [...asset.meshes, ...occupants.meshes];

  const wheelModel = { meshes: asset.parts[axles[0]].meshes, images: [] };

  return { model: { meshes, images: asset.images }, wheels, wheelModel };
}

interface Rider {
  model: ReturnType<typeof autoOccupants>;
  /** Its wheels, which turn as it goes. */
  wheels: { at: V3; rad: number }[];
  wheelModel: ReturnType<typeof autoOccupants>;
  /** How it runs, which the Model steps. */
  vehicle: Vehicle;
  /** Where its headlamp sits, ahead of the origin, and its tail behind. */
  lamp: { forward: number; up: number; back: number };
  /** Light spilling from it onto the road, as the bus's lit windows do. */
  glow?: { color: V3; intensity: number; range: number; up: number };
}

const look = (kind: VehicleKind) => VEHICLES.find((v) => v.kind === kind)!;

/** One per entry in `VEHICLES`, in its order: the Model's columns are by that slot. */
export const RIDERS = (occupants: Record<VehicleKind, ReturnType<typeof autoOccupants>>): Rider[] => [
  { ...occupiedVehicle(scooter, scooterAxles, occupants.scooter), vehicle: look('scooter'), lamp: { forward: 0.7, up: 1.06, back: 0.9 } },
  { ...occupiedVehicle(rickshaw, autoAxles, occupants.auto), vehicle: look('auto'), lamp: { forward: 1.25, up: 0.84, back: 1.1 } },
  { ...occupiedVehicle(bus, busAxles, occupants.bus), vehicle: look('bus'), lamp: { forward: 5.6, up: 0.95, back: 5.6 }, glow: { color: [0.75, 1, 0.82], intensity: 5, range: 8, up: 2.0 } },
];

/** Where a vehicle that has run `s` metres is: its position, heading and the road's slope. */
export function ridePose(v: Vehicle, s: number) {
  const x = vehicleX(v, s);
  const lane = -v.dir * v.lane;
  const z = roadZ(x) + lane;
  const reach = v.kind === 'bus' ? 4 : 1;
  const ahead = x + v.dir * reach;
  const za = roadZ(ahead) + lane;
  const yaw = Math.atan2(ahead - x, za - z);
  const behind = x - v.dir * reach;
  const zb = roadZ(behind) + lane;
  const y = v.kind === 'bus' ? Math.min(heightAt(ahead, za), heightAt(behind, zb), heightAt(x, z)) : heightAt(x, z);
  const pitch = Math.atan2(heightAt(ahead, za) - heightAt(behind, zb), Math.hypot(ahead - behind, za - zb));

  return { position: [x, y, z] satisfies V3, yaw, pitch };
}
