Status: done

# Task: Dhole temperament Control surface

Read `AGENTS.md`, `GLOSSARY.md` and `docs/adr/0006-workbench-svelte-overlay.md` first. Start after `model-world-slice` and `svelte-workbench` land.

## Goal

A person or an agent shapes how the Pack behaves with a few knobs, such as aggression, chase tendency, and how readily it backs away from the torch in its eyes. Nobody edits the roughly 20 timings in the `dholes` block of `src/content/tuning.ts` by hand.

## Scope

1. Pick 3 to 5 knobs. Write the pure function from knobs to the low-level Pack tuning.
2. Make current behaviour the default knob values. The function must reproduce today's tuning exactly at those values.
3. Add a scenario that runs a fixed encounter for a set time and reports a verdict with numbers: time to first lunge, bites, retreats under the torch, give-up time. It also saves a screenshot sheet.
4. Build the panel from the schema.

## Done when

- `npm run check` and `npm run build` pass.
- At the default values the verdict numbers match `main`.
- Moving each knob changes the verdict in the expected direction. Show this with three runs per knob.
