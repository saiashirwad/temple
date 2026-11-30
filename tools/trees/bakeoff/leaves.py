"""Focus a fixed 46 mm lens on a real outer shoot in each canopy."""
import sys
from pathlib import Path
import bpy
import numpy as np
from render import aim, build, stage
from landmark import light_stage, module, place, thin_leaves


def closeup(cache, out, method):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if method == "landmark":
        parts = module(cache / "tiers/near/crown.glb", (0, 0, .6))
        for part in parts:
            for mat in part.data.materials:
                if "leaves" in mat.name:
                    thin_leaves(mat)
        place(parts, (0, 0, 0), (1.5, 1.4, 1.12), 0)
    else:
        build(cache, method, "banyan", 42)
    bpy.context.view_layer.update()

    candidates = []
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH":
            continue
        leafy = any(mat and mat.use_nodes and any(n.type == "BSDF_PRINCIPLED" and
                    (n.inputs["Alpha"].is_linked or "leaves" in mat.name.lower() or "leaf" in mat.name.lower())
                    for n in mat.node_tree.nodes) for mat in obj.data.materials)
        if leafy:
            raw = np.empty(len(obj.data.vertices) * 3, dtype="f")
            obj.data.vertices.foreach_get("co", raw)
            matrix = np.array(obj.matrix_world)
            candidates.append(raw.reshape(-1, 3) @ matrix[:3, :3].T + matrix[:3, 3])
    points = np.concatenate(candidates)
    # Select the exposed tip nearest the middle of the front face.
    center = np.median(points, axis=0)
    ring = points[(abs(points[:, 0]-center[0]) < .36*np.ptp(points[:, 0])) &
                  (abs(points[:, 2]-center[2]) < .22*np.ptp(points[:, 2]))]
    axis = np.array([.15, -.9, .41])
    target = ring[(ring @ axis).argmax()]
    setup = stage()
    scene, camera, sun, _, _ = setup
    light_stage(*setup, 8, False)
    camera.data.lens = 46
    camera.location = target + axis * 1.03
    aim(camera, target)
    camera.data.dof.use_dof = True
    camera.data.dof.focus_distance = np.linalg.norm(np.array(camera.location) - target)
    camera.data.dof.aperture_fstop = 6.3
    sun.energy = 2
    scene.render.resolution_x, scene.render.resolution_y = 840, 600
    scene.cycles.samples = 24
    scene.render.filepath = str(out / f"leaf-{method}.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    cache, out, method = sys.argv[1:]
    closeup(Path(cache).resolve(), Path(out).resolve(), method)
