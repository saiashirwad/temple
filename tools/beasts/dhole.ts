// Bake three coats on the same metre-scale rig; the Pack shares the clip library.
import { mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { Document, NodeIO, type Node as GNode } from '@gltf-transform/core';
import { dholeClips } from '../../src/content/dholes.ts';
import { BONES, at, index, metres, type V3 } from './dhole-rig.ts';
import { guardHairs } from './dhole-fur.ts';
import { makeCoat } from './dhole-coat.ts';
import { sample, seconds } from './dhole-motion.ts';

const fur = await guardHairs();

for (const coat of ['adult', 'grizzled', 'young'] as const) {
  const { pos, uv, nor, col, jnt, wgt, idx } = makeCoat(coat);

  if (pos.length / 3 > 65535) throw new Error('Dhole exceeds the 16-bit index range');
  const doc = new Document();
  doc.getRoot().getAsset().copyright = 'Fur atlas adapted from Wild dog Kabini by Karunakanth, CC BY-SA 4.0. See CREDITS.txt.';
  const buffer = doc.createBuffer();

  const acc = (type: 'SCALAR' | 'VEC2' | 'VEC3' | 'VEC4' | 'MAT4', array: Float32Array | Uint16Array | Uint8Array) =>
    doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);

  const nodes: GNode[] = BONES.map(([name, parent, p]) => {
    const n = doc.createNode(name);
    const pp: V3 = parent ? at(parent) : [0, 0, 0];
    n.setTranslation([(p[0] - pp[0]) * metres, (p[1] - pp[1]) * metres, (p[2] - pp[2]) * metres]);

    return n;
  });

  BONES.forEach(([, parent], i) => parent && nodes[index.get(parent)!]!.addChild(nodes[i]!));

  const ibm = new Float32Array(BONES.length * 16);

  BONES.forEach(([, , p], i) =>
    ibm.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -p[0] * metres, -p[1] * metres, -p[2] * metres, 1], i * 16),
  );

  const skin = doc.createSkin('dhole').setInverseBindMatrices(acc('MAT4', ibm)).setSkeleton(nodes[0]!);

  for (const n of nodes) skin.addJoint(n);

  const material = doc.createMaterial('fur').setBaseColorFactor([1, 1, 1, 1]).setRoughnessFactor(0.95).setMetallicFactor(0).setAlphaMode('MASK').setAlphaCutoff(0.3).setDoubleSided(true);

  material.setBaseColorTexture(doc.createTexture('Guard hairs').setMimeType('image/png').setImage(fur));

  const prim = doc
    .createPrimitive()
    .setAttribute(
      'POSITION',
      acc(
        'VEC3',
        Float32Array.from(pos, (x) => x * metres),
      ),
    )
    .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(uv)))
    .setAttribute('NORMAL', acc('VEC3', new Float32Array(nor)))
    .setAttribute('COLOR_0', acc('VEC4', new Uint8Array(col)).setNormalized(true))
    .setAttribute('JOINTS_0', acc('VEC4', new Uint8Array(jnt)))
    .setAttribute(
      'WEIGHTS_0',
      acc(
        'VEC4',
        Uint8Array.from(wgt, (weight, i) => (i % 4 === 1 ? 255 - Math.round(255 * wgt[i - 1]) : Math.round(255 * weight))),
      ).setNormalized(true),
    )
    .setIndices(acc('SCALAR', new Uint16Array(idx)))
    .setMaterial(material);

  const mesh = doc.createMesh('dhole').addPrimitive(prim);
  const body = doc.createNode('body').setMesh(mesh).setSkin(skin);

  doc.createScene('dhole').addChild(nodes[0]!).addChild(body);

  const HZ = 60;

  for (const name of dholeClips) {
    if (coat !== 'adult' && name !== 'idle') continue;
    const duration = seconds(name);
    const anim = doc.createAnimation(name);
    const n = Math.ceil(duration * HZ);
    const times = new Float32Array(n + 1).map((_, i) => (i * duration) / n);
    const poses = Array.from({ length: n + 1 }, (_, i) => sample(name, i / n));
    const time = acc('SCALAR', times);
    const moved = new Set(poses.flatMap((p) => Object.keys(p.rot)));

    for (const name of moved) {
      const out = new Float32Array((n + 1) * 4);
      poses.forEach((p, i) => out.set(p.rot[name] ?? [0, 0, 0, 1], i * 4));
      const constant = out.every((value, i) => value === out[i % 4]);

      if (constant && out[0] === 0 && out[1] === 0 && out[2] === 0 && out[3] === 1) continue;
      const input = constant ? acc('SCALAR', Float32Array.of(0)) : time;

      const s = doc
        .createAnimationSampler()
        .setInput(input)
        .setOutput(acc('VEC4', constant ? out.slice(0, 4) : out))
        .setInterpolation('LINEAR');

      anim
        .addSampler(s)
        .addChannel(doc.createAnimationChannel().setTargetNode(nodes[index.get(name)!]!).setTargetPath('rotation').setSampler(s));
    }

    if (poses[0].shoulders) {
      for (const [side, joint] of ['shoulder.L', 'shoulder.R'].entries()) {
        const node = nodes[index.get(joint)!];
        const [x, y, z] = node.getTranslation();
        const values = new Float32Array(poses.length * 3);
        poses.forEach((pose, i) => {
          const pitch = 2 * Math.atan2(pose.rot.pelvis[0], pose.rot.pelvis[3]);
          const glide = pose.shoulders![side] * metres;
          values.set([x, y + Math.sin(pitch) * glide, z + Math.cos(pitch) * glide], i * 3);
        });
        const sampler = doc.createAnimationSampler().setInput(time).setOutput(acc('VEC3', values));
        anim
          .addSampler(sampler)
          .addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath('translation').setSampler(sampler));
      }
    }

    // The pelvis rides up and down with the gait
    const pelvis = at('pelvis');
    const out = new Float32Array((n + 1) * 3);
    poses.forEach((p, i) => out.set([pelvis[0], (pelvis[1] + p.lift) * metres, (pelvis[2] + p.reach) * metres], i * 3));
    const s = doc.createAnimationSampler().setInput(time).setOutput(acc('VEC3', out)).setInterpolation('LINEAR');
    anim
      .addSampler(s)
      .addChannel(
        doc.createAnimationChannel().setTargetNode(nodes[index.get('pelvis')!]!).setTargetPath('translation').setSampler(s),
      );
  }

  const OUT = join(import.meta.dirname, '../../public/beasts');

  mkdirSync(OUT, { recursive: true });

  const file = join(OUT, coat === 'adult' ? 'dhole.glb' : `dhole-${coat}.glb`);

  await new NodeIO().write(file, doc);

  console.log(
    file,
    (statSync(file).size / 1e3).toFixed(0),
    'KB',
    pos.length / 3,
    'vertices',
    idx.length / 3,
    'triangles',
    BONES.length,
    'bones',
  );
}
