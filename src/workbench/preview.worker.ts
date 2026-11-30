import type { KnobValues } from './surface.ts';
import { judge, type WildlifeId } from './wildlife.ts';

interface Ask { id: WildlifeId; seed: number; knobs: KnobValues; ticket: number }

addEventListener('message', (event: MessageEvent<Ask>) => {
  const { id, seed, knobs, ticket } = event.data;

  try {
    postMessage({ ticket, result: judge(id, seed, knobs) });
  } catch (error) {
    postMessage({ ticket, error: String(error) });
  }
});
