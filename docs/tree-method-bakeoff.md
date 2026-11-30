# Which tree method holds up on a Kerala night walk?

**Use seeded hybrid crowns for the population and authored geometry for the wood a walker can touch.** The clearest evidence is the banyan. At 50 m the hybrid has a 37 m canopy with space underneath for a path. At 8 m its lit pillars still look turned on a lathe. The artist’s Chinese banyan has different strengths. its fused folds and hanging roots survive the torch, but its entire crown is under 10 m across at the chosen height. The next specimen worth building is one mature banyan with the hybrid’s spreading scaffold and an authored trunk and prop-root kit. That combination is a recommendation from the comparison, still to be tested in the World.

![Mango and coconut in daylight, banyan by torch. Each row compares a field photo, the shipped mesh, seeded growth, an artist mesh and the hybrid.](captures/tree-method-bakeoff/comparison.webp)

## What the walker sees

| Form | At 8 m | At 50 m |
| --- | --- | --- |
| Mango | The current sprays make large, dark lobes. Growth fills the gaps and the torch picks out individual blades. The hybrid closes the lower canopy further, but repeats the same fan of leaves. The artist mesh has distinct twig ends, fruit and gaps between crown lobes. Its rough trunk is the strongest close-up. | The artist’s tree has the upright dome in the photograph. Both generated trees are broader and have a more level skirt. Increasing density alone moves the silhouette farther from this particular reference. |
| Coconut | Individual pinnae break up the blunt fronds of the current tree. The artist’s fruit bunches, leaning stems and different frond ages separate the crown into recognizable parts. Both generated crowns are too radially even, especially when lit from below. | All four have a legible palm silhouette. The current lean and the artist’s unequal pair carry more character than either seeded crown. The hybrid spends fewer triangles on the leaflets, but the extra fine texture adds little at this distance. |
| Banyan | The photo shows bundles of roots flowing into horizontal limbs. The artist gives the torch grooves, crossings, and deep gaps. The larger hybrid puts the camera between real pillars, but exposes smooth tapers and repeated forks at arm’s reach. The growth control’s empty space beneath the branches makes those repetitions particularly obvious. | The shipped tree already spans 31.5 m. Its apparent smallness in the old gallery was a poor guide to its dimensions. The hybrid has the widest, most continuous spread. The compact artist specimen reads as a different age and habit. At night the silhouette and the open space between pillars survive after the bark disappears. |

Open the plates at full resolution to inspect individual leaves and roots. Each contains the three photos and twelve rendered cells. The render viewport, ground, exposure and camera stay fixed across each row.

| | Daylight | Night, torch on |
| --- | --- | --- |
| Walking distance, 8 m | [Day, 8 m](captures/tree-method-bakeoff/8-day.webp) | [Night, 8 m](captures/tree-method-bakeoff/8-night.webp) |
| 50 m | [Day, 50 m](captures/tree-method-bakeoff/50-day.webp) | [Night, 50 m](captures/tree-method-bakeoff/50-night.webp) |

## What went into each column

- **Current** exports the first shipped mango, coconut and banyan, seeds 19, 5 and 33, at their authored World sizes. The comparison carries their near geometry, vertex colours, UVs and two species tiles through glTF into Cycles. The original turntables remain the reference for the game's material response, including its leaf highlights and ambient wrap. [Shipped specimens](../src/world/vegetation/specimens.ts) · [Game captures and photographs](captures/tree-realism/README.md)
- **Seeded growth** starts with a species scaffold and a cloud of crown attraction sites. Each site influences its nearest branch. Branches advance along the mean direction and retire sites within a kill radius. Terminal load sets taper. Seed 42 grew 1,131 mango nodes and 877 banyan nodes. Palms use a botanical exception: 23 arched fronds on one bent stem. Each generator uses a 512² masked spray derived from its species donor and a CC0 bark colour map. The implementation follows the published space-colonization method. EZ-Tree was also considered; its generator code is MIT-licensed. [Runions, Lane and Prusinkiewicz](https://algorithmicbotany.org/papers/colonization.egwnp2007.html) · [EZ-Tree licence](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/LICENSE)
- **Artist mesh** imports a single CC BY GLB per form. The chosen heights are 8.5 m, 14 m and 11 m to put the imports in World units; the source proportions are preserved. The coconut file contains two palms, so its visible scale and costs cover the pair. The banyan is *Ficus microcarpa*, a root-structure reference for the Indian banyan. The mango needed an explicit leaf mask because its archived material includes the black card background. [Source assets and credits below](#sources-and-reuse)
- **Hybrid** uses seeded growth with denser, folded cards carrying a 1024² composite of several donor sprays, a 1K tangent-space bark normal, and baked vertex shading from nearby crown tips above each spray. The palm uses 30 fronds, folds across their midribs and groups more leaflets onto each strip. Its lower fronds get a shade factor based on age. Banyan leaders spread farther, with fused basal strands and grounded prop roots. The denser mango keeps the same trunk scaffold as growth, making its foliage comparison especially informative. [Generator](../tools/trees/bakeoff/grow.py) · [Atlas bake](../tools/trees/bakeoff/assets.py)

The camera is 1.65 m above level ground with a 28 mm lens. Distances are horizontal from the tree origin. At 8 m it looks up into the palm crown and toward the lower forks of the broadleaves. At 50 m all cameras aim 5.4 m high. The spot follows the camera, with a warm beam fading from 18 to 24 m. In the far night plate it lights the foreground while moonlight reveals the trees. The 24 m range comes from the game. All methods use their near meshes even at 50 m to isolate changes in tree construction. These offline Cycles renders include self-shadowing and denoising; game LODs, wind, alpha mip coverage and the game's GPU frame cost remain untested. [Lighting](../src/content/night.ts) · [Capture rig](../tools/trees/bakeoff/render.py)

## Cost of one specimen

The texture columns give encoded source image MiB and estimated uncompressed RGBA8 MiB at base resolution. The latter puts images on an equal footing before mips or GPU compression. Counts include the full imported file. Seeded variants share their species textures, and both broadleaves share bark. The current column counts two exported PNGs per species; the shipping pack stores the tiles in arrays.

| Species | Method | Near triangles | Encoded MiB | RGBA8 MiB | Bake / prepare CPU seconds |
| --- | --- | ---: | ---: | ---: | ---: |
| Mango | Current | 15,664 | 0.06 | 0.125 | 0.036 + 0.036 |
| | Growth | 70,388 | 1.29 | 5 | 1.139 |
| | Artist | 130,451 | 2.80 | 13 | 0.887 |
| | Hybrid | 95,020 | 3.39 | 12 | 1.457 |
| Coconut | Current | 8,106 | 0.05 | 0.125 | 0.012 + 0.033 |
| | Growth | 6,520 | 0.90 | 5 | 0.054 |
| | Artist pair | 11,997 | 13.39 | 47 | 0.042 |
| | Hybrid | 6,208 | 2.55 | 12 | 0.062 |
| Banyan | Current | 43,560 | 0.05 | 0.125 | 0.045 + 0.279 |
| | Growth | 55,680 | 1.33 | 5 | 1.218 |
| | Artist | 111,392 | 4.29 | 17.5 | 0.737 |
| | Hybrid | 68,742 | 3.52 | 12 | 1.833 |

Median process CPU seconds from three preparations of seed 42 on an Apple M5. Growth and hybrid include structure, card assembly, Blender mesh construction and inventory. The artist asset is already authored, so its number covers import, normalization and inventory. Current separates the TypeScript generator from the offline glTF import and preparation. These figures exclude fetch, one-time texture baking, image rendering and the game’s pack writer. [Per-run CPU measurements](captures/tree-method-bakeoff/cpu.json) · [Exact triangles, geometry bounds and texture counts](captures/tree-method-bakeoff/specimens.json)

## Scaling to the 23 forms

| Method | Diversity and Control surface | Rollout work |
| --- | --- | --- |
| Current | The catalog already contains 183 baked tree specimens. Age scales size, and the species controls include spread, density, leaf size, pair count and stiffness. | Lowest integration cost. Keep the established IDs, wind parameters, placement and LOD path as the delivery contract. [Tree forms](../src/content/trees.ts) |
| Growth | Seed changes crown sites, limb curvature, fork placement and spray orientation. The Control surface includes crown radius and depth, fork height, leader count, attraction-site count and spray length. The palm uses frond count, stem bend, crown height and reach. | Moderate for broadleaf scaffolds: fit crown envelopes and leaf arrangements per form. Bamboo clumps, screwpine, papaya and fallen logs need their own structures. Growth alone leaves the most visible wood problem unsolved. |
| Artist | One fixed asset per form provides one architecture, or the fixed coconut pair. Size, yaw and tint are cheap. Changing age, lean, damage or the number and placement of prop roots requires editing the asset or finding another credited specimen. | Highest sourcing and retopology burden for a population. Every source needs a licence, scale, material, wind and LOD pass. Reserve this work for distinctive structures and landmark specimens. |
| Hybrid | Shares seeded structural variation; texture cost stays fixed as the number of specimens rises. Density, card fold and root placement give additional controls. Larger crowns can increase alpha overdraw even with small triangle counts. | Moderate to high initial cost: build reusable atlas, branch and root modules, author the palm and broadleaf families, then tune each form. Introduce one near mesh and its matching far representation together under the baked-World contract. [ADR 0005](adr/0005-baked-world-pack.md) |

Both generators produced 183 distinct geometry hashes across the three forms, 61 seeds per species. Repeating seed 42 reproduced the same wood and foliage positions in all six sweeps. Hybrid mango varied from 58,598 to 117,046 triangles, while all 61 hybrid palms had different positions at exactly 6,208 triangles. Even with distinct meshes, a repeated leaf cluster or a mechanically symmetric crown can still be recognizable across seeds. [Seed sweep](../tools/trees/bakeoff/seeds.py) · [Observed ranges](captures/tree-method-bakeoff/seeds.json)

**Rollout order.** Use the banyan as the acceptance specimen. At walking height, the torch should follow a continuous fold from a grounded pillar into a load-bearing limb. At 50 m the central trunk and secondary pillars should support a single low, spreading canopy. For coconut, take the artist’s fruit and basal sheaths as the close-up target and preserve variation in stem lean. For mango, lower selected scaffold limbs and vary the orientation and age of terminal flushes before spending another 25,000 triangles on denser cards. The three candidates show specific improvements, but none yet matches the field photos across both distances.

## Sources and reuse

- **Mango Tree**, stealth86, **Coconut Palm**, evolveduk, and **Chinese Banyan (Ficus Microcarpa)**, Valery.Li, each CC BY 4.0. Meshes were rescaled and relit. The mango material was masked. Leaf textures were extracted, cropped, masked as needed and recomposed for the growth and hybrid columns. Retain creator, title, source, licence and modification notice with any redistributed mesh, derived atlas or game asset. The fetcher verifies each archived GLB by SHA-256. [Mango](https://sketchfab.com/3d-models/mango-tree-4b186052228d43d8b3fbb63213677de8) · [Coconut](https://sketchfab.com/3d-models/coconut-palm-26e787f2ff2e4c0fb004c3b0210805a3) · [Chinese banyan](https://sketchfab.com/3d-models/chinese-banyan-ficus-microcarpa-2a0dbcdf8f5d48f5ad79987c7a8170ce) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [Objaverse archive](https://huggingface.co/datasets/allenai/objaverse)
- **Japanese Camphor Bark** and **Palm Bark**, Poly Haven, CC0. The 1K colour and OpenGL normal maps are surface proxies. The CC BY leaf-source obligations still apply to the resulting trees. [Camphor](https://polyhaven.com/a/japanese_camphor_bark) · [Palm](https://polyhaven.com/a/palm_bark) · [Poly Haven licence](https://polyhaven.com/license)
- The museum’s **Banyan Tree of NCKU**, CC BY 4.0, includes the surrounding grounds. It needs isolation and cleanup for a fair single-tree test. Xfrog’s exact-species **Ficus benghalensis** listing carries NC and ND restrictions. The CC BY Chinese banyan made the more useful reusable donor. [Museum capture](https://sketchfab.com/3d-models/banyan-tree-of-ncku-692965e4f7e54f57abffb60ba6b3fb27) · [Xfrog listing](https://sketchfab.com/3d-models/as06-ficus-benghalensis-banyan-dd3c04d489b14663ac92063b3d235063)
- The reference column contains cropped, resized daylight photographs from PR #22. Mango by **CEphoto, Uwe Aranas**, CC BY-SA 3.0. Coconut by **Forest & Kim Starr**, CC BY 3.0. Banyan by **jess n**, CC BY-SA 4.0. The crops retain those respective licences. [Mango photograph](https://commons.wikimedia.org/wiki/File:Paitan_Sabah_Common-mango-Mangifera-indica-01.jpg) · [Coconut photograph](https://commons.wikimedia.org/wiki/File:Starr_050419-0430_Cocos_nucifera.jpg) · [Banyan photograph](https://www.inaturalist.org/photos/7695) · [Original plates and licence links](captures/tree-realism/README.md)

[Reproduce the prototypes, measurements and comparison plates](../tools/trees/bakeoff/README.md)
