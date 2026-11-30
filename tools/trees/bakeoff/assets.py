"""Fetch pinned CC BY meshes and CC0 bark into the scratch directory."""
import hashlib
import io
import json
from pathlib import Path
import struct
import subprocess
import sys

import numpy as np
from PIL import Image

MODELS = {
    "mango": ("022/4b186052228d43d8b3fbb63213677de8", "055e4cb9b5c1edb12830d21d1f74d1bbeb8db39054751e7793b8e918e2ac9683"),
    "coconut": ("004/26e787f2ff2e4c0fb004c3b0210805a3", "df749a540d2766dd10cc822b0017eeb03166a46e91c573c13c2d9f8f44a912d3"),
    "ficus": ("126/2a0dbcdf8f5d48f5ad79987c7a8170ce", "52766306e1024c688a2044e2356febd6b64b98f88271ac3963907016ddc33403"),
}


def fetch(url, path, digest, algorithm="sha256"):
    if not path.exists() or hashlib.new(algorithm, path.read_bytes()).hexdigest() != digest:
        subprocess.run(["curl", "--fail", "--location", "--retry", "3", url, "-o", str(path)], check=True)
    if hashlib.new(algorithm, path.read_bytes()).hexdigest() != digest:
        raise ValueError(f"Checksum mismatch for {path}")


def glb(path):
    with path.open("rb") as f:
        f.seek(12)
        length, _ = struct.unpack("<II", f.read(8))
        doc = json.loads(f.read(length))
        f.read(8)
        return doc, f.read()


def embedded(doc, data, index):
    view = doc["bufferViews"][doc["images"][index]["bufferView"]]
    start = view.get("byteOffset", 0)
    return data[start:start + view["byteLength"]]


def spray(path, material_index):
    doc, data = glb(path)
    mat = doc["materials"][material_index]
    texture = (mat["pbrMetallicRoughness"]["baseColorTexture"] if "pbrMetallicRoughness" in mat
               else mat["extensions"]["KHR_materials_pbrSpecularGlossiness"]["diffuseTexture"])
    source = doc["textures"][texture["index"]]["source"]
    im = Image.open(io.BytesIO(embedded(doc, data, source))).convert("RGBA")
    if im.getchannel("A").getextrema() == (255, 255):
        rgb = np.asarray(im)[:, :, :3]
        im.putalpha(Image.fromarray((rgb.max(axis=2) > 18).astype("uint8") * 255))
    return im.crop(im.getbbox())


def cluster(species, original):
    # Compose a fork with tips facing outwards. Keep the palm's parallel pinnae.
    size = 1024
    atlas = Image.new("RGBA", (size, size))
    if species == "coconut":
        for i in range(4):
            length = 280
            width = int(860 * (1 - 0.16 * i))
            part = original.resize((width, length), Image.Resampling.LANCZOS)
            atlas.alpha_composite(part, ((size - width) // 2, max(0, 744 - i * 245)))
    else:
        for x, y, width, angle in [(0.35, .66, .62, 63), (.68, .49, .63, -25),
                                   (.36, .28, .56, 62), (.61, .17, .36, 0)]:
            part = original.resize((int(size * width), int(size * width)), Image.Resampling.LANCZOS)
            part = part.rotate(angle, Image.Resampling.BICUBIC, expand=True)
            atlas.alpha_composite(part, (int(x * size - part.width / 2), int(y * size - part.height / 2)))
    return atlas


def prepare(cache):
    cache.mkdir(exist_ok=True, parents=True)
    for name, (key, sha) in MODELS.items():
        url = f"https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-{key}.glb"
        fetch(url, cache / f"{name}.glb", sha)
    for species, model, material in [("mango", "mango", 2), ("coconut", "coconut", 2), ("banyan", "ficus", 4)]:
        source = spray(cache / f"{model}.glb", material)
        source.resize((512, 512), Image.Resampling.LANCZOS).save(cache / f"{species}-shoot.png")
        cluster(species, source).save(cache / f"{species}-cluster.png")
    for bark in ["japanese_camphor_bark", "palm_bark"]:
        files = json.loads(subprocess.check_output(["curl", "-fsSL", f"https://api.polyhaven.com/files/{bark}"]))
        for kind, suffix in [("Diffuse", "color"), ("nor_gl", "normal")]:
            file = files[kind]["1k"]["jpg"]
            fetch(file["url"], cache / f"{bark}-{suffix}.jpg", file["md5"], "md5")


if __name__ == "__main__":
    prepare(Path(sys.argv[1]))
