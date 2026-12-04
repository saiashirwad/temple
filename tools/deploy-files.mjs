// Writes the hosting files Cloudflare reads from dist/ before `wrangler deploy`.
import { writeFileSync } from 'node:fs';

// Hashed build output never changes under the same name.
writeFileSync('dist/_headers', '/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n');

// The opt-in ?heroTrees trial has textures over Cloudflare's 25 MiB per-file limit.
writeFileSync('dist/.assetsignore', 'hero-trees/\n');
