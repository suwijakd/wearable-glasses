"""Export the uploaded glasses design as replacement CAD for the workbench Product 3D view.

Writes eeg-glasses-viewer/cad/product-frame.json: placement data plus one mesh per workbench part (base64
float32 positions, uint32 indices; JSON because published artifacts do not serve .glb). Each mesh is in the frame
the workbench attaches it in:
  front group  FR-01 front, OP-01/02 lenses, HG-01/02 hinge pins: the upload untilted by its built-in pantoscopic
               tilt and moved so the left hinge pin sits at y = z = 0 (the workbench adds the procedural pivot)
  temple group FR-02..07 shells, inner covers and tips, HG-03/04 pins: temple-local, origin at the procedural pivot,
               -z along the temple, inner (head) face at x = KOFF, as the procedural electronics expect
The product temples are the lab frame's temples (gen_frame_b.py) without the lab-only features. The workbench's
parametric product electronics are placeholders laid out from 10 mm behind the hinge, so in x-ray they do not follow
these pockets exactly.

Run with KiCad's Python after gen_frame_b.py works:  python tools/export_workbench.py
"""
import base64
import json
import os
import struct
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '.pylib'))
sys.path.insert(0, HERE)
from manifold3d import Manifold  # noqa: E402
import upload_model as U  # noqa: E402
import gen_frame_b as G  # noqa: E402
from gen_frame import box  # noqa: E402

OUT = os.path.abspath(os.path.join(HERE, '..', '..', '..', 'eeg-glasses-viewer', 'cad'))
KOFF = 1.25                     # workbench hinge knuckle offset (geometry.js)
PIN = np.array([68.17, 17.25, -26.78])   # left hinge pin of the upload, project frame
PIN_Y = (12.9, 14.3, 20.1, 21.6)         # front knuckle pin segments: y0..y1 below and above the temple knuckle
Z_TIP = -121.0                  # shell behind this is the tip part (FR-04 / FR-07)

# The product temples use the lab frame's pockets (sized for the Rev A lab boards and cells); only the lab-only
# features (screw holes, flex slot, electrode cups, grooves, eyelet, LED and charge holes) are left out.
PRODUCT = dict()


def mesh_json(m):
    """Mesh as base64 little-endian arrays: float32 xyz positions and uint32 triangle indices."""
    mesh = m.to_mesh()
    v = np.ascontiguousarray(np.asarray(mesh.vert_properties, np.float32)[:, :3])
    t = np.ascontiguousarray(np.asarray(mesh.tri_verts, np.uint32).ravel())
    return dict(tris=len(t) // 3, pos=base64.b64encode(v.astype('<f4').tobytes()).decode(),
                idx=base64.b64encode(t.astype('<u4').tobytes()).decode())


def rot_x(deg):
    a = np.radians(deg)
    return np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])


def affine(R, t):
    return np.hstack([R, np.reshape(t, (3, 1))])


def pin_cyl(x, y0, y1, r=0.5):
    return Manifold.cylinder(y1 - y0, r).rotate([-90, 0, 0]).translate([x, y0, 0])


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for k, v in PRODUCT.items():
        setattr(G, k, v)
    TL = U.body('temple_left')
    pr = G.Profile(TL)
    pk = G.layout(pr)
    t = G.build_temple(TL, pr, pk, True, lab=False)

    # built-in pantoscopic tilt of the upload: lens top vs bottom at the lens centre
    lens_l = U.body('lens_left')
    p = max(G.yz_poly(lens_l, 37.4), key=len)
    top, bot = p[np.argmax(p[:, 0])], p[np.argmin(p[:, 0])]
    t0 = float(np.degrees(np.arctan2(top[1] - bot[1], top[0] - bot[0])))

    # front frame: untilt about the pin, pin at y = z = 0
    Rf = rot_x(-t0)
    Mf = affine(Rf, -Rf @ np.array([0, PIN[1], PIN[2]]))
    front = U.body('front').transform(Mf)
    lens_r = U.body('lens_right')

    # temple frame: -z along the pocket line (front of the board pocket -> rear of the cell pocket, at the inner face)
    zb, zc = pk
    a = np.array([G.floor_x(pk, zb['z0']) - G.COVER, zb['y'][0], zb['z0']])
    b = np.array([G.floor_x(pk, zc['z1']) - G.COVER, zc['y'][1], zc['z1']])
    ez = -(b - a) / np.linalg.norm(b - a)
    ex = np.array([1.0, 0, 0]) - ez[0] * ez
    ex /= np.linalg.norm(ex)
    ey = np.cross(ez, ex)
    # the inner face bows outward at the divider; centre the procedural plane between chord and kink
    zz = np.linspace(zb['z0'], zc['z1'], 60)
    inner = np.array([[G.floor_x(pk, z) - G.COVER, 0, z] for z in zz])
    q = (inner - a) @ ex
    sag = float(q.max() - q.min())
    o = PIN + (((a - PIN) @ ex) - KOFF + sag / 2) * ex
    R = np.vstack([ex, ey, ez])
    Mt = affine(R, -R @ o)
    shell, cover = t['shell'].transform(Mt), t['cover'].transform(Mt)
    tip_zone = box(0, 150, -100, 100, -300, Z_TIP).transform(Mt)
    tip, body = shell ^ tip_zone, shell - tip_zone
    pin_t = Mt @ np.r_[PIN, 1.0]
    mirror = lambda m: m.mirror([1, 0, 0])

    parts = {
        'FR-01': front,
        'OP-01': lens_l.transform(Mf), 'OP-02': lens_r.transform(Mf),
        'HG-01': pin_cyl(PIN[0], PIN_Y[0] - PIN[1], PIN_Y[1] - PIN[1]) + pin_cyl(PIN[0], PIN_Y[2] - PIN[1], PIN_Y[3] - PIN[1]),
        'FR-05': body, 'FR-06': cover, 'FR-07': tip,
        'HG-04': pin_cyl(0, PIN_Y[1] - PIN[1] + 0.1, PIN_Y[2] - PIN[1] - 0.1).transform(affine(np.eye(3), [pin_t[0], 0, pin_t[2]])),
    }
    parts['HG-02'] = mirror(parts['HG-01'])
    for l, r in (('FR-05', 'FR-02'), ('FR-06', 'FR-03'), ('FR-07', 'FR-04'), ('HG-04', 'HG-03')):
        parts[r] = mirror(parts[l])
    files = {}
    for pid, m in sorted(parts.items()):
        frame = 'front' if pid in ('FR-01', 'OP-01', 'OP-02', 'HG-01', 'HG-02') else 'temple'
        files[pid] = dict(frame=frame, closed=bool(m.status().name == 'NoError'), **mesh_json(m))
        print('%-6s %-6s %6d tris  %6.2f cm3' % (pid, frame, files[pid]['tris'], m.volume() / 1000))
    # tip centre line in temple-local coordinates (the workbench's product tip curve follows it)
    tipc = []
    for z in (-120.0, -130.0, -140.0, -150.0, -160.0, -168.0):
        pz = G.main_poly(TL, z)
        c = np.array([(pz[:, 0].min() + pz[:, 0].max()) / 2, (pz[:, 1].min() + pz[:, 1].max()) / 2, z, 1.0])
        tipc.append([round(float(x), 2) for x in Mt @ c])
    manifest = {
        'source': 'hardware/source-cad/wayfarer_glasses_print.step via hardware/lab-frame/tools/export_workbench.py',
        'variant': 'product', 'tiltDeg': round(t0, 2), 'pinX': PIN[0], 'koff': KOFF,
        'templePin': [round(float(pin_t[0]), 3), round(float(pin_t[1]), 3), round(float(pin_t[2]), 3)],
        'innerSag': round(sag, 2), 'tipCentreLocal': tipc, 'parts': files,
    }
    with open(os.path.join(OUT, 'product-frame.json'), 'w', encoding='utf-8') as f:
        json.dump(manifest, f, separators=(',', ':'))
    print('tip centre line (temple-local):', tipc)
    s = t['warp'].s
    print('tilt %.2f deg, inner-face sag %.2f mm, temple pin (local) %s, max height scale %.3f at z %.1f' % (
        t0, sag, manifest['templePin'], s.max(), pr.zs[np.argmax(s)]))
    print('pockets', [(round(x['z0'], 1), round(x['z1'], 1)) for x in pk])
