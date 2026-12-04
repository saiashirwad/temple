Status: done

# Task: Svelte workbench overlay

Read `AGENTS.md`, `GLOSSARY.md` and `docs/adr/0006-workbench-svelte-overlay.md` first. Start after `model-world-slice` lands.

## Goal

A dev-only Svelte 5 overlay over the running game. It has one consistent look, and it shows a live view of the Model and a list of Control surfaces. It replaces `src/workbench/` and `workbench.html`.

## Scope

1. Add Svelte 5 to the Vite build. The production bundle must contain no overlay code.
2. Build the shell: a panel dock, a Model inspector that reads the latest snapshot, a scenario picker, and a capture button that calls `checkpoint`.
3. Define the Control surface contract: a zod schema, a pure function from knobs to low-level values, and a scenario with a verdict. Generate the panel from the schema. Store values as JSON in `src/content/` and mirror them in URL parameters.
4. Port one existing scenario (`forest.distribution`) onto the contract as proof. Keep `npm run scenario` working with it.
5. Delete the old workbench once its scenarios are ported or judged not worth keeping. List what was dropped.

## Done when

- `npm run check` and `npm run build` pass, and the built game contains no Svelte runtime.
- A headless `npm run scenario` run of the ported scenario produces frames and a verdict.
- The panel and the URL produce the same result for the same knob values.
