import type { createSound } from './sound.ts';
import type { Fact } from '../sim/model.ts';
import type { WildlifeCall } from '../sim/ambient-wildlife.ts';
import type { V3 } from '../render/geo.ts';
import type { WorldPose } from '../world/journey.ts';
import { heightAt } from '../world/terrain.ts';
import { trailAt } from '../world/trail/trail.ts';

const voices = { muntjac: 'deer', langur: 'monkey', lapwing: 'lapwing', owlet: 'owlet' } as const;

export function soundFacts(sound: ReturnType<typeof createSound>, pose: WorldPose,
  position: (id: WildlifeCall['species']) => V3, around: (from: number, to: number, near: number, far: number) => V3, random: () => number) {
  let lastWildlifeCall: (WildlifeCall & { heard: boolean }) | null = null;

  function apply(f: Fact) {
    switch (f.kind) {
      case 'step': sound.step(f.x, f.z, f.pace, f.foot, f.crouching); break;
      case 'hush': sound.hush(f.seconds); break;
      case 'creak': sound.creak([pose.x, pose.eye[1] - 1.5, pose.z], f.gain); break;
      case 'eyesGone': sound.rustle(f.from, f.to, 1.4); break;
      case 'wildlifeCall':
        lastWildlifeCall = { ...f, heard: sound.wildlifeCall(voices[f.species], position(f.species)) };
        break;
      case 'sound': {
        const at: V3 = [f.at[0], heightAt(f.at[0], f.at[2]) + f.at[1], f.at[2]];

        if (f.call === 'trumpet') sound.trumpet(at, !!f.gain);
        else if (f.call === 'bite' || f.call === 'rumble') sound[f.call](at);
        else sound[f.call](at, f.gain);
        break;
      }

      case 'jackal': {
        // The jackals live down by the paddy and the village: behind you, toward the start of the path
        const from = trailAt(0), a = Math.atan2(from.x - pose.x, from.z - pose.z) + (random() - 0.5) * 1.4, d = 380 + random() * 300;
        const x = pose.x + Math.sin(a) * d, z = pose.z + Math.cos(a) * d;
        sound.jackal([x, heightAt(x, z) + 25, z], f.gain);
        break;
      }

      case 'forestCall':
        if (f.call === 'snap') sound.snap(around(110, 180, 9, 16));
        else if (f.call === 'distantSnap') sound.snap(around(120, 180, 18, 26));
        else {
          const a = around(40, 120, 10, 15), b = around(100, 170, 16, 22);
          b[1] += 0.3;
          sound.rustle(a, b, 2 + random() * 1.5);
        }
    }
  }

  return { apply, get lastWildlifeCall() { return lastWildlifeCall; } };
}
