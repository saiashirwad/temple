"""Compare the archived near scan with v2 against the original UV charts at donor resolution."""

import gzip
import json
from pathlib import Path
import subprocess
import sys
import struct
import zlib
import texture2ddecoder as decoder

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt

root = Path("public/hero-trees")
control = sys.argv[1]
resolution = 1024


def root_faces(read):
    asset = json.loads(read("banyan.json"))
    n = asset["parts"][0]["tiers"]["near"]["vertices"]
    data = gzip.decompress(read("base-near.bin"))
    vertices = np.frombuffer(data, "<f4", n * 9).reshape(-1, 9)
    faces = np.frombuffer(data, "<u4", offset=n * 36).reshape(-1, 3)
    return vertices[faces, 6:8]


def scan_uv(path):
    data = path.read_bytes()
    length = struct.unpack_from("<I", data, 12)[0]
    gltf = json.loads(data[20 : 20 + length])
    binary = data[28 + length :]

    def accessor(index, width):
        spec = gltf["accessors"][index]
        view = gltf["bufferViews"][spec["bufferView"]]
        dtype = {5126: "<f4", 5125: "<u4", 5123: "<u2"}[spec["componentType"]]
        step = np.dtype(dtype).itemsize
        return np.ndarray(
            (spec["count"], width),
            dtype=dtype,
            buffer=binary,
            offset=view.get("byteOffset", 0) + spec.get("byteOffset", 0),
            strides=(view.get("byteStride", step * width), step),
        )

    charts = []
    for mesh in gltf["meshes"]:
        for p in mesh["primitives"]:
            charts.append(
                accessor(p["attributes"]["TEXCOORD_0"], 2)[
                    accessor(p["indices"], 1).reshape(-1, 3)
                ]
            )
    return np.concatenate(charts)


original = scan_uv(Path(sys.argv[2]) / "tiers/near/base.glb")
mask = Image.new("L", (resolution, resolution))
draw = ImageDraw.Draw(mask)
for triangle in original:
    draw.polygon((triangle * resolution).ravel().tolist(), fill=255)
distance = distance_transform_edt(np.asarray(mask) == 0)

result = {}
for version, triangles in [
    (
        control,
        root_faces(
            lambda name: subprocess.check_output(
                ["git", "show", f"{control}:{root / name}"]
            )
        ),
    ),
    ("v2", root_faces(lambda name: (root / name).read_bytes())),
]:
    weights = np.random.default_rng(42).dirichlet(
        [1.0, 1.0, 1.0], size=(len(triangles), 32)
    )
    uv = np.einsum("ifc,icd->ifd", weights, triangles)
    xy = np.int32(np.clip(uv * resolution, 0, resolution - 1))
    outside = distance[xy[:, :, 1], xy[:, :, 0]]
    result[version] = {
        "triangles": len(triangles),
        "facesSamplingBeyondOneTexel": int((outside.max(axis=1) > 1).sum()),
        "maximumDistanceTexels": float(outside.max()),
    }
coverage = {}
for species, layer in [("banyan", 8), ("mango", 2), ("coconut", 2)]:
    for fmt in ["bc7", "astc"]:
        data = (root / f"{species}-near-color-{fmt}.ktx2").read_bytes()
        mips = {}
        for level in range(7):
            offset, length, _ = struct.unpack_from("<3Q", data, 80 + level * 24)
            side = 2048 >> level
            size = side * side
            raw = zlib.decompress(data[offset : offset + length])[
                layer * size : (layer + 1) * size
            ]
            rgba = (
                decoder.decode_bc7(raw, side, side)
                if fmt == "bc7"
                else decoder.decode_astc(raw, side, side, 4, 4)
            )
            alpha = np.frombuffer(rgba, np.uint8)[3::4]
            mips[str(side)] = round(float(np.mean(alpha >= 128)) * 100, 2)
        coverage[f"{species}-{fmt}"] = mips
print(json.dumps({"scanCharts": result, "leafCoveragePercent": coverage}, indent=2))
