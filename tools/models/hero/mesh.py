"""Small offline mesh-authoring helpers. Coordinates are metres, Y up and +Z forward."""

import numpy as np
import trimesh
from trimesh.visual.material import PBRMaterial


def finish(vertices, faces):
    mesh = trimesh.Trimesh(vertices, faces, process=True)
    mesh.fix_normals()
    return mesh


def material(name, rgb, roughness=0.5, metallic=0, emission=None):
    srgb = np.frombuffer(bytes.fromhex(rgb), dtype=np.uint8) / 255
    linear = np.where(srgb <= 0.04045, srgb / 12.92, ((srgb + 0.055) / 1.055) ** 2.4)
    return PBRMaterial(
        name=name,
        baseColorFactor=[*linear, 1.0],
        roughnessFactor=roughness,
        metallicFactor=metallic,
        emissiveFactor=emission,
        doubleSided=True,
    )


def loft(rings, closed=True):
    """Join successive cross-sections, capping both ends."""
    n = len(rings[0])
    vertices = [p for ring in rings for p in ring]
    faces = []
    for j in range(len(rings) - 1):
        for i in range(n if closed else n - 1):
            a = j * n + i
            b = j * n + (i + 1) % n
            faces.extend([[a, b, b + n], [a, b + n, a + n]])
    if closed:
        for j in [0, len(rings) - 1]:
            center = len(vertices)
            vertices.append(np.mean(rings[j], axis=0))
            faces.extend([[center, j * n + i, j * n + (i + 1) % n] for i in range(n)])
    return finish(vertices, faces)


def sweep(path, radii, sides=10):
    path = np.array(path)
    tangents = np.gradient(path, axis=0)
    rings = []
    axis = np.eye(3)[np.argmin(np.abs(tangents[0]))]
    for p, t, r in zip(path, tangents, np.broadcast_to(radii, len(path))):
        t /= np.linalg.norm(t)
        axis = axis - t * np.dot(axis, t)
        axis /= np.linalg.norm(axis)
        other = np.cross(t, axis)
        rings.append([p + r * (np.cos(a) * axis + np.sin(a) * other) for a in angles(sides)])
    return loft(rings)


def angles(n):
    return np.arange(n) * 2 * np.pi / n


def oval(center, scale, segments=2):
    mesh = trimesh.creation.icosphere(subdivisions=segments)
    mesh.apply_scale(scale)
    mesh.apply_translation(center)
    return mesh


def rounded(x):
    return np.sign(x) * abs(x) ** 0.36


def mould(rows, n=32):
    """Horizontal rounded rectangle sections (height, half-width, half-length, centre Z)."""
    return loft(
        [
            [(w * rounded(np.cos(a)), y, z + d * rounded(np.sin(a))) for a in angles(n)]
            for y, w, d, z in rows
        ]
    )


class Sculpture:
    def __init__(self):
        self.sections = {}

    def add(self, mat, mesh):
        self.sections.setdefault(mat.name, (mat, []))[1].append(mesh)

    def install(self, scene, name):
        for key, (mat, pieces) in self.sections.items():
            mesh = trimesh.util.concatenate(pieces)
            uv = None
            if mat.baseColorTexture is not None and getattr(mesh.visual, "uv", None) is not None:
                uv = mesh.visual.uv
            elif mat.baseColorTexture is not None:
                x, y, z = mesh.vertices.T
                uv = np.column_stack((1.8 * x + 0.75 * z, 1.6 * y - 0.64 * z))
            mesh.visual = trimesh.visual.TextureVisuals(uv=uv, material=mat)
            scene.add_geometry(mesh, node_name=name + " " + key, parent_node_name=name)
