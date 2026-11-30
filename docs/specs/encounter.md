# Can the Pack bite at a shrine?

Yes. On the first Tick inside a shrine's 7 m lamp radius, a Dhole can land a bite **and** the Pack can leave. Checking only the resulting Pack phase misses the damage. Apalache found this ordering in three abstract Ticks. A seeded TypeScript replay crossed the boundary from 7.001 m to 6.999 m on the contact Tick. Health went from 1 to 0.864343007370131 and the phase went from `attack` to `leaving`. The replay uses the game’s shrine predicate, Pack countdown and lunge logic. It dispatches the normal 30 Hz `observe` Command, feeds emitted Facts back to the wildlife World, and snapshots the Model just before contact. [Skipped reproducer](../../tests/encounter-overlap.test.ts) · [Pack attack ordering](../../src/sim/danger.ts)

The [Quint spec](encounter.qnt) models main at [8d72b50c0a76c45d24df69beaaab74aed78857ce](https://github.com/saiashirwad/temple/tree/8d72b50c0a76c45d24df69beaaab74aed78857ce), including the Model/World split. To rerun the regression, temporarily change `test.skip` to `test` and run `npx tsx --test tests/encounter-overlap.test.ts`. The control walk finds the first bite. The replay changes only the last position. The final health assertion fails on that revision.

## Where the Model draws the boundary

| Part | What a Tick represents |
| --- | --- |
| Route | Six adjacent places stand for the middle shrine, forest, glade, last shrine, forest and bungalow. The walker can stay, advance or retreat. Reaching the bungalow includes arrival at its steps. The experiment starts on the encounter stretch. Before the first shrine the game deliberately wakes the walker at trail distance 8. That fallback and off-trail navigation are outside this slice. [Journey](../../src/sim/journey.ts) |
| Pack | All five phases. World observations summarize getting close, being noticed, hiding, holding the Pack off and making bite contact. A deadline stands for the spawn countdown, a phase timeout or the departing Pack crossing 70 m. A safe observation ends an attack after resolving contact. Hiding after detection offers no such exit. [Danger](../../src/sim/danger.ts) |
| Herd and torch | Five alarm bands preserve calm, rumble, trumpet and charge thresholds. Warnings latch during a charge. A charge can be mock, hit, stop or clear out of range. At the glade, a lit beam can raise alarm. Noise and scent can also raise it in the dark. The torch Command can keep or change the light. The spec samples its settled on/off value, which the creatures perceive after brightness crosses 0.3. Easing, unease flicker on the rendered lamp, wind direction and the torch’s effect on time to stand down the Pack are abstracted. [Danger](../../src/sim/danger.ts) · [Tuning](../../src/content/tuning.ts) · [Unease](../../src/sim/unease.ts) |
| Health and waking | Health uses tenths. One bite is rounded to one tenth, a trample costs five, and going down resets health to seven and clears both encounters. A fall is observable for one state. The Model records the fall location in `wakeAlong`. When `wakeAt` expires, `observeJourney` emits a `wake` Fact and continues using the pre-wake World observation. The World then applies the shrine move. The spec compresses the wait and preserves that order. A quiet healing Tick represents elapsed time since injury. Counts of bites, healing times and the 1.4 s blackout are outside the abstraction. [Danger](../../src/sim/danger.ts) · [Journey](../../src/sim/journey.ts) · [World wake position](../../src/world/journey.ts) |
| Storyline | Reading and dismissing the note is one interaction. The chair takes a second interaction and starts the finale clock. Four deadlines advance the line index and a later deadline sets `ended`, meaning the Journey end card. The examine Command reads the interest offered by the preceding observation. Examining the chair starts the finale and emits a `sit` Fact. The `end` Fact sets the Model flag. [Commands and Facts](../../src/sim/model.ts) · [Story clock](../../src/sim/story.ts) · [Finale lines](../../src/content/narrative.ts) |

One Quint step can summarize many 30 Hz Ticks or a single boundary crossing. Input Commands precede the next observe Command. The Storyline clock advances before danger, and Facts are consumed after the transition. Pack and Herd observations are independent, so an existing hunt can continue into the glade and both creatures can hit on one Tick. The Model preserves Pack-first damage and the observable reset on a lethal hit. It omits individual Dhole positions, exact range boundaries, debug Commands, machans, and paused or orbit-mode clocks. A counterexample involving contact needs a World replay before treating it as a game defect.

## Properties and results

| Property | Result |
| --- | --- |
| `noBiteInSafety` | **Violated.** In one shortest trace, the walker leaves the middle shrine for forest place 1. The Pack comes, attacks there, then lands a bite as the walker returns to the shrine at place 0. The abstract health sequence is 10, 10, 10, 9. The TypeScript replay crosses the same shrine boundary. |
| `finaleSafe`, `endAfterLines` | No attack observed at the chair interaction and no end card before line four. The note and chair lie inside the bungalow’s 30 m safe radius. The ordinary walking Tick checks safety before the player can examine the offered chair. |
| `chargeWasWarned`, `fallResetsDanger`, `wakeAtShrine` | Every active charge had reached the trumpet warning. A fall restored health and cleared the Pack, charge, warnings and alarm. Each observed wake landed at a shrine. |
| `canReachBungalow` | From every checked state short of the bungalow, the legal choice “move forward with no contact” strictly reduced a nonnegative distance. A pending wake counts as distance six. Repeating the choice gives a route even after a fall. This establishes an available route under favorable World observations. Terrain, collision and a guaranteed win against every encounter are outside that claim. |
| `downLeadsToWake`, `safePackLeaves`, `finaleCompletes` | TLC exhausted three focused continuations. A fall at any of six places wakes (15 distinct states), each of five Pack phases settles at a stationary safe walker (5), and a seated walker reaches the end card (6). These checks assume the clock keeps running and due observations are delivered, including the retreat distance threshold. |

Apalache checked the six passing safety predicates together through 12 Ticks from the ordinary initial state. Seeded simulation also found no violation of those predicates in 1,000 traces of up to 80 Ticks. The three temporal checks use separate starting conditions so that each obligation is exercised. Without clock fairness, TLC can stutter forever in `leaving`. That trace describes a stopped clock. It supplies no evidence of a Pack stuck in a running game.

## Reproduce

Run from the repository root with npm and Java available. Quint and the checker backends are fetched on first use. Running verification from a temporary directory keeps Apalache’s output there. Run the verify commands sequentially because they share a local server port.

```sh
spec="$PWD/docs/specs/encounter.qnt"
cd "$(mktemp -d)"
quint() { npx --yes @informalsystems/quint@0.35.0 "$@"; }
quint typecheck "$spec"
quint run "$spec" --seed 42 --max-samples 1000 --max-steps 80 --invariant safety --verbosity 1
quint verify "$spec" --max-steps 12 --invariant safety
quint verify "$spec" --backend tlc --init fallInit --step settledTick --temporal downLeadsToWake
quint verify "$spec" --backend tlc --init safeInit --step settledTick --temporal safePackLeaves
quint verify "$spec" --backend tlc --init chairInit --step settledTick --temporal finaleCompletes
```

Both commands below should exit with a violation on the modelled revision. The verifier prints the short trace.

```sh
quint run "$spec" --seed 42 --max-samples 1000 --max-steps 80 --invariant noBiteInSafety --verbosity 1
quint verify "$spec" --max-steps 4 --invariant noBiteInSafety
```

## Keep it in sync?

Keep the shrine-entry replay alongside the Model’s Command-log tests. Keep the small set of ordering properties when changing encounter transitions. A safe-zone assertion on the *next phase* would have passed here. Asserting on both damage and phase exposed a bug with a two-position regression test. Revisit the spec when Command ordering, recovery or the finale contract changes. Maintaining a second implementation of steering, timers and sensing would cost more and still need a World replay to validate contact. [Model/World decision](../adr/0001-model-world-split.md)
