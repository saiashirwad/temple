// Bake the sweep and shutter pull on the neutral Rocketbox stance. The hand targets are in
// metres relative to the resident's feet; the two-link solve preserves each arm's bone lengths.
import { NodeIO, type Node, type vec3 } from '@gltf-transform/core';
import { prune } from '@gltf-transform/functions';
import { quat, vec3 as v } from 'wgpu-matrix';
import { provision, shutterDrop } from '../../src/content/shopfront.ts';

function pointAt(bone: Node, child: Node, target: Float32Array) {
  const local = quat.inverse(bone.getWorldRotation());
  const direction = (p: vec3 | Float32Array) => v.normalize(v.transformQuat(v.subtract(p, bone.getWorldTranslation()), local));
  const turn = quat.rotationTo(direction(child.getWorldTranslation()), direction(target));
  const q = quat.multiply(bone.getRotation(), turn);
  bone.setRotation([q[0]!, q[1]!, q[2]!, q[3]!]);
}

function reach(upper: Node, fore: Node, hand: Node, target: vec3, pole: vec3) {
  const shoulder = upper.getWorldTranslation();
  const axis = v.normalize(v.subtract(target, shoulder));
  const bend = v.normalize(v.subtract(pole, v.mulScalar(axis, v.dot(axis, pole))));
  const arm = v.length(fore.getTranslation()), wrist = v.length(hand.getTranslation());
  const span = Math.min(arm + wrist - 0.001, v.distance(shoulder, target));
  const along = (arm * arm - wrist * wrist + span * span) / (2 * span);
  const elbow = v.add(v.addScaled(shoulder, axis, along), v.mulScalar(bend, Math.sqrt(Math.max(0, arm * arm - along * along))));
  pointAt(upper, fore, elbow);
  pointAt(fore, hand, Float32Array.from(target));
}

export async function buildActivity(folder: string, name: 'sweep' | 'close_shutter') {
  const io = new NodeIO();
  const sex = name === 'sweep' ? 'f' : 'm';
  const doc = await io.read(`${folder}/${sex}_idle_neutral_01.glb`);
  const root = doc.getRoot();
  const base = root.listAnimations()[0]!;
  const clip = doc.createAnimation(name);
  const seconds = name === 'sweep' ? 2.6 : 6;
  const frames = Math.round(seconds * 15);

  const track = (data: number[] | Float32Array, type: 'SCALAR' | 'VEC4' | 'VEC3') =>
    doc.createAccessor().setBuffer(root.listBuffers()[0]!).setType(type).setArray(Float32Array.from(data));

  const times = Array.from({ length: frames + 1 }, (_, i) => seconds * i / frames);
  const clock = track(times, 'SCALAR');
  const still = track([0], 'SCALAR');
  const nodes = root.listNodes();
  const joint = (key: string) => nodes.find(n => n.getName() === 'Bip01 ' + key)!;
  const keys = new Map<Node, number[]>();

  const rest = nodes.map(n => {
    const [x, y, z, w] = n.getRotation();

    return [x, y, z, w] satisfies [number, number, number, number];
  });

  for (const t of times) {
    nodes.forEach((n, i) => n.setRotation(rest[i]!));

    for (const side of ['R', 'L'] as const) {
      if (side === 'L' && name === 'sweep') continue;
      const upper = joint(side + ' UpperArm'), fore = joint(side + ' Forearm'), hand = joint(side + ' Hand');
      const sign = side === 'R' ? -1 : 1;
      const wave = Math.cos(t / seconds * 2 * Math.PI);
      const grip = Math.min(1, t / 1.5, (seconds - t) / 1.4);
      const y = provision.opening - shutterDrop(t) - 0.06;

      const target: vec3 = name === 'sweep'
        ? [-0.18 + 0.18 * wave, 0.89 + 0.035 * Math.sin(t / seconds * 2 * Math.PI), 0.15 + 0.05 * wave]
        : [sign * 0.20, 0.91 + (y - 0.91) * grip, 0.04 + 0.21 * grip];

      reach(upper, fore, hand, target, [sign, -0.4, -0.5]);

      for (const n of [upper, fore]) {
        if (!keys.has(n)) keys.set(n, []);
        keys.get(n)!.push(...n.getRotation());
      }
    }
  }

  for (const channel of base.listChannels()) {
    const node = channel.getTargetNode()!;
    const path = channel.getTargetPath();

    if (path !== 'rotation' && !(path === 'translation' && node.getName() === 'Bip01')) continue;
    const values = keys.get(node);
    const data = values ?? (path === 'rotation' ? node.getRotation() : node.getTranslation());
    const sampler = doc.createAnimationSampler().setInput(values ? clock : still).setOutput(track(data, path === 'rotation' ? 'VEC4' : 'VEC3'));
    clip.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(sampler));
  }

  for (const channel of base.listChannels()) channel.dispose();

  for (const sampler of base.listSamplers()) sampler.dispose();
  base.dispose();
  await doc.transform(prune());
  await io.write(`${folder}/${sex}_${name}.glb`, doc);
}
