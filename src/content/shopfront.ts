import { ROAD } from './world.ts';

// Along this stretch the road is straight. All offsets are measured from the road centre.
// The scanned seat is 0.65 m high. The seated clip rests at 0.44 m with feet on the ground.
export const teaBench = { grandfather: -1.3, seller: 1.25, seatScaleY: 0.44 / 0.65 };
export const provision = { x: -1.6, z: ROAD.z + ROAD.half + 1.7, sill: 0.81, opening: 1.95 };
export const parkedScooter = { x: -0.9, z: ROAD.z + ROAD.half + 0.38, yaw: Math.PI / 2 + 0.25 };

export function shutterDrop(seconds: number) {
  const pull = Math.max(0, Math.min(1, (seconds - 1.5) / 2.8));

  return (provision.opening - provision.sill) * pull * pull * (3 - 2 * pull);
}
