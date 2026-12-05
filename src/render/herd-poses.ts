// The herd as drawn: the Model's cow, sister and calf, interpolated from a copy of the previous
// Tick that the renderer keeps itself. It reads the Model and writes only its own columns.
import { TUNING } from '../content/tuning.ts';
import { wrap } from '../math/math.ts';
import type { Model } from '../sim/model.ts';

export interface HerdPose { x: number; y: number; z: number; yaw: number; speed: number; alert: number; size: number; graze: boolean }

export function createHerdPoses(model: Model) {
  const count = TUNING.herd.sizes.length;
  const lastX = new Float64Array(count), lastY = new Float64Array(count), lastZ = new Float64Array(count), lastYaw = new Float64Array(count);
  let alpha = 1;
  const from = (last: Float64Array, now: number[], slot: number) => last[slot]! + (now[slot]! - last[slot]!) * alpha;

  const poses: HerdPose[] = Array.from({ length: count }, (_, slot) => ({
    get x() { return from(lastX, model.herd.x, slot); },
    get y() { return from(lastY, model.herd.y, slot); },
    get z() { return from(lastZ, model.herd.z, slot); },
    get yaw() { return lastYaw[slot]! + wrap(model.herd.yaw[slot]! - lastYaw[slot]!) * alpha; },
    get speed() { return model.herd.speed[slot]!; },
    get alert() { return model.herd.alert[slot]!; },
    get size() { return TUNING.herd.sizes[slot]!; },
    get graze() { return model.herd.graze[slot] === 1; },
  }));

  const remember = () => {
    lastX.set(model.herd.x);
    lastY.set(model.herd.y);
    lastZ.set(model.herd.z);
    lastYaw.set(model.herd.yaw);
  };

  remember();

  return { poses, remember, interpolate(fraction: number) { alpha = fraction; } };
}
