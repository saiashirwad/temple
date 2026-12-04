// Scan-based bark tiles, when baked (tools/tex/bark-photos.ts); else the painted ones. Imported
// before the specimens so every tree is built with them.
import { existsSync, readFileSync } from 'node:fs';
import { BARK_TILES_FILE, decodeBarkTiles, setBarkPhotos } from '../../src/world/vegetation/bark.ts';

if (existsSync(BARK_TILES_FILE)) setBarkPhotos(decodeBarkTiles(new Uint8Array(readFileSync(BARK_TILES_FILE))));
