# Toolchain setup

Everything here was developed on Windows 11. The board tools call `kicad-cli.exe`, so they expect Windows; the
workbench and the frame renderer run anywhere.

## What each area needs

| Area | Needs | Notes |
| --- | --- | --- |
| Workbench (`eeg-glasses-viewer/`) | Chrome or Edge | No build step. three.js loads from a CDN, so the 3D view needs internet. |
| Lab-batch boards (`hardware/lab-batch/`) | **KiCad 10.0.5** | Open the `.kicad_pro` files in KiCad to view or edit. The Python tools run with KiCad's bundled Python 3.11, which provides `pcbnew` and numpy. |
| Lab frame (`hardware/lab-frame/`) | KiCad's bundled Python + `manifold3d` and `gmsh 4.15.2` | Installed into the git-ignored `tools/.pylib`, see below. Only needed to regenerate the frame; the STLs are committed. |
| Git | Git for Windows | The repo marks STL, STEP, PNG, PDF and ZIP files as binary. |

## KiCad

Install KiCad 10.0.5 for the current user (the default, `%LOCALAPPDATA%\Programs\KiCad\10.0`). The tools find it in
this order: the `KICAD_DIR` environment variable, the KiCad install whose `python.exe` runs the script, then that
default path. Run every tool with KiCad's Python:

```bash
"$LOCALAPPDATA/Programs/KiCad/10.0/bin/python.exe" hardware/lab-batch/tools/drc.py main power
```

That command is also the quickest check that the setup works: it should report main with 4 unconnected items and
power with none, and no DRC errors.

Board files are KiCad's own format: the routed `.kicad_pcb` files are now the source of truth for copper. Never run
`tools/build.py` on them (it regenerates every board from scratch). After a schematic change in `tools/design.py`,
follow the "Regenerating" section of the [lab-batch README](../hardware/lab-batch/README.md#regenerating).

Load and save a board only from its own folder (`main/`, `power/`, `jumper/`): pcbnew writes the `.kicad_pro` next to
the file it saves, and a board saved anywhere else gets KiCad's default design rules written over the real ones.

## Lab frame libraries

```bash
cd hardware/lab-frame
"$LOCALAPPDATA/Programs/KiCad/10.0/bin/python.exe" -m pip install --target tools/.pylib manifold3d gmsh==4.15.2
```

pip's `--target` install leaves out gmsh's DLL: copy `gmsh-4.15.dll` from the gmsh wheel into `tools/.pylib`. The
regeneration steps are in the [lab frame README](../hardware/lab-frame/README.md#regenerate).

## Workbench locally

Opening `eeg-glasses-viewer/index.html` directly works for everything except the bundled Wayfarer CAD, which only
loads over http:

```bash
python -m http.server 8766 --directory eeg-glasses-viewer
```

Then open http://localhost:8766/.

## Not needed

`hardware/lab-batch/tools/freeroute.py` drives Freerouting (a Java autorouter) from a git-ignored `tools/.ext`
folder. It is kept for reference only: Freerouting misreads these boards' pours and via-in-pad. You do not need
Java or Freerouting.

## Shell notes

The commands in the READMEs are written for Git Bash. In PowerShell, replace `"$LOCALAPPDATA/..."` with
`"$env:LOCALAPPDATA\..."` and run the executable with `&`.
