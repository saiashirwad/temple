# Map

- **Start:** the Vite dev server, then `/map.html` ([docs/map.md](../../../../docs/map.md)). Its 2D canvas draws in any browser, an Amp orb's included, so the map itself needs no GPU.
- **Do:** drag a viewpoint or a building to a new place, or type its x and z, then **Save**. In the game, open **Jump here in game**, or `/?seed=42&preset=<key>`.
- **End state:** `git diff src/content` shows only that viewpoint's two numbers, or an entry in `placement-moves.json`; the map, reloaded, draws it there with the old place as a dashed outline. The game, entered the same way, stands at the new place or shows the building there.
- **Check:** `npx tsx tools/record/map-jump.ts DIR '/?seed=42&preset=church' 'select=viewpoint:church'` on a GPU machine opens the game and the map in one browser. The game's position in its output equals the map's **You** line, so the link from the game to the map works too. Compare `DIR/game.png` before and after a move at the same camera.
- **Undo a try:** `git checkout src/content/viewpoints.ts src/content/placement-moves.json`.
