Status: done

# Task: ground, trail and terrain surface quality

Read `AGENTS.md`, `GLOSSARY.md`, `node_modules/@typegpu/kit/skills/typegpu-kit/SKILL.md` and `node_modules/typegpu/skills/typegpu/SKILL.md` first.

## Goal

The ground reads as a Kerala landscape at night under the torch: red laterite soil, a worn earth trail with exposed roots and stones, wet leaf litter under trees, packed earth in the town, and damp riverbanks. The owner isn't happy with today's ground or grass textures.

## Where the ground comes from today

- Terrain height and the land grid: `src/world/terrain.ts` and `src/render/ground.ts`.
- Soil settings: `src/content/soil.json`, with the `terrain.soil` workbench scenario.
- The trail: `src/world/trail/`, baked into `src/generated/trail.gen.ts` by `npm run gen:trail`.
- Texture layers: `tools/tex/` and the manifest.

Read them before you change anything.

## Scope

1. Improve the ground material. Blend layers by slope, wetness, trail wear and canopy cover, with detail and normal maps, plus micro-variation that hides tiling at walking height.
2. Make trail wear a continuous value along the path that the material reads. Wear should be authored data in `src/content/`, so a later Control surface can paint it per stretch of trail.
3. Improve the kerb stones along the trail (`src/world/trail/footpath.ts`): placement, sinking, moss and wear driven by the same wear value. Share the placement function with the workbench.
4. Bake everything that doesn't change at runtime (ADR 0005).

Leave grass, plants and moss on walls to `docs/tasks/plant-generation.md`, and leave trees to `docs/tasks/tree-generation.md`. Stay out of `src/sim/` and `src/game/`, apart from minimal wiring.

## Done when

- `npm run check` and `npm run build` pass.
- Before and after captures at the town street, the trail with the torch on, the forest floor and the riverbank show clearly better ground.
- `npm run startup -- --detail --gpu` and the CPU and GPU frame time at a fixed trail viewpoint are no worse than the baseline in `docs/plan.md`.
