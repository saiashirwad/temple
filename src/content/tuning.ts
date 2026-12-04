// The numbers that set how the night plays: the dholes, the herd, and what they do to you.
// Distances are metres, times seconds, speeds metres a second, rates per second.
// tests/tuning.test.ts snapshots every value: change one there too, on purpose.

export const TUNING = {
  /** How every beast moves (steer). */
  move: {
    /** Closer than this it has arrived and stops. */
    arrive: 0.05,
    /** Slows to this many times the distance left, a second, as it nears its goal. */
    brake: 2,
    /** How quickly its speed catches up with what it wants. */
    accel: 3,
    /** Default turning rate. */
    turn: 4,
  },

  /** The pack of red dogs. */
  dholes: {
    /** Pack sizes: small, and big (also how many dogs exist). */
    size: [3, 4],
    /** Chance of the small pack. */
    smallChance: 0.5,
    /** Seconds of wild forest before the first hunt. */
    firstIn: [45, 75],
    /** Before the next hunt, after you go down. */
    afterDown: [60, 100],
    /** Before the next hunt, after they leave. */
    afterLeave: [80, 150],
    /** They come from behind you, give or take this many radians. */
    fromBehind: 1.2,
    /** How far off they turn up. */
    spawnDist: 60,
    /** How far off a summoned pack turns up (tests), straight ahead. */
    summonDist: 17,
    /** Each dog turns up within this of the pack's middle. */
    scatter: 4,
    /** The answering whistle, this long after the first. */
    answerIn: 1.3,
    /** ...and from this far off the first: [x, z]. */
    answerOffset: [8, -6],
    /** Dog stride length, for the gait. */
    stride: 1.3,

    trot: 4.2,
    investigateSpeed: 1.5,
    whistleEvery: [4, 8],
    contact: { reach: 1.1, damage: 0.08, push: 2.2, recovery: 7 },
    encounterLimit: 45,

    /** Going away. */
    leaving: {
      /** Heads for a point this far beyond them, away from you. */
      ahead: 10,
      speed: 5.5,
      /** Gone once the pack is this far off. */
      goneDist: 70,
    },
  },

  /** The cow, her sister and a calf in the glade. */
  herd: {
    /** Body scale of each; the first is the cow. At size 1 the withers stand ~2.54 m (rig top of
     * shoulder 3.25 units x 0.78): the cow ~2.4 m (Asian cows 2.2-2.5 m, Sukumar 2003), her
     * younger sister a sub-adult ~2.0 m, the calf under a year ~1.0 m and able to walk under her. */
    sizes: [0.95, 0.78, 0.4],
    /** Starting spread: radians between them, metres apart; random facing ±. */
    spreadAngle: 0.9,
    spacing: 3,
    startYaw: 1.5,
    firstWait: [3, 10],
    /** Stride at size 1, for the gait. */
    stride: 2.6,
    /** Further than this from the glade nothing is simulated; the alarm only decays. */
    range: 200,
    /** Nearer than this you're told how to pass them. */
    warnDist: 55,

    settleRate: 0.045,

    /** The alarm's steps (0..1). */
    alarm: {
      /** `threat` is on above this. */
      threat: 0.3,
      /** Heads up and still above this; how fast they raise them. */
      alert: 0.35,
      alertRate: 2,
      rumble: 0.45,
      trumpet: 0.8,
      /** Warnings reset below this. */
      calm: 0.25,
      /** A charge at this. */
      charge: 1,
    },

    /** The charge. */
    charge: {
      speed: 6.8,
      mockSpeed: 5,
      turn: 5,
      thudEvery: 0.32,
      /** A real charge tramples you this close: damage, knock-back; the alarm after. */
      hitDist: 2.4,
      dmg: 0.5,
      push: 7,
      afterHit: 0.5,
      /** A mock charge stops after running mockRun, or this close to you. */
      mockRun: 12,
      mockStop: 7,
      /** Any charge stops after running this far, or this long; the alarm after. */
      maxRun: 28,
      maxT: 9,
      afterStop: 0.55,
    },

    /** Alert: the calf keeps this far behind its mother; speed, turn, and turning to face you. */
    alert: { calfBehind: 2, speed: 1.2, turn: 1.5, face: 1.2 },

    /** Feeding: pause between moves; wander within this of the glade's radius; calf near mother. */
    feed: { wait: [6, 16], roam: 0.55, calfNear: 3, speed: 0.6, calfSpeed: 0.8, turn: 0.8 },
  },

  /** You. */
  player: {
    /** Health after you go down and wake. */
    afterDown: 0.7,
    /** Healing a second: in the wild, by a lamp; only once calm and unhurt for `wait`. */
    healWild: 0.006,
    healSafe: 0.05,
    wait: 6,
    /** Sitting up on a machan: this fast, after `aloftWait`. */
    healAloft: 0.1,
    aloftWait: 2,
  },

  /** Substep length for danger and story, so a big dt (fast-forward) plays the same. */
  maxStep: 1 / 30,
} as const;
