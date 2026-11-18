"""Printable lab frame Rev A (rectangular, superseded by gen_frame_b.py) for the lab-batch boards and dry electrodes.

Kept for reference and for its helpers (box, cyl_z, write_stl, report), which gen_frame_b.py imports.

Parts (all in mm, exported in print orientation to ../stl):
  front              rims, brow bar with a flex channel on the rear face, hinge lugs, nose-pad arms with electrode cups
  temple_left_tray   power board bay + cell bay, button slot, CH3 and BIAS electrode cups, wire groove, strap eyelet
  temple_right_tray  main board bay + cell bay, CH4 and REF electrode cups (mirror of the generic tray)
  temple_*_lid       outer cover, 3 x M1.6 self-tapping screws (left lid: LED holes and charge-contact holes)
  assembly           everything in wearing position, for viewing only

Run with KiCad's Python (needs manifold3d in tools/.pylib):
  python -m pip install --target tools/.pylib manifold3d
Frames: global +X wearer's left, +Y up, +Z forward, origin at the front-face centre (same as the workbench).
Temple-local: u rearward from the temple front face, v up, w from the inner (head) face outward.
"""
import os
import struct
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '.pylib'))
from manifold3d import Manifold, CrossSection, JoinType, set_circular_segments  # noqa: E402

set_circular_segments(64)
OUT = os.path.join(HERE, '..', 'stl-rev-a')   # Rev A outputs (not kept in git; Rev B is gen_frame_b.py -> ../stl)

# ---------------------------------------------------------------- parameters
A, B, DBL, RIM, D = 50.0, 39.0, 20.0, 4.6, 6.0      # lens box, bridge, rim width, front depth
XL = A / 2 + DBL / 2                                 # lens centre
TH, TT = 12.5, 6.6                                   # temple height, thickness
XI = 69.0                                            # temple inner face (half the inside width, 138 mm total)
FLEX_Y0, FLEX_Y1 = 20.3, 25.5                        # flex channel on the brow rear face (4.5 mm flex + clearance)
YT = (FLEX_Y0 + FLEX_Y1) / 2                         # temple centre height = board centre = flex connector centre
PIN_W, PIN_BACK, LUG_R = 4.6, 5.0, 2.0               # hinge pin: w position, distance behind the front, lug radius
ZT = -(D + PIN_BACK + LUG_R + 0.4)                   # global z of the temple front face (u = 0)
FLOOR, LID = 1.0, 1.2                                # inner wall under the bays, lid thickness
W_LID = TT - LID                                     # lid seat
BAY = dict(u0=3.0, u1=43.0, hv=5.1)                  # electronics bay: board 37.75 x 9.0 (main), 36.25 x 9.0 (power)
CELL = dict(u0=47.0, u1=79.0, hv=4.7)                # cell bay: 30 x 8.5 x 3.8 pouch cell
LID_END = 83.0
BOARD_U0 = 4.5                                       # board hinge end (leaves room for the flex to enter J1/J711)
ELEC_R, ELEC_DEPTH = 3.1, 2.5                        # electrode cup: 6 mm pellet / dome base, press or glue fit
EL_TEMPLE = (87.0, 0.0)                              # CH3 / CH4 cup (u, v), just above the ear
EL_MASTOID = (124.0, -17.5)                          # BIAS / REF cup on the dropped tip
SCREWS = [(1.6, -4.6), (45.0, 3.6), (81.0, 3.8)]     # M1.6 x 4 self-tapping
TIP = [(88, 0, 12.5, 6.6), (100, -2.5, 11.5, 6.2), (113, -9, 11, 5.6), (126, -19, 11, 5.2), (138, -28, 11, 5.0), (142, -31, 7, 4.4)]


# ---------------------------------------------------------------- helpers
def box(x0, x1, y0, y1, z0, z1):
    return Manifold.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0])


def cyl_z(x, y, z0, z1, r):
    return Manifold.cylinder(z1 - z0, r).translate([x, y, z0])


def cyl_y(x, z, y0, y1, r):
    return Manifold.cylinder(y1 - y0, r).rotate([-90, 0, 0]).translate([x, y0, z])


def rrect(w, h, r):
    return CrossSection.square([w - 2 * r, h - 2 * r], True).offset(r, JoinType.Round)


def rect2(x0, x1, y0, y1):
    return CrossSection.square([x1 - x0, y1 - y0]).translate([x0, y0])


def hull(*parts):
    return Manifold.batch_hull(list(parts))


def xf(m, rows):
    return m.transform(np.array(rows, dtype=float))


def mirror_x(m):
    return m.mirror([1, 0, 0])


def prism_u(cs, u0, u1):
    """Extrude a (v, w) cross-section along u."""
    return xf(cs.extrude(u1 - u0), [[0, 0, 1, u0], [1, 0, 0, 0], [0, 1, 0, 0]])


def section(h, t, v=0.0, r=1.5):
    return rrect(h, t, min(r, t / 2 - 0.05)).translate([v, t / 2])


# ---------------------------------------------------------------- front
def front():
    top = YT + TH / 2
    xo = XI + TT
    prof = rect2(-xo, xo, B / 2 - 1.0, top)
    for s in (1, -1):
        prof += rrect(A + 2 * RIM, B + 2 * RIM, 13).translate([s * XL, 0])
        prof += rect2(min(s * 62, s * xo), max(s * 62, s * xo), YT - TH / 2, top)
    prof = prof.offset(1.5, JoinType.Round).offset(-3.0, JoinType.Round).offset(1.5, JoinType.Round)
    lens = rrect(A, B, 9)
    for s in (1, -1):
        prof -= lens.translate([s * XL, 0])
    f = prof.extrude(D).translate([0, 0, -D])
    for s in (1, -1):  # lens groove for a 1.5 mm demo lens
        f -= rrect(A + 1.2, B + 1.2, 9.6).translate([s * XL, 0]).extrude(1.6).translate([0, 0, -3.8])
    # flex channel across the brow, open to the rear
    f -= box(-(XI + 2.4), XI + 2.4, FLEX_Y0, FLEX_Y1, -D - 0.1, -D + 1.0)
    px, pz = XI + PIN_W, -(D + PIN_BACK)
    side = Manifold()
    for y0, y1 in ((YT + 2.75, YT + TH / 2), (YT - TH / 2, YT - 2.75)):
        side += hull(cyl_y(px, pz, y0, y1, LUG_R), box(px - LUG_R, px + LUG_R, y0, y1, -D - 0.5, -D + 0.2),
                     box(px, px + LUG_R, y0, y1, ZT + 0.25, -D))   # square outer corner = open stop (about 7 deg past 90)
    # nose-pad arm and electrode cup
    th = np.radians(-122.0)
    R = [[np.cos(th), 0, np.sin(th), 9.5], [0, 1, 0, -8.0], [-np.sin(th), 0, np.cos(th), -13.5]]
    side += hull(box(6.2, 9.2, -6.0, 0.0, -D - 0.8, -D + 0.2), xf(Manifold.cylinder(1.0, 3.6), R))
    side += xf(Manifold.cylinder(3.2, 4.5), R)
    cut = cyl_y(px, pz, YT - 2.7, YT + 10, 0.85) + cyl_y(px, pz, YT - 10, YT - 2.7, 0.65)   # M1.6 x 12 from the top
    cut += xf(cyl_z(0, 0, 3.2 - 2.2, 3.4, ELEC_R), R) + xf(cyl_z(0, 0, -7.0, 4.0, 0.8), R)
    cut += box(6.9, 8.5, -6.0, FLEX_Y0 + 0.3, -D - 0.1, -D + 1.0)                            # nose wire up to the brow channel
    f += side + mirror_x(side)
    f -= cut + mirror_x(cut)
    return f


# ---------------------------------------------------------------- temple
def temple(left):
    body = prism_u(section(TH, TT), 0, TIP[0][0])
    slabs = [prism_u(section(h, t, v), u, u + 0.02) for u, v, h, t in TIP]
    for a, b in zip(slabs, slabs[1:]):
        body += hull(a, b)
    body += hull(cyl_y(-(LUG_R + 0.4), PIN_W, -2.45, 2.45, LUG_R), box(-0.6, 0.01, -2.45, 2.45, PIN_W - LUG_R, TT))
    lidzone = box(0, LID_END, -10, 10, W_LID, 10)
    lid = (body ^ lidzone) - box(LID_END - 0.2, LID_END + 1, -10, 10, 0, 10)
    tray = body - lidzone
    cut = box(BAY['u0'], BAY['u1'], -BAY['hv'], BAY['hv'], FLOOR, 10)
    cut += box(CELL['u0'], CELL['u1'], -CELL['hv'], CELL['hv'], FLOOR, 10)
    cut += box(BAY['u1'] - 0.1, CELL['u0'] + 0.1, -4.0, -1.5, 3.4, 10)            # wires between the bays
    cut += box(-0.1, BAY['u0'] + 0.1, -2.75, 2.75, FLOOR, FLOOR + 1.4)             # flex + nose-pad wires into the bay
    cut += cyl_y(-(LUG_R + 0.4), PIN_W, -5, 5, 0.85)
    for (u, v) in (EL_TEMPLE, EL_MASTOID):
        cut += cyl_z(u, v, -0.1, ELEC_DEPTH, ELEC_R) + cyl_z(u, v, 0, 10, 0.8)
    path = [(CELL['u1'] - 0.5, 0.0), EL_TEMPLE, (100, -2.5), (113, -9), EL_MASTOID]
    for p, q in zip(path, path[1:]):                                              # lead groove on the outer face
        cut += hull(cyl_z(p[0], p[1], 3.6, 10, 0.8), cyl_z(q[0], q[1], 3.6, 10, 0.8))
    cut += cyl_z(135.0, -25.75, -1, 10, 1.1)                                      # eyelet for an elastic head strap
    lidcut = Manifold()
    for (u, v) in SCREWS:
        cut += cyl_z(u, v, FLOOR + 0.2, 10, 0.65)
        lidcut += cyl_z(u, v, 0, 10, 0.9) + cyl_z(u, v, TT - 0.5, 10, 1.6)
    if left:   # power board, natural orientation: board x = u - BOARD_U0, board y = 4.5 - v
        cut += box(BOARD_U0 + 10.2 - 2.5, BOARD_U0 + 10.2 + 2.5, -10, -BAY['hv'] + 0.1, 2.6, 10)   # SW701 side button
        for x in (12.9, 14.9, 16.9):
            lidcut += cyl_z(BOARD_U0 + x, 4.5 - 0.9, 0, 10, 0.6)                                   # LED light holes
        for x in (27.0, 32.0):
            lidcut += cyl_z(BOARD_U0 + x, -2.5, 0, 10, 1.55)                                       # 3 mm charge contacts
    return tray - cut, lid - lidcut


def board_env(length, thick):
    """Board + parts envelope sitting on the tallest inner-face part."""
    return box(BOARD_U0, BOARD_U0 + length, -4.5, 4.5, FLOOR + 0.05, FLOOR + 0.05 + thick)


# ---------------------------------------------------------------- output
def write_stl(m, name):
    mesh = m.to_mesh()
    v = np.asarray(mesh.vert_properties, dtype=np.float32)[:, :3]
    t = np.asarray(mesh.tri_verts, dtype=np.int64)
    tri = v[t]
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    rec = np.zeros(len(t), dtype=[('n', '<3f4'), ('v', '<9f4'), ('a', '<u2')])
    rec['n'], rec['v'] = n, tri.reshape(-1, 9)
    path = os.path.join(OUT, name + '.stl')
    with open(path, 'wb') as f:
        f.write(('EEG lab frame ' + name).ljust(80)[:80].encode())
        f.write(struct.pack('<I', len(t)))
        f.write(rec.tobytes())
    return path


def report(name, m):
    bb = m.bounding_box()
    size = [bb[3] - bb[0], bb[4] - bb[1], bb[5] - bb[2]]
    print('%-18s %-8s bodies %d  %6.1f x %5.1f x %5.1f mm  %5.2f cm3  %d tris' % (
        name, str(m.status()).split('.')[-1], len(m.decompose()), size[0], size[1], size[2], m.volume() / 1000, m.num_tri()))


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    F = front()
    TL, LL = temple(True)
    TR, LR = temple(False)
    TL_G = [[0, 0, 1, XI], [0, 1, 0, YT], [-1, 0, 0, ZT]]        # temple-local -> global, left side
    parts = {
        'front': F.rotate([180, 0, 0]).translate([0, 0, 0]),                                  # front face on the bed
        'temple_left_tray': TL, 'temple_right_tray': TR.mirror([0, 1, 0]),                    # inner face on the bed
        'temple_left_lid': LL.rotate([180, 0, 0]).translate([0, 0, TT]),                      # outer face on the bed
        'temple_right_lid': LR.mirror([0, 1, 0]).rotate([180, 0, 0]).translate([0, 0, TT]),
    }
    for k, m in parts.items():
        report(k, m)
        write_stl(m, k)
    asm = F + xf(TL + LL, TL_G) + mirror_x(xf(TR + LR, TL_G))
    write_stl(asm, 'assembly')
    report('assembly', asm)
    # checks
    print('\nchecks')
    print('  front vs left temple overlap   %.3f mm3' % (F ^ xf(TL + LL, TL_G)).volume())
    print('  front vs right temple overlap  %.3f mm3' % (F ^ mirror_x(xf(TR + LR, TL_G))).volume())
    for name, tray, lid, L, T in (('main (right)', TR, LR, 37.75, 3.28), ('power (left)', TL, LL, 36.25, 3.43)):
        env = board_env(L, T)
        print('  %-13s board envelope %.2f x 9.00 x %.2f: overlap with tray %.3f, with lid %.3f mm3; clearance under lid %.2f mm' % (
            name, L, T, (env ^ tray).volume(), (env ^ lid).volume(), W_LID - (FLOOR + 0.05 + T)))
    cell = box(CELL['u0'] + 1, CELL['u0'] + 31, -4.25, 4.25, FLOOR + 0.05, FLOOR + 3.85)
    print('  cell 30 x 8.5 x 3.8: overlap with tray %.3f, lid %.3f mm3' % ((cell ^ TL).volume(), (cell ^ LL).volume()))
    flex = (BOARD_U0 + 2.1) * 2 + 2 * abs(ZT + D) + 2 * (XI + 1.6)
    print('  flex path, connector to connector: about %.0f mm (jumper is 180 mm)' % flex)
    print('  inside width between temples %.0f mm, overall width %.0f mm, temple length %.0f mm' % (2 * XI, 2 * (XI + TT), TIP[-1][0] - ZT - D))
