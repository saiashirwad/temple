# Authoring a Storyline

The game and the departure workbench compile the TypeScript data files in [src/content/storylines/](../src/content/storylines/). Each Storyline has one active state in the Model. A Command or World observation supplies an input Fact. Rules can move the Storyline to another state, publish Facts for later Storylines, show prose, or queue a Command for the next Tick.

## How to add a Storyline

1. Create `src/content/storylines/<name>.story.ts`. Default-export an array that `satisfies Storyline[]`. Give each Storyline a unique `id`, an `order`, and a silent `initial` state. A file can declare cooperating Storylines.
2. Put rules in priority order. Use an existing input, or a Fact from an earlier Storyline. Put the output on the rule or on entry to its target state. A state with no rules is terminal.
3. For a town character, bind an existing stationary NPC plan by avatar and plan kind. Use `talk.<id>` for an examination and give the matching rule or target a caption. The World uses the placed NPC's coordinates. The prompt disappears when the active state has no eligible reply.
4. Run `npm run check` and `npm run build`. Vite eagerly includes the matching files at build time. Node replays discover the same directory. No registry edit is required.

For example, this file gives the resident at the lamp one reply.

```ts
import { line, on, type Storyline } from '../../sim/storyline/format.ts';

export default [{
  id: 'lamp-keeper', order: 4, initial: 'waiting',
  speaker: { avatar: 'lamp_m08', plan: 'stay', label: 'Ask about the lamp' },
  states: [
    { name: 'waiting', rules: [on('talk.lamp-keeper', 'answered')] },
    { name: 'answered', enter: [
      line('lamp-keeper.wick', '“He trimmed the wick with his thumbnail. I still use scissors.”', 'caption'),
    ] },
  ],
}] satisfies Storyline[];
```

The tea seller has two replies. Speak to the seated man at the tea shop, dismiss the first caption, then speak again. The machan Storyline uses a different input. Rest on a platform before 500 metres, then cross 515 metres to hear its river line. [Tea seller](../src/content/storylines/kettle.story.ts) · [Machan](../src/content/storylines/machan.story.ts)

![The seated tea seller answers the second examination at the shop.](captures/storylines/tea-seller.webp)

## Rules and delivery

`on(input, target, conditions?, outputs?)` takes the first rule in the active state whose Fact is present and whose conditions all pass. It records the target and resets its entry clocks, then applies rule outputs followed by target entry outputs. A self-transition re-enters the state.

| Condition | Value |
| --- | --- |
| `['age', '>=', 330]` | At least 330 Ticks since entering the active state (11 seconds). |
| `['walkedHere', '>', 240]` | More than eight seconds of moving Ticks since entry. |
| `['along', '>=', 515]` | The greatest observed distance along the trail has reached 515 metres. |
| `['reading', '<', 1]` | No caption is open at this observation. |
| `['seen', 'acquired.note']` | The Model has received this Fact on this or an earlier pass. |

Numerical guards support `<`, `>=` and `>`. Write multiple rules for alternatives. A rule can report a shared occurrence with `{ fact: 'quest.ready' }`, publish a typed game Fact with `{ publish: { kind: 'guardGone' } }`, or supply both a shared name and its typed payload. A `command` output goes through the ordinary game update on the next Tick. [Authoring types](../src/sim/storyline/format.ts)

| Line delivery | Result |
| --- | --- |
| `queue` (default) | Queue a stable line ID once. Ambient lines wait for reading and danger to clear. |
| `front` | Put a one-shot urgent line ahead of other pending lines. |
| `caption` | Supply the text of the accepted examination. The ordinary HUD consumes its `examined` Fact. |
| `interrupt` | Show the shrine recovery line immediately for eight seconds. |
| `finale` | Clear the ambient queue and show a timed finale line. |

Reading time is the greater of six seconds and three seconds plus 0.33 seconds per word. Queue deadlines round up to a Tick and leave a 3.5-second gap. The HUD receives the original seconds in its `tell` Fact.

## Ordering and checkpoints

Storylines run in ascending `order`, with ties sorted by ID. Every input starts a fresh pass. A rule's published Facts become visible to all later Storylines during that pass. The compiler rejects duplicate IDs and writers, missing targets and references without an earlier producer. An observation runs the clock pass, which is where timed prose is delivered. Several Commands can share one Tick. For example, sitting emits `sit` and `examined` in order. The next observation emits the first finale line. [Compiler](../src/sim/storyline/interpreter.ts) · [Game adapter and inputs](../src/sim/story.ts)

Rule names, conditions, output payloads and line durations are resolved before play. Dispatch scans precompiled edges and reuses a presence buffer. The Model holds serializable cursors, entry clocks, history, pending Commands and a bounded ring of line IDs. JSON checkpoints replay against the same compiled content. The World owns NPC placement, proximity and the watcher's patrol.

## Replays

Run these after a production build. The tea seller capture drives the game's examine and close Commands. The two bungalow entries exercise the ordinary veranda sequence and direct installation of the ending before the first frame.

```sh
npm run scenario -- world.walk --built --game --seed 42 --param encounter=tea-seller --shot encounter --out /tmp/tea-seller
npm run scenario -- story.village-departure --seed 42 --shot tick-6
npm run scenario -- story.bungalow-ending --built --game --seed 42 --param from=veranda --shot ending
npm run scenario -- story.bungalow-ending --built --game --seed 42 --shot ending
```

Select **Village departure** in the development workbench to replay six Commands against the live Model. The dock projects inventory, equipment and quest state from the resulting Facts. The replay captures each numbered Tick before issuing the next Command. Duplicate acquisition is silent. If both prerequisites predate the offer, the offer and ready Facts arrive on the same Tick in that order. [Departure Storylines](../src/content/storylines/departure.story.ts) · [Workbench replay](../src/sim/departure.ts)
