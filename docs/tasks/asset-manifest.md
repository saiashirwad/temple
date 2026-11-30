# Task: one asset manifest and a turntable sheet

Read `AGENTS.md`, `GLOSSARY.md` and `docs/adr/0007-hero-assets-as-meshes.md` first.

## Goal

An agent can list every visible asset, see where it comes from, and judge its quality from one image, without walking through the game.

Today the registry is split across `src/content/assets.ts` (avatars, beasts, sounds), `src/content/materials.ts` (texture layers, posters, signs), `src/generated/textures.gen.ts`, `tools/models/list.ts` (Poly Haven models and budgets) and `tools/asset-catalog.ts` (the Vite plugin behind `virtual:temple-assets`).

## Scope

1. Make one typed manifest in `src/content/` with one entry per asset: id, kind (mesh, skinned, texture layer, sound, poster), source (procedural builder file, glTF path, photo id, generator), licence, budgets, and optional reference image path. Derive the other lists from it instead of keeping them in parallel.
2. Make `npm run assets` fail on any asset missing from the manifest and on any manifest entry missing its file.
3. Extend the asset inspector (`src/workbench/scenarios/asset.inspect.ts`) to render a turntable sheet: 8 views around the object, plus a close-up, under night and daylight. Put it next to the reference image when one exists, and save one PNG per asset.
4. Add a command that renders sheets for every mesh asset, or one kind, into an output folder.

Stay out of `src/sim/`, `src/game/` and the frame loop in `src/game/scene.ts`. Another task is rewriting them.

## Done when

- `npm run check` and `npm run build` pass.
- The sheet command produces one readable PNG per mesh asset. Inspect several, including a Poly Haven prop, a Rocketbox person and the elephant.
- Removing an asset's file, or its manifest entry, makes `npm run assets` fail with a message that names it.
