"""CPU seconds per prepared near mesh. Exclude fetches, render and scene setup."""
from pathlib import Path
from statistics import median
from time import process_time
import json
import sys

import bpy
from render import build, HEIGHT, METHODS

cache = Path(sys.argv[1]).resolve()
cost = {}
for species in HEIGHT:
    cost[species] = {}
    for method in METHODS:
        runs = []
        for _ in range(3):
            bpy.ops.wm.read_factory_settings(use_empty=True)
            start = process_time()
            build(cache, method, species, 42)
            runs.append(round(process_time() - start, 3))
        cost[species][method] = {"runs_cpu_s": runs, "median_cpu_s": median(runs)}
baseline = json.loads((cache / "current-generation.json").read_text())
for species, runs in baseline.items():
    cost[species]["current"]["generator_cpu_s"] = runs
Path(sys.argv[2]).write_text(json.dumps(cost, indent=2) + "\n")
