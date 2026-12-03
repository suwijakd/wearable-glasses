"""Render STL parts to a PNG: orthographic view, smooth (crease-aware) shading, 2x supersampled. Needs numpy only.

usage: render_stl.py out.png WIDTH HEIGHT AZIMUTH ELEVATION part.stl:R,G,B [part.stl:R,G,B ...]

AZIMUTH turns the camera around the vertical (Y) axis: 0 looks from the front (+Z), 90 from the +X side.
ELEVATION raises it above the horizon. The parts are framed to fill the image.

The README renders are made with:
  render_stl.py ../renders/assembly.png 1600 900 35 20 ../stl/assembly.stl:72,74,82 \
      ../stl/lens_left.stl:178,200,220 ../stl/lens_right.stl:178,200,220
  render_stl.py ../renders/temple_left_pockets.png 1600 560 -90 18 ../stl/temple_left_shell.stl:150,154,165
"""
import math
import struct
import sys
import zlib

import numpy as np


def load(path):
    d = open(path, 'rb').read()
    n = struct.unpack('<I', d[80:84])[0]
    a = np.frombuffer(d[84:84 + n * 50], dtype=np.dtype([('n', '<3f4'), ('v', '<9f4'), ('a', '<u2')]))
    return a['v'].reshape(-1, 3, 3).astype(np.float64)


def write_png(a, path):
    raw = b''.join(b'\x00' + a[i].tobytes() for i in range(a.shape[0]))
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', a.shape[1], a.shape[0], 8, 2, 0, 0, 0))
                           + chunk(b'IDAT', zlib.compress(raw, 6)) + chunk(b'IEND', b''))


def corner_shades(tris, d, light):
    """Per-corner shade from normals averaged over the faces sharing a vertex, except across edges sharper than 40 deg."""
    nrm = np.cross(tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0])
    nl = np.linalg.norm(nrm, axis=1)
    ok = nl > 0
    nrm[ok] /= nl[ok, None]
    nrm[(nrm @ d) < 0] *= -1                       # light the side that faces the camera
    _, inv = np.unique(np.round(tris.reshape(-1, 3) * 1000).astype(np.int64), axis=0, return_inverse=True)
    inv = inv.reshape(-1)
    fn = np.repeat(nrm, 3, axis=0)
    acc = np.zeros((inv.max() + 1, 3))
    np.add.at(acc, inv, fn)
    vn = acc[inv]
    vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-12)
    sharp = (vn * fn).sum(1) < math.cos(math.radians(40))
    vn[sharp] = fn[sharp]
    vn = vn.reshape(-1, 3, 3)
    vn[(vn @ d) < 0] *= -1
    return ok, 0.30 + 0.62 * np.clip(vn @ light, 0, 1) + 0.18 * np.clip(vn @ d, 0, 1) ** 8


def render(out, W, H, az, el, parts, S=2):
    a, e = math.radians(az), math.radians(el)
    d = np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)])     # toward the camera
    r = np.cross([0.0, 1.0, 0.0], d)
    r /= np.linalg.norm(r)
    u = np.cross(d, r)
    allv = np.concatenate([p[0].reshape(-1, 3) for p in parts])
    px, py = allv @ r, allv @ u
    w, h = W * S, H * S
    span = max((px.max() - px.min()) / (w * 0.9), (py.max() - py.min()) / (h * 0.86))
    cx, cy = (px.max() + px.min()) / 2, (py.max() + py.min()) / 2
    zb = np.full((h, w), -1e18)
    t = np.linspace(1.0, 0.0, h)[:, None, None]
    img = np.zeros((h, w, 3)) + np.array([246, 247, 249]) * (0.5 + 0.5 * t) + np.array([228, 231, 236]) * (0.5 - 0.5 * t)
    light = d * 0.55 + np.array([-0.35, 0.75, 0.25])
    light /= np.linalg.norm(light)
    for tris, col in parts:
        X = (tris @ r - cx) / span + w / 2
        Y = h / 2 - (tris @ u - cy) / span
        Z = tris @ d
        ok, shade = corner_shades(tris, d, light)
        x0 = np.floor(X.min(1)).astype(int).clip(0, w - 1)
        x1 = np.ceil(X.max(1)).astype(int).clip(0, w - 1)
        y0 = np.floor(Y.min(1)).astype(int).clip(0, h - 1)
        y1 = np.ceil(Y.max(1)).astype(int).clip(0, h - 1)
        for k in np.nonzero(ok)[0]:
            gx, gy = np.meshgrid(np.arange(x0[k], x1[k] + 1) + 0.5, np.arange(y0[k], y1[k] + 1) + 0.5)
            (ax, bx, qx), (ay, by, qy) = X[k], Y[k]
            den = (by - qy) * (ax - qx) + (qx - bx) * (ay - qy)
            if abs(den) < 1e-12:
                continue
            l1 = ((by - qy) * (gx - qx) + (qx - bx) * (gy - qy)) / den
            l2 = ((qy - ay) * (gx - qx) + (ax - qx) * (gy - qy)) / den
            l3 = 1 - l1 - l2
            m = (l1 >= -1e-6) & (l2 >= -1e-6) & (l3 >= -1e-6)
            if not m.any():
                continue
            z = l1 * Z[k, 0] + l2 * Z[k, 1] + l3 * Z[k, 2]
            sub = zb[y0[k]:y1[k] + 1, x0[k]:x1[k] + 1]
            m &= z > sub
            if not m.any():
                continue
            sub[m] = z[m]
            sh = l1 * shade[k, 0] + l2 * shade[k, 1] + l3 * shade[k, 2]
            img[y0[k]:y1[k] + 1, x0[k]:x1[k] + 1][m] = col * sh[m][:, None]
    small = img.reshape(H, S, W, S, 3).mean(axis=(1, 3))
    write_png(np.clip(small, 0, 255).astype(np.uint8), out)


if __name__ == '__main__':
    out, W, H, az, el = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5])
    parts = []
    for spec in sys.argv[6:]:
        f, c = spec.rsplit(':', 1)
        parts.append((load(f), np.array([float(x) for x in c.split(',')])))
    render(out, W, H, az, el, parts)
    print(out)
