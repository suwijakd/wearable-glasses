"""Custom KiCad library for the lab batch: symbols and footprints the stock libraries lack.

Sources (checked against the manufacturer documents):
- ADS1292R: TI SBAS502C (April 2020), Pin Functions table and RSM0032B land pattern.
- nPM1300: Nordic nPM1300 PS, "Table 1. QFN32 pin assignments"; package QFN32 5x5, e 0.5, EP 3.5 nominal.
"""
import os
import uuid

HERE = os.path.dirname(os.path.abspath(__file__))
LIB = os.path.join(HERE, '..', 'lib')


def u():
    return str(uuid.uuid4())


def f(v):
    s = ('%.4f' % v).rstrip('0').rstrip('.')
    return '0' if s in ('-0', '') else s


FONT = '(effects (font (size 1.27 1.27)))'
FONT_HIDE = '(effects (font (size 1.27 1.27)) (hide yes))'


def prop(name, value, x, y, hide=False):
    return '\t\t(property "%s" "%s" (at %s %s 0) %s)\n' % (name, value, f(x), f(y), FONT_HIDE if hide else FONT)


def symbol(name, ref, value, fp, ds, desc, pins, w, h):
    """pins: list of (number, name, etype, side, slot) with side L/R/T/B and slot index along that side."""
    L = 2.54
    out = '\t(symbol "%s"\n\t\t(pin_names (offset 0.762))\n\t\t(exclude_from_sim no) (in_bom yes) (on_board yes)\n' % name
    out += prop('Reference', ref, -w / 2, h / 2 + 2.54)
    out += prop('Value', value, -w / 2, -h / 2 - 2.54)
    out += prop('Footprint', fp, 0, 0, True)
    out += prop('Datasheet', ds, 0, 0, True)
    out += prop('Description', desc, 0, 0, True)
    out += '\t\t(symbol "%s_0_1"\n\t\t\t(rectangle (start %s %s) (end %s %s) (stroke (width 0.254) (type default)) (fill (type background)))\n\t\t)\n' % (
        name, f(-w / 2), f(h / 2), f(w / 2), f(-h / 2))
    out += '\t\t(symbol "%s_1_1"\n' % name
    for num, pname, etype, side, slot in pins:
        hide = ''
        if side == 'L':
            x, y, a = -w / 2 - L, h / 2 - 2.54 - slot * 2.54, 0
        elif side == 'R':
            x, y, a = w / 2 + L, h / 2 - 2.54 - slot * 2.54, 180
        elif side == 'T':
            x, y, a = -w / 2 + 2.54 + slot * 2.54, h / 2 + L, 270
        else:
            x, y, a = -w / 2 + 2.54 + slot * 2.54, -h / 2 - L, 90
        out += '\t\t\t(pin %s line (at %s %s %d) (length 2.54)%s (name "%s" %s) (number "%s" %s))\n' % (
            etype, f(x), f(y), a, hide, pname, FONT, num, FONT)
    out += '\t\t)\n\t\t(embedded_fonts no)\n\t)\n'
    return out


def ads1292r():
    P = []
    left = [('4', 'IN1P', 'input'), ('3', 'IN1N', 'input'), ('6', 'IN2P', 'input'), ('5', 'IN2N', 'input'),
            ('31', 'RESP_MODP/IN3P', 'passive'), ('32', 'RESP_MODN/IN3N', 'passive'), (None, None, None),
            ('2', 'PGA1P', 'output'), ('1', 'PGA1N', 'output'), ('8', 'PGA2P', 'output'), ('7', 'PGA2N', 'output'), (None, None, None),
            ('30', 'RLDOUT', 'output'), ('28', 'RLDINV', 'input'), ('29', 'RLDIN/RLDREF', 'input')]
    right = [('20', 'SCLK', 'input'), ('19', 'DIN', 'input'), ('21', 'DOUT', 'tri_state'), ('18', '~{CS}', 'input'),
             ('22', '~{DRDY}', 'output'), ('16', 'START', 'input'), ('15', '~{PWDN}/~{RESET}', 'input'), (None, None, None),
             ('17', 'CLK', 'bidirectional'), ('14', 'CLKSEL', 'input'), (None, None, None),
             ('26', 'GPIO1/RCLK1', 'bidirectional'), ('25', 'GPIO2/RCLK2', 'bidirectional')]
    top = [('12', 'AVDD', 'power_in'), ('23', 'DVDD', 'power_in'), (None, None, None), ('9', 'VREFP', 'passive'),
           ('11', 'VCAP1', 'passive'), ('27', 'VCAP2', 'passive')]
    bot = [('13', 'AVSS', 'power_in'), ('10', 'VREFN', 'passive'), ('24', 'DGND', 'power_in'), ('33', 'PAD', 'passive')]
    for side, lst in (('L', left), ('R', right), ('T', top), ('B', bot)):
        for i, (n, nm, t) in enumerate(lst):
            if n:
                P.append((n, nm, t, side, i))
    return symbol('ADS1292R', 'U', 'ADS1292R', 'eeg_lab:TI_RSM0032B_VQFN-32-1EP_4x4mm_P0.4mm_EP2.8x2.8mm',
                  'https://www.ti.com/lit/ds/symlink/ads1292r.pdf',
                  '2-ch 24-bit biopotential AFE with RLD and respiration, VQFN-32 4x4 (RSM). Pin map per SBAS502C.',
                  P, 30.48, 43.18)


def npm1300():
    P = []
    left = [('21', 'VBUS', 'power_in'), ('22', 'VBUSOUT', 'output'), ('23', 'CC1', 'input'), ('24', 'CC2', 'input'), (None, None, None),
            ('19', 'VBAT', 'power_in'), ('18', 'NTC', 'input'), (None, None, None),
            ('15', 'SHPHLD', 'input'), ('17', 'VSET1', 'input'), ('16', 'VSET2', 'input'), (None, None, None),
            ('13', 'SDA', 'bidirectional'), ('14', 'SCL', 'input'), ('12', 'VDDIO', 'power_in')]
    right = [('20', 'VSYS', 'power_out'), ('4', 'PVDD', 'power_in'), (None, None, None),
             ('3', 'SW1', 'output'), ('1', 'VOUT1', 'power_in'), ('5', 'SW2', 'output'), ('32', 'VOUT2', 'power_in'), (None, None, None),
             ('28', 'LSIN1/VINLDO1', 'power_in'), ('29', 'LSOUT1/VOUTLDO1', 'power_out'), ('30', 'LSIN2/VINLDO2', 'power_in'), ('31', 'LSOUT2/VOUTLDO2', 'power_out'), (None, None, None),
             ('25', 'LED0', 'open_collector'), ('26', 'LED1', 'open_collector'), ('27', 'LED2', 'open_collector')]
    top = [('7', 'GPIO0', 'bidirectional'), ('8', 'GPIO1', 'bidirectional'), ('9', 'GPIO2', 'bidirectional'), ('10', 'GPIO3', 'bidirectional'), ('11', 'GPIO4', 'bidirectional')]
    bot = [('2', 'PVSS1', 'power_in'), ('6', 'PVSS2', 'power_in'), ('33', 'AVSS', 'power_in')]
    for side, lst in (('L', left), ('R', right), ('T', top), ('B', bot)):
        for i, (n, nm, t) in enumerate(lst):
            if n:
                P.append((n, nm, t, side, i))
    return symbol('nPM1300-QEAA', 'U', 'nPM1300-QEAA', 'Package_DFN_QFN:QFN-32-1EP_5x5mm_P0.5mm_EP3.45x3.45mm',
                  'https://docs.nordicsemi.com/bundle/ps_npm1300/page/keyfeatures_html5.html',
                  'PMIC: charger, 2 bucks, 2 load switch/LDO, 3 LED drivers, 5 GPIO, ship mode. QFN32 5x5. Pin map per nPM1300 PS Table 1.',
                  P, 30.48, 43.18)


def write_symbols():
    txt = '(kicad_symbol_lib\n\t(version 20251024)\n\t(generator "eeg_lab_gen")\n\t(generator_version "10.0")\n'
    txt += ads1292r() + npm1300() + ')\n'
    open(os.path.join(LIB, 'eeg_lab.kicad_sym'), 'w', encoding='utf-8').write(txt)


def fp_text(kind, text, x, y, layer, hide=False, size=0.8):
    return '\t(property "%s" "%s" (at %s %s 0) (layer "%s")%s (uuid "%s") (effects (font (size %s %s) (thickness 0.12))))\n' % (
        kind, text, f(x), f(y), layer, ' (hide yes)' if hide else '', u(), f(size), f(size))


def line(x1, y1, x2, y2, layer, w=0.12):
    return '\t(fp_line (start %s %s) (end %s %s) (stroke (width %s) (type solid)) (layer "%s") (uuid "%s"))\n' % (f(x1), f(y1), f(x2), f(y2), f(w), layer, u())


def rect(x1, y1, x2, y2, layer, w=0.05):
    return line(x1, y1, x2, y1, layer, w) + line(x2, y1, x2, y2, layer, w) + line(x2, y2, x1, y2, layer, w) + line(x1, y2, x1, y1, layer, w)


def footprint_rsm():
    name = 'TI_RSM0032B_VQFN-32-1EP_4x4mm_P0.4mm_EP2.8x2.8mm'
    s = '(footprint "%s"\n\t(version 20260206)\n\t(generator "eeg_lab_gen")\n\t(generator_version "10.0")\n\t(layer "F.Cu")\n' % name
    s += '\t(descr "TI RSM0032B VQFN-32 4x4 mm, 0.4 mm pitch, 2.8 mm exposed pad; land pattern per TI SBAS502C example board layout (pads 0.2 x 0.55, 3.85 mm span)")\n'
    s += '\t(tags "VQFN QFN RSM ADS1292")\n'
    s += fp_text('Reference', 'REF**', 0, -3.0, 'F.SilkS')
    s += fp_text('Value', name, 0, 3.0, 'F.Fab', size=0.5)
    s += '\t(attr smd)\n'
    s += rect(-2.0, -2.0, 2.0, 2.0, 'F.Fab', 0.1)
    s += line(-2.0, -1.5, -1.5, -2.0, 'F.Fab', 0.1)
    for (x1, y1, x2, y2) in ((-2.1, -1.75, -2.1, -2.1), (-2.1, -2.1, -1.75, -2.1), (2.1, -1.75, 2.1, -2.1), (2.1, -2.1, 1.75, -2.1),
                             (-2.1, 1.75, -2.1, 2.1), (-2.1, 2.1, -1.75, 2.1), (2.1, 1.75, 2.1, 2.1), (2.1, 2.1, 1.75, 2.1)):
        s += line(x1, y1, x2, y2, 'F.SilkS')
    s += '\t(fp_circle (center -2.35 -1.6) (end -2.25 -1.6) (stroke (width 0.2) (type solid)) (fill yes) (layer "F.SilkS") (uuid "%s"))\n' % u()
    s += rect(-2.45, -2.45, 2.45, 2.45, 'F.CrtYd', 0.05)
    off = [-1.4 + 0.4 * k for k in range(8)]
    pads = []
    c = 3.85 / 2  # TI "(3.85)" is the centre-to-centre distance of opposite pad rows
    for k in range(8):
        pads.append((1 + k, -c, off[k], 0.55, 0.2))
        pads.append((9 + k, off[k], c, 0.2, 0.55))
        pads.append((17 + k, c, -off[k], 0.55, 0.2))
        pads.append((25 + k, -off[k], -c, 0.2, 0.55))
    for n, x, y, w, h in sorted(pads):
        s += '\t(pad "%d" smd roundrect (at %s %s) (size %s %s) (layers "F.Cu" "F.Mask" "F.Paste") (roundrect_rratio 0.25) (uuid "%s"))\n' % (n, f(x), f(y), f(w), f(h), u())
    s += '\t(pad "33" smd rect (at 0 0) (size 2.8 2.8) (layers "F.Cu" "F.Mask") (uuid "%s"))\n' % u()
    for x in (-0.715, 0.715):
        for y in (-0.715, 0.715):
            s += '\t(pad "" smd roundrect (at %s %s) (size 1.23 1.23) (layers "F.Paste") (roundrect_rratio 0.04) (uuid "%s"))\n' % (f(x), f(y), u())
    s += '\t(embedded_fonts no)\n'
    # body: KiCad's generic 4 x 4 mm 0.4 mm-pitch QFN-32 (same outline as TI RSM; the exposed pad differs slightly)
    s += '\t(model "${KICAD10_3DMODEL_DIR}/Package_DFN_QFN.3dshapes/QFN-32-1EP_4x4mm_P0.4mm_EP2.65x2.65mm.step"\n' \
         '\t\t(offset (xyz 0 0 0)) (scale (xyz 1 1 1)) (rotate (xyz 0 0 0)))\n)\n'
    return name, s


def footprint_perf(n=7, pitch=1.3, d=0.5):
    name = 'Breakaway_Perforation_%dx%smm_Pitch%smm' % (n, f(d), f(pitch))
    s = '(footprint "%s"\n\t(version 20260206)\n\t(generator "eeg_lab_gen")\n\t(generator_version "10.0")\n\t(layer "F.Cu")\n' % name
    s += '\t(descr "Row of %d NPTH holes D%s mm at %s mm pitch for a snap-off tab. Traces may cross between holes.")\n' % (n, f(d), f(pitch))
    s += '\t(tags "mouse bite perforation breakaway")\n'
    s += fp_text('Reference', 'REF**', 1.5, 0, 'F.Fab', True, 0.5)
    s += fp_text('Value', name, 1.5, 0, 'F.Fab', True, 0.5)
    s += '\t(attr board_only exclude_from_pos_files exclude_from_bom)\n'
    y0 = -(n - 1) * pitch / 2
    for k in range(n):
        y = y0 + k * pitch
        s += '\t(pad "" np_thru_hole circle (at 0 %s) (size %s %s) (drill %s) (layers "*.Cu" "*.Mask") (uuid "%s"))\n' % (f(y), f(d), f(d), f(d), u())
    s += line(0, y0 - 0.6, 0, -y0 + 0.6, 'Dwgs.User', 0.1)
    s += '\t(fp_text user "SNAP" (at 0.8 0 90) (layer "Dwgs.User") (uuid "%s") (effects (font (size 0.5 0.5) (thickness 0.08))))\n' % u()
    s += '\t(embedded_fonts no)\n)\n'
    return name, s


def footprint_tp(d=0.8):
    name = 'TestPoint_Pad_D%smm_Compact' % f(d)
    s = '(footprint "%s"\n\t(version 20260206)\n\t(generator "eeg_lab_gen")\n\t(generator_version "10.0")\n\t(layer "F.Cu")\n' % name
    s += '\t(descr "Round SMD test pad D%s mm for pogo probes, tight courtyard for dense boards")\n' % f(d)
    s += '\t(tags "test point pad")\n'
    s += fp_text('Reference', 'REF**', 0, -0.9, 'F.Fab', size=0.4)
    s += fp_text('Value', name, 0, 0.9, 'F.Fab', True, 0.4)
    s += '\t(attr smd exclude_from_bom)\n'
    r = d / 2 + 0.1
    s += '\t(fp_circle (center 0 0) (end %s 0) (stroke (width 0.05) (type solid)) (fill no) (layer "F.CrtYd") (uuid "%s"))\n' % (f(r), u())
    s += '\t(pad "1" smd circle (at 0 0) (size %s %s) (layers "F.Cu" "F.Mask") (uuid "%s"))\n' % (f(d), f(d), u())
    s += '\t(embedded_fonts no)\n)\n'
    return name, s


def footprint_wirepads(n, pitch=1.27, pad=0.95, drill=0.5):
    """Plated holes for soldering fine electrode/cell leads (e.g. 0.1 mm2 or 30 AWG), tight courtyard."""
    name = 'WirePads_1x%02d_P%smm_D%s_Drill%s' % (n, f(pitch), f(pad), f(drill))
    s = '(footprint "%s"\n\t(version 20260206)\n\t(generator "eeg_lab_gen")\n\t(generator_version "10.0")\n\t(layer "F.Cu")\n' % name
    s += '\t(descr "%d plated holes D%s mm drill %s mm at %s mm pitch for soldered leads; pin 1 square")\n' % (n, f(pad), f(drill), f(pitch))
    s += '\t(tags "wire solder pad lead")\n'
    s += fp_text('Reference', 'REF**', -1.0, 0, 'F.Fab', size=0.4)
    s += fp_text('Value', name, 0, (n - 1) * pitch + 1.0, 'F.Fab', True, 0.4)
    s += '\t(attr through_hole)\n'
    h = pad / 2 + 0.15
    s += rect(-h, -h, h, (n - 1) * pitch + h, 'F.CrtYd', 0.05)
    s += rect(-h, -h, h, (n - 1) * pitch + h, 'B.CrtYd', 0.05)
    for k in range(n):
        shape = 'roundrect' if k == 0 else 'circle'
        extra = ' (roundrect_rratio 0.15)' if k == 0 else ''
        s += '\t(pad "%d" thru_hole %s (at 0 %s) (size %s %s) (drill %s) (layers "*.Cu" "*.Mask")%s (uuid "%s"))\n' % (
            k + 1, shape, f(k * pitch), f(pad), f(pad), f(drill), extra, u())
    s += '\t(embedded_fonts no)\n)\n'
    return name, s


def footprint_fingers(n=13, pitch=0.3, w=0.17, length=1.6):
    """Exposed contact fingers at a flex end for a 0.3 mm ZIF/back-flip connector. Origin at the flex end, fingers
    extend toward +y. Check finger and FPC-width dimensions against the connector maker's recommended FPC drawing."""
    name = 'FPC_Fingers_1x%02d_P%smm' % (n, f(pitch))
    s = '(footprint "%s"\n\t(version 20260206)\n\t(generator "eeg_lab_gen")\n\t(generator_version "10.0")\n\t(layer "F.Cu")\n' % name
    s += '\t(descr "%d exposed FPC contact fingers, %s mm pitch, %s x %s mm, for Hirose FH26-%dS-0.3SHW; verify against the FH26 recommended FPC dimensions")\n' % (
        n, f(pitch), f(w), f(length), n)
    s += '\t(tags "FPC fingers contact flex")\n'
    s += fp_text('Reference', 'REF**', 0, length + 0.8, 'F.Fab', size=0.4)
    s += fp_text('Value', name, 0, length + 1.4, 'F.Fab', True, 0.4)
    s += '\t(attr smd exclude_from_bom)\n'
    half = (n - 1) * pitch / 2
    inset = 0.3  # copper stops short of the cut edge
    s += rect(-half - 0.3, -0.05, half + 0.3, inset + length + 0.2, 'F.CrtYd', 0.05)
    for k in range(n):
        x = -half + k * pitch
        s += '\t(pad "%d" smd rect (at %s %s) (size %s %s) (layers "F.Cu" "F.Mask") (uuid "%s"))\n' % (
            k + 1, f(x), f(inset + length / 2), f(w), f(length), u())
    s += '\t(fp_text user "STIFFENER: PI to 0.20 mm total at the contacts (check FH26 FPC thickness spec)" (at 0 %s 0) (layer "Dwgs.User") (uuid "%s") (effects (font (size 0.3 0.3) (thickness 0.05))))\n' % (
        f(length + 2.2), u())
    s += '\t(embedded_fonts no)\n)\n'
    return name, s


def write_footprints():
    d = os.path.join(LIB, 'eeg_lab.pretty')
    os.makedirs(d, exist_ok=True)
    for name, s in (footprint_rsm(), footprint_perf(), footprint_tp(), footprint_wirepads(2), footprint_wirepads(3),
                    footprint_fingers()):
        open(os.path.join(d, name + '.kicad_mod'), 'w', encoding='utf-8').write(s)


if __name__ == '__main__':
    os.makedirs(LIB, exist_ok=True)
    write_symbols()
    write_footprints()
    print('library written to', os.path.abspath(LIB))
