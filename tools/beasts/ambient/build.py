# /// script
# dependencies = ["numpy==2.5.5", "pillow==13.0.0", "scipy==1.18.1"]
# ///
"""Regenerate the original wildlife skins with uv run tools/beasts/ambient/build.py."""

from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation
from skin import Skin
from mammals import ground_mammal, langur
from birds import bird, flying_fox


def foot_cycle(s, leg, phase, stride, tracks):
    """Two-link sagittal IK. During stance the sole moves at -stride metres/cycle."""
    upper, knee, foot, side, front = leg
    hip, hinge, ankle = [s.origins[s.bones.index(name)][1:] for name in leg[:3]]
    a, b = hinge - hip, ankle - hinge
    l1, l2 = np.linalg.norm(a), np.linalg.norm(b)
    rest = np.arctan2(a[1], a[0]), np.arctan2(b[1], b[0])
    contact = 0.44
    t = (phase + (0.5 if side > 0 else 0) + (0.38 if front else 0)) % 1
    swing = np.clip((t - contact) / (1 - contact), 0, 1)
    dz = np.where(
        t < contact, contact * 0.5 - t, contact * (swing - 0.5) - np.sin(swing * 2 * np.pi) / (2 * np.pi)
    )
    y = ankle[0] - hip[0] + stride * 0.12 * np.sin(np.pi * swing) ** 2
    z = ankle[1] - hip[1] + stride * dz
    d = np.hypot(y, z)
    direction = np.unwrap(np.arctan2(z, y))
    sign = np.sign(a[0] * b[1] - a[1] * b[0])
    acos = lambda x: np.arccos(np.clip(x, -1, 1))
    first = direction - sign * acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))
    second = direction + sign * acos((l2 * l2 + d * d - l1 * l1) / (2 * l2 * d))
    for name, angles in [
        (upper, first - rest[0]),
        (knee, second - first - (rest[1] - rest[0])),
        (foot, rest[1] - second),
    ]:
        tracks[name, "rotation"] = Rotation.from_euler("x", angles[:, None]).as_quat()


def animate(s, name, seconds):
    times = np.linspace(0, seconds, 41)
    phase = times / seconds
    wave = np.sin(phase * 2 * np.pi)
    tracks = {}

    def rotation(bone, axis, angle):
        tracks[bone, "rotation"] = Rotation.from_euler(
            axis, np.broadcast_to(angle, phase.shape)[:, None]
        ).as_quat()

    if name == "withdraw":
        for leg in s.legs:
            foot_cycle(s, leg, phase, 0.72 if s.species == "muntjac" else 0.40, tracks)
        rotation("neck", "x", 0.12 + 0.055 * np.cos(phase * 4 * np.pi))
    elif name == "browse":
        rotation("neck", "x", 0.77 + 0.25 * wave)
        rotation("head", "x", 0.13 + 0.16 * np.sin(phase * 4 * np.pi))
    elif name == "sniff":
        rotation("neck", "x", 0.37 + 0.13 * wave)
        rotation("head", "y", 0.24 * wave)
    elif name == "probe":
        dip = (0.5 + 0.5 * wave) ** 3
        rotation("neck", "x", 0.22 + 0.95 * dip)
        rotation("head", "x", 0.20 + 0.50 * dip)
        rotation("body", "x", 0.08 * dip)
    elif name == "roost":
        rotation("neck", "x", 0.16 + 0.06 * wave)
        rotation("hand-1", "x", 0.045 * wave)
    elif name in ("circle", "climb"):
        for side in (-1, 1):
            rotation("arm" + str(side), "z", side * (0.10 + (0.66 if name == "circle" else 0.84) * wave))
            rotation("wrist" + str(side), "z", side * (-0.22 + 0.32 * np.sin(phase * 2 * np.pi - 0.85)))
        rotation("neck", "x", -0.11 + 0.06 * wave)
    elif name == "alert":
        rotation("neck", "x", -0.17 + 0.02 * wave)
        rotation("head", "y", 0.37 * wave)
    elif name == "watch":
        rotation("head", "y", 0.68 * wave)
    else:
        rotation("neck", "x", 0.012 * wave)
    if "tail" in s.bones:
        rotation("tail", "y", (0.025 if name == "freeze" else 0.12) * wave)
        rotation("tip", "y", 0.035 * np.sin(phase * 2 * np.pi - 0.5))
    if s.species == "muntjac":
        for side in (-1, 1):
            rotation("ear" + str(side), "y", side * (0.14 + (0.29 if name == "alert" else 0.11) * wave))
    s.tracks[name] = times, tracks


def main():
    specs = [
        ("muntjac", ground_mammal, [("freeze", 2), ("browse", 3.8), ("alert", 2.1), ("withdraw", 1)]),
        ("civet", ground_mammal, [("freeze", 2), ("sniff", 2.1), ("withdraw", 1)]),
        ("langur", langur, [("freeze", 2), ("roost", 4.3), ("alert", 2.4)]),
        ("lapwing", bird, [("freeze", 2), ("probe", 2.5)]),
        ("owlet", bird, [("freeze", 2), ("watch", 3.8)]),
        ("flying-fox", flying_fox, [("circle", 0.48), ("climb", 0.38)]),
    ]
    directory = Path(__file__).resolve().parents[3] / "public/beasts"
    for species, sculpt, clips in specs:
        for variant in range(2):
            s = Skin(species, variant)
            sculpt(s)
            if variant:
                # The broader individual's skeleton follows its coat envelope.
                proportions = np.array([1.10, 1 if hasattr(s, "legs") else 0.96, 1])
                s.points = np.asarray(s.points) * proportions
                s.origins = [at * proportions for at in s.origins]
            for name, duration in clips:
                animate(s, name, duration)
            s.save(directory / (species + ("-b" if variant else "") + ".glb"))


if __name__ == "__main__":
    main()
