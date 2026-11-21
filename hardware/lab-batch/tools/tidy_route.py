"""Tidy the grid-routed copper: straight and 45-degree runs, no stair-steps, no vias that change nothing.

The grid router leaves each track as many 0.05 mm steps, and string-pulling turns some of them into odd angles.
This pass rewrites each run the way a person routes it:
  1. chains: a run of same-net, same-layer, same-width segments between fixed points (pads, vias, junctions, ends,
     and any point another segment touches) is one chain; only its interior bend points may move
  2. pull: walking the chain, jump to the farthest later point that one straight/45-degree segment, or a
     straight + 45-degree pair, reaches through free cells (the router's own clearance maps: netclass
     clearance + half width + margin to every other-net item, edges and keep-outs); new copper is added to the maps
     so later chains keep clear of it
  3. vias: a via on a net without a pour whose tracks all sit on one layer is dropped (then chains are pulled again)
  4. check: zones refill, KiCad DRC runs; if it finds a new error or one more unconnected pair, the chains near each
     problem are put back as they were and the pass runs again without them

RF nets are left as placed. usage: tidy_route.py main|power   (KiCad's python; edits <key>/<key>.kicad_pcb in place)
"""
import collections
import math
import os
import re
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import autoroute as ar  # noqa: E402

pcbnew, np, MM, TO, G = ar.pcbnew, ar.np, ar.MM, ar.TO, ar.G
KEEP = []   # removed items and old boards stay referenced: letting SWIG free them corrupts later pcbnew calls
Q = 1000    # node key: positions rounded to 1 um


def _u(t):
    return t.m_Uuid.AsString()


def _key(p):
    return (round(TO(p.x) * Q), round(TO(p.y) * Q))


def _on_line(t, k, tol=2):
    """True if node k (um) lies on the centre line of track t, within tol um."""
    ax, ay = _key(t.GetStart())
    bx, by = _key(t.GetEnd())
    px, py = k
    dx, dy = bx - ax, by - ay
    L2 = dx * dx + dy * dy
    if L2 == 0:
        return False
    u = ((px - ax) * dx + (py - ay) * dy) / L2
    if u <= 0 or u >= 1:
        return False
    return math.hypot(ax + u * dx - px, ay + u * dy - py) <= tol


def _covered(mm, p, r):
    """True if point p (mm) lies within r of the polyline mm."""
    px, py = p
    for (ax, ay), (bx, by) in zip(mm, mm[1:]):
        dx, dy = bx - ax, by - ay
        L2 = dx * dx + dy * dy
        u = 0 if L2 == 0 else max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / L2))
        if math.hypot(ax + u * dx - px, ay + u * dy - py) <= r:
            return True
    return False


def _clear(free, a, b):
    """True if a track centre line from a to b (fractional grid coords i, j) runs through free cells only."""
    (i0, j0), (i1, j1) = a, b
    n = int(max(abs(i1 - i0), abs(j1 - j0)) * 4) + 1
    t = np.linspace(0, 1, n + 1)
    fi, fj = i0 + (i1 - i0) * t, j0 + (j1 - j0) * t
    ny, nx = free.shape
    for ii in (np.floor(fi).astype(int), np.ceil(fi).astype(int)):
        for jj in (np.floor(fj).astype(int), np.ceil(fj).astype(int)):
            if ii.min() < 0 or jj.min() < 0 or ii.max() >= ny or jj.max() >= nx or not free[ii, jj].all():
                return False
    return True


def _octo(a, b):
    """Straight/45-degree ways from a to b: [[a, b]] if one segment does it, else the two two-segment options."""
    di, dj = b[0] - a[0], b[1] - a[1]
    if abs(di) < 1e-6 or abs(dj) < 1e-6 or abs(abs(di) - abs(dj)) < 1e-6:
        return [[a, b]]
    d = min(abs(di), abs(dj))
    si, sj = math.copysign(1, di), math.copysign(1, dj)
    m1 = (a[0] + si * d, a[1] + sj * d)            # 45 first, then straight
    m2 = (b[0] - si * d, b[1] - sj * d)            # straight first, then 45
    return [[a, m1, b], [a, m2, b]]


def _pull(pts, free, ok_seg):
    """pts: fractional grid points of a chain. Returns the new point list (ends kept)."""
    out = [pts[0]]
    a = 0
    n = len(pts)
    while a < n - 1:
        done = False
        for b in range(n - 1, a, -1):
            for way in _octo(pts[a], pts[b]):
                if all(_clear(free, p, q) for p, q in zip(way, way[1:])):
                    out.extend(way[1:])
                    a, done = b, True
                    break
            if done:
                break
        if not done:                               # keep the original segment (it is the net's own copper)
            out.append(pts[a + 1])
            a += 1
    # drop collinear middle points
    res = [out[0]]
    for p in out[1:]:
        if len(res) >= 2:
            (i0, j0), (i1, j1) = res[-2], res[-1]
            if abs((i1 - i0) * (p[1] - j1) - (j1 - j0) * (p[0] - i1)) < 1e-6 and (i1 - i0) * (p[0] - i1) + (j1 - j0) * (p[1] - j1) >= 0:
                res[-1] = p
                continue
        if math.hypot(p[0] - res[-1][0], p[1] - res[-1][1]) > 1e-6:
            res.append(p)
    return res


class Tidy:
    def __init__(self, key, skip=()):
        self.key = key
        self.B = ar.Board(key)
        self.skip = set(skip)            # chain ids (first/last node keys) left alone
        self.pour = {z.GetNetCode() for z in self.B.b.Zones() if not z.GetIsRuleArea()}

    def chains(self):
        B = self.B
        segs = [t for t in B.b.GetTracks() if t.Type() == pcbnew.PCB_TRACE_T]
        vlist = [v for v in B.b.GetTracks() if v.Type() == pcbnew.PCB_VIA_T]
        vias = {_key(v.GetPosition()) for v in vlist}
        pads = [pd for fp in B.b.GetFootprints() for pd in fp.Pads()]
        ends = {}
        for t in segs:
            for p in (t.GetStart(), t.GetEnd()):
                ends.setdefault((t.GetNetCode(), t.GetLayer(), _key(p)), []).append(t)
        fixed = set()
        by_net = {}
        for t in segs:
            by_net.setdefault((t.GetNetCode(), t.GetLayer()), []).append(t)
        pinned = {}                      # segment -> points (um) where another track ends on its copper mid-span
        for (code, layer, k), ts in ends.items():
            if k in vias or len(ts) != 2 or ts[0].GetWidth() != ts[1].GetWidth():
                fixed.add((code, layer, k))
                continue
            pos = pcbnew.VECTOR2I(MM(k[0] / Q), MM(k[1] / Q))
            if any(pd.GetNetCode() == code and pd.IsOnLayer(layer) and pd.HitTest(pos) for pd in pads) or                     any(v.GetNetCode() == code and v.HitTest(pos) for v in vlist):
                fixed.add((code, layer, k))
        for (code, layer, k), ts in ends.items():
            if len(ts) == 1 or (code, layer, k) in fixed:
                pos = pcbnew.VECTOR2I(MM(k[0] / Q), MM(k[1] / Q))
                for o in by_net[(code, layer)]:
                    if _key(o.GetStart()) != k and _key(o.GetEnd()) != k and (
                            _on_line(o, k) or (len(ts) == 1 and o.HitTest(pos, MM(0.001)))):
                        pinned.setdefault(_u(o), []).append(k)
        seen, out = set(), []
        for t in segs:
            if _u(t) in seen:
                continue
            code, layer = t.GetNetCode(), t.GetLayer()
            # walk to one end of the chain
            chain = [t]
            seen.add(_u(t))
            for direction in (0, 1):
                cur = t
                node = _key(t.GetEnd() if direction == 0 else t.GetStart())
                while (code, layer, node) not in fixed:
                    nxt = [o for o in ends[(code, layer, node)] if _u(o) != _u(cur)]
                    if len(nxt) != 1 or _u(nxt[0]) in seen:
                        break
                    cur = nxt[0]
                    seen.add(_u(cur))
                    if direction == 0:
                        chain.append(cur)
                    else:
                        chain.insert(0, cur)
                    node = _key(cur.GetEnd()) if _key(cur.GetStart()) == node else _key(cur.GetStart())
            # ordered points
            if len(chain) == 1:
                pts = [_key(t.GetStart()), _key(t.GetEnd())]
            else:
                a, b = chain[0], chain[1]
                sa, ea = _key(a.GetStart()), _key(a.GetEnd())
                first = ea if ea in (_key(b.GetStart()), _key(b.GetEnd())) else sa
                pts = [sa if first == ea else ea, first]
                for s in chain[1:]:
                    k0, k1 = _key(s.GetStart()), _key(s.GetEnd())
                    pts.append(k1 if k0 == pts[-1] else k0)
            out.append(dict(segs=chain, pts=pts, code=code, layer=layer, w=chain[0].GetWidth(),
                            pins=[k for s in chain for k in pinned.get(_u(s), [])], id=(code, layer, min(pts[0], pts[-1]), max(pts[0], pts[-1]))))
        return out

    def add(self, code, layer, w, pts_mm):
        B = self.B
        net = B.b.FindNet(code)
        li = ar.CU.index(layer)
        new = []
        for (xa, ya), (xb, yb) in zip(pts_mm, pts_mm[1:]):
            t = pcbnew.PCB_TRACK(B.b)
            t.SetStart(pcbnew.VECTOR2I(MM(xa), MM(ya)))
            t.SetEnd(pcbnew.VECTOR2I(MM(xb), MM(yb)))
            t.SetWidth(w)
            t.SetLayer(layer)
            t.SetNet(net)
            B.b.Add(t)
            new.append(t)
            B.items.append((t, code, {li}))
            for k in B.maps:
                B._apply(k, t, code, {li})
        return new

    def pull_all(self, log=print):
        B, g = self.B, self.B.g
        names = {n.GetNetCode(): nm for nm, n in B.netinfo.items()}
        changed, before, after = [], 0, 0
        for c in self.chains():
            name = names.get(c['code'], '')
            if c['id'] in self.skip or B.netclass(name) == 'RF' or len(c['pts']) < 3:
                continue
            li = ar.CU.index(c['layer'])
            if li not in ar.ROUTE:
                continue
            w = TO(c['w'])
            free = B.free(c['code'], name, w)[0][ar.ROUTE.index(li)]
            gp = [((y / Q - g.y0) / G, (x / Q - g.x0) / G) for x, y in c['pts']]
            new = _pull(gp, free, None)
            if len(new) >= len(gp):
                continue
            mm = [(float(g.x0 + j * G), float(g.y0 + i * G)) for i, j in new]
            mm[0], mm[-1] = (c['pts'][0][0] / Q, c['pts'][0][1] / Q), (c['pts'][-1][0] / Q, c['pts'][-1][1] / Q)
            if not all(_covered(mm, (x / Q, y / Q), TO(c['w']) / 2 - 0.005) for x, y in c['pins']):
                continue                   # a track that ends on this one would lose its connection
            for s in c['segs']:
                B.b.Remove(s)
            KEEP.extend(c['segs'])
            gone = {_u(s) for s in c['segs']}
            B.items = [it for it in B.items if it[0].Type() != pcbnew.PCB_TRACE_T or _u(it[0]) not in gone]
            self.add(c['code'], c['layer'], c['w'], mm)
            before += len(gp) - 1
            after += len(new) - 1
            changed.append(dict(id=c['id'], box=(min(p[0] for p in mm), min(p[1] for p in mm), max(p[0] for p in mm), max(p[1] for p in mm))))
        log('  pull: %d chains, %d segments -> %d' % (len(changed), before, after))
        return changed

    def drop_vias(self, log=print):
        B = self.B
        tracks = [t for t in B.b.GetTracks() if t.Type() == pcbnew.PCB_TRACE_T]
        pads = [pd for fp in B.b.GetFootprints() for pd in fp.Pads()]
        gone = []
        for v in [t for t in B.b.GetTracks() if t.Type() == pcbnew.PCB_VIA_T]:
            code = v.GetNetCode()
            p = v.GetPosition()
            k = _key(p)
            if code in self.pour or ('via', k) in self.skip:
                continue
            r = v.GetWidth(pcbnew.F_Cu) / 2 + MM(0.001)
            layers = {t.GetLayer() for t in tracks if t.GetNetCode() == code and
                      min((t.GetStart() - p).EuclideanNorm(), (t.GetEnd() - p).EuclideanNorm()) <= r}
            if len(layers) != 1 or any(pd.GetNetCode() == code and pd.HitTest(p) for pd in pads):
                continue
            B.b.Remove(v)
            KEEP.append(v)
            gone.append(dict(id=('via', k), box=(k[0] / Q, k[1] / Q, k[0] / Q, k[1] / Q)))
        log('  vias: dropped %d' % len(gone))
        return gone


def _score(d):
    errs = [v for v in d.get('violations', []) if v['severity'] == 'error']
    return len(d.get('unconnected_items', [])), errs, len(d.get('schematic_parity', []))


def tidy(key, log=print, max_iter=12):
    t0 = time.time()
    path = os.path.join(ar.ROOT, key, key + '.kicad_pcb')
    orig = open(path, encoding='utf-8').read()
    d0 = ar.Board(key).drc()
    base = _score(d0)
    net_of = lambda u: re.search(r'\[(.*?)\]', u['items'][0]['description']).group(1)
    per_net = lambda d: collections.Counter(net_of(u) for u in d.get('unconnected_items', []))
    base_un = per_net(d0)
    log('%s before: %d unconnected, %d errors, %d parity' % (key, base[0], len(base[1]), base[2]))

    def attempt(skip, quiet=False):
        open(path, 'w', encoding='utf-8').write(orig)
        lg = (lambda m: None) if quiet else log
        T = Tidy(key, skip)
        changed = T.pull_all(lg)
        KEEP.append(T)
        T.B.refill_save()
        T = Tidy(key, skip)
        changed += T.drop_vias(lg)
        changed += T.pull_all(lg)
        KEEP.append(T)
        T.B.refill_save()
        d = ar.Board(key).drc()
        un, errs, par = _score(d)
        return (un <= base[0] and len(errs) <= len(base[1]) and par <= base[2]), changed, d

    skip, last_spots = set(), None
    for it in range(max_iter):
        ok, changed, d = attempt(skip)
        un, errs, par = _score(d)
        log('  try %d: %d unconnected, %d errors, %d parity  %.0f s' % (it, un, len(errs), par, time.time() - t0))
        if ok:
            return d
        grew = {n for n, c in per_net(d).items() if c > base_un.get(n, 0)}
        for u in d.get('unconnected_items', []):
            if net_of(u) in grew:
                log('    new open: ' + ' -> '.join('%s @%.2f,%.2f' % (i['description'][:50], i['pos']['x'], i['pos']['y']) for i in u['items']))
        # put back every change near a new problem
        spots = [(i['pos']['x'], i['pos']['y']) for v in errs for i in v['items']]
        if un > base[0]:
            spots += [(i['pos']['x'], i['pos']['y']) for u in d.get('unconnected_items', []) if net_of(u) in grew
                      for i in u['items'] if (i['pos']['x'], i['pos']['y']) != (0, 0)]
        bad = {c['id'] for c in changed for x, y in spots
               if c['box'][0] - 0.6 <= x <= c['box'][2] + 0.6 and c['box'][1] - 0.6 <= y <= c['box'][3] + 0.6}
        if (not bad or sorted(spots) == last_spots) and len(changed) > 1:
            # the culprit is not near the problem (a pour island cut off elsewhere): bisect the changes
            cand = [c['id'] for c in changed]
            while len(cand) > 1:
                half = cand[:len(cand) // 2]
                ok_h, _, _ = attempt(skip | (set(cand) - set(half)), quiet=True)
                cand = cand[len(cand) // 2:] if ok_h else half
                log('    bisect: %d left  %.0f s' % (len(cand), time.time() - t0))
            bad = set(cand)
        elif not bad:
            bad = {c['id'] for c in changed}
        last_spots = sorted(spots)
        log('  putting back %d changes' % len(bad))
        skip |= bad
    open(path, 'w', encoding='utf-8').write(orig)
    log('  no clean result; board left as it was')
    return ar.Board(key).drc()


if __name__ == '__main__':
    for k in sys.argv[1:] or ['power', 'main']:
        tidy(k, log=lambda m: print(m, flush=True))
