"""Build the lab-batch PCBs with pcbnew from design.py + place.py.

What this does: outline (product body + snap-off tab with perforation), 4-layer 0.8 mm stack, every footprint
placed and linked to its schematic symbol, nets on every pad, antenna keep-out, ground/power pours on all
layers, and the critical routes defined in place.py (RF chain, crystals, DC/DC loop, AFE input filters,
decoupling). Everything else is left as ratsnest to finish in KiCad.
"""
import os
import sys
import json

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import pcbnew  # noqa: E402
from sexpr import FPDIR, parse, find, first  # noqa: E402
import design  # noqa: E402
import place  # noqa: E402
from gen_sch import uid, units_of, symdef  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, '..'))
MM = pcbnew.FromMM


def V(x, y):
    return pcbnew.VECTOR2I(MM(x), MM(y))


# KiCad 10 ships no 3D body for these footprints; use a same-size stand-in so renders and STEP show the part
MODEL_SUBST = {
    'QFN-48-1EP_6x6mm_P0.4mm_EP4.6x4.6mm': ('Package_DFN_QFN.3dshapes/Qorvo_TQFN66-48-1EP_6x6mm_P0.4mm_EP4.2x4.2mm.step', 1.0),
    'Texas_DPY0002A_0.6x1mm_P0.65mm': ('Diode_SMD.3dshapes/D_SOD-882.step', 1.0),
    'Texas_X2SON-4_1x1mm_P0.65mm': ('Package_DFN_QFN.3dshapes/UDFN-4-1EP_1x1mm_P0.65mm_EP0.48x0.48mm.step', 1.0),
    'SOT-523': ('Package_TO_SOT_SMD.3dshapes/SOT-323_SC-70.step', 0.78),
}


def subst_model(fp):
    name = str(fp.GetFPID().GetLibItemName())
    if name in MODEL_SUBST:
        path, k = MODEL_SUBST[name]
        models = fp.Models()  # iterating yields copies; replace the list contents instead
        models.clear()
        m = pcbnew.FP_3DMODEL()
        m.m_Filename = '${KICAD10_3DMODEL_DIR}/' + path
        m.m_Scale = pcbnew.VECTOR3D(k, k, 1.0)
        models.push_back(m)


def hide_fields(fp, side):
    """Fields added by script default to visible silkscreen text; keep everything but the reference off the board."""
    for fl in fp.GetFields():
        if fl.GetName() != 'Reference':
            fl.SetVisible(False)
            fl.SetLayer(pcbnew.F_Fab if side == 'F' else pcbnew.B_Fab)


class Builder:
    def __init__(self, key):
        self.key = key
        self.cfg = place.BOARDS[key]
        self.b = pcbnew.BOARD()
        self.b.SetCopperLayerCount(6)
        ds = self.b.GetDesignSettings()
        ds.SetBoardThickness(MM(0.8))
        self.nets = {}
        self.fps = {}
        self.nc_nets = {}
        npath = os.path.join(ROOT, key, key + '.net')
        if os.path.exists(npath):
            for net in find(first(parse(open(npath, encoding='utf-8').read()), 'nets'), 'net'):
                name = first(net, 'name')[1]
                if name.startswith('unconnected-'):
                    for node in find(net, 'node'):
                        self.nc_nets[(first(node, 'ref')[1], first(node, 'pin')[1])] = name
        self.layers = {'F': pcbnew.F_Cu, 'In1': pcbnew.In1_Cu, 'In2': pcbnew.In2_Cu, 'In3': pcbnew.In3_Cu,
                       'In4': pcbnew.In4_Cu, 'B': pcbnew.B_Cu}

    def net(self, name, raw=False):
        if name not in self.nets:
            ni = pcbnew.NETINFO_ITEM(self.b, name if raw else '/' + name)  # root-sheet label nets are named /NAME
            self.b.Add(ni)
            self.nets[name] = ni
        return self.nets[name]

    # ---------------------------------------------------------------- outline
    def edge_line(self, a, b):
        s = pcbnew.PCB_SHAPE(self.b)
        s.SetShape(pcbnew.SHAPE_T_SEGMENT)
        s.SetStart(V(*a))
        s.SetEnd(V(*b))
        s.SetLayer(pcbnew.Edge_Cuts)
        s.SetWidth(MM(0.05))
        self.b.Add(s)

    def edge_arc(self, c, start, angle):
        s = pcbnew.PCB_SHAPE(self.b)
        s.SetShape(pcbnew.SHAPE_T_ARC)
        s.SetCenter(V(*c))
        s.SetStart(V(*start))
        s.SetArcAngleAndEnd(pcbnew.EDA_ANGLE(angle, pcbnew.DEGREES_T), True)
        s.SetLayer(pcbnew.Edge_Cuts)
        s.SetWidth(MM(0.05))
        self.b.Add(s)

    def outline(self):
        L, W, T, r = self.cfg['L'], self.cfg['W'], self.cfg['tab'], 0.5
        X = L + T
        self.edge_line((r, 0), (X - r, 0))
        self.edge_arc((X - r, r), (X - r, 0), 90)
        self.edge_line((X, r), (X, W - r))
        self.edge_arc((X - r, W - r), (X, W - r), 90)
        self.edge_line((X - r, W), (r, W))
        self.edge_arc((r, W - r), (r, W), 90)
        self.edge_line((0, W - r), (0, r))
        self.edge_arc((r, r), (0, r), 90)
        # product-outline marker on the user layer (where the tab snaps off)
        s = pcbnew.PCB_SHAPE(self.b)
        s.SetShape(pcbnew.SHAPE_T_SEGMENT)
        s.SetStart(V(L, -0.6))
        s.SetEnd(V(L, W + 0.6))
        s.SetLayer(pcbnew.Dwgs_User)
        s.SetWidth(MM(0.1))
        self.b.Add(s)
        fp = pcbnew.FootprintLoad(os.path.join(ROOT, 'lib', 'eeg_lab.pretty'), 'Breakaway_Perforation_7x0.5mm_Pitch1.3mm')
        fp.SetFPID(pcbnew.LIB_ID('eeg_lab', 'Breakaway_Perforation_7x0.5mm_Pitch1.3mm'))
        fp.SetReference('H1')
        fp.SetPosition(V(L + 0.25, W / 2))
        fp.SetBoardOnly(True)
        self.b.Add(fp)
        self.text('Product body %s x %s mm | snap-off tab ->' % (('%g' % L), ('%g' % W)), L - 0.3, -1.6, pcbnew.Dwgs_User, 0.8, right=True)

    def text(self, s, x, y, layer, size=0.8, right=False):
        t = pcbnew.PCB_TEXT(self.b)
        t.SetText(s)
        t.SetPosition(V(x, y))
        t.SetLayer(layer)
        t.SetTextSize(pcbnew.VECTOR2I(MM(size), MM(size)))
        t.SetTextThickness(MM(size * 0.15))
        if right:
            t.SetHorizJustify(pcbnew.GR_TEXT_H_ALIGN_RIGHT)
        self.b.Add(t)

    # ---------------------------------------------------------------- footprints
    def footprints(self):
        parts = [p for p in design.BOARDS[self.key]['parts'] if p.fp]
        fixed, auto = self.cfg['fixed'], {a[0]: a for a in self.cfg['auto']}
        missing = [p.ref for p in parts if p.ref not in fixed and p.ref not in auto]
        if missing:
            raise SystemExit('no placement for: ' + ', '.join(missing))
        self.parts = {p.ref: p for p in parts}
        self.occ = {'F': [], 'B': []}
        for k in self.cfg.get('keepouts', []):
            xs, ys = [q[0] for q in k['poly']], [q[1] for q in k['poly']]
            for s in 'FB':
                self.occ[s].append((min(xs), min(ys), max(xs), max(ys), 'keepout'))
        for ref, (x, y, rot, side) in fixed.items():
            self.put(ref, x, y, rot, side)
        # phase 1: escape vias and hand routes reserve their space before the passives are auto-placed
        self.phase = 'pre'
        if self.cfg.get('pre'):
            self.cfg['pre'](self)
        self.phase = 'post'
        for ref, anchor, side, rots, region in self.cfg['auto']:
            if ref in fixed:
                continue
            ax, ay = self.pad(*anchor) if isinstance(anchor[0], str) else anchor
            self.auto(ref, ax, ay, side, rots, region)

    def load(self, p):
        lib, name = p.fp.split(':')
        path = os.path.join(ROOT, 'lib', 'eeg_lab.pretty') if lib == 'eeg_lab' else FPDIR + lib + '.pretty'
        fp = pcbnew.FootprintLoad(path, name)
        if fp is None:
            raise SystemExit('footprint not found: ' + p.fp)
        fp.SetFPID(pcbnew.LIB_ID(lib, name))
        self.b.Add(fp)  # Flip() needs the board
        return fp

    def bbox(self, fp, side):
        fp.BuildCourtyardCaches()
        cy = fp.GetCourtyard(pcbnew.F_CrtYd if side == 'F' else pcbnew.B_CrtYd)
        if cy.OutlineCount() == 0:
            bb = fp.GetBoundingBox(False)
        else:
            bb = cy.BBox()
        return (pcbnew.ToMM(bb.GetLeft()), pcbnew.ToMM(bb.GetTop()), pcbnew.ToMM(bb.GetRight()), pcbnew.ToMM(bb.GetBottom()))

    def pose(self, fp, x, y, rot, side):
        if fp.IsFlipped():
            fp.Flip(fp.GetPosition(), pcbnew.FLIP_DIRECTION_LEFT_RIGHT)
        fp.SetOrientationDegrees(0)
        fp.SetPosition(V(x, y))
        fp.SetOrientationDegrees(rot)
        if side == 'B':
            fp.Flip(fp.GetPosition(), pcbnew.FLIP_DIRECTION_LEFT_RIGHT)

    def fits(self, box, side, region):
        L, W, T = self.cfg['L'], self.cfg['W'], self.cfg['tab']
        x0, x1 = (0.05, L - 0.05) if region == 'body' else (L + 0.6, L + T - 0.05)
        if box[0] < x0 or box[2] > x1 or box[1] < 0.05 or box[3] > W - 0.05:
            return False
        for o in self.occ[side]:
            if box[0] < o[2] and box[2] > o[0] and box[1] < o[3] and box[3] > o[1]:
                return False
        return True

    def auto(self, ref, ax, ay, side, rots, region):
        import math
        p = self.parts[ref]
        fp = self.load(p)
        for r in [i * 0.1 for i in range(0, 400)]:
            n = max(1, int(2 * math.pi * r / 0.15))
            for k in range(n):
                a = 2 * math.pi * k / n
                x, y = round((ax + r * math.cos(a)) / 0.05) * 0.05, round((ay + r * math.sin(a)) / 0.05) * 0.05
                for rot in rots:
                    self.pose(fp, x, y, rot, side)
                    box = self.bbox(fp, side)
                    if self.fits(box, side, region):
                        self.finish(ref, fp, side, box)
                        return
        self.b.Remove(fp)
        dbg = os.path.join(ROOT, self.key, self.key + '_debug.kicad_pcb')
        pcbnew.SaveBoard(dbg, self.b)
        occ = sum((o[2] - o[0]) * (o[3] - o[1]) for o in self.occ[side])
        other = 'F' if side == 'B' else 'B'
        if not getattr(self, '_fallback', False):
            self._fallback = True
            try:
                print('  %s: no room on %s, trying %s' % (ref, side, other))
                return self.auto(ref, ax, ay, other, rots, region)
            finally:
                self._fallback = False
        raise SystemExit('auto-place failed for %s near (%.2f, %.2f) on %s; %s side courtyard area %.0f mm2; partial board %s' % (
            ref, ax, ay, side, side, occ, dbg))

    def put(self, ref, x, y, rot, side):
        p = self.parts[ref]
        fp = self.load(p)
        self.pose(fp, x, y, rot, side)
        self.finish(ref, fp, side, self.bbox(fp, side))

    def finish(self, ref, fp, side, box):
        p = self.parts[ref]
        tht = any(pd.GetAttribute() == pcbnew.PAD_ATTRIB_PTH for pd in fp.Pads())
        for s in (('F', 'B') if tht else (side,)):
            self.occ[s].append(box + (ref,))
        if True:
            fp.SetReference(p.ref)
            fp.SetValue(p.value)
            units = units_of(symdef(p.lib))
            fp.SetPath(pcbnew.KIID_PATH('/' + uid(self.key, p.ref, str(units[0]))))
            fp.SetSheetfile(self.key + '.kicad_sch')
            fp.SetSheetname('/')
            if p.dnp:
                fp.SetDNP(True)
            props = {q[1]: q[2] for q in find(symdef(p.lib), 'property')}
            fp.SetField('Datasheet', props.get('Datasheet', ''))
            fp.SetField('Description', props.get('Description', ''))
            if p.mpn:
                fp.SetField('MPN', p.mpn)
            if p.note:
                fp.SetField('Note', p.note)
            hide_fields(fp, side)
            subst_model(fp)
            for pad in fp.Pads():
                num = pad.GetNumber()
                if num not in p.pins:
                    continue
                n = p.pins[num]
                if n:
                    pad.SetNet(self.net(n))
                elif (p.ref, num) in self.nc_nets:
                    # match the schematic's auto-named net for no-connect pins
                    pad.SetNet(self.net(self.nc_nets[(p.ref, num)], raw=True))
            # small reference text, kept on fab so the silk stays readable at this density
            ref = fp.Reference()
            ref.SetTextSize(pcbnew.VECTOR2I(MM(0.4), MM(0.4)))
            ref.SetTextThickness(MM(0.07))
            ref.SetLayer(pcbnew.F_Fab if side == 'F' else pcbnew.B_Fab)
            fp.Value().SetVisible(False)
            self.fps[p.ref] = fp

    def pad(self, ref, num):
        return self.padinfo(ref, num)[0]

    def padinfo(self, ref, num):
        """((x, y), net name without '/', side, (half_w, half_h)) for a pad."""
        for pd in self.fps[ref].Pads():
            if pd.GetNumber() == str(num):
                p = pd.GetPosition()
                bb = pd.GetBoundingBox()
                side = 'B' if self.fps[ref].IsFlipped() else 'F'
                return ((pcbnew.ToMM(p.x), pcbnew.ToMM(p.y)), pd.GetNetname().lstrip('/'), side,
                        (pcbnew.ToMM(bb.GetWidth()) / 2, pcbnew.ToMM(bb.GetHeight()) / 2))
        raise KeyError('%s pad %s' % (ref, num))

    def center(self, ref):
        p = self.fps[ref].GetPosition()
        return (pcbnew.ToMM(p.x), pcbnew.ToMM(p.y))

    def escape(self, ref, num, gap=0.32, w=0.15):
        """Short stub from an IC pad straight out of the package, ending in a via. Returns the via position."""
        (x, y), net, side, (hw, hh) = self.padinfo(ref, num)
        cx, cy = self.center(ref)
        dx, dy = x - cx, y - cy
        if abs(dx) >= abs(dy):
            vx, vy = x + (1 if dx > 0 else -1) * (hw + gap), y
        else:
            vx, vy = x, y + (1 if dy > 0 else -1) * (hh + gap)
        self.track(net, [(x, y), (vx, vy)], side, w)
        self.via(net, vx, vy, 0.35, 0.2)
        return (vx, vy)

    def stub(self, ref, num, length, w=0.15):
        """Track straight out of the package from a pad, no via: gets a pin out from between two escape vias.
        Returns the end point."""
        (x, y), net, side, (hw, hh) = self.padinfo(ref, num)
        cx, cy = self.center(ref)
        dx, dy = x - cx, y - cy
        if abs(dx) >= abs(dy):
            ex, ey = x + (1 if dx > 0 else -1) * (hw + length), y
        else:
            ex, ey = x, y + (1 if dy > 0 else -1) * (hh + length)
        self.track(net, [(x, y), (ex, ey)], side, w)
        self.stubs = getattr(self, 'stubs', []) + [(round(ex, 3), round(ey, 3))]
        return (ex, ey)

    def link(self, a, b, w=0.15, net=None, side=None):
        """Track between two pads ((ref, pad) tuples or points) on the side of the first pad."""
        pa = self.padinfo(*a) if isinstance(a[0], str) else (a, None, None, None)
        pb = self.padinfo(*b) if isinstance(b[0], str) else (b, None, None, None)
        net = net or pa[1] or pb[1]
        side = side or pa[2] or pb[2] or 'F'
        if getattr(self, 'phase', '') != 'post':
            self.track(net, [pa[0], pb[0]], side, w)
            return True
        if not hasattr(self, 'router'):
            from router import Router
            self.router = Router(self.b, (0, 0, self.cfg['L'] + self.cfg['tab'], self.cfg['W']))
            self.routed = self.unrouted = 0
        pts = self.router.route(pa[0], pb[0], self.layers[side], '/' + net, w)
        if pts:
            self.track(net, pts, side, w)
            self.routed += 1
            return True
        self.unrouted += 1
        return False

    def decouple(self, ic, num, cap, w=0.15):
        """IC pad on F -> escape via -> B-side track to the cap pad on the same net."""
        v = self.escape(ic, num, w=w)
        net = self.padinfo(ic, num)[1]
        for k in ('1', '2'):
            (px, py), n, side, _ = self.padinfo(cap, k)
            if n == net:
                self.track(net, [v, (px, py)], side, w)
                return v

    def ep_vias(self, ref, num, nx, ny, pitch):
        (x, y), net, _, _ = self.padinfo(ref, num)
        for i in range(nx):
            for j in range(ny):
                self.via(net, x + (i - (nx - 1) / 2) * pitch, y + (j - (ny - 1) / 2) * pitch, 0.4, 0.2)

    # ---------------------------------------------------------------- copper
    def track(self, net, pts, layer='F', w=0.15):
        for a, b in zip(pts, pts[1:]):
            t = pcbnew.PCB_TRACK(self.b)
            t.SetStart(V(*a))
            t.SetEnd(V(*b))
            t.SetWidth(MM(w))
            t.SetLayer(self.layers[layer])
            t.SetNet(self.net(net))
            self.b.Add(t)
            if getattr(self, 'phase', '') == 'pre':
                m = w / 2 + 0.1
                self.occ[layer if layer in 'FB' else 'F'].append(
                    (min(a[0], b[0]) - m, min(a[1], b[1]) - m, max(a[0], b[0]) + m, max(a[1], b[1]) + m, 'track:' + net))

    def via(self, net, x, y, d=0.4, drill=0.2):
        v = pcbnew.PCB_VIA(self.b)
        v.SetPosition(V(x, y))
        v.SetWidth(MM(d))
        v.SetDrill(MM(drill))
        v.SetNet(self.net(net))
        self.b.Add(v)
        if getattr(self, 'phase', '') == 'pre':
            m = d / 2 + 0.1
            for s in 'FB':
                self.occ[s].append((x - m, y - m, x + m, y + m, 'via:' + net))
        return (x, y)

    def zone(self, net, layer, poly, prio=0, clearance=0.2, minw=0.15):
        z = pcbnew.ZONE(self.b)
        z.SetLayer(self.layers[layer])
        if net:
            z.SetNet(self.net(net))
        o = z.Outline()
        o.NewOutline()
        for x, y in poly:
            o.Append(MM(x), MM(y))
        z.SetAssignedPriority(prio)
        z.SetLocalClearance(MM(clearance))
        z.SetMinThickness(MM(minw))
        z.SetPadConnection(pcbnew.ZONE_CONNECTION_THERMAL)
        z.SetThermalReliefGap(MM(0.2))
        z.SetThermalReliefSpokeWidth(MM(0.2))
        z.SetIslandRemovalMode(pcbnew.ISLAND_REMOVAL_MODE_ALWAYS)   # no floating fill fragments between tracks
        self.b.Add(z)
        return z

    def keepout(self, poly, layers=('F', 'In1', 'In2', 'In3', 'In4', 'B'), tracks=False, vias=True, pours=True, name=''):
        z = pcbnew.ZONE(self.b)
        z.SetIsRuleArea(True)
        ls = pcbnew.LSET()
        for l in layers:
            ls.AddLayer(self.layers[l])
        z.SetLayerSet(ls)
        o = z.Outline()
        o.NewOutline()
        for x, y in poly:
            o.Append(MM(x), MM(y))
        z.SetDoNotAllowTracks(tracks)
        z.SetDoNotAllowVias(vias)
        z.SetDoNotAllowZoneFills(pours)
        z.SetDoNotAllowPads(False)
        z.SetDoNotAllowFootprints(False)
        if name:
            z.SetZoneName(name)
        self.b.Add(z)

    def pours(self):
        L, W, T = self.cfg['L'], self.cfg['W'], self.cfg['tab']
        X = L + T
        full = [(0, 0), (X, 0), (X, W), (0, W)]
        for layer, net, prio in self.cfg.get('pours', [('F', 'GND', 0), ('In1', 'GND', 0), ('In4', 'GND', 0), ('B', 'GND', 0)]):
            self.zone(net, layer, full, prio)
        for z in self.cfg.get('zones', []):
            self.zone(z['net'], z['layer'], z['poly'], z.get('prio', 1))
        for k in self.cfg.get('keepouts', []):
            self.keepout(k['poly'], k.get('layers', ('F', 'In1', 'In2', 'In3', 'In4', 'B')), name=k.get('name', ''))

    def build(self):
        self.outline()
        self.footprints()
        if self.cfg.get('routes'):
            self.cfg['routes'](self)
            if hasattr(self, 'routed'):
                print('  %s: local router placed %d links, %d left for manual routing' % (self.key, self.routed, self.unrouted))
        self.pours()
        filler = pcbnew.ZONE_FILLER(self.b)
        filler.Fill(self.b.Zones())
        d = os.path.join(ROOT, self.key)
        path = os.path.join(d, self.key + '.kicad_pcb')
        self.b.SetFileName(path)
        pcbnew.SaveBoard(path, self.b)
        print('wrote', path, len(self.fps), 'footprints')
        return path


if __name__ == '__main__':
    for k in (sys.argv[1:] or place.BOARDS):
        Builder(k).build()
