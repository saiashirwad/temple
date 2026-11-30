"""Steel utility roadster, with rod brakes, a sprung leather saddle and rear carrier."""

import sys
import numpy as np
import trimesh
from mesh import Sculpture, angles, loft, material, oval, sweep

bike = Sculpture()
enamel = material("Bottle green enamel", "293F36", 0.30, 0.22)
rubber = material("Road rubber", "35302B", 0.86)
steel = material("Nickel plate", "BDB9A9", 0.28, 0.67)
leather = material("Oiled saddle leather", "664635", 0.50)
gold = material("Coach line", "D7B881", 0.45, 0.22)
red = material("Rear reflector", "AD3527", 0.22)


def tube(mat, points, r):
    bike.add(mat, sweep(points, r, 8))


def hoop(mat, x, y, z, radius, width, thickness, start=0, end=2 * np.pi):
    rings = [
        [
            (
                x + width * np.cos(t),
                y + (radius + thickness * np.sin(t)) * np.cos(a),
                z + (radius + thickness * np.sin(t)) * np.sin(a),
            )
            for t in angles(8)
        ]
        for a in np.linspace(start, end, 49)
    ]
    bike.add(mat, loft(rings))


for z in [-0.54, 0.56]:
    hoop(rubber, 0, 0.341, z, 0.322, 0.022, 0.019)
    hoop(steel, 0, 0.341, z, 0.302, 0.017, 0.009)
    tube(steel, [(-0.051, 0.341, z), (0.051, 0.341, z)], 0.022)
    for i, a in enumerate(angles(32)):
        side = (-1) ** i
        tube(
            steel,
            [
                (
                    side * 0.041,
                    0.341 + 0.023 * np.cos(a + 0.7 * side),
                    z + 0.023 * np.sin(a + 0.7 * side),
                ),
                (side * 0.005, 0.341 + 0.299 * np.cos(a), z + 0.299 * np.sin(a)),
            ],
            0.0022,
        )
    hoop(enamel, 0, 0.341, z, 0.362, 0.030, 0.009, -1.80, 0.97 if z > 0 else 1.62)
    for side in [-1, 1]:
        tube(
            steel,
            [
                (side * 0.049, 0.341, z),
                (side * 0.029, 0.341 + 0.36 * np.cos(-1.61), z + 0.36 * np.sin(-1.61)),
            ],
            0.003,
        )
crank = (0, 0.306, -0.084)
seat = (0, 0.831, -0.227)
head = (0, 0.811, 0.341)
tube(enamel, [crank, seat], 0.019)
tube(enamel, [seat, head], 0.017)
tube(enamel, [crank, (0, 0.69, 0.39)], 0.022)
tube(enamel, [(0, 0.68, 0.393), (0, 0.857, 0.323)], 0.025)
tube(gold, [(0.016, 0.837, -0.222), (0.016, 0.817, 0.34)], 0.0028)
for side in [-1, 1]:
    axle = (side * 0.053, 0.341, -0.54)
    tube(enamel, [seat, axle, (side * 0.046, 0.306, -0.084)], 0.011)
    tube(
        enamel,
        [
            (side * 0.03, 0.70, 0.39),
            (side * 0.045, 0.445, 0.47),
            (side * 0.052, 0.341, 0.56),
        ],
        [0.019, 0.014, 0.008],
    )
    tube(
        steel,
        [
            (side * 0.07, 0.35, -0.54),
            (side * 0.077, 0.74, -0.76),
            (side * 0.077, 0.74, -0.32),
            (side * 0.05, 0.365, -0.54),
        ],
        0.008,
    )
    tube(
        enamel,
        [
            (0, 0.749, -0.77),
            (side * 0.08, 0.749, -0.77),
            (side * 0.08, 0.749, -0.30),
            (0, 0.749, -0.30),
        ],
        0.011,
    )
for z in np.linspace(-0.73, -0.35, 5):
    tube(enamel, [(-0.08, 0.749, z), (0.08, 0.749, z)], 0.006)
# Enclosed chaincase, bright trim and opposed cranks.
bike.add(enamel, oval((0.054, 0.326, -0.30), (0.026, 0.089, 0.321)))
tube(gold, [(0.077, 0.348, -0.50), (0.081, 0.362, -0.17)], 0.003)
for side in [-1, 1]:
    y = 0.306 + side * 0.143
    tube(
        steel,
        [
            (side * 0.072, 0.306, -0.084),
            (side * 0.085, y, -0.085),
            (side * 0.134, y, -0.085),
        ],
        0.009,
    )
    bike.add(rubber, oval((side * 0.137, y, -0.085), (0.048, 0.016, 0.047)))
tube(steel, [seat, (0, 0.94, -0.256)], 0.015)
for s in [-1, 1]:
    a = np.linspace(0, 6 * np.pi, 39)
    tube(
        steel,
        [
            (
                s * 0.059 + 0.017 * np.cos(t),
                0.908 + 0.058 * t / (6 * np.pi),
                -0.313 + 0.017 * np.sin(t),
            )
            for t in a
        ],
        0.0035,
    )
bike.add(
    leather,
    loft(
        [
            [(w * np.cos(a), y + 0.021 * np.sin(a), z) for a in angles(16)]
            for z, w, y in [
                (-0.37, 0.060, 0.976),
                (-0.33, 0.091, 0.98),
                (-0.266, 0.079, 0.98),
                (-0.213, 0.042, 0.976),
                (-0.116, 0.020, 0.978),
            ]
        ]
    ),
)
tube(steel, [(0, 0.831, 0.332), (0, 1.022, 0.273), (0, 1.02, 0.345)], 0.015)
for s in [-1, 1]:
    tube(
        steel,
        [
            (0, 1.018, 0.344),
            (s * 0.122, 1.03, 0.344),
            (s * 0.205, 1.065, 0.30),
            (s * 0.23, 1.06, 0.21),
        ],
        0.012,
    )
    tube(rubber, [(s * 0.215, 1.062, 0.271), (s * 0.237, 1.06, 0.177)], 0.017)
    tube(
        steel,
        [
            (s * 0.185, 1.033, 0.249),
            (s * 0.15, 1.013, 0.332),
            (s * 0.027, 1.0, 0.345),
            (s * 0.028, 0.726, 0.426),
        ],
        0.0035,
    )
bike.add(red, oval((0, 0.53, -0.85), (0.024, 0.030, 0.012)))
tube(steel, [(-0.035, 0.31, -0.22), (-0.17, 0.014, -0.35), (-0.19, 0.01, -0.36)], 0.008)
scene = trimesh.Scene()
scene.graph.update(frame_to="Roadster", matrix=np.eye(4))
bike.install(scene, "Roadster")
scene.export(sys.argv[1], include_normals=True)
