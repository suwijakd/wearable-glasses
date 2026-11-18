"""Slice the uploaded glasses along the temple length (X) and report each temple's cross-section height and thickness."""
import sys

import numpy as np

sys.path.insert(0, __file__.rsplit('\\', 1)[0] if '\\' in __file__ else __file__.rsplit('/', 1)[0])
from inspect_upload import load_stl  # noqa: E402


def section(tris, x):
    """Segments where plane X = x cuts the triangles, as (y, z) point pairs."""
    d = tris[:, :, 0] - x
    s = np.sign(d)
    cross = (s.max(1) > 0) & (s.min(1) < 0)
    pts = []
    for t, dd in zip(tris[cross], d[cross]):
        seg = []
        for i, j in ((0, 1), (1, 2), (2, 0)):
            if (dd[i] > 0) != (dd[j] > 0):
                a = dd[i] / (dd[i] - dd[j])
                p = t[i] + a * (t[j] - t[i])
                seg.append(p[1:])
        if len(seg) == 2:
            pts += seg
    return np.array(pts)


if __name__ == '__main__':
    tris = load_stl(sys.argv[1])
    lo, hi = tris.reshape(-1, 3).min(0), tris.reshape(-1, 3).max(0)
    zc = (lo[2] + hi[2]) / 2
    print('front at x = %.1f; temples run toward x = %.1f; centre z = %.1f' % (hi[0], lo[0], zc))
    print('%7s | %-38s | %-38s' % ('x', 'right temple (z < centre): y range, h, z range, t', 'left temple (z > centre)'))
    for x in np.arange(hi[0] - 2, lo[0], -5.0):
        p = section(tris, x)
        row = []
        for side in (p[:, 1] < zc, p[:, 1] >= zc) if len(p) else ():
            q = p[side]
            if len(q) == 0:
                row.append('-')
                continue
            row.append('y %6.1f..%5.1f h %4.1f  z %6.1f..%6.1f t %4.1f' % (q[:, 0].min(), q[:, 0].max(), np.ptp(q[:, 0]), q[:, 1].min(), q[:, 1].max(), np.ptp(q[:, 1])))
        print('%7.1f | %s' % (x, ' | '.join(row)))
