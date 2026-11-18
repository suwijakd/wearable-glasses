"""Split the uploaded glasses STL into connected bodies and report their size, position and watertightness."""
import struct
import sys

import numpy as np


def load_stl(path):
    data = open(path, 'rb').read()
    n = struct.unpack('<I', data[80:84])[0]
    if 84 + n * 50 == len(data):
        rec = np.frombuffer(data[84:84 + n * 50], dtype=np.dtype([('n', '<3f4'), ('v', '<9f4'), ('a', '<u2')]))
        return rec['v'].reshape(-1, 3, 3).astype(float)
    pts = [list(map(float, l.split()[1:4])) for l in data.decode('ascii', 'ignore').splitlines() if l.strip().startswith('vertex')]
    return np.array(pts).reshape(-1, 3, 3)


def weld(tris, tol=1e-4):
    v = tris.reshape(-1, 3)
    key = np.round(v / tol).astype(np.int64)
    uniq, inv = np.unique(key, axis=0, return_inverse=True)
    verts = np.zeros((len(uniq), 3))
    np.add.at(verts, inv, v)
    verts /= np.bincount(inv)[:, None]
    return verts, inv.reshape(-1, 3)


def components(faces, nv):
    parent = np.arange(nv)

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    for f in faces:
        ra, rb, rc = find(f[0]), find(f[1]), find(f[2])
        parent[rb] = ra
        parent[rc] = ra
    roots = np.array([find(i) for i in range(nv)])
    lab = roots[faces[:, 0]]
    return [np.where(lab == r)[0] for r in np.unique(lab)]


def watertight(faces):
    e = np.sort(np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]]), axis=1)
    _, c = np.unique(e, axis=0, return_counts=True)
    return int((c != 2).sum())


if __name__ == '__main__':
    tris = load_stl(sys.argv[1])
    verts, faces = weld(tris)
    lo, hi = verts.min(0), verts.max(0)
    print('triangles %d, vertices %d, bbox %s .. %s, size %s' % (len(faces), len(verts), lo.round(2), hi.round(2), (hi - lo).round(2)))
    comps = sorted(components(faces, len(verts)), key=lambda c: -len(c))
    for i, c in enumerate(comps):
        f = faces[c]
        p = verts[np.unique(f)]
        a, b = p.min(0), p.max(0)
        tri = verts[f]
        vol = np.einsum('ij,ij->i', tri[:, 0], np.cross(tri[:, 1], tri[:, 2])).sum() / 6
        print('body %d: %6d tris  min %s  max %s  size %s  vol %.1f cm3  open edges %d' % (
            i, len(c), a.round(1), b.round(1), (b - a).round(1), vol / 1000, watertight(f)))
