// Layer displays on the source rig's planted feet and breathing. All poses are in
// place: the World steers the Herd and decides when a mock charge stops.
import type { AnimationChannel, AnimationSampler, Document } from '@gltf-transform/core';
import { quatn } from 'wgpu-matrix';
import { HERD_CLIPS } from '../../src/content/herd-clips.ts';
import { ramp } from './elephant-skin.ts';

type Display = Exclude<keyof typeof HERD_CLIPS, 'idle' | 'walk' | 'run' | 'feed' | 'attack'>;

interface Motion {
  display: Display;
  base: 'idle' | 'walk' | 'run';
  seconds: number;
  travel: number; // seconds of the source clip traversed
}

const motions: readonly Motion[] = [
  { display: 'spreadEars', base: 'idle', seconds: 2.6, travel: 1.2 },
  { display: 'sniffWind', base: 'idle', seconds: 4, travel: 2.2 },
  { display: 'rumble', base: 'idle', seconds: 3.2, travel: 1.4 },
  { display: 'trumpet', base: 'idle', seconds: 2, travel: 1.3 },
  { display: 'kickDust', base: 'idle', seconds: 1.8, travel: 1.2 },
  { display: 'mockCharge', base: 'run', seconds: 2.4, travel: 2.4 },
  { display: 'charge', base: 'run', seconds: 1.52, travel: 52 / 30 },
  { display: 'freeze', base: 'idle', seconds: 1.8, travel: 0.12 },
  { display: 'retreat', base: 'walk', seconds: 3.9, travel: 3.6 },
  { display: 'calfFollow', base: 'walk', seconds: 2.7, travel: 3.6 },
];

type Angles = [number, number, number];

function posture(display: Display, name: string, phase: number): Angles {
  const lift = ramp(0, 0.26, phase) * (1 - ramp(0.72, 1, phase));
  const wave = Math.sin(2 * Math.PI * phase);
  const ear = name.startsWith('DEF-ear_root') ? (name.endsWith('.L') ? -1 : 1) : 0;
  const head = Number(name === 'DEF-head');
  const trunk = Number(/^DEF-trunk_\d+$/.test(name));
  const jaw = Number(name === 'DEF-jaw');
  const forward = Number(name === 'DEF-humerus.L'), elbow = Number(name === 'DEF-forearm.L');
  const foot = Number(name === 'DEF-manus.L');

  switch (display) {
    case 'spreadEars': return [-0.12 * head * lift, 0.97 * ear * lift, 0];
    case 'sniffWind': return [-(0.29 * head + 0.115 * trunk) * lift, trunk * 0.023 * wave * lift, 0];
    case 'rumble': return [lift * (-0.09 * head + jaw * (0.065 + 0.023 * Math.sin(phase * Math.PI * 14))), 0.16 * ear * lift, 0];
    case 'trumpet': return [lift * (-0.25 * head - 0.15 * trunk + 0.20 * jaw), 0.48 * ear * lift, 0];
    case 'kickDust': {
      const paw = ramp(0.12, 0.45, phase) - 1.5 * ramp(0.47, 0.67, phase) + 0.5 * ramp(0.7, 1, phase);

      return [(0.39 * elbow - 0.33 * forward + 0.18 * foot) * paw + 0.09 * head * lift, trunk * 0.045 * lift, 0];
    }

    case 'mockCharge': return [(0.14 * head - 0.035 * trunk) * lift, ear * 0.78 * ramp(0, 0.4, phase), 0];
    case 'charge': return [0.22 * head - 0.055 * trunk, -0.24 * ear, 0];
    case 'freeze': return [-0.14 * head, 0.42 * ear, 0];
    case 'retreat': return [-0.07 * head, head * (0.24 + wave * 0.055) + 0.10 * ear, 0];
    case 'calfFollow': return [0.10 * head - trunk * 0.068, head * (0.12 + 0.04 * wave), 0.045 * head * wave];
  }
}

function mix(a: number[], b: number[], t: number, rotation: boolean): number[] {
  if (rotation) return quatn.slerp(a, b, t);

  return a.map((value, i) => value + (b[i]! - value) * t);
}

function sample(sampler: AnimationSampler, time: number, rotation: boolean) {
  const input = sampler.getInput()!, output = sampler.getOutput()!;
  let lo = 0, hi = input.getCount() - 1;

  while (hi - lo > 1) {
    const mid = (lo + hi) >>> 1;

    if (input.getScalar(mid) <= time) lo = mid;
    else hi = mid;
  }

  const from = input.getScalar(lo), span = input.getScalar(hi) - from;
  const t = span ? Math.max(0, Math.min(1, (time - from) / span)) : 0;

  if (sampler.getInterpolation() === 'STEP') return output.getElement<number[]>(time >= input.getScalar(hi) ? hi : lo, []);

  return mix(output.getElement(lo, []), output.getElement(hi, []), t, rotation);
}

const trackKey = (channel: AnimationChannel) => channel.getTargetNode()!.getName() + '/' + channel.getTargetPath();

export function addHerdClips(doc: Document) {
  const root = doc.getRoot();
  const source = new Map(root.listAnimations().map(clip => [clip.getName(), clip]));
  const idle = new Map(source.get(HERD_CLIPS.idle)!.listChannels().map(channel => [trackKey(channel), channel.getSampler()!]));
  const skin = root.listSkins()[0]!;
  const bind = new Map(skin.listJoints().map((joint, i) => [joint, skin.getInverseBindMatrices()!.getElement<number[]>(i, [])]));
  const buffer = root.listBuffers()[0]!;

  for (const { display, base, seconds, travel } of motions) {
    const clip = doc.createAnimation(HERD_CLIPS[display]);
    const frames = Math.round(seconds * 18);
    const times = Float32Array.from({ length: frames + 1 }, (_, i) => seconds * i / frames);
    const input = doc.createAccessor().setType('SCALAR').setArray(times).setBuffer(buffer);

    for (const channel of source.get(HERD_CLIPS[base])!.listChannels()) {
      const bone = channel.getTargetNode()!, path = channel.getTargetPath()!;
      const rotation = path === 'rotation';
      const sampler = channel.getSampler()!;
      const values = new Float32Array(times.length * (rotation ? 4 : 3));
      const inverse = bind.get(bone)!;
      const rest = idle.get(trackKey(channel))!;

      for (let i = 0; i <= frames; i++) {
        const phase = i / frames;
        const time = travel * phase;
        let pose = sample(sampler, display === 'mockCharge' ? Math.min(time, 1.46) : time, rotation);

        if (display === 'mockCharge') pose = mix(pose, sample(rest, 0.8, rotation), ramp(0.55, 0.79, phase), rotation);

        if (rotation) {
          const [x, y, z] = posture(display, bone.getName(), phase);
          const angle = Math.hypot(x, y, z);

          if (angle > 0) {
            // Convert a bind-space anatomical axis into this joint's local frame.
            const axis = [0, 1, 2].map(k => (inverse[k]! * x + inverse[4 + k]! * y + inverse[8 + k]! * z) / angle);
            pose = quatn.multiply(pose, quatn.fromAxisAngle(axis, angle));
          }
        }

        values.set(pose, i * pose.length);
      }

      const output = doc.createAccessor().setType(rotation ? 'VEC4' : 'VEC3').setArray(values).setBuffer(buffer);
      const baked = doc.createAnimationSampler().setInterpolation('LINEAR').setInput(input).setOutput(output);
      clip.addSampler(baked).addChannel(doc.createAnimationChannel().setTargetNode(bone).setTargetPath(path).setSampler(baked));
    }
  }
}
