Status: done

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

The adult, notched-ear grizzled Dhole and slimmer young adult share 29 joints and the adult’s 19 clips. Each variant also has an embedded idle for standalone inspection. The Pack matches gait playback to ground speed and individual scale. The World supplies translation and heading, including backward travel for retreat.

The turntables pair eight daylight and eight night views with photographs of wild Dholes from Kabini and Nagarhole. Compare the silhouette and tail in the profile views, then inspect the ears, eyes and muzzle in the [three-angle face study](dhole-asset/faces.webp). The face-study rows show the adult, grizzled Dhole and young adult from top to bottom.

| Adult | Grizzled | Young adult |
| --- | --- | --- |
| [![Adult with photo references](dhole-asset/adult.webp)](dhole-asset/adult.webp) | [![Grizzled with photo references](dhole-asset/grizzled.webp)](dhole-asset/grizzled.webp) | [![Young adult with photo references](dhole-asset/young-adult.webp)](dhole-asset/young-adult.webp) |

Karunakanth’s portrait supplied samples of coat grain, nose leather and the eye. The face, pinnae, and nose have separate texture regions. Masked fur cards follow the skin through the ruff, belly, legs and tail. Rohit Varma’s side view shows the chest, lower legs and tail in profile. [Kabini portrait, CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:Wild_dog_Kabini.jpg) · [Nagarhole profile, CC BY-SA 2.0](https://commons.wikimedia.org/wiki/File:Dhole_Habitat_Image_1_(cropped).jpg)

### Bridge comparison

The [original Pack temperament view](dhole-asset/bridge-original.webp) includes a browsing muntjac directly ahead of the camera. The stand-your-ground preset now gives the three Dholes space beside it and lets the torch come up before the Pack arrives. The following comparison uses that staging on both sides. Both frames were captured on the first presented frame at seed 42, Tick 91, with all three controls at 50%. The legacy side uses the previous adult in the young adult’s slot. The camera and serialized Model matched exactly. [Shared capture state](dhole-asset/bridge-state.json)

| Previous Dhole assets | Revised Dhole assets |
| --- | --- |
| [![Previous Pack at the bridge](dhole-asset/bridge-before.webp)](dhole-asset/bridge-before.webp) | [![Revised Pack at the bridge](dhole-asset/bridge-after.webp)](dhole-asset/bridge-after.webp) |

The [gaits](dhole-asset/gaits.webp), [attention and calling](dhole-asset/listening.webp), and [interaction and rest](dhole-asset/interaction.webp) sheets sample each exported clip at eighths of a cycle. The foot-contact test measures paw drift using the shipped animation keys.

```sh
npx tsx tools/beasts/dhole.ts
npm run assets:sheets -- --asset dhole --asset dhole-grizzled --asset dhole-young --out /tmp/dhole-turntables
npx tsx tools/beasts/clip-sheets.ts dhole /tmp/dhole-clips
npm run scenario -- pack.temperament --seed 42 --shot temperament --out /tmp/dhole-bridge
npm run scenario -- world.walk --game --built --seed 42 --param encounter=stand-your-ground --shot encounter-start --shot encounter --out /tmp/dhole-pack
```
