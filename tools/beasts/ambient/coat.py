"""Original sRGB paint. U follows the centreline, V wraps from crown to belly."""

import numpy as np
from PIL import Image
from pathlib import Path
from scipy.ndimage import gaussian_filter


def rgb(hex_color):
    return np.array(list(bytes.fromhex(hex_color)), dtype=float)


def mix(a, b, weight):
    return a + np.clip(weight, 0, 1)[..., None] * (b - a)


def paint(species, variant, pigment, size):
    cells = ["muntjac", "civet", "langur", "lapwing", "owlet", "flying-fox"]
    cell = cells.index(species)
    if (pigment == "body" and cell < 3) or (pigment == "wing" and cell >= 3):
        with Image.open(Path(__file__).with_name("coat-studies.jpg")) as study:
            span = study.width // 3
            x, y = cell % 3 * span, cell // 3 * span
            sample = np.array(study.crop((x, y, x + span, y + span)))
        v, u = np.mgrid[0 : 1 : complex(size), 0 : 1 : complex(size)]
        # Mirror the lateral plate at the spine and belly, ending on guard hair.
        along = 1 - u * 0.94 if variant else u * 0.96
        down = (1 - np.cos(v * np.pi * 2)) * 0.5
        colors = sample[(down * (span - 1)).astype(int), (along * (span - 1)).astype(int)]
        # Pelage varies between a charcoal and a sun-bleached mantle, and
        # between warm and slate-brown feather coverts.
        tints = [
            (0.83, 0.84, 0.80),
            (0.92, 0.86, 0.74),
            (0.72, 0.76, 0.82),
            (0.82, 0.91, 0.76),
            (0.86, 0.92, 1.0),
            (0.77, 0.82, 0.85),
        ]
        return Image.fromarray(np.uint8(colors * (tints[cell] if variant else 0.97)))
    if pigment == "ear" and species in ("muntjac", "civet"):
        # Place the concha inside the pinna and wrap dark guard hairs over its rim.
        with Image.open(Path(__file__).with_name("head-studies.jpg")) as study:
            source = np.array(study.crop((cell * 512, 0, (cell + 1) * 512, 512)))
        v, u = np.mgrid[0 : 1 : complex(size), 0 : 1 : complex(size)]
        levels = np.array([0, 0.24, 0.52, 0.77, 1])
        if species == "muntjac":
            left = [38, 20, 11, 10, 19]
            right = [60, 69, 66, 53, 27]
            base, tip = 105, 8
        else:
            left = [94, 79, 82, 94, 107]
            right = [115, 124, 125, 121, 112]
            base, tip = 112, 13
        across = 0.5 + 0.49 * np.sin(v * np.pi * 2)
        px = np.interp(u, levels, left) * (1 - across) + np.interp(u, levels, right) * across
        py = base + (tip - base) * u
        sample = source[(py * 512 / 300).astype(int), (px * 512 / 300).astype(int)]
        back = 0.76 + 0.13 * (1 - np.cos(v * np.pi * 2))
        return Image.fromarray(np.uint8(sample * back[..., None] * [0.79, 0.74, 0.71]))
    if pigment == "portrait":
        with Image.open(Path(__file__).with_name("head-studies.jpg")) as study:
            x, y = cell % 3 * 512, cell // 3 * 512
            photo = np.array(
                study.crop((x, y, x + 512, y + 512)).resize((size, size), Image.Resampling.LANCZOS),
                dtype=float,
            )
            if species == "muntjac":
                photo *= [0.79, 0.69, 0.76]
            if variant and species == "langur":
                photo *= [0.86, 0.84, 0.77]
            if variant and species == "owlet":
                photo *= [0.85, 0.91, 0.98]
            return Image.fromarray(np.uint8(photo))
    rng = np.random.default_rng(501 + variant * 37 + sum(map(ord, species + pigment)))
    v, u = np.mgrid[0 : 1 : complex(size), 0 : 1 : complex(size)]
    a = v * np.pi * 2
    dorsal = np.cos(a)
    grain = rng.normal(0, 1, u.shape)
    fibres = gaussian_filter(grain, (0.53, 2.8))
    mottle = gaussian_filter(grain, 4) * 11
    dark, cream = rgb("302a27"), rgb("e1d8bf")

    if pigment.startswith("#"):
        color = rgb(pigment[1:])
    elif species == "muntjac":
        color = mix(
            rgb(["785244", "6d463a"][variant]), rgb(["996948", "8f624c"][variant]), (1 - dorsal) * 0.65
        )
        color = mix(color, rgb("cfb99b"), (-dorsal - 0.68) * 3)
        if pigment == "tail":
            color = mix(color, cream, (-dorsal + 0.25) * 2)
        elif pigment == "leg":
            color = mix(rgb("845a40"), rgb("694931"), u * 0.75)
    elif species == "civet":
        color = mix(rgb("928771"), rgb("d0c5ac"), (1 - dorsal) * 0.43)
        if pigment == "tail":
            color = mix(color, dark, np.clip(np.cos(u * np.pi * 13 + 0.45 * dorsal) * 6 + 0.6, 0, 1))
        else:
            color = mix(color, dark, u * u)
    elif species == "lapwing":
        color = mix(rgb("7d7054"), cream, (-dorsal - 0.05) * 4)
    elif species == "owlet":
        # Map real feather directions around the breast. The lower edge of
        # the head study includes the speckled breast beneath the facial disc.
        with Image.open(Path(__file__).with_name("head-studies.jpg")) as study:
            feathers = np.array(study.crop((558, 924, 974, 1019)))
        lateral = np.sin(a) * 0.46 + 0.5
        color = feathers[(u * 94).astype(int), (lateral * 415).astype(int)]
        if variant:
            color = color * [0.85, 0.91, 0.98]
    else:
        color = mix(rgb("3f302c"), rgb("67432e"), (1 - dorsal) * 0.35)
        if pigment == "body":
            color = mix(
                color, rgb(["b07642", "a56638"][variant]), np.clip((u - 0.51) * 6, 0, 1) * (1 - 0.37 * u)
            )
    detail = 3 * grain + 17 * fibres + 4 * mottle
    return Image.fromarray(np.uint8(np.clip(color + detail[..., None], 0, 255)))


# Photo-space profiles at each sculpted cross-section. Inset the silhouette
# so hair at the outline filters into the nape instead of the backdrop.
profiles = {
    "muntjac": [
        (63, 126, 210),
        (80, 93, 222),
        (109, 81, 229),
        (164, 95, 234),
        (206, 130, 239),
        (257, 196, 245),
        (281, 223, 245),
    ],
    "civet": [
        (47, 93, 191),
        (75, 89, 187),
        (115, 61, 201),
        (175, 106, 201),
        (233, 171, 218),
        (277, 204, 222),
    ],
    "lapwing": [
        (24, 149, 192),
        (43, 101, 190),
        (77, 35, 158),
        (122, 24, 134),
        (162, 43, 124),
        (193, 89, 122),
    ],
    "flying-fox": [
        (73, 105, 202),
        (96, 94, 221),
        (133, 95, 224),
        (170, 109, 230),
        (224, 170, 232),
        (264, 198, 222),
    ],
}


def face_uv(species, point, section, dorsal):
    if species in ("langur", "owlet"):
        x, y, z = point
        if species == "langur":
            # The brow ridge, nasal bridge and mouth occupy the centre of the mane.
            px = 150 + x * 1080
            py = 155 - (y - 0.555) * 1060
            py *= np.clip((z + 0.015) / 0.11, 0, 1)
        else:
            px = 150 + x * 1770
            py = 108 - (y - 0.226) * 1780
            py *= np.clip((z + 0.006) / 0.048, 0, 1)
    else:
        rows = profiles[species]
        px, top, bottom = [np.interp(section, np.arange(len(rows)), vals) for vals in zip(*rows)]
        py = top + (bottom - top) * (0.5 - 0.5 * dorsal)
    return np.clip([px / 300, py / 300], 0.008, 0.992)
