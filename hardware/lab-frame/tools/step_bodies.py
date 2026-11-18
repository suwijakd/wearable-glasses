"""Read the uploaded STEP with gmsh (OpenCASCADE), report every solid, and write each one as a watertight STL.

Surfaces that fail with the default 2D algorithm are re-meshed on their own with other algorithms.
usage: step_bodies.py <file.step> <out_dir>
"""
import os
import shutil
import struct
import sys
import tempfile

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '.pylib'))
import gmsh  # noqa: E402

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
# gmsh/OCC can trip over non-ASCII paths: work on an ASCII copy
tmp = os.path.join(tempfile.gettempdir(), 'upload_glasses.step')
shutil.copyfile(src, tmp)


def open_edges(path):
    data = open(path, 'rb').read()
    n = struct.unpack('<I', data[80:84])[0]
    v = np.frombuffer(data[84:84 + n * 50], dtype=np.dtype([('n', '<3f4'), ('v', '<9f4'), ('a', '<u2')]))['v'].reshape(-1, 3)
    _, inv = np.unique(np.round(v / 1e-4).astype(np.int64), axis=0, return_inverse=True)
    f = inv.reshape(-1, 3)
    e = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), axis=1)
    return int((np.unique(e, axis=0, return_counts=True)[1] != 2).sum())


gmsh.initialize()
gmsh.option.setNumber('General.Terminal', 0)
gmsh.model.occ.importShapes(tmp)
gmsh.model.occ.synchronize()
vols = gmsh.model.getEntities(3)
print('solids:', len(vols))
for dim, tag in vols:
    x0, y0, z0, x1, y1, z1 = gmsh.model.getBoundingBox(dim, tag)
    print('  vol %d %-40s size (%.1f %.1f %.1f) %.2f cm3' % (tag, gmsh.model.getEntityName(dim, tag), x1 - x0, y1 - y0, z1 - z0,
                                                          gmsh.model.occ.getMass(dim, tag) / 1000))
gmsh.option.setNumber('Mesh.Binary', 1)
gmsh.option.setNumber('Mesh.SaveAll', 0)
gmsh.option.setNumber('Mesh.Algorithm', 6)
gmsh.option.setNumber('Mesh.MeshSizeFromCurvature', 24)
gmsh.option.setNumber('Mesh.MeshSizeMax', 2.0)
gmsh.option.setNumber('Mesh.MeshSizeMin', 0.05)
gmsh.model.mesh.generate(2)


def empty_surfaces():
    bad = []
    for _, s in gmsh.model.getEntities(2):
        types, tags, _ = gmsh.model.mesh.getElements(2, s)
        if sum(len(t) for t in tags) == 0:
            bad.append(s)
    return bad


bad = empty_surfaces()
for algo in (1, 5, 2, 8):
    if not bad:
        break
    print('  surfaces with no triangles: %s; retrying with algorithm %d' % (bad, algo))
    for s in bad:
        gmsh.model.mesh.setAlgorithm(2, s, algo)
    gmsh.model.mesh.generate(2)
    bad = empty_surfaces()
for dim, tag in vols:
    gmsh.model.removePhysicalGroups()
    surfs = [s for _, s in gmsh.model.getBoundary([(dim, tag)], oriented=False)]
    gmsh.model.addPhysicalGroup(2, surfs, 1)
    p = os.path.join(out, 'body_%d.stl' % tag)
    gmsh.write(p)
    print('  body %d: open edges %d' % (tag, open_edges(p)))
gmsh.finalize()
