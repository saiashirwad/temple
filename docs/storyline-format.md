# Authoring a Storyline

**Recommendation.** Write each Storyline as a TypeScript data file with named states, ordered rules and a small set of output constructors. Compile the files together at setup. A writer can change when the watcher's lantern goes out by editing the finale beat that publishes the game’s `guardGone` Fact. The watcher, HUD and workbench can all observe it on the same Tick.

The proposal is runnable under Node. From the repository root, run `npx tsx --test docs/prototypes/storyline/*.test.ts`. Start with the tea seller for a complete new character in one file. The loader discovers every `*.story.ts` in that directory. For game integration, use the same convention under `src/content/storylines/` and resolve the files at build time. [Tea seller](prototypes/storyline/content/kettle.story.ts) · [Loader and Command adapter](prototypes/storyline/walk.ts)

## Writing a beat

Here are three spellings of the tea seller's final exchange. In each, addressing the seller in the `poured` state opens a caption once. Subsequent attempts meet the terminal `thanked` state.

**TypeScript with helpers** (two entries in the file's `states` array).

```ts
{ name: 'poured', rules: [on('talk.kettle', 'thanked')] },
{ name: 'thanked', enter: [
  line('kettle.reply', '“The other glass is his,” says the tea seller.', 'caption'),
] },
```

**Small text DSL** (proposed grammar).

```text
state poured
  on talk.kettle -> thanked
state thanked
  enter caption kettle.reply “The other glass is his,” says the tea seller.
```

**Statechart JSON** (a named action with parameters).

```json
{
  "poured": { "on": { "talk.kettle": "thanked" } },
  "thanked": {
    "entry": {
      "type": "caption",
      "params": {
        "id": "kettle.reply",
        "text": "“The other glass is his,” says the tea seller."
      }
    }
  }
}
```

The text DSL gives a writer the shortest exchange. Multiline text, source locations and diagnostics would require a parser and editor support. JSON makes a good interchange format for a graphical editor, though even a caption needs an action schema. TypeScript already has diagnostics in this repository and can expand a table of trail distances into identical one-shot rules. Helpers run only at setup and produce ordinary data. All three spellings can use the same compiled representation. Revisit the syntax when the owner's DSL examples arrive, as anticipated in [ADR 0002](adr/0002-storylines-as-data.md).

## What an author controls

| Field | Meaning |
| --- | --- |
| `id`, `initial`, `states` | A globally unique Storyline ID, the name of a silent starting state, and locally unique state names. A state with no rules is terminal. |
| `order` | Producer before reader. Equal values sort by Storyline ID in code-unit order. Filesystem discovery order has no effect. |
| `speaker` | Optional binding to an existing NPC plan by avatar and plan kind. It declares the input Fact `talk.<id>`. The prototype's address input names that speaker. The current game’s `examine` Command operates on `Model.near`. A World integration would resolve proximity and the binding when building interaction targets. A new mesh or route still belongs to the asset or placement system. |
| `on(fact, target, when?, outputs?)` | Take the first rule in the active state whose Fact is present and whose conditions all hold. The target must be in this Storyline. |
| `when` | Compare a Model field with a constant using `<`, `>=` or `>`. `age` counts Ticks since entry, `walkedHere` counts moving Ticks since entry, `along` is the furthest observed distance in metres, and `reading` is 0 or 1. `['seen', fact]` tests whether the Model has ever reported that Fact. Use separate rules for alternatives. |
| `do`, `enter` | Write the target and reset its clocks, then issue rule outputs followed by target entry outputs, both in declaration order. A self-transition re-enters. The explicit first transition out of a silent initial state makes startup effects replayable. |
| Outputs | `{ fact }` reports a Storyline-local or shared occurrence. `{ publish: { kind: 'guardGone' } }` emits the existing game Fact and makes its kind available to later readers. `line(id, text, delivery)` schedules prose. `{ command: { kind: 'torch', on: true } }` queues a typed game Command at the boundary for the next Tick. The ordinary Model update decides its outcome. |

To add a character, give its Storyline a speaker binding and rules over existing Facts. The tea seller binds the seated `tea_m09` plan. Asking about the journey starts the kettle, departing queues the pouring line, and addressing the seller opens the reply. With the file removed, the same Command log still produces the original departure Facts. The example reuses an existing body and placement. Collision, poses and the watcher's walking route belong to the World. [NPC plans](../src/content/npc-plans.ts)

## A Tick through the Model

1. Apply the game's queued Commands in recorded order. The adapter takes the actual `Model`, `Command`, Tick number and upstream `Fact[]` from `update`. An accepted `examined` Fact identifies the spot. A rejected `examine` Command produces no story input. Only `observe` drives the clock pass. Several Commands can share one Tick, and an observation at Tick zero can install the first view without accumulating walk time.
2. For each input Fact, clear scratch presence bits, publish the Fact and scan the active state of each Storyline once. A matching rule publishes its Facts immediately. Every later Storyline sees the same Facts for the rest of that pass. Two readers may both respond. If two Facts enable competing rules in one state, authored rule order breaks the tie. A later input in the same Tick starts a fresh pass.
3. Run one final pass with the clock Fact, then deliver the next eligible queued line. A line Fact contains its stable ID, prose and, for a timed line, its duration in Ticks. A close Command or a change in proximity can produce a closed Fact. The World, HUD and sound consume read-only Facts at the boundary. A timed line carries the game's exact `{ kind: 'tell', text, seconds }` payload alongside its authoring ID. For an interaction caption, the existing `examined.spot` carries the text. Replay supplies the same observations and uses the game's 30 Hz Tick.

For example, taking the note after equipping the torch publishes `take.note`. Inventory enters `held` and reports `acquired.note`. Departure sees both the new Fact and the remembered `equipped.torch` and reports `quest.ready` if the quest was offered. A Fact cannot feed back into its own writer or an earlier Storyline. The compiler rejects those edges, duplicate writers, missing Fact names, duplicate states and broken targets. A repeated Fact in a later pass is fresh even when its history bit is already set.

The compiler resolves names to integers, flattens the rules into one edge array, and records each state's start and end offsets. Each edge holds its precompiled conditions and outputs, including its destination's entry outputs. The Model owns one active state and two entry counters per Storyline, history bits, line queue indices and clocks. Fact presence is temporary. A trace can decode the active state IDs with the compiled labels. For a checkpoint of this prototype, copy both `model` and the adapter's `proximity` record under the same compiled program. Persisted saves across content revisions would need named state IDs and a versioned migration. [Compiler and Tick loop](prototypes/storyline/interpreter.ts)

Compilation, line-duration calculation and buffer sizing happen before the first Tick. The interpreter uses indexed loops, a reused presence array, prebuilt Fact records and a fixed ring with room for every line ID. Each queued ID can be admitted only once, which bounds the ring even under a long busy period. Input names, compiled Command payloads and game Facts are resolved at setup. Normal Tick execution constructs no application objects, arrays or strings. The trace collector and JSON checkpoint copy can allocate at the boundary. The tests exercise buffer reuse and deterministic output. The allocation claim here concerns the interpreter’s own code. Engine-level allocations have not been profiled.

## The current walk in data

| Storyline | Trigger and result |
| --- | --- |
| Town and path | In town, queue the first line after 8 moving seconds and the second after another 30. Entering the trail at a distance of at least 2 m and below 150 m queues the remaining town lines before the path lines. At 150 m they lapse. Every trail beat uses its existing distance and prose. A beat more than 150 m behind the player lapses. A queued line survives later travel. [Walk data](prototypes/storyline/content/walk.story.ts) |
| Encounters and rest | Each populated encounter entry queues once. Standing, hiding and being trampled go to the front. Rest opens the machan caption. Going down schedules the shrine line 3.4 seconds later and it holds the queue for eight seconds plus the normal gap. [Walk data](prototypes/storyline/content/walk.story.ts) |
| Watcher | The first nearby observation in a visited 40-second window selects the next of six captions. Talking again in the window repeats the selected line. After the sixth, the cycle wraps. The third finale line publishes `guardGone` and moves the watcher to the silent `gone` state. The World continues to own the lantern, placement and patrol. [Watcher data](prototypes/storyline/content/watcher.story.ts) |
| Departure rehearsal | Asking offers the quest. Owning the note and equipping the torch make it ready, including when both predate the offer. An early equip or leave reports a denial. Repeated acquisition and departure are silent. Leaving when ready reports `quest.departed`. This remains an independent rehearsal alongside the walk. [Departure data](prototypes/storyline/content/departure.story.ts) |
| Bungalow | Examining the note opens the cook's caption. Examining it again resets the timer. The first clock pass strictly more than 0.6 seconds later with reading closed enables the chair. Sitting once reports `sit`. [Bungalow and finale data](prototypes/storyline/content/bungalow.story.ts) |
| Finale | Sitting clears ambient lines and shows the first finale line. The next three appear 11, 22 and 29 seconds after sitting. At 22 seconds the line precedes the lantern Fact. The end card follows the final line's reading time plus 1.5 seconds. [Bungalow and finale data](prototypes/storyline/content/bungalow.story.ts) |

Queued prose waits during a busy observation or an open caption. Its display time is the greater of six seconds and three seconds plus 0.33 seconds per word, rounded up to a whole Tick. The gap is 3.5 seconds. The prototype imports the manuscript directly so every town, trail, watcher, encounter and finale line has one source. The game advances at 30 Hz and accumulates its story clock in seconds. The proposal uses integer Tick deadlines, so a threshold near a floating-point boundary can shift by one Tick. The adapter reads `Model.furthest`, `reading`, `alertUntil` and encounter state. It accepts the game's `mark`, `down`, `closed` and admitted `examined` Facts and projects the current journey's direct marks (for example, darkness) from the same observation and Model fields. [Manuscript](../src/content/narrative.ts) · [Current narration](../src/sim/story.ts) · [Interaction selection](../src/sim/journey.ts)

## Design precedents

- Elan Ruskin's Valve talk demonstrates how dialogue writers select responses from facts and rules. Here a writer can put a specific rule above a fallback and inspect which one won. The small curated walk needs only authored priority. [Ruskin, GDC 2012](https://www.gdcvault.com/play/1015946/AI-driven-Dynamic-Dialog-through)
- ink gives writers named knots and explicit diverts. Local state names serve the same reading purpose, and the active cursor is cheap to save. Yarn Spinner sends lines and commands through its dialogue runner. Keeping our equivalent outputs distinct lets a line reach the HUD while a Command goes to the Model. [Writing with ink](https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md) · [Yarn Spinner commands](https://docs.yarnspinner.dev/write-yarn-scripts/scripting-fundamentals/commands)
- Harel's statecharts describe concurrency and communication between regions. A cursor per Storyline lets the kettle boil while the player walks without enumerating every pair of states. XState v5 gives transitions and states explicit actions, including entry and exit. The prototype keeps guarded edges and entry outputs. The present walk has no shared exit behavior requiring an exit field. [Harel, 1987](https://www.state-machine.com/doc/Harel87.pdf) · [XState v5 actions](https://stately.ai/docs/xstate/v5/actions)
- Bevy names schedules for entering and exiting a state. Giving entry an explicit instant makes the lantern and end card observable once at their intended transitions. A single ordered pass is sufficient for these Storylines. [Bevy state schedules](https://docs.rs/bevy/latest/bevy/state/state/index.html)

## Testing the integration

The boundary test sends the same `observe`, `examine` and `close` log through the current Model and the prototype. It compares the ordered `sit`, `tell`, `guardGone` and `end` Facts including text and seconds. The prototype derives its own finale from the admitted chair examination. Another test routes an authored torch Command into the real `update`. Departure uses its existing, separate Command union. [Production Model](../src/sim/model.ts) · [Boundary replay](prototypes/storyline/model.test.ts)

For adoption, install the compiled cursors and queue as the story part of `Model`. Replace the current `stepStory` call at its position inside `observeJourney`. Keep the existing end-of-update handling of `guardGone` and `end`, which writes the flags the World reads. The proposal's shadow adapter runs after a complete update for comparison. An integrated version should evaluate busy, reading and encounter marks at their current positions inside that update, since the same observation can both close a caption and raise an alarm. Replay the departure and bungalow workbench scenarios against the same compiled program as ordinary play. Compare their ordered Facts and the actual HUD timing at a few fixed viewpoints before retiring the existing story functions. The standalone tests provide the CPU reference for that integration. [Walk replay tests](prototypes/storyline/walk.test.ts) · [Rule and ordering tests](prototypes/storyline/interpreter.test.ts)
