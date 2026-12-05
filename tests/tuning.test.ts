import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TUNING } from '../src/content/tuning.ts';

// A snapshot of every tuning value. If this fails you changed one: if you meant to, change it here too.
const SNAPSHOT = {
  move: { arrive: 0.05, brake: 2, accel: 3, turn: 4 },
  dholes: {
    size: [3, 4], smallChance: 0.5, firstIn: [45, 75], afterDown: [60, 100], afterLeave: [80, 150], fromBehind: 1.2,
    spawnDist: 60, summonDist: 17, scatter: 4, answerIn: 1.3, answerOffset: [8, -6], stride: 1.3,
    trot: 4.2, investigateSpeed: 1.5, whistleEvery: [4, 8], contact: { reach: 1.1, damage: 0.08, push: 2.2, recovery: 7 }, encounterLimit: 45,
    leaving: { ahead: 10, speed: 5.5, goneDist: 70 },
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
