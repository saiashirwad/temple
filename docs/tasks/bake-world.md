Status: done

# Task: bake the static world

Read `AGENTS.md`, `GLOSSARY.md` and `docs/adr/0005-baked-world-pack.md` first. Start after `model-world-slice` lands.

## Goal

Launch decodes baked data and uploads it. It builds no static geometry.

Before this task the tree specimens were built on every launch (they are now baked by `tools/build/specimen-pack.ts`), and the town is built by `src/world/town/load.ts` and `worker.ts`. The layout is already baked by `tools/build/world-layout-plugin.ts`, but `src/world/layout.ts` decodes its rows back into objects.

## Scope

1. Bake the town meshes and tree specimens at build time into binary vertex and index pools, using the same builder code.
2. Split the pack into render data and gameplay data (colliders, cover cells, shrines, interactables), both keyed by stable integer IDs.
3. Upload render data without building per-item JS objects. Replace string-keyed cell maps (`src/render/vegetation.ts`, around line 151) with integer keys.
4. Delete the runtime workers and the main-thread fallback.

## Done when

- `npm run check` and `npm run build` pass.
- Captures at three viewpoints match `main` pixel for pixel, or differ only where an explanation is written down.
- `npm run startup -- --detail --gpu` improves on the baseline in `docs/plan.md`. Update the table.
