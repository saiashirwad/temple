// The Model, held in a Svelte rune, with `dispatch` as the only way to change it. The view sends
// Commands; `update` (model.ts) says what happens. Copying, saving and the game link are the
// boundary: they read the Model and do the one thing outside it.

import { untrack } from 'svelte';
import { PLAYER_CHANNEL } from '../game/map-link.ts';
import { MOVES } from '../content/placement-moves.ts';
import { anchorOf, jumpHref, jumpToPoint, LAYERS, type Feature, type LayerId, type XZ } from './features.ts';
import type { PlacementEdit } from './edits.ts';
import { selectionId } from './ids.ts';
import { createMap, update, type Command, type MapModel } from './model.ts';
import { copyText, describe, resolve, type Row } from './selection.ts';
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
    const layers = params.get('layers');
    const player = params.get('player')?.split(',').map(Number) ?? JSON.parse(localStorage.getItem(LAST_PLAYER) ?? 'null');

    if (view?.length === 3 && view.every(Number.isFinite)) this.dispatch({ kind: 'focus', at: [view[0]!, view[1]!], mpp: view[2]! });

    // ?layers=water,paths,town shows exactly those
    if (layers !== null) for (const layer of LAYERS) if (this.model.layers[layer] !== layers.split(',').includes(layer)) this.dispatch({ kind: 'toggle', layer });

    // ?select=<id> may repeat; any id the copy button produced works
    const selections = params.getAll('select').flatMap(id => resolve(id, this.byId, this.plantings) ?? []);

    if (selections.length) this.dispatch({ kind: 'select', selections });

    if (Array.isArray(player) && player.length >= 2) this.dispatch({ kind: 'player', at: [player[0], player[1]], yaw: player[2] ?? 0 });

    if (params.has('edit')) this.dispatch({ kind: 'edit', on: true });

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
    return this.model.moves[feature.id] ?? anchorOf(feature.geometry);
  }

  /** One row for each thing selected. */
  rows(): Row[] {
    return this.model.selected.map(s => describe(s, this.byId, this.plantings));
  }

  /** The feature, when exactly one thing is selected and it is one. */
  only(): Feature | undefined {
    const [s] = this.model.selected;

    return this.model.selected.length === 1 && s?.kind === 'feature' ? this.byId.get(s.id) : undefined;
  }

  layerOn = (layer: LayerId) => this.model.layers[layer];

  /** The edits that would save the moves on the map. */
  pending(): PlacementEdit[] {
    return Object.entries(this.model.moves).flatMap(([id, to]): PlacementEdit[] => {
      const f = this.byId.get(id);

      if (!f?.mover || !('at' in f.geometry)) return [];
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

  /** The Copy IDs button: every selected id with what it is, as text to paste into a message. */
  async copy() {
    const rows = this.rows();
    await navigator.clipboard.writeText(copyText(rows));

    return rows.length;
  }

  ids(): string[] {
    return this.model.selected.map(selectionId);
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
    keep.delete('select');

    for (const id of this.ids()) keep.append('select', id);
    const { view } = this.model;
    keep.set('view', [view.x, view.z, view.mpp].map(n => Math.round(n * 100) / 100).join(','));
    keep.set('edit', '');
    setTimeout(() => location.replace(location.pathname + '?' + keep), 600);
  }
}
