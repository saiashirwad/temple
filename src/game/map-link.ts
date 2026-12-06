// Dev server only: tells an open map tab (map.html) where the player stands, a few times a second,
// over a BroadcastChannel. The map keeps the last position so it can still show where you were.

import { footAt } from '../sim/character.ts';
import type { Scene } from './presets.ts';

export const PLAYER_CHANNEL = 'temple-map-player';

const EVERY = 0.2;

export function mapLink(scene: Scene) {
  if (!import.meta.env.DEV) return () => {};

  const channel = new BroadcastChannel(PLAYER_CHANNEL);
  let last = -Infinity;

  return () => {
    const now = performance.now() / 1000;

    if (now - last < EVERY) return;
    last = now;
    const [x, z] = footAt(scene.model.player);
    channel.postMessage({ x, z, yaw: scene.view.pose.yaw });
  };
}
