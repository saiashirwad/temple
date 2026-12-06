# The map edits content files; it is not a second place for state

The top-down map (`map.html`, [docs/map.md](../map.md)) lets a person drag a viewpoint or a building and save it. A move is never held in the renderer or applied to the running game. It is a typed edit that rewrites the file the value is authored in: the numbers of a literal in `src/content/viewpoints.ts`, or an entry in `src/content/placement-moves.json` that the layout applies after its rules run. The game, the harness and the workbench then read the new place the way they read every other authored value. Things placed by a rule or a generator stay read only until the rule gets an authored override of its own.

The map is itself a Model: plain state, a pure `update` from Commands, and a view that draws. Its features are read from the same exports the game builds from, so it cannot drift. New control surfaces are layers, Commands and edit kinds on this base, not new pages.
