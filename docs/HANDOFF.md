# Engineering handoff

As of 2026-12-16. The lab batch (Proto-B) is close to ordering: the power board is fully routed, the main board has
4 connections left to finish by hand in Pcbnew, and the 3D-printable lab frame fits both boards with about 1 mm to
spare each way. Nothing has been built, flashed or ordered yet.

Read this first, then the README of the area you take over:
[lab-batch electronics](../hardware/lab-batch/README.md), [lab frame](../hardware/lab-frame/README.md),
[workbench](../eeg-glasses-viewer/README.md). Tool setup is in [SETUP.md](SETUP.md); the reasons behind the design are
in [DECISIONS.md](DECISIONS.md).

## The product in one paragraph

Everyday glasses that measure EEG through dry electrodes (two nose pads, two temple domes, a mastoid reference and a
mastoid bias electrode) to estimate mental stress. It is positioned as a wellness device, not a medical device. Two
prototypes lead to the product: Proto-A, an 8-channel ADS1299 research rig that can emulate the product montage, and
the lab batch (Proto-B), product-sized boards in a printed frame that carry the product's own AFE and montage.

## Status

| Workstream | State | Where |
| --- | --- | --- |
| Lab batch schematics | Complete. ERC 0 errors, 1 accepted warning. Netlists match the design data pin for pin (main 318 pins, power 140, jumper 26). | `hardware/lab-batch/{main,power,jumper}` |
| Power board PCB | Routed. 0 open, 0 DRC errors. | `hardware/lab-batch/power` |
| Main board PCB | **4 connections open**, 0 DRC errors, schematic parity 0. | `hardware/lab-batch/main` |
| Flex jumper | 13-way, 0.3 mm pitch, 195 mm, Hirose FH26 at both ends. | `hardware/lab-batch/jumper` |
| Fab outputs | Gerbers, drill, BOM, pick-and-place, assembly PDFs, STEP and GLB, renders. Current for both boards. | `hardware/lab-batch/fab` |
| Lab frame Rev B | Printable STLs on the adopted Wayfarer design. | `hardware/lab-frame/stl` |
| Source industrial design | The Wayfarer-style STEP and STL the frame is built on. | `hardware/source-cad` |
| Product design and workbench | 3D model, BOM, power, embedded and firmware plan, montage, requirements, roadmap. | `eeg-glasses-viewer/` |
| Product AFE choice | Recommended: keep 2× ADS1292R. Final call after lab-batch bring-up. | [AFE decision record](https://claude.ai/artifact/7BpNiBK7RJEuJ2k1P26afG) |
| Firmware | lab-b target fully specified with a generated starter code pack. Nothing compiled or run yet. | Workbench, Embedded tab |

## System

![System overview: two temple boards and the flex jumper](img/system-overview.png)

The right temple does the sensing and the radio. The left temple does power and buffers CH3. The flex across the
brow carries power, I²C and the two analog lines that cross the head: CH3 from the left temple dome, and BIAS to the
left mastoid.

## Lab batch electronics

| Board | Size (mm) | Main parts |
| --- | --- | --- |
| Main (right temple) | 37.5 × 9.0, plus 13 mm snap-off SWD tab | nRF52832 QFN48, 2× ADS1292R (4 EEG channels), BMI270 IMU, TPS7A2030 AFE LDO, charge interlock, electrode input protection |
| Power (left temple) | 36.0 × 9.0, plus 13 mm snap-off USB-C tab | nPM1300 PMIC and charger, reverse-polarity charge input, OPA2333 CH3 buffer and guard, side button, RGB LED |
| Flex jumper | 4.5 × 195 | 13 conductors: VBAT, 1.8 V, I²C, PMIC_INT, CHG_DET, CH3, BIAS. Fail-safe pinout (CHG_DET opposite 1.8 V). |

Build choices:

- **Stackup:** 6 layers, 0.8 mm: F, In1 solid GND, In2 and In3 signal, In4 supply pours, B. Through vias only, 0.35/0.2 mm.
- **Via-in-pad** on GND and supply pins, filled and capped (IPC-4761 type VII).
- **0201 passives** for 41 small parts on the main board.
- **nRF52832 in LDO mode** (no DC/DC inductors), costing about 15 % more MCU supply power. A low-noise local LDO
  feeds the AFEs.
- **Hardware charge interlock:** while a charger is connected, Q601 holds the AFE LDO off, whatever the firmware does
  (but see open issue 1).
- **Snap-off tabs** carry the bench-only parts: Tag-Connect SWD and SPI test pads on the main board, USB-C and I²C
  test pads on the power board.

![Main board, outer face](../hardware/lab-batch/fab/main/renders/main-3d-angled.png)

![Power board, outer face](../hardware/lab-batch/fab/power/renders/power-3d-angled.png)

## Routing: the 4 open connections

Coordinates in mm, board origin at the hinge end, top edge.

| Net | From | To | Note |
| --- | --- | --- | --- |
| AFE_CS2 | U1 pin 15 (P0.12), F, (15.30, 1.90) | CS2 via next to U3, (31.70, 1.40) | About 16 mm along the top strip. If it stays hard, P0.02 and P0.04 on U1's AFE side are free for CS2. |
| AFE_MOSI | U3 pin 19, F, (31.50, 2.58) | MOSI stub at U2 and TP2, (25.2–25.95, 1.5–2.1) | About 6 mm between the two AFEs. |
| IMU_INT1 | U1 pin 7 (P0.05), F, (16.85, 4.65) | U4 pin 4, B, (18.55, 5.76) | Under 2 mm, but the VDD_1V8 fix took the via spots in that corner. |
| GND at D404 | D404 pad 2, B, (36.60, 0.65) | Any GND via | The E_CH4 ESD diode's ground pad sits on a pour patch with no via. A via next to it pushes SWDCLK. |

Every automatic route (grid router, push-aside, group re-route, Freerouting) either found no path or broke more
connections than it made. Finish them in Pcbnew's interactive router in shove mode, then run DRC (target 0 open,
0 errors, parity 0), `tools/tidy_route.py main`, and give the vias a last look.

How the board got here: generator hand routes for the critical parts; 4-layer routing failed; 6 layers finished the
power board; a placement rework took the main board from 37 open to 10; a tidy pass replaced grid stair-steps with
straight and 45° runs (main 2012 → 973 segments, power 1081 → 508); push-aside routing fixed two real faults
(C405's floating ground, the IMU's VDD pin off the 1.8 V supply); the AFE wiring change below removed four long runs
and moving TP2 removed one more.

![Main board, top view](../hardware/lab-batch/fab/main/renders/main-3d-top.png)

## AFE control wiring (changed 2026-11-22)

![AFE control wiring before and after](img/afe-control-wiring.png)

Three long control lines were removed to free routing room. Each change follows the ADS1292R datasheet (TI
SBAS502C), and none loses a function:

- **START** tied low on both AFEs. Firmware sends the START command (08h) to U2, then U3 ("Tie the START pin low to
  control conversions by command", section 8.5.2.4). They start about 10 µs apart; both run on U2's clock, so the
  offset never drifts, and it is negligible at 250–500 samples per second.
- **DRDY2** goes only to test pad TP12. U3 converts in step with U2, so firmware reads U3 right after U2's DRDY.
- **RLDINV of U3** tied to AVDD (the datasheet's rule for an unused RLDINV). U2's bias drive now senses CH1/CH2 only;
  bring-up check BU-L-05b confirms CH3/CH4 common-mode rejection.
- **TP2** (MOSI test pad) moved from the tab to next to U2. P0.02 and P0.04 are now spare.

## Mechanical and CAD

The glasses CAD is current with the electronics: no board outline or part height has changed since the frame was
last generated, so the pockets and the fit check hold.

![Lab frame Rev B](../hardware/lab-frame/renders/assembly.png)

- **Product look:** the Wayfarer-style design in `hardware/source-cad` is both the product shape and the lab
  frame's outer surface. The workbench's product view loads it from `eeg-glasses-viewer/cad/product-frame.json`.
- **Lab frame Rev B** keeps that outer surface and adds everything else on the head side: temples about 2.4 mm
  thicker (about 6.9 mm along the pockets), up to 1.0 mm taller where the pockets need it, pockets closed by 1.0 mm
  inner covers with 2× M1.6 screws, a 0.3 mm flex recess behind the brow, and electrode cups. Print in SLA or MJF
  PA12 (pocket walls are 0.6–1.0 mm).

| Board | Envelope with parts (L × H × D, mm) | Margin to the 38.9 × 10.04 × 4.4 mm temple bay (L / H / D, mm) |
| --- | --- | --- |
| Main | 37.75 × 9.00 × 3.28 | +1.15 / +1.04 / +1.12 |
| Power | 36.25 × 9.00 × 3.43 | +2.65 / +1.04 / +0.97 |

## Firmware

The lab-b target is specified in the workbench's Embedded tab, which generates a starter code pack: bare-metal nRF5
SDK 17.1 with the S132 SoftDevice, GCC, CMake and J-Link; builds `lab_b-debug`, `lab_b-release` (signed BLE DFU) and
`lab_b-selftest`. What the boards require:

- Keep the nRF52832 in LDO mode (DCDCEN = 0); DCC is not connected.
- At boot the nPM1300 runs BUCK1 at 1.8 V; `pmic_init()` sets charge current, VBUS limit and 10 kΩ NTC, and enables
  LDSW1 at 3.0 V for the CH3 buffer (I²C 0x6B).
- AFEs: U2 drives U3's clock (CLK_EN = 1 on U2). Start conversions with the START command, U2 then U3. On AFE_DRDY,
  PPI captures a TIMER1 timestamp, pulls CS1 low and starts the SPI read of U2; the ISR then reads U3 with CS2.
  Both ADS1292R IDs read 0x73.
- Raise AFE_PWR_EN only while CHG_DET is low.

The pin map is in the [lab-batch README](../hardware/lab-batch/README.md#nrf52832-qfn48-pin-map-lab-batch).
Bring-up runs through checks BU-L-01 to BU-L-12 plus BU-L-05b in the workbench.

## Open issues and risks

| # | Issue | Area | What to do |
| --- | --- | --- | --- |
| 1 | **Montage.** The electrode-site literature review ([report](../reports/EEG%20electrode%20sites%20for%20stress%20wearables.md), 2026-12-08) recommends the brow (Fp1/Fp2) as the main EEG site, the nose pads for EOG/ECG, the temples for cross-head alpha and a jaw-EMG index, and a symmetric reference. The lab boards are wired for nose pads + temples against the right mastoid. | System | Team decision before ordering: it changes the electrode inputs, the frame's electrode cups and possibly the main-board placement. |
| 2 | Flex fold path not yet checked on a printed frame. Since 2026-12-16 the pinout fails safe if it mirrors (the main board stays unpowered with the AFE held off), so this only affects whether the first boards power up. | Flex | Paper-strip check on the printed frame before ordering the flex. |
| 3 | 4 main-board connections open. | PCB | Finish in Pcbnew (table above), after 1 and 2. |
| 4 | FH26 FPC dimensions (finger size, width, stiffener thickness) not checked against Hirose's drawing. | Flex | Check before ordering the jumper. |
| 5 | Antenna pi network fitted 0R/DNP. | RF | Tune on a head phantom (BU-D-08). |
| 6 | Only CH1/CH2 feed the RLD common mode. | Analog | Measure CMRR on CH3/CH4 at bring-up (BU-L-05b). |
| 7 | The workbench's temple splay, bend-behind-ear and frame-width fit still use the schematic head even with a head scan loaded. | Workbench | Optional follow-up. |

Resolved on 2026-12-16: the jumper pinout now fails safe (CHG_DET on pin 3 opposite VDD_1V8 on pin 11, PMIC_INT on
pin 5 opposite the unused pin 9; the In4 1.8 V pour by the main-board connector, left without a feed, was removed);
the nPM1300 start-up register table matches Nordic's drivers (two driver writes added), and
R705 became 49.9 kΩ so CHG_DET stays below the nRF52832's 1.8 V supply (1.29–1.77 V over VBUS 4.0–5.5 V).

The full pre-order list is in the [lab-batch README](../hardware/lab-batch/README.md#before-you-order-things-to-verify).

## Next steps

1. Decide the montage (open issue 1). If it changes, update `design.py`, regenerate the schematics, sync the boards
   and re-place the affected inputs before any more routing.
2. Check the flex fold path on a printed frame (open issue 2); the pinout already fails safe.
3. Finish the main-board connections in Pcbnew; DRC 0 open, 0 errors, parity 0; run the tidy pass.
4. Work through the README's "Before you order" list.
5. Fab DFM review: confirm the 6-layer 0.8 mm stackup, filled and capped via-in-pad, and 0201 assembly with the
   chosen fab and assembler.
6. Order boards with assembly and the flex jumper; print the lab frame in SLA or MJF.
7. Bring-up: BU-L-01 to BU-L-12 and BU-L-05b.
8. Lab tests: shorted-input noise, CMRR, dry-electrode recordings on the montage, battery life.
9. Decide the product AFE with the bring-up data.

## Where things are outside this repository

| Item | Link |
| --- | --- |
| Engineering workbench (published copy) | https://claude.ai/artifact/1UjUGNJLtXf7xe1TjvpW9j |
| AFE decision record | https://claude.ai/artifact/7BpNiBK7RJEuJ2k1P26afG |
| Handoff document (editable copy of this file) | https://claude.ai/artifact/WAEfKPPAmUzz31sHteoBZm |
| ADS1292R datasheet used for the wiring change | https://www.ti.com/lit/ds/symlink/ads1292r.pdf |

The claude.ai pages are private to their owner until shared from each page's Share menu.
