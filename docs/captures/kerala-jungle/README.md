# Kerala forest planting

[Five matched views](views.webp) · [Town](town.webp) · [Bridge](bridge.webp) · [Herd](herd.webp) · [Trail](forest.webp) · [Hills](hills.webp) · [Hilltop crown detail](overlook-detail.webp) · [Camera state and nine GPU frames per view](frames.json)

The layered shoulders and littered tread were checked against [Nihal Jabin’s Silent Valley forest photograph](https://static2.tripoto.com/media/filter/tst/img/15546/TripDocument/1457681135_forest_by_nihal_jabin.jpg).

The seed-42 town lookout keeps a window onto the lamps between mature crowns. The bridge approach gains a broadleaf verge, and the Herd glade keeps open ground around the elephants. The hilltop camera matches the owner’s view across the crowns toward the temple and the ridge.

## World and render cost

| Baked layout | Before | After |
| --- | ---: | ---: |
| Trees, including distant canopy | 10,364 | 16,792 |
| Understory and ground cover, including saplings and windfalls | 7,670 | 27,927 |
| Meadow | 27,032 | 27,032 |
| Compressed layout, bytes | 1,972,517 | 3,165,852 |
| Compressed specimen index and atlases, bytes | 2,453,740 | 5,053,790 |

| Seed 42, 960 × 600 | Submitted instances | Draw commands | Submitted triangles | Shader modules |
| --- | ---: | ---: | ---: | ---: |
| Town | 32,662 → 37,241 | 1,428 → 1,417 | 7,455,112 → 7,423,496 | 270 → 270 |
| Bridge path | 12,737 → 13,031 | 681 → 600 | 3,528,662 → 3,595,940 | 127 → 127 |
| Herd glade | 33,025 → 38,348 | 894 → 816 | 6,218,126 → 5,763,018 | 134 → 134 |
| Torchlit trail | 15,662 → 16,912 | 760 → 724 | 4,853,166 → 4,402,966 | 117 → 117 |
| Hills | 30,908 → 34,465 | 904 → 893 | 4,296,480 → 4,387,308 | 143 → 143 |

Counts cover the entire frame, including repeated instances in depth, shadow and reflection passes. The table uses the ordinary frame with the lowest draw count, breaking ties by instance count. The trace also includes the periodic far moon-shadow cascade. Render-pass commands and executed bundles were counted in headless Chromium. Indirect arguments were copied after each render pass. Triangle counts use index or vertex count divided by three, multiplied by instance count. Shader modules count device creations through the sample.

Broadleaf neighbours in the same nine-metre square and elevation band share a wider portrait beyond 160 m on desktop or 106 m on a phone. At walking height, desktop trees begin handing off to portraits at 22 m and ground plants fade at 24 m. A camera beside a tall tree's crown retains its mesh. Frustum culling and the card depth prepass keep hidden crowns from consuming full shading work. Meadow and woody vegetation stream to their own radii.

A third cutout carries the top of each distant specimen as the viewer climbs above its crown. The bake measures the canopy roof at three radii in four directions to shade recessed foliage. The half-resolution relief atlas stores the orientation of leaf clusters at two scales. Shaded fragments sample colour and relief. The depth pass samples only coverage. The four additional crown-top triangles share the existing instance draw.

The busiest ordinary view is the town lookout at 1,417 draws, 11 fewer than its control. The denser layout adds 1,193,335 compressed bytes and the specimen index and atlases add 2,600,050 bytes. The bridge and hilltop submit about 2% more triangles. The other three cameras submit fewer.

In the World edit workbench, painting ferns back into the brook-crossing exclusion added three plants and retained the tree and meadow counts. The village departure and five-view World replay also passed.

The control uses main at `a1100df` with the two additional camera definitions. Both builds use the shipped authored planting seed and game seed 42. Each direct entry used a fresh headless page. The crown-detail crop enlarges the same section of ridge from both builds. The following replay visits the same named cameras through the game harness.

```sh
npm run build
npm run scenario -- world.walk --game --built --seed 42 --shot town --shot bridge-path --shot herd-glade --shot forest-trail --shot forest-hills --out /tmp/kerala-jungle
```
