// Everything the map draws and lets you select, as plain data. Each feature is read from the
// content or World export the game itself builds from (never a copy of its numbers), so the map
// cannot drift from the game. A feature says what it is, where it comes from, whether the map can
// move it and how to jump to it in the game. Nothing here draws or touches the DOM.

import { SPOTS, spotAt } from '../content/viewpoints.ts';
import { MOVES } from '../content/placement-moves.ts';
import { TUNING } from '../content/tuning.ts';
import { COMPOUND, BANYAN, PADDY, POND, ROAD } from '../content/world.ts';
import { RUNS } from '../game/presets.ts';
import { CHURCH, GROVES, LANES, MOSQUE, PLOTS, SCHOOL, SCHOOL_PATH } from '../world/town/town.ts';
import { pondR, roadZ } from '../world/terrain.ts';
import { BRIDGE } from '../world/trail/bridge.ts';
import { BUNGALOW } from '../world/trail/bungalow.ts';
import { GLADE, BROOKS, SHRINES } from '../world/trail/jungle.ts';
import { MACHANS } from '../world/trail/machan.ts';
import { RIVER, WATER_HALF, riverPoint } from '../world/trail/river.ts';
import { FALLS, SITES } from '../world/trail/trail-sites.ts';
import { TRAIL_LENGTH, trailAt } from '../world/trail/trail.ts';
import { SPAN, VEHICLES } from '../content/traffic.ts';
import type { Plan } from '../content/npc-plans.ts';
import { viewpointPosition } from './edits.ts';

export type XZ = [number, number];

/** What the map draws for a feature. `yaw` turns a rectangle the way the game's plot frame does. */
export type Geometry =
  | { kind: 'point'; at: XZ; /** Which way the camera faces, as the game's yaw (0 faces -z). */ yaw?: number }
  | { kind: 'rect'; at: XZ; hx: number; hz: number; yaw: number }
  | { kind: 'circle'; at: XZ; r: number }
  | { kind: 'polygon'; pts: XZ[] }
  | { kind: 'line'; pts: XZ[]; width: number };

/** The layers the map can show. `terrain`, `canopy` and `understory` have no features: they are the ground and the planting rows. */
export const LAYERS = ['terrain', 'canopy', 'understory', 'water', 'paths', 'town', 'props', 'viewpoints', 'encounters', 'npcs', 'vehicles', 'player'] as const;

export type LayerId = typeof LAYERS[number];

/** How a move is saved: in place in viewpoints.ts, or as an entry in placement-moves.json. */
export type Mover = { how: 'viewpoint'; key: string } | { how: 'move'; id: string };

/** What a feature is. The list names it, the map picks its symbol from it. */
export type FeatureKind =
  | 'viewpoint' | 'encounter' | 'dholes' | 'herd'
  | 'temple' | 'church' | 'mosque' | 'school' | 'house' | 'bungalow' | 'grove'
  | 'pond' | 'paddy' | 'river' | 'brook'
  | 'road' | 'lane' | 'trail'
  | 'bridge' | 'site' | 'falls' | 'machan' | 'shrine' | 'banyan'
  | 'walker' | 'standing' | 'vehicle';

export interface Feature {
  /** Stable and resolvable from the code: see docs/map.md. */
  id: string;
  kind: FeatureKind;
  layer: LayerId;
  name: string;
  detail: string;
  /** Whether a house has its lights on, for drawing. */
  lit?: boolean;
  /** The file that holds the authored value, or the rule that derives it. */
  source: string;
  /** Where in that code this exact thing is: an expression an agent can search for. */
  find: string;
  geometry: Geometry;
  /** Null when the map cannot move it; `why` then says what to change instead. */
  mover: Mover | null;
  why?: string;
  /** Query parameters that open the game at it: a named preset or encounter, or a free camera. */
  jump: { preset: string } | { encounter: string } | { yaw: number };
}

/** Where the world lies, in metres: the distant forest that rings it fills ±430 m. */
export const BOUNDS = { x0: -450, x1: 450, z0: -450, z1: 450 };

function sample(from: number, to: number, step: number, at: (s: number) => XZ): XZ[] {
  const out: XZ[] = [];

  for (let s = from; s < to; s += step) out.push(at(s));
  out.push(at(to));

  return out;
}

const hasMove = (id: string) => id in MOVES;

function trailPoint(s: number): XZ {
  const p = trailAt(s);

  return [p.x, p.z];
}

/**
 * A person's id is who they are and which of that person's plans it is (`npc:tea_m01:1`), so
 * reordering other people's plans does not rename theirs. Plans are in the order rawPlans() and
 * homePlans() write them.
 */
export function planIds(plans: readonly Plan[]) {
  const seen = new Map<string, number>();

  return plans.map(plan => {
    const n = seen.get(plan.who) ?? 0;
    seen.set(plan.who, n + 1);

    return { id: `npc:${plan.who}:${n}`, n, plan };
  });
}

/** Every feature, from the content modules and the baked NPC plans. `viewpoints` is the text of src/content/viewpoints.ts. */
export function collectFeatures(plans: readonly Plan[], viewpoints: string): Feature[] {
  const out: Feature[] = [];

  /** A feature the map cannot move: `why` says what to change instead. */
  const fixedFeature = (f: Omit<Feature, 'mover' | 'why'>, why: string) => out.push({ ...f, mover: null, why });

  for (const [key, spot] of Object.entries(SPOTS)) {
    const [x, z, yaw] = spot.at;
    const literal: Mover | null = viewpointPosition(viewpoints, key) ? { how: 'viewpoint', key } : null;

    const view: Feature = {
      id: 'viewpoint:' + key, kind: 'viewpoint', layer: 'viewpoints', name: spot.name, detail: `Viewpoint ${key} · shot ${spot.shot}`,
      source: 'src/content/viewpoints.ts', find: `SPOTS[${JSON.stringify(key)}]`, geometry: { kind: 'point', at: [x, z], yaw },
      mover: literal, jump: { preset: key },
    };

    if (!literal) view.why = 'Its position is computed from the bungalow, not written as numbers.';
    out.push(view);
  }

  for (const [key, run] of Object.entries<{ id: string; name: string; spot?: string }>(RUNS)) {
    const spot = run.spot === undefined ? undefined : spotAt(run.spot);

    if (!spot) continue;
    fixedFeature({
      id: 'encounter:' + run.id, kind: 'encounter', layer: 'encounters', name: run.name, detail: `Encounter ${run.id} · starts at viewpoint ${run.spot}`,
      source: 'src/game/presets.ts', find: `RUNS[${JSON.stringify(key)}] (id '${run.id}')`, geometry: { kind: 'point', at: [spot.at[0], spot.at[1]], yaw: spot.at[2] }, jump: { encounter: run.id },
    }, `It starts where viewpoint ${run.spot} stands. Move that viewpoint.`);
  }

  const pack = SPOTS['2'];
  fixedFeature({
    id: 'dholes:pack', kind: 'dholes', layer: 'encounters', name: 'Dhole pack', detail: `${TUNING.dholes.size[0]} to ${TUNING.dholes.size[1]} dogs cross the path about ${TUNING.dholes.crossing.ahead[0]} to ${TUNING.dholes.crossing.ahead[1]} m ahead of you`,
    source: 'src/content/tuning.ts', find: 'TUNING.dholes (ring drawn at SPOTS["2"])', geometry: { kind: 'circle', at: [pack.at[0], pack.at[1]], r: TUNING.dholes.crossing.reach }, jump: { encounter: 'dhole-pack' },
  }, 'The pack crosses the path ahead of you wherever you walk in the wild forest, in file from one side to the other; this ring is how far either side of the crossing it starts and ends, here at the path before the bridge.');
  fixedFeature({
    id: 'herd:glade', kind: 'herd', layer: 'encounters', name: 'Elephant herd', detail: `The cow, her sister and the calf feed in this glade, ${GLADE.r * 2} m across, ${Math.round(GLADE.along)} m along the trail`,
    source: 'src/world/trail/jungle.ts', find: 'GLADE', geometry: { kind: 'circle', at: [GLADE.x, GLADE.z], r: GLADE.r }, jump: { encounter: 'herd-warning' },
  }, 'A rule picks the glade: the flattest ground beside the trail 715 to 745 m along.');

  fixedFeature({
    id: 'building:temple', kind: 'temple', layer: 'town', name: 'Temple', detail: 'The temple compound: its cloister, shrine and offering stone', source: 'src/content/world.ts', find: 'COMPOUND',
    geometry: { kind: 'rect', at: [0, (COMPOUND.z0 + COMPOUND.z1) / 2], hx: COMPOUND.x, hz: (COMPOUND.z1 - COMPOUND.z0) / 2, yaw: 0 }, jump: { yaw: Math.PI },
  }, 'The temple is built around fixed constants in world.ts.');

  for (const [id, kind, name, place] of [['church', 'church', 'Church', CHURCH], ['mosque', 'mosque', 'Mosque', MOSQUE], ['school', 'school', 'L.P. school', SCHOOL]] as const) {
    out.push({
      id: 'building:' + id, kind, layer: 'town', name, detail: `${name} and its walled grounds${hasMove(id) ? ' · moved' : ''}`, source: 'src/content/placement-moves.json', find: `${id.toUpperCase()} in src/world/town/town.ts`,
      geometry: { kind: 'rect', at: [place.x, place.z], hx: place.hx, hz: place.hz, yaw: 0 }, mover: { how: 'move', id }, jump: { yaw: place.yaw },
    });
  }

  PLOTS.forEach((p, i) => {
    out.push({
      lit: p.lit, id: 'building:house:' + i, kind: 'house', layer: 'town', name: `${p.kind} house`, detail: `${p.faith} ${p.kind} house ${i}${p.lit ? ', lit' : ', dark'}${hasMove('house:' + i) ? ' · moved' : ''}`,
      source: 'src/content/placement-moves.json', find: `PLOTS[${i}] in src/world/town/town.ts`, geometry: { kind: 'rect', at: [p.x, p.z], hx: p.w, hz: p.d, yaw: p.yaw }, mover: { how: 'move', id: 'house:' + i }, jump: { yaw: p.yaw },
    });
  });

  GROVES.forEach((g, i) => fixedFeature({
    id: 'grove:' + i, kind: 'grove', layer: 'town', name: `${g.kind} grove`, detail: `Planted rows of ${g.kind}`, source: 'src/world/town/town.ts', find: `GROVES[${i}]`,
    geometry: { kind: 'rect', at: [g.x, g.z], hx: g.hx, hz: g.hz, yaw: g.yaw }, jump: { yaw: 0 },
  }, 'Laid out by GROVES in town.ts.'));
  fixedFeature({
    id: 'prop:banyan', kind: 'banyan', layer: 'props', name: 'Temple banyan', detail: 'The great tree beside the temple wall', source: 'src/content/world.ts', find: 'BANYAN',
    geometry: { kind: 'point', at: [BANYAN[0], BANYAN[2]] }, jump: { yaw: 0 },
  }, 'Fixed in world.ts.');
  fixedFeature({
    id: 'building:bungalow', kind: 'bungalow', layer: 'town', name: 'Forest bungalow', detail: 'The bungalow at the end of the trail, with its veranda, yard and outhouse', source: 'src/content/bungalow-placement.json', find: 'BUNGALOW in src/world/trail/bungalow.ts',
    geometry: { kind: 'rect', at: [BUNGALOW.x, BUNGALOW.z], hx: 7, hz: 5.5, yaw: BUNGALOW.yaw }, jump: { yaw: BUNGALOW.yaw },
  }, 'Placed against the clearing by bungalow-placement.json.');

  const pond: XZ[] = Array.from({ length: 48 }, (_, i): XZ => {
    const a = (i / 48) * Math.PI * 2;

    return [POND.x + Math.cos(a) * pondR(a), POND.z + Math.sin(a) * pondR(a)];
  });

  fixedFeature({
    id: 'water:pond', kind: 'pond', layer: 'water', name: 'Temple tank', detail: 'The pond east of the compound, with the bathing ghat on its west', source: 'src/content/world.ts', find: 'POND, pondR() in src/world/terrain.ts',
    geometry: { kind: 'polygon', pts: pond }, jump: { yaw: Math.PI / 2 },
  }, 'The pond is part of the terrain.');
  fixedFeature({
    id: 'water:paddy', kind: 'paddy', layer: 'water', name: 'Paddy fields', detail: 'The flooded paddy where the valley opens out west of the town', source: 'src/content/world.ts', find: 'PADDY',
    geometry: { kind: 'polygon', pts: Array.from({ length: 48 }, (_, i): XZ => [PADDY.x + Math.cos((i / 48) * Math.PI * 2) * PADDY.rx, PADDY.z + Math.sin((i / 48) * Math.PI * 2) * PADDY.rz]) }, jump: { preset: 'F' },
  }, 'Fixed in world.ts.');
  fixedFeature({
    id: 'water:river', kind: 'river', layer: 'water', name: 'River', detail: 'The river the bridge crosses', source: 'src/generated/river.gen.ts', find: 'RIVER, riverPoint() in src/world/trail/river.ts',
    geometry: { kind: 'line', pts: sample(-RIVER.length / 2, RIVER.length / 2, 4, s => riverPoint(s)), width: WATER_HALF * 2 }, jump: { preset: '3' },
  }, 'Generated by tools/river/make.ts.');
  BROOKS.forEach((b, i) => fixedFeature({
    id: 'water:brook:' + i, kind: 'brook', layer: 'water', name: `Brook ${i + 1}`, detail: `A brook crossing the trail ${b.along} m along`, source: 'src/world/trail/jungle.ts', find: `BROOKS[${i}]`,
    geometry: { kind: 'line', pts: b.pts.map(([x, z]): XZ => [x, z]), width: 1.6 }, jump: { yaw: 0 },
  }, 'Traced down the land from where the trail crosses it.'));

  fixedFeature({
    id: 'path:road', kind: 'road', layer: 'paths', name: 'Town road', detail: 'The road along the temple front, where the bus, auto and scooter run', source: 'src/world/terrain.ts', find: 'roadZ(x), ROAD',
    geometry: { kind: 'line', pts: sample(-140, 150, 5, (x): XZ => [x, roadZ(x)]), width: ROAD.half * 2 }, jump: { yaw: 0 },
  }, 'The road follows roadZ().');
  LANES.forEach((l, i) => fixedFeature({
    id: 'path:lane:' + i, kind: 'lane', layer: 'paths', name: `Lane ${i + 1}`, detail: 'A murram lane up into the hills', source: 'src/world/town/town.ts', find: `LANES[${i}]`,
    geometry: { kind: 'line', pts: l.pts, width: l.half * 2 }, jump: { yaw: 0 },
  }, 'Authored in LANES.'));
  fixedFeature({
    id: 'path:school', kind: 'lane', layer: 'paths', name: 'School path', detail: 'The murram path from the tharavad lane to the school gate', source: 'src/world/town/town.ts', find: 'SCHOOL_PATH',
    geometry: { kind: 'line', pts: SCHOOL_PATH.pts, width: SCHOOL_PATH.half * 2 }, jump: { yaw: 0 },
  }, 'Authored in SCHOOL_PATH.');
  fixedFeature({
    id: 'path:trail', kind: 'trail', layer: 'paths', name: 'Forest trail', detail: `The forest path, ${Math.round(TRAIL_LENGTH)} m from the temple road to the bungalow`, source: 'src/generated/trail.gen.ts', find: 'TRAIL_POINTS, trailAt() in src/world/trail/trail.ts',
    geometry: { kind: 'line', pts: sample(0, TRAIL_LENGTH, 6, s => trailPoint(s)), width: 2.4 }, jump: { yaw: 0 },
  }, 'Generated by tools/trail/make.ts.');

  const along = (t: number): XZ => [BRIDGE.x + Math.sin(BRIDGE.heading) * t, BRIDGE.z + Math.cos(BRIDGE.heading) * t];
  fixedFeature({
    id: 'prop:bridge', kind: 'bridge', layer: 'props', name: 'Bridge', detail: 'The footbridge over the river', source: 'src/world/trail/bridge.ts', find: 'BRIDGE',
    geometry: { kind: 'line', pts: [along(-BRIDGE.a), along(BRIDGE.b)], width: BRIDGE.half * 2 }, jump: { preset: '3' },
  }, 'Placed on the trail 520 m along.');

  const sites: [keyof typeof SITES, string][] = [
    ['tower', 'Watchtower'], ['board', 'Elephant warning board'], ['torn', 'Torn bamboo'], ['tusked', 'Tusked tree'], ['lick', 'Salt lick'],
    ['fig', 'Fig shrine'], ['clawed', 'Claw marks'], ['hide', "Hunter's hide"], ['log', 'Glowing log'],
  ];

  for (const [key, name] of sites) {
    const s = SITES[key];
    fixedFeature({ id: 'prop:site:' + key, kind: 'site', layer: 'props', name, detail: 'A place beside the forest path', source: 'src/world/trail/trail-sites.ts', find: `SITES.${key}`, geometry: { kind: 'point', at: [s.x, s.z] }, jump: { yaw: 0 } }, 'Placed along the trail by trail-sites.ts.');
  }

  fixedFeature({ id: 'prop:falls', kind: 'falls', layer: 'props', name: 'Falls pool', detail: 'Where the last brook drops', source: 'src/world/trail/trail-sites.ts', find: 'FALLS', geometry: { kind: 'circle', at: [FALLS.pool[0], FALLS.pool[1]], r: FALLS.r }, jump: { preset: 'U' } }, 'Found on the steepest drop of the brook.');
  MACHANS.forEach((m, i) => fixedFeature({ id: 'prop:machan:' + i, kind: 'machan', layer: 'props', name: `Machan ${i + 1}`, detail: `A watching platform ${Math.round(m.along)} m along`, source: 'src/world/trail/machan.ts', find: `MACHANS[${i}]`, geometry: { kind: 'point', at: [m.x, m.z], yaw: m.yaw }, jump: { yaw: m.yaw } }, 'Placed beside the trail by machan.ts.'));
  SHRINES.forEach((s, i) => fixedFeature({ id: 'prop:shrine:' + i, kind: 'shrine', layer: 'props', name: `Wayside ${s.kind}`, detail: `A ${s.kind} shrine ${s.along} m along`, source: 'src/world/trail/jungle.ts', find: `SHRINES[${i}]`, geometry: { kind: 'point', at: [s.x, s.z], yaw: s.yaw }, jump: { yaw: s.yaw } }, 'Placed beside the trail by jungle.ts.'));

  for (const { id, n, plan: p } of planIds(plans)) {
    const find = `the ${n + 1}${['st', 'nd', 'rd'][n] ?? 'th'} plan for '${p.who}' in rawPlans() in src/content/npc-plans.ts (and npc-homes.ts)`;

    if (p.kind === 'walk') {
      fixedFeature({
        id, kind: 'walker', layer: 'npcs', name: `${p.who} walking`, detail: `${p.who} walks ${p.loop ? 'a loop' : 'there and back'} at ${p.speed} m/s${p.watcher ? ' · the forest guard' : ''}`, source: 'src/content/npc-plans.ts', find,
        geometry: { kind: 'line', pts: p.route.map(([x, z]): XZ => [x, z]), width: 0.8 }, jump: { yaw: 0 },
      }, 'Routes are written in npc-plans.ts, then walked round the solid world.');
    } else {
      fixedFeature({
        id, kind: 'standing', layer: 'npcs', name: `${p.who} · ${p.clip}`, detail: `${p.who} stays here${p.indoors ? ', indoors' : ''}`, source: 'src/content/npc-plans.ts', find,
        geometry: { kind: 'point', at: [p.at[0], p.at[1]], yaw: p.yaw }, jump: { yaw: p.yaw },
      }, 'Placed by npc-plans.ts or npc-homes.ts.');
    }
  }

  for (const v of VEHICLES) {
    fixedFeature({
      id: 'vehicle:' + v.kind, kind: 'vehicle', layer: 'vehicles', name: `${v.kind} route`, detail: `The ${v.kind} runs ${v.dir > 0 ? 'east' : 'west'} at ${v.cruise} m/s along the road, its first run ${v.start} s in`, source: 'src/content/traffic.ts', find: `VEHICLES entry with kind '${v.kind}'`,
      geometry: { kind: 'line', pts: sample(-SPAN / 2, SPAN / 2, 5, (x): XZ => [x, roadZ(x) - v.dir * v.lane]), width: v.half[0] * 2 }, jump: { yaw: v.dir > 0 ? -Math.PI / 2 : Math.PI / 2 },
    }, 'Vehicles follow roadZ() at their lane offset.');
  }

  return out;
}

/** The geometry after a drag put its anchor at `to`. Lines have no anchor and stay put. */
export function shifted(geometry: Geometry, to: XZ): Geometry {
  return geometry.kind === 'line' || geometry.kind === 'polygon' ? geometry : { ...geometry, at: to };
}

/** The place a feature stands: its anchor, or the middle of a line. */
export function anchorOf(geometry: Geometry): XZ {
  if (geometry.kind === 'polygon') {
    const n = geometry.pts.length;

    return [geometry.pts.reduce((sum, p) => sum + p[0], 0) / n, geometry.pts.reduce((sum, p) => sum + p[1], 0) / n];
  }

  if (geometry.kind !== 'line') return geometry.at;
  const mid = geometry.pts[Math.floor(geometry.pts.length / 2)]!;

  return [mid[0], mid[1]];
}

/** A rectangle's four corners in the world, in the game's plot frame (`plotPoint` in town.ts). */
export function corners(r: Extract<Geometry, { kind: 'rect' }>): XZ[] {
  const c = Math.cos(r.yaw), s = Math.sin(r.yaw);

  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([u, v]): XZ => [r.at[0] + u * r.hx * c + v * r.hz * s, r.at[1] - u * r.hx * s + v * r.hz * c]);
}

const cm = (n: number) => Math.round(n * 100) / 100;

/** The query string that opens the game at a feature: its preset or encounter, or, once it has moved and is not yet saved, a free camera at `at`. */
export function jumpHref(feature: Feature, at: XZ, moved: boolean, seed = 42): string {
  const params = new URLSearchParams({ seed: String(seed) });
  const { jump } = feature;

  if ('preset' in jump && !moved) params.set('preset', jump.preset);
  else if ('encounter' in jump && !moved) params.set('encounter', jump.encounter);
  else {
    const spot = feature.id.startsWith('viewpoint:') ? spotAt(feature.id.slice('viewpoint:'.length)) : undefined;
    const yaw = feature.geometry.kind === 'point' && feature.geometry.yaw !== undefined ? feature.geometry.yaw : 'yaw' in jump ? jump.yaw : 0;
    params.set('at', [at[0], at[1], yaw, spot?.at[3] ?? 0.05, spot?.at[4] ?? 1.62].map(cm).join(','));
  }

  return '/?' + params;
}

/** Open the game on bare ground, facing north. */
export function jumpToPoint(at: XZ, seed = 42) {
  return `/?seed=${seed}&at=${cm(at[0])},${cm(at[1])},0,0.05,1.62`;
}
