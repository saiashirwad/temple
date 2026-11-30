"""Build native block-compressed KTX2 arrays. Render orthographic portraits from the same sockets."""

import gzip
import json
import struct
import sys
import zlib
from concurrent.futures import ThreadPoolExecutor
from scipy import ndimage
from pathlib import Path

import ispc_texcomp as encoder
import numpy as np
from numba import njit
from PIL import Image, ImageDraw


def resize_data(image, size):
    # Roughness/depth in A is independent data. RGBA resizing would premultiply XYZ by it.
    return Image.merge(
        "RGBA",
        [c.resize((size, size), Image.Resampling.LANCZOS) for c in image.split()],
    )


def preserve_coverage(alpha, fraction):
    if fraction <= 0 or fraction >= 1 or alpha.size < 4:
        return alpha
    # Match the base level's fraction above the cutout threshold.
    histogram = np.bincount(alpha.ravel(), minlength=256)
    cutoff = np.searchsorted(
        histogram.cumsum(), round(alpha.size * (1 - fraction)), side="right"
    )
    return np.uint8(np.minimum(255, alpha.astype(float) * 127.5 / max(1, cutoff)))


def ktx(path, layers, srgb, astc, masks=None):
    size = layers[0].width
    levels = size.bit_length()
    # KHR_DF_MODEL_ASTC or BC7, one 128-bit data sample per 4x4 block.
    model = 162 if astc else 134
    fmt = (157 if astc else 145) + int(srgb)
    dfd = struct.pack(
        "<IIHH4B4B8B",
        44,
        0,
        2,
        40,
        model,
        1,
        2 if srgb else 1,
        0,
        3,
        3,
        0,
        0,
        16,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
    ) + struct.pack("<HBB4BII", 0, 127, 0, 0, 0, 0, 0, 0, 0xFFFFFFFF)
    payload = bytearray()
    directory = []
    start = 80 + levels * 24
    coverage = [np.mean(np.asarray(im.getchannel("A")) >= 128) for im in layers]
    for level in range(levels):
        width = max(1, size >> level)
        blob = bytearray()
        for i, layer in enumerate(layers):
            if level == 0:
                pixels = np.asarray(layer)
            elif srgb:
                pixels = np.array(
                    layer.resize((width, width), Image.Resampling.LANCZOS)
                )
                if masks and masks[i]:
                    pixels[:, :, 3] = preserve_coverage(pixels[:, :, 3], coverage[i])
            else:
                pixels = np.asarray(resize_data(layer, width))
            if width < 4:
                pixels = np.pad(
                    pixels, ((0, 4 - width), (0, 4 - width), (0, 0)), mode="edge"
                )
            side = max(4, width)
            image = encoder.RGBASurface(pixels.tobytes(), side, side)
            blob.extend(
                encoder.compress_blocks_astc(image, ASTC)
                if astc
                else encoder.compress_blocks_bc7(image, BC7)
            )
        directory.append(blob)
    entries = []
    for blob in reversed(directory):
        offset = start + len(dfd) + len(payload)
        pad = -offset % 16
        payload.extend(bytes(pad))
        encoded = zlib.compress(blob, 5)
        entries.append(struct.pack("<3Q", offset + pad, len(encoded), len(blob)))
        payload.extend(encoded)
    header = struct.pack(
        "<13I2Q",
        fmt,
        1,
        size,
        size,
        0,
        len(layers),
        1,
        levels,
        3,
        start,
        len(dfd),
        0,
        0,
        0,
        0,
    )
    path.write_bytes(
        b"\xabKTX 20\xbb\r\n\x1a\n"
        + header
        + b"".join(reversed(entries))
        + dfd
        + payload
    )


@njit
def raster(vertices, triangles, colors, side, up, eye, span, centre, size):
    screen = np.empty((len(vertices), 3))
    for i in range(len(vertices)):
        v = vertices[i, :3] - centre
        screen[i] = (
            (np.dot(v, side) / span + 0.5) * size,
            (0.5 - np.dot(v, up) / span) * size,
            np.dot(v, eye),
        )
    z = np.full((size, size), -1e9)
    color = np.zeros((size, size, 4), np.uint8)
    detail = np.zeros_like(color)
    for a, b, c in triangles:
        x, y, h = screen[a]
        dx, dy, hb = screen[b] - screen[a]
        ex, ey, hc = screen[c] - screen[a]
        cross = dx * ey - dy * ex
        if abs(cross) < 1e-8:
            continue
        layer = int(vertices[a, 8])
        for py in range(
            max(0, int(min(y, y + dy, y + ey))),
            min(size, int(max(y, y + dy, y + ey)) + 1),
        ):
            for px in range(
                max(0, int(min(x, x + dx, x + ex))),
                min(size, int(max(x, x + dx, x + ex)) + 1),
            ):
                u = ((px + 0.5 - x) * ey - (py + 0.5 - y) * ex) / cross
                v = (dx * (py + 0.5 - y) - dy * (px + 0.5 - x)) / cross
                depth = h + hb * u + hc * v
                if u < 0 or v < 0 or u + v > 1 or depth <= z[py, px]:
                    continue
                w = 1 - u - v
                tu = (
                    int(
                        (
                            (
                                vertices[a, 6] * w
                                + vertices[b, 6] * u
                                + vertices[c, 6] * v
                            )
                            % 1
                        )
                        * 512
                    )
                    % 512
                )
                tv = (
                    int(
                        (
                            (
                                vertices[a, 7] * w
                                + vertices[b, 7] * u
                                + vertices[c, 7] * v
                            )
                            % 1
                        )
                        * 512
                    )
                    % 512
                )
                sample = colors[layer, tv, tu]
                if sample[3] < 100:
                    continue
                z[py, px] = depth
                color[py, px] = sample
                n = vertices[a, 3:6] * w + vertices[b, 3:6] * u + vertices[c, 3:6] * v
                if np.dot(n, eye) < 0:
                    n = -n
                detail[py, px, :3] = (
                    n / max(1e-6, np.linalg.norm(n)) * 0.5 + 0.5
                ) * 255
                detail[py, px, 3] = max(0, min(255, (depth / span + 0.5) * 255))
    return color, detail


def portraits(info, out, colors):
    vertices, faces, count = [], [], 0
    for part in info["parts"]:
        data = gzip.decompress((out / (part["name"] + "-mid.bin")).read_bytes())
        n = part["tiers"]["mid"]["vertices"]
        mesh = np.frombuffer(data, "<f4", n * 9).reshape(-1, 9).astype(float)
        indices = np.frombuffer(data, "<u4", offset=n * 36).reshape(-1, 3)
        for x, y, z, sx, sy, sz, a in part["sockets"]:
            v = mesh.copy()
            rotation = np.array(
                [[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]
            )
            v[:, :3] = (v[:, :3] * [sx, sy, sz]) @ rotation.T + [x, y, z]
            v[:, 3:6] = (v[:, 3:6] / [sx, sy, sz]) @ rotation.T
            faces.append(indices + count)
            vertices.append(v)
            count += len(v)
    mesh, faces = np.concatenate(vertices), np.concatenate(faces)
    centre = (mesh[:, :3].max(0) + mesh[:, :3].min(0)) * 0.5
    span = np.linalg.norm(mesh[:, :3] - centre, axis=1).max() * 2.04
    info.update(centre=centre.tolist(), span=span)
    result = [[], []]
    for elev in [0, np.deg2rad(25)]:
        for az in np.arange(8) * np.pi / 4:
            side = np.array([np.cos(az), 0, -np.sin(az)])
            eye = np.array(
                [np.sin(az) * np.cos(elev), np.sin(elev), np.cos(az) * np.cos(elev)]
            )
            for images, raw in zip(
                result,
                raster(
                    mesh,
                    faces,
                    colors,
                    side,
                    np.cross(eye, side),
                    eye,
                    span,
                    centre,
                    256,
                ),
            ):
                images.append(
                    Image.fromarray(raw).resize((128, 128), Image.Resampling.LANCZOS)
                )
    return result


BC7 = encoder.BC7EncSettings.from_profile("alpha_fast")
ASTC = encoder.ASTCEncSettings.from_profile("alpha_fast", 4, 4)


def root_padding(out, size):
    # Use the original scan triangles to locate UV islands, independently of their painted colour.
    meshes = json.loads((out / "banyan.json").read_text())["parts"][0]
    n = meshes["tiers"]["near"]["vertices"]
    data = gzip.decompress((out / "base-near.bin").read_bytes())
    uv = np.frombuffer(data, "<f4", n * 9).reshape(-1, 9)[:, 6:8] * size
    faces = np.frombuffer(data, "<u4", offset=n * 36).reshape(-1, 3)
    mask = Image.new("L", (size, size))
    draw = ImageDraw.Draw(mask)
    for tri in uv[faces]:
        draw.polygon(tri.flatten().tolist(), fill=255)
    return ndimage.distance_transform_edt(
        np.asarray(mask) == 0, return_distances=False, return_indices=True
    )


def load_channel(path, size, fallback):
    if path.exists():
        with Image.open(path) as im:
            return im.convert("RGBA").resize((size, size), Image.Resampling.LANCZOS)
    return Image.new("RGBA", (size, size), fallback)


def materials(scratch, out, species, info, size):
    colors, surfaces = [], []
    for i, mat in enumerate(info["materials"]):

        def load(kind, default):
            return load_channel(scratch / f"{species}-{i}-{kind}.png", size, default)

        color = load("color", "white")
        normal = load("normal", (128, 128, 255, 255))
        orm = load("orm", "white")
        ao = load("ao", "white").getchannel("R")
        rough = orm.getchannel("G").point(lambda v: v * mat["roughness"])
        surface = Image.merge(
            "RGBA", [normal.getchannel("R"), normal.getchannel("G"), ao, rough]
        )
        if species == "mango" and mat["leaf"]:
            px = np.asarray(color)[:, :, :3]
            color.putalpha(Image.fromarray(np.uint8(px.max(axis=2) > 18) * 255))
        if species == "banyan" and i == 0:
            nearest = root_padding(out, size)
            color = Image.fromarray(np.asarray(color)[tuple(nearest)])
            surface = Image.fromarray(np.asarray(surface)[tuple(nearest)])
        colors.append(color)
        surfaces.append(surface)
    return colors, surfaces


def encode(out, name, layers, srgb, masks=None):
    with ThreadPoolExecutor(2) as pool:
        list(
            pool.map(
                lambda fmt: ktx(
                    out / f"{name}-{fmt}.ktx2", layers, srgb, fmt == "astc", masks
                ),
                ["bc7", "astc"],
            )
        )


scratch, out = map(Path, sys.argv[1:])
for species in ["banyan", "mango", "coconut"]:
    path = out / (species + ".json")
    info = json.loads(path.read_text())
    masks = [m["leaf"] for m in info["materials"]]
    for tier, size in [("mid", 1024), ("near", 2048)]:
        colors, surfaces = materials(scratch, out, species, info, size)
        encode(out, f"{species}-{tier}-color", colors, True, masks)
        encode(out, f"{species}-{tier}-surface", surfaces, False)
        if tier == "mid":
            lookup = np.array(
                [
                    np.array(im.resize((512, 512), Image.Resampling.LANCZOS))
                    for im in colors
                ]
            )
            pigment, relief = portraits(info, out, lookup)
            encode(out, species + "-portrait", pigment, True)
            encode(out, species + "-relief", relief, False)
    path.write_text(json.dumps(info, separators=(",", ":")))

# Share a native 4K Poly Haven micro-surface between all three species.
size = 2048
color = load_channel(scratch / "detail-color.jpg", size, "white")
normal = load_channel(scratch / "detail-normal.jpg", size, "white")
orm = load_channel(scratch / "detail-orm.jpg", size, "white")
detail = Image.merge(
    "RGBA",
    [
        normal.getchannel("R"),
        normal.getchannel("G"),
        color.convert("L"),
        orm.getchannel("G"),
    ],
)
encode(out, "bark-detail", [detail], False)
