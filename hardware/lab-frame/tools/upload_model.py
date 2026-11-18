"""Load the uploaded glasses bodies (exported by step_bodies.py) as manifold3d solids in the project frame.

Project frame (same as the workbench and gen_frame.py): +X wearer's left, +Y up, +Z forward, origin at the centre of
the front face at the height of the frame's lens centres.
Upload frame (Fusion export): +x forward, +y up, +z wearer's right.
"""
import os
import struct
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '.pylib'))
from manifold3d import Manifold, Mesh  # noqa: E402

BODIES = os.path.join(HERE, '..', 'upload-bodies')
NAMES = {'temple_right': 1, 'temple_left': 2, 'front': 3, 'lens_left': 4, 'lens_right': 5}

# upload -> project: X = -z, Y = y - Y0, Z = x - X0
X0 = -60.2          # front face (max x of the front)
Y0 = 26.45          # lens centre height (lens boxes span y 5.0 .. 47.9)
Z0 = 3.0            # centre between the two temples (z -74.4 .. 80.4)
M_UP = np.array([[0, 0, -1, Z0], [0, 1, 0, -Y0], [1, 0, 0, -X0]], dtype=float)


def read_stl(path):
    data = open(path, 'rb').read()
    n = struct.unpack('<I', data[80:84])[0]
    rec = np.frombuffer(data[84:84 + n * 50], dtype=np.dtype([('n', '<3f4'), ('v', '<9f4'), ('a', '<u2')]))
    return rec['v'].reshape(-1, 3).astype(float)


def to_manifold(v, tol=1e-4):
    key = np.round(v / tol).astype(np.int64)
    uniq, idx, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    verts = v[idx].astype(np.float32)
    tri = inv.reshape(-1, 3).astype(np.uint32)
    tri = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 2] != tri[:, 0])]
    m = Manifold(Mesh(vert_properties=verts, tri_verts=tri))
    if m.volume() < 0:
        m = Manifold(Mesh(vert_properties=verts, tri_verts=tri[:, ::-1].copy()))
    return m


def clip_half(tris):
    """Keep the X >= 0 part of a triangle soup (n, 3, 3), splitting triangles that cross X = 0."""
    out = []
    d = tris[:, :, 0]
    keep = (d >= 0).all(1)
    out.append(tris[keep])

    def cut(p, q):     # intersection with X = 0, computed the same way for both triangles sharing the edge
        a, b = (p, q) if tuple(p) < tuple(q) else (q, p)
        t = a[0] / (a[0] - b[0])
        r = a + t * (b - a)
        r[0] = 0.0
        return r
    for tri in tris[~keep & (d > 0).any(1)]:
        pos = [i for i in range(3) if tri[i, 0] >= 0]
        if len(pos) == 1:
            i = pos[0]
            j, k = (i + 1) % 3, (i + 2) % 3
            out.append(np.array([[tri[i], cut(tri[i], tri[j]), cut(tri[i], tri[k])]]))
        else:
            k = [i for i in range(3) if i not in pos][0]
            i, j = (k + 1) % 3, (k + 2) % 3
            a, b = cut(tri[k], tri[i]), cut(tri[j], tri[k])
            out.append(np.array([[a, tri[i], tri[j]], [a, tri[j], b]]))
    return np.concatenate(out)


def front_symmetric():
    """The front, rebuilt from its wearer's-right half mirrored about X = 0 (one CAD face of the left lens rim
    does not mesh in gmsh, which leaves a gap there)."""
    v = read_stl(os.path.join(BODIES, 'body_%d.stl' % NAMES['front']))
    v = (np.c_[v, np.ones(len(v))] @ M_UP.T).reshape(-1, 3, 3)[:, ::-1, :].copy()
    v[:, :, 0] *= -1                       # mirror so the intact right half lies at X >= 0
    half = clip_half(v)
    mir = half[:, ::-1, :].copy()
    mir[:, :, 0] *= -1
    return to_manifold(np.concatenate([half, mir]).reshape(-1, 3))


def body(name, project=True):
    if name == 'front' and project:
        return front_symmetric()
    m = to_manifold(read_stl(os.path.join(BODIES, 'body_%d.stl' % NAMES[name])))
    return m.transform(M_UP) if project else m


if __name__ == '__main__':
    for k in NAMES:
        m = body(k)
        bb = m.bounding_box()
        print('%-13s %-8s genus %d  vol %.2f cm3  min (%.1f %.1f %.1f) max (%.1f %.1f %.1f)' % (
            k, str(m.status()).split('.')[-1], m.genus(), m.volume() / 1000, *bb))
    f, tl, tr = body('front'), body('temple_left'), body('temple_right')
    print('front & left temple overlap %.3f mm3, front & right %.3f mm3' % ((f ^ tl).volume(), (f ^ tr).volume()))
