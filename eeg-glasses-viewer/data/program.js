/* ==========================================================================
   EEG Glasses — programme data (requirements, risks, roadmap, sensors)
   --------------------------------------------------------------------------
   Requirements with a `live` key are evaluated by the viewer from the model
   (mass, nose load, battery life, packaging, fit). Everything else is
   tracked by status in the Requirements page.
   Standards are cited as planning guidance for a general-wellness product —
   confirm applicability with your regulatory/test lab.
   ========================================================================== */
(function (EEG) {
  'use strict';

  EEG.requirements = [
    { id: 'REQ-SIG-01', area: 'Signal', text: 'EEG channel count', target: { proto: '8 ch + REF + BIAS', product: '4 ch + REF + BIAS' }, method: 'Inspection', live: 'channels', gate: 'G1' },
    { id: 'REQ-SIG-02', area: 'Signal', text: 'Input-referred noise, inputs shorted, 0.5–45 Hz', target: { proto: '≤ 1.0 µVrms', product: '≤ 1.5 µVrms' }, method: 'Test — 60 s shorted-input recording', gate: 'G1' },
    { id: 'REQ-SIG-03', area: 'Signal', text: 'Electrode–skin impedance (dry) 5 min after donning, for ≥ 80 % of users', target: { proto: '≤ 500 kΩ @ 10 Hz', product: '≤ 500 kΩ @ 10 Hz' }, method: 'Test — impedance spectroscopy, n ≥ 20', gate: 'G2' },
    { id: 'REQ-SIG-04', area: 'Signal', text: 'Common-mode rejection at 50/60 Hz with bias drive', target: { proto: '≥ 100 dB', product: '≥ 90 dB' }, method: 'Test — common-mode injection', gate: 'G1' },
    { id: 'REQ-SIG-05', area: 'Signal', text: 'Sampling and cross-sensor synchronisation', target: { proto: '250 SPS, 24-bit; jitter ≤ 1 ms across EEG/PPG/EDA/trigger', product: '250 SPS, 24-bit' }, method: 'Test — sync pulse on all inputs', gate: 'G1' },
    { id: 'REQ-SIG-06', area: 'Signal', text: 'Per-channel contact quality reported to the app', target: { proto: '≥ 1 Hz', product: '≥ 1 Hz, user-visible' }, method: 'Demo', gate: 'G2' },
    { id: 'REQ-SIG-07', area: 'Signal', text: 'Usable data while walking (artefact-flagged epochs retained)', target: { proto: '≥ 60 %', product: '≥ 70 %' }, method: 'Test — walking protocol with IMU', gate: 'G3' },
    { id: 'REQ-ALG-01', area: 'Algorithm', text: 'Stress detection vs. reference (leave-one-subject-out)', target: { proto: 'Report AUC, EEG-only vs. multimodal', product: 'AUC ≥ 0.75 with product montage' }, method: 'Analysis — Proto-A study', gate: 'G1' },
    { id: 'REQ-MEC-01', area: 'Mechanical', text: 'Total mass', target: { proto: '≤ 110 g (strap-supported)', product: '≤ 45 g' }, method: 'Measure — scale', live: 'mass', gate: 'G2' },
    { id: 'REQ-MEC-02', area: 'Mechanical', text: 'Static load on the nose pads', target: { proto: '≤ 40 g', product: '≤ 25 g (about what a typical acetate frame puts on the nose)' }, method: 'Analysis + wear trial', live: 'noseLoad', gate: 'G2' },
    { id: 'REQ-MEC-03', area: 'Mechanical', text: 'Internal packaging: every component fits its cavity with clearance', target: { proto: '≥ 0.3 mm', product: '≥ 0.3 mm (cells: swell gap)' }, method: 'Analysis — viewer packaging check', live: 'packaging', gate: 'G2' },
    { id: 'REQ-MEC-04', area: 'Mechanical', text: 'Fit: temple bend lands behind the ear top; temple meets head', target: { proto: 'bend 0–6 mm behind ear', product: 'bend 0–6 mm behind ear; 2 sizes cover head breadth 140–165 mm' }, method: 'Analysis + fit trial', live: 'fit', gate: 'G2' },
    { id: 'REQ-MEC-05', area: 'Mechanical', text: 'Hinge endurance with flex continuity', target: { proto: '≥ 2 000 cycles', product: '≥ 10 000 cycles (ISO 12870 endurance test as baseline)' }, method: 'Test — hinge cycler + continuity log', gate: 'G3' },
    { id: 'REQ-MEC-06', area: 'Mechanical', text: 'Electrode contact force per site (comfort for all-day wear)', target: { proto: '0.2–0.8 N', product: '0.2–0.5 N' }, method: 'Test — force gauge + 8 h wear trial', gate: 'G2' },
    { id: 'REQ-MEC-07', area: 'Mechanical', text: 'Sweat and splash ingress', target: { proto: '—', product: 'IP54; electrodes pass 48 h artificial-sweat soak' }, method: 'Test — IEC 60529, sweat soak', gate: 'G3' },
    { id: 'REQ-PWR-01', area: 'Power', text: 'Battery life in default mode', target: { proto: '≥ 8 h (one study day)', product: '≥ 16 h (waking day)' }, method: 'Analysis → measured', live: 'battLife', gate: 'G2' },
    { id: 'REQ-PWR-02', area: 'Power', text: 'Charge time 0 → 80 %', target: { proto: '≤ 2 h', product: '≤ 60 min' }, method: 'Test', gate: 'G3' },
    { id: 'REQ-SAF-01', area: 'Safety', text: 'Skin-contact materials biocompatible', target: { proto: 'Supplier declarations', product: 'ISO 10993-5, -10, -23; Ni release per EN 1811' }, method: 'Test — accredited lab', gate: 'G4' },
    { id: 'REQ-SAF-02', area: 'Safety', text: 'No recording while charging (hardware interlock)', target: { proto: 'Charger present → AFE supply off', product: 'Charger present → AFE off, electrodes isolated' }, method: 'Inspection + test', gate: 'G2' },
    { id: 'REQ-SAF-03', area: 'Safety', text: 'DC current through any electrode (incl. lead-off detect)', target: { proto: '≤ 10 µA', product: '≤ 10 µA (IEC 60601-1 BF value used as design guide)' }, method: 'Test — leakage meter', gate: 'G3' },
    { id: 'REQ-SAF-04', area: 'Safety', text: 'Cell safety and skin-surface temperature', target: { proto: 'Protected cell; ≤ 41 °C surface', product: 'IEC 62133-2 + UN 38.3 cells; ≤ 41 °C surface in charge and use' }, method: 'Test — thermocouples', gate: 'G3' },
    { id: 'REQ-RF-01', area: 'RF / EMC', text: 'Radio and EMC compliance', target: { proto: 'Pre-certified module', product: 'FCC 15.247 / ETSI EN 300 328; EN 301 489-1/-17; RF-exposure assessment for head-worn use' }, method: 'Test — pre-scan at EVT', gate: 'G4' },
    { id: 'REQ-RF-02', area: 'RF / EMC', text: 'ESD on electrodes and contacts without damage', target: { proto: '±4 kV contact', product: '±8 kV contact (IEC 61000-4-2)' }, method: 'Test', gate: 'G3' },
    { id: 'REQ-REG-01', area: 'Regulatory', text: 'Wellness positioning: no disease or diagnostic claims', target: { proto: 'Research use only labelling', product: 'Claims reviewed against general-wellness guidance before launch' }, method: 'Review', gate: 'G4' },
    { id: 'REQ-DAT-01', area: 'Data', text: 'EEG treated as sensitive personal data', target: { proto: 'Pseudonymised study data, ethics approval', product: 'On-device features by default; encrypted BLE; consent-based upload' }, method: 'Review', gate: 'G3' },
    { id: 'REQ-USE-01', area: 'Usability', text: 'Don-and-go: valid signal without gel or skin prep', target: { proto: '≤ 3 min', product: '≤ 60 s' }, method: 'Test — usability study', gate: 'G2' },
    { id: 'REQ-USE-02', area: 'Usability', text: 'Prescription-lens compatible', target: { proto: '—', product: 'Standard groove; optician can glaze' }, method: 'Inspection', gate: 'G3' }
  ];

  EEG.reqStatuses = ['Not started', 'In progress', 'Pass', 'Fail', 'N/A'];

  /* Risk register — severity (S) and likelihood (L) on 1–5. */
  EEG.risks = [
    { id: 'RSK-01', title: 'Dry contact through hair at temple and mastoid', cause: 'Hair, skin oil, low contact force', effect: 'High impedance, noisy or dropped channels', s: 4, l: 4,
      mitigation: 'Comb electrodes on Proto-A; product sites on hair-sparse skin; contact-quality feedback in the app; two frame sizes.', parts: ['EL-07', 'EL-09', 'EL-03', 'EL-05'] },
    { id: 'RSK-02', title: 'Motion and muscle artefacts', cause: 'Electrode micro-motion, jaw clenching (temporalis EMG), walking', effect: 'False stress detections', s: 4, l: 4,
      mitigation: 'Active electrodes, spring preload, IMU-based artefact flags, EMG-band rejection, avoid sites over the temporalis belly.', parts: ['EC-04', 'EC-11'] },
    { id: 'RSK-03', title: 'EOG contamination of nasal and frontal channels', cause: 'Blinks and saccades near the eyes', effect: 'Corrupted frontal alpha features', s: 3, l: 5,
      mitigation: 'Use blink rate as a feature; regress EOG using Fpz/nasal channels; validate on Proto-A.', parts: ['EL-01', 'EL-02', 'EL-03'] },
    { id: 'RSK-04', title: 'BLE radio coupling into the AFE', cause: '2.4 GHz bursts demodulated at the inputs', effect: 'Periodic artefacts at the connection interval', s: 3, l: 3,
      mitigation: 'RC filters at inputs, shielded flex, antenna at the far end, schedule radio events between samples.', parts: ['EC-06', 'EC-07'] },
    { id: 'RSK-05', title: 'Flex fatigue at the hinge', cause: 'Repeated fold cycles', effect: 'Intermittent channels, dead unit', s: 4, l: 3,
      mitigation: 'Single-layer RA-copper dynamic sections, large bend radius, hinge cycling from Proto-B.', parts: ['IC-01', 'HG-03', 'HG-04'] },
    { id: 'RSK-06', title: 'AFE package does not fit the temple', cause: 'TQFP-64 (12 × 12 mm) vs. ≈ 9 mm cavity height', effect: 'Bulky temple or noisier AFE', s: 3, l: 4,
      mitigation: 'Bench-compare compact AFE noise against dry-electrode noise early (Proto-B); keep the packaging check green.', parts: ['EC-03', 'EC-01'] },
    { id: 'RSK-07', title: 'Cell swelling or heat next to the skin', cause: 'Ageing, over-charge, high charge current', effect: 'Housing damage, burn hazard', s: 5, l: 2,
      mitigation: '≥ 0.3 mm swell gap, protected cells, NTC monitoring, ≤ 1C charge, certified cells.', parts: ['PW-01', 'PW-02'] },
    { id: 'RSK-08', title: 'Nose pressure and imbalance reduce daily wear', cause: 'Front-heavy mass distribution', effect: 'Users stop wearing the device', s: 3, l: 3,
      mitigation: 'Cells toward the rear of the temples, track centre of mass and nose load in the viewer, 8 h wear trials.', parts: ['PW-01', 'PW-02', 'FR-01'] },
    { id: 'RSK-09', title: 'Skin irritation or allergy', cause: 'Nickel, silver ions, silicone additives', effect: 'Adverse events, returns', s: 4, l: 2,
      mitigation: 'ISO 10993 testing, nickel-free contact metals, specified gold thickness over a nickel-free barrier.', parts: ['EL-01', 'EL-03', 'HG-01'] },
    { id: 'RSK-10', title: 'Stress model does not generalise', cause: 'Individual differences, circadian and caffeine effects', effect: 'Low accuracy in the field', s: 5, l: 4,
      mitigation: 'Proto-A study with references, leave-one-subject-out evaluation, per-user baseline calibration.', parts: [] },
    { id: 'RSK-11', title: 'Electrode corrosion from sweat', cause: 'Ag/AgCl degradation, galvanic couples between metals', effect: 'Drift, rising impedance', s: 3, l: 3,
      mitigation: 'Same contact chemistry at every site, sweat-soak tests, replaceable pads.', parts: ['EL-04', 'EL-06'] },
    { id: 'RSK-12', title: 'Recording while connected to a charger or PC', cause: 'Mains-referenced supply in contact with the head', effect: 'Shock hazard, mains interference', s: 5, l: 2,
      mitigation: 'Charge interlock (REQ-SAF-02); opto-isolated trigger on Proto-A; charge only when folded.', parts: ['PW-03', 'EC-15', 'EC-14'] },
    { id: 'RSK-13', title: 'Claims drift into medical territory', cause: 'Marketing references anxiety or disorders', effect: 'Device regulated as medical', s: 4, l: 2,
      mitigation: 'Claims review gate; wellness language only; keep REQ-REG-01 open until launch.', parts: [] }
  ];

  /* Stage-gate roadmap. */
  EEG.phases = [
    { id: 'G0', name: 'Concept & feasibility', variant: 'proto',
      goal: 'Lock the use case and wellness claims, test electrode materials, freeze the Proto-A design.',
      items: [
        { id: 'G0-1', text: 'Product brief v0.1 with wellness-only claims' },
        { id: 'G0-2', text: 'Electrode coupons on 5 volunteers: impedance vs. time for Au, Ag/AgCl, conductive silicone' },
        { id: 'G0-3', text: 'Montage hypothesis: candidate sites and expected features' },
        { id: 'G0-4', text: 'Proto-A architecture and BOM frozen (this viewer)' },
        { id: 'G0-5', text: 'Study protocol draft: stressor tasks, references, self-report' },
        { id: 'G0-6', text: 'Ethics / IRB submission for human-subject data' }
      ], exit: 'Protocol approved and Proto-A design frozen.' },
    { id: 'G1', name: 'Proto-A research rig', variant: 'proto',
      goal: 'Build 3–5 rigs, verify the signal chain, run the montage study.',
      items: [
        { id: 'G1-1', text: 'Shorted-input noise ≤ 1 µVrms on all 8 channels' },
        { id: 'G1-2', text: 'Cross-sensor sync jitter ≤ 1 ms (trigger, EEG, PPG, EDA)' },
        { id: 'G1-3', text: 'Pilot n = 5: data-quality report (impedance, artefact rate)' },
        { id: 'G1-4', text: 'Main study n ≈ 20–30 with ECG-HRV and wrist-EDA references' },
        { id: 'G1-5', text: 'Offline re-referencing: emulate product montage from recorded sites' },
        { id: 'G1-6', text: 'Model baseline: EEG-only vs. multimodal, leave-one-subject-out AUC' }
      ], exit: 'Product montage reaches the AUC target with EEG alone, or a documented decision to add PPG.' },
    { id: 'G2', name: 'Proto-B looks-like / works-like', variant: 'product',
      goal: 'Integrated 4-channel electronics in the real temple form factor.',
      items: [
        { id: 'G2-1', text: 'AFE down-select: noise vs. package vs. power, packaging check green' },
        { id: 'G2-2', text: 'Rigid-flex main board and hinge flex built' },
        { id: 'G2-3', text: 'Hinge flex ≥ 2 000 cycles without continuity loss' },
        { id: 'G2-4', text: 'Measured battery life vs. model within 15 %' },
        { id: 'G2-5', text: 'Wear trial: 10 users × 8 h, comfort and nose load' },
        { id: 'G2-6', text: 'Charge interlock implemented and tested' }
      ], exit: 'Works-like unit records the product montage with acceptable quality on 10 users.' },
    { id: 'G3', name: 'EVT', variant: 'product',
      goal: 'Engineering validation on soft-tooled parts.',
      items: [
        { id: 'G3-1', text: 'RF pre-scan (EN 300 328 / FCC 15.247) and antenna tuning on head phantom' },
        { id: 'G3-2', text: 'ESD ±8 kV contact on electrodes and charge pads' },
        { id: 'G3-3', text: 'Hinge cycling ≥ 10 000 with flex continuity' },
        { id: 'G3-4', text: 'Sweat soak and IP54' },
        { id: 'G3-5', text: 'Skin-surface temperature ≤ 41 °C in charge and use' },
        { id: 'G3-6', text: 'DFM review with molder; tolerance stack for electrode protrusion' },
        { id: 'G3-7', text: 'Firmware: on-device features, OTA update, contact-quality UI' }
      ], exit: 'All EVT tests pass or have accepted corrective actions.' },
    { id: 'G4', name: 'DVT', variant: 'product',
      goal: 'Design validation on production-intent tooling.',
      items: [
        { id: 'G4-1', text: 'ISO 10993 biocompatibility reports for skin-contact parts' },
        { id: 'G4-2', text: 'IEC 62368-1, IEC 62133-2, UN 38.3 reports' },
        { id: 'G4-3', text: 'Radio certification (FCC / CE RED and target markets)' },
        { id: 'G4-4', text: 'Field trial n ≥ 50 for 2 weeks' },
        { id: 'G4-5', text: 'Claims review signed off (wellness)' },
        { id: 'G4-6', text: 'Reliability: drop, temperature-humidity, sweat cycling' }
      ], exit: 'Design validated and certified.' },
    { id: 'G5', name: 'PVT → mass production', variant: 'product',
      goal: 'Production line, test fixtures and yield.',
      items: [
        { id: 'G5-1', text: 'End-of-line fixture: electrode continuity, AFE noise, RF power, charge' },
        { id: 'G5-2', text: 'Golden samples and limit samples' },
        { id: 'G5-3', text: 'First-pass yield ≥ 95 %' },
        { id: 'G5-4', text: 'Packaging, charging case, quick-start guide' },
        { id: 'G5-5', text: 'Service and repair plan (pads and tips replaceable)' }
      ], exit: 'Ramp to volume.' }
  ];

  /* Open design decisions. */
  EEG.decisions = [
    { id: 'DEC-01', q: 'Product EEG AFE', options: ['ADS1299-4 class', 'Compact 2-ch ×2', 'Custom / neuro ASIC'], note: 'Drives temple height, noise and battery life. Use the packaging check and power page.', phase: 'G2' },
    { id: 'DEC-02', q: 'Frontal contact on the product', options: ['Nose pads only', 'Add brow contact', 'Decide after Proto-A'], note: 'Proto-A tells you whether Fp1/Fp2 add enough to justify a brow contact.', phase: 'G1' },
    { id: 'DEC-03', q: 'Electrode contact material', options: ['Au-plated', 'Sintered Ag/AgCl', 'Conductive silicone'], note: 'Balance impedance stability, sweat durability and cost.', phase: 'G0' },
    { id: 'DEC-04', q: 'Reference site', options: ['Mastoid R', 'Linked mastoids', 'Nasal'], note: 'Proto-A records against mastoid R, so the others can be re-computed offline.', phase: 'G1' },
    { id: 'DEC-05', q: 'Add PPG to the product?', options: ['EEG only', 'EEG + PPG'], note: 'Only if fusion gain on Proto-A beats the cost, power and complexity.', phase: 'G1' },
    { id: 'DEC-06', q: 'Charging method', options: ['Magnetic contacts', 'USB-C on temple', 'Charging case'], note: 'Contacts must sit in the non-skin zone and be isolated when not charging.', phase: 'G2' },
    { id: 'DEC-07', q: 'Temple closure', options: ['Screws', 'Laser weld', 'Snap + adhesive'], note: 'Screws for EVT serviceability; weld for DVT sealing.', phase: 'G3' }
  ];

  /* Prototype comparison-sensor matrix. role: candidate | reference | context */
  EEG.sensors = [
    { name: 'EEG (8 ch)', where: 'Brow, nose pads, temples; ref/bias on mastoids', signal: 'Biopotential 0.5–45 Hz', features: 'Frontal alpha asymmetry, alpha suppression, beta/alpha, theta/beta, high-beta', rate: '250–500 SPS', role: 'candidate', product: 'Yes (4 ch)' },
    { name: 'EOG (derived)', where: 'Fpz / nose pads', signal: 'Eye potentials', features: 'Blink rate and duration, saccade rate', rate: 'from EEG', role: 'candidate', product: 'Yes (derived)' },
    { name: 'PPG', where: 'Left temple contact zone', signal: 'Blood-volume pulse', features: 'HR, HRV (RMSSD, SDNN), pulse amplitude', rate: '25–100 Hz', role: 'candidate', product: 'Decision DEC-05' },
    { name: 'EDA', where: 'Forehead pair on brow bar', signal: 'Skin conductance', features: 'SCL, SCR count and amplitude', rate: '4–32 Hz', role: 'candidate', product: 'Unlikely' },
    { name: 'Skin temperature', where: 'Right temple contact zone', signal: 'Temperature', features: 'Slow trend (vasoconstriction)', rate: '1 Hz', role: 'context', product: 'Optional' },
    { name: 'IMU', where: 'Left pod', signal: 'Acceleration, rotation', features: 'Artefact flags, activity, posture', rate: '100 Hz', role: 'context', product: 'Yes' },
    { name: 'ECG chest strap', where: 'Chest (off-glasses)', signal: 'ECG R-R intervals', features: 'Gold-standard HRV', rate: '1 kHz / RR', role: 'reference', product: '—' },
    { name: 'Wrist EDA band', where: 'Wrist (off-glasses)', signal: 'Skin conductance', features: 'Reference sympathetic arousal', rate: '4 Hz', role: 'reference', product: '—' },
    { name: 'Salivary cortisol', where: 'Sample tubes', signal: 'Endocrine', features: 'Pre/post stressor response', rate: '3–5 samples', role: 'reference', product: '—' },
    { name: 'Self-report + task markers', where: 'Tablet / stimulus PC', signal: 'Labels', features: 'STAI-6, VAS stress, NASA-TLX; task events via trigger', rate: 'per block', role: 'reference', product: '—' }
  ];
})(window.EEG = window.EEG || {});
