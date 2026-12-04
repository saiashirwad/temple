Status: done

# Task: high-quality, diverse tree generation

Read `AGENTS.md`, `GLOSSARY.md`, `node_modules/@typegpu/kit/skills/typegpu-kit/SKILL.md`, `node_modules/typegpu/skills/typegpu/SKILL.md`, `docs/adr/0005-baked-world-pack.md` and `docs/adr/0007-hero-assets-as-meshes.md` first. This is the top-priority task.

## Goal

The forest and the town gardens read as a real Kerala landscape at night under a torch and moonlight. Up close, each tree is convincing. Across a view, no two trees look copied. Trees are the thing the player sees most, so quality matters more than anything else in the game.

## Where trees come from today

Trees and plants are generated in code: `src/world/vegetation/` (`town-trees.ts`, `wild-trees.ts`, `foliage.ts`, `plants.ts`, `planting.ts`, `meadow.ts`), built with the builders in `src/render/geo.ts`, baked at build time by `tools/build/specimen-pack.ts` and loaded by `src/render/specimen-pack.ts`, and drawn by `src/render/vegetation.ts`. There are near instances, far LOD meshes and far impostor cards. Wind is a WGSL `deform` per instance (`stiff`, `crown`, `reach`). Placement is baked at build time by `tools/build/world-layout-plugin.ts` from `src/content/vegetation.json`. Read all of it before you choose an approach.

## Scope

1. **Species.** Cover the trees of a Kerala town edge and moist forest: teak, rosewood, jackfruit, mango, coconut and areca palms, a banyan or other ficus with aerial roots and buttresses, bamboo clumps, rubber, saplings and fallen logs. Keep any existing species that already looks good. Shrubs, ferns, grasses, climbers and moss belong to `docs/tasks/plant-generation.md`. Each species has its own silhouette, branching habit, bark and leaf form.
2. **Diversity.** Each species has several distinct specimens (age, size, lean, damage, crown asymmetry, a broken or dead limb), and per-instance variation on top (scale, rotation, tint, wind phase). From any viewpoint the eye should not catch a repeated tree.
3. **Generation method.** Pick a branching method that gives natural structure. Space colonization, or a Weber–Penn style parametric model, or a hybrid. Hand-written recursion is fine only if it matches their quality. Give trunks real taper, root flare and branch collars. Use bark textures with normal detail. Use leaves as clustered cards with good alpha textures, or as real leaflets where they show up close (palm fronds, bamboo). Express each species as a parameter set in `src/content/`, so a person or an agent can shape a tree with a few knobs. Leaf density, crown shape, sway and age should be adjustable without editing generator code.
4. **Build time.** The generator should produce a large set of distinct specimens. Bake them at build time as game assets (ADR 0005), so nothing is generated while the game loads. Build the bake path so the plant task can add its specimens to it. Delete the runtime specimen worker once nothing needs it.
5. **LOD and wind.** Keep a near mesh, a far mesh and impostors for every species. Keep sway per species: palms whip, teak sways heavily, bamboo bends as a clump. Keep the frame cost at a fixed forest viewpoint no worse than today.
6. **Placement.** Choose species by area: cultivated coconut and areca and jackfruit near the town and the bungalow, mixed moist forest along the trail, bamboo along water. Add natural clustering and gaps. Keep it deterministic from the seed.
7. **Inspection.** Add a way to render one species, or every specimen of it, as a turntable sheet at night and in daylight. Use the asset inspector if it fits. Another agent is extending it right now, so keep your changes there small. Compare the sheets with reference photos you find, and iterate until the trees hold up.

Stay out of `src/sim/`, `src/game/` (except the minimum wiring in `scene.ts` that vegetation needs), and `src/world/town/` builders. Other agents are rewriting those.

## Done when

- `npm run check` and `npm run build` pass.
- Turntable sheets for every species, and in-game captures at three forest and garden viewpoints, show clearly better and more varied trees than `main` at the same viewpoints. Include before and after.
- `npm run startup -- --detail --gpu` is no worse than the baseline in `docs/plan.md`, and the CPU frame time at a fixed forest viewpoint is no worse.
- Placement is the same for the same seed across two builds.
