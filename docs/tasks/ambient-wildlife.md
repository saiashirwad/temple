Status: done

# Task: ambient wildlife

Read `AGENTS.md`, `GLOSSARY.md`, `docs/adr/0001-model-world-split.md` and `docs/adr/0003-no-general-ecs.md` first.

## Goal

The night forest and town edge feel alive with animals beyond the Pack and the Herd. They are mostly harmless, and they behave believably. They make the world richer and give the player signals, without becoming a horror game.

## Scope

1. Research and pick 6–10 animals of a Western Ghats night, and write down why each one fits. Candidates: sambar deer (alarm bark), spotted deer, wild boar, gaur, Nilgiri langur or bonnet macaque roosting (alarm calls), Malabar giant squirrel at dusk, Indian crested porcupine, mouse deer, civets on the town edge, fruit bats over the river, owls (mottled wood owl, brown fish owl), nightjars, frogs by the water, fireflies (which already exist), stray dogs and cattle in the town.
2. For each animal, provide a mesh and clips, or a lighter representation where it reads only at a distance (bats, birds, frogs as sound plus eyeshine). Record every asset in the manifest with source and licence.
3. Give each animal simple perception-driven behaviour: flee, freeze, alarm calls, grazing, roosting, foraging. Alarm calls should be meaningful signals: deer and langurs call when the Pack is near, which the player can learn to read. Behaviour state belongs in the Model and movement belongs in World tables (ADR 0001, 0003).
4. Place each animal by habitat (water, forest, town edge, canopy), and stay deterministic from the seed.
5. Add sounds for calls through the existing sound system (`src/audio/sound.ts`), using CC0 or properly licensed recordings.

## Integration

Another task is moving `src/sim/` into a Model/World split (branch `model-world-split-fixed-tick`), and another is rewriting Pack and Herd behaviour (`docs/tasks/wildlife-behavior.md`). Run `git fetch` and check `gh pr list`. Build on the slice if it has merged, or branch from it if it exists. Otherwise start with assets, research and pure behaviour modules, and integrate later.

## Done when

- `npm run check` and `npm run build` pass.
- Turntable sheets exist for every new mesh.
- Headless captures or clips at the river, the forest trail and the town edge show the animals.
- An alarm call can be heard and traced to the Pack's approach in a capture's state trace.
- `npm run startup` and the frame time at a fixed forest viewpoint are no worse than the baseline in `docs/plan.md`.
