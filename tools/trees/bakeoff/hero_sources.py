"""Prepare the banyan scan and full-resolution coastal branch donor."""
import json
from pathlib import Path
import subprocess
import sys
from PIL import Image
from assets import fetch


def prepare(cache):
    tree = cache / "island"
    tree.mkdir(parents=True, exist_ok=True)
    files = json.loads(subprocess.check_output(["curl", "-fsSL", "https://api.polyhaven.com/files/island_tree_01"]))
    model = files["gltf"]["4k"]["gltf"]
    for name, entry in {**model["include"], "tree.gltf": model}.items():
        target = tree / name
        target.parent.mkdir(exist_ok=True)
        fetch(entry["url"], target, entry["md5"], "md5")
    alpha = files["leaves_alpha"]["4k"]["png"]
    fetch(alpha["url"], tree / "alpha.png", alpha["md5"], "md5")
    doc = json.loads((tree / "tree.gltf").read_text())
    leaves = doc["materials"][1]
    index = leaves["pbrMetallicRoughness"]["baseColorTexture"]["index"]
    image = doc["images"][doc["textures"][index]["source"]]
    rgba = Image.open(tree / image["uri"]).convert("RGBA")
    rgba.putalpha(Image.open(tree / "alpha.png").convert("L"))
    rgba.save(tree / "leaves.png")
    image["uri"] = "leaves.png"
    image["mimeType"] = "image/png"
    leaves.update(alphaMode="MASK", alphaCutoff=.35)
    # The Ficus supplies the scaffold. Keep only donor twigs and individual leaves.
    doc["meshes"][0]["primitives"] = doc["meshes"][0]["primitives"][1:]
    (tree / "crown.gltf").write_text(json.dumps(doc))
    fetch("https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-019/704d83ff28c84dd487ef7dbfdbcdf2fb.glb",
          cache / "trunk-scan.glb", "83712c200a731eb321d056e716f16ceb456472abb1f797476cc78892074db6b4")


if __name__ == "__main__":
    prepare(Path(sys.argv[1]))
