// Crown spacing and patch sizes in World metres.
export const jungle = {
  hillStep: 4.6, canopySpacing: 2.8, canopyAttempts: 52000,
  openingSpacing: 1.8, forestFloorAttempts: 42000, recruitAttempts: 7600,
  townView: { spread: 5, shoulder: 5, radius: 5, regrowth: 420 },
};

/** Broadleaf cards over the far hills, by weight. The homestead belt round the town is fruit and
 * timber trees; the moist deciduous forest beyond is led by maruthu and thanni (Terminalia), irumul
 * (Xylia) and wild mango, venteak (Lagerstroemia) and chadachi (Grewia) among them, rosewood
 * scattered, never in stands. Teak stands in plantation blocks. */
export const hillMix = {
  homestead: { mango: 0.5, jack: 0.08, cashew: 0.12, teak: 0.12, tamarind: 0.05, alstonia: 0.05, laurel: 0.08 },
  forest: { laurel: 0.3, irul: 0.16, mango: 0.12, teak: 0.1, rosewood: 0.08, alstonia: 0.08, venteak: 0.07, grewia: 0.05, 'silk-cotton': 0.05, fig: 0.05, jack: 0.03, cashew: 0.03 },
  /** Below this value of the hill noise, a teak plantation block. */
  plantation: -0.9,
};

/**
 * Places along the forest path (world/trail/trail-sites.ts): metres along it, which side
 * (1 = right walking up), and how far off its edge. Sizes are metres from field references.
 */
export const trailSites = {
  /** The forest department's old steel watchtower on the rise above the town view: angle-iron
   * legs on concrete pads, a 3 m square foot narrowing to 2.2 m, the deck 7.5 m up, as the
   * 1970s-80s towers in Wayanad and Parambikulam were built. Abandoned, its ladder broken. */
  tower: { along: 214, side: -1, off: 9, foot: 1.5, top: 1.1, deck: 7.5 },
  /** "Elephant crossing": the department's board on two GI pipes, before the herd's crossing. */
  board: { along: 384, side: 1, off: 1.2 },
  /** A bamboo clump the herd tore into last night, and a tree they've debarked with their tusks. */
  torn: { along: 424, side: -1, off: 4.5 },
  tusked: { along: 431, side: 1, off: 3.2, radius: 0.2 },
  /** A salt lick: bare red earth on a low bank, dug and licked by elephants for its minerals. */
  lick: { along: 449, side: 1, off: 7, size: [2.6, 1.9] as const },
  /** An old shrine taken by a strangler fig, its stone half inside the roots. */
  fig: { along: 612, side: 1, off: 3.6 },
  /** A fig a sloth bear climbs for its fruit, its smooth bark scored by the claws. */
  clawed: { along: 662, side: -1, off: 3.0, radius: 0.34 },
  /** A hunter's hide, poles lashed in a fork, left a few monsoons ago (wood lasts no longer here), rotted and fallen half out of its tree. */
  hide: { along: 836, side: -1, off: 8.5, fork: 4.6 },
  /** A fallen log beside the last brook, and Mycena (Filoboletus/Mycena chlorophos-like) on it:
   * caps 3-10 mm, a faint yellow-green glow you see only once your eyes adjust. */
  log: { along: 941, side: 1, off: 3.8, length: 8.5, radius: 0.32, glow: [0.07, 0.3, 0.09] as const, caps: 170 },
  /** Where the last brook (along 955) drops off a rock shelf into a pool, a few metres below the path. */
  falls: { brook: 2, poolRadius: 2.1 },
};
