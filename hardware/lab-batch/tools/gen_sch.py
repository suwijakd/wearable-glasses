"""Write a KiCad 10 schematic per board from design.py.

Every pin gets a short stub and a net label (or a no-connect flag), grouped into one framed block per
function. The result is meant to be read and edited in Eeschema; design.py stays the source for the
first revision only.
"""
import os
import sys
import uuid
import datetime

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from sexpr import get_symbol, pins_of, dump, find, first, q, fmt  # noqa: E402
import design  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, '..'))
CUSTOM = os.path.join(ROOT, 'lib', 'eeg_lab.kicad_sym')
G = 2.54
TWO_PIN = ('Device:R', 'Device:C', 'Device:L', 'Device:LED', 'Device:Crystal', 'Device:Thermistor_NTC',
           'Jumper:SolderJumper_2_Bridged', 'Switch:SW_Push')


def uid(*parts):
    """Stable UUIDs so regenerating keeps symbol<->footprint links."""
    return str(uuid.uuid5(uuid.NAMESPACE_URL, 'eeg-lab/' + '/'.join(parts)))


def snap(v):
    return round(v / G) * G


_symcache = {}


def symdef(lib_id):
    if lib_id not in _symcache:
        lib, name = lib_id.split(':')
        _symcache[lib_id] = get_symbol(lib, name, CUSTOM if lib == 'eeg_lab' else None)
    return _symcache[lib_id]


def units_of(sym):
    us = sorted(set(p['unit'] for p in pins_of(sym)) - {0})
    return us or [1]


def tw(text):
    return 1.0 * len(text) + 1.0


DIRS = {0: (1, 0), 90: (0, -1), 180: (-1, 0), 270: (0, 1)}


def pin_geom(p, rot):
    """Pin end point offset and outward direction in screen coordinates for symbol rotation rot."""
    dx, dy = p['x'], -p['y']
    a = p['angle']
    if rot == 90:
        dx, dy = dy, -dx
        a = (a + 90) % 360
    d = DIRS[a]
    return (dx, dy), (-d[0], -d[1])


class Item:
    def __init__(self, part, unit, sym):
        self.part, self.unit, self.sym = part, unit, sym
        self.rot = 90 if part.lib in TWO_PIN else 0
        self.pins = [p for p in pins_of(sym) if p['unit'] in (0, unit)]
        xs, ys = [], []
        for p in self.pins:
            (x, y), (ox, oy) = pin_geom(p, self.rot)
            net = part.pins.get(p['number'])
            L = G + (tw(net) if net else 0)
            xs += [x, x + ox * L]
            ys += [y, y + oy * L]
            if net and oy == 0:
                ys += [y - 1.5, y + 1.5]
            if net and ox == 0:
                xs += [x - 1.5, x + 1.5]
        if not xs:
            xs, ys = [0], [0]
        pad = 3.81 if self.rot else 5.08
        self.x0, self.x1 = min(xs) - 2.54, max(xs) + 2.54
        self.y0, self.y1 = min(ys) - pad, max(ys) + pad
        if len(self.pins) <= 2 and not self.rot:
            self.x0 -= 3
            self.x1 += 8
        self.w, self.h = self.x1 - self.x0, self.y1 - self.y0


def layout_block(items, maxw):
    """Shelf-pack items (big first). Returns positions dict item->(X,Y) relative to block origin, and block size."""
    items = sorted(items, key=lambda it: (-(it.h * it.w > 900), it.part.ref))
    x = y = 0.0
    shelf = 0.0
    pos = {}
    W = 0.0
    for it in items:
        if x > 0 and x + it.w > maxw:
            x = 0.0
            y += shelf + 2.54
            shelf = 0.0
        pos[id(it)] = (snap(x - it.x0), snap(y - it.y0))
        x += it.w + 2.54
        shelf = max(shelf, it.h)
        W = max(W, x)
    return pos, W, y + shelf


def prop(name, value, x, y, hide=False, size=1.27, justify=None, angle=0):
    j = ' (justify %s)' % justify if justify else ''
    return '\t\t(property %s %s (at %s %s %d)%s (effects (font (size %s %s))%s))\n' % (
        q(name), q(value), fmt(x), fmt(y), angle, ' (hide yes)' if hide else '', fmt(size), fmt(size), j)


def write_board(key):
    b = design.BOARDS[key]
    root = uid(key, 'root')
    items = []
    blocks = {}
    for part in b['parts']:
        sym = symdef(part.lib)
        for u in units_of(sym):
            it = Item(part, u, sym)
            items.append(it)
            blocks.setdefault(part.block or 'Misc', []).append(it)
    # check every design pin exists on the symbol
    for part in b['parts']:
        nums = set(p['number'] for p in pins_of(symdef(part.lib)))
        missing = set(part.pins) - nums
        if missing:
            raise SystemExit('%s: pins %s not on symbol %s' % (part.ref, sorted(missing), part.lib))
        unlisted = nums - set(part.pins)
        if unlisted:
            raise SystemExit('%s: symbol pins %s not assigned in design.py' % (part.ref, sorted(unlisted)))

    # pack blocks onto the sheet
    order = list(blocks.keys())
    placed = {}
    bx = by = 0.0
    row_h = 0.0
    SHEETW = 780.0
    frames = []
    for name in order:
        maxw = 200.0 if len(blocks[name]) > 8 else 150.0
        pos, w, h = layout_block(blocks[name], maxw)
        w += 6
        h += 14
        if bx > 0 and bx + w > SHEETW:
            bx = 0.0
            by += row_h + 10
            row_h = 0.0
        ox, oy = snap(20 + bx), snap(25 + by + 10)
        for it in blocks[name]:
            px, py = pos[id(it)]
            placed[id(it)] = (ox + px + 2.54, oy + py)
        frames.append((name, ox - 2.54, oy - 10, ox + w, oy + h - 8))
        bx += w + 10
        row_h = max(row_h, h)
    total_w = max(f[3] for f in frames) + 20
    total_h = max(f[4] for f in frames) + 30
    paper = 'A2' if total_w <= 594 and total_h <= 420 else ('A1' if total_w <= 841 and total_h <= 594 else 'A0')

    out = ['(kicad_sch\n\t(version 20250610)\n\t(generator "eeg_lab_gen")\n\t(generator_version "10.0")\n',
           '\t(uuid "%s")\n\t(paper "%s")\n' % (root, paper),
           '\t(title_block\n\t\t(title %s)\n\t\t(date "%s")\n\t\t(rev "%s")\n\t\t(company "Wearable EEG glasses - lab batch (Proto-B)")\n\t\t(comment 1 %s)\n\t\t(comment 2 "Generated by hardware/lab-batch/tools/gen_sch.py from design.py")\n\t)\n' % (
               q(b['title']), datetime.date.today().isoformat(), b['rev'], q(b['comment']))]
    out.append('\t(lib_symbols\n')
    for lib_id in sorted(set(p.lib for p in b['parts'])):
        out.append('\t\t' + dump(symdef(lib_id), 2) + '\n')
    out.append('\t)\n')

    labels, wires, ncs = [], [], []
    seen_pts = {}
    for it in items:
        X, Y = placed[id(it)]
        part = it.part
        sym = it.sym
        props = {p[1]: p[2] for p in find(sym, 'property')}
        in_bom = first(sym, 'in_bom')
        on_board = first(sym, 'on_board')
        in_bom = 'no' if (in_bom and in_bom[1] == 'no') or part.lib.startswith('power:') or part.lib == 'Connector:TestPoint' or 'FPC_Fingers' in part.fp else 'yes'
        on_board = 'no' if (on_board and on_board[1] == 'no') or part.lib.startswith('power:') else 'yes'
        su = uid(key, part.ref, str(it.unit))
        s = '\t(symbol\n\t\t(lib_id %s)\n\t\t(at %s %s %d)\n\t\t(unit %d)\n\t\t(body_style 1)\n\t\t(exclude_from_sim no)\n\t\t(in_bom %s)\n\t\t(on_board %s)\n\t\t(dnp %s)\n\t\t(uuid "%s")\n' % (
            q(part.lib), fmt(X), fmt(Y), it.rot, it.unit, in_bom, on_board, 'yes' if part.dnp else 'no', su)
        if it.rot:
            s += prop('Reference', part.ref, X, Y - 2.54)
            s += prop('Value', part.value, X, Y + 2.54)
        else:
            s += prop('Reference', part.ref, X + it.x0 + 2.54 + (0 if len(it.pins) > 2 else 3.0), Y + it.y0 + 2.54, justify='left')
            s += prop('Value', part.value, X + it.x0 + 2.54 + (0 if len(it.pins) > 2 else 3.0), Y + it.y1 - 2.54, justify='left',
                      hide=part.lib.startswith('power:'))
        s += prop('Footprint', part.fp, X, Y, hide=True)
        s += prop('Datasheet', props.get('Datasheet', ''), X, Y, hide=True)
        s += prop('Description', props.get('Description', ''), X, Y, hide=True)
        if part.mpn:
            s += prop('MPN', part.mpn, X, Y, hide=True)
        if part.note:
            s += prop('Note', part.note, X, Y, hide=True)
        for p in it.pins:
            s += '\t\t(pin %s (uuid "%s"))\n' % (q(p['number']), uid(key, part.ref, 'pin', p['number']))
        s += '\t\t(instances\n\t\t\t(project %s\n\t\t\t\t(path "/%s"\n\t\t\t\t\t(reference %s)\n\t\t\t\t\t(unit %d)\n\t\t\t\t)\n\t\t\t)\n\t\t)\n\t)\n' % (
            q(key), root, q(part.ref), it.unit)
        out.append(s)
        for p in it.pins:
            (dx, dy), (ox, oy) = pin_geom(p, it.rot)
            px, py = round(X + dx, 3), round(Y + dy, 3)
            net = part.pins.get(p['number'])
            k = (px, py)
            if k in seen_pts:
                if seen_pts[k] != net:
                    raise SystemExit('%s pin %s: stacked pins with different nets (%s vs %s)' % (part.ref, p['number'], seen_pts[k], net))
                continue
            seen_pts[k] = net
            if not net:
                ncs.append('\t(no_connect (at %s %s) (uuid "%s"))\n' % (fmt(px), fmt(py), uid(key, part.ref, 'nc', p['number'])))
                continue
            ex, ey = round(px + ox * G, 3), round(py + oy * G, 3)
            wires.append('\t(wire (pts (xy %s %s) (xy %s %s)) (stroke (width 0) (type default)) (uuid "%s"))\n' % (
                fmt(px), fmt(py), fmt(ex), fmt(ey), uid(key, part.ref, 'w', p['number'])))
            ang, just = {(-1, 0): (180, 'right bottom'), (1, 0): (0, 'left bottom'), (0, -1): (90, 'left bottom'), (0, 1): (270, 'right bottom')}[(ox, oy)]
            labels.append('\t(label %s (at %s %s %d) (effects (font (size 1.27 1.27)) (justify %s)) (uuid "%s"))\n' % (
                q(net), fmt(ex), fmt(ey), ang, just, uid(key, part.ref, 'l', p['number'])))
    out += wires + labels + ncs
    for name, x0, y0, x1, y1 in frames:
        out.append('\t(rectangle (start %s %s) (end %s %s) (stroke (width 0.25) (type dash)) (fill (type none)) (uuid "%s"))\n' % (
            fmt(x0), fmt(y0), fmt(x1), fmt(y1), uid(key, 'frame', name)))
        out.append('\t(text %s (exclude_from_sim no) (at %s %s 0) (effects (font (size 2.54 2.54) (thickness 0.508) (bold yes)) (justify left bottom)) (uuid "%s"))\n' % (
            q(name), fmt(x0 + 2.54), fmt(y0 + 5.08), uid(key, 'title', name)))
    out.append('\t(sheet_instances\n\t\t(path "/"\n\t\t\t(page "1")\n\t\t)\n\t)\n\t(embedded_fonts no)\n)\n')
    d = os.path.join(ROOT, key)
    os.makedirs(d, exist_ok=True)
    path = os.path.join(d, key + '.kicad_sch')
    open(path, 'w', encoding='utf-8').write(''.join(out))
    print('wrote', path, 'paper', paper, 'parts', len(b['parts']))
    return path


if __name__ == '__main__':
    for k in (sys.argv[1:] or design.BOARDS.keys()):
        write_board(k)
