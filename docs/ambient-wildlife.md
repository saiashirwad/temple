# Animals along the night walk

| Animal | Reason for its place on the walk |
| --- | --- |
| Indian muntjac | Transects in the Anamalai rainforest and plantation mosaic recorded muntjac. A solitary browsing deer at the trail verge can lift its head and give a short warning bark. [Field study](https://www.ncf-india.org/western-ghats/630) |
| Nilgiri langur | Johnsingh recorded seven troops in the Vazhachal forest just before dusk. The game places a resting animal in a tree beside the deer, where a second voice can answer from above. [Vazhachal field account](https://www.ncf-india.org/blog/the-road-to-vazhachal) |
| Red-wattled lapwing | Kerala wetland observers recorded this long-legged resident on the ground. A light breast, black bib and dipping bill give the player a low movement to look for at the river margin. [Kerala Bird Atlas](https://wwfin.awsassets.panda.org/downloads/an_atlas_of_birds_of_kerala_2021___low.pdf) |
| Indian flying fox | Observers saw flying foxes approach water to drink. Its broad wings crossing the open reach give the player movement above the river without another voice. [Roost and water observations](https://ircf.org/wp-content/uploads/2024/05/Vol16-2_ThreatenedTaxa.pdf) |
| Small Indian civet | This was among the most frequently sighted small carnivores in a southern Western Ghats survey. Low ears, dark flank spots and a long ringed tail distinguish the solitary forager at the ghat. [Small Carnivore Conservation](https://www.ncf-india.org/western-ghats-deciduous-forests/349) |
| Spotted owlet | Observers at Ponnani describe the owlet watching from a hollow at dusk. The ghat parapet supplies a low lookout facing the civet's patch. [Ponnani bird observations](https://m.ataavi.org/event/bird-walk-at-ponnani-beach-malappuram/) |

The alarm rule is a gameplay convention. Muntjac and langur each call on detecting a nearby Pack. A person approaching either animal can interrupt its routine in silence. The primate voice is a licensed recording of a bonnet macaque used as a proxy. The muntjac, lapwing and owlet voices are recordings of the depicted species. Recording credits and licences are in [the sound manifest](../public/sound/CREDITS.txt).

Each articulated mesh is project-authored. The asset inspector and the World build the same geometry from the rest pose.

## Reproduce the walk

Run the three named views through the ordinary game renderer.

```sh
npm run build
npm run scenario -- world.walk --game --built --seed 42 --shot town-wildlife --shot river-wildlife --shot trail-wildlife --spread
```

For the warning, open `/?preset=2&seed=42&state`, press Shift to start audio, and wait for the sound readout to show all 13 buffers loaded. Press backquote, then lowercase **w** to bring the Pack up the trail. The state readout gives the species, Tick, nearest active Dhole distance in metres and whether the sound system scheduled the recording. The langur takes a moment to answer and falls quiet if the Pack leaves first. To reproduce a single habitat directly, use `?preset=town-wildlife`, `?preset=river-wildlife` or `?preset=trail-wildlife` with `&seed=42`.

## Capture evidence

The six meshes total 4,604 triangles across 24 articulated parts. They share the existing moving-mesh renderer. The four voices use recordings already in the call sheet.

[Habitat views](captures/ambient-wildlife/habitats.jpg) · [World and Model trace](captures/ambient-wildlife/habitats.json) · [Six turntables](captures/ambient-wildlife/sheets/)

The [recorded approach with game audio](captures/ambient-wildlife/pack-approach.webm) starts with the Pack away. The muntjac calls at Tick 126 with the nearest Dhole 10.2 m away. The langur answers at Tick 149 at 9.2 m. Both voices were scheduled by the sound system. [Alarm trace](captures/ambient-wildlife/pack-approach.json)
