# Split game state into a Model and a World

Game state is two layers. The Model is a small serializable record with one `update(model, command)` entry point that returns Facts. It is made of parts (story, encounter, player, quest) whose transitions run in a fixed order and pass Facts to each other, as `src/sim/departure.ts` does. The World is typed arrays and GPU tables that data-oriented systems mutate in place. We chose this over a pure Elm app (it allocates a new view tree per frame) and over FRP signals in the sim (updates fire in unpredictable order), so each layer gets the technique that fits it.

## Rules

- The Model never holds per-instance arrays. The World never decides story or behaviour.
- The Model advances on one fixed Tick (about 30 Hz). Input, timers and World observations such as cover, shrine or ground contact become Commands queued during the frame and drained at the start of the Tick. World systems interpolate between Ticks.
- `update` may mutate the Model in place. Determinism comes from having no hidden inputs: no wall clock, no `Math.random`, no reads of World buffers. Every random stream lives in the Model and is seeded by default. A snapshot is a JSON copy taken at checkpoints.
- Every frame, each World system derives what it shows from the current Model. One-shot effects (sounds, story lines, spawns) fire only from Facts.
- Checkpoints assert invariants between the Model and the World. Replaying the same Command log twice must produce identical Model traces.
- Signals, or Svelte runes, appear only in view code (HUD, workbench) that derives from the Model.

## Considered options

- A general ECS library: see ADR 0003.
- One flat statechart for the whole game: it grows with every storyline. ADR 0002 keeps storylines out of the core.
- Immutable Model with structural sharing: workable at this size, but it adds allocation and buys nothing determinism needs.

## Open

- Whether the parts become independent actors exchanging messages, and what to call them. The word "actor" already names the rendered bodies in `src/render/actors/`.
