// Moves one body toward a target: ease the speed, turn the yaw, step along it. Pure over the
// columns it is given, which are the Model's for the dholes and the World's for the herd.
import { TUNING } from '../content/tuning.ts';
import { approach, wrap } from '../math/math.ts';

type Column = { [slot: number]: number };

export interface Steered { x: Column; z: Column; yaw: Column; speed: Column }

export function steer(c: Steered, i: number, tx: number, tz: number, pace: number, dt: number, turn: number = TUNING.move.turn) {
  const dx = tx - c.x[i]!, dz = tz - c.z[i]!;
  const d = Math.hypot(dx, dz);
  c.speed[i] = approach(c.speed[i]!, d > TUNING.move.arrive ? Math.min(pace, d * TUNING.move.brake) : 0, TUNING.move.accel, dt);

  if (d > TUNING.move.arrive) c.yaw[i] = c.yaw[i]! + wrap(Math.atan2(dx, dz) - c.yaw[i]!) * Math.min(1, dt * turn);
  c.x[i] = c.x[i]! + Math.sin(c.yaw[i]!) * c.speed[i]! * dt;
  c.z[i] = c.z[i]! + Math.cos(c.yaw[i]!) * c.speed[i]! * dt;
}
