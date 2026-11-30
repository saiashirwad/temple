export interface RandomState { seed: number }

/** Mulberry32. The current seed is serializable with the Model. */
export function draw(stream: RandomState) {
  stream.seed = (stream.seed + 0x6d2b79f5) >>> 0;
  let t = stream.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function rng(seed: number) {
  const stream = { seed };

  return () => draw(stream);
}

export function randomSeed(seed: string | null) {
  const value = Number(seed);

  return Number.isSafeInteger(value) ? value : 0;
}

export function randomStreams(seed: string | null) {
  const value = randomSeed(seed);

  return { people: rng(value + 3), audio: rng(value + 4), herd: rng(value + 5) };
}
