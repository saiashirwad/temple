import { heightAt } from './terrain.ts';
import { inRiver } from './trail/river.ts';
import type { createEyes } from '../render/eyes.ts';
import type { createSound } from '../audio/sound.ts';
import type { Command, Fact } from '../sim/model.ts';
import type { WorldPose } from './journey.ts';

type V3 = [number, number, number];

const EYE_H = 1.62, TORCH_ON = 0.3, EYE_SEEN_AT = 26;

export function forestMoments(pose: WorldPose, eyes: ReturnType<typeof createEyes>, sound: ReturnType<typeof createSound>, random: () => number) {
  type Pair = { x: number; y: number; z: number; px: number; pz: number; glow: number; lit: number; life: number; wait: number; blink: number };

  const pairs: Pair[] = [];

  const around = (from: number, to: number, near: number, far: number): V3 => {
    const eye = pose.eye;
    // A spot at a bearing from the way you face (0 ahead, 180 behind), between two distances
    const a = pose.yaw + Math.PI + ((from + random() * (to - from)) * Math.PI) / 180 * (random() < 0.5 ? -1 : 1);
    const dist = near + random() * (far - near);
    const px = eye[0] - Math.sin(a + Math.PI) * dist;
    const pz = eye[2] - Math.cos(a + Math.PI) * dist;

    return [px, heightAt(px, pz), pz];
  };

  const spawnEyes = (count: number, from: number, to: number) => {
    const eye = pose.eye;
    // Somewhere about level with you, not down a ravine or in the water
    let c = around(from, to, 10, 18);

    for (let k = 0; k < 12 && (Math.abs(c[1] - (eye[1] - EYE_H)) > 2.2 || inRiver(c[0], c[2], 3)); k++) c = around(from, to, 10, 18);

    if (Math.abs(c[1] - (eye[1] - EYE_H)) > 2.2) return;

    for (let k = 0; k < count && pairs.length < eyes.chance / 2; k++) {
      const x = c[0] + (random() - 0.5) * 3;
      const z = c[2] + (random() - 0.5) * 3;
      const dx = x - eye[0];
      const dz = z - eye[2];
      const len = Math.hypot(dx, dz) || 1;
      const half = 0.07 + random() * 0.03;
      pairs.push({ x, y: heightAt(x, z) + 1.0 + random() * 0.6, z, px: (-dz / len) * half, pz: (dx / len) * half, glow: 0, lit: 0, life: 1.2 + random() * 2.5, wait: 30, blink: 0.5 + random() * 1.5 });
    }
  };

  function apply(f: Fact) {
    if (f.kind === 'eyesGone') sound.rustle(f.from, f.to, 1.4);

    if (f.kind === 'eyes') spawnEyes(f.count, 70, 180);

    if (f.kind === 'howl') {
      const a = random() * Math.PI * 2, d = 380 + random() * 300;
      const x = pose.x + Math.sin(a) * d, z = pose.z + Math.cos(a) * d;
      sound.howl([x, heightAt(x, z) + 25, z], f.gain);
    }

    if (f.kind !== 'forestCall') return;

    if (f.call === 'snap') sound.snap(around(110, 180, 9, 16));

    if (f.call === 'distantSnap') sound.snap(around(120, 180, 18, 26));

    if (f.call === 'bark') {
      const a = around(0, 180, 160, 320);
      sound.bark([a[0], a[1] + 4, a[2]]);
    }

    if (f.call === 'rustle') {
      const a = around(40, 120, 10, 15), b = around(100, 170, 16, 22);
      sound.rustle(a, [b[0], b[1] + 0.3, b[2]], 2 + random() * 1.5);
    }
  }

  function step(dt: number, torch: number, commands: Command[]) {
    const { eye } = pose;
    const [fx, fy, fz] = pose.fwd;

    // The eyes: dark until the torch finds them, then a few seconds of steady green-gold, a blink,
    // and gone, the way an animal turns its head away
    for (let i = pairs.length - 1; i >= 0; i--) {
      const p = pairs[i]!;
      const dx = p.x - eye[0];
      const dy = p.y - eye[1];
      const dz = p.z - eye[2];
      const dist = Math.hypot(dx, dy, dz) || 1;
      const inBeam = (dx * fx + dy * fy + dz * fz) / dist > 0.9 && torch > TORCH_ON;
      p.wait -= dt;

      if (p.lit > 0 || inBeam) p.lit += dt;
      const showing = p.lit > 0 && p.lit < p.life;
      const blinking = Math.abs(p.lit - p.blink) < 0.12;
      const want = showing && !blinking ? (inBeam ? 1 : 0.35) * Math.min(1, EYE_SEEN_AT / dist) : 0;
      p.glow += (want - p.glow) * Math.min(1, dt * (want > p.glow ? 14 : 5));

      // Left behind out of sight: forget it
      if (dist > 45) p.wait = -1;

      if ((p.lit > p.life + 0.6 || p.wait < 0) && p.glow < 0.01) {
        // When it goes, sometimes you hear it go
        if (p.lit > 0) commands.push({ kind: 'lostEyes', from: [p.x, p.y - 0.5, p.z], to: [p.x + p.px * 60, p.y - 0.5, p.z + p.pz * 60] });
        pairs.splice(i, 1);
      }
    }

    for (let i = 0; i < eyes.chance / 2; i++) {
      const p = pairs[i];

      if (!p) {
        eyes.set(i * 2, 0, -99, 0, 0);
        eyes.set(i * 2 + 1, 0, -99, 0, 0);
        continue;
      }

      eyes.set(i * 2, p.x - p.px, p.y, p.z - p.pz, p.glow);
      eyes.set(i * 2 + 1, p.x + p.px, p.y, p.z + p.pz, p.glow);
    }

  }

  return { apply, step };
}
