// Now and then something passes on the road: a scooter heading home, a woman riding side-saddle
// behind her husband; a yellow-and-black autorickshaw puttering the other way, its driver in
// khaki; and the last red KSRTC bus of the evening, its tube lights glowing green-white through
// open windows, a few tired heads inside. Each keeps to the left, follows the road's bends and
// rises, and carries its headlamp and tail light with it; the bus also lights the road beside it.

import { load, type ModelData } from '@typegpu/kit/gltf';
import type { autoOccupants } from './vehicle-meshes.ts';
import type { V3 } from '../../render/geo.ts';
import { heightAt, roadZ } from '../terrain.ts';
import { boot } from '../../game/boot.ts';

// Keep the axles in mesh space. The parked auto uses the same file with the three nodes attached.
const autoAxles = ['wheel-front', 'wheel-left', 'wheel-right'] as const;
const scooterAxles = ['wheel-front', 'wheel-rear'] as const;

const busAxles = ['wheel-front-left', 'wheel-front-right', 'wheel-rear-left', 'wheel-rear-right'] as const;

const [rickshaw, scooter, bus] = await Promise.all([
  load(import.meta.env.BASE_URL + 'models/rickshaw.glb', { parts: autoAxles }),
  load(import.meta.env.BASE_URL + 'models/scooter.glb', { parts: scooterAxles }),
  load(import.meta.env.BASE_URL + 'models/bus.glb', { parts: busAxles }),
]);

function paintedMeshes(model: Pick<ModelData, 'meshes'>) {
  return model.meshes.map(mesh => ({
    ...mesh,
    extra: { col: new Float32Array(mesh.positions.length / 3 * 4).fill(1) },
  }));
}

function occupiedVehicle<N extends string>(asset: ModelData<N>, axles: readonly [N, ...N[]], occupants: ReturnType<typeof autoOccupants>) {
  const wheels = axles.map(axle => {
    const at: V3 = [...asset.parts[axle].position];

    return { at, rad: at[1] };
  });

  const meshes = [...paintedMeshes(asset), ...occupants.meshes];

  const wheelModel = { meshes: paintedMeshes(asset.parts[axles[0]]), images: [] };

  return { model: { meshes, images: asset.images }, wheels, wheelModel };
}

export type RiderKind = 'scooter' | 'auto' | 'bus';

export interface Rider {
  model: ReturnType<typeof autoOccupants>;
  /** Its wheels, which turn as it goes. */
  wheels: { at: V3; rad: number }[];
  wheelModel: ReturnType<typeof autoOccupants>;
  kind: RiderKind;
  /** Metres per second, the direction along x, how long one round takes and when it starts. */
  speed: number;
  dir: 1 | -1;
  period: number;
  start: number;
  /** Where its headlamp sits, ahead of the origin, and its tail behind. */
  lamp: { forward: number; up: number; back: number };
  /** Light spilling from it onto the road, as the bus's lit windows do. */
  glow?: { color: V3; intensity: number; range: number; up: number };
  /** How far from the road's middle it keeps. */
  lane: number;
}

// Timed so nothing on the same side meets: the bus sets off ten seconds behind a scooter, slower
// than it, and is gone before the next scooter comes
export const RIDERS = (occupants: Record<RiderKind, ReturnType<typeof autoOccupants>>): Rider[] => [
  { ...occupiedVehicle(scooter, scooterAxles, occupants.scooter), kind: 'scooter', speed: 10, dir: 1, period: 38, start: 6, lamp: { forward: 0.7, up: 1.06, back: 0.9 }, lane: 1.6 },
  { ...occupiedVehicle(rickshaw, autoAxles, occupants.auto), kind: 'auto', speed: 7, dir: -1, period: 61, start: 24, lamp: { forward: 1.25, up: 0.84, back: 1.1 }, lane: 1.5 },
  { ...occupiedVehicle(bus, busAxles, occupants.bus), kind: 'bus', speed: 9, dir: 1, period: 76, start: 16, lamp: { forward: 5.6, up: 0.95, back: 5.6 }, glow: { color: [0.75, 1, 0.82], intensity: 5, range: 8, up: 2.0 }, lane: 1.75 },
];

/** Test only: every rider parked by the tea shop. */
const PARK = boot.has('park');

/** Where a rider is at time `t`: on stage, its position, heading and the road's slope. */
export function rideAt(r: Rider, t: number) {
  const span = 230;
  const travel = ((t - r.start) % r.period + r.period) % r.period;
  const s = travel * r.speed;
  const on = PARK || (t > r.start && s < span);
  const x = PARK ? { scooter: -3, auto: 4, bus: -14 }[r.kind] : r.dir > 0 ? -span / 2 + s : span / 2 - s;
  const lane = -r.dir * r.lane;
  const z = roadZ(x) + lane;
  const reach = r.kind === 'bus' ? 4 : 1;
  const ahead = x + r.dir * reach;
  const za = roadZ(ahead) + lane;
  const yaw = Math.atan2(ahead - x, za - z);
  const behind = x - r.dir * reach;
  const zb = roadZ(behind) + lane;
  const y = r.kind === 'bus' ? Math.min(heightAt(ahead, za), heightAt(behind, zb), heightAt(x, z)) : heightAt(x, z);
  const pitch = Math.atan2(heightAt(ahead, za) - heightAt(behind, zb), Math.hypot(ahead - behind, za - zb));

  return { on, position: [x, y, z] satisfies V3, yaw, pitch, travelled: s };
}
