"""Walking-height inspection in indirect rainforest light, with a scanned forest floor."""
import json
from pathlib import Path
import subprocess
import sys

import bpy
from mathutils import Vector
from assets import fetch
from landmark import assemble, light_stage
from render import aim, stage


def context_maps(cache):
    floor = json.loads(subprocess.check_output(["curl", "-fsSL", "https://api.polyhaven.com/files/forest_floor"]))
    for key in ["Diffuse", "nor_gl", "Rough", "Displacement"]:
        item = floor[key]["2k"]["jpg"]
        fetch(item["url"], cache / f"floor-{key}.jpg", item["md5"], "md5")
    environment = json.loads(subprocess.check_output(["curl", "-fsSL", "https://api.polyhaven.com/files/rainforest_trail"]))
    item = environment["hdri"]["2k"]["hdr"]
    fetch(item["url"], cache / "rainforest.hdr", item["md5"], "md5")


def soil(cache):
    ground = bpy.data.objects["Plane"]
    tree = ground.data.materials[0].node_tree
    shader = tree.nodes.get("Principled BSDF")
    coords = tree.nodes.new("ShaderNodeTexCoord")
    scale = tree.nodes.new("ShaderNodeVectorMath")
    scale.operation = "SCALE"
    scale.inputs["Scale"].default_value = .49
    tree.links.new(coords.outputs["Object"], scale.inputs[0])
    for key, socket in [("Diffuse", "Base Color"), ("nor_gl", "Normal"), ("Rough", "Roughness")]:
        tex = tree.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(str(cache / f"floor-{key}.jpg"))
        tree.links.new(scale.outputs[0], tex.inputs[0])
        if key != "Diffuse":
            tex.image.colorspace_settings.name = "Non-Color"
        color = tex.outputs[0]
        if key == "nor_gl":
            normal = tree.nodes.new("ShaderNodeNormalMap")
            tree.links.new(color, normal.inputs["Color"])
            color = normal.outputs[0]
        tree.links.new(color, shader.inputs[socket])
    # End the rendered ground within the photographed understory around the camera.
    ground.scale = (.105, .105, 1)
    bpy.context.view_layer.objects.active = ground
    bpy.ops.object.select_all(action="DESELECT")
    ground.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    subdivisions = ground.modifiers.new("Soil relief", "SUBSURF")
    subdivisions.subdivision_type = "SIMPLE"
    subdivisions.levels = subdivisions.render_levels = 7
    height = bpy.data.textures.new("Forest floor height", type="IMAGE")
    height.image = bpy.data.images.load(str(cache / "floor-Displacement.jpg"))
    displacement = ground.modifiers.new("Litter depth", "DISPLACE")
    displacement.texture = height
    displacement.texture_coords = "LOCAL"
    displacement.strength = .045


def inspect(cache, out):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    assemble(cache / "tiers", "near")
    setup = stage()
    scene, camera, sun, torch, sky = setup
    soil(cache)
    tree = scene.world.node_tree
    env = tree.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(str(cache / "rainforest.hdr"))
    tree.links.new(env.outputs[0], sky.inputs["Color"])
    scene.render.resolution_x = 1400
    scene.render.resolution_y = 900
    scene.cycles.samples = 48
    scene.render.use_persistent_data = True
    out.mkdir(exist_ok=True, parents=True)
    for night in [False, True]:
        light_stage(*setup, 8, night)
        camera.location = (2.35, -8.0, 1.65)
        aim(camera, (-.3, 0, 2.65))
        camera.data.lens = 30
        torch.location = camera.location + Vector((.21, .13, -.16))
        aim(torch, (-.65, -.4, 2.35))
        # One source of daylight through the canopy, with the HDRI supplying sky fill.
        sun.energy = .12 if night else 1.15
        sky.inputs["Strength"].default_value = .014 if night else .90
        scene.render.filepath = str(out / ("habitat-night.png" if night else "habitat-day.png"))
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    cache, out = map(lambda x: Path(x).resolve(), sys.argv[1:])
    context_maps(cache)
    inspect(cache, out)
