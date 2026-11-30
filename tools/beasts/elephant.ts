// Download african-elephant-bull-rigged-animated.glb from AnimalAnimator's v3.0 release
// (see public/beasts/CREDITS.txt). Run npx tsx tools/beasts/elephant.ts [path/to/source.glb].
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { NodeIO, type Primitive, type Skin } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, resample, simplify, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { paintHide, ramp } from './elephant-skin.ts';
import { TUNING } from '../../src/content/tuning.ts';
import { addHerdClips } from './herd-animation.ts';

const source = process.argv[2] ?? join(homedir(), 'beasts-src/elephant.glb');
const out = join(import.meta.dirname, '../../public/beasts');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

type V3 = [number, number, number];

function bindPoint(skin: Skin, name: string): V3 {
  const index = skin.listJoints().findIndex(node => node.getName() === name);
  const m = skin.getInverseBindMatrices()!.getElement<number[]>(index, []);
  // The export's bind frames are orthonormal. Invert the joint-space translation.
  const origin = (i: number) => -(m[i]! * m[12]! + m[i + 1]! * m[13]! + m[i + 2]! * m[14]!);

  return [origin(0), origin(4), origin(8)];
}

function bell(distance: number, radius: number) {
  return Math.exp(-((distance / radius) ** 2));
}

async function sculpt(prim: Primitive, skin: Skin, age: number, barrel: number) {
  const position = prim.getAttribute('POSITION')!;
  const joints = prim.getAttribute('JOINTS_0')!;
  const weights = prim.getAttribute('WEIGHTS_0')!;
  const names = skin.listJoints().map(n => n.getName());
  const ears = [bindPoint(skin, 'DEF-ear_root.R'), bindPoint(skin, 'DEF-ear_root.L')];
  const trunkChain = names.map((name, index) => ({ name, index })).filter(({ name }) => /^DEF-trunk_\d+$/.test(name));
  const trunkCenters = trunkChain.map(({ name }) => bindPoint(skin, name));
  const pad = bindPoint(skin, 'DEF-trunk_finger_down');
  const pigment = new Float32Array(position.getCount());
  const result = new Float32Array(position.getCount() * 3);
  const p: V3 = [0, 0, 0];
  const j: number[] = [], w: number[] = [];

  for (let i = 0; i < position.getCount(); i++) {
    const [x, y, z] = position.getElement(i, p);
    joints.getElement(i, j);
    weights.getElement(i, w);
    let ear = 0, trunk = 0, head = 0, lip = 0, jaw = 0;

    for (let k = 0; k < 4; k++) {
      const name = names[j[k]!]!;

      if (name.startsWith('DEF-ear')) ear += w[k]!;

      if (name.startsWith('DEF-trunk_')) trunk += w[k]!;

      if (name === 'DEF-trunk_finger_down') lip += w[k]!;

      if (/^DEF-(jaw|tongue|lip_lower)/.test(name)) jaw += w[k]!;

      if (name === 'DEF-head') head += w[k]!;
    }

    const side = Math.sign(x);
    const root = ears[side > 0 ? 1 : 0]!;
    const upperBack = ramp(1.65, 3, y);
    const barrelMask = bell(z - 0.05, 1.02);
    const crown = ramp(2.63, 3.16, y) * bell(z - 2.18, 0.55) * (1 - ear);
    const midline = x - 0.05;
    const dome = 0.045 + (0.17 + age * 0.04) * bell(Math.abs(midline) - 0.21, 0.22);
    let xx = x * (1 + barrel * barrelMask * ramp(0.9, 1.6, y));
    let yy = y + (0.31 * barrelMask - 0.08 * bell(z - 1.1, 0.58)) * upperBack;
    let zz = z;

    // Fill the parietal bosses above the brow and retain a saddle between them.
    yy += crown * dome;
    zz += crown * (0.09 + 0.12 * (1 - age));
    // Short, pendant pinnae with a softly turned-under lower edge.
    xx -= ear * ((0.32 + 0.10 * (1 - age)) * (x - root[0]) - side * 0.038);
    yy += ear * (-0.14 - (0.46 + 0.14 * (1 - age)) * (y - root[1]));
    zz += ear * (0.07 - 0.46 * (z - root[2]));
    // The calf has a fuller belly and cheeks, and a shorter coupling behind the shoulders.
    const young = 1 - age;
    xx += young * side * 0.14 * bell(y - 2.42, 0.34) * bell(z - 2.05, 0.32) * (1 - ramp(2.27, 2.40, z));
    yy -= young * 0.38 * bell(z, 1.24) * bell(y - 1.48, 0.65);
    zz -= young * 0.26 * Math.min(z, 0);
    // Recede the attached tusk and its sheath together. Both are rigid on the head;
    // the offset accounts for the slight turn of the head in the source bind pose.
    const sheath = side > 0 ? [0.29, 2.21, 2.4] : [-0.14, 2.23, 2.47];
    const depth = Math.max(0, z - sheath[2]!);
    const tuck = head * (1 - ramp(2.19, 2.38, y)) * depth / (depth + 0.06);
    xx += tuck * (sheath[0]! - x);
    yy += tuck * (sheath[1]! - y) + jaw * 0.13;
    zz -= tuck * depth + jaw * 0.11;
    // A rounded ventral pad opposed to the one projecting dorsal finger.
    xx += lip * 0.52 * (pad[0] - x);
    yy += lip * (0.012 + 0.65 * (pad[1] - y));
    zz += lip * (0.75 * (pad[2] - z) - 0.026);
    pigment[i] = Math.max(ear * (0.48 + 0.52 * ramp(0.05, 0.45, Math.abs(y - root[1]))), trunk * bell(z - 2.96, 0.5));

    // Bind the distal calf trunk progressively nearer the head. Each ring moves by
    // precisely the difference of its old and new joints, keeping it on the animated arc.
    if (age < 0.2 && trunk > 0) {
      for (let k = 0; k < 4; k++) {
        const link = trunkChain.findIndex(({ index }) => index === j[k]);

        if (link < 0 && !names[j[k]!]!.includes('trunk_finger')) continue;
        const old = link < 0 ? trunkCenters.length - 1 : link;
        const along = old * 0.76;
        const next = Math.floor(along), blend = along - next;
        const from = trunkCenters[old]!, low = trunkCenters[next]!, high = trunkCenters[next + 1]!;
        const to = low.map((value, axis) => value + blend * (high[axis]! - value));
        xx += (to[0]! - from[0]) * w[k]!;
        yy += (to[1]! - from[1]) * w[k]!;
        zz += (to[2]! - from[2]) * w[k]!;
        j[k] = trunkChain[Math.round(along)]!.index;
      }

      joints.setElement(i, j);
    }

    result.set([xx, yy, zz], i * 3);
  }

  await paintHide(prim, pigment, age);
  position.setArray(result);
  rebuildNormals(prim);
}

// Area-weight the new surface normals across UV island boundaries in the export.
function rebuildNormals(prim: Primitive) {
  const pos = prim.getAttribute('POSITION')!, normal = prim.getAttribute('NORMAL')!;
  const idx = prim.getIndices()!;
  const groups = new Map<string, V3>();
  const accum: V3[] = [];
  const a: V3 = [0, 0, 0], b: V3 = [0, 0, 0], c: V3 = [0, 0, 0];

  for (let i = 0; i < pos.getCount(); i++) {
    const key = pos.getElement(i, a).join(',');
    const sum = groups.get(key) ?? [0, 0, 0];
    groups.set(key, sum);
    accum.push(sum);
  }

  for (let i = 0; i < idx.getCount(); i += 3) {
    const ia = idx.getScalar(i), ib = idx.getScalar(i + 1), ic = idx.getScalar(i + 2);
    pos.getElement(ia, a);
    pos.getElement(ib, b);
    pos.getElement(ic, c);
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
    const cx = c[0] - a[0], cy = c[1] - a[1], cz = c[2] - a[2];

    for (const k of [ia, ib, ic]) {
      const sum = accum[k]!;
      sum[0] += by * cz - bz * cy;
      sum[1] += bz * cx - bx * cz;
      sum[2] += bx * cy - by * cx;
    }
  }

  accum.forEach(([x, y, z], i) => {
    const length = Math.hypot(x, y, z);

    if (length > 0) normal.setElement(i, [x / length, y / length, z / length]);
  });
}

await MeshoptSimplifier.ready;

mkdirSync(out, { recursive: true });

const bodies = [['cow', 1, 0.12], ['sister', 0.61, 0.025], ['calf', 0.09, 0.18]] as const;

for (const [index, [member, age, barrel]] of bodies.entries()) {
  const doc = await io.read(source), root = doc.getRoot();
  const body = root.listMeshes().find(m => m.getName() === 'African_Elephant_Male')!;
  const id = 'elephant-' + member;
  // Standalone files carry their relative stature on the rig root. In the World
  // every body uses the cow's joint palette and its own instance size instead.
  const stature = TUNING.herd.sizes[index]! / TUNING.herd.sizes[0]!;
  root.listScenes()[0]!.listChildren()[0]!.setName(id).setScale([stature, stature, stature]);
  body.setName(id + '-hide');
  await sculpt(body.listPrimitives()[0]!, root.listSkins()[0]!, age, barrel);
  addHerdClips(doc);

  for (const m of root.listMaterials()) m.setMetallicRoughnessTexture(null).setRoughnessFactor(0.92).setMetallicFactor(0);
  await doc.transform(
    weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.28, error: 0.002 }),
    resample(), prune(), dedup(),
    textureCompress({ encoder: sharp, targetFormat: 'jpeg', quality: 88, resize: [1024, 1024], pattern: /normal/ }),
    textureCompress({ encoder: sharp, targetFormat: 'jpeg', quality: 85, resize: [256, 256], pattern: /^eye/ }),
  );
  await io.write(join(out, id + '.glb'), doc);
  console.log(id);
}
