# temple

A night walk from a small Kerala town at the edge of the Western Ghats to a forest bungalow, on the 41st night after a grandfather's death. The aim is to let people who have never been to Kerala feel the place.

- [Vision](docs/vision.md): the experience we're reaching for, with research in [docs/research](docs/research).
- [Plan](docs/plan.md): purpose, quality bar, night art direction and goals.
- [What's left](todo.md): open work, in order.
- [Decisions](docs/adr) and [glossary](GLOSSARY.md).

```sh
npm ci
npm run dev
```

Click **Explore** or press `/` to search places, encounters, times and actions. Select **Time** to compare Dawn, Day, Dusk and Night without moving or advancing the Storyline. Start directly in daylight with `/?seed=42&time=day`.

On a GPU after `npm run build`, run `node --import tsx tools/light-sheet.mjs /tmp/views J 1 2 3 forest-trail o` to see the same views at all four times. Omit the viewpoint keys for the full catalogue. `node tools/lighting-walk.mjs --metrics --fullhd /tmp/walk` measures settled frames at five stops along the walk.

### In an Amp orb

`.agents/setup` installs dependencies and Playwright's Chromium. `amp orb services ensure` starts the dev server from `.amp/services.yaml` and prints portal links for the game and the workbench. The dev server bakes the world packs as soon as it starts (about 45 s on a 4-CPU orb), so later page loads are fast.

An orb has no GPU, so its headless Chromium draws a white canvas. Check renders through the portal in your own browser, or on the Mac satellite: its headless Chromium gets a real Apple GPU adapter.

```sh
npm ci && npx playwright install chromium && npx vite build
npm run startup -- --runs 3 --detail --mbps 50 --latency 40 --out /tmp/boot '/?seed=42'
```

`--out` saves each run's timings, resource waterfall and a screenshot of the first frame.

### Production

`npm run deploy` builds the game and publishes `dist/` to [kerala.texoport.in](https://kerala.texoport.in) as Cloudflare Workers static assets (`wrangler.jsonc`). It needs `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The opt-in `?heroTrees` trial is not uploaded: four of its textures exceed Cloudflare's 25 MiB per-file limit.

## Test harness

`npm run record` jumps to any game state, draws it for real under a hand-stepped clock and records video, screenshots and Model samples, with checks for stuck keys, drift and encounters started in the dark. It needs a GPU, so from an orb it runs on a Mac satellite (`bash tools/record/mac.sh`); state checks run in the orb itself. [How it works and the commands](docs/harness.md), and [the verify skill](.agents/skills/verify/SKILL.md) for an agent.

```sh
npm run record -- --doctor
npm run record -- --suite --built
npm run record -- --start dhole-pack --advance 6 --out /tmp/rec
```

## Map

`/map.html` on the Vite development server is a static top-down map of the whole World: ground and contours, forest canopy, water, roads and trail, the town and its buildings, trail features, viewpoints, encounters, and optionally NPC and vehicle routes. Click or box-select things, and **Copy IDs** gives stable IDs to paste into a message to an agent; `npm run map:id -- <id>` resolves one back to its code. Dragging to move is behind an **Edit mode** toggle. [IDs, editing and how it is built](docs/map.md)

## Workbench

Open [the workbench](http://localhost:5173/?workbench=1) on the Vite development server. The dock shares the game canvas. Choose a Control surface, viewpoint, encounter or a Storyline replay. Collapse the dock to play, or open **Model** to inspect the latest Tick. Knobs are sliders that apply as you drag. A knob that needs a restart shows a dot, and **Restart to apply** appears. **Capture** downloads a JSON checkpoint in the browser and calls the same capture observer used by headless scenarios.

Choose **Night look** to tune the moon diameter, valley fog, canopy shafts and exposure at the current viewpoint. [Matched night captures and reproducible cameras](docs/tasks/cinematic-night.md)

For **Forest distribution**, layout seed and placement density rebuild the World after **Restart to apply**. Map extent, placement group and meadow grass filter the survey of the installed placements. The map runs north-up. Expand **Placements** for counts by species and placement group within the displayed extent. The verdict checks the density mask across the whole World.

```sh
npm run scenario -- --list
npm run scenario -- forest.distribution --seed 42 --param density=65 --param region=bridge --shot distribution --out /tmp/temple-forest
npm run scenario -- world.walk --game --built --shot bridge --out /tmp/temple-bridge
```

Pass a complete JSON object with `--param 'knobs={"seed":42,"density":65,"region":"bridge","group":"all","grass":true}'`, or use individual URL parameters to override its fields. Forest planting defaults live in `src/content/vegetation.json` (density 0–1). Map defaults live in `src/content/forest-inspection.json`. The Control surface accepts density as a percentage. Each headless capture saves the frame, applied knobs, planting JSON, placement counts, Model and verdict in the output directory.

### Edit the World

Choose **Edit World** in the workbench. Alt-click the ground to stamp a brush, or enter X and Z in metres and select **Apply brush**. **Save** writes the pending strokes to `src/content/world-edits.json` and reloads at the current viewpoint. Collision, soil cover and story props refresh with the bake.

| Brush | Authored result |
| --- | --- |
| Terrain | Raise or lower the ground, smooth toward neighbouring heights, or flatten toward the height under the brush centre. Strength limits the change in metres per stroke. The two-metre height grid interpolates between samples. |
| Vegetation | Paint trees, ferns, other understory, grass, or all groups. −1 excludes a group, zero restores its seeded distribution, and +1 adds the full density of seeded candidates. Positive tree and understory strokes plant teak and ginger respectively. |
| Path wear | Set foot traffic from 0 to 1 on the nearest trail stretch. Radius is measured along the trail in both directions. The tread, missing and sunken kerbs, and moss share the resulting wear. |

A JSON edit list uses the same brush operations as the dock. The brook-crossing example raises a mound, clears a glade, plants ferns and wears the trail. Preview it headlessly with the command below. Add `--save-edits` to exercise Save, or use the CLI to apply the list directly. Applying the list twice raises the mound twice.

```sh
npm run scenario -- world.edit --seed 42 \
  --param "edits=$(cat docs/captures/world-edit/brushes.json)" \
  --shot terrain-1 --shot vegetation-2 --shot vegetation-3 --shot path-4 --out /tmp/temple-brushes
npm run world:edit -- docs/captures/world-edit/brushes.json
npm run build
npm run scenario -- world.walk --built --game --seed 42 --param preset=brook-crossing \
  --shot brook-crossing --out /tmp/temple-brook
```

The old workbench's iframe tour and bungalow rehearsal UI now use the game viewpoints and replay. The asset inspector and turntable studio moved to the asset library. We retired the standalone bungalow placement, soil and NPC route diagrams. The authored data and simulation tests remain available.

## Storylines

Add a Storyline in `src/content/storylines/*.story.ts`. The [authoring guide](docs/storyline-format.md) includes a complete character and the departure and bungalow replay commands. Capture the tea seller's reply with the full game running headlessly.

```sh
npm run build
npm run scenario -- world.walk --built --game --seed 42 --param encounter=tea-seller --shot encounter --out /tmp/tea-seller
```

## Traffic

The scooter, the auto and the bus are Model state (`src/sim/traffic.ts`). They slow and stop for you, for anyone on the road and for a slower vehicle ahead, then go on; the solid world holds you out of their bodies. Watch the bus stop for you in the road. [Before and after clips](docs/captures/vehicles/README.md)

```sh
npm run build
npm run scenario -- world.walk --game --built --seed 42 --param encounter=bus-yields --shot encounter-start --clip 30 --out /tmp/bus-yields
```

## Inspect assets

Run `npm run assets -- --list` to list asset IDs, kinds, sources and licences and check shipped files. Register a file-backed mesh in `src/content/asset-files.ts` with its path relative to `public/`. Poly Haven import recipes live in `src/content/props.ts`. An optional `reference` is an image path relative to `public/`.

Open **Asset library** from the workbench, select a mesh, then choose **Turntable sheet** to view or save the PNG. The same sheet can be rendered headlessly from the command line.

```sh
npx playwright install chromium
npm run assets:sheets -- --out /tmp/temple-asset-sheets
npm run assets:sheets -- --kind skinned --out /tmp/temple-people-and-beasts
npm run assets:sheets -- --asset monobloc --asset dev_m11 --asset elephant-cow --out /tmp/temple-samples
```

The default selection includes file-backed and procedural meshes. Use `--kind mesh` for rigid geometry or `--kind skinned` for people and beasts. Each PNG contains eight angles and a close-up in both daylight and night lighting. The sample command writes `monobloc.png`, `dev_m11.png` and `elephant-cow.png` in `/tmp/temple-samples/`.

## Town hero assets

To regenerate the rickshaw and Nandi meshes, install the offline sculpting tools in a Python 3.14 environment and run the model shrinker.

```sh
python3.14 -m venv /tmp/temple-models
/tmp/temple-models/bin/pip install -r tools/models/hero/requirements.txt
HERO_PYTHON=/tmp/temple-models/bin/python npm run gen:models -- rickshaw nandi
```

Inspect the hero assets under night lighting or capture their placements in the World.

```sh
npm run scenario -- asset.inspect --param asset=models/rickshaw.glb --param light=night --target canvas --out /tmp/rickshaw
npm run scenario -- asset.inspect --param asset=models/nandi.glb --param light=night --target canvas --out /tmp/nandi
npm run scenario -- world.walk --game --seed 42 --shot parked-rickshaw --shot nandi --out /tmp/town-heroes
```

## Listen to the night walk

Play the clips in stereo. Each uses the game mix and seed 42.

| Clip | Listen for |
| --- | --- |
| [Town](docs/captures/night-soundscape/town.webm) | Thakil and nadaswaram from the temple gate, dogs farther along the street, and muffled Malayalam speech near a house. |
| [River](docs/captures/night-soundscape/river.webm) | Water below the bridge, frogs at the bank and hard footfalls on the deck. |
| [Forest trail](docs/captures/night-soundscape/forest.webm) | Sandals change from laterite to leaf litter. Sneaking, walking and running change the attack against insects, bamboo, drips and canopy wind. |
| [Pack approach](docs/captures/night-soundscape/pack.webm) | The Dhole whistle comes from ahead, with an answer across the trail. Insects and frogs recede as the Pack closes. Water keeps running. |

To reproduce the clips and their JSON traces, run `npm run build`, then `node tools/sound/capture.mjs /tmp/night-walk`. For a live approach, open `/?preset=2&seed=42`, click Sound, then press backquote followed by lowercase **w**.

The clip soundtracks use the credited recordings under their respective licences. The mixed audio is available under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). [Recording credits](public/sound/CREDITS.txt)

## Ground at walking height

The seed-42 comparisons show torchlit litter, a compound wall, temple steps, a laterite cutting, a boulder and the town approach. [Matched frames and geometry counts](docs/captures/surface-dressing/README.md)

Open the development workbench and select the **torchlit laterite trail** viewpoint to inspect the same baked kerbs and ground as the game. The four direct views are `?preset=town-soil`, `?preset=trail-soil`, `?preset=forest-soil` and `?preset=riverbank`. Give the torch a few seconds to reach full brightness in the forest.

The base foot-traffic profile in `src/content/trail-wear.json` interpolates between distances along the route. Local brush strokes blend over that profile. The build and dev server bake both terrain resolutions, the trail texture, plant placements and kerbs from the same authored World. Run `npm run gen:trail` when regenerating the route itself.


```sh
npm run build
npm run scenario -- world.walk --game --built --seed 42 --shot town-soil --shot trail-soil --shot forest-soil --shot riverbank --out /tmp/temple-ground
```

Open `/?heroTrees&seed=42&preset=2` for the three-species tree trial. Use `preset=tree-roots` for the torch-lit banyan or `preset=tree-leaves` for a foreground shoot. [Engine comparisons, budgets and rollout verdict](docs/captures/hero-trees/README.md)
