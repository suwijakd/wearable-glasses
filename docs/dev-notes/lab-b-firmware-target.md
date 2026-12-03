# lab-b firmware target: hand-over (2026-11-05)

> Development note from the session that built this feature, kept as a record of how it works and how it was
> checked. Session-specific details (scratchpad paths, artifact version ids) are historical; the code in
> `eeg-glasses-viewer/` is the current state.

Commit 264165a on main; the workbench was republished afterwards.

## What changed in eeg-glasses-viewer/
- data/embedded.js: `E.labBatch.pins` (pairs) replaced by `E.labBatch.fw` = full lab-b target: mcu (QFN48, BOARD_LAB_B,
  board_lab_b.h, regulator 'ldo'), afeHw (2x ADS1292R, ID 0x73, fCLK 512 kHz, reg SCLK 1 MHz), i2c, pmic (settings +
  init write table), pins, ppi, irqs, builds (lab_b-debug/-release/-selftest), bringup BU-L-01..12, nets, harness.
  gatt and memory reference E.variants.product. E.variants.product itself untouched.
- js/embedded.js: `ctxOf(app, lab)` / `fwCtx(app)` firmware-target context; calc, pinChecks, memUse, modules,
  regImage, defines, commands, gattRows take an optional ctx. Build tab shows a second target group (Product view
  only); code pack, header button and zip name (`-lab-b`) follow the selected target. Boards tab lab section now
  shows the full pin table + pin checks. New lab-only outputs: labBoardDefs, src/pmic_init.c, README notes.
  pinChecks gained: register SCLK <= 2 x fCLK, GPIOTE channel count <= 8.
- css/app.css: `.hint.tgt-l` spacing. README.md: file map + Embedded section mention lab-b.

## Verification (headless Chrome via CDP, scripts in that session's scratchpad)
- 161/161 checks: lab-b targets listed, pin map in board_lab_b.h matches design.py/main.net (19 P0.xx defines),
  no DC/DC enable anywhere (sd_power_dcdc_mode_set(DISABLE) in main.c), U2 CLK_EN=1/U3 0, PDB_RLD 1/0,
  RLDREF_INT=1, ID 0x73, pmic_init.c, zip unzips with include/board_lab_b.h, every tab in both views.
- 0 console errors (only the test server's favicon.ico 404).
- All 12 existing packs (proto x3, product x3 targets x3 AFE options) byte-identical except board.h (adds the
  BOARD_LAB_B branch) and CMakeLists.txt (BOARD doc string, BOARD_$<UPPER_CASE:${BOARD}>).

## Open points
- (Resolved 2026-12-03) afeRegs.compact.idExpect had 0x73 and 0x53 reversed; corrected to 0x73 for the ADS1292R per
  datasheet SBAS502C Table 17.
- Mirrored flex jumper swaps CHG_DET and PMIC_INT: the Q601 interlock gate then sees the PMIC interrupt line, not
  the charger divider. The lab-batch README calls the swaps harmless; firmware note says keep AFE off on PMIC NACK.
- nPM1300 register addresses in pmic.init follow Nordic's driver register map from memory; the two INTEN offsets
  are marked "check offset". Verify all against the nPM1300 PS.
- CHG_DET divider gives up to ~1.97 V at VBUS 5.5 V on a 1.8 V-supplied GPIO (within VDD + 0.3 V, above VDD).
