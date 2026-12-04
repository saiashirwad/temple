import type { DholePose } from './dhole-poses.ts';
import type { createEyes } from './eyes.ts';
import { qrot, yawQ } from '../math/quat.ts';
import { heightAt } from '../world/terrain.ts';

type V3 = [number, number, number];

const DHOLE_HEAD: V3 = [0, 0.55, 0.41];
const DHOLE_EYE: V3 = [0.059, 0, 0];

/** Place paired eye reflections on the skinned dholes when the torch catches them. */
export function updateDholeEyes(eyes: ReturnType<typeof createEyes>, pack: readonly DholePose[], eyeAt: V3, [fx, fy, fz]: V3, torch: number) {
  pack.forEach((w, i) => {
    const slot = eyes.chance + i * 2;

    if (!w.on) {
      eyes.set(slot, 0, -99, 0, 0);
      eyes.set(slot + 1, 0, -99, 0, 0);

      return;
    }

    const q = yawQ(w.yaw);
    const head = qrot(q, DHOLE_HEAD);
    const side = qrot(q, DHOLE_EYE);
    const hx = w.x + head[0];
    const hy = heightAt(w.x, w.z) + head[1];
    const hz = w.z + head[2];
    const dx = hx - eyeAt[0];
    const dy = hy - eyeAt[1];
    const dz = hz - eyeAt[2];
    const d = Math.hypot(dx, dy, dz) || 1;
    // Only seen when it looks your way
    const facing = Math.max(0, -(dx * Math.sin(w.yaw) + dz * Math.cos(w.yaw)) / d);
    const beam = torch > 0.3 && (dx * fx + dy * fy + dz * fz) / d > 0.86 ? 1 : 0.18;
    // Up close the skinned eyes catch the torch themselves. The distant
    // glints fade in as the face becomes too small to resolve.
    const distant = Math.max(0, Math.min(1, (d - 6) / 4));
    const glow = distant * beam * Math.min(1, 26 / d) * Math.min(1, facing * 2.5);
    eyes.set(slot, hx - side[0], hy, hz - side[2], glow);
    eyes.set(slot + 1, hx + side[0], hy, hz + side[2], glow);
  });
  eyes.write();
}
