# Source CAD: Wayfarer-style frame

The industrial design the project adopted on 2026-11-17. It is both the product look and the outer surface of the
3D-printable lab frame. Treat these files as read-only inputs: everything built on them is generated.

| File | What it is |
|---|---|
| `wayfarer_glasses_print.step` | The design as delivered, as a print-ready STEP: temples, front and lenses as separate bodies, wearing position. The original file name was `glasses_ไฟล์ปริ้น.step` ("print file"). |
| `wayfarer_glasses.stl` | The same design as one mesh (originally `glasses_3D.stl`), used for quick looks. |

Where it is used:

- `hardware/lab-frame/tools/step_bodies.py` splits the STEP into `hardware/lab-frame/upload-bodies/body_1..5.stl`
  (temple R, temple L, front, lens L, lens R). `gen_frame_b.py` builds the lab frame from those bodies.
- `hardware/lab-frame/tools/export_workbench.py` writes the product-frame meshes the workbench shows
  (`eeg-glasses-viewer/cad/product-frame.json`).

Known issue: gmsh cannot mesh one face of the STEP front, so `upload_model.py` mirrors the intact right half of the
front. The design is symmetric, so no shape is lost.
