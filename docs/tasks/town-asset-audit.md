Status: done

# Town asset audit

At seed 42, walk the kerb from the tea shop past the provision store to the bus shelter, then approach the mosque from the road. The parked rickshaw is the comparison point. Its wheels touch the road, the panels follow the chassis and the lamp has a lens and a rim. The shop lights pick out each of those features at walking distance.

The baseline at `de76e48` comprised 124 mesh sheets, each in daylight and at night, and the town, parked-rickshaw and pavilion viewpoints. The separate shop and gate views below resolve details that occupy only a few pixels in the town overview. The street assembly sheet omits separately placed glTFs, so the ranking uses the assembled World for shop contents.

| Rank | Object | What the player sees on approach |
| --- | --- | --- |
| 1 | Parked scooter | A blue slab rises above the crates. The wheel faces lie horizontally and the fork disappears behind the shop post. The moving version has a different body and a thin apron. |
| 2 | Roadster bicycle | Two empty hoops almost disappear against the shop wall. The frame has no spokes, drivetrain, pedals or mudguards. It is easy to mistake the bicycle for part of the shelter. |
| 3 | Provision-store goods | In the brightest part of the shop, rows of equally saturated rectangles face the player. The side shelving is solid wood between rows. Hanging sachets are flat, blank squares. |
| 4 | Mosque frontage | The gate lamp lights two plain rectangular posts and a green arch with open space above it. The same plaster covers the enclosure and prayer hall. The outline reads from the road, but gives little sense of construction at the gate. |
| 5 | KSRTC bus | The red livery and lit saloon read from across the street. Up close the destination display is a row of identical luminous dashes. The wheel arches are dark rectangles laid on the sides. |
| 6 | Bus shelter | The tube and bench establish its use. The roof edge and posts have little thickness variation or visible joinery where they meet. |
| 7 | Mosque gate lantern | Frosted panes read as one solid emissive rectangle. Slender corner bars disappear into the bloom. The warm pool of light is more convincing than the fixture. |
| 8 | Tea counter snack jars | Exposed jars have short, uniformly colored cores. The counter needs visible jar lips, lids and differences in fill level. The existing kettle and scanned brassware are stronger references. |
| 9 | Ablution tank | A single granite slab spans the water at coping height, so the basin reads as a covered platform. The row of taps does little to explain its purpose. |
| 10 | Church windows | The facade and roof are recognizable on the assembly sheet. At closer range most of the depth is in the applied outlines around the dark openings. |

## Changes

The first five entries are the scope of this pass. The scooter body and two axle nodes are shared by the parked and moving versions. The roadster has a chaincase, rod brakes, a carrier, laced wheels and a sprung saddle. The shops reuse one shelf of tea cartons, tins, coffee and rice bags, and a separate group of printed sachets. The packaging illustrations and meshes are project-authored. The bus has four detachable wheels, curved wheel openings, steps, wipers and a bilingual Kozhikode destination blind.

| Shipped mesh | Triangles, including wheel instances | File size |
| --- | ---: | ---: |
| Scooter | 5,864 | 96 KiB |
| Roadster | 7,834 | 148 KiB |
| Shelf stock | 728 | 39 KiB |
| Sachet strips | 1,472 | 54 KiB |
| Ordinary bus | 11,748 | 150 KiB |

The counts come from the shipped glTF scene nodes. Startup and frame timing are deferred to a quiet machine.

For the mosque, the older timber upper storey and tiled roofs informed the choice to concentrate stone at the approach. Kerala Tourism documents marble paving at Malik Dinar Mosque and timber construction at Mishkal Mosque. Honed marble wall cladding is an interpretation for this fictional town's newer frontage. Running-bond joints, grey veins, a raised plinth and a narrow green archivolt make the entrance readable in the gate lamp. [Malik Dinar Mosque](https://www.keralatourism.org/malabar/destination_detailed_view/malik-dinar-mosque/160) · [Mishkal Mosque](https://www.keralatourism.org/malabar/mishkal-mosque/79)

| Parked scooter | Roadster |
| --- | --- |
| ![Parked scooter before and after](town-asset-audit/parked-scooter.webp) | ![Roadster before and after](town-asset-audit/roadster.webp) |

| Provision store | Mosque entrance |
| --- | --- |
| ![Shelves before and after](town-asset-audit/grocer.webp) | ![Mosque before and after](town-asset-audit/mosque-gate.webp) |

![KSRTC ordinary service before and after](town-asset-audit/bus.webp)

![The five new meshes in the daylight inspector, shown at 45 degrees and in close-up](town-asset-audit/daylight.webp)

## Reproduce

```sh
npm run assets:sheets -- --out /tmp/town-sheets
npm run scenario -- world.walk --game --seed 42 --shot parked-scooter --shot roadster --shot mosque-gate --out /tmp/town-kerb
npm run scenario -- world.walk --game --seed 42 --param at=-1.15,33.20,3.07,-0.08,1.41 --shot camera --out /tmp/town-grocer
npm run scenario -- world.walk --game --seed 42 --param park=1 --param at=-5.65,30.5,1.24,-0.02,1.62 --shot camera --out /tmp/town-bus
HERO_PYTHON=/tmp/temple-models/bin/python npm run gen:models -- scooter roadster groceries sachets bus
npx tsx tools/tex/bake.ts marble
```
