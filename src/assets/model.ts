// An independent studio for the game's glTF and procedural geometry.
import {
  cameras,
  finish,
  instances,
  lighting,
  meshPool,
  passes,
  pipelines,
  poses,
  shading,
  targets,
  tone,
  type Frame,
  type Surface,
} from '@typegpu/kit';
import { reflectPerson } from '../render/actors/people-light.ts';
import type { InspectionFrame } from '../content/asset-files.ts';
import type { Specimen } from '../world/vegetation/specimens.ts';
import * as web from '@typegpu/kit/web';
import { d, type TgpuRoot } from 'typegpu';
import { loadModel } from '../render/model-files.ts';

export type DrawView = (angle: number, detail: boolean, night: boolean, seconds?: number) => void;

interface Options {
  framing?: InspectionFrame;
  closeup?: InspectionFrame;
  turntable?: (draw: DrawView) => void;
  night?: boolean;
  clipUrl?: string;
  clipName?: string;
  specimen?: ReturnType<Specimen['build']>;
}

export async function inspectModel(
  canvas: HTMLCanvasElement,
  url: string,
  report: (text: string) => void,
  options: Options = {},
) {
  const person = /(?:^|\/)people\/[^/]+\.glb$/.test(url);
  const file = options.specimen ? null : await loadModel(url, { uvs1: person });
  const model = options.specimen ?? file!;
  const clipFile = options.clipUrl ? await loadModel(options.clipUrl) : file;
  const sourceClip = options.clipName && clipFile ? poses.clip(clipFile, options.clipName) : clipFile?.clips[0];
  // External people clips share joint names but carry their source body's bone lengths.
  const rest = new Map(file?.skin?.joints.map((joint) => [joint.name, joint.position]) ?? []);

  const clip =
    sourceClip && options.clipUrl
      ? {
          ...sourceClip,
          channels: sourceClip.channels.map((channel) => {
            const own = rest.get(channel.joint);

            if (channel.path !== 'position' || channel.joint === 'Bip01' || !own) return channel;
            const values = new Float32Array(channel.values.length);

            for (let i = 0; i < values.length; i += 3) values.set(own, i);

            return { ...channel, values };
          }),
        }
      : sourceClip;

  const vertices = model.meshes.reduce((n, m) => n + m.positions.length / 3, 0);
  const triangles = model.meshes.reduce((n, m) => n + m.indices.length / 3, 0);
  report(
    `${model.meshes.length} meshes · ${vertices.toLocaleString()} vertices · ${triangles.toLocaleString()} triangles · ${model.images.length} images · ${file?.skin?.joints.length ?? 0} joints · ${clipFile?.clips.length ?? 0} clips${clip ? ` · ${clip.name}` : ''}`,
  );

  if (!vertices) {
    if (options.turntable) throw new Error(`No visible mesh in ${url}`);
    report('No visible mesh in this file. Select a body and an animation clip to preview it.');

    return () => {};
  }

  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];

  for (const mesh of model.meshes)
    for (let i = 0; i < mesh.positions.length; i += 3)
      for (let k = 0; k < 3; k++) {
        const v = mesh.positions[i + k]!;
        min[k] = Math.min(min[k]!, v);
        max[k] = Math.max(max[k]!, v);
      }

  const midpoint = (axis: number) => (min[axis] + max[axis]) / 2;
  const center: [number, number, number] = [midpoint(0), midpoint(1), midpoint(2)];
  const size = options.framing?.span ?? Math.max(...max.map((v, i) => v - min[i]!), 0.01);

  let radius = 0;
  const detailHeight = options.clipUrl ? size * 0.34 : Math.min(size, max[1] - min[1]) * 0.24;
  const detailDistance = size * (options.clipUrl ? 0.55 : 0.76);

  if (options.turntable) {
    for (const mesh of model.meshes)
      for (let i = 0; i < mesh.positions.length; i += 3)
        radius = Math.max(radius, Math.hypot(mesh.positions[i] - center[0], mesh.positions[i + 1] - center[1], mesh.positions[i + 2] - center[2]));
  }

  const create = async (root: TgpuRoot, surface: Surface) => {
    const screen = targets.create(root, surface, {
      hdr: { format: 'rgba16float', sampled: true },
      depth: { format: 'depth24plus', sampled: true },
    });

    const view = cameras.orbit(root, {
      size: surface,
      target: options.framing?.target ?? center,
      distance: size * 2,
      near: size / 1000,
      far: size * 100,
      distanceRange: [size * 0.2, size * 12],
      yaw: 0.7,
      pitch: 0.35,
    });

    const settings = (night: boolean) => night
      ? {
          sunDirection: d.vec3f(-1, 1.4, 0.8),
          sunColor: d.vec3f(0.48, 0.58, 1),
          sunIntensity: 0.45,
          skyTop: d.vec3f(0.08, 0.11, 0.2),
          skyBottom: d.vec3f(0.025, 0.03, 0.05),
          skyIntensity: 0.85,
        }
      : {
          sunDirection: d.vec3f(-1, 1.4, 0.8),
          sunColor: d.vec3f(1, 0.96, 0.9),
          sunIntensity: 3,
          skyTop: d.vec3f(0.6, 0.7, 0.85),
          skyBottom: d.vec3f(0.25, 0.23, 0.22),
          skyIntensity: 1,
        };

    const light = lighting.create(root, { settings: settings(!!options.night) });

    const scene = passes
      .create(root, screen, { hdr: passes.color, depth: passes.depth }, { clear: [0.035, 0.04, 0.05, 1] })
      .pipe(view.inject())
      .beneath(light.inject());

    const pool = meshPool.create(root, { ...meshPool.roomFor([model]), extra: { color: d.vec4f } });

    const meshes = model.meshes.map((mesh, i) => {
      const color = options.specimen?.meshes[i].extra?.col ?? file?.meshes[i].extra?.color;

      return { ...mesh, extra: { color: color ?? new Float32Array(mesh.positions.length / 3 * 4).fill(1) } };
    });

    const object = pool.add({ ...model, meshes });

    const paint = {
      carry: (index: number) => {
        'use gpu';

        return pool.extra.color(index);
      },
      material: (pixel: { carried: d.v4f }, base: shading.Material) => {
        'use gpu';
        const painted = shading.Material(base);
        painted.color = base.color * pixel.carried.rgb;

        return painted;
      },
    };

    const figure = instances.define('WorkbenchFigure', {
      ...paint,
      host: { pose: d.u32 },
      pose: row => {
        'use gpu';

        return row.pose;
      },
    });

    const solid = instances.define('WorkbenchSolid', paint);
    const figures = file?.skin && clip ? poses.create(root, file.skin, { clip }, { capacity: 1 }) : null;

    const posed = figures && instances.create(root, pool, { kind: figure, capacity: model.meshes.length });
    const things = posed ?? instances.create(root, pool, { kind: solid, capacity: model.meshes.length });

    // Rocketbox bind vertices are Z-up. Its animation clip places the body upright in Y-up space.
    if (options.clipUrl && options.turntable) {
      center[0] = 0;
      center[1] = size / 2;
      center[2] = 0;
      radius = size * 0.54;
    }

    const target = options.framing?.target ?? center;
    const distance = options.framing ? size * 1.5 : radius / Math.sin(view.goal.fov / 2) * 1.06;

    const closeupTarget = options.closeup?.target ?? [target[0], target[1] + detailHeight, target[2]] satisfies [number, number, number];
    const closeupDistance = options.closeup ? options.closeup.span * 1.3 : detailDistance;

    if (figures && posed) posed.add(object, { pose: figures.add('clip', 0) });
    else things.add(object, {});
    const renderer = figures ? things.renderer().pipe(figures.inject()) : things.renderer();
    const drawn = [scene.add(person ? renderer.pipe(cfg => cfg.with(shading.reflect, reflectPerson)) : renderer)];
    const final = finish.create(root, { format: surface.format, source: () => screen.textures.hdr, tone: tone.aces });
    await Promise.all([object.ready, figures?.initAsync(), pipelines.compile([scene, final])]);
    let time = 0;

    return {
      view,
      setView(angle: number, detail: boolean, night: boolean, seconds = 0) {
        time = seconds;
        light.settings.patch(settings(night));
        view.goal.yaw = angle * Math.PI / 180;
        view.goal.pitch = detail ? 0.14 : 0.19;
        view.goal.distance = detail ? closeupDistance : distance;
        view.goal.target = detail ? closeupTarget : target;
        view.jump();
      },
      frame(frame: Frame) {
        screen.fit();
        view.update(frame.dt);
        things.flush();

        if (figures) {
          if (!options.turntable) time += frame.dt;
          const pass = frame.encoder.beginComputePass();
          figures.animate(pass, time);
          pass.end();
        }

        scene.record(frame, drawn);
        final.record(frame, surface.view(frame));
      },
      destroy() {
        figures?.destroy();
        things.destroy();
        pool.destroy();
        light.destroy();
        screen.destroy();
      },
    };
  };

  const firstFrame = Promise.withResolvers<void>();

  const host = web.host(create, {
    canvas,
    schedule: options.turntable ? false : undefined,
    attach: ({ scene, loop }) => {
      if (!options.turntable) return web.orbitControls(scene.view, canvas);
      options.turntable((angle, detail, night, seconds) => {
        scene.setView(angle, detail, night, seconds);
        loop.run(0);
      });
      firstFrame.resolve();
    },
    onFrame: () => { if (!options.turntable) firstFrame.resolve(); },
    onError: (error) => {
      report(`Preview error: ${String(error)}`);
      firstFrame.reject(error);
    },
  });

  try {
    await firstFrame.promise;
  } catch (error) {
    host.destroy();
    throw error;
  }

  return () => host.destroy();
}
