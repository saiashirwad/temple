Status: done

# Task: diverse Kerala plants, vines and moss

Read `AGENTS.md`, `GLOSSARY.md`, `node_modules/@typegpu/kit/skills/typegpu-kit/SKILL.md`, `node_modules/typegpu/skills/typegpu/SKILL.md` and `docs/adr/0005-baked-world-pack.md` first. This runs alongside `docs/tasks/tree-generation.md`. That task owns trees and palms. This one owns everything below the canopy.

## Goal

The ground layer reads as a Kerala town edge and moist forest: varied grasses, shrubs, ferns, herbs, climbers, and moss on walls and stones. Today many shrubs and plants look like rounded balls crowded into each other. Plants should grow in their real forms (upright, arching, sprawling, climbing, carpeting) with natural spacing and gaps.

## Where plants come from today

Plants are procedural: `src/world/vegetation/plants.ts`, `foliage.ts` (leaf cards and `crown()` clumps), `meadow.ts` (grass), `specimens.ts` (the variant list), and placement in `planting.ts`. Geometry is baked at build time by `tools/build/specimen-pack.ts` and loaded by `src/render/specimen-pack.ts`. Today's undergrowth set is grass tufts, ferns, chethi, hibiscus, jasmine, croton, banana, tulsi, lantana, chromolaena, ginger and rattan, mostly with one to three specimens each. Read all of it first.

## Scope

1. **Species list.** Research 15–20 plants common in Kerala towns, gardens, plantations and moist forest, and write the list with a one-line note on each one's form. Cover these groups:
   - grasses and sedges, such as lemongrass, elephant grass and sedge tufts;
   - shrubs, such as hibiscus, ixora (chethi), crotons, lantana, chromolaena and wild coffee;
   - ferns and herbs, such as tree-fern fronds, sword fern, taro (colocasia), wild ginger and turmeric;
   - climbers and creepers, such as black pepper on support trees, money plant (pothos), morning glory and mikania across shrubs;
   - groundcover, such as mimosa pudica and leaf litter;
   - moss and lichen on laterite walls, temple stone and tree trunks, and epiphytes such as orchids or bird's-nest fern on trunks.
2. **Growth forms.** Generate each plant from its real structure: stems, nodes, leaf arrangement, petioles, droop under weight. Avoid a sphere of leaves. Give each species several distinct specimens, plus variation per instance. Express each species as a parameter set in `src/content/`.
3. **Climbers and moss.** Climbers follow a host surface: a tree trunk, a wall, a fence, a shrub. Moss and lichen sit on surfaces, either through a material layer driven by an exposure or dampness mask, or as baked decal geometry. Choose whichever reads best at night under the torch. Wall moss covers the town's laterite walls and the temple stone without editing the building builders more than needed.
4. **Placement.** Give plants natural spacing, clustering and gaps that follow light, water, paths and wall edges. Nothing should overlap into a single blob. Keep it deterministic from the seed.
5. **Build time.** Bake every plant specimen at build time, along with the vines and moss on their hosts. Nothing is generated while the game loads (ADR 0005). The tree task is moving specimen generation to build time as well. Use the same bake path. If that path hasn't landed yet, keep your generators pure functions of (species params, seed), so either task can wire them into the bake, and rebase onto `origin/main` often.
6. **Inspection.** Render each species as a turntable sheet (`npm run assets:sheets` once PR #1 merges, or the asset inspector). Capture in-game views of a garden, the forest floor along the trail, and a mossy wall. Compare against reference photos, and iterate.

Stay out of `src/sim/` and `src/game/`, except for the minimum wiring in `scene.ts`. Leave tree and palm builders to the tree task.

## Done when

- `npm run check` and `npm run build` pass.
- Before and after captures at a garden, the forest floor and a wall show varied, uncrowded plants in recognisable forms, climbers on hosts, and moss on walls.
- Every species has a turntable sheet.
- `npm run startup -- --detail --gpu` and the CPU frame time at a fixed forest viewpoint are no worse than the baseline in `docs/plan.md`.
