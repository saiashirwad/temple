# Wildlife on the night trail

## Pack

Johnsingh followed a breeding Pack in Bandipur for two years. Pups, helpers and adults shared a den and food. His field account describes pursuit and interception of ungulates, including deer entering water. A flank approach can shorten a chase. Water can constrain the deer's options, but this is scant basis for making a coordinated ambush at every pool. In the game a few visible Dholes travel together, spread to inspect and use a carrying whistle to keep contact in vegetation. A whistle doesn't announce an attack. [Bandipur Pack study](https://doi.org/10.1111/jzo.1982.198.4.443) · [Johnsingh on his Bandipur fieldwork](https://reflectionsonpaperspast.wordpress.com/2022/11/12/revisiting-johnsingh-1983/) · [Tadoba field ethogram and recordings](https://www.academia.edu/179674324/A_whistle_in_the_woods_an_ethogram_and_activity_budget_for_the_dhole_in_central_India)

People figure in Johnsingh's observations as competitors who sometimes took kills. Tadoba video also records habituated animals tolerating nearby people. Shyness, curiosity and collective harassment of competitors fit these encounters. Routine predation on people would be a substantial invention. A Western Ghats agroforest study found no evidence of attacks on people despite extensive use of the same landscape. The Model lets a larger Pack investigate a conspicuous runner for longer. A turned back invites a closer look, a stationary upright silhouette facing a Dhole makes it wary, and slowly giving space costs it interest. A torch beam can both reveal the player and discourage approach. These are game interpretations of ambiguous cues. No source here establishes eye contact, shouting, standing tall or shining a torch as a reliable deterrent. A runner must actually close to contact with a pressing Dhole to receive a defensive nip. It withdraws immediately. This exceptional encounter is a gameplay concession. [Agroforest field study](https://pubmed.ncbi.nlm.nih.gov/41047461/) · [Johnsingh's first-hand account of people displacing carnivores](https://josephjordania.org/files/Defence_Strategies_in_Early_Human_Evolution_FULL.pdf) · [Tadoba observations](https://www.academia.edu/179674324/A_whistle_in_the_woods_an_ethogram_and_activity_budget_for_the_dhole_in_central_India)

## Herd

The glade holds one family party, an experienced cow, another adult female and a dependent calf. Adult bulls can associate temporarily with female groups. Valparai observations measured how feeding and spacing varied across habitat and with people nearby. The Herd spends quiet time feeding and moving a few metres between patches, with the calf ranging from the cow. On disturbance she orientates toward its source while the calf seeks her far side. The senior cow plays the matriarch here. This small cast represents one party in a larger social system. [Anamalai feeding and spacing observations](https://www.ncf-india.org/western-ghats/312) · [Valparai focal observations](https://digitalrepository.wii.gov.in/items/1c20845e-b461-498d-a62c-85eca32ef2a2/full)

Low light makes surprise encounters particularly serious on estate paths. Indian Forest Department guidance emphasises keeping distance and leaving room to move. In the game wind blowing from the player to the Herd carries scent. A quiet crouching player downwind at distance supplies little evidence. Cover and darkness reduce sight, footsteps and a nearby voice carry around an animal facing away, and movement or a torch is easier to see. We give sight less reach than scent in the dark. In controlled trials Asian elephants located hidden food by smell. The relative ranges and steady wind plume here are design choices. Keeping space and leaving a cow and calf together matter even when quiet or screened. [Olfactory trials](https://www.sciencedirect.com/science/article/pii/S0003347213005198) · [India's field manual](https://moef.gov.in/uploads/2022/08/Fieldmanual290922.pdf) · [Conflict guidance including Valparai](https://moef.gov.in/uploads/2019/08/01-HEC-guidelines.pdf)

A lifted trunk samples air. A raised head, spread ears, foot movements or kicked dust can accompany arousal. Rumbles and trumpets occur in several contexts. Bandipur and Mudumalai recordings found differences in calls under disturbance. The game's rumble, turn and louder display let the player notice a change before the cow closes distance. A short advance ends with her stopping and rejoining the family. Close surprise or interference between cow and calf can prompt a committed defensive charge. Which charge occurred is clearest from where she stopped. No ear position, trumpet or dust kick guarantees the outcome. The simulation compresses this process into seconds. [Southern Indian call repertoire](https://pubmed.ncbi.nlm.nih.gov/19894852/) · [Disturbance recordings](https://www.sciencedirect.com/science/article/abs/pii/S0003347219303938) · [Observed calf guarding and postures](https://pmc.ncbi.nlm.nih.gov/articles/PMC9114935/)

## Machans

The trail platforms have a three-metre floor and timber posts. We model separation from ground-level bites, a short investigation below, then departure. Evidence for a fixed Dhole waiting time is absent. Elevation still leaves scent and sounds, and a post at ground level is within an elephant's reach. A sufficiently disturbed cow arriving at the platform can bump it once and withdraw. Trees and a light timber frame can move under load. We have no local measurements of post strength or a field series on elephants shaking occupied machans, so the reaction is a bounded physical inference. Darkness, quiet and distance continue to affect detection on a platform. [Forest Department field manual on watching and early warning](https://moef.gov.in/uploads/2022/08/Fieldmanual290922.pdf)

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

The dock measures fixed World observations separately from the live camera encounter. Each run advances the same danger transition at 30 Ticks per second. For the Pack, the player stands with their back turned for 30 s to measure the first press (the lunge intent). Facing all four Dholes with the torch measures withdrawals and times the last one. A separate 36 s chase measures bites per runner pass. Across 12 passes the runner reaches the first Dhole between 12.5 and 23.5 s, one second later on each pass, then reaches a second Dhole 12 s after the first. The verdict divides the number of actual bite Facts by 12. More aggressive Dholes finish inspecting an unwary player sooner and stay interested in a runner longer. For the Herd, a lit, audible player stands 12 m ahead of the cow, then a separate quiet crossing measures the distance from the cow–calf line at the first committed charge. A dash means the response never occurred in the observation window.

```sh
npm run scenario -- pack.temperament --seed 42 --param torchAversion=100 --shot temperament --spread --out /tmp/pack-temperament
npm run scenario -- herd.temperament --seed 42 --param tolerance=100 --shot temperament --spread --out /tmp/herd-temperament
```

Each directory contains a surface screenshot, a labeled sheet and a JSON checkpoint with the applied knobs, resolved Model drives and measured verdict.
