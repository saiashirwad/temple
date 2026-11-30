"""Assemble reference crops and full, equal-scale renders without auto-framing."""
from pathlib import Path
import json
import sys
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[3]
SPECIES = ["mango", "coconut", "banyan"]
METHODS = {"current": "Current", "growth": "Seeded growth", "asset": "Artist mesh", "hybrid": "Hybrid"}
BG = "#15201e"
WHITE = "#f1f4eb"


def text(draw, xy, value, size, fill=WHITE):
    draw.text(xy, value, font=ImageFont.load_default(size=size), fill=fill, stroke_width=0)


def photograph(species):
    image = Image.open(ROOT / f"docs/captures/tree-realism/plates/{species}.webp").convert("RGB")
    # PR 22's 940px plate has a 356px photo inset at x=8. Remove letterboxing.
    photo = image.crop((8, 45, 364, 321))
    background = photo.getpixel((0, 0))
    import numpy as np
    pixels = np.asarray(photo).astype(float)
    visible = (abs(pixels - background).max(axis=2) > 33).mean(axis=1) > .25
    ys = np.flatnonzero(visible)
    return photo.crop((0, max(0, ys[0]-1), photo.width, min(photo.height, ys[-1]+2)))


def plate(frames, output, name, title, views, width):
    height = width * 3 // 4
    gutter = 10
    reference = int(width * .84)
    x = reference + 2 * gutter
    starts = [x + i * (width + gutter) for i in range(4)]
    band = 34
    top = 94
    image = Image.new("RGB", (starts[-1] + width + gutter, top + 3 * (height + band + gutter)), BG)
    draw = ImageDraw.Draw(image)
    text(draw, (gutter, 8), title, 30)
    text(draw, (gutter, 54), "Field photograph", 22)
    for left, label in zip(starts, METHODS.values(), strict=True):
        text(draw, (left, 54), label, 22)
    for row, (species, distance, light) in enumerate(views):
        y = top + row * (height + band + gutter)
        text(draw, (gutter, y), f"{species.capitalize()}   /   {distance} m   /   {light}", 20, "#bbd6bf")
        y += band
        photo = ImageOps.contain(photograph(species), (reference, height))
        image.paste(photo, (gutter + (reference - photo.width)//2, y + (height-photo.height)//2))
        for left, key in zip(starts, METHODS, strict=True):
            frame = Image.open(frames / f"{species}-{key}-{distance}-{light}.png")
            image.paste(frame.resize((width, height), Image.Resampling.LANCZOS), (left, y))
    image.save(output / f"{name}.webp", quality=92, method=6)


if __name__ == "__main__":
    frames, output = map(Path, sys.argv[1:])
    output.mkdir(exist_ok=True, parents=True)
    for distance in [8, 50]:
        for light in ["day", "night"]:
            title = ("Walking distance" if distance == 8 else "Distant silhouette") + (" in daylight" if light == "day" else " by torch and moonlight")
            plate(frames, output, f"{distance}-{light}", title, [(s, distance, light) for s in SPECIES], 560)
    plate(frames, output, "comparison", "Kerala tree methods at walking height",
          [("mango", 8, "day"), ("coconut", 8, "day"), ("banyan", 8, "night")], 360)
    stats = {s: {m: json.loads((frames / f"{s}-{m}.json").read_text()) for m in METHODS} for s in SPECIES}
    (output / "specimens.json").write_text(json.dumps(stats, indent=2) + "\n")
