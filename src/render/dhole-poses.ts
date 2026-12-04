// The pack as drawn: the Model's dholes, interpolated from a copy of the previous Tick that the
// renderer keeps itself. It reads the Model and writes only its own columns.
import type { DholeClip } from '../content/dholes.ts';
import { dholeClip, dholesShown } from '../sim/dholes.ts';
import type { Model } from '../sim/model.ts';

export interface DholePose { x: number; z: number; yaw: number; speed: number; on: boolean; clip: DholeClip | undefined }

export function createDholePoses(model: Model, count: number) {
  const lastX = new Float64Array(count), lastZ = new Float64Array(count), lastYaw = new Float64Array(count);
  const wasOn = new Uint8Array(count);
  let alpha = 1;

  // A dhole that wasn't out last Tick has nowhere to come from: it appears where it is.
  const from = (slot: number, last: Float64Array, now: number[]) => wasOn[slot] ? last[slot]! + (now[slot]! - last[slot]!) * alpha : now[slot]!;

  const poses: DholePose[] = Array.from({ length: count }, (_, slot) => ({
    get x() { return from(slot, lastX, model.dholes.x); },
    get z() { return from(slot, lastZ, model.dholes.z); },
    get yaw() { return from(slot, lastYaw, model.dholes.yaw); },
    get speed() { return model.dholes.speed[slot]!; },
    get on() { return slot < dholesShown(model.danger); },
    get clip() { return dholeClip(model.danger, slot, model.dholes.speed[slot]!); },
  }));

  return {
    poses,
    /** Copies the Model's pack as it stands, before the next Tick moves it. */
    remember() {
      lastX.set(model.dholes.x);
      lastZ.set(model.dholes.z);
      lastYaw.set(model.dholes.yaw);
      const shown = dholesShown(model.danger);

      for (let slot = 0; slot < count; slot++) wasOn[slot] = Number(slot < shown);
    },
    interpolate(fraction: number) { alpha = fraction; },
  };
}
