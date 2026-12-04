Status: open

# Task: consolidate render paths

Read `AGENTS.md`, `node_modules/@typegpu/kit/skills/typegpu-kit/SKILL.md` and `docs/adr/0003-no-general-ecs.md` first. Start after `bake-world` lands.

## Goal

Fewer ways to draw the same kind of thing, and no per-frame allocation in actor, lamp or rider writes.

## Scope

1. Merge the `Prop`, `Person`, `Elephant` and `Dhole` instance kinds into one kind for scanned models. It reads its tint and pattern from per-row data.
2. Draw eyeshine (`src/render/eyes.ts`, `dhole-eyes.ts`) and far lights (`src/render/farlights.ts`) through one billboard path.
3. Replace `createPeople`, `createHerd`, `createPack` and their copies in `scene.ts` (`addPeople`, `prepareWildlife`) with one species factory.
4. Reduce the three mesh pools to one if the budget allows.
5. Remove per-frame allocation from these spots:
   - instance writes in `src/render/actors/herd.ts` and `pack.ts`;
   - `lampAt` in `src/render/flicker.ts`;
   - rider and wheel transforms in `scene.ts` (`ride`, around lines 771–821);
   - `chooseHalos` (`scene.ts`, around lines 721–743);
   - NPC dodging through `routes.ts` `near()` and `pushOut`.

Leave terrain, sky, water, particles and light shafts on their own paths.

## Done when

- `npm run check` and `npm run build` pass.
- Captures at three viewpoints match `main`.
- A fixed-viewpoint CPU frame time in the town is no worse, and the shader module count in `npm run startup -- --gpu` drops.
