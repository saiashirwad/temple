"""Pressed-steel three-wheeler. Wheel nodes are in axle space and share a mesh."""

import sys
import numpy as np
import trimesh
from PIL import Image, ImageDraw, ImageFont
from mesh import Sculpture, angles, loft, material, mould, oval, sweep

cab = Sculpture()
yellow = material("Ochre enamel", "E9AB25", 0.34, 0.13)
black = material("Coach black", "292D30", 0.28, 0.20)
canvas = material("Black canvas", "323438", 0.92)
piping = material("Bound canvas edge", "686055", 0.73)
chrome = material("Polished trim", "B6BBB7", 0.25, 0.68)
rubber = material("Tyre rubber", "26252A", 0.89)
vinyl = material("Oxblood vinyl", "663C33", 0.48)
rim = material("Wheel enamel", "A29C87", 0.4, 0.31)
lamp = material("Fluted lamp lens", "F6E1B0", 0.18, 0.18, [0.07, 0.055, 0.032])
amber = material("Indicator", "EC8218", 0.28, 0.1, [0.25, 0.09, 0.01])
red = material("Rear lamps", "C33726", 0.3, 0.14, [0.22, 0.014, 0.008])
cream = material("Ivory sign paint", "F1D8A0", 0.52)


def bar(mat, path, r=0.012):
    cab.add(mat, sweep(path, r, 8))


def cushion(mat, x, y, z, w, h, d):
    part = mould(
        [
            (y - h, w * 0.93, d * 0.91, z),
            (y - h * 0.76, w, d, z),
            (y + h * 0.54, w, d, z),
            (y + h, w * 0.94, d * 0.94, z),
        ]
    )
    part.apply_translation((x, 0, 0))
    cab.add(mat, part)


# The floor drops into the two entrances and rises over the rear axle.
cab.add(
    black, mould([(0.225, 0.535, 0.884, -0.11), (0.26, 0.602, 0.945, -0.11), (0.308, 0.618, 0.946, -0.11)])
)
cab.add(
    black, mould([(0.295, 0.48, 0.41, -0.666), (0.43, 0.604, 0.428, -0.667), (0.676, 0.611, 0.413, -0.677)])
)
# A convex apron wraps from the dash under the front screen and narrows over the fork.
apron = [
    (0.425, 0.265, 0.155, 0.863),
    (0.477, 0.425, 0.192, 0.839),
    (0.596, 0.532, 0.200, 0.85),
    (0.775, 0.559, 0.196, 0.854),
    (0.914, 0.558, 0.176, 0.839),
    (1.028, 0.53, 0.128, 0.813),
    (1.077, 0.504, 0.105, 0.802),
]
cab.add(yellow, mould(apron))
for side in [-1, 1]:

    def cheek(y, x, z):
        return (side * x, y, z)

    # Sill and rear quarter are stamped around the tyre; inner and outer lips follow the arch.
    sections = []
    for z in np.linspace(-1.095, -0.31, 23):
        arch = 0.233 + np.sqrt(max(0, 0.273**2 - (z + 0.711) ** 2))
        low = max(0.30, arch)
        x = 0.647 - 0.055 * max(0, (-z - 0.96) / 0.14) ** 2
        sections.append(
            [
                cheek(low, x - 0.027, z),
                cheek(low, x, z),
                cheek(low + 0.025, x + 0.008, z),
                cheek(0.671, x + 0.012, z),
                cheek(0.762, x, z),
                cheek(0.784, x - 0.029, z),
            ]
        )
    cab.add(black, loft(sections))
    bar(
        chrome, [cheek(0.687, 0.642, -1.065), cheek(0.687, 0.66, -0.78), cheek(0.687, 0.657, -0.315)], 0.009
    )
    bar(
        yellow, [cheek(0.743, 0.636, -1.065), cheek(0.743, 0.656, -0.84), cheek(0.743, 0.65, -0.315)], 0.014
    )
    bar(chrome, [cheek(0.317, 0.597, 0.62), cheek(0.313, 0.63, 0.5), cheek(0.313, 0.63, -0.315)], 0.021)
    bar(black, [cheek(0.298, 0.617, 0.56), cheek(0.298, 0.652, 0.49), cheek(0.298, 0.652, -0.315)], 0.018)
    # Rear safety rail and grab handles at either entrance.
    bar(
        chrome,
        [
            cheek(0.762, 0.629, -0.35),
            cheek(0.913, 0.629, -0.35),
            cheek(0.951, 0.62, -0.41),
            cheek(0.951, 0.616, -0.82),
        ],
        0.014,
    )
    bar(chrome, [cheek(0.79, 0.605, -0.39), cheek(1.65, 0.622, -0.39)], 0.016)
    bar(black, [cheek(0.972, 0.533, 0.82), cheek(1.19, 0.562, 0.776), cheek(1.67, 0.567, 0.631)], 0.032)
    bar(yellow, [cheek(1.028, 0.548, 0.859), cheek(1.23, 0.576, 0.782), cheek(1.68, 0.583, 0.648)], 0.024)
    bar(chrome, [cheek(1.20, 0.55, 0.771), cheek(1.273, 0.68, 0.757), cheek(1.355, 0.725, 0.752)], 0.009)
    cab.add(black, oval(cheek(1.378, 0.732, 0.75), (0.061, 0.05, 0.027)))
    cab.add(chrome, oval(cheek(1.38, 0.734, 0.731), (0.052, 0.041, 0.012)))
    cab.add(amber, oval(cheek(0.888, 0.442, 1.004), (0.056, 0.033, 0.024)))
    cab.add(red, oval(cheek(0.56, 0.459, -1.07), (0.067, 0.048, 0.026)))


# The taut canopy bows over its hoops; each bay dips between the seams.
def hood(a, t):
    z = 0.751 - 1.88 * t
    c = np.sin(a)
    width = 0.655 - 0.058 * max(0, -np.cos(t * np.pi)) ** 8
    height = 1.631 + 0.206 * max(0, c) ** 0.52
    height -= 0.037 * (2 * t - 1) ** 4 + 0.013 * np.sin(3 * np.pi * t) ** 2
    return [width * np.sign(np.cos(a)) * abs(np.cos(a)) ** 0.63, height, z]


aa = np.linspace(0, np.pi, 25)
cab.add(canvas, loft([[hood(a, t) for a in aa] for t in np.linspace(0, 1, 19)], False))
for t in [0, 0.34, 0.69, 1]:
    bar(piping, [hood(a, t) for a in aa], 0.009)
for a in [0, np.pi]:
    bar(piping, [hood(a, t) for t in np.linspace(0, 1, 13)], 0.015)
# Rear curtain follows the roof, with a bound rectangular viewing aperture.
for s in [-1, 1]:
    cab.add(
        canvas,
        loft(
            [
                [(s * w, 0.75, z), (s * (w + 0.004), 1.02, z), (s * (w - 0.01), 1.64, z)]
                for w, z in [(0.63, -0.69), (0.648, -0.91), (0.623, -1.06), (0.588, -1.126)]
            ],
            False,
        ),
    )
    bar(piping, [(s * 0.63, 0.75, -0.69), (s * 0.64, 1.17, -0.69), (s * 0.639, 1.639, -0.69)], 0.009)
    for y0, y1, inside in [(0.69, 1.056, 0), (1.056, 1.425, 0.342), (1.425, 1.645, 0)]:
        cab.add(
            canvas,
            loft(
                [
                    [(s * inside, y0, -1.122), (s * 0.59, y0, -1.12)],
                    [(s * inside, y1, -1.123), (s * 0.59, y1, -1.12)],
                ],
                False,
            ),
        )
for y in [1.055, 1.425]:
    bar(piping, [(-0.342, y, -1.124), (0.342, y, -1.124)], 0.01)
# Header and windscreen gasket. A single wiper crosses the clear opening.
cab.add(
    yellow,
    mould(
        [
            (1.59, 0.548, 0.062, 0.688),
            (1.615, 0.583, 0.08, 0.676),
            (1.681, 0.587, 0.08, 0.66),
            (1.706, 0.561, 0.059, 0.653),
        ]
    ),
)
bar(rubber, [(-0.529, 1.074, 0.886), (0, 1.086, 0.915), (0.529, 1.074, 0.886)], 0.017)
bar(chrome, [(-0.31, 1.087, 0.909), (0.127, 1.29, 0.82)], 0.007)
bar(black, [(0.018, 1.234, 0.847), (0.303, 1.369, 0.80)], 0.012)

# Crown-shaped mudguard, with a turned-down lip either side of the tread.
cab.add(
    yellow,
    loft(
        [
            [
                (x, 0.233 + (r * np.sin(a)), 1.012 + r * np.cos(a))
                for x, r in [
                    (-0.113, 0.277),
                    (-0.103, 0.301),
                    (-0.072, 0.313),
                    (0, 0.322),
                    (0.072, 0.313),
                    (0.103, 0.301),
                    (0.113, 0.277),
                ]
            ]
            for a in np.linspace(0.09, 2.99, 19)
        ],
        False,
    ),
)
for s in [-1, 1]:
    bar(chrome, [(s * 0.086, 0.235, 1.012), (s * 0.086, 0.548, 0.947), (s * 0.075, 0.696, 0.91)], 0.021)
cab.add(black, oval((0, 0.814, 1.057), (0.122, 0.118, 0.08)))
cab.add(chrome, oval((0, 0.816, 1.106), (0.107, 0.101, 0.04)))


for y in [0.583, 0.608, 0.633]:
    bar(black, [(-0.126, y, 1.049), (0, y + 0.01, 1.057), (0.126, y, 1.049)], 0.008)


# The pressed apron has a waist seam, two nickel wings beside the lamp and a
# black rubber edge. Each follows the curved steel instead of floating in front.
def apron_edge(y, w, d, z, start, end):
    return [
        (
            w * np.sign(np.cos(a)) * abs(np.cos(a)) ** 0.36,
            y,
            z + d * np.sign(np.sin(a)) * abs(np.sin(a)) ** 0.36,
        )
        for a in np.linspace(start, end, 35)
    ]


bar(black, apron_edge(0.608, 0.54, 0.202, 0.85, -0.1, 3.24), 0.011)
bar(chrome, apron_edge(0.62, 0.541, 0.202, 0.851, -0.1, 3.24), 0.005)
for s in [-1, 1]:
    for h, length in [(0.795, 0.335), (0.817, 0.396)]:
        bar(
            chrome,
            [(s * 0.111, h, 1.053), (s * 0.21, h + 0.003, 1.05), (s * length, h + 0.024, 1.045)],
            0.006,
        )
    # A tinted sun strip is bonded inside the upper windscreen gasket.
    cab.add(
        black,
        loft(
            [[(0, 1.528, 0.752), (s * 0.552, 1.528, 0.738)], [(0, 1.593, 0.742), (s * 0.55, 1.593, 0.727)]],
            False,
        ),
    )
    bar(
        chrome,
        [
            (s * 0.53, 1.081, 0.892),
            (s * 0.557, 1.145, 0.831),
            (s * 0.569, 1.55, 0.703),
            (s * 0.535, 1.598, 0.703),
        ],
        0.008,
    )
    bar(
        black,
        [
            (s * 0.548, 1.078, 0.883),
            (s * 0.568, 1.143, 0.815),
            (s * 0.579, 1.565, 0.684),
            (s * 0.553, 1.609, 0.681),
        ],
        0.014,
    )
for i in range(13):
    x = (i - 6) * 0.048
    cab.add(
        amber if i % 3 else cream,
        oval((x, 1.547 + 0.048 * (x / 0.288) ** 2, 0.733), (0.018, 0.018, 0.013), 1),
    )
for h in [0.46, 0.49, 0.52, 0.55]:
    bar(black, [(-0.22, h, -1.082), (0, h, -1.092), (0.22, h, -1.082)], 0.008)

# Seat tops align with the existing hips and the handlebar with the driver's hands.
cushion(vinyl, 0, 0.762, 0.114, 0.218, 0.061, 0.204)
cushion(black, 0, 0.592, 0.1, 0.168, 0.11, 0.158)
cushion(vinyl, 0, 0.757, -0.715, 0.566, 0.076, 0.235)
cushion(vinyl, 0, 0.994, -0.974, 0.552, 0.195, 0.062)
for i in range(-4, 5):
    bar(black, [(i * 0.106, 0.837, -0.916), (i * 0.106, 1.143, -0.914)], 0.0035)
bar(black, [(0, 0.445, 0.707), (0, 1.045, 0.578)], 0.032)
bar(
    chrome,
    [
        (-0.283, 1.057, 0.497),
        (-0.132, 1.067, 0.56),
        (0, 1.054, 0.578),
        (0.132, 1.067, 0.56),
        (0.283, 1.057, 0.497),
    ],
    0.015,
)
for s in [-1, 1]:
    bar(rubber, [(s * 0.208, 1.06, 0.529), (s * 0.286, 1.056, 0.495)], 0.023)
cushion(black, 0.331, 1.103, 0.725, 0.07, 0.05, 0.051)

# One atlas holds the pressed number plate, visor sign and radial fluting of the headlamp.
atlas = Image.new("RGB", (256, 256), "#252624")
draw = ImageDraw.Draw(atlas)


def label(bounds, word, foreground, background, size):
    x, y, w, h = bounds
    draw.rounded_rectangle(
        (x, y, x + w - 1, y + h - 1), radius=4, fill=background, outline=foreground, width=2
    )
    font = ImageFont.load_default(size=size)
    draw.text((x + w / 2, y + h / 2), word, font=font, fill=foreground, anchor="mm")


label((0, 0, 256, 54), "KL 08  A  3168", "#242322", "#E8B249", 31)
label((0, 55, 256, 47), "KERALA   TAXI", "#EED5A3", "#252822", 26)
for j in range(128):
    for i in range(128):
        x, y = (i - 64) / 64, (j - 64) / 64
        radius = np.hypot(x, y)
        ridge = 0.5 + 0.5 * np.cos(2 * np.pi * i / 9)
        glow = max(0, 1 - radius) ** 0.4
        value = int(83 + 88 * glow + 30 * ridge + 19 * np.cos(radius * 30) ** 8)
        atlas.putpixel((i, 128 + j), (value, int(value * 0.946), int(value * 0.81)))

decals = material("Plate and visor lettering", "FFFFFF", 0.4, 0.13)
decals.baseColorTexture = atlas
lamp.baseColorTexture = atlas


def panel(mat, vertices, faces, coords):
    mesh = trimesh.Trimesh(vertices, faces, process=False)
    mesh.visual = trimesh.visual.TextureVisuals(
        uv=[(u / 256, 1 - v / 256) for u, v in coords], material=mat
    )
    cab.add(mat, mesh)


def plaque(y, z, w, h, top, bottom):
    panel(
        decals,
        [(-w, y - h, z), (w, y - h, z), (w, y + h, z), (-w, y + h, z)],
        [(0, 1, 2), (2, 3, 0)],
        [(1, bottom), (255, bottom), (255, top), (1, top)],
    )


cushion(black, 0, 0.68, 1.052, 0.163, 0.042, 0.014)
plaque(0.68, 1.069, 0.159, 0.038, 1, 52)
plaque(1.645, 0.758, 0.181, 0.034, 56, 100)
verts = [(0, 0.816, 1.165)]
coords = [(64, 192)]
for r in [0.52, 1]:
    for a in angles(24):
        verts.append((r * 0.093 * np.cos(a), 0.816 + r * 0.089 * np.sin(a), 1.165 - 0.026 * r * r))
        coords.append((64 + 62 * r * np.cos(a), 192 - 62 * r * np.sin(a)))
faces = []
for i in range(24):
    j = (i + 1) % 24
    faces.extend([(0, i + 1, j + 1), (i + 1, i + 25, j + 25), (i + 1, j + 25, j + 1)])
panel(lamp, verts, faces, coords)

scene = trimesh.Scene()
scene.graph.update(frame_to="Cab", matrix=np.eye(4))
cab.install(scene, "Cab")
wheel = Sculpture()


# Turn the tyre, pressed rim and hub around X. The rim has five dark ventilation holes.
def turned(mat, profile):
    wheel.add(mat, loft([[(x, r * np.sin(a), r * np.cos(a)) for a in angles(32)] for x, r in profile]))


turned(
    rubber,
    [
        (-0.067, 0.129),
        (-0.083, 0.171),
        (-0.079, 0.195),
        (-0.055, 0.221),
        (-0.028, 0.231),
        (0.028, 0.231),
        (0.055, 0.221),
        (0.079, 0.195),
        (0.083, 0.171),
        (0.067, 0.129),
    ],
)
turned(
    rim,
    [
        (-0.078, 0.03),
        (-0.067, 0.103),
        (-0.073, 0.122),
        (-0.077, 0.139),
        (-0.068, 0.15),
        (0.068, 0.15),
        (0.077, 0.139),
        (0.073, 0.122),
        (0.067, 0.103),
        (0.078, 0.03),
    ],
)
for s in [-1, 1]:
    wheel.add(chrome, oval((s * 0.079, 0, 0), (0.032, 0.059, 0.059)))
    for a in angles(5):
        wheel.add(black, oval((s * 0.072, 0.099 * np.cos(a), 0.099 * np.sin(a)), (0.006, 0.018, 0.018), 1))
        wheel.add(chrome, oval((s * 0.083, 0.061 * np.sin(a), 0.061 * np.cos(a)), (0.012, 0.01, 0.01), 1))
for name, at in [
    ("wheel-front", (0, 0.231, 1.012)),
    ("wheel-left", (-0.589, 0.231, -0.711)),
    ("wheel-right", (0.589, 0.231, -0.711)),
]:
    scene.graph.update(frame_to=name, matrix=trimesh.transformations.translation_matrix(at))
    wheel.install(scene, name)
scene.export(sys.argv[1], include_normals=True)
