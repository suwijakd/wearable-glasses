"""Remove generated tracks/vias that DRC flags (clearance, shorts, crossings, hole spacing, dangling), refill, repeat.

Only tracks and vias are ever removed, never pads or footprints, so a pruned connection simply returns to the
ratsnest for manual routing.
"""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import pcbnew  # noqa: E402
from sexpr import KICAD  # noqa: E402
import gen_project  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, '..'))
CLI = KICAD + '/bin/kicad-cli.exe'
COPPER = {'clearance', 'shorting_items', 'tracks_crossing', 'hole_clearance', 'hole_to_hole', 'copper_edge_clearance',
          'track_dangling', 'via_dangling', 'items_not_allowed', 'annular_width', 'drill_out_of_range', 'connection_width',
          'track_width', 'via_diameter', 'solder_mask_bridge'}


def violations(key):
    out = os.path.join(ROOT, key, key + '-drc.json')
    subprocess.run([CLI, 'pcb', 'drc', '--severity-all', '--format', 'json', '-o', out, os.path.join(ROOT, key, key + '.kicad_pcb')],
                   capture_output=True)
    d = json.load(open(out, encoding='utf-8'))
    ids = {}
    for v in d.get('violations', []):
        if v['type'] in COPPER:
            for it in v['items']:
                ids.setdefault(it['uuid'], set()).add(v['type'])
    return ids


def prune(key, rounds=8, keep=()):
    """keep: end points (mm) of deliberate pin stubs (gen_pcb.Builder.stub); a stub flagged only as dangling stays."""
    path = os.path.join(ROOT, key, key + '.kicad_pcb')
    removed = 0
    for r in range(rounds):
        ids = violations(key)
        b = pcbnew.LoadBoard(path)
        def stub(t):
            if ids[t.m_Uuid.AsString()] != {'track_dangling'} or t.Type() != pcbnew.PCB_TRACE_T:
                return False
            e = (round(pcbnew.ToMM(t.GetEndX()), 3), round(pcbnew.ToMM(t.GetEndY()), 3))
            return any(abs(e[0] - x) < 0.002 and abs(e[1] - y) < 0.002 for x, y in keep)
        gone = [t for t in b.GetTracks() if t.m_Uuid.AsString() in ids and not stub(t)]
        if not gone:
            break
        for t in gone:
            b.Remove(t)
        removed += len(gone)
        pcbnew.ZONE_FILLER(b).Fill(b.Zones())
        pcbnew.SaveBoard(path, b)
        gen_project.write(key)  # SaveBoard resets the project rules; restore them before the next DRC
        print('  prune %s round %d: removed %d tracks/vias' % (key, r + 1, len(gone)))
    b = pcbnew.LoadBoard(path)
    n = len(list(b.GetTracks()))
    print('  %s: %d tracks/vias kept, %d removed' % (key, n, removed))
    return n, removed


if __name__ == '__main__':
    for k in (sys.argv[1:] or ('main', 'power')):
        prune(k)
