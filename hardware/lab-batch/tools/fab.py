"""Fabrication and review outputs for each board, plus a 3D fit check against the product temple bay.

fab/<board>/
  gerbers/            Gerber X2 + Excellon drill + drill map (zip: <board>-gerbers.zip)
  <board>-bom.csv     grouped BOM with MPN / notes / DNP
  <board>-pos.csv     pick-and-place (both sides, mm)
  <board>-schematic.pdf, <board>-assembly-F.pdf, <board>-assembly-B.pdf
  <board>.step, <board>.glb (import the GLB into the workbench 3D view to check fit), <board>.stl
fab/fit-check.txt     assembled envelope (board + component models) vs the temple bay
"""
import os
import struct
import subprocess
import sys
import zipfile

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from sexpr import KICAD  # noqa: E402
import place  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, '..'))
CLI = KICAD + '/bin/kicad-cli.exe'
LAYERS = {'main': 'F.Cu,In1.Cu,In2.Cu,In3.Cu,In4.Cu,B.Cu,F.Paste,B.Paste,F.Silkscreen,B.Silkscreen,F.Mask,B.Mask,Edge.Cuts',
          'power': 'F.Cu,In1.Cu,In2.Cu,In3.Cu,In4.Cu,B.Cu,F.Paste,B.Paste,F.Silkscreen,B.Silkscreen,F.Mask,B.Mask,Edge.Cuts',
          'jumper': 'F.Cu,F.Mask,Edge.Cuts,User.Drawings'}
# product temple bay (workbench geometry, product defaults): interior length x height x depth
BAY = dict(length=38.9, height=10.04, depth=4.4)


def run(*args):
    r = subprocess.run([CLI] + list(args), capture_output=True, text=True)
    if r.returncode != 0:
        print('   !', ' '.join(args[:3]), r.stderr.strip()[:300])
    return r.returncode == 0


def stl_bbox(path, xmax=None):
    data = open(path, 'rb').read()
    if data[:5] == b'solid' and b'facet' in data[:400]:
        pts = [list(map(float, l.split()[1:4])) for l in data.decode('ascii', 'ignore').splitlines() if l.strip().startswith('vertex')]
        P = np.array(pts)
    else:
        n = struct.unpack('<I', data[80:84])[0]
        arr = np.frombuffer(data[84:84 + n * 50], dtype=np.dtype([('n', '<3f4'), ('v', '<9f4'), ('a', '<u2')]))
        P = arr['v'].reshape(-1, 3).astype(float)
    if xmax is not None:
        P = P[P[:, 0] <= xmax]
    return P.min(axis=0), P.max(axis=0)


def outputs(key):
    src = os.path.join(ROOT, key)
    pcb, sch = os.path.join(src, key + '.kicad_pcb'), os.path.join(src, key + '.kicad_sch')
    out = os.path.join(ROOT, 'fab', key)
    g = os.path.join(out, 'gerbers')
    os.makedirs(g, exist_ok=True)
    run('pcb', 'export', 'gerbers', '--layers', LAYERS[key], '--subtract-soldermask', '-o', g + os.sep, pcb)
    run('pcb', 'export', 'drill', '--format', 'excellon', '--excellon-units', 'mm', '--generate-map', '--map-format', 'pdf',
        '-o', g + os.sep, pcb)
    with zipfile.ZipFile(os.path.join(out, key + '-gerbers.zip'), 'w', zipfile.ZIP_DEFLATED) as z:
        for f in sorted(os.listdir(g)):
            z.write(os.path.join(g, f), f)
    run('sch', 'export', 'bom', '--fields', 'Reference,Value,Footprint,MPN,Note,${QUANTITY},${DNP}',
        '--labels', 'Refs,Value,Footprint,MPN,Note,Qty,DNP', '--group-by', 'Value,Footprint,MPN,${DNP}',
        '-o', os.path.join(out, key + '-bom.csv'), sch)
    run('sch', 'export', 'pdf', '-o', os.path.join(out, key + '-schematic.pdf'), sch)
    if key != 'jumper':
        run('pcb', 'export', 'pos', '--format', 'csv', '--units', 'mm', '--side', 'both', '--exclude-dnp',
            '-o', os.path.join(out, key + '-pos.csv'), pcb)
        for side, layers in (('F', 'F.Fab,F.Courtyard,Edge.Cuts,User.Drawings'), ('B', 'B.Fab,B.Courtyard,Edge.Cuts,User.Drawings')):
            run('pcb', 'export', 'pdf', '--layers', layers, '--mode-single', '--include-border-title',
                *(['--mirror'] if side == 'B' else []), '-o', os.path.join(out, '%s-assembly-%s.pdf' % (key, side)), pcb)
        o3d = ['--subst-models', '--no-dnp', '--force', '--user-origin', '0x0mm']  # board (0,0) = hinge end, top edge
        run('pcb', 'export', 'step', *o3d, '-o', os.path.join(out, key + '.step'), pcb)
        run('pcb', 'export', 'glb', *o3d, '-o', os.path.join(out, key + '.glb'), pcb)
        run('pcb', 'export', 'stl', *o3d, '-o', os.path.join(out, key + '.stl'), pcb)
    print('fab outputs for', key, '->', out)


def fit_check():
    lines = ['Fit check: assembled board (PCB + KiCad 3D component models, snap-off tab excluded) vs product temple bay',
             'Bay (workbench product defaults): length %.1f, height %.2f, depth %.1f mm' % (BAY['length'], BAY['height'], BAY['depth']), '']
    for key in ('main', 'power'):
        L = place.BOARDS[key]['L']
        stl = os.path.join(ROOT, 'fab', key, key + '.stl')
        if not os.path.exists(stl):
            lines.append('%s: no STL' % key)
            continue
        lo, hi = stl_bbox(stl, xmax=L + 0.3)
        ext = hi - lo
        dims = sorted(ext)  # depth (z) < height (y) < length (x)
        lines.append('%s board: %.2f x %.2f x %.2f mm (length x height x depth incl. parts), z from %.2f to %.2f' % (
            key, ext[0], ext[1], ext[2], lo[2], hi[2]))
        for name, have, need in (('length', BAY['length'], ext[0]), ('height', BAY['height'], ext[1]), ('depth', BAY['depth'], ext[2])):
            lines.append('   %-6s margin %+.2f mm %s' % (name, have - need, 'OK' if have - need >= 0.2 else 'CHECK'))
        lines.append('   (depth counts both faces; models missing for custom footprints: RSM VQFN, wire pads, test pads, fingers)')
    txt = '\n'.join(lines) + '\n'
    open(os.path.join(ROOT, 'fab', 'fit-check.txt'), 'w', encoding='utf-8').write(txt)
    print(txt)


if __name__ == '__main__':
    for k in (sys.argv[1:] or ('main', 'power', 'jumper')):
        outputs(k)
    fit_check()
