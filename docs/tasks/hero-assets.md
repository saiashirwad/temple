Status: done

# Task: replace the rickshaw and Nandi with hero meshes

Read `AGENTS.md`, `GLOSSARY.md` and `docs/adr/0007-hero-assets-as-meshes.md` first.

## Goal

The auto rickshaw and the Nandi statue in the temple read as real objects up close. Today both are built from code primitives:

- The moving rickshaw is `auto()` in `src/world/town/traffic.ts`, around line 184, with its rider spec near line 405.
- The parked rickshaw is a second copy in `src/world/town/street.ts`, around line 523.
- Nandi is ellipsoids plus a marigold garland in `src/world/town/temple.ts`, lines 542–600.

## Scope

1. Model or source a glTF for each. A source must be CC0 or a licence recorded beside the file. Match a Kerala auto rickshaw: three wheels, yellow and black or green and yellow, a canvas roof. Match a seated granite Nandi facing the shrine, about 1.2 m at the hump, oiled and dark, with the garland.
2. Fit the existing triangle and texture budgets in `tools/models/list.ts`. Run them through the shrink pipeline in `tools/models/`, and put the output in `public/models/`.
3. Replace both rickshaw builders with one shared asset. The moving one still needs separate wheels that spin, or a rig that does. Keep rider placement working.
4. Replace the Nandi builder with the prop. Keep the garland if the mesh doesn't include one.
5. Delete the primitive builders you replaced.

Stay out of `src/sim/`, `src/game/` and the frame loop in `src/game/scene.ts`. Another task is rewriting them.

## Done when

- `npm run check` and `npm run build` pass.
- `npm run scenario -- asset.inspect --param asset=<id>` shows each mesh lit at night. Inspect the saved frames.
- A game capture shows the parked rickshaw on the street and Nandi in the pavilion at a viewpoint from `src/content/viewpoints.ts`. Add a viewpoint if none frames them.
- No other town geometry changed (compare a before and after capture at the same viewpoint).
