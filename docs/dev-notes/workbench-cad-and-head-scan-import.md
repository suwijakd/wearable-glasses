# CAD + head-scan import: hand-over (2026-10-17)

> Development note from the session that built this feature, kept as a record of how it works and how it was
> checked. Session-specific details (scratchpad paths, artifact version ids) are historical; the code in
> `eeg-glasses-viewer/` is the current state.

Artifact republished as version 2 (1792250570-fa08) at https://claude.ai/artifact/1UjUGNJLtXf7xe1TjvpW9j.
Files: the stripped index.html, plus css/app.css, data/specs.js, data/program.js, js/util.js, js/geometry.js,
js/viewer.js, **js/imports.js (new)**, js/ui.js, js/app.js. Capabilities db + downloads carried forward.

## What changed in eeg-glasses-viewer/
- js/imports.js (new): parse STL/GLB/OBJ/PLY, units guess, alignment matrix, 3-landmark fit, uniform-grid raycast `rayGap`.
- js/viewer.js: `_attachImports` in load() (replace drops procedural meshes, overlay adds noCheck meshes), exact per-mesh
  part-frame AABB (`partBox`) so tilted/splayed groups don't inflate packaging boxes, `worldBox` (envelope/CoM ignore
  overlays and the selection box), scan object + clipping + landmark/gap-ray fx, contacts raycast to scan when loaded.
- js/app.js: import panel controller, file input, drag-drop, landmark flow, reanalyze without rebuild.
- js/ui.js: import panel, inspector Geometry section, Checks "Electrode contact · head scan" + Imported CAD table, montage column.
- index.html: Import button, hidden file input, js/imports.js, STL/GLTF/OBJ/PLY loaders passed to EEG.start.
- css/app.css: panel styles, --scan token (light/dark), drop overlay.
- README.md: "Importing CAD and head scans" section (in-memory note), samples/ pointer, Limits updated.
- samples/: synthetic sample-frame-front.stl (mm, assembly coords) and sample-head-scan.stl (metres, Z-up, yawed, offset) + landmarks JSON.

## Verification (headless Chrome via CDP)
- No-import check fingerprint (mass, CoG, nose load, cavities, clashes, contacts, folded/worn envelope, fit, all label
  anchors, both variants) is byte-identical to the previously published code.
- 39-step functional run, 0 console errors: FR-01 import via file input; explode/labels/colour/x-ray/section/measure/
  click-select on the CAD; overlay keeps checks at baseline and is left out of the STL export; EC-03 round-trip keeps
  cavity clearance 0.95 mm exactly; an oversize EC-03 is flagged (cavity fail + 2 clashes + live requirement);
  head scan via drag-drop (units m guessed), landmark alignment (nasion error 0.01 mm), frame-to-ear suggestion,
  proto + product, exports, removal restores baseline exactly, alignment restored on re-load.
- Ellipsoid validation: schematic head imported as a scan gives ray gaps within 0.026 mm of the analytic gaps.
- Browser pane: GLB (metres, nested transforms), OBJ, PLY, point-cloud PLY / .step / empty STL errors.
