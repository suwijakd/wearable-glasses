# Lab frame (3D-printable), Rev A

A printable glasses frame that houses the lab-batch boards (`../lab-batch`), two pouch cells, the flex jumper and
six dry electrodes. It is a bench and wear-trial fixture, not the product industrial design: the brow is tall so
the 4.5 mm flex can run level behind it, and the temples are 6.6 mm thick.

![assembly](renders/assembly.png)

## Parts (`stl/`, already in print orientation)

| File | Print face on the bed | Notes |
|---|---|---|
| `front.stl` | Front face | Flex channel, hinge lugs and nose-pad arms point up. 151 × 53 × 19 mm |
| `temple_left_tray.stl` | Inner (head) face | Power board + cell. Needs support only under the hinge lug |
| `temple_right_tray.stl` | Inner (head) face | Main board + cell |
| `temple_left_lid.stl` | Outer face | LED holes, two Ø3.1 holes for charge contacts |
| `temple_right_lid.stl` | Outer face | |
| `assembly.stl` | — | Wearing position, for viewing only |

Suggested: PETG or PA12, 0.2 mm layers (0.12 mm for the lids), 3 perimeters, 0.4 mm nozzle. SLA/MJF also works;
holes are drawn at nominal size, so ream the Ø1.7 hinge holes after printing.

## What goes where

- **Right temple:** main board in the front bay, **rotated 180° (antenna edge down)**, connector end toward the hinge,
  resting on foam tape; cell BT1 in the rear bay. CH4 dome in the cup above the ear, REF in the cup on the tip.
- **Left temple:** power board, top edge up, button through the slot in the lower wall; cell BT2 behind it.
  CH3 dome above the ear, BIAS on the tip.
- **Front:** CH1 (left) and CH2 (right) in the nose-pad cups; their leads run up the rim groove into the brow
  channel and through the right hinge to J2. The flex jumper lies in the brow channel (hold it with Kapton tape)
  and enters each temple on the head side of the hinge pin.
- **Electrode cups:** Ø6.2 × 2.5 mm with a Ø1.6 lead hole, sized for 6 mm sintered Ag/AgCl pellets or 6 mm dome
  bases. Change `ELEC_R` / `ELEC_DEPTH` in `tools/gen_frame.py` for other electrodes.
- **Hardware:** 2 × M1.6 × 12 screws as hinge pins (thread into the lower lug), 6 × M1.6 × 4 self-tapping screws
  for the lids, optional elastic strap through the Ø2.2 eyelets on the tips for electrode pressure.

## Checked by the generator

All five parts are single closed solids. In the assembly the front and temples do not intersect, the board
envelopes (37.75 × 9.0 × 3.28 and 36.25 × 9.0 × 3.43 mm) and a 30 × 8.5 × 3.8 mm cell sit in their bays without
touching tray or lid (about 1 mm spare under the lid), and the flex path is about 169 mm against the 180 mm jumper.
Inside width between temples 138 mm, overall width 151 mm.

Not checked: nothing has been printed or fitted. The hinge has no spring and opens about 7° past square by
design; nose-pad position and temple drop follow a mid-size head and are parameters in the script. Board hold-down
is foam tape, not printed clips.

## Regenerate

```bash
"$LOCALAPPDATA/Programs/KiCad/10.0/bin/python.exe" -m pip install --target tools/.pylib manifold3d
```

```bash
"$LOCALAPPDATA/Programs/KiCad/10.0/bin/python.exe" tools/gen_frame.py
```
