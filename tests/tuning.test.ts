import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TUNING } from '../src/content/tuning.ts';

// A snapshot of every tuning value. If this fails you changed one: if you meant to, change it here too.
const SNAPSHOT = {
  move: { arrive: 0.05, brake: 2, accel: 3, turn: 4 },
  dholes: {
    size: [5, 7], smallChance: 0.5, firstIn: [60, 150], afterDown: [150, 300], afterLeave: [300, 600], summonDist: 20,
    crossing: { ahead: [18, 30], walkAllowance: 35, landmark: [40, 130], reach: 45, file: 2.4, pause: [3, 5], speed: 3.4 },
    answerIn: [0.9, 1.6], distant: { every: [35, 80], range: [70, 130] }, stride: 1.3,
    investigateSpeed: 1.5, whistleEvery: [4, 8], shy: 10, ring: [12, 6],
    chase: { range: 25, speed: 6.5, standoff: [5, 7.5], haltAfter: 1.2 },
    boldness: { spread: 0.4, chase: 0.62, lead: 0.2 },
    encounterLimit: 45,
    leaving: { ahead: 10, speed: 7, goneDist: 70 },
  },
  herd: {
    sizes: [0.95, 0.78, 0.4], spreadAngle: 0.9, spacing: 3, startYaw: 1.5, firstWait: [3, 10], footprint: 0.75, reach: 1.3, gap: 0.5, walkPace: 1.3, turnRate: { walk: 1, run: 1.8 }, range: 200, warnDist: 55,
    settleRate: 0.045,
    alarm: { threat: 0.3, alert: 0.35, alertRate: 2, rumble: 0.45, trumpet: 0.8, calm: 0.25, charge: 1 },
    charge: { speed: 6.8, mockSpeed: 5, turn: 5, thudEvery: 0.32, hitDist: 2.4, dmg: 0.5, push: 7, afterHit: 0.5, mockRun: 12, mockStop: 7, maxRun: 28, maxT: 9, afterStop: 0.55, blockedFor: 0.5 },
    alert: { calfBehind: 2.6, turn: 1.5, face: 1.2 },
    feed: { wait: [6, 16], roam: 0.55, calfNear: 3, pace: 1, calfSpeed: 0.8, turn: 0.8 },
  },
  player: { afterDown: 0.7, healWild: 0.006, healSafe: 0.05, wait: 6, healAloft: 0.1, aloftWait: 2 },
  maxStep: 1 / 30,
};

test('TUNING matches its snapshot', () => {
  assert.deepStrictEqual(TUNING, SNAPSHOT);
});
