// The player's body, owned by the Model: where the feet are, how they move, and what the player
// wishes to do with them. Plain numbers in plain arrays, so a snapshot is JSON. Collision lives in
// physics/physics.ts, which turns a body and a wish into the next body and holds nothing itself.
import { heightAt } from '../world/terrain.ts';
import type { PlayerMode } from './model.ts';

/** Eye height above the feet, standing. */
export const EYE = 1.62;

/** The upward speed of a jump, in metres a second. */
export const JUMP = 4.6;

export const WALK_SPEED = 2.0;
export const RUN_SPEED = 4.6;
const SNEAK_SPEED = 0.95;

/** How quickly you get going, and come to a stop: the share closed each second, roughly. */
const START = 6;
const STOP = 9;

/** A stride of about 1.4 m: two footfalls per cycle, each at the bottom of the dip. */
const STRIDE = 1.4;

export interface Body {
  /** x, y, z of the feet. */
  feet: number[];
  velocity: number[];
  /** The upward push of the spring that holds the capsule above the ground, over steps and kerbs. */
  spring: number;
  grounded: boolean;
}

export const newBody = (): Body => ({ feet: [0, 0, 0], velocity: [0, 0, 0], spring: 0, grounded: true });

/** The feet's x and z. */
export const footAt = (p: PlayerMode): [number, number] => [p.body.feet[0]!, p.body.feet[2]!];

/** Copies a body's numbers in, so a Command's arrays are never shared with the Model. */
export function assignBody(to: Body, from: Body) {
  for (let i = 0; i < 3; i++) {
    to.feet[i] = from.feet[i]!;
    to.velocity[i] = from.velocity[i]!;
  }

  to.spring = from.spring;
  to.grounded = from.grounded;
}

/** Sets the feet down at x, z: on the ground there, or at `y` when given an eye height. */
export function placeFeet(p: PlayerMode, x: number, z: number, height?: number) {
  p.body.feet[0] = x;
  p.body.feet[1] = height === undefined ? heightAt(x, z) : heldFeet(x, z, height);
  p.body.feet[2] = z;
}

/** Stands the body still where it is: no speed, no spring, no wished velocity. */
export function rest(p: PlayerMode) {
  p.body.velocity.fill(0);
  p.body.spring = 0;
  p.drive.fill(0);
}

/**
 * How fast the feet go over the ground next, x and z: what the keys or the stick ask, eased from
 * the last. Forward is where the camera looks, flattened. Reads the player and returns a result.
 */
export function drive(p: PlayerMode, dt: number): number[] {
  const { keys } = p;
  let f = p.stickY;
  let side = p.stickX;

  if (keys.includes('w') || keys.includes('arrowup')) f += 1;

  if (keys.includes('s') || keys.includes('arrowdown')) f -= 1;

  if (keys.includes('d') || keys.includes('arrowright')) side += 1;

  if (keys.includes('a') || keys.includes('arrowleft')) side -= 1;
  // The same speed every way, diagonals too; a little slower going backwards
  const len = Math.hypot(f, side);

  if (len > 1) {
    f /= len;
    side /= len;
  }

  if (f < 0) f *= 0.7;
  const fx = -Math.sin(p.yaw);
  const fz = -Math.cos(p.yaw);
  const x = p.body.feet[0]!;
  const z = p.body.feet[2]!;
  const wx = fx * f - fz * side;
  const wz = fz * f + fx * side;
  const wl = Math.hypot(wx, wz);
  let speed = p.crouching ? SNEAK_SPEED : p.running ? RUN_SPEED : WALK_SPEED * (p.winded ? 0.75 : 1);

  // Slower climbing a slope, as legs are
  if (wl > 0.01) {
    const grade = (heightAt(x + (wx / wl) * 0.8, z + (wz / wl) * 0.8) - heightAt(x, z)) / 0.8;
    speed *= 1 - Math.min(Math.max(grade, 0), 0.7) * 0.55;
  }

  // Ease into it and out of it: a step to get going, a step to stop
  const k = Math.min(1, dt * (wl > 0.01 ? START : STOP));

  return [p.drive[0]! + (wx * speed - p.drive[0]!) * k, p.drive[1]! + (wz * speed - p.drive[1]!) * k];
}

/**
 * Takes the feet to a new place and works out how fast that was: the pace over the ground, and
 * how far through the stride. Returns whether a foot came down.
 */
export function walked(p: PlayerMode, fromX: number, fromZ: number, dt: number) {
  let moved = Math.hypot(p.body.feet[0]! - fromX, p.body.feet[2]! - fromZ);

  if (moved > 3) moved = 0;
  const speed = dt > 0 ? moved / dt : 0;
  p.pace += (Math.min(speed, 6) - p.pace) * Math.min(1, dt * 5);
  const before = p.stride;
  p.stride += (moved / STRIDE) * Math.PI * 2;

  return Math.floor(before / Math.PI) !== Math.floor(p.stride / Math.PI) && p.pace > 0.3;
}

/** Where the feet stand when held at an authored viewpoint with the eye `height` above the ground. */
const heldFeet = (x: number, z: number, height: number) => heightAt(x, z) + Math.max(0, height - EYE);
