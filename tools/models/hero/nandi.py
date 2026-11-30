"""Recumbent zebu carved in the round, neck garland and stepped lotus plinth."""

import sys
import numpy as np
import trimesh
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from skimage.measure import marching_cubes
from mesh import Sculpture, angles, finish, loft, material, oval, sweep

stone = material("Oil-polished granite", "817E78", 0.38)
# Cut stone shows fine mica grains and broader grey mottling under its oil sheen.
grain = np.random.default_rng(29).normal(size=(256, 256))
coarse = gaussian_filter(grain, 5, mode="wrap")
value = np.clip(197 + 207 * coarse + 15 * grain + 26 * (grain > 1.25), 115, 247)
stone.baseColorTexture = Image.fromarray(value.astype("uint8")).convert("RGB")
incised = material("Recessed granite", "242323", 0.44)
brass = material("Bell metal", "C2994D", 0.29, 0.57)
ash = material("Vibhuti", "C6B69B", 0.83)
saffron = material("Marigold", "EF9218", 0.94)
orange = material("Deep marigold", "DD6212", 0.94)
flowers = material("Jasmine", "ECE0B9", 0.91)
bull = Sculpture()

# Smoothly blend the haunch, ribs, crest, jaw and folded limbs into one cut of stone.
step = 0.021
origin = np.array([-0.62, -0.05, -1.05])
x, y, z = np.ogrid[-0.62:0.63:step, -0.05:1.65:step, -1.05:1.17:step]
field = np.full((x.size, y.size, z.size), 10.0)


def carve(center, size, tilt=0, blend=0.055):
    global field
    dx, dy, dz = x - center[0], y - center[1], z - center[2]
    c, s = np.cos(tilt), np.sin(tilt)
    f = (
        np.sqrt(
            (dx / size[0]) ** 2 + ((c * dy + s * dz) / size[1]) ** 2 + ((c * dz - s * dy) / size[2]) ** 2
        )
        - 1
    ) * min(size)
    h = np.maximum(blend - abs(field - f), 0) / blend
    field = np.minimum(field, f) - h * h * blend * 0.25


carve((0, 0.48, -0.22), (0.37, 0.37, 0.64))
carve((0, 0.48, -0.56), (0.355, 0.34, 0.31))
carve((0, 0.58, 0.23), (0.315, 0.42, 0.35))
carve((0, 0.92, 0.135), (0.215, 0.275, 0.205), -0.20)
carve((0, 0.83, 0.44), (0.208, 0.38, 0.23), 0.46)
carve((0, 0.65, 0.54), (0.145, 0.31, 0.135), 0.55)  # hanging dewlap
carve((0, 1.086, 0.64), (0.192, 0.205, 0.235), -0.22)
carve((0, 1.055, 0.81), (0.148, 0.145, 0.224), 0.34)
carve((0, 1.005, 0.965), (0.15, 0.103, 0.116))
for side in [-1, 1]:
    carve((side * 0.286, 0.325, -0.57), (0.151, 0.242, 0.255), -0.38, 0.027)
    carve((side * 0.307, 0.223, -0.34), (0.115, 0.105, 0.264), 0.08, 0.018)
    carve((side * 0.239, 0.42, 0.315), (0.139, 0.235, 0.14), 0.25, 0.036)
    carve((side * 0.244, 0.236, 0.428), (0.114, 0.123, 0.209), 0.12, 0.022)
    carve((side * 0.231, 0.185, 0.20), (0.097, 0.067, 0.244), -0.08, 0.017)
v, f, _, _ = marching_cubes(field, level=0, spacing=(step,) * 3)
bull.add(stone, finish(v + origin, f))

for side in [-1, 1]:
    # Swept horns taper and turn back toward each other. Leaf-shaped pinnae cup forward.
    bull.add(
        stone,
        sweep(
            [
                (side * 0.138, 1.22, 0.615),
                (side * 0.19, 1.282, 0.594),
                (side * 0.23, 1.351, 0.55),
                (side * 0.239, 1.414, 0.526),
                (side * 0.219, 1.476, 0.52),
            ],
            [0.061, 0.053, 0.038, 0.022, 0.002],
            14,
        ),
    )
    rings = []
    for t, h, d in [(0, 0.033, 0.019), (0.34, 0.062, 0.037), (0.72, 0.051, 0.032), (1, 0.003, 0.003)]:
        rings.append(
            [
                (
                    side * (0.15 + 0.253 * t),
                    1.163 - 0.059 * t + 0.024 * np.sin(t * np.pi) + h * np.sin(a),
                    0.622 - 0.079 * t + d * np.cos(a),
                )
                for a in angles(14)
            ]
        )
    bull.add(stone, loft(rings))
    bull.add(
        incised,
        sweep(
            [(side * 0.182, 1.175, 0.653), (side * 0.268, 1.16, 0.63), (side * 0.362, 1.127, 0.578)],
            [0.004, 0.012, 0.002],
            8,
        ),
    )
    bull.add(incised, oval((side * 0.156, 1.133, 0.767), (0.029, 0.033, 0.048)))
    bull.add(
        stone,
        sweep(
            [(side * 0.144, 1.153, 0.814), (side * 0.172, 1.17, 0.765), (side * 0.176, 1.161, 0.715)],
            [0.01, 0.021, 0.007],
        ),
    )
    bull.add(incised, oval((side * 0.091, 1.025, 1.055), (0.027, 0.016, 0.013)))
    bull.add(stone, oval((side * 0.28, 0.217, -0.105), (0.088, 0.067, 0.097)))
    bull.add(
        incised, sweep([(side * 0.274, 0.228, -0.009), (side * 0.28, 0.254, -0.047)], [0.004, 0.005], 6)
    )
bull.add(
    incised,
    sweep(
        [
            (-0.106, 0.966, 1.021),
            (-0.073, 0.951, 1.051),
            (0, 0.946, 1.06),
            (0.073, 0.951, 1.051),
            (0.106, 0.966, 1.021),
        ],
        [0.003, 0.006, 0.006, 0.006, 0.003],
    ),
)


# Locate ornaments on the carved surface, including its sloping forehead.
def surface(start, direction):
    radii = np.linspace(0, 1, 151)
    points = np.asarray(start) + radii[:, None] * np.asarray(direction)
    distances = map_coordinates(field, ((points - origin) / step).T, order=1, mode="constant", cval=2.0)
    i = np.flatnonzero(distances >= 0)[0]
    t = distances[i - 1] / (distances[i - 1] - distances[i])
    return points[i - 1] + t * (points[i] - points[i - 1])


for i in range(3):
    stroke = [surface((x, 1.167 + i * 0.021, 0.68), (0, 0, 1)) for x in np.linspace(-0.087, 0.087, 9)]
    bull.add(ash, sweep(stroke, [0.003, 0.006, 0.007, 0.008, 0.008, 0.008, 0.007, 0.006, 0.003], 8))
bull.add(orange, oval(surface((0, 1.235, 0.68), (0, 0, 1)), (0.012, 0.015, 0.008)))


# A carved saddle cloth follows the ribcage. Its raised selvedge and lozenge border
# catch grazing light even on the unpainted sides of the statue.
def cloth(a, t):
    z = -0.525 + 0.35 * t + 0.016 * np.cos(4 * a)
    direction = np.array([np.sin(a), np.cos(a), 0])
    return surface((0, 0.5, z), direction) + 0.008 * direction


arc = np.linspace(-1.87, 1.87, 37)
bull.add(stone, loft([[cloth(a, t) for a in arc] for t in np.linspace(0, 1, 9)], False))
for t in [0, 0.09, 0.91, 1]:
    bull.add(stone, sweep([cloth(a, t) for a in arc], 0.009, 8))
for s in [-1, 1]:
    for j in range(4):
        t = 0.10 + j * 0.2
        bull.add(
            stone,
            sweep(
                [
                    cloth(s * a, f)
                    for a, f in [(1.61, t), (1.77, t + 0.10), (1.61, t + 0.20), (1.46, t + 0.10), (1.61, t)]
                ],
                0.0065,
                6,
            ),
        )

# The tail lies along one haunch and curls over the folded hind leg.
bull.add(
    stone,
    sweep(
        [
            (0.04, 0.68, -0.795),
            (0.195, 0.61, -0.834),
            (0.306, 0.48, -0.785),
            (0.379, 0.36, -0.73),
            (0.409, 0.297, -0.576),
            (0.417, 0.256, -0.403),
        ],
        [0.045, 0.041, 0.036, 0.027, 0.026, 0.03],
    ),
)
bull.add(stone, oval((0.411, 0.242, -0.356), (0.04, 0.044, 0.09)))


def collar(a):
    direction = np.array([np.cos(a), -0.62 * np.sin(a), 0.8 * np.sin(a)])
    return surface((0, 0.80, 0.43), direction) + 0.023 * direction


for i, a in enumerate(angles(48)):
    p = collar(a)
    mat = flowers if i % 11 in [0, 1] else orange if i % 3 == 0 else saffron
    # Lobed corollas alternate with the little jasmine knots.
    r = 0.030 if mat == flowers else 0.037
    bloom = oval(p, (r, r, r), 1)
    rel = (bloom.vertices - p) / r
    bloom.vertices = (
        p + (bloom.vertices - p) * (1 + 0.105 * np.cos(5 * np.arctan2(rel[:, 1], rel[:, 0])))[:, None]
    )
    bull.add(mat, bloom)
bell = collar(np.pi / 2) + np.array([0, -0.022, 0.011])
bull.add(
    brass,
    loft(
        [
            [(r * np.cos(a), bell[1] + h - 0.517, bell[2] + r * np.sin(a)) for a in angles(18)]
            for h, r in [
                (0.451, 0.043),
                (0.457, 0.052),
                (0.468, 0.049),
                (0.49, 0.031),
                (0.509, 0.023),
                (0.517, 0.012),
            ]
        ]
    ),
)
bull.add(brass, oval(bell + [0, -0.069, 0], (0.015, 0.016, 0.015), 1))
bull.add(
    stone,
    loft(
        [
            [
                (
                    w * np.sign(np.cos(a)) * abs(np.cos(a)) ** 0.72,
                    h,
                    0.04 + d * np.sign(np.sin(a)) * abs(np.sin(a)) ** 0.72,
                )
                for a in angles(48)
            ]
            for h, w, d in [
                (0, 0.445, 0.946),
                (0.033, 0.47, 0.97),
                (0.055, 0.47, 0.97),
                (0.073, 0.445, 0.942),
                (0.108, 0.43, 0.93),
                (0.13, 0.458, 0.947),
                (0.15, 0.46, 0.946),
                (0.17, 0.44, 0.928),
            ]
        ]
    ),
)
scene = trimesh.Scene()
scene.graph.update(frame_to="Nandi", matrix=np.eye(4))
bull.install(scene, "Nandi")
scene.export(sys.argv[1], include_normals=True)
