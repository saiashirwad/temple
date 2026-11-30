# Kerala understory

Each row links to the default specimen at eight angles and a close-up, in daylight and at night. Each plant has three seeded specimens. The World varies their scale, rotation and tint.

| Plant | Growth form |
|---|---|
| [Lemongrass (*Cymbopogon citratus*)](sheets/tuft.webp) | A tussock of strap leaves rises from a tight base, then bends outwards. |
| [Flatsedge (*Cyperus* sp.)](sheets/sedge.webp) | Upright culms carry ray-like sprays of spikelets above the narrow basal leaves. |
| [Chethi (*Ixora coccinea*)](sheets/chethi.webp) | Paired glossy leaves surround sprays of four-petalled scarlet florets at the shoot tips. |
| [Hibiscus (*Hibiscus rosa-sinensis*)](sheets/hibiscus.webp) | A woody cane forks into leafy shoots with alternate leaves, broad red flowers and a projecting staminal column. |
| [Arabian jasmine (*Jasminum sambac*)](sheets/jasmine.webp) | Slender, spreading branches carry opposite leaves and small groups of white stars. |
| [Croton (*Codiaeum variegatum*)](sheets/croton.webp) | Long, variegated leaves turn around upright, sparsely branched canes. |
| [Lantana (*Lantana camara*)](sheets/lantana.webp) | Arching stems reach into open space with opposite leaves and two-tone flower heads. |
| [Communist pacha (*Chromolaena odorata*)](sheets/chromolaena.webp) | Long, leaning stems bear paired triangular leaves below pale terminal clusters. |
| [Tulsi (*Ocimum tenuiflorum*)](sheets/tulsi.webp) | A small branching herb with opposite leaves and narrow flowering spikes. |
| [Sword fern (*Nephrolepis* sp.)](sheets/fern.webp) | A basal fan of arching fronds carries two rows of pinnae that shorten towards the tips. |
| [Taro (*Colocasia esculenta*)](sheets/taro.webp) | Thick individual petioles support broad, drooping shields with two basal lobes. |
| [Wild ginger (*Zingiber* sp.)](sheets/ginger.webp) | Narrow blades alternate in two ranks along shoots emerging from a rhizome. |
| [Turmeric (*Curcuma longa*)](sheets/turmeric.webp) | Broad, upright blades rise on long sheathing stalks from one clump. |
| [Banana (*Musa* sp.)](sheets/banana.webp) | Overlapping sheaths form a pseudostem topped by broad, splitting blades and, on one specimen, a fruit bunch. |
| [Rattan (*Calamus* sp.)](sheets/rattan.webp) | Slender arching canes carry pinnate leaves and extend beyond their last leaf. |
| [Black pepper (*Piper nigrum*)](sheets/pepper.webp) | Root-climbing shoots hug a support, with short leafy side shoots and hanging green spikes. |
| [Money plant (*Epipremnum aureum*)](sheets/pothos.webp) | A juvenile climber carries alternate heart-shaped leaves on petioles projecting away from the masonry. |
| [Touch-me-not (*Mimosa pudica*)](sheets/mimosa.webp) | Low radiating stems carry finely divided leaves and short stalks topped by pink puffs. |
| [Bird’s-nest fern (*Asplenium nidus*)](sheets/birds-nest.webp) | Undivided strap fronds form a funnel rooted in the fork of a fallen trunk. |

Curled [leaf litter](sheets/litter.webp) occupies gaps between patches along the trail. The three meadow heights have separate baked grass patches.

## Reference observations

Kerala Agricultural University describes pepper on live supports and dead standards, with ginger, turmeric and colocasia grown alongside it. The garden specimens use dead standards. The Kerala Forest Department records chromolaena and lantana as invasive shrubs, and the State Wetland Authority records touch-me-not with them at Beypore. [KAU cultivation practices](https://old.celkau.in/Crops/Spices/Pepper/cultivation_practices.aspx) · [KAU dead standards](https://www.celkau.in/Crops/spices/pepper/manuring.php) · [Kerala forest statistics](https://forest.kerala.gov.in/forestapp/public/documents/publications/file2605202505%3A21%3A45.pdf) · [Beypore wetland inventory](https://www.swak.kerala.gov.in/images/pdf/wetland-notifications/3.Beypore.pdf)

The chethi reference shows compact red clusters above much longer, glossy leaves. Comparing it with the first turntable led to denser terminal heads, broader leaves and a third leafy shoot at each fork. NParks’ photo records guided blade proportions for lemongrass, the central petiole insertion and downward tip for taro, and the upright inner fronds of the bird’s-nest fern. [Chethi photograph](https://wordpress.org/photos/photo/376532e840/) · [Lemongrass](https://www.nparks.gov.sg/florafaunaweb/flora/1/9/1918) · [Taro](https://www.nparks.gov.sg/florafaunaweb/flora/1/8/1835) · [Bird’s-nest fern](https://www.nparks.gov.sg/florafaunaweb/flora/1/5/1541)

## In the World

The left half of each image shows the original planting at `ceca440`. The right half uses the same held camera and seed. The [camera and checkpoint records](viewpoints.json) include each game URL.

| View | What to look for |
|---|---|
| [Town garden](garden.webp) | Individual stems, open spaces and scarlet flower heads along the front boundary. |
| [Trail bank](trail.webp) | Open ground on the path side of the bank, flowering pioneers on the verge and shaded plants further back. |
| [Temple wall](wall.webp) | Pothos stems step over the projecting plinth. Moss gathers on sheltered masonry and lichen breaks up its margins. |

Pothos wall offsets and pepper supports are fixed in specimen space. The World bakes specimens and placements, including the deadwood supporting the epiphyte. Masonry and bark use a material layer that reads the baked surface normal and grain, face exposure and a spatial moisture field. The layer adds no decals or instance rows.

These commands reproduce the trail view and the chethi turntable.

```sh
npm run build
npm run scenario -- world.walk --game --built --seed 42 --param at=-183.4,-124.86,-1.06,0.25,1.3 --shot camera --target canvas --out /tmp/temple-trail
npm run assets:sheets -- --asset plant/chethi --out /tmp/temple-sheets
```

## Geometry and rendering

| Baked group | Specimens | Meshes | Vertices | Triangles |
|---|---:|---:|---:|---:|
| 19 plants and leaf litter | 60 | 60 | 172,503 | 140,319 |
| Short, mid and tall meadow | 7 | 10 | 7,578 | 3,972 |

Each understory specimen uses one opaque mesh. Its vertices carry the surface pattern and colour, so leaves, stems and flowers share one instance row. The compressed specimen pack including trees occupies 17,103,292 bytes. The compressed World layout occupies 932,689 bytes.

At the trail camera, the original build issued 1,012 or 1,342 draw commands per nonempty WebGPU submission. The new build issued 1,030 or 1,366 across ten consecutive samples after full detail. The count includes executed render bundles and indirect draws across all passes. The game reported 199 vegetation meshes in the pool at this camera. Cold launches with the hero assets created 249 shader modules at the town entry, 192 at the bridge and 226 at the bungalow ending.

The original unchanged production build recorded median first-frame times of 1,085 ms, 869 ms and 936 ms respectively. Its fixed bridge-path CPU probe summed to 0.98 ms per frame (median of three runs, 150 animation frames per run). Final startup and CPU comparisons are deferred to a quiet machine after merge.
