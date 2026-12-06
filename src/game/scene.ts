import { treeCompression } from '../render/hero-tree-assets.ts';
import { createAmbientAnimal, loadAmbientSkin } from '../render/actors/ambient.ts';
import { wildlifeSites } from '../content/ambient-wildlife.ts';
import { createAmbientWorld } from '../world/ambient-wildlife.ts';
import {
  ao,
  bindings,
  bloom,
  cameras,
  clock,
  dynamicResolution,
  profiler,
  exposure,
  finish,
  grid,
  history,
  instances,
  lighting,
  images,
  meshPool,
  passes,
  pipelines,
  pointShadow,
  table,
  taa,
  targets,
  tone,
  shading,
  type Frame,
  type post,
  type Surface,
} from '@typegpu/kit';
import { memo } from '@typegpu/kit/memo';
import { d, std, tgpu, type TgpuRoot } from 'typegpu';
import { defineBuilt, defineFlame, INDOOR_SLOTS, indoorSlots, now } from '../render/surfaces.ts';
import { lampAt } from '../render/flicker.ts';
import { loadTextures } from '../render/tex.ts';
import { TUNING } from '../content/tuning.ts';
import { hasTownResidents } from '../content/viewpoints.ts';
import { provision } from '../content/shopfront.ts';
import { RIDERS, ridePose } from '../world/town/traffic.ts';
import { VEHICLES, vehicleX } from '../content/traffic.ts';
import { kerbModels } from '../generated/kerbs.gen.ts';
import { createGround, loadGroundGrid } from '../render/ground.ts';
import { humidFog, humidity } from '../render/humidity.ts';
import { moonRadius, sky } from '../render/sky.ts';
import { moon, nightKnobs, resolveNight, lampColor, nightPost, torchBeam } from '../content/night.ts';
import { torchCookie } from '../render/torch.ts';
import { createSnapshotter } from '../render/snapshot.ts';
import { grade } from '../render/look.ts';
import { createVegetation, preloadVegetation, type loadSpecimenGeometry } from '../render/vegetation.ts';
import { createPond } from '../render/pond.ts';
import { windFrame } from '../render/vegetation-wind.ts';
import { createGrass } from '../render/grass.ts';
import { createAir } from '../render/air.ts';
import { PROP_WORDS } from '../world/town/props.ts';
import { KERB_WORDS, type WorldLayout } from '../world/layout.ts';
import { LAND, townSummary } from '../world/town/town.ts';
import type { TownData } from '../world/town/load.ts';
import { createPeople, peopleLoader } from '../render/actors/people.ts';
import { createCrowd } from '../world/crowd.ts';
import { guardAt, startOf } from '../sim/townsfolk.ts';
import { createHerd, loadHerd } from '../render/actors/herd.ts';
import { createPack, loadPack } from '../render/actors/pack.ts';
import { createAtmosphere, HALOS } from '../render/atmosphere.ts';
import { soundFacts } from '../audio/facts.ts';
import { createSound, type Rider as Heard } from '../audio/sound.ts';
import { heightAt } from '../world/terrain.ts';
import { createWalker } from '../world/walk.ts';
import { createPhysics, type loadPhysics, type Physics } from '../physics/physics.ts';
import { TRAIL_MAP } from '../world/trail/trail.ts';
import { GLADE } from '../world/trail/jungle.ts';
import { farLanternAt, observeWorld, wakePosition, type WorldPose } from '../world/journey.ts';
import { createModel, update, hunting, TICK_SECONDS, type Command, type Fact } from '../sim/model.ts';
import { sitting, storyDebug } from '../sim/story.ts';
import { torchTarget } from '../sim/journey.ts';
import { createDholePoses } from '../render/dhole-poses.ts';
import { createHerdPoses } from '../render/herd-poses.ts';
import type { HerdStep } from '../sim/herd.ts';
import { createHerdProbe } from './herd-probe.ts';
import { dholesShown } from '../sim/dholes.ts';
import { forestMoments } from '../world/forest-moments.ts';
import { trailAt } from '../world/trail/trail.ts';
import { createCover } from '../sim/cover.ts';
import { footAt } from '../sim/character.ts';
import { updateDholeEyes } from '../render/dhole-eyes.ts';
import { createEyes } from '../render/eyes.ts';
import { qmul, qrot, yawQ } from '../math/quat.ts';
import { createFarLights } from '../render/farlights.ts';
import { loadProps, placeProps, Prop, propBudget, propNear, splitProps } from '../render/props.ts';
import type { Launch } from './launch.ts';
import { boot } from './boot.ts';
import { randomStreams, randomSeed, rng } from '../math/random.ts';
import { Q } from '../render/quality.ts';
import { smooth } from '../math/math.ts';

type V3 = [number, number, number];

/**
 * Moonlit sky dimmed where nearby surfaces hide it, and a little of the lamplight too: an
 * artist's contact shadow, so chairs, pots and posts sit on the floor rather than float.
 */
/** The rooms nearest the eye, two vec4s each: centre x z and half sizes; the house's turn as cos
 * sin, then floor and ceiling heights. A spare slot has a negative half size. */
const indoorRooms = indoorSlots;

/** What of the moonlit sky still reaches a room: some through its doors and windows. */
const INDOOR_SKY = 0.1;

/** How far inside a room a point is: 1 within its walls, 0 out past the wall's outer face. */
const indoorAt = (p: d.v3f) => {
  'use gpu';
  let inside = d.f32(0);

  for (let i = 0; i < INDOOR_SLOTS; i++) {
    const a = indoorRooms.$[i * 2]!;
    const b = indoorRooms.$[i * 2 + 1]!;
    const dx = p.x - a.x;
    const dz = p.z - a.y;
    const lx = dx * b.x - dz * b.y;
    const lz = dx * b.y + dz * b.x;
    const edge = std.max(std.abs(lx) - a.z, std.abs(lz) - a.w);
    const level = std.step(b.z - 0.25, p.y) * std.step(p.y, b.w);
    inside = std.max(inside, (1 - std.smoothstep(-0.05, 0.16, edge)) * level * std.step(0, a.z));
  }

  return inside;
};

const occludedSky = (material: shading.Material, point: shading.Point) => {
  'use gpu';
  const m = shading.Material(material);
  m.metallic = std.max(material.metallic, 0);

  return shading.hemisphere(m, point) * ao.at(point.position) * std.mix(1, INDOOR_SKY, indoorAt(point.position));
};

/**
 * Leaves let light through: a material with negative metallic is foliage, transmitting that
 * share of each lamp that shines on its back, brightest looking toward the light, so palm
 * fronds and banana leaves glow green-gold against a lamp the way they do at dusk.
 */
const leafLit = (material: shading.Material, point: shading.Point, direction: d.v3f, radiance: d.v3f) => {
  'use gpu';
  const through = std.max(-material.metallic, 0);
  const m = shading.Material(material);
  m.metallic = std.max(material.metallic, 0);
  let lit = shading.pbr(m, point, direction, radiance);

  if (through > 0) {
    const back = std.saturate(-std.dot(point.normal, direction));
    const toward = std.saturate(-std.dot(direction, point.view));
    const t2 = toward * toward;
    lit += material.color * d.vec3f(1.1, 1.25, 0.55) * radiance * (through * (back * 0.35 + t2 * t2 * 0.9));
  }

  return lit;
};

const LAMP_AO = 0.7;

const occludedLamp = (point: shading.Point, toLight: d.v3f, distance: number, range: number, slot: number) => {
  'use gpu';
  const open = std.mix(1, ao.at(point.position), LAMP_AO);

  return shading.reaching(point, toLight, distance, range, slot) * open;
};

const PROBE_STAGES = boot.has('probe');

type SceneInputs = { night?: ReturnType<typeof resolveNight>; temperament?: Parameters<typeof createModel>[1]; bakedLayout: Promise<WorldLayout>; launch: Launch; engine: ReturnType<typeof loadPhysics>; specimensReady: ReturnType<typeof loadSpecimenGeometry>; town: Promise<TownData> };

/** Commands that start something to be seen by torchlight. */
const LIT_ENCOUNTERS = new Set<Command['kind']>(['summon', 'showPack', 'startle']);

export async function createScene(root: TgpuRoot, surface: Surface, { launch, specimensReady, town, engine, bakedLayout, temperament, night = resolveNight({ ...nightKnobs, brightness: Number(boot.get('brightness') ?? nightKnobs.brightness) }) }: SceneInputs) {
  const groundGrid = loadGroundGrid();
  const random = randomStreams(boot.get('seed'));
  // GPU time decides how many pixels to draw: below the budget, full size; over it, fewer,
  // which TAA builds back up to the canvas
  // The bench (`b chord): leaves out each drawing group in turn and keeps its scene-pass samples
  const bench = { on: false, step: 0, at: -1, since: 0, sums: new Map<number, [number, number]>(), table: '' };

  const gpu = profiler.create(root, {
    skip: 10,
    onSample: (timing, ms) => {
      if (!bench.on || timing !== sceneTime || performance.now() - bench.since < 70) return;
      // Even steps time the whole scene just before odd steps time it without one group
      const key = bench.step;
      const got = bench.sums.get(key) ?? [0, 0];
      bench.sums.set(key, [got[0] + ms, got[1] + 1]);
    },
  });

  const opening = gpu.timer('opening');
  const closing = gpu.timer('closing');
  const sceneTime = gpu.timer('scene');
  const aoTime = gpu.timer('ao');
  const aaTime = gpu.timer('aa');
  const glowTime = gpu.timer('glow');
  const moonTime = gpu.timer('moon');
  const lampTime = gpu.timer('lampsh');
  const preTime = gpu.timer('pre');
  const detail = dynamicResolution.create(gpu.frame, { budget: (interval) => 0.8 * interval, range: [0.55, 1] });

  const screen = targets.create(
    root,
    surface,
    {
      colorSamples: { format: 'rgba16float', samples: 4 },
      motionSamples: { format: 'rg16float', samples: 4, sampled: true },
      depthSamples: { format: 'depth24plus', samples: 4, sampled: true },
      hdr: { format: 'rgba16float', sampled: true },
      motion: { format: 'rg16float', sampled: true },
      depth: { format: 'depth24plus', sampled: true },
    },
    { resolution: () => detail.scale },
  );

  // Resolve colour in hardware. At a leaf edge the background has different
  // motion: use the velocity of the same, nearest sample whose depth goes to
  // the fog and to TAA's reprojection.
  const samples = tgpu.bindGroupLayout({
    depth: { texture: d.textureDepthMultisampled2d() },
    velocity: { texture: d.textureMultisampled2d(d.f32), sampleType: 'unfilterable-float' },
  });

  const sampleGroup = memo((depth: typeof screen.textures.depthSamples, velocity: typeof screen.textures.motionSamples) =>
    root.createBindGroup(samples, { depth, velocity }));

  const resolved = passes.create(root, screen, { depth: passes.depth, motion: passes.color }, { label: 'foliage depth and motion resolve' });
  const Sample = d.struct({ depth: d.f32, color: d.vec4f });

  const resolveSurface = resolved.add({
    ...passes.fullScreen,
    pixelOf: vertex => {
      'use gpu';
      const xy = d.vec2i(vertex.position.xy);
      let depth = std.textureLoad(samples.$.depth, xy, 0);
      let closest = d.i32(0);

      for (let i = 1; i < 4; i++) {
        const other = std.textureLoad(samples.$.depth, xy, i);

        if (other < depth) {
          depth = other;
          closest = i;
        }
      }

      return Sample({ depth, color: std.textureLoad(samples.$.velocity, xy, closest) });
    },
    color: passes.shaded,
    depthOf: value => {
      'use gpu';

      return value.depth;
    },
    depthStencil: { depthCompare: 'always', depthWriteEnabled: true },
    draw(pass) {
      pass.setBindGroup(sampleGroup(screen.textures.depthSamples, screen.textures.motionSamples));
      pass.draw(3);
    },
  });

  /** Stages that can be switched off while comparing: `o` toggles the occlusion. */
  const look = { occlusion: !boot.has('noao'), props: true };
  addEventListener('keydown', (e) => {
    if (e.key === 'o') look.occlusion = !look.occlusion;

    if (e.key === 'p') look.props = !look.props;
  });

  // Half-size depth of everything solid, drawn first, for the occlusion to read
  const early = targets.create(
    root,
    surface,
    { depth: { format: 'depth32float', scale: 0.5, sampled: true }, normal: { format: 'rg16float', scale: 0.5, sampled: true } },
    { resolution: () => detail.scale },
  );

  const view = cameras.orbit(root, {
    size: surface,
    target: [-12, heightAt(-12, 27.6) + 1.62, 27.6],
    distance: 0.06,
    yaw: -2.2,
    pitch: -0.05,
    pitchRange: [-1.1, 1.3],
    distanceRange: [0.05, 90],
    floor: (x, z) => heightAt(x, z) + 0.4,
    damping: 6,
    near: 0.08,
    far: 900,
    fov: 0.95,
  });

  const seed = randomSeed(boot.get('seed'));
  const model = createModel(seed, temperament, GLADE);

  // Test only: every vehicle standing by the tea shop
  if (boot.has('park')) update(model, { kind: 'parkTraffic' }, 0);
  const walker = createWalker(view, model.player);
  const packPoses = createDholePoses(model, TUNING.dholes.size[1]);
  const herdPoses = createHerdPoses(model);

  if (launch.camera) {
    for (const f of update(model, { kind: 'hold', at: launch.camera }, 0)) walker.apply(f);
    view.jump();
  }

  const vegetationReady = Promise.all([specimensReady, bakedLayout]).then(([pack, layout]) => {
    const eye: [number, number, number] = [0, 0, 0];
    cameras.eyeOf(view.pose, eye);

    return preloadVegetation(pack, layout.placements, eye[0], eye[2]);
  });

  const occlusion = ao.create(root, view, {
    depth: () => early.textures.depth,
    normal: () => early.textures.normal,
    region: early.regions.depth,
    temporal: true,
    slices: 2,
    enabled: () => look.occlusion,
    settings: nightPost.occlusion,
  });

  const prepass = passes.create(root, early, { depth: passes.depth, normal: ao.normal }, { label: 'prepass' }).pipe(view.inject());

  // ---- what is built, and what grows
  const t0 = performance.now();
  /** When each startup stage finished, in milliseconds since the page began loading (for the readout). */
  performance.mark('game:scene', { startTime: t0 });
  const stages = [{ name: 'scene', ms: Math.round(t0) }];

  const stage = (name: string) => {
    const n = document.querySelector('#note');

    if (n && PROBE_STAGES) n.textContent = (n.textContent ?? '') + ` ${name}:${((performance.now() - t0) / 1000).toFixed(1)}`;

    if (PROBE_STAGES) {
      const tag = document.querySelector<HTMLElement>('#stages') ?? document.body.appendChild(Object.assign(document.createElement('div'), { id: 'stages' }));
      tag.style.cssText = 'position:fixed;left:8px;top:8px;color:#fc6;font:14px monospace;z-index:9;text-shadow:0 0 3px #000';
      tag.textContent += ` ${name}:${((performance.now() - t0) / 1000).toFixed(2)}`;
    }

    // A class per finished stage, so a test browser can wait for one (`body.stage-setup`)
    document.body.classList.add('stage-' + name.replace(/[^a-z0-9]+/gi, '-'));
    console.log('stage', name, ((performance.now() - t0) / 1000).toFixed(2));
    const mark = performance.mark('game:' + name);
    stages.push({ name, ms: Math.round(mark.startTime) });
  };

  // Downloads first, so the files arrive while the World packs decode
  const loadPeople = peopleLoader();
  const textures = loadTextures(root, Math.min(surface.width, surface.height) > 700);

  // The forest path's map, baked by tools/trail/map.ts
  const trailPicture = fetch(document.querySelector<HTMLLinkElement>('#trail-picture')!.href)
    .then((r) => r.arrayBuffer())
    .then((b) => images.decode({ bytes: new Uint8Array(b), mimeType: 'image/png' }));

  // Scatter blends into the scene HDR target in place. TAA consumes the drawn region.
  const scattered: post.Rendered = { get output() { return screen.textures.hdr; }, region: screen.regions.hdr };

  const aa = taa.create(root, {
    source: scattered,
    size: surface,
    motion: () => screen.textures.motion,
    depth: () => screen.textures.depth,
    camera: view,
  });

  const glow = bloom.create(root, { source: () => aa.output, settings: nightPost.bloom });
  // The eye adapts: opening a little in a dark lane, closing before a blaze of lamps, held to a
  // narrow range so the night always stays night
  const eye = exposure.create(root, { source: aa, settings: { ...nightPost.exposure, lowest: night.lowest, highest: night.highest } });

  const shots = createSnapshotter(root.device, surface.format);

  const final = finish.create(root, {
    format: surface.format,
    source: () => aa.output,
    tone: tone.aces,
    glow,
    grade,
    exposure: eye,
    settings: nightPost.finish,
  });

  // These passes depend only on the surface and camera. Compile while the World downloads.
  const screenPasses = { occlusion, aa, glow, eye, final };
  const screenReady = PROBE_STAGES ? undefined : pipelines.compile(Object.values(screenPasses));
  const { buildings, occupants, shutter, lantern: lanternModel, land: collisionLand, flames: flameModel, village, placed, staticColliders, wicks, farLights: distantLamps, lamps: all, streetLights } = await town;
  stage('built');
  const propGroups = splitProps(placed, launch.forest || !launch.people ? launch.camera : undefined);
  const propFiles = loadProps(propGroups.first);
  const { plans: bakedPlans, lineup, interests: bakedInterests, lineupInterests, placements, land, kerbs, grassField } = await bakedLayout;
  stage('layout');
  const plans = boot.has('lineup') ? lineup : bakedPlans;
  const walking = plans.filter((p): p is Extract<typeof p, { kind: 'walk' }> => p.kind === 'walk');
  update(model, { kind: 'population', plans: walking, heights: walking.map(p => heightAt(...startOf(p))) }, 0);
  const crowd = createCrowd(model);
  const slots = new Map<typeof plans[number], number>(walking.map((p, i) => [p, i]));
  const slotOf = (plan: typeof plans[number]) => slots.get(plan) ?? -1;
  const interests = boot.has('lineup') ? lineupInterests : bakedInterests;
  const isWatcher = (p: typeof plans[number]) => p.kind === 'walk' && p.watcher;
  // A town capture includes all residents. Other views can stream them after the first frame.
  const start = view.pose.target;

  const cameraNearResidents = plans.some(p => {
    if (isWatcher(p)) return false;
    const points = p.kind === 'walk' ? p.route : [p.at];

    return points.some(([x, z]) => Math.hypot(x - start[0], z - start[2]) <= 180);
  });

  const streamResidents = !cameraNearResidents && (launch.forest || !launch.people) && !boot.has('lineup');
  const initialPlans = streamResidents ? plans.filter(isWatcher) : plans;
  const peopleFiles = loadPeople(initialPlans);
  const riders = RIDERS(occupants);
  // The solid world: walls, plinths, steps, posts and trunks, set up while the files download
  const [propModels, folk, models] = await Promise.all([propFiles, peopleFiles, vegetationReady]);

  // Box3D owns the walker before the first frame.
  let physics: Physics | null = null;
  const collisionWorld = { staticColliders, trees: placements, heightAt, land: collisionLand };
  let framesShown = 0;
  let streamingWorld = false;
  const scenarioEntry = launch.tour || launch.bungalow || !!launch.preset;
  let userPlaying = false;
  const input = new AbortController();

  const beginPlay = (event: Event) => {
    if (import.meta.env.DEV && event.target instanceof Element && event.target.closest('#workspace')) return;

    if (!event.isTrusted) return;
    userPlaying = true;
    input.abort();
  };

  for (const type of ['keydown', 'pointerdown', 'wheel'])
    window.addEventListener(type, beginPlay, { capture: true, passive: true, signal: input.signal });

  /** Adds the townspeople to the picture, its reflection and the moon's shadow once they compile. */
  const addPeople = async (group: ReturnType<typeof createPeople>) => {
    const walking = boot.has('nopeople') ? [] : group.renderers;
    const inScene = walking.map((w) => scene.add(w));
    const inPond = walking.map((w) => pond.reflection.add(w));
    const inShadow = walking.map((w) => light.shadow.add(w));
    const drawings = [...inScene, ...inPond, ...inShadow];

    try {
      await pipelines.compile(pond.prepareActors ? drawings : [...inScene, ...inShadow]);

      if (disposed) {
        for (const drawing of drawings) drawing.destroy();

        return;
      }

      // Solid things first, before the water, flames and air drawn over them
      drawn.splice(3, 0, ...inScene);
      drawnNames.splice(3, 0, ...inScene.map((_, i) => 'actor:' + i));
      mirrored.splice(1, 0, ...inPond);
      moonCast.push(...inShadow);
      stage('people shown');
    } catch (error) {
      for (const drawing of drawings) drawing.destroy();
      throw error;
    }
  };

  const physicsSetup = engine.then(b3 => createPhysics(collisionWorld, b3)).then(p => {
    stage('physics');
    physics = p;
    herdProbe = createHerdProbe(model, (slot, x, y, z, size) => p.solidsAt(herdBodies[slot]!, x, y, z, size), text => test.problems.push(text));
    walker.physics = p;
    crowd.attach(p, plans);
    walker.standIn = crowd.you;
    vehicleBodies = riders.map((r) => p.vehicle(r.vehicle.half));
    herdBodies = TUNING.herd.sizes.map((sz) => p.beast([0.85 * sz, 1.4 * sz, 1.9 * sz]));
    console.log('physics', p.count, 'shapes');

    if (PROBE_STAGES) {
      const tag = document.createElement('div');
      tag.style.cssText = 'position:fixed;left:8px;bottom:8px;color:#fc6;font:13px monospace;z-index:9;pointer-events:none';
      document.body.append(tag);
      setInterval(() => (tag.textContent = `${model.player.mode} eye ${view.pose.target.map((v) => v.toFixed(1)).join(',')} yaw ${view.pose.yaw.toFixed(2)}`), 200);
    }
  });

  let vehicleBodies: number[] = [];
  let herdBodies: number[] = [];
  let herdProbe: ReturnType<typeof createHerdProbe> | undefined;
  stage('props');

  const ambient = createAmbientWorld(seed, placements);

  const pool = meshPool.create(root, {
    ...meshPool.roomFor([buildings, flameModel, ...kerbModels, ...riders.map((r) => r.model), ...riders.map(r => r.wheelModel), shutter, lanternModel]),
    extra: { pat: d.f32, col: d.vec4f },
  });

  const tex = await textures;
  stage('tex');
  const time = root.createUniform(d.f32);
  const wind = history.create(root, d.vec4f, { usage: 'uniform' });
  const windSample = d.vec4f();
  const nearGrass = createGrass(root, grassField, view);
  const Built = defineBuilt(pool, tex, nearGrass.habitatAt);
  const built = instances.create(root, pool, { kind: Built, capacity: buildings.meshes.length + kerbs.length / KERB_WORDS + (import.meta.env.DEV && boot.get('scenario') === 'world.edit' ? 4096 : 0) });
  const townMeshes = pool.add(buildings);
  const stoneMeshes = kerbModels.map(stone => pool.add(stone));

  const kerb = { position: d.vec3f(), rotation: d.vec4f(), scale: d.vec3f() };

  function placeKerbs(kerbs: Float32Array) {
    built.clear();
    built.add(townMeshes);

    for (let i = 0; i < kerbs.length; i += KERB_WORDS) {
      for (let j = 0; j < 3; j++) {
        kerb.position[j] = kerbs[i + j];
        kerb.scale[j] = kerbs[i + 7 + j];
      }

      for (let j = 0; j < 4; j++) kerb.rotation[j] = kerbs[i + 3 + j];
      built.add(stoneMeshes[kerbs[i + 10]], kerb);
    }
  }

  placeKerbs(kerbs);

  // The scanned props have a pool of their own: the scene's meshes nearly fill one
  const budget = propBudget(placed.groups);
  const propPool = meshPool.create(root, { ...budget.pool, anisotropy: 8 });
  const props = instances.create(root, propPool, { kind: Prop, capacity: budget.rows });
  const propMeshes = placeProps(propPool, props, propModels, placed, propGroups.first);
  const Flame = defineFlame();
  const flames = instances.create(root, pool, { kind: Flame, capacity: flameModel.meshes.length + 1 });
  flames.add(pool.add(flameModel));
  const wheelRows = riders.reduce((n, r) => n + r.wheels.length * r.wheelModel.meshes.length, 0);
  const moving = instances.create(root, pool, { kind: Built, capacity: riders.reduce((n, r) => n + r.model.meshes.length, 0) + wheelRows + shutter.meshes.length + lanternModel.meshes.length, history: true });
  const rideIds = riders.map((r) => moving.add(pool.add(r.model), { position: [0, -50, 0] }));

  const wheelIds = riders.map(r => {
    const wheel = pool.add(r.wheelModel);

    return r.wheels.map(() => moving.add(wheel, { position: [0, -50, 0] }));
  });

  const hidden: V3 = [0, -50, 0];

  const shutterId = moving.add(pool.add(shutter), {
    position: [provision.x, heightAt(provision.x, provision.z) + provision.opening, provision.z - 0.015],
    scale: [1, 0.001, 1],
  });

  const lanternId = moving.add(pool.add(lanternModel), { position: hidden });

  const heroModule = boot.has('heroTrees') && boot.get('scenario') !== 'world.edit' && treeCompression(root) ? await import('../render/hero-trees.ts') : undefined;
  const trial = heroModule?.heroPlacements(placements);
  const vegetation = await createVegetation(root, tex, placements, models, view, trial?.used);
  const { near, undergrowth, meadow, cardSets } = vegetation;

  // ---- lights: every lit wick and bulb that throws light, the moon, and a few lamp shadows
  const lamps = table.create(root, lighting.SpotLight, { capacity: all.length + 16, defaults: { ...lighting.WHITE_SPOT } });

  const ids = all.map((l) => {
    const lamp: Parameters<typeof lamps.add>[0] = {
      position: l.position,
      color: l.color,
      intensity: l.intensity,
      range: l.range,
    };

    if (l.spot) return lamps.add({ ...lamp, aim: [0, -1, 0.05], cone: lighting.cone(l.spot[0], l.spot[1]) });

    return lamps.add(lamp);
  });

  const heads = riders.map(() => lamps.add({ position: [0, -50, 0], color: [1, 0.9, 0.75], intensity: 0, range: 26, aim: [0, -0.15, 1], cone: lighting.cone(0.22, 0.5) }));
  const tails = riders.map(() => lamps.add({ position: [0, -50, 0], color: [1, 0.08, 0.03], intensity: 0, range: 3 }));
  // A hand torch: a cool LED beam, tight, reaching a good way down the lane
  const torchLamp = lamps.add({ position: [0, -50, 0], color: lampColor.led, intensity: 0, range: 20, aim: [0, -0.2, 1], cone: lighting.cone(0.14, 0.3) });
  // Your own torch, switched on as the trees close in: a warm hotspot inside the spill
  const ownTorch = lamps.add({ position: [0, -50, 0], color: torchBeam.color, intensity: 0, range: torchBeam.range, aim: [0, -0.3, -1], cone: lighting.cone(torchBeam.inner, torchBeam.outer) });
  const guardLamp = lamps.add({ position: [0, -50, 0], color: lampColor.lantern, intensity: 0, range: 10 });
  const glows = riders.map((r) => (r.glow ? lamps.add({ position: [0, -50, 0], color: r.glow.color, intensity: 0, range: r.glow.range }) : null));

  // Lamps sorted by how far they reach, so a pixel only visits those that could light it. One
  // grid sized for the longest beam (26 m headlights) made every pixel in town walk ~80 m of lamps.
  // Small wicks, bulbs and TVs (most of them) sit in a fine grid, the street lights and big
  // lanterns in a coarser one, and the few that move (vehicles, torches, the guard) are always visited.
  const moverSlots = [...heads, ...tails, torchLamp, ownTorch, guardLamp, ...glows.filter((g) => g !== null)].map((id) => lamps.slotOf(id!));
  const moverFirst = Math.min(...moverSlots);
  const moverCount = Math.max(...moverSlots) - moverFirst + 1;

  if (moverCount !== moverSlots.length || ids.some((id) => lamps.slotOf(id) >= moverFirst))
    throw new Error('the moving lamps must take the last, contiguous slots');
  const SMALL_REACH = 8;
  const bigReach = Math.max(SMALL_REACH + 1, ...all.map((l) => l.range));
  const live = lamps.live();
  const lampBox = { low: d.vec3f(-150, -5, -110), size: d.vec3f(300, 50, 260) };

  const smallCells = grid.create(root, {
    ...live,
    alive: (i: number) => {
      'use gpu';

      return live.alive(i) && i < moverFirst && lamps.gpu.range(i) <= SMALL_REACH;
    },
    ...lampBox, sight: SMALL_REACH, position: lamps.gpu.position,
  });

  const bigCells = grid.create(root, {
    ...live,
    alive: (i: number) => {
      'use gpu';

      return live.alive(i) && i < moverFirst && lamps.gpu.range(i) > SMALL_REACH;
    },
    ...lampBox, sight: bigReach, position: lamps.gpu.position,
  });

  const smallNear = smallCells.candidates();
  const bigNear = bigCells.candidates();
  const BIG_FROM = 1 << 20;
  const MOVERS_FROM = 1 << 21;

  const lampRange = tgpu.fn([d.vec3f, d.u32], lighting.Span)((position, r) => {
    'use gpu';

    if (r < smallNear.ranges) {
      const got = smallNear.range(position, r);

      return lighting.Span({ first: got.first, count: got.count });
    }

    if (r < smallNear.ranges + bigNear.ranges) {
      const got = bigNear.range(position, r - smallNear.ranges);

      return lighting.Span({ first: got.first + BIG_FROM, count: got.count });
    }

    return lighting.Span({ first: MOVERS_FROM, count: moverCount });
  });

  const lampSlot = tgpu.fn([d.u32], d.u32)((index) => {
    'use gpu';

    if (index >= MOVERS_FROM) return index - MOVERS_FROM + moverFirst;

    if (index >= BIG_FROM) return bigNear.slot(index - BIG_FROM);

    return smallNear.slot(index);
  });

  const lampCandidates = { ranges: smallNear.ranges + bigNear.ranges + 1, range: lampRange, slot: lampSlot };

  const cells = {
    move: (low: d.v3f) => { smallCells.move(low); bigCells.move(low); },
    sort: (pass: Parameters<typeof smallCells.sort>[0]) => { smallCells.sort(pass); bigCells.sort(pass); },
    initAsync: () => Promise.all([smallCells.initAsync(), bigCells.initAsync()]).then(() => undefined),
    destroy: () => { smallCells.destroy(); bigCells.destroy(); },
  };

  /** The far moon cascade, widened and snapped to a coarse grid so it holds still while you walk
   *  inside it; it then only needs redrawing for what moves within it. */
  const heldFar: lighting.CascadeFit = (input, places) => {
    if (!lighting.fitSlices(input, places)) return false;
    const place = places[1];

    if (place) {
      place.radius *= 1.3;
      const step = ((place.radius * 2) / input.size) * Math.floor(input.size / 10);
      place.x = Math.round(place.x / step) * step;
      place.y = Math.round(place.y / step) * step;
      place.z = Math.round(place.z / step) * step;
    }

    return true;
  };

  let shadowFrame = 0;

  const torchSlot = lamps.slotOf(ownTorch);

  const attenuation = (point: shading.Point, toLight: d.v3f, distance: number, range: number, slot: number) => {
    'use gpu';
    const share = occludedLamp(point, toLight, distance, range, slot);

    if (slot === torchSlot && share > 0) {
      const axis = lamps.gpu.aim(slot);
      const d2 = distance * distance;
      const near = d2 / (d2 + torchBeam.nearRadius * torchBeam.nearRadius);

      return share * near * torchCookie(-std.dot(toLight, axis));
    }

    return share;
  };

  const moonShadow: shading.SunShadowHook = point => {
    'use gpu';
    const cascade = shading.cascadeOf(point);
    const lit = shading.cascadeShadowed(point, cascade.index);

    if (cascade.edge <= 0) return lit;

    return std.mix(lit, shading.cascadeShadowed(point, cascade.index + 1), cascade.edge);
  };

  // The rooms of the houses, the nearest to the eye kept in the shader's slots
  const indoorList = village.indoors;
  const indoorCount = indoorList.length / 7;
  const indoorBuf = root.createUniform(d.arrayOf(d.vec4f, INDOOR_SLOTS * 2));
  const indoorData = Array.from({ length: INDOOR_SLOTS * 2 }, () => d.vec4f(0, 0, -1, -1));
  const indoorOrder = Array.from({ length: indoorCount }, (_, i) => i);
  let indoorFrom: [number, number] = [1e9, 1e9];

  const fillIndoors = (x: number, z: number) => {
    if (Math.hypot(x - indoorFrom[0], z - indoorFrom[1]) < 3) return;
    indoorFrom = [x, z];
    const far = (i: number) => (indoorList[i * 7]! - x) ** 2 + (indoorList[i * 7 + 1]! - z) ** 2;
    indoorOrder.sort((i, j) => far(i) - far(j));

    for (let k = 0; k < INDOOR_SLOTS; k++) {
      const i = indoorOrder[k];

      if (i === undefined) {
        indoorData[k * 2] = d.vec4f(0, 0, -1, -1);
        indoorData[k * 2 + 1] = d.vec4f(1, 0, 0, 0);
        continue;
      }

      const o = i * 7, yaw = indoorList[o + 4]!;
      indoorData[k * 2] = d.vec4f(indoorList[o]!, indoorList[o + 1]!, indoorList[o + 2]!, indoorList[o + 3]!);
      indoorData[k * 2 + 1] = d.vec4f(Math.cos(yaw), Math.sin(yaw), indoorList[o + 5]!, indoorList[o + 6]!);
    }

    indoorBuf.write(indoorData);
  };

  const light = lighting.create(root, {
    settings: { ...moon, fogDensity: night.fogDensity },
    shading: { ambient: occludedSky, sunShadow: moonShadow, attenuation, reflect: leafLit },
    points: { table: lamps, candidates: lampCandidates },
    shadow: { eye: view, cascades: 2, splits: [0.32], far: Q.shadowFar, size: 1024, fit: heldFar },
    pointShadow: pointShadow.define({ count: 3, filter: 9 }),
  });

  light.pointShadow.cast(ids.filter((_, i) => all[i]!.shadow));

  const shared = bindings.share(root, { shadow: light.shadow.part, pointShadow: light.pointShadow.part, ao: occlusion.part });

  const scene = passes
    .create(root, screen, { colorSamples: passes.color, motionSamples: taa.motion, depthSamples: passes.depth },
      { resolve: { colorSamples: 'hdr' }, jitter: aa.jitter, shared })
    .pipe(view.inject())
    .beneath(light.inject())
    .pipe(cfg => cfg.with(shading.fog, humidFog).with(now, time).with(windFrame, wind.reading).with(indoorRooms, indoorBuf));

  /** The lantern far down the hill at the end, xyz and brightness. */
  const farLantern = root.createUniform(d.vec4f);
  const withTime = (cfg: Parameters<Parameters<typeof scene.pipe>[0]>[0]) => cfg.with(now, time).with(windFrame, wind.reading).with(indoorRooms, indoorBuf);
  const solid = built.renderer().pipe(withTime);
  const flaming = flames.renderer({ blend: 'translucent' }).pipe(withTime);
  const passing = moving.renderer().pipe(withTime);
  const lod = Q.lod;
  const eyeUniform = view.uniform;

  // The kit measures its band from the root. Measure clearance from the same
  // vertical trunk segment on both sides of the mesh-to-portrait handoff.
  const meshBand = (at: d.v3f, height: number) => {
    'use gpu';
    const delta = eyeUniform.$.position - at;
    const above = delta.y - std.clamp(delta.y, 0, height);

    return lod + height * Q.lodPerMetre + std.length(delta) - std.length(d.vec3f(delta.x, above, delta.z));
  };

  const rows = near.gpu;

  const nearTo = (i: number) => {
    'use gpu';

    return meshBand(rows.position(i), rows.fullHeight(i));
  };

  const nearTrees = near.renderer({ cull: true, to: nearTo, fade: Q.lodFade, eye: view }).pipe(withTime);

  // Single-sample reflection and AO passes use a solid cutout at the same LOD
  // boundary. Only the multisampled colour pass hands coverage between LODs.
  const solidTrees = near.renderer({ cull: true, to: nearTo, eye: view }).pipe(withTime);
  const solidPlants = undergrowth.renderer({ cull: true, to: Q.underTo, eye: view }).pipe(withTime);

  const cardBands = cardSets.map(set => {
    const cards = set.gpu;

    const from = (i: number) => {
      'use gpu';

      return meshBand(cards.position(i), cards.scale(i).y);
    };

    return { set, from };
  });

  const farCards = cardBands.map(({ set, from }) => set.renderer({ cull: true, from, fade: Q.lodFade, eye: view, prepass: true }));
  const solidCards = cardBands.map(({ set, from }) => set.renderer({ cull: true, from, eye: view, prepass: true }));
  const plants = undergrowth.renderer({ cull: true, to: Q.underTo, fade: Q.underFade, eye: view }).pipe(withTime);
  const grass = meadow.renderer({ cull: true, to: Q.grassTo, fade: Q.grassFade, eye: view }).pipe(withTime);
  const things = props.renderer({ cull: true });
  const foliage = [nearTrees, ...farCards, plants, grass];
  const culled = [...foliage, solidTrees, solidPlants, ...solidCards, things];
  const people = createPeople(root, folk, initialPlans, model, slotOf, random.people);
  const population = [people];
  let residents: typeof people | undefined;

  async function loadResidents() {
    const town = plans.filter(p => !isWatcher(p));
    const files = await loadPeople(town);

    if (disposed) return;
    const group = createPeople(root, files, town, model, slotOf, random.people);

    try {
      await Promise.all([group.ready, group.initAsync()]);

      if (!disposed) await addPeople(group);

      if (disposed) group.destroy();
      else { residents = group; population.push(group); }
    } catch (error) {
      group.destroy();
      throw error;
    }
  }

  let loadingResidents: Promise<void> | undefined;
  const residentsReady = () => loadingResidents ??= streamResidents ? loadResidents() : Promise.resolve();
  const loadingProps = new Map<string, Promise<void>>();

  async function propsReady(at?: readonly number[]) {
    const near: Promise<void>[] = [];

    for (const group of propGroups.later) {
      const { name } = group;

      if (at && !propNear(group, placed.rows, at)) continue;
      let ready = loadingProps.get(name);

      if (!ready) {
        ready = loadProps([group]).then(async files => {
          if (disposed) return;
          await Promise.all(placeProps(propPool, props, files, placed, [group]).map(mesh => mesh.ready));
        });
        loadingProps.set(name, ready);
      }

      near.push(ready);
    }

    await Promise.all(near);
  }

  async function prepareView(spot: { shot: string; at: readonly number[] }) {
    const [x, z, yaw, pitch, height] = spot.at;
    await Promise.all([
      vegetation.populateAround(x, z),
      pond.inView(x, heightAt(x, z) + height, z, yaw, pitch) && pond.prepare(),
      prepareAmbient(x, z),
      propsReady(spot.shot.startsWith('town') ? undefined : spot.at),
      hasTownResidents(spot.shot) && residentsReady(),
      (spot.shot.startsWith('herd-') || (spot.shot === 'camera' && facesHerd(spot.at))) && requireWildlife('herd'),
    ]);
  }

  // The townspeople have a pipeline each, three times over; they compile after the first picture
  let herd: ReturnType<typeof createHerd> | null = null;
  let dholes: ReturnType<typeof createPack> | null = null;
  let disposed = false;
  // The town's land map: yards, lanes, litter and paddy, sampled by the ground
  const landTex = images.create(root, land, { color: 'linear' });
  const landView = landTex.createView(d.texture2d(d.f32));
  const landSmp = images.sampler(root, { wrap: 'clamp-to-edge' });
  const trailTex = images.create(root, await trailPicture, { color: 'linear' });
  const trailView = trailTex.createView(d.texture2d(d.f32));

  const ground = createGround(root, tex, await groundGrid, {
    at: (p: d.v2f) => {
      'use gpu';

      return std.textureSample(landView.$, landSmp.$, (p + d.vec2f(LAND)) / (2 * LAND));
    },
    trail: (p: d.v2f) => {
      'use gpu';

      return std.textureSample(trailView.$, landSmp.$, (p - d.vec2f(TRAIL_MAP.lo[0], TRAIL_MAP.lo[1])) / d.vec2f(TRAIL_MAP.size[0], TRAIL_MAP.size[1]));
    },
  });

  const pond = createPond(root, { view, light, size: surface, time, indoor: indoorBuf, shared });
  const eyes = createEyes(root);

  // The town's lamps and the far hamlet, as points of light seen from the hills
  const farLights = createFarLights(distantLamps, time, farLantern);
  const sim = clock.fixedStep({ step: 1 / 60 });
  const air = createAir(root, view, sim.step, streetLights, wicks, village.chimneys, village.steam);
  const thingsDrawn = scene.add(things);
  const discRadius = root.createUniform(d.f32, night.moonRadius);
  const drawnNames = ['land', 'river', 'built', 'moving', 'nearTrees', 'canopyCards', 'plants', 'grass', 'nearGrass', 'props', 'pond', 'farLights', 'eyes', 'flames', 'sky', 'mist', 'smoke', 'kitchen', 'flies', 'moths'];
  /** The groups the bench times: the big ones, so a run fits in one short check. */
  const BENCHED = ['land', 'built', 'nearTrees', 'canopyCards', 'plants', 'grass', 'nearGrass', 'props', 'sky', 'mist'];

  const drawn = [
    scene.add(ground.land),
    scene.add(ground.river),
    scene.add(solid),
    scene.add(passing),
    ...foliage.map((c) => scene.add(c)),
    scene.add(nearGrass.drawing),
    thingsDrawn,
    scene.add(pond.water),
    scene.add(farLights),
    scene.add(eyes.drawing),
    scene.add(flaming),
    scene.pipe(cfg => cfg.with(moonRadius, discRadius)).add(sky),
    ...air.drawings.map((a) => scene.add(a)),
  ];

  const mirrored = [
    pond.reflection.add(things),
    pond.reflection.add(ground.land),
    pond.reflection.pipe(cfg => cfg.with(moonRadius, discRadius)).add(sky),
    ...[solid, passing, solidTrees, ...solidCards, flaming].map((c) => pond.reflection.add(c)),
  ];

  // What occludes: everything solid near enough for its creases to show
  const early_ = [prepass.add(things), ...ground.normals.map(g => prepass.add(g)), ...[solid, solidTrees, ...solidCards, solidPlants].map((c) => prepass.add(c))];
  const moonCast = [light.shadow.add(things), ...[solid, solidTrees, ...solidCards, solidPlants].map((c) => light.shadow.add(c))];
  const lampCast = [light.pointShadow.add(things), light.pointShadow.add(solid)];

  const heroTrees = heroModule && trial && await heroModule.createHeroTrees(root, trial.trees, async renderer => {
    const r = renderer.pipe(withTime);
    const main = scene.add(r), reflection = pond.reflection.add(r), shadow = light.shadow.add(r), depth = prepass.add(r);
    const drawings = [main, reflection, shadow, depth];

    try {
      await pipelines.compile([main, shadow, depth, ...(pond.prepareActors ? [reflection] : [])]);
    } catch (error) {
      for (const drawing of drawings) drawing.destroy();
      throw error;
    }

    if (disposed) {
      for (const drawing of drawings) drawing.destroy();

      throw new Error('Tree scene closed');
    }

    drawn.splice(4, 0, main); drawnNames.splice(4, 0, 'heroTrees');
    mirrored.push(reflection); moonCast.push(shadow); early_.push(depth); culled.push(r);

    return () => {
      const index = drawn.indexOf(main);
      drawn.splice(index, 1);
      drawnNames.splice(index, 1);
      mirrored.splice(mirrored.indexOf(reflection), 1);
      moonCast.splice(moonCast.indexOf(shadow), 1);
      early_.splice(early_.indexOf(depth), 1);
      culled.splice(culled.indexOf(r), 1);

      for (const drawing of drawings) drawing.destroy();
    };
  });

  // Start after the first submitted picture. Each species can succeed independently; no late
  // completion may register drawings or retain resources after the scene has been destroyed.
  const prepareWildlife = async <T extends ReturnType<typeof createHerd | typeof createPack | typeof createAmbientAnimal>>(
    name: string, load: typeof loadHerd, make: (model: Awaited<ReturnType<typeof loadHerd>>) => T, accept: (made: T) => void,
  ) => {
    let made: T | undefined;
    const added: { destroy(): void }[] = [];

    try {
      const model = await load();

      if (disposed) return;
      made = make(model);
      await Promise.all([made.ready, made.initAsync()]);

      if (disposed) { made.destroy();

 return; }

      const inScene = scene.add(made.renderer); added.push(inScene);
      const inPond = pond.reflection.add(made.renderer); added.push(inPond);
      const inShadow = light.shadow.add(made.renderer); added.push(inShadow);
      await pipelines.compile(pond.prepareActors ? [inScene, inPond, inShadow] : [inScene, inShadow]);

      if (disposed) { for (const drawing of added) drawing.destroy(); made.destroy();

 return; }

      drawn.splice(3, 0, inScene);
      drawnNames.splice(3, 0, name);
      mirrored.splice(1, 0, inPond);
      moonCast.push(inShadow);
      accept(made);
      stage(`${name} shown`);
    } catch (error) {
      for (const drawing of added) drawing.destroy();
      made?.destroy();
      throw error;
    }
  };

  const skins = rng(seed + 302);

  const animals = wildlifeSites.map(({ species }, i) => {
    const second = skins() < 0.5;
    let actor: ReturnType<typeof createAmbientAnimal> | undefined;
    let loading: Promise<void> | undefined;

    return {
      get actor() { return actor; },
      get loading() { return loading; },
      load() {
        return loading ??= prepareWildlife(species, () => loadAmbientSkin(species, second),
          mesh => createAmbientAnimal(root, mesh, ambient.phase[i]!), made => { actor = made; });
      },
    };
  });

  function prepareAmbient(x: number, z: number) {
    return Promise.all(animals.map((animal, i) => ambient.near(i, x, z) && animal.load()));
  }

  const wildlife: Partial<Record<'herd' | 'dholes', Promise<void>>> = {};

  // A free camera may point at the elephants from outside their simulation range.
  // Include the glade and the ground a charging cow can cover in the camera frustum.
  function facesHerd([x, z, yaw, pitch, eyeHeight]: readonly number[]) {
    const dx = GLADE.x - x, dz = GLADE.z - z;
    const dy = heightAt(GLADE.x, GLADE.z) + 2 - heightAt(x, z) - eyeHeight;
    const along = -(dx * Math.sin(yaw) + dz * Math.cos(yaw));
    const forward = along * Math.cos(pitch) - dy * Math.sin(pitch);
    const right = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    const up = along * Math.sin(pitch) + dy * Math.cos(pitch);
    const vertical = Math.tan(view.pose.fov / 2);
    const horizontal = vertical * surface.width / Math.max(1, surface.height);
    const radius = GLADE.r + TUNING.herd.charge.maxRun;

    return forward >= -radius && Math.abs(right) <= forward * horizontal + radius * Math.hypot(1, horizontal)
      && Math.abs(up) <= forward * vertical + radius * Math.hypot(1, vertical);
  }

  function requireWildlife(species: 'herd' | 'dholes') {
    return wildlife[species] ??= species === 'herd'
      ? prepareWildlife('herd', loadHerd, model => createHerd(root, model, TUNING.herd.sizes.length), made => { herd = made; })
      : prepareWildlife('dholes', loadPack, model => createPack(root, model, TUNING.dholes.size[1]), made => { dholes = made; });
  }

  /** While comparing, `p` leaves the props out of every pass: each list starts with them. */
  const keep = <T,>(list: T[], first = 0) => (look.props ? list : list.filter((_, i) => i !== first));

  const scatter = passes.create(root, screen, { hdr: passes.color }, { label: 'air scatter', shared })
    .pipe(view.inject()).pipe(light.inject()).pipe(cfg => cfg.with(indoorRooms, indoorBuf));

  const mist = createAtmosphere(root, scatter, () => screen.textures.depth);
  mist.values.moonDensity = night.moonDensity;
  /** Each lamp's light this frame, for choosing the halos nearest the eye. */
  const lampNow = new Float32Array(all.length);

  const chooseHalos = () => {
    const eyeHere = tick.eye;
    const near: { i: number; priority: number; visibility: number }[] = [];

    for (let i = 0; i < all.length; i++) {
      const l = all[i]!;
      const p = l.position;
      const dd = Math.hypot(p[0] - eyeHere[0], p[1] - eyeHere[1], p[2] - eyeHere[2]);

      const visibility = 1 - smooth(55, 90, dd);

      if (visibility > 0 && lampNow[i]! > 0) {
        near.push({ i, priority: visibility * l.intensity / (1 + dd * dd), visibility });
      }
    }

    near.sort((a, b) => b.priority - a.priority);
    const cutoff = near[HALOS]?.priority ?? 0;
    const v = mist.values;
    v.count = Math.min(HALOS, near.length);

    for (let k = 0; k < v.count; k++) {
      const { i, priority, visibility } = near[k]!;
      const l = all[i]!;
      // At the slot boundary either lamp has zero weight, even on a camera turn.
      const weight = cutoff > 0 ? smooth(cutoff, cutoff * 1.25, priority) : 1;
      const I = lampNow[i]! * visibility * weight * humidity(l.position[0], l.position[2], seconds);
      v.at[k] = d.vec4f(l.position[0], l.position[1], l.position[2], Math.min(l.range, 14));
      v.glow[k] = d.vec4f(l.color[0] * I, l.color[1] * I, l.color[2] * I, 0);
    }
  };

  stage('setup');
  const firstWildlife = launch.wildlife ?? (launch.camera && boot.has('at') && facesHerd(launch.camera) ? 'herd' : undefined);
  const wildlifeSetup = firstWildlife && requireWildlife(firstWildlife);
  const ambientSetup = prepareAmbient(...footAt(model.player));
  const actorSetup = addPeople(people);
  // People's skinning and every other pipeline compile side by side
  const peopleReady = people.initAsync().then(() => stage('people'));
  const compileList = { nearGrass, resolved, pool, propPool, prepass, light, cells, scene, pond, air, mist };

  if (PROBE_STAGES) {
    // One at a time, to see which take longest
    for (const [name, item] of Object.entries({ ...screenPasses, ...compileList })) {
      await pipelines.compile([item]);
      stage(name);
    }
  } else await pipelines.compile(Object.values(compileList));
  await Promise.all([screenReady, peopleReady, physicsSetup, actorSetup, wildlifeSetup, ambientSetup]);

  let seconds = 0;
  let frames = 0;
  let spent = 0;
  let fpsNow = 0;
  const RED: V3 = [1, 0.12, 0.08];
  /** Riders already put away out of sight. */
  const parked = new Set<number>();

  /** The vehicles' run as of the last Tick, to draw them between it and the next. */
  const lastRun = riders.map(() => -1);

  /** Where a vehicle is drawn: `s` metres along its run, eased from the last Tick's by `alpha`. */
  const drawnRun = (i: number, alpha: number) => {
    const now = model.traffic.s[i]!;
    const was = lastRun[i]!;

    return now < 0 || was < 0 || now < was ? now : was + (now - was) * alpha;
  };

  const ride = (alpha: number) => {
    riders.forEach((r, i) => {
      const run = drawnRun(i, alpha);
      const on = run >= 0;
      const at = ridePose(r.vehicle, run);
      const h = heard[i]!;
      h.on = on;
      h.position = at.position;
      h.velocity[0] = Math.sin(at.yaw) * model.traffic.speed[i]!;
      h.velocity[2] = Math.cos(at.yaw) * model.traffic.speed[i]!;
      const id = rideIds[i]!;
      const head = heads[i]!;
      const tail = tails[i]!;

      if (!on) {
        if (parked.has(id)) return;
        parked.add(id);
        moving.write(id, { position: [0, -50, 0] });

        for (const w of wheelIds[i]!) moving.write(w, { position: [0, -50, 0] });
        lamps.fields.intensity.set(head, 0);
        lamps.fields.intensity.set(tail, 0);

        if (glows[i] !== null) lamps.fields.intensity.set(glows[i]!, 0);

        return;
      }

      parked.delete(id);
      const q = qmul(yawQ(at.yaw), [Math.sin(-at.pitch / 2), 0, 0, Math.cos(-at.pitch / 2)]);
      moving.write(id, { position: at.position, rotation: q });
      // Each wheel at its hub, turned by the ground it has rolled over
      r.wheels.forEach((w, k) => {
        const o = qrot(q, w.at);
        const spin = run / w.rad;
        moving.write(wheelIds[i]![k]!, {
          position: [at.position[0] + o[0], at.position[1] + o[1], at.position[2] + o[2]],
          rotation: qmul(q, [Math.sin(spin / 2), 0, 0, Math.cos(spin / 2)]),
        });
      });
      const fx = Math.sin(at.yaw);
      const fz = Math.cos(at.yaw);
      const [x, y, z] = at.position;
      lamps.fields.position.set(head, x + fx * r.lamp.forward, y + r.lamp.up, z + fz * r.lamp.forward);
      lamps.fields.aim.set(head, fx, -0.14 + Math.sin(at.pitch), fz);
      lamps.fields.intensity.set(head, 34);
      lamps.fields.position.set(tail, x - fx * r.lamp.back, y + 0.7, z - fz * r.lamp.back);
      lamps.fields.intensity.set(tail, 0.35);
      const glow = glows[i];

      if (glow !== null && r.glow) {
        lamps.fields.position.set(glow, x, y + r.glow.up, z);
        lamps.fields.intensity.set(glow, r.glow.intensity);
      }
    });
  };

  // CPU time per step of the frame, for the profile readout
  const cpu = new Map<string, number>();
  let cpuLast = 0;
  let cpuFrames = 0;

  const mark = (name: string) => {
    const t = performance.now();
    cpu.set(name, (cpu.get(name) ?? 0) + t - cpuLast);
    cpuLast = t;
  };

  const profile = boot.has('profile');


  stage('compiled');
  await people.ready.catch((e) => console.warn('people textures', e));
  await Promise.all(propMeshes.map((m) => m.ready)).catch((e) => console.warn('prop textures', e));
  console.log(`${townSummary()}, meshes ${pool.meshes.length}+${vegetation.meshCount()}+${propPool.meshes.length}, props ${placed.rows.length / PROP_WORDS}, lights ${all.length}, trees ${placements.counts.trees}, far ${placements.counts.far}, plants ${placements.counts.plants}`);

  // ---- what the night sounds like
  const cover = createCover(placements.cover);
  const sound = createSound({ homes: village.homes, inCover: cover.inCover, fires: wicks }, random.audio);
  const heard: Heard[] = riders.map((_, i) => ({ position: [0, -50, 0], velocity: [0, 0, 0], kind: riders[i]!.vehicle.kind, on: false }));
  /** This frame, as every system sees it: one object, filled in place by `samplePose` once the view has moved. */
  const tick: WorldPose = { eye: [0, 0, 0], fwd: [0, 0, -1], yaw: 0, x: 0, z: 0 };
  const eyeAt = tick.eye;

  const samplePose = () => {
    const { yaw, pitch } = view.pose;
    cameras.eyeOf(view.pose, tick.eye);
    tick.fwd[0] = -Math.sin(yaw) * Math.cos(pitch);
    tick.fwd[1] = -Math.sin(pitch);
    tick.fwd[2] = -Math.cos(yaw) * Math.cos(pitch);
    tick.yaw = yaw;
    tick.x = model.player.body.feet[0]!;
    tick.z = model.player.body.feet[2]!;
  };

  // Fixed-Tick simulation and its World projections.
  const cellsLow = d.vec3f(-150, -5, -110);
  const moments = forestMoments(tick, eyes, rng(seed + 6));
  const pending: Command[] = [];
  let present: ((f: Fact) => void) | undefined;
  let remainder = 0;
  const { danger } = model;

  const audioFacts = soundFacts(sound, tick, ambient.position, moments.around, random.audio);

  /** Lowers the feet onto whatever solid thing stands at x, z, once the solid world is there. */
  function settle(x: number, z: number) {
    if (!physics) return;
    const { body, drive, tour } = model.player;
    const y = physics.groundAt(x, z, heightAt(x, z) + 2.2, 4);
    applyCommand({ kind: 'moved', dt: 0, body: { ...body, feet: [x, y, z] }, drive, tour });
  }

  function apply(f: Fact) {
    if (f.kind === 'move') settle(f.x, f.z);
    walker.apply(f);
    audioFacts.apply(f);

    switch (f.kind) {
      case 'eyes': moments.spawnEyes(f.count, 70, 180); break;
      case 'wake': applyCommand(wakePosition(f.along)); break;
      case 'sit': {
        const far = trailAt(905);
        view.goal.yaw = Math.atan2(-(far.x - tick.eye[0]), -(far.z - tick.eye[2])) + 0.1;
        view.goal.pitch = 0.07;
        break;
      }
    }

    present?.(f);
  }

  function applyCommand(c: Command, next = model.tick) {
    // A pack let loose while the torch is still easing up is met in the dark and judged on a picture
    // that shows nothing. Say so, rather than let a scenario pass for the wrong reason.
    if (LIT_ENCOUNTERS.has(c.kind) && !test.lit()) test.problems.push(`${c.kind} before the torch was up (torch ${model.torch.toFixed(2)}, target ${torchTarget(model).toFixed(2)})`);
    const facts = update(model, c, next);

    for (const fact of facts) apply(fact);

    return facts;
  }

  function placePeople(dt: number) {
    for (const group of population) {
      group.setPlayer(model.player.body.feet[0]!, model.player.body.feet[2]!);
      group.step(seconds, dt);
    }

    crowd.place();
  }

  function step(dt: number) {
    for (const c of pending) applyCommand(c);
    pending.length = 0;

    if (physics) {
      const ph = physics;
      riders.forEach((rider, i) => {
        const run = model.traffic.s[i]!;
        const at = ridePose(rider.vehicle, run);
        ph.place(vehicleBodies[i]!, run >= 0 ? at.position : [0, -100, 0], at.yaw);
      });
    }

    if (dt) {
      // The camera says where it faces; the solid world says where the feet go; the Model keeps both
      physics?.sync(dt);
      applyCommand(walker.look(dt));
      const moved = walker.move(dt);

      if (moved) applyCommand(moved);
      walker.follow(dt);
      const folk = crowd.move(dt);

      if (folk) applyCommand(folk);
    }

    samplePose();
    packPoses.remember();
    lastRun.splice(0, lastRun.length, ...model.traffic.s);
    const observation = observeWorld(model, cover, guardAt(model.townsfolk), interests);
    observation.habitat = ambient.observe(tick.x, tick.z, model.dholes, dholesShown(danger));
    applyCommand({ kind: 'observe', world: observation }, model.tick + Number(dt > 0));
    seconds = model.tick * TICK_SECONDS;
    moveHerd(dt);
    ambient.move(model, dt);
    moments.step(dt, model.torch, pending);
    placePeople(dt);
  }

  /** Asks the solid world how far each of the herd gets this Tick, and tells the Model. */
  function moveHerd(dt: number) {
    const { herd } = model;
    herdPoses.remember();

    if (!physics) return;
    const solid = physics;

    if (herd.live) {
      const step: HerdStep = { feet: [], stopped: [] };

      herd.x.forEach((x, i) => {
        const wish = [Math.sin(herd.yaw[i]!) * herd.speed[i]!, Math.cos(herd.yaw[i]!) * herd.speed[i]!];
        const got = solid.moveBeast(herdBodies[i]!, [x, herd.y[i]!, herd.z[i]!], wish, dt, TUNING.herd.sizes[i]!);
        step.feet.push(got.feet);
        step.stopped.push(got.blocked);
      });

      applyCommand({ kind: 'herdMoved', dt, step });
    }

    herd.x.forEach((x, i) => solid.place(herdBodies[i]!, [x, herd.y[i]!, herd.z[i]!], herd.yaw[i]!));
    herdProbe?.step(dt);
  }

  function advance(dt: number) {
    remainder += dt;

    while (remainder + 1e-10 >= TICK_SECONDS) {
      remainder -= TICK_SECONDS;
      step(TICK_SECONDS);
    }
  }

  function showWorld(dt: number) {
    const { x, z, yaw, eye, fwd: [fx, fy, fz] } = tick;

    for (const [i, animal] of animals.entries()) {
      if (animal.actor) animal.actor.update(ambient.pose(model, i, x, z), seconds);
      else if (!animal.loading && ambient.near(i, x, z))
        void animal.load().catch(error => console.warn('ambient wildlife', error));
    }

    const sway = Math.sin(seconds * 1.7) * 0.015;
    const source = mist.values.torchAt;
    source.x = eye[0] + fx * 0.3 + Math.cos(yaw) * 0.22;
    source.y = eye[1] - 0.45;
    source.z = eye[2] + fz * 0.3 - Math.sin(yaw) * 0.22;
    source.w = model.torch * torchBeam.intensity * model.unease.falter;
    const aim = mist.values.torchAim;
    const length = Math.hypot(fx + sway, fy - 0.12, fz - sway);
    aim.x = (fx + sway) / length;
    aim.y = (fy - 0.12) / length;
    aim.z = (fz - sway) / length;
    lamps.fields.position.set(ownTorch, source.x, source.y, source.z);
    lamps.fields.aim.set(ownTorch, aim.x, aim.y, aim.z);
    lamps.fields.intensity.set(ownTorch, source.w);
    sound.forest = model.deep;
    let nearestDhole = Infinity;

    if (hunting(model)) {
      for (let i = 0; i < danger.size; i++) {
        nearestDhole = Math.min(nearestDhole, Math.hypot(x - model.dholes.x[i]!, z - model.dholes.z[i]!));
      }
    }

    sound.packDistance = nearestDhole;
    const p = model.player;
    sound.body(dt, p.winded ? 1 : Math.max(0, Math.min(1, (0.7 - p.stamina) * 1.6)), danger.health < 0.4 ? (0.4 - danger.health) / 0.4 : hunting(model) ? 0.25 : 0);
    updateDholeEyes(eyes, packPoses.poses, eyeAt, tick.fwd, model.torch);
    herd?.update(herdPoses.poses, danger, seconds);
    dholes?.update(packPoses.poses, danger.pack, seconds);

  }

  const staticSets = [built, flames, near, undergrowth, meadow, ...cardSets, props];

  /** For scenarios and the state readout (chords.ts); nothing here runs unless called. */
  const test = {
    applyCommand,
    /** How fast the night's clock runs: movement, encounters and Storylines. */
    timeScale: 1,
    /** Initialize interactions at the launch pose before the first rendered frame. */
    stepJourney(dt: number) {
      if (dt === 0) step(0);
      else advance(dt);
    },
    /** Seconds of eye adaptation per frame: a big number takes the target at once. Undefined follows the frame. */
    // SAFETY: only widens the initial `undefined` so the harness can assign a number later.
    exposureSeconds: undefined as number | undefined,
    /** Draws into the snapshotter's texture and never into the canvas (see render/snapshot.ts). */
    offscreen: false,
    /** Holds the dynamic resolution at full, so a picture does not depend on how fast this machine drew it. */
    pinResolution: false,
    /** The next frame's finished picture, read back from the GPU. */
    snapshot: () => shots.request(),
    /** What a scenario or the stage noticed going wrong, such as an encounter started in the dark. */
    // SAFETY: only types the empty list; every entry pushed is a string.
    problems: [] as string[],
    /** Resolves once the townsfolk and the props near the camera are in: before this, a picture or a Tick can differ run to run. */
    villageReady: () => Promise.all([residentsReady(), propsReady()]).then(() => undefined),
    /** False while the pond's reflection compiles, when frames are skipped rather than drawn. */
    get drawing() { return !pond.waitingForPicture; },
    /** True once the torch has eased to where the Model wants it; a picture or an encounter before that is a dark one. */
    lit: () => Math.abs(model.torch - torchTarget(model)) < 0.03,
    /** Which drawing group the scene pass leaves out (`x chord), -1 for none. */
    skip: -1,
    /** Times the scene pass without each drawing group in turn, at full resolution (`b chord). */
    bench() {
      Object.assign(bench, { on: true, step: 0, at: -1, since: performance.now() + 600, table: 'benching…' });
      bench.sums.clear();
      test.skip = -1;
    },
    /** Replay seated Ticks against the stationary chair before revealing a direct entry. */
    rehearseSeated(until: 'guard-gone' | 'ending') {
      const world = observeWorld(model, cover, guardAt(model.townsfolk), interests);

      for (let i = 0; i < 3600; i++) {
        if (until === 'ending' ? model.ended : model.guardGone) break;
        applyCommand({ kind: 'observe', world }, model.tick + 1);
      }

      seconds = model.tick * TICK_SECONDS;
        placePeople(0);
    },
    requireWildlife, prepareView, grassCounts: nearGrass.counts,
    get guardGone() {
      return model.guardGone;
    },
  };

  return {
    view, walker, model, test,
    async readNight() {
      const [radius, fog, exposure] = await Promise.all([discRadius.read(), light.settings.read(), eye.settings.read()]);

      return { moonRadius: radius, fogDensity: fog.fogDensity, moonDensity: mist.values.moonDensity, lowest: exposure.lowest, highest: exposure.highest };
    },
    applyNight(values: ReturnType<typeof resolveNight>) {
      discRadius.write(values.moonRadius);
      light.settings.patch({ fogDensity: values.fogDensity });
      eye.settings.patch({ lowest: values.lowest, highest: values.highest });
      mist.values.moonDensity = values.moonDensity;
    },
    groundPreview: import.meta.env.DEV ? { samples: ground.buffer, updateGrass: nearGrass.update, vegetation: vegetation.refill!, placeKerbs, trailTex, trailPicture } : undefined,
    send(c: Command) { pending.push(c); },
    attachHud(consume: (f: Fact) => void) {
      present = consume;
      step(0);
    },
    inspect() {
      const [x, z] = footAt(model.player);

      if (danger.pack === 'away' && dholes?.visible) throw new Error('Away Pack has a visible Dhole');

      return {
        t: +seconds.toFixed(1),
        mode: model.player.mode,
        solid: walker.solid,
        at: [+x.toFixed(1), +z.toFixed(1)],
        yaw: +view.pose.yaw.toFixed(2),
        along: Math.round(model.furthest),
        deep: +model.deep.toFixed(2),
        stamina: +model.player.stamina.toFixed(2),
        torch: !model.torchOff,
        hidden: model.hidden,
        near: model.near?.label ?? (model.near ? 'Look closer' : null),
        interactionId: model.near?.id ?? null,
        reading: !!model.reading,
        caption: model.reading?.text ?? null,
        arrived: model.arrived,
        ended: model.ended,
        downs: model.downs,
        guardGone: model.guardGone,
        townsfolk: model.townsfolk.bodies.map((b, i) => (model.townsfolk.gone[i] ? null : [+b.feet[0]!.toFixed(2), +b.feet[1]!.toFixed(2), +b.feet[2]!.toFixed(2)])),
        danger: { pack: danger.pack, intents: Object.values(danger.dogs).map(dog => dog.intent), warned: danger.warned, retreat: +danger.retreat.toFixed(2), size: danger.size, nerve: +danger.nerve.toFixed(1), packIn: +danger.packIn.toFixed(1), alarm: +danger.alarm.toFixed(2), charge: danger.charge ? (danger.charge.mock ? 'mock' : 'real') : null, health: +danger.health.toFixed(2) },
        dogs: model.dholes.x.slice(0, dholesShown(danger)).map((x, i) => [+x.toFixed(1), +model.dholes.z[i]!.toFixed(1), +model.dholes.speed[i]!.toFixed(1)] as [number, number, number]),
        herd: model.herd.x.map((x, i) => ({ x: +x.toFixed(2), y: +model.herd.y[i]!.toFixed(2), z: +model.herd.z[i]!.toFixed(2), yaw: +model.herd.yaw[i]!.toFixed(2), speed: +model.herd.speed[i]!.toFixed(2), alert: +model.herd.alert[i]!.toFixed(2), grazing: !!model.herd.graze[i], stuck: +model.herd.stuck[i]!.toFixed(1) })),
        herdProbe: herdProbe?.stats,
        story: storyDebug(model.story),
        traffic: VEHICLES.map((v, i) => ({ kind: v.kind, x: model.traffic.s[i]! < 0 ? null : +vehicleX(v, model.traffic.s[i]!).toFixed(1), speed: +model.traffic.speed[i]!.toFixed(2), held: !!model.traffic.held[i] })),
        fps: +fpsNow.toFixed(0),
        boot: stages.slice(),
        bench: bench.table,
        grassCarpet: { draws: 2, candidatesPerDraw: nearGrass.candidates, nearBlades: nearGrass.blades, outerBlades: nearGrass.outerBlades },
        hiding: test.skip >= 0 ? (drawnNames[test.skip] ?? test.skip) : 'none',
        // Per-frame CPU ms by step, the GPU frame and the resolution scale, for perf at a glance
        cpu: Object.fromEntries([...cpu].map(([name, ms]) => [name, +(ms / Math.max(1, cpuFrames)).toFixed(2)])),
        heroTrees: heroTrees?.inspect(),
        gpuMs: gpu.frame.ms ?? null,
        gpu: Object.fromEntries(gpu.timers.map(t => [t.name, t.ms ?? null])),
        scale: +detail.scale.toFixed(2),
        wildlife: ambient.inspect(model), lastWildlifeCall: audioFacts.lastWildlifeCall,
        sound: sound.stats,
        keys: [...model.player.keys],
        problems: test.problems.slice(),
        /** Townsfolk drawn: the renderers of every group loaded, which is nothing until the residents are in. */
        drawnPeople: population.reduce((n, group) => n + group.renderers.length, 0),
        meshes: { built: pool.meshes.length, vegetation: vegetation.meshCount(), props: propPool.meshes.length },
      };
    },
    frame(frame: Frame) {
      const dt = frame.dt * test.timeScale;

      frames++;
      spent += frame.dt;

      if (spent > 1) {
        fpsNow = frames / spent;
        frames = 0;
        spent = 0;
      }

      cpuLast = performance.now();
      advance(dt);
      const alpha = Math.max(0, Math.min(1, remainder / TICK_SECONDS));
      walker.present(alpha);
      herdPoses.interpolate(alpha);
      packPoses.interpolate(alpha);
      mark('walker');
      // On foot the view keeps right up with the head, only smoothing out the jitter of the
      // mouse; in the air above it glides
      view.update(model.player.mode === 'walk' ? Math.min(frame.dt * 4, 0.2) : frame.dt);
      mark('camera');
      pond.updateVisibility(framesShown > 0);

      // A camera turn can reach the pond while an explicit viewpoint jump is still warming it.
      // Present the last finished picture until those pipelines can draw the complete reflection.
      if (framesShown && pond.waitingForPicture) {
        final.record(frame, test.offscreen ? shots.view(surface.width, surface.height, true)! : surface.view(frame));

        return;
      }

      time.write(seconds);
      cameras.eyeOf(view.pose, windSample);
      fillIndoors(windSample.x, windSample.z);
      windSample.w = seconds + remainder;
      wind.write(windSample);
      wind.record(frame);
      farLantern.write(d.vec4f(...farLanternAt(sitting(model.story))));

      for (let i = 0; i < all.length; i++) {
        const l = all[i]!;
        const now = lampAt(l, seconds);
        lamps.fields.intensity.set(ids[i]!, l.intensity * now.level);
        lampNow[i] = l.intensity * now.level;

        if (l.kind === 'sodiumBad') {
          const w = now.warm;
          lamps.fields.color.set(ids[i]!, RED[0] + (l.color[0] - RED[0]) * w, RED[1] + (l.color[1] - RED[1]) * w, RED[2] + (l.color[2] - RED[2]) * w);
        }
      }

      mark('lamps');
      framesShown++;
      // A scripted walk or seated replay prepares its own resources. A real gesture resumes free play.
      const exploring = model.player.mode !== 'held' && (!scenarioEntry || userPlaying);

      if (exploring && framesShown >= 2 && !streamingWorld) {
        streamingWorld = true;
        void Promise.all([residentsReady(), propsReady()]).catch(e => console.error('village assets', e));
      }

      ride(alpha);
      mark('traffic');
      samplePose();

      showWorld(dt);

      if (exploring && !wildlife.herd && Math.hypot(tick.x - GLADE.x, tick.z - GLADE.z) < TUNING.herd.range)
        void requireWildlife('herd').catch(error => console.warn('herd', error));

      if (exploring && !wildlife.dholes && model.huntingGround)
        void requireWildlife('dholes').catch(error => console.warn('dholes', error));
      mark('journey');
      sound.update(frame.dt, eyeAt, view.pose.yaw, heard, seconds);
      mark('sound');
      // The lights' grid goes where you go, so the forest's lamps are found out there too
      cellsLow.x = eyeAt[0] - 150;
      cellsLow.z = eyeAt[2] - 130;
      cells.move(cellsLow);
      moving.write(shutterId, { scale: [1, Math.max(0.001, (residents ?? people).shutterDrop), 1] });
      const lp = people.guard.lantern;
      moving.write(lanternId, { position: lp, rotation: yawQ(people.guard.yaw) });
      lamps.fields.position.set(guardLamp, lp[0], lp[1] + 0.05, lp[2]);
      lamps.fields.intensity.set(guardLamp, lp[1] > -40 && !model.guardGone ? 2.2 * (0.92 + Math.sin(seconds * 13) * 0.03 + Math.sin(seconds * 7.3) * 0.05) : 0);
      const tp = (residents ?? people).torch;
      lamps.fields.position.set(torchLamp, tp.position[0], tp.position[1], tp.position[2]);
      lamps.fields.aim.set(torchLamp, tp.aim[0], tp.aim[1], tp.aim[2]);
      lamps.fields.intensity.set(torchLamp, tp.on ? 16 : 0);
      mark('people');

      // Every write above lands now: lamps, the guard's lantern and the torches this frame, not the next
      if (heroTrees && !document.body.hasAttribute('data-starting')) heroTrees.update(eyeAt, frame.dt);
      vegetation.populateAround(eyeAt[0], eyeAt[2], view.pose.yaw, frame.dt);
      lamps.flush();

      for (const set of staticSets) set.flush();
      moving.flush(frame);

      for (const group of population) group.flush(frame);

      for (const animal of animals) animal.actor?.flush(frame);
      herd?.flush(frame);
      dholes?.flush(frame);
      mark('flush');

      if (bench.on && performance.now() - bench.since > 190) {
        if (bench.step + 1 < BENCHED.length * 2) {
          bench.step++;
          bench.since = performance.now();
          test.skip = bench.step % 2 ? drawnNames.indexOf(BENCHED[(bench.step - 1) / 2]!) : -1;
        } else {
          bench.on = false;
          test.skip = -1;

          const avg = (k: number) => { const g = bench.sums.get(k);

 return g && g[1] ? g[0] / g[1] : NaN; };

          const wholes: number[] = [];

          for (let k = 0; k < BENCHED.length; k++) {
            const value = avg(2 * k);

            if (!Number.isNaN(value)) wholes.push(value);
          }

          const whole = wholes.reduce((a, b) => a + b, 0) / Math.max(1, wholes.length);
          bench.table = `all ${whole.toFixed(2)} | ` + BENCHED.map((n, k) => [n, avg(2 * k) - avg(2 * k + 1)] as const).sort((a, b) => b[1] - a[1]).map(([n, d]) => `${n} ${d.toFixed(2)}`).join(', ');
          console.log('bench', bench.table);
        }
      }

      const steps = sim.update(frame.dt);

      if (bench.on || profile || test.pinResolution) detail.scale = 1;
      else detail.update(frame);
      const compute = frame.encoder.beginComputePass({ timestampWrites: opening.writes() });
      cells.sort(compute);
      nearGrass.select(compute);
      // Shadows: the lamps' never change; the moon's near cascade draws every frame (people walk,
      // leaves sway), the far one every third frame from a held place, so culling skips the rest
      shadowFrame++;
      light.shadow.prepare({ redraw: (cascade) => cascade === 0 || shadowFrame % 3 === 0 });
      light.pointShadow.prepare({ redraw: () => false });

      for (const c of culled) c.cull(compute);

      for (const group of population) group.animate(compute, seconds);

      for (const animal of animals) animal.actor?.animate(compute, seconds);
      herd?.animate(compute, seconds);
      dholes?.animate(compute, seconds);
      air.spawn(compute);

      for (let i = 0; i < steps; i++) air.step(compute);
      air.compact(compute, sim.ahead);
      compute.end();
      mark('compute');

      screen.fit();
      early.fit();

      if (look.occlusion) prepass.record(frame, keep(early_), { timestampWrites: preTime.writes() });
      occlusion.record(frame, { timestampWrites: aoTime.writes() });
      mark('r.ao');
      light.shadow.record(frame, keep(moonCast), { timestampWrites: moonTime.writes() });
      mark('r.moon');
      light.pointShadow.record(frame, keep(lampCast), { timestampWrites: lampTime.writes() });
      mark('r.lamps');
      pond.record(frame, keep(mirrored));
      scene.record(frame, test.skip >= 0 ? drawn.filter((_, i) => i !== test.skip) : look.props ? drawn : drawn.filter((x) => x !== thingsDrawn), { timestampWrites: sceneTime.writes() });
      resolved.record(frame, resolveSurface);
      mark('r.scene');
      chooseHalos();
      mist.record(frame, seconds);
      aa.record(frame, { timestampWrites: aaTime.writes() });
      eye.record(frame, test.exposureSeconds === undefined ? undefined : { dt: test.exposureSeconds });
      glow.record(frame, { timestampWrites: glowTime.writes() });
      const copy = shots.view(surface.width, surface.height, test.offscreen);

      // Offscreen, the picture goes only into our own texture; otherwise a requested picture is a second copy of the frame
      final.record(frame, test.offscreen ? copy! : surface.view(frame), { timestampWrites: closing.writes() });

      if (copy) {
        if (!test.offscreen) final.record(frame, copy);
        frame.afterSubmit(() => void shots.copy());
      }

      gpu.capture(frame);
      mark('r.post');
      cpuFrames++;
    },
    destroy() {
      input.abort();
      disposed = true;
      heroTrees?.destroy();

      for (const animal of animals) animal.actor?.destroy();
      herd?.destroy();
      dholes?.destroy();

      for (const made of [shots, tex, gpu, resolved, screen, early, occlusion, lamps, cells, light, aa, built, props, flames, moving, vegetation, wind, nearGrass, landTex, trailTex, ...population, discRadius.buffer, pool, propPool, pond, air, glow, mist, eye]) made.destroy();
    },
  };
}
