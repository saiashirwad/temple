// Everything the map draws and lets you select, as plain data. Each feature is read from the
// content or World export the game itself builds from (never a copy of its numbers), so the map
// cannot drift from the game. A feature says what it is, where it comes from, whether the map can
// move it and how to jump to it in the game. Nothing here draws or touches the DOM.

import { SPOTS, spotAt } from '../content/viewpoints.ts';
import { MOVES } from '../content/placement-moves.ts';
import { TUNING } from '../content/tuning.ts';
import { COMPOUND, BANYAN, POND, ROAD } from '../content/world.ts';
import { RUNS } from '../game/presets.ts';
import { CHURCH, GROVES, LANES, MOSQUE, PLOTS, SCHOOL, SCHOOL_PATH } from '../world/town/town.ts';
import { roadZ } from '../world/terrain.ts';
import { BRIDGE } from '../world/trail/bridge.ts';
import { BUNGALOW } from '../world/trail/bungalow.ts';
import { GLADE, BROOKS, SHRINES } from '../world/trail/jungle.ts';
import { MACHANS } from '../world/trail/machan.ts';
import { RIVER, riverPoint } from '../world/trail/river.ts';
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
  | { kind: 'line'; pts: XZ[]; width: number };

export const LAYERS = ['paths', 'town', 'props', 'viewpoints', 'encounters', 'npcs', 'vehicles', 'trees', 'far', 'plants', 'player'] as const;

export type LayerId = typeof LAYERS[number];

/** How a move is saved: in place in viewpoints.ts, or as an entry in placement-moves.json. */
export type Mover = { how: 'viewpoint'; key: string } | { how: 'move'; id: string };

export interface Feature {
  id: string;
  layer: LayerId;
  name: string;
  detail: string;
  /** The file that holds the authored value, or the rule that derives it. */
  source: string;
  geometry: Geometry;
  /** Null when the map cannot move it; `why` then says what to change instead. */
  mover: Mover | null;
  why?: string;
  /** Query parameters that open the game at it: a named preset or encounter, or a free camera. */
  jump: { preset: string } | { encounter: string } | { yaw: number };
}

/** Where the world lies, in metres: the distant forest that rings it fills ±430 m. */
export const BOUNDS = { x0: -450, x1: 450, z0: -450, z1: 450 };

const fixed = (why: string) => ({ mover: null, why });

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

/** Every feature, from the content modules and the baked NPC plans. `viewpoints` is the text of src/content/viewpoints.ts. */
export function collectFeatures(plans: readonly Plan[], viewpoints: string): Feature[] {
  const out: Feature[] = [];

  for (const [key, spot] of Object.entries(SPOTS)) {
    const [x, z, yaw] = spot.at;
    const literal: Mover | null = viewpointPosition(viewpoints, key) ? { how: 'viewpoint', key } : null;

    const view: Feature = {
      id: 'viewpoint:' + key, layer: 'viewpoints', name: spot.name, detail: `Viewpoint ${key} · shot ${spot.shot}`,
      source: 'src/content/viewpoints.ts', geometry: { kind: 'point', at: [x, z], yaw },
      mover: literal, jump: { preset: key },
    };

    if (!literal) view.why = 'Its position is computed from the bungalow, not written as numbers.';
    out.push(view);
  }

  for (const run of Object.values<{ id: string; name: string; spot?: string }>(RUNS)) {
    const spot = run.spot === undefined ? undefined : spotAt(run.spot);

    if (!spot) continue;
    out.push({
      id: 'encounter:' + run.id, layer: 'encounters', name: run.name, detail: `Encounter ${run.id} · starts at viewpoint ${run.spot}`,
      source: 'src/game/presets.ts', geometry: { kind: 'point', at: [spot.at[0], spot.at[1]], yaw: spot.at[2] },
      ...fixed(`It starts where viewpoint ${run.spot} stands. Move that viewpoint.`), jump: { encounter: run.id },
    });
  }

  const pack = SPOTS['2'];
  out.push({
    id: 'dholes:pack', layer: 'encounters', name: 'Dhole pack', detail: `Three or four dogs turn up about ${TUNING.dholes.spawnDist} m from you`,
    source: 'src/content/tuning.ts', geometry: { kind: 'circle', at: [pack.at[0], pack.at[1]], r: TUNING.dholes.spawnDist },
    ...fixed('The pack comes from behind you wherever you walk; this ring is where it starts at the path before the bridge.'), jump: { encounter: 'dhole-pack' },
  });
  out.push({
    id: 'herd:glade', layer: 'encounters', name: 'Elephant herd', detail: `The cow, her sister and the calf feed in this glade, ${GLADE.r * 2} m across, ${Math.round(GLADE.along)} m along the trail`,
    source: 'src/world/trail/jungle.ts', geometry: { kind: 'circle', at: [GLADE.x, GLADE.z], r: GLADE.r },
    ...fixed('A rule picks the glade: the flattest ground beside the trail 715 to 745 m along.'), jump: { encounter: 'herd-warning' },
  });

  out.push({
    id: 'building:temple', layer: 'town', name: 'Temple', detail: 'The temple compound: its cloister, shrine and offering stone', source: 'src/content/world.ts',
    geometry: { kind: 'rect', at: [0, (COMPOUND.z0 + COMPOUND.z1) / 2], hx: COMPOUND.x, hz: (COMPOUND.z1 - COMPOUND.z0) / 2, yaw: 0 }, ...fixed('The temple is built around fixed constants in world.ts.'), jump: { yaw: Math.PI },
  });

  for (const [id, name, place] of [['church', 'Church', CHURCH], ['mosque', 'Mosque', MOSQUE], ['school', 'L.P. school', SCHOOL]] as const) {
    out.push({
      id: 'building:' + id, layer: 'town', name, detail: `${name} and its walled grounds${hasMove(id) ? ' · moved' : ''}`, source: 'src/content/placement-moves.json',
      geometry: { kind: 'rect', at: [place.x, place.z], hx: place.hx, hz: place.hz, yaw: 0 }, mover: { how: 'move', id }, jump: { yaw: place.yaw },
    });
  }

  PLOTS.forEach((p, i) => {
    out.push({
      id: 'building:house:' + i, layer: 'town', name: `${p.kind} house`, detail: `${p.faith} ${p.kind} house ${i}${p.lit ? ', lit' : ', dark'}${hasMove('house:' + i) ? ' · moved' : ''}`,
      source: 'src/content/placement-moves.json', geometry: { kind: 'rect', at: [p.x, p.z], hx: p.w, hz: p.d, yaw: p.yaw }, mover: { how: 'move', id: 'house:' + i }, jump: { yaw: p.yaw },
    });
  });

  GROVES.forEach((g, i) => out.push({
    id: 'grove:' + i, layer: 'town', name: `${g.kind} grove`, detail: `Planted rows of ${g.kind}`, source: 'src/world/town/town.ts',
    geometry: { kind: 'rect', at: [g.x, g.z], hx: g.hx, hz: g.hz, yaw: g.yaw }, ...fixed('Laid out by GROVES in town.ts.'), jump: { yaw: 0 },
  }));
  out.push({
    id: 'prop:pond', layer: 'town', name: 'Temple tank', detail: 'The pond east of the compound, with the bathing ghat on its west', source: 'src/content/world.ts',
    geometry: { kind: 'circle', at: [POND.x, POND.z], r: POND.r }, ...fixed('The pond is part of the terrain.'), jump: { yaw: Math.PI / 2 },
  });
  out.push({
    id: 'prop:banyan', layer: 'props', name: 'Temple banyan', detail: 'The great tree beside the temple wall', source: 'src/content/world.ts',
    geometry: { kind: 'point', at: [BANYAN[0], BANYAN[2]] }, ...fixed('Fixed in world.ts.'), jump: { yaw: 0 },
  });
  out.push({
    id: 'building:bungalow', layer: 'town', name: 'Forest bungalow', detail: 'The bungalow at the end of the trail, with its veranda, yard and outhouse', source: 'src/content/bungalow-placement.json',
    geometry: { kind: 'rect', at: [BUNGALOW.x, BUNGALOW.z], hx: 7, hz: 5.5, yaw: BUNGALOW.yaw }, ...fixed('Placed against the clearing by bungalow-placement.json.'), jump: { yaw: BUNGALOW.yaw },
  });

  out.push({
    id: 'path:road', layer: 'paths', name: 'Town road', detail: 'The road along the temple front, where the bus, auto and scooter run', source: 'src/world/terrain.ts',
    geometry: { kind: 'line', pts: sample(-140, 150, 5, (x): XZ => [x, roadZ(x)]), width: ROAD.half * 2 }, ...fixed('The road follows roadZ().'), jump: { yaw: 0 },
  });
  LANES.forEach((l, i) => out.push({
    id: 'path:lane:' + i, layer: 'paths', name: `Lane ${i + 1}`, detail: 'A murram lane up into the hills', source: 'src/world/town/town.ts',
    geometry: { kind: 'line', pts: l.pts, width: l.half * 2 }, ...fixed('Authored in LANES.'), jump: { yaw: 0 },
  }));
  out.push({
    id: 'path:school', layer: 'paths', name: 'School path', detail: 'The murram path from the tharavad lane to the school gate', source: 'src/world/town/town.ts',
    geometry: { kind: 'line', pts: SCHOOL_PATH.pts, width: SCHOOL_PATH.half * 2 }, ...fixed('Authored in SCHOOL_PATH.'), jump: { yaw: 0 },
  });
  out.push({
    id: 'path:trail', layer: 'paths', name: 'Forest trail', detail: `The forest path, ${Math.round(TRAIL_LENGTH)} m from the temple road to the bungalow`, source: 'src/generated/trail.gen.ts',
    geometry: { kind: 'line', pts: sample(0, TRAIL_LENGTH, 6, s => trailPoint(s)), width: 2.4 }, ...fixed('Generated by tools/trail/make.ts.'), jump: { yaw: 0 },
  });
  out.push({
    id: 'path:river', layer: 'paths', name: 'River', detail: 'The river the bridge crosses', source: 'src/generated/river.gen.ts',
    geometry: { kind: 'line', pts: sample(-RIVER.length / 2, RIVER.length / 2, 4, s => riverPoint(s)), width: 9 }, ...fixed('Generated by tools/river/make.ts.'), jump: { yaw: 0 },
  });
  BROOKS.forEach((b, i) => out.push({
    id: 'path:brook:' + i, layer: 'paths', name: `Brook ${i + 1}`, detail: `A brook crossing the trail ${b.along} m along`, source: 'src/world/trail/jungle.ts',
    geometry: { kind: 'line', pts: b.pts.map(([x, z]): XZ => [x, z]), width: 2 }, ...fixed('Traced down the land from where the trail crosses it.'), jump: { yaw: 0 },
  }));

  const along = (t: number): XZ => [BRIDGE.x + Math.sin(BRIDGE.heading) * t, BRIDGE.z + Math.cos(BRIDGE.heading) * t];
  out.push({
    id: 'prop:bridge', layer: 'props', name: 'Bridge', detail: 'The footbridge over the river', source: 'src/world/trail/bridge.ts',
    geometry: { kind: 'line', pts: [along(-BRIDGE.a), along(BRIDGE.b)], width: BRIDGE.half * 2 }, ...fixed('Placed on the trail 520 m along.'), jump: { preset: '3' },
  });

  const sites: [keyof typeof SITES, string][] = [
    ['tower', 'Watchtower'], ['board', 'Elephant warning board'], ['torn', 'Torn bamboo'], ['tusked', 'Tusked tree'], ['lick', 'Salt lick'],
    ['fig', 'Fig shrine'], ['clawed', 'Claw marks'], ['hide', "Hunter's hide"], ['log', 'Glowing log'],
  ];

  for (const [key, name] of sites) {
    const s = SITES[key];
    out.push({ id: 'prop:site:' + key, layer: 'props', name, detail: 'A place beside the forest path', source: 'src/world/trail/trail-sites.ts', geometry: { kind: 'point', at: [s.x, s.z] }, ...fixed('Placed along the trail by trail-sites.ts.'), jump: { yaw: 0 } });
  }

  out.push({ id: 'prop:falls', layer: 'props', name: 'Falls pool', detail: 'Where the last brook drops', source: 'src/world/trail/trail-sites.ts', geometry: { kind: 'circle', at: [FALLS.pool[0], FALLS.pool[1]], r: FALLS.r }, ...fixed('Found on the steepest drop of the brook.'), jump: { preset: 'U' } });
  MACHANS.forEach((m, i) => out.push({ id: 'prop:machan:' + i, layer: 'props', name: `Machan ${i + 1}`, detail: `A watching platform ${Math.round(m.along)} m along`, source: 'src/world/trail/machan.ts', geometry: { kind: 'point', at: [m.x, m.z], yaw: m.yaw }, ...fixed('Placed beside the trail by machan.ts.'), jump: { yaw: m.yaw } }));
  SHRINES.forEach((s, i) => out.push({ id: 'prop:shrine:' + i, layer: 'props', name: `Wayside ${s.kind}`, detail: `A ${s.kind} shrine ${s.along} m along`, source: 'src/world/trail/jungle.ts', geometry: { kind: 'point', at: [s.x, s.z], yaw: s.yaw }, ...fixed('Placed beside the trail by jungle.ts.'), jump: { yaw: s.yaw } }));

  plans.forEach((p, i) => {
    if (p.kind === 'walk') {
      out.push({
        id: 'npc:' + i, layer: 'npcs', name: `${p.who} walking`, detail: `${p.who} walks ${p.loop ? 'a loop' : 'there and back'} at ${p.speed} m/s${p.watcher ? ' · the forest guard' : ''}`, source: 'src/content/npc-plans.ts',
        geometry: { kind: 'line', pts: p.route.map(([x, z]): XZ => [x, z]), width: 0.8 }, ...fixed('Routes are written in npc-plans.ts, then walked round the solid world.'), jump: { yaw: 0 },
      });
    } else {
      out.push({
        id: 'npc:' + i, layer: 'npcs', name: `${p.who} · ${p.clip}`, detail: `${p.who} stays here${p.indoors ? ', indoors' : ''}`, source: 'src/content/npc-plans.ts',
        geometry: { kind: 'point', at: [p.at[0], p.at[1]], yaw: p.yaw }, ...fixed('Placed by npc-plans.ts or npc-homes.ts.'), jump: { yaw: p.yaw },
      });
    }
  });

  for (const v of VEHICLES) {
    out.push({
      id: 'vehicle:' + v.kind, layer: 'vehicles', name: `${v.kind} route`, detail: `The ${v.kind} runs ${v.dir > 0 ? 'east' : 'west'} at ${v.cruise} m/s along the road, its first run ${v.start} s in`, source: 'src/content/traffic.ts',
      geometry: { kind: 'line', pts: sample(-SPAN / 2, SPAN / 2, 5, (x): XZ => [x, roadZ(x) - v.dir * v.lane]), width: v.half[0] * 2 }, ...fixed('Vehicles follow roadZ() at their lane offset.'), jump: { yaw: v.dir > 0 ? -Math.PI / 2 : Math.PI / 2 },
    });
  }

  return out;
}

/** The geometry after a drag put its anchor at `to`. Lines have no anchor and stay put. */
export function shifted(geometry: Geometry, to: XZ): Geometry {
  return geometry.kind === 'line' ? geometry : { ...geometry, at: to };
}

/** The place a feature stands: its anchor, or the middle of a line. */
export function anchorOf(geometry: Geometry): XZ {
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
