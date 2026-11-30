"""Pressed-steel step-through scooter, Y up. Detachable wheels rotate about X."""

import sys
import numpy as np
import trimesh
from mesh import Sculpture, angles, loft, material, mould, oval, sweep

body = Sculpture()
paint = material("Lagoon enamel", "538C91", 0.30, 0.22)
silver = material("Brushed alloy", "A9ABA2", 0.33, 0.65)
cream = material("Ivory piping", "E8D7AE", 0.42)
rubber = material("Tyre and grips", "29292B", 0.84)
saddle = material("Stitched saddle", "4E3530", 0.62)
head = material("Ribbed headlamp", "F5DDB0", 0.18, 0.18, [0.38, 0.30, 0.18])
red = material("Stop lens", "B32822", 0.22, 0.08, [0.24, 0.012, 0.008])
amber = material("Turn lenses", "CB751B", 0.25)

# Separate pressings of the tapering cowls leave a shadow line around the engine.
body.add(
    paint,
    mould(
        [
            (0.31, 0.14, 0.31, -0.35),
            (0.40, 0.22, 0.40, -0.38),
            (0.55, 0.246, 0.45, -0.37),
            (0.66, 0.207, 0.40, -0.36),
            (0.71, 0.15, 0.35, -0.35),
        ]
    ),
)
body.add(cream, mould([(0.695, 0.175, 0.394, -0.35), (0.71, 0.177, 0.394, -0.35)]))
body.add(
    saddle,
    mould(
        [
            (0.704, 0.175, 0.39, -0.35),
            (0.735, 0.185, 0.40, -0.35),
            (0.782, 0.178, 0.385, -0.33),
            (0.796, 0.154, 0.355, -0.32),
        ]
    ),
)


# The shield folds back around both knees, rolling directly into the floorboard.
def shield_section(y, w, z, bow):
    xs = np.linspace(-1, 1, 19)
    face = [(x * w, y, z - bow * x * x) for x in xs]
    return face + [(x, y, z - 0.023) for x, y, z in reversed(face)]


shield = [
    (0.32, 0.18, 0.12, 0.04),
    (0.35, 0.195, 0.35, 0.08),
    (0.43, 0.20, 0.47, 0.12),
    (0.66, 0.245, 0.55, 0.13),
    (0.88, 0.235, 0.50, 0.105),
    (0.96, 0.193, 0.47, 0.08),
    (0.975, 0.15, 0.465, 0.06),
]
body.add(paint, loft([shield_section(*row) for row in shield]))
for s in [-1, 1]:
    body.add(cream, sweep([(s * w, y, z - bow) for y, w, z, bow in shield], 0.007, 8))
body.add(rubber, mould([(0.308, 0.167, 0.29, 0.15), (0.335, 0.18, 0.30, 0.15)]))
for x in np.linspace(-0.14, 0.14, 6):
    body.add(silver, sweep([(x, 0.339, -0.06), (x, 0.339, 0.32)], 0.004, 6))

# Rolled front mudguard has a hollow wheel arch.
arc = np.linspace(-1.18, 1.40, 23)
body.add(
    paint,
    loft(
        [
            [
                (
                    0.081 * np.cos(t),
                    0.25 + (0.277 + 0.032 * np.sin(t)) * np.cos(a),
                    0.62 + (0.277 + 0.032 * np.sin(t)) * np.sin(a),
                )
                for t in angles(16)
            ]
            for a in arc
        ]
    ),
)
for s in [-1, 1]:
    body.add(
        silver,
        sweep(
            [(s * 0.064, 0.25, 0.62), (s * 0.066, 0.49, 0.58), (s * 0.04, 0.70, 0.52)],
            [0.022, 0.025, 0.026],
            10,
        ),
    )
    body.add(paint, oval((s * 0.168, 0.52, -0.405), (0.094, 0.148, 0.382)))
    for i in range(4):
        body.add(
            rubber,
            sweep(
                [
                    (s * 0.244, 0.53 + i * 0.017, -0.41),
                    (s * (0.25 - i * 0.004), 0.53 + i * 0.017, -0.57 + i * 0.018),
                ],
                0.006,
                6,
            ),
        )
    body.add(
        silver,
        sweep(
            [
                (s * 0.13, 0.745, -0.60),
                (s * 0.185, 0.80, -0.76),
                (s * 0.14, 0.80, -0.81),
                (0, 0.8, -0.83),
            ],
            0.012,
        ),
    )
body.add(rubber, oval((0.116, 0.289, -0.514), (0.062, 0.076, 0.305)))
body.add(silver, oval((0.167, 0.30, -0.53), (0.027, 0.052, 0.24)))
body.add(
    paint,
    mould(
        [
            (0.89, 0.064, 0.065, 0.48),
            (1.015, 0.072, 0.070, 0.49),
            (1.035, 0.10, 0.09, 0.52),
        ]
    ),
)
body.add(paint, oval((0, 1.06, 0.525), (0.185, 0.081, 0.106)))
body.add(silver, oval((0, 1.066, 0.604), (0.110, 0.070, 0.041)))
body.add(head, oval((0, 1.067, 0.621), (0.098, 0.058, 0.032)))
for x in np.linspace(-0.072, 0.072, 7):
    body.add(
        cream,
        sweep(
            [(x, 1.041, 0.646 - 1.1 * x * x), (x, 1.086, 0.646 - 1.1 * x * x)],
            0.0025,
            5,
        ),
    )
for s in [-1, 1]:
    body.add(
        rubber, sweep([(s * 0.165, 1.057, 0.524), (s * 0.312, 1.046, 0.467)], 0.022)
    )
    body.add(
        silver,
        sweep(
            [
                (s * 0.156, 1.085, 0.51),
                (s * 0.184, 1.20, 0.50),
                (s * 0.245, 1.28, 0.50),
            ],
            0.007,
        ),
    )
    body.add(paint, oval((s * 0.25, 1.285, 0.51), (0.066, 0.043, 0.019)))
    body.add(silver, oval((s * 0.25, 1.285, 0.499), (0.062, 0.039, 0.012)))
    body.add(amber, oval((s * 0.166, 0.856, 0.476), (0.025, 0.041, 0.021)))
body.add(red, oval((0, 0.623, -0.792), (0.093, 0.041, 0.029)))
body.add(cream, mould([(0.46, 0.087, 0.012, -0.785), (0.539, 0.087, 0.012, -0.79)]))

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
    rubber,
    [
        (-0.035, 0.145),
        (-0.051, 0.18),
        (-0.048, 0.226),
        (-0.028, 0.249),
        (0.028, 0.249),
        (0.048, 0.226),
        (0.051, 0.18),
        (0.035, 0.145),
    ],
)
turned(
    silver,
    [
        (-0.044, 0.03),
        (-0.031, 0.12),
        (-0.046, 0.14),
        (-0.040, 0.16),
        (0.040, 0.16),
        (0.046, 0.14),
        (0.031, 0.12),
        (0.044, 0.03),
    ],
)
for s in [-1, 1]:
    wheel.add(paint, oval((s * 0.044, 0, 0), (0.026, 0.063, 0.063)))
    for a in angles(5):
        wheel.add(
            rubber,
            oval(
                (s * 0.039, 0.104 * np.sin(a), 0.104 * np.cos(a)),
                (0.006, 0.017, 0.020),
                1,
            ),
        )
scene = trimesh.Scene()
scene.graph.update(frame_to="Frame", matrix=np.eye(4))
body.install(scene, "Frame")
for name, z in [("wheel-front", 0.62), ("wheel-rear", -0.52)]:
    scene.graph.update(
        frame_to=name, matrix=trimesh.transformations.translation_matrix((0, 0.249, z))
    )
    wheel.install(scene, name)
scene.export(sys.argv[1], include_normals=True)
