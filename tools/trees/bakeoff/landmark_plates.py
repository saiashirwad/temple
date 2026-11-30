"""Arrange the matched captures; retain the complete walking views at full size."""
import json
from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageFont, ImageOps

from plates import photograph


def grid(path, rows, width, height):
    gap, label = 8, 36
    cols = len(rows[0])
    sheet = Image.new("RGB", (cols*(width+gap)+gap, len(rows)*(height+label+gap)+gap), "#13201d")
    draw = ImageDraw.Draw(sheet)
    for i, row in enumerate(rows):
        for j, (name, item) in enumerate(row):
            image = item if isinstance(item, Image.Image) else Image.open(item)
            thumb = ImageOps.contain(image, (width, height), Image.Resampling.LANCZOS)
            x, y = gap+j*(width+gap), gap+i*(height+label+gap)
            draw.text((x, y+2), name, fill="#eef1e7", font=ImageFont.load_default(size=21))
            sheet.paste(thumb, (x+(width-thumb.width)//2, y+label+(height-thumb.height)//2))
    sheet.save(path, quality=94, method=6)


def plates(cache, out, old):
    frames = cache/"hero"
    png = lambda name: frames/f"{name}.png"
    for phase in ("day", "night"):
        Image.open(png(f"habitat-{phase}")).save(out/f"walk-{phase}.webp", quality=94)
    grid(out/"banyan.webp", [
        [("Field reference", photograph("banyan")), ("Current / torch", old/"banyan-current-8-night.png"),
         ("Hybrid / torch", old/"banyan-hybrid-8-night.png"), ("Scanned landmark / torch", png("near-8-night"))],
        [("Artist mesh / day", old/"banyan-asset-8-day.png"), ("Current / day", old/"banyan-current-8-day.png"),
         ("Hybrid / day", old/"banyan-hybrid-8-day.png"), ("Scanned landmark / day", png("near-8-day"))]], 480, 360)
    grid(out/"leaves.webp", [
        [("Current", png("leaf-current")), ("Seeded growth", png("leaf-growth")), ("Artist mesh", png("leaf-asset"))],
        [("Hybrid", png("leaf-hybrid")), ("Scanned landmark", png("leaf-landmark")),
         ("Production foreground / supplied crop", Image.open(out/"production.webp").crop((660, 625, 1240, 870)))]], 600, 425)
    grid(out/"overlook.webp", [
        [("Current broadleaves / day", png("overlook-current-day")), ("Landmark tiers / day", png("overlook-landmark-day"))],
        [("Current broadleaves / night", png("overlook-current-night")), ("Landmark tiers / night", png("overlook-landmark-night"))]],
         1152, 720)
    grid(out/"lod.webp", [
        [("8 m / near", png("near-8-day")), ("28 m / mid", png("stream-28-day")), ("50 m / far", png("stream-50-day"))],
        [("8 m / near / torch", png("near-8-night")), ("50 m / forced near / moon", png("near-50-night")),
         ("50 m / far / moon", png("stream-50-night"))]], 560, 420)
    grid(out/"blade.webp", [[("Same 24-triangle blade / front light", png("blade-front")),
         ("Same blade / back light", png("blade-back"))]], 800, 460)
    grid(out/"decision.webp", [
        [("Walking height / daylight", png("habitat-day")), ("Walking height / torch", png("habitat-night"))],
        [("Foreground blade / scanned material", png("blade-front")), ("Canopy from above / streamed tiers", png("overlook-landmark-day"))]
    ], 700, 450)
    grid(out/"crown.webp", [[("Full near mesh / 25° from above", png("crown-mesh")),
         ("Side-only impostor", png("crown-side")), ("Elevated impostor", png("crown-elevated"))]], 720, 480)
    grid(out/"leaf-maps.webp", [[("4K scanned colour", cache/"island/leaves.png"),
         ("4K leaf normals", cache/"island/textures/island_tree_01_leaves_nor_gl_4k.jpg"),
         ("4K silhouette mask", cache/"island/alpha.png")]], 480, 480)
    traces = {p.stem: json.loads(p.read_text()) for p in sorted(frames.glob("*.json"))}
    traces["far_atlas_bytes"] = {p.name: p.stat().st_size for p in (cache/"tiers/far").glob("*.png")}
    traces["prepare_cpu_seconds"] = json.loads((cache/"tiers/prepare-cpu.json").read_text())
    (out/"inventory.json").write_text(json.dumps(traces, indent=2)+"\n")


if __name__ == "__main__":
    cache, out, old = map(Path, sys.argv[1:])
    out.mkdir(exist_ok=True, parents=True)
    plates(cache, out, old)
