"""Lab batch (Proto-B works-like) electronics: parts, values, footprints and pin-to-net connections.

Two boards sized for the product temple bays (bay ~10.0 mm tall x 38.9 mm long x 4.4 mm deep):
  main  - right temple: nRF52832 QFN48, 2x ADS1292R, BMI270, AFE LDO, electrode inputs, SWD tab
  power - left temple:  nPM1300 PMIC, charge input, CH3 buffer + guard, button, RGB status, USB-C tab
plus a 13-way 0.3 mm flex jumper between them (see jumper section at the end).

Net names are shared between boards where they cross the jumper (J1 <-> J711), so the two
netlists can be read together. Refdes ranges: main 1xx-6xx, power 7xx-8xx.
"""


class Part:
    def __init__(self, ref, lib, value, fp, pins, mpn='', block='', dnp=False, note='', sym_lib_file=None):
        self.ref, self.lib, self.value, self.fp = ref, lib, value, fp
        self.pins = {str(k): v for k, v in pins.items()}
        self.mpn, self.block, self.dnp, self.note = mpn, block, dnp, note


def two(ref, lib, value, fp, n1, n2, **kw):
    return Part(ref, lib, value, fp, {1: n1, 2: n2}, **kw)


R0402, C0402, C0603, L0402, L0603 = ('Resistor_SMD:R_0402_1005Metric', 'Capacitor_SMD:C_0402_1005Metric',
                                     'Capacitor_SMD:C_0603_1608Metric', 'Inductor_SMD:L_0402_1005Metric',
                                     'Inductor_SMD:L_0603_1608Metric')


def R(ref, v, a, b, fp=R0402, **kw):
    return two(ref, 'Device:R', v, fp, a, b, **kw)


def C(ref, v, a, b, fp=C0402, **kw):
    return two(ref, 'Device:C', v, fp, a, b, **kw)


def L(ref, v, a, b, fp=L0402, **kw):
    return two(ref, 'Device:L', v, fp, a, b, **kw)


def TVS(ref, net, **kw):
    return Part(ref, 'Power_Protection:TPD1E05U06DPY', 'TPD1E05U06DPY', 'Package_SON:Texas_DPY0002A_0.6x1mm_P0.65mm',
                {1: net, 2: 'GND'}, mpn='TPD1E05U06DPYR', **kw)


def TP(ref, net, block, fp='eeg_lab:TestPoint_Pad_D0.8mm_Compact'):
    return Part(ref, 'Connector:TestPoint', net, fp, {1: net}, block=block)


def FLAG(ref, net, block):
    return Part(ref, 'power:PWR_FLAG', 'PWR_FLAG', '', {1: net}, block=block)


# 13-way jumper pinout (J711 pin order). Whether finger n meets connector pin n or 14-n at the far end depends on
# how the flex folds through the hinges; J1's reversed order (jumper_conn) assumes one answer. The pinout is chosen
# to fail safe if the real path gives the other:
#   - GND (1/13, 7) and VBAT (2/12) sit on mirror pairs, so the supplies line up either way;
#   - CHG_DET (3) sits opposite VDD_1V8 (11): a wrong fold puts 1.8 V on the main board's CHG_DET, so Q601 holds the
#     AFE supply off, and leaves the main board's 1.8 V rail unpowered, which is obvious at bring-up;
#   - PMIC_INT (5) sits opposite the unused conductor (9); SCL/SDA (4/10) and BIAS/CH3 (6/8) swap harmlessly.
# Changed 2026-12-16 (was VDD_1V8 on 3 and 11 and CHG_DET on 9, where a wrong fold swapped CHG_DET and PMIC_INT and
# defeated the charge interlock). PMIC_INT and the remaining VDD_1V8 pin keep their old positions.
JUMPER = {1: 'GND', 2: 'VBAT', 3: 'CHG_DET', 4: 'I2C_SCL', 5: 'PMIC_INT', 6: 'EEG_BIAS', 7: 'GND',
          8: 'EEG_CH3', 9: None, 10: 'I2C_SDA', 11: 'VDD_1V8', 12: 'VBAT', 13: 'GND'}
JUMPER_FLEX = {k: (v or 'FLEX_SPARE') for k, v in JUMPER.items()}   # on the flex itself the unused conductor is a net
FH26 = 'Connector_FFC-FPC:Hirose_FH26-13S-0.3SHW_2Rows-13Pins-1MP_P0.60mm_Horizontal'


def jumper_conn(ref, block, reverse=False):
    # reverse: the main board sits in the right temple rotated 180 deg in its plane (a board seen from its outer
    # face with the flex end forward is a left-temple board), so its connector meets the flex in reverse pin order.
    pins = {k: JUMPER[14 - k] for k in JUMPER} if reverse else dict(JUMPER)
    pins['MP'] = 'GND'
    return Part(ref, 'Connector_Generic_MountingPin:Conn_01x13_MountingPin', 'FH26-13S-0.3SHW', FH26, pins,
                mpn='Hirose FH26W-13S-0.3SHW(60)', block=block,
                note='0.3 mm FPC, front-flip lock, bottom contact (flex copper faces the board). Pinout mirror-symmetric (pin n = pin 14-n for supplies).')


# ---------------------------------------------------------------- main board (right temple)
MCU_PINS = {
    1: 'DEC1', 2: 'XL1', 3: 'XL2', 4: None, 5: 'AFE_RESET', 6: None, 7: 'IMU_INT1', 8: 'I2C_SCL', 9: 'I2C_SDA',
    10: 'DBG_GPIO', 11: None, 12: None, 13: 'VDD_NRF',
    14: None, 15: 'AFE_CS2', 16: 'AFE_CS1', 17: 'AFE_SCK', 18: 'AFE_MOSI', 19: 'AFE_MISO', 20: 'AFE_DRDY',
    21: None, 22: None, 23: 'AFE_PWR_EN', 24: 'NRESET', 25: 'SWDCLK', 26: 'SWDIO',
    27: None, 28: None, 29: None, 30: 'ANT_PIN', 31: 'GND', 32: 'DEC2', 33: 'DEC3', 34: 'XC1', 35: 'XC2', 36: 'VDD_NRF',
    37: 'CHG_DET', 38: 'PMIC_INT', 39: None, 40: None, 41: None, 42: None, 43: None, 44: None, 45: 'GND', 46: 'DEC4', 47: None,
    48: 'VDD_NRF', 49: 'GND'}


def afe_pins(p, inp1, inp2, cs, drdy, clksel, rldout, rldinv):
    # START (16) is tied low on both AFEs: conversions start with the SPI START command (U2 then U3, both on U2's
    # clock), which frees the START line and the second DRDY line on the MCU.
    return {1: p + 'PGA1N', 2: p + 'PGA1P', 3: 'AIN_REF', 4: inp1, 5: 'AIN_REF', 6: inp2, 7: p + 'PGA2N', 8: p + 'PGA2P',
            9: p + 'VREFP', 10: 'GND', 11: p + 'VCAP1', 12: 'AVDD', 13: 'GND', 14: clksel, 15: 'AFE_RESET', 16: 'GND',
            17: 'AFE_CLK', 18: cs, 19: 'AFE_MOSI', 20: 'AFE_SCK', 21: 'AFE_MISO', 22: drdy, 23: 'VDD_1V8', 24: 'GND',
            25: None, 26: None, 27: p + 'VCAP2', 28: rldinv, 29: 'AVDD', 30: rldout, 31: 'AVDD', 32: 'AVDD', 33: 'GND'}


def afe_caps(n0, p, block):
    return [C('C%d' % (n0 + 1), '1uF', 'AVDD', 'GND', block=block), C('C%d' % (n0 + 2), '100nF', 'AVDD', 'GND', block=block),
            C('C%d' % (n0 + 3), '1uF', 'VDD_1V8', 'GND', block=block), C('C%d' % (n0 + 4), '100nF', 'VDD_1V8', 'GND', block=block),
            C('C%d' % (n0 + 5), '10uF', p + 'VREFP', 'GND', block=block, mpn='0402 X5R 6.3 V'), C('C%d' % (n0 + 6), '100nF', p + 'VREFP', 'GND', block=block),
            C('C%d' % (n0 + 7), '1uF', p + 'VCAP1', 'GND', block=block, note='X7R per TI; try C0G/tantalum if motion artefacts show piezo noise'),
            C('C%d' % (n0 + 8), '1uF', p + 'VCAP2', 'GND', block=block),
            C('C%d' % (n0 + 9), '4.7nF', p + 'PGA1P', p + 'PGA1N', block=block, mpn='C0G'),
            C('C%d' % (n0 + 10), '4.7nF', p + 'PGA2P', p + 'PGA2N', block=block, mpn='C0G')]


MAIN = [
    # MCU and radio (Nordic QFAA QFN48 DC/DC reference values)
    Part('U1', 'MCU_Nordic:nRF52832-QFxx', 'nRF52832-QFAA', 'Package_DFN_QFN:QFN-48-1EP_6x6mm_P0.4mm_EP4.6x4.6mm', MCU_PINS,
         mpn='nRF52832-QFAA-R', block='MCU and radio'),
    C('C101', '100nF', 'DEC1', 'GND', block='MCU and radio'),
    C('C102', '100nF', 'VDD_NRF', 'GND', block='MCU and radio', note='VDD pin 13'),
    C('C103', '100nF', 'VDD_NRF', 'GND', block='MCU and radio', note='VDD pin 48'),
    C('C104', '4.7uF', 'VDD_NRF', 'GND', block='MCU and radio', mpn='0402 X5R 6.3 V'),
    C('C105', '100pF', 'DEC3', 'GND', block='MCU and radio', mpn='C0G', note='Nordic ref C7; verify pin against Nordic reference layout'),
    C('C106', 'DNP', 'DEC2', 'GND', block='MCU and radio', dnp=True, note='Nordic ref C6 N.C.'),
    C('C107', '1uF', 'DEC4', 'GND', block='MCU and radio', note='Lab batch runs the internal LDO (REG1 LDO mode, DCC not connected); the product adds the DC/DC inductors'),
    Part('X101', 'Device:Crystal_GND24', '32MHz', 'Crystal:Crystal_SMD_2016-4Pin_2.0x1.6mm', {1: 'XC1', 2: 'GND', 3: 'XC2', 4: 'GND'},
         mpn='2016 4-pad, 32 MHz, CL 8 pF, +-40 ppm total, ESR <= 60 ohm (e.g. Kyocera CX2016DB series)', block='MCU and radio'),
    C('C108', '12pF', 'XC1', 'GND', block='MCU and radio', mpn='C0G'),
    C('C109', '12pF', 'XC2', 'GND', block='MCU and radio', mpn='C0G'),
    Part('X102', 'Device:Crystal', '32.768kHz', 'Crystal:Crystal_SMD_3215-2Pin_3.2x1.5mm', {1: 'XL1', 2: 'XL2'},
         mpn='3215, CL 9 pF, +-50 ppm (e.g. Abracon ABS07-32.768KHZ-9-T)', block='MCU and radio'),
    C('C110', '12pF', 'XL1', 'GND', block='MCU and radio', mpn='C0G'),
    C('C111', '12pF', 'XL2', 'GND', block='MCU and radio', mpn='C0G'),
    L('L103', '3.9nH', 'ANT_PIN', 'RF_50', block='MCU and radio', note='Nordic ref L1'),
    C('C112', '0.8pF', 'RF_50', 'GND', block='MCU and radio', mpn='C0G', note='Nordic ref C3'),
    C('C113', 'DNP', 'RF_50', 'GND', block='MCU and radio', dnp=True, note='Antenna pi match, shunt 1: tune on head phantom'),
    R('R101', '0R', 'RF_50', 'RF_FEED', block='MCU and radio', note='Antenna pi match, series: 0R or L after tuning'),
    C('C114', 'DNP', 'RF_FEED', 'GND', block='MCU and radio', dnp=True, note='Antenna pi match, shunt 2'),
    Part('AE101', 'Device:Antenna_Chip', '2450AT18A100E', 'RF_Antenna:Johanson_2450AT18x100', {1: 'RF_FEED', 2: None},
         mpn='Johanson 2450AT18A100E', block='MCU and radio', note='Pad 2 is NC (mechanical). Keep-out drawn on all layers.'),
    # AFE A: CH1, CH2, master clock, RLD
    Part('U2', 'eeg_lab:ADS1292R', 'ADS1292R', 'eeg_lab:TI_RSM0032B_VQFN-32-1EP_4x4mm_P0.4mm_EP2.8x2.8mm',
         afe_pins('U2_', 'AIN_CH1', 'AIN_CH2', 'AFE_CS1', 'AFE_DRDY', 'VDD_1V8', 'RLD_OUT', 'RLD_INV'),
         mpn='ADS1292RIRSMT', block='AFE A (CH1 CH2, clock + RLD master)', note='CLKSEL=1: internal osc, CLK_EN=1 drives AFE_CLK; START tied low (SPI START command)'),
] + afe_caps(200, 'U2_', 'AFE A (CH1 CH2, clock + RLD master)') + [
    R('R201', '1M', 'RLD_OUT', 'RLD_INV', block='AFE A (CH1 CH2, clock + RLD master)', note='RLD feedback (TI typical)'),
    C('C211', '1.5nF', 'RLD_OUT', 'RLD_INV', block='AFE A (CH1 CH2, clock + RLD master)', mpn='C0G'),
    R('R202', '100k', 'RLD_OUT', 'EEG_BIAS', block='AFE A (CH1 CH2, clock + RLD master)', note='Limits BIAS electrode current to < 30 uA under a fault'),
    # AFE B: CH3, CH4, slave clock, RLD amp powered down
    Part('U3', 'eeg_lab:ADS1292R', 'ADS1292R', 'eeg_lab:TI_RSM0032B_VQFN-32-1EP_4x4mm_P0.4mm_EP2.8x2.8mm',
         afe_pins('U3_', 'AIN_CH3', 'AIN_CH4', 'AFE_CS2', 'AFE_DRDY2', 'GND', None, 'AVDD'),
         mpn='ADS1292RIRSMT', block='AFE B (CH3 CH4, clock + RLD slave)', note='CLKSEL=0: external clock from U2; START tied low (SPI START command); DRDY to TP12 only (read after U2 DRDY); PDB_RLD=0, RLDINV to AVDD (unused, per datasheet; RLD from CH1/CH2 common mode)'),
] + afe_caps(300, 'U3_', 'AFE B (CH3 CH4, clock + RLD slave)') + [
    # Electrode inputs: TVS at the pad, 10 k series, 4.7 nF C0G to ground
    TVS('D401', 'E_CH1', block='Electrode inputs'), R('R401', '10k', 'E_CH1', 'AIN_CH1', block='Electrode inputs'),
    C('C401', '100pF', 'AIN_CH1', 'GND', block='Electrode inputs', mpn='C0G 5%', note='RFI filter only: kept small because dry-electrode source impedance is 0.1 to several MOhm'),
    TVS('D402', 'E_CH2', block='Electrode inputs'), R('R402', '10k', 'E_CH2', 'AIN_CH2', block='Electrode inputs'),
    C('C402', '100pF', 'AIN_CH2', 'GND', block='Electrode inputs', mpn='C0G 5%', note='RFI filter only: kept small because dry-electrode source impedance is 0.1 to several MOhm'),
    R('R403', '10k', 'EEG_CH3', 'AIN_CH3', block='Electrode inputs', note='CH3 arrives buffered from the power board'),
    C('C403', '100pF', 'AIN_CH3', 'GND', block='Electrode inputs', mpn='C0G 5%', note='RFI filter only: kept small because dry-electrode source impedance is 0.1 to several MOhm'),
    TVS('D404', 'E_CH4', block='Electrode inputs'), R('R404', '10k', 'E_CH4', 'AIN_CH4', block='Electrode inputs'),
    C('C404', '100pF', 'AIN_CH4', 'GND', block='Electrode inputs', mpn='C0G 5%', note='RFI filter only: kept small because dry-electrode source impedance is 0.1 to several MOhm'),
    TVS('D405', 'E_REF', block='Electrode inputs'), R('R405', '10k', 'E_REF', 'AIN_REF', block='Electrode inputs'),
    C('C405', '100pF', 'AIN_REF', 'GND', block='Electrode inputs', mpn='C0G 5%', note='RFI filter only: kept small because dry-electrode source impedance is 0.1 to several MOhm'),
    Part('J2', 'Connector_Generic:Conn_01x03', 'Front electrodes', 'eeg_lab:WirePads_1x03_P1.27mm_D0.95_Drill0.5',
         {1: 'E_CH1', 2: 'E_CH2', 3: 'GND'}, block='Electrode inputs', note='Solder pads for nose-pad leads (CH1 L, CH2 R) + shield'),
    Part('J3', 'Connector_Generic:Conn_01x03', 'Rear electrodes', 'eeg_lab:WirePads_1x03_P1.27mm_D0.95_Drill0.5',
         {1: 'E_CH4', 2: 'E_REF', 3: 'GND'}, block='Electrode inputs', note='Solder pads: temple R dome (CH4), mastoid R (REF), shield'),
    # IMU
    Part('U4', 'Sensor_Motion:BMI160', 'BMI270', 'Package_LGA:Bosch_LGA-14_3x2.5mm_P0.5mm',
         {1: 'GND', 2: None, 3: None, 4: 'IMU_INT1', 5: 'VDD_1V8', 6: 'GND', 7: 'GND', 8: 'VDD_1V8', 9: None, 10: None, 11: None,
          12: 'VDD_1V8', 13: 'I2C_SCL', 14: 'I2C_SDA'}, mpn='BMI270', block='IMU',
         note='BMI160 symbol: same LGA-14 pin map as BMI270 (DS000-08 Table 22). I2C 0x68 (SDO=GND), CSB=VDDIO'),
    C('C501', '100nF', 'VDD_1V8', 'GND', block='IMU', note='VDD pin 8'),
    C('C502', '100nF', 'VDD_1V8', 'GND', block='IMU', note='VDDIO pin 5'),
    # Analog supply + charge interlock, measurement jumpers
    Part('U5', 'Regulator_Linear:TPS7A20xxxDQN', 'TPS7A2030PDQNR', 'Package_SON:Texas_X2SON-4_1x1mm_P0.65mm',
         {1: 'AVDD_LDO', 2: 'GND', 3: 'LDO_EN', 4: 'VBAT', 5: 'GND'}, mpn='TPS7A2030PDQNR', block='AFE supply and interlock',
         note='3.0 V, 7 uVrms, EN > 0.9 V on, internal 500k EN pull-down'),
    C('C601', '1uF', 'VBAT', 'GND', block='AFE supply and interlock'),
    C('C602', '1uF', 'AVDD_LDO', 'GND', block='AFE supply and interlock'),
    R('R601', '10k', 'AFE_PWR_EN', 'LDO_EN', block='AFE supply and interlock'),
    Part('Q601', 'Transistor_FET:DMG1012T', 'DMG1012T', 'Package_TO_SOT_SMD:SOT-523', {1: 'CHG_DET', 2: 'GND', 3: 'LDO_EN'},
         mpn='DMG1012T-7', block='AFE supply and interlock', note='Hardware interlock: charger present -> AFE supply off'),
    R('R602', '1M', 'CHG_DET', 'GND', block='AFE supply and interlock', note='Keeps the interlock defined with the jumper unplugged'),
    R('R606', '0R', 'AVDD_LDO', 'AVDD', block='AFE supply and interlock', note='Current link: remove and bridge with an ammeter to measure AFE analog current'),
    R('R607', '0R', 'VDD_1V8', 'VDD_NRF', block='AFE supply and interlock', note='Current link: remove and bridge with an ammeter to measure nRF52832 current'),
    R('R603', '2.2k', 'I2C_SCL', 'VDD_1V8', block='AFE supply and interlock'),
    R('R604', '2.2k', 'I2C_SDA', 'VDD_1V8', block='AFE supply and interlock'),
    C('C603', '10uF', 'VDD_1V8', 'GND', fp=C0603, block='AFE supply and interlock'),
    C('C604', '10uF', 'VBAT', 'GND', fp=C0603, block='AFE supply and interlock'),
    # Connectors and test access
    jumper_conn('J1', 'Connectors and test', reverse=True),
    Part('J4', 'Connector_Generic:Conn_01x02', 'Cell BT1', 'eeg_lab:WirePads_1x02_P1.27mm_D0.95_Drill0.5',
         {1: 'VBAT', 2: 'GND'}, block='Connectors and test', note='Right-temple cell (with its own PCM)'),
    Part('J5', 'Connector:Conn_ARM_SWD_TagConnect_TC2030-NL', 'TC2030-NL', 'Connector:Tag-Connect_TC2030-IDC-NL_2x03_P1.27mm_Vertical',
         {1: 'VDD_1V8', 2: 'SWDIO', 3: 'NRESET', 4: 'SWDCLK', 5: 'GND', 6: None}, block='Connectors and test', note='On the snap-off tab'),
    TP('TP1', 'AFE_SCK', 'Connectors and test'), TP('TP2', 'AFE_MOSI', 'Connectors and test'), TP('TP3', 'AFE_MISO', 'Connectors and test'),
    TP('TP4', 'AFE_CS1', 'Connectors and test'), TP('TP5', 'AFE_CS2', 'Connectors and test'), TP('TP6', 'AFE_DRDY', 'Connectors and test'),
    TP('TP7', 'DBG_GPIO', 'Connectors and test'), TP('TP8', 'GND', 'Connectors and test'),
    TP('TP9', 'VBAT', 'Connectors and test'), TP('TP10', 'AVDD', 'Connectors and test'), TP('TP11', 'VDD_1V8', 'Connectors and test'),
    TP('TP12', 'AFE_DRDY2', 'Connectors and test'),
    TP('TP13', 'SWDIO', 'Connectors and test'), TP('TP14', 'SWDCLK', 'Connectors and test'), TP('TP15', 'NRESET', 'Connectors and test'),
    FLAG('#FLG101', 'GND', 'Connectors and test'), FLAG('#FLG102', 'VBAT', 'Connectors and test'),
    FLAG('#FLG103', 'VDD_1V8', 'Connectors and test'), FLAG('#FLG104', 'VDD_NRF', 'Connectors and test'),
    FLAG('#FLG105', 'AVDD', 'Connectors and test'),
]

# Main board: 0201 for the small passives so the two-sided part field between U1, U2, U3 and U4 leaves room for
# through vias. Kept at 0402: bulk/LDO/AVDD caps that would lose too much capacitance to DC bias in 0201, VCAP1
# (TI dielectric note), the RF match (tuning on the bench) and the 0R current links (desoldered for an ammeter).
R0201, C0201 = 'Resistor_SMD:R_0201_0603Metric', 'Capacitor_SMD:C_0201_0603Metric'
KEEP_0402 = {'C104', 'C106', 'C107', 'C112', 'C113', 'C114', 'L103', 'R101', 'R606', 'R607', 'C601', 'C602',
             'C201', 'C205', 'C207', 'C301', 'C305', 'C307'}
for _p in MAIN:
    if _p.ref not in KEEP_0402 and _p.fp in (R0402, C0402):
        _p.fp = R0201 if _p.fp == R0402 else C0201

# ---------------------------------------------------------------- power board (left temple)
PMIC_PINS = {1: 'VDD_1V8', 2: 'GND', 3: 'PM_SW1', 4: 'VSYS', 5: 'PM_SW2', 6: 'GND', 7: 'PMIC_INT', 8: None, 9: None, 10: None,
             11: None, 12: 'VDD_1V8', 13: 'I2C_SDA', 14: 'I2C_SCL', 15: 'SHPHLD', 16: 'VSET2', 17: 'VSET1', 18: 'NTC',
             19: 'VBAT', 20: 'VSYS', 21: 'VBUS', 22: 'VBUSOUT', 23: 'USB_CC1', 24: 'USB_CC2', 25: 'LED_R', 26: 'LED_G',
             27: 'LED_B', 28: 'VSYS', 29: 'VDD_3V0B', 30: 'VSYS', 31: None, 32: 'PM_VOUT2', 33: 'GND'}
PM = 'PMIC'
POWER = [
    Part('U7', 'eeg_lab:nPM1300-QEAA', 'nPM1300-QEAA', 'Package_DFN_QFN:QFN-32-1EP_5x5mm_P0.5mm_EP3.45x3.45mm', PMIC_PINS,
         mpn='nPM1300-QEAA-R7', block=PM, note='I2C 0x6B. BUCK1 1.8 V at start-up (VSET1 47k), BUCK2 off (VSET2 grounded), LDSW1 as 3.0 V LDO for U801'),
    C('C701', '2.2uF', 'VBUS', 'GND', fp=C0603, block=PM, mpn='X7R 16 V'),
    C('C702', '1uF', 'VBUSOUT', 'GND', fp=C0603, block=PM, mpn='X5R 10 V'),
    C('C703', '10uF', 'VBAT', 'GND', fp=C0603, block=PM, mpn='X5R 25 V'),
    C('C704', '10uF', 'VSYS', 'GND', fp=C0603, block=PM, mpn='X5R 25 V', note='VSYS pin 20'),
    C('C705', '10uF', 'VSYS', 'GND', fp=C0603, block=PM, mpn='X5R 25 V', note='PVDD pin 4'),
    C('C706', '10uF', 'VDD_1V8', 'GND', fp=C0603, block=PM, mpn='X5R 25 V', note='BUCK1 output'),
    C('C707', 'DNP', 'PM_VOUT2', 'GND', fp=C0603, block=PM, dnp=True, note='BUCK2 output (unused)'),
    C('C708', '10uF', 'VSYS', 'GND', fp=C0603, block=PM, mpn='X5R 25 V', note='LSIN1/LSIN2 pins 28/30'),
    C('C709', '10uF', 'VDD_3V0B', 'GND', fp=C0603, block=PM, mpn='X5R 25 V', note='LDO1 output'),
    C('C710', '100nF', 'VDD_1V8', 'GND', block=PM, note='VDDIO pin 12'),
    L('L701', '2.2uH', 'PM_SW1', 'VDD_1V8', fp='Inductor_SMD:L_Cenker_CKCS201610', block=PM,
      mpn='2016, Isat > 350 mA, DCR < 400 mOhm (e.g. Murata DFE201610E-2R2M)'),
    L('L702', 'DNP', 'PM_SW2', 'PM_VOUT2', fp='Inductor_SMD:L_Cenker_CKCS201610', block=PM, dnp=True, note='BUCK2 (unused)'),
    R('R701', '47k', 'VSET1', 'GND', block=PM, mpn='1%', note='BUCK1 default 1.8 V'),
    R('R702', '0R', 'VSET2', 'GND', block=PM, note='BUCK2 off at start-up'),
    two('RT701', 'Device:Thermistor_NTC', 'DNP', R0402, 'NTC', 'GND', block=PM, dnp=True,
        note='On-board fallback NTC; normally the cell NTC on J713 pin 2'),
    two('D701', 'Device:LED', 'red', 'LED_SMD:LED_0402_1005Metric', 'LED_R', 'VSYS', block=PM, note='K, A; driven by LED0 sink'),
    two('D702', 'Device:LED', 'green', 'LED_SMD:LED_0402_1005Metric', 'LED_G', 'VSYS', block=PM),
    two('D703', 'Device:LED', 'blue', 'LED_SMD:LED_0402_1005Metric', 'LED_B', 'VSYS', block=PM),
    Part('SW701', 'Switch:SW_Push', 'Side button', 'Button_Switch_SMD:SW_SPST_EVQP7A', {1: 'SHPHLD', 2: 'GND'}, block=PM,
         mpn='Panasonic EVQ-P7A01P', note='Ship-mode exit / long press; side actuated'),
    # charge input from the magnetic contacts, reverse-polarity protected
    Part('J704', 'Connector_Generic:Conn_01x02', 'Charge contacts', 'eeg_lab:WirePads_1x02_P1.27mm_D0.95_Drill0.5',
         {1: 'CHG_IN', 2: 'GND'}, block='Charge input', note='Leads to the magnetic contacts (+, -)'),
    TVS('D704', 'CHG_IN', block='Charge input'),
    Part('Q701', 'Transistor_FET:DMG2301L', 'DMG2301L', 'Package_TO_SOT_SMD:SOT-23', {1: 'Q701_G', 2: 'VBUS', 3: 'CHG_IN'},
         mpn='DMG2301L-7', block='Charge input', note='Reverse-polarity protection on the contacts'),
    R('R703', '100k', 'Q701_G', 'GND', block='Charge input'),
    R('R704', '100k', 'VBUSOUT', 'CHG_DET', block='Charge input', note='With R705 and R602 (1M, main board): CHG_DET = 1.29 to 1.77 V for VBUS 4.0 to 5.5 V, below the 1.8 V GPIO supply'),
    R('R705', '49.9k', 'CHG_DET', 'GND', block='Charge input', mpn='1%'),
    Part('J705', 'Connector:USB_C_Receptacle_PowerOnly_6P', 'USB-C (tab)', 'Connector_USB:USB_C_Receptacle_GCT_USB4125-xx-x_6P_TopMnt_Horizontal',
         {'A5': 'USB_CC1', 'A9': 'VBUS', 'A12': 'GND', 'B5': 'USB_CC2', 'B9': 'VBUS', 'B12': 'GND', 'SH': 'GND'},
         mpn='GCT USB4125-GF-A', block='Charge input', note='On the snap-off tab; CC1/CC2 use the nPM1300 internal Rd'),
    TVS('D705', 'VBUS', block='Charge input'),
    # CH3 active electrode buffer and guard driver
    Part('U801', 'Amplifier_Operational:OPA2333xxDRB', 'OPA2333AIDRBR', 'Package_SON:Texas_S-PVSON-N8',
         {1: 'EEG_CH3', 2: 'EEG_CH3', 3: 'CH3_IN', 5: 'EEG_CH3', 6: 'CH3_GUARD_O', 7: 'CH3_GUARD_O', 4: 'GND', 8: 'VDD_3V0B', 9: 'GND'},
         mpn='OPA2333AIDRBR', block='CH3 buffer', note='A: unity buffer for the left temple electrode; B: drives the lead shield'),
    C('C801', '100nF', 'VDD_3V0B', 'GND', block='CH3 buffer'),
    TVS('D801', 'E_CH3', block='CH3 buffer'), R('R801', '10k', 'E_CH3', 'CH3_IN', block='CH3 buffer'),
    TVS('D802', 'EEG_BIAS', block='CH3 buffer'),
    R('R802', '1k', 'CH3_GUARD_O', 'CH3_GUARD', block='CH3 buffer', note='Isolates the guard amplifier from the shield capacitance (stability)'),
    Part('J712', 'Connector_Generic:Conn_01x03', 'Left electrodes', 'eeg_lab:WirePads_1x03_P1.27mm_D0.95_Drill0.5',
         {1: 'E_CH3', 2: 'CH3_GUARD', 3: 'EEG_BIAS'}, block='CH3 buffer', note='Temple L dome (CH3), driven shield, mastoid L (BIAS)'),
    Part('J713', 'Connector_Generic:Conn_01x03', 'Cell BT2', 'eeg_lab:WirePads_1x03_P1.27mm_D0.95_Drill0.5',
         {1: 'VBAT', 2: 'NTC', 3: 'GND'}, block='Connectors and test', note='Left-temple cell with NTC'),
    jumper_conn('J711', 'Connectors and test'),
    TP('TP701', 'VBAT', 'Connectors and test'), TP('TP702', 'VSYS', 'Connectors and test'), TP('TP703', 'VDD_1V8', 'Connectors and test'),
    TP('TP704', 'VDD_3V0B', 'Connectors and test'), TP('TP705', 'GND', 'Connectors and test'), TP('TP706', 'VBUS', 'Connectors and test'),
    TP('TP707', 'I2C_SDA', 'Connectors and test'), TP('TP708', 'I2C_SCL', 'Connectors and test'), TP('TP709', 'GND', 'Connectors and test'),
    TP('TP710', 'PMIC_INT', 'Connectors and test'),
    FLAG('#FLG701', 'GND', 'Connectors and test'), FLAG('#FLG702', 'VBAT', 'Connectors and test'),
    FLAG('#FLG703', 'VBUS', 'Connectors and test'), FLAG('#FLG704', 'VDD_1V8', 'Connectors and test'),
    FLAG('#FLG705', 'PM_VOUT2', 'Connectors and test'),
]

JUMPER_PARTS = [
    Part('J1', 'Connector_Generic:Conn_01x13', 'Fingers end A', 'eeg_lab:FPC_Fingers_1x13_P0.3mm', dict(JUMPER_FLEX), block='Flex jumper',
         note='Plugs into J711 (power board, left temple): finger k = J711 pin k'),
    Part('J2', 'Connector_Generic:Conn_01x13', 'Fingers end B', 'eeg_lab:FPC_Fingers_1x13_P0.3mm', {k: JUMPER_FLEX[14 - k] for k in JUMPER_FLEX},
         block='Flex jumper', note='Plugs into J1 (main board, right temple, mounted rotated 180 deg). Finger k = J1 pin k = conductor 14-k of end A'),
]

BOARDS = {
    'main': dict(title='EEG glasses lab batch - main board (right temple)', parts=MAIN, rev='A',
                 comment='nRF52832 QFN48 + 2x ADS1292R + BMI270. 38 x 9 mm product body + snap-off SWD tab.'),
    'power': dict(title='EEG glasses lab batch - power board (left temple)', parts=POWER, rev='A',
                  comment='nPM1300 PMIC, charge input, CH3 buffer. 36 x 9 mm product body + snap-off USB-C tab.'),
    'jumper': dict(title='EEG glasses lab batch - front flex jumper', parts=JUMPER_PARTS, rev='A',
                   comment='13 conductors at 0.3 mm pitch, single copper layer polyimide, FH26 fingers both ends.'),
}
