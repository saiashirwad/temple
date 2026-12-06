# Wildlife on the night trail

## Pack

The pack is Kerala's own wild canid, the dhole (*Cuon alpinus*). Kerala has no wolf: the Kerala mammal checklists list none, and *chennaya*, the Malayalam name the town uses, is the dhole's. The howl in the night is a golden jackal from the village side. The research behind this section, with its sources, is in [the thread's write-up](https://ampcode.com/threads/T-01a2497a-c06f-77ac-81d5-ccfdcf0ee9f3).

Johnsingh followed a breeding Pack in Bandipur for two years. Pups, helpers and adults shared a den and food. His field account describes pursuit and interception of ungulates, including deer entering water. A flank approach can shorten a chase, and 44 of his 48 chases ended inside 500 m. Dholes hunt at dawn and dusk and rarely at night except by moonlight. A whistle keeps contact in vegetation and doesn't announce an attack. Packs run 5 to 12 in India, and hunting units split from larger groups. [Bandipur Pack study](https://doi.org/10.1111/jzo.1982.198.4.443) · [Johnsingh on his Bandipur fieldwork](https://reflectionsonpaperspast.wordpress.com/2022/11/12/revisiting-johnsingh-1983/) · [Tadoba field ethogram and recordings](https://www.academia.edu/179674324/A_whistle_in_the_woods_an_ethogram_and_activity_budget_for_the_dhole_in_central_India)

No dhole attack on a person is recorded in the sources we found, apart from a rabid animal and a den defence. Johnsingh ran at nine dholes in full view and they turned and ran. In Valparai, residents report that dholes flee, and that in a few very close encounters they chased people until the people made noise. The game keeps those two findings and nothing more: the Pack **never bites**. It crosses the path in file on its own business. A dog that notices you comes to look from 12 to 18 m, a person who walks up to within 10 m sends it off, and a bold dog follows a runner from within 35 m, a few metres behind, until you stop running or shout. Standing still or giving ground costs the Pack its interest. These are game interpretations of ambiguous cues. No source establishes eye contact, shouting, standing tall or shining a torch as a reliable deterrent, and none describes how dholes react to a torch or fire. [Sharma et al. 2026, Valparai interviews](https://ecologyandsociety.org/vol31/iss4/art17/) · [Johnsingh and the myth of the chase, Down To Earth](https://www.downtoearth.org.in/environment/a-shy-killer-44762) · [Agroforest field study](https://pubmed.ncbi.nlm.nih.gov/41047461/) · [Tadoba observations](https://www.academia.edu/179674324/A_whistle_in_the_woods_an_ethogram_and_activity_budget_for_the_dhole_in_central_India)

Each dog has its own boldness and the lead is the boldest. The lead stops at the path to look and whistles, and a dog behind it answers. Far-off whistles fill the time between visits, which are several minutes apart. The jackal's howl is a recording made in Kerala (Shajiarikkad, CC BY-SA 3.0, credited in `public/sound/CREDITS.txt`).

## Herd

The glade holds one family party, an experienced cow, another adult female and a dependent calf. Adult bulls can associate temporarily with female groups. Valparai observations measured how feeding and spacing varied across habitat and with people nearby. The Herd spends quiet time feeding and moving a few metres between patches, with the calf ranging from the cow. On disturbance she orientates toward its source while the calf seeks her far side. The senior cow plays the matriarch here. This small cast represents one party in a larger social system. [Anamalai feeding and spacing observations](https://www.ncf-india.org/western-ghats/312) · [Valparai focal observations](https://digitalrepository.wii.gov.in/items/1c20845e-b461-498d-a62c-85eca32ef2a2/full)

Low light makes surprise encounters particularly serious on estate paths. Indian Forest Department guidance emphasises keeping distance and leaving room to move. In the game wind blowing from the player to the Herd carries scent. A quiet crouching player downwind at distance supplies little evidence. Cover and darkness reduce sight, footsteps and a nearby voice carry around an animal facing away, and movement or a torch is easier to see. We give sight less reach than scent in the dark. In controlled trials Asian elephants located hidden food by smell. The relative ranges and steady wind plume here are design choices. Keeping space and leaving a cow and calf together matter even when quiet or screened. [Olfactory trials](https://www.sciencedirect.com/science/article/pii/S0003347213005198) · [India's field manual](https://moef.gov.in/uploads/2022/08/Fieldmanual290922.pdf) · [Conflict guidance including Valparai](https://moef.gov.in/uploads/2019/08/01-HEC-guidelines.pdf)

A lifted trunk samples air. A raised head, spread ears, foot movements or kicked dust can accompany arousal. Rumbles and trumpets occur in several contexts. Bandipur and Mudumalai recordings found differences in calls under disturbance. The game's rumble, turn and louder display let the player notice a change before the cow closes distance. A short advance ends with her stopping and rejoining the family. Close surprise or interference between cow and calf can prompt a committed defensive charge. Which charge occurred is clearest from where she stopped. No ear position, trumpet or dust kick guarantees the outcome. The simulation compresses this process into seconds. [Southern Indian call repertoire](https://pubmed.ncbi.nlm.nih.gov/19894852/) · [Disturbance recordings](https://www.sciencedirect.com/science/article/abs/pii/S0003347219303938) · [Observed calf guarding and postures](https://pmc.ncbi.nlm.nih.gov/articles/PMC9114935/)

## Machans

The trail platforms have a three-metre floor and timber posts. We model separation from ground level, a short investigation below, then departure. Evidence for a fixed Dhole waiting time is absent. Elevation still leaves scent and sounds, and a post at ground level is within an elephant's reach. A sufficiently disturbed cow arriving at the platform can bump it once and withdraw. Trees and a light timber frame can move under load. We have no local measurements of post strength or a field series on elephants shaking occupied machans, so the reaction is a bounded physical inference. Darkness, quiet and distance continue to affect detection on a platform. [Forest Department field manual on watching and early warning](https://moef.gov.in/uploads/2022/08/Fieldmanual290922.pdf)

## Replaying the encounters

Build the game, then record the Pack at the bridge path and the Herd at the glade. The first checkpoint installs the starting pose and Commands. Each animal continues to respond to World observations while the recorder runs.

```sh
npm run build
npm run scenario -- world.walk --game --built --seed 3 --param encounter=stand-your-ground --shot encounter-start --shot encounter --clip 10 --out /tmp/temple-pack
npm run scenario -- world.walk --game --built --seed 42 --param encounter=herd-warning --shot encounter-start --shot encounter --clip 10 --out /tmp/temple-herd
```

The Pack trace lists each visible Dhole's intent. The Herd trace reports its warning and charge. The lit glade replay makes the bodies visible. The fixed-Tick tests repeat a quiet approach in cover with the torch off, changing only wind direction. They also exercise calf separation, the machan and contact at the shrine boundary.

## Temperament Control surfaces

On the development server, choose **Pack temperament** or **Herd temperament** in the workbench. Drag a knob to re-run the verdict at once, then select **Restart to apply** to reload the live encounter with those drives. The percentage defaults in `src/content/wildlife.ts` also govern ordinary play.

The dock measures fixed World observations separately from the live camera encounter. Each run advances the same danger transition at 30 Ticks per second. For the Pack, four Dholes stand 13 to 16 m off. With the player's back turned, the dock times when the first dog leaves, which is where aggression and pursuit persistence show. Facing all four with the torch measures withdrawals and times the last one. Twelve runner passes count the most Dholes that follow a runner, and how soon they stop after the runner does. More aggressive Dholes finish inspecting an unwary player sooner and send more dogs after a runner. For the Herd, a lit, audible player stands 12 m ahead of the cow, then a separate quiet crossing measures the distance from the cow–calf line at the first committed charge. A dash means the response never occurred in the observation window.

```sh
npm run scenario -- pack.temperament --seed 42 --param torchAversion=100 --shot temperament --spread --out /tmp/pack-temperament
npm run scenario -- herd.temperament --seed 42 --param tolerance=100 --shot temperament --spread --out /tmp/herd-temperament
```

Each directory contains a surface screenshot, a labeled sheet and a JSON checkpoint with the applied knobs, resolved Model drives and measured verdict.
