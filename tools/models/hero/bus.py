"""An ordinary service bus, with wheel cut-outs, a split windscreen and roller destination blind."""

import sys
from pathlib import Path
import numpy as np
import trimesh
from PIL import Image, ImageDraw, ImageFont
from mesh import Sculpture, angles, loft, material, mould, oval, sweep

coach = Sculpture()
red = material("Vermilion coach enamel", "B8392D", 0.37, 0.13)
cream = material("Buttercream waist and roof", "EDD5A4", 0.43, 0.12)
metal = material("Brushed aluminium", "ACAAA0", 0.35, 0.63)
dark = material("Window seals and rubber", "2B2A29", 0.76)
steel = material("Chassis black", "393C38", 0.58, 0.28)
blue = material("Vinyl seats", "384C54", 0.52)
glass = material("Smoked windscreen", "384D54", 0.13, 0.25)
head = material("Headlamp glass", "E8D5A7", 0.2, 0.18, [0.8, 0.69, 0.47])
amber = material("Indicator lens", "CC7226", 0.26, 0.1, [0.4, 0.15, 0.025])
tail = material("Brake lights", "C33B23", 0.28, 0.1, [0.45, 0.02, 0.01])
tube = material("Saloon lamps", "F1F2D4", 0.43, 0, [0.8, 1, 0.83])
sign = material("Hand lettered bus boards", "FFFFFF", 0.64)
atlas = Image.new("RGB", (512, 256), "#EBDAAC")
draw = ImageDraw.Draw(atlas)
fonts = Path(__file__).resolve().parents[2] / "posters" / "assets"
draw.text(
    (256, 46),
    "കോഴിക്കോട്",
    font=ImageFont.truetype(str(fonts / "NotoSansMalayalam.ttf"), 74),
    anchor="mm",
    fill="#332D24",
)
draw.text(
    (256, 105),
    "KOZHIKODE",
    font=ImageFont.truetype(str(fonts / "Oswald.ttf"), 42),
    anchor="mm",
    fill="#483529",
)
draw.rectangle((0, 128, 512, 191), fill="#9A3329")
draw.text(
    (256, 157),
    "K S R T C",
    font=ImageFont.truetype(str(fonts / "Oswald.ttf"), 55),
    anchor="mm",
    fill="#F7DEAC",
)
draw.rectangle((0, 192, 511, 255), fill="#D3A43C")
draw.text(
    (256, 221),
    "KL 15   2476",
    font=ImageFont.truetype(str(fonts / "Oswald.ttf"), 51),
    anchor="mm",
    fill="#252828",
)
sign.baseColorTexture = atlas


def box(mat, at, size):
    m = trimesh.creation.box(extents=size)
    m.apply_translation(at)
    coach.add(mat, m)


def bar(mat, pts, r=0.018):
    coach.add(mat, sweep(pts, r, 8))


def plaque(y, z, w, h, top, bottom):
    verts = [
        (w / 2, y - h / 2, z),
        (-w / 2, y - h / 2, z),
        (-w / 2, y + h / 2, z),
        (w / 2, y + h / 2, z),
    ]
    # Viewed from in front of the bus, +X is on the viewer's right.
    uv = [
        (1, 1 - bottom / 256),
        (0, 1 - bottom / 256),
        (0, 1 - top / 256),
        (1, 1 - top / 256),
    ]
    m = trimesh.Trimesh(verts, [(0, 2, 1), (2, 0, 3)], process=False)
    m.visual = trimesh.visual.TextureVisuals(uv=uv, material=sign)
    coach.add(sign, m)


# An inset floor leaves room for four full wheel wells.
box(steel, (0, 0.65, 0), (1.76, 0.56, 10.60))
box(steel, (0, 1.10, 0), (2.37, 0.12, 10.68))
axles = [-3.20, 3.75]
for side in [-1, 1]:
    x = side * 1.22
    spans = [(-5.30, 5.25)] if side == -1 else [(-5.30, -4.87), (-4.05, 4.44)]
    for start, end in spans:
        zs = [start, end]
        for z in axles:
            zs.extend(
                z + 0.615 * np.sin(a)
                for a in np.linspace(-np.pi / 2, np.pi / 2, 23)
                if start < z + 0.615 * np.sin(a) < end
            )
        rings = []
        for z in sorted(zs):
            dy = min(abs(z - hub) for hub in axles)
            bottom = 0.52 + np.sqrt(max(0, 0.615**2 - dy**2)) if dy < 0.616 else 0.52
            rings.append(
                [
                    (x - 0.023 * side, bottom, z),
                    (x + 0.012 * side, bottom, z),
                    (x + 0.022 * side, 1.44, z),
                    (x - 0.023 * side, 1.44, z),
                ]
            )
        coach.add(red, loft(rings))
        box(cream, (x, 1.5, (start + end) / 2), (0.059, 0.22, end - start))
        box(metal, (x, 1.635, (start + end) / 2), (0.064, 0.026, end - start))
        for z in axles:
            pts = [
                (x + 0.012 * side, 0.52 + 0.625 * np.cos(a), z + 0.625 * np.sin(a))
                for a in np.linspace(-np.pi / 2, np.pi / 2, 23)
                if start <= z + 0.625 * np.sin(a) <= end
            ]
            if len(pts) > 1:
                bar(dark, pts, 0.029)
    for z in np.linspace(-5.15, 5.12, 12):
        if side > 0 and (z < -4.0 or z > 4.43):
            continue
        box(cream, (x, 2.07, z), (0.067, 0.92, 0.081))
    for z in [-4.87, -4.05, 4.44, 5.23] if side == 1 else []:
        box(cream, (x, 1.66, z), (0.074, 2.10, 0.077))
    for start, end in spans:
        for y in [1.77, 1.91]:
            bar(metal, [(x, y, start), (x, y, end)], 0.012)
    for z in [-2, -0.96, 0.08, 1.12, 2.16]:
        box(metal, (x + side * 0.024, 1.25, z), (0.018, 0.06, 0.13))
for z in [-4.46, 4.84]:
    for i in range(3):
        box(steel, (1.19 - i * 0.104, 0.47 + i * 0.194, z), (0.12, 0.064, 0.735))
        box(metal, (1.248 - i * 0.104, 0.501 + i * 0.194, z), (0.018, 0.016, 0.73))
# Rolled gutters, arched roof hoops and green-white tubes over the aisle.
coach.add(
    cream,
    mould(
        [
            (2.49, 1.248, 5.36, 0),
            (2.55, 1.26, 5.39, 0),
            (2.72, 1.24, 5.35, 0),
            (2.9, 1.13, 5.22, 0),
            (2.98, 0.93, 5.02, 0),
        ],
        48,
    ),
)
for s in [-1, 1]:
    box(red, (s * 1.248, 2.54, 0), (0.042, 0.068, 10.45))
    for z in np.linspace(-4.7, 4.7, 8):
        box(metal, (s * 1.23, 2.35, z), (0.026, 0.24, 0.032))
    for z in [-3.8, -1.28, 1.28, 3.8]:
        box(tube, (s * 0.61, 2.48, z), (0.055, 0.031, 1.15))

# Each end has a rolled lower panel and a separate rubber-mounted screen.
for s in [-1, 1]:
    cap = mould(
        [
            (0.52, 1.14, 0.22, s * 5.25),
            (0.65, 1.24, 0.27, s * 5.23),
            (1.38, 1.25, 0.278, s * 5.22),
            (1.62, 1.22, 0.24, s * 5.23),
        ],
        40,
    )
    coach.add(red, cap)
    box(cream, (0, 1.50, s * 5.46), (2.24, 0.20, 0.06))
    box(steel, (0, 0.58, s * 5.48), (2.45, 0.14, 0.14))
    for x in [-0.602, 0.602]:
        box(dark, (x, 2.08, s * 5.24), (1.193, 0.98, 0.12))
        box(glass, (x, 2.085, s * 5.308), (1.136, 0.895, 0.033))
    for x in [-1.22, 0, 1.22]:
        box(cream, (x, 2.08, s * 5.24), (0.077, 0.96, 0.14))
for s in [-1, 1]:
    bar(dark, [(s * 0.52, 1.66, 5.335), (s * 0.24, 1.99, 5.335)], 0.014)
    bar(dark, [(s * 0.65, 1.98, 5.343), (s * 0.10, 2.06, 5.343)], 0.015)
    bar(
        steel,
        [(s * 1.17, 2.49, 4.98), (s * 1.44, 2.49, 5.08), (s * 1.48, 2.32, 5.22)],
        0.021,
    )
    coach.add(dark, oval((s * 1.48, 2.24, 5.22), (0.095, 0.145, 0.046)))
    coach.add(metal, oval((s * 1.48, 2.24, 5.188), (0.081, 0.126, 0.023)))
    for x in [0.82, 1.035]:
        coach.add(metal, oval((s * x, 0.97, 5.485), (0.107, 0.107, 0.061)))
        coach.add(head, oval((s * x, 0.97, 5.53), (0.091, 0.091, 0.029)))
    box(amber, (s * 1.036, 1.22, 5.49), (0.18, 0.063, 0.043))
    box(tail, (s * 1.062, 0.97, -5.49), (0.16, 0.22, 0.044))
    for y in [0.91, 1.01]:
        box(amber, (s * 1.061, y, -5.52), (0.128, 0.022, 0.011))
box(dark, (0, 1.01, 5.50), (1.16, 0.49, 0.049))
for y in np.linspace(0.82, 1.2, 7):
    box(metal, (0, y, 5.536), (1.10, 0.021, 0.022))
box(dark, (0, 2.68, 5.31), (1.94, 0.385, 0.13))
plaque(2.68, 5.382, 1.84, 0.327, 0, 127)
plaque(1.5, 5.502, 1.04, 0.152, 128, 190)
plaque(0.615, 5.562, 0.54, 0.108, 193, 254)
for z in np.linspace(-4.48, 3.69, 9):
    for s in [-1, 1]:
        box(blue, (s * 0.72, 1.42, z), (0.84, 0.10, 0.44))
        box(blue, (s * 0.72, 1.67, z - 0.20), (0.84, 0.47, 0.079))
        bar(
            metal,
            [
                (s * 0.35, 1.78, z - 0.20),
                (s * 0.35, 1.96, z - 0.20),
                (s * 1.06, 1.96, z - 0.20),
                (s * 1.06, 1.79, z - 0.20),
            ],
            0.016,
        )
# Wheels share a turned tyre and pressed rim. Nut crowns retain a visible rhythm in motion.
wheel = Sculpture()


def turned(mat, profile):
    wheel.add(
        mat,
        loft(
            [
                [(x, r * np.sin(a), r * np.cos(a)) for a in angles(32)]
                for x, r in profile
            ]
        ),
    )


turned(
    dark,
    [
        (-0.11, 0.30),
        (-0.145, 0.38),
        (-0.14, 0.48),
        (-0.106, 0.52),
        (0.106, 0.52),
        (0.14, 0.48),
        (0.145, 0.38),
        (0.11, 0.30),
    ],
)
turned(
    metal,
    [
        (-0.122, 0.06),
        (-0.11, 0.21),
        (-0.14, 0.29),
        (-0.13, 0.328),
        (0.13, 0.328),
        (0.14, 0.29),
        (0.11, 0.21),
        (0.122, 0.06),
    ],
)
for s in [-1, 1]:
    wheel.add(steel, oval((s * 0.13, 0, 0), (0.069, 0.150, 0.150)))
    for a in angles(8):
        wheel.add(
            dark,
            oval(
                (s * 0.131, 0.245 * np.sin(a), 0.245 * np.cos(a)),
                (0.015, 0.038, 0.038),
                1,
            ),
        )
        wheel.add(
            metal,
            oval(
                (s * 0.171, 0.121 * np.sin(a), 0.121 * np.cos(a)),
                (0.023, 0.018, 0.018),
                1,
            ),
        )
scene = trimesh.Scene()
scene.graph.update(frame_to="Coach", matrix=np.eye(4))
coach.install(scene, "Coach")
for s, name in [(-1, "left"), (1, "right")]:
    for z, end in zip(axles, ["rear", "front"]):
        node = "wheel-" + end + "-" + name
        scene.graph.update(
            frame_to=node,
            matrix=trimesh.transformations.translation_matrix((s * 1.085, 0.52, z)),
        )
        wheel.install(scene, node)
scene.export(sys.argv[1], include_normals=True)
