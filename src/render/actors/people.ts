// The townsfolk: Rocketbox avatars (Microsoft, MIT licence; see public/people/CREDITS.txt), their
// skin warmed to Kerala tones and dressed in mundu, lungi, sari and nightie (tools/people), each living a small piece of an ordinary evening. Devotees walk
// the outer circuit of the temple and come up the gate path to pray at the lamp; men talk and
// sit at the tea shop; people walk home along the road and up the lanes; a woman crouches to
// light the lamp at her tulsi; two men talk at the mosque gate. Indoors (content/npc-homes.ts)
// women stand at their stoves and crouch at the door lamps, men sit in their front rooms, two sit
// at a dining table, a woman stands at Mary's candles and two men on the mosque mats.
//
// Each avatar has its own proportions, so each has its own set of poses. Walk clips have their
// root motion taken out and their own speed measured, so feet keep to the ground they cover.
// Where the walkers are is the Model's (townsfolk); this only draws them there.

import { gltf, instances, meshPool, poses, shading, type Frame } from '@typegpu/kit';
import type { TgpuRoot } from 'typegpu';
import * as d from 'typegpu/data';
import { reflectPerson } from './people-light.ts';
import { heightAt } from '../../world/terrain.ts';
import type { Plan, Who } from '../../content/npc-plans.ts';
import { gesture, routines } from '../../content/npc-routines.ts';
import { shutterDrop } from '../../content/shopfront.ts';
import { AVATARS, type ClipName } from '../../content/asset-files.ts';
import { bodyScale } from '../../content/outfits.ts';
import type { Model } from '../../sim/model.ts';
import { loadModel } from '../model-files.ts';

type V3 = [number, number, number];

type ModelData = Awaited<ReturnType<typeof gltf.load>>;

// ---- loading
const WALK_CLIPS = ['idle_neutral_01', 'walk_slow_01', 'walk_neutral_01'] as const;

const clipsFor = (plan: Plan): readonly ClipName[] =>
  plan.kind === 'walk' ? (plan.stopClip ? [...WALK_CLIPS, plan.stopClip] : WALK_CLIPS) :
    plan.clip === 'close_shutter' ? [plan.clip, 'idle_neutral_01'] : plan.swap ? [plan.clip, plan.swap] : [plan.clip];

type Animation = ReturnType<typeof inPlace>;

type PeopleFiles = { bodies: Map<Who, ModelData>; animations: Map<string, Animation> };

/** Takes the clip's travel out of its root, keeping the bob, and says how fast it went. */
function inPlace(clip: poses.ClipData) {
  let pace = 0;

  const channels = clip.channels.map((ch) => {
    if (ch.joint !== 'Bip01' || ch.path !== 'position') return ch;
    const v = Float32Array.from(ch.values);
    const n = v.length / 3;
    const dx = v[3 * (n - 1)]! - v[0]!;
    const dz = v[3 * (n - 1) + 2]! - v[2]!;
    const span = ch.times[n - 1]! - ch.times[0]! || 1;
    pace = Math.hypot(dx, dz) / span;

    for (let i = 0; i < n; i++) {
      const t = (ch.times[i]! - ch.times[0]!) / span;
      v[3 * i] = v[3 * i]! - v[0]! - dx * t;
      v[3 * i + 2] = v[3 * i + 2]! - v[2]! - dz * t;
    }

    return { ...ch, values: v };
  });

  return { clip: { ...clip, channels } satisfies poses.ClipData, pace };
}

/** Share the watcher's body and clips when the village joins a forest-first scene. */
export function peopleLoader(base = import.meta.env.BASE_URL) {
  const bodies = new Map<Who, Promise<ModelData>>();
  const animations = new Map<string, Promise<Animation>>();

  return async (plans: readonly Plan[]): Promise<PeopleFiles> => {
    const who = [...new Set(plans.map(p => p.who))];
    const needed = new Set<string>();

    for (const plan of plans) {
      for (const name of clipsFor(plan)) {
        const key = `${AVATARS[plan.who].sex}_${name}`;
        needed.add(key);

        if (!animations.has(key)) {
          animations.set(key, loadModel(`${base}people/clips/${key}.glb`).then(model => inPlace(poses.clip(model, name))));
        }
      }
    }

    for (const w of who) if (!bodies.has(w)) bodies.set(w, loadModel(`${base}people/${AVATARS[w].file}.glb`, { uvs1: true }));

    const [models, clips] = await Promise.all([
      Promise.all(who.map(async w => [w, await bodies.get(w)!] as const)),
      Promise.all([...needed].map(async key => [key, await animations.get(key)!] as const)),
    ]);

    return { bodies: new Map(models), animations: new Map(clips) };
  };
}

const Person = instances.define('Person', {
  host: { pose: d.u32 },
  pose: (row) => {
    'use gpu';

    return row.pose;
  },
});

const yawQ = (y: number): [number, number, number, number] => [0, Math.sin(y / 2), 0, Math.cos(y / 2)];

/** `slotOf` says which of the Model's walkers a walking plan is. */
export function createPeople(root: TgpuRoot, files: PeopleFiles, list: Plan[], model: Model, slotOf: (plan: Plan) => number, random: () => number) {
  /** Where you are, so people stop for you and step round you instead of through you. */
  const you: [number, number] = [1e9, 1e9];
  const used = [...new Set(list.map((p) => p.who))];
  const pool = meshPool.create(root, { ...meshPool.roomFor(used.map((w) => files.bodies.get(w)!)), anisotropy: 4 });

  type Group = {
    figures: poses.Poses<string>;
    set: ReturnType<typeof instances.create<typeof Person>>;
  };

  // Outfits made from one scan share its skeleton, and so one set of poses and one draw
  const groups = new Map<string, Group>();
  const bodies = new Map<Who, ReturnType<typeof pool.add>>();

  for (const w of used) bodies.set(w, pool.add(files.bodies.get(w)!));

  for (const base of new Set(used.map((w) => AVATARS[w].base))) {
    const mine = used.filter((w) => AVATARS[w].base === base);
    const sex = AVATARS[mine[0]!].sex;
    const model = files.bodies.get(mine[0]!)!;
    const members = list.filter((p) => AVATARS[p.who].base === base);
    const rows = members.reduce((n, p) => n + files.bodies.get(p.who)!.meshes.length, 0);
    // The clips carry their own rig's bone lengths and face; this body keeps its own, taking only
    // their turns (and the root's sway and bob)
    const clips: Record<string, poses.ClipData | poses.ClipData[]> = {};

    const fit = (name: ClipName): poses.ClipData => {
      const { clip } = files.animations.get(`${sex}_${name}`)!;

      // Absent translation channels use this body's joint rest positions.
      return { ...clip, channels: clip.channels.filter(ch => ch.path !== 'position' || ch.joint === 'Bip01') };
    };

    for (const plan of members) {
      if (plan.kind === 'walk') {
        clips.moving ??= WALK_CLIPS.map(fit);

        if (plan.stopClip) clips[plan.stopClip] ??= fit(plan.stopClip);
      }
      else for (const name of clipsFor(plan)) clips[name] ??= fit(name);
    }

    const figures = poses.create(root, model.skin!, clips, { capacity: members.length });
    const set = instances.create(root, pool, { kind: Person, capacity: rows, history: true });
    groups.set(base, { figures, set });
  }

  // Each walker's route measured, so a distance along it gives a place and heading
  const people = list.map((plan, i) => {
    const g = groups.get(AVATARS[plan.who].base)!;
    const body = bodies.get(plan.who)!;
    const sex = AVATARS[plan.who].sex;
    const phase = (i * 0.618) % 1;
    // Each person at their own height and build; the clips' strides shrink with them
    const scale = bodyScale(plan.who, sex);
    const tall = scale[1];

    if (plan.kind === 'stay') {
      const pose = g.figures.add(plan.clip === 'close_shutter' ? 'idle_neutral_01' : plan.clip, 0, { from: phase * 10 });
      const [x, z] = plan.at;
      // Seats are authored for the clips' ~0.48 m chair: a shorter sitter is raised part of the
      // way, so the seat sinks a little into the cloth and the feet hang a little above the floor
      const seated = plan.clip.startsWith('sit_') ? (1 - tall) * 0.3 : 0;
      const position: V3 = [x, heightAt(x, z) + (plan.lift ?? 0) + seated, z];
      const place = { position, rotation: yawQ(plan.yaw), scale };
      const id = g.set.add(body, { pose, ...place });

      return { plan, g, body, pose, id, tall, place, shown: true, slot: -1, slow: 0, walk: 0, next: 8 + phase * 10, usingPlanClip: true };
    }

    const slot = slotOf(plan);
    const pose = g.figures.add('moving', 0, { mix: 2, from: phase });
    const slow = (files.animations.get(`${sex}_walk_slow_01`)!.pace || 0.8) * tall;
    const walk = (files.animations.get(`${sex}_walk_neutral_01`)!.pace || 1.1) * tall;
    const hidden: V3 = [0, -50, 0];
    const id = g.set.add(body, { pose, position: [0, -50, 0], scale });

    return { plan, g, body, pose, id, tall, place: { position: hidden, rotation: yawQ(0), scale }, shown: true, slow, walk, slot, next: 0, usingPlanClip: false };
  });

  /** The man walking the dark lane with a torch: where his torch is and which way it points. */
  const torchBearer = people.find((p) => p.plan.who === 'lane_m01');

  type Torch = { on: boolean; position: V3; aim: V3 };

  const torch: Torch = { on: false, position: [0, -50, 0], aim: [0, -0.5, 1] };
  /** The forest guard: where his lantern swings, and where he is and which way he faces. */
  const guardOf = people.find((p) => p.plan.kind === 'walk' && p.plan.watcher);

  type Guard = { lantern: V3; yaw: number; stopped: boolean };

  const guard: Guard = { lantern: [0, -50, 0], yaw: 0, stopped: false };

  const folk = model.townsfolk;

  let closingAt: number | undefined;
  let drop = 0;

  // Only people near you are posed and drawn: every pose's joints are worked out each frame
  // whether it shows or not, so the far ones are taken out and put back as you come near.
  // Indoors they are only seen through a door or window, so they go sooner.
  const reach = (p: (typeof people)[number]) => (p.plan.kind === 'stay' && (p.plan.indoors || p.plan.clip.startsWith('sit_')) ? 32 : p.plan.kind === 'walk' ? 95 : 70);
  let sinceCull = 1e9;

  const cull = (time: number) => {
    for (const p of people) {
      const at = p.slot >= 0 ? folk.bodies[p.slot]?.feet ?? [0, -50, 0] : [p.plan.kind === 'stay' ? p.plan.at[0] : 0, 0, p.plan.kind === 'stay' ? p.plan.at[1] : 0];
      const far = Math.hypot(you[0] - at[0]!, you[1] - at[2]!);
      const r = reach(p);
      const { figures, set } = p.g;

      if (p.shown && far > r + 10) {
        set.remove(p.id);
        figures.remove(p.pose);
        p.shown = false;
      }
      else if (!p.shown && far < r) {
        const clip = p.plan.kind === 'walk' ? (p.usingPlanClip && p.plan.stopClip ? p.plan.stopClip : 'moving')
          : p.usingPlanClip ? (p.plan.clip === 'close_shutter' && closingAt === undefined ? 'idle_neutral_01' : p.plan.clip) : (p.plan.kind === 'stay' && p.plan.swap ? p.plan.swap : 'idle_neutral_01');

        p.pose = figures.add(clip, time, p.plan.kind === 'walk' ? { mix: 1 } : {});
        p.id = set.add(p.body, { pose: p.pose, ...p.place });
        p.shown = true;
      }
    }
  };

  const step = (time: number, dt: number) => {
    walkAll(time, dt);

    // After everyone has moved, so walkers are judged where they now are
    if ((sinceCull += dt) > 0.5) {
      sinceCull = 0;
      cull(time);
    }
  };

  const walkAll = (time: number, dt: number) => {
    const routine = routines[model.timeOfDay];
    people.forEach((p) => {
      const { figures, set } = p.g;

      if (p.plan.kind === 'stay') {
        if (p.plan.clip === 'close_shutter') {
          if (!routine.closing) {
            if (closingAt !== undefined) {
              closingAt = undefined;
              drop = 0;
              p.usingPlanClip = true;

              if (p.shown) figures.play(p.pose, 'idle_neutral_01', time, { fade: 0.5 });
            }

            return;
          }

          if (closingAt === undefined && Math.hypot(you[0] - p.plan.at[0], you[1] - p.plan.at[1]) < 12) {
            closingAt = time;

            if (p.shown) figures.play(p.pose, p.plan.clip, time, { fade: 0.4, loop: false });
          }

          if (closingAt !== undefined) {
            drop = shutterDrop(time - closingAt);

            if (p.usingPlanClip && time - closingAt > 6) {
              p.usingPlanClip = false;

              if (p.shown) figures.play(p.pose, 'idle_neutral_01', time, { fade: 0.5 });
            }
          }
        }

        // Talkers take turns: one speaks, the other listens, now and then they swap
        const swap = p.plan.swap;

        if (!swap) return;
        const scheduled = gesture(model.timeOfDay, time, p.plan.clip, swap);

        if (scheduled) {
          const primary = scheduled === p.plan.clip;

          if (p.shown && primary !== p.usingPlanClip) figures.play(p.pose, scheduled, time, { fade: 0.8 });
          p.usingPlanClip = primary;
        } else if ((p.next -= dt) < 0) {
          p.usingPlanClip = !p.usingPlanClip;

          if (p.shown) figures.play(p.pose, p.usingPlanClip ? p.plan.clip : swap, time, { fade: 0.8 });
          p.next = 7 + random() * 9;
        }

        return;
      }

      const plan = p.plan;
      const body = folk.bodies[p.slot];

      if (!body) return;

      if (folk.gone[p.slot]) {
        // His beat is finished
        p.place.position = [0, -50, 0];

        if (p.shown) set.write(p.id, { position: [0, -50, 0] });
        guard.lantern = [0, -50, 0];

        return;
      }

      const x = body.feet[0]!, floor = body.feet[1]!, z = body.feet[2]!;
      const yaw = folk.yaw[p.slot]!;
      const speed = folk.speed[p.slot]!;
      p.place.position = [x, floor + (plan.lift ?? 0), z];
      p.place.rotation = yawQ(yaw);

      if (p.shown) set.write(p.id, { position: p.place.position, rotation: p.place.rotation });

      if (p === guardOf) {
        // In his left hand, at the knee, swinging with his stride
        const fx = Math.sin(yaw);
        const fz = Math.cos(yaw);
        const swing = Math.sin(time * 3.4) * 0.06 * Math.min(1, speed);
        guard.lantern = [x + fz * 0.3 + fx * (0.12 + swing), floor + 0.62 * p.tall, z - fx * 0.3 + fz * (0.12 + swing)];
        guard.yaw = yaw;
        guard.stopped = folk.wait[p.slot]! > 0 || speed < 0.2;
      }

      if (p === torchBearer) {
        // Held at the hip on his right, swinging a little with his stride, aimed at the path ahead
        const fx = Math.sin(yaw);
        const fz = Math.cos(yaw);
        const sway = Math.sin(time * 5.2) * 0.06 * Math.min(1, speed);
        torch.on = model.timeOfDay === 'Dusk' || model.timeOfDay === 'Night';
        torch.position = [x + fx * 0.3 - fz * 0.22, floor + 0.95 * p.tall, z + fz * 0.3 + fx * 0.22];
        torch.aim = [fx + -fz * sway, -0.2, fz + fx * sway];
      }

      // The line: 0 standing, 1 the slow walk, 2 the walk, each at the pace it was made for
      const { slow, walk } = p;
      const mix = speed <= slow ? speed / slow : 1 + Math.min(1, (speed - slow) / Math.max(0.05, walk - slow));

      if (plan.stopClip) {
        const working = (plan.stopClip !== 'sweep' || routine.sweeping) && folk.wait[p.slot]! > 0 && speed < 0.15;

        if (working !== p.usingPlanClip) {
          p.usingPlanClip = working;

          if (p.shown) figures.play(p.pose, working ? plan.stopClip : 'moving', time, { fade: 0.35, mix });
        }

        if (working) return;
      }

      if (p.shown) figures.mix(p.pose, mix, time);
    });
  };

  const all = [...groups.values()];

  return {
    /** Where you are (x, z), once a frame before step. */
    setPlayer(x: number, z: number) {
      you[0] = x;
      you[1] = z;
    },
    get shutterDrop() { return drop; },
    torch,
    guard,
    step,
    renderers: all.map((g) => g.set.renderer().pipe(g.figures.inject()).pipe(cfg => cfg.with(shading.reflect, reflectPerson))),
    flush: (frame: Frame) => {
      for (const g of all) g.set.flush(frame);
    },
    animate: (pass: Parameters<poses.Poses<string>['animate']>[0], time: number) => {
      for (const g of all) g.figures.animate(pass, time);
    },
    initAsync: () => Promise.all(all.map((g) => g.figures.initAsync())),
    ready: Promise.all([...bodies.values()].map((b) => b.ready)),
    destroy() {
      for (const g of all) {
        g.figures.destroy();
        g.set.destroy();
      }

      pool.destroy();
    },
  };
}
