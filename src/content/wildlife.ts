// Percentages authored here also seed the workbench forms.
export const packKnobs = { aggression: 50, persistence: 50, torchAversion: 50 };
export const herdKnobs = { vigilance: 50, calfProtection: 50, tolerance: 50, escalation: 50 };

// Each scale is centred on the original encounter at 50%.
export function resolvePack(knobs: typeof packKnobs) {
  const aggression = (knobs.aggression - 50) / 50;
  const beam = (knobs.torchAversion - 50) / 50;

  return {
    // The pack's mean boldness: a bolder pack has more dogs that follow a runner, and spends less time looking at an unwary player.
    boldness: 0.5 + aggression * 0.1,
    // A bolder pack loses interest in an unwary player sooner, and follows a runner for less long.
    inspectionDecay: 0.035 / (1 - 0.5 * aggression),
    pursuitDecay: 0.025 / (1 + 0.5 * aggression),
    curiosity: 0.62 + (knobs.persistence - 50) * 0.005,
    wariness: 0.76,
    torchPressure: 0.45 * (1 + beam) / (1 - 0.32 * beam),
  };
}

export function resolveHerd(knobs: typeof herdKnobs) {
  return {
    vigilance: 0.72 / (1.5 - knobs.vigilance / 100),
    protectiveness: 0.9 * (0.5 + knobs.calfProtection / 100),
    disturbanceGain: 1 / (0.5 + knobs.tolerance / 100),
    displayGain: 1 / (1.5 - knobs.escalation / 100),
    patience: 0.58,
  };
}

export const DHOLE = resolvePack(packKnobs);
export const ELEPHANT = resolveHerd(herdKnobs);
export const temperament = { pack: DHOLE, herd: ELEPHANT };

// The nearest watching platform overlooks the downstream edge of the glade.
export const GLADE_MACHAN = { along: 758, side: -1 };
