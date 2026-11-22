"""Re-route a group of nets together: rip up all their tracks and vias, keep every other net fixed, and let the
negotiating router (autoroute.route_passes: rip-up and re-route among the group) place them again, then the usual
cleanup. Several rounds, each putting the nets that stayed open first; the best result is kept, and only if it beats
the board as it was.

For a bus that one-at-a-time routing cannot finish: each member blocks the next, but routed together they share
the lanes.

usage: group_route.py main NET[,NET...] [rounds]   (KiCad's python; edits <key>/<key>.kicad_pcb in place)
"""
import os
import re
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import autoroute as ar  # noqa: E402
import finish_route as fr  # noqa: E402

pcbnew = ar.pcbnew
KEEP = fr.KEEP


def _score(d):
    errs = [v for v in d.get('violations', []) if v['severity'] == 'error']
    return len(d.get('unconnected_items', [])), len(errs), len(d.get('schematic_parity', []))


def rip(key, nets):
    b = pcbnew.LoadBoard(os.path.join(ar.ROOT, key, key + '.kicad_pcb'))
    KEEP.append(b)
    kill = [t for t in b.GetTracks() if t.GetNetname() in nets]
    for t in kill:
        b.Remove(t)
    KEEP.extend(kill)
    pcbnew.ZONE_FILLER(b).Fill(b.Zones())
    b.Save(os.path.join(ar.ROOT, key, key + '.kicad_pcb'))
    return len(kill)


def run(key, nets, rounds=3, log=print):
    t0 = time.time()
    path = os.path.join(ar.ROOT, key, key + '.kicad_pcb')
    orig = open(path, encoding='utf-8').read()
    base = _score(ar.Board(key).drc())
    log('%s before: %d unconnected, %d errors, %d parity' % (key, *base))
    best, first = None, {n: 1 for n in nets}
    for rnd in range(rounds):
        open(path, 'w', encoding='utf-8').write(orig)
        n = rip(key, nets)
        log('round %d: ripped %d tracks/vias; first: %s  (%.0f s)' % (rnd, n, ', '.join(sorted(first, key=lambda k: -first[k])), time.time() - t0))
        d, failed = ar.route_passes(key, first, log=log)
        ar.greedy_cleanup(key, log=log)
        ar.stitch(key, log=log)
        ar.greedy_cleanup(key, log=log)
        fr.prune(key, log=log)
        fr.trim(key, log=log)
        d = ar.Board(key).drc()
        sc = _score(d)
        log('round %d: %d unconnected, %d errors, %d parity  (%.0f s)' % (rnd, *sc, time.time() - t0))
        if best is None or (sc[0] * 100 + sc[1]) < (best[0][0] * 100 + best[0][1]):
            best = (sc, open(path, encoding='utf-8').read())
        if sc[0] == 0 and sc[1] == 0:
            break
        for u in d.get('unconnected_items', []):
            m = re.search(r'\[(.*?)\]', u['items'][0]['description'])
            if m:
                first[m.group(1)] = first.get(m.group(1), 0) + 2
    if best and best[0][1] <= base[1] and best[0][2] <= base[2] and best[0][0] < base[0]:
        open(path, 'w', encoding='utf-8').write(best[1])
        log('kept: %d unconnected, %d errors, %d parity' % best[0])
    else:
        open(path, 'w', encoding='utf-8').write(orig)
        log('no improvement; board left as it was (best round: %s)' % (best[0],))
    d = ar.Board(key).drc()
    for u in d.get('unconnected_items', []):
        log('  OPEN ' + ' -> '.join('%s @%.2f,%.2f' % (i['description'][:50], i['pos']['x'], i['pos']['y']) for i in u['items']))
    return d


if __name__ == '__main__':
    k = sys.argv[1]
    nets = ['/' + n.lstrip('/') for n in sys.argv[2].split(',')]
    run(k, nets, int(sys.argv[3]) if len(sys.argv) > 3 else 3, log=lambda m: print(m, flush=True))
