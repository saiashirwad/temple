Status: done

# Task: model the encounter overlap in Quint

Read `AGENTS.md`, `GLOSSARY.md` and `docs/adr/0001-model-world-split.md` first. This is a side experiment. It must not change game code.

## Goal

Find out whether a formal model catches real bugs in how the Pack, the Herd, the player going down, the torch and the story finale interact.

## Scope

1. Read `src/sim/danger.ts`, `src/sim/journey.ts`, `src/sim/story.ts`, `src/sim/unease.ts` and `src/content/tuning.ts`. Write a Quint spec at `docs/specs/encounter.qnt` covering: Pack phases (`away`, `coming`, `searching`, `attack`, `leaving`), the Herd's alarm, warnings and charge, the player's health, going down and waking at the shrine, torch on and off, the finale index, and `ended`. Abstract time into discrete steps.
2. Write invariants and temporal properties the game should hold. Examples: the finale never starts while the Pack attacks; going down always ends at a shrine wake; the Pack always leaves eventually once the player is safe; no state locks the player out of reaching the bungalow.
3. Run the Quint simulator and model checker. For each violation, check whether the TypeScript has the same bug, and write a failing `tsx` test under `tests/` that reproduces it against the current code. Mark those tests skipped, with a comment naming the property.
4. Write `docs/specs/encounter.md`: what was modelled, what was abstracted away, the properties, the results, and whether this is worth keeping in sync as the Model grows.

## Done when

- `quint verify` (or the simulator, if verification is too slow) runs on the spec with the commands in `docs/specs/encounter.md`.
- `npm run check` passes.
- A pull request contains the spec, the write-up and any reproducing tests.
