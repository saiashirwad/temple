# Distance detail on the night walk

The clearest difference is on the bridge. Moonlight now passes through the canopy across the ravine and casts shafts onto the deck while the trees are still impostors. At the overlook, crowns keep their shape against the layered valley fog as the camera advances. [Before](before.webm) · [After](after.webm)

Both clips use the dense planting, elevated canopy portraits, four-sample coverage and cinematic night look from `5b69beb`, seed 42, headless production Chromium, an 800 × 480 viewport and render scale 1. Each clip follows the same 482 camera poses at walking height, with the Model held at Tick 180. The camera follows the trail from the town sign to the centre of the bridge, then cuts to a six-metre approach to the town overlook. The deck section follows the bridge height. The town, forest and bridge approaches advance 0.2 m per recorded frame, the connecting trail sections 2 m, and the overlook 0.15 m.

| Location | Before | After |
|---|---|---|
| Town entry | Ordinary play could present 128 px preview tiles and replace their mips globally. The capture presets already used full materials. Residents could arrive after the town became visible. | Base tiles, surface scans and nearby residents are ready at reveal. With the full colour and data responses held, main revealed its preview and this build waited. All four entries below presented full materials on their first frame. |
| Town lamps and terrain | A halo could enter at the 45 m cutoff or displace another at the slot limit. The lighting grid used 15 m cells even for lights with longer reach. Ground relief faded by camera distance as well as by mip. | Halos fade at the distance and priority limits, grid cells cover the longest lamp range, and the ground normal follows the projected texture footprint. |
| Forest trail | Leaves in portraits had baked directional shading and a different albedo response from the mesh. A diagonal viewing angle could switch the entire distant silhouette. | Four side views and the roof view carry albedo, specimen normals combined with leaf-cluster relief, and surface depth. Fixed axial cutouts preserve their silhouette as the camera turns. Kit hands four samples per pixel over to the near mesh across a 16 m band centred at 22 m on desktop. The same moon, lamps, ambient light, fog and grade apply on both sides. |
| Forest floor | Grass density faded by dropping whole tufts. A camera cell crossing first requested the next ring of specimen meshes. | Blades narrow before their tuft leaves the draw list. Vegetation also requests cells ahead of the camera and along its measured travel direction, retaining coverage behind the player. |
| Bridge and overlook | Distant cutouts contributed neither ambient-occlusion depth nor moon casters. The shadow-map boundary switched directly to the next cascade or to full light. | Both passes include the cutouts. The moon blends the outer edge of each cascade, including the last map, and retains the kit’s cached far-cascade redraw. |

The portraits are baked from each specimen alongside its mesh. Runtime uses kit texture arrays, instance coverage, culling and distance fades. This keeps distant trees available before individual near meshes stream in. The far representation still approximates leaf-scale geometry. The captures test the route and the default cinematic grade.

## Four-sample handoff

A separate approach follows a teak crown from 32.5 m to 9.6 m. The camera tracks the same specimen as its mesh takes over. The headless WebGPU probe found four-sample attachments and a fragment sample mask on the near-tree, distant-tree and distant coverage pipelines. The single-sample AO, moon and reflection passes use solid cutouts. [Teak handoff](teak-handoff.webm)

## Fixed viewpoints

Each cell gives before → after. The ranges cover nine measured World submissions with the camera held, including far-cascade refreshes. They include shadow and reflection passes, indirect argument counts read back from the GPU, and draws replayed from render bundles. Texture MiB estimates explicitly allocated WebGPU textures including layers, mips and samples, counting depth24plus at four bytes per sample. Shader modules are cumulative on the same walk. [Camera poses and individual submissions](state.json)

| View | Draws | Submitted triangles (millions) | Texture MiB | Shader modules |
|---|---:|---:|---:|---:|
| Town | 1,330–1,666 → 1,434–1,798 | 6.31–8.28 → 6.35–8.34 | 644.3 → 652.3 | 297 → 293 |
| Forest | 1,399–1,872 → 1,397–1,868 | 6.28–8.65 → 6.41–8.80 | 642.8 → 650.8 | 297 → 293 |
| Bridge | 1,425–1,908 → 1,423–1,904 | 4.01–5.55 → 4.04–5.59 | 648.1 → 656.2 | 313 → 309 |
| Overlook | 1,886–2,369 → 1,881–2,362 | 8.57–10.69 → 8.86–11.00 | 648.1 → 656.2 | 313 → 309 |

## Cold production entry

One plain Chromium load per entry, seed 42. Bytes include transfers completed by reveal. The town and bridge entries now prepare nearby residents up front. The baked specimen pack adds two reverse views and stores depth in the existing half-resolution relief texture.

| Entry | Bytes before → after | Shader modules before → after |
|---|---:|---:|
| Town | 44,980,473 → 73,279,862 | 161 → 289 |
| Bridge | 40,457,788 → 71,438,539 | 132 → 219 |
| Bungalow ending | 39,405,954 → 44,348,967 | 137 → 143 |
| Herd | 53,691,779 → 57,756,210 | 144 → 150 |
