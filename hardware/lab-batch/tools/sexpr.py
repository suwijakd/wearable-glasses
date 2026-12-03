"""Minimal S-expression reader/writer for KiCad files (symbols, footprints)."""
import os
import re
import sys


def _kicad_dir():
    """KiCad 10 install folder: $KICAD_DIR if set, else the install whose python runs this script, else the default
    per-user install (%LOCALAPPDATA%/Programs/KiCad/10.0)."""
    if os.environ.get('KICAD_DIR'):
        return os.environ['KICAD_DIR'].replace('\\', '/')
    bindir = os.path.dirname(os.path.abspath(sys.executable))
    if any(os.path.exists(os.path.join(bindir, c)) for c in ('kicad-cli.exe', 'kicad-cli')):
        return os.path.dirname(bindir).replace('\\', '/')
    return os.path.join(os.environ.get('LOCALAPPDATA', ''), 'Programs', 'KiCad', '10.0').replace('\\', '/')


KICAD = _kicad_dir()
SYMDIR = KICAD + '/share/kicad/symbols/'
FPDIR = KICAD + '/share/kicad/footprints/'


class Sym(str):
    """Bare (unquoted) atom."""


def parse(text):
    pos = 0
    n = len(text)

    def skip():
        nonlocal pos
        while pos < n and text[pos] in ' \t\r\n':
            pos += 1

    def item():
        nonlocal pos
        skip()
        c = text[pos]
        if c == '(':
            pos += 1
            out = []
            while True:
                skip()
                if text[pos] == ')':
                    pos += 1
                    return out
                out.append(item())
        if c == '"':
            pos += 1
            buf = []
            while text[pos] != '"':
                if text[pos] == '\\':
                    pos += 1
                    buf.append({'n': '\n', 't': '\t'}.get(text[pos], text[pos]))
                else:
                    buf.append(text[pos])
                pos += 1
            pos += 1
            return ''.join(buf)
        m = re.compile(r'[^\s()"]+').match(text, pos)
        pos = m.end()
        return Sym(m.group(0))

    return item()


def q(s):
    return '"' + s.replace('\\', '\\\\').replace('"', '\\"').replace('\n', '\\n') + '"'


def dump(node, indent=0):
    """Serialize a parsed tree back to KiCad-style text."""
    if isinstance(node, Sym):
        return str(node)
    if isinstance(node, str):
        return q(node)
    if isinstance(node, (int, float)):
        return fmt(node)
    inner = [dump(x, indent + 1) for x in node]
    flat = '(' + ' '.join(inner) + ')'
    if len(flat) < 100 and not any(isinstance(x, list) and len(x) > 0 and isinstance(x[0], Sym) and x[0] in ('symbol', 'pin', 'property') for x in node[1:]):
        return flat
    pad = '\t' * (indent + 1)
    head = [inner[0]]
    rest = inner[1:]
    out = '(' + head[0]
    for x, raw in zip(rest, node[1:]):
        if isinstance(raw, list):
            out += '\n' + pad + x
        else:
            out += ' ' + x
    return out + '\n' + '\t' * indent + ')'


def fmt(v):
    if isinstance(v, int):
        return str(v)
    s = ('%.4f' % v).rstrip('0').rstrip('.')
    return '0' if s in ('-0', '') else s


def find(node, key):
    return [x for x in node if isinstance(x, list) and x and x[0] == key]


def first(node, key):
    r = find(node, key)
    return r[0] if r else None


_libcache = {}


def lib_symbols(lib):
    if lib not in _libcache:
        tree = parse(open(SYMDIR + lib + '.kicad_sym', encoding='utf-8').read())
        _libcache[lib] = {x[1]: x for x in find(tree, 'symbol')}
    return _libcache[lib]


def get_symbol(lib, name, libfile=None):
    """Return a flattened symbol tree (extends resolved), named lib:name."""
    if libfile:
        tree = parse(open(libfile, encoding='utf-8').read())
        table = {x[1]: x for x in find(tree, 'symbol')}
    else:
        table = lib_symbols(lib)
    sym = table[name]
    ext = first(sym, 'extends')
    if ext:
        parent = table[ext[1]]
        props = {p[1]: p for p in find(sym, 'property')}
        new = [Sym('symbol'), name]
        for x in parent[2:]:
            if isinstance(x, list) and x and x[0] == 'property' and x[1] in props:
                new.append(props.pop(x[1]))
            elif isinstance(x, list) and x and x[0] == 'symbol':
                sub = list(x)
                sub[1] = sub[1].replace(parent[1] + '_', name + '_', 1)
                new.append(sub)
            else:
                new.append(x)
        for p in props.values():
            new.append(p)
        sym = new
    sym = [sym[0], lib + ':' + name] + sym[2:]
    return sym


def pins_of(sym):
    """List of dicts: number, name, type, x, y, angle, length, unit."""
    out = []
    base = sym[1].split(':', 1)[1]
    for sub in find(sym, 'symbol'):
        m = re.match(re.escape(base) + r'_(\d+)_(\d+)$', sub[1])
        unit = int(m.group(1)) if m else 0
        for p in find(sub, 'pin'):
            at = first(p, 'at')
            ln = first(p, 'length')
            name = first(p, 'name')[1]
            num = first(p, 'number')[1]
            hidden = any(x == 'hide' for x in p) or (first(p, 'hide') is not None and first(p, 'hide')[1] == 'yes')
            out.append(dict(number=num, name=name, type=str(p[1]), x=float(at[1]), y=float(at[2]),
                            angle=int(float(at[3])) if len(at) > 3 else 0, length=float(ln[1]), unit=unit, hidden=hidden))
    return out
