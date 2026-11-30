"""One shopkeeper's shelf of printed tea cartons, spice tins and gusseted rice bags."""

import sys
import numpy as np
import trimesh
from PIL import Image, ImageDraw, ImageFont
from mesh import Sculpture, angles, material, loft, mould

ink = material("Printed grocery wrappers", "FFFFFF", 0.63)
caps = material("Tinned steel", "C8BFA1", 0.42, 0.35)
paper = material("Folded kraft", "CAB389", 0.85)
art = Image.new("RGB", (512, 512))
d = ImageDraw.Draw(art)
products = [
    ("HILL TEA", "NILGIRI", "194E44", "EED4A3", "D7A445"),
    ("TURMERIC", "GROUND SPICE", "A74229", "F8D384", "E99635"),
    ("MATTA", "PARBOILED RICE", "B39967", "762C29", "F3E7CA"),
    ("COFFEE", "FILTER BLEND", "503327", "F0D4A9", "8EAA87"),
]
for i, (name, sub, bg, fg, accent) in enumerate(products):
    y = 128 * i
    d.rectangle((0, y, 511, y + 127), fill="#" + bg)
    for x in range(0, 512, 128):
        d.rectangle((x, y + 7, x + 127, y + 9), fill="#" + accent)
        d.rectangle((x, y + 90, x + 127, y + 113), fill="#" + accent)
        # Tea leaves, turmeric rhizomes, rice panicles and coffee beans.
        for k in range(5):
            xx = x + 44 + k * 8
            yy = y + 38 - abs(k - 2) * 3
            d.ellipse((xx - 9, yy - 6, xx + 8, yy + 1), fill="#" + accent)
            d.line((xx - 7, yy, xx + 6, yy - 4), fill="#" + fg, width=1)
        d.text(
            (x + 64, y + 65),
            name,
            anchor="mm",
            font=ImageFont.load_default(size=18),
            fill="#" + fg,
        )
        d.text(
            (x + 64, y + 101),
            sub,
            anchor="mm",
            font=ImageFont.load_default(size=11),
            fill="#" + bg,
        )
ink.baseColorTexture = art
shelf = Sculpture()


def wrapper(x, z, rows, shape, index):
    points, uv, faces = [], [], []
    n = len(shape)
    for y, w, depth in rows:
        for j in range(n + 1):
            px, pz = shape[j % n]
            points.append((x + w * px, y, z + depth * pz))
            # Orient letters upright around a clockwise perimeter.
            uv.append((1 - j / n, 1 - (index + (1 - y / rows[-1][0]) * 0.99) / 4))
    for k in range(len(rows) - 1):
        for j in range(n):
            a = k * (n + 1) + j
            faces.extend([(a, a + n + 1, a + 1), (a + 1, a + n + 1, a + n + 2)])
    mesh = trimesh.Trimesh(points, faces, process=False)
    mesh.visual = trimesh.visual.TextureVisuals(uv=uv, material=ink)
    shelf.add(ink, mesh)


square = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
round_tin = [(np.sin(t), -np.cos(t)) for t in angles(24)]
for x, z, i in [
    (-0.325, 0.01, 0),
    (-0.178, -0.004, 0),
    (-0.040, 0.012, 1),
    (0.087, -0.003, 1),
    (0.252, 0.021, 2),
    (0.433, 0.035, 3),
]:
    if i == 1:
        h = 0.178
        wrapper(x, z, [(0, 0.061, 0.061), (h, 0.061, 0.061)], round_tin, i)
        for y in [0.004, h]:
            shelf.add(
                caps,
                loft(
                    [
                        [(x + 0.063 * a, y + dy, z + 0.063 * b) for a, b in round_tin]
                        for dy in [-0.002, 0.005]
                    ]
                ),
            )
    elif i == 2:
        rows = [
            (0.0, 0.072, 0.050),
            (0.03, 0.084, 0.064),
            (0.166, 0.079, 0.061),
            (0.214, 0.077, 0.042),
            (0.253, 0.064, 0.005),
        ]
        wrapper(x, z, rows, square, i)
        seal = mould([(0.248, 0.066, 0.007, 0), (0.26, 0.066, 0.007, 0)], 12)
        seal.apply_translation((x, 0, z))
        shelf.add(paper, seal)
    else:
        h = 0.193 + i * 0.012
        wrapper(x, z, [(0, 0.067, 0.047), (h, 0.067, 0.047)], square, i)
        lid = mould([(h - 0.002, 0.067, 0.047, 0), (h + 0.002, 0.067, 0.047, 0)], 12)
        lid.apply_translation((x, 0, z))
        shelf.add(paper, lid)
scene = trimesh.Scene()
scene.graph.update(frame_to="Shelf stock", matrix=np.eye(4))
shelf.install(scene, "Shelf stock")
scene.export(sys.argv[1], include_normals=True)
