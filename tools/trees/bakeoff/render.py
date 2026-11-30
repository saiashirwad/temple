"""Render one method/species per process with Blender Cycles in background."""
import argparse
import io
import json
from math import radians
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from PIL import Image

from assets import embedded, glb
from grow import generate

HEIGHT = {"mango": 8.5, "coconut": 14., "banyan": 11.}
METHODS = ["current", "growth", "asset", "hybrid"]


def material(name, color=None, texture=None, normal=None, cutout=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    shader = tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = .83
    if color:
        shader.inputs["Base Color"].default_value = (*color, 1)
    if texture:
        tex = tree.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(str(texture))
        tint = tree.nodes.new("ShaderNodeVertexColor")
        tint.layer_name = "Sky"
        multiply = tree.nodes.new("ShaderNodeMixRGB")
        multiply.blend_type = "MULTIPLY"
        multiply.inputs[0].default_value = 1
        tree.links.new(tex.outputs["Color"], multiply.inputs[1])
        tree.links.new(tint.outputs["Color"], multiply.inputs[2])
        tree.links.new(multiply.outputs[0], shader.inputs["Base Color"])
        if cutout:
            tree.links.new(tex.outputs["Alpha"], shader.inputs["Alpha"])
    if normal:
        tex = tree.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(str(normal))
        tex.image.colorspace_settings.name = "Non-Color"
        bump = tree.nodes.new("ShaderNodeNormalMap")
        bump.inputs["Strength"].default_value = .7
        tree.links.new(tex.outputs["Color"], bump.inputs["Color"])
        tree.links.new(bump.outputs[0], shader.inputs["Normal"])
    return mat


def make_mesh(name, surface, mat):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(surface.verts, [], surface.faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(mat)
    corners = np.array(surface.faces).ravel()
    mesh.uv_layers.new().data.foreach_set("uv", np.asarray(surface.uv, dtype="f")[corners].ravel())
    colors = np.repeat(np.array(surface.shade, dtype="f")[:, None], 4, axis=1)
    colors[:, 3] = 1
    mesh.color_attributes.new(name="Sky", type="FLOAT_COLOR", domain="POINT").data.foreach_set("color", colors.ravel())
    mesh.polygons.foreach_set("use_smooth", np.ones(len(mesh.polygons), dtype=bool))


def build(cache, method, species, seed):
    stats = {}
    if method in ("growth", "hybrid"):
        hybrid = method == "hybrid"
        wood, leaves, work = generate(species, seed, hybrid)
        bark = "palm_bark" if species == "coconut" else "japanese_camphor_bark"
        leaf = cache / f"{species}-{'cluster' if hybrid else 'shoot'}.png"
        color = cache / f"{bark}-color.jpg"
        normal = cache / f"{bark}-normal.jpg"
        make_mesh("wood", wood, material("Bark", texture=color, normal=normal if hybrid else None))
        make_mesh("foliage", leaves, material("Leaf", texture=leaf, cutout=True))
        textures = [leaf, color] + ([normal] if hybrid else [])
        stats["growth_nodes_or_fronds"] = work
        stats["encoded_texture_bytes"] = sum(p.stat().st_size for p in textures)
        stats["texture_pixels"] = sum(np.prod(Image.open(p).size).item() for p in textures)
    else:
        path = cache / (f"current-{species}.glb" if method == "current" else ("ficus.glb" if species == "banyan" else f"{species}.glb"))
        existing_materials = set(bpy.data.materials)
        bpy.ops.import_scene.gltf(filepath=str(path))
        doc, data = glb(path)
        blobs = [embedded(doc, data, i) for i in range(len(doc["images"]))]
        stats["encoded_texture_bytes"] = sum(map(len, blobs))
        stats["texture_pixels"] = sum(np.prod(Image.open(io.BytesIO(b)).size).item() for b in blobs)
        if method == "current":
            # The game samples linear UNORM and uses relief in the bark alpha channel.
            for mat in set(bpy.data.materials) - existing_materials:
                if not mat.use_nodes:
                    continue
                tree = mat.node_tree
                for tex in list(tree.nodes):
                    if tex.type != "TEX_IMAGE":
                        continue
                    tex.image.colorspace_settings.name = "Non-Color"
                    leaf = bool(tex.outputs["Alpha"].links)
                    users = [link.to_socket for link in tex.outputs["Color"].links]
                    curve = tree.nodes.new("ShaderNodeVectorMath")
                    curve.operation = "MULTIPLY_ADD"
                    curve.inputs[1].default_value = (1.04,) * 3 if leaf else (1.68,) * 3
                    curve.inputs[2].default_value = (.37,) * 3 if leaf else (0.,) * 3
                    tree.links.new(tex.outputs["Color"], curve.inputs[0])
                    for socket in users:
                        tree.links.new(curve.outputs[0], socket)
                    if not leaf:
                        bump = tree.nodes.new("ShaderNodeBump")
                        bump.inputs["Distance"].default_value = .014
                        tree.links.new(tex.outputs["Alpha"], bump.inputs["Height"])
                        tree.links.new(bump.outputs[0], tree.nodes.get("Principled BSDF").inputs["Normal"])
        if method == "asset" and species == "mango":
            # The archived GLB omits coverage on a black-backed leaf spray.
            mat = bpy.data.materials["Material.001"]
            tree = mat.node_tree
            shader = tree.nodes.get("Principled BSDF")
            color = shader.inputs["Base Color"].links[0].from_node
            mask = tree.nodes.new("ShaderNodeMath")
            mask.operation = "GREATER_THAN"
            mask.inputs[1].default_value = .004
            tree.links.new(color.outputs["Color"], mask.inputs[0])
            tree.links.new(mask.outputs[0], shader.inputs["Alpha"])
        if method == "asset":
            objects = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
            points = np.array([list(obj.matrix_world @ Vector(v)) for obj in objects for v in obj.bound_box])
            lo, hi = points.min(axis=0), points.max(axis=0)
            scale = HEIGHT[species] / (hi[2] - lo[2])
            # Transform import roots only. Keep mesh transforms and UVs intact.
            for obj in list(bpy.context.scene.objects):
                if obj.parent is None:
                    obj.location = (np.array(obj.location) - [(lo[0]+hi[0])/2, (lo[1]+hi[1])/2, lo[2]]) * scale
                    obj.scale *= scale
            bpy.context.view_layer.update()
    meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
    stats["triangles"] = sum(sum(len(f.vertices) - 2 for f in obj.data.polygons) for obj in meshes)
    # Transform the actual vertices for the silhouette dimensions.
    points = []
    for obj in meshes:
        vertices = np.zeros(len(obj.data.vertices) * 3, dtype="f")
        obj.data.vertices.foreach_get("co", vertices)
        matrix = np.array(obj.matrix_world)
        points.append(vertices.reshape(-1, 3) @ matrix[:3, :3].T + matrix[:3, 3])
    stats["dimensions_m"] = np.ptp(np.concatenate(points), axis=0).round(2).tolist()
    return stats


def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def lamp(kind, location, target):
    light = bpy.data.lights.new(kind, kind)
    obj = bpy.data.objects.new(kind, light)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    aim(obj, target)
    return obj


def stage():
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 8
    scene.cycles.use_denoising = True
    scene.cycles.transparent_max_bounces = 16
    scene.cycles.max_bounces = 4
    scene.render.resolution_x = 560
    scene.render.resolution_y = 420
    scene.render.resolution_percentage = 100
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 8
    bpy.ops.mesh.primitive_plane_add(size=420)
    bpy.context.object.data.materials.append(material("Soil", (.16, .13, .085)))
    bpy.ops.object.camera_add()
    camera = bpy.context.object
    scene.camera = camera
    camera.data.lens = 28
    camera.data.clip_end = 300
    sun = lamp("SUN", (-12, -9, 18), (0, 0, 0)).data
    sun.angle = radians(4)
    torch = lamp("SPOT", (0, -8, 1.5), (0, 0, 4))
    torch.data.spot_size = radians(57)
    torch.data.spot_blend = .78
    torch.data.shadow_soft_size = .10
    torch.data.color = (1, .79, .55)
    torch.data.use_custom_distance = True
    torch.data.cutoff_distance = 24
    torch.data.use_nodes = True
    tree = torch.data.node_tree
    falloff = tree.nodes.new("ShaderNodeMapRange")
    falloff.inputs["From Min"].default_value = 18
    falloff.inputs["From Max"].default_value = 24
    falloff.inputs["To Min"].default_value = 1
    falloff.inputs["To Max"].default_value = 0
    tree.links.new(tree.nodes.new("ShaderNodeLightPath").outputs["Ray Length"], falloff.inputs["Value"])
    tree.links.new(falloff.outputs[0], tree.nodes.get("Emission").inputs["Strength"])
    world = bpy.data.worlds.new("Sky")
    scene.world = world
    world.use_nodes = True
    return scene, camera, sun, torch, world.node_tree.nodes.get("Background")


def render(cache, output, method, species, seed):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    stats = build(cache, method, species, seed)
    scene, camera, sun, torch, sky = stage()
    output.mkdir(parents=True, exist_ok=True)
    prefix = f"{species}-{method}"
    (output / f"{prefix}.json").write_text(json.dumps(stats, indent=2))
    for dist in (8, 50):
        camera.location = (0, -dist, 1.65)
        target = (0, 0, (11.5 if species == "coconut" else 3.6) if dist == 8 else 5.4)
        aim(camera, target)
        torch.location = (.23, -dist + .16, 1.45)
        aim(torch, target)
        for night in (False, True):
            sun.energy = .26 if night else 3.3
            sun.color = (.36, .49, .82) if night else (1, .95, .84)
            sky.inputs["Color"].default_value = (.038, .063, .12, 1) if night else (.49, .67, .88, 1)
            sky.inputs["Strength"].default_value = .28 if night else .64
            torch.data.energy = 1500 if night else 0
            scene.render.filepath = str(output / f"{prefix}-{dist}-{'night' if night else 'day'}.png")
            bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("cache", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("species", choices=HEIGHT)
    parser.add_argument("method", choices=METHODS)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    render(args.cache.resolve(), args.output.resolve(), args.method, args.species, args.seed)
