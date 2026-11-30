"""Make matched engine plates and retain the original Cycles camera in the third column."""

import json
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps, ImageFont

captures, cache, target = map(Path, sys.argv[1:4])
previous = Path(sys.argv[4]) if len(sys.argv) > 4 else None
target.mkdir(parents=True, exist_ok=True)
views = {
    "town": ("Town", "hero/overlook-landmark-night.png"),
    "bridge-path": ("Bridge path", "hero/near-8-night.png"),
    "tree-overlook": ("Hilltop overlook", "hero/overlook-landmark-night.png"),
    "tree-mango": ("Mango", "frames/mango-asset-8-night.png"),
    "tree-coconut": ("Coconut", "frames/coconut-asset-8-night.png"),
    "tree-roots": ("Torch at the bridge banyan", "hero/habitat-night.png"),
    "tree-leaves": ("Outer banyan shoot", "hero/leaf-landmark.png"),
}
font = ImageFont.load_default(size=21)
width, height = 720, 405
for name, (title, original) in views.items():
    plate = Image.new("RGB", (3 * width, height + 44), "#11151b")
    labels = ["Main", "Engine slice v2", "Cycles reference"]
    paths = [captures / f"{method}-{name}.png" for method in ["main", "slice"]] + [
        cache / original
    ]
    for i, (label, path) in enumerate(zip(labels, paths)):
        image = ImageOps.contain(
            Image.open(path).convert("RGB"), (width, height), Image.Resampling.LANCZOS
        )
        plate.paste(
            image,
            (width * i + (width - image.width) // 2, 44 + (height - image.height) // 2),
        )
        ImageDraw.Draw(plate).text(
            (width * i + 12, 9), title + "  /  " + label, font=font, fill="white"
        )
    plate.save(target / (name + ".webp"), quality=92, method=6)

if previous:
    for name in ["tree-roots", "tree-leaves"]:
        crop = (192, 64, 768, 448)
        plate = Image.new("RGB", (1152, 428), "#11151b")
        for i, (directory, label) in enumerate(
            [(previous, "Engine slice v1"), (captures, "Engine slice v2")]
        ):
            plate.paste(
                Image.open(directory / f"slice-{name}.png").crop(crop), (i * 576, 44)
            )
            ImageDraw.Draw(plate).text(
                (i * 576 + 12, 9), label, font=font, fill="white"
            )
        plate.save(target / f"{name}-repair.webp", lossless=True, method=6)

# The offline bake-off has no moving World capture. Show both archived mango distances.
w, h = 480, 270
still = Image.new("RGB", (w, h), "#11151b")
for i, distance in enumerate([50, 8]):
    img = ImageOps.contain(
        Image.open(cache / f"frames/mango-asset-{distance}-night.png").convert("RGB"),
        (w // 2, h),
    )
    still.paste(img, (i * w // 2 + (w // 2 - img.width) // 2, (h - img.height) // 2))
    ImageDraw.Draw(still).text(
        (i * w // 2 + 10, h - 35), f"{distance} m", font=font, fill="white"
    )
still.save(captures / "walk-offline.png")
header = Image.new("RGB", (3 * w, 36), "#11151b")
for i, label in enumerate(
    ["Main / W held", "Engine slice v2 / W held", "Cycles / mango reference stills"]
):
    ImageDraw.Draw(header).text((w * i + 10, 4), label, font=font, fill="white")
header.save(captures / "walk-header.png")
subprocess.run(
    [
        "ffmpeg",
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-i",
        str(captures / "main-tree-walk.webm"),
        "-i",
        str(captures / "slice-tree-walk.webm"),
        "-loop",
        "1",
        "-i",
        str(captures / "walk-offline.png"),
        "-loop",
        "1",
        "-i",
        str(captures / "walk-header.png"),
        "-filter_complex",
        "[0:v]fps=20,scale=480:270[a];[1:v]fps=20,scale=480:270[b];[a][b][2:v]hstack=inputs=3:shortest=1[c];[3:v][c]vstack=shortest=1",
        "-t",
        "16",
        "-c:v",
        "libvpx-vp9",
        "-pix_fmt",
        "yuv420p",
        "-b:v",
        "0",
        "-crf",
        "34",
        "-an",
        str(target / "walk.webm"),
    ],
    check=True,
)

trace = {}
for path in sorted(captures.glob("*.json")):
    record = json.loads(path.read_text())
    if isinstance(record, list):
        trace[path.stem] = record
        continue
    fields = record.pop("fields")
    trace[path.stem] = {
        **record,
        "state": {
            key: fields.get(key)
            for key in [
                "mode",
                "at",
                "yaw",
                "torch",
                "scale",
                "boot",
                "heroTrees",
                "gpuMs",
            ]
        },
    }
(target / "measurements.json").write_text(json.dumps(trace, indent=2) + "\n")
