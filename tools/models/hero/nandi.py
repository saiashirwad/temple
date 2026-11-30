"""Recumbent zebu carved in the round, neck garland and stepped lotus plinth."""

import sys
import numpy as np
import trimesh
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from skimage.measure import marching_cubes
from mesh import Sculpture, angles, finish, loft, material, oval, sweep

stone = material("Oil-polished granite", "666762", 0.62)
# Cut stone shows fine mica grains and broader grey mottling under its oil sheen.
grain = np.random.default_rng(29).normal(size=(256, 256))
coarse = gaussian_filter(grain, 5, mode="wrap")
# Soot dulls the sheen in patches. Oil on the cleaner high spots takes a tighter highlight.
soot = np.clip(0.40 + 30 * gaussian_filter(grain, 13, mode="wrap"), 0, 1)
value = np.clip(211 - 37 * soot + 235 * coarse + 8 * grain + 16 * (grain > 1.55), 98, 240)
roughness = np.zeros((256, 256, 3), dtype="uint8")
roughness[:, :, 1] = 118 + 117 * soot
stone.metallicRoughnessTexture = Image.fromarray(roughness)
stone.baseColorTexture = Image.fromarray(value.astype("uint8")).convert("RGB")
incised = material("Recessed granite", "222323", 0.78)
nose_stone = material("Oil-darkened nose pad", "434642", 0.36)
eye_stone = material("Rubbed stone eyes", "565852", 0.38)
brass = material("Bell metal", "C2994D", 0.29, 0.57)
paste = material("Worn sandal paste", "CFAF72", 0.86)
kumkum = material("Kumkum", "922C1F", 0.91)
saffron = material("Marigold", "EF9218", 0.94)
orange = material("Deep marigold", "DD6212", 0.94)
flowers = material("Jasmine", "ECE0B9", 0.91)
bull = Sculpture()
nasal_wings = []

# Smoothly blend the haunch, ribs, crest, jaw and folded limbs into one cut of stone.
step = 0.0125
origin = np.array([-0.62, -0.05, -1.05])
x, y, z = np.ogrid[-0.62:0.63:step, -0.05:1.65:step, -1.05:1.28:step]
field = np.full((x.size, y.size, z.size), 10.0)


def carve(center, size, tilt=0, blend=0.055):
    global field
    dx, dy, dz = x - center[0], y - center[1], z - center[2]
    c, s = np.cos(tilt), np.sin(tilt)
    f = (
        np.sqrt((dx / size[0]) ** 2 + ((c * dy + s * dz) / size[1]) ** 2 + ((c * dz - s * dy) / size[2]) ** 2)
        - 1
    ) * min(size)
    h = np.maximum(blend - abs(field - f), 0) / blend
    field = np.minimum(field, f) - h * h * blend * 0.25


# Heavy barrel, sloping croup and the upright shoulder crest of a recumbent zebu.
carve((0, 0.51, -0.23), (0.405, 0.39, 0.68))
carve((0, 0.48, -0.61), (0.37, 0.35, 0.31))
carve((0, 0.61, 0.22), (0.36, 0.465, 0.38))
carve((0, 0.97, 0.07), (0.244, 0.365, 0.25), -0.22)
carve((0, 0.86, 0.46), (0.243, 0.43, 0.26), 0.41)
carve((0, 0.65, 0.59), (0.125, 0.33, 0.14), 0.52)  # dewlap keel

for side in [-1, 1]:
    carve((side * 0.30, 0.34, -0.60), (0.16, 0.25, 0.26), -0.42, 0.027)
    carve((side * 0.34, 0.245, -0.37), (0.114, 0.105, 0.29), 0.12, 0.018)
    carve((side * 0.265, 0.43, 0.32), (0.134, 0.25, 0.13), 0.34, 0.034)
    carve((side * 0.282, 0.259, 0.495), (0.117, 0.112, 0.156), 0.22, 0.017)
    carve((side * 0.30, 0.216, 0.27), (0.085, 0.068, 0.254), -0.08, 0.013)

# Transverse sections through the poll, cheekbones, nasal bridge and squared nose pad.
# The lower jaw narrows earlier than the brow; the muzzle flares again at the nostrils.
stations = np.array(
    [
        # z, lower jaw, crown, half breadth
        (0.42, 1.15, 1.16, 0.01),
        (0.50, 1.005, 1.34, 0.16),
        (0.62, 0.975, 1.405, 0.213),
        (0.72, 0.97, 1.392, 0.234),
        (0.80, 0.965, 1.34, 0.205),
        (0.88, 0.973, 1.26, 0.159),
        (0.97, 0.973, 1.19, 0.115),
        (1.039, 0.943, 1.146, 0.115),
        (1.095, 0.932, 1.137, 0.137),
        (1.127, 0.944, 1.117, 0.131),
        (1.145, 0.952, 1.08, 0.108),
        (1.156, 0.998, 1.012, 0.019),
    ]
)
floor, crown, breadth = [np.interp(z, stations[:, 0], col) for col in stations.T[1:]]
dy = (2 * y - crown - floor) / (crown - floor)
cheek = breadth * (0.94 + 0.09 * np.clip(dy, -1, 1))
profile = ((abs(x / cheek) ** 2.7 + abs(dy) ** 2.7) ** (1 / 2.7) - 1) * np.minimum(
    breadth, (crown - floor) / 2
)
head = np.maximum(profile, np.maximum(stations[0, 0] - z, z - stations[-1, 0]))
blend = np.maximum(0.043 - abs(field - head), 0) / 0.043
field = np.minimum(field, head) - 0.01075 * blend**2

# The nasal pad overhangs a separate lower jaw. Blend the orbits into the forehead.
carve((0, 0.969, 1.126), (0.119, 0.044, 0.077), blend=0.013)
for side in [-1, 1]:
    dx, dy, dz = side * x - 0.213, y - 1.269, z - 0.808
    across = 0.626 * dx - 0.78 * dz
    depth = 0.78 * dx + 0.626 * dz
    orbit = (np.sqrt((across / 0.108) ** 2 + (dy / 0.068) ** 2 + ((depth + 0.025) / 0.051) ** 2) - 1) * 0.051
    blend = np.maximum(0.026 - abs(field - orbit), 0) / 0.026
    field = np.minimum(field, orbit) - 0.0065 * blend**2
v, f, _, _ = marching_cubes(field, level=0, spacing=(step,) * 3)
bull.add(stone, finish(v + origin, f))


# Locate ornaments on the carved surface, including its sloping forehead.
def surface(start, direction):
    radii = np.linspace(0, 1, 151)
    points = np.asarray(start) + radii[:, None] * np.asarray(direction)
    distances = map_coordinates(field, ((points - origin) / step).T, order=1, mode="constant", cval=2.0)
    i = np.flatnonzero(distances >= 0)[0]
    t = distances[i - 1] / (distances[i - 1] - distances[i])
    return points[i - 1] + t * (points[i] - points[i - 1])


def flank(side, height, depth):
    return surface((0, height, depth), (side, 0, 0))


for side in [-1, 1]:
    # A low, upswept horn and a cupped leaf-shaped ear with a thick rolled rim.
    bull.add(
        stone,
        sweep(
            [
                (side * w, h, d)
                for w, h, d in [
                    (0.139, 1.327, 0.577),
                    (0.18, 1.388, 0.554),
                    (0.21, 1.438, 0.523),
                    (0.222, 1.486, 0.494),
                    (0.20, 1.532, 0.478),
                ]
            ],
            [0.072, 0.064, 0.049, 0.026, 0.003],
            16,
        ),
    )
    rim = np.array(
        [
            (
                side * (0.31 + 0.146 * np.cos(a)),
                1.24 + 0.040 * np.cos(a) + 0.069 * np.sin(a),
                0.611 - 0.045 * np.cos(a) + 0.022 * np.sin(a),
            )
            for a in angles(24)
        ]
    )
    hollow = np.array([side * 0.30, 1.24, 0.554])
    bull.add(
        stone,
        loft(
            [
                rim + [0, -0.015, -0.038],
                rim,
                0.80 * rim + 0.20 * hollow + [0, 0, 0.009],
                0.30 * rim + 0.70 * hollow,
            ],
            True,
        ),
    )

    # A leaf-shaped eye carved on an oblique plane under the heavier supraorbital ridge.
    # Recess the outside of the brow into the stone and turn the visible iris towards the aisle.
    normal = np.array([side * 0.78, 0, 0.626])
    along = np.array([side * 0.626, 0, -0.78])
    up = np.array([0, 1, 0])
    centre = np.array([side * 0.213, 1.269, 0.808])
    shape = np.array(
        [
            0.070 * np.cos(a) * along
            + up * (0.036 * np.sin(a) * (0.6 + 0.4 * abs(np.sin(a))) + 0.006 * np.cos(a))
            for a in angles(32)
        ]
    )
    bull.add(
        eye_stone,
        loft(
            [
                centre + shape + normal * 0.014,
                centre + 0.75 * shape + normal * 0.024,
                centre + 0.32 * shape + normal * 0.031,
            ]
        ),
    )
    for idx, thick in [(np.arange(17), 0.013), (np.arange(16, 33) % 32, 0.008)]:
        taper = 0.004 + thick * np.sin(np.linspace(0, np.pi, 17))
        bull.add(eye_stone, sweep(centre + shape[idx] + normal * 0.020, taper, 8))
    brow = centre + 1.25 * shape[:17] + normal * 0.007 + up * 0.010
    bull.add(stone, sweep(brow, 0.004 + 0.012 * np.sin(np.linspace(0, np.pi, 17)), 8))
    iris = centre + normal * 0.031
    bull.add(
        incised,
        loft(
            [
                [iris + r * (along * np.cos(a) + up * np.sin(a)) + lift * normal for a in angles(18)]
                for r, lift in [(0.015, -0.002), (0.013, 0.002)]
            ]
        ),
    )

    # A carved headstall divides the poll from the cheek. The rosette fastens at the ear root.
    strap = [
        flank(side, h, d)
        for h, d in [
            (1.332, 0.636),
            (1.286, 0.653),
            (1.22, 0.672),
            (1.15, 0.699),
            (1.085, 0.739),
            (1.04, 0.794),
        ]
    ]
    bull.add(stone, sweep(strap, [0.01, 0.017, 0.018, 0.018, 0.014, 0.005], 10))
    rosette = flank(side, 1.20, 0.675)
    for a in angles(7):
        bull.add(
            stone,
            oval(rosette + [side * 0.014, 0.023 * np.cos(a), 0.022 * np.sin(a)], (0.014, 0.014, 0.014), 1),
        )
    bull.add(stone, oval(rosette + [side * 0.025, 0, 0], (0.017, 0.018, 0.018), 1))

    # Lay concentric contours around a real opening in each nasal wing. The shared medial
    # edge follows the philtrum; the outside edge rolls back into the long bridge of the face.
    edge = [(0.141 * np.sin(a), 1.054 + 0.068 * np.cos(a)) for a in np.linspace(0, np.pi, 23)]
    edge += [(0, h) for h in np.linspace(0.986, 1.122, 11)[1:-1]]
    outer, nostril = [], []
    for width, h in edge:
        a = np.arctan2((h - 1.068 + 0.43 * (width - 0.079)) / 0.020, (width - 0.079) / 0.034)
        dx = 0.034 * np.cos(a)
        outer.append(
            [side * width, h, 1.201 - 0.066 * (width / 0.141) ** 2 - 0.017 * ((h - 1.054) / 0.068) ** 2]
        )
        nostril.append([side * (0.079 + dx), 1.068 + 0.02 * np.sin(a) - 0.43 * dx, 1.208 - 0.40 * dx])
    outer, nostril = np.array(outer), np.array(nostril)
    axis = np.array([side * 0.37, 0, 0.93])
    middle = nostril.mean(axis=0)
    rings = [
        outer - [0, 0, 0.06],
        outer,
        0.60 * outer + 0.40 * nostril + 0.005 * axis,
        0.20 * outer + 0.80 * nostril + 0.008 * axis,
        nostril,
        middle + 0.84 * (nostril - middle) - 0.016 * axis,
    ]
    # Repeat the seam vertex rather than capping across the nostril.
    wing = loft([np.vstack([ring, ring[0]]) for ring in rings], False)
    if wing.face_normals[2 * len(outer), 2] < 0:
        wing.invert()
    wing.update_faces(~np.all(abs(wing.triangles[:, :, 0]) < 1e-8, axis=1))
    nasal_wings.append(wing)
    bull.add(incised, loft([rings[-1], middle + 0.60 * (nostril - middle) - 0.029 * axis]))
    # The mouth cleft runs along the side of the jaw, under the overhanging nose pad.
    crease = [
        flank(side, h, d)
        for h, d in [(0.989, 1.026), (0.983, 1.065), (0.981, 1.108), (0.982, 1.151), (0.981, 1.171)]
    ]
    bull.add(incised, sweep(crease, [0.002, 0.004, 0.005, 0.004, 0.002], 7))
    # The fore hoof points back beneath the knee; the hind hoof folds forward.
    # Give each claw a flat sole and a bevel rising toward the fetlock.
    for ankle, depth, facing in [(0.337, -0.12, 1), (0.307, 0.115, -1)]:
        for toe in [-1, 1]:
            rings = []
            for length, height, width in [
                (0, 0.067, 0.038),
                (0.07, 0.108, 0.046),
                (0.128, 0.089, 0.042),
                (0.164, 0.042, 0.033),
            ]:
                rings.append(
                    [
                        (
                            side * (ankle + toe * (0.042 + 0.05 * length) + width * np.cos(a)),
                            0.168 + height * (0.5 + 0.5 * np.sin(a)),
                            depth + facing * length,
                        )
                        for a in angles(14)
                    ]
                )
            bull.add(stone, loft(rings))

# Weld the two nasal wings along the midline for one uninterrupted highlight across the pad.
pad = trimesh.util.concatenate(nasal_wings)
pad.merge_vertices()
bull.add(nose_stone, pad)

# Rubbed sandal strokes skip at the edges. The vermilion sits flush at their centre.
for i, width in enumerate([0.064, 0.082, 0.086]):
    for a, b in [(-width, -0.88 * width), (-0.79 * width, width)]:
        t = np.linspace(0, 1, 11)
        stroke = [
            surface((a + u * (b - a), 1.31 + i * 0.023 + 0.002 * np.sin(8 * u + i), 0.65), (0, 0, 1))
            for u in t
        ]
        bull.add(paste, sweep(stroke, 0.0020 + 0.005 * np.sin(np.pi * t), 6))
bull.add(kumkum, oval(surface((0, 1.343, 0.65), (0, 0, 1)), (0.012, 0.014, 0.006), 1))


# A carved saddle cloth follows the ribcage. Its raised selvedge and lozenge border
# catch grazing light even on the unpainted sides of the statue.
def cloth(a, t):
    z = -0.63 + 0.49 * t + 0.016 * np.cos(4 * a)
    direction = np.array([np.sin(a), np.cos(a), 0])
    return surface((0, 0.5, z), direction) + 0.008 * direction


arc = np.linspace(-1.87, 1.87, 47)
bull.add(stone, loft([[cloth(a, t) for a in arc] for t in np.linspace(0, 1, 9)], False))
for t in [0, 0.09, 0.91, 1]:
    bull.add(stone, sweep([cloth(a, t) for a in arc], 0.009, 8))
for s in [-1, 1]:
    bull.add(stone, sweep([cloth(s * 1.87, t) for t in np.linspace(0, 1, 17)], 0.017, 8))
    # Raised eight-petal roundel cut into each broad side of the saddle cloth.
    centre = cloth(s * 1.16, 0.51)
    normal = np.array([s * np.sin(1.16), np.cos(1.16), 0])
    for a in angles(8):
        rings = []
        for u, spread, relief in [
            (0.07, 0.02, 0.005),
            (0.49, 0.26, 0.018),
            (0.77, 0.23, 0.021),
            (1, 0.008, 0.008),
        ]:
            ring = []
            for v in angles(8):
                along = u * np.cos(a) - spread * np.cos(v) * np.sin(a)
                across = u * np.sin(a) + spread * np.cos(v) * np.cos(a)
                ring.append(
                    cloth(s * (1.16 + 0.25 * along), 0.51 + 0.215 * across)
                    + normal * (relief + 0.008 * np.sin(v))
                )
            rings.append(ring)
        bull.add(stone, loft(rings))
    bull.add(stone, oval(centre + normal * 0.012, (0.023, 0.026, 0.026), 1))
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

# Follow the haunch itself so the weight of the tail rests on the folded hock.
tail = [
    surface((0, h, d), (np.sin(a), 0, -np.cos(a)))
    for h, d, a in [
        (0.70, -0.56, 0.06),
        (0.63, -0.56, 0.44),
        (0.50, -0.60, 0.87),
        (0.393, -0.60, 1.19),
        (0.323, -0.56, 1.47),
        (0.29, -0.43, 1.57),
    ]
]
bull.add(stone, sweep(tail, [0.047, 0.042, 0.035, 0.029, 0.026, 0.028]))
tuft = [tail[-1], flank(1, 0.276, -0.39), flank(1, 0.257, -0.33), flank(1, 0.236, -0.27)]
bull.add(stone, sweep(tuft, [0.027, 0.042, 0.039, 0.006], 14))


def collar(a, height, stand=0.008):
    direction = np.array([np.cos(a), -0.45 * np.sin(a), np.sin(a)])
    return surface((0, height, 0.48), direction) + stand * direction


# Round mouldings and a row of pendant bells are carved from the same block.
for height, radius in [(0.72, 0.015), (0.753, 0.009), (0.90, 0.016), (0.94, 0.013)]:
    bull.add(stone, sweep([collar(a, height) for a in np.linspace(0, 2 * np.pi, 65)], radius, 8))


def hanging_bell(point, scale):
    profile = [
        (0, 0.012),
        (-0.013, 0.017),
        (-0.022, 0.027),
        (-0.051, 0.037),
        (-0.063, 0.048),
        (-0.072, 0.046),
        (-0.069, 0.028),
    ]
    return loft(
        [
            [point + scale * np.array([r * np.cos(a), h, r * np.sin(a)]) for a in angles(12)]
            for h, r in profile
        ]
    )


for a in angles(20):
    at = collar(a, 0.717, 0.019)
    bull.add(stone, hanging_bell(at, 0.79))
    bull.add(stone, oval(at + [0, -0.061, 0], (0.010, 0.013, 0.010), 1))

# Marigolds overlap around a separate cord. Scalloped petal tiers catch grazing light.
rng = np.random.default_rng(58)
for i, a in enumerate(angles(52)):
    direction = np.array([np.cos(a), -0.45 * np.sin(a), np.sin(a)])
    centre = collar(a, 0.833 + 0.005 * np.sin(5 * a), 0.022)
    tangent = np.array([-np.sin(a), 0, np.cos(a)])
    up = np.cross(tangent, direction)
    radius = rng.uniform(0.026, 0.035)
    phase = rng.uniform(0, 2 * np.pi)
    rings = []
    for w, h, twist in [(0.46, -0.45, 0), (1, 0.1, 0), (0.80, 0.66, 0.35), (0.34, 0.9, 0.5)]:
        ring = []
        for theta in angles(12):
            petal = np.cos(6 * theta)
            angle = theta + phase + twist
            ring.append(
                centre
                + radius
                * (
                    w * (1 + 0.16 * petal) * (np.cos(angle) * tangent + np.sin(angle) * up)
                    + (h + 0.09 * petal) * direction
                )
            )
        rings.append(ring)
    mat = flowers if i % 17 == 0 else orange if i % 13 in (4, 5, 6) else saffron
    bull.add(mat, loft(rings))
bull.add(brass, hanging_bell(collar(np.pi / 2, 0.714, 0.034), 1.18))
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
# A slight turn at the poll exposes the cheek and far nasal wing from the shrine aisle.
for mesh in scene.geometry.values():
    x, y, z = mesh.vertices.T.copy()
    turn = 0.25 * np.clip((y - 0.73) / 0.19, 0, 1) * np.clip((z - 0.20) / 0.24, 0, 1)
    mesh.vertices[:, 0] = x * np.cos(turn) + (z - 0.49) * np.sin(turn)
    mesh.vertices[:, 2] = 0.49 + (z - 0.49) * np.cos(turn) - x * np.sin(turn)
scene.export(sys.argv[1], include_normals=True)
