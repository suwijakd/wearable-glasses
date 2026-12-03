# EEG Glasses Workbench

Engineering viewer for the EEG stress-monitoring glasses: a parametric 3D model of the
**Proto-A research rig** and the **everyday product**, with exploded views, part labels,
dimensions and engineering checks, plus BOM, power budget, an embedded-systems section
(electronics, PCB and bare-metal firmware), montage, requirements, risks and a stage-gate roadmap.

## Open it

Double-click `index.html` (Chrome or Edge). No build step is needed. Opened as a file, the product view shows the
parametric frame; to see the bundled Wayfarer CAD (`cad/`), serve the folder instead:

```bash
python -m http.server 8766 --directory eeg-glasses-viewer
```

and open http://localhost:8766/. The published copy is at https://claude.ai/artifact/1UjUGNJLtXf7xe1TjvpW9j
(private to its owner until shared).
The 3D view loads three.js from cdn.jsdelivr.net, so it needs an internet connection;
the document pages work offline.

## What's where

| File | Edit it when you… |
|---|---|
| `data/specs.js` | change parts (BOM fields, mass, cost, status, explode direction), parameters and defaults, electrode montage, power loads, block diagram, assembly steps |
| `data/program.js` | change requirements, risks, roadmap gates and checklists, open decisions, comparison-sensor matrix |
| `js/geometry.js` | change the shape or placement of a part (procedural, mm) |
| `js/viewer.js` | change 3D behaviour: explode, labels, section, measure, analysis (mass/CoG, packaging, clash, contact) |
| `js/imports.js` | change CAD / head-scan import: file parsing, units, alignment, landmark fit, scan raycasting |
| `data/embedded.js` | change the embedded section: MCU and AFE per variant, electrical block diagram, pin map, PPI / IRQ plan, nets and netclasses, stackups, AFE register fields, firmware modules, GATT, build targets, bring-up checklist; `labBatch.fw` holds the extra **lab-b** firmware target (lab batch Rev A boards in `hardware/lab-batch`: QFN48 pin map, 2× ADS1292R clocking, nPM1300 start-up writes, LDO regulator mode) |
| `js/embedded.js` | change the Embedded page: calculators (AFE, BLE throughput, CPU, memory), register images, generated code pack (`board_proto_a.h`, `board_product.h`, or `board_lab_b.h` + `pmic_init.c` for lab-b) |
| `js/ui.js`, `js/app.js` | change panels, pages and wiring |
| `css/app.css` | change the look (light and dark tokens at the top) |

## Conventions

- Units: mm, g, mW, USD. Axes: +X wearer's left, +Y up, +Z forward; origin at the centre of the frame front.
- Part numbers: `<variant code>-<category>-<nn>`, e.g. `PD-EC-03` (product EEG AFE), `PA-EL-08` (prototype mastoid reference).
  Categories: FR frame/housings, OP optics, HG hinges, FS fasteners, EC electronics/sensors, EL electrodes, IC interconnect, PW power, BO BOM-only.
- Spec strings can use `{param}` tokens (e.g. `'{battT} × {battW} × {battL} mm'`), filled from the live parameters.

## Adding a part

1. Add an entry to the variant's `parts` list in `data/specs.js` (copy a similar part).
2. In `js/geometry.js`, create it inside the right builder with `ctx.part('XX-nn', group, { cavity, clash })`
   and add meshes with the `box`, `cyl`, `tube`, `sweep` helpers. Pass `cavity` to include it in the
   packaging check and `clash: true` to include it in the interference check.
3. Add it to an assembly step if it should appear in assembly mode.

Parts with `bomOnly: true` need no geometry.

## Importing CAD and head scans

Open **Import** in the 3D view (or press `I`), or drag a file onto the viewport.

**CAD for a part** (STL or GLB; OBJ and PLY also work). Pick the part, then load the file.
- *Replace envelope*: the CAD becomes the part. Explode, labels, colour modes, x-ray, section,
  measure, STL export and the checks (mass centre, envelope, packaging, clash) all use it.
  A closed CAD solid contributes its volume centroid to the centre of mass.
- *Overlay*: the CAD is drawn in translucent markup orange over the envelope for comparison;
  the checks keep using the envelope and the STL export leaves the overlay out.
- *File coordinates*: **Assembly** matches the STL export (mm, +X wearer's left, +Y up, +Z forward,
  origin at the frame-front centre, worn pose), so an exported part edited in CAD comes back in place.
  **Part group** reads the file in the part's own frame: the untilted frame front, or the hinge
  pivot for temple parts.
- Units are guessed by comparing the file's size with the envelope (GLB is normally metres).
  Offset (mm), rotation (°, XYZ order) and scale fine-tune the placement. A file that lands far
  from its envelope is centred on it automatically; *Centre on envelope* does it on demand.
- Cavities stay parametric: an imported internal part is checked against them, an imported
  housing does not resize them.

**Head scan** (STL, OBJ or PLY). Choose *Head scan* as the target, load the file, then
*Align by landmarks*: click the nasion, the top of the wearer's left ear and the top of the right
ear. The nasion lands on the frame's nose bridge and the ear line orients the head; the panel
reports how far the ear tops miss the temple bends and the frame-to-ear distance the scan implies,
with a button to copy it into the parameters. Offset / rotation / scale stay editable.
While a scan is loaded and *Use for electrode skin gaps* is on, every electrode gap is measured by
a ray from the contact tip along its contact normal (±25 mm) instead of the schematic ellipsoid;
negative means the tip sits under the skin surface. The Checks tab, the inspector and the montage
table say which head the numbers come from, and the 10–20 toggle draws the gap rays.

To try it, `samples/` has a synthetic browline frame front (`sample-frame-front.stl`, assembly
coordinates, drop it on FR-01 of the product) and a synthetic head scan (`sample-head-scan.stl`,
metres, Z-up, rotated and offset like a scanner export; its landmark coordinates are in
`sample-head-scan.landmarks.json`). Both are made up for testing, not measured data.

**Imports live in memory only.** Meshes are held by this browser tab: they are not written to
localStorage, not stored with a published artifact and not shared with collaborators, and a reload
drops them. Only the alignment numbers (mode, units, offset, rotation, scale, landmarks) are
remembered in this browser per file name and size, so loading the same file again restores its
placement. Files up to 300 MB / 4 M triangles are accepted; decimate larger scans first.
Draco- or meshopt-compressed GLB and glTF with external files are not supported.

**Bundled product frame (`cad/`).** When the page is served over http(s), it loads `cad/product-frame.json` (meshes as base64 arrays,
since published artifacts do not serve GLB). These are the uploaded Wayfarer-style design: front, lenses, hinge pins, and temple shells, covers and
tips (the lab frame Rev B temples without the lab-only holes). They replace the Product variant's frame parts like
a CAD import, marked **CAD** in the part list. Front parts follow the procedural hinge pivot and temple parts follow
the temple groups, so they fold and move with the parameters. Remove one in the import panel to see the parametric
part. The parametric electronics stay placeholders (boards from 10 mm behind the hinge), so in x-ray they do not
follow the CAD pockets exactly. From `file://` nothing is loaded. Regenerate with
`hardware/lab-frame/tools/export_workbench.py`.

## Embedded section and code pack

The **Embedded** page covers the electronics, PCB and firmware for both variants: block diagram,
board part lists, pin map with conflict checks, netlist (CSV), KiCad stackups, netclasses and a
`.kicad_dru` rule file, an AFE register configurator, firmware layers with CPU / BLE / memory
budgets, and build targets with a bring-up checklist. The firmware plan is bare metal on the
nRF5 SDK 17.1 with the SoftDevice (S140 on the nRF52840 prototype, S132 on the nRF52832 product),
built with Arm GNU GCC + CMake + Ninja and flashed with J-Link / nrfjprog.

**Download code pack** (top right of the Embedded page) saves a zip with board and AFE headers, the register image,
packet and UUID headers, a `main.c` skeleton, `CMakeLists.txt`, the toolchain file, the linker
MEMORY block and the pin / net / harness CSVs. It is a starting point, not a buildable repo:
copy `sdk_config.h` and the linker SECTIONS from the matching SDK example, and check every register
field and the SoftDevice RAM start against the datasheets and a debug build.

In the Product view the Build tab also offers the **lab-b** targets (`lab_b-debug`, `lab_b-release`,
`lab_b-selftest`) for the lab batch Rev A boards in `hardware/lab-batch`. With one selected, the code pack is
generated for that board: `include/board_lab_b.h` (QFN48 pin map, I²C addresses, PMIC settings; the nRF52832
stays in LDO mode, no DC/DC), the 2× ADS1292R register image from the product's compact AFE settings,
`src/pmic_init.c` (nPM1300 NTC, charge current, VBUS limit, LDSW1 as 3.0 V LDO) and the lab-batch netlist,
harness and bring-up list. The product's own data and targets are unchanged.

## Where your edits are saved

Parameters, power-budget edits, Embedded-page settings (AFE configuration, BLE calculator, build target)
and display settings are saved in this browser.
Part notes, design status, requirement status, firmware module status, bring-up checks, gate checklists
and decisions are saved in this
browser too, or in a shared tracker when the page runs as a published claude.ai artifact.

## Limits

- Geometry is a procedural envelope model for packaging and fit studies, not manufacturing CAD,
  unless you import CAD for a part. Packaging and clash checks compare axis-aligned bounding boxes,
  also for imported meshes.
- The head is a schematic ellipsoid; contact gaps and fit numbers are indicative. Import a head scan
  for measured skin gaps; temple splay and bend-behind-ear still use the schematic head.
- Component values marked "≈" or "-class" are planning estimates. Confirm against datasheets and measurements.
- Firmware flash / RAM sizes, CPU load and BLE throughput are planning estimates; replace them with
  numbers from the map file, a PPK2 and a sniffer as boards come up.
