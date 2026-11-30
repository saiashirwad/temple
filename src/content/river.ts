// Low water in the forest reach. Distances are metres in downstream/across coordinates.
export const channel = { half: 5.3, depth: 0.95, riffleSpacing: 8.7 };

// Bamboo brakes framing the span. The middle of each landing stays open.
export const bridgeBamboo = [[9.3, 10.6, 1.16], [11.6, 8.4, 0.83],
  [-9.7, -8.1, 0.82], [-14.2, -10.2, 1.12], [19, -7.8, 0.94]] as const;

// Elongated point bars expose sand and shingle on the inside of the bend.
export const crossingBars = [
  { s: 4.3, v: -3.5, length: 7.3, width: 2.15, height: 1.02 },
  { s: -12.7, v: 4.3, length: 5.2, width: 1.7, height: 0.87 },
  { s: 23.2, v: 2.8, length: 6.6, width: 1.94, height: 1.12 },
];
