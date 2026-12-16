# Decision log

The main design decisions so far, newest first. Dates are when the change was committed. The commit history has the
detail; the READMEs describe the current state.

| Date | Decision | Why |
| --- | --- | --- |
| 2026-12-16 | Fail-safe jumper pinout: CHG_DET on pin 3 opposite VDD_1V8 (11), PMIC_INT on 5 opposite the unused pin 9 | A flex whose fold mirrors the pin order could have swapped CHG_DET and PMIC_INT and defeated the charge interlock; now it leaves the main board unpowered with the AFE held off. |
| 2026-12-16 | R705 49.9 kΩ (was 56 kΩ); nPM1300 start-up table checked against Nordic's drivers, error clear and automatic temperature measurement added | Keep CHG_DET below the 1.8 V GPIO supply; follow the vendor driver's charger start-up. |
| 2026-12-08 | Literature review on electrode sites: brow (Fp1/Fp2) recommended as the main EEG site (a recommendation, not yet a team decision) | Frontal alpha suppression is the one stress marker that holds up in meta-analysis. |
| 2026-12-03 | Source industrial design moved to `hardware/source-cad` with ASCII file names; KiCad location detected instead of hard-coded | So the repository works on another engineer's machine. |
| 2026-11-22 | Simpler AFE control wiring: START tied low on both ADS1292R (start by SPI command 08h, U2 then U3), U3's DRDY to TP12 only, U3's RLDINV to AVDD, TP2 moved next to U2 | Freed routing lanes between the MCU and the AFEs. Each change follows the ADS1292R datasheet (SBAS502C); see [HANDOFF.md](HANDOFF.md#afe-control-wiring-changed-2026-11-22). |
| 2026-11-21 | 6-layer 0.8 mm stackup, via-in-pad (filled and capped) on GND and supplies, 0201 passives | Neither 9 mm wide board could be routed on 4 layers. |
| 2026-11-21 | Main-board placement rework: AFEs rotated 90°, U1 moved 0.35 mm, CHG_DET and PMIC_INT moved to P0.25/P0.26 | SPI pins face the MCU; slow inputs moved off the crowded side. |
| 2026-11-21 | EEG netclass clearance from 0.15 to 0.1 mm | Several electrode inputs could not route at 0.15 mm. Under solder mask, leakage across 0.1 mm is negligible next to MΩ dry electrodes. |
| 2026-11-21 | Workbench renders imported CAD with crease-aware normals; lab-frame temple height additions follow the original edges | The product frame looked wavy. |
| 2026-11-19 | Product AFE: keep 2× ADS1292R (recommended); ADS1299 stays the Proto-A reference | Same noise class as an ADS131M08 at usable gains, with bias drive and lead-off built in. The ADS1299 does not fit a 9 mm board. Final call after bring-up ([decision record](https://claude.ai/artifact/7BpNiBK7RJEuJ2k1P26afG)). |
| 2026-11-18 | Lab frame Rev B on the supplied Wayfarer design; the workbench's product view uses the same design; flex jumper 180 → 195 mm | One shape for the product and the lab. The new frame's flex path is about 178 mm. |
| 2026-11-12 | Review fixes: 100 pF electrode capacitors, J1 pinout reversed, SWD pads on the board body, guard series resistor; first printable frame | The main board mounts rotated 180° in the right temple. Dry electrodes are high impedance. |
| 2026-11-05 | Lab batch Rev A: 2× ADS1292R, rigid boards in the product outlines, nRF52832 QFN48 in LDO mode, separate FH26 flex jumper, snap-off tabs | A quick-turn fab and assembly that still behaves like the product. |
| 2026-11-05 | lab-b firmware target in the workbench's code pack | Firmware for the lab boards without touching the product definition. |
| 2026-10-18 | Firmware stack: bare-metal nRF5 SDK 17.1 + SoftDevice (S140 on the Proto-A nRF52840, S132 on the product nRF52832), GCC, CMake, J-Link | Matches the nRF52 parts in use. |
| 2026-10-17 | Engineering workbench; Proto-A = 8-channel ADS1299 rig (Fp1/Fpz/Fp2 brow bar, nose pads, supra-auricular temples, REF right mastoid, BIAS left mastoid) that can emulate the product montage offline | One place for the model, BOM, power, firmware and plan; Proto-A data can be re-referenced to the product montage. |
| 2026-10-17 | Product AFE kept as a parameter (ADS1299-4 / compact 2×2-channel / ASIC) | A TQFP-64 ADS1299 does not fit an 11 mm temple. |
| 2026-10-17 | Positioned as a wellness device, not a medical device; EEG is a hard requirement | Product owner's requirement. |
