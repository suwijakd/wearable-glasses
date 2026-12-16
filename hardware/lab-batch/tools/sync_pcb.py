"""Bring a routed board in line with design.py after a schematic change, without regenerating it (Pcbnew's
"Update PCB from schematic", scripted).

  1. every pad gets the net design.py gives it (no-connect pins take the schematic's auto-named net from <key>.net)
  2. parts that are new in design.py are placed at their place.py position
  3. copper that no longer belongs is removed: tracks and vias of nets that are gone, and any track or via that now
     touches a pad of another net; dead ends left behind go through finish_route's prune and trim

Run gen_sch.write_board and check_netlist.netlist for the board first.
usage: sync_pcb.py main|power   (KiCad's python; edits <key>/<key>.kicad_pcb in place)
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import autoroute as ar  # noqa: E402
import finish_route as fr  # noqa: E402
import gen_pcb  # noqa: E402
import design  # noqa: E402

pcbnew, MM = ar.pcbnew, ar.MM
KEEP = fr.KEEP


def sync(key, log=print, tidy=True):
    """tidy=False skips prune/trim, keeping old route ends so a moved pin can be re-joined to them."""
    path = os.path.join(ar.ROOT, key, key + '.kicad_pcb')
    bld = gen_pcb.Builder(key)            # for nets, no-connect names and part placement only
    b = pcbnew.LoadBoard(path)
    KEEP.append(b)
    bld.b = b
    bld.nets = {}
    for ni in b.GetNetsByName().values():
        nm = ni.GetNetname()
        bld.nets[nm[1:] if nm.startswith('/') else nm] = ni
    parts = [p for p in design.BOARDS[key]['parts'] if p.fp]
    bld.parts = {p.ref: p for p in parts}
    bld.occ = {'F': [], 'B': []}
    fixed, auto = bld.cfg['fixed'], {a[0]: a for a in bld.cfg['auto']}
    # 2. new parts
    for p in parts:
        if b.FindFootprintByReference(p.ref) is None:
            if p.ref not in fixed:
                raise SystemExit('%s is new but has no fixed position in place.py' % p.ref)
            x, y, rot, side = fixed[p.ref]
            bld.put(p.ref, x, y, rot, side)
            log('  placed %s at (%.2f, %.2f) on %s' % (p.ref, x, y, side))
    gone_refs = {fp.GetReference() for fp in b.GetFootprints()} - set(bld.parts)
    for ref in gone_refs:
        if ref.startswith(('H', 'REF')):
            continue
        log('  note: %s is on the board but not in design.py (left in place)' % ref)
    # 1. pad nets (and the fields the parity check compares)
    changed = 0
    for p in parts:
        fp = b.FindFootprintByReference(p.ref)
        if fp.GetValue() != p.value:
            fp.SetValue(p.value)
        for fname, val in (('MPN', p.mpn), ('Note', p.note)):
            try:
                cur = fp.GetFieldText(fname)
            except KeyError:              # the footprint has no such field yet
                cur = None
            if val and cur != val:
                fp.SetField(fname, val)
                log('  %s: %s field updated' % (p.ref, fname))
        for pad in fp.Pads():
            num = pad.GetNumber()
            if num not in p.pins:
                continue
            n = p.pins[num]
            want = bld.net(n) if n else (bld.net(bld.nc_nets[(p.ref, num)], raw=True) if (p.ref, num) in bld.nc_nets else None)
            if want is not None and pad.GetNetname() != want.GetNetname():
                log('  %s.%s: %s -> %s' % (p.ref, num, pad.GetNetname(), want.GetNetname()))
                pad.SetNet(want)
                changed += 1
    # 3. copper that no longer belongs
    pads = [pd for fp in b.GetFootprints() for pd in fp.Pads()]
    used = {pd.GetNetCode() for pd in pads} | {z.GetNetCode() for z in b.Zones() if not z.GetIsRuleArea()}
    kill = []
    for t in b.GetTracks():
        if t.GetNetCode() not in used:
            kill.append(t)
            continue
        layers = [t.GetLayer()] if t.Type() != pcbnew.PCB_VIA_T else [pcbnew.F_Cu, pcbnew.B_Cu]
        for pd in pads:
            if pd.GetNetCode() == t.GetNetCode():
                continue
            # copper overlap, not just an end point inside the pad: a track often ends beside a pad it covers
            if any(pd.IsOnLayer(L) and pd.GetEffectiveShape(L).Collide(t.GetEffectiveShape(L), 0) for L in layers):
                kill.append(t)
                break
    for t in kill:
        b.Remove(t)
    KEEP.extend(kill)
    log('  %d pad nets changed, %d tracks/vias removed' % (changed, len(kill)))
    pcbnew.ZONE_FILLER(b).Fill(b.Zones())
    b.Save(path)
    if tidy:
        fr.prune(key, log=lambda m: log('  ' + m))
        fr.trim(key, log=lambda m: log('  ' + m))
    return ar.Board(key).drc()


if __name__ == '__main__':
    d = sync(sys.argv[1])
    un = d.get('unconnected_items', [])
    errs = [v for v in d.get('violations', []) if v['severity'] == 'error']
    print('%d unconnected, %d errors, %d parity' % (len(un), len(errs), len(d.get('schematic_parity', []))))
    for v in errs[:20]:
        print('  ERR', v['type'], ' / '.join(i['description'][:60] for i in v['items']))
    for u in un:
        print('  OPEN', ' -> '.join('%s @%.2f,%.2f' % (i['description'][:50], i['pos']['x'], i['pos']['y']) for i in u['items']))
    for v in d.get('schematic_parity', [])[:20]:
        print('  PARITY', v['type'], v['description'][:120])
