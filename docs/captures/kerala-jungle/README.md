# Kerala forest planting

[Five matched views](views.webp) · [Town](town.webp) · [Bridge](bridge.webp) · [Herd](herd.webp) · [Trail](forest.webp) · [Hills](hills.webp) · [Hilltop crown detail](overlook-detail.webp) · [Camera state and nine GPU frames per view](frames.json)

The town lookout keeps a window onto the lamps between mature crowns. The bridge approach gains a broadleaf verge, and the Herd glade keeps open ground around the elephants. From the hilltop, the canopy closes over the slopes between the temple and town. Both builds include the village residents, the bridge and its banks, the grass carpet and the forest-floor dressing.

## Foliage edges in motion

The original distance fade discarded pixels against a fixed 4 × 4 screen-space pattern. The pattern stayed locked to the display as the camera moved. The main scene now uses four samples per pixel. Tree meshes and their portraits share the samples during the transition. The hardware averages their colours, and the fog and temporal antialiasing use the nearest sample’s depth and velocity. Shading at branch tips stays attached to the foreground as it crosses the sky. The single-sample reflection, occlusion and shadow passes switch at the same distance with a hard cutout.

The close-ups compare the same planting and camera before and after changing coverage. The walk starts and ends each shot at rest. It follows the town approach, the bridge path and the torchlit trail, then takes a short step from the hilltop camera. [Matched foliage edges](foliage-edges.webp) · [Walk recording](walk.webm) · [Camera movement and frame counts](walk.json)

## World and render cost

| Baked layout | Before | After |
| --- | ---: | ---: |
| Trees, including distant canopy | 10,294 | 16,725 |
| Understory and ground cover, including saplings and windfalls | 21,511 | 41,971 |
| Meadow | 27,032 | 27,032 |
| Compressed layout, bytes | 4,492,512 | 5,532,627 |
| Compressed specimen index and atlases, bytes | 2,454,947 | 5,055,225 |

| Seed 42, 960 × 600 | Submitted instances | Draw commands | Submitted triangles | Shader modules |
| --- | ---: | ---: | ---: | ---: |
| Town | 36,840 → 40,753 | 1,533 → 1,492 | 8,536,217 → 8,161,490 | 274 → 275 |
| Bridge path | 14,757 → 14,375 | 730 → 647 | 4,371,340 → 3,532,210 | 131 → 132 |
| Herd glade | 35,904 → 40,218 | 939 → 872 | 6,581,387 → 5,755,636 | 143 → 144 |
| Torchlit trail | 18,140 → 17,873 | 794 → 741 | 5,489,578 → 4,492,846 | 121 → 122 |
| Hills | 30,957 → 34,588 | 957 → 916 | 4,481,520 → 4,564,998 | 147 → 148 |

Four-sample colour, motion and depth attachments increase memory and raster bandwidth. Resolving depth and velocity adds one full-screen triangle and one shader module. The draw and triangle totals measure submissions and exclude the cost of multisampling.

Counts cover the entire frame, including repeated instances in depth, shadow and reflection passes. The table uses the ordinary frame with the lowest draw count, breaking ties by instance count. The trace also includes the periodic far moon-shadow cascade. Render-pass commands and executed bundles were counted in headless Chromium. Indirect arguments were copied after each render pass. Triangle counts use index or vertex count divided by three, multiplied by instance count. Shader modules count device creations through the sample.

Broadleaf neighbours in the same nine-metre square and elevation band share a wider portrait beyond 160 m on desktop or 106 m on a phone. At walking height, desktop trees begin handing off to portraits at 22 m and ground plants fade at 24 m. A camera beside a tall tree's crown retains its mesh. Frustum culling and the card depth prepass keep hidden crowns from consuming full shading work. Meadow and woody vegetation stream to their own radii.

A third cutout carries the top of each distant specimen as the viewer climbs above its crown. The bake measures the canopy roof at three radii in four directions to shade recessed foliage. The half-resolution relief atlas stores the orientation of leaf clusters at two scales. Shaded fragments sample colour and relief. The depth pass samples only coverage. The four additional crown-top triangles share the existing instance draw.

The busiest ordinary view is the town lookout at 1,492 draws, 41 fewer than its control. The hilltop submits 1.9% more triangles. The other four views submit fewer. The denser layout adds 1,040,115 compressed bytes and the specimen index and atlases add 2,600,278 bytes.

At the brook crossing, clearing the brush footprint left 41,936 plants. Painting ferns back into the clearing raised that count to 41,937, with 16,720 trees and 26,998 meadow instances in both checkpoints. The village departure and five-view World replay passed.

The control uses main at `489a27b` with the two additional camera definitions. Both builds use the shipped planting seed, game seed 42, the same cinematic night settings and fixed render resolution (`?profile`). Each direct entry used a fresh headless page. The crown-detail crop enlarges the same section of ridge from both builds. The following replay visits the same named cameras through the game harness.

```sh
npm run build
npm run scenario -- world.walk --game --built --seed 42 --shot town --shot bridge-path --shot herd-glade --shot forest-trail --shot forest-hills --out /tmp/kerala-jungle
```
