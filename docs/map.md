# The map

A top-down map of the whole World. Open `map.html` on the Vite development server (`/map.html`). It draws in 2D, so it needs no GPU and works in any browser, an Amp orb's included.

```sh
npm run dev        # then open http://localhost:5173/map.html
```

The map is for **pointing at things**. Click something, copy its ID, and paste it in a message to an agent: "move `building:house:12` next to `viewpoint:tea`". Editing is off until you turn on **Edit mode**.

## Select

| Do | How |
| --- | --- |
| Pan, zoom | Drag the ground, scroll. North is up (-z), east is right. |
| Select one thing | Click it. |
| Select several | Shift-click to add or remove one. Shift-drag, or the **Drag a box** tool, draws a box and selects everything inside it. |
| Clear | **Clear**, or Esc. |
| Copy | **Copy IDs** puts every selected ID on the clipboard (see below). |
| Find a thing | Type in the search box: name, ID or kind. Choosing a result selects it and zooms to it. |
| Jump to it in the game | With one thing selected, **Jump here in game** opens `/?seed=42&preset=…`, `&encounter=…` or `&at=x,z,yaw,pitch,height`. Click bare ground for a free camera there. |
| Show the player | With the game open in another tab of the same browser, the map shows where you stand. Without one, it shows the last place it heard. `?player=x,z,yaw` sets it. |

The right panel lists each selected thing with its ID, kind, name and position. Select one thing and it also says which file authors it and how to find it there.

Links keep their state: `?view=x,z,metresPerPixel`, `?select=<id>` (repeat it for several), `?layers=water,paths,town` (shows exactly those layers), `?edit`.

### What the layers show

The first look is the ground, forest, water, roads, buildings, trail features, viewpoints and encounters. People's routes and vehicle routes are off until you turn them on; the understory (tens of thousands of ferns and shrubs) too.

| Layer | From |
| --- | --- |
| Ground and contours | `heightAt()`, the same function the game stands on: shaded relief and a contour line every 10 m |
| Forest canopy, understory | the baked World pack's placement rows, drawn as density; close in, each crown is its own circle and can be selected |
| Water | the river, brooks, the temple tank and the paddy |
| Roads and trail | `roadZ`, `LANES`, `SCHOOL_PATH`, the trail generator, the bridge |
| Buildings | `PLOTS` (houses), `CHURCH`, `MOSQUE`, `SCHOOL`, the temple, groves, the bungalow |
| Trail features | `SITES`, machans, wayside shrines, the falls, the banyan |
| Viewpoints | `SPOTS` in `src/content/viewpoints.ts`: a ring, with a tick for the way the camera looks |
| Encounters | `RUNS` in `src/game/presets.ts`, the dhole pack's spawn ring, the elephant herd's glade |
| People routes, vehicle routes | the baked NPC plans in the World pack, `VEHICLES` |

Colours and symbols are in `src/map/palette.ts` and `src/map/icons.ts`; the legend draws the same symbols.

## IDs

An ID names one thing, from its identity and not from where the map happens to keep it, so it survives reordering code that does not change that thing. Every ID is the text before the first space in a line of the copy: `- <id> | <type> | <name> | <where> | <source>`.

| ID | Names | Resolves to |
| --- | --- | --- |
| `viewpoint:<key>` | A viewpoint | `SPOTS["<key>"]` in `src/content/viewpoints.ts`. The key is the object key (`church`, `tea`, `3`, `H`). |
| `encounter:<id>` | An encounter's starting place | The entry of `RUNS` in `src/game/presets.ts` whose `id` is `<id>`. |
| `dholes:pack`, `herd:glade` | The pack's spawn ring, the herd's glade | `TUNING.dholes` (`src/content/tuning.ts`), `GLADE` (`src/world/trail/jungle.ts`) |
| `building:temple` | The temple compound | `COMPOUND` in `src/content/world.ts` |
| `building:church`, `building:mosque`, `building:school` | Their walled grounds | `CHURCH`, `MOSQUE`, `SCHOOL` in `src/world/town/town.ts` |
| `building:house:<n>` | A house | `PLOTS[<n>]` in `src/world/town/town.ts`. The layout is seeded, so `<n>` is stable until the layout rules change. |
| `building:bungalow` | The forest bungalow | `BUNGALOW` in `src/world/trail/bungalow.ts` |
| `grove:<n>` | A planted grove | `GROVES[<n>]` in `town.ts` |
| `path:road`, `path:trail`, `path:school`, `path:lane:<n>` | Roads, the forest trail, the school path, a lane | `roadZ`, the trail generator, `SCHOOL_PATH`, `LANES[<n>]` |
| `water:river`, `water:pond`, `water:paddy`, `water:brook:<n>` | Water | `RIVER`, `POND`, `PADDY`, `BROOKS[<n>]` |
| `prop:bridge`, `prop:banyan`, `prop:falls`, `prop:site:<key>`, `prop:machan:<n>`, `prop:shrine:<n>` | Trail features | `BRIDGE`, `BANYAN`, `FALLS`, `SITES.<key>`, `MACHANS[<n>]`, `SHRINES[<n>]` |
| `npc:<who>:<n>` | A person's plan | The `<n>`th plan (counting from 0) for avatar `<who>` in `rawPlans()` in `src/content/npc-plans.ts`, then `homePlans()` in `npc-homes.ts`. Reordering other people's plans does not rename yours. |
| `vehicle:<kind>` | A vehicle's route | The `VEHICLES` entry in `src/content/traffic.ts` whose `kind` is `<kind>` |
| `planting:<row>` | A tree or plant | Row `<row>` of the baked World placement table at the default seed (42) |
| `point:<x>,<z>` | A bare spot of ground | Those metres, to a tenth |
| `region:<x0>,<z0>,<x1>,<z1>` | A box of ground, metres | The rectangle; the trees and plants inside it are its content |

### Resolving an ID

An agent given an ID does not need the map:

```sh
npm run map:id -- viewpoint:church building:house:12 npc:tea_m01:0
```

It prints each ID's kind, name, position, the file that authors it, where in it to look, and for a viewpoint the line number. It exits 1 on an ID nothing has. `npm run map:id -- --list` prints every feature ID. `npc:` and `planting:` IDs live in the baked World pack, so asking for one bakes it (about ten seconds).

`planting:<row>` is only as stable as the seed and the planting rules: changing either renumbers the rows. A `region:` is the stable way to refer to forest: it means "the trees here", whichever they are.

## Edit mode

Turn on **Edit mode** (bottom of the right panel, or `?edit`). Then dragging a movable thing carries it, and typing an x and z in its panel places it. **Save** writes it into the content data and reloads the map; **Discard** drops unsaved moves; **Put back** restores a moved building, with a dashed outline showing where the layout rules had put it. Nothing moves without Edit mode.

| Moves | Saved to |
| --- | --- |
| Viewpoints whose position is a literal | The two numbers in their line of `src/content/viewpoints.ts` |
| Church, mosque, school, houses | An entry in `src/content/placement-moves.json` (`church`, `mosque`, `school`, `house:<n>`), with `from` holding where the rules put it. `town.ts` applies it last, so a move changes nothing else: the same houses are built, in the same order. |

Everything else is read only, and its panel says why and what to change. A save is refused if the file changed since the map loaded. The dev server's endpoint is `tools/build/placement-edit-plugin.ts`; the text and JSON changes are `src/map/edits.ts`, which the tests run.

## How it is built

The map follows the game's own pattern ([ADR 0009](adr/0009-map-edits-content.md)).

| Part | File | Role |
| --- | --- | --- |
| Features | `src/map/features.ts` | `collectFeatures()`: every thing on the map as plain data read from the content and World exports the game builds from. A feature has its ID, kind, geometry, authoring file and how to find it, whether it moves, and how to jump to it. |
| IDs and selections | `src/map/ids.ts`, `selection.ts` | What a selection is called, the copy text, `resolve()` back from an ID, what a box contains. |
| Model | `src/map/model.ts` | View, layers, tool, selection, gestures, edit mode and unsaved moves, and one pure `update(model, command)`. No DOM. |
| Edits | `src/map/edits.ts` | A move as a typed edit, and the pure change it makes to each content file. |
| Look | `src/map/palette.ts`, `icons.ts`, `canopy.ts`, `terrain.ts`, `lod.ts` | The one cartographic style: palette, symbols, forest as density, contours, and what shows at which zoom. |
| View | `src/map/Map.svelte`, `draw.ts`, `pick.ts` | Turns pointer and keys into Commands and draws the Model on a canvas. It decides nothing. What cannot be seen at a zoom cannot be picked. |
| Store | `src/map/store.svelte.ts` | Holds the Model in a rune; copies, saves, builds jump links, hears the player. |

## Building on it

A new control surface, such as a WorldEdit-style tool for tree distribution, plugs in at three places:

1. **A layer**: features in `collectFeatures()` (or a column set beside `trees.ts`) and a name in `LAYERS`.
2. **A tool**: a `Tool` and Commands in `update`, so a click, a drag or a brush stroke becomes data in the Model. A tool gets world coordinates from `toWorld`, and can already select by `region:` box.
3. **A save**: a new kind in `placementEdit` and a pure function in `edits.ts` that writes the content file the tool edits. The vegetation, terrain and path brushes already write `src/content/world-edits.json` through `/@temple/world-edits`.

## What is not done

- Trees and plants are drawn and can be selected, not moved: their places come from seeded planting.
- The herd's glade, the trail, the river, NPC routes, the bungalow, the temple, the pond and the paddy are placed by rules, generators or constants, so they are read only.
- Viewpoints can be moved but not turned.
