# Task: rebuild the Dhole mesh and animations

Read `AGENTS.md`, `GLOSSARY.md` and `docs/adr/0007-hero-assets-as-meshes.md` first. In this project, the wild dogs are Dholes (*Cuon alpinus*). The owner sometimes calls them wolves.

## Goal

The Dholes look and move like real dholes of the Western Ghats up close and under the torch. Today `public/beasts/dhole.glb` is a procedural skinned mesh from `tools/beasts/dhole.ts`, and it looks poor (`npm run assets:sheets -- --asset dhole`).

## Scope

1. Build a convincing Dhole: a rusty red coat with a pale throat and belly, a black bushy tail, rounded ears, a short muzzle, a lean leggy build, about 50 cm at the shoulder. Model it, source a CC0 or CC-BY mesh, or generate it. Then rig it. Fur should read through shading and silhouette (shell fur, cards or a good texture), not as a smooth surface.
2. Give it a clip set that covers realistic behaviour: idle, look and sniff, walk, trot, gallop, stalk crouch, freeze, alert with ears up, whistle call (head raised), retreat, circle, lunge, bite and tug, flee, lie down, and play or groom for the pack at rest. The behaviour task (`docs/tasks/wildlife-behavior.md`) will drive these. Name clips clearly and record them in the manifest.
3. Measure each locomotion clip's pace, so feet match the ground as they do today (see `src/render/actors/pack.ts`). Keep the rig compatible with `pack.ts`, or update its loading code minimally.
4. Make 2–3 variants (size, coat shade, a torn ear, an old scarred one), so a Pack doesn't look cloned.

Stay out of `src/sim/` and `src/game/`. Other tasks are rewriting them.

## Done when

- `npm run check` and `npm run build` pass.
- Turntable sheets of every variant, compared with reference photos, read as dholes.
- A clip sheet or short video of each clip shows correct gait and foot contact.
- A capture of a Pack encounter preset shows the new Dholes animating.
