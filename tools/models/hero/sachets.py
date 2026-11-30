"""A shop header with three hanging strips of heat-sealed snack packets."""

import sys
import numpy as np
import trimesh
from PIL import Image, ImageDraw, ImageFont
from mesh import material

foil = material("Printed foil", "FFFFFF", 0.37, 0.08)
art = Image.new("RGB", (256, 256))
d = ImageDraw.Draw(art)
for i, (label, colour, accent) in enumerate(
    [
        ("CHIPS", "#94452C", "#EEB64E"),
        ("MIXTURE", "#304F43", "#E8AD4B"),
        ("PEANUTS", "#97472C", "#EBD9A0"),
    ]
):
    x = i * 85
    d.rectangle((x, 0, x + 84, 255), fill=colour)
    for y in [0, 234]:
        for k in range(0, 20, 4):
            d.line((x, y + k, x + 84, y + k), fill=accent, width=1)
    d.polygon([(x, 148), (x + 84, 116), (x + 84, 203), (x, 225)], fill=accent)
    d.ellipse((x + 13, 57, x + 72, 119), outline=accent, width=3)
    for j in range(3):
        d.ellipse(
            (x + 22 + j * 10, 75 + j * 3, x + 40 + j * 10, 95 + j * 3), fill=accent
        )
    d.text(
        (x + 42, 164),
        label,
        anchor="mm",
        font=ImageFont.load_default(size=16),
        fill="#39291E",
    )
    d.text(
        (x + 42, 190),
        "SNACKS",
        anchor="mm",
        font=ImageFont.load_default(size=11),
        fill="#49391F",
    )
foil.baseColorTexture = art
vertices, faces, uv = [], [], []
for column, count in enumerate([8, 6, 9]):
    for i in range(count):
        x = 0.134 * column
        y = -0.122 * i
        for side in [-1, 1]:
            start = len(vertices)
            for v in [0, 0.09, 0.48, 0.86, 1]:
                for u in [0, 0.12, 0.5, 0.88, 1]:
                    bulge = 0.022 * np.sin(np.pi * u) * np.sin(np.pi * v)
                    vertices.append(
                        (
                            x + (u - 0.5) * 0.111 + 0.006 * np.sin(i + column),
                            y - v * 0.122,
                            side * (0.001 + bulge)
                            + 0.014 * np.sin((i + v) * 0.64 + column),
                        )
                    )
                    label_x = 1 - u if side < 0 else u
                    uv.append(((column * 85 + label_x * 82 + 1) / 256, 1 - v))
            for row in range(4):
                for col in range(4):
                    a = start + row * 5 + col
                    for tri in [(a, a + 1, a + 5), (a + 1, a + 6, a + 5)]:
                        faces.append(tri if side < 0 else tri[::-1])
mesh = trimesh.Trimesh(vertices, faces, process=False)
mesh.visual = trimesh.visual.TextureVisuals(uv=uv, material=foil)
mesh.export(sys.argv[1], include_normals=True)
