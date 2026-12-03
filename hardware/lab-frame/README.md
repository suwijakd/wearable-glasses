# Lab frame (3D-printable), Rev B

A printable glasses frame for the lab-batch boards (`../lab-batch`), two pouch cells, the flex jumper and six dry
electrodes. Rev B is built on the uploaded Wayfarer-style design (`hardware/source-cad/wayfarer_glasses_print.step`; see that folder's README). The outer surface of
every part is that design. Everything added for the electronics sits on the head side or inside.

![assembly](renders/assembly.png)

## What changed from the uploaded design

The uploaded temples are 4.3 mm thick and 10.7–15.5 mm tall. The board envelopes are 3.28 / 3.43 mm thick and 9.0 mm
wide, and the cell is 3.8 mm thick, so the electronics do not fit as drawn. The generator changes only what it must:

- **Temples, thicker on the head side:** about 2.4 mm is added (more where the inner face bows outward, so the inner
  face is flat along each pocket). The temples are about 6.9 mm thick from just behind the hinge to just behind the
  temple electrode, then blend back into the original ear bend.
- **Temples, taller in two places:** about 1.0 mm more on each edge right behind the hinge, fading out by 48 mm,
  and up to 0.9 mm more at the rear of the cell, fading into the ear bend. The original temple is too low there for a
  9.4 mm board pocket (or 8.9 mm cell pocket) plus walls. The added height follows the direction of the original
  edges, so the outline gets taller without new bumps. Elsewhere the height is unchanged.
- **Pockets:** the pockets open toward the head and are closed by an inner cover. The outer surface has no seam
  and no screws.
- **Front:** adds a 0.3 mm flex recess along the brow's rear face and two nose-pad electrode bosses. The uploaded
  hinge knuckles and Ø1.0 pin holes are kept.

![pockets](renders/temple_left_pockets.png)

*Left temple seen from the head side with the inner cover removed: the power-board pocket next to the hinge (right), the cell pocket behind it, the charge-contact and LED holes through the outer wall.*

## Parts (`stl/`)

| File | Notes |
|---|---|
| `front.stl` | Uploaded front with the flex recess and nose-pad electrode cups (Ø6.2 × 2.5, lead hole, lead groove up the bridge). Exported front face down. |
| `temple_left_shell.stl` | Power board and cell BT2. Side-button slot in the lower wall; LED light holes and two Ø3.1 charge-contact holes through the outer wall. Temple and mastoid electrode cups, lead groove, strap eyelet. |
| `temple_right_shell.stl` | Main board (rotated 180°, antenna edge down) and cell BT1. Electrode cups, groove and eyelet as on the left. |
| `temple_*_cover.stl` | Inner covers, 1.0 mm. Flex slot at the front; 2 × M1.6 screws (one in the divider, one behind the cell). |
| `lens_left.stl`, `lens_right.stl` | The uploaded lenses, optional (demo lenses). |
| `assembly.stl` | Wearing position, for viewing only. |

Shells and covers are in wearing position (the shell's open side faces +X for the left temple). Print the shells
cover side up with supports under the curved outer face. The covers have a 6° kink at the divider, so print them
flat on their pocket side with a little support.

The pocket walls are 0.6–1.0 mm, so SLA or MJF (PA12) is the better choice. FDM with a 0.4 mm nozzle works at
0.12 mm layers but the thinnest walls will be one or two lines.

## What goes where

- **Flex jumper:** runs in the brow recess. At each hinge it passes on the head side of the pin, runs along the
  temple's inner face and enters the pocket through the cover's flex slot. The board's connector end sits 1.4 mm
  behind the pocket front so the flex can turn into it. The path is about 178 mm connector to connector. The jumper is
  now 195 mm (`../lab-batch/tools/gen_jumper.py`), which leaves slack for the two hinge loops: a 90° fold pulls about
  3–4 mm of flex per hinge.
- **Boards:** sit on the cover side of the pocket on foam tape, with 0.8–1.0 mm spare toward the outer wall. The power
  board goes in the left temple in its natural orientation. The main board goes in the right temple rotated 180° in
  its plane.
- **Electrodes:** each cup is Ø6.2 × 2.5 mm with a lead hole, sized for 6 mm pellets or dome bases.
  - Nose pads: CH1 (left), CH2 (right).
  - Temple cups above the ear: CH3 (left), CH4 (right).
  - Mastoid cups on the tips: BIAS (left), REF (right).
  - Leads from the tip run in the inner-face groove to the temple cup, then in a groove under the cover into the
    cell pocket. They pass the cell (0.5 mm spare) and go through the divider notch to the board.
- **Hardware:**
  - 4 × M1.6 × 4 self-tapping screws (covers).
  - Ø1.0 × ~10 mm pins for the hinges (steel pin or paper-clip wire).
  - Optional elastic strap through the Ø2.2 eyelets.

## Checked by the generator (`tools/gen_frame_b.py`)

- All parts are single closed solids. Front and temples do not intersect (0.03 mm³, mesh tolerance, the same as the
  uploaded model). A temple folded 15–90° about the uploaded pin does not hit the front.
- The board envelopes (37.75 × 9.0 × 3.28 and 36.25 × 9.0 × 3.43 mm) and a 30 × 8.5 × 3.8 mm cell sit in their
  pockets without touching shell or cover.
- Thinnest pocket wall: 0.61 mm, at the hinge end of the board pocket.
- Inside width between the temples: 139.5 mm.

Not checked: nothing has been printed or fitted, and the hinge has no spring. The STEP's front has one face that
gmsh cannot mesh (on the left lens rim), so the front is rebuilt from its right half mirrored. The uploaded design
is symmetric, so nothing is lost.

## Regenerate

```bash
"$LOCALAPPDATA/Programs/KiCad/10.0/bin/python.exe" -m pip install --target tools/.pylib manifold3d gmsh==4.15.2
```

pip's `--target` install leaves out gmsh's DLL: copy `gmsh-4.15.dll` from the wheel into `tools/.pylib`.

```bash
"$LOCALAPPDATA/Programs/KiCad/10.0/bin/python.exe" tools/step_bodies.py "../source-cad/wayfarer_glasses_print.step" upload-bodies
```

```bash
"$LOCALAPPDATA/Programs/KiCad/10.0/bin/python.exe" tools/gen_frame_b.py
```

```bash
"$LOCALAPPDATA/Programs/KiCad/10.0/bin/python.exe" tools/export_workbench.py
```

- `step_bodies.py` splits the STEP into `upload-bodies/body_1..5.stl` (temple R, temple L, front, lens L, lens R).
- `upload_model.py` loads them in the project frame. The front's mesh gap is why the front is mirrored.
- `gen_frame_b.py` writes `stl/`.
- `export_workbench.py` writes the product CAD the workbench loads (`../../eeg-glasses-viewer/cad/`).
- `gen_frame.py` is the superseded rectangular Rev A. It is kept for its helpers, and its STLs are in git history.
- `render_stl.py` makes the README renders from the STLs (numpy only; the commands are in its docstring). Rerun it
  after `gen_frame_b.py` so the pictures match the parts.
