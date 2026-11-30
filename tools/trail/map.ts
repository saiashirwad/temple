import { writeFileSync } from 'node:fs';
import { bakeTrailPicture } from '../build/trail-picture.ts';

writeFileSync(new URL('../../public/tex/trail.png', import.meta.url), bakeTrailPicture());
