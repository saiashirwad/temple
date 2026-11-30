// Read the shipped keys so scale, bind matrices and export timing regressions
// are caught independently of the IK that authored the clip.
import assert from 'node:assert/strict';
import test from 'node:test';
import { NodeIO } from '@gltf-transform/core';
import { dholeClips, dholeGaits } from '../src/content/dholes.ts';

test('Dhole clips plant each paw at the ground speed used by the Pack', async () => {
  const root = (await new NodeIO().read('public/beasts/dhole.glb')).getRoot();
  const clips = root.listAnimations();
  assert.deepEqual(
    clips.map((clip) => clip.getName()),
    dholeClips,
  );
  const joints = new Map(root.listNodes().map((joint) => [joint.getName(), joint]));
  const paws = ['fpaw.L', 'fpaw.R', 'hpaw.L', 'hpaw.R'].map((name) => joints.get(name)!);

  for (const [name, { seconds, stance, pace }] of Object.entries(dholeGaits)) {
    const clip = clips.find((c) => c.getName() === name)!;
    const channels = clip.listChannels();
    const intervals = Math.max(...clip.listSamplers().map((s) => s.getInput()!.getCount())) - 1;

    const offsets =
      name === 'gallop' || name === 'flee' ? [0, 0.1, 0.52, 0.62] : name === 'trot' ? [0, 0.5, 0.5, 0] : [0, 0.5, 0.73, 0.23];

    const plant = new Map<number, number>();
    let contacts = 0;

    for (let key = 0; key < intervals; key++) {
      for (const channel of channels) {
        const joint = channel.getTargetNode()!;
        const keys = channel.getSampler()!.getOutput()!;
        const k = Math.min(key, keys.getCount() - 1);

        if (channel.getTargetPath() === 'rotation') joint.setRotation(keys.getElement(k, [0, 0, 0, 1]));
        else joint.setTranslation(keys.getElement(k, [0, 0, 0]));
      }

      for (const [i, paw] of paws.entries()) {
        const phase = (key / intervals + offsets[i]) % 1;

        if (phase > stance) {
          plant.delete(i);
          continue;
        }

        const [, y, z] = paw.getWorldTranslation();
        assert.ok(Math.abs(y - 0.02) < 0.004, name + ' vertical paw contact');
        const at = z + (pace * seconds * key) / intervals;
        const start = plant.get(i);

        if (start === undefined) plant.set(i, at);
        else {
          assert.ok(Math.abs(at - start) < 0.004, name + ' planted paw drift');
          contacts++;
        }
      }
    }

    assert.ok(contacts >= 4, name + ' includes sustained contacts');
  }
});
