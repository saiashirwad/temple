# Map

- **Start:** the Vite dev server, then `/map.html` ([docs/map.md](../../../../docs/map.md)). Its 2D canvas draws in any browser, an Amp orb's included, so the map itself needs no GPU.
- **Select:** click a thing, shift-click for more, shift-drag a box. The right panel lists IDs; **Copy IDs** copies them. `npm run map:id -- <id>` resolves an ID from the code and exits 1 on an unknown one. `?select=<id>` (repeatable) opens the map with those selected.
- **Edit:** turn on **Edit mode**, drag a viewpoint or a building or type its x and z, then **Save**. Open **Jump here in game**, or `/?seed=42&preset=<key>`, to see it.
- **End state:** `git diff src/content` shows only that viewpoint's two numbers, or an entry in `placement-moves.json`; the map, reloaded, draws it there with the old place as a dashed outline. The game, entered the same way, stands at the new place or shows the building there.
- **Check:** `npx tsx tools/record/map-jump.ts DIR '/?seed=42&preset=church' 'select=viewpoint:church'` on a GPU machine opens the game and the map in one browser. The game's position in its output equals the map's **You** line. Compare `DIR/game.png` before and after a move at the same camera.
- **Undo a try:** `git checkout src/content/viewpoints.ts src/content/placement-moves.json`.
