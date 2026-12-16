"""Front flex jumper between the boards: 13 conductors at 0.3 mm pitch, contact fingers at both ends.

Single conductor layer (F.Cu) on polyimide, coverlay everywhere except the fingers, PI stiffener at both ends.
The pinout is chosen to fail safe (design.JUMPER), so finger n at one end meets connector pin n or 14-n at the other
depending on how the flex is folded through the hinges; either way the supplies line up.

Length: LENGTH_MM below. Measure the path on the lab frame (board front -> hinge -> brow -> hinge -> board front)
with a paper strip and add 15-20 mm of slack for the hinge loops before ordering.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import pcbnew  # noqa: E402
import design  # noqa: E402
from gen_sch import uid, symdef  # noqa: E402
from sexpr import find  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, '..'))
MM = pcbnew.FromMM
LENGTH_MM = 195.0
WIDTH_MM = 13 * 0.3 + 0.6   # 4.5 mm; confirm against the FH26 recommended FPC width
FINGER = 'FPC_Fingers_1x13_P0.3mm'


def V(x, y):
    return pcbnew.VECTOR2I(MM(x), MM(y))


def build():
    b = pcbnew.BOARD()
    b.SetCopperLayerCount(2)
    b.GetDesignSettings().SetBoardThickness(MM(0.11))
    nets = {}

    def net(n):
        if n not in nets:
            nets[n] = pcbnew.NETINFO_ITEM(b, '/' + n)
            b.Add(nets[n])
        return nets[n]

    L, W = LENGTH_MM, WIDTH_MM
    for a, c in (((0, 0), (L, 0)), ((L, 0), (L, W)), ((L, W), (0, W)), ((0, W), (0, 0))):
        s = pcbnew.PCB_SHAPE(b)
        s.SetShape(pcbnew.SHAPE_T_SEGMENT)
        s.SetStart(V(*a))
        s.SetEnd(V(*c))
        s.SetLayer(pcbnew.Edge_Cuts)
        s.SetWidth(MM(0.05))
        b.Add(s)
    pads = {}
    for ref, x, rot in (('J1', 0.0, 90), ('J2', L, 270)):
        fp = pcbnew.FootprintLoad(os.path.join(ROOT, 'lib', 'eeg_lab.pretty'), FINGER)
        fp.SetFPID(pcbnew.LIB_ID('eeg_lab', FINGER))
        b.Add(fp)
        fp.SetReference(ref)
        fp.SetPosition(V(x, W / 2))
        fp.SetOrientationDegrees(rot)
        fp.SetPath(pcbnew.KIID_PATH('/' + uid('jumper', ref, '1')))
        fp.SetSheetfile('jumper.kicad_sch')
        fp.SetSheetname('/')
        part = [p for p in design.JUMPER_PARTS if p.ref == ref][0]
        props = {q[1]: q[2] for q in find(symdef(part.lib), 'property')}
        fp.SetValue(part.value)
        fp.SetField('Datasheet', props.get('Datasheet', ''))
        fp.SetField('Description', props.get('Description', ''))
        fp.SetField('Note', part.note)
        for fl in fp.GetFields():
            if fl.GetName() != 'Reference':
                fl.SetVisible(False)
                fl.SetLayer(pcbnew.F_Fab)
        for pd in fp.Pads():
            k = int(pd.GetNumber())
            n = design.JUMPER_FLEX[k] if ref == 'J1' else design.JUMPER_FLEX[14 - k]  # straight traces join finger k to 14-k
            pd.SetNet(net(n))
            p = pd.GetPosition()
            pads[(ref, int(pd.GetNumber()))] = (pcbnew.ToMM(p.x), pcbnew.ToMM(p.y))
    for k in range(1, 14):
        a, c = pads[('J1', k)], pads[('J2', 14 - k)]
        t = pcbnew.PCB_TRACK(b)
        t.SetStart(V(*a))
        t.SetEnd(V(*c))
        t.SetWidth(MM(0.15))
        t.SetLayer(pcbnew.F_Cu)
        t.SetNet(net(design.JUMPER_FLEX[k]))
        b.Add(t)
    for x, txt in ((8.0, 'EEG lab jumper 13x0.3 | pin 1 side'), (L - 40.0, 'L = %g mm | fold here for hinge loops' % L)):
        t = pcbnew.PCB_TEXT(b)
        t.SetText(txt)
        t.SetPosition(V(x, W + 1.0))
        t.SetLayer(pcbnew.Dwgs_User)
        t.SetTextSize(pcbnew.VECTOR2I(MM(0.8), MM(0.8)))
        b.Add(t)
    d = os.path.join(ROOT, 'jumper')
    os.makedirs(d, exist_ok=True)
    path = os.path.join(d, 'jumper.kicad_pcb')
    b.SetFileName(path)
    pcbnew.SaveBoard(path, b)
    print('wrote', path)


if __name__ == '__main__':
    build()
