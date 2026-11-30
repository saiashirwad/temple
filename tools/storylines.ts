// Node replays discover the same authoring directory as Vite's eager glob.
import { readdirSync } from 'node:fs';
import type { Storyline } from '../src/sim/storyline/format.ts';

const directory = new URL('../src/content/storylines/', import.meta.url);
export const storylines: Storyline[] = [];

for (const file of readdirSync(directory).sort()) {
  if (!file.endsWith('.story.ts')) continue;
  const content: { default: Storyline[] } = await import(new URL(file, directory).href);
  storylines.push(...content.default);
}
