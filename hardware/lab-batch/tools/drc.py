"""Run kicad-cli DRC (with schematic parity) and ERC, and summarise the reports by violation type."""
import collections
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from sexpr import KICAD  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, '..'))
CLI = KICAD + '/bin/kicad-cli.exe'


def drc(key, show=('error',), limit=40):
    out = os.path.join(ROOT, key, key + '-drc.json')
    subprocess.run([CLI, 'pcb', 'drc', '--schematic-parity', '--severity-all', '--format', 'json', '-o', out,
                    os.path.join(ROOT, key, key + '.kicad_pcb')], capture_output=True)
    d = json.load(open(out, encoding='utf-8'))
    counts = collections.Counter()
    lines = []
    for sec in ('violations', 'unconnected_items', 'schematic_parity'):
        for v in d.get(sec, []):
            counts[(sec, v['severity'], v['type'])] += 1
            if v['severity'] in show and sec != 'unconnected_items' and len(lines) < limit:
                lines.append('  %s %s: %s | %s' % (v['severity'], v['type'], v['description'],
                                                   ' / '.join(i['description'] for i in v['items'])[:220]))
    print('== %s DRC' % key)
    for (sec, sev, typ), n in sorted(counts.items()):
        print('  %-18s %-8s %-32s %d' % (sec, sev, typ, n))
    print('\n'.join(lines))
    return d


def erc(key):
    out = os.path.join(ROOT, key, key + '-erc.json')
    subprocess.run([CLI, 'sch', 'erc', '--severity-all', '--format', 'json', '-o', out, os.path.join(ROOT, key, key + '.kicad_sch')],
                   capture_output=True)
    d = json.load(open(out, encoding='utf-8'))
    vs = [v for s in d['sheets'] for v in s['violations']]
    print('== %s ERC: %d violations' % (key, len(vs)))
    for v in vs:
        print('  %s %s: %s' % (v['severity'], v['type'], ' / '.join(i['description'] for i in v['items'])[:200]))


if __name__ == '__main__':
    for k in (sys.argv[1:] or ('main', 'power')):
        erc(k)
        drc(k)
