# Wearable EEG glasses

Engineering work for everyday glasses that measure EEG through dry electrodes to estimate mental stress. It is a
wellness device, not a medical device. This repository holds the electronics (KiCad), the 3D-printable lab frame,
the adopted industrial design, and an engineering workbench that models the product.

![Lab frame Rev B](hardware/lab-frame/renders/assembly.png)

## Where the project stands (2026-12-16)

The **lab batch** (Proto-B: product-sized boards in a printed frame) is close to ordering.

- **Power board:** routed, 0 DRC errors.
- **Main board:** 4 connections left to finish by hand in Pcbnew, 0 DRC errors.
- **Schematics:** complete, and they match the boards.
- **Fab outputs:** generated and current.
- **Lab frame:** fits both boards with about 1 mm to spare.
- **Lab-b firmware:** specified in the workbench, but nothing has been built, flashed or ordered yet.

**Start with [docs/HANDOFF.md](docs/HANDOFF.md)**: status, system overview, the open connections, open issues and
next steps, with figures.

## Repository map

| Folder | What it is | Start here |
| --- | --- | --- |
| [`docs/`](docs/) | Handoff, toolchain setup, decision log, development notes | [HANDOFF.md](docs/HANDOFF.md), [SETUP.md](docs/SETUP.md), [DECISIONS.md](docs/DECISIONS.md) |
| [`hardware/lab-batch/`](hardware/lab-batch/) | Lab batch Rev A electronics: main board (right temple), power board (left temple), 13-way flex jumper. KiCad 10 projects, fab outputs, Python tools that generate, route and check the boards | [README](hardware/lab-batch/README.md) |
| [`hardware/lab-frame/`](hardware/lab-frame/) | 3D-printable lab frame Rev B: STLs, renders, the generator built on the source design | [README](hardware/lab-frame/README.md) |
| [`hardware/source-cad/`](hardware/source-cad/) | The adopted Wayfarer-style industrial design (STEP and STL), read-only input | [README](hardware/source-cad/README.md) |
| [`reports/`](reports/), [`research_notes/`](research_notes/) | Literature review on EEG electrode sites for a stress wearable (2026-12-08): recommends the brow as the main EEG site | [Report](reports/EEG%20electrode%20sites%20for%20stress%20wearables.md) |
| [`eeg-glasses-viewer/`](eeg-glasses-viewer/) | Engineering workbench: parametric 3D model of Proto-A and the product, BOM, power budget, embedded electronics and firmware (with a code-pack generator, including the lab-b target), montage, requirements, roadmap | [README](eeg-glasses-viewer/README.md) |

## Quick start

- **Look at the boards:** open `hardware/lab-batch/main/main.kicad_pro` or `power/power.kicad_pro` in KiCad 10.0.5,
  or the renders in `hardware/lab-batch/fab/*/renders/`.
- **Check the toolchain:** `"$LOCALAPPDATA/Programs/KiCad/10.0/bin/python.exe" hardware/lab-batch/tools/drc.py main power`
  should report main with 4 unconnected items, power with none, and no errors. Setup details:
  [docs/SETUP.md](docs/SETUP.md).
- **Open the workbench:** double-click `eeg-glasses-viewer/index.html`, or serve the folder to see the bundled
  frame CAD (`python -m http.server 8766 --directory eeg-glasses-viewer`).
- **Print the frame:** `hardware/lab-frame/stl/`, SLA or MJF PA12 (walls are 0.6–1.0 mm).

## Next steps

1. Decide the electrode montage: the [literature review](reports/EEG%20electrode%20sites%20for%20stress%20wearables.md)
   recommends the brow as the main site, and the lab boards are wired for nose pads and temples.
2. Check the flex fold path on a printed frame; the jumper pinout already fails safe if it mirrors.
3. Finish the main board's open connections in Pcbnew ([table](docs/HANDOFF.md#routing-the-4-open-connections)), then
   the [pre-order checks](hardware/lab-batch/README.md#before-you-order-things-to-verify).
4. Fab DFM review (6-layer 0.8 mm, filled and capped via-in-pad, 0201 assembly), then order boards, flex and frame.
5. Bring-up and lab tests; then decide the product AFE.

## Conventions

- Units are mm unless stated. The board origin is the hinge end, top edge. The workbench uses +X wearer's left, +Y up,
  +Z forward.
- `hardware/lab-batch/tools/design.py` and `place.py` define parts, nets and placement. The routed `.kicad_pcb` files
  are the source of truth for copper; never regenerate them with `build.py`.
- Commit generated outputs (fab files, renders, STLs) together with the change that produced them, so the
  repository always matches its pictures.
