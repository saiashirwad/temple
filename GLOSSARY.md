# Temple

A night walk through a Kerala town and forest, built as a testbed for an agent-friendly game harness.

## Game state

**Model**:
The small, discrete, serializable state that decides what happens next: quest stage, story beat, encounter phase, pack mood, torch on or off, inventory, and where every behaving thing is, the player included, as plain number columns. It never holds per-instance data for static things such as trees.
_Avoid_: game state, store

**World**:
The large, continuous state that shows what is happening: static instances, instance transforms, the previous-Tick copies the renderer interpolates from, collision shapes. It never decides story, behaviour or where a behaving thing is.
_Avoid_: scene state, entities

**Command**:
An input to the Model, from the player, a timer, or a World observation.
_Avoid_: message, action, event

**Fact**:
Something the Model reports happened during a transition, for the World, HUD and sound to consume.
_Avoid_: event, effect, hook

**Tick**:
One fixed step of the Model, at which queued Commands are applied.
_Avoid_: frame, update

## Story

**Storyline**:
An authored sequence of story states and the Facts that move between them, written as data rather than code.
_Avoid_: quest script, story graph, plot

## Creatures

**Dhole**:
The wild dog of the Kerala forest that hunts the player in packs.
_Avoid_: wolf, wild dog

**Pack**:
The group of Dholes that hunts together, with one shared mood.
_Avoid_: wolves

**Herd**:
The cow, sister and calf elephants feeding in the glade.
_Avoid_: elephants (for the group)

## Authoring

**Control surface**:
A small set of high-level knobs over one thing in the game, usable by a person or an agent, that maps to the many low-level values underneath.
_Avoid_: widget, panel, settings

**Hero asset**:
A sculptural object the player looks at closely, such as the Nandi statue or an auto rickshaw, modelled as a mesh rather than built from code primitives.
_Avoid_: prop (for these), model
