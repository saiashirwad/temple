// Rows keep the placement ID assigned by the town builder. Groups list those IDs in draw order.
export const PROP_WORDS = 11; // xyz, scale.xyz, yaw quaternion y/w, tint.rgb

export interface PropGroup { name: string; ids: number[] }

export interface PropTable { rows: Float32Array; groups: PropGroup[] }
