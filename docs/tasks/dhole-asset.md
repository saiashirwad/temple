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

## Inspect the shipped Dholes

The adult and the grizzled, notched-ear variant share the adult's 29-joint rig and clip library. The grizzled file includes an idle clip for standalone inspection. The Pack selects a coat per individual and scales gait playback by ground speed and body size. Set the renderer input's optional `clip` to select a motion. `lie_down`, `lunge` and `bite` play once. The World supplies translation and heading, including the arc for `circle` and backward travel for `retreat`.

The [turntable before](dhole-asset/before.webp), [adult](dhole-asset/adult.webp) and [grizzled Dhole](dhole-asset/grizzled.webp) use the same studio lighting. Compare the muzzle, ear fringe and cheek ruff with the [Kabini portrait](https://commons.wikimedia.org/wiki/File:Wild_dog_Kabini.jpg) and the resting posture with [Vikram Nanjappa's Kabini photograph](https://www.evolveback.com/blogs/dholes-whistling-hunters-of-kabini.html). The whistle pose draws on the description of a Dhole calling while walking in [Pench field footage](https://www.youtube.com/watch?v=GB8aNVNxeWI).

The [gaits](dhole-asset/gaits.webp), [attention and calling](dhole-asset/listening.webp), and [interaction and rest](dhole-asset/interaction.webp) sheets sample the exported clips at eighths of a cycle. The fixed-camera Pack recordings show the [previous mesh](dhole-asset/pack-before.mp4) and the [new pair of coats](dhole-asset/pack-after.mp4) with their [encounter traces](dhole-asset/encounter.json). In the [torch recording](dhole-asset/torch.mp4), the player turns left, aims down and steps toward the Pack.

```sh
npx tsx tools/beasts/dhole.ts
npm run assets:sheets -- --asset dhole --asset dhole-grizzled --out /tmp/dhole-turntables
npx tsx tools/beasts/clip-sheets.ts dhole /tmp/dhole-clips
npm run scenario -- world.walk --game --built --seed 42 --param encounter=dholes-up-close --shot encounter --clip 3 --out /tmp/dhole-pack
```
