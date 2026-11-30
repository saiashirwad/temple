import type { KnobValues } from './surface.ts';
import type { Judgement, WildlifeId } from './wildlife.ts';

/**
 * Re-judge a surface while a knob is dragged. The trials take most of a second, so they run in a
 * worker, and only the newest knobs wait for a turn. The page never blocks on them.
 */
export function livePreview(id: WildlifeId, seed: number, show: (result: Judgement) => void, fail: (message: string) => void) {
  const worker = new Worker(new URL('./preview.worker.ts', import.meta.url), { type: 'module' });
  let ticket = 0;
  let running = false;
  let waiting: KnobValues | undefined;

  const send = (knobs: KnobValues) => {
    running = true;
    worker.postMessage({ id, seed, knobs, ticket: ++ticket });
  };

  worker.onmessage = (event: MessageEvent<{ ticket: number; result?: Judgement; error?: string }>) => {
    running = false;

    if (event.data.result) show(event.data.result);
    else fail(event.data.error ?? 'Preview failed.');

    if (waiting) {
      const next = waiting;
      waiting = undefined;
      send(next);
    }
  };

  return {
    ask(knobs: KnobValues) {
      if (running) waiting = knobs;
      else send(knobs);
    },
    stop: () => worker.terminate(),
  };
}
