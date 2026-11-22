"""Push-aside routing for the connections the grid router leaves open (a scripted stand-in for Pcbnew's shove).

For each open pair that DRC lists, one at a time:
  1. search a route on a model where only pads, holes, keep-outs and the board edge are hard; other nets' tracks and
     vias may be crossed at a cost (autoroute.SOFT_COST per cell), so the search takes the path that disturbs least
  2. add the route; DRC names the other-net tracks and vias it collides with, and only those are removed
  3. the broken nets are re-routed with everything else fixed (autoroute.greedy_cleanup), dead-end stubs trimmed
  4. the result is kept only if DRC shows fewer unconnected pairs and no new errors; otherwise the board goes back

usage: push_route.py main|power [rounds]   (KiCad's python; edits <key>/<key>.kicad_pcb in place)
"""
import os
import re
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import autoroute as ar  # noqa: E402
import finish_route as fr  # noqa: E402

pcbnew, np, MM, TO = ar.pcbnew, ar.np, ar.MM, ar.TO
KEEP = fr.KEEP
HIT = ('clearance', 'shorting_items', 'tracks_crossing', 'hole_clearance', 'hole_to_hole', 'via_dangling',
       'copper_edge_clearance', 'items_not_allowed')


class _Soft:
    """Stands in for autoroute.Dyn: other nets' tracks and vias as soft (crossable at a cost) obstacles."""

    def __init__(self, full, hard):
        self.full, self.hard = full, hard

    def blocked(self, code, name, w):
        ff, fv = self.full.free(code, name, w)
        hf, hv = self.hard.free(code, name, w)
        return [hf[k] & ~ff[k] for k in range(len(ar.ROUTE))], hv & ~fv

    def histcost(self):
        g = self.hard.g
        return [np.zeros((g.ny, g.nx), np.int32) for _ in ar.ROUTE]


def _hard_board(key, code):
    """Board model whose obstacles are everything except other nets' tracks and vias."""
    B = ar.Board(key)
    keep = []
    for obj, c, lis in B.items:
        if obj.Type() in (pcbnew.PCB_TRACE_T, pcbnew.PCB_VIA_T, pcbnew.PCB_ARC_T) and c != code:
            continue
        keep.append((obj, c, lis))
    vias = {(round(TO(v.GetX()), 4), round(TO(v.GetY()), 4)) for v in B.b.GetTracks()
            if v.Type() == pcbnew.PCB_VIA_T and v.GetNetCode() != code}
    B.items = keep
    B.holes = [h for h in B.holes if not (h[3] != code and (round(h[0], 4), round(h[1], 4)) in vias)]
    B.maps = {}
    return B


def _score(d):
    errs = [v for v in d.get('violations', []) if v['severity'] == 'error']
    return len(d.get('unconnected_items', [])), len(errs), len(d.get('schematic_parity', []))


def _net(desc):
    m = re.search(r'\[(.*?)\]', desc)
    return m.group(1) if m else None


def push_one(key, u, log=print):
    (da, pa), (db, pb) = [(i['description'], i['pos']) for i in u['items'][:2]]
    net = _net(da)
    full = ar.Board(key)
    code = full.netinfo[net].GetNetCode()
    H = _hard_board(key, code)
    ka, oa = H.find_item(da, pa)
    kb, ob = H.find_item(db, pb)
    if ka is None or kb is None:
        log('    %s: endpoints not found' % net)
        return False
    r = ar.route_pair(H, (ka, oa), (kb, ob), code, net, False, dyn=_Soft(full, H), soft=True)
    if r is None:
        log('    %s: no path even through other nets' % net)
        return False
    w, p = r
    hf, _ = H.free(code, net, w)
    p = ar.simplify(p, hf, H.g)
    path = []
    for q in p:
        x, y = H.g.xy(q[1], q[2])
        path.append((None if len(q) == 4 else ar.ROUTE[q[0]], round(float(x), 4), round(float(y), 4)))
    H.add_path(code, w, path)
    H.refill_save()
    KEEP.extend([full, H])
    # tracks and vias of other nets that the new route collides with
    d = ar.Board(key).drc()
    B = ar.Board(key)
    KEEP.append(B)
    kill = {}
    for v in d.get('violations', []):
        if v['type'] not in HIT or v['severity'] != 'error':
            continue
        descs = [i['description'] for i in v['items']]
        if not any(_net(s) == net for s in descs):
            continue
        for i in v['items']:
            n2 = _net(i['description'])
            if n2 == net or not (i['description'].startswith('Track') or i['description'].startswith('Via')):
                continue
            x, y = MM(float(i['pos']['x'])), MM(float(i['pos']['y']))
            pos = pcbnew.VECTOR2I(x, y)
            for t in B.b.GetTracks():
                if t.GetNetname() != n2:
                    continue
                if t.Type() == pcbnew.PCB_VIA_T:
                    if fr._near(t.GetX(), t.GetY(), x, y):
                        kill[t.m_Uuid.AsString()] = t
                elif fr._near(t.GetStartX(), t.GetStartY(), x, y) or fr._near(t.GetEndX(), t.GetEndY(), x, y) or t.HitTest(pos, MM(0.001)):
                    kill[t.m_Uuid.AsString()] = t
    nets = sorted({t.GetNetname() for t in kill.values()})
    for t in kill.values():
        B.b.Remove(t)
    KEEP.extend(kill.values())
    B.refill_save()
    log('    %s: route %d points (w %.2f); removed %d items of %s' % (net, len(path), w, len(kill), ', '.join(nets) or '-'))
    _settle(key, net, log)
    return True


def _collide_and_clear(key, net, log):
    """Remove other-net tracks and vias that DRC says collide with `net`; returns the nets touched."""
    d = ar.Board(key).drc()
    B = ar.Board(key)
    KEEP.append(B)
    kill = {}
    for v in d.get('violations', []):
        if v['type'] not in HIT or v['severity'] != 'error':
            continue
        if not any(_net(i['description']) == net for i in v['items']):
            continue
        for i in v['items']:
            n2 = _net(i['description'])
            if n2 == net or not (i['description'].startswith('Track') or i['description'].startswith('Via')):
                continue
            x, y = MM(float(i['pos']['x'])), MM(float(i['pos']['y']))
            pos = pcbnew.VECTOR2I(x, y)
            for t in B.b.GetTracks():
                if t.GetNetname() != n2:
                    continue
                if t.Type() == pcbnew.PCB_VIA_T:
                    if fr._near(t.GetX(), t.GetY(), x, y):
                        kill[t.m_Uuid.AsString()] = t
                elif fr._near(t.GetStartX(), t.GetStartY(), x, y) or fr._near(t.GetEndX(), t.GetEndY(), x, y) or t.HitTest(pos, MM(0.001)):
                    kill[t.m_Uuid.AsString()] = t
    for t in kill.values():
        B.b.Remove(t)
    KEEP.extend(kill.values())
    B.refill_save()
    return len(kill), sorted({t.GetNetname() for t in kill.values()})


def push_ground(key, ref, num, log=print):
    """Tie a GND pad whose pour island reaches nothing to the In1 plane: route from the pad (and its island) on its
    own layer to any via spot, crossing other nets' tracks at a cost; colliding tracks are then re-routed."""
    full = ar.Board(key)
    code = full.netinfo['/GND'].GetNetCode()
    H = _hard_board(key, code)
    g = H.g
    pad = H.b.FindFootprintByReference(ref).FindPadByNumber(num)
    li = 0 if pad.IsOnLayer(pcbnew.F_Cu) else 5
    L = ar.CU[li]
    zero = np.zeros((g.ny, g.nx), bool)
    src_m = H._fill(pad, L, 0.0, None)
    for z in H.b.Zones():                                   # the pad's own island counts as source
        if z.GetIsRuleArea() or z.GetNetCode() != code or not z.IsOnLayer(L):
            continue
        fill = z.GetFilledPolysList(L)
        for oi in range(fill.OutlineCount()):
            one = pcbnew.SHAPE_POLY_SET()
            one.AddOutline(fill.Outline(oi))
            if one.Collide(pad.GetPosition(), MM(0.6)):
                m = g.fill(ar.polys_of(one))
                if m.sum() < (2.0 / ar.G) ** 2:          # small island only
                    src_m |= m
    hf, hv = H.free(code, '/GND', 0.15)
    soft = _Soft(full, H)
    dblk, dv = soft.blocked(code, '/GND', 0.15)
    pen = [dblk[k].astype(np.int32) * ar.SOFT_COST for k in range(len(ar.ROUTE))]
    src = [src_m if ar.ROUTE[k] == li else zero for k in range(len(ar.ROUTE))]
    dst = [zero for _ in ar.ROUTE]
    vdst = hv & ~dilate_cells(src_m, 1)
    ii, jj = np.where(src_m)
    pad_ = int(3.0 / ar.G)
    win = (max(0, ii.min() - pad_), min(g.ny - 1, ii.max() + pad_), max(0, jj.min() - pad_), min(g.nx - 1, jj.max() + pad_))
    p = ar.astar(hf, hv, src, dst, zero, vdst, win, pen=pen)
    if p is None:
        log('    GND %s.%s: no path' % (ref, num))
        return False
    pts = fr._path_pts(ar.simplify(p, hf, g), g)
    H.add_path(code, 0.15, pts)
    H.refill_save()
    KEEP.extend([full, H])
    n, nets = _collide_and_clear(key, '/GND', log)
    log('    GND %s.%s: %d points; removed %d items of %s' % (ref, num, len(pts), n, ', '.join(nets) or '-'))
    _settle(key, '/GND', log)
    return True


def _settle(key, net, log, rounds=3):
    """Re-route what the clearing broke; if anything still collides with `net`, clear it and go again."""
    for _ in range(rounds):
        ar.greedy_cleanup(key, log=lambda m: log('  ' + m))
        n, nets = _collide_and_clear(key, net, log)
        if not n:
            break
        log('    still colliding: removed %d items of %s' % (n, ', '.join(nets)))
    fr.prune(key, log=lambda m: log('  ' + m))
    fr.trim(key, log=lambda m: log('  ' + m))


def push_to_net(key, ref, num, log=print, soft=True):
    """Join a pad that sits alone to the nearest copper of its own net anywhere on the board (not just the pair DRC
    names). Tries a clean route first; with soft=True it may then cross other nets and re-route what it hits."""
    full = ar.Board(key)
    pad = full.b.FindFootprintByReference(ref).FindPadByNumber(num)
    net = pad.GetNetname()
    code = pad.GetNetCode()
    conn = full.b.GetConnectivity()
    island = {i.m_Uuid.AsString() for i in conn.GetConnectedItems(pad)} | {pad.m_Uuid.AsString()}
    tries = [(full, None)]
    if soft:
        H = _hard_board(key, code)
        tries.append((H, _Soft(full, H)))
    for M, sft in tries:
        g = M.g
        zero = np.zeros((g.ny, g.nx), bool)
        P = M.b.FindFootprintByReference(ref).FindPadByNumber(num)
        src = [M._fill(P, ar.CU[li], 0.0, None) if P.IsOnLayer(ar.CU[li]) else zero for li in ar.ROUTE]
        dst = [zero.copy() for _ in ar.ROUTE]
        targets = [t for t in M.b.GetTracks() if t.GetNetCode() == code and t.m_Uuid.AsString() not in island]
        targets += [p for fp in M.b.GetFootprints() for p in fp.Pads() if p.GetNetCode() == code and p.m_Uuid.AsString() not in island]
        for it in targets:
            for k, li in enumerate(ar.ROUTE):
                if it.IsOnLayer(ar.CU[li]):
                    M._fill(it, ar.CU[li], 0.0, dst[k])
        if not any(d.any() for d in dst):
            log('    %s.%s: no other copper of %s' % (ref, num, net))
            return False
        for w in ar.CLASS_W.get(M.netclass(net), [0.12, 0.1]):
            fr_, vo = M.free(code, net, w)
            pen = None
            if sft is not None:
                dblk, dv = sft.blocked(code, net, w)
                pen = [dblk[k].astype(np.int32) * ar.SOFT_COST for k in range(len(ar.ROUTE))]
            p = ar.astar(fr_, vo, src, dst, zero, zero, (0, g.ny - 1, 0, g.nx - 1), max_exp=3000000, pen=pen)
            if p is None:
                continue
            pts = fr._path_pts(ar.simplify(p, fr_, g), g)
            M.add_path(code, w, pts)
            M.refill_save()
            KEEP.extend([full, M])
            if sft is None:
                log('    %s.%s (%s): clean route, %d points (w %.2f)' % (ref, num, net, len(pts), w))
                return True
            n, nets = _collide_and_clear(key, net, log)
            log('    %s.%s (%s): pushed route, %d points (w %.2f); removed %d items of %s' % (ref, num, net, len(pts), w, n, ', '.join(nets) or '-'))
            _settle(key, net, log)
            return True
    log('    %s.%s (%s): no path' % (ref, num, net))
    return False


def to_net(key, pads, log=print, soft=True):
    """push_to_net for each (ref, num); a change is kept only if DRC improves."""
    path = os.path.join(ar.ROOT, key, key + '.kicad_pcb')
    best = _score(ar.Board(key).drc())
    for ref, num in pads:
        before = open(path, encoding='utf-8').read()
        ok = push_to_net(key, ref, num, log, soft)
        sc = _score(ar.Board(key).drc())
        if ok and sc[0] < best[0] and sc[1] <= best[1] and sc[2] <= best[2]:
            log('    kept: %d unconnected, %d errors' % sc[:2])
            best = sc
        else:
            open(path, 'w', encoding='utf-8').write(before)
            log('    put back (%d unconnected, %d errors)' % sc[:2])
    return best


def dilate_cells(m, n):
    out = m.copy()
    for _ in range(n):
        o = out.copy()
        o[1:] |= out[:-1]; o[:-1] |= out[1:]; o[:, 1:] |= out[:, :-1]; o[:, :-1] |= out[:, 1:]
        out = o
    return out


def ground(key, pads, log=print):
    path = os.path.join(ar.ROOT, key, key + '.kicad_pcb')
    best = _score(ar.Board(key).drc())
    for ref, num in pads:
        before = open(path, encoding='utf-8').read()
        ok = push_ground(key, ref, num, log)
        sc = _score(ar.Board(key).drc())
        if ok and sc[0] < best[0] and sc[1] <= best[1] and sc[2] <= best[2]:
            log('    kept: %d unconnected, %d errors' % sc[:2])
            best = sc
        else:
            open(path, 'w', encoding='utf-8').write(before)
            log('    put back (%d unconnected, %d errors)' % sc[:2])
    return best


def run(key, rounds=3, log=print, only=None):
    t0 = time.time()
    path = os.path.join(ar.ROOT, key, key + '.kicad_pcb')
    d = ar.Board(key).drc()
    best = _score(d)
    log('%s: %d unconnected, %d errors, %d parity' % (key, *best))
    tried = set()
    for rnd in range(rounds):
        progress = False
        for u in sorted(d.get('unconnected_items', []), key=lambda u: _net(u['items'][0]['description']) or ''):
            net = _net(u['items'][0]['description'])
            sig = (net, u['items'][0]['description'][:40], u['items'][1]['description'][:40])
            if sig in tried or (only and net not in only) or u['items'][0]['description'].startswith('Zone'):
                continue
            tried.add(sig)
            before = open(path, encoding='utf-8').read()
            log('  try %s  (%.0f s)' % (' -> '.join(i['description'][:45] for i in u['items']), time.time() - t0))
            ok = push_one(key, u, log)
            d2 = ar.Board(key).drc()
            sc = _score(d2)
            if ok and sc[0] < best[0] and sc[1] <= best[1] and sc[2] <= best[2]:
                log('    kept: %d unconnected, %d errors' % sc[:2])
                best, d, progress = sc, d2, True
                break                      # the open list changed: start again from the new one
            open(path, 'w', encoding='utf-8').write(before)
            log('    put back (%d unconnected, %d errors)' % sc[:2])
        if not progress:
            if rnd == rounds - 1:
                break
            d = ar.Board(key).drc()
            continue
    d = ar.Board(key).drc()
    log('%s: %d unconnected, %d errors, %d parity  %.0f s' % (key, *_score(d), time.time() - t0))
    return d


if __name__ == '__main__':
    k = sys.argv[1]
    run(k, int(sys.argv[2]) if len(sys.argv) > 2 else 12, log=lambda m: print(m, flush=True))
