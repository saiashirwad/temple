# Distance detail on the night walk

The clearest difference is on the bridge. Moonlight now passes through the canopy across the ravine and casts shafts onto the deck while the trees are still impostors. At the overlook, crowns keep their shape against the layered valley fog as the camera advances. [Before](before.webm) · [After](after.webm)

Both clips use the cinematic night look from `489a27b`, seed 42, headless production Chromium, an 800 × 480 viewport and render scale 1. Each clip follows the same 482 camera poses at walking height, with the Model held at Tick 180. The camera follows the trail from the town sign to the centre of the bridge, then cuts to a six-metre approach to the town overlook. The deck section follows the bridge height. The town, forest and bridge approaches advance 0.2 m per recorded frame, the connecting trail sections 2 m, and the overlook 0.15 m.

| Location | Before | After |
|---|---|---|
| Town entry | Ordinary play could present 128 px preview tiles and replace their mips globally. The capture presets already used full materials. Residents could arrive after the town became visible. | Base tiles, surface scans and nearby residents are ready at reveal. With the full colour and data responses held, main revealed its preview and this build waited. All four entries below presented full materials on their first frame. |
| Town lamps and terrain | A halo could enter at the 45 m cutoff or displace another at the slot limit. The lighting grid used 15 m cells even for lights with longer reach. Ground relief faded by camera distance as well as by mip. | Halos fade at the distance and priority limits, grid cells cover the longest lamp range, and the ground normal follows the projected texture footprint. |
| Forest trail | Leaves in portraits had baked directional shading and a different albedo response from the mesh. A diagonal viewing angle could switch the entire distant silhouette. | Both sides of each fixed axial cutout use baked albedo, specimen normals and surface depth. Kit hands pixels over to the near mesh across 16 m. The same moon, lamps, ambient light, fog and grade apply on both sides. |
| Forest floor | Grass density faded by dropping whole tufts. A camera cell crossing first requested the next ring of specimen meshes. | Blades narrow before their tuft leaves the draw list. Vegetation also requests cells ahead of the camera and along its measured travel direction, retaining coverage behind the player. |
| Bridge and overlook | Distant cutouts contributed neither ambient-occlusion depth nor moon casters. The shadow-map boundary switched directly to the next cascade or to full light. | Both passes include the cutouts. The moon blends the outer edge of each cascade, including the last map, and retains the kit’s cached far-cascade redraw. |

The portraits are baked from each specimen alongside its mesh. Runtime uses kit texture arrays, instance coverage, culling and distance fades. This keeps distant trees available before individual near meshes stream in. The far representation still approximates leaf-scale geometry. The captures test the route and the default cinematic grade.

## Fixed viewpoints

Each cell gives before → after. The ranges cover nine measured World submissions with the camera held, including far-cascade refreshes. They include shadow and reflection passes, indirect argument counts read back from the GPU, and draws replayed from render bundles. Texture MiB estimates explicitly allocated WebGPU textures including layers, mips and samples, counting depth24plus at four bytes per sample. Shader modules are cumulative on the same walk. [Camera poses and individual submissions](state.json)

| View | Draws | Submitted triangles (millions) | Texture MiB | Shader modules |
|---|---:|---:|---:|---:|
| Town | 1,418–1,779 → 1,437–1,802 | 7.16–10.37 → 7.25–10.45 | 604.4 → 642.4 | 296 → 292 |
| Forest | 1,395–1,867 → 1,399–1,871 | 7.21–10.26 → 7.44–10.49 | 604.4 → 642.4 | 296 → 292 |
| Bridge | 1,418–1,899 → 1,410–1,887 | 4.76–7.25 → 4.97–7.45 | 609.7 → 647.7 | 312 → 308 |
| Overlook | 1,883–2,364 → 1,870–2,347 | 8.99–11.67 → 9.40–12.08 | 609.7 → 647.7 | 312 → 308 |

## Cold production entry

One plain Chromium load per entry, seed 42. Bytes include transfers completed by reveal. The town and bridge entries now prepare nearby residents up front. The specimen pack includes both sides of each cutout with colour and relief.

| Entry | Bytes before → after | Shader modules before → after |
|---|---:|---:|
| Town | 42,967,454 → 74,984,167 | 160 → 288 |
| Bridge | 39,873,431 → 73,061,544 | 131 → 218 |
| Bungalow ending | 37,323,856 → 44,689,121 | 136 → 142 |
| Herd | 51,385,930 → 58,751,195 | 143 → 149 |
