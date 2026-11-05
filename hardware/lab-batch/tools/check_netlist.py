"""Export each schematic's netlist with kicad-cli and compare it pin by pin with design.py."""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from sexpr import parse, find, first, KICAD  # noqa: E402
import design  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, '..'))
CLI = KICAD + '/bin/kicad-cli.exe'


def netlist(key):
    out = os.path.join(ROOT, key, key + '.net')
    subprocess.run([CLI, 'sch', 'export', 'netlist', '--format', 'kicadsexpr', '-o', out, os.path.join(ROOT, key, key + '.kicad_sch')],
                   check=True, capture_output=True)
    tree = parse(open(out, encoding='utf-8').read())
    got = {}
    for net in find(first(tree, 'nets'), 'net'):
        name = first(net, 'name')[1].lstrip('/')
        for node in find(net, 'node'):
            got[(first(node, 'ref')[1], first(node, 'pin')[1])] = name
    return got


def check(key):
    got = netlist(key)
    bad = 0
    for part in design.BOARDS[key]['parts']:
        if part.lib.startswith('power:'):
            continue
        for pin, net in part.pins.items():
            g = got.get((part.ref, pin))
            if net is None:
                if g and not g.startswith('unconnected-'):
                    print('  %s.%s should be NC, got %s' % (part.ref, pin, g)); bad += 1
            elif g != net:
                print('  %s.%s expected %s, got %s' % (part.ref, pin, net, g)); bad += 1
    nets = {}
    for (ref, pin), n in got.items():
        nets.setdefault(n, []).append(ref + '.' + pin)
    single = [n for n, v in nets.items() if len(v) == 1 and not n.startswith('unconnected-')]
    print('%s: %d pins checked, %d mismatches, %d nets, single-pin nets: %s' % (key, len(got), bad, len(nets), single or 'none'))
    return bad


if __name__ == '__main__':
    sys.exit(sum(check(k) for k in (sys.argv[1:] or design.BOARDS)))
