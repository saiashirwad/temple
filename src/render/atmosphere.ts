// The wet night air of Kerala, lit: each lamp near the eye wrapped in its own soft halo of
// moisture, worked out exactly for a light in uniform air and cut off by whatever stands between,
// and the moon's light falling in faint shafts through the palms, marched through its shadow.
// Drawn additively into the scene's picture before TAA, which smooths the march's dither.

import { cameras, shading, passes, pipelines, type Frame, type targets } from '@typegpu/kit';
import { memo } from '@typegpu/kit/memo';
import { d, std, tgpu, type TgpuRoot } from 'typegpu';
import { nightAir, torchBeam } from '../content/night.ts';
import { humidity } from './humidity.ts';
import { Q } from './quality.ts';

/** Maximum lamp halos at the current quality tier. */
export const HALOS = Q.halos;

export function createAtmosphere(
  root: TgpuRoot,
  scatter: passes.Description<{ readonly hdr: typeof passes.color }>,
  depthOf: () => targets.Depth,
) {
  const STEPS = Q.steps;

  const torchColor = d.vec3f(...torchBeam.color);
  const outer = Math.cos(torchBeam.outer);

  const Air = d.struct({
    /** Lamps: position and range, and colour times intensity. */
    at: d.arrayOf(d.vec4f, HALOS),
    glow: d.arrayOf(d.vec4f, HALOS),
    count: d.u32,
    seconds: d.f32,
    /** How thick the air is with lamplight, and with moonlight. */
    lampDensity: d.f32,
    moonDensity: d.f32,
    moon: d.vec3f,
    torchAt: d.vec4f,
    torchAim: d.vec3f,
  });

  const layout = tgpu.bindGroupLayout({
    depth: { texture: d.textureDepth2d() },
    air: { uniform: Air },
  });

  const air = root.createUniform(Air);

  const values = {
    at: Array.from({ length: HALOS }, () => d.vec4f()),
    glow: Array.from({ length: HALOS }, () => d.vec4f()),
    count: 0,
    seconds: 0,
    lampDensity: nightAir.lampDensity,
    moonDensity: nightAir.moonDensity,
    moon: d.vec3f(...nightAir.shaftColor),
    torchAt: d.vec4f(),
    torchAim: d.vec3f(),
  };

  const Seen = d.struct({ color: d.vec4f });

  const scatterAt = ({ uv, position }: d.Infer<typeof passes.ScreenVertex>) => {
    'use gpu';
    const a = layout.$.air;
    const pixel = d.vec2i(position.xy);
    const z = std.textureLoad(layout.$.depth, pixel, 0);
    const camera = cameras.current.$;
    const ray = cameras.rayOf(camera, uv * d.vec2f(2, -2) + d.vec2f(-1, 1));
    const far = cameras.distanceOf(camera, z) / std.max(0.1, std.dot(ray.direction, cameras.forwardOf(camera)));
    // Each lamp's halo: the in-scattered light of a point source along the ray, in closed form
    let lit = d.vec3f(0);

    for (let i = d.u32(0); i < a.count; i++) {
      const L = a.at[i];
      const toL = L.xyz - ray.origin;
      const tc = std.dot(toL, ray.direction);
      const h2 = std.max(std.dot(toL, toL) - tc * tc, 0.0025);
      const h = std.sqrt(h2);
      const extent = std.sqrt(std.max(L.w * L.w - h2, 0));
      const T = std.min(far, tc + extent);
      const start = std.max(0, tc - extent);
      const span = (std.atan((T - tc) / h) - std.atan((start - tc) / h)) / h;
      // Halos fade out with the lamp's own reach, so a far lamp doesn't fill the sky
      const reach = 1 - std.smoothstep(L.w * 0.1, L.w * 0.55, h);
      lit += a.glow[i].xyz * std.max(span, 0) * reach;
    }

    lit = lit * a.lampDensity;

    // Moonlight shafts: march the moon's shadow, a little denser near the ground
    const dist = std.min(far, 40);
    // Keep a ray's strata stable while the camera is still. Each sample
    // represents its full interval, regardless of where it falls inside it.
    const n = std.fract(52.98292 * std.fract(0.06711 * position.x + 0.00584 * position.y));
    let beam = d.f32(0);
    let torch = d.f32(0);

    for (let s = d.u32(0); s < STEPS; s++) {
      // Steps packed closer near the eye, where a shaft between two trunks is widest on screen
      const u = (d.f32(s) + n) / d.f32(STEPS);
      const t = dist * u * u;
      const stride = dist * (2 * d.f32(s) + 1) / (STEPS * STEPS);
      const w = ray.origin + ray.direction * t;
      // Height falloff leaves a little high haze. Scattered light is attenuated on its way back.
      const thick = humidity(w.x, w.z, a.seconds) * (0.09 + 0.91 * std.exp(-std.max(w.y, 0) * shading.settings().fogFalloff)) * std.exp(-t * shading.settings().fogDensity);

      if (a.torchAt.w > 0.01 && t < torchBeam.range) {
        const delta = w - a.torchAt.xyz;
        const d2 = std.dot(delta, delta);
        const cone = std.smoothstep(outer, 1, std.dot(delta, a.torchAim) * std.inverseSqrt(std.max(d2, 0.001)));
        torch += thick * stride * cone * cone / (d2 + torchBeam.nearRadius * torchBeam.nearRadius);
      }

      beam += shading.sunShare(shading.pointAt(w, d.vec3f(0, 1, 0))) * thick * stride;
    }

    // Mostly forward scattering, as in real mist: faint looking away, bright toward the moon
    const toward = std.saturate(std.dot(ray.direction, shading.towardsSun()));
    const facing = std.pow(toward, 8) * 4 + std.pow(toward, 2) * 0.8;
    lit += torchColor * (a.torchAt.w * torchBeam.scatter * torch);
    lit += a.moon * (beam * a.moonDensity * (0.25 + facing));

    return Seen({ color: d.vec4f(std.min(lit, d.vec3f(8)), 0) });
  };

  const group = memo((depth: targets.Depth) => root.createBindGroup(layout, { depth, air }));

  const drawing = scatter.add({
    ...passes.fullScreen,
    label: 'moon and local light scatter',
    pixelOf: scatterAt,
    color: passes.shaded,
    blend: pipelines.blend.add,
    draw(pass) {
      pass.setBindGroup(group(depthOf()));
      pass.draw(3);
    },
  });

  return {
    values,
    initAsync: () => scatter.initAsync(),
    record(frame: Frame, seconds: number) {
      values.seconds = seconds;
      air.write(values);
      scatter.record(frame, drawing, { clear: false });
    },
    destroy() {
      scatter.destroy();
      air.buffer.destroy();
    },
  };
}
