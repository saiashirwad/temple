export type V3 = [number, number, number];

export type Q = [number, number, number, number];

// ---- the skeleton: each bone's head in the bind pose, and its parent
export const BONES: [name: string, parent: string | null, at: V3][] = [
  ['root', null, [0, 0, 0]],
  ['pelvis', 'root', [0, 0.53, -0.24]],
  ['spine', 'pelvis', [0, 0.55, -0.02]],
  ['chest', 'spine', [0, 0.56, 0.19]],
  ['neck', 'chest', [0, 0.6, 0.31]],
  ['head', 'neck', [0, 0.68, 0.44]],
  ['jaw', 'head', [0, 0.645, 0.5]],
  ['ear.L', 'head', [0.055, 0.76, 0.47]],
  ['ear.R', 'head', [-0.055, 0.76, 0.47]],
  ['tail1', 'pelvis', [0, 0.56, -0.38]],
  ['tail2', 'tail1', [0, 0.52, -0.48]],
  ['tail3', 'tail2', [0, 0.44, -0.56]],
  ['tail4', 'tail3', [0, 0.34, -0.61]],
];

for (const [s, x] of [
  ['L', 1],
  ['R', -1],
] as const) {
  BONES.push(
    [`shoulder.${s}`, 'chest', [x * 0.075, 0.5, 0.24]],
    [`elbow.${s}`, `shoulder.${s}`, [x * 0.072, 0.31, 0.21]],
    [`wrist.${s}`, `elbow.${s}`, [x * 0.07, 0.085, 0.24]],
    [`fpaw.${s}`, `wrist.${s}`, [x * 0.07, 0.025, 0.27]],
    [`thigh.${s}`, 'pelvis', [x * 0.08, 0.5, -0.28]],
    [`knee.${s}`, `thigh.${s}`, [x * 0.08, 0.33, -0.19]],
    [`hock.${s}`, `knee.${s}`, [x * 0.075, 0.15, -0.34]],
    [`hpaw.${s}`, `hock.${s}`, [x * 0.075, 0.025, -0.31]],
  );
}

export const index = new Map(BONES.map((b, i) => [b[0], i]));
export const at = (name: string) => BONES[index.get(name)!]![2];

// Convert the sculpt coordinates to metres (withers at 0.52 m).
export const metres = 0.8;
