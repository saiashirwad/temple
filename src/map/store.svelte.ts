// The Model, held in a Svelte rune, with `dispatch` as the only way to change it. The view sends
// Commands; `update` (model.ts) says what happens. Saving and the game link are the boundary.

import { untrack } from 'svelte';
import { PLAYER_CHANNEL } from '../game/map-link.ts';
import { MOVES } from '../content/placement-moves.ts';
import { jumpHref, jumpToPoint, type Feature, type XZ } from './features.ts';
import type { PlacementEdit } from './edits.ts';
import { createMap, update, type Command, type MapModel } from './model.ts';
import type { Plantings } from './trees.ts';

const LAST_PLAYER = 'temple-map-last-player';

export class MapStore {
  model = $state.raw<MapModel>(createMap());
  readonly byId: ReadonlyMap<string, Feature>;
  /** Where each building the map has already moved was before, by feature id. */
  readonly origins: Readonly<Record<string, XZ>>;

  constructor(readonly features: readonly Feature[], readonly plantings: Plantings, params: URLSearchParams) {
    this.byId = new Map(features.map(f => [f.id, f]));
    this.origins = Object.fromEntries(features.flatMap(f => (f.mover?.how === 'move' && f.mover.id in MOVES ? [[f.id, MOVES[f.mover.id]!.from]] : [])));
    const view = params.get('view')?.split(',').map(Number);
    const select = params.get('select');
    const player = params.get('player')?.split(',').map(Number) ?? JSON.parse(localStorage.getItem(LAST_PLAYER) ?? 'null');

    if (view?.length === 3 && view.every(Number.isFinite)) this.dispatch({ kind: 'focus', at: [view[0]!, view[1]!], mpp: view[2]! });

    if (select && this.byId.has(select)) this.dispatch({ kind: 'select', selection: { kind: 'feature', id: select } });

    if (Array.isArray(player) && player.length >= 2) this.dispatch({ kind: 'player', at: [player[0], player[1]], yaw: player[2] ?? 0 });

    // The game tab, when one is open, reports where the player stands
    new BroadcastChannel(PLAYER_CHANNEL).onmessage = ({ data }: MessageEvent<{ x: number; z: number; yaw: number }>) => {
      this.dispatch({ kind: 'player', at: [data.x, data.z], yaw: data.yaw });
      localStorage.setItem(LAST_PLAYER, JSON.stringify([data.x, data.z, data.yaw]));
    };
  }

  dispatch = (command: Command) => {
    // Commands are sent from effects too; reading the Model there must not make the effect depend on it
    this.model = update(untrack(() => this.model), command);
  };

  /** Where `feature` stands now, counting a move that is not saved yet. */
  at(feature: Feature): XZ {
    return this.model.moves[feature.id] ?? (feature.geometry.kind === 'line' ? feature.geometry.pts[0]! : feature.geometry.at);
  }

  /** The edits that would save the moves on the map. */
  pending(): PlacementEdit[] {
    return Object.entries(this.model.moves).flatMap(([id, to]): PlacementEdit[] => {
      const f = this.byId.get(id);

      if (!f?.mover || f.geometry.kind === 'line') return [];
      const from = f.geometry.at;

      return [f.mover.how === 'viewpoint' ? { kind: 'viewpoint', key: f.mover.key, from, to } : { kind: 'move', id: f.mover.id, from, to }];
    });
  }

  /** The saved moves a feature carries, so the map can offer to put it back. */
  movedId(feature: Feature) {
    return feature.mover?.how === 'move' && feature.mover.id in MOVES ? feature.mover.id : null;
  }

  jump(feature: Feature) {
    return jumpHref(feature, this.at(feature), feature.id in this.model.moves);
  }

  jumpGround(at: XZ) {
    return jumpToPoint(at);
  }

  async save(edits: PlacementEdit[]) {
    this.dispatch({ kind: 'saving' });

    const response = await fetch('/@temple/placement-edits', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(edits) });

    if (!response.ok) {
      this.dispatch({ kind: 'failed', text: await response.text() || 'Could not save.' });

      return;
    }

    this.dispatch({ kind: 'saved' });
    // The World is rebaked from the changed content files; reload so the map reads the new places
    const keep = new URLSearchParams(location.search);
    const selected = this.model.selected;

    if (selected?.kind === 'feature') keep.set('select', selected.id);
    const { view } = this.model;
    keep.set('view', [view.x, view.z, view.mpp].map(n => Math.round(n * 100) / 100).join(','));
    setTimeout(() => location.replace(location.pathname + '?' + keep), 600);
  }
}
