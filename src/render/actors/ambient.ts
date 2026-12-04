import { instances, meshPool, poses, type Frame } from '@typegpu/kit';
import { d, type TgpuRoot } from 'typegpu';
import type { Species } from '../../content/ambient-wildlife.ts';
import { skinFile } from '../../content/ambient-skins.ts';
import type { AmbientPose } from '../../world/ambient-wildlife.ts';
import { loadModel } from '../model-files.ts';

const Animal = instances.define('AmbientAnimal', {
  host: { pose: d.u32, shown: d.u32 },
  visible: row => {
    'use gpu';

    return row.shown !== 0;
  },
  pose: row => {
    'use gpu';

    return row.pose;
  },
});

export function loadAmbientSkin(species: Species, second: boolean) {
  return loadModel(import.meta.env.BASE_URL + skinFile(species, second));
}

export function createAmbientAnimal(root: TgpuRoot, model: Awaited<ReturnType<typeof loadAmbientSkin>>, phase: number) {
  const pool = meshPool.create(root, meshPool.roomFor([model]));
  const body = pool.add(model);
  const clips = Object.fromEntries(model.clips.map(clip => [clip.name, clip]));
  const figures = poses.create(root, model.skin!, clips, { capacity: 1 });
  let current = model.clips[0]!.name, rate = 1, shown = false;
  const pose = figures.add(current, 0, { from: phase });
  const set = instances.create(root, pool, { kind: Animal, capacity: model.meshes.length, history: true });
  const id = set.add(body, { pose, shown: 0 });

  return {
    renderer: set.renderer().pipe(figures.inject()),
    ready: body.ready,
    initAsync: () => figures.initAsync(),
    update(world: AmbientPose, time: number) {
      if (!world.near) {
        if (shown) set.write(id, { shown: 0 });
        shown = false;

        return;
      }

      set.write(id, { shown: 1, position: world.position, rotation: world.rotation });

      if (!shown || current !== world.clip || Math.abs(rate - world.rate) > 0.01) {
        current = world.clip;
        rate = world.rate;
        figures.play(pose, current, time, { speed: rate, from: shown ? 0 : phase, fade: shown ? 0.10 : 0 });
      }

      shown = true;
    },
    flush: (frame: Frame) => set.flush(frame),
    animate(pass: Parameters<poses.Poses<string>['animate']>[0], seconds: number) {
      if (shown) figures.animate(pass, seconds);
    },
    destroy() {
      figures.destroy();
      set.destroy();
      pool.destroy();
    },
  };
}
