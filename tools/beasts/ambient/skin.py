"""Closed anatomical cross-sections, joint weights and a single UV atlas per skin."""

from io import BytesIO
import json
import struct

import numpy as np
from PIL import Image
from scipy.interpolate import PchipInterpolator

from coat import paint, face_uv


class Skin:
    def __init__(self, species, variant):
        self.species, self.variant = species, variant
        self.points, self.uv, self.triangles, self.weights, self.joints = [], [], [], [], []
        self.bones, self.parents, self.origins = [], [], []
        self.tiles, self.seams, self.tracks = {}, [], {}
        self.atlas = Image.new("RGB", (512, 512))
        self.bone("body", None, (0, 0, 0))

    def bone(self, name, parent, origin):
        self.bones.append(name)
        self.parents.append(parent)
        self.origins.append(np.array(origin, dtype=float))
        return name

    def tile(self, paint_id):
        if paint_id not in self.tiles:
            i = len(self.tiles)
            # Three large islands for the coat, head and wing/tail. Smaller islands
            # share the last quadrant, including iris, claws and inner pinnae.
            if i < 3:
                x, y, size = i % 2 * 256, i // 2 * 256, 256
            else:
                j = i - 3
                assert j < 16
                x, y, size = 256 + j % 4 * 64, 256 + j // 4 * 64, 64
            self.atlas.paste(paint(self.species, self.variant, paint_id, size), (x, y))
            self.tiles[paint_id] = (x, y, size)
        return self.tiles[paint_id]

    def vertex(self, point, uv, weights, tile):
        x, y, size = tile
        self.points.append(point)
        self.uv.append([(x + 2 + uv[0] * (size - 4)) / 512, (y + 2 + uv[1] * (size - 4)) / 512])
        pairs = [(self.bones.index(key), value) for key, value in weights.items()]
        pairs += [(0, 0)] * (4 - len(pairs))
        self.joints.append([i for i, _ in pairs])
        self.weights.append([w for _, w in pairs])

    def loft(self, rows, paint_id, bones="body", sides=14, steps=2):
        """Rows specify x, y, z, transverse and sagittal radii, in metres."""
        raw = np.array(rows)
        lengths = np.r_[0, np.cumsum(np.linalg.norm(np.diff(raw[:, :3], axis=0), axis=1))]
        knots = np.interp(
            np.linspace(0, len(rows) - 1, (len(rows) - 1) * steps + 1), np.arange(len(rows)), lengths
        )
        rings = PchipInterpolator(lengths, raw)(knots)
        tangents = np.gradient(rings[:, :3], axis=0)
        base, tile = len(self.points), self.tile(paint_id)
        for i, (row, tangent, along) in enumerate(zip(rings, tangents, knots)):
            tangent /= np.linalg.norm(tangent)
            side = np.array([1.0, 0.0, 0.0]) - tangent * tangent[0]
            if np.linalg.norm(side) < 0.01:
                side = np.array([0.0, 0.0, 1.0]) - tangent * tangent[2]
            side /= np.linalg.norm(side)
            up = np.cross(tangent, side)
            frac = i / steps
            a, b = int(frac), min(len(rows) - 1, int(frac) + 1)
            t = frac - a
            if isinstance(bones, str):
                weights = {bones: 1}
            else:
                weights = {bones[a]: 1 - t}
                weights[bones[b]] = weights.get(bones[b], 0) + t
            for j in range(sides + 1):
                angle = j / sides * 2 * np.pi
                point = row[:3] + row[3] * np.sin(angle) * side + row[4] * np.cos(angle) * up
                uv = (along / lengths[-1], j / sides)
                if paint_id == "portrait":
                    uv = face_uv(self.species, point, frac, np.cos(angle))
                self.vertex(point, uv, weights, tile)
                n = len(self.points) - 1
                if i and j:
                    self.triangles.extend([(n - sides - 2, n - 1, n - sides - 1), (n - sides - 1, n - 1, n)])
            self.seams.append((base + i * (sides + 1), base + i * (sides + 1) + sides))
        for i in range(1, sides - 1):
            end = base + (len(rings) - 1) * (sides + 1)
            self.triangles.extend([(base, base + i, base + i + 1), (end, end + i + 1, end + i)])

    def oval(self, at, radii, pigment, bone, sides=12):
        x, y, z = at
        w, h, length = radii
        self.loft(
            [
                (x, y, z + length * np.sin(a), w * np.cos(a), h * np.cos(a))
                for a in np.linspace(-1.56, 1.56, 9)
            ],
            pigment,
            bone,
            sides,
            1,
        )

    def save(self, path):
        binary = bytearray()
        doc = dict(
            asset=dict(version="2.0", generator="Temple wildlife workshop"), bufferViews=[], accessors=[]
        )

        def view(data):
            while len(binary) % 4:
                binary.append(0)
            doc["bufferViews"].append(dict(buffer=0, byteOffset=len(binary), byteLength=len(data)))
            binary.extend(data)
            return len(doc["bufferViews"]) - 1

        def accessor(values, kind, dtype="f", bounds=False):
            array = np.asarray(values, dtype=dtype)
            entry = dict(
                bufferView=view(array.tobytes()),
                count=len(array),
                type=kind,
                componentType={"f": 5126, "H": 5123, "B": 5121}[dtype],
            )
            if bounds:
                entry.update(
                    min=np.atleast_1d(array.min(axis=0)).tolist(),
                    max=np.atleast_1d(array.max(axis=0)).tolist(),
                )
            doc["accessors"].append(entry)
            return len(doc["accessors"]) - 1

        points, faces = np.array(self.points), np.array(self.triangles)
        normals = np.zeros_like(points)
        surface = np.cross(
            points[faces[:, 1]] - points[faces[:, 0]], points[faces[:, 2]] - points[faces[:, 0]]
        )
        for col in faces.T:
            np.add.at(normals, col, surface)
        for a, b in self.seams:
            normals[a] = normals[b] = normals[a] + normals[b]
        normals /= np.maximum(1e-12, np.linalg.norm(normals, axis=1, keepdims=True))
        attrib = dict(
            POSITION=accessor(points, "VEC3", bounds=True),
            NORMAL=accessor(normals, "VEC3"),
            TEXCOORD_0=accessor(self.uv, "VEC2"),
            JOINTS_0=accessor(self.joints, "VEC4", "B"),
            WEIGHTS_0=accessor(self.weights, "VEC4"),
        )
        doc["meshes"] = [
            dict(
                primitives=[
                    dict(attributes=attrib, indices=accessor(faces.flatten(), "SCALAR", "H"), material=0)
                ]
            )
        ]
        jpg = BytesIO()
        self.atlas.save(jpg, format="JPEG", quality=92, subsampling=0)
        doc.update(
            images=[dict(bufferView=view(jpg.getvalue()), mimeType="image/jpeg")],
            textures=[dict(source=0)],
            materials=[
                dict(
                    doubleSided=True,
                    pbrMetallicRoughness=dict(
                        baseColorTexture=dict(index=0), metallicFactor=0, roughnessFactor=0.91
                    ),
                )
            ],
        )
        nodes, binds = [], []
        for name, parent, at in zip(self.bones, self.parents, self.origins):
            local = at if parent is None else at - self.origins[self.bones.index(parent)]
            node = dict(name=name, translation=local.tolist())
            children = [i for i, p in enumerate(self.parents) if p == name]
            if children:
                node["children"] = children
            nodes.append(node)
            mat = np.eye(4)
            mat[3, :3] = -at
            binds.append(mat.flatten())
        doc["skins"] = [
            dict(joints=list(range(len(nodes))), skeleton=0, inverseBindMatrices=accessor(binds, "MAT4"))
        ]
        nodes.append(dict(name=self.species, mesh=0, skin=0))
        doc.update(nodes=nodes, scenes=[dict(nodes=[0, len(nodes) - 1])], scene=0, animations=[])
        for clip, (times, tracks) in self.tracks.items():
            time = accessor(times, "SCALAR", bounds=True)
            channels, samplers = [], []
            for (bone, prop), values in tracks.items():
                channels.append(
                    dict(sampler=len(samplers), target=dict(node=self.bones.index(bone), path=prop))
                )
                samplers.append(
                    dict(input=time, output=accessor(values, "VEC4" if prop == "rotation" else "VEC3"))
                )
            doc["animations"].append(dict(name=clip, channels=channels, samplers=samplers))
        while len(binary) % 4:
            binary.append(0)
        doc["buffers"] = [dict(byteLength=len(binary))]
        header = json.dumps(doc, separators=(",", ":")).encode()
        header += b" " * (-len(header) % 4)
        path.write_bytes(
            struct.pack("<4sIIII", b"glTF", 2, 28 + len(header) + len(binary), len(header), 0x4E4F534A)
            + header
            + struct.pack("<II", len(binary), 0x004E4942)
            + binary
        )
        print(path.name, len(faces), "triangles,", len(nodes) - 1, "joints,", len(self.tracks), "clips")
