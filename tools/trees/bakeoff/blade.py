"""Resolve a single scanned blade from the donor's real indexed mesh and UVs."""
from pathlib import Path
import sys
import json

import bpy
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from mathutils import Vector

from assets import glb
from landmark import thin_leaves
from render import aim, stage


def read_accessor(doc, buf, index):
    acc = doc["accessors"][index]
    view = doc["bufferViews"][acc["bufferView"]]
    width = {"VEC3": 3, "VEC2": 2, "SCALAR": 1}[acc["type"]]
    dtype = np.dtype({5126: "<f4", 5125: "<u4", 5123: "<u2"}[acc["componentType"]])
    offset = view.get("byteOffset", 0) + acc.get("byteOffset", 0)
    return np.ndarray((acc["count"], width), dtype, buf, offset,
                      (view.get("byteStride", width*dtype.itemsize), dtype.itemsize))


def blade(cache, out):
    path = cache/"tiers/near/crown.glb"
    doc, buf = glb(path)
    prim = next(p for p in doc["meshes"][0]["primitives"] if "leaves" in doc["materials"][p["material"]]["name"])
    pos = read_accessor(doc, buf, prim["attributes"]["POSITION"])
    uv = read_accessor(doc, buf, prim["attributes"]["TEXCOORD_0"])
    triangles = read_accessor(doc, buf, prim["indices"]).reshape(-1, 3)
    edges = coo_matrix((np.ones(triangles.size, dtype="B"), (triangles.ravel(), triangles[:, [1,2,0]].ravel())),
                       shape=(len(pos),len(pos)))
    _, labels = connected_components(edges, directed=False)
    # Prefer complete bent blades with the first healthy leaf's UV rectangle.
    label = labels[triangles[:, 0]]
    count = np.bincount(label)
    for component in np.flatnonzero(count >= 8):
        ids = np.flatnonzero(labels == component)
        tex = uv[ids]
        if tex[:, 0].mean() < .22 and tex[:, 1].mean() < .55 and np.ptp(tex[:, 1]) > .28:
            break
    else:
        raise ValueError("No complete healthy blade found")
    vertices = pos[ids].astype(float)
    vertices -= vertices.mean(0)
    # Align with the long axis of the blade, preserving its sweep and edge curl.
    _, _, basis = np.linalg.svd(vertices, full_matrices=False)
    points = vertices @ basis.T
    local = np.searchsorted(ids, triangles[label == component])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    # Reuse the actual imported materials, including the OpenGL tangent-space normal.
    bpy.ops.import_scene.gltf(filepath=str(path))
    leafmat = next(m for m in bpy.data.materials if "leaves" in m.name)
    thin_leaves(leafmat)
    for obj in list(bpy.context.scene.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    mesh = bpy.data.meshes.new("Scanned blade")
    mesh.from_pydata(points, [], local)
    mesh.update()
    obj = bpy.data.objects.new("Blade", mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(leafmat)
    layer = mesh.uv_layers.new()
    coords = tex.copy()
    coords[:, 1] = 1 - coords[:, 1]
    layer.data.foreach_set("uv", coords[local].ravel())
    mesh.polygons.foreach_set("use_smooth", np.ones(len(local), dtype=bool))
    setup = stage()
    scene, cam, sun, torch, sky = setup
    bpy.data.objects["Plane"].hide_render = True
    torch.data.energy = 0
    obj.location.z = 1
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = np.ptp(points[:,0]) * 1.22
    cam.location = (.01, -.032, 1.26)
    aim(cam, (0,0,1))
    scene.render.resolution_x, scene.render.resolution_y = 800, 460
    scene.cycles.samples = 32
    sky.inputs["Color"].default_value = (.24,.27,.30,1)
    sky.inputs["Strength"].default_value = .54
    sun.energy = 3.1
    for name, location in [("front", (-1.,-.4,2.2)), ("back", (-.45,.2,0.))]:
        lamp = bpy.data.objects["SUN"]
        lamp.location = location
        aim(lamp, (0,0,1))
        scene.render.filepath = str(out/f"blade-{name}.png")
        bpy.ops.render.render(write_still=True)
    (out/"blade.json").write_text(json.dumps(dict(triangles=len(local), length_cm=round(np.ptp(points[:,0])*100,2),
            width_cm=round(np.ptp(points[:,1])*100,2), out_of_plane_mm=round(np.ptp(points[:,2])*1000,2)),indent=2))


if __name__ == "__main__":
    blade(*[Path(v).resolve() for v in sys.argv[1:]])
