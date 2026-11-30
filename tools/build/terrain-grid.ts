// A four-byte grid vertex: 16-bit height in 1/256 m, then signed normal x and z.
import { gzipSync } from 'node:zlib';
import { heightAt } from '../../src/world/terrain.ts';
import { groundSamples } from '../../src/world/ground-samples.ts';

export function bakeTerrain(n: number) {
  const words = groundSamples(n, heightAt);
  const bytes = new Uint8Array(words.length * 4);

  for (let plane = 0; plane < 4; plane++) {
    for (let i = 0; i < words.length; i++) bytes[plane * words.length + i] = words[i] >>> (plane * 8);
  }

  // Neighbouring samples change slowly. Delta each byte plane before gzip.
  for (let k = bytes.length - 1; k > 0; k--) bytes[k] -= bytes[k - 1];

  return gzipSync(bytes, { level: 9 });
}
