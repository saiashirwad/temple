import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { NodeIO } from '@gltf-transform/core';
import { gltf } from '@typegpu/kit';
import { fileAssets } from '../src/content/asset-files.ts';
import { ambientPace, ambientSkins, skinFile } from '../src/content/ambient-skins.ts';
import { wildlifeSites } from '../src/content/ambient-wildlife.ts';

test('both ambient skins fit the manifest budget and carry the clips the World plays', async () => {
  for (const { species } of wildlifeSites) {
    for (const second of [false, true]) {
      const file = skinFile(species, second);
      const asset = fileAssets.find(a => a.file === file)!;
      const bytes = await readFile(new URL('../public/' + file, import.meta.url));
      const mesh = gltf.read(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
      assert.deepEqual(mesh.clips.map(c => c.name), ambientSkins[species].clips);
      assert.equal(mesh.meshes.length, 1);
      assert.ok(mesh.skin!.joints.length >= 3);
      assert.equal(mesh.images.length, 1);
      assert.ok(mesh.meshes[0]!.indices.length / 3 <= asset.budgets!.triangles!);
    }
  }
});

test('the withdrawing sole cancels forward travel during stance', async () => {
  const io = new NodeIO();

  for (const species of ['muntjac', 'civet'] as const) {
    const doc = await io.read('public/' + skinFile(species, false));
    const rig = doc.getRoot();
    const clip = rig.listAnimations().find(c => c.getName() === 'withdraw')!;
    const ankle = rig.listNodes().find(joint => joint.getName() === 'foothind-1')!;
    const samples = [];

    // First 40% of this foot's one-second cycle is on the ground.
    for (let i = 0; i <= 16; i++) {
      for (const channel of clip.listChannels()) {
        channel.getTargetNode()!.setRotation(channel.getSampler()!.getOutput()!.getElement(i, [0, 0, 0, 1]));
      }


      const [, y, z] = ankle.getWorldTranslation();
      samples.push([y, z + i / 40 * ambientPace[species]]);
    }

    for (const axis of [0, 1]) {
      const coords = samples.map(p => p[axis]!);
      assert.ok(Math.max(...coords) - Math.min(...coords) < 0.001, species + ' foot slips during contact');
    }
  }
});
