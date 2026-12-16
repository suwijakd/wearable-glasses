"""Placement and critical routing for the lab-batch boards.

Board frame: x along the temple from the hinge end (x = 0) to the rear; y across the temple from the top
edge (y = 0) down. F = outer face (away from the head), B = inner face. Product body is x in [0, L];
x > L is the snap-off tab.

fixed: ref -> (x, y, rot, side)           hand placed (connectors, ICs, RF chain, crystals, tab parts)
auto:  (ref, anchor, side, rots, region)  placed by gen_pcb.Builder.auto at the free spot nearest anchor
       (anchor is (ref, pad) or (x, y)); region 'body' or 'tab'
"""

F, B = 'F', 'B'
H, VERT = (0, 180), (90, 270)
ANY = (0, 90, 180, 270)


def A(ref, anchor, side, rots=ANY, region='body'):
    return (ref, anchor, side, rots, region)


# ============================================================== main board (right temple)
ML, MW, MT = 37.5, 9.0, 13.0

MAIN_FIXED = {
    'J1': (2.1, 4.5, 0, F),          # FH26 flex connector, cable to the hinge
    'J2': (5.0, 5.6, 0, F),           # front electrode pads (THT)
    'AE101': (6.3, 1.25, 0, F),       # chip antenna on the top edge, feed (pad 1) toward the front
    'U1': (13.9, 4.85, 180, F),       # ANT and crystal pins face the front; 0.35 mm below centre so the SPI pins on
                                      # the top edge get room to fan out (the bottom-edge pins are mostly unused)
    # RF chain: ANT -> L103 -> RF_50 (C112 Nordic shunt, C113 pi shunt) -> R101 -> RF_FEED (C114 shunt) -> antenna
    'L103': (9.25, 4.65, 180, F),     # RF chain follows U1 down 0.35 mm: ANT pin -> L103 stays straight
    'C112': (8.25, 5.135, 270, F),
    'C113': (7.4, 5.135, 270, F),
    'R101': (6.6, 4.165, 90, F),
    'C114': (5.4, 3.685, 180, F),
    'X101': (8.4, 7.4, 180, F),       # 32 MHz next to XC1/XC2
    'X102': (19.7, 7.55, 180, F),     # 32.768 kHz next to XL1/XL2 (pad 1 = XL1 on the left)
    # AFEs rotated so the SPI side (pins 17-22) faces the top edge, in line with the nRF52832 SPI pins (14-22)
    'U2': (24.3, 4.5, 90, F),
    'U3': (30.9, 4.5, 90, F),
    'J3': (35.4, 1.0, 0, F),          # rear electrode pads (THT): CH4, REF, shield
    'J4': (35.85, 6.4, 0, F),         # cell BT1 (THT)
    'U4': (19.3, 4.5, 90, B),         # IMU on the inner face between MCU and AFE A
    'U5': (27.0, 1.6, 0, B),          # AFE LDO
    # snap-off tab
    'J5': (44.5, 3.2, 0, F),
    'TP1': (39.6, 7.4, 0, F), 'TP2': (25.5, 1.5, 0, F), 'TP3': (42.4, 7.4, 0, F), 'TP4': (43.8, 7.4, 0, F),
    'TP5': (45.2, 7.4, 0, F), 'TP6': (46.6, 7.4, 0, F), 'TP12': (33.05, 1.35, 0, F), 'TP7': (48.0, 7.4, 0, F), 'TP8': (49.4, 7.4, 0, F),
}

MAIN_AUTO = [
    # nRF52832 decoupling and DC/DC on the inner face under the chip
    A('C101', ('U1', '1'), B), A('C102', ('U1', '13'), B), A('C103', ('U1', '48'), B), A('C104', ('U1', '48'), B),
    A('C105', ('U1', '33'), B), A('C106', ('U1', '32'), B), A('C107', ('U1', '46'), B),
    A('C108', ('X101', '1'), B), A('C109', ('X101', '3'), B),
    A('C110', ('X102', '1'), B), A('C111', ('X102', '2'), B),
    # AFE A caps under U2, AFE B caps under U3
    *[A('C%d' % n, ('U2', p), B) for n, p in ((201, '12'), (202, '12'), (203, '23'), (204, '23'), (205, '9'), (206, '9'),
                                              (207, '11'), (208, '27'), (209, '2'), (210, '8'))],
    *[A('C%d' % n, ('U3', p), B) for n, p in ((301, '12'), (302, '12'), (303, '23'), (304, '23'), (305, '9'), (306, '9'),
                                              (307, '11'), (308, '27'), (309, '2'), (310, '8'))],
    A('R201', ('U2', '30'), F), A('C211', ('U2', '30'), F), A('R202', ('U2', '30'), F),
    # electrode input filters at the AFE pins, TVS at the entry pads
    A('R401', ('U2', '4'), F), A('C401', ('U2', '4'), F), A('R402', ('U2', '6'), F), A('C402', ('U2', '6'), F),
    A('R403', ('U3', '4'), F), A('C403', ('U3', '4'), F), A('R404', ('U3', '6'), F), A('C404', ('U3', '6'), F),
    A('R405', ('U2', '3'), F), A('C405', ('U2', '3'), F),
    A('D401', ('J2', '1'), B), A('D402', ('J2', '2'), B), A('D404', ('J3', '1'), B), A('D405', ('J3', '2'), B),
    # IMU, AFE supply, interlock, pull-ups, bulk
    A('C501', ('U4', '8'), B), A('C502', ('U4', '5'), B),
    A('C601', ('U5', '4'), B), A('C602', ('U5', '1'), B), A('R601', ('U5', '3'), B), A('Q601', ('U5', '3'), B),
    A('R602', ('U5', '3'), B), A('R603', ('U4', '13'), B), A('R604', ('U4', '14'), B),
    A('C603', ('J1', '3'), B), A('C604', ('J4', '1'), B),
    A('R607', ('U1', '13'), B), A('R606', ('U5', '1'), B),
    A('TP9', ('J4', '1'), B), A('TP10', ('U5', '1'), B), A('TP11', ('J1', '11'), B),
    A('TP13', ('U1', '26'), B), A('TP14', ('U1', '25'), B), A('TP15', ('U1', '24'), B),
]

MAIN_KEEPOUTS = [dict(name='ANT keep-out', poly=[(3.9, 0.0), (9.3, 0.0), (9.3, 3.0), (3.9, 3.0)])]

# 6 layers: F parts/signals | In1 solid GND | In2, In3 signals | In4 supply pours (GND elsewhere) | B parts/signals.
# In4 carries the supplies under the parts that use them; F, In1 and B are ground.
MAIN_ZONES = [
    dict(net='VDD_NRF', layer='In4', poly=[(9.4, 0.4), (17.6, 0.4), (17.6, 8.6), (9.4, 8.6)], prio=2),
    dict(net='AVDD', layer='In4', poly=[(20.6, 0.4), (33.4, 0.4), (33.4, 8.6), (20.6, 8.6)], prio=2),
    # (2026-12-16) the In4 VDD_1V8 pour at x 0.4-9.2 was removed: its only via fed J1 pin 11, which now carries
    # CHG_DET (fail-safe jumper pinout); the parts there take 1.8 V by track and In4 falls back to GND.
    dict(net='VDD_1V8', layer='In4', poly=[(17.8, 0.4), (20.4, 0.4), (20.4, 8.6), (17.8, 8.6)], prio=1),
    dict(net='VBAT', layer='In4', poly=[(33.6, 0.4), (37.2, 0.4), (37.2, 8.6), (33.6, 8.6)], prio=1),
]


def main_pre(b):
    """Phase 1 (before passives are auto-placed): hand routes and IC escape vias, which reserve their space."""
    v = b.v = {}
    # RF chain (0.2 mm, F.Cu): ANT -> L103 -> RF_50 -> R101 -> RF_FEED -> antenna feed
    b.track('ANT_PIN', [b.pad('U1', '30'), b.pad('L103', '1')], 'F', 0.2)
    b.track('RF_50', [b.pad('L103', '2'), b.pad('C112', '1'), b.pad('C113', '1'), b.pad('R101', '1')], 'F', 0.2)
    feed = b.pad('AE101', '1')
    b.track('RF_FEED', [b.pad('R101', '2'), b.pad('C114', '1'), (feed[0] + 0.15, 2.0), (feed[0] + 0.15, feed[1] + 0.5)], 'F', 0.2)
    # 32 MHz crystal: XC1 over the top, XC2 under the crystal and up the gap to the pin
    x1, x3 = b.pad('X101', '1'), b.pad('X101', '3')
    p34, p35 = b.pad('U1', '34'), b.pad('U1', '35')
    b.track('XC1', [x1, (9.65, x1[1]), (9.65, p34[1]), p34], 'F', 0.15)
    b.track('XC2', [x3, (x3[0], 8.6), (9.95, 8.6), (9.95, p35[1]), p35], 'F', 0.15)
    # 32.768 kHz crystal (rot 180: pad 1 = XL1 on the left)
    p2, p3 = b.pad('U1', '2'), b.pad('U1', '3')
    k1, k2 = b.pad('X102', '1'), b.pad('X102', '2')
    b.track('XL1', [p2, (p2[0] + 0.65, p2[1]), (k1[0] - 0.25, k1[1] - 0.55)], 'F', 0.15)
    b.track('XL2', [p3, (p3[0] + 0.75, p3[1]), (k2[0] - 0.35, p3[1]), (k2[0], p3[1] + 0.35), (k2[0], k2[1] - 0.6)], 'F', 0.15)
    # crystal load caps go on the inner face, reached through vias in the crystal pads
    for xt, pad in (('X101', '1'), ('X101', '3'), ('X102', '1'), ('X102', '2')):
        (px, py), net, _, _ = b.padinfo(xt, pad)
        v[(xt, pad)] = b.via(net, px, py)
    # nRF52832: supply pins into the In4 VDD_NRF pour; DEC/DCC pins to vias for the inner-face parts
    for pin, (dx, dy), w in (('13', (0, -0.72), 0.2), ('48', (0.35, 0.78), 0.2), ('36', (-0.35, 0.65), 0.2),
                             ('1', (0.45, 0.55), 0.15), ('33', (-0.75, 0), 0.15)):
        (x, y), net, _, _ = b.padinfo('U1', pin)
        b.track(net, [(x, y), (x + dx, y + dy)], 'F', w)
        v[('U1', pin)] = b.via(net, x + dx, y + dy)
    (x, y), _, _, _ = b.padinfo('U1', '46')
    b.track('DEC4', [(x, y), (x, y + 0.5), (x + 0.2, y + 0.75)], 'F', 0.25)
    v[('U1', '46')] = b.via('DEC4', x + 0.2, y + 0.75)
    b.ep_vias('U1', '49', 3, 3, 1.3)
    # AFEs: ground pins straight into the exposed pad; supply, reference and cap pins escape to staggered vias
    for u in ('U2', 'U3'):
        b.ep_vias(u, '33', 2, 2, 1.1)
        cx, cy = b.center(u)
        for pin in ('10', '13', '24'):
            (x, y), net, _, _ = b.padinfo(u, pin)
            if abs(x - cx) > abs(y - cy):
                end = (cx + (1.3 if x > cx else -1.3), y)
            else:
                end = (x, cy + (1.3 if y > cy else -1.3))
            b.track(net, [(x, y), end], 'F', 0.15)
        for pin, g in (('9', 0.32), ('11', 0.32), ('12', 0.8), ('27', 0.32), ('29', 0.8), ('31', 0.32), ('23', 0.32),
                       ('1', 0.32), ('2', 0.8), ('7', 0.32), ('8', 0.8)):
            v[(u, pin)] = b.escape(u, pin, g)
        b.link((u, '32'), (u, '31'))
        # REF pins 3 and 5 sit either side of CH-a (pin 4): join them through vias on the inner face
        v[(u, '3')] = b.escape(u, '3', 0.32)
        v[(u, '5')] = b.escape(u, '5', 0.32)
        # the electrode inputs (pins 4, 6) sit between escape vias: a straight stub past the via row gets them out
        for pin in ('4', '6'):
            v[(u, pin)] = b.stub(u, pin, 0.85)


def main_post(b):
    """Phase 2 (after auto-placement): short links from the reserved vias and IC pads to their passives."""
    v = b.v
    # electrode inputs and RLD first: they matter most for noise
    for u, pin, r, c in (('U2', '4', 'R401', 'C401'), ('U2', '6', 'R402', 'C402'), ('U3', '4', 'R403', 'C403'),
                         ('U3', '6', 'R404', 'C404')):
        b.link(v[(u, pin)], (r, '2'), net='AIN_CH%s' % {'U2': {'4': 1, '6': 2}, 'U3': {'4': 3, '6': 4}}[u][pin])
        b.link((r, '2'), (c, '1'))
    b.link(v[('U2', '3')], ('R405', '2'))
    b.link(('R405', '2'), ('C405', '1'))
    for u in ('U2', 'U3'):
        b.link(v[(u, '3')], v[(u, '5')], net='AIN_REF', side='B')
    b.link(v[('U2', '5')], v[('U3', '3')], net='AIN_REF', side='B')
    b.link(('U2', '30'), ('R201', '1'))
    b.link(('R201', '1'), ('C211', '1'))
    b.link(('U2', '28'), ('R201', '2'))
    b.link(('R201', '2'), ('C211', '2'))
    b.link(('R201', '1'), ('R202', '1'))
    for xt, pad, cap in (('X101', '1', 'C108'), ('X101', '3', 'C109'), ('X102', '1', 'C110'), ('X102', '2', 'C111')):
        b.link(v[(xt, pad)], (cap, '1'))
    b.link(v[('U1', '13')], ('C102', '1'))
    b.link(v[('U1', '48')], ('C103', '1'))
    b.link(v[('U1', '48')], ('C104', '1'))
    b.link(v[('U1', '1')], ('C101', '1'))
    b.link(v[('U1', '33')], ('C105', '1'))
    b.link(v[('U1', '46')], ('C107', '1'), 0.25)
    for u, c0 in (('U2', 200), ('U3', 300)):
        for cap, pin in ((1, '12'), (2, '12'), (3, '23'), (4, '23'), (5, '9'), (6, '9'), (7, '11'), (8, '27')):
            b.link(v[(u, pin)], ('C%d' % (c0 + cap), '1'))
        b.link(v[(u, '2')], ('C%d' % (c0 + 9), '1'))
        b.link(v[(u, '1')], ('C%d' % (c0 + 9), '2'))
        b.link(v[(u, '8')], ('C%d' % (c0 + 10), '1'))
        b.link(v[(u, '7')], ('C%d' % (c0 + 10), '2'))


def power_pre(b):
    v = b.v = {}
    b.ep_vias('U7', '33', 3, 3, 1.0)
    b.ep_vias('U801', '9', 1, 2, 1.0)
    for pin in ('21', '22', '19', '20', '4', '1', '28', '29', '30'):
        v[('U7', pin)] = b.escape('U7', pin, 0.32, 0.25)
    v[('U7', '3')] = b.escape('U7', '3', 0.32, 0.3)
    cx, cy = b.center('U7')
    for pin in ('2', '6'):
        (x, y), net, _, _ = b.padinfo('U7', pin)
        b.track(net, [(x, y), (cx - 1.5, y)], 'F', 0.25)
    v[('U801', '8')] = b.escape('U801', '8', 0.32)
    b.link(('U801', '1'), ('U801', '2'))
    b.link(('U801', '6'), ('U801', '7'))


def power_post(b):
    v = b.v
    for pin, cap in (('21', 'C701'), ('22', 'C702'), ('19', 'C703'), ('20', 'C704'), ('4', 'C705'), ('1', 'C706'),
                     ('28', 'C708'), ('29', 'C709')):
        b.link(v[('U7', pin)], (cap, '1'), 0.25)
    b.link(v[('U7', '3')], ('L701', '1'), 0.3)
    b.link(('L701', '2'), ('C706', '1'), 0.3)
    b.link(('U7', '12'), ('C710', '1'))
    b.link(('U7', '17'), ('R701', '1'))
    b.link(('U7', '16'), ('R702', '1'))
    b.link(v[('U801', '8')], ('C801', '1'))
    b.link(('U801', '3'), ('R801', '2'))

MAIN = dict(L=ML, W=MW, tab=MT, fixed=MAIN_FIXED, auto=MAIN_AUTO, keepouts=MAIN_KEEPOUTS, zones=MAIN_ZONES, pre=main_pre, routes=main_post)

# ============================================================== power board (left temple)
PL, PW, PT = 36.0, 9.0, 13.0

POWER_FIXED = {
    'J711': (2.1, 4.5, 0, F),
    'J704': (4.6, 8.3, 90, F),        # charge-contact leads
    'Q701': (8.6, 6.9, 90, B),
    'SW701': (10.2, 6.85, 0, F),      # side-push button on the lower edge
    'D701': (12.9, 0.9, 0, F), 'D702': (14.9, 0.9, 0, F), 'D703': (16.9, 0.9, 0, F),
    'U7': (21.0, 4.5, 0, F),
    'L701': (16.9, 3.0, 90, B),       # BUCK1 inductor beside the PMIC, next to SW1 (pin 3)
    'L702': (14.6, 7.3, 0, B),            # BUCK2 (DNP): left of U7, next to SW2 (pin 5)
    'C704': (27.0, 3.25, 0, B),       # VSYS bulk for pin 20, clear of the band under U7's pin rows
    'U801': (29.6, 4.5, 0, F),
    'J712': (30.9, 1.0, 90, F),       # CH3 dome, guard, BIAS mastoid (THT)
    'J713': (34.4, 4.3, 0, F),        # cell BT2 with NTC (THT)
    # snap-off tab: USB-C mouth on the lower edge, I2C/INT test pads
    'J705': (43.5, 5.1, 0, F),
    'TP707': (38.0, 1.2, 0, F), 'TP708': (38.0, 2.6, 0, F), 'TP709': (38.0, 4.0, 0, F), 'TP710': (38.0, 5.4, 0, F),
}

POWER_AUTO = [
    A('C701', ('U7', '21'), B), A('C702', ('U7', '22'), B), A('C703', ('U7', '19'), B), A('C704', (25.0, 6.3), B),
    A('C705', ('U7', '4'), B), A('C706', ('U7', '1'), B), A('C707', (17.8, 0.85), B), A('C708', ('U7', '28'), B),
    # Keep the bands just outside U7's top and bottom pin rows free on both sides: the signal pins there (LEDs, I2C,
    # SHPHLD, the 3.0 V LDO) need their fan-out vias. C704 sits right of the package, C707 top-left, C709 top-right,
    # C710 and R702 beside the package (all within about 4 mm of their pins).
    A('C709', (24.6, 0.85), B), A('C710', (18.3, 8.15), F),
    A('R701', ('U7', '17'), F), A('R702', (24.3, 8.15), F), A('RT701', ('J713', '2'), B),
    A('D704', ('J704', '1'), B), A('R703', ('Q701', '1'), F), A('R704', ('U7', '22'), F), A('R705', ('U7', '22'), F),
    A('D705', ('J705', 'A9'), F, region='tab'),
    A('C801', ('U801', '8'), B), A('D801', ('J712', '1'), B), A('R801', ('U801', '3'), F), A('R802', ('U801', '7'), F), A('D802', ('J712', '3'), B),
    A('TP701', ('J713', '1'), B), A('TP702', ('U7', '20'), B), A('TP703', ('J711', '3'), B), A('TP704', ('U801', '8'), B),
    A('TP705', (14.0, 4.5), B), A('TP706', ('Q701', '2'), B),
]

POWER_ZONES = [
    dict(net='VSYS', layer='In4', poly=[(12.0, 0.4), (25.5, 0.4), (25.5, 8.6), (12.0, 8.6)], prio=2),
    dict(net='VDD_1V8', layer='In4', poly=[(0.4, 0.4), (11.8, 0.4), (11.8, 8.6), (0.4, 8.6)], prio=1),
    dict(net='VDD_3V0B', layer='In4', poly=[(25.7, 0.4), (31.8, 0.4), (31.8, 8.6), (25.7, 8.6)], prio=1),
    dict(net='VBAT', layer='In4', poly=[(32.0, 0.4), (35.6, 0.4), (35.6, 8.6), (32.0, 8.6)], prio=1),
]

POWER = dict(L=PL, W=PW, tab=PT, fixed=POWER_FIXED, auto=POWER_AUTO, keepouts=[], zones=POWER_ZONES, pre=power_pre, routes=power_post)

BOARDS = {'main': MAIN, 'power': POWER}
