"""Build native block-compressed KTX2 arrays. Render orthographic portraits from the same sockets."""

import gzip
import json
import struct
import sys
from pathlib import Path

import ispc_texcomp as encoder
import numpy as np
from numba import njit
from PIL import Image


def ktx(path, layers, srgb, astc):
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
    for level in range(levels):
        width = max(1, size >> level)
        blob = bytearray()
        for layer in layers:
            pixels = np.asarray(layer.resize((width, width), Image.Resampling.LANCZOS))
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
        entries.append(struct.pack("<3Q", offset + pad, len(blob), len(blob)))
        payload.extend(blob)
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
        0,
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
scratch, out = map(Path, sys.argv[1:])
for species in ["banyan", "mango", "coconut"]:
    path = out / (species + ".json")
    info = json.loads(path.read_text())
    maps = {}
    for kind in ["color", "normal"]:
        layers = [
            Image.open(scratch / f"{species}-{i}-{kind}.png").convert("RGBA")
            for i in range(len(info["materials"]))
        ]
        maps[kind] = (
            layers
            if kind == "color"
            else [im.resize((256, 256), Image.Resampling.LANCZOS) for im in layers]
        )
    maps["portrait"], maps["relief"] = portraits(
        info, out, np.array([np.asarray(im) for im in maps["color"]])
    )
    for kind, layers in maps.items():
        for fmt in ["bc7", "astc"]:
            ktx(
                out / f"{species}-{kind}-{fmt}.ktx2",
                layers,
                kind in ["color", "portrait"],
                fmt == "astc",
            )
    path.write_text(json.dumps(info, separators=(",", ":")))
