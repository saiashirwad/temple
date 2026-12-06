// The map's Model: what the page is showing and doing, as plain data, and one pure `update` from a
// Command to the next Model (the Elm pattern the game itself follows). Pointer and keys reach it
// as Commands from the view in Map.svelte; saving, copying and jumping are done by the view from
// what the Model holds. No DOM, canvas or fetch in here, so the whole interaction is testable.

import type { LayerId, XZ } from './features.ts';
import { sameSelection, toggled, union, type Selection } from './ids.ts';

export interface View {
  /** The world point at the middle of the screen. */
  x: number;
  z: number;
  /** Metres per screen pixel. */
  mpp: number;
}

/** What a pointer press landed on, worked out by the view from the features it can see. */
export interface Hit {
  selection: Selection;
  /** The anchor to drag when the map may move it. */
  anchor: XZ | null;
}

/** Plain drag pans. `box` draws a rectangle; holding shift does the same from the pan tool. */
export type Tool = 'pan' | 'box';

type Gesture =
  | { kind: 'pan'; grab: XZ; click: Hit | null; moved: boolean }
  | { kind: 'box'; from: XZ; to: XZ; additive: boolean; click: Hit | null; moved: boolean }
  | { kind: 'drag'; id: string; from: XZ; offset: XZ; moved: boolean };

export interface MapModel {
  view: View;
  size: { w: number; h: number };
  layers: Record<LayerId, boolean>;
  tool: Tool;
  /** The things selected, in the order they were picked. */
  selected: Selection[];
  gesture: Gesture | null;
  /** Whether dragging moves a movable thing. Off, the map only selects. */
  editing: boolean;
  /** Anchors moved on the map and not yet saved, by feature id. */
  moves: Record<string, XZ>;
  /** Where the game says the player is, when a game tab has told the map. */
  player: { at: XZ; yaw: number } | null;
  status: { kind: 'idle' | 'saving' | 'error'; text: string };
}

export type Command =
  | { kind: 'resize'; w: number; h: number }
  | { kind: 'wheel'; sx: number; sy: number; deltaY: number }
  | { kind: 'down'; sx: number; sy: number; hit: Hit | null; shift: boolean }
  | { kind: 'move'; sx: number; sy: number }
  /** `inBox` is what the view found inside the rectangle, when the press was a box. */
  | { kind: 'up'; inBox?: Selection[] }
  | { kind: 'toggle'; layer: LayerId }
  | { kind: 'tool'; tool: Tool }
  | { kind: 'select'; selections: Selection[] }
  | { kind: 'deselect'; selection: Selection }
  | { kind: 'clear' }
  | { kind: 'focus'; at: XZ; mpp: number }
  | { kind: 'edit'; on: boolean }
  | { kind: 'place'; id: string; at: XZ }
  | { kind: 'discard' }
  | { kind: 'saving' }
  | { kind: 'saved' }
  | { kind: 'failed'; text: string }
  | { kind: 'player'; at: XZ; yaw: number };

export const MPP = { min: 0.05, max: 3 };

/** What shows at first: the places and the ground, without the routes and the understory that crowd a first look. */
export const DEFAULT_LAYERS: Record<LayerId, boolean> = {
  terrain: true, canopy: true, understory: false, water: true, paths: true, town: true, props: true,
  viewpoints: true, encounters: true, npcs: false, vehicles: false, player: true,
};

/** The default view: the whole world, the trail running up the screen. */
export function createMap(size = { w: 1280, h: 720 }): MapModel {
  return {
    view: { x: -35, z: -150, mpp: 0.85 }, size, layers: { ...DEFAULT_LAYERS }, tool: 'pan',
    selected: [], gesture: null, editing: false, moves: {}, player: null, status: { kind: 'idle', text: '' },
  };
}

export const toWorld = (m: Pick<MapModel, 'view' | 'size'>, sx: number, sy: number): XZ =>
  [m.view.x + (sx - m.size.w / 2) * m.view.mpp, m.view.z + (sy - m.size.h / 2) * m.view.mpp];

export const toScreen = (m: Pick<MapModel, 'view' | 'size'>, x: number, z: number): XZ =>
  [(x - m.view.x) / m.view.mpp + m.size.w / 2, (z - m.view.z) / m.view.mpp + m.size.h / 2];

/** A press that moved less than this many pixels is a click, not a drag. */
const CLICK = 4;

/** What a click that did not move selects: what was under it, or the ground. */
function clicked(m: MapModel, click: Hit | null, at: XZ, additive: boolean): Selection[] {
  if (click) return additive ? toggled(m.selected, click.selection) : [click.selection];

  return additive ? m.selected : [{ kind: 'ground', at }];
}

export function update(m: MapModel, c: Command): MapModel {
  switch (c.kind) {
    case 'resize': return { ...m, size: { w: c.w, h: c.h } };

    case 'wheel': {
      // Keep the world point under the pointer where it is
      const mpp = Math.min(MPP.max, Math.max(MPP.min, m.view.mpp * Math.exp(c.deltaY * 0.0015)));
      const [wx, wz] = toWorld(m, c.sx, c.sy);

      return { ...m, view: { mpp, x: wx - (c.sx - m.size.w / 2) * mpp, z: wz - (c.sy - m.size.h / 2) * mpp } };
    }

    case 'down': {
      const at = toWorld(m, c.sx, c.sy);
      const boxing = c.shift || m.tool === 'box';

      // Editing: a press on a movable thing picks it up
      if (m.editing && !boxing && c.hit?.anchor && c.hit.selection.kind === 'feature')
        return { ...m, selected: [c.hit.selection], gesture: { kind: 'drag', id: c.hit.selection.id, from: at, offset: [c.hit.anchor[0] - at[0], c.hit.anchor[1] - at[1]], moved: false } };

      if (boxing) return { ...m, gesture: { kind: 'box', from: at, to: at, additive: c.shift, click: c.hit, moved: false } };

      return { ...m, gesture: { kind: 'pan', grab: at, click: c.hit, moved: false } };
    }

    case 'move': {
      const g = m.gesture;

      if (!g) return m;
      const at = toWorld(m, c.sx, c.sy);
      const far = Math.hypot(at[0] - ('grab' in g ? g.grab[0] : g.from[0]), at[1] - ('grab' in g ? g.grab[1] : g.from[1])) / m.view.mpp > CLICK;

      if (g.kind === 'pan') {
        // The grabbed ground stays under the pointer
        return { ...m, gesture: { ...g, moved: g.moved || far }, view: { ...m.view, x: m.view.x + g.grab[0] - at[0], z: m.view.z + g.grab[1] - at[1] } };
      }

      if (g.kind === 'box') return { ...m, gesture: { ...g, to: at, moved: g.moved || far } };

      // A press that has not left its place is a selection; only a drag moves the thing
      if (!g.moved && !far) return m;

      return { ...m, gesture: { ...g, moved: true }, moves: { ...m.moves, [g.id]: [at[0] + g.offset[0], at[1] + g.offset[1]] } };
    }

    case 'up': {
      const g = m.gesture;

      if (!g) return m;
      const rest = { ...m, gesture: null };

      if (g.kind === 'drag') return rest;

      if (g.kind === 'box' && g.moved) return { ...rest, selected: g.additive ? union(m.selected, c.inBox ?? []) : (c.inBox ?? []) };

      if (g.moved) return rest;
      const at: XZ = g.kind === 'pan' ? g.grab : g.from;

      return { ...rest, selected: clicked(m, g.click, at, g.kind === 'box' && g.additive) };
    }

    case 'toggle': return { ...m, layers: { ...m.layers, [c.layer]: !m.layers[c.layer] } };
    case 'tool': return { ...m, tool: c.tool };
    case 'select': return { ...m, selected: c.selections };
    case 'deselect': return { ...m, selected: m.selected.filter(s => !sameSelection(s, c.selection)) };
    case 'clear': return { ...m, selected: [] };
    case 'focus': return { ...m, view: { x: c.at[0], z: c.at[1], mpp: c.mpp } };
    case 'edit': return { ...m, editing: c.on, moves: c.on ? m.moves : {}, status: { kind: 'idle', text: '' } };
    case 'place': return { ...m, moves: { ...m.moves, [c.id]: c.at } };
    case 'discard': return { ...m, moves: {}, status: { kind: 'idle', text: '' } };
    case 'saving': return { ...m, status: { kind: 'saving', text: 'Saving…' } };
    case 'saved': return { ...m, moves: {}, status: { kind: 'idle', text: 'Saved' } };
    case 'failed': return { ...m, status: { kind: 'error', text: c.text } };
    case 'player': return { ...m, player: { at: c.at, yaw: c.yaw } };
  }
}
