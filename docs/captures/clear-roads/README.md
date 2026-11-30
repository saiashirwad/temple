# Town road planting

The dark poles at the shops were aerial roots of the banyan. Its stone platform stood beside the road, but several roots descended from its outer limbs into the carriageway. Moving the tree onto the verge west of the temple and turning its crown clears the asphalt while retaining the platform and rooted pillars.

The shop camera reconstructs the owner's screenshot. Each pair uses the same walking-height camera, game seed 42 and a production World bake. The vegetation seed in the shipped pack is 5. The regression test also bakes vegetation seeds 42 and 77.

| View | Before | After |
| --- | --- | --- |
| Shops, looking west | ![Pillars in the carriageway](before/shops/camera.png) | ![Clear carriageway beside the shutters](after/shops/camera.png) |
| West approach | ![West approach before](before/west/camera.png) | ![West approach after](after/west/camera.png) |
| East approach | ![East approach before](before/east/camera.png) | ![East approach after](after/east/camera.png) |
| Bus shelter | ![Road beside the bus shelter before](before/bus/camera.png) | ![Road beside the bus shelter after](after/bus/camera.png) |
| Forest trail | ![Trail understory before](before/forest/forest-trail.png) | ![Trail understory after](after/forest/forest-trail.png) |

Each frame has an adjacent `result.json` containing its launch URL, first camera pose and checkpoint state. To reproduce the shop view after building, run:

```sh
npm run scenario -- world.walk --built --seed 42 --param at=-1,30.8,1.58,-0.045 --shot camera --out /tmp/temple-shops
```
