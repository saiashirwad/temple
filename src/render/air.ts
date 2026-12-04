// Life in the night air: fireflies blinking low among the trees and over the pond, more of them
// (minnaminungu) drifting just above the paddy's water and along the forest brooks, moths
// circling the sodium lamps, and now and then a pressure cooker's whistle of steam out of a
// kitchen window.

import { cameras, Particle, particles, shading, type CameraBase } from '@typegpu/kit';
import { d, std, type TgpuRoot } from 'typegpu';
import { GROUND, POND, ROAD } from '../content/world.ts';
import { nightAir } from '../content/night.ts';
import { mistBeds } from '../content/mist.ts';
import { FIREFLY_BEDS } from '../content/paddy.ts';
import { SEASON } from '../content/interiors.ts';
import { perlin2d } from '@typegpu/noise';
import { Q } from './quality.ts';
import { OUTHOUSE_SMOKE } from '../world/trail/bungalow.ts';

/** A particle pool's size and a stream's rate at this quality tier. */
const cap = (n: number) => Math.max(16, Math.round(n * Q.air));
const rate = (n: number) => n * Q.air;

/**
 * Smoke from the oil wicks: thin wisps that climb, curl and spread as they cool, warm where the
 * flames light them from below, fading to a cool grey haze up in the moonlight.
 */
const curl = (p: Particle, dt: number) => {
  'use gpu';
  let next = Particle(p);
  const t = p.age * 1.3 + p.seed * 20;
  const k = std.saturate(p.age / std.max(p.life, 0.001));
  const side = d.vec3f(std.sin(t * 1.7 + p.position.y * 3.0), 0, std.cos(t * 1.3 + p.position.y * 2.5)) * (0.12 + k * 0.25);
  next.velocity = d.vec3f(side.x + 0.05, std.mix(0.55, 0.2, k), side.z);
  next.size = std.min(p.size + dt * 0.1, 0.45);

  return next;
};

const wisp = (p: Particle, local: d.v2f) => {
  'use gpu';
  const k = std.saturate(p.age / std.max(p.life, 0.001));
  // A narrow streak, taller than wide while young, broadening into a soft puff as it rises
  const thin = std.mix(5.0, 1.3, std.saturate(k * 1.6));
  const r2 = local.x * local.x * thin + local.y * local.y;
  const soft = std.saturate(1 - r2) * std.saturate(1 - r2);
  const a = soft * 0.11 * std.smoothstep(0, 0.08, k) * (1 - std.smoothstep(0.35, 1, k));
  const warm = std.mix(d.vec3f(0.55, 0.3, 0.1), d.vec3f(0.03, 0.035, 0.05), std.saturate(k * 2.5));

  return d.vec4f(warm * a, a);
};

/** Wood smoke from a kitchen chimney: slow to rise, leaning with the night air, spreading wide. */
const drift = (p: Particle, dt: number) => {
  'use gpu';
  let next = Particle(p);
  const k = std.saturate(p.age / std.max(p.life, 0.001));
  const t = p.age * 0.4 + p.seed * 20;
  const side = d.vec3f(std.sin(t + p.position.y * 0.7), 0, std.cos(t * 0.8 + p.position.y * 0.6)) * (0.08 + k * 0.2);
  next.velocity = d.vec3f(side.x + 0.18 * k, std.mix(0.45, 0.12, k), side.z + 0.06 * k);
  next.size = p.size + dt * 0.28;

  return next;
};

const plume = (p: Particle, local: d.v2f) => {
  'use gpu';
  const k = std.saturate(p.age / std.max(p.life, 0.001));
  const r2 = std.dot(local, local);
  const soft = std.saturate(1 - r2) * std.saturate(1 - r2);
  const a = soft * 0.2 * std.smoothstep(0, 0.06, k) * (1 - std.smoothstep(0.45, 1, k));
  // Grey-blue in the moonlight, a faint warmth from the fire where it leaves the chimney
  const tone = std.mix(d.vec3f(0.2, 0.12, 0.07), d.vec3f(0.09, 0.1, 0.13), std.saturate(k * 4));

  return d.vec4f(tone * a, a);
};

/**
 * A pressure cooker's whistle: a jet of steam out of the kitchen window that sheds its speed in
 * a metre, curls, and rises and spreads as it cools, gone in three seconds.
 */
const hiss = (p: Particle, dt: number) => {
  'use gpu';
  let next = Particle(p);
  const k = std.saturate(p.age / std.max(p.life, 0.001));
  const t = p.age * 1.4 + p.seed * 20;
  const side = d.vec3f(std.sin(t * 2.3 + p.position.y * 4.0), 0, std.cos(t * 1.9 + p.position.x * 4.0)) * (0.08 + k * 0.2);
  const drag = std.saturate(1 - dt * 2.2);
  next.velocity = d.vec3f(p.velocity.x * drag + side.x * dt * 3, p.velocity.y + dt * (0.5 - p.velocity.y) * 1.6, p.velocity.z * drag + side.z * dt * 3);
  next.size = std.min(p.size + dt * 0.4, 0.9);

  return next;
};

/** Steam is white water: seen only by the light that falls on it, the kitchen's bulb behind it. */
const steamShade = (p: Particle, local: d.v2f) => {
  'use gpu';
  const k = std.saturate(p.age / std.max(p.life, 0.001));
  const r2 = std.dot(local, local);
  const soft = std.saturate(1 - r2) * std.saturate(1 - r2);
  const a = soft * 0.22 * std.smoothstep(0, 0.04, k) * (1 - std.smoothstep(0.25, 1, k));
  const light = shading.incoming(p.position);

  return d.vec4f((light * 0.55 + d.vec3f(0.01, 0.012, 0.016)) * a, a);
};

const sheetSway = d.vec3f(...nightAir.sheetSway);

/** Bounded wind displacement keeps each bank over its original patch of water or trail. */
const sheet = (p: Particle, corner: d.v2f) => {
  'use gpu';
  const phase = p.age * 0.045 + p.seed * 40;
  const drift = d.vec3f(std.sin(phase), std.sin(phase * 1.7), std.cos(phase)) * sheetSway;
  const across = cameras.current.$.right * corner.x;
  const rise = cameras.current.$.up * (corner.y * nightAir.sheetAspect);

  return p.position + drift + (across + rise) * p.size * 0.5;
};

const moisture = (p: Particle, local: d.v2f) => {
  'use gpu';
  const edge = std.saturate(1 - std.dot(local, local));
  const billow = perlin2d.sample(local * d.vec2f(2.1, 1.2) + d.vec2f(p.seed * 26, p.age * 0.027));
  const alpha = edge * edge * std.smoothstep(-0.48, 0.5, billow) * nightAir.sheetOpacity;
  const light = shading.incoming(p.position);

  return d.vec4f(light * (alpha * nightAir.sheetAlbedo), alpha);
};

const FIREFLY = d.vec3f(2.2, 3.2, 0.6);
const MOTH = d.vec3f(1.4, 0.8, 0.35);

const wander = (p: Particle, dt: number) => {
  'use gpu';
  let next = Particle(p);
  const t = p.age * 0.7 + p.seed * 50;
  const push = d.vec3f(std.sin(t * 1.3), std.sin(t * 0.9 + 2) * 0.4, std.cos(t * 1.1)) * 0.5;
  next.velocity = p.velocity * (1 - dt * 0.8) + push * dt;

  return next;
};

const blink = (p: Particle, local: d.v2f) => {
  'use gpu';
  const r = std.length(local);
  const core = std.exp(-r * r * 9);
  // Each one flashes on its own slow rhythm, fading in and out of its life
  const pulse = std.pow(std.saturate(std.sin(p.age * (1.5 + p.seed * 1.5) + p.seed * 40)), 3.0);
  const life = std.smoothstep(0, 0.1, p.age / p.life) * (1 - std.smoothstep(0.85, 1, p.age / p.life));

  return d.vec4f(FIREFLY * (core * pulse * life), 0);
};

/** The paddy's fireflies: a slow, low drift, rising and settling a little, never far from the water. */
const hover = (p: Particle, dt: number) => {
  'use gpu';
  let next = Particle(p);
  const t = p.age * 0.35 + p.seed * 50;
  const push = d.vec3f(std.sin(t * 1.3), std.sin(t * 0.7 + 2) * 0.25, std.cos(t * 1.1)) * 0.35;
  next.velocity = p.velocity * (1 - dt * 1.2) + push * dt;

  return next;
};

// Warm yellow-green, the ~560 nm of Luciola's lantern
const LANTERN = d.vec3f(1.9, 3.0, 0.45);

/**
 * Each paddy firefly flashes on its own slow rhythm: a third of a second on, two to four seconds
 * dark, as Kerala's Luciola do on a still night; never all at once.
 */
const flash = (p: Particle, local: d.v2f) => {
  'use gpu';
  const r = std.length(local);
  const core = std.exp(-r * r * 10);
  const period = 2.2 + p.seed * 1.8;
  const phase = std.fract(p.age / period + p.seed * 13);
  const on = std.exp(-((phase - 0.5) * (phase - 0.5)) * 280) + std.exp(-((phase - 0.5) * (phase - 0.5)) * 30) * 0.12;
  const life = std.smoothstep(0, 0.08, p.age / p.life) * (1 - std.smoothstep(0.9, 1, p.age / p.life));

  return d.vec4f(LANTERN * (core * on * life), 0);
};

const circle = (p: Particle, dt: number) => {
  'use gpu';
  let next = Particle(p);
  // Orbit the lamp the moth was born under, wobbling, pulled back in when it strays
  const t = p.age * (3 + p.seed * 4) + p.seed * 30;
  const swirl = d.vec3f(std.cos(t), std.sin(t * 1.7) * 0.6, std.sin(t)) * 2.5;
  next.velocity = p.velocity * (1 - dt * 3) + swirl * dt * 3;

  return next;
};

const flutter = (p: Particle, local: d.v2f) => {
  'use gpu';
  const r = std.length(local);
  const dot = std.saturate(1 - r) * std.saturate(1 - r);
  const life = 1 - std.smoothstep(0.8, 1, p.age / p.life);

  return d.vec4f(MOTH * dot * life * (0.6 + 0.4 * std.sin(p.age * 40 + p.seed * 9)), 0);
};

/** A kitchen window the cooker's steam leaves by: just outside it, and its outward way in x, z. */
export interface SteamVent {
  at: [number, number, number];
  out: [number, number];
}

export function createAir(root: TgpuRoot, view: CameraBase, step: number, lampHeads: [number, number, number][], wicks: [number, number, number][] = [], chimneys: [number, number, number][] = [], vents: SteamVent[] = []) {
  const smoke = particles.create(root, view, { capacity: cap(1200), step, update: curl, shade: wisp, blend: 'over', label: 'smoke', settings: { gravity: [0, 0, 0], drag: 0 } });

  for (const at of wicks) smoke.stream(rate(7), { position: [at[0], at[1] + 0.14, at[2]], area: [0.02, 0.02, 0.02], velocity: [0, 0.5, 0], scatter: 0.05, size: 0.06, life: 2.6, variance: 0.3 });
  // The town's kitchens, and the cook's outhouse at the forest bungalow, its fire banked for the night
  const flues = [...chimneys, OUTHOUSE_SMOKE];
  const kitchen = particles.create(root, view, { capacity: cap(Math.max(16, flues.length * 40)), step, update: drift, shade: plume, blend: 'over', label: 'kitchen smoke', settings: { gravity: [0, 0, 0], drag: 0 } });

  for (const at of flues) kitchen.stream(rate(5), { position: [at[0], at[1] + 0.05, at[2]], area: [0.08, 0.02, 0.08], velocity: [0, 0.45, 0], scatter: 0.08, size: 0.35, life: 10, variance: 0.3 });
  // Each cooker whistles on its own clock, a few tens of seconds apart (SEASON.steam), the rest
  // of the time its stream is shut; the clock is the steps the World has taken, not chance
  const S = SEASON.steam;
  const cooker = particles.create(root, view, { capacity: cap(Math.max(16, vents.length * 90)), step, update: hiss, shade: steamShade, blend: 'over', label: 'cooker steam', settings: { gravity: [0, 0, 0], drag: 0 } });

  const whistles = vents.map((v, i) => ({
    stream: cooker.stream(0, { position: v.at, area: [0.12, 0.08, 0.12], velocity: [v.out[0] * 1.4, 0.3, v.out[1] * 1.4], scatter: 0.3, size: 0.1, life: 3.2, variance: 0.3 }),
    every: S.every[0] + ((i * 0.618034) % 1) * (S.every[1] - S.every[0]),
    phase: (i * 0.414214) % 1,
  }));

  let steps = 0;
  const beds = mistBeds();
  const count = (n: number) => Math.round(n * Q.air);

  const mist = particles.create(root, view, {
    capacity: beds.reduce((sum, bed) => sum + count(bed.count), 0), bursts: beds.length, step,
    place: sheet, shade: moisture, blend: 'over', label: 'night mist', settings: { gravity: [0, 0, 0], drag: 0 },
  });

  for (const bed of beds)
    mist.burst({ ...bed, count: count(bed.count), velocity: [0, 0, 0], scatter: 0, life: 1e9, variance: 0.35 });

  const flies = particles.create(root, view, { capacity: cap(600), step, update: wander, shade: blink, label: 'fireflies', settings: { gravity: [0, 0, 0], drag: 0 } });
  // Steady numbers: each bed's count lit or dark at any moment, each fly living ~16 s
  const glowLife = 16;
  const glow = particles.create(root, view, { capacity: cap(FIREFLY_BEDS.reduce((sum, bed) => sum + bed.count, 0) + 24), step, update: hover, shade: flash, label: 'paddy fireflies', settings: { gravity: [0, 0, 0], drag: 0 } });

  for (const bed of FIREFLY_BEDS) {
    glow.stream(rate(bed.count / glowLife), { position: [bed.at[0], bed.y + 0.75, bed.at[1]], area: [bed.area[0], 0.55, bed.area[1]], velocity: [0, 0, 0], scatter: 0.15, size: 0.06, life: glowLife, variance: 0.25 });
  }

  const moths = particles.create(root, view, { capacity: cap(400), step, update: circle, shade: flutter, label: 'moths', settings: { gravity: [0, 0, 0], drag: 0 } });

  const fly = (x: number, z: number, w: number, dz: number, perSecond: number) =>
    flies.stream(rate(perSecond), { position: [x, GROUND + 1.8, z], area: [w, 1.4, dz], velocity: [0, 0, 0], scatter: 0.25, size: 0.09, life: 9, variance: 0.4 });

  fly(-9, 22, 7, 7, 6); // under the banyan
  fly(POND.x, POND.z, 11, 11, 12); // over the pond
  fly(0, -40, 40, 18, 18); // the groves behind
  fly(-30, ROAD.z + 14, 25, 6, 6);
  fly(30, 12, 12, 12, 6);

  for (const at of lampHeads) {
    moths.stream(rate(14), { position: [at[0], at[1] - 0.6, at[2]], area: [0.6, 0.4, 0.6], velocity: [0, 0, 0], scatter: 0.6, size: 0.05, life: 5, variance: 0.5 });
  }

  type System = typeof flies;

  const systems = [mist, smoke, kitchen, cooker, flies, glow, moths];

  return {
    drawings: systems.map(s => s.drawing),
    spawn(pass: Parameters<System['spawn']>[0]) {
      for (const s of systems) s.spawn(pass);
    },
    step(pass: Parameters<System['step']>[0]) {
      const t = ++steps * step;

      // A whistle: a hard burst that falls off over its length
      for (const w of whistles) {
        const into = (t / w.every + w.phase) % 1 * w.every;
        w.stream.rate = into < S.puff ? rate(46 * (1 - (into / S.puff) * 0.7)) : 0;
      }

      for (const s of systems) s.step(pass);
    },
    compact(pass: Parameters<System['compact']>[0], ahead: number) {
      for (const s of systems) s.compact(pass, ahead);
    },
    async initAsync() { await Promise.all(systems.map(s => s.initAsync())); },
    destroy() {
      for (const s of systems) s.destroy();
    },
  };
}
