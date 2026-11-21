"""Finish pass after autoroute.py: clean up, tie every GND pour island to the In1 plane, route what is left.

Steps, each checked with kicad-cli DRC:
  1. prune  - remove vias that connect nothing (left over from rip-ups) and vias inside keep-out areas
  2. island - every F/B GND pour island that no GND via or through-hole pad ties to In1 gets a via; if no via fits
              inside the island, a short stub to other GND copper or to the nearest legal via spot
  3. stitch + greedy cleanup (autoroute.py) for whatever DRC still lists
  4. trim   - remove dead-end track stubs one at a time, keeping a removal only if DRC loses no connection

usage: finish_route.py main|power [--trim-only | --ripup]   (run with KiCad's python; edits <key>/<key>.kicad_pcb in place)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import autoroute as ar  # noqa: E402

pcbnew, np = ar.pcbnew, ar.np
KEEP = []   # removed items and old boards stay referenced: letting SWIG free them corrupts later pcbnew calls


def _near(ax, ay, x, y):
    return abs(ax - x) < 2000 and abs(ay - y) < 2000          # 2 um, in KiCad units


def prune(key, log=print):
    for _ in range(6):
        B = ar.Board(key)
        d = B.drc()
        bad = [v for v in d['violations'] if v['type'] == 'via_dangling'
               or (v['type'] == 'items_not_allowed' and v['items'][0]['description'].startswith('Via'))]
        if not bad:
            return d
        tracks = list(B.b.GetTracks())
        kill = []
        for v in bad:
            it = v['items'][0]
            x, y = pcbnew.FromMM(float(it['pos']['x'])), pcbnew.FromMM(float(it['pos']['y']))
            for t in tracks:
                if t.Type() == pcbnew.PCB_VIA_T and _near(t.GetX(), t.GetY(), x, y) and t not in kill:
                    kill.append(t)
                    break
        for t in kill:
            B.b.Remove(t)
        KEEP.extend(kill)
        KEEP.append(B)
        log('  prune: removed %d vias' % len(kill))
        B.refill_save()
        if not kill:
            break
    return ar.Board(key).drc()


def _path_pts(p, g):
    pts = []
    for q in p:
        x, y = g.xy(q[1], q[2])
        pts.append((None if len(q) == 4 else ar.ROUTE[q[0]], round(float(x), 4), round(float(y), 4)))
    return pts


def island_vias(key, log=print):
    B = ar.Board(key)
    g = B.g
    code = B.netinfo['/GND'].GetNetCode()
    fr, viaok = B.free(code, '/GND', 0.15)
    in1f = [z.GetFilledPolysList(pcbnew.In1_Cu) for z in B.b.Zones()
            if not z.GetIsRuleArea() and z.GetNetCode() == code and z.IsOnLayer(pcbnew.In1_Cu)]

    def on_plane(p):
        return any(f.Contains(p) for f in in1f)

    conn = B.b.GetConnectivity()
    anchors = []          # GND vias / PTH pads that land in the In1 fill
    tracks = {0: [], 5: []}
    for t in B.b.GetTracks():
        if t.GetNetCode() != code:
            continue
        if t.Type() == pcbnew.PCB_VIA_T:
            if on_plane(t.GetPosition()):
                anchors.append(t.GetPosition())
        elif t.GetLayer() in (pcbnew.F_Cu, pcbnew.B_Cu):
            tracks[0 if t.GetLayer() == pcbnew.F_Cu else 5].append(t)
    for fp in B.b.GetFootprints():
        for pd in fp.Pads():
            if pd.GetAttribute() == pcbnew.PAD_ATTRIB_PTH and pd.GetNetCode() == code and on_plane(pd.GetPosition()):
                anchors.append(pd.GetPosition())
    added = 0
    zero = np.zeros((g.ny, g.nx), bool)
    for z in B.b.Zones():
        if z.GetIsRuleArea() or z.GetNetCode() != code:
            continue
        for li in (0, 5):
            L = ar.CU[li]
            if not z.IsOnLayer(L):
                continue
            fill = z.GetFilledPolysList(L)
            for oi in range(fill.OutlineCount()):
                if any(fill.Contains(a, oi) for a in anchors):
                    continue
                ends = [t for t in tracks[li] if fill.Contains(pcbnew.VECTOR2I(t.GetStartX(), t.GetStartY()), oi)
                        or fill.Contains(pcbnew.VECTOR2I(t.GetEndX(), t.GetEndY()), oi)]
                if any(any(i.Type() == pcbnew.PCB_VIA_T for i in conn.GetConnectedItems(t)) for t in ends):
                    continue      # a track from this island already reaches a GND via
                one = pcbnew.SHAPE_POLY_SET()
                one.AddOutline(fill.Outline(oi))
                for h in range(fill.HoleCount(oi)):
                    one.AddHole(fill.Hole(oi, h))
                m = g.fill(ar.polys_of(one))
                if not m.any():
                    continue
                mi, mj = np.where(m)
                cx, cy = g.xy(mi.mean(), mj.mean())
                cand = viaok & m
                if cand.any():
                    ii, jj = np.where(cand)
                    k = np.argmin((ii - mi.mean()) ** 2 + (jj - mj.mean()) ** 2)
                    x, y = g.xy(ii[k], jj[k])
                    x, y = round(float(x), 4), round(float(y), 4)
                    B.add_path(code, 0.15, [(li, x, y), (1, x, y)])
                    anchors.append(pcbnew.VECTOR2I(pcbnew.FromMM(x), pcbnew.FromMM(y)))
                else:
                    src = [m if ar.ROUTE[k] == li else zero for k in range(len(ar.ROUTE))]
                    dst = [(B.zfill.get((code, ar.ROUTE[k]), zero) & ~m) for k in range(len(ar.ROUTE))]
                    p = ar.astar(fr, viaok, src, dst, zero, viaok, (0, g.ny - 1, 0, g.nx - 1), max_exp=1500000)
                    if p is None:
                        log('  island at (%.2f, %.2f) on %s: no way out' % (cx, cy, B.b.GetLayerName(L)))
                        continue
                    B.add_path(code, 0.15, _path_pts(ar.simplify(p, fr, g), g))
                    log('  island at (%.2f, %.2f): stub' % (cx, cy))
                fr, viaok = B.free(code, '/GND', 0.15)
                added += 1
    B.refill_save()
    KEEP.append(B)
    log('  island vias: %d added' % added)
    return added


def _drc_file(path, out):
    subprocess.run([ar.CLI, 'pcb', 'drc', '--severity-all', '--format', 'json', '-o', out, path], capture_output=True)
    d = json.load(open(out, encoding='utf-8'))
    return d, len(d['unconnected_items']), sum(v['severity'] == 'error' for v in d['violations'])


def trim(key, log=print):
    path = os.path.join(ar.ROOT, key, key + '.kicad_pcb')
    tmpd = tempfile.mkdtemp(prefix='trim-')
    tmp, tmpj = os.path.join(tmpd, key + '.kicad_pcb'), os.path.join(tmpd, 'drc.json')
    d, un0, er0 = _drc_file(path, tmpj)
    removed = 0
    for _ in range(8):
        progress, tried = False, set()
        for it in [v['items'][0] for v in d['violations'] if v['type'] == 'track_dangling']:
            b = pcbnew.LoadBoard(path)
            KEEP.append(b)
            x, y = pcbnew.FromMM(float(it['pos']['x'])), pcbnew.FromMM(float(it['pos']['y']))
            hit = next((t for t in b.GetTracks() if t.Type() == pcbnew.PCB_TRACE_T and t.GetNetname() in it['description']
                        and (_near(t.GetStartX(), t.GetStartY(), x, y) or _near(t.GetEndX(), t.GetEndY(), x, y))), None)
            if hit is None:
                continue
            sig = (hit.GetStartX(), hit.GetStartY(), hit.GetEndX(), hit.GetEndY())
            if sig in tried:
                continue
            tried.add(sig)
            b.Remove(hit)
            KEEP.append(hit)
            pcbnew.ZONE_FILLER(b).Fill(b.Zones())
            b.Save(tmp)
            d2, un, er = _drc_file(tmp, tmpj)
            if un <= un0 and er <= er0:
                shutil.copyfile(tmp, path)
                d, removed, progress = d2, removed + 1, True
        if not progress:
            break
    shutil.rmtree(tmpd, ignore_errors=True)
    log('  trim: removed %d dead-end stubs' % removed)


PROTECT = ('/GND', '/VDD', '/AVDD', '/VBAT', '/VSYS', '/DVDD', '/DEC', '/XC', '/XL', '/ANT', '/RF')


def ripup(key, margin=0.8, rounds=3, log=print):
    """Targeted rip-up and re-route for what is still open: clear other signal nets' tracks and vias in a window
    around each open connection (pour, supply, crystal and RF nets are never touched), then route the open nets
    first and the ripped ones after, with negotiation. Keeps the result only if DRC gets better."""
    path = os.path.join(ar.ROOT, key, key + '.kicad_pcb')
    for rnd in range(rounds):
        before = open(path, encoding='utf-8').read()
        B = ar.Board(key)
        d = B.drc()
        un0 = len(d['unconnected_items'])
        er0 = sum(v['severity'] == 'error' for v in d['violations'])
        boxes, first = [], {}
        for u in d['unconnected_items']:
            (da, pa), (db, pb) = [(i['description'], i['pos']) for i in u['items'][:2]]
            net = da[da.index('[') + 1:da.index(']')]
            if net.startswith(PROTECT) or (pa['x'] == 0 and pa['y'] == 0):
                continue
            first[net] = 2
            boxes.append((min(pa['x'], pb['x']) - margin, min(pa['y'], pb['y']) - margin,
                          max(pa['x'], pb['x']) + margin, max(pa['y'], pb['y']) + margin))
        if not boxes:
            return
        def inside(x, y):
            return any(x0 <= x <= x1 and y0 <= y <= y1 for x0, y0, x1, y1 in boxes)
        kill = []
        for t in B.b.GetTracks():
            n = t.GetNetname()
            if n.startswith(PROTECT) or n in first:
                continue
            xs = [pcbnew.ToMM(t.GetStartX()), pcbnew.ToMM(t.GetEndX())]
            ys = [pcbnew.ToMM(t.GetStartY()), pcbnew.ToMM(t.GetEndY())]
            if inside(xs[0], ys[0]) or inside(xs[1], ys[1]) or inside(sum(xs) / 2, sum(ys) / 2):
                kill.append(t)
        ripped = {t.GetNetname() for t in kill}
        for t in kill:
            B.b.Remove(t)
        KEEP.extend(kill)
        KEEP.append(B)
        B.refill_save()
        log('  rip-up %d: %d open, cleared %d items of %d nets around them' % (rnd, un0, len(kill), len(ripped)))
        for n in ripped:
            first.setdefault(n, 1)
        ar.route_passes(key, first, max_pass=6, log=log)
        ar.greedy_cleanup(key, log=log)
        prune(key, log)
        trim(key, log)
        d = ar.Board(key).drc()
        un = len(d['unconnected_items'])
        er = sum(v['severity'] == 'error' for v in d['violations'])
        if un < un0 and er <= er0:
            log('  rip-up %d: %d -> %d open' % (rnd, un0, un))
            if not un:
                return
        else:
            open(path, 'w', encoding='utf-8').write(before)
            log('  rip-up %d: no gain (%d open), kept the previous board' % (rnd, un))
            margin += 0.6


def summary(key):
    d = ar.Board(key).drc()
    un = d.get('unconnected_items', [])
    errs = [v for v in d['violations'] if v['severity'] == 'error']
    print('%s: %d unconnected, %d DRC errors, %d parity' % (key, len(un), len(errs), len(d.get('schematic_parity', []))))
    for v in errs:
        print('   err', v['type'], '|', ' / '.join(i['description'] for i in v['items'])[:160])
    for u in un:
        print('   open:', ' -> '.join(i['description'][:60] for i in u['items']))
    return d


def finish(key, log=print):
    prune(key, log)
    island_vias(key, log)
    ar.stitch(key, log=log)
    ar.greedy_cleanup(key, log=log)
    if island_vias(key, log):
        ar.greedy_cleanup(key, log=log)
    prune(key, log)
    trim(key, log)
    return summary(key)


if __name__ == '__main__':
    lg = lambda m: print(m, flush=True)  # noqa: E731
    t0 = time.time()
    k = sys.argv[1]
    if '--trim-only' in sys.argv:
        trim(k, lg)
        summary(k)
    elif '--ripup' in sys.argv:
        ripup(k, log=lg)
        summary(k)
    else:
        finish(k, lg)
    print('%.0f s' % (time.time() - t0))
