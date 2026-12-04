Status: done

# Townsfolk at night

At seed 42 the tea-shop tube light gives a better view of a resident's sleeves, hands and wrap than the distant town viewpoint. The asset sheets show the same garment from behind and without the street lights. The baseline audit covered all 18 residents in daylight and at night.

| Baseline observation | Change visible in the same view |
| --- | --- |
| The seated customer in a blue lungi had a second pair of checked legs extending from the knee to the ankle. | The raised hem rises toward the front tuck. The exposed calf tapers toward a chappal with a rubber sole and V strap. |
| The gold-bordered pallu had two vertices across its width. The shoulder could cut into it, and its entire width caught the same light. | Several lengthwise folds catch the tea-shop and temple lights. The cream set-mundu has a broader upper cloth than the blue sari. |
| The grandfather had the same near-black hair treatment as the other men. Both tea benches used the same seated idle. | The grandfather wears a banian and thorthu and has silver hair. The tea seller keeps his bench. The customer lifts a glass between turns of the conversation. |
| The household outfit described as head-covered showed a bare head on the turntable. | A sand-coloured scarf covers the crown and falls behind the ears. The teal knee-length kurta leaves the light churidar visible. |
| The parked scooter was empty. The provision-store shutter held one height across the whole walk. All walking residents stopped in the same neutral pose. | A resident sits on the scooter. On approach the vendor reaches up and lowers the slats to the sill. A sweeper walks the frontage, works at each end, and carries the broom on the return trip. |

![Matched daylight, night and detail crops for five residents](townsfolk/wardrobe.webp)

The three street pairs use the existing tea-shop, parked-scooter and parked-rickshaw viewpoints in that order. Both columns start at the tea shop so the residents are present before the first checkpoint. The left column was captured on main at `38dcad1`.

![Before and after at the tea shop, parked scooter and parked rickshaw](townsfolk/street.webp)

The vendor pulls the shutter down to the sill and releases it. The sweeper pauses at the end of the shopfront. [Watch the seven-second street capture](townsfolk/closing.gif).

## Counts

| Shipped content | Before | After |
| --- | ---: | ---: |
| Dressed avatars | 18 | 19 |
| Triangles across those avatar files | 171,038 | 217,038 |
| Avatar GLB bytes | 14,677,148 | 16,286,068 |
| External character clips | 16 | 21 |
| Clip GLB bytes | 3,624,144 | 4,879,060 |
| Resident plans including the watcher | 25 | 29 |

The additional body gives the sweeper a hand-bound broom while the woman at the tulsi can still light her lamp. The watcher uses his original walking plan and lantern. The tea seller remains the stationary `tea_m09` at the right-hand bench. The encounter replay reaches his response and the ordinary veranda-to-ending replay records the watcher's departure.

## Reproduce

```sh
npm run assets:sheets -- --kind skinned --out /tmp/townsfolk-sheets
npm run scenario -- world.walk --game --seed 42 --shot tea-shop --shot parked-scooter --shot parked-rickshaw --out /tmp/townsfolk-street
npm run scenario -- world.walk --game --seed 42 --param at=-2.8,29.7,-2.96,0.08,1.45 --shot camera --clip 7 --out /tmp/townsfolk-shutter
```

The broad town view offers little detail on an individual resident. Seated hems and short sleeves still inherit some of the original scan's clothing silhouette.

## Garment refinement

The grandfather's banian has a continuous neckline and bound armholes. His original jacket collar and trouser thighs have been removed. He now sits in the centre of the left bench. Both tea-shop benches have a 44 cm seat so the customers’ hands and hems clear the wood. Shirts have separate collar and pocket panels. The blue sari and cream set-mundu gather at the shoulder and open into overlapping pleats at the front. The waist and lower edge of each wrap turn back on themselves.

The Kozhikode tea-stall photograph shows the broad reflections on a forehead and forearm under a tube light, alongside the narrower highlights on a checked shirt. The Thrissur photograph shows how a pallu narrows over the shoulder and how the gold threads pick up a lamp. These guided the light response of skin, cotton, synthetic cloth and kasavu. [Kozhikode beach tea stall](https://www.onmanorama.com/travel/travel-news/2019/11/20/kerala-beach-street-food-hub-kozhikode.html) · [Karanayil Devasthanam lamp ceremony](https://www.karanayildevasthanam.com/images/gallery/img6.jpg)

The street pairs use seed 42 at the original three viewpoints, followed by a conversation-distance view of the left bench. Both columns use the night lighting from `a1100df` on main. The wardrobe baselines use the dressed avatars from PR #20. Each wardrobe sheet includes eight angles and a close-up under both daylight and night lighting.

![Tea shop, scooter, rickshaw and seated grandfather before and after](townsfolk/refinement/street.webp)

| Tea shop and household | Street and mosque | Temple and household |
| --- | --- | --- |
| [home_m12](townsfolk/refinement/home_m12.webp) | [lane_m01](townsfolk/refinement/lane_m01.webp) | [dev_m11](townsfolk/refinement/dev_m11.webp) |
| [tea_m09](townsfolk/refinement/tea_m09.webp) | [road_m08](townsfolk/refinement/road_m08.webp) | [dev_f06](townsfolk/refinement/dev_f06.webp) |
| [tea_m15](townsfolk/refinement/tea_m15.webp) | [road_f11](townsfolk/refinement/road_f11.webp) | [dev_f15](townsfolk/refinement/dev_f15.webp) |
| [tea_m01](townsfolk/refinement/tea_m01.webp) | [mosque_m11](townsfolk/refinement/mosque_m11.webp) | [lamp_m08](townsfolk/refinement/lamp_m08.webp) |
| [tea_m17](townsfolk/refinement/tea_m17.webp) | [mosque_m15](townsfolk/refinement/mosque_m15.webp) | [gate_f02](townsfolk/refinement/gate_f02.webp) |
| [home_f06](townsfolk/refinement/home_f06.webp) | [sweep_f06](townsfolk/refinement/sweep_f06.webp) | [home_m09](townsfolk/refinement/home_m09.webp) |
| [home_f11](townsfolk/refinement/home_f11.webp) | | |

The 19 refined avatar GLBs contain 323,037 triangles and occupy 23,537,088 bytes. The bake keeps each avatar's bind skeleton and the 21 external clip files. The pallu follows the upper spine and shoulder. In the seated pose the waist supports the cloth across the lap, and the hem follows the shins through a stride. The folds are skinned to the skeleton.

```sh
npm run gen:people -- --force --avatars-only
npm run assets:sheets -- --kind skinned --out /tmp/townsfolk-sheets
npm run scenario -- world.walk --game --seed 42 --shot tea-shop --shot parked-scooter --shot parked-rickshaw --out /tmp/townsfolk-street
npm run scenario -- world.walk --game --seed 42 --param at=1.6,32.45,3.12,0.10,1.11 --shot camera --out /tmp/townsfolk-bench
```
