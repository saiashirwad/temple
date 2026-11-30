"""Assemble separately streamed branch, scaffold and scan modules for one mature banyan."""
import json
from math import cos, sin, tau
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils import Matrix

from render import aim, stage


def module(path, origin):
    previous = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    imported = set(bpy.context.scene.objects) - previous
    parts = []
    for obj in imported:
        if obj.type != "MESH":
            continue
        world = obj.matrix_world.copy()
        obj.parent = None
        obj.data.transform(Matrix.Translation(-np.array(origin)) @ world)
        obj.matrix_world = Matrix.Identity(4)
        parts.append(obj)
        for collection in list(obj.users_collection):
            collection.objects.unlink(obj)
    for obj in imported - set(parts):
        bpy.data.objects.remove(obj, do_unlink=True)
    return parts


def place(parts, location, scale, angle):
    for part in parts:
        obj = part.copy()
        obj.location, obj.scale = location, scale
        obj.rotation_euler.z = angle
        bpy.context.collection.objects.link(obj)


def thin_leaves(mat):
    tree = mat.node_tree
    shader = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    target = shader.outputs[0].links[0].to_socket
    transmission = tree.nodes.new("ShaderNodeBsdfTranslucent")
    tree.links.new(shader.inputs["Base Color"].links[0].from_socket, transmission.inputs["Color"])
    if shader.inputs["Normal"].is_linked:
        tree.links.new(shader.inputs["Normal"].links[0].from_socket, transmission.inputs["Normal"])
    mix = tree.nodes.new("ShaderNodeMixShader")
    mix.inputs[0].default_value = .22
    tree.links.new(shader.outputs[0], mix.inputs[1])
    tree.links.new(transmission.outputs[0], mix.inputs[2])
    # Keep the transmitted component inside the scanned leaf cutout.
    coverage = shader.inputs["Alpha"]
    if coverage.is_linked:
        alpha = coverage.links[0].from_socket
        tree.links.remove(coverage.links[0])
        coverage.default_value = 1
        mask = tree.nodes.new("ShaderNodeMixShader")
        tree.links.new(alpha, mask.inputs[0])
        tree.links.new(tree.nodes.new("ShaderNodeBsdfTransparent").outputs[0], mask.inputs[1])
        tree.links.new(mix.outputs[0], mask.inputs[2])
        tree.links.new(mask.outputs[0], target)
    else:
        tree.links.new(mix.outputs[0], target)


def assemble(tiers, tier, seed=42):
    path = tiers / tier
    scaffold = module(path / "scaffold.glb", (1.4, .45, -19.86))
    scan = module(path / "base.glb", (.02, -.10, -.57))
    crown = module(path / "crown.glb", (0, 0, .6))
    for part in crown:
        for mat in part.data.materials:
            if "leaves" in mat.name:
                thin_leaves(mat)
    # A fig spreads through its grounded prop roots. Three supports bear one crown.
    place(scaffold, (0, 0, -.30), (1.32, 1.12, .71), -.18)
    place(scaffold, (-6.5, 1.7, -.18), (.64, .56, .52), 2.5)
    place(scaffold, (6.2, 2.0, -.20), (.68, .71, .52), .96)
    place(scan, (-.40, -.86, -.55), (3.3, 3.3, 4.1), .22)
    rng = np.random.default_rng(seed)
    for i in range(9):
        angle = tau * i / 9 + rng.uniform(-.13, .13)
        radius = rng.uniform(.76, 1)
        socket = (8.2 * radius * cos(angle), 5.6 * radius * sin(angle), rng.uniform(6.2, 8.3))
        place(crown, socket, (rng.uniform(1.35, 1.72), rng.uniform(1.23, 1.57), rng.uniform(.91, 1.20)),
              angle + rng.uniform(-.55, .55))
    place(crown, (0, 0, 9.1), (1.86, 1.71, 1.18), .93)
    records = json.loads((path / "inventory.json").read_text())
    return {"tier": tier, "loaded_files": [f"{tier}/{part}.glb" for part in records],
            "loaded_bytes": sum(part["bytes"] for part in records.values()),
            "unique_triangles": sum(part["triangles"] for part in records.values()),
            "visible_instance_triangles": sum(records[part]["triangles"] * n for part, n in
                                              [("crown", 10), ("scaffold", 3), ("base", 1)]),
            "resources": records}


def light_stage(scene, camera, sun, torch, sky, distance, night, angle=0, height=3.6):
    camera.location = (distance * sin(angle), -distance * cos(angle), 1.65)
    target = (0, 0, height)
    aim(camera, target)
    torch.location = np.array(camera.location) + np.array([.23, .16, -.20])
    aim(torch, target)
    sun.energy = .26 if night else 3.3
    sun.color = (.36, .49, .82) if night else (1, .95, .84)
    sky.inputs["Color"].default_value = (.038, .063, .12, 1) if night else (.49, .67, .88, 1)
    sky.inputs["Strength"].default_value = .28 if night else .64
    torch.data.energy = 1500 if night else 0


def render(cache, out, tier, distances):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    record = assemble(cache / "tiers", tier)
    setup = stage()
    scene = setup[0]
    scene.cycles.samples = 24
    out.mkdir(parents=True, exist_ok=True)
    (out / f"{tier}.json").write_text(json.dumps(record, indent=2))
    for distance in distances:
        for night in (False, True):
            light_stage(*setup, distance, night, height=3.6 if distance == 8 else 5.4)
            scene.render.filepath = str(out / f"{tier}-{distance}-{'night' if night else 'day'}.png")
            bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    cache, out, tier, *distances = sys.argv[1:]
    render(Path(cache).resolve(), Path(out).resolve(), tier, list(map(int, distances)))
