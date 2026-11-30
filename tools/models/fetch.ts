// Downloads CC0 models from Poly Haven (polyhaven.com), shrinks them for the scene and packs
// them into public/models: textures resized and re-encoded as WebP, meshes
// simplified to a triangle budget, unused data dropped.
//   npx tsx tools/models/fetch.ts [names]
import { z } from 'zod';
import sharp from 'sharp';
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname } from 'node:path';
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, simplifyPrimitive, join, flatten } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { MODELS } from './list.ts';
import { writeSharedModel } from './shared-images.ts';

const OUT = new URL('../../public/models/', import.meta.url).pathname;
const CACHE = '/tmp/phm/';

mkdirSync(OUT, { recursive: true });

const get = async (url: string, file: string) => {
  if (existsSync(file)) return;
  mkdirSync(dirname(file), { recursive: true });
  const res = await fetch(url);

  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const pending = file + '.' + process.pid;
  writeFileSync(pending, new Uint8Array(await res.arrayBuffer()));
  renameSync(pending, file);
};

const modelFile = z.object({
  url: z.httpUrl(),
  include: z.record(z.string(), z.object({ url: z.httpUrl() })),
});

const downloadManifest = z.object({ gltf: z.object({ '1k': z.object({ gltf: modelFile }) }) });
const only = process.argv.slice(2);

await MeshoptSimplifier.ready;

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

for (const m of MODELS) {
  if (only.length && !only.includes(m.name)) continue;
  const t0 = Date.now();

  const main = m.authored ? sculpt(m.name) : await download(m.id);
  const doc = await io.read(main);
  const root = doc.getRoot();
  const scene = root.listScenes()[0]!;

  if (!m.authored) {
    await doc.transform(flatten());

    if (m.keep) for (const n of root.listNodes()) if (n.getMesh() && !n.getName().startsWith(m.keep)) n.dispose();
    await doc.transform(prune());
    const box = getBounds(scene);
    const shift = [-(box.min[0] + box.max[0]) / 2, -box.min[1], -(box.min[2] + box.max[2]) / 2];

    for (const n of scene.listChildren()) {
      const t = n.getTranslation();
      n.setTranslation([t[0] + shift[0]!, t[1] + shift[1]!, t[2] + shift[2]!]);
    }
  }

  const before = tris(doc);
  await doc.transform(dedup(), join({ keepNamed: m.authored }), weld());

  // Reduce dense sculpted surfaces first, so small details such as flowers and lettering
  // retain their silhouette when we fit the assembled object to its budget.
  if (m.authored) {
    for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) {
      const count = prim.getIndices()!.getCount() / 3;

      if (count > m.tris) simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: m.tris / count, error: 0.012 });
    }
  }

  const count = m.authored ? sceneTriangles(doc) : before;

  if (count > m.tris) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: (m.authored ? 0.98 : 1) * m.tris / count, error: m.authored ? 0.04 : (m.error ?? 0.004), lockBorder: false }));

  if (m.authored && sceneTriangles(doc) > m.tris) throw new Error(`${m.name} exceeds its ${m.tris}-triangle budget`);

  if (root.listTextures().length) doc.createExtension(EXTTextureWebP).setRequired(true);

  for (const t of doc.getRoot().listTextures()) {
    const isColour = doc.getRoot().listMaterials().some((mat) => mat.getBaseColorTexture() === t);

    const image = await sharp(t.getImage()!)
      .resize(m.size, m.size, { fit: 'fill', kernel: 'lanczos3' })
      .webp({ quality: isColour ? 82 : 88 })
      .toBuffer();

    t.setImage(image).setMimeType('image/webp').setURI('');
  }

  await doc.transform(prune());
  const shared = MODELS.some(other => other.id === m.id && other.name !== m.name);
  const out = `${OUT}${m.name}.${shared ? 'gltf' : 'glb'}`;

  if (shared) {
    await writeSharedModel(io, doc, OUT, m.name);
  } else {
    const pending = `${OUT}.${m.name}.${process.pid}.glb`;

    try {
      await io.write(pending, doc);
      renameSync(pending, out);
    } finally {
      rmSync(pending, { force: true });
    }
  }

  const b = getBounds(doc.getRoot().listScenes()[0]!);
  const dims = [0, 1, 2].map((k) => (b.max[k]! - b.min[k]!).toFixed(2)).join('×');
  console.log(`${m.name.padEnd(14)} ${dims} m, ${before} → ${m.authored ? sceneTriangles(doc) : tris(doc)} tris, ${(statSync(out).size / 1024).toFixed(0)} KB, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}

function tris(doc: Awaited<ReturnType<NodeIO['read']>>) {
  let n = 0;

  for (const mesh of doc.getRoot().listMeshes())
    for (const p of mesh.listPrimitives()) n += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION')!.getCount()) / 3;

  return n;
}

function sceneTriangles(doc: Awaited<ReturnType<NodeIO['read']>>) {
  let total = 0;
  doc.getRoot().listScenes()[0]!.traverse(node => {
    for (const prim of node.getMesh()?.listPrimitives() ?? []) total += prim.getIndices()!.getCount() / 3;
  });

  return total;
}

function sculpt(name: string) {
  mkdirSync(CACHE, { recursive: true });
  const script = new URL(`./hero/${name}.py`, import.meta.url).pathname;
  const main = `${CACHE}${name}-source.glb`;
  execFileSync(process.env.HERO_PYTHON ?? 'python3', ['-B', script, main], { stdio: 'inherit' });

  return main;
}

async function download(id: string) {
  const response = await fetch(`https://api.polyhaven.com/files/${id}`);

  if (!response.ok) throw new Error(`${id}: Poly Haven returned ${response.status}`);
  const files = downloadManifest.parse(await response.json());
  const g = files.gltf['1k'].gltf;
  const dir = `${CACHE}${id}/`;
  const main = `${dir}${id}.gltf`;
  await get(g.url, main);
  await Promise.all(Object.entries(g.include).map(([rel, f]) => get(f.url, dir + rel)));

  return main;
}
