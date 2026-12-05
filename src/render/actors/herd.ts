import { herdIntent, type Danger } from '../../sim/danger.ts';
import { TUNING } from '../../content/tuning.ts';
import type { HerdPose } from '../herd-poses.ts';
import { HERD_CLIPS } from '../../content/herd-clips.ts';
import { BEAST_FILES } from '../../content/asset-files.ts';
import { gltf, instances, meshPool, poses, shading, type Frame } from '@typegpu/kit';
import type { TgpuRoot } from 'typegpu';
import * as d from 'typegpu/data';
import * as std from 'typegpu/std';
import { heightAt } from '../../world/terrain.ts';
import { loadModel } from '../model-files.ts';

type V3 = [number, number, number];

type ModelData = Awaited<ReturnType<typeof gltf.load>>;

function gestureFor(m: Danger, slot: number) {
  const intent = herdIntent(m, slot);
  const elapsed = m.clock - m.displayedAt;

  switch (intent) {
    case 'mock': return HERD_CLIPS.mockCharge;
    case 'charge': return HERD_CLIPS.charge;
    case 'retreat': return HERD_CLIPS.retreat;
    case 'follow': return HERD_CLIPS.calfFollow;
    case 'alert':
      if (slot !== 0) return HERD_CLIPS.freeze;

      return elapsed < 0.8 ? HERD_CLIPS.rumble : HERD_CLIPS.sniffWind;
    case 'display':
      if (elapsed < 0.65) return HERD_CLIPS.trumpet;

      return elapsed < 1.4 ? HERD_CLIPS.spreadEars : HERD_CLIPS.kickDust;
    case 'feed': return null;
  }
}

/** Convert the common rig units to an adult shoulder height around 2.4 m. The World supplies each member’s relative size. */
const SCALE = 0.78;

/** Ground speeds, in metres a second at size 1, at which the walk and the run clips look planted. */
const WALK_PACE = TUNING.herd.walkPace;
const RUN_PACE = 4.2;

/** How far apart, as a share of the body's size, the ground is sampled along and across it to find its lie. */
const LENGTH = 1.6, WIDTH = 0.6;

export async function loadHerd(base = import.meta.env.BASE_URL): Promise<ModelData> {
  const { cow, sister, calf } = BEAST_FILES.herd;

  const [lead, second, young] = await Promise.all([
    loadModel(base + cow),
    loadModel(base + sister, { parts: ['elephant-sister'] }),
    loadModel(base + calf, { parts: ['elephant-calf'] }),
  ]);

  return { ...lead, parts: { ...second.parts, ...young.parts } };
}

// Night dust: wild elephants here wear the red laterite they throw over their backs
const Elephant = instances.define('Elephant', {
  host: { pose: d.u32 },
  pose: (row) => {
    'use gpu';

    return row.pose;
  },
  material: (_pixel, base) => {
    'use gpu';
    const m = shading.Material(base);
    const grey = std.dot(base.color, d.vec3f(0.33, 0.34, 0.33));
    m.color = std.mix(base.color, d.vec3f(grey * 1.12, grey * 0.86, grey * 0.72), 0.45) * 0.85;
    m.roughness = 0.93;

    return m;
  },
});

/** How the ground tilts under a body: nose up on a rise, the near side up on a bank. */
function lie(e: HerdPose): [pitch: number, roll: number] {
  const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw), lx = fz, lz = -fx;
  const long = LENGTH * e.size, wide = WIDTH * e.size;
  const rise = heightAt(e.x + fx * long, e.z + fz * long) - heightAt(e.x - fx * long, e.z - fz * long);
  const bank = heightAt(e.x + lx * wide, e.z + lz * wide) - heightAt(e.x - lx * wide, e.z - lz * wide);

  return [Math.max(-0.35, Math.min(0.35, -Math.atan2(rise, 2 * long))), Math.max(-0.25, Math.min(0.25, Math.atan2(bank, 2 * wide)))];
}

/** Yaw about up, then pitch about the body's side, then roll about its length: the product of the three half-angle quaternions. */
function quaternion(yaw: number, pitch: number, roll: number): [number, number, number, number] {
  const sy = Math.sin(yaw / 2), cy = Math.cos(yaw / 2), sp = Math.sin(pitch / 2), cp = Math.cos(pitch / 2), sr = Math.sin(roll / 2), cr = Math.cos(roll / 2);
  const ax = cy * sp, ay = sy * cp, az = -sy * sp, aw = cy * cp;

  return [ax * cr + ay * sr, ay * cr - ax * sr, aw * sr + az * cr, aw * cr - az * sr];
}

export function createHerd(root: TgpuRoot, model: ModelData, count: number) {
  const members = [model, model.parts['elephant-sister']!, model.parts['elephant-calf']!];
  const pool = meshPool.create(root, { ...meshPool.roomFor(members), anisotropy: 4 });
  const bodies = members.map(member => pool.add(member));
  const c = (name: string) => poses.clip(model, name);

  const gestures = Object.fromEntries(model.clips.map(clip => [clip.name, clip]));

  const figures = poses.create<string>(
    root,
    model.skin!,
    { ...gestures, moving: [c(HERD_CLIPS.idle), c(HERD_CLIPS.walk), c(HERD_CLIPS.run)] },
    { capacity: count },
  );

  const set = instances.create(root, pool, { kind: Elephant, capacity: count * model.meshes.length, history: true });

  type ElephantAnimation = {
    pose: ReturnType<typeof figures.add>;
    id: ReturnType<typeof set.add>;
    doing: string;
  };

  const herd = Array.from({ length: count }, (_, i): ElephantAnimation => {
    const pose = figures.add('moving', 0, { from: i * 1.7 });
    const id = set.add(bodies[i]!, { position: [0, -60, 0], pose });

    return { pose, id, doing: 'moving' };
  });

  return {
    renderer: set.renderer().pipe(figures.inject()),
    /** Places and animates each elephant from where danger has it, once a frame. */
    update(members: readonly HerdPose[], encounter: Danger, seconds: number) {
      members.forEach((e, i) => {
        const h = herd[i];

        if (!h) return;

        const s = SCALE * e.size;
        const [pitch, roll] = lie(e);
        const rotation = quaternion(e.yaw, pitch, roll);
        const position: V3 = [e.x, e.y - 0.04, e.z];
        set.write(h.id, { position, rotation, scale: s });
        // What she's doing: the threat display once as a charge begins, grazing between rests
        // when at ease, otherwise walking or running at her pace
        const speed = e.speed / Math.max(0.3, e.size);
        let want: typeof h.doing = 'moving';

        const gesture = gestureFor(encounter, i);

        if (gesture) want = gesture;
        else if (e.graze) want = HERD_CLIPS.feed;

        if (want !== h.doing) {
          figures.play(h.pose, want, seconds, { fade: gesture ? 0.25 : 0.6 });
          h.doing = want;
        }

        if (h.doing === 'moving') {
          const mix = speed <= WALK_PACE ? speed / WALK_PACE : 1 + Math.min(1, (speed - WALK_PACE) / (RUN_PACE - WALK_PACE));
          figures.mix(h.pose, Math.round(mix * 50) / 50, seconds);
        }
      });
    },
    flush: (frame: Frame) => set.flush(frame),
    animate: (pass: Parameters<poses.Poses<string>['animate']>[0], time: number) => figures.animate(pass, time),
    initAsync: () => figures.initAsync(),
    ready: Promise.all(bodies.map(body => body.ready)),
    destroy() {
      figures.destroy();
      set.destroy();
      pool.destroy();
    },
  };
}
