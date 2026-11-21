"""Grid autorouter that finishes the lab-batch boards after the generator's hand routes.

How it works:
  - The work list is KiCad's own: kicad-cli DRC reports every pair of copper islands that should be joined.
  - Each pair is routed by A* on a 0.05 mm grid over F.Cu, In2, In3 and B.Cu (EEG nets: F/In2/B, RF: F/B), with
    through vias (0.35 / 0.2 mm) where a layer change is cheaper than going around. In1 (solid GND) and In4 (supply
    pours) are left to the pours. GND and supply pins may drop their via inside their own SMD pad (VIA_IN_PAD; the
    fab notes ask for filled and capped vias).
  - Obstacles are every other-net pad, track, via and hole, inflated by the netclass clearance + half the track
    width + a grid margin, plus the board edge and every board or footprint keep-out area. Pours are not obstacles: they refill
    around new copper.
  - A pad on a net that has a pour may connect to that pour instead (a via into In1/In4, or a stub into an
    F/B pour), which is how the supply and GND pins reach their planes.
  - After each pass the zones are refilled, the board is saved and DRC runs again, until nothing is left
    unconnected or a pass makes no progress.

usage: autoroute.py main|power   (run with KiCad's python; edits <key>/<key>.kicad_pcb in place)
"""
import heapq
import json
import math
import os
import re
import subprocess
import sys
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import pcbnew  # noqa: E402
from sexpr import KICAD  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, '..'))
CLI = KICAD + '/bin/kicad-cli.exe'
MM, TO = pcbnew.FromMM, pcbnew.ToMM
G = 0.05                      # grid pitch, mm
VIA_D, VIA_DRILL = 0.35, 0.2
VIA_IN_PAD = True             # plane nets (GND, supplies) may drop a via inside their own SMD pad
def VIP_NETS(name):
    return (name,) if name == '/GND' or name.startswith('/VDD') or name.startswith('/AVDD') or name in ('/VSYS', '/VBAT', '/DVDD') else ()
HOLE_TO_HOLE = 0.25
VIA_COST = 260                # in tenths of a cell step: a via costs about 1.3 mm of track
CU = [pcbnew.F_Cu, pcbnew.In1_Cu, pcbnew.In2_Cu, pcbnew.In3_Cu, pcbnew.In4_Cu, pcbnew.B_Cu]
ROUTE = [0, 2, 3, 5]          # indices into CU that carry tracks: F, In2, In3, B (In1 GND, In4 supply pours)
STEP = {0: (10, 14), 2: (11, 15), 3: (11, 15), 5: (10, 14)}   # straight / diagonal step cost per layer
CLASS_W = {'Default': [0.12, 0.1], 'EEG': [0.15, 0.12, 0.1], 'Power': [0.25, 0.15, 0.1], 'RF': [0.2]}


# ---------------------------------------------------------------- geometry helpers
def polys_of(ps):
    out = []
    for i in range(ps.OutlineCount()):
        chains = [ps.Outline(i)] + [ps.Hole(i, h) for h in range(ps.HoleCount(i))]
        for ch in chains:
            n = ch.PointCount()
            if n >= 3:
                out.append(np.array([[TO(ch.CPoint(j).x), TO(ch.CPoint(j).y)] for j in range(n)]))
    return out


def item_polys(item, layer):
    ps = pcbnew.SHAPE_POLY_SET()
    item.TransformShapeToPolygon(ps, layer, 0, MM(0.003), pcbnew.ERROR_INSIDE)
    return polys_of(ps)


class Grid:
    def __init__(self, x0, y0, x1, y1):
        self.x0, self.y0 = x0, y0
        self.nx, self.ny = int(math.ceil((x1 - x0) / G)) + 1, int(math.ceil((y1 - y0) / G)) + 1
        self.xs = x0 + np.arange(self.nx) * G
        self.ys = y0 + np.arange(self.ny) * G

    def ij(self, x, y):
        return int(round((y - self.y0) / G)), int(round((x - self.x0) / G))

    def xy(self, i, j):
        return self.x0 + j * G, self.y0 + i * G

    def fill(self, polys, mask=None, value=True):
        """Even-odd scanline fill of polygons (mm) into a (ny, nx) mask; returns it."""
        if mask is None:
            mask = np.zeros((self.ny, self.nx), bool)
        if not polys:
            return mask
        E = np.concatenate([np.column_stack([p, np.roll(p, -1, 0)]) for p in polys])   # x1 y1 x2 y2
        ymin, ymax = min(p[:, 1].min() for p in polys), max(p[:, 1].max() for p in polys)
        xmin, xmax = min(p[:, 0].min() for p in polys), max(p[:, 0].max() for p in polys)
        i0, i1 = max(0, int(math.floor((ymin - self.y0) / G))), min(self.ny - 1, int(math.ceil((ymax - self.y0) / G)))
        j0, j1 = max(0, int(math.floor((xmin - self.x0) / G))), min(self.nx - 1, int(math.ceil((xmax - self.x0) / G)))
        if i0 > i1 or j0 > j1:
            return mask
        xs = self.xs[j0:j1 + 1]
        for i in range(i0, i1 + 1):
            y = self.ys[i]
            c = (E[:, 1] <= y) != (E[:, 3] <= y)
            if not c.any():
                continue
            e = E[c]
            xc = np.sort(e[:, 0] + (y - e[:, 1]) * (e[:, 2] - e[:, 0]) / (e[:, 3] - e[:, 1]))
            row = np.zeros(len(xs), bool)
            for a, b in zip(xc[0::2], xc[1::2]):
                row |= (xs >= a) & (xs <= b)
            if value is True:
                mask[i, j0:j1 + 1] |= row
            else:
                mask[i, j0:j1 + 1][row] = value
        return mask

    def disk(self, x, y, r, mask):
        i0, i1 = max(0, int((y - r - self.y0) / G)), min(self.ny - 1, int((y + r - self.y0) / G) + 1)
        j0, j1 = max(0, int((x - r - self.x0) / G)), min(self.nx - 1, int((x + r - self.x0) / G) + 1)
        if i0 > i1 or j0 > j1:
            return
        X, Y = np.meshgrid(self.xs[j0:j1 + 1], self.ys[i0:i1 + 1])
        mask[i0:i1 + 1, j0:j1 + 1] |= (X - x) ** 2 + (Y - y) ** 2 <= r * r


_OFF = {}


def island(mask, i, j):
    """The 8-connected part of mask that contains (or is nearest to) cell (i, j)."""
    import collections
    ny, nx = mask.shape
    if not mask.any():
        return mask.copy()
    if not (0 <= i < ny and 0 <= j < nx and mask[i, j]):
        ii, jj = np.where(mask)
        k = np.argmin((ii - i) ** 2 + (jj - j) ** 2)
        i, j = ii[k], jj[k]
    out = np.zeros_like(mask)
    out[i, j] = True
    q = collections.deque([(i, j)])
    while q:
        a, b = q.popleft()
        for da in (-1, 0, 1):
            for db in (-1, 0, 1):
                na, nb = a + da, b + db
                if 0 <= na < ny and 0 <= nb < nx and mask[na, nb] and not out[na, nb]:
                    out[na, nb] = True
                    q.append((na, nb))
    return out


def dilate(mask, r):
    """Cells within r (mm) of a True cell."""
    n = int(math.ceil(r / G))
    key = round(r, 4)
    if key not in _OFF:
        _OFF[key] = [(di, dj) for di in range(-n, n + 1) for dj in range(-n, n + 1) if (di * G) ** 2 + (dj * G) ** 2 <= r * r + 1e-9]
    out = mask.copy()
    ny, nx = mask.shape
    for di, dj in _OFF[key]:
        if di == 0 and dj == 0:
            continue
        src = mask[max(0, -di):ny - max(0, di), max(0, -dj):nx - max(0, dj)]
        out[max(0, di):ny - max(0, -di) if di < 0 else ny, max(0, dj):nx - max(0, -dj) if dj < 0 else nx] |= src
    return out


# ---------------------------------------------------------------- board model
DELTA = 0.012                 # residual deviation of a track from its checked cell centres, mm
HOLE_CLR = 0.2                # copper to hole (min_hole_clearance)
EDGE_CLR = 0.2                # copper to board edge


class Board:
    """Copper of the board as items, and per-(track width, clearance) maps of where a track centre may go.

    An obstacle map is built by inflating every item with KiCad's own polygon buffer to exactly the needed
    distance and filling it on the grid, so a free cell centre is a legal track centre. Each cell stores the
    net that blocks it, or 'multi' when two nets do; a net may pass cells blocked only by itself."""

    def __init__(self, key):
        self.key = key
        self.path = os.path.join(ROOT, key, key + '.kicad_pcb')
        self.b = pcbnew.LoadBoard(self.path)
        ps = pcbnew.SHAPE_POLY_SET()
        self.b.GetBoardPolygonOutlines(ps, False)
        self.outline = polys_of(ps)
        allp = np.concatenate(self.outline)
        self.g = Grid(allp[:, 0].min() - 0.3, allp[:, 1].min() - 0.3, allp[:, 0].max() + 0.3, allp[:, 1].max() + 0.3)
        self.inside = self.g.fill(self.outline)
        pro = json.load(open(os.path.join(ROOT, key, key + '.kicad_pro'), encoding='utf-8'))
        self.patterns = [(re.compile('^' + re.escape(p['pattern']).replace('\\*', '.*') + '$'), p['netclass'])
                         for p in pro['net_settings']['netclass_patterns']]
        self.netinfo = {n.GetNetname(): n for n in self.b.GetNetsByNetcode().values()}
        self.class_clr = {c['name']: c['clearance'] for c in pro['net_settings']['classes']}
        self.code_clr = {n.GetNetCode(): self.clr(nm) for nm, n in self.netinfo.items()}
        self.rebuild()

    def netclass(self, name):
        for rx, c in self.patterns:
            if rx.match(name):
                return c
        return 'Default'

    def clr(self, name):
        return max(0.1, self.class_clr.get(self.netclass(name), self.class_clr.get('Default', 0.1)))

    def rebuild(self):
        g = self.g
        self.items = []            # (obj, code, set of CU indices)
        self.holes = []            # (x, y, r, code); NPTH code -1
        self.pads_any = np.zeros((g.ny, g.nx), bool)
        self.pad_core = {}         # net code -> cells where a via sits wholly inside one of its SMD pads (via-in-pad,
                                   # filled and capped: the same process the crystal and exposed-pad vias need)
        for fp in self.b.GetFootprints():
            for pd in fp.Pads():
                pos = pd.GetPosition()
                dr = TO(max(pd.GetDrillSize().x, pd.GetDrillSize().y)) / 2
                if pd.GetAttribute() == pcbnew.PAD_ATTRIB_NPTH:
                    self.holes.append((TO(pos.x), TO(pos.y), dr, -1))
                    continue
                if pd.GetAttribute() == pcbnew.PAD_ATTRIB_PTH:
                    self.holes.append((TO(pos.x), TO(pos.y), dr, pd.GetNetCode() or -1))
                lis = {li for li, L in enumerate(CU) if pd.IsOnLayer(L)}
                self.items.append((pd, pd.GetNetCode() or -1, lis))
                for li in lis & set(ROUTE):
                    self._fill(pd, CU[li], VIA_D / 2 + 0.03, self.pads_any)
                if VIA_IN_PAD and pd.GetAttribute() == pcbnew.PAD_ATTRIB_SMD and pd.GetNetCode() > 0                         and pd.GetNetname() in VIP_NETS(pd.GetNetname()):
                    L = CU[min(lis)] if lis else None
                    if L is not None:
                        ps = pcbnew.SHAPE_POLY_SET()
                        pd.TransformShapeToPolygon(ps, L, 0, MM(0.003), pcbnew.ERROR_INSIDE)
                        ps.Inflate(-MM(VIA_D / 2 + 0.01), pcbnew.CORNER_STRATEGY_ROUND_ALL_CORNERS, MM(0.003))
                        if ps.OutlineCount():
                            c = pd.GetNetCode()
                            if c not in self.pad_core:
                                self.pad_core[c] = np.zeros((g.ny, g.nx), bool)
                            g.fill(polys_of(ps), self.pad_core[c])
            for it in fp.GraphicalItems():
                lis = {li for li, L in enumerate(CU) if it.IsOnLayer(L)}
                if lis:
                    self.items.append((it, -1, lis))
        for t in self.b.GetTracks():
            if t.Type() == pcbnew.PCB_VIA_T:
                p = t.GetPosition()
                self.holes.append((TO(p.x), TO(p.y), TO(t.GetDrillValue()) / 2, t.GetNetCode()))
                self.items.append((t, t.GetNetCode(), set(range(len(CU)))))
            else:
                self.items.append((t, t.GetNetCode(), {CU.index(t.GetLayer())}))
        self.keep = []             # rule areas, board and footprint level: (outline, CU indices, no tracks, no vias)
        self.keep_cache = {}
        rules = [z for z in self.b.Zones() if z.GetIsRuleArea()]
        for fp in self.b.GetFootprints():
            rules += [z for z in fp.Zones() if z.GetIsRuleArea()]
        for z in rules:
            lis = {li for li, L in enumerate(CU) if z.IsOnLayer(L)}
            if lis and (z.GetDoNotAllowTracks() or z.GetDoNotAllowVias()):
                self.keep.append((pcbnew.SHAPE_POLY_SET(z.Outline()), lis, z.GetDoNotAllowTracks(), z.GetDoNotAllowVias()))
        self.zfill = {}
        for z in self.b.Zones():
            if z.GetIsRuleArea():
                continue
            for li, L in enumerate(CU):
                if z.IsOnLayer(L):
                    k = (z.GetNetCode(), li)
                    self.zfill[k] = self.zfill.get(k, np.zeros((g.ny, g.nx), bool)) | g.fill(polys_of(z.GetFilledPolysList(L)))
        self.maps = {}

    def keep_mask(self, kind, r, li=None):
        """Cells where a track (kind 'trk', on layer li) or via ('via') of copper radius r would enter a keep-out."""
        k = (kind, round(r, 4), li)
        if k not in self.keep_cache:
            m = np.zeros((self.g.ny, self.g.nx), bool)
            for ps, lis, notrk, novia in self.keep:
                hit = (notrk and li in lis) if kind == 'trk' else (novia or notrk)   # a via has copper on every layer
                if hit:
                    q = pcbnew.SHAPE_POLY_SET(ps)
                    q.Inflate(MM(r), pcbnew.CORNER_STRATEGY_ROUND_ALL_CORNERS, MM(0.002))
                    self.g.fill(polys_of(q), m)
            self.keep_cache[k] = m
        return self.keep_cache[k]

    def refresh_zones(self):
        g = self.g
        self.zfill = {}
        for z in self.b.Zones():
            if z.GetIsRuleArea():
                continue
            for li, L in enumerate(CU):
                if z.IsOnLayer(L):
                    k = (z.GetNetCode(), li)
                    self.zfill[k] = self.zfill.get(k, np.zeros((g.ny, g.nx), bool)) | g.fill(polys_of(z.GetFilledPolysList(L)))

    def _fill(self, obj, layer, r, mask):
        ps = pcbnew.SHAPE_POLY_SET()
        obj.TransformShapeToPolygon(ps, layer, MM(r), MM(0.003), pcbnew.ERROR_OUTSIDE)
        return self.g.fill(polys_of(ps), mask)

    @staticmethod
    def _mark(code_map, multi, m, code):
        ii, jj = np.where(m)
        cur = code_map[ii, jj]
        clash = (cur != 0) & (cur != code)
        multi[ii[clash], jj[clash]] = True
        empty = cur == 0
        code_map[ii[empty], jj[empty]] = code

    def _item_r(self, code, c_net, extra):
        return max(c_net, self.code_clr.get(code, 0.1)) + extra

    def _apply(self, key, obj, code, lis, hole=None):
        g = self.g
        mp = self.maps[key]
        if key[0] == 'trk':
            _, w, c_net = key
            if hole is not None:
                x, y, rh, hc = hole
                m = np.zeros((g.ny, g.nx), bool)
                g.disk(x, y, rh + HOLE_CLR + w / 2 + DELTA, m)
                for k in range(len(ROUTE)):
                    self._mark(mp['code'][k], mp['multi'][k], m, hc)
                return
            for k, li in enumerate(ROUTE):
                if li in lis:
                    m = self._fill(obj, CU[li], self._item_r(code, c_net, w / 2 + DELTA), None)
                    self._mark(mp['code'][k], mp['multi'][k], m, code)
        else:
            _, c_net = key
            if hole is not None:
                x, y, rh, hc = hole
                g.disk(x, y, rh + max(HOLE_TO_HOLE + VIA_DRILL / 2, HOLE_CLR + VIA_D / 2) + DELTA, mp['holes'])
                return
            for li in lis:
                r = max(self._item_r(code, c_net, VIA_D / 2), VIA_DRILL / 2 + HOLE_CLR) + DELTA
                m = self._fill(obj, CU[li], r, None)
                self._mark(mp['code'], mp['multi'], m, code)

    def _build(self, key):
        g = self.g
        z = lambda dt: np.zeros((g.ny, g.nx), dt)
        if key[0] == 'trk':
            self.maps[key] = {'code': [z(np.int32) for _ in ROUTE], 'multi': [z(bool) for _ in ROUTE]}
        else:
            self.maps[key] = {'code': z(np.int32), 'multi': z(bool), 'holes': z(bool)}
        for obj, code, lis in self.items:
            self._apply(key, obj, code, lis)
        for h in self.holes:
            self._apply(key, None, h[3], None, hole=h)

    def free(self, code, name, w):
        c = self.clr(name)
        kt, kv = ('trk', w, c), ('via', c)
        for k in (kt, kv):
            if k not in self.maps:
                self._build(k)
        mt, mv = self.maps[kt], self.maps[kv]
        edge = dilate(~self.inside, EDGE_CLR + w / 2 + DELTA + G)
        out = []
        for k, li in enumerate(ROUTE):
            cm = mt['code'][k]
            blk = ((cm != 0) & (cm != code)) | mt['multi'][k]
            nc = self.netclass(name)
            if (nc == 'RF' and li not in (0, 5)) or (nc == 'EEG' and li not in (0, 2, 5)):
                blk = np.ones_like(blk)  # RF on the outer layers; electrode inputs on F, B or In2 (next to the In1 GND plane)
            out.append(~(blk | edge | self.keep_mask('trk', w / 2 + DELTA, li)))
        vb = ((mv['code'] != 0) & (mv['code'] != code)) | mv['multi'] | mv['holes'] | (self.pads_any & ~self.pad_core[code] if code in self.pad_core else self.pads_any) | self.keep_mask('via', VIA_D / 2 + DELTA)
        vb |= dilate(~self.inside, EDGE_CLR + VIA_D / 2 + DELTA + G)
        assert vb.dtype == bool
        return out, ~vb

    # ---------------------------------------------------------------- items from DRC descriptions
    def find_item(self, desc, pos):
        m = re.match(r'(?:PTH |SMD |NPTH )?[Pp]ad (\S+) \[(.*?)\] of (\S+)', desc)
        x, y = pos['x'], pos['y']
        if m:
            num, net, ref = m.groups()
            fp = self.b.FindFootprintByReference(ref)
            for pd in fp.Pads():
                if pd.GetNumber() == num and abs(TO(pd.GetPosition().x) - x) < 0.05 and abs(TO(pd.GetPosition().y) - y) < 0.05:
                    return ('pad', pd)
            for pd in fp.Pads():
                if pd.GetNumber() == num:
                    return ('pad', pd)
        net = re.search(r'\[(.*?)\]', desc).group(1)
        code = self.netinfo[net].GetNetCode()
        if desc.startswith('Zone'):
            lm = re.search(r' on ([^\s,]+)', desc)
            return ('zone', (code, CU.index(self.b.GetLayerID(lm.group(1))), x, y))
        best, bd = None, 1e9
        for t in self.b.GetTracks():
            if t.GetNetCode() != code:
                continue
            if t.Type() == pcbnew.PCB_VIA_T:
                p = t.GetPosition()
                d = math.hypot(TO(p.x) - x, TO(p.y) - y)
            else:
                a, b = t.GetStart(), t.GetEnd()
                ax, ay, bx, by = TO(a.x), TO(a.y), TO(b.x), TO(b.y)
                L2 = (bx - ax) ** 2 + (by - ay) ** 2
                s = 0 if L2 == 0 else max(0, min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L2))
                d = math.hypot(ax + s * (bx - ax) - x, ay + s * (by - ay) - y)
            if d < bd:
                best, bd = t, d
        return ('track', best) if best is not None else (None, None)

    def item_masks(self, kind, obj):
        """Copper of an item per CU index."""
        g = self.g
        out = {}
        if kind == 'zone':
            code, li, x, y = obj
            out[li] = island(self.zfill.get((code, li), np.zeros((g.ny, g.nx), bool)), *g.ij(x, y))
            return out
        # the whole copper island the item belongs to (pads, tracks, vias; pours are handled as targets)
        if getattr(self, 'conn_dirty', True):
            self.b.BuildConnectivity()
            self.conn_dirty = False
        objs = [obj]
        try:
            objs += [it for it in self.b.GetConnectivity().GetConnectedItems(obj)
                     if it.GetClass() in ('PAD', 'PCB_TRACK', 'PCB_VIA', 'PCB_ARC')]
        except Exception:
            pass
        for o in objs:
            for li, L in enumerate(CU):
                if o.IsOnLayer(L):
                    m = out.get(li)
                    out[li] = g.fill(item_polys(o, L), m)
        return out

    # ---------------------------------------------------------------- commit
    def add_path(self, code, w, path):
        """path: list of (li, x, y); adds tracks and vias and updates the cached obstacle maps."""
        net = self.b.FindNet(code)
        segs, vias = [], []
        for (la, xa, ya), (lb, xb, yb) in zip(path, path[1:]):
            if la != lb:
                if (xa, ya) not in vias:
                    vias.append((xa, ya))
            elif la is not None and (xa, ya) != (xb, yb):
                segs.append((la, xa, ya, xb, yb))
        new = []
        for (li, xa, ya, xb, yb) in segs:
            t = pcbnew.PCB_TRACK(self.b)
            t.SetStart(pcbnew.VECTOR2I(MM(xa), MM(ya)))
            t.SetEnd(pcbnew.VECTOR2I(MM(xb), MM(yb)))
            t.SetWidth(MM(w))
            t.SetLayer(CU[li])
            t.SetNet(net)
            self.b.Add(t)
            self.conn_dirty = True
            new.append((t, code, {li}, None))
        for (x, y) in vias:
            v = pcbnew.PCB_VIA(self.b)
            v.SetPosition(pcbnew.VECTOR2I(MM(x), MM(y)))
            v.SetWidth(MM(VIA_D))
            v.SetDrill(MM(VIA_DRILL))
            v.SetNet(net)
            self.b.Add(v)
            self.conn_dirty = True
            h = (x, y, VIA_DRILL / 2, code)
            self.holes.append(h)
            new.append((v, code, set(range(len(CU))), h))
        for obj, c, lis, h in new:
            self.items.append((obj, c, lis))
            for key in self.maps:
                self._apply(key, obj, c, lis)
                if h is not None:
                    self._apply(key, None, c, None, hole=h)
        return len(segs), len(vias)

    def refill_save(self):
        pcbnew.ZONE_FILLER(self.b).Fill(self.b.Zones())
        self.b.Save(self.path)

    def drc(self):
        out = os.path.join(ROOT, self.key, self.key + '-drc.json')
        subprocess.run([CLI, 'pcb', 'drc', '--schematic-parity', '--severity-all', '--format', 'json', '-o', out, self.path],
                       capture_output=True)
        return json.load(open(out, encoding='utf-8'))


# ---------------------------------------------------------------- search
def astar(free, viaok, src, dst, vsrc, vdst, win, max_exp=1500000, pen=None):
    """free/src/dst: one mask per ROUTE layer; vsrc/vdst: cells where a via enters an inner-layer start / goal.
    win: (i0, i1, j0, j1). Returns [(k, i, j) or (k, i, j, 'via'), ...] with k an index into ROUTE, or None."""
    nl = len(free)
    i0, i1, j0, j1 = win
    H, W = i1 - i0 + 1, j1 - j0 + 1
    N = H * W
    fr = [f[i0:i1 + 1, j0:j1 + 1].ravel() for f in free]
    vo = viaok[i0:i1 + 1, j0:j1 + 1].ravel()
    pn = [p_[i0:i1 + 1, j0:j1 + 1].ravel() for p_ in pen] if pen is not None else None
    goal = [d[i0:i1 + 1, j0:j1 + 1].ravel() & fr[k] for k, d in enumerate(dst)]
    vgoal = vdst[i0:i1 + 1, j0:j1 + 1].ravel() & vo
    anyg = vgoal.copy()
    for gk in goal:
        anyg |= gk
    tg = np.where(anyg)[0]
    if len(tg) == 0:
        return None
    ti, tj = tg // W, tg % W
    ta, tb, tc, td = ti.min(), ti.max(), tj.min(), tj.max()
    cst = [STEP[ROUTE[k]] for k in range(nl)]

    def h(idx):
        i, j = divmod(idx, W)
        di = 0 if ta <= i <= tb else min(abs(i - ta), abs(i - tb))
        dj = 0 if tc <= j <= td else min(abs(j - tc), abs(j - td))
        return 10 * max(di, dj) + 4 * min(di, dj)

    dist = np.full(nl * N, 1 << 30, np.int64)
    par = np.full(nl * N, -1, np.int64)
    pq = []
    for k in range(nl):
        for idx in np.where(src[k][i0:i1 + 1, j0:j1 + 1].ravel() & fr[k])[0]:
            n = k * N + idx
            dist[n] = 0
            heapq.heappush(pq, (h(idx), 0, n))
    for idx in np.where(vsrc[i0:i1 + 1, j0:j1 + 1].ravel() & vo)[0]:
        for k in range(nl):
            if fr[k][idx]:
                n = k * N + idx
                if VIA_COST < dist[n]:
                    dist[n] = VIA_COST
                    par[n] = -2
                    heapq.heappush(pq, (VIA_COST + h(idx), VIA_COST, n))
    exp = 0
    end_via = None
    while pq:
        f, d, n = heapq.heappop(pq)
        if d > dist[n]:
            continue
        k, idx = divmod(n, N)
        if goal[k][idx]:
            end_via = False
            break
        if vgoal[idx]:
            end_via = True
            break
        exp += 1
        if exp > max_exp:
            return None
        i, j = divmod(idx, W)
        c1, c2 = cst[k]
        frk = fr[k]
        for di, dj, c in ((-1, 0, c1), (1, 0, c1), (0, -1, c1), (0, 1, c1), (-1, -1, c2), (-1, 1, c2), (1, -1, c2), (1, 1, c2)):
            ii, jj = i + di, j + dj
            if 0 <= ii < H and 0 <= jj < W:
                m = ii * W + jj
                if frk[m]:
                    nd = d + c if pn is None else d + c + int(pn[k][m])
                    nn = k * N + m
                    if nd < dist[nn]:
                        dist[nn] = nd
                        par[nn] = n
                        heapq.heappush(pq, (nd + h(m), nd, nn))
        if vo[idx]:
            for k2 in range(nl):
                if k2 != k and fr[k2][idx]:
                    nn = k2 * N + idx
                    nd = d + VIA_COST + (0 if pn is None else int(pn[k2][idx]))
                    if nd < dist[nn]:
                        dist[nn] = nd
                        par[nn] = n
                        heapq.heappush(pq, (nd + h(idx), nd, nn))
    if end_via is None:
        return None
    path = []
    while n >= 0:
        k, idx = divmod(n, N)
        i, j = divmod(idx, W)
        path.append((k, i + i0, j + j0))
        if par[n] == -2:
            path.append((k, i + i0, j + j0, 'via'))
            break
        n = par[n]
    path.reverse()
    if end_via:
        k, i, j = path[-1][:3]
        path.append((k, i, j, 'via'))
    return path


def simplify(path, free, g):
    """String-pull each same-layer run through free cells; keep layer changes."""
    out = []
    runs, cur = [], [path[0]]
    for p in path[1:]:
        if p[0] == cur[-1][0] and len(p) == 3 and len(cur[-1]) == 3:
            cur.append(p)
        else:
            runs.append(cur)
            cur = [p]
    runs.append(cur)

    def clear(k, a, b):
        # every quarter cell along the segment, all four surrounding cell centres must be free: a free centre is
        # exactly clear (obstacles are KiCad's own inflated polygons), and a point inside a square of four clear
        # centres is clear to within about 0.002 mm at these radii
        (i0, j0), (i1, j1) = a, b
        n = int(max(abs(i1 - i0), abs(j1 - j0)) * 4) + 1
        t = np.linspace(0, 1, n + 1)
        fi, fj = i0 + (i1 - i0) * t, j0 + (j1 - j0) * t
        for ii in (np.floor(fi).astype(int), np.ceil(fi).astype(int)):
            for jj in (np.floor(fj).astype(int), np.ceil(fj).astype(int)):
                if not free[k][ii, jj].all():
                    return False
        return True

    for run in runs:
        if len(run[0]) == 4:                      # inner-layer marker (via end)
            out.append(run[0])
            continue
        k = run[0][0]
        pts = [(p[1], p[2]) for p in run]
        res = [pts[0]]
        a = 0
        while a < len(pts) - 1:
            b = len(pts) - 1
            while b > a + 1 and not clear(k, pts[a], pts[b]):
                b -= 1
            res.append(pts[b])
            a = b
        out.extend((k, i, j) for i, j in res)
    return out



# ---------------------------------------------------------------- fan-out
def fine_pitch(fp):
    pads = [pd for pd in fp.Pads() if pd.GetAttribute() == pcbnew.PAD_ATTRIB_SMD]
    if len(pads) < 12:
        return False
    xy = np.array([[TO(pd.GetPosition().x), TO(pd.GetPosition().y)] for pd in pads])
    d = np.sqrt(((xy[:, None, :] - xy[None, :, :]) ** 2).sum(-1)) + np.eye(len(xy)) * 99
    return np.median(d.min(1)) <= 0.65          # QFNs and the 0.3 mm FH26 (two rows at 0.6 mm)


def fanout(B, un, log=print):
    """Stub + via for every unconnected pin of a fine-pitch IC, placed before anything else takes the space.
    Pins go round each package in angle order so neighbouring vias stagger."""
    pins = {}
    for u in un:
        for it in u['items'][:2]:
            m = re.match(r'(?:SMD )?[Pp]ad (\S+) \[(.*?)\] of (\S+)', it['description'])
            if m:
                pins[(m.group(3), m.group(1))] = m.group(2)
    by_ref = {}
    for (ref, num), net in pins.items():
        by_ref.setdefault(ref, []).append((num, net))
    g = B.g
    done = fail = 0
    for ref, lst in sorted(by_ref.items()):
        fp = B.b.FindFootprintByReference(ref)
        if fp is None or not fine_pitch(fp):
            continue
        c = fp.GetPosition()
        cx, cy = TO(c.x), TO(c.y)
        items = []
        for num, net in lst:
            pd = [q for q in fp.Pads() if q.GetNumber() == num]
            if not pd or pd[0].GetAttribute() != pcbnew.PAD_ATTRIB_SMD:
                continue
            pd = pd[0]
            px, py = TO(pd.GetPosition().x), TO(pd.GetPosition().y)
            items.append((math.atan2(py - cy, px - cx), pd, net, px, py))
        items.sort(key=lambda t: t[0])
        for ang, pd, net, px, py in items:
            code = pd.GetNetCode()
            fr, viaok = B.free(code, net, 0.1)
            near = np.zeros((g.ny, g.nx), bool)
            g.disk(px, py, 2.2, near)
            a = B.item_masks('pad', pd)
            src = [a.get(li, np.zeros((g.ny, g.nx), bool)) for li in ROUTE]
            dst = [np.zeros((g.ny, g.nx), bool) for _ in ROUTE]
            # existing own-net copper nearby is as good as a via
            zero = np.zeros((g.ny, g.nx), bool)
            i, j = g.ij(px, py)
            r = int(2.6 / G)
            win = (max(0, i - r), min(g.ny - 1, i + r), max(0, j - r), min(g.nx - 1, j + r))
            path = astar(fr, viaok, src, dst, zero, viaok & near, win, max_exp=200000)
            if path is None:
                fail += 1
                continue
            path = simplify(path, fr, g)
            pts = []
            for q in path:
                x, y = g.xy(q[1], q[2])
                pts.append((None if len(q) == 4 else ROUTE[q[0]], round(float(x), 4), round(float(y), 4)))
            B.add_path(code, 0.1, pts)
            done += 1
    log('    fan-out: %d pins, %d without room' % (done, fail))


# ---------------------------------------------------------------- negotiated (rip-up and reroute) routing
SOFT_COST = 90                # extra cost per cell when a route crosses another routed net (soft search only)
HIST_COST = 25                # per unit of history on a cell that has been fought over


class Dyn:
    """Routes placed in this pass. They are real board items but stay out of Board's fixed maps; their inflated
    footprints are kept per obstacle key as flat cell indices, so they can be torn up again cheaply."""

    def __init__(self, B):
        self.B = B
        self.routes = {}
        self.seen = set()
        self.nid = 0
        self.tot, self.vtot, self.vhole = {}, {}, {}
        n = B.g.ny * B.g.nx
        self.hist = [np.zeros(n, np.int32) for _ in ROUTE]

    def _foot(self, r, key):
        B, g = self.B, self.B.g
        code = r['code']
        if key[0] == 'trk':
            _, w, c = key
            out = {}
            for k, li in enumerate(ROUTE):
                m = np.zeros((g.ny, g.nx), bool)
                for obj, lis, hole in r['items']:
                    if li in lis:
                        B._fill(obj, CU[li], B._item_r(code, c, w / 2 + DELTA), m)
                    if hole is not None:
                        g.disk(hole[0], hole[1], hole[2] + HOLE_CLR + w / 2 + DELTA, m)
                out[k] = np.flatnonzero(m)
            return out
        _, c = key
        mv = np.zeros((g.ny, g.nx), bool)
        mh = np.zeros((g.ny, g.nx), bool)
        for obj, lis, hole in r['items']:
            for li in lis:
                B._fill(obj, CU[li], max(B._item_r(code, c, VIA_D / 2), VIA_DRILL / 2 + HOLE_CLR) + DELTA, mv)
            if hole is not None:
                g.disk(hole[0], hole[1], hole[2] + max(HOLE_TO_HOLE + VIA_DRILL / 2, HOLE_CLR + VIA_D / 2) + DELTA, mh)
        return {'v': np.flatnonzero(mv), 'h': np.flatnonzero(mh)}

    def _count(self, r, key, sign):
        fp = r['fp'][key]
        if key[0] == 'trk':
            for k in range(len(ROUTE)):
                np.add.at(self.tot[key][k], fp[k], sign)
        else:
            np.add.at(self.vtot[key], fp['v'], sign)
            np.add.at(self.vhole[key], fp['h'], sign)

    def ensure(self, key):
        n = self.B.g.ny * self.B.g.nx
        if key[0] == 'trk' and key not in self.tot:
            self.tot[key] = [np.zeros(n, np.int16) for _ in ROUTE]
        elif key[0] == 'via' and key not in self.vtot:
            self.vtot[key] = np.zeros(n, np.int16)
            self.vhole[key] = np.zeros(n, np.int16)
        else:
            return
        for r in self.routes.values():
            r['fp'][key] = self._foot(r, key)
            self._count(r, key, 1)

    def blocked(self, code, name, w):
        B, g = self.B, self.B.g
        c = B.clr(name)
        kt, kv = ('trk', w, c), ('via', c)
        self.ensure(kt)
        self.ensure(kv)
        n = g.ny * g.nx
        own = [np.zeros(n, np.int16) for _ in ROUTE]
        ownv = np.zeros(n, np.int16)
        for r in self.routes.values():
            if r['code'] == code:
                for k in range(len(ROUTE)):
                    own[k][r['fp'][kt][k]] += 1
                ownv[r['fp'][kv]['v']] += 1
        dblk = [((self.tot[kt][k] - own[k]) > 0).reshape(g.ny, g.nx) for k in range(len(ROUTE))]
        dv = (((self.vtot[kv] - ownv) > 0) | (self.vhole[kv] > 0)).reshape(g.ny, g.nx)
        return dblk, dv

    def histcost(self):
        g = self.B.g
        return [(h * HIST_COST).reshape(g.ny, g.nx) for h in self.hist]

    def add(self, job, code, w, path):
        B = self.B
        net = B.b.FindNet(code)
        items = []
        prev = None
        for (la, xa, ya), (lb, xb, yb) in zip(path, path[1:]):
            if la != lb:
                if prev != (xa, ya):
                    v = pcbnew.PCB_VIA(B.b)
                    v.SetPosition(pcbnew.VECTOR2I(MM(xa), MM(ya)))
                    v.SetWidth(MM(VIA_D))
                    v.SetDrill(MM(VIA_DRILL))
                    v.SetNet(net)
                    B.b.Add(v)
                    items.append((v, set(range(len(CU))), (xa, ya, VIA_DRILL / 2)))
                    prev = (xa, ya)
            elif la is not None and (xa, ya) != (xb, yb):
                t = pcbnew.PCB_TRACK(B.b)
                t.SetStart(pcbnew.VECTOR2I(MM(xa), MM(ya)))
                t.SetEnd(pcbnew.VECTOR2I(MM(xb), MM(yb)))
                t.SetWidth(MM(w))
                t.SetLayer(CU[la])
                t.SetNet(net)
                B.b.Add(t)
                items.append((t, {la}, None))
        rid = self.nid
        self.nid += 1
        B.conn_dirty = True
        r = {'job': job, 'code': code, 'items': items, 'fp': {}}
        for key in list(self.tot) + list(self.vtot):
            r['fp'][key] = self._foot(r, key)
            self._count(r, key, 1)
        self.routes[rid] = r
        return rid

    def remove(self, rid):
        r = self.routes.pop(rid)
        for key in r['fp']:
            self._count(r, key, -1)
        for obj, _, _ in r['items']:
            self.B.b.Remove(obj)
        self.B.conn_dirty = True
        return r['job']

    def culprits(self, cells, code, name, w):
        """Routes of other nets whose footprint a soft path crosses; bumps the history of those cells."""
        g = self.B.g
        c = self.B.clr(name)
        kt, kv = ('trk', w, c), ('via', c)
        per = [[] for _ in ROUTE]
        vias = []
        for q in cells:
            idx = q[1] * g.nx + q[2]
            per[q[0]].append(idx)
            if len(q) == 4:
                vias.append(idx)
        for a, b in zip(cells, cells[1:]):
            if a[0] != b[0]:
                vias.append(a[1] * g.nx + a[2])
        per = [np.array(x, np.int64) for x in per]
        vias = np.array(vias, np.int64)
        out = []
        for rid, r in self.routes.items():
            if r['code'] == code:
                continue
            hit = False
            for k in range(len(ROUTE)):
                if len(per[k]) and np.isin(per[k], r['fp'][kt][k]).any():
                    hit = True
                    self.hist[k][per[k][np.isin(per[k], r['fp'][kt][k])]] += 1
            if len(vias) and (np.isin(vias, r['fp'][kv]['v']).any() or np.isin(vias, r['fp'][kv]['h']).any()):
                hit = True
            if hit:
                out.append(rid)
        return out


def negotiate(B, jobs, log=print, max_iter=None, dyn=None):
    """Route all jobs; when one is blocked by routes placed earlier in this pass, tear those up and queue them
    again (each job at most 6 times)."""
    import collections
    dyn = dyn or Dyn(B)
    queue = collections.deque(jobs)
    rips = collections.Counter()
    jk = lambda j: (j[2], j[3], j[5], j[4]['x'], j[4]['y'])
    failed = set()
    max_iter = max_iter or 8 * len(jobs) + 50
    it = 0
    while queue and it < max_iter:
        it += 1
        job = queue.popleft()
        prio, dd, net, da, pa, db, pb = job
        ka, oa = B.find_item(da, pa)
        kb, ob = B.find_item(db, pb)
        if ka is None or kb is None:
            failed.add(net)
            continue
        code = B.netinfo[net].GetNetCode()
        sig = (net, da, db, round(pa['x'], 2), round(pa['y'], 2), round(pb['x'], 2), round(pb['y'], 2))
        strict = sig in dyn.seen
        dyn.seen.add(sig)
        r = route_pair(B, (ka, oa), (kb, ob), code, net, strict, dyn=dyn)
        if r is not None:
            dyn.add(job, code, r[0], r[1])
            continue
        sft = route_pair(B, (ka, oa), (kb, ob), code, net, strict, dyn=dyn, soft=True)
        if sft is None:
            failed.add(net)
            continue
        for rid in dyn.culprits(sft[1], code, net, sft[0]):
            j2 = dyn.remove(rid)
            rips[jk(j2)] += 1
            if rips[jk(j2)] <= 6:
                queue.append(j2)
            else:
                failed.add(j2[2])
        r = route_pair(B, (ka, oa), (kb, ob), code, net, strict, dyn=dyn)
        if r is not None:
            dyn.add(job, code, r[0], r[1])
        else:
            rips[jk(job)] += 1
            if rips[jk(job)] <= 6:
                queue.append(job)
            else:
                failed.add(net)
    for job in queue:
        failed.add(job[2])
    log('    negotiated: %d routes kept, %d iterations, %d rip-ups, unrouted nets %s' % (
        len(dyn.routes), it, sum(rips.values()), sorted(failed)))
    return failed

# ---------------------------------------------------------------- driver
def route_pair(B, a_item, b_item, code, name, strict, dyn=None, soft=False):
    g = B.g
    kinds = [a_item, b_item]
    masks = [B.item_masks(*it) for it in kinds]
    zones_on = {li: B.zfill[(code, li)] for (c, li) in B.zfill if c == code}

    def touches_zone(m):
        return any((m.get(li, False) & z).any() if li in m else False for li, z in zones_on.items())

    a, b = masks
    if not strict and zones_on and touches_zone(a) and not touches_zone(b):
        a, b = b, a
    for w in CLASS_W.get(B.netclass(name), [0.12, 0.1]):
        fr, viaok = B.free(code, name, w)
        pen = None
        if dyn is not None:
            dblk, dvblk = dyn.blocked(code, name, w)
            hist = dyn.histcost()
            if soft:
                pen = [hist[k] + dblk[k].astype(np.int32) * SOFT_COST for k in range(len(ROUTE))]
            else:
                fr = [fr[k] & ~dblk[k] for k in range(len(ROUTE))]
                viaok = viaok & ~dvblk
                pen = hist
        src = [a.get(li, np.zeros((g.ny, g.nx), bool)) for li in ROUTE]
        dst = [b.get(li, np.zeros((g.ny, g.nx), bool)).copy() for li in ROUTE]
        vsrc = np.zeros((g.ny, g.nx), bool)
        vdst = np.zeros((g.ny, g.nx), bool)
        for li in [x for x in range(len(CU)) if x not in ROUTE]:
            if li in a:
                vsrc |= a[li]
            if li in b:
                vdst |= b[li]
        if not strict:
            for li, z in zones_on.items():
                zz = z & ~a[li] if li in a else z          # never the source island itself
                if li in ROUTE:
                    dst[ROUTE.index(li)] |= zz
                elif li not in a:
                    vdst |= zz
        allm = np.zeros((g.ny, g.nx), bool)
        for m in src + dst + [vsrc, vdst]:
            allm |= m
        ii, jj = np.where(allm)
        if len(ii) == 0:
            return None
        # window: around the source and the nearest part of the target, never the whole of a big pour
        sa = np.zeros((g.ny, g.nx), bool)
        for m in src + [vsrc]:
            sa |= m
        si, sj = np.where(sa)
        if len(si) == 0:
            return None
        ci, cj = si.mean(), sj.mean()
        da = np.zeros((g.ny, g.nx), bool)
        for m in dst + [vdst]:
            da |= m
        di_, dj_ = np.where(da)
        if len(di_) == 0:
            return None
        nearest = np.argmin((di_ - ci) ** 2 + (dj_ - cj) ** 2)
        ti, tj = di_[nearest], dj_[nearest]
        pad = int(5.0 / G)
        win = (max(0, min(si.min(), ti) - pad), min(g.ny - 1, max(si.max(), ti) + pad),
               max(0, min(sj.min(), tj) - pad), min(g.nx - 1, max(sj.max(), tj) + pad))
        p = astar(fr, viaok, src, dst, vsrc, vdst, win, pen=pen)
        if p is None:
            continue
        if soft:
            return w, p
        p = simplify(p, fr, g)
        path = []
        for q in p:
            x, y = g.xy(q[1], q[2])
            li = None if len(q) == 4 else ROUTE[q[0]]
            path.append((li, round(float(x), 4), round(float(y), 4)))
        return w, path
    return None


def route_passes(key, first, max_pass=10, log=print):
    """Route until DRC reports nothing unconnected or two passes make no progress. `first`: nets routed first."""
    B = Board(key)
    d = B.drc()
    fanout(B, d.get('unconnected_items', []), log)
    B.refill_save()
    B = Board(key)
    d = B.drc()
    dyn = Dyn(B)
    best, stall, tried_strict = 10 ** 9, 0, set()
    failed = set()
    for npass in range(max_pass):
        un = d.get('unconnected_items', [])
        log('  pass %d: %d unconnected' % (npass, len(un)))
        if not un:
            break
        stall = stall + 1 if len(un) >= best else 0
        best = min(best, len(un))
        if stall >= 2:
            break
        jobs = []
        for u in un:
            (da, pa), (db, pb) = [(i['description'], i['pos']) for i in u['items'][:2]]
            net = re.search(r'\[(.*?)\]', da).group(1)
            dd = math.hypot(pa['x'] - pb['x'], pa['y'] - pb['y'])
            # plane connections first (a short via into a pour), then electrode inputs, then everything else
            code0 = B.netinfo[net].GetNetCode()
            has_pour = any(c == code0 for (c, li) in B.zfill)
            prio = 0 if B.netclass(net) in ('EEG', 'RF') else 1
            if net in first:
                prio = -1 - first[net]
            if has_pour:
                prio = -100
            jobs.append((prio, dd, net, da, pa, db, pb))
        jobs.sort()
        failed = negotiate(B, jobs, log, dyn=dyn)
        B.refill_save()
        B.refresh_zones()
        d = B.drc()
    return d, failed


def stitch(key, log=print, max_pass=4):
    """GND islands (pour fragments, pads) the DRC still lists: a short stub to the nearest legal via spot, and a
    via into the In1 GND plane."""
    for npass in range(max_pass):
        B = Board(key)
        d = B.drc()
        un = d.get('unconnected_items', [])
        gnd = [u for u in un if '[/GND]' in u['items'][0]['description']]
        if not gnd:
            break
        code = B.netinfo['/GND'].GetNetCode()
        g = B.g
        fr, viaok = B.free(code, '/GND', 0.15)
        done = 0
        for u in gnd:
            for it in u['items'][:2]:
                k, o = B.find_item(it['description'], it['pos'])
                if k is None:
                    continue
                m = B.item_masks(k, o)
                src = [m.get(li, np.zeros((g.ny, g.nx), bool)) for li in ROUTE]
                if not any(x.any() for x in src):
                    continue
                i, j = g.ij(it['pos']['x'], it['pos']['y'])
                near = np.zeros((g.ny, g.nx), bool)
                g.disk(it['pos']['x'], it['pos']['y'], 2.5, near)
                for x in src:
                    near |= x
                r = int(3.0 / G)
                win = (max(0, i - r), min(g.ny - 1, i + r), max(0, j - r), min(g.nx - 1, j + r))
                zero = np.zeros((g.ny, g.nx), bool)
                p = astar(fr, viaok, src, [zero for _ in ROUTE], zero, viaok & near, win, max_exp=150000)
                if p is None:
                    continue
                p = simplify(p, fr, g)
                pts = []
                for q in p:
                    x, y = g.xy(q[1], q[2])
                    pts.append((None if len(q) == 4 else ROUTE[q[0]], round(float(x), 4), round(float(y), 4)))
                B.add_path(code, 0.15, pts)
                fr, viaok = B.free(code, '/GND', 0.15)
                done += 1
                break
        B.refill_save()
        log('  stitch %d: %d GND islands joined to In1' % (npass, done))
        if not done:
            break
    return Board(key).drc()


def greedy_cleanup(key, log=print, max_pass=6):
    """After negotiation stalls: everything placed so far is fixed; route what is left one pair at a time."""
    B = Board(key)
    d = B.drc()
    last = None
    for npass in range(max_pass):
        un = d.get('unconnected_items', [])
        if not un or (last is not None and len(un) >= last):
            break
        last = len(un)
        ok = 0
        for u in sorted(un, key=lambda u: math.hypot(u['items'][0]['pos']['x'] - u['items'][1]['pos']['x'],
                                                     u['items'][0]['pos']['y'] - u['items'][1]['pos']['y'])):
            (da, pa), (db, pb) = [(i['description'], i['pos']) for i in u['items'][:2]]
            net = re.search(r'\[(.*?)\]', da).group(1)
            ka, oa = B.find_item(da, pa)
            kb, ob = B.find_item(db, pb)
            if ka is None or kb is None:
                continue
            code = B.netinfo[net].GetNetCode()
            r = route_pair(B, (ka, oa), (kb, ob), code, net, False)
            if r is not None:
                B.add_path(code, r[0], r[1])
                ok += 1
        B.refill_save()
        B = Board(key)
        d = B.drc()
        log('  cleanup %d: routed %d, %d unconnected' % (npass, ok, len(d.get('unconnected_items', []))))
    return d


def run(key, rounds=2, first=None):
    """first: net name -> priority, routed ahead of the rest (seed it with the nets an earlier run left open)."""
    t0 = time.time()
    path = os.path.join(ROOT, key, key + '.kicad_pcb')
    orig = open(path, encoding='utf-8').read()
    first, best = dict(first or {}), None
    for rnd in range(rounds):
        open(path, 'w', encoding='utf-8').write(orig)
        print('round %d (first: %s)  %.0f s' % (rnd, ', '.join(sorted(first, key=lambda n: -first[n])) or '-', time.time() - t0), flush=True)
        d, failed = route_passes(key, first, log=lambda m: print(m, flush=True))
        d = greedy_cleanup(key, log=lambda m: print(m, flush=True))
        stitch(key, log=lambda m: print(m, flush=True))
        d = greedy_cleanup(key, log=lambda m: print(m, flush=True))
        un = d.get('unconnected_items', [])
        errs = [v for v in d.get('violations', []) if v['severity'] == 'error']
        score = len(un) * 100 + len(errs)
        if best is None or score < best[0]:
            best = (score, open(path, encoding='utf-8').read(), d)
        if not un and not errs:
            break
        left = {re.search(r'\[(.*?)\]', u['items'][0]['description']).group(1) for u in un}
        for n in left | failed:
            first[n] = first.get(n, 0) + 1
    open(path, 'w', encoding='utf-8').write(best[1])
    d = Board(key).drc()
    un = d.get('unconnected_items', [])
    errs = [v for v in d.get('violations', []) if v['severity'] == 'error']
    print('%s: %d unconnected, %d DRC errors, %.0f s' % (key, len(un), len(errs), time.time() - t0))
    for v in errs[:30]:
        print('  ', v['type'], '|', ' / '.join(i['description'] for i in v['items'])[:200])
    for u in un[:30]:
        print('   open:', ' -> '.join(i['description'][:60] for i in u['items']))
    return d


if __name__ == '__main__':
    for k in sys.argv[1:] or ['power', 'main']:
        run(k)
