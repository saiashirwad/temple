Status: done

# Task: propose the Storyline format

Read `AGENTS.md`, `GLOSSARY.md`, `docs/plan.md`, `docs/adr/0001-model-world-split.md` and `docs/adr/0002-storylines-as-data.md` first. This is a design-and-prototype task. It must not change game code.

## Goal

A concrete, tested proposal for how Storylines are written as data, so a person or an agent can add a Storyline or character with one data file. The owner wants something composable, declarative and predictable that still compiles down to a flat, allocation-light transition.

## Inputs

- The current story code: `src/sim/story.ts`, `src/content/storylines/bungalow.story.ts`, `src/sim/departure.ts`, `src/content/narrative.ts` and `src/content/npc-plans.ts`.
- Prior art to study and cite: Valve's dynamic dialog rules (Elan Ruskin, GDC 2012), ink, Yarn Spinner, Harel statecharts and XState v5, and Bevy states with enter and exit.

## Scope

1. Write `docs/storyline-format.md`. Cover the data shape (states, the Facts that trigger transitions, conditions, the lines and Commands each state emits), how several Storylines run at once, how they share Facts, and how the format compiles into one transition over the Model.
2. Express the whole current story in the format: the town walk, the watcher, the departure quest, the bungalow note and chair, and the finale. Also add one new short Storyline as proof that adding one is cheap.
3. Prototype the interpreter as a standalone module (it landed as `src/sim/storyline/` with `tests/storyline.test.ts`) with `tsx` tests. Write it so it allocates nothing per Tick after setup. The tests replay a Command log through the current story and the new one, and assert the emitted Facts.
4. Compare two or three syntax options (TS object literals with helpers, a small text DSL, statechart JSON) with the same example in each. Recommend one.

## Done when

- `npx tsx --test tests/storyline.test.ts` passes.
- `npm run check` passes.
- A pull request contains the doc, the prototype and the recommendation.
