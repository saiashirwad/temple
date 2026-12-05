# Town with its residents

- **Start:** `--start tea-shop`, then `--at -29.7,27.8,2.78,0.03,1.62` (a free camera), on the dev server and with `--built`.
- **Do:** script `town` in `--suite`, on a GPU machine.
- **End state:** `drawnPeople` is the same non-zero number before and after the free-camera jump, `townsfolk` in `samples.json` `state` lists their feet, and `DIR/clip.mp4` shows people in the street. The harness waits for the residents before it judges anything.
- **Failure looks like:** `No townsfolk are drawn`, or a count that changes after the jump.
