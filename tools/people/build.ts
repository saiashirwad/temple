import { AVATARS as bodies, CLIP_NAMES } from '../../src/content/assets.ts';
// Builds the townsfolk from Microsoft's Rocketbox avatar library (MIT licence): downloads each
// chosen avatar's FBX and colour maps, converts it with FBX2glTF, warms the skin to Kerala tones
// dresses each in Kerala clothes (see garments.ts), packs the textures in, and converts the
// animations the town uses into clip files that share the avatars' Bip01 rig.
//
//   npx tsx tools/people/build.ts            build what is missing
//   FBX2GLTF=~/tools/FBX2glTF                where the converter is (default ~/tools/FBX2glTF)

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs';
import { homedir } from 'node:os';
import { buildActivity } from './activity.ts';
import { localClips } from '../../src/content/asset-files.ts';
import { outfits } from '../../src/content/outfits.ts';
import { z } from 'zod';
import { NodeIO } from '@gltf-transform/core';
import { prune, dedup, resample } from '@gltf-transform/functions';
import { ATLAS, attach, blackenHair, buildCarry, buildGarments, L, labelMap, paintAtlas, repaintBody } from './garments.ts';

const REPO = 'https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/Assets';
const CACHE = '/tmp/rbcache';
const OUT = 'public/people';
const FBX2GLTF = process.env.FBX2GLTF ?? `${homedir()}/tools/FBX2glTF`;

/** Where each top's sleeves end, as |x| in bind space. */
const SLEEVE = { bare: 0, shirt: 9, half: 0.36, banian: 0.2, blouse: 0.27, nightie: 0.33 } as const;


mkdirSync(CACHE, { recursive: true });

mkdirSync(`${OUT}/clips`, { recursive: true });

const repoTree = z.object({ tree: z.array(z.object({ path: z.string() })) });
const index = '/tmp/rb.json';

if (!existsSync(index)) execFileSync('curl', ['-fsSL', 'https://api.github.com/repos/microsoft/Microsoft-Rocketbox/git/trees/master?recursive=1', '-o', index]);

const { tree } = repoTree.parse(JSON.parse(readFileSync(index, 'utf8')));
const find = (test: (p: string) => boolean) => tree.find((t) => test(t.path))?.path;

const fetchTo = (path: string, file: string) => {
  if (existsSync(file)) return;
  const url = `${REPO}/${path.split('Assets/')[1]!.split('/').map(encodeURIComponent).join('/')}`;
  execFileSync('curl', ['-sfL', '--retry', '3', '-o', file, url]);
};

/** Reads a texture as raw RGB(A) at `size`, through ffmpeg. */
const raw = (file: string, size: number, alpha: boolean) =>
  execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', `scale=${size}:${size}`, '-f', 'rawvideo', '-pix_fmt', alpha ? 'rgba' : 'rgb24', '-'], { maxBuffer: 1 << 26 });

const encode = (px: Buffer, size: number, alpha: boolean, out: string) => {
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', alpha ? 'rgba' : 'rgb24', '-s', `${size}x${size}`, '-i', '-', ...(alpha ? [] : ['-q:v', '3']), out], { input: px });

  return readFileSync(out);
};

/** Skin is warm, moderately saturated and fairly light: this finds it and deepens it, and says where it was. */
function recolour(px: Buffer, deepen: number) {
  const mask = new Uint8Array(px.length / 3);

  for (let i = 0; i < px.length; i += 3) {
    const r = px[i]! / 255;
    const g = px[i + 1]! / 255;
    const b = px[i + 2]! / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const sat = max > 0 ? (max - min) / max : 0;
    // A continuous grade keeps the highlights and deep creases on a face connected.
    const warmth = Math.max(0, Math.min(1, (r - b) * 11, (r - g + 0.03) * 16));
    const weight = deepen * warmth;
    mask[i / 3] = Number(warmth > 0.54 && sat < 0.72 && max > 0.18);
    px[i] = Math.round(255 * r * (1 - weight * 0.39));
    px[i + 1] = Math.round(255 * g * (1 - weight * 0.46));
    px[i + 2] = Math.round(255 * b * (1 - weight * 0.50));
  }

  return mask;
}

const io = new NodeIO();

for (const outfit of outfits) {
  const a = { ...outfit, ...bodies[outfit.name] };
  const out = `${OUT}/${a.name}.glb`;

  if (existsSync(out) && !process.argv.includes('--force')) continue;
  const dir = `${CACHE}/${a.base}`;
  mkdirSync(dir, { recursive: true });
  const fbx = find((p) => p.startsWith('Assets/Avatars/') && p.endsWith(`/Export/${a.base}.fbx`))!;
  fetchTo(fbx, `${dir}/a.fbx`);
  const tex = (part: string) => find((p) => p.startsWith('Assets/Avatars/') && p.includes(`/${a.base}/Textures/`) && p.endsWith(`_${part}.tga`))!;

  for (const part of ['body_color', 'head_color', 'opacity_color']) if (tex(part)) fetchTo(tex(part), `${dir}/${part}.tga`);

  if (!existsSync(`${dir}/a.glb`)) execFileSync(FBX2GLTF, ['-b', '-o', `${dir}/a`, `${dir}/a.fbx`], { stdio: 'ignore' });
  const doc = await io.read(`${dir}/a.glb`);
  const root = doc.getRoot();
  const image = (bytes: Uint8Array, mime: string, name: string) => doc.createTexture(name).setImage(bytes).setMimeType(mime);
  const mesh = root.listMeshes()[0]!;
  const prims = mesh.listPrimitives();
  const primOf = (end: string) => prims.find((p) => p.getMaterial()!.getName().endsWith(end));
  const bodyP = primOf('_body')!;
  const headP = primOf('_head')!;
  const hairP = primOf('_opacity');

  const attributeValues = (primitive: typeof bodyP, semantic: 'POSITION' | 'TEXCOORD_0') => {
    const attribute = primitive.getAttribute(semantic);
    const values = attribute?.getArray();

    if (!attribute || !values) throw new Error(`${a.name}: missing ${semantic}`);

    if (values instanceof Float32Array) return values;
    // Integer UV accessors can encode normalized coordinates. getElement decodes those values.
    const result = new Float32Array(values.length);
    const vector: number[] = [];

    for (let i = 0; i < attribute.getCount(); i++)
      result.set(attribute.getElement(i, vector), i * attribute.getElementSize());

    return result;
  };

  const indices = (primitive: typeof bodyP) => {
    const values = primitive.getIndices()?.getArray();

    if (!(values instanceof Uint8Array || values instanceof Uint16Array || values instanceof Uint32Array))
      throw new Error(`${a.name}: expected unsigned triangle indices`);

    return values;
  };

  const skin = root.listSkins()[0]!;
  const joints = skin.listJoints();

  const joint = (n: string): [number, number, number] => {
    const m = joints.find((j) => j.getName() === n)!.getWorldMatrix();

    return [m[12], -m[14], m[13]];
  };

  const jointIndex = (n: string) => joints.findIndex((j) => j.getName() === n);

  const cat = (...xs: Float32Array[]) => {
    const o = new Float32Array(xs.reduce((s, x) => s + x.length, 0));
    let k = 0;

    for (const x of xs) o.set(x, (k += x.length) - x.length);

    return o;
  };

  const headPts = hairP && !a.outfit.scarf ? cat(attributeValues(headP, 'POSITION'), attributeValues(hairP, 'POSITION')) : attributeValues(headP, 'POSITION');
  const female = a.base.startsWith('Female');
  const o = a.outfit;
  const pelvis = joint('Bip01 Pelvis');
  const headJ = joint('Bip01 Head');

  // The scan's clothes repainted: legs to the skirt's cloth, the top to its colour or to skin
  const SIZE = 512;
  const bodyPx = raw(`${dir}/body_color.tga`, SIZE, false);
  recolour(bodyPx, a.skin);
  const wrist = joint('Bip01 L Hand')[0];
  const sleeve = Math.min(SLEEVE[o.top.kind], wrist - 0.012);
  const clav = joint('Bip01 L Clavicle')[2];
  const neck = joint('Bip01 Neck');

  /** A sari blouse: a scooped neck front and back, short sleeves, a band of waist bare above the skirt. */
  const blouseBare = (x: number, y: number, z: number) => {
    if (o.top.kind !== 'blouse') return false;
    const front = y < neck[1];

    if (z > clav + 0.015) return true;

    if (front && z > clav - 0.1 + Math.abs(x) * 0.5 && Math.abs(x) < 0.13) return true;

    if (!front && z > clav - 0.05 + Math.abs(x) * 0.3 && Math.abs(x) < 0.12) return true;

    return z > pelvis[2] + 0.08 && z < pelvis[2] + 0.17;
  };

  const knee = joint('Bip01 L Calf')[2];
  const ankle = joint('Bip01 L Foot');
  const shin = joint('Bip01 L Calf');
  const position = attributeValues(bodyP, 'POSITION');

  // Take in the trouser cuffs below a raised wrap; keep the knee and ankle joint centres.
  if (o.skirt.folded) {
    for (let i = 0; i < position.length; i += 3) {
      const z = position[i + 2]!;

      if (z <= ankle[2] || z >= knee) continue;
      const t = (z - ankle[2]) / (knee - ankle[2]);
      const inset = (o.skirt.kind === 'kurta' ? 0.28 : 0.43) * (1 - t * t);
      const x = Math.sign(position[i]!) * (ankle[0] + (shin[0] - ankle[0]) * t);
      const y = ankle[1] + (shin[1] - ankle[1]) * t;
      position[i] += (x - position[i]!) * inset;
      position[i + 1] += (y - position[i + 1]!) * inset;
    }
  }

  const labels = labelMap(SIZE, attributeValues(bodyP, 'POSITION'), attributeValues(bodyP, 'TEXCOORD_0'), indices(bodyP), ([x, y, z]) =>
    Math.abs(x) > wrist + 0.006 ? L.hand :
    z < 0.03 && !o.barefoot ? L.foot :
    z < 0.13 ? (!o.barefoot && Math.abs(y - ankle[1] + 0.115 - 1.25 * Math.abs(Math.abs(x) - ankle[0])) < 0.015 ? L.foot : L.arm) :
    o.skirt.folded && z < knee + 0.04 ? (o.skirt.kind === 'kurta' ? L.trouser : L.arm) :
    z < pelvis[2] + (o.skirt.kind === 'nightie' ? 0.15 : 0.06) ? L.leg : Math.abs(x) > sleeve || blouseBare(x, y, z) || (o.top.kind === 'banian' && z > clav - 0.12 + Math.abs(x) * 0.7) ? L.arm : L.torso,
  );

  repaintBody(bodyPx, SIZE, labels, o);
  const body = image(encode(bodyPx, SIZE, false, `${dir}/body-${a.name}.jpg`), 'image/jpeg', 'body');

  // Hair to near black: the scalp of the head's texture, and all of the hair cards
  const HS = 512;
  const headPx = raw(`${dir}/head_color.tga`, HS, false);
  const headMask = recolour(headPx, a.skin);

  const scalp = labelMap(HS, attributeValues(headP, 'POSITION'), attributeValues(headP, 'TEXCOORD_0'), indices(headP), ([, y, z]) =>
    z > headJ[2] + 0.1 || (y > headJ[1] + 0.03 && z > headJ[2] - 0.03) ? L.scalp : L.none,
  );

  blackenHair(headPx, 3, (p) => scalp[p] === L.scalp && !headMask[p], o.silver);
  const head = image(encode(headPx, HS, false, `${dir}/head-${a.name}.jpg`), 'image/jpeg', 'head');
  const hair = !tex('opacity_color') ? body : image(encode(blackenHair(raw(`${dir}/opacity_color.tga`, HS, true), 4, undefined, o.silver), HS, true, `${dir}/hair-${a.name}.png`), 'image/png', 'hair');

  for (const t of root.listTextures()) if (![body, head, hair].includes(t)) t.dispose();

  for (const m of root.listMaterials()) {
    const n = m.getName();
    const t = n.endsWith('_head') ? head : n.endsWith('_opacity') ? hair : body;
    m.setBaseColorTexture(t).setBaseColorFactor([1, 1, 1, 1]).setMetallicFactor(0).setRoughnessFactor(n.endsWith('_head') ? 0.6 : 0.85);
    m.setNormalTexture(null).setMetallicRoughnessTexture(null).setEmissiveTexture(null);

    if (n.endsWith('_opacity')) m.setAlphaMode('MASK').setAlphaCutoff(0.4).setDoubleSided(true);
  }

  // The clothes themselves
  const figure = { points: cat(position, headPts), torso: position, head: headPts, joint, jointIndex };
  const g = buildGarments(figure, o, female);

  // The bun and loose hair cards sit inside the headscarf.
  if (o.scarf && hairP) mesh.removePrimitive(hairP);
  const cloth = image(encode(paintAtlas(o), ATLAS, false, `${dir}/cloth-${a.name}.jpg`), 'image/jpeg', 'cloth');
  const clothMat = doc.createMaterial('garment').setBaseColorTexture(cloth).setMetallicFactor(0).setRoughnessFactor(0.9).setDoubleSided(true);
  mesh.addPrimitive(attach(doc, bodyP, g, clothMat));

  // Down in the right palm's coordinates in Rocketbox drink_idle. Bake that direction
  // into the glass so it stands upright at rest and follows the wrist during the sip.
  const h = joints[jointIndex('Bip01 R Hand')]!.getWorldMatrix();
  const palmDown = (row: number) => h[row]! * 0.03953 + h[row + 4]! * 0.28169 - h[row + 8]! * 0.95869;

  for (const part of buildCarry(figure, o, [palmDown(0), -palmDown(2), palmDown(1)])) {
    const c = part.color;
    const lin = (v: number) => Math.pow(v / 255, 2.2);
    const mat = doc.createMaterial('carried').setBaseColorFactor([lin((c >> 16) & 255), lin((c >> 8) & 255), lin(c & 255), 1]).setMetallicFactor(part.metal).setRoughnessFactor(part.rough);
    mesh.addPrimitive(attach(doc, bodyP, part.geo, mat));
  }

  await doc.transform(prune(), dedup());
  // Written aside and moved in, so the dev server never serves half a file
  await io.write(`${out}.part.glb`, doc);
  renameSync(`${out}.part.glb`, out);
  console.log(a.name, (readFileSync(out).length / 1e6).toFixed(2), 'MB', g.idx.length / 3, 'cloth triangles');
}

for (const sex of ['m', 'f'] as const) {
  for (const c of [...CLIP_NAMES, ...localClips[sex]]) {
    const out = `${OUT}/clips/${sex}_${c}.glb`;

    if (existsSync(out) && !(process.argv.includes('--force') && localClips[sex].some(name => name === c))) continue;

    if (c === 'sweep' || c === 'close_shutter') {
      await buildActivity(`${OUT}/clips`, c);
      continue;
    }

    const path = find((p) => p.startsWith('Assets/Animations/') && p.endsWith(`/${sex}_${c}.max.fbx`));

    if (!path) {
      console.warn('no clip', sex, c);
      continue;
    }

    const f = `${CACHE}/${sex}_${c}.fbx`;
    fetchTo(path, f);
    execFileSync(FBX2GLTF, ['-b', '--anim-framerate', 'bake30', '-o', `${CACHE}/${sex}_${c}`, f], { stdio: 'ignore' });
    const doc = await io.read(`${CACHE}/${sex}_${c}.glb`);

    for (const anim of doc.getRoot().listAnimations()) anim.setName(c);

    // The clip needs only its skeleton's nodes and keys
    for (const m of doc.getRoot().listMeshes()) m.dispose();
    await doc.transform(resample({ cleanup: false }), prune());
    await io.write(out, doc);
    console.log(sex, c, (readFileSync(out).length / 1e3).toFixed(0), 'kB');
  }
}
