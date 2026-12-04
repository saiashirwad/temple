import { AVATARS as bodies, CLIP_NAMES } from '../../src/content/asset-files.ts';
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
import { cutTop, fitBody, neckPanel, armPanels } from './tailoring.ts';
import { gradeFace, shirtRelief, skinAtlas, topTexture } from './surfaces.ts';

const REPO = 'https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/Assets';
const CACHE = '/tmp/rbcache';
const OUT = 'public/people';
const FBX2GLTF = process.env.FBX2GLTF ?? `${homedir()}/tools/FBX2glTF`;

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

  for (const part of ['body_color', 'head_color', 'head_normal', 'head_specular', 'opacity_color']) if (tex(part)) fetchTo(tex(part), `${dir}/${part}.tga`);

  if (!existsSync(`${dir}/a.glb`)) execFileSync(FBX2GLTF, ['-b', '-o', `${dir}/a`, `${dir}/a.fbx`], { stdio: 'ignore' });
  const doc = await io.read(`${dir}/a.glb`);
  const root = doc.getRoot();
  const image = (bytes: Uint8Array, mime: string, name: string) => doc.createTexture(name).setImage(bytes).setMimeType(mime);
  const mesh = root.listMeshes()[0]!;
  const prims = mesh.listPrimitives();
  const primOf = (end: string) => prims.find((p) => p.getMaterial()!.getName().endsWith(end));
  let bodyP = primOf('_body')!;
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


  const SIZE = 512;
  const bodyPx = raw(`${dir}/body_color.tga`, SIZE, false);

  const relief = o.top.kind === 'bare' ? null : shirtRelief(bodyP, bodyPx, SIZE);
  const wrist = joint('Bip01 L Hand')[0];


  const knee = joint('Bip01 L Calf')[2];
  const ankle = joint('Bip01 L Foot');
  const shin = joint('Bip01 L Calf');
  let position = attributeValues(bodyP, 'POSITION');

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

  const figure = { points: cat(position, headPts), torso: position, head: headPts, joint, jointIndex };
  const jointNames = joints.map(j => j.getName());
  const repaired = a.base === 'Female_Adult_06' ? bodyP : neckPanel(doc, figure, bodyP, headP, jointNames);

  const arms = armPanels(doc, figure, repaired, jointNames);
  mesh.removePrimitive(bodyP).addPrimitive(arms);
  bodyP = arms;
  position = attributeValues(bodyP, 'POSITION');
  figure.torso = position;
  fitBody(figure, indices(bodyP));
  const top = o.top.kind === 'bare' ? null : cutTop(figure, bodyP, jointNames, o);

  const labels = labelMap(SIZE, attributeValues(bodyP, 'POSITION'), attributeValues(bodyP, 'TEXCOORD_0'), indices(bodyP), ([x, y, z]) =>
    Math.abs(x) > wrist + 0.006 ? L.hand :
    z < 0.03 && !o.barefoot ? L.foot :
    z < 0.13 ? (!o.barefoot && Math.abs(y - ankle[1] + 0.115 - 1.25 * Math.abs(Math.abs(x) - ankle[0])) < 0.015 ? L.foot : L.arm) :
    o.skirt.kind === 'kurta' && z < knee + 0.1 ? L.trouser : L.arm,
  );

  repaintBody(bodyPx, SIZE, labels, a.skin, o);
  // Remove the concealed thighs, including the original trouser cuffs.
  const hip = joint('Bip01 Pelvis')[2];
  const visible: number[] = [];
  const triangles = indices(bodyP);

  for (let t = 0; t < triangles.length; t += 3) {
    const face = [triangles[t]!, triangles[t + 1]!, triangles[t + 2]!];

    if (face.some(v => position[3 * v + 2]! > hip + 0.015 || Math.abs(position[3 * v]!) > 0.30) ||
      face.some(v => position[3 * v + 2]! < (o.skirt.folded ? knee + 0.15 : 0.15))) visible.push(...face);
  }

  bodyP.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(visible)).setBuffer(root.listBuffers()[0]!));
  const HS = 512;
  const headPx = raw(`${dir}/head_color.tga`, HS, false);
  const mapped = skinAtlas(doc, figure, bodyP, jointNames, bodyPx, headPx, a.skin);
  mesh.removePrimitive(bodyP).addPrimitive(mapped.primitive);
  bodyP = mapped.primitive;
  const body = image(encode(mapped.color, mapped.size, false, `${dir}/body-${a.name}.jpg`), 'image/jpeg', 'body');
  const tissue = gradeFace(headPx, HS, a.skin, a.base === 'Female_Adult_06', !!o.silver);
  // Keep the smaller highlight on the nose and brow, and the broader one on
  // the cheeks. The green channel is glTF perceptual roughness.
  const roughSize = 128;
  const roughPixels = Buffer.alloc(roughSize * roughSize * 3);
  const specular = raw(`${dir}/head_specular.tga`, roughSize, false);

  for (let y = 0; y < roughSize; y++) for (let x = 0; x < roughSize; x++) {
    const u = x / roughSize, v = y / roughSize;
    const nose = Math.exp(-(((u - 0.5) / 0.06) ** 2 + ((v - 0.35) / 0.105) ** 2));
    const brow = Math.exp(-(((u - 0.5) / 0.15) ** 2 + ((v - 0.21) / 0.045) ** 2));
    const share = tissue[Math.floor(v * HS) * HS + Math.floor(u * HS)]! / 255;
    roughPixels[(y * roughSize + x) * 3 + 1] = Math.round(255 * (0.57 + share * (0.11 - 0.19 * nose - 0.10 * brow) - 0.14 * specular[(y * roughSize + x) * 3]! / 255));
  }

  const rough = image(encode(roughPixels, roughSize, false, `${dir}/rough-${a.name}.jpg`), 'image/jpeg', 'face roughness');
  const facialNormals = raw(`${dir}/head_normal.tga`, HS, false);
  const faceNormal = image(encode(facialNormals, HS, false, `${dir}/normal-${a.name}.jpg`), 'image/jpeg', 'facial relief');
  const head = image(encode(headPx, HS, false, `${dir}/head-${a.name}.jpg`), 'image/jpeg', 'head');
  let hair = body;

  if (tex('opacity_color')) {
    const cards = raw(`${dir}/opacity_color.tga`, HS, true);

    // The head-covered scan has ivory scarf fringe on its alpha cards.
    if (a.base !== 'Female_Adult_06') blackenHair(cards, o.silver);
    hair = image(encode(cards, HS, true, `${dir}/hair-${a.name}.png`), 'image/png', 'opacity');
  }

  for (const t of root.listTextures()) if (![body, head, hair, rough, faceNormal].includes(t)) t.dispose();

  for (const m of root.listMaterials()) {
    const n = m.getName();
    const t = n.endsWith('_head') ? head : n.endsWith('_opacity') ? hair : body;
    m.setBaseColorTexture(t).setBaseColorFactor([1, 1, 1, 1]).setMetallicFactor(0).setRoughnessFactor(n.endsWith('_opacity') ? 0.4 : 0.57);
    m.setNormalTexture(null).setMetallicRoughnessTexture(null).setEmissiveTexture(null);

    if (n.endsWith('_head')) m.setMetallicRoughnessTexture(rough).setRoughnessFactor(1).setNormalTexture(faceNormal).setNormalScale(0.72);

    if (n.endsWith('_opacity')) m.setAlphaMode('MASK').setAlphaCutoff(0.4).setDoubleSided(true);
  }

  // The clothes themselves
  if (top && relief) {
    const maps = topTexture(o, relief);
    const warp = image(encode(maps.normal, SIZE, false, `${dir}/weave-${a.name}.jpg`), 'image/jpeg', 'weave normal');
    const weave = image(encode(maps.color, SIZE, false, `${dir}/top-${a.name}.jpg`), 'image/jpeg', 'weave');

    const material = doc.createMaterial('bodice').setNormalTexture(warp).setBaseColorTexture(weave).setMetallicFactor(0)
      .setRoughnessFactor(o.fabric === 'synthetic' ? 0.51 : 0.83).setDoubleSided(true);

    mesh.addPrimitive(attach(doc, top, material));
  }

  const g = buildGarments(figure, o, female, top);

  // The bun and loose hair cards sit inside the headscarf.
  if (o.scarf && hairP) mesh.removePrimitive(hairP);
  const atlas = paintAtlas(o);
  const threads = image(encode(atlas.response, ATLAS, false, `${dir}/threads-${a.name}.jpg`), 'image/jpeg', 'thread response');
  const cloth = image(encode(atlas.color, ATLAS, false, `${dir}/cloth-${a.name}.jpg`), 'image/jpeg', 'cloth');
  const clothMat = doc.createMaterial('garment').setBaseColorTexture(cloth).setMetallicRoughnessTexture(threads).setMetallicFactor(1).setRoughnessFactor(1).setDoubleSided(true);
  mesh.addPrimitive(attach(doc, g, clothMat));

  // Down in the right palm's coordinates in Rocketbox drink_idle. Bake that direction
  // into the glass so it stands upright at rest and follows the wrist during the sip.
  const h = joints[jointIndex('Bip01 R Hand')]!.getWorldMatrix();
  const palmDown = (row: number) => h[row]! * 0.03953 + h[row + 4]! * 0.28169 - h[row + 8]! * 0.95869;

  for (const part of buildCarry(figure, o, [palmDown(0), -palmDown(2), palmDown(1)])) {
    const c = part.color;
    const lin = (v: number) => Math.pow(v / 255, 2.2);
    const mat = doc.createMaterial('carried').setBaseColorFactor([lin((c >> 16) & 255), lin((c >> 8) & 255), lin(c & 255), 1]).setMetallicFactor(part.metal).setRoughnessFactor(part.rough);
    mesh.addPrimitive(attach(doc, part.geo, mat));
  }

  for (const primitive of mesh.listPrimitives()) {
    const material = primitive.getMaterial()!.getName();
    const fabric = material === 'bodice' || material === 'garment';

    if (!fabric && primitive !== bodyP && primitive !== headP) continue;
    const coords = primitive.getAttribute('TEXCOORD_0')!;
    const response = new Float32Array(coords.getCount() * 2);

    for (let v = 0; v < coords.getCount(); v++) {
      const [u, w] = coords.getElement(v, [0, 0]);
      const texel = Math.min(SIZE - 1, Math.max(0, Math.floor(w! * SIZE))) * SIZE + Math.min(SIZE - 1, Math.max(0, Math.floor(u! * SIZE)));

      if (fabric) response[v * 2 + 1] = o.fabric === 'synthetic' ? 0.62 : 0.22;
      else if (primitive === headP) response[v * 2] = tissue[texel]! / 255;
      else {
        const z = primitive.getAttribute('POSITION')!.getElement(v, [0, 0, 0])[2]!;
        response[v * 2] = Number((o.barefoot || z > 0.13) && (o.skirt.kind !== 'kurta' || z > knee + 0.1));
      }
    }

    primitive.setAttribute('TEXCOORD_1', doc.createAccessor().setType('VEC2').setArray(response).setBuffer(root.listBuffers()[0]!));
  }

  await doc.transform(prune({ keepAttributes: true }), dedup());
  // Written aside and moved in, so the dev server never serves half a file
  await io.write(`${out}.part.glb`, doc);
  renameSync(`${out}.part.glb`, out);
  console.log(a.name, (readFileSync(out).length / 1e6).toFixed(2), 'MB', g.idx.length / 3, 'cloth triangles');
}

for (const sex of ['m', 'f'] as const) {
  if (process.argv.includes('--avatars-only')) break;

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
