Status: done

# Task: make the Herd Asian elephants

Read `AGENTS.md`, `GLOSSARY.md` and `docs/adr/0007-hero-assets-as-meshes.md` first.

## Goal

The Herd in the glade reads as Asian elephants (*Elephas maximus*) of the Western Ghats. Today `public/beasts/elephant-cow.glb`, built by `tools/beasts/elephant.ts` from an AnimalAnimator rig, has an African silhouette: large ears, a sloped back and a two-lobed trunk tip. The turntable sheet (`npm run assets:sheets -- --asset cow`) shows it clearly.

## Scope

1. Give the Herd Asian anatomy: small rounded ears, a twin-domed head, a convex or level back that peaks mid-body, a single-finger trunk tip, small or absent tusks on cows, depigmented pink mottling on the ears and trunk base, and darker grey skin.
2. Provide three distinct bodies (cow, sister, calf) with different size, age and pigmentation.
3. Keep the existing clips working (idle, walk, feed, alert, charge) and keep the rig compatible with `src/render/actors/herd.ts`. If you rebuild the mesh, retarget the clips.
4. Rename the asset from `cow` to `elephant-cow` and so on, and update the manifest and the code that loads it.
5. Record the source and licence of anything you use in the manifest.

Stay out of `src/sim/` and `src/game/`. Another task is rewriting them, so keep any change in `herd.ts` to loading and asset names.

## Done when

- `npm run check` and `npm run build` pass.
- Turntable sheets for all three bodies are compared with reference photos of Kerala elephants and read as Asian.
- A capture of the glade encounter (`/?preset=` for the Herd, see `src/game/presets.ts`) shows the Herd animating as before.

## Anatomy and motion captures

The [cow](asian-elephants/cow.webp) and [calf](asian-elephants/calf.webp) sheets include Timothy A. Gonsalves’s photograph of a cow and calf in Mudumalai. The [sister](asian-elephants/sister.webp) sheet includes Sanchaykumarg’s side view from Periyar. Each sheet shows the same body in daylight and at night. [Photograph sources and licences](../../public/beasts/CREDITS.txt)

The [torch close-up](asian-elephants/glade.webp) is a frame from the glade. The [warning encounter](asian-elephants/warning.webp) follows the cow from feeding through display to a mock charge. The [checkpoint trace](asian-elephants/warning.json) records the Model reactions. The [full charge](asian-elephants/charge.webp) uses the ordinary game entry and the glade and charge keyboard presets.

```sh
npm run assets:sheets -- --asset elephant-cow --asset elephant-sister --asset elephant-calf --out /tmp/herd-sheets
npm run scenario -- world.walk --game --built --seed 42 --param encounter=herd-warning --shot encounter-start --shot encounter --clip 8 --out /tmp/herd-warning
npm run scenario -- world.walk --game --built --seed 42 --param at=-110.5,-256.5,-1.66,-0.04,1.60 --shot camera --clip 3 --out /tmp/herd-torch
```
