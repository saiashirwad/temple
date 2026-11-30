# Three hero trees in the World

**No-go for rolling this method out to all 23 species.** The scanned banyan fits the browser budget and gives the torch real hollows and overlapping roots to light. Its near tier takes **5.65 MiB** of mesh and texture payload. The production camera still sees softer bark folds and simpler blade surfaces than the Cycles master. At the town and hilltop viewpoints, six substituted trees yield little overall change in the canopy. Town transfers another **11.4 MiB** and submits another **0.55 million triangles** across its render passes.

The slice is opt-in with `?heroTrees&seed=42&preset=2`. On an adapter offering BC7 or ASTC, it replaces six existing canopy placements around town and the bridge path. Ordinary World placement and collision remain the controls for this rendering experiment. On a device offering neither compression family, the game uses the existing specimens. The two mango placements share one artist mesh, the coconuts share a palm pair, and the banyans share one seeded arrangement of stem and crown modules. A 23-species population would still need species-specific scans, growth variation and fitted collision.

## What the cameras show

Each plate shows clean main at `ee05987`, the slice, and an archived bake-off render. The two browser columns use the same seed, camera and cinematic night settings. The Cycles column uses its original lighting and camera. The bake-off has an above-town render and isolated trees for the bridge and close-ups.

| View | Result |
| --- | --- |
| [Town](town.webp) and [hilltop overlook](tree-overlook.webp) | The distant crowns sit in the blue fog and the town sightline stays open. At this planting density, the improvement from the substitutions is hard to see at normal size. |
| [Bridge path](bridge-path.webp) and [torch on banyan roots](tree-roots.webp) | The span stays visible from the owner's bridge view. Walking to the trunk reveals diagonal strands and a deep split in the torch beam. The broad lit face loses much of the bark relief visible in the offline specimen. |
| [Foreground shoot](tree-leaves.webp) | Curved leaves and gaps break up the previous foreground silhouette. The edges resolve without a regular screen-door pattern in the captured frame. Individual veins and margin damage remain difficult to distinguish. |
| [Mango](tree-mango.webp) and [coconut](tree-coconut.webp) | The mango reads as a dense crown on the far bank. The palm pair has distinguishable leaning stems and fruit, though neighbouring planting hides much of the frond outline. |
| [Walk through both tier boundaries](walk.webm) | Holding W moves the viewpoint about 31 m toward the mango. Its recorded weights pass through intermediate values at both boundaries and reach full near weight. The third panel shows the bake-off's original 50 m and 8 m stills. Foliage and fog partially obscure the specimen on this route. |

## Asset budget

MiB here means 1,048,576 bytes. GPU payload counts both compressed material arrays with every mip, 24 bytes per unique mesh vertex in the kit pool, and four bytes per index. The table excludes small instance, bounds and culling buffers. The wire column sums the mesh files and native atlas files for an independently opened tier before HTTP transport compression. Opening mid and near together pays for the shared material arrays once.

| Specimen / tier | Unique triangles | Instanced triangles per specimen | GPU payload, MiB | Files, MiB |
| --- | ---: | ---: | ---: | ---: |
| Banyan near | 33,004 | 187,318 | 5.65 | 5.44 |
| Banyan mid | 7,595 | 40,146 | 4.53 | 4.48 |
| Mango near | 42,966 | 42,966 | 3.14 | 2.98 |
| Mango mid | 5,839 | 5,839 | 1.57 | 1.54 |
| Coconut pair near | 2,756 | 2,756 | 2.17 | 2.15 |
| Coconut pair mid | 531 | 531 | 2.11 | 2.10 |
| Far, per species | 2 | 2 | 0.67 | 0.67 |

The source near banyan used 105.71 MiB of encoded files and 16,030,336 instanced triangles. The engine version cuts file size by **19.4×** and instanced triangles by **85.6×**. Ten crown placements share one mesh. The 512² colour and 256² normal layers cost 4.17 MiB together for the banyan. The 128² far arrays store eight directions at each of two elevations, with albedo, coverage, tree-space normals and depth. Depth shifts the sample position for lighting and fog. The card plane supplies hardware depth. [Source inventory and offline plates](../../tree-method-bakeoff.md)

## In-engine measurements

Headless Chromium, Apple M5, 960 × 540, seed 42, desktop quality. Both builds use the merged night grade, four-sample foliage coverage, camera-directed vegetation prefetch and distant-canopy lighting. The machine was shared. One-minute load averages during the primary listed captures ranged from 3.1 to 5.8. Town and bridge GPU times are the median of three independent kit probe medians. Each other GPU time is one probe median. These timings support the six-placement test on this machine. They do not establish mobile frame rate or a 23-species performance budget.

Each pair reads **main → slice**. Draws count nonempty draws, including indirect draws after culling. Triangles include depth, shadow, reflection and colour passes. Draws and triangles come from the lower median by triangle count of six sampled frames. Cascade redraws change the per-frame totals. Texture MiB estimate live WebGPU allocations from format, dimensions, samples, layers and mips. Actual driver residency and fragment overdraw were not measured. Transfer MiB count completed resource-timing transfers at the measurement point, including unrelated World streaming.

| View | GPU ms | Draws | Triangles, millions | Texture MiB | Page transfer MiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Town | 11.81 → 11.29 | 1,018 → 1,047 | 8.63 → 9.18 | 575.9 → 585.4 | 72.2 → 83.6 |
| Bridge path | 2.83 → 2.72 | 584 → 589 | 4.64 → 4.81 | 472.9 → 482.4 | 65.4 → 76.9 |
| Overlook | 10.97 → 9.69 | 674 → 841 | 6.39 → 7.69 | 468.2 → 475.7 | 66.2 → 74.3 |
| Banyan roots | 3.53 → 2.00 | 635 → 645 | 5.76 → 6.17 | 472.9 → 482.4 | 65.3 → 76.8 |
| Foreground shoot | 3.48 → 3.31 | 631 → 644 | 5.19 → 5.69 | 472.9 → 482.4 | 66.1 → 77.6 |
| Mango | 3.31 → 3.02 | 529 → 534 | 3.87 → 3.98 | 468.9 → 478.4 | 64.2 → 76.1 |
| Coconut | 5.83 → 5.32 | 770 → 1,007 | 6.43 → 8.86 | 566.9 → 576.4 | 71.2 → 83.2 |

The bridge page revealed the playable World at **1,357 ms**. The first near mesh request began at **1,360 ms**. Town revealed at **1,648 ms** and requested near at **1,652 ms**. The overlook opened no near mesh. The far arrays are available at reveal. Mid and near meshes load by distance with a travel-speed allowance, and stay cached for this bounded slice. A second bridge run with BC disabled exercised the native ASTC path on the same adapter. Both formats allocated **9,964,992 bytes** of hero texture payload at that view. The walk verifies continuous transitions on this route. Fast turns, slower networks and a mobile adapter remain untested.

[Viewpoint data, resource requests and walk weights](measurements.json) · [Repeated kit probes and ASTC run](repeat-probes.json) · [Bake and capture commands](../../../tools/trees/engine/README.md) · [Asset credits](../../../public/hero-trees/CREDITS.md)
