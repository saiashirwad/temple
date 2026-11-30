"""Test 183 different bakes of one generator, with a repeatability control."""
import argparse
import hashlib
import json
import numpy as np
from grow import FORMS, generate


def sample(species, seed, hybrid):
    wood, foliage, _ = generate(species, seed, hybrid)
    points = np.concatenate((wood.verts, foliage.verts)).astype("<f4")
    return hashlib.sha256(points.tobytes()).hexdigest(), 2 * (len(wood.faces) + len(foliage.faces))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("method", choices=("growth", "hybrid"))
    parser.add_argument("species", choices=FORMS)
    args = parser.parse_args()
    hybrid = args.method == "hybrid"
    builds = [sample(args.species, seed, hybrid) for seed in range(61)]
    hashes, costs = zip(*builds)
    assert builds[42] == sample(args.species, 42, hybrid)
    assert len(set(hashes)) == len(builds)
    print(json.dumps(dict(method=args.method, species=args.species, unique=len(set(hashes)),
                          repeat_seed=42, min_triangles=min(costs), max_triangles=max(costs))))
