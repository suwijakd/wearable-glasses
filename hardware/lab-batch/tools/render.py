"""Export F/B layer SVGs of each board and wrap them in one HTML page per board for review."""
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


if __name__ == '__main__':
    out = sys.argv[1]
    for k in (sys.argv[2:] or ('main', 'power')):
        print(render(k, out))
