"""Hold the elevated camera still and change only the distant representation."""
from math import radians, tan
from pathlib import Path
import sys
import bpy
from landmark import assemble, light_stage
from render import aim, stage
from stream import billboard


def compare(cache, out, representation):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    tiers = cache / "tiers"
    distance, height, pitch = 50, 8, radians(25)
    if representation == "mesh":
        assemble(tiers, "near")
    else:
        # The side-only control emulates a vertical impostor seen from a hill.
        billboard(tiers/"far", 0, False, pitch if representation == "elevated" else 0)
    setup = stage()
    scene, camera, *_ = setup
    light_stage(*setup, distance, False)
    camera.location = (0, -distance, height+distance*tan(pitch))
    aim(camera, (0,0,height))
    camera.data.lens = 62
    scene.render.resolution_x, scene.render.resolution_y = 720, 480
    scene.cycles.samples = 16
    scene.render.filepath = str(out / f"crown-{representation}.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    compare(Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve(), sys.argv[3])
