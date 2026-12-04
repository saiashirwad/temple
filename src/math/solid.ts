type V3 = [number, number, number];

/**
 * What a walker can't pass through, recorded as shapes are built: a box turned about y, or an
 * upright cylinder from its base. World space, in the builder's frame at the time. `high` keeps a
 * box however far above the ground it is: a bridge deck over a ravine.
 */
export type Solid = { kind: 'box'; c: V3; h: V3; yaw: number; high?: boolean } | { kind: 'cyl'; c: V3; r: number; h: number };
