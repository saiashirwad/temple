/** Schemas and metrics write a unit as a trailing "(m)", "(%)" or "(s)". Split it off so the value can carry it. */
export function splitUnit(text: string): [label: string, unit: string] {
  const match = /^(.*\S)\s+\(([^\s)]{1,3})\)$/.exec(text);

  return match ? [match[1]!, match[2]!] : [text, ''];
}

/** Decimals worth showing for a knob that moves in these steps. */
export function decimals(step: number) {
  return step >= 1 ? 0 : step >= 0.1 ? 1 : 2;
}
