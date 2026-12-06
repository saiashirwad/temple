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

  /**
   * The pack of red dogs. Real dholes are shy of people, hunt at dawn and dusk and cross a path in file
   * on their own business; they run faster than you but do not bite. They test a runner and stop when
   * you do.
   */
  dholes: {
    /** Pack sizes: small, and big (also how many dogs exist). Indian packs run 5-12; the rest are heard, not seen. */
    size: [5, 7],
    /** Chance of the small pack. */
    smallChance: 0.5,
    /** Seconds of wild forest before the first visit. */
    firstIn: [60, 150],
    /** Before the next visit, after you go down. */
    afterDown: [150, 300],
    /** Before the next visit, after they leave. In between you hear them far off (`distant`). */
    afterLeave: [300, 600],
    /** How far ahead a summoned pack crosses (tests and presets), straight ahead of where you look. */
    summonDist: 20,
    /** The pack about its business: crossing the path in front of you, in file. */
    crossing: {
      /** Metres ahead of you along the path where it crosses, plus how far you walk while they come. */
      ahead: [18, 30],
      walkAllowance: 35,
      /** A landmark (the muntjac and langur's site) this far ahead is where they cross instead. */
      landmark: [40, 130],
      /** They start and end this far either side of the crossing. */
      reach: 45,
      /** Metres between dogs in the file. */
      file: 2.4,
      /** The lead stops at the path to look for this long. */
      pause: [3, 5],
      speed: 3.4,
    },
    /** The answering whistle follows the first this long after. */
    answerIn: [0.9, 1.6],
    /** Far off whistles, in the wild forest between visits: seconds apart, and how far off. */
    distant: { every: [35, 80], range: [70, 130] },
    /** Dog stride length, for the gait. */
    stride: 1.3,

    investigateSpeed: 1.5,
    /** The lead whistles this often. */
    whistleEvery: [4, 8],
    /** A person this close who isn't running sends a dog off. */
    shy: 10,
    /** A curious dog looks from this far off, plus `fear` times the second number. */
    ring: [12, 6],
    /** A bold dog sees a runner off: it follows at `speed`, a few metres behind, until you stop for `haltAfter`. */
    chase: { range: 25, speed: 6.5, standoff: [5, 7.5], haltAfter: 1.2 },
    /** Each dog's boldness is the pack's, spread by this; above `chase` it follows a runner. The lead is bolder by `lead`. */
    boldness: { spread: 0.4, chase: 0.62, lead: 0.2 },
    encounterLimit: 45,

    /** Going away. */
    leaving: {
      /** Heads for a point this far beyond them, away from you. */
      ahead: 10,
      speed: 7,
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
    /** Half the width of a body at size 1: the round footprint no two bodies share, and the body the solid world is asked about. */
    footprint: 0.75,
    /** How far from its middle a body reaches at size 1 (it is longer than wide), and the room kept between two when choosing where to stand. */
    reach: 1.3,
    gap: 0.5,
    /** Ground speed at size 1 at which the walk clip looks planted; every walking pace is a multiple of it. */
    walkPace: 1.3,
    /** The fastest a body this heavy turns, radians a second: walking, and running. */
    turnRate: { walk: 1, run: 1.8 },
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
      /** A charge with a trunk or a wall in its way stops after this long. */
      blockedFor: 0.5,
    },

    /** Alert: the calf keeps this far from its mother, on the side away from you; the turn and turning to face you. */
    alert: { calfBehind: 2.6, turn: 1.5, face: 1.2 },

    /** Feeding: pause between moves; wander within this of the glade's radius; calf near mother. */
    feed: { wait: [6, 16], roam: 0.55, calfNear: 3, pace: 1, calfSpeed: 0.8, turn: 0.8 },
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
