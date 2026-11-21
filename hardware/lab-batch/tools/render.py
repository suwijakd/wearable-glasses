"""Review views of each board.

render.py <dir> [boards]  F/B/In2 layer SVGs wrapped in one HTML page per board
render.py --3d [boards]   raytraced PNGs (top, bottom, angled) into fab/<board>/renders/
"""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from sexpr import KICAD  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, '..'))
CLI = KICAD + '/bin/kicad-cli.exe'
VIEWS = [('F', 'F.Cu,F.Mask,F.CrtYd,F.Fab,Edge.Cuts,User.Drawings', 'Outer face (F, away from the head)'),
         ('B', 'B.Cu,B.Mask,B.CrtYd,B.Fab,Edge.Cuts,User.Drawings', 'Inner face (B, toward the head), seen from the outer face'),
         ('In2', 'In2.Cu,Edge.Cuts', 'In2 supply pours')]


def render(key, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    imgs = []
    for tag, layers, title in VIEWS:
        svg = os.path.join(out_dir, '%s_%s.svg' % (key, tag))
        subprocess.run([CLI, 'pcb', 'export', 'svg', '--layers', layers, '--mode-single', '--fit-page-to-board',
                        '--exclude-drawing-sheet', '-o', svg, os.path.join(ROOT, key, key + '.kicad_pcb')], capture_output=True, check=True)
        imgs.append('<div class="l">%s</div><img src="%s">' % (title, os.path.basename(svg)))
    html = ('<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:#fff;font:14px sans-serif}'
            '.l{padding:6px 10px;font-weight:bold} img{display:block;width:1880px;border-bottom:1px solid #ccc}</style></head><body>'
            + ''.join(imgs) + '</body></html>')
    page = os.path.join(out_dir, key + '.html')
    open(page, 'w', encoding='utf-8').write(html)
    return page


VIEWS_3D = [('top', ['--side', 'top', '--zoom', '2.5']),
            ('bottom', ['--side', 'bottom', '--zoom', '2.5']),
            ('angled', ['--side', 'top', '--perspective', '--rotate', '-55,0,-12', '--zoom', '1.7'])]


def render3d(key):
    out = os.path.join(ROOT, 'fab', key, 'renders')
    os.makedirs(out, exist_ok=True)
    for tag, args in VIEWS_3D:
        png = os.path.join(out, '%s-3d-%s.png' % (key, tag))
        subprocess.run([CLI, 'pcb', 'render', '-w', '2384', '-h', '872', '--quality', 'high', '--floor', '--background', 'opaque',
                        *args, '-o', png, os.path.join(ROOT, key, key + '.kicad_pcb')], capture_output=True, check=True)
        print(png)


if __name__ == '__main__':
    if sys.argv[1] == '--3d':
        for k in (sys.argv[2:] or ('main', 'power')):
            render3d(k)
    else:
        out = sys.argv[1]
        for k in (sys.argv[2:] or ('main', 'power')):
            print(render(k, out))
