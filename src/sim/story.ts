import { TOWN, PATH, EVENTS, FINALE, type StoryEvent } from '../content/narrative.ts';
import type { Fact } from './model.ts';

export function initialStory() {
  const seen: Record<string, boolean> = {};
  const queue: string[] = [];

  return { queue, seen, showing: 0, gap: 0, walked: 0, townNext: 8, townIndex: 0, finaleAt: -1, finaleIndex: 0, clock: 0, endAt: -1 };
}

export type Story = ReturnType<typeof initialStory>;

const readTime = (text: string) => Math.max(6, 3 + text.split(/\s+/).length * 0.33);

function enqueue(s: Story, text: string, front = false) {
  if (s.seen[text]) return;
  s.seen[text] = true;

  if (front) s.queue.unshift(text);
  else s.queue.push(text);
}

export function markStory(s: Story, event: StoryEvent) {
  const text = EVENTS[event];

  if (text) enqueue(s, text, event === 'stood' || event === 'hid' || event === 'trampled');
}

export const sitting = (s: Story) => s.finaleAt >= 0 ? s.clock - s.finaleAt : -1;
export const storyDebug = (s: Story) => ({ queued: s.queue.length, showing: +s.showing.toFixed(1), finale: s.finaleIndex, sitting: +sitting(s).toFixed(1) });

export function stepStory(s: Story, dt: number, input: { along: number; moving: boolean; busy: boolean }, facts: Fact[]) {
  s.clock += dt;

  if (input.moving) s.walked += dt;

  // In town, before the path
  if (input.along < 2 && s.townIndex < TOWN.length && s.walked > s.townNext) {
    enqueue(s, TOWN[s.townIndex++]!);
    s.townNext = s.walked + 30;
  }

  // Straight onto the path without lingering in town: the reason still needs telling first
  if (input.along >= 2 && input.along < 150) while (s.townIndex < TOWN.length) enqueue(s, TOWN[s.townIndex++]!);

  if (input.along >= 150) s.townIndex = TOWN.length;

  // Lines well behind you (you came up fast, or were carried) are let go
  for (const b of PATH) {
    if (input.along - b.at > 150) s.seen[b.text] = true;
    else if (input.along >= b.at) enqueue(s, b.text);
  }

  // The end
  if (s.finaleAt >= 0) {
    if (s.endAt >= 0 && s.clock >= s.endAt) {
      s.endAt = -1;
      facts.push({ kind: 'end' });
    }

    while (s.finaleIndex < FINALE.length && s.clock - s.finaleAt >= FINALE[s.finaleIndex]!.after) {
      const f = FINALE[s.finaleIndex++]!;
      s.queue.length = 0;
      s.showing = 0;
      s.gap = 0;
      facts.push({ kind: 'tell', text: f.text, seconds: readTime(f.text) });

      if (s.finaleIndex === 3) facts.push({ kind: 'guardGone' });

      if (s.finaleIndex === FINALE.length) s.endAt = s.clock + readTime(f.text) + 1.5;
    }

    return;
  }

  // One at a time, a pause between, held back while something urgent is up
  if (s.showing > 0) {
    s.showing -= dt;

    if (s.showing <= 0) s.gap = 3.5;

    return;
  }

  if (s.gap > 0) {
    s.gap -= dt;

    return;
  }

  if (input.busy || !s.queue.length) return;
  const text = s.queue.shift()!;
  s.showing = readTime(text);
  facts.push({ kind: 'tell', text, seconds: s.showing });
}
