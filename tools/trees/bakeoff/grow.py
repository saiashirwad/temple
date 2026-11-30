"""Seeded mesh bake in metres, Z up. No renderer dependencies."""
from dataclasses import dataclass, field
from math import cos, sin, tau
import numpy as np
from scipy.spatial import cKDTree


@dataclass(frozen=True)
class Form:
    radius: float
    spring: float  # height of first fork / palm crown
    depth: float
    leaders: int
    attraction_sites: int
    shoot_length: float
    pillars: bool = False


FORMS = {
    "mango": Form(4.9, 2.2, 5.8, 6, 900, .78),
    "banyan": Form(11, 3.6, 6.8, 11, 1800, 1.0, True),
    "coconut": Form(4.6, 11.8, 2.9, 23, 0, 0),
}
UP = np.array([0., 0., 1.])


def unit(v):
    return v / max(1e-10, np.linalg.norm(v))


def direction(angle):
    return np.array([cos(angle), sin(angle), 0.])


@dataclass
class Surface:
    verts: list = field(default_factory=list)
    faces: list = field(default_factory=list)
    uv: list = field(default_factory=list)
    shade: list = field(default_factory=list)

    def rows(self, points, uv, shade):
        start = len(self.verts)
        cols = len(points[0])
        self.verts.extend(np.reshape(points, (-1, 3)))
        self.uv.extend(np.reshape(uv, (-1, 2)))
        self.shade.extend([shade] * (len(points) * cols))
        for i in range(len(points) - 1):
            for j in range(cols - 1):
                a = start + i * cols + j
                self.faces.append((a, a + 1, a + cols + 1, a + cols))

    def tube(self, spine, radii, sides=8):
        points, uv = [], []
        travel = 0.
        for i, (p, radius) in enumerate(zip(spine, radii, strict=True)):
            tangent = unit(spine[min(i + 1, len(spine) - 1)] - spine[max(i - 1, 0)])
            # Parallel transport around curves so the seam follows the wood grain.
            axis = np.array([1., 0., 0.]) if i == 0 else axis
            if abs(axis @ tangent) > .98:
                axis = np.array([0., 1., 0.])
            axis = unit(axis - tangent * (axis @ tangent))
            side = np.cross(tangent, axis)
            ts = np.linspace(0, 1, sides + 1)
            points.append([p + radius * (cos(t * tau) * axis + sin(t * tau) * side) for t in ts])
            travel += np.linalg.norm(p - spine[max(0, i - 1)])
            uv.append([(t * max(1, round(tau * radii[0])), travel) for t in ts])
        self.rows(points, uv, 1.)

    def strip(self, spine, widths, side, fold, shade):
        points, uv = [], []
        for i, (p, width) in enumerate(zip(spine, widths, strict=True)):
            points.append([p - side * width, p + UP * width * fold, p + side * width])
            uv.append([(u, i / (len(spine) - 1)) for u in (0., .5, 1.)])
        self.rows(points, uv, shade)


def colonize(scaffold, parents, targets, step):
    """Runions et al. nearest attractor assignment, mean direction, kill radius."""
    for _ in range(70):
        nodes = np.array(scaffold)
        distance, nearest = cKDTree(nodes).query(targets)
        alive = distance > step * 1.6
        targets, distance, nearest = targets[alive], distance[alive], nearest[alive]
        influenced = distance < step * 7
        if not np.any(influenced):
            break
        ids = nearest[influenced]
        summed = np.zeros_like(nodes)
        np.add.at(summed, ids, (targets[influenced] - nodes[ids]) / distance[influenced, None])
        tips = np.flatnonzero(np.linalg.norm(summed, axis=1) > .001)
        parents.extend(tips)
        scaffold.extend(nodes[tips] + step * summed[tips] / np.linalg.norm(summed[tips], axis=1)[:, None])


def broadleaf(form, rng, hybrid, wood, foliage):
    radius = form.radius * rng.uniform(.91, 1.11) * (1.35 if form.pillars and hybrid else 1)
    fork = UP * form.spring
    nodes, parents = [fork], [-1]
    centers = []
    root_radius = .85 if form.pillars else .34
    wood.tube([UP * -.05, UP * .45, fork * .58, fork], [root_radius * 1.6, root_radius, root_radius * .9, root_radius * .76], 14)
    if hybrid and form.pillars:
        # Braided columns fuse around the host. Their feet spread beyond the stem.
        for i in range(13):
            angle = tau * i / 13 + rng.uniform(-.18, .18)
            foot = direction(angle) * rng.uniform(.9, 2.7)
            knee = foot * .63 + UP * rng.uniform(.28, .7)
            shoulder = direction(angle + .38) * .68 + UP * rng.uniform(2.1, 2.9)
            joint = fork + direction(angle + .7) * .55
            gauge = rng.uniform(.19, .37)
            wood.tube([foot, knee, shoulder, joint],
                      [gauge * 1.4, gauge * 1.17, gauge * .78, gauge * .51], 9)
    for i in range(form.leaders):
        ray = direction(tau * (i + rng.uniform(-.27, .27)) / form.leaders)
        reach = radius * rng.uniform(.53, .84)
        top = rng.uniform(.36, .65) * form.depth
        parent = 0
        for t in (.22, .46, .70, 1.):
            sweep = direction(np.arctan2(ray[1], ray[0]) + .31 * sin(t * 3.8 + i))
            point = fork + sweep * reach * t + UP * top * t ** .68
            nodes.append(point)
            parents.append(parent)
            parent = len(nodes) - 1
            if form.pillars and t in (.46, .70):
                base = point * [1, 1, 0] + direction(rng.uniform(0, tau)) * rng.uniform(.12, .6)
                thick = rng.uniform(.09, .32)
                if hybrid:
                    # Multiple adventitious roots follow one load-bearing pillar.
                    for strand in range(rng.integers(3, 8)):
                        a = rng.uniform(0, tau)
                        width = rng.uniform(.044, .17)
                        ts = np.linspace(0, 1, 7)
                        twist = [base * (1-u) + point * u + direction(a + 2.5*u) *
                                 (thick + .60 * (1-u)**7 + .10*sin(u*5 + a)) for u in ts]
                        wood.tube(twist, [width * (.7 + .8*(1-u)**3) for u in ts], 7)
                wood.tube([base, base + UP * .5, .48 * base + .52 * point, point],
                          [thick * 1.7, thick, thick * .76, thick * 1.12])
                for _ in range(3):
                    start = point + ray * rng.uniform(-.6, .5)
                    wood.tube([start - UP * rng.uniform(.8, point[2]), start], [.013, .032], 4)
        centers.append(nodes[-1])
    centers += [fork + UP * form.depth * .74]
    centers = np.array(centers)
    lobes = centers[rng.integers(len(centers), size=form.attraction_sites)]
    rays = rng.normal(size=lobes.shape)
    rays /= np.linalg.norm(rays, axis=1)[:, None]
    targets = lobes + rays * rng.random((len(lobes), 1)) ** (1 / 3) * [radius * .38, radius * .38, form.depth * .42]
    step = radius * .067
    colonize(nodes, parents, targets, step)
    load = np.ones(len(nodes))
    for idx in range(len(nodes) - 1, 0, -1):
        load[parents[idx]] += load[idx]
    radii = root_radius * .86 * (load / load[0]) ** .52
    for i, parent in enumerate(parents[1:], 1):
        wood.tube([nodes[parent], nodes[i]], [radii[i] * 1.17, radii[i]], 8 if radii[i] > .12 else 5)
    buds = np.array(nodes)[load <= (6 if hybrid else 3)]
    neighbors = cKDTree(buds)
    for origin in buds:
        sky = 1.
        if hybrid:
            near = buds[neighbors.query_ball_point(origin, step * 4)]
            sky = max(.44, 1 / (1 + .065 * sum(near[:, 2] > origin[2] + step * .3)))
        for _ in range(11 if hybrid else 9):
            ray = direction(rng.uniform(0, tau))
            side = np.cross(UP, ray)
            size = form.shoot_length * rng.uniform(.65, 1.25) * (1.55 if hybrid else 1)
            base = origin + rng.uniform(.05, .36) * ray
            angle = rng.uniform(-.55, .88)
            middle = base + size * .55 * (ray + UP * angle)
            end = base + size * (ray + UP * (angle - .26))
            side = unit(side + UP * rng.uniform(-.8, .8))
            foliage.strip([base, middle, end], [size * .32, size * .44, size * .35], side,
                          .35 if hybrid else .12, sky * rng.uniform(.79, 1.08))
    return len(nodes)


def palm(form, rng, hybrid, wood, foliage):
    bend = direction(rng.uniform(0, tau)) * rng.uniform(1.6, 3.2)
    spine = [UP * form.spring * t + bend * sin(t * 2.2) for t in np.linspace(0, 1, 17)]
    wood.tube(spine, [.19 + .085 * (1 - t) + .16 * np.exp(-t * 24) for t in np.linspace(0, 1, 17)], 14)
    count = form.leaders + (7 if hybrid else 0)
    for i in range(count):
        ray = direction(i * 2.39996 + rng.uniform(-.18, .18))
        side = np.cross(UP, ray)
        age = (i + .5) / count
        reach = form.radius * (.39 + .65 * sin(age * 2.1)) * rng.uniform(.86, 1.12)
        def center(t):
            return spine[-1] + reach * t * ray + UP * form.depth * ((1.5 - .75 * age) * sin(t * 2.1) - 1.65 * age * t*t)
        ts = np.linspace(0, 1, 13)
        wood.tube([center(t) for t in ts], [.052 * (1 - t) + .006 for t in ts], 5)
        blocks = 3 if hybrid else 6
        for j in range(blocks):
            times = np.linspace(j / blocks, (j + 1) / blocks, 7)
            widths = [.03 + .66 * sin(t * np.pi) ** .66 for t in times]
            foliage.strip([center(t) for t in times], widths, side, .44 if hybrid else .18,
                          rng.uniform(.85, 1.05) * (1 - .25 * age if hybrid else 1))
    return count


def generate(species, seed, hybrid):
    rng = np.random.default_rng(seed)
    wood, leaves = Surface(), Surface()
    build = palm if species == "coconut" else broadleaf
    work = build(FORMS[species], rng, hybrid, wood, leaves)
    return wood, leaves, work
