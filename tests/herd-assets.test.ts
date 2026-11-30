import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { gltf } from '@typegpu/kit';
import { fileAssets } from '../src/content/asset-files.ts';
import { TUNING } from '../src/content/tuning.ts';
import { HERD_CLIPS } from '../src/content/herd-clips.ts';

test('Herd bodies bind to the same joint palette and ship every named clip', async () => {
  const bodies = fileAssets.filter(asset => asset.id.startsWith('elephant-'));
  assert.deepEqual(bodies.map(body => body.id), ['elephant-cow', 'elephant-sister', 'elephant-calf']);
  const rigs = [];

  for (const [index, asset] of bodies.entries()) {
    const bytes = await readFile(new URL('../public/' + asset.file, import.meta.url));
    const model = gltf.read(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), { parts: [asset.id] });
    const joints = model.skin!.joints;
    assert.ok(model.parts[asset.id]!.meshes.length);
    assert.equal(joints[0]!.name, asset.id);
    assert.deepEqual(model.clips.map(clip => clip.name), asset.clips);
    assert.deepEqual(asset.clips, Object.values(HERD_CLIPS));
    assert.ok(model.clips.every(clip => clip.duration > 0 && clip.channels.length > 0));
    const stature = TUNING.herd.sizes[index]! / TUNING.herd.sizes[0]!;
    assert.ok(joints[0]!.scale.every(scale => Math.abs(scale - stature) < 1e-6));
    rigs.push(joints.slice(1));
  }

  assert.deepEqual(rigs[1], rigs[0]);
  assert.deepEqual(rigs[2], rigs[0]);
});
