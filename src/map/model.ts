// The map's Model: what the page is showing and doing, as plain data, and one pure `update` from a
// Command to the next Model (the Elm pattern the game itself follows). Pointer and keys reach it
// as Commands from the view in Map.svelte; saving and jumping are done by the view from what the
// Model holds. No DOM, canvas or fetch in here, so the whole interaction is testable.

import type { LayerId, XZ } from './features.ts';

export interface View {
  /** The world point at the middle of the screen. */
  x: number;
  z: number;
  /** Metres per screen pixel. */
  mpp: number;
}

export type Selection = { kind: 'feature'; id: string } | { kind: 'planting'; index: number } | { kind: 'ground'; at: XZ };

/** What a pointer press landed on, worked out by the view from the features it can see. */
export interface Hit {
  selection: Selection;
  /** The anchor to drag when the map may move it. */
  anchor: XZ | null;
}

type Gesture =
  | { kind: 'pan'; grab: XZ; moved: boolean }
  | { kind: 'drag'; id: string; from: XZ; offset: XZ; moved: boolean };

export interface MapModel {
  view: View;
  size: { w: number; h: number };
  layers: Record<LayerId, boolean>;
  selected: Selection | null;
  gesture: Gesture | null;
  /** Anchors moved on the map and not yet saved, by feature id. */
  moves: Record<string, XZ>;
  /** Where the game says the player is, when a game tab has told the map. */
  player: { at: XZ; yaw: number } | null;
  status: { kind: 'idle' | 'saving' | 'error'; text: string };
}

export type Command =
  | { kind: 'resize'; w: number; h: number }
  | { kind: 'wheel'; sx: number; sy: number; deltaY: number }
  | { kind: 'down'; sx: number; sy: number; hit: Hit | null }
  | { kind: 'move'; sx: number; sy: number }
  | { kind: 'up' }
  | { kind: 'toggle'; layer: LayerId }
  | { kind: 'select'; selection: Selection | null }
  | { kind: 'focus'; at: XZ; mpp: number }
  | { kind: 'place'; id: string; at: XZ }
  | { kind: 'discard' }
  | { kind: 'saving' }
  | { kind: 'saved' }
  | { kind: 'failed'; text: string }
  | { kind: 'player'; at: XZ; yaw: number };

export const MPP = { min: 0.05, max: 3 };

/** The default view: the whole world, the trail running up the screen. */
export function createMap(size = { w: 1280, h: 720 }): MapModel {
  return {
    view: { x: -35, z: -150, mpp: 0.85 }, size, layers: { paths: true, town: true, props: true, viewpoints: true, encounters: true, npcs: true, vehicles: true, trees: true, far: true, plants: true, player: true },
    selected: null, gesture: null, moves: {}, player: null, status: { kind: 'idle', text: '' },
  };
}

export const toWorld = (m: Pick<MapModel, 'view' | 'size'>, sx: number, sy: number): XZ =>
  [m.view.x + (sx - m.size.w / 2) * m.view.mpp, m.view.z + (sy - m.size.h / 2) * m.view.mpp];

export const toScreen = (m: Pick<MapModel, 'view' | 'size'>, x: number, z: number): XZ =>
  [(x - m.view.x) / m.view.mpp + m.size.w / 2, (z - m.view.z) / m.view.mpp + m.size.h / 2];

/** A press that moved less than this many pixels is a click, not a drag. */
const CLICK = 4;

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
      const { hit } = c;
      const selected = hit ? hit.selection : { kind: 'ground' as const, at };

      if (hit?.anchor && hit.selection.kind === 'feature')
        return { ...m, selected, gesture: { kind: 'drag', id: hit.selection.id, from: at, offset: [hit.anchor[0] - at[0], hit.anchor[1] - at[1]], moved: false } };

      return { ...m, selected, gesture: { kind: 'pan', grab: at, moved: false } };
    }

    case 'move': {
      const g = m.gesture;

      if (!g) return m;
      const at = toWorld(m, c.sx, c.sy);

      if (g.kind === 'pan') {
        const far = Math.hypot(at[0] - g.grab[0], at[1] - g.grab[1]) / m.view.mpp > CLICK;

        // The grabbed ground stays under the pointer
        return { ...m, gesture: { ...g, moved: g.moved || far }, view: { ...m.view, x: m.view.x + g.grab[0] - at[0], z: m.view.z + g.grab[1] - at[1] } };
      }

      // A press that has not left its place is a selection; only a drag moves the thing
      if (!g.moved && Math.hypot(at[0] - g.from[0], at[1] - g.from[1]) / m.view.mpp <= CLICK) return m;

      return { ...m, gesture: { ...g, moved: true }, moves: { ...m.moves, [g.id]: [at[0] + g.offset[0], at[1] + g.offset[1]] } };
    }

    case 'up': return { ...m, gesture: null };

    case 'toggle': return { ...m, layers: { ...m.layers, [c.layer]: !m.layers[c.layer] } };
    case 'select': return { ...m, selected: c.selection };
    case 'focus': return { ...m, view: { x: c.at[0], z: c.at[1], mpp: c.mpp } };
    case 'place': return { ...m, moves: { ...m.moves, [c.id]: c.at } };
    case 'discard': return { ...m, moves: {}, status: { kind: 'idle', text: '' } };
    case 'saving': return { ...m, status: { kind: 'saving', text: 'Saving…' } };
    case 'saved': return { ...m, moves: {}, status: { kind: 'idle', text: 'Saved' } };
    case 'failed': return { ...m, status: { kind: 'error', text: c.text } };
    case 'player': return { ...m, player: { at: c.at, yaw: c.yaw } };
  }
}
