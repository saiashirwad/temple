import type { Storyline } from '../sim/storyline/format.ts';

const files = import.meta.glob<Storyline[]>('./storylines/*.story.ts', { eager: true, import: 'default' });

export const storylines = Object.values(files).flat();
