# The map selects by stable ID, and edits content files; it is not a second place for state

The top-down map (`map.html`, [docs/map.md](../map.md)) is static by default: it exists so a person can point at things. Every thing on it has a stable ID derived from what it is (`viewpoint:church`, `building:house:12`, `npc:tea_m01:0`), resolvable from the code with `npm run map:id`, so a person can copy IDs into a message and an agent finds exactly what they mean.

Moving is behind an Edit mode. A move is never held in the renderer or applied to the running game. It is a typed edit that rewrites the file the value is authored in: the numbers of a literal in `src/content/viewpoints.ts`, or an entry in `src/content/placement-moves.json` that the layout applies after its rules run. The game, the harness and the workbench then read the new place the way they read every other authored value. Things placed by a rule or a generator stay read only until the rule gets an authored override of its own.

The map is itself a Model: plain state, a pure `update` from Commands, and a view that draws. Its features are read from the same exports the game builds from, so it cannot drift. New control surfaces are layers, tools (Commands) and edit kinds on this base, not new pages.
