# Kerala canopy

The captures use game seed 42 and the default World layout seed 5. The layout contains 10,489 tree, palm, bamboo, sapling and windfall placements. The bake supplies 183 specimens across 23 forms, with 6–12 independently grown specimens per form. The World places 164 distinct specimens. The forest floor includes 84 saplings and 11 fallen logs.

## Four viewpoints

The left column shows the original game at `fb4deb4`. The right shows the same camera after the tree changes and the upstream animal and understory updates. Those changes are visible in the glade and beside the bridge. The rows show the town skyline, the approach to the suspension bridge, the elephant glade and the temple garden.

![Four fixed views, before on the left and after on the right](views.webp)

| View | Original | New |
| --- | --- | --- |
| Town skyline | [Before](before/town.webp) | [After](after/town.webp) |
| Bridge approach | [Before](before/bridge-path.webp) | [After](after/bridge-path.webp) |
| Herd glade | [Before](before/herd-glade.webp) | [After](after/herd-glade.webp) |
| Temple garden | [Before](before/garden.webp) | [After](after/garden.webp) |

The scenario records each camera and its verdict. [Original traces](before/views.json) · [New traces](after/views.json)

## Specimen sheets

Open the asset library from the workbench dock or visit `/assets.html?scenario=asset.inspect&asset=tree/rosewood&sheet=1` on the development server. Each sheet includes eight azimuths and a crown close-up in daylight and at night. The composite below shows four mango and four rosewood specimens from the same angle. The inspector fits each tree to its frame.

![Daylight silhouettes of four mango and four rosewood specimens](mango-rosewood.webp)

| Form | Specimens | Form | Specimens |
| --- | ---: | --- | ---: |
| [Coconut](turntables/coconut.webp) | 10 | [Areca](turntables/areca.webp) | 9 |
| [Mango](turntables/mango.webp) | 12 | [Jackfruit](turntables/jack.webp) | 10 |
| [Banyan](turntables/banyan.webp) | 6 | [Rubber](turntables/rubber.webp) | 10 |
| [Teak](turntables/teak.webp) | 12 | [Indian rosewood](turntables/rosewood.webp) | 12 |
| [Laurel](turntables/laurel.webp) | 7 | [Irul](turntables/irul.webp) | 7 |
| [Wild fig](turntables/fig.webp) | 8 | [Peepal](turntables/peepal.webp) | 6 |
| [Silk cotton](turntables/silk-cotton.webp) | 6 | [Alstonia](turntables/alstonia.webp) | 6 |
| [Cashew](turntables/cashew.webp) | 6 | [Tamarind](turntables/tamarind.webp) | 6 |
| [Gulmohar](turntables/gulmohar.webp) | 6 | [Drumstick](turntables/drumstick.webp) | 6 |
| [Papaya](turntables/papaya.webp) | 6 | [Screwpine](turntables/screwpine.webp) | 6 |
| [Bamboo](turntables/bamboo.webp) | 10 | [Sapling](turntables/sapling.webp) | 8 |
| [Fallen log](turntables/fallen-log.webp) | 8 | | |

Species-specific tiers and forks give the generator control over the height of the first branches, crown spread, and which limbs carry leaves. The first rosewood sheet showed sparse sprays at the ends of long limbs. The revised tree carries rounded leaflets on short side shoots as well as at each tip. Coconut and areca keep individually modelled leaflets. Bamboo has nodes, side branches and a shared bending direction within each clump. [Kerala Agricultural University rosewood reference](https://www.celkau.in/Forestry/rosewood/index.php) · [Rajagiri rosewood specimen](https://www.rajagiricollege.edu.in/rajeevani-post/dalbergia-latifolia-roxb/)

## Bake and rendering

The build writes one compressed vertex file per specimen. The shared bake also writes 60 plant meshes and seven meadow patches. A shared index carries dimensions, trunk collision radii, crown sway metrics, leaf masks and paired silhouettes. The game requests full meshes for the surrounding cells. At middle distance it renders the two crossed silhouettes from that same specimen. Further away the nearer-facing silhouette turns toward the camera.

| Metric | Original | New |
| --- | ---: | ---: |
| Tree mesh entries, including original atlas-only entries | 39 | 183 |
| Triangles across the tree mesh library | 488,842 | 1,515,932 |
| Vertices across the tree mesh library | 854,437 | 2,034,591 |
| Baked tree mesh files, compressed | Generated at launch | 13,755,818 bytes |
| All baked vegetation mesh files, compressed | Generated at launch | 14,743,934 bytes |
| Shared vegetation index and silhouettes, compressed | Generated at launch | 1,339,423 bytes |
| WebGPU draw commands at the bridge, ordinary frame | 857 | 695 |
| WebGPU draw commands at the bridge, periodic frame | 1,109 | 888 |
| WebGPU shader modules at the bridge | 189 | 121 |

Library totals count each mesh once. Individual tree models range from 114 to 44,658 triangles. Middle-distance cutouts use four triangles per instance. At long range one quad collapses and two triangles carry the visible silhouette.

The draw counts cover the whole game at desktop quality in headless Chromium, 1280 × 800. The fixed bridge checkpoint held the camera for ten animation frames. The original five-frame sample contained four ordinary frames and one periodic frame. The new sample contained three ordinary frames and two periodic frames. Counts include direct and indirect draws and draws inside executed render bundles. Startup and frame timing comparisons are deferred to a quiet machine.

## Reproduce

```sh
npm run build
npm run scenario -- world.walk --game --built --seed 42 --shot town --shot bridge-path --shot herd-glade --out /tmp/tree-views
npm run scenario -- world.walk --game --built --seed 42 --param at=-22,33,-0.78,-0.18,1.62 --shot camera --out /tmp/tree-garden
npm run assets:sheets -- --species rosewood --out /tmp/rosewood
npm run assets:sheets -- --asset tree/mango/6 --out /tmp/mango
```

Two consecutive production builds produced the same World layout and specimen index.

| Asset | SHA-256 |
| --- | --- |
| World layout | `5b90561ec62b807bc5cd32f42bcfa1f569963dd293b7f4ed3b08cfc86404f436` |
| Specimen index and silhouettes | `9277f3490bbec1bff5824166c16282de0f71a2fecfe0107de7df60985d8c2a75` |
