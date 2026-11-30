# The suspension bridge and its river

Seed 42, headless Chromium, 1280 × 800. Each pair shows main at `d0a67b2` on the left and the same camera after the changes on the right. The Pack capture runs the owner's workbench scenario with its default temperament. The game captures use the torch and the named World viewpoints. [Pack at the suspension bridge](pack.webp) · [Camera states and GPU counts](views.json) · [Current from the riverbank](river-current.webm)

| Matched view | Near grass tufts | Outer grass tufts | Blades and flowering stems |
|---|---:|---:|---:|
| [Bridge approach](bridge.webp) | 217 | 980 | 7,070 |
| [Looking down from the deck](bridge-deck.webp) | 394 | 134 | 4,610 |
| [Torchlit riverbank](river-strand.webp) | 479 | 532 | 7,450 |
| [Meadow at the forest road](meadow-edge.webp) | 826 | 397 | 10,245 |
| [Forest verge](trail-wildlife.webp) | 594 | 806 | 9,970 |
| [Under closed canopy](forest-soil.webp) | 259 | 0 | 2,590 |

The carpet uses **two indirect draws** per main view. The GPU tests 14,400 candidate tufts in each desktop band and expands only surviving instances. The near band grows ten blades per tuft, the outer band five. At the phone deck view, the same two draws submitted **106 near** and **131 outer** tufts, with seven and four blades per tuft respectively. These counts cover the carpet. The existing fern, sedge and specimen-grass draws are separate.

Each 1 m texel in the 897 × 897 baked field stores terrain height, grass cover and blade length. The bake contains 563,030 one-metre samples with positive grass cover. Cover falls with canopy overlap, exposed substrate and trail wear. The grass and all-vegetation brushes change the same field in the workbench preview and saved game. [Meadow after exclusion and repainting](grass-brush.webp)

The compressed World layout grows from 1,972,517 B to 4,169,321 B. The compressed town ahead of GPU upload grows from 2,972,736 B to 3,292,698 B. Near the water, three exposed bars guide the shingle, woody debris and marginal growth. Riffle positions are shared by the baked boulders and the current.

The baked bridge, river sheet, masonry, debris and small stones contain 53,359 triangles across seven material groups. Bedded gravel uses open-bottomed caps. The river uses a CC0 boulder reduced to 780 triangles and instanced 105 times along the reach. Scanned materials include colour, surface normals and roughness. The Ganges pebble tile covers 2.16 m and the fractured rock tile covers 1.39 m. [Namaqualand Boulder 03](https://polyhaven.com/a/namaqualand_boulder_03) · [Ganges River Pebbles](https://polyhaven.com/a/ganges_river_pebbles) · [Rock Boulder Cracked](https://polyhaven.com/a/rock_boulder_cracked) · [Poly Haven licence](https://polyhaven.com/license)

## Reproduce

```sh
npm run build
npm run scenario -- pack.temperament --seed 42 --out /tmp/bridge-pack
npm run scenario -- world.walk --game --built --seed 42 --shot bridge --shot bridge-deck --shot river-strand --shot meadow-edge --shot forest-soil --out /tmp/bridge-world
npm run scenario -- world.walk --game --built --seed 42 --param view=trail-wildlife --shot trail-wildlife --out /tmp/bridge-verge
npm run scenario -- world.walk --game --built --seed 42 --param phone=1 --param view=bridge-deck --shot bridge-deck --out /tmp/bridge-phone
```

To reproduce the baseline, add the three camera definitions for `bridge-deck`, `river-strand` and `meadow-edge` to `src/content/viewpoints.ts` at the baseline revision before building. Their coordinates are in the branch's viewpoint catalog.
