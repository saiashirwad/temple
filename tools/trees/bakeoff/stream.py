"""Bake eight views of the complete landmark; load only the tier selected by distance."""
import argparse
import json
from math import cos, sin, tau, radians, tan
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
from PIL import Image

from landmark import assemble, light_stage
from render import aim, stage

SIZE = 512
ANGLES = 8
SPAN = 34.
CENTER_Z = 8.


def far_bake(cache, elevated=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    assemble(cache / "tiers", "near")
    setup = stage()
    scene, camera, _, _, _ = setup
    bpy.data.objects["Plane"].hide_render = True
    scene.render.film_transparent = True
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x = scene.render.resolution_y = SIZE
    scene.cycles.samples = 12
    scene.render.use_persistent_data = True
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = SPAN
    folder = cache / "tiers/far"
    folder.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory() as tmp:
        for light in ["day", "night"]:
            atlas = Image.new("RGBA", (SIZE * 4, SIZE * 2))
            for i in range(ANGLES):
                angle = i * tau / ANGLES
                light_stage(*setup, 100, light == "night", angle=angle, height=CENTER_Z)
                camera.location.z = CENTER_Z + (100 * tan(radians(25)) if elevated else 0)
                aim(camera, (0, 0, CENTER_Z))
                scene.render.filepath = str(Path(tmp) / "frame.png")
                bpy.ops.render.render(write_still=True)
                view = Image.open(scene.render.filepath).convert("RGBA")
                atlas.paste(view, (i % 4 * SIZE, i // 4 * SIZE))
            suffix = "-high" if elevated else ""
            atlas.save(folder / f"{light}{suffix}.png", optimize=True)


def billboard(folder, angle, night, pitch=0., yaw=0.):
    index = round((angle-yaw) * ANGLES / tau) % ANGLES
    light = "night" if night else "day"
    suffix = "-high" if pitch > radians(12.5) else ""
    path = folder / f"{light}{suffix}.png"
    axis = (cos(angle), sin(angle))
    mesh = bpy.data.meshes.new("View-facing crown")
    mesh.from_pydata([((side*axis[0]-up*sin(angle)*sin(pitch))*SPAN,
                       (side*axis[1]+up*cos(angle)*sin(pitch))*SPAN, CENTER_Z + up*SPAN*cos(pitch))
                      for side, up in [(-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)]], [], [(0, 1, 2, 3)])
    uv = mesh.uv_layers.new()
    for loop, (u, v) in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]):
        uv.data[loop].uv = ((index % 4 + u) / 4, (1 - index // 4 + v) / 2)
    obj = bpy.data.objects.new("Far banyan", mesh)
    # A prelit camera card should never illuminate a neighbouring crown.
    obj.visible_diffuse = obj.visible_glossy = obj.visible_transmission = False
    obj.visible_shadow = False
    bpy.context.collection.objects.link(obj)
    mat = bpy.data.materials.get(path.name)
    if mat is None:
        mat = bpy.data.materials.new(path.name)
        mat.use_nodes = True
        mat.cycles.emission_sampling = "NONE"
        tree = mat.node_tree
        tex = tree.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(str(path), check_existing=True)
        mix = tree.nodes.new("ShaderNodeMixShader")
        emit = tree.nodes.new("ShaderNodeEmission")
        tree.links.new(tex.outputs["Color"], emit.inputs["Color"])
        tree.links.new(tex.outputs["Alpha"], mix.inputs[0])
        tree.links.new(tree.nodes.new("ShaderNodeBsdfTransparent").outputs[0], mix.inputs[1])
        tree.links.new(emit.outputs[0], mix.inputs[2])
        tree.links.new(mix.outputs[0], tree.nodes.get("Material Output").inputs[0])
    mesh.materials.append(mat)
    return obj, dict(tier="far", loaded_files=[f"far/{path.name}"], loaded_bytes=path.stat().st_size,
                unique_triangles=2, visible_instance_triangles=2, atlas_view=index)


def frame(cache, out, distance, night, angle):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    tier = "near" if distance < 16 else "mid" if distance < 40 else "far"
    tiers = cache / "tiers"
    record = billboard(tiers / tier, angle, night)[1] if tier == "far" else assemble(tiers, tier)
    setup = stage()
    light_stage(*setup, distance, night, angle, 3.6 if distance < 16 else 5.4)
    scene = setup[0]
    scene.cycles.samples = 24
    out.mkdir(exist_ok=True, parents=True)
    stem = f"stream-{distance:g}-{'night' if night else 'day'}"
    scene.render.filepath = str(out / f"{stem}.png")
    bpy.ops.render.render(write_still=True)
    record.update(distance_m=distance, azimuth_rad=angle, torch=night)
    (out / f"{stem}.json").write_text(json.dumps(record, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("cache", type=Path)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("bake-far").add_argument("--elevated", action="store_true")
    render = sub.add_parser("view")
    render.add_argument("out", type=Path)
    render.add_argument("distance", type=float)
    render.add_argument("--angle", type=float, default=0)
    render.add_argument("--night", action="store_true")
    args = parser.parse_args()
    if args.command == "bake-far":
        far_bake(args.cache.resolve(), args.elevated)
    else:
        frame(args.cache.resolve(), args.out.resolve(), args.distance, args.night, args.angle)
