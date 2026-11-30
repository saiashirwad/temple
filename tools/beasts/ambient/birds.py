import numpy as np
from mammals import axial, dark_eye


def bird(s):
    owl = s.species == "owlet"
    if owl:
        trunk = [
            (-0.109, 0.119, 0.015, 0.018),
            (-0.078, 0.133, 0.048, 0.060),
            (-0.031, 0.139, 0.066, 0.081),
            (0.01, 0.148, 0.072, 0.087),
            (0.046, 0.168, 0.060, 0.072),
            (0.052, 0.196, 0.041, 0.032),
        ]
        skull = [
            (-0.038, 0.218, 0.036, 0.039),
            (-0.017, 0.226, 0.068, 0.054),
            (0.018, 0.228, 0.075, 0.059),
            (0.050, 0.222, 0.067, 0.052),
            (0.066, 0.217, 0.046, 0.034),
            (0.073, 0.216, 0.018, 0.019),
            (0.074, 0.217, 0.003, 0.005),
        ]
    else:
        trunk = [
            (-0.132, 0.182, 0.01, 0.014),
            (-0.095, 0.187, 0.042, 0.039),
            (-0.039, 0.19, 0.06, 0.055),
            (0.017, 0.195, 0.065, 0.067),
            (0.053, 0.209, 0.049, 0.058),
            (0.064, 0.248, 0.021, 0.031),
        ]
        skull = [
            (0.038, 0.237, 0.030, 0.045),
            (0.054, 0.259, 0.032, 0.043),
            (0.067, 0.285, 0.04, 0.040),
            (0.091, 0.291, 0.038, 0.037),
            (0.115, 0.285, 0.029, 0.027),
            (0.127, 0.28, 0.016, 0.015),
        ]
    neck = (0, trunk[-2][1], trunk[-2][0])
    s.bone("neck", "body", neck)
    s.bone("head", "neck", (0, skull[1][1], skull[1][0]))
    axial(s, trunk, "body", ["body"] * 4 + ["neck", "neck"])
    axial(s, skull, "portrait", ["neck", "head"] + ["head"] * (len(skull) - 2))
    s.tile("wing")
    for side in (-1, 1):
        # Overlapping primaries narrow into a folded point beyond the coverts.
        for j in range(5):
            x = 0.032 + j * 0.005
            z = -0.158 + j * 0.009 if owl else -0.183 + j * 0.009
            y = 0.060 + j * 0.002 if owl else 0.125 + j * 0.002
            s.loft(
                [
                    (side * x, y, z, 0.002, 0.004),
                    (side * (x + 0.006), y + 0.012, z + 0.051, 0.009, 0.008),
                    (side * 0.058, y + 0.040, -0.013, 0.012, 0.011),
                    (side * 0.048, y + 0.054, 0.018, 0.009, 0.008),
                ],
                "wing",
                "body",
                9,
            )
        s.loft(
            [
                (side * 0.045, y + 0.014, -0.107, 0.004, 0.007),
                (side * 0.055, y + 0.029, -0.07, 0.014, 0.025),
                (side * 0.061, y + 0.047, -0.015, 0.018, 0.037),
                (side * 0.053, y + 0.055, 0.022, 0.017, 0.030),
                (side * 0.032, y + 0.044, 0.045, 0.003, 0.004),
            ],
            "wing",
        )
        x = side * (0.026 if owl else 0.029)
        if owl:
            leg = [
                (x, 0.088, 0.013, 0.016, 0.018),
                (x, 0.054, 0.004, 0.012, 0.013),
                (x, 0.017, 0.018, 0.008, 0.009),
            ]
        else:
            leg = [
                (x, 0.153, 0.002, 0.011, 0.014),
                (x, 0.094, -0.016, 0.006, 0.006),
                (x, 0.074, -0.013, 0.0045, 0.005),
                (x, 0.016, 0.002, 0.0045, 0.004),
            ]
        s.loft(leg, "#b49d70" if owl else "#cba744", "body", 9)
        _, _, z, _, _ = leg[-1]
        for dx, dz in [(-0.019, 0.03), (0, 0.043), (0.018, 0.029)] + ([(0, -0.023)] if owl else []):
            s.loft(
                [
                    (x, 0.016, z, 0.004, 0.005),
                    (x + dx * 0.7, 0.008, z + dz * 0.7, 0.003, 0.003),
                    (x + dx, 0.004, z + dz, 0.001, 0.001),
                ],
                "#b8a16a",
                "body",
                7,
            )
    if owl:
        axial(
            s,
            [
                (0.060, 0.213, 0.009, 0.011),
                (0.079, 0.211, 0.014, 0.012),
                (0.086, 0.202, 0.006, 0.008),
                (0.0895, 0.191, 0.002, 0.002),
            ],
            "#b5a17a",
            "head",
            10,
        )
    else:
        axial(
            s,
            [(0.116, 0.282, 0.012, 0.011), (0.137, 0.281, 0.012, 0.009), (0.16, 0.277, 0.006, 0.006)],
            "#bc463a",
            "head",
            10,
        )
        axial(s, [(0.158, 0.277, 0.006, 0.006), (0.181, 0.273, 0.001, 0.002)], "#302a27", "head", 10)


def flying_fox(s):
    s.bone("neck", "body", (0, 0.008, 0.084))
    s.bone("head", "neck", (0, 0.026, 0.133))
    axial(
        s,
        [
            (-0.18, -0.012, 0.019, 0.023),
            (-0.146, -0.004, 0.047, 0.050),
            (-0.08, 0, 0.060, 0.062),
            (0.021, 0.009, 0.066, 0.07),
            (0.082, 0.011, 0.058, 0.062),
            (0.129, 0.019, 0.047, 0.042),
        ],
        "body",
        ["body"] * 4 + ["neck", "head"],
    )
    axial(
        s,
        [
            (0.102, 0.029, 0.033, 0.036),
            (0.129, 0.037, 0.046, 0.047),
            (0.156, 0.039, 0.046, 0.042),
            (0.183, 0.029, 0.034, 0.029),
            (0.22, 0.021, 0.022, 0.018),
            (0.236, 0.022, 0.014, 0.013),
        ],
        "portrait",
        "head",
    )
    s.tile("wing")

    for side in (-1, 1):
        s.loft(
            [
                (side * 0.032, 0.055, 0.132, 0.016, 0.010),
                (side * 0.042, 0.080, 0.127, 0.02, 0.009),
                (side * 0.052, 0.104, 0.119, 0.010, 0.006),
                (side * 0.053, 0.113, 0.116, 0.002, 0.002),
            ],
            "#47372e",
            "head",
        )
        dark_eye(s, side, (0.039, 0.048, 0.169), 0.008)
        arm, wrist = "arm" + str(side), "wrist" + str(side)
        s.bone(arm, "body", (side * 0.046, 0.014, 0.062))
        s.bone(wrist, arm, (side * 0.332, 0.028, 0.142))
        # The armature follows elongated digits. Each membrane bay bows between
        # its spars and has a concave trailing edge, narrowing towards the tip.
        palm = np.array([side * 0.332, 0.028, 0.142])
        rays = np.array(
            [
                (side * 0.047, 0.014, 0.063),
                (side * 0.030, -0.034, -0.190),
                (side * 0.22, -0.020, -0.195),
                (side * 0.415, -0.012, -0.126),
                (side * 0.563, 0.002, -0.033),
                (side * (0.735 + 0.022 * s.variant), 0.012, 0.087),
            ]
        )
        first_vertex = len(s.points)
        for j, (left, right) in enumerate(zip(rays, rays[1:])):
            apex = len(s.points)
            s.vertex(palm, (0, 0.5), {wrist: 1}, s.tile("wing"))
            for r in range(1, 7):
                t = r / 6
                for k in range(7):
                    f = k / 6
                    edge = left * (1 - f) + right * f
                    p = palm * (1 - t) + edge * t
                    p[2] += 0.034 * t * t * np.sin(f * np.pi)
                    p[1] += 0.014 * t * np.sin(f * np.pi) + 0.017 * np.sin(t * np.pi)
                    s.vertex(p, (t, f), {arm: 1}, s.tile("wing"))
                    n = len(s.points) - 1
                    if k:
                        faces = [(apex, n, n - 1)] if r == 1 else [(n - 8, n - 7, n), (n - 8, n, n - 1)]
                        s.triangles.extend(faces if side > 0 else [tri[::-1] for tri in faces])
            if j:
                mid = (palm + left) * 0.5
                mid[1] += 0.017
                s.loft(
                    [(*palm, 0.004, 0.004), (*mid, 0.003, 0.003), (*left, 0.001, 0.001)],
                    "#756356",
                    wrist,
                    8,
                )
        s.loft(
            [
                (side * 0.029, 0.013, 0.058, 0.012, 0.014),
                (side * 0.158, 0.028, 0.007, 0.014, 0.014),
                (*palm, 0.012, 0.014),
                (*rays[-1], 0.001, 0.002),
            ],
            "#5f4939",
            [arm, arm, wrist, wrist],
            10,
        )
        s.loft(
            [
                (*palm, 0.006, 0.006),
                (side * 0.346, 0.038, 0.164, 0.005, 0.005),
                (side * 0.345, 0.042, 0.175, 0.002, 0.002),
            ],
            "#665443",
            wrist,
            8,
        )
        # Digit rods and the adjoining membrane use the same spatial envelope.
        for vertex in range(first_vertex, len(s.points)):
            reach = abs(s.points[vertex][0])
            hand = np.clip((reach - 0.235) / 0.16, 0, 1)
            root = np.clip((0.12 - reach) / 0.085, 0, 1)
            s.joints[vertex] = [0, s.bones.index(arm), s.bones.index(wrist), 0]
            s.weights[vertex] = [root, 1 - hand - root, hand, 0]
        s.loft(
            [
                (side * 0.033, -0.011, -0.12, 0.018, 0.018),
                (side * 0.041, -0.027, -0.164, 0.010, 0.011),
                (side * 0.034, -0.034, -0.203, 0.005, 0.006),
            ],
            "#463932",
            "body",
            9,
        )
