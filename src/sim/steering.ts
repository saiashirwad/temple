// Moves one body toward a target: ease the speed, turn the yaw, step along it. Pure over the
// columns it is given. `aim` does the speed and the turn; `steer` also takes the step, for bodies
// nothing stands in the way of. The herd only aims: the World says how far it gets (a `herdMoved`).
import { TUNING } from '../content/tuning.ts';
import { approach, wrap } from '../math/math.ts';

type Column = { [slot: number]: number };

export interface Steered { x: Column; z: Column; yaw: Column; speed: Column }

/** Eases the speed toward what the goal asks for and turns toward it, at most `maxTurn` radians a second. Does not move the body. */
export function aim(c: Pick<Steered, 'x' | 'z' | 'yaw' | 'speed'>, i: number, tx: number, tz: number, pace: number, dt: number, turn: number = TUNING.move.turn, maxTurn = Infinity) {
  const dx = tx - c.x[i]!, dz = tz - c.z[i]!;
  const d = Math.hypot(dx, dz);
  c.speed[i] = approach(c.speed[i]!, d > TUNING.move.arrive ? Math.min(pace, d * TUNING.move.brake) : 0, TUNING.move.accel, dt);

  if (d > TUNING.move.arrive) {
    const bearing = wrap(Math.atan2(dx, dz) - c.yaw[i]!);
    const limit = maxTurn * dt;
    c.yaw[i] = c.yaw[i]! + Math.max(-limit, Math.min(limit, bearing * Math.min(1, dt * turn)));
  }
}

export function steer(c: Steered, i: number, tx: number, tz: number, pace: number, dt: number, turn: number = TUNING.move.turn) {
  aim(c, i, tx, tz, pace, dt, turn);
  c.x[i] = c.x[i]! + Math.sin(c.yaw[i]!) * c.speed[i]! * dt;
  c.z[i] = c.z[i]! + Math.cos(c.yaw[i]!) * c.speed[i]! * dt;
}
