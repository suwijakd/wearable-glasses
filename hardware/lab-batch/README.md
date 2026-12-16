# Lab batch electronics (Proto-B works-like), Rev A

KiCad 10 projects for the lab-testing batch of the EEG glasses: two rigid boards sized to the
**product temple bays** plus a flex jumper across the brow. They carry the product's compact AFE
(2× ADS1292R, 4 EEG channels + RLD) so the batch measures what the product will measure.

| Folder | Board | Body size | Build |
|---|---|---|---|
| `main/` | Main board, right temple: nRF52832, 2× ADS1292R, BMI270, AFE LDO, electrode inputs | 37.5 × 9.0 mm + 13 mm SWD tab | 6-layer, 0.8 mm, ENIG, both sides populated |
| `power/` | Power board, left temple: nPM1300 PMIC, charge input, CH3 buffer + guard, button, RGB status | 36.0 × 9.0 mm + 13 mm USB-C tab | 6-layer, 0.8 mm, ENIG, both sides populated |
| `jumper/` | Front flex jumper, 13 conductors at 0.3 mm pitch | 4.5 × 195 mm | 1 copper layer polyimide, PI stiffener at both ends |
| `lib/` | Custom symbols (ADS1292R, nPM1300) and footprints (TI RSM land pattern, wire pads, compact test pads, perforation, FPC fingers) | | |
| `fab/` | Gerbers + drill (zip), BOM, pick-and-place, schematic PDF, assembly drawings, STEP/GLB/STL, `fit-check.txt` | | |
| `tools/` | Python generators that produced Rev A (see "Regenerating") | | |

## Status of Rev A

- **Schematics:** complete. ERC: 0 errors; 1 accepted warning (BMI270 SDO strapped to GND for I²C address 0x68).
  The exported netlists match the design data pin for pin (main 318 pins, power 140, jumper 26).
- **PCB placement:** complete, all parts inside the product outlines; snap-off tabs carry the bench-only parts.
- **PCB routing:** autorouted on 6 layers (`tools/autoroute.py` + `tools/finish_route.py`, tidied by
  `tools/tidy_route.py`), on top of the hand
  routes for the RF chain, crystals, nRF52832 supply pins and exposed-pad via grids.
  - **Power board: complete.** 0 unconnected, 0 DRC errors. L702 (BUCK2 inductor, DNP) moved to the left of U7 so
    PM_SW2 routes. Warnings only: 5 courtyard touches in the decoupling clusters and 4 short stubs that carry a
    connection.
  - **Main board: 4 connections open**, 0 DRC errors. Getting here took a placement rework (0201 small passives,
    both AFEs rotated 90° so their SPI pins face the nRF52832, U1 moved 0.35 mm down, slow MCU lines moved to other
    GPIOs), the simpler AFE control wiring below, and `tools/push_route.py`, which pushed other traces aside to
    ground C405 (REF input filter cap; its GND pad sat on an isolated pour patch) and to join BMI270 VDD (U4 pin 5)
    and its decoupling cap C502 to the 1.8 V network. Still open, to finish in Pcbnew's interactive router
    (shove mode):
    - AFE_CS2: U1 pin 15 (P0.12) to the CS2 copper at U3 (via at 31.70, 1.40), about 16 mm along the top strip.
    - AFE_MOSI: U3 pin 19 to the MOSI stub at U2 / TP2 (25.5, 1.5), about 6 mm between the two AFEs.
    - IMU_INT1: U1 pin 7 (P0.05) to U4 pin 4, under 2 mm, but the VDD_1V8 fix took the via spots in that corner.
    - D404 pad 2 (E_CH4 ESD diode) to GND: its pad sits on a pour patch with no via; a via next to it pushes SWDCLK.
    No automatic route exists for any of them as the board stands: each needs neighbouring traces moved by hand.
    If CS2 stays hard, P0.02 and P0.04 (pins 4 and 6, on U1's side facing the AFEs) are now free for it.
  - Tidied: the router's 0.05 mm grid steps are rewritten as straight and 45° runs (main 2012 → 973 track
    segments, power 1081 → 508), with no change in DRC errors or open connections. What is left of the short
    jogs (main 269, power 112, under 0.2 mm) is mostly fine-pitch pin escapes and the short stubs that tie GND
    pour islands to ground. A final look in Pcbnew is still worth it before release, mainly to drop vias the
    router added that hand routing would not need (no via on the signal nets was redundant in the strict
    one-layer sense, so the tidy pass removed none).
  - Schematic ↔ PCB parity: 0 differences on all three projects.
- **Fit:** both boards fit the product temple bay (from `fab/fit-check.txt`, KiCad 3D models):

  | Board | Envelope incl. parts (L × H × D) | Bay 38.9 × 10.04 × 4.4 mm margin |
  |---|---|---|
  | Main | 37.75 × 9.00 × 3.28 mm | +1.15 / +1.04 / +1.12 mm |
  | Power | 36.25 × 9.00 × 3.43 mm | +2.65 / +1.04 / +0.97 mm |

  Length includes ≤ 0.25 mm perforation nubs after snapping the tab (file them flush). Parts without a KiCad 3D
  model use a same-size stand-in body (nRF52832 QFN48, TVS, LDO, SOT-523 FET); the FET stand-in is slightly
  taller than the real part, so the depth figure is conservative. Raytraced views: `fab/<board>/renders/`. To see the boards in the
  frame, import `fab/main/main.glb` / `fab/power/power.glb` in the workbench 3D view (Import → part EC-01 / EC-08,
  Overlay). Board origin (0, 0) is the hinge end, top edge.

### AFE control wiring (changed in Rev A routing)

To free routing lanes between the nRF52832 and the AFEs, the AFE control lines were simplified (ADS1292R
datasheet SBAS502C):
- **START:** tied to GND on both AFEs (U2.16, U3.16). Conversions start with the SPI START command (08h), sent to
  U2 then U3 ("Tie the START pin low to control conversions by command", section 8.5.2.4). The datasheet's own
  multi-device sync uses a shared START pin; with commands the two AFEs start about 10 µs apart. Both run on U2's
  clock (AFE_CLK), so that offset stays fixed, which is negligible against a 2 to 4 ms sample period.
- **DRDY2:** U3's DRDY goes to test pad TP12 only. Firmware reads U2 on AFE_DRDY, then U3; reading U2's 72 bits
  takes longer than the start offset. Check on a scope at bring-up (TP6 vs TP12, BU-L-05).
- **RLDINV of U3:** tied to AVDD, the datasheet's rule for an unused RLDINV. The RLD amplifier on U2 now takes its
  common-mode estimate from CH1/CH2 only. On a head-worn montage the common mode is close to the same at every
  electrode, so the bias drive changes little; check CMRR and mains pickup on CH3/CH4 at bring-up (BU-L-05b).
- **TP2 (MOSI test pad):** moved from the tab to next to U2 (25.5, 1.5).
- P0.02 and P0.04 are now spare.

## Architecture

```
            nose pads CH1/CH2 ──wires──┐                ┌── temple L dome CH3 ── U801A buffer ─┐
 temple R dome CH4, mastoid R REF ──┐  │                │   mastoid L BIAS ◄─────────────────┐ │
                                    ▼  ▼                │                                    │ │
 cell BT1 ─► VBAT ─► U5 TPS7A2030 ─► AVDD 3.0 V ─► U2/U3 ADS1292R ◄─SPI/DRDY─► U1 nRF52832 ─► ANT
                     ▲ EN = AFE_PWR_EN AND NOT CHG_DET (Q601)     │ RLD ─► EEG_BIAS ──jumper──┘ │
                     │                                             └──────────── EEG_CH3 ◄─jumper┘
   [main board, right temple]   ═══ 13-way 0.3 mm flex: VBAT, 1V8, I2C, PMIC_INT, CHG_DET, CH3, BIAS ═══
   [power board, left temple]   cell BT2 (+NTC) ─► U7 nPM1300 ─► BUCK1 1.8 V (VDD_1V8, both boards)
                                charge contacts ─► Q701 (reverse polarity) ─► VBUS     LDO1 3.0 V ─► U801
                                USB-C (tab) ─► VBUS + CC1/CC2                         LED0-2 ─► RGB, SHPHLD ◄─ SW701
```

- **Channels:** CH1 nose L, CH2 nose R (U2), CH3 temple L (buffered, U3), CH4 temple R (U3); all INxN on REF
  (mastoid R). U2 is clock and RLD master (CLKSEL = 1, CLK_EN = 1 drives U3); U3 runs on U2's clock with its
  RLD amp powered down and RLDINV tied to AVDD. Unused IN3 and RLDIN pins tie to AVDD per TI. START is tied low on
  both AFEs (conversions start by SPI command); U3's DRDY goes to TP12 only.
- **Analog supply:** a local 7 µVrms LDO from VBAT next to the AFEs, not the PMIC LDO across the flex.
  **Charge interlock in hardware:** CHG_DET (VBUSOUT divider) switches Q601, which pulls the LDO enable low
  whenever a charger is present, regardless of firmware.
- **Board orientation:** seen from its outer face with the flex end forward, a board is a left-temple board. The
  power board mounts that way in the left temple; the main board mounts in the right temple rotated 180° in its
  plane (antenna edge down), so J1 carries the table below in reverse pin order (J1 pin n = J711 pin 14−n).
  Both connectors sit on the board centre line so the flex runs level across the brow.
- **Jumper pinout (J711 pin order)** is chosen to fail safe. Whether flex finger n meets connector pin n or 14−n at
  the far end is set by how the flex folds through the two hinges (the flex is single-sided, so it cannot simply be
  plugged in reversed), and J1's reversed order assumes one answer. If the real path gives the other: GND and VBAT
  still line up (mirror pairs); CHG_DET (3) lands on the main board's 1.8 V pin and VDD_1V8 (11) on its CHG_DET pin,
  so the main board stays unpowered with Q601 holding the AFE supply off, which is safe and obvious at bring-up;
  PMIC_INT (5) meets the unused conductor (9); SCL/SDA and BIAS/CH3 swap harmlessly. J1 on the main board carries
  the same nets in reverse order (J1 pin n = J711 pin 14−n).

  | Pin | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 |
  |---|---|---|---|---|---|---|---|---|---|---|---|---|---|
  | Net | GND | VBAT | CHG_DET | I2C_SCL | PMIC_INT | EEG_BIAS | GND | EEG_CH3 | (unused) | I2C_SDA | VDD_1V8 | VBAT | GND |

### nRF52832 (QFN48) pin map, lab batch

AFE SPI on P0.12–P0.20 (the package side toward the AFEs, away from the radio-sensitive pins P0.22–P0.31); the
slow AFE_RESET line uses P0.03 on the side facing the AFEs (a static level next to the 32.768 kHz crystal pin).
Both AFEs have START tied low and are started with the SPI START command (0x08), U2 then U3; U3's DRDY goes to TP12
only, since U3 runs on U2's clock and is read right after U2 on AFE_DRDY. That frees P0.02 and P0.04.
CHG_DET and PMIC_INT use P0.25/P0.26 (pins 37/38, the corner nearest the flex connector J1): they are slow
inputs, which Nordic allows on the radio-side pins, and it keeps them out of the routing between the chips.

| Pin | Net | Use | Pin | Net | Use |
|---|---|---|---|---|---|
| P0.25 | CHG_DET | charger present (input) | P0.14 | AFE_SCK | SPIM SCK: register access ≤ 2 × fCLK (≈ 1 MHz on the 512 kHz internal clock), data reads faster |
| P0.26 | PMIC_INT | nPM1300 GPIO0 IRQ | P0.15 | AFE_MOSI | SPIM MOSI |
| P0.05 | IMU_INT1 | BMI270 INT1 | P0.16 | AFE_MISO | SPIM MISO (shared DOUT) |
| P0.06 | I2C_SCL | TWIM (nPM1300 0x6B, BMI270 0x68) | P0.17 | AFE_DRDY | U2 DRDY → GPIOTE/PPI |
| P0.07 | I2C_SDA | TWIM | P0.04 | spare | (was AFE_DRDY2) |
| P0.08 | DBG_GPIO | timing pin (tab TP7) | P0.03 | AFE_RESET | PWDN/RESET, both AFEs |
| P0.02 | spare | (was AFE_START), AIN0 | P0.20 | AFE_PWR_EN | AFE LDO enable request |
| P0.12 | AFE_CS2 | U3 CS (GPIOTE) | P0.21 | NRESET | pin reset |
| P0.13 | AFE_CS1 | U2 CS (GPIOTE) | XL1/XL2, XC1/XC2, ANT | crystals, antenna | |

## Deviations from the product design (deliberate, for a quick-turn lab batch)

| Product (workbench) | Lab batch Rev A | Why |
|---|---|---|
| Rigid-flex HDI main board, nRF52832 WLCSP | Rigid 6-layer 0.8 mm, nRF52832 **QFN48**, through vias only | Standard fab and assembly, quick turn |
| Main board 38 × 7 mm | 37.5 × **9.0** mm (bay is 10.0 mm) | The 6 mm QFN48 needs the width; still fits the bay |
| Hinge flex as part of the board | Separate **13-way 0.3 mm flex jumper** in Hirose FH26 connectors | 0.5 mm-pitch FPC connectors are wider than the board |
| nRF52832 DC/DC (10 µH + 15 nH on DCC) | **Internal LDO** (DCC not connected, 1 µF on DEC4) | No room for the DC/DC loop next to the crystal and RF pins; ≈ +15 % MCU supply power at 1.8 V, so battery-life measurements read slightly pessimistic |
| AFE supply from PMIC LDO1 over the flex | Local TPS7A2030 on the main board; PMIC LDO1 feeds only the CH3 buffer | Lower noise, no analog rail across the hinge |
| Front flex carries CH1/CH2 from the bridge | Nose-pad leads are wires to J2 | Off-board flex can't branch at the bridge |
| — | Snap-off tabs: Tag-Connect TC2030-NL SWD + SPI test pads (main), USB-C + I²C test pads (power); 0R current links R606 (AFE) and R607 (MCU) | Bench access and current measurement; snap off before fitting the temple |

## Before you order: things to verify

These come from manufacturer documents I could read in full (pin tables, reference BOM values, land patterns)
plus engineering judgement where the documents' figures were not readable:

1. **nRF52832 passives on DEC2/DEC3/VDD:** values are Nordic's QFAA reference BOM; the pin each one sits on
   (100 pF on DEC3, DNP on DEC2, 100 nF per VDD pin) follows the usual reading of that schematic. Check against
   Nordic's reference layout files.
2. **nPM1300 capacitor-to-pin mapping:** values from Nordic's reference BOM (9 × 10 µF, 2.2 µF on VBUS,
   1 µF on VBUSOUT, 100 nF on VDDIO). Also confirm LDO1 output limits, the NTC type the cells use (10 k assumed),
   and whether SHPHLD presses raise a host event (the button only reaches the MCU through the PMIC).
3. **Hirose FH26 FPC dimensions:** orientation confirmed (front flip, bottom contact, entry at the actuator); jumper finger
   size (0.17 × 1.6 mm), FPC width (4.5 mm) and contact thickness (0.20 mm with stiffener) need checking
   against the FH26 recommended FPC drawing. The path in the Rev B lab frame (`hardware/lab-frame`, built on the uploaded Wayfarer model) is about 178 mm
   connector to connector; the jumper is 195 mm to leave slack for the two hinge loops.
4. **Antenna:** 2450AT18A100E on a 9 mm board next to the head. The pi network (C113, R101, C114) is fitted
   0R/DNP; tune it on a head phantom (BU-D-08).
5. **ADS1292R VCAP1 (1 µF X7R):** TI warns class-2 dielectrics can be piezoelectric; if head motion shows up,
   try a C0G or tantalum part.
6. **TVS leakage (TPD1E05U06):** with dry-electrode impedance in the MΩ range, nA of leakage becomes mV of
   offset; within the AFE input range, but measure it.
7. **EVQ-P7A side button:** plunger should protrude past the lower board edge; check against the frame.
8. ~~**Flex fold parity and the charge interlock**~~ **Fixed 2026-12-16** by a fail-safe jumper pinout (see "Jumper
   pinout" above): a flex whose fold path mirrors the pin order now leaves the main board unpowered with the AFE
   supply held off, instead of swapping CHG_DET and PMIC_INT. Still worth a paper-strip check of the fold path on the
   printed frame before ordering the flex, so the first boards come up on the first try.
9. ~~**nPM1300 register addresses**~~ **Checked 2026-12-16** against Nordic's Zephyr drivers (charger, regulator, GPIO,
   interrupt) and the charger's devicetree binding: every address and encoding in the lab-b `pmic_init.c` table
   matches, including the two interrupt-enable entries. Two writes the driver makes were added: clear charger errors
   (0x0300) before enabling, and automatic temperature measurement while charging (0x050C).
10. ~~**CHG_DET level**~~ **Changed 2026-12-16:** R705 is now 49.9 kΩ (was 56 kΩ). With R602 (1 MΩ, main board) in
    parallel, CHG_DET is 1.29 V at VBUS 4.0 V and 1.77 V at 5.5 V, so it never exceeds the nRF52832's 1.8 V supply.
    The low end stays above the nRF52832's VIH (0.7 × 1.8 = 1.26 V) and well above Q601's worst-case 1.0 V
    threshold, so the hardware interlock is unaffected. Value change only, same footprint.

## Rev A review changes (2026-11-12)

- Electrode input capacitors C401–C405: 4.7 nF → **100 pF**. Only CH3 is buffered; the other electrodes are dry and
  unbuffered (0.1 to several MΩ), where 4.7 nF would low-pass inside the EEG band and convert electrode-impedance
  mismatch into 50 Hz error. 100 pF keeps the corner above 1.5 kHz even at 1 MΩ.
- J1 pinout reversed and J1/J711 centred (see "Board orientation" above); J2 and J704 lead pads moved next to them.
- SWD test pads TP13–TP15 (SWDIO, SWDCLK, NRESET) on the main board body, so a board can still be recovered after
  the tab is snapped off.
- R802 1 kΩ between the guard amplifier (U801B) and the lead shield, so cable capacitance cannot make it oscillate.

Still open from the review (not changed):
- ~~FH26 cable-entry side~~ **Resolved 2026-11-19:** Hirose lists the FH26 as a front-flip, bottom-contact
  connector, so the flex enters on the actuator side. The actuator sits at the hinge edge, which is where the flex
  comes from, so J1 and J711 stay as placed. The flex's copper fingers must face the board at both ends.
- ADS1292R GPIO1/GPIO2 are left open and default to inputs: set them as outputs in firmware (GPIO register).
- The cells need a 10 kΩ NTC on J713 pin 2, or fit RT701 with a fixed 10 kΩ; with the pin open the charger sees a
  cold cell and will not charge.
- The antenna has only about 3 mm of ground clearance and sits next to J1; expect reduced range until it is tuned.
- Flex supply conductors are 0.15 mm wide: about 1.1 Ω per conductor over 195 mm in ½ oz copper. Fine for these
  currents (≈ 20 mV drop at 20 mA); widen them between the finger areas if you redraw the flex.
- RF matching parts sit closer than their courtyards (≈ 0.25 mm pad gaps): confirm with the assembler.
- No reverse-polarity protection on the cell pads J4/J713.

## Ordering notes

- Stackup: 6-layer 0.8 mm, through vias only: F signal + parts, In1 solid GND, In2 and In3 signals, In4 supply
  pours on a GND background, B signal + parts. Electrode inputs (EEG class) stay on F, In2 or B, next to a GND
  layer; RF stays on F/B. RF feed is 0.2 mm coplanar over In1; recompute width for your fab's stack (ask for
  their 6-layer 0.8 mm build; the In1 dielectric sets the RF width).
- Rules used: 0.09 mm min track/space, 0.2 mm drilled vias on 0.35–0.4 mm pads, 0.2 mm copper to edge, 0.2 mm
  copper to hole, 0.25 mm hole to hole. Netclass clearances: Default and EEG 0.1 mm, RF 0.2 mm, Power 0.12 mm.
  Vias in pads (crystal pads, exposed pads, and GND / supply pads of passives and ICs where the router dropped
  straight to the plane): order filled and capped vias (IPC-4761 type VII). Tenting is not enough for these,
  since solder would wick into the open drills.
- Assembly: both sides populated; 0.4 mm-pitch QFNs, X2SON 1 × 1 mm parts and **0201 passives** on the main
  board (decoupling, filter and pull-up parts, so the two-sided part field leaves room for through vias). Bulk and
  LDO caps, VCAP1, the RF match and the 0R current links stay 0402. Panelize the tabs as-is
  (the perforation is part of the outline); route the panel rails to the tab ends.
- After bring-up on the bench, snap the tab off along the perforation and file the nubs.

## Firmware notes

- Use the LDO regulator (do not enable DCDC: `NRF_POWER->DCDCEN = 0`, or `sd_power_dcdc_mode_set(NRF_POWER_DCDC_DISABLE)`).
- At boot the nPM1300 starts BUCK1 at 1.8 V (VSET1 47 kΩ), BUCK2 off (VSET2 grounded). Set charge current
  (default 32 mA), VBUS limit (default 100 mA), NTC type, and enable LDSW1 as a 3.0 V LDO for the CH3 buffer
  over I²C (0x6B).
- AFEs: U2 CLKSEL tied high → set CLK_EN in CONFIG2 so U2 clocks U3; U3 CLKSEL tied low. Set RLDREF_INT = 1,
  PDB_RLD = 1 on U2 and 0 on U3. ID register reads 0x73 on an ADS1292R. START pins are tied low: send the START
  command (08h) to U2, then U3; read U2 on AFE_DRDY, then U3 (U3's DRDY is only on TP12). Raise AFE_PWR_EN only when
  CHG_DET is low; the hardware interlock enforces it anyway.

## Regenerating

Rev A was generated from `tools/design.py` (parts, values, nets) and `tools/place.py` (placement, critical
routes) with KiCad's own Python:

```bash
"$LOCALAPPDATA/Programs/KiCad/10.0/bin/python.exe" tools/build.py
```

Then route both boards and finish them (the router is a grid A* over F/In2/In3/B with negotiated rip-up; the
finish pass removes leftover vias, ties every GND pour island to In1 and trims dead-end stubs, checking each step
with kicad-cli DRC). A main-board route takes about an hour per round:

```bash
"$LOCALAPPDATA/Programs/KiCad/10.0/bin/python.exe" tools/autoroute.py power
"$LOCALAPPDATA/Programs/KiCad/10.0/bin/python.exe" tools/finish_route.py power
```

After a schematic change in `design.py` on a routed board, do not rebuild: regenerate the schematic and netlist
(`gen_sch.write_board`, `check_netlist.netlist`), then `tools/sync_pcb.py main` sets every pad's net, places new
parts at their `place.py` position and removes copper that no longer belongs, like Pcbnew's "Update PCB from
schematic".

For connections the grid router cannot finish, `tools/push_route.py main` routes each one through other nets' traces
at a cost, removes only the traces it collides with and re-routes them, keeping the result only if DRC improves.
Its ground mode (`push_route.ground`) ties a GND pad on an isolated pour patch to the In1 plane the same way. `push_route.to_net` joins a pad
that sits alone to the nearest copper of its own net. `tools/group_route.py` rips up a group of nets (a bus) and
re-routes them together; on this board it did not help, because the AFE bus is walled in by other nets.

Then tidy the copper (each run of track becomes the fewest straight / 45° segments that clear everything; any
change that DRC flags is put back):

```bash
"$LOCALAPPDATA/Programs/KiCad/10.0/bin/python.exe" tools/tidy_route.py power
"$LOCALAPPDATA/Programs/KiCad/10.0/bin/python.exe" tools/tidy_route.py main
```

```bash
"$LOCALAPPDATA/Programs/KiCad/10.0/bin/python.exe" tools/fab.py
"$LOCALAPPDATA/Programs/KiCad/10.0/bin/python.exe" tools/render.py --3d
```

Load and save boards only from their own folder (`main/`, `power/`): pcbnew writes the `.kicad_pro` next to the
file it saves, and a board loaded from elsewhere saves KiCad's default rules over the real ones.

`build.py` overwrites `main/`, `power/` and `jumper/`. Once you start routing and editing in KiCad, treat the
KiCad files as the source and stop regenerating (or port your changes back into `design.py`/`place.py`).
`tools/freeroute.py` (a Freerouting wrapper) is kept for reference only: Freerouting misreads these boards' pours and
via-in-pad and reports hundreds of false violations, so do not use it here. `tools/render.py <dir>` writes F/B/In2 SVG views for quick review; `tools/render.py --3d` writes the raytraced
top, bottom and angled PNGs into `fab/<board>/renders/`.
