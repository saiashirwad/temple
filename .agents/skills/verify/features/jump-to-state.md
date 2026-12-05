# Jump to a state

- **Start:** `npm run record -- --list` prints every viewpoint and encounter. Use its key, id or shot name.
- **Do:** `npm run record -- --start forest-trail --advance 3 --out DIR`, on the dev server and with `--built`.
- **End state:** `DIR/shots/start.png` and `end.png` show a settled picture (torch lit, exposure adapted), `samples.json` has `state.at` equal to the viewpoint's x, z, and `problems` is empty. Re-running gives the same `at` and the same trace.
- **Failure looks like:** a white or black picture, `Unknown state`, or a different trace on a second run.
