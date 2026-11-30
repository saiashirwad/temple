// glTF animation names shared by all three Herd bodies. Movement through the
// glade (including the mock-charge stop and the calf's place) belongs to the World.
export const HERD_CLIPS = {
  idle: '01_Idle',
  walk: '02_Walk',
  run: '03_Run',
  feed: '04_Eating',
  attack: '05_Attack',
  spreadEars: 'Spread_Ears',
  sniffWind: 'Sniff_Wind',
  rumble: 'Rumble',
  trumpet: 'Trumpet',
  kickDust: 'Kick_Dust',
  mockCharge: 'Mock_Charge_Stop',
  charge: 'Full_Charge',
  freeze: 'Alert_Freeze',
  retreat: 'Retreat_Walk',
  calfFollow: 'Calf_Close_Follow',
} as const;
