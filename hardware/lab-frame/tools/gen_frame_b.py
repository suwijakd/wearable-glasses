"""Printable lab frame Rev B, built on the uploaded Wayfarer-style model (hardware/source-cad/wayfarer_glasses_print.step).

The outer surface of every part is the uploaded design. Changes, all on the head side or inside:
  temples   thickened on the inner (head) side and, near the hinge and at the cell's rear end only, scaled up in
            height a little, so the boards and cells fit; a pocket opens toward the head and is closed by an inner
            cover held by 2 x M1.6 screws; temple electrode cup on the inner face above the ear, mastoid cup on the
            tip, lead groove between them; strap eyelet at the tip
  front     shallow flex recess along the brow's rear face, nose-pad electrode bosses
  lenses    unchanged, optional (demo lenses)

Run with KiCad's Python (needs manifold3d in tools/.pylib) after the upload bodies exist (step_bodies.py,
front_half.py). Frames as in gen_frame.py: +X wearer's left, +Y up, +Z forward.
Pocket-local frame: u along the pocket axis (rearward), v up, w outward (away from the head).
"""
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '.pylib'))
sys.path.insert(0, HERE)
from manifold3d import Manifold, CrossSection, Mesh, JoinType, set_circular_segments  # noqa: E402
import upload_model as U  # noqa: E402
from gen_frame import box, cyl_z, write_stl, report  # noqa: E402

set_circular_segments(48)

# ---------------------------------------------------------------- parameters
P0 = 2.4            # minimum inner thickening (mm); more where the inner face bows outward, so the inner face is flat
COVER = 1.0         # inner cover thickness
DEPTH = 4.3         # pocket depth (cell 3.8, board envelopes 3.28 / 3.43)
WALL = 0.85         # minimum wall around the pockets (height is scaled up where the original temple is too low)
BLEND = 0.5         # half width of the band where the thickening is inserted (mm)
Z_KNUCKLE = -29.6   # the uploaded temple's main body starts here; nothing in front of it is changed
BOARD = dict(z0=-31.4, length=39.45, h=9.4, r=0.8)  # 1.5 flex + 37.75 board + 0.3; 9.0 wide + 0.2 a side
DIVIDER = 2.6
CELL = dict(length=30.6, h=8.9, r=1.0)               # 30 x 8.5 x 3.8 pouch cell + 0.3 / 0.2
REAR_WALL = 1.0
POCKET_DY = 0.0     # pocket centre line above the temple's own centre line (export_workbench.py uses this)
BOARD_U0 = 1.4      # board front end, from the pocket front (room for the flex to turn into the connector)
FLEX_SLOT = (0.0, 1.4, 5.2)                          # u0, u1, height: flex enters through the cover here
ELEC_R, ELEC_DEPTH, LEAD_R = 3.1, 2.5, 0.55
EL_TEMPLE_GAP = 4.6  # temple cup centre behind the rear screw
Z_MASTOID = -155.0
Z_EYELET = -167.0
SCREW_PILOT, SCREW_CLEAR, SCREW_HEAD = 0.65, 0.9, 1.6


def smooth(v, n):
    k = np.hanning(2 * n + 1)
    k /= k.sum()
    p = np.pad(v, n, mode='edge')
    return np.convolve(p, k, mode='valid')


def smoothstep(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3 - 2 * t)


def y_range(poly, x):
    ys = []
    for a, b in zip(poly, np.roll(poly, -1, 0)):
        if (a[0] - x) * (b[0] - x) < 0:
            ys.append(a[1] + (x - a[0]) / (b[0] - a[0]) * (b[1] - a[1]))
    return (min(ys), max(ys)) if ys else (np.nan, np.nan)


def main_poly(m, z):
    polys = m.slice(z).to_polygons()
    return max((np.asarray(p) for p in polys), key=len) if polys else None


# ---------------------------------------------------------------- temple profile (left temple, upload shape)
class Profile:
    def __init__(self, temple):
        self.zs = np.arange(-29.0, -121.01, -0.5)
        xi, yc, xo, top, bot = [], [], [], [], []
        for z in self.zs:
            p = main_poly(temple, z)
            bb = temple.slice(z).bounds()                     # whole section (knuckle + body near the hinge)
            top.append(bb[3])
            bot.append(bb[1])
            xs = np.linspace(p[:, 0].min(), p[:, 0].max(), 160)
            h = np.array([np.subtract(*y_range(p, x)[::-1]) for x in xs])
            hm = np.nanmax(h)
            xi.append(xs[np.argmax(h >= 0.85 * hm)])
            xo.append(p[:, 0].max())
            a, b = y_range(p, xi[-1] + 1.5)
            yc.append((a + b) / 2)
        xi, yc = np.array(xi), np.array(yc)
        fl = self.zs > -34.0                      # hinge flare: extrapolate the inner face from just behind it
        k = (self.zs <= -34.0) & (self.zs >= -42.0)
        xi[fl] = np.polyval(np.polyfit(self.zs[k], xi[k], 1), self.zs[fl])
        self.xi, self.yc, self.xo = smooth(xi, 3), smooth(yc, 3), np.array(xo)
        self.top, self.bot = smooth(np.array(top), 2), smooth(np.array(bot), 2)
        self.temple = temple

    def at(self, arr, z):
        return np.interp(-np.asarray(z), -self.zs, arr)


# ---------------------------------------------------------------- layout
def layout(pr):
    """Pocket floor lines (X at the cover face) and centre heights, per pocket, in the left temple."""
    zb0 = BOARD['z0']
    zb1 = zb0 - BOARD['length']
    zc0 = zb1 - DIVIDER
    zc1 = zc0 - CELL['length']
    pockets = []
    for name, z0, z1, h, r in (('board', zb0, zb1, BOARD['h'], BOARD['r']), ('cell', zc0, zc1, CELL['h'], CELL['r'])):
        zz = np.linspace(z0, z1, 40)
        xi = pr.at(pr.xi, zz)
        # flat inner face per pocket: chord of the inner face, P0 inward of it at its closest point
        chord = np.interp(zz, [z1, z0], [xi[-1], xi[0]])
        sag = (xi - chord).max()
        xf0, xf1 = xi[0] - P0 + COVER + max(0, -(xi - chord).min()), xi[-1] - P0 + COVER + max(0, -(xi - chord).min())
        yc = pr.at(pr.yc, zz)
        A = np.polyfit(zz, yc + POCKET_DY, 1)
        pockets.append(dict(name=name, z0=z0, z1=z1, h=h, r=r, xf=(xf0, xf1), y=(np.polyval(A, z0), np.polyval(A, z1)),
                            sag=sag))
    return pockets


def floor_x(pockets, z):
    """X of the pocket floor (cover/shell split) as a function of z, kinked at the divider."""
    zb, zc = pockets
    zm = (zb['z1'] + zc['z0']) / 2
    z = np.asarray(z, float)
    xb = np.interp(-z, [-zb['z0'], -zb['z1']], zb['xf'], left=np.nan, right=np.nan)
    xb = zb['xf'][0] + (zb['xf'][1] - zb['xf'][0]) * (z - zb['z0']) / (zb['z1'] - zb['z0'])
    xc = zc['xf'][0] + (zc['xf'][1] - zc['xf'][0]) * (z - zc['z0']) / (zc['z1'] - zc['z0'])
    return np.where(z >= zm, xb, xc)


def pocket_frame(pk):
    """Pocket-local (u, v, w) -> global matrix for the left temple."""
    o = np.array([pk['xf'][0], pk['y'][0], pk['z0']])
    e = np.array([pk['xf'][1], pk['y'][1], pk['z1']])
    a = (e - o) / np.linalg.norm(e - o)
    w = np.array([1.0, 0, 0]) - a[0] * a
    w /= np.linalg.norm(w)
    v = np.cross(w, a)
    return np.column_stack([a, v, w, o]), np.linalg.norm(e - o)


def pocket_cs(h, d, r):
    """Pocket cross-section in (w, v): square corners on the cover side, rounded on the deep side."""
    sq = CrossSection.square([d - r, h]).translate([0, -h / 2])
    rr = CrossSection.square([2 * r, h], True).offset(r, JoinType.Round) if r > 0 else CrossSection()
    rr = CrossSection.square([max(d - 2 * r, 0.01), h - 2 * r], True).offset(r, JoinType.Round).translate([d / 2, 0])
    return sq + rr


def prism_u(cs, u0, u1):
    """Extrude a (w, v) cross-section along u (pocket-local)."""
    return cs.extrude(u1 - u0).transform(np.array([[0, 0, 1, u0], [0, 1, 0, 0], [1, 0, 0, 0]], float))


# ---------------------------------------------------------------- warp
class Warp:
    """Inner-side thickening P(z) inserted at x = xi + 1, and a vertical stretch between new top and bottom edges.

    The needed height (scale s about the section centre) becomes target top/bottom edges; these are then made to
    run the same way as the original edges (top only falls toward the ear; bottom falls to its lowest point, then
    rises), so the outline gains height without new bumps or dips.
    """

    def __init__(self, pr, pockets, s):
        self.pr, self.zs = pr, pr.zs
        zb, zc = pockets
        xin = floor_x(pockets, self.zs) - COVER                      # wanted inner face: flat along each pocket
        P = pr.xi - xin
        z_end = rear_layout(pockets)['z_cup'] - ELEC_R - 1.5          # thick region ends just behind the temple cup
        ramp = smoothstep((Z_KNUCKLE - self.zs) / 2.5) * smoothstep((self.zs - (z_end - 6.0)) / 6.0)
        self.P = P * ramp
        # vertical: the extra height each edge needs, spread smoothly, then edges made to run like the original
        body = self.zs <= Z_KNUCKLE                                   # the knuckle in front is never stretched
        ib = np.where(body)[0]
        up = np.maximum(pr.yc + (pr.top - pr.yc) * s - pr.top, 0)     # needed raise of the top edge
        dn = np.maximum(pr.bot - (pr.yc - (pr.yc - pr.bot) * s), 0)   # needed drop of the bottom edge

        def spread(inc, n_dil=8, n_sm=14):
            a = inc.copy()
            a[~body] = a[ib[0]]                                       # hold the front value through the knuckle
            d = np.array([a[max(0, i - n_dil):i + n_dil + 1].max() for i in range(len(a))])
            return np.maximum(smooth(d, n_sm), inc)

        top_e = pr.top + spread(up)
        bot_e = pr.bot - spread(dn)
        k0 = ib[np.argmin(pr.bot[ib])]                               # lowest point of the original bottom edge
        top_f, bot_f = top_e.copy(), bot_e.copy()
        for i in ib:
            top_f[i] = top_e[i:].max()                                # never rises toward the ear
            bot_f[i] = bot_e[ib[0]:i + 1].min() if i <= k0 else bot_e[i:].min()
        top_f = np.maximum(smooth(top_f, 3), top_e)
        bot_f = np.minimum(smooth(bot_f, 3), bot_e)
        r = smoothstep((Z_KNUCKLE + 0.1 - self.zs) / 0.4)            # full stretch from just behind the knuckle
        self.top_new = pr.top + (top_f - pr.top) * r
        self.bot_new = pr.bot + (bot_f - pr.bot) * r
        self.s = (self.top_new - self.bot_new) / (pr.top - pr.bot)  # equivalent overall height scale, for reports
        self.z_end = z_end

    def __call__(self, pts):
        pr = self.pr
        z = pts[:, 2]
        P = np.interp(-z, -self.zs, self.P, left=0, right=0)
        xm = np.interp(-z, -self.zs, pr.xi, left=pr.xi[0], right=pr.xi[-1]) + 1.0
        f = lambda a: np.interp(-z, -self.zs, a)
        top, bot, top2, bot2 = f(pr.top), f(pr.bot), f(self.top_new), f(self.bot_new)
        out_of_range = (z > self.zs[0]) | (z < self.zs[-1])
        top2, bot2 = np.where(out_of_range, top, top2), np.where(out_of_range, bot, bot2)
        t = smoothstep((xm - pts[:, 0]) / (2 * BLEND) + 0.5)
        out = pts.copy()
        out[:, 0] = pts[:, 0] - P * t
        out[:, 1] = bot2 + (pts[:, 1] - bot) * (top2 - bot2) / (top - bot)
        return out


def subdivide(v, t):
    e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), axis=1)
    ue, inv = np.unique(e, axis=0, return_inverse=True)
    mid = len(v) + inv.reshape(3, -1).T
    v2 = np.vstack([v, (v[ue[:, 0]] + v[ue[:, 1]]) / 2])
    a, b, c = t[:, 0], t[:, 1], t[:, 2]
    ab, bc, ca = mid[:, 0], mid[:, 1], mid[:, 2]
    t2 = np.vstack([np.column_stack(x) for x in ((a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca))])
    return v2, t2


def warp_manifold(m, warp, n_sub=1):
    mesh = m.to_mesh()
    v = np.asarray(mesh.vert_properties, float)[:, :3]
    t = np.asarray(mesh.tri_verts, np.int64)
    for _ in range(n_sub):
        v, t = subdivide(v, t)
    out = Manifold(Mesh(vert_properties=warp(v).astype(np.float32), tri_verts=t.astype(np.uint32)))
    return out


def scale_needed(pr, pockets):
    """Per-z vertical scale so each pocket keeps WALL to the outside of the (unscaled) section at its deep end."""
    s = np.ones_like(pr.zs)
    for pk in pockets:
        for i, z in enumerate(pr.zs):
            if not (pk['z1'] - 0.5 <= z <= pk['z0'] + 0.5):
                continue
            zc = np.clip(z, pk['z1'], pk['z0'])
            f = (zc - pk['z0']) / (pk['z1'] - pk['z0'])
            yc_p = pk['y'][0] + f * (pk['y'][1] - pk['y'][0])
            xd = pk['xf'][0] + f * (pk['xf'][1] - pk['xf'][0]) + DEPTH        # deep end (original x: not moved)
            p = main_poly(pr.temple, z)
            yc = pr.at(pr.yc, z)
            need = 1.0
            r = pk['r']
            for dx, dh in ((0.0, r), (-0.3 * r, 0.286 * r), (-r, 0.0), (-2.0, 0.0)):   # points on the rounded deep corner
                lo, hi = y_range(p, xd + dx)
                top, bot = yc_p + pk['h'] / 2 - dh + WALL, yc_p - pk['h'] / 2 + dh - WALL
                need = max(need, (top - yc) / (hi - yc), (yc - bot) / (yc - lo))
            s[i] = max(s[i], need)
    return s


def cup_scale(pr, pockets, s):
    """Raise s where the temple electrode cup (in the inserted band, so the band height counts) needs it."""
    rl = rear_layout(pockets)
    for i, z in enumerate(pr.zs):
        dz = z - rl['z_cup']
        if abs(dz) > ELEC_R + WALL:
            continue
        c = np.sqrt(max((ELEC_R + WALL) ** 2 - dz * dz, 0))
        lo, hi = y_range(main_poly(pr.temple, z), pr.at(pr.xi, z) + 0.6)
        yc = pr.at(pr.yc, z)
        s[i] = max(s[i], c / (hi - yc), c / (yc - lo))
    return s


def rear_layout(pockets):
    """Positions behind the cell pocket, as u in the cell-pocket frame and as z."""
    zc = pockets[1]
    L = zc['z0'] - zc['z1']
    u_screw = L + REAR_WALL + 1.8
    u_cover_end = u_screw + 2.2
    u_cup = u_cover_end + 0.8 + ELEC_R
    k = (zc['z1'] - zc['z0']) / L
    return dict(u_screw=u_screw, u_cover_end=u_cover_end, u_cup=u_cup, z_cup=zc['z0'] + k * u_cup,
                z_cover_end=zc['z0'] + k * u_cover_end)


# ---------------------------------------------------------------- parts
def ubox(u0, u1, v0, v1, w0, w1):
    return box(u0, u1, v0, v1, w0, w1)   # gen_frame.box(x0, x1, y0, y1, z0, z1) in (u, v, w)


def wcyl(u, v, w0, w1, r):
    return cyl_z(u, v, w0, w1, r)        # cylinder along w


def cover_zone(pockets, z0, z1):
    zm = (pockets[0]['z1'] + pockets[1]['z0']) / 2
    zz = sorted({z0, zm, z1}, reverse=True)
    pts = np.array([(float(floor_x(pockets, z)), z) for z in zz] + [(20.0, z1), (20.0, z0)])
    if 0.5 * np.sum(pts[:, 0] * np.roll(pts[:, 1], -1) - np.roll(pts[:, 0], -1) * pts[:, 1]) < 0:
        pts = pts[::-1]
    cs = CrossSection([pts.tolist()])
    return cs.extrude(100).translate([0, 0, -60]).transform(np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]], float))


def inner_point(m, z, y):
    """Inner-face (min X) point of solid m at height y on the plane z."""
    p = main_poly(m, z)
    xs = []
    for a, b in zip(p, np.roll(p, -1, 0)):
        if (a[1] - y) * (b[1] - y) < 0:
            xs.append(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]))
    return min(xs)


def cup(origin, n, depth, r):
    """Electrode cup going depth into the body from origin against the outward normal n, with a lead hole."""
    n = np.asarray(n, float) / np.linalg.norm(n)
    a = np.cross(n, [0, 1.0, 0])
    a /= np.linalg.norm(a)
    b = np.cross(n, a)
    M = np.column_stack([a, b, n, origin])
    c = Manifold.cylinder(depth + 2.0, r).translate([0, 0, -depth])
    return c.transform(M)


def build_temple(TL, pr, pk, left, lab=True):
    """Shell and cover of the left temple shape (mirror for the right). lab=False: pockets only (product view)."""
    s = cup_scale(pr, pk, scale_needed(pr, pk))
    warp = Warp(pr, pk, s)
    T = warp_manifold(TL, warp, n_sub=0)             # the gmsh mesh is fine enough (0.2 mm edges); no simplify, it leaves slivers
    (Mb, Lb), (Mc, Lc) = pocket_frame(pk[0]), pocket_frame(pk[1])
    rl = rear_layout(pk)
    zone = cover_zone(pk, pk[0]['z0'] + 0.8, rl['z_cover_end'])
    # pockets (extend into the cover zone so no sliver is left on the floor)
    # pockets (extend into the cover zone so no sliver is left on the floor); end faces square to z
    cut = Manifold()
    for p, M, L in ((pk[0], Mb, Lb), (pk[1], Mc, Lc)):
        pr_ = prism_u(pocket_cs(p['h'], DEPTH + 0.5, p['r']).translate([-0.5, 0]), -1.0, L + 1.0).transform(M)
        cut += pr_ ^ box(0, 150, -50, 50, p['z1'], p['z0'])
    holes, cover_holes = Manifold(), Manifold()
    if not lab:
        return dict(T=T, shell=T - zone - cut, cover=T ^ zone, warp=warp, Mb=Mb, Mc=Mc, Lb=Lb, Lc=Lc, rl=rl, cut=cut, zone=zone)
    # wire notch through the divider on the cover side; lead groove from the temple cup to the cell pocket
    holes += ubox(-DIVIDER - 0.3, 0.3, -2.4, -1.2, -0.5, 0.8).transform(Mc)
    holes += ubox(Lc - 0.5, rl['u_cup'], -3.2, -2.2, -0.5, 0.9).transform(Mc)
    # screws: in the divider and behind the cell
    for u in (-DIVIDER / 2, rl['u_screw']):
        holes += wcyl(u, 0, -0.5, 3.6, SCREW_PILOT).transform(Mc)
        cover_holes += wcyl(u, 0, -COVER - 2, 0.5, SCREW_CLEAR).transform(Mc)
        cover_holes += wcyl(u, 0, -COVER - 2, -COVER + 0.5, SCREW_HEAD).transform(Mc)
    # flex (and nose-pad leads) slot through the cover at the pocket front
    cover_holes += ubox(FLEX_SLOT[0], FLEX_SLOT[1], -FLEX_SLOT[2] / 2, FLEX_SLOT[2] / 2, -COVER - 2, 0.5).transform(Mb)
    # temple electrode cup on the inner face, behind the cover
    holes += wcyl(rl['u_cup'], 0, -COVER - 2, -COVER + ELEC_DEPTH, ELEC_R).transform(Mc)
    # mastoid cup on the tip, axis along the tip's inner normal in plan
    zm = Z_MASTOID
    pa, pb = main_poly(T, zm + 4), main_poly(T, zm - 4)
    dx = pb[:, 0].mean() - pa[:, 0].mean()                 # tangent (dx, -8) in (x, z)
    n_out = np.array([-8.0, 0, -dx])                       # perpendicular in plan
    n_out = n_out if n_out[0] < 0 else -n_out              # pointing at the head (smaller x)
    pm = main_poly(T, zm)
    ym = (pm[:, 1].min() + pm[:, 1].max()) / 2 + 1.0
    o_m = np.array([inner_point(T, zm, ym), ym, zm])
    holes += cup(o_m, n_out, ELEC_DEPTH, ELEC_R)
    # lead groove on the inner face: mastoid cup -> temple cup
    zt = rl['z_cup']
    path = [o_m]
    for z in np.arange(zm + 4.0, zt - ELEC_R, 3.0):
        pz = main_poly(T, z)
        y = (pz[:, 1].min() + pz[:, 1].max()) / 2 - 0.5
        path.append(np.array([inner_point(T, z, y) + 0.3, y, z]))
    path.append(Mc @ np.array([rl['u_cup'], -1.5, -COVER + 0.3, 1.0]))
    for p, q in zip(path, path[1:]):
        holes += Manifold.batch_hull([Manifold.sphere(LEAD_R).translate(list(p)), Manifold.sphere(LEAD_R).translate(list(q))])
    # strap eyelet at the tip
    pe = main_poly(T, Z_EYELET)
    ye, xe = (pe[:, 1].min() + pe[:, 1].max()) / 2, (pe[:, 0].min() + pe[:, 0].max()) / 2
    holes += Manifold.cylinder(30, 1.1).rotate([0, 90, 0]).translate([xe - 15, ye, Z_EYELET])
    if left:   # power board: side button, LED light holes and charge contacts through the outer wall
        u0 = BOARD_U0
        holes += ubox(u0 + 10.2 - 2.5, u0 + 10.2 + 2.5, -pk[0]['h'] / 2 - 4, -pk[0]['h'] / 2 + 0.1, 1.6, DEPTH - 0.3).transform(Mb)
        for x in (12.9, 14.9, 16.9):
            holes += wcyl(u0 + x, 3.6, DEPTH - 0.5, DEPTH + 8, 0.6).transform(Mb)
        for x in (27.0, 32.0):
            holes += wcyl(u0 + x, -2.5, DEPTH - 0.5, DEPTH + 8, 1.55).transform(Mb)
    shell = T - zone - cut - holes
    cover = (T ^ zone) - cover_holes - holes
    return dict(T=T, shell=shell, cover=cover, warp=warp, Mb=Mb, Mc=Mc, Lb=Lb, Lc=Lc, rl=rl, cut=cut, zone=zone)


def min_wall(T, cut, zs):
    """Smallest wall (mm) between the pockets and the outside of T, from planar sections at zs."""
    worst = (9.0, None)
    for z in zs:
        a, c = T.slice(z), cut.slice(z)
        if c.area() < 1e-3:
            continue
        lo, hi = 0.0, 3.0
        for _ in range(12):
            mid = (lo + hi) / 2
            if (c - a.offset(-mid, JoinType.Round)).area() > 1e-4:
                hi = mid
            else:
                lo = mid
        if lo < worst[0]:
            worst = (lo, z)
    return worst


# ---------------------------------------------------------------- front
FLEX_W, FLEX_RECESS = 5.0, 0.3        # 4.5 mm jumper + clearance, recess depth on the brow's rear face
NOSE = dict(o=(7.9, -3.0, -7.4), n=(-0.85, -0.2, -0.5), boss_r=3.8, boss_len=4.6)   # left pad; right is mirrored


def yz_poly(m, x):
    """Planar section of m at X = x, as polygons in (Y, Z)."""
    g = m.transform(np.array([[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]], float))
    return [np.asarray(p) for p in g.slice(x).to_polygons()]


def brow_band(F):
    """Y range of the flex band across the brow: just under the top of the upper rim, for X = 0 .. 60."""
    xs = np.arange(0.0, 61.0, 2.0)
    top = []
    for x in xs:
        polys = yz_poly(F, x)
        top.append(max(p[:, 0].max() for p in polys))
    top = smooth(np.array(top), 2)
    return xs, top - 0.6 - FLEX_W, top - 0.6


def build_front(F):
    xs, y0, y1 = brow_band(F)
    pts = [(x, a) for x, a in zip(xs, y0)] + [(x, b) for x, b in zip(xs[::-1], y1[::-1])]
    pts = pts + [(-x, b) for x, b in pts[::-1]]
    band = CrossSection([[(float(x), float(y)) for x, y in pts]]).extrude(40).translate([0, 0, -35])
    band = band ^ box(-60, 60, -50, 50, -40, 5)
    rear = F - F.translate([0, 0, FLEX_RECESS])          # 0.3 mm layer under every rear-facing surface
    recess = rear ^ band
    # nose-pad electrode bosses with cups, lead hole out of the boss back, groove up the bridge to the brow band
    o, n = np.array(NOSE['o']), np.array(NOSE['n']) / np.linalg.norm(NOSE['n'])
    boss = cup(o, n, NOSE['boss_len'], NOSE['boss_r']) ^ Manifold.cylinder(NOSE['boss_len'] + 0.01, NOSE['boss_r']).transform(
        _frame(o, n)).translate(list(-n * NOSE['boss_len']))
    cuts = cup(o, n, ELEC_DEPTH, ELEC_R) + cup(o - n * ELEC_DEPTH, n, NOSE['boss_len'], 0.7)
    path = [o - n * (NOSE['boss_len'] - 0.6)]
    for y in np.arange(o[1] + 3.0, y0[0] + 1.0, 3.0):
        x = 10.5
        polys = yz_poly(F, x)
        zs = [p[:, 1].min() for p in polys if p[:, 0].min() <= y <= p[:, 0].max()]
        if zs:
            path.append(np.array([x, y, min(zs) + 0.25]))
    groove = Manifold()
    for p, q in zip(path, path[1:]):
        groove += Manifold.batch_hull([Manifold.sphere(LEAD_R).translate(list(p)), Manifold.sphere(LEAD_R).translate(list(q))])
    side = boss
    cut_side = cuts + groove
    out = F + side + side.mirror([1, 0, 0])
    out = out - recess - cut_side - cut_side.mirror([1, 0, 0])
    return out, dict(xs=xs, y0=y0, y1=y1, path=path)


def _frame(o, n):
    a = np.cross(n, [0, 1.0, 0])
    a /= np.linalg.norm(a)
    b = np.cross(n, a)
    return np.column_stack([a, b, n, o])


# ---------------------------------------------------------------- checks
def fold_check(F, T, pin=(68.17, -26.78), angles=(15, 30, 45, 60, 75, 90)):
    """Overlap (mm3) of the folded left temple with the front: rotate about the vertical pin axis, rear end inward."""
    res = []
    for a in angles:
        R = np.radians(a)
        M = np.array([[np.cos(R), 0, np.sin(R), 0], [0, 1, 0, 0], [-np.sin(R), 0, np.cos(R), 0]], float)
        t = T.translate([-pin[0], 0, -pin[1]]).transform(M).translate([pin[0], 0, pin[1]])
        res.append((a, (F ^ t).volume()))
    return res


def flex_length(t, pk, fr):
    """Rough jumper path, connector to connector: board -> cover slot -> temple inner face -> around the hinge on the
    head side -> along the brow band (rear face) -> mirror."""
    Mb = t['Mb']
    conn = Mb @ np.array([BOARD_U0 + 2.1, 0, 1.2, 1])
    slot = Mb @ np.array([0.7, 0, -COVER - 0.2, 1])
    hinge = np.array([65.5, slot[1], -27.0])
    xs, y0, y1 = fr['xs'], fr['y0'], fr['y1']
    pts = []
    for x, a, b in zip(xs[::-1], y0[::-1], y1[::-1]):
        polys = yz_poly(t['F'], x)
        yc = (a + b) / 2
        zs = [p[:, 1].min() for p in polys if p[:, 0].min() <= yc <= p[:, 0].max()]
        if zs:
            pts.append(np.array([x, yc, min(zs)]))
    path = [conn, slot, hinge] + pts
    half = sum(np.linalg.norm(q - p) for p, q in zip(path, path[1:]))
    return 2 * half


def env_box(M, u0, u1, v0, v1, w0, w1):
    return box(u0, u1, v0, v1, w0, w1).transform(M)


if __name__ == '__main__':
    import gen_frame
    OUT = os.path.join(HERE, '..', 'stl')
    os.makedirs(OUT, exist_ok=True)
    gen_frame.OUT = OUT
    TL = U.body('temple_left')
    pr = Profile(TL)
    pk = layout(pr)
    tl = build_temple(TL, pr, pk, True)
    tr = build_temple(TL, pr, pk, False)
    F, fr = build_front(U.body('front'))
    tl['F'] = F
    lens_l, lens_r = U.body('lens_left'), U.body('lens_right')
    mx = lambda m: m.mirror([1, 0, 0])
    shell_r, cover_r = mx(tr['shell']), mx(tr['cover'])
    # print orientation: front on its front face; shells on the outer face (cover side up); covers on their inner face
    parts = {
        'front': F.rotate([180, 0, 0]),
        'temple_left_shell': tl['shell'], 'temple_left_cover': tl['cover'],
        'temple_right_shell': shell_r, 'temple_right_cover': cover_r,
        'lens_left': lens_l, 'lens_right': lens_r,
    }
    for k, m in parts.items():
        report(k, m)
        write_stl(m, k)
    asm = Manifold.compose([F, tl['shell'], tl['cover'], shell_r, cover_r])      # no boolean: parts only touch
    write_stl(asm, 'assembly')
    print('%-18s %d tris (parts placed together, not unioned)' % ('assembly', asm.num_tri()))
    if os.environ.get('RENDER_DIR'):     # assembled parts as separate files, for the renders
        import gen_frame
        gen_frame.OUT = os.environ['RENDER_DIR']
        for k, m in (('b_front', F), ('b_shell_l', tl['shell']), ('b_cover_l', tl['cover']), ('b_shell_r', shell_r),
                     ('b_cover_r', cover_r), ('b_lens_l', lens_l), ('b_lens_r', lens_r), ('b_upload_tl', TL),
                     ('b_upload_tr', U.body('temple_right')),
                     ('b_env_board_l', env_box(tl['Mb'], BOARD_U0, BOARD_U0 + 36.25, -4.5, 4.5, 0.05, 3.48)),
                     ('b_env_cell_l', env_box(tl['Mc'], 0.3, 30.3, -4.25, 4.25, 0.05, 3.85))):
            gen_frame.write_stl(m, k)
        gen_frame.OUT = OUT
    print('\nchecks')
    print('  front vs temples overlap  L %.3f  R %.3f mm3' % ((F ^ (tl['shell'] + tl['cover'])).volume(),
                                                            (F ^ (shell_r + cover_r)).volume()))
    print('  shell vs cover overlap    %.3f mm3' % (tl['shell'] ^ tl['cover']).volume())
    deep = tl['cut'] - cover_zone(pk, 0, -200)
    w, z = min_wall(tl['T'], deep, np.arange(pk[0]['z0'] - 0.5, pk[1]['z1'] + 0.4, -0.5))
    print('  thinnest pocket wall      %.2f mm at z %.1f' % (w, z))
    for name, sh, cv, L, T in (('power (left)', tl['shell'], tl['cover'], 36.25, 3.43),
                               ('main (left-hand copy)', tr['shell'], tr['cover'], 37.75, 3.28)):
        e = env_box(tl['Mb'], BOARD_U0, BOARD_U0 + L, -4.5, 4.5, 0.05, 0.05 + T)
        print('  %-22s board %.2f x 9.00 x %.2f: overlap shell %.3f cover %.3f mm3, %.2f mm spare in depth' % (
            name, L, T, (e ^ sh).volume(), (e ^ cv).volume(), DEPTH - 0.05 - T))
    e = env_box(tl['Mc'], 0.3, 30.3, -4.25, 4.25, 0.05, 3.85)
    print('  cell 30 x 8.5 x 3.8: overlap shell %.3f cover %.3f mm3' % ((e ^ tl['shell']).volume(), (e ^ tl['cover']).volume()))
    print('  fold (angle, overlap mm3):', ['%d: %.2f' % r for r in fold_check(F, tl['shell'] + tl['cover'])])
    print('  fold, original temple:    ', ['%d: %.2f' % r for r in fold_check(U.body('front'), TL)])
    print('  flex path, connector to connector: about %.0f mm (jumper is 195 mm)' % flex_length(tl, pk, fr))
    th = tl['T'].slice(-55.0).bounds()
    print('  temple at z -55: %.1f thick (upload %.1f); max height scale %.3f at z %.1f; inside width %.1f mm' % (
        th[2] - th[0], 4.3, tl['warp'].s.max(), pr.zs[np.argmax(tl['warp'].s)], 2 * th[0]))
    sr = tl['warp'].s[pr.zs < -80]
    print('  height scale behind z -80: max %.3f at z %.1f' % (sr.max(), pr.zs[pr.zs < -80][np.argmax(sr)]))
