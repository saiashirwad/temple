import { dholeClips, dholeGaits, type DholeClip } from '../../content/dholes.ts';
import { dholeCoats } from '../../content/asset-files.ts';
import { gltf, instances, meshPool, poses, shading, type Frame } from '@typegpu/kit';
import type { TgpuRoot } from 'typegpu';
import * as d from 'typegpu/data';
import * as std from 'typegpu/std';
import { furRim, moon } from '../../content/night.ts';
import { heightAt } from '../../world/terrain.ts';
import { loadModel } from '../model-files.ts';

const moonDirection = std.normalize(d.vec3f(...moon.sunDirection));

type V3 = [number, number, number];

type ModelData = Awaited<ReturnType<typeof gltf.load>>;

type PackMood = 'away' | 'coming' | 'searching' | 'watching' | 'leaving';

interface Dog {
  x: number;
  z: number;
  yaw: number;
  speed: number;
  on: boolean;
  clip?: DholeClip;
}

export async function loadPack(base = import.meta.env.BASE_URL) {
  const [adult, ...variants] = await Promise.all(dholeCoats.map(({ file }) => loadModel(base + file)));

  // Each coat uses the same fur atlas, material and joint order.
  return { ...adult, meshes: [...adult.meshes, ...variants.flatMap(variant => variant.meshes)] };
}

const isGait = (clip: DholeClip): clip is keyof typeof dholeGaits => Object.hasOwn(dholeGaits, clip);

function packClip(speed: number, mood: PackMood): DholeClip {
  if (mood === 'watching' && speed < 1.5) return 'snarl';

  if (speed < 0.08) return 'idle';

  if (mood === 'searching' && speed < 1.4) return 'stalk';

  if (speed < 1.55) return 'walk';

  return speed < 3.7 ? 'trot' : 'gallop';
}

export function createPack(root: TgpuRoot, model: ModelData, count: number) {
  const pool = meshPool.create(root, { ...meshPool.roomFor([model]), extra: { color: d.vec4f } });
  const coats = model.meshes.map(mesh => pool.add({ ...model, meshes: [mesh] }));

  // Its coat is painted per vertex; the moon and torch find a little sheen in the fur
  const Dhole = instances.define('Dhole', {
    host: { pose: d.u32 },
    pose: (row) => {
      'use gpu';

      return row.pose;
    },
    carry: (vertexIndex) => {
      'use gpu';

      return pool.extra.color(vertexIndex);
    },
    material: (pixel, base) => {
      'use gpu';
      const m = shading.Material(base);
      m.color = base.color * pixel.carried.xyz;
      m.roughness = std.clamp(pixel.carried.w, 0.35, 0.95);
      // Moon and sky catch the guard hairs along the edge of the body, so a dog outside the
      // torch still reads as a form against the dark path instead of a hole in it
      const edge = std.pow(1 - std.saturate(std.dot(pixel.point.normal, pixel.point.view)), furRim.power);
      const toMoon = std.saturate(std.dot(pixel.point.normal, moonDirection));
      m.emission = m.color * edge * furRim.strength * (1 + furRim.moonShare * toMoon);

      return m;
    },
  });

  const clips = Object.fromEntries(dholeClips.map(name => [name, poses.clip(model, name)]));

  const figures = poses.create(
    root,
    model.skin!,
    clips,
    { capacity: count, hz: 60 },
  );

  const set = instances.create(root, pool, { kind: Dhole, capacity: count, history: true });
  const hidden: V3 = [0, -60, 0];

  type DholeAnimation = {
    pose: ReturnType<typeof figures.add>;
    id: ReturnType<typeof set.add>;
    doing: DholeClip;
    rate: number;
    shown: boolean;
    scale: number;
  };

  const dogs = Array.from({ length: count }, (_, i): DholeAnimation => {
    const pose = figures.add('idle', 0, { from: i * 0.37 });

    const coat = i % coats.length;
    const { minScale, sizeVariation } = dholeCoats[coat]!;
    const scale = minScale + ((i * 0.37) % 1) * sizeVariation;

    return { pose, id: set.add(coats[coat], { position: hidden, pose }), doing: 'idle', rate: 1, shown: false, scale };
  });

  return {
    get visible() { return dogs.some(dhole => dhole.shown); },
    renderer: set.renderer().pipe(figures.inject()),
    update(list: readonly Dog[], mood: PackMood, seconds: number) {
      list.forEach((w, i) => {
        const h = dogs[i];

        if (!h) return;

        if (!w.on) {
          if (h.shown) set.write(h.id, { position: hidden });
          h.shown = false;

          return;
        }

        h.shown = true;
        set.write(h.id, { position: [w.x, heightAt(w.x, w.z), w.z], rotation: [0, Math.sin(w.yaw / 2), 0, Math.cos(w.yaw / 2)], scale: h.scale });
        const speed = Math.abs(w.speed) / h.scale;
        const want = w.clip ?? packClip(speed, mood);
        const pace = isGait(want) ? Math.abs(dholeGaits[want].pace) : 0;
        const rate = pace ? Math.round(speed / pace * 32) / 32 : 1;

        if (want !== h.doing || rate !== h.rate) {
          const same = want === h.doing;
          const from = same ? figures.seconds(h.pose, seconds) : 0;
          const loop = want !== 'lie_down' && want !== 'lunge' && want !== 'bite';
          figures.play(h.pose, want, seconds, { from, speed: rate, fade: same ? 0 : 0.18, loop });
          h.doing = want;
          h.rate = rate;
        }
      });
    },
    flush: (frame: Frame) => set.flush(frame),
    animate: (pass: Parameters<poses.Poses<string>['animate']>[0], time: number) => figures.animate(pass, time),
    initAsync: () => figures.initAsync(),
    ready: Promise.all(coats.map(coat => coat.ready)),
    destroy() {
      figures.destroy();
      set.destroy();
      pool.destroy();
    },
  };
}
