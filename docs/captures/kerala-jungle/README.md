# Kerala forest planting

[Five matched views](views.webp) · [Town](town.webp) · [Bridge](bridge.webp) · [Herd](herd.webp) · [Trail](forest.webp) · [Hills](hills.webp) · [Camera state and nine GPU frames per view](frames.json)

The layered shoulders and littered tread were checked against [Nihal Jabin’s Silent Valley forest photograph](https://static2.tripoto.com/media/filter/tst/img/15546/TripDocument/1457681135_forest_by_nihal_jabin.jpg).

The seed-42 town lookout keeps a window onto the lamps between mature crowns. The bridge approach gains a broadleaf verge, and the Herd glade keeps open ground around the elephants. The elevated camera looks down over successive crowns toward the village.

## World and render cost

| Baked layout | Before | After |
| --- | ---: | ---: |
| Trees, including distant canopy | 10,364 | 16,846 |
| Understory and ground cover, including saplings and windfalls | 7,670 | 27,834 |
| Meadow | 27,032 | 27,032 |
| Compressed layout, bytes | 1,039,736 | 1,688,090 |

| Seed 42, 960 × 600 | Submitted instances | Draw commands | Submitted triangles | Shader modules |
| --- | ---: | ---: | ---: | ---: |
| Town | 32,418 → 36,652 | 1,429 → 1,442 | 7,403,929 → 7,518,525 | 273 → 273 |
| Bridge path | 12,462 → 12,748 | 682 → 601 | 3,504,409 → 3,514,691 | 131 → 131 |
| Herd glade | 32,829 → 37,556 | 895 → 817 | 6,140,616 → 5,419,972 | 138 → 138 |
| Torchlit trail | 15,441 → 16,634 | 761 → 725 | 4,748,233 → 4,184,741 | 120 → 120 |
| Hills | 30,676 → 34,317 | 905 → 918 | 4,296,248 → 4,345,751 | 146 → 146 |

Counts cover the entire frame, including repeated instances in depth, shadow and reflection passes. The table uses the ordinary frame with the lowest draw count, breaking ties by instance count. The trace also includes the periodic far moon-shadow cascade. Render-pass commands and executed bundles were counted in headless Chromium. Indirect arguments were copied after each render pass. Triangle counts use index or vertex count divided by three, multiplied by instance count. Shader modules count device creations through the sample.

Broadleaf neighbours in the same nine-metre square and elevation band share a wider portrait beyond 160 m on desktop or 106 m on a phone. At walking height, desktop trees begin handing off to portraits at 22 m and ground plants fade at 24 m. A camera beside a tall tree's crown retains its mesh. Frustum culling and the card depth prepass keep hidden crowns from consuming full shading work. Meadow and woody vegetation stream to their own radii.

The town and hills each submit 13 more ordinary-frame draws. The bridge path, Herd and trail submit 81, 78 and 36 fewer. The compressed World layout grows by 648,354 bytes.

The World edit workbench replayed the brook-crossing exclusion and fern brush. The village departure and five-view World replay also passed.

The control uses main at `f0920cc` with the two additional camera definitions. Both builds use the shipped authored planting seed and game seed 42. Each direct entry used a fresh headless page. The following replay visits the same named cameras through the game harness.

```sh
npm run build
npm run scenario -- world.walk --game --built --seed 42 --shot town --shot bridge-path --shot herd-glade --shot forest-trail --shot forest-hills --out /tmp/kerala-jungle
```
