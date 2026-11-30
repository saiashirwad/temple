"""Compare crown detail from above the actual World terrain, roofs and lamp positions."""
import json
from math import atan2, cos, hypot, sin, tan
from pathlib import Path
import sys

import bpy
from mathutils import Vector
from landmark import assemble, light_stage
from render import aim, build, material, stage
from stream import billboard


def group(name, make):
    before = set(bpy.context.scene.objects)
    make()
    collection = bpy.data.collections.new(name)
    for obj in set(bpy.context.scene.objects) - before:
        for parent in list(obj.users_collection):
            parent.objects.unlink(obj)
        collection.objects.link(obj)
    return collection


def instance(collection, at, size, yaw):
    obj = bpy.data.objects.new(collection.name, None)
    obj.instance_type = "COLLECTION"
    obj.instance_collection = collection
    obj.location = at
    obj.scale = (size,) * 3
    obj.rotation_euler.z = yaw
    bpy.context.collection.objects.link(obj)


def render(cache, out, method, night):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    world = json.loads((cache / "overlook.json").read_text())
    setup = stage()
    scene, camera, sun, torch, sky = setup
    bpy.data.objects["Plane"].hide_render = True
    light_stage(*setup, 50, night)
    torch.data.energy = 0
    # Keep the town viewpoint's horizontal coordinates and yaw. Rise above the crowns.
    pose = world["camera"]
    eye = Vector(pose["position"]) + Vector((0, 0, 17))
    forward = Vector((-sin(pose["yaw"]), cos(pose["yaw"]), 0))
    camera.location = eye
    aim(camera, eye + 100 * forward - Vector((0, 0, 16)))
    camera.data.sensor_fit = "VERTICAL"
    camera.data.lens = camera.data.sensor_height / (2 * tan(.95 / 2))
    camera.data.clip_end = 550
    bpy.ops.import_scene.gltf(filepath=str(cache / "town.glb"))
    offsets = world["offsets"]
    n = len(offsets)
    vertices = [(x, y, world["ground"][j][i]-.015) for j, y in enumerate(offsets) for i, x in enumerate(offsets)]
    faces = [(a, a+1, a+n+1, a+n) for j in range(n-1) for i in range(n-1) for a in [j*n+i]]
    mesh = bpy.data.meshes.new("World terrain")
    mesh.from_pydata(vertices, [], faces)
    ground = bpy.data.objects.new(mesh.name, mesh)
    bpy.context.collection.objects.link(ground)
    mesh.materials.append(material("Laterite and grass", (.068, .080, .039)))
    if night:
        for entry in world["lamps"]:
            data = bpy.data.lights.new("Town lamp", "POINT")
            data.energy = 115
            data.color = entry["color"]
            obj = bpy.data.objects.new("Lamp", data)
            obj.location = entry["at"]
            bpy.context.collection.objects.link(obj)
    groups, counts = {}, {}
    tiers = cache / "tiers"
    for p in world["foliage"]:
        x, y, z = p["at"]
        delta = Vector((x, y, z)) - eye
        depth = delta.dot(forward)
        side = delta.x * forward.y - delta.y * forward.x
        if depth < 5 or depth > 290 or abs(side) > depth*.95+14:
            continue
        distance = hypot(delta.x, delta.y)
        tier = "near" if distance < 16 else "mid" if distance < 40 else "far"
        key = "coconut" if p["palm"] else ("current" if method == "current" else tier)
        counts[key] = counts.get(key, 0)+1
        if key == "far":
            angle = atan2(-delta.x, delta.y)
            size = p["scale"] * .65
            pitch = atan2(eye.z-z-8*size, distance)
            obj, _ = billboard(tiers/"far", angle, night, pitch, p["yaw"])
            obj.location = (x, y, z)
            obj.scale = (size,) * 3
            if pitch > .218:
                counts["elevated_atlas"] = counts.get("elevated_atlas", 0)+1
        else:
            if key not in groups:
                def make():
                    if key in ("near", "mid"):
                        assemble(tiers, key)
                    else:
                        build(cache, "current", "coconut" if key == "coconut" else "mango", 42)
                groups[key] = group(key, make)
            size = p["scale"] * (.65 if key in ("near", "mid") else 1)
            instance(groups[key], p["at"], size, p["yaw"])
    scene.view_settings.exposure = 1.8 if night else 0
    scene.render.resolution_x, scene.render.resolution_y = 1152, 720
    scene.cycles.transparent_max_bounces = 128
    scene.cycles.samples = 12
    stem = f"overlook-{method}-{'night' if night else 'day'}"
    scene.render.filepath = str(out / f"{stem}.png")
    bpy.ops.render.render(write_still=True)
    (out / f"{stem}.json").write_text(json.dumps(dict(eye=list(eye), yaw=pose["yaw"],
        downward_pitch_rad=atan2(16,100), vertical_fov_rad=.95, assignments=counts), indent=2))


if __name__ == "__main__":
    cache, out, method, light = sys.argv[1:]
    render(Path(cache).resolve(), Path(out).resolve(), method, light == "night")
