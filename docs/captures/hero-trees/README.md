# Scanned trees in the World, second pass

**Go for the scanned banyan as an authored landmark. No-go for deploying this package to all 23 species.** The repaired torch view shows continuous bark grain across the lit trunk and separate strands disappearing into a dark hollow. The foreground shoot now has overlapping curved blades and fine branches. The two owner viewpoints held their median GPU times on the Apple M5, but town transferred an additional **99.3 MiB** and allocated **162.0 MiB** more textures. The close foliage probe rose from **3.45 to 5.46 ms**.

Open `/?heroTrees&seed=42&preset=2` to try the six substitutions. Use `preset=tree-roots` and `preset=tree-leaves` for the close-ups. The walk uses the original World placement and collision. BC7 and ASTC adapters receive their respective streams. Other adapters use the current specimens.

## What changed under the torch

| Inspection | Observation |
| --- | --- |
| [Matched v1 and v2 trunk crops](tree-roots-repair.webp) | The black, striped polygons on the front of the trunk disappeared. In v1, 866 of 11,490 triangles sampled more than one texel outside the source scan's UV charts. The worst sample missed by 27.6 texels. V2 keeps the original 50,000 root triangles and UV seams. Zero triangles failed the same test. |
| [Roots under the World torch and in Cycles](tree-roots.webp) | The broad highlight now carries bark grain and the crossing on the right reads in relief. The scanned AO darkens creases between the roots. Silhouette and lighting still differ from the archive's more evenly lit habitat view. |
| [Matched v1 and v2 shoot crops](tree-leaves-repair.webp) and [Cycles shoot](tree-leaves.webp) | The v1 crown had already been simplified before entering the near bake. V2 starts with the full donor and preserves normal and UV variation during reduction. Twigs now cross at different depths and turned leaves catch the light individually. The brightest blades still wash out under the torch. |
| [Mango](tree-mango.webp) and [coconut](tree-coconut.webp) | The mango's dome and the coconut's leaning stems are recognizable. Mist hides much of the mango surface on the bank, and adjacent planting obscures the coconut crown. These views give less reason to spend a 2K material set on every placement. |
| [Town](town.webp), [bridge path](bridge-path.webp) and [hilltop](tree-overlook.webp) | The town sightline and bridge remain legible. At the full owner-view scale, the six substitutions have much less impact than they do at torch distance. |
| [Walk across both LOD boundaries](walk.webm) | The route crosses the mango's portrait, mid and near bands. The kit's four-sample foliage coverage carries intermediate weights during both transitions. Torchlight and foreground foliage hide part of the approach. The third panel shows the two original offline mango distances. |

The browser columns use matching seed, camera and cinematic grade on main `ee05987` and slice v2. The Cycles panels keep the bake-off cameras and lighting. The UV audit rasterizes the original GLB at its native 1024² resolution and checks 32 seeded interior samples per triangle. [UV and alpha measurements](material-audit.json)

## Material and streaming budget

The near colour and surface arrays are **2048² per material layer**, with **1024²** arrays for mid. Each surface texel carries tangent-normal XY, baked AO and roughness. Both tiers have independent mips and materials occupy separate array layers. The root bake extends the nearest painted texel into unused chart space before mip generation. The shader rounds the interpolated material index before array lookup. Data channels are filtered independently. Leaf alpha mips preserve area above the cutout threshold. On the decoded banyan BC7 leaf layer this area was 25.68% at 2048² and 25.59% at 32².

The root colour and normal donor is natively **1K**. A shared, metre-scaled bark detail map derived from 4K Island Tree scans adds genuine fine grain, normal and roughness variation. The root scan's roughness channel is constant, so its wet-bark response comes from the material factor and tiled roughness. The torch produces a broad dielectric highlight. The source AO at root triangle centroids ranges from 0.26 to 0.80 between its 10th and 90th percentiles. It modulates diffuse response in the hollow. The crown uses the full 4K leaf donor for the 2K bake. The mango and coconut donors top out at 1K, which limits the anatomical detail obtainable from them.

GPU MiB include all block-compressed mip levels, 24 bytes per unique kit mesh vertex and four bytes per index. Files include native KTX2 with Zlib supercompression and the mesh packages for one format (BC7 here). The rows exclude small instance, bounds and culling buffers.

| Tier | Unique triangles | Instanced triangles per tree | GPU MiB | File MiB |
| --- | ---: | ---: | ---: | ---: |
| Banyan near | 285,407 | 2,030,774 | 117.57 | 64.29 |
| Mango near | 42,966 | 42,966 | 33.89 | 9.67 |
| Coconut pair near | 2,756 | 2,756 | 53.42 | 42.39 |
| Shared near bark detail, once | — | — | 5.33 | 5.01 |
| Banyan mid | 7,594 | 40,145 | 27.04 | 15.02 |
| Mango mid | 5,839 | 5,839 | 8.32 | 2.53 |
| Coconut pair mid | 531 | 531 | 13.36 | 11.52 |
| Far, per species | 2 | 2 | 0.67 | varies by silhouette |

**The first near banyan costs 122.90 MiB including shared bark detail**, versus 5.65 MiB in v1. Additional placements reuse those buffers and textures. The master has 16.03 million instanced triangles. V2 retains ten instances of one crown module and three branch supports. The far tier keeps eight azimuths at each of two elevations, carrying albedo, coverage, tree-space normals and lighting depth. [Offline master and credits](../../tree-method-bakeoff.md)

The trial's inspection tier is admitted only inside 16 m of a specimen's vertical trunk segment. It fades across the inner four metres and releases its GPU resources two seconds after the last placement leaves range. The mesh-to-portrait handoff follows the World's LOD distance and fade width, with a 40 m minimum centre for this trial. During the walk, hero texture allocations rose from **50.0 to 162.0 MiB** as the banyan came into range, returned to **50.0 MiB** after passing it, then reached **87.3 MiB** near the mango. No near package was requested at the hilltop.

## In-engine measurements

Headless production Chromium on an Apple M5 with 32 GiB unified memory, 960 × 540, seed 42, desktop quality. The machine was shared. One-minute load averages across primary and repeat captures ranged from 3.6 to 8.2. Each pair reads **main → v2**. Town and bridge GPU times are the median of three kit probe medians per build. Other times are single-probe medians. Timing variation exceeded the town and bridge differences.

Draws count nonempty draws after culling. Triangle counts include depth, shadow, reflection and colour passes. The reported frame is the lower median by triangles of six sampled frames, including variation from cascade redraws. Texture MiB are live WebGPU allocation estimates from format, dimensions, samples, layers and mips. Page transfer includes other completed World requests. Physical residency, per-fragment overdraw and mobile frame time were not measured.

| View | GPU ms | Draws | Triangles, millions | Texture MiB | Page transfer MiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Town | 12.71 → 12.65 | 1,018 → 1,047 | 8.63 → 13.72 | 575.9 → 737.9 | 72.2 → 171.5 |
| Bridge path | 2.74 → 2.74 | 584 → 592 | 4.64 → 6.85 | 472.9 → 634.9 | 65.4 → 164.7 |
| Overlook | 10.39 → 10.23 | 674 → 686 | 6.39 → 6.44 | 468.2 → 504.9 | 66.2 → 84.6 |
| Banyan roots | 3.54 → 2.81 | 635 → 646 | 5.76 → 10.70 | 472.9 → 688.2 | 65.3 → 206.9 |
| Foreground shoot | 3.45 → 5.46 | 631 → 642 | 5.19 → 11.22 | 472.9 → 634.9 | 66.1 → 165.4 |
| Mango | 3.32 → 3.49 | 529 → 534 | 3.87 → 3.98 | 468.9 → 556.2 | 64.2 → 108.8 |
| Coconut | 5.82 → 5.99 | 770 → 776 | 6.43 → 6.43 | 566.9 → 707.6 | 71.2 → 158.2 |

The primary town capture revealed the playable World at **2,432 ms** and requested its first near file at **2,437 ms**. Bridge revealed at **2,049 ms** and requested near at **2,066 ms**. A run with BC disabled loaded ASTC on the same adapter. The roots view allocated **225,797,712 bytes** of hero textures with either format.

## Where to use the method

1. Place the scanned banyan at one authored torch encounter. Fit collision to its grounded supports and retain the verified root scan and curved near leaves.
2. Use the same close inspection for a species-matched mango and coconut donor. The present donor limits and sightlines make their 2K allocations difficult to justify throughout the forest.
3. Before expanding the species catalogue, test a dense route on mobile and a cold constrained connection. Share material families across specimens, partition the large near crown by branch visibility, and measure peak live textures and walk-in time with the upcoming World LOD distances. The six placements establish a visual target and a measured landmark cost.

[Viewpoint traces, requests and walk weights](measurements.json) · [Repeated probes and ASTC runs](repeat-probes.json) · [Bake and capture commands](../../../tools/trees/engine/README.md) · [Asset licences](../../../public/hero-trees/CREDITS.md)
