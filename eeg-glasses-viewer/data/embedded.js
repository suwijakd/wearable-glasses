/* ==========================================================================
   EEG Glasses — embedded system data (electronics, PCB, firmware)
   --------------------------------------------------------------------------
   Platform: bare-metal C on nRF52 with Nordic nrfx drivers and SoftDevice
   (nRF5 SDK 17.1.0), arm-none-eabi-gcc + CMake + J-Link. Netlists follow
   KiCad 8 naming. Part numbers marked "-class" are candidates; pin numbers,
   register bit fields, memory addresses and SoftDevice reservations must be
   checked against the current datasheets, Product Specification and
   SoftDevice Specification before layout or release.
   Items with `afe: [...]` only apply to the listed product AFE options.
   ========================================================================== */
(function (EEG) {
  'use strict';
  const E = (EEG.embedded = {});

  E.platform = {
    sdk: 'nRF5 SDK 17.1.0 (maintenance mode — pin the version)',
    toolchain: [
      { name: 'Arm GNU Toolchain', ver: '13.2.rel1 (arm-none-eabi-gcc)', use: 'Compile and link' },
      { name: 'CMake + Ninja', ver: '≥ 3.20 / ≥ 1.11', use: 'Build system' },
      { name: 'nRF5 SDK', ver: '17.1.0', use: 'nrfx drivers, SoftDevice handler, BLE modules, FatFs, DFU' },
      { name: 'SoftDevice', ver: 'S140 7.2.0 (nRF52840) · S132 7.2.0 (nRF52832)', use: 'BLE stack (binary, flashed separately)' },
      { name: 'nRF Command Line Tools / nRF Util', ver: 'nrfjprog 10.x or nrfutil device', use: 'Flash, erase, reset, readback' },
      { name: 'SEGGER J-Link', ver: 'J-Link software ≥ 7.9x', use: 'SWD probe, RTT logging' },
      { name: 'nrfutil (pkg)', ver: '6.x or nRF Util', use: 'DFU packages and bootloader settings' },
      { name: 'VS Code + Cortex-Debug', ver: 'current', use: 'Debug UI (J-Link GDB server)' },
      { name: 'Power Profiler Kit II', ver: '—', use: 'Current measurement against the power budget' }
    ]
  };

  /* SoftDevice interrupt priority rule on nRF52 (S1xx): 0, 1 and 4 are reserved. */
  E.reservedPrio = [0, 1, 4];

  /* Peripheral instances that share an ID (cannot be used at the same time). */
  E.sharedIds = {
    nrf52840: [['SPIM0', 'TWIM0'], ['SPIM1', 'TWIM1'], ['SPIM2'], ['SPIM3']],
    nrf52832: [['SPIM0', 'TWIM0'], ['SPIM1', 'TWIM1'], ['SPIM2']]
  };

  E.netClasses = [
    { cls: 'EEG_IN', desc: 'High-impedance electrode inputs', width: 0.15, clear: 0.30, rules: 'Guard with AE_SHIELD/BIAS-referenced pour, no digital crossing, length-match pairs ±2 mm, keep < 25 mm on board' },
    { cls: 'BIAS', desc: 'Bias / right-leg drive output', width: 0.15, clear: 0.25, rules: 'Series 10–50 kΩ at the connector; route away from inputs' },
    { cls: 'AE_SUPPLY', desc: 'Active-electrode supply and driven shield', width: 0.20, clear: 0.20, rules: 'Separate return to AGND star; shield conductor tied at AFE end only' },
    { cls: 'AFE_PWR', desc: 'AFE analog supplies', width: 0.30, clear: 0.20, rules: 'Short, wide, decoupled at pins; boost switch node away from inputs' },
    { cls: 'SPI_FAST', desc: 'AFE SPI', width: 0.12, clear: 0.15, rules: 'Over solid GND, 33 Ω series at source, keep under the digital half' },
    { cls: 'SPI', desc: 'Other SPI buses', width: 0.12, clear: 0.15, rules: 'Series 33 Ω on clocks crossing the harness' },
    { cls: 'I2C', desc: 'I²C buses', width: 0.12, clear: 0.15, rules: '4.7 kΩ pull-ups at the MCU end; ≤ 400 kHz over the harness' },
    { cls: 'GPIO', desc: 'Control and interrupt lines', width: 0.12, clear: 0.15, rules: 'DRDY is timing-critical: shortest path, no vias if possible' },
    { cls: 'RF_50R', desc: '2.4 GHz antenna feed', width: 0.30, clear: 0.20, rules: '50 Ω grounded coplanar (width per stackup), via fence, keep-out per antenna datasheet' },
    { cls: 'DCDC', desc: 'Switching-regulator nodes', width: 0.30, clear: 0.20, rules: 'Minimal loop area, inductor close to pin, no signals underneath' },
    { cls: 'POWER', desc: 'Battery and system rails', width: 0.30, clear: 0.20, rules: 'Size for 2× peak current; fuse/PTC on VBUS' },
    { cls: 'DEBUG', desc: 'SWD and reset', width: 0.12, clear: 0.15, rules: 'Test pads on 1.27 mm grid (Tag-Connect footprint)' }
  ];

  /* ---------------- AFE register maps ---------------- */
  E.afeRegs = {
    ads1299: {
      name: 'ADS1299 (-4/-6/-8)',
      vref: 4.5, bits: 24, maxSclkMHz: 20, spiMode: 1, idExpect: { 8: '0x3E', 6: '0x3D', 4: '0x3C' },
      rates: [250, 500, 1000, 2000, 4000, 8000, 16000], rateCode: { 16000: 0, 8000: 1, 4000: 2, 2000: 3, 1000: 4, 500: 5, 250: 6 },
      gains: [1, 2, 4, 6, 8, 12, 24], gainCode: { 1: 0, 2: 1, 4: 2, 6: 3, 8: 4, 12: 5, 24: 6 },
      muxes: [['normal', 0, 'Normal electrode input'], ['shorted', 1, 'Input shorted (noise test)'], ['biasmeas', 2, 'BIAS measurement'], ['mvdd', 3, 'Supply measurement'], ['temp', 4, 'Temperature sensor'], ['test', 5, 'Test signal'], ['biasdrp', 6, 'BIAS_DRP'], ['biasdrn', 7, 'BIAS_DRN']],
      loff: [['off', 'Off'], ['dc6n', 'DC 6 nA'], ['dc24n', 'DC 24 nA'], ['ac7', 'AC 7.8 Hz, 6 nA'], ['ac31', 'AC 31.2 Hz, 6 nA'], ['acdr4', 'AC fDR/4, 6 nA']],
      bwFactor: 0.262,
      commands: [['WAKEUP', '0x02'], ['STANDBY', '0x04'], ['RESET', '0x06'], ['START', '0x08'], ['STOP', '0x0A'], ['RDATAC', '0x10'], ['SDATAC', '0x11'], ['RDATA', '0x12'], ['RREG', '0x20 | addr, n−1'], ['WREG', '0x40 | addr, n−1']],
      timing: 'SPI mode 1 (CPOL 0, CPHA 1). After power-up wait ≥ 2¹⁸ tCLK (≈ 128 ms at 2.048 MHz); after RESET wait 18 tCLK. Send SDATAC before writing registers. Frame = 24-bit status + 24 bits per channel.'
    },
    compact: {
      name: 'Compact 2-ch AFE (ADS1292-class)',
      vref: 2.42, vrefAlt: 4.033, bits: 24, maxSclkMHz: 8, spiMode: 1, idExpect: { 2: '0x73 (ADS1292R) / 0x53 (ADS1292); datasheet SBAS502C Table 17' },
      rates: [125, 250, 500, 1000, 2000, 4000, 8000], rateCode: { 125: 0, 250: 1, 500: 2, 1000: 3, 2000: 4, 4000: 5, 8000: 6 },
      gains: [1, 2, 3, 4, 6, 8, 12], gainCode: { 6: 0, 1: 1, 2: 2, 3: 3, 4: 4, 8: 5, 12: 6 },
      muxes: [['normal', 0, 'Normal electrode input'], ['shorted', 1, 'Input shorted (noise test)'], ['rldmeas', 2, 'RLD measure'], ['mvdd', 3, 'MVDD / 2'], ['temp', 4, 'Temperature sensor'], ['test', 5, 'Test signal']],
      loff: [['off', 'Off'], ['dc6n', 'DC 6 nA'], ['dc22n', 'DC 22 nA'], ['ac', 'AC lead-off']],
      bwFactor: 0.262,
      commands: [['WAKEUP', '0x02'], ['STANDBY', '0x04'], ['RESET', '0x06'], ['START', '0x08'], ['STOP', '0x0A'], ['OFFSETCAL', '0x1A'], ['RDATAC', '0x10'], ['SDATAC', '0x11'], ['RDATA', '0x12'], ['RREG', '0x20 | addr, n−1'], ['WREG', '0x40 | addr, n−1']],
      timing: 'SPI mode 1. Two devices: U2 drives CLK into U3 and both share START, so conversions align; read U2 then U3 on the same DRDY. Frame = 24-bit status + 2 × 24-bit channels. Bit fields follow the ADS1292 family — verify against the datasheet before use.'
    }
  };

  /* ---------------- per-variant embedded definitions ---------------- */
  E.variants = {
    proto: {
      mcu: { name: 'nRF52840 module (MDBT50Q-class)', chip: 'nrf52840', core: 'Cortex-M4F @ 64 MHz', flashKB: 1024, ramKB: 256, sd: 'S140 7.2.0', define: 'NRF52840_XXAA', sdDefine: 'S140', board: 'BOARD_PROTO_A', boardFile: 'board_proto_a.h', part: 'EC-06' },
      afe: 'ads1299', channels: 8,
      boards: [
        { id: 'afe', name: 'AFE board', part: 'EC-01', size: '30 × 14 mm', stack: 'pa4', fab: 'FR4 4-layer, 1.0 mm, ENIG, 0.1/0.1 mm',
          parts: [
            { ref: 'U1', value: 'ADS1299IPAGR', pkg: 'TQFP-64 (10 × 10)', func: '8-ch 24-bit EEG AFE, internal 4.5 V ref, bias drive', part: 'EC-02' },
            { ref: 'U2', value: 'TPS61099-class boost', pkg: 'WCSP / QFN', func: 'VBAT → 5.5 V for the analog rail', part: 'EC-03' },
            { ref: 'U3', value: 'TPS7A20-class LDO', pkg: 'X2SON', func: '5.5 → 5.0 V AVDD, ≈ 7 µVrms noise', part: 'EC-03' },
            { ref: 'L1', value: '2.2 µH shielded', pkg: '2016', func: 'Boost inductor (keep ≥ 10 mm from inputs)' },
            { ref: 'Q1', value: 'N-MOSFET', pkg: 'SOT-723', func: 'VBUS_DET pulls U2.EN low: no recording while charging' },
            { ref: 'R1–R8', value: '10 kΩ 0.1 %', pkg: '0402', func: 'Input series resistors (ESD current limit, RC filter)' },
            { ref: 'C1–C8', value: '4.7 nF C0G', pkg: '0402', func: 'Input RC to AGND (fc ≈ 3.4 kHz)' },
            { ref: 'D1–D9', value: 'Low-cap TVS (< 1 pF)', pkg: '0201', func: 'ESD on electrode lines incl. BIAS' },
            { ref: 'R9', value: '10 kΩ', pkg: '0402', func: 'BIAS output series' },
            { ref: 'C9–C20', value: '10 µF / 1 µF / 0.1 µF', pkg: '0402/0603', func: 'AVDD, DVDD, VCAP and VREF decoupling per datasheet' },
            { ref: 'J1', value: 'microSD push-push', pkg: 'SMD', func: 'Raw-data logging (inner side)', part: 'EC-04' },
            { ref: 'J2', value: 'FPC 16-pin 0.5 mm', pkg: 'SMD', func: 'AFE ↔ MCU board jumper' },
            { ref: 'J3', value: 'Touch-proof 1.5 mm socket', pkg: 'Panel', func: 'CH8 wet validation electrode', part: 'EC-07' },
            { ref: 'J4', value: '12-pin 1.0 mm wire-to-board', pkg: 'SMD', func: 'Electrode harness (CH1–CH7, REF, BIAS, AE supply)' }
          ] },
        { id: 'mcu', name: 'MCU / logger board', part: 'EC-05', size: '17 × 14 mm', stack: 'pa4', fab: 'FR4 4-layer, 1.0 mm, ENIG',
          parts: [
            { ref: 'U5', value: 'nRF52840 module (MDBT50Q-class)', pkg: 'LGA module ≈ 10 × 15.5', func: 'BLE 5 SoC, pre-certified, chip antenna on module', part: 'EC-06' },
            { ref: 'J5', value: 'Tag-Connect TC2030-IDC-NL', pkg: 'Pads', func: 'SWD + RTT' },
            { ref: 'J6', value: 'FPC 16-pin 0.5 mm', pkg: 'SMD', func: 'From AFE board' },
            { ref: 'J7', value: '14-pin 1.0 mm wire-to-board', pkg: 'SMD', func: 'Aux bus to left pod (front harness)' },
            { ref: 'J8', value: '4-pin 1.0 mm', pkg: 'SMD', func: 'Strap cable from rear pod' },
            { ref: 'D10', value: 'Bicolour LED', pkg: '0603', func: 'Status' },
            { ref: 'R10–R11', value: '1 MΩ / 1 MΩ + 100 nF', pkg: '0402', func: 'Battery divider to AIN0' },
            { ref: 'FB1', value: 'Ferrite 600 Ω', pkg: '0402', func: '3V3 → AFE DVDD isolation' }
          ] },
        { id: 'aux', name: 'Aux sensor board', part: 'EC-09', size: '40 × 14 mm', stack: 'pa4', fab: 'FR4 4-layer, 1.0 mm',
          parts: [
            { ref: 'U6', value: 'MAX86141-class', pkg: 'WLP', func: 'PPG AFE (SPI)', part: 'EC-12' },
            { ref: 'U7', value: 'BMI270', pkg: 'LGA-14', func: 'IMU (I²C 0x68)', part: 'EC-11' },
            { ref: 'U8', value: 'AD5940-class', pkg: 'WLCSP', func: 'EDA constant-voltage AFE (SPI)', part: 'EC-10' },
            { ref: 'U10', value: 'Optocoupler', pkg: 'SO-5', func: 'Trigger input isolation (≥ 1.5 kV)', part: 'EC-14' },
            { ref: 'U16', value: '1.8 V LDO', pkg: 'X2SON', func: 'PPG AFE core supply' },
            { ref: 'J9', value: '14-pin 1.0 mm', pkg: 'SMD', func: 'Aux bus from right pod' },
            { ref: 'J10', value: '2.5 mm jack', pkg: 'Panel', func: 'Trigger from stimulus PC', part: 'EC-14' },
            { ref: 'J11', value: 'FPC 8-pin', pkg: 'SMD', func: 'PPG optical module', part: 'EC-13' }
          ] },
        { id: 'temp', name: 'Temperature module', part: 'EC-08', size: '5 × 5 mm', stack: 'pa2', fab: 'FR4 2-layer, 0.6 mm',
          parts: [{ ref: 'U9', value: 'TMP117', pkg: 'WSON-6', func: 'Skin temperature (I²C 0x48)', part: 'EC-08' }] },
        { id: 'pwr', name: 'Power board (rear pod)', part: 'EC-15', size: '30 × 20 mm', stack: 'pa2', fab: 'FR4 2-layer, 1.0 mm',
          parts: [
            { ref: 'U11', value: 'BQ24075-class charger', pkg: 'QFN-16', func: 'Li-Po charge with power path, VBUS detect', part: 'EC-15' },
            { ref: 'U12', value: 'TPS62840-class buck', pkg: 'WCSP', func: '3.3 V digital rail, 60 nA Iq', part: 'EC-15' },
            { ref: 'J13', value: 'USB-C receptacle (power only)', pkg: 'Mid-mount', func: 'Charging; 5.1 kΩ CC pull-downs (R12, R13)', part: 'EC-15' },
            { ref: 'SW1', value: 'Slide switch', pkg: 'SMD', func: 'Hard power off for transport' },
            { ref: 'D11', value: 'LED', pkg: '0603', func: 'Charge status' },
            { ref: 'J14', value: '4-pin 1.0 mm', pkg: 'SMD', func: 'Strap cable' },
            { ref: 'BT1', value: 'Li-Po 603040-class + PCM', pkg: 'Pouch', func: 'Single cell', part: 'PW-01' }
          ] }
      ],
      /* lanes / nodes / edges for the electrical block diagram */
      blocks: {
        lanes: ['Electrodes & harness', 'Right pod · AFE + MCU boards', 'Left pod · comparison sensors', 'Rear pod · power'],
        nodes: [
          { id: 'ae', lane: 0, col: 0, title: 'Active electrodes ×7', sub: 'Fp1 · Fp2 · Fpz · nose L/R · temple L/R', parts: ['EL-01', 'EL-02', 'EL-03', 'EL-05', 'EL-06', 'EL-07', 'EL-09'], cat: 'electrode' },
          { id: 'rb', lane: 0, col: 0, row: 1, title: 'REF / BIAS', sub: 'mastoid R → SRB1 · BIAS_OUT → mastoid L', parts: ['EL-08', 'EL-10'], cat: 'electrode' },
          { id: 'aux8', lane: 0, col: 1, row: 1, title: 'J3 CH8 jack', sub: 'wet validation electrode', parts: ['EC-07'], cat: 'electronics' },
          { id: 'inp', lane: 1, col: 1, title: 'Input network', sub: 'R1–R8 10 kΩ · C1–C8 4.7 nF · TVS', parts: ['EC-01'], cat: 'electronics' },
          { id: 'u1', lane: 1, col: 2, title: 'U1 ADS1299', sub: '8 ch · 24-bit · RDATAC', parts: ['EC-02'], cat: 'electronics' },
          { id: 'avdd', lane: 1, col: 2, row: 1, title: 'U2 + U3 AVDD 5 V', sub: 'boost → LDO · Q1 interlock', parts: ['EC-03'], cat: 'power' },
          { id: 'u5', lane: 1, col: 3, h: 2, title: 'U5 nRF52840', sub: 'SPIM3 · PPI · TIMER1 · S140', parts: ['EC-06'], cat: 'electronics' },
          { id: 'sd', lane: 1, col: 4, row: 1, title: 'J1 microSD', sub: 'SPIM2 · FatFs', parts: ['EC-04'], cat: 'electronics' },
          { id: 'swd', lane: 1, col: 3, row: 2, title: 'J5 SWD + RTT', sub: 'Tag-Connect TC2030', parts: ['EC-05'], cat: 'electronics' },
          { id: 'host', lane: 1, col: 5, title: 'Host (BLE 2M)', sub: 'LSL bridge · logger app', parts: [], cat: 'none' },
          { id: 'eda', lane: 2, col: 2, title: 'U8 EDA AFE', sub: 'SPIM1 · forehead pair', parts: ['EC-10', 'EL-04'], cat: 'electronics' },
          { id: 'ppg', lane: 2, col: 2, row: 1, title: 'U6 PPG AFE', sub: 'SPIM1 · INT → GPIOTE', parts: ['EC-12', 'EC-13'], cat: 'electronics' },
          { id: 'imu', lane: 2, col: 2, row: 2, title: 'U7 IMU + U9 temp', sub: 'TWIM0 · 0x68 / 0x48', parts: ['EC-11', 'EC-08'], cat: 'electronics' },
          { id: 'trig', lane: 2, col: 2, row: 3, title: 'U10 trigger opto', sub: 'TRIG_IN → PPI capture', parts: ['EC-14'], cat: 'electronics' },
          { id: 'bat', lane: 3, col: 0, title: 'BT1 Li-Po', sub: '{cellmAh} mAh + PCM', parts: ['PW-01'], cat: 'power' },
          { id: 'chg', lane: 3, col: 1, title: 'U11 charger', sub: 'USB-C · power path · VBUS_DET', parts: ['EC-15'], cat: 'power' },
          { id: 'buck', lane: 3, col: 2, title: 'U12 3.3 V buck', sub: 'digital + aux rail', parts: ['EC-15'], cat: 'power' }
        ],
        edges: [
          ['ae', 'inp', 'signal', 'CH1–7'], ['rb', 'inp', 'signal', 'REF/BIAS'], ['aux8', 'inp', 'signal', 'CH8'], ['inp', 'u1', 'signal'],
          ['u1', 'u5', 'data', 'SPI·DRDY'], ['u5', 'sd', 'data', 'SPIM2'], ['u5', 'host', 'data', 'BLE'], ['swd', 'u5', 'data', 'SWD'],
          ['eda', 'u5', 'data', 'SPIM1 · TWIM0 · GPIO', 'aux'], ['ppg', 'u5', 'data', '', 'aux'], ['imu', 'u5', 'data', '', 'aux'], ['trig', 'u5', 'data', '', 'aux'],
          ['bat', 'chg', 'power'], ['chg', 'buck', 'power', 'VSYS'], ['buck', 'u5', 'power', '3V3'], ['chg', 'avdd', 'power', 'VBAT'], ['avdd', 'u1', 'power', 'AVDD']
        ]
      },
      pins: [
        { pin: 'P0.15', net: 'AFE_SCLK', fn: 'SPIM3 SCK', per: 'SPIM3', dir: 'out', note: '8 MHz (SPIM3 supports up to 32 MHz; ADS1299 max 20 MHz)' },
        { pin: 'P0.13', net: 'AFE_MOSI', fn: 'SPIM3 MOSI', per: 'SPIM3', dir: 'out', note: 'ADS1299 DIN' },
        { pin: 'P0.14', net: 'AFE_MISO', fn: 'SPIM3 MISO', per: 'SPIM3', dir: 'in', note: 'ADS1299 DOUT' },
        { pin: 'P0.16', net: 'AFE_CS', fn: 'SPIM3 CSN (hardware)', per: 'SPIM3', dir: 'out', note: 'Hardware CSN lets PPI start a frame with no CPU' },
        { pin: 'P0.17', net: 'AFE_DRDY', fn: 'GPIOTE IN0 (falling)', per: 'GPIOTE', dir: 'in', note: 'PPI ch0 → TIMER1 CAPTURE[0], fork → SPIM3 START' },
        { pin: 'P0.20', net: 'AFE_START', fn: 'GPIO', per: 'GPIO', dir: 'out', note: 'Or START command over SPI' },
        { pin: 'P0.21', net: 'AFE_RESET', fn: 'GPIO', per: 'GPIO', dir: 'out', note: 'Active low' },
        { pin: 'P0.22', net: 'AFE_PWDN', fn: 'GPIO', per: 'GPIO', dir: 'out', note: 'Active low' },
        { pin: 'P0.29', net: 'AFE_PWR_EN', fn: 'GPIO', per: 'GPIO', dir: 'out', note: 'Enables U2/U3; hardware-gated by Q1 when VBUS present' },
        { pin: 'P1.13', net: 'SD_SCK', fn: 'SPIM2 SCK', per: 'SPIM2', dir: 'out', note: '8 MHz' },
        { pin: 'P1.12', net: 'SD_MOSI', fn: 'SPIM2 MOSI', per: 'SPIM2', dir: 'out', note: '' },
        { pin: 'P1.11', net: 'SD_MISO', fn: 'SPIM2 MISO', per: 'SPIM2', dir: 'in', note: 'Pull-up' },
        { pin: 'P1.14', net: 'SD_CS', fn: 'GPIO', per: 'GPIO', dir: 'out', note: '' },
        { pin: 'P1.15', net: 'SD_DET', fn: 'GPIO', per: 'GPIO', dir: 'in', note: 'Pull-up, card present = low' },
        { pin: 'P0.26', net: 'AUX_SCK', fn: 'SPIM1 SCK', per: 'SPIM1', dir: 'out', note: '≤ 4 MHz over the front harness' },
        { pin: 'P0.27', net: 'AUX_MOSI', fn: 'SPIM1 MOSI', per: 'SPIM1', dir: 'out', note: '' },
        { pin: 'P0.04', net: 'AUX_MISO', fn: 'SPIM1 MISO', per: 'SPIM1', dir: 'in', note: '' },
        { pin: 'P0.05', net: 'PPG_CS', fn: 'GPIO', per: 'GPIO', dir: 'out', note: '' },
        { pin: 'P0.06', net: 'EDA_CS', fn: 'GPIO', per: 'GPIO', dir: 'out', note: '' },
        { pin: 'P0.07', net: 'PPG_INT', fn: 'GPIOTE IN1', per: 'GPIOTE', dir: 'in', note: 'FIFO watermark' },
        { pin: 'P0.08', net: 'IMU_INT', fn: 'GPIOTE IN2', per: 'GPIOTE', dir: 'in', note: 'Data ready / motion' },
        { pin: 'P0.11', net: 'I2C_SDA', fn: 'TWIM0 SDA', per: 'TWIM0', dir: 'io', note: '400 kHz; IMU 0x68, TMP117 0x48' },
        { pin: 'P0.12', net: 'I2C_SCL', fn: 'TWIM0 SCL', per: 'TWIM0', dir: 'out', note: '' },
        { pin: 'P0.24', net: 'TRIG_IN', fn: 'GPIOTE IN3', per: 'GPIOTE', dir: 'in', note: 'PPI ch1 → TIMER1 CAPTURE[1]' },
        { pin: 'P0.30', net: 'AUX_PWR_EN', fn: 'GPIO', per: 'GPIO', dir: 'out', note: 'Left-pod sensor rail' },
        { pin: 'P0.02', net: 'BAT_SENSE', fn: 'SAADC AIN0', per: 'SAADC', dir: 'analog', note: '÷2 divider, 1 MΩ' },
        { pin: 'P0.03', net: 'VBUS_DET', fn: 'GPIO (sense)', per: 'GPIO', dir: 'in', note: 'High while charging → stop acquisition' },
        { pin: 'P1.10', net: 'LED_STATUS', fn: 'GPIO', per: 'GPIO', dir: 'out', note: '' },
        { pin: 'P0.18', net: 'NRESET', fn: 'nRESET', per: 'SYS', dir: 'in', note: 'Pin reset (UICR PSELRESET)' },
        { pin: 'SWDIO', net: 'SWDIO', fn: 'SWD', per: 'SYS', dir: 'io', note: 'TC2030' },
        { pin: 'SWDCLK', net: 'SWDCLK', fn: 'SWD', per: 'SYS', dir: 'in', note: 'TC2030' }
      ],
      ppi: [
        { ch: 0, eep: 'GPIOTE IN[0] (AFE_DRDY ↓)', tep: 'TIMER1 CAPTURE[0]', fork: 'SPIM3 START', why: 'Timestamp and start the frame read in hardware' },
        { ch: 1, eep: 'GPIOTE IN[3] (TRIG_IN ↑)', tep: 'TIMER1 CAPTURE[1]', fork: '—', why: 'Event marker on the same timebase' },
        { ch: 2, eep: 'RTC2 COMPARE[0]', tep: 'SAADC SAMPLE', fork: '—', why: 'Battery sample every 10 s without waking the CPU' }
      ],
      irqs: [
        { src: 'SoftDevice (RADIO, TIMER0, RTC0…)', prio: '0 / 1 / 4', isr: '—', note: 'Reserved, never use for the app' },
        { src: 'SPIM3 END (AFE frame)', prio: '2', isr: 'SPIM3_IRQHandler', note: 'Copy 27 bytes + capture into ring buffer, set EVT_FRAME; ≤ 10 µs' },
        { src: 'GPIOTE (PPG_INT, IMU_INT, TRIG)', prio: '3', isr: 'GPIOTE_IRQHandler', note: 'Set flags only; reads happen in the loop' },
        { src: 'SPIM1 / TWIM0 (aux)', prio: '6', isr: 'nrfx handlers', note: 'Non-blocking EasyDMA transfers' },
        { src: 'SPIM2 (microSD)', prio: '6', isr: 'nrfx handler', note: '512-byte block writes from the loop' },
        { src: 'RTC2 (1 Hz housekeeping)', prio: '6', isr: 'RTC2_IRQHandler', note: 'Battery, temperature, SD flush' },
        { src: 'SD_EVT (SoftDevice events)', prio: '6', isr: 'nrf_sdh dispatch', note: 'BLE events, flash ops' },
        { src: 'SAADC', prio: '7', isr: 'SAADC_IRQHandler', note: 'Battery conversion result' }
      ],
      gatt: { raw: true, aux: true, features: false, dfu: false },
      memory: { flash: [['MBR + SoftDevice S140', 0x00000, 0x27000, 'sd'], ['Application', 0x27000, 0xF8000, 'app'], ['Secure bootloader (optional)', 0xF8000, 0xFE000, 'bl'], ['MBR params', 0xFE000, 0xFF000, 'cfg'], ['Bootloader settings', 0xFF000, 0x100000, 'cfg']],
        ram: [['SoftDevice RAM (config-dependent)', 0x20000000, 0x20003000, 'sd'], ['Application RAM', 0x20003000, 0x20040000, 'app']], appFlashEstKB: 128, appRamEstKB: 72 },
      builds: [
        { id: 'proto_a-debug', type: 'Debug', defs: ['DEBUG', 'NRF_LOG_ENABLED=1', 'NRF_LOG_BACKEND_RTT_ENABLED=1'], opt: '-Og -g3', what: 'Development: RTT logs, asserts on' },
        { id: 'proto_a-release', type: 'Release', defs: ['NDEBUG', 'NRF_LOG_ENABLED=0'], opt: '-Os -g', what: 'Study firmware: no logs, watchdog on' },
        { id: 'proto_a-selftest', type: 'Debug', defs: ['DEBUG', 'SELFTEST=1', 'NRF_LOG_ENABLED=1'], opt: '-Og -g3', what: 'Bench: test signal, shorted-input noise, lead-off sweep → RTT report' }
      ],
      bringup: [
        { id: 'BU-P-01', text: 'Rails: 3V3 ± 3 %, AVDD 5.00 V ± 2 %, AVDD ripple < 2 mVpp (20 MHz BW)' },
        { id: 'BU-P-02', text: 'SWD connects; MBR + S140 + blinky flashed; RTT log visible' },
        { id: 'BU-P-03', text: 'ADS1299 ID reads 0x3E; register write/readback matches the generated table' },
        { id: 'BU-P-04', text: 'Internal test signal on all 8 channels with the expected amplitude' },
        { id: 'BU-P-05', text: 'Inputs shorted: ≤ 1 µVrms (0.5–45 Hz) for 60 s per channel' },
        { id: 'BU-P-06', text: 'DRDY → PPI → SPIM3: no missed frames in 1 h (sequence counter)' },
        { id: 'BU-P-07', text: 'TRIG_IN vs DRDY capture on TIMER1 within 1 µs (scope); host sync ≤ 1 ms' },
        { id: 'BU-P-08', text: 'microSD sustains ≥ 3× the data rate; 8 h run with no gaps' },
        { id: 'BU-P-09', text: 'BLE 2M PHY, MTU 247, DLE 251 negotiated; throughput margin ≥ 3×' },
        { id: 'BU-P-10', text: 'Lead-off (AC 31.2 Hz) flags an open electrode within 1 s' },
        { id: 'BU-P-11', text: 'Charge interlock: AVDD off within 10 ms of VBUS present' },
        { id: 'BU-P-12', text: 'PPK2 current in stream mode within 15 % of the power budget' },
        { id: 'BU-P-13', text: 'Aux sensors: PPG, EDA, IMU, TMP117 respond with plausible data' }
      ]
    },

    product: {
      mcu: { name: 'nRF52832 (WLCSP, CIAA)', chip: 'nrf52832', core: 'Cortex-M4F @ 64 MHz', flashKB: 512, ramKB: 64, sd: 'S132 7.2.0', define: 'NRF52832_XXAA', sdDefine: 'S132', board: 'BOARD_PRODUCT', boardFile: 'board_product.h', part: 'EC-02' },
      afe: 'param', channels: 4,
      boards: [
        { id: 'main', name: 'Main PCB (rigid-flex)', part: 'EC-01', size: '38 × {pcbW} mm', stack: 'pdrf', fab: '4L rigid 0.6 mm + 2L flex tail, ENIG, laser microvias for WLCSP',
          parts: [
            { ref: 'U1', value: 'nRF52832-CIAA', pkg: 'WLCSP ≈ 3.0 × 3.2 mm', func: 'BLE SoC, S132', part: 'EC-02' },
            { ref: 'Y1', value: '32 MHz ±10 ppm', pkg: '1612', func: 'HFXO (radio)', part: 'EC-05' },
            { ref: 'Y2', value: '32.768 kHz ±20 ppm', pkg: '1610', func: 'LFXO (RTC, BLE sleep clock)', part: 'EC-05' },
            { ref: 'L1, L2', value: '10 µH + 15 nH', pkg: '0603 / 0402', func: 'Internal DC/DC (REG1) — saves ≈ 40 % radio current' },
            { ref: 'ANT1', value: '2.4 GHz ceramic chip antenna', pkg: '3216', func: 'Board-end, outer face', part: 'EC-06' },
            { ref: 'L3, C1, C2', value: 'π-match (tune on head phantom)', pkg: '0201', func: 'Antenna matching' },
            { ref: 'U2', value: 'ADS1292-class (CH1, CH2)', pkg: 'QFN-32 5 × 5', func: 'AFE A, drives CLK and RLD', part: 'EC-03', afe: ['compact'] },
            { ref: 'U3', value: 'ADS1292-class (CH3, CH4)', pkg: 'QFN-32 5 × 5', func: 'AFE B, CLK from U2', part: 'EC-03', afe: ['compact'] },
            { ref: 'U2', value: 'ADS1299-4', pkg: 'TQFP-64', func: '4-ch AFE (does not fit the temple)', part: 'EC-03', afe: ['ads1299'] },
            { ref: 'U2', value: 'Neuro AFE ASIC (target)', pkg: 'WLCSP 3 × 3', func: '4-ch AFE with impedance monitor', part: 'EC-03', afe: ['asic'] },
            { ref: 'U4', value: 'BMI270', pkg: 'LGA-14', func: 'IMU (I²C 0x68), wake-on-motion', part: 'EC-04' },
            { ref: 'R1–R4, D1–D5, C3–C6', value: '10 kΩ · TVS · 4.7 nF', pkg: '0201', func: 'Input protection and RC per channel + REF', part: 'EC-07' },
            { ref: 'TP1–TP5', value: 'Test pads', pkg: 'Ø0.8 mm', func: 'SWDIO, SWDCLK, nRESET, VDD, GND (EOL fixture)' }
          ] },
        { id: 'pwr', name: 'Power board', part: 'EC-08', size: '36 × 7 mm', stack: 'pd2', fab: '2-layer rigid 0.6 mm',
          parts: [
            { ref: 'U5', value: 'nPM1300-class PMIC', pkg: 'QFN / WLCSP', func: 'Charger, 2 bucks, 2 LDO/load switches, LED drivers, ship mode', part: 'EC-09' },
            { ref: 'U6', value: 'OPA2333-class dual op-amp', pkg: 'WCSP', func: 'A: CH3 buffer · B: driven shield', part: 'EC-12' },
            { ref: 'L4, L5', value: '2.2 µH', pkg: '0806', func: 'PMIC buck inductors' },
            { ref: 'SW1', value: 'Side-actuated tact', pkg: 'SMD', func: 'Power / pairing / marker (SHPHLD)', part: 'EC-11' },
            { ref: 'D6', value: 'RGB LED', pkg: '1010', func: 'Driven by PMIC LED0–2', part: 'EC-10' },
            { ref: 'RT1', value: '10 kΩ NTC', pkg: '0201', func: 'Cell temperature (charge qualification)' },
            { ref: 'Q1', value: 'P-MOSFET', pkg: 'WLCSP', func: 'Isolates charge contacts unless a charger is present', part: 'PW-03' },
            { ref: 'CC1, CC2', value: 'Magnetic contacts', pkg: 'Insert', func: 'Charge input', part: 'PW-03' }
          ] },
        { id: 'flex', name: 'Flex interconnect', part: 'IC-01', size: 'front + 2 temple flexes', stack: 'pdflex', fab: 'Polyimide 2L (front), 1L (temples), RA copper',
          parts: [
            { ref: 'IC-01', value: 'Front flex, 15 lines', pkg: '2.6 mm wide', func: 'Rails, I²C, interlock, buffered CH3, BIAS, shield', part: 'IC-01' },
            { ref: 'IC-02', value: 'Temple flex R', pkg: '1.6 mm', func: 'Cell R, CH4 pad, REF lead', part: 'IC-02' },
            { ref: 'IC-03', value: 'Temple flex L', pkg: '1.6 mm', func: 'Cell L, CH3 pad, BIAS lead', part: 'IC-03' },
            { ref: 'BT1, BT2', value: 'Li-Po cells (parallel)', pkg: 'Pouch', func: '{cellmAh} mAh each', part: 'PW-01' }
          ] }
      ],
      blocks: {
        lanes: ['Electrodes & flex', 'Right temple · main PCB', 'Left temple · power board'],
        nodes: [
          { id: 'nose', lane: 0, col: 0, title: 'Nose pads CH1, CH2', sub: 'molded Ag/AgCl, short shielded run', parts: ['EL-01', 'EL-02'], cat: 'electrode' },
          { id: 'tmp', lane: 0, col: 0, row: 1, title: 'Temple R · CH4 + REF', sub: 'spring dome · mastoid pad', parts: ['EL-03', 'EL-04'], cat: 'electrode' },
          { id: 'tl', lane: 0, col: 0, row: 2, title: 'Temple L · CH3 + BIAS', sub: 'spring dome · mastoid pad', parts: ['EL-05', 'EL-06'], cat: 'electrode' },
          { id: 'prot', lane: 1, col: 2, title: 'Input network', sub: '10 kΩ · TVS · RC 4.7 nF', parts: ['EC-07'], cat: 'electronics' },
          { id: 'afe', lane: 1, col: 3, title: '{afeRefs}', sub: '{afeLabel}', parts: ['EC-03'], cat: 'electronics' },
          { id: 'u1', lane: 1, col: 4, title: 'U1 nRF52832', sub: 'SPIM2 · TWIM0 · PPI · S132', parts: ['EC-02'], cat: 'electronics' },
          { id: 'imu', lane: 1, col: 4, row: 1, title: 'U4 BMI270', sub: 'TWIM0 · wake-on-motion', parts: ['EC-04'], cat: 'electronics' },
          { id: 'app', lane: 1, col: 5, title: 'Phone app', sub: 'features 1 Hz · raw on demand', parts: [], cat: 'none' },
          { id: 'ant', lane: 1, col: 5, row: 1, title: 'ANT1 + π-match', sub: '50 Ω CPWG feed', parts: ['EC-06'], cat: 'electronics' },
          { id: 'buf', lane: 2, col: 1, title: 'U6 buffer + shield', sub: 'CH3 buffer · driven shield', parts: ['EC-12'], cat: 'electronics' },
          { id: 'flex', lane: 2, col: 2, title: 'Front flex IC-01', sub: '15 lines · Ag-ink shield', parts: ['IC-01'], cat: 'interconnect' },
          { id: 'cc', lane: 2, col: 1, row: 1, title: 'CC1/CC2 + Q1', sub: 'magnetic contacts, isolated', parts: ['PW-03'], cat: 'power' },
          { id: 'pmic', lane: 2, col: 3, row: 1, title: 'U5 PMIC', sub: 'charger · 1.8 V buck · 3.0 V LDO', parts: ['EC-09'], cat: 'power' },
          { id: 'cells', lane: 2, col: 4, row: 1, title: 'BT1 + BT2', sub: '{packmAh} mAh parallel', parts: ['PW-01', 'PW-02'], cat: 'power' },
          { id: 'ui', lane: 2, col: 3, row: 2, title: 'SW1 · D6 RGB', sub: 'SHPHLD · LED0–2', parts: ['EC-11', 'EC-10'], cat: 'electronics' }
        ],
        edges: [
          ['nose', 'prot', 'signal', 'CH1/2'], ['tmp', 'prot', 'signal', 'CH4/REF'], ['tl', 'buf', 'signal', 'CH3'], ['buf', 'flex', 'signal', 'CH3'], ['flex', 'prot', 'signal', 'CH3·BIAS'],
          ['prot', 'afe', 'signal'], ['afe', 'u1', 'data', 'SPI·DRDY'], ['imu', 'u1', 'data', 'I²C'], ['u1', 'app', 'data', 'BLE'], ['u1', 'ant', 'data', 'RF'],
          ['cc', 'pmic', 'power', 'VBUS'], ['pmic', 'cells', 'power', 'VBAT'], ['pmic', 'ui', 'data', 'LED/btn'], ['pmic', 'u1', 'power', '1V8·3V0A']
        ]
      },
      pins: [
        { pin: 'P0.25', net: 'AFE_SCK', fn: 'SPIM2 SCK', per: 'SPIM2', dir: 'out', note: '4 MHz (nRF52832 SPIM max 8 MHz)' },
        { pin: 'P0.23', net: 'AFE_MOSI', fn: 'SPIM2 MOSI', per: 'SPIM2', dir: 'out', note: '' },
        { pin: 'P0.24', net: 'AFE_MISO', fn: 'SPIM2 MISO', per: 'SPIM2', dir: 'in', note: '' },
        { pin: 'P0.22', net: 'AFE_CS1', fn: 'GPIOTE OUT0', per: 'GPIOTE', dir: 'out', note: 'No hardware CSN on nRF52832: PPI drives CS low on DRDY, high on SPIM END' },
        { pin: 'P0.16', net: 'AFE_CS2', fn: 'GPIOTE OUT1', per: 'GPIOTE', dir: 'out', note: 'Second AFE (compact option)', afe: ['compact'] },
        { pin: 'P0.20', net: 'AFE_DRDY', fn: 'GPIOTE IN0 (falling)', per: 'GPIOTE', dir: 'in', note: 'PPI → TIMER1 capture + CS low + SPIM2 START' },
        { pin: 'P0.19', net: 'AFE_START', fn: 'GPIO', per: 'GPIO', dir: 'out', note: 'Shared by both AFEs (compact)' },
        { pin: 'P0.18', net: 'AFE_RESET', fn: 'GPIO', per: 'GPIO', dir: 'out', note: 'Active low' },
        { pin: 'P0.17', net: 'AFE_PWDN', fn: 'GPIO', per: 'GPIO', dir: 'out', note: 'Active low' },
        { pin: 'P0.11', net: 'AFE_PWR_EN', fn: 'GPIO', per: 'GPIO', dir: 'out', note: 'PMIC LDO1 enable request; PMIC forces off while charging' },
        { pin: 'P0.27', net: 'I2C_SDA', fn: 'TWIM0 SDA', per: 'TWIM0', dir: 'io', note: 'PMIC 0x6B, IMU 0x68' },
        { pin: 'P0.26', net: 'I2C_SCL', fn: 'TWIM0 SCL', per: 'TWIM0', dir: 'out', note: '400 kHz' },
        { pin: 'P0.15', net: 'IMU_INT', fn: 'GPIOTE IN1', per: 'GPIOTE', dir: 'in', note: 'Wake-on-motion also wakes from System OFF (SENSE)' },
        { pin: 'P0.14', net: 'PMIC_INT', fn: 'GPIOTE IN2', per: 'GPIOTE', dir: 'in', note: 'Charger, button, low battery events' },
        { pin: 'P0.13', net: 'CHG_DET', fn: 'GPIO (sense)', per: 'GPIO', dir: 'in', note: 'High = on charger → stop acquisition' },
        { pin: 'P0.12', net: 'BTN', fn: 'GPIO (sense)', per: 'GPIO', dir: 'in', note: 'Mirror of SW1 for long-press handling' },
        { pin: 'P0.21', net: 'NRESET', fn: 'nRESET', per: 'SYS', dir: 'in', note: 'Pin reset (UICR PSELRESET)' },
        { pin: 'P0.00', net: 'XL1', fn: 'LFXO', per: 'SYS', dir: 'analog', note: '32.768 kHz' },
        { pin: 'P0.01', net: 'XL2', fn: 'LFXO', per: 'SYS', dir: 'analog', note: '32.768 kHz' },
        { pin: 'ANT', net: 'RF_ANT', fn: 'Radio', per: 'RADIO', dir: 'analog', note: '50 Ω' },
        { pin: 'DCC', net: 'DCC', fn: 'DC/DC switch', per: 'POWER', dir: 'analog', note: 'L1 + L2 to DEC4' },
        { pin: 'SWDIO', net: 'SWDIO', fn: 'SWD', per: 'SYS', dir: 'io', note: 'TP1' },
        { pin: 'SWDCLK', net: 'SWDCLK', fn: 'SWD', per: 'SYS', dir: 'in', note: 'TP2' }
      ],
      ppi: [
        { ch: 0, eep: 'GPIOTE IN[0] (AFE_DRDY ↓)', tep: 'TIMER1 CAPTURE[0]', fork: 'GPIOTE OUT[0] CLR (CS1 low)', why: 'Timestamp + select AFE A' },
        { ch: 1, eep: 'GPIOTE IN[0] (AFE_DRDY ↓)', tep: 'SPIM2 START', fork: '—', why: 'Start frame read (CS settles first)' },
        { ch: 2, eep: 'SPIM2 END', tep: 'GPIOTE OUT[0] SET (CS1 high)', fork: 'EGU0 TRIGGER[0]', why: 'Release AFE A; ISR queues AFE B read (compact)' }
      ],
      irqs: [
        { src: 'SoftDevice (RADIO, TIMER0, RTC0…)', prio: '0 / 1 / 4', isr: '—', note: 'Reserved' },
        { src: 'SPIM2 END / EGU0 (AFE frames)', prio: '2', isr: 'SPIM2_IRQHandler', note: 'Second AFE read (compact), copy to ring buffer' },
        { src: 'GPIOTE (IMU, PMIC)', prio: '3', isr: 'GPIOTE_IRQHandler', note: 'Flags only' },
        { src: 'TWIM0 (PMIC, IMU)', prio: '6', isr: 'nrfx handler', note: '' },
        { src: 'RTC2 (1 Hz)', prio: '6', isr: 'RTC2_IRQHandler', note: 'Feature window tick, battery' },
        { src: 'SD_EVT (SoftDevice events)', prio: '6', isr: 'nrf_sdh dispatch', note: '' },
        { src: 'SWI3 / EGU3 (DSP worker)', prio: '7', isr: 'SWI3_EGU3_IRQHandler', note: 'Band-power features off the main loop' }
      ],
      gatt: { raw: true, aux: false, features: true, dfu: true },
      memory: { flash: [['MBR + SoftDevice S132', 0x00000, 0x26000, 'sd'], ['Application', 0x26000, 0x78000, 'app'], ['Secure bootloader', 0x78000, 0x7E000, 'bl'], ['MBR params', 0x7E000, 0x7F000, 'cfg'], ['Bootloader settings', 0x7F000, 0x80000, 'cfg']],
        ram: [['SoftDevice RAM (config-dependent)', 0x20000000, 0x20002800, 'sd'], ['Application RAM', 0x20002800, 0x20010000, 'app']], appFlashEstKB: 96, appRamEstKB: 26 },
      builds: [
        { id: 'product-debug', type: 'Debug', defs: ['DEBUG', 'NRF_LOG_ENABLED=1', 'NRF_LOG_BACKEND_RTT_ENABLED=1'], opt: '-Og -g3', what: 'Development with RTT, raw stream on by default' },
        { id: 'product-release', type: 'Release', defs: ['NDEBUG', 'NRF_LOG_ENABLED=0', 'DFU_ENABLED=1'], opt: '-Os -g', what: 'Production: features mode, signed DFU, APPROTECT on' },
        { id: 'product-ate', type: 'Release', defs: ['NDEBUG', 'ATE=1'], opt: '-Os -g', what: 'End-of-line test: continuity, noise, RF power, charge interlock' }
      ],
      bringup: [
        { id: 'BU-D-01', text: 'PMIC rails 1.8 V and 3.0 V in tolerance; charging through the magnetic contacts; ship-mode exit' },
        { id: 'BU-D-02', text: 'SWD via test pads; MBR + S132 + bootloader + app; BLE DFU round trip' },
        { id: 'BU-D-03', text: 'AFE IDs and register readback (both devices on the compact option); U3 runs on U2 CLK' },
        { id: 'BU-D-04', text: 'Shorted-input noise per channel against REQ-SIG-02' },
        { id: 'BU-D-05', text: 'Two-AFE alignment: same DRDY edge, < 1 sample skew over 1 h' },
        { id: 'BU-D-06', text: 'Feature pipeline: band powers correct on the internal test signal' },
        { id: 'BU-D-07', text: 'Features notify at 1 Hz; raw stream on demand at 250 SPS' },
        { id: 'BU-D-08', text: 'Antenna return loss and OTA RSSI on a head phantom' },
        { id: 'BU-D-09', text: 'Average current in features mode within the power budget (PPK2, 10 min)' },
        { id: 'BU-D-10', text: 'Charge interlock: AFE off and contacts isolated on the cradle' },
        { id: 'BU-D-11', text: 'Wake-on-motion works; System OFF current within a few µA' },
        { id: 'BU-D-12', text: 'EOL firmware passes on 10 boards (continuity, noise, RF, charge)' }
      ]
    }
  };

  /* ---------------- lab batch (Proto-B works-like) KiCad projects, hardware/lab-batch ---------------- */
  E.labBatch = {
    rev: 'A',
    path: 'hardware/lab-batch',
    summary: 'Product-sized rigid boards for the lab-testing batch: same compact AFE (2× ADS1292R) and montage as the product, built on a 6-layer 0.8 mm board with filled, capped via-in-pad and 0201 passives. KiCad 10 schematics, routed PCBs (power complete, main 4 connections left), Gerbers, BOM, pick-and-place and 3D models.',
    boards: [
      { id: 'main', name: 'Main board (right temple)', size: '37.5 × 9.0 mm + 13 mm SWD tab', stack: '6L 0.8 mm, both sides, 0201',
        content: 'nRF52832 QFN48, 2× ADS1292R VQFN 4×4, BMI270, TPS7A2030 AFE LDO, charge interlock, electrode inputs',
        fit: '37.75 × 9.00 × 3.28 mm (bay 38.9 × 10.04 × 4.4)', open: 4 },
      { id: 'power', name: 'Power board (left temple)', size: '36.0 × 9.0 mm + 13 mm USB-C tab', stack: '6L 0.8 mm, both sides',
        content: 'nPM1300 QFN32, charge input with reverse protection, OPA2333 CH3 buffer + guard, side button, RGB status',
        fit: '36.25 × 9.00 × 3.43 mm (bay 38.9 × 10.04 × 4.4)', open: 0 },
      { id: 'jumper', name: 'Front flex jumper', size: '4.5 × 195 mm', stack: '1L polyimide + PI stiffeners',
        content: '13 conductors at 0.3 mm pitch into Hirose FH26 on both boards; fail-safe pinout (a mirrored fold leaves the main board unpowered with the AFE held off), J1 reversed because the main board mounts rotated 180° in the right temple', fit: 'Lab frame Rev B path ≈ 178 mm connector to connector; 195 mm leaves hinge slack', open: 0 }
    ],
    deviations: [
      'nRF52832 QFN48 on a rigid 6-layer board instead of WLCSP on rigid-flex',
      'Main board 9.0 mm wide (product 7 mm) to fit the QFN48; still inside the 10.0 mm bay',
      'nRF52832 internal LDO (no DC/DC inductors): about +15 % MCU supply power at 1.8 V',
      'AFE supply from a local TPS7A2030 on the main board, not PMIC LDO1 over the hinge',
      'Nose-pad leads wired to the main board; the flex carries power, I²C, interrupts, CH3 and BIAS',
      'Electrode input capacitors 100 pF instead of 4.7 nF: only CH3 is buffered, the other dry electrodes are high impedance',
      'AFE control: START tied low on both AFEs (SPI START command, U2 then U3), U3 DRDY to TP12 only, U3 RLDINV to AVDD (RLD from CH1/CH2): frees routing lanes between the MCU and the AFEs',
      'Snap-off tabs: Tag-Connect SWD + SPI test pads (main), USB-C + I²C test pads (power); 0R current links'
    ],
    /* Firmware target "lab-b": an additional build of the product firmware for these boards (Build tab, Product
       view). Fields mirror E.variants.*; the page overlays them on the product definition only for lab-b targets,
       so the product's own data stays as it is. Pins and nets follow tools/design.py and main/main.net. */
    fw: {
      id: 'lab-b', board: 'lab_b', title: 'Lab batch Rev A (lab-b)',
      mcu: { name: 'nRF52832 (QFN48, QFAA)', chip: 'nrf52832', core: 'Cortex-M4F @ 64 MHz', flashKB: 512, ramKB: 64, sd: 'S132 7.2.0', define: 'NRF52832_XXAA', sdDefine: 'S132', board: 'BOARD_LAB_B', boardFile: 'board_lab_b.h', part: 'EC-02',
        regulator: 'ldo', regulatorNote: 'REG1 in LDO mode: DCC not connected, 1 µF on DEC4, no DC/DC inductors. Leave DCDCEN at 0.' },
      afe: 'compact', channels: 4,
      afeHw: { part: 'ADS1292R', count: 2, id: 0x73, fclkKHz: 512, regSclkMHz: 1,
        devs: ['U2 (CH1, CH2): CLKSEL tied high (internal 512 kHz oscillator), CLK_EN = 1 drives AFE_CLK into U3; PDB_RLD = 1 (RLD master, common mode of CH1/CH2); START tied low',
               'U3 (CH3, CH4): CLKSEL tied low (clock from U2), CLK_EN = 0; PDB_RLD = 0, RLDINV to AVDD (unused); START tied low; DRDY on TP12 only'] },
      i2c: [['PMIC', 0x6B, 'nPM1300, power board, over the flex jumper'], ['IMU', 0x68, 'BMI270, SDO = GND']],
      pmic: { part: 'nPM1300', addr: 0x6B, buck1mV: 1800, ldsw1mV: 3000, chargeC: 0.5, chargeMinmA: 32, chargeMaxmA: 800, vtermMV: 4200, vbusLimitmA: 500, ntcOhm: 10000,
        /* pmic_init() writes, in order: [16-bit register (base << 8 | offset), value or token, name, note].
           Tokens are filled at generation: iset_msb / iset_lsb (charge current in 2 mA steps), vterm, vbus.
           Every address and encoding was checked on 2026-12-16 against Nordic's Zephyr drivers (main branch):
           drivers/sensor/nordic/npm13xx_charger, drivers/regulator/regulator_npm13xx.c, drivers/gpio/gpio_npm13xx.c,
           drivers/mfd/mfd_npm13xx.c and dts/bindings/sensor/nordic,npm13xx-charger-common.yaml (thermistor enum:
           0 = none, 1 = 10 k, 2 = 47 k, 3 = 100 k). The two entries added that day carry the driver's names, not the PS's. */
        init: [
          [0x050A, 0x01, 'ADCNTCRSEL', '10 kΩ NTC on cell BT2 (J713.2)'],
          [0x050C, 0x01, 'ADC TASK_AUTO', 'Automatic NTC and die temperature measurement while charging'],
          [0x0305, 0x01, 'BCHGENABLECLR', 'Stop charging while the charger is configured'],
          [0x0308, 'iset_msb', 'BCHGISETMSB', 'Charge current, upper bits'],
          [0x0309, 'iset_lsb', 'BCHGISETLSB', 'Charge current, LSB'],
          [0x030C, 'vterm', 'BCHGVTERM', 'Termination voltage'],
          [0x0201, 'vbus', 'VBUSINILIM0', 'VBUS input current limit'],
          [0x0200, 0x01, 'TASKUPDATEILIMSW', 'Apply the VBUS limit'],
          [0x0808, 0x01, 'LDSW1LDOSEL', 'LDSW1 as LDO (not load switch)'],
          [0x080C, 0x14, 'LDSW1VOUTSEL', '3.0 V = 1.0 V + 20 × 0.1 V'],
          [0x0800, 0x01, 'TASKLDSW1SET', 'Enable VDD_3V0B for the CH3 buffer U801'],
          [0x0600, 0x05, 'GPIOMODE0', 'GPIO0 = interrupt output (PMIC_INT)'],
          [0x0018, 0x03, 'INTENEVENTSVBUSIN0SET', 'Interrupt on VBUS detected (bit 0) / removed (bit 1)'],
          [0x0014, 0x01, 'INTENEVENTSSHPHLDSET', 'Interrupt on SW701 press: the button reaches the MCU only through the PMIC'],
          [0x0300, 0x01, 'CHGR ERR_CLR', 'Clear charger errors before enabling, as Nordic\'s driver does'],
          [0x0304, 0x01, 'BCHGENABLESET', 'Enable charging']
        ] },
      pins: [
        { pin: 'P0.14', net: 'AFE_SCK', fn: 'SPIM2 SCK', per: 'SPIM2', dir: 'out', note: 'Register access at 1 MHz (≤ 2 × fCLK = 1.024 MHz on the 512 kHz internal clock); data reads at the AFE-tab SPI clock' },
        { pin: 'P0.15', net: 'AFE_MOSI', fn: 'SPIM2 MOSI', per: 'SPIM2', dir: 'out', note: 'DIN, both AFEs' },
        { pin: 'P0.16', net: 'AFE_MISO', fn: 'SPIM2 MISO', per: 'SPIM2', dir: 'in', note: 'Shared DOUT; only the selected AFE drives it' },
        { pin: 'P0.13', net: 'AFE_CS1', fn: 'GPIOTE OUT0', per: 'GPIOTE', dir: 'out', note: 'U2 CS: PPI drives it low on DRDY, high on SPIM END' },
        { pin: 'P0.12', net: 'AFE_CS2', fn: 'GPIOTE OUT1', per: 'GPIOTE', dir: 'out', note: 'U3 CS' },
        { pin: 'P0.17', net: 'AFE_DRDY', fn: 'GPIOTE IN0 (falling)', per: 'GPIOTE', dir: 'in', note: 'U2 DRDY → PPI: TIMER1 capture + CS1 low + SPIM2 START' },
        { pin: 'P0.04', net: 'SPARE_P0_04', fn: 'GPIO', per: 'GPIO', dir: '—', note: 'Free since Rev A routing: U3 DRDY goes to TP12 only. Pin 6' },
        { pin: 'P0.02', net: 'SPARE_P0_02', fn: 'GPIO / AIN0', per: 'GPIO', dir: '—', note: 'Free since Rev A routing: START is tied low on both AFEs; conversions start with the SPI START command (0x08), U2 then U3. Pin 4' },
        { pin: 'P0.03', net: 'AFE_RESET', fn: 'GPIO', per: 'GPIO', dir: 'out', note: 'PWDN/RESET of both AFEs, active low. Pin 5: static level' },
        { pin: 'P0.20', net: 'AFE_PWR_EN', fn: 'GPIO', per: 'GPIO', dir: 'out', note: 'TPS7A2030 enable request (R601); Q601 holds it low while CHG_DET is high' },
        { pin: 'P0.07', net: 'I2C_SDA', fn: 'TWIM0 SDA', per: 'TWIM0', dir: 'io', note: 'nPM1300 0x6B (over the flex jumper), BMI270 0x68' },
        { pin: 'P0.06', net: 'I2C_SCL', fn: 'TWIM0 SCL', per: 'TWIM0', dir: 'out', note: '400 kHz; 2.2 kΩ pull-ups to VDD_1V8 (R603, R604)' },
        { pin: 'P0.05', net: 'IMU_INT1', fn: 'GPIOTE IN1', per: 'GPIOTE', dir: 'in', note: 'BMI270 INT1; wake-on-motion also wakes from System OFF (SENSE)' },
        { pin: 'P0.26', net: 'PMIC_INT', fn: 'GPIOTE IN2', per: 'GPIOTE', dir: 'in', note: 'nPM1300 GPIO0: charger, VBUS and button events. Pin 38, next to the flex connector; slow input, fine on a radio-side pin' },
        { pin: 'P0.25', net: 'CHG_DET', fn: 'GPIO (sense)', per: 'GPIO', dir: 'in', note: 'High = charger present (VBUSOUT divider) → stop acquisition; R602 1 MΩ pull-down. Pin 37, next to the flex connector; static input, fine on a radio-side pin' },
        { pin: 'P0.08', net: 'DBG_GPIO', fn: 'GPIO', per: 'GPIO', dir: 'out', note: 'Timing pin on tab TP7 (toggle in the frame ISR)' },
        { pin: 'P0.21', net: 'NRESET', fn: 'nRESET', per: 'SYS', dir: 'in', note: 'Pin reset (UICR PSELRESET); TC2030 pin 3' },
        { pin: 'P0.00', net: 'XL1', fn: 'LFXO', per: 'SYS', dir: 'analog', note: '32.768 kHz (X102)' },
        { pin: 'P0.01', net: 'XL2', fn: 'LFXO', per: 'SYS', dir: 'analog', note: '32.768 kHz (X102)' },
        { pin: 'XC1, XC2', net: 'XC1 / XC2', fn: 'HFXO', per: 'SYS', dir: 'analog', note: '32 MHz (X101)' },
        { pin: 'ANT', net: 'ANT_PIN', fn: 'Radio', per: 'RADIO', dir: 'analog', note: 'L103 / C112 → pi match (tune on a head phantom) → AE101' },
        { pin: 'DEC4', net: 'DEC4', fn: 'REG1 (LDO mode)', per: 'POWER', dir: 'analog', note: '1 µF only; DCC not connected: keep the DC/DC off' },
        { pin: 'SWDIO', net: 'SWDIO', fn: 'SWD', per: 'SYS', dir: 'io', note: 'TC2030 pin 2 (snap-off tab)' },
        { pin: 'SWDCLK', net: 'SWDCLK', fn: 'SWD', per: 'SYS', dir: 'in', note: 'TC2030 pin 4 (snap-off tab)' }
      ],
      ppi: [
        { ch: 0, eep: 'GPIOTE IN[0] (AFE_DRDY ↓)', tep: 'TIMER1 CAPTURE[0]', fork: 'GPIOTE OUT[0] CLR (CS1 low)', why: 'Timestamp + select U2' },
        { ch: 1, eep: 'GPIOTE IN[0] (AFE_DRDY ↓)', tep: 'SPIM2 START', fork: '—', why: 'Start the U2 frame read (CS settles first)' },
        { ch: 2, eep: 'SPIM2 END', tep: 'GPIOTE OUT[0] SET (CS1 high)', fork: 'EGU0 TRIGGER[0]', why: 'Release U2; ISR starts the U3 read with CS2' }
      ],
      irqs: [
        { src: 'SoftDevice (RADIO, TIMER0, RTC0…)', prio: '0 / 1 / 4', isr: '—', note: 'Reserved' },
        { src: 'SPIM2 END / EGU0 (AFE frames)', prio: '2', isr: 'SPIM2_IRQHandler', note: 'U3 read on the same DRDY (U3 converts on U2 clock, started a few µs after U2), both frames to the ring buffer' },
        { src: 'GPIOTE (IMU_INT1, PMIC_INT)', prio: '3', isr: 'GPIOTE_IRQHandler', note: 'Flags only; PMIC events are read over I²C in the loop' },
        { src: 'TWIM0 (PMIC, IMU)', prio: '6', isr: 'nrfx handler', note: '' },
        { src: 'RTC2 (1 Hz)', prio: '6', isr: 'RTC2_IRQHandler', note: 'Feature window tick; battery from the nPM1300 ADC' },
        { src: 'SD_EVT (SoftDevice events)', prio: '6', isr: 'nrf_sdh dispatch', note: '' },
        { src: 'SWI3 / EGU3 (DSP worker)', prio: '7', isr: 'SWI3_EGU3_IRQHandler', note: 'Band-power features off the main loop' }
      ],
      /* Same chip, SoftDevice and BLE services as the product. */
      gatt: E.variants.product.gatt,
      memory: E.variants.product.memory,
      builds: [
        { id: 'lab_b-debug', type: 'Debug', defs: ['DEBUG', 'NRF_LOG_ENABLED=1', 'NRF_LOG_BACKEND_RTT_ENABLED=1'], opt: '-Og -g3', what: 'Bench bring-up over the SWD tab: RTT logs, raw stream on by default, DBG_GPIO timing toggles' },
        { id: 'lab_b-release', type: 'Release', defs: ['NDEBUG', 'NRF_LOG_ENABLED=0', 'DFU_ENABLED=1'], opt: '-Os -g', what: 'Lab-study firmware: features + raw on demand, watchdog on, signed BLE DFU (the SWD tab is snapped off before fitting)' },
        { id: 'lab_b-selftest', type: 'Debug', defs: ['DEBUG', 'SELFTEST=1', 'NRF_LOG_ENABLED=1'], opt: '-Og -g3', what: 'Bench: AFE IDs, test signal, shorted-input noise, charge interlock, PMIC rails → RTT report' }
      ],
      bringup: [
        { id: 'BU-L-01', text: 'Rails: VDD_1V8 (nPM1300 BUCK1) 1.8 V ± 3 % on both boards (none on the main board with the flex fitted = its fold path mirrors the pin order; the fail-safe pinout then holds the AFE off); AVDD 3.0 V only with AFE_PWR_EN high and no charger; VDD_3V0B 3.0 V after pmic_init()' },
        { id: 'BU-L-02', text: 'SWD over the TC2030 tab; MBR + S132 + bootloader + app; RTT log; NRF_POWER->DCDCEN reads 0 (LDO mode)' },
        { id: 'BU-L-03', text: 'I²C: nPM1300 ACKs at 0x6B, BMI270 at 0x68. No PMIC ACK → flex jumper missing or not seated' },
        { id: 'BU-L-04', text: 'Both ADS1292R IDs read 0x73 with register access at 1 MHz SCLK; register readback matches the generated table' },
        { id: 'BU-L-05', text: 'U3 runs on U2 CLK (CLK_EN on U2). START command to U2 then U3; on a scope, U3 DRDY (TP12) falls within 10 µs of U2 DRDY (TP6) and the offset stays constant over 1 h (no sample slips)' },
        { id: 'BU-L-05b', text: 'RLD from CH1/CH2 only (U3 RLDINV to AVDD): CMRR and 50/60 Hz pickup on CH3/CH4 within a few dB of CH1/CH2 with the BIAS electrode on' },
        { id: 'BU-L-06', text: 'Shorted-input noise per channel against REQ-SIG-02' },
        { id: 'BU-L-07', text: 'Charge interlock: with a charger on the contacts or USB-C, AVDD stays off even with AFE_PWR_EN high; firmware stops acquisition on CHG_DET' },
        { id: 'BU-L-08', text: 'PMIC: charge current, VBUS limit and 10 kΩ NTC applied; charging from the contacts and from USB-C; SW701 press raises PMIC_INT' },
        { id: 'BU-L-09', text: 'CH3: U801A follows the temple-L electrode, U801B drives CH3_GUARD' },
        { id: 'BU-L-10', text: 'Current links R606 (AFE) and R607 (MCU) against the power budget; expect ≈ +15 % MCU supply power from the LDO mode' },
        { id: 'BU-L-11', text: 'BLE: features at 1 Hz, raw on demand at 250 SPS; tune the antenna pi network on a head phantom (BU-D-08)' },
        { id: 'BU-L-12', text: 'Tab snapped off: BLE DFU round trip works without SWD' }
      ],
      nets: [
        ['E_CH1', 'EEG_IN', 'J2.1 (nose pad L lead)', 'D401 → R401 10 kΩ → AIN_CH1 → U2.IN1P (C401 100 pF)', 'Wire to the main board'],
        ['E_CH2', 'EEG_IN', 'J2.2 (nose pad R lead)', 'D402 → R402 → AIN_CH2 → U2.IN2P', 'Wire to the main board'],
        ['E_CH3', 'EEG_IN', 'J712.1 (temple L dome)', 'D801 → R801 10 kΩ → U801A.IN+', 'Power board'],
        ['EEG_CH3', 'EEG_IN', 'U801A.OUT (buffered)', 'J711.8 → flex → J1.6 → R403 → AIN_CH3 → U3.IN1P', 'Flex jumper pin 8'],
        ['CH3_GUARD', 'AE_SUPPLY', 'U801B.OUT', 'J712.2 (lead shield)', 'Power board'],
        ['E_CH4', 'EEG_IN', 'J3.1 (temple R dome)', 'D404 → R404 → AIN_CH4 → U3.IN2P', 'Main board'],
        ['E_REF', 'EEG_IN', 'J3.2 (mastoid R)', 'D405 → R405 → AIN_REF → U2.IN1N/IN2N, U3.IN1N/IN2N', 'Main board'],
        ['EEG_BIAS', 'BIAS', 'U2.RLDOUT → R202 100 kΩ', 'J1.8 → flex → J711.6 → J712.3 (mastoid L), D802', 'Flex jumper pin 6'],
        ['RLD_INV', 'BIAS', 'U2.RLDINV (R201 1 MΩ ∥ C211 1.5 nF to RLDOUT)', '— (U3.RLDINV to AVDD, unused)', 'Main board'],
        ['AFE_CLK', 'GPIO', 'U2.CLK (CLKSEL = 1, CLK_EN = 1)', 'U3.CLK (CLKSEL = 0)', 'Main board'],
        ['AFE_SCK', 'SPI_FAST', 'U1.P0.14', 'U2.SCLK, U3.SCLK, TP1', 'Main board'],
        ['AFE_MOSI', 'SPI_FAST', 'U1.P0.15', 'U2.DIN, U3.DIN, TP2', 'Main board'],
        ['AFE_MISO', 'SPI_FAST', 'U2.DOUT, U3.DOUT', 'U1.P0.16, TP3', 'Main board'],
        ['AFE_CS1', 'SPI_FAST', 'U1.P0.13', 'U2.CS, TP4', 'Main board'],
        ['AFE_CS2', 'SPI_FAST', 'U1.P0.12', 'U3.CS, TP5', 'Main board'],
        ['AFE_DRDY', 'GPIO', 'U2.DRDY', 'U1.P0.17, TP6', 'Main board'],
        ['AFE_DRDY2', 'GPIO', 'U3.DRDY', 'TP12 (bring-up only)', 'Main board'],
        ['AFE_RESET', 'GPIO', 'U1.P0.03', 'U2.PWDN/RESET, U3.PWDN/RESET', 'Main board'],
        ['AFE_PWR_EN', 'GPIO', 'U1.P0.20', 'R601 10 kΩ → LDO_EN', 'Main board'],
        ['LDO_EN', 'GPIO', 'R601', 'U5.EN; Q601 pulls it low while CHG_DET is high', 'Main board'],
        ['AVDD', 'AFE_PWR', 'U5 TPS7A2030 OUT (3.0 V) → R606 0R', 'U2/U3 AVDD', 'Main board'],
        ['VDD_3V0B', 'AFE_PWR', 'U7 LDSW1 (3.0 V LDO, enabled by firmware)', 'U801 V+', 'Power board'],
        ['VDD_1V8', 'POWER', 'U7 BUCK1 (VSET1 47 kΩ → 1.8 V)', 'J711.11 → flex → J1.3 → U2/U3 DVDD, U4, I²C pull-ups, R607 → VDD_NRF', 'Flex jumper pin 11'],
        ['VDD_NRF', 'POWER', 'R607 0R (current link)', 'U1 VDD (pins 13, 36, 48)', 'Main board'],
        ['VBAT', 'POWER', 'BT1 (J4) ∥ BT2 (J713)', 'U7.VBAT, U5.IN', 'Flex jumper pins 2, 12'],
        ['VBUS', 'POWER', 'J704 contacts → Q701, J705 USB-C (tab)', 'U7.VBUS', 'Power board'],
        ['CHG_DET', 'GPIO', 'U7.VBUSOUT → R704 / R705 divider', 'J711.3 → flex → J1.11 → U1.P0.25, Q601.G (R602 1 MΩ)', 'Flex jumper pin 3, opposite VDD_1V8 so a mirrored fold fails safe'],
        ['PMIC_INT', 'GPIO', 'U7.GPIO0', 'J711.5 → flex → J1.9 → U1.P0.26', 'Flex jumper pin 5'],
        ['I2C_SCL', 'I2C', 'U1.P0.06', 'U4.SCL, R603; J1.10 → flex → J711.4 → U7.SCL', 'Flex jumper pin 4'],
        ['I2C_SDA', 'I2C', 'U1.P0.07', 'U4.SDA, R604; J1.4 → flex → J711.10 → U7.SDA', 'Flex jumper pin 10'],
        ['IMU_INT1', 'GPIO', 'U4.INT1', 'U1.P0.05', 'Main board'],
        ['DBG_GPIO', 'GPIO', 'U1.P0.08', 'TP7 (tab)', 'Main board'],
        ['RF_50 / RF_FEED', 'RF_50R', 'U1.ANT → L103 / C112', 'Pi match C113 / R101 / C114 → AE101', 'Main board'],
        ['LED_R / LED_G / LED_B', 'GPIO', 'U7.LED0–2', 'D701–D703', 'Power board'],
        ['NTC', 'GPIO', 'U7.NTC', 'J713.2 (cell BT2 NTC)', 'Power board'],
        ['SHPHLD', 'GPIO', 'SW701', 'U7.SHPHLD', 'Power board'],
        ['SWDIO', 'DEBUG', 'U1.SWDIO', 'J5.2 (TC2030, tab)', 'Main board'],
        ['SWDCLK', 'DEBUG', 'U1.SWDCLK', 'J5.4', 'Main board'],
        ['NRESET', 'DEBUG', 'U1.P0.21', 'J5.3', 'Main board'],
        ['GND', 'POWER', 'All', 'Solid In1 plane per board; flex pins 1, 7, 13', 'All']
      ],
      harness: [
        { name: 'J711 pin order (J1 = reverse) · front flex jumper (13-way 0.3 mm, Hirose FH26)', pins: ['GND', 'VBAT', 'VDD_1V8', 'I2C_SCL', 'PMIC_INT', 'EEG_BIAS', 'GND', 'EEG_CH3', 'CHG_DET', 'I2C_SDA', 'VDD_1V8', 'VBAT', 'GND'] },
        { name: 'J2 · front electrode pads (main board)', pins: ['E_CH1 (nose pad L)', 'E_CH2 (nose pad R)', 'GND (shield)'] },
        { name: 'J3 · rear electrode pads (main board)', pins: ['E_CH4 (temple R dome)', 'E_REF (mastoid R)', 'GND (shield)'] },
        { name: 'J712 · left electrode pads (power board)', pins: ['E_CH3 (temple L dome)', 'CH3_GUARD (driven shield)', 'EEG_BIAS (mastoid L)'] },
        { name: 'J4 · cell BT1 (main board)', pins: ['VBAT', 'GND'] },
        { name: 'J713 · cell BT2 (power board)', pins: ['VBAT', 'NTC', 'GND'] },
        { name: 'J5 · Tag-Connect TC2030-NL (SWD, snap-off tab)', pins: ['VDD_1V8', 'SWDIO', 'NRESET', 'SWDCLK', 'GND', 'NC'] }
      ]
    }
  };

  /* ---------------- netlists (KiCad-style net names) ---------------- */
  E.nets = {
    proto: [
      ['EEG_CH1_P', 'EEG_IN', 'E1 (Fp1 buffer out)', 'J4.1 → R1 → U1.IN1P', 'Front harness'],
      ['EEG_CH2_P', 'EEG_IN', 'E2 (Fp2 buffer out)', 'J4.2 → R2 → U1.IN2P', 'Front harness'],
      ['EEG_CH3_P', 'EEG_IN', 'E3 (Fpz buffer out)', 'J4.3 → R3 → U1.IN3P', 'Front harness'],
      ['EEG_CH4_P', 'EEG_IN', 'E4 (nose L)', 'J4.4 → R4 → U1.IN4P', 'Front harness'],
      ['EEG_CH5_P', 'EEG_IN', 'E5 (nose R)', 'J4.5 → R5 → U1.IN5P', 'Front harness'],
      ['EEG_CH6_P', 'EEG_IN', 'E6 (temple L buffer out)', 'J4.6 → R6 → U1.IN6P', 'Left temple + front harness'],
      ['EEG_CH7_P', 'EEG_IN', 'E7 (temple R buffer out)', 'J4.7 → R7 → U1.IN7P', 'Right temple harness'],
      ['EEG_CH8_P', 'EEG_IN', 'J3 (aux wet electrode)', 'R8 → U1.IN8P', 'AFE board'],
      ['EEG_REF', 'EEG_IN', 'E8 (mastoid R)', 'J4.8 → U1.SRB1 (all INxN via MISC1.SRB1)', 'Right temple harness'],
      ['EEG_BIAS', 'BIAS', 'U1.BIASOUT → R9', 'J4.9 → E9 (mastoid L)', 'Front + left temple harness'],
      ['AE_VDD', 'AE_SUPPLY', 'U3 / 3V3 filtered', 'J4.10 → E1–E7 buffer supplies', 'All harnesses'],
      ['AE_SHIELD', 'AE_SUPPLY', 'BIASINV / AVDD/2 buffer', 'J4.11 → harness shields', 'Shield tied at AFE end only'],
      ['AVDD_5V0', 'AFE_PWR', 'U3.OUT', 'U1.AVDD, U1.AVDD1', 'AFE board'],
      ['VBOOST_5V5', 'AFE_PWR', 'U2.VOUT (L1)', 'U3.IN', 'AFE board'],
      ['DVDD_3V3', 'AFE_PWR', 'J2 (3V3 via FB1)', 'U1.DVDD', 'J2 jumper'],
      ['AFE_SCLK', 'SPI_FAST', 'U5.P0.15', 'U1.SCLK', 'J2 jumper'],
      ['AFE_MOSI', 'SPI_FAST', 'U5.P0.13', 'U1.DIN', 'J2 jumper'],
      ['AFE_MISO', 'SPI_FAST', 'U1.DOUT', 'U5.P0.14', 'J2 jumper'],
      ['AFE_CS', 'SPI_FAST', 'U5.P0.16', 'U1.CS', 'J2 jumper'],
      ['AFE_DRDY', 'GPIO', 'U1.DRDY', 'U5.P0.17', 'J2 jumper'],
      ['AFE_START', 'GPIO', 'U5.P0.20', 'U1.START', 'J2 jumper'],
      ['AFE_RESET', 'GPIO', 'U5.P0.21', 'U1.RESET', 'J2 jumper'],
      ['AFE_PWDN', 'GPIO', 'U5.P0.22', 'U1.PWDN', 'J2 jumper'],
      ['AFE_PWR_EN', 'GPIO', 'U5.P0.29', 'U2.EN (via Q1 gate)', 'J2 jumper'],
      ['SD_SCK', 'SPI', 'U5.P1.13', 'J1.CLK', 'J2 jumper'],
      ['SD_MOSI', 'SPI', 'U5.P1.12', 'J1.CMD', 'J2 jumper'],
      ['SD_MISO', 'SPI', 'J1.DAT0', 'U5.P1.11', 'J2 jumper'],
      ['SD_CS', 'SPI', 'U5.P1.14', 'J1.DAT3', 'J2 jumper'],
      ['SD_DET', 'GPIO', 'J1.CD', 'U5.P1.15', 'J2 jumper'],
      ['AUX_SCK', 'SPI', 'U5.P0.26', 'U6.SCLK, U8.SCLK', 'Front harness (J7 ↔ J9)'],
      ['AUX_MOSI', 'SPI', 'U5.P0.27', 'U6.SDI, U8.MOSI', 'Front harness'],
      ['AUX_MISO', 'SPI', 'U6.SDO, U8.MISO', 'U5.P0.04', 'Front harness'],
      ['PPG_CS', 'SPI', 'U5.P0.05', 'U6.CSB', 'Front harness'],
      ['EDA_CS', 'SPI', 'U5.P0.06', 'U8.CS', 'Front harness'],
      ['PPG_INT', 'GPIO', 'U6.INTB', 'U5.P0.07', 'Front harness'],
      ['IMU_INT', 'GPIO', 'U7.INT1', 'U5.P0.08', 'Front harness'],
      ['I2C_SDA', 'I2C', 'U5.P0.11', 'U7.SDA, U9.SDA', 'Front + right temple harness'],
      ['I2C_SCL', 'I2C', 'U5.P0.12', 'U7.SCL, U9.SCL', 'Front + right temple harness'],
      ['TRIG_IN', 'GPIO', 'U10.OUT', 'U5.P0.24', 'Front harness'],
      ['AUX_3V3', 'POWER', 'U5.P0.30 → load switch', 'U6, U7, U8, U9, U16', 'Front harness'],
      ['VBAT', 'POWER', 'BT1 (PCM)', 'U11.BAT → J14.1 → J8.1 → U2.VIN', 'Strap cable'],
      ['V3V3', 'POWER', 'U12.VOUT', 'J14.2 → J8.2 → U5.VDD, FB1', 'Strap cable'],
      ['VBUS_DET', 'GPIO', 'U11.PGOOD (inverted)', 'J14.4 → U5.P0.03, Q1.G', 'Strap cable'],
      ['VBUS_5V', 'POWER', 'J13.VBUS', 'U11.IN', 'Power board'],
      ['BAT_SENSE', 'GPIO', 'R10/R11 divider', 'U5.P0.02 (AIN0)', 'MCU board'],
      ['LED_STATUS', 'GPIO', 'U5.P1.10', 'D10', 'MCU board'],
      ['SWDIO', 'DEBUG', 'U5.SWDIO', 'J5.2', 'MCU board'],
      ['SWDCLK', 'DEBUG', 'U5.SWDCLK', 'J5.4', 'MCU board'],
      ['NRESET', 'DEBUG', 'U5.P0.18', 'J5.3', 'MCU board'],
      ['GND', 'POWER', 'All', 'Single solid plane per board; AGND/DGND joined under U1', 'All']
    ],
    product: [
      ['EEG_CH1', 'EEG_IN', 'E1 (nose L)', 'IC-01 branch → R1 → {afeIn1}', 'Front flex (bridge → right)'],
      ['EEG_CH2', 'EEG_IN', 'E2 (nose R)', 'IC-01 branch → R2 → {afeIn2}', 'Front flex (bridge → right)'],
      ['EEG_CH3_RAW', 'EEG_IN', 'E5 (temple L)', 'IC-03 → U6A.IN+', 'Temple flex L'],
      ['EEG_CH3', 'EEG_IN', 'U6A.OUT', 'IC-01.10 → R3 → {afeIn3}', 'Front flex'],
      ['EEG_CH4', 'EEG_IN', 'E3 (temple R)', 'IC-02 → R4 → {afeIn4}', 'Temple flex R'],
      ['EEG_REF', 'EEG_IN', 'E4 (mastoid R)', 'IC-02 → {afeRef}', 'Temple flex R'],
      ['EEG_BIAS', 'BIAS', '{afeBias}', 'IC-01.11 → IC-03 → E6 (mastoid L)', 'Front + left temple flex'],
      ['SHIELD_DRV', 'AE_SUPPLY', 'U6B.OUT', 'IC-01 shield layer (Ag ink)', 'Front flex'],
      ['VDD_3V0A', 'AFE_PWR', 'U5.LDO1', 'IC-01.4 → AFE AVDD', 'Front flex'],
      ['VDD_1V8', 'POWER', 'U5.BUCK1', 'IC-01.3 → U1.VDD, AFE DVDD, U4', 'Front flex'],
      ['VBAT', 'POWER', 'BT1 + BT2 (parallel)', 'U5.VBAT (BT1 via IC-02 → IC-01.1)', 'Front flex'],
      ['CHG_VBUS', 'POWER', 'CC1 → Q1', 'U5.VBUS', 'Power board'],
      ['I2C_SDA', 'I2C', 'U1.P0.27', 'U4.SDA, IC-01.5 → U5.SDA', 'Front flex'],
      ['I2C_SCL', 'I2C', 'U1.P0.26', 'U4.SCL, IC-01.6 → U5.SCL', 'Front flex'],
      ['PMIC_INT', 'GPIO', 'U5.GPIO0', 'IC-01.7 → U1.P0.14', 'Front flex'],
      ['CHG_DET', 'GPIO', 'U5.GPIO1', 'IC-01.8 → U1.P0.13', 'Front flex'],
      ['BTN', 'GPIO', 'SW1', 'U5.SHPHLD, IC-01.9 → U1.P0.12', 'Front flex'],
      ['AFE_PWR_EN', 'GPIO', 'U1.P0.11', 'IC-01 → U5.GPIO2 (LDO1 enable request)', 'Front flex'],
      ['AFE_SCK', 'SPI_FAST', 'U1.P0.25', 'U2.SCLK{andU3}', 'Main PCB'],
      ['AFE_MOSI', 'SPI_FAST', 'U1.P0.23', 'U2.DIN{andU3}', 'Main PCB'],
      ['AFE_MISO', 'SPI_FAST', 'U2.DOUT{andU3}', 'U1.P0.24', 'Main PCB'],
      ['AFE_CS1', 'SPI_FAST', 'U1.P0.22', 'U2.CS', 'Main PCB'],
      ['AFE_CS2', 'SPI_FAST', 'U1.P0.16', 'U3.CS', 'Main PCB', ['compact']],
      ['AFE_DRDY', 'GPIO', 'U2.DRDY', 'U1.P0.20', 'Main PCB'],
      ['AFE_START', 'GPIO', 'U1.P0.19', 'U2.START{andU3}', 'Main PCB'],
      ['AFE_RESET', 'GPIO', 'U1.P0.18', 'U2.RESET{andU3}', 'Main PCB'],
      ['AFE_PWDN', 'GPIO', 'U1.P0.17', 'U2.PWDN{andU3}', 'Main PCB'],
      ['AFE_CLK', 'GPIO', 'U2.CLK (CLK_EN = 1)', 'U3.CLK (CLKSEL = 0)', 'Main PCB', ['compact']],
      ['IMU_INT', 'GPIO', 'U4.INT1', 'U1.P0.15', 'Main PCB'],
      ['RF_ANT', 'RF_50R', 'U1.ANT', 'L3/C1/C2 → ANT1', 'Main PCB'],
      ['DCC', 'DCDC', 'U1.DCC', 'L1 → L2 → U1.DEC4', 'Main PCB'],
      ['LED_R / LED_G / LED_B', 'GPIO', 'U5.LED0–2', 'D6', 'Power board'],
      ['NTC', 'GPIO', 'U5.NTC', 'RT1 (at cells)', 'Temple flex L'],
      ['SWDIO', 'DEBUG', 'U1.SWDIO', 'TP1', 'Main PCB'],
      ['SWDCLK', 'DEBUG', 'U1.SWDCLK', 'TP2', 'Main PCB'],
      ['NRESET', 'DEBUG', 'U1.P0.21', 'TP3', 'Main PCB'],
      ['GND', 'POWER', 'All', 'Solid L2 plane; flex GND lines + shield', 'All']
    ]
  };

  /* Harness / flex pinouts (connector pin → net). */
  E.harness = {
    proto: [
      { name: 'J2 ↔ J6 · AFE–MCU jumper (FPC 16-pin 0.5 mm)', pins: ['AFE_SCLK', 'AFE_MOSI', 'AFE_MISO', 'AFE_CS', 'AFE_DRDY', 'AFE_START', 'AFE_RESET', 'AFE_PWDN', 'AFE_PWR_EN', 'SD_SCK', 'SD_MOSI', 'SD_MISO', 'SD_CS', 'SD_DET', 'DVDD_3V3', 'GND'] },
      { name: 'J4 · electrode harness (12-pin 1.0 mm)', pins: ['EEG_CH1_P', 'EEG_CH2_P', 'EEG_CH3_P', 'EEG_CH4_P', 'EEG_CH5_P', 'EEG_CH6_P', 'EEG_CH7_P', 'EEG_REF', 'EEG_BIAS', 'AE_VDD', 'AE_SHIELD', 'GND'] },
      { name: 'J7 ↔ J9 · aux bus to left pod (14-pin 1.0 mm)', pins: ['AUX_SCK', 'AUX_MOSI', 'AUX_MISO', 'PPG_CS', 'EDA_CS', 'PPG_INT', 'IMU_INT', 'I2C_SDA', 'I2C_SCL', 'TRIG_IN', 'AUX_3V3', 'GND', 'GND', 'NC'] },
      { name: 'J8 ↔ J14 · strap cable (4-pin 1.0 mm)', pins: ['VBAT', 'V3V3', 'GND', 'VBUS_DET'] },
      { name: 'IC-01 · front harness (conductor count)', pins: ['EEG_CH1_P', 'EEG_CH2_P', 'EEG_CH3_P', 'EEG_CH4_P', 'EEG_CH5_P', 'EEG_CH6_P', 'EEG_BIAS', 'AE_VDD', 'AE_SHIELD', 'AUX_SCK', 'AUX_MOSI', 'AUX_MISO', 'PPG_CS', 'EDA_CS', 'PPG_INT', 'IMU_INT', 'I2C_SDA', 'I2C_SCL', 'TRIG_IN', 'AUX_3V3', 'GND', 'GND'] }
    ],
    product: [
      { name: 'IC-01 · front flex (15 lines, 2-layer + shield)', pins: ['VBAT', 'GND', 'VDD_1V8', 'VDD_3V0A', 'I2C_SDA', 'I2C_SCL', 'PMIC_INT', 'CHG_DET', 'BTN', 'EEG_CH3', 'EEG_BIAS', 'AFE_PWR_EN', 'EEG_CH1 (bridge → R)', 'EEG_CH2 (bridge → R)', 'GND'] },
      { name: 'IC-02 · temple flex R', pins: ['VBAT (BT1)', 'GND', 'EEG_CH4 (spring pad)', 'EEG_REF (tip lead)'] },
      { name: 'IC-03 · temple flex L', pins: ['VBAT (BT2)', 'GND', 'EEG_CH3_RAW (spring pad)', 'EEG_BIAS (tip lead)', 'NTC'] }
    ]
  };

  /* PCB stackups. */
  E.stackups = {
    pa4: { name: '4-layer FR4, 1.0 mm (Proto-A boards)', layers: [
      ['F.Cu', 'copper', 0.035, 'Components, AFE inputs, SPI'], ['Prepreg', 'dielectric', 0.10, '2116, Er ≈ 4.2'],
      ['In1.Cu', 'copper', 0.0175, 'Solid GND'], ['Core', 'dielectric', 0.71, 'FR4'],
      ['In2.Cu', 'copper', 0.0175, 'AVDD / DVDD / 3V3 pours'], ['Prepreg', 'dielectric', 0.10, '2116'],
      ['B.Cu', 'copper', 0.035, 'microSD, connectors, slow signals']] },
    pa2: { name: '2-layer FR4 (Proto-A small boards)', layers: [
      ['F.Cu', 'copper', 0.035, 'Components'], ['Core', 'dielectric', 0.53, 'FR4 (0.6 mm) or 0.93 (1.0 mm)'], ['B.Cu', 'copper', 0.035, 'GND pour']] },
    pdrf: { name: '4L rigid-flex, 0.6 mm rigid (product main PCB)', layers: [
      ['F.Cu', 'copper', 0.035, 'WLCSP, AFE, RF feed (CPWG); plated'], ['Prepreg', 'dielectric', 0.075, '1080, laser microvia L1→L2'],
      ['In1.Cu', 'copper', 0.018, 'Solid GND (RF reference); flex layer, continues into the tail'], ['Polyimide core', 'dielectric', 0.05, 'Adhesiveless flex core, RA copper both sides'],
      ['In2.Cu', 'copper', 0.018, 'Rails + slow signals; flex layer, continues into the tail'], ['No-flow prepreg + FR4', 'dielectric', 0.37, 'Rigid cap (balance with the fab: asymmetric build)'],
      ['B.Cu', 'copper', 0.035, 'AFE input guard, test pads']] },
    pd2: { name: '2-layer rigid, 0.6 mm (product power board)', layers: [
      ['F.Cu', 'copper', 0.035, 'PMIC, buffers, LED'], ['Core', 'dielectric', 0.53, 'FR4'], ['B.Cu', 'copper', 0.035, 'GND + charge-contact pads']] },
    pdflex: { name: 'Flex interconnect (front 2L, temples 1L)', layers: [
      ['Coverlay', 'dielectric', 0.025, ''], ['Cu L1', 'copper', 0.012, 'Rolled-annealed, signals'], ['Polyimide', 'dielectric', 0.025, 'Adhesiveless core'],
      ['Cu L2', 'copper', 0.012, 'GND / rails (front only)'], ['Coverlay', 'dielectric', 0.025, ''], ['Ag-ink shield', 'copper', 0.01, 'Driven shield over EEG lines']] }
  };

  E.pcbRules = {
    proto: [
      ['Fab class', '0.1 / 0.1 mm track / space, 0.2 mm drill, 0.45 mm via pad, ENIG'],
      ['AFE zone', 'U1, input RC and TVS in one corner; no SPI, boost or SD traces under or between input traces'],
      ['Ground', 'One solid plane on In1.Cu; ADS1299 AVSS and DGND joined under the device (single-supply layout)'],
      ['Boost converter', 'L1, U2 and output caps ≥ 10 mm from inputs, tight loop, shielded inductor'],
      ['Inputs', 'Symmetric routing, equal length ±2 mm, guard pour tied to AE_SHIELD, TVS at the connector'],
      ['DRDY', 'Shortest route to the jumper; it gates the PPI timestamp'],
      ['Test points', 'Every rail, DRDY, SCLK, TRIG_IN, BIAS on 1.27 mm pads'],
      ['Mechanical', 'Board outline from the 3D cavity; 0.3 mm keep-out to the pod walls']
    ],
    product: [
      ['Fab class', 'HDI: 75 / 75 µm, laser microvias 0.1 mm L1–L2, filled and capped via-in-pad under the WLCSP'],
      ['RF', '50 Ω CPWG on F.Cu over In1 GND (≈ 0.25 mm width, 0.15 mm gap — compute for the final stackup), via fence, antenna keep-out on all layers'],
      ['DC/DC', 'L1/L2 next to DCC/DEC4, no AFE traces nearby'],
      ['AFE zone', 'AFE(s) at the rear end of the board, away from the antenna and DC/DC; inputs enter from the temple flex side'],
      ['Flex', 'Dynamic hinge section single-layer, traces perpendicular to the bend, no vias in the bend, bend radius ≥ 20× thickness'],
      ['Shield', 'Ag-ink shield over EEG lines driven by U6B, not grounded'],
      ['Test pads', 'TP1–TP5 on the inner face for the EOL pogo fixture'],
      ['Mechanical', 'Board width follows the AFE option; packaging check must stay green']
    ]
  };

  /* Firmware modules (bare metal, nRF5 SDK). */
  E.fwModules = [
    { id: 'main', layer: 'App', file: 'app/main.c', desc: 'Super-loop: wait for event flags, dispatch, sd_app_evt_wait() when idle', flash: 3, ram: 1, v: ['proto', 'product'] },
    { id: 'state', layer: 'App', file: 'app/app_state.c', desc: 'State machine: idle, streaming, logging, impedance, charging, low battery', flash: 4, ram: 0.5, v: ['proto', 'product'] },
    { id: 'acq', layer: 'Service', file: 'svc/acq.c', desc: 'PPI-driven AFE frames → ring buffer, sequence numbers, lead-off status', flash: 4, ram: 32, v: ['proto'] },
    { id: 'acqd', layer: 'Service', file: 'svc/acq.c', desc: 'PPI-driven frames from one or two AFEs, alignment check (4 s ring buffer)', flash: 4, ram: 6, v: ['product'] },
    { id: 'tsync', layer: 'Service', file: 'svc/timesync.c', desc: 'TIMER1 1 MHz timebase, trigger capture, host time exchange', flash: 3, ram: 1, v: ['proto', 'product'] },
    { id: 'sdlog', layer: 'Service', file: 'svc/sdlog.c', desc: 'FatFs on SPIM2, double-buffered 512-byte blocks, file per session', flash: 22, ram: 10, v: ['proto'] },
    { id: 'ble', layer: 'Service', file: 'svc/ble_eeg.c', desc: 'Custom GATT service, notification scheduler, connection parameters', flash: 10, ram: 4, v: ['proto', 'product'] },
    { id: 'aux', layer: 'Service', file: 'svc/aux.c', desc: 'PPG, EDA, IMU, temperature scheduling and packing', flash: 6, ram: 6, v: ['proto'] },
    { id: 'feat', layer: 'Service', file: 'svc/features.c', desc: 'Windowed band power (Welch/FFT), FAA, blink and artefact flags', flash: 8, ram: 6, v: ['product'] },
    { id: 'pwr', layer: 'Service', file: 'svc/power.c', desc: 'Battery, charge interlock, wear detection, System OFF', flash: 3, ram: 0.5, v: ['proto', 'product'] },
    { id: 'imp', layer: 'Service', file: 'svc/impedance.c', desc: 'AC lead-off excitation, per-electrode impedance estimate', flash: 3, ram: 1, v: ['proto', 'product'] },
    { id: 'ads', layer: 'Driver', file: 'drv/ads1299.c', desc: 'SPI commands, register image, RDATAC, ID check', flash: 3, ram: 0.5, v: ['proto'], afe: ['ads1299'] },
    { id: 'adsd', layer: 'Driver', file: 'drv/ads1299.c', desc: 'ADS1299-4 driver (shared with Proto-A)', flash: 3, ram: 0.5, v: ['product'], afe: ['ads1299'] },
    { id: 'cmp', layer: 'Driver', file: 'drv/afe_compact.c', desc: 'Two ADS1292-class devices, CLK sharing, combined frame', flash: 3, ram: 0.5, v: ['product'], afe: ['compact'] },
    { id: 'asic', layer: 'Driver', file: 'drv/afe_asic.c', desc: 'Vendor driver for the ASIC (TBD)', flash: 4, ram: 1, v: ['product'], afe: ['asic'] },
    { id: 'bmi', layer: 'Driver', file: 'drv/bmi270.c', desc: 'Bosch API port, config blob upload, motion interrupt', flash: 14, ram: 1, v: ['proto', 'product'] },
    { id: 'ppg', layer: 'Driver', file: 'drv/max86141.c', desc: 'FIFO read, LED current control', flash: 3, ram: 1, v: ['proto'] },
    { id: 'eda', layer: 'Driver', file: 'drv/ad5940_eda.c', desc: 'EDA sequence, 4 Hz conductance', flash: 12, ram: 2, v: ['proto'] },
    { id: 'tmp', layer: 'Driver', file: 'drv/tmp117.c', desc: 'One-shot conversions', flash: 1, ram: 0.1, v: ['proto'] },
    { id: 'pmic', layer: 'Driver', file: 'drv/npm1300.c', desc: 'Charger, rails, LED, fuel-gauge model', flash: 8, ram: 1, v: ['product'] },
    { id: 'bsp', layer: 'BSP', file: 'bsp/{boardFile}', desc: 'Pins, peripheral instances, PPI and priority map (generated)', flash: 0, ram: 0, v: ['proto', 'product'] },
    { id: 'nrfx', layer: 'SDK', file: 'nrfx: spim, twim, gpiote, ppi, timer, rtc, saadc', desc: 'Register-level drivers with EasyDMA', flash: 10, ram: 1, v: ['proto', 'product'] },
    { id: 'sdh', layer: 'SDK', file: 'nrf_sdh, nrf_sdh_ble, ble_advertising, nrf_ble_gatt, nrf_ble_qwr', desc: 'SoftDevice handler and BLE helpers', flash: 14, ram: 2, v: ['proto', 'product'] },
    { id: 'log', layer: 'SDK', file: 'nrf_log + RTT backend', desc: 'Debug builds only', flash: 6, ram: 4, v: ['proto', 'product'] },
    { id: 'fatfs', layer: 'SDK', file: 'FatFs + diskio_blkdev', desc: 'microSD file system', flash: 0, ram: 0, v: ['proto'] },
    { id: 'dsp', layer: 'SDK', file: 'CMSIS-DSP (rfft_fast_f32, Welch)', desc: 'Feature extraction', flash: 18, ram: 4, v: ['product'] },
    { id: 'dfu', layer: 'SDK', file: 'Secure BLE DFU bootloader', desc: 'Signed updates (separate image)', flash: 0, ram: 0, v: ['product'] }
  ];

  /* BLE GATT (custom 128-bit base UUID; 16-bit offsets at bytes 12–13). */
  E.gatt = {
    base: 'A3C80000-6B9E-4F0D-9C52-2F1E0E3A7B10',
    chars: [
      { uuid: '0x0001', name: 'EEG service', type: 'service', props: '—', size: '—', desc: 'Primary service', when: 'all' },
      { uuid: '0x0002', name: 'EEG_DATA', props: 'notify', size: 'MTU − 3', desc: 'Raw frames: header + n samples × channels × 3 bytes', when: 'raw' },
      { uuid: '0x0003', name: 'CONTROL', props: 'write, write w/o resp', size: '1–20', desc: 'Start/stop, mode, data rate, impedance test, marker', when: 'all' },
      { uuid: '0x0004', name: 'STATUS', props: 'read, notify', size: '16', desc: 'State, lead-off bits, battery %, temperature, SD free (proto)', when: 'all' },
      { uuid: '0x0005', name: 'AFE_CONFIG', props: 'read, write', size: '≤ 24', desc: 'AFE register image (validated before apply)', when: 'all' },
      { uuid: '0x0006', name: 'FEATURES', props: 'notify', size: '56', desc: 'Band powers, FAA, artefact and quality flags at 1 Hz', when: 'features' },
      { uuid: '0x0007', name: 'AUX_DATA', props: 'notify', size: 'MTU − 3', desc: 'PPG, EDA, IMU, temperature frames', when: 'aux' },
      { uuid: '0x0008', name: 'TIME_SYNC', props: 'write, notify', size: '12', desc: 'Host ↔ device timestamp exchange (NTP-style)', when: 'all' },
      { uuid: '0x180F', name: 'Battery Service', type: 'service', props: '—', size: '—', desc: 'Battery Level 0x2A19 (read, notify)', when: 'all' },
      { uuid: '0x180A', name: 'Device Information', type: 'service', props: '—', size: '—', desc: 'Model, serial, HW rev 0x2A27, FW rev 0x2A26', when: 'all' },
      { uuid: '0xFE59', name: 'Secure DFU', type: 'service', props: '—', size: '—', desc: 'Nordic buttonless DFU', when: 'dfu' }
    ]
  };

  /* Firmware state machine. */
  E.fsm = {
    states: [
      { id: 'OFF', x: 0, y: 1, desc: 'System OFF / ship mode' },
      { id: 'BOOT', x: 1, y: 1, desc: 'Clocks, SoftDevice, AFE ID check' },
      { id: 'IDLE', x: 2, y: 1, desc: 'Advertising, AFE powered down' },
      { id: 'CONNECTED', x: 3, y: 1, desc: 'AFE standby, settings exchange' },
      { id: 'STREAMING', x: 4, y: 0, desc: 'RDATAC, notifications (and SD on Proto-A)' },
      { id: 'IMPEDANCE', x: 4, y: 2, desc: 'AC lead-off excitation' },
      { id: 'CHARGING', x: 2, y: 2.4, desc: 'AFE off, electrodes isolated' },
      { id: 'LOW_BATT', x: 2, y: -0.4, desc: 'Warn, stop streaming, save log' },
      { id: 'FAULT', x: 1, y: -0.4, desc: 'AFE missing, brown-out, watchdog' }
    ],
    edges: [
      ['OFF', 'BOOT', 'button / charger'], ['BOOT', 'IDLE', 'init OK'], ['BOOT', 'FAULT', 'ID mismatch'],
      ['IDLE', 'CONNECTED', 'connect'], ['CONNECTED', 'IDLE', 'disconnect'], ['CONNECTED', 'STREAMING', 'START'],
      ['STREAMING', 'CONNECTED', 'STOP'], ['CONNECTED', 'IMPEDANCE', 'IMP'], ['IMPEDANCE', 'CONNECTED', 'done'],
      ['IDLE', 'CHARGING', 'VBUS'], ['CHARGING', 'IDLE', 'VBUS removed'], ['IDLE', 'LOW_BATT', '< 3.45 V'], ['LOW_BATT', 'OFF', '< 3.3 V'], ['IDLE', 'OFF', '10 min idle']
    ]
  };
})(window.EEG = window.EEG || {});
