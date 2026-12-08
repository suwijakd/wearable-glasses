# Form-factor validation of non-scalp / reduced-montage wearable EEG (glasses, in-ear, around-ear, behind-ear, forehead headbands, headphones) vs scalp EEG, and evidence for stress/affect/workload detection

Scope note: as of Dec 2026. Covers form-factor-level signal fidelity and validated applications. Electrode materials/artifact engineering and general stress neurophysiology are covered by other researchers. "Search-summary" marks figures seen only in search-engine summaries, not verified in the full text.

---

## Q1. EEG glasses / eyewear: what peer-reviewed validation exists, which signals were validated, and how do they compare with scalp EEG?

### Takeaway
Peer-reviewed eyewear-EEG validation is thin and almost entirely device-only. No study I found records a glasses montage at the same time as scalp EEG and reports correlation or SNR, and none validates stress detection. The most relevant study for this team is Palmisciano et al. 2026 (J Neural Eng; Politecnico di Milano with EssilorLuxottica): temple electrodes at about T5/T7/T6/T8 with a nose-pad reference and bias. It showed eyes-closed alpha modulation and an auditory P300 in 20/20 users, but had no scalp reference. AttentivU, GAPses, e-Glass, AAVAA and Neuropilot validate attention, EOG, biometrics, SSVEP or seizures, not stress.

### Cited Findings
**Palmisciano et al. 2026, J Neural Eng 23(1):016035 (peer-reviewed, open access; several authors are EssilorLuxottica employees)**
- Custom prototype in a commercial eyeglass frame, recorded with an OpenBCI Cyton (ADS1299, 256 Hz). Four sensing electrodes, two per temple, at about T5, T7, T6 and T8. **Reference and bias were on the nose pads.** Two dry electrode types were tested: gold-plated retractile pins (GPR) and Ag/AgCl-coated conductive elastomer (CoE). n = 20 healthy young adults (26.3 ± 3.2 y, 8 F). — [Palmisciano et al. 2026, JNE](https://iopscience.iop.org/article/10.1088/1741-2552/ae4271)
- **Alpha:** the alpha ratio had a median below 1.5 with eyes open and above 1.5 with eyes closed. Wilcoxon p < 0.001 for all pairs, rank-biserial |r| > 0.85. Alpha prevalence (dB, L/R): GPR 2.92/3.0, CoE 2.66/1.75. — [Palmisciano et al. 2026](https://iopscience.iop.org/article/10.1088/1741-2552/ae4271)
- **Auditory P300 (oddball, 50 odd trials):** odd/standard amplitude ratio, median [IQR], GPR L 1.68 [1.41–2.57], R 1.63; CoE L 2.13, R 1.84. Latency about 280–284 ms. — [Palmisciano et al. 2026](https://iopscience.iop.org/article/10.1088/1741-2552/ae4271)
- **Anatomy dependence:** GPR impedance fell about 11.7% per mm of head breadth, about 8.6% per mm of intertragion length and about 5.6% per mm of head length. CoE showed no significant anatomical effect. Dry nose-pad impedance was lower in subjects with greater head breadth. — [Palmisciano et al. 2026](https://iopscience.iop.org/article/10.1088/1741-2552/ae4271)
- **Limitations stated:** no simultaneous gel-scalp EEG, so no SNR, correlation or amplitude comparison. No SSVEP or blink validation. Artifacts were removed only by visual inspection. Small, young, mostly male cohort. No adjustable hinges and no measurement of contact pressure. No real-world testing. — [Palmisciano et al. 2026](https://iopscience.iop.org/article/10.1088/1741-2552/ae4271)

**AttentivU (MIT Media Lab, Kosmyna et al.)**
- Biosensors 2026 review table: 3 dry Ag/AgCl electrodes, with EEG behind the ears, EOG on the nose bridge and fNIRS above the ears. 1000 Hz. Listed uses: BCI, workload, fatigue, stress, attention. — [Kosnacova et al. 2026, Biosensors 16(7):374](https://www.mdpi.com/2079-6374/16/7/374)
- The large engagement study (Kosmyna & Maes 2019, Sensors; 48 adults, video and face-to-face lectures) reported that biofeedback redirected engagement and improved comprehension scores. Per the search summary, that study used an EEG headband form factor. The glasses were tested separately: a feasibility study with 6 adults (UbiComp 2018) and a signal-quality study with 20 users in a driving simulator (ACM 2019). I found no study validating the glasses' engagement index against an independent measure. — [Kosmyna & Maes 2019, Sensors](https://doi.org/10.3390/s19235200); [AttentivU glasses feasibility](https://www.semanticscholar.org/paper/AttentivU:-Evaluating-the-Feasibility-of-Glasses-to-Kosmyna-Sarawgi/dc61d270458b2f718d1965d2cc1809adf2b2ff6b); [AttentivU ACM 2019](https://dl.acm.org/doi/abs/10.1145/3342197.3344516)
- AttentivU's own report: the silver EOG electrodes had lower amplitude and signal quality than wet EOG electrodes, although eye-movement changes were still clearly visible. — [AttentivU paper (academia.edu copy)](https://www.academia.edu/73205256/AttentivU_A_Wearable_Pair_of_EEG_and_EOG_Glasses_for_Real_Time_Physiological_Processing)

**GAPses (ETH Zürich / Univ. Bologna; Frey et al. 2024; arXiv preprint, revised Dec 2025, peer-review status unclear)**
- Smart glasses with dry soft electrodes. 8 EEG channels for biometrics. Validated alpha, SSVEP, motor-movement classification, biometrics and EOG. EEG biometrics: sensitivity 98.87%, specificity 99.86%. EOG: 11-class eye-movement accuracy 96.68% (ITR 94.78 bit/min). System power 12.4 mW, more than 22 h on 75 mAh. The abstract reports no correlation or SNR against wet electrodes. — [Frey et al. 2024, arXiv 2406.07903](https://arxiv.org/abs/2406.07903)
- According to the Biosensors review and search summaries, the electrodes sit at about TP9/TP10 with a nose-bridge reference, and were compared against wet Ag/AgCl. A cohort of 6 is reported (search-summary, not verified in the full text). — [Kosnacova et al. 2026](https://www.mdpi.com/2079-6374/16/7/374); [GAPses PDF](https://arxiv.org/pdf/2406.07903)

**Other eyewear (review-level only)**
- e-Glass: 4 dry electrodes at F7, F8, T7 and T8, 250 Hz. Used for seizure detection and cognitive monitoring. AAVAA: 4 dry electrodes, BCI and device control. Neuropilot: 4 dry electrodes plus HR and breathing, attention alerts. — [Kosnacova et al. 2026](https://www.mdpi.com/2079-6374/16/7/374)
- e-Glass: 24 subjects, average Pearson correlation up to 0.93 against research-grade EEG (search-summary of the same review, not verified). — [Kosnacova et al. 2026](https://www.mdpi.com/2079-6374/16/7/374)
- The review notes that glasses "are typically not tightly secured to the face," which raises motion artifacts. It calls glasses "unlikely to replace other systems in sleep measurement." — [Kosnacova et al. 2026](https://www.mdpi.com/2079-6374/16/7/374)
- A vendor guide (Neurosity; not peer-reviewed, and a competitor) argues that glasses give electrode contact at the temples and forehead at best. — [Neurosity guide](https://neurosity.co/guides/eeg-headsets-vs-smart-glasses-cognitive)

### Inferences
- The Palmisciano montage (temples near the T-line with a nose-pad reference) is the closest peer-reviewed analog to this team's glasses. It supports the claim that **temple electrodes on glasses record temporal alpha reactivity and auditory ERPs**. It does not support any claim about agreement with scalp EEG, about frontal activity, or about stress.
- Reported glasses accuracies (GAPses biometrics, EOG classification) mostly reflect EOG or subject-identity information, not affective-state decoding. Eyewear's validated strength is EOG: blinks, saccades and eye-movement classes.
- Head-size dependence (about 12% impedance change per mm of head breadth for rigid pins) points to a fit problem specific to glasses. One frame size will couple unevenly across users.
- Inferred from geometry, not measured in any cited study: the nose pads sit at the medial canthi, so a L–R nose-pad derivation will be dominated by horizontal EOG. This suits it as an EOG/blink channel or a reference, but it is a poor EEG channel.

### Gaps
- No peer-reviewed glasses study with simultaneous scalp EEG reporting correlation, coherence or SNR, except the unverified e-Glass r ≤ 0.93 figure.
- No peer-reviewed glasses study validating stress or emotion classification.
- JINS MEME (EOG-only eyewear) and Ellcie Healthy: no validation sources were retrieved in this pass, so their signal content is not documented here.
- No 2022–2026 Sensors or IEEE glasses papers beyond the above were retrieved. The Palmisciano paper reviews AttentivU, AAVAA, e-Glass, Zero, GAPses, EEGlasses and E-glasses, and its reference list could be mined.

---

## Q2. Ear-EEG (in-ear) and around-ear (cEEGrid): signal fidelity vs scalp, sources captured, validated applications incl. stress/emotion/workload

### Takeaway
Ear-centred EEG has the strongest scalp-comparison literature of any non-scalp form factor. It captures **temporal-lobe and auditory sources well**: SNR is near scalp for sources close to the ear, auditory ERPs and ASSR are recorded, and sleep staging is good. It loses most **frontal and occipital** signal: on average about 67% signal loss vs cap, rising to about 97% for frontal and occipital cortex. In-ear alpha is about 2× lower in power than at T7–T8, and a significant alpha peak was found in only about half of users with a single in-canal bipolar channel. Stress, emotion and workload decoding is feasible (in-ear stress about 77–78% cross-subject binary; cEEGrid emotion comparable to scalp in one 2026 study), but samples are small and the protocols are lab-based.

### Cited Findings
**Signal fidelity: in-ear**
- Mikkelsen, Kidmose et al. 2015 (Front Neurosci) compared ear-EEG with scalp EEG using auditory onset responses, MMN, ASSR and alpha attenuation. They conclude that for sources close to the ear, ear-EEG has the same SNR as scalp. — [Mikkelsen et al. 2015, Front Neurosci](https://www.frontiersin.org/journals/neuroscience/articles/10.3389/fnins.2015.00438/pdf)
- In-ear ASSR SNR was on average **2.7–6.5 dB lower** than scalp. About 2–4× longer recordings are needed to reach the same SNR (2017, IEEE TBME; search-summary). — [Ear-EEG objective hearing threshold, IEEE TBME 2017](https://doi.org/10.1109/TBME.2017.2737700)
- **Moumane et al. 2024, Front Neurosci** (Naox in-ear device; 2 dry electrodes per canal; cross-ear bipolar channel L–R; n = 29 analyzed; 64-ch gel cap comparison):
  - Alpha power was about **2× lower** in-ear than at T7–T8 (slope 2.1).
  - Alpha SNR 1.4 ± 0.3 in-ear vs 1.9 ± 0.6 at T7–T8. Only 8/28 users (29%) had in-ear alpha SNR > 1.5.
  - In-ear alpha correlated significantly with scalp in 26/28 users. Mean correlation: FT11–FT12 0.42, T7–T8 0.38, P1–P2 0.30.
  - Sleep broadband correlation 0.51 (N3 0.62).
  - Authors' claim: "no considerable differences in signal characteristics compared to gel-based T7-T8."
  - Internal inconsistencies: the abstract says about 80% significant correlations, the results say 93%.
  - — [Moumane et al. 2024](https://www.frontiersin.org/journals/neuroscience/articles/10.3389/fnins.2024.1441897/full)
- **Juez-Suárez et al. 2026, Front Neurosci** (Naox earbud; **single ipsilateral intra-canal bipolar channel**, right ear; n = 29; 64-ch scalp referenced to linked mastoids; two authors are Naox-affiliated):
  - Significant alpha peak in **15/29 (52%)** in-ear vs 83–100% at scalp sites (O2 100%).
  - In-ear peak power was 3.0–6.8 dB below scalp. Broadband RMS 3.2 µV in-ear vs 6.1 µV (TP8) to 11.9 µV (Fpz).
  - Inter-individual correlation with scalp was preserved: alpha SNR r = 0.44–0.76 (best FT12), peak power r = 0.49–0.80, eyes-closed reactivity r = 0.63–0.82.
  - Individual alpha frequency agreement was weak (T8 r = 0.42, n.s. after correction; limits of agreement about ±2–2.7 Hz).
  - ASSR detection was low in-ear: 40 Hz 17–24% vs scalp 36–66%; 80 Hz up to 45% vs 67%.
  - Authors attribute the lower amplitude to small intra-canal spacing, small contact area and dry electrodes.
  - — [Juez-Suárez et al. 2026](https://www.frontiersin.org/journals/neuroscience/articles/10.3389/fnins.2026.1992412/full)
- Biosensors 2026 review: ear EEG captures lower amplitudes than scalp, but enough for spindles, alpha and slow waves. — [Kosnacova et al. 2026](https://www.mdpi.com/2079-6374/16/7/374)

**Signal fidelity: around-ear (cEEGrid)**
- **Meiser et al. 2020 (Brain Topography), forward model, cEEGrid vs 128-ch cap:**
  - Mean signal loss 66.82% (SD 22.79%).
  - Loss ranged from **15.93% in peri-auricular temporal cortex to 96.70% in frontal and occipital regions**.
  - At 1.97% of cortical vertices cEEGrid showed a gain (about 8.5%).
  - Same-ear horizontal (anterior–posterior) bipolar loss 93.38% vs **vertical (superior–inferior) 75.61%**. Vertical pairs were best in more than half of the high-sensitivity patches.
  - Figures as summarized in the Gou et al. 2026 scoping review (preprint). — [Meiser et al. 2020](https://link.springer.com/article/10.1007/s10548-020-00793-2); [Gou et al. 2026 preprint, Research Square](https://doi.org/10.21203/rs.3.rs-10770070/v1)
- Bleichner & Debener 2017: source **orientation**, not only distance, decides what is visible. Radial superior-temporal-gyrus sources are captured by vertical pairs. Transverse temporal (Heschl's gyrus) sources project toward the vertex, so even the best peri-auricular pair records only a small amplitude. — [Bleichner & Debener 2017, Front Hum Neurosci](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2017.00163/full); [Gou et al. 2026](https://doi.org/10.21203/rs.3.rs-10770070/v1)
- **Pacharra et al. 2017** (cEEGrid simultaneous with scalp, visual Simon task):
  - Waveform correlation was highest for early occipital P1/N1 (|r| up to 0.79), fell to r = 0.54 for parietal P300, was 0.73 for temporal lateralisation, and 0.34 for central (motor) lateralisation.
  - P1 SNR across cEEGrid channels was 3.6 vs 21.8 at the best occipital scalp site, yet task effect sizes were comparable.
  - — [Pacharra et al. 2017, Front Hum Neurosci](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5462961/); [Gou et al. 2026](https://doi.org/10.21203/rs.3.rs-10770070/v1)
- Gou et al. 2026 (scoping review of 67 cEEGrid studies; preprint):
  - The gap vs cap "narrows to non-significance for auditory attention, frequency-domain cognitive markers, and sleep."
  - Parietal ERPs are "attenuated yet detectable." Occipital SSVEP is "strongly attenuated yet decodable." ABR and SSSEP "fall sharply."
  - Only 11/67 studies recorded outside the lab.
  - Most high-performing decoders depend on scalp-EEG for training.
  - Adhesive gel cEEGrid impedance stayed at 10–30 kΩ over 7 h.
  - — [Gou et al. 2026](https://doi.org/10.21203/rs.3.rs-10770070/v1)

**Applications: workload, vigilance, emotion, stress**
- **cEEGrid workload, driving simulator** (Wascher et al. 2019, n = 216 older drivers): relative theta rose stepwise with expert-rated load. The EEG load estimate correlated r = 0.311 with expert ratings.
  - Retest after 12–15 months (n = 127): group pattern was consistent (r = 0.729), but **individual test-retest was mostly r < 0.3**. cEEGrid is better suited to rating the load of a road section than to tracking one driver's state.
  - — [Getzmann et al. test–retest, PMC10790874](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10790874/); [Gou et al. 2026](https://doi.org/10.21203/rs.3.rs-10770070/v1)
- **cEEGrid sleepiness** (Van Klaren et al. 2024): under mild sleep restriction, only 5/18 channels showed a significant alpha increase, and it was uncorrelated with behaviour. The authors attribute this to a spatial mismatch: cEEGrid is weighted to temporal cortex, while vigilance-related alpha is occipital and fronto-parietal. — [Gou et al. 2026](https://doi.org/10.21203/rs.3.rs-10770070/v1)
- **cEEGrid mental effort** (Bartholomeyczik et al. 2022, n = 6): theta correlated with self-rated effort, r = 0.36. — [Gou et al. 2026](https://doi.org/10.21203/rs.3.rs-10770070/v1)
- **cEEGrid memory prediction** (Kalafatovich et al. 2020, n = 7): CNN accuracy 74.1% vs scalp 74.6%, not significantly different. — [Gou et al. 2026](https://doi.org/10.21203/rs.3.rs-10770070/v1)
- **Cap vs ear workload decoding:** above chance from both. About 80%+ for 12-channel models and about 70% for 2-channel models (search-summary; attribution to this specific paper uncertain). — [Front Neuroergonomics 2021](https://www.frontiersin.org/journals/neuroergonomics/articles/10.3389/fnrgo.2021.729197/full)
- **cEEGrid music-emotion decoding (J Neural Eng 2026, DAAMEE dataset):** ear-EEG emotion decoding performance was similar to scalp EEG and to DEAP. The authors warn that some data-splitting methods inflate performance through temporal correlation between samples. — [Music emotion recognition with cEEGrid, JNE 2026](https://iopscience.iop.org/article/10.1088/1741-2552/ae94b1)
- **In-ear emotion (Athavipach et al. 2019, Sensors):** valence 71.07%, arousal 72.89%, four emotions 53.72%. The authors say in-ear EEG is comparable to scalp T7/T8 for emotion classification. — [Athavipach et al. 2019, Sensors 19(18):4014](https://www.mdpi.com/1424-8220/19/18/4014)
- **Other in-ear emotion results:** low-cost in-ear EEG, subject-dependent, arousal 67.09 ± 6.14% and valence 66.61 ± 6.14%. — [Emotion recognition based on low-cost in-ear EEG](https://www.researchgate.net/publication/324106407_Emotion_recognition_based_on_low-cost_in-ear_EEG)
- **In-ear stress and workload (Fu et al. 2026, Sensors 26(2):442):**
  - Device and montage: custom single channel, recording electrode in the left canal, **reference in the right canal**, bias on both conchae. Dry electrodes, ADS1299, 500 Hz.
  - Stress sample: n = 55 retained, ages 18–22.
  - Cross-subject binary stress: eyes-open rest vs cold pressor 0.78 ± 0.05; meditation vs cold pressor 0.77 ± 0.14. Three-class about 0.51.
  - Within-subject regression on 1–9 self-rating: R² 0.76 ± 0.20 (best fold per subject, n = 8 shown).
  - Workload, cross-subject binary: arithmetic 0.79, finger tapping 0.71, mental rotation 0.59, lexical decision 0.54.
  - Caveats: the stressor is physical (cold pressor), block order was not randomized, there was no scalp comparison, and the device is unsuitable for high mobility.
  - — [Fu et al. 2026, PMC12845603](https://pmc.ncbi.nlm.nih.gov/articles/PMC12845603/)
- **Multimodal:** in-ear PPG plus behind-the-ear EEG, XGBoost, 97.58% affective-state accuracy. This is fused data and not comparable to EEG-only results. — [IEEE JBHI 2025](https://doi.org/10.1109/jbhi.2025.3598354)

### Inferences
- Ear-centred EEG is essentially a **temporal-lobe sensor**. It reproduces auditory and temporal activity and broadband or sleep rhythms, and preserves *between-subject* rankings of alpha strength (r about 0.4–0.8). Absolute alpha is weak, and frontal sources (FAA, frontal theta, prefrontal stress markers) are largely invisible: about 97% loss in the forward model.
- The in-ear stress result (about 77–78% binary, about 51% three-class) is the most quantitative EEG-only stress figure from an ear form factor. Its cold-pressor stressor and fixed task order limit how far it generalises to psychosocial or everyday stress.
- The low individual test-retest for cEEGrid workload suggests these markers may track group or context load better than one person's state, which matters for consumer per-user stress scoring.

### Gaps
- NextSense, IDUN Guardian and Emotiv MN8 independent validation numbers were not retrieved here. IDUN may correspond to the Sensors 2024 in-ear signal-quality paper ([Sensors 24(12):3973](https://doi.org/10.3390/s24123973)), but this was not verified.
- Kappel/Kidmose dry-electrode ear-EEG (IEEE TBME 2019) amplitude figures, and the commonly quoted "ear-EEG ~20 dB lower" figure, were not verified. The retrieved quantitative values are 3.0–6.8 dB lower alpha peak power (Juez-Suárez 2026), about 2× lower alpha power (Moumane 2024) and 2.7–6.5 dB lower ASSR SNR (TBME 2017).
- Sample size of Athavipach et al. 2019 was not retrieved.
- No cEEGrid study of psychosocial stress specifically was found.

---

## Q3. Forehead headbands (Muse AF7/AF8 + TP9/TP10, etc.): validation vs research-grade EEG, frontal alpha asymmetry (FAA), and stress studies

### Takeaway
The Muse is the most-validated consumer EEG. It reproduces N200, P300 and reward positivity (n = 60) with altered morphology and polarity. Its FAA correlates moderately with a 64-ch BioSemi (r = 0.67 whole-band, mastoid-referenced). Alpha power reliability is high (0.95), asymmetry reliability moderate (0.76). In a 5-subject comparison it showed broadband power inflation and poorer test-retest than medical systems. Stress classification with Muse is reported at about 92–93% two-class (n = 28; figure from secondary sources). This is the best-supported consumer route to FAA-type stress markers, but evidence is still single-lab and small-n.

### Cited Findings
- **Krigolson et al. 2017, Front Neurosci:**
  - Montage: Muse electrodes analogous to Fpz, AF7, AF8, TP9 and TP10, with **Fpz as reference**.
  - Samples: n = 60 on Muse; a separate n = 60 on a 64-ch ActiChamp for comparison (not simultaneous).
  - ERPs: N200 and P300 measured at pooled **TP9/TP10**; reward positivity at pooled **AF7/AF8**.
  - Results: N200 −4.85 µV (p < 0.0001), P300 1.37 µV (p = 0.0069), reward positivity 2.57 µV (p < 0.0001).
  - Caveats: N200 and P300 polarity was reversed relative to the standard Pz analysis, and the P300 was attenuated at TP9/TP10.
  - Practicalities: no event markers (Bluetooth lag 40 ± 20 ms); setup under 10 min vs about 60 min for the cap; about 1 in 20 participants lost once staff were experienced; head shape and hair made fitting difficult.
  - — [Krigolson et al. 2017](https://www.frontiersin.org/articles/10.3389/fnins.2017.00109/full)
- **Cannard, Wahbeh & Delorme 2021 (IEEE BIBM 2021; bioRxiv preprint):**
  - Muse vs 64-ch BioSemi with the same mastoid-reference montage.
  - FAA correlation: whole-band r = 0.67, peak-alpha r = 0.35, centre-of-gravity r = 0.42.
  - Cronbach's alpha (Muse, mastoid ref): alpha power 0.95, asymmetry 0.76.
  - FAA at individual alpha frequency gave no advantage.
  - Under 5 min of data and setup.
  - — [Cannard et al. 2021, bioRxiv](https://www.biorxiv.org/content/10.1101/2021.11.02.466989v1.full.pdf); [Noetic summary](https://noetic.org/publication/validating-the-wearable-muse-headset-for-eeg-spectral-analysis-and-frontal-alpha-asymmetry/)
- **Ratti et al. 2017, Front Hum Neurosci:**
  - Systems: Muse, Mindwave, B-Alert X24 and Enobio 20. n = 5, two visits. Compared only at the shared Fp1.
  - Spectra: Muse showed "a broadband increase in power spectra."
  - Alpha: an eyes-closed alpha peak was present on visit 2 but **absent on visit 1**.
  - Test-retest PSD ratio: Muse 1.125–1.225 vs 0.975–1.025 for the medical systems and Mindwave.
  - Conclusion: medical systems have "clear advantages in data quality, reliability."
  - — [Ratti et al. 2017](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2017.00398/full)
- **Arsalan et al. 2019, IEEE JBHI 23:2257–2264:**
  - Muse 4-channel, n = 28, perceived-stress classification from pre- and post-activity recordings with a feature-selection algorithm.
  - Reported accuracy about 92.85% two-class according to secondary sources; I could not confirm it from the full text.
  - — [Arsalan et al. 2019 (Semantic Scholar)](https://www.semanticscholar.org/paper/Classification-of-Perceived-Mental-Stress-Using-A-Arsalan-Majid/0d9e5771d194c180ecfd55d8eced43e3c8471b13); [Frontiers 2020 secondary citation](https://www.frontiersin.org/journals/neuroscience/articles/10.3389/fnins.2020.542934/full)
- **Other headbands:** Dreem 3S sleep staging, SMAPE < 10% and MCC 0.77 (review-level). — [Kosnacova et al. 2026](https://www.mdpi.com/2079-6374/16/7/374)
- A systematic review of stress monitoring with low-cost EEG exists (arXiv 2403.05577; preprint, details not extracted). — [Stress Monitoring Using Low-Cost EEG Devices, arXiv](https://arxiv.org/pdf/2403.05577)

### Inferences
- Forehead electrodes (Fp/AF) **plus mastoid or TP references** are the only consumer geometry with a published FAA validation against research EEG. The team's brow bar (Fp1/Fpz/Fp2) with mastoid reference is close to the Muse "AF7/AF8 re-referenced to TP9/TP10" montage Cannard used. This is the strongest argument for **keeping the brow bar** if FAA-type stress markers are wanted.
- Fp sites sit right above the eyes and catch blink/EOG and frontalis EMG. Ratti's broadband inflation and missing alpha peak in one session are consistent with this, and with variable dry contact.
- The temporal TP9/TP10 Muse channels carry the N200/P300 (Krigolson). This matches ear and temple sites being good for ERP and temporal activity rather than frontal markers.

### Gaps
- Cannard 2021 sample size was not retrieved.
- BrainBit, Neurosity, Emotiv MN8 and Melomind peer-reviewed validation vs research EEG were not retrieved.
- Mendi is fNIRS, not EEG, and was not covered.
- No study was found validating FAA from Fp1/Fp2 specifically, as opposed to AF7/AF8, in a wearable.

---

## Q4. Headphones / earcups with EEG (Neurable MW75 Neuro, etc.): validation evidence

### Takeaway
I found no independent peer-reviewed validation of EEG headphones such as the Neurable MW75 Neuro against scalp EEG or for stress. The evidence is company white papers (a cited 132-participant study), a 2021 bioRxiv preprint and company-run user studies. Ear-cup electrodes sit at peri-auricular, cEEGrid-like positions, so the cEEGrid forward-model limits should apply: temporal coverage is good, frontal coverage poor.

### Cited Findings
- MW75 Neuro LT: 12 dry fabric electrodes in the ear pads, 500 Hz. Marketed for attention, concentration and stress. Other EEG headphones: BrainBit headphones (4 dry Au, 250 Hz) and Enophones (4 dry Au at A1, A2, C3, C4). — [Kosnacova et al. 2026](https://www.mdpi.com/2079-6374/16/7/374)
- Neurable white paper on headphone EEG with 132 participants. A reviewer notes it comes from the company's own white paper, not a journal. — [SoundGuys MW75 Neuro review](https://www.soundguys.com/mw75-neuro-review-123859/)
- A diligence brief cites a 2021 bioRxiv preprint and company validation blog, and asks what independent peer-reviewed evidence exists. — [LucidQuest diligence brief](https://www.lqventures.com/lucid-diligence-brief-neurable-raises-35m-series-a-to-scale-brain-signal-ai/)
- EEG researcher Arnaud Delorme, quoted in tech press, cautions that dry electrodes are usually noisy and that overpromising real-time feedback could harm the field. — [Geeknewz](https://geeknewz.com/neurable-one-499-eeg-headphones-what-brain-battery-means/)
- Neurable has reportedly pivoted toward licensing its EEG technology to wearables makers. — [bciintel](https://bciintel.com/news/neurable-licensing-eeg-bci-consumer-wearables/)

### Inferences
- Earcup EEG is in effect a dry, pressure-held cEEGrid. Its signal content should follow Meiser's sensitivity map (Q2), and its stress claims are unvalidated in peer-reviewed literature.

### Gaps
- Neurable's claimed peer-reviewed papers were not individually verified.
- No independent scalp-vs-earcup comparison was found.

---

## Q5. Effect of inter-electrode distance and short bipolar derivations on amplitude

### Takeaway
Across cEEGrid and in-ear studies, **amplitude grows with inter-electrode distance, and orientation matters**. Vertical (superior–inferior) peri-auricular pairs outperform horizontal ones: 75.6% vs 93.4% mean loss vs cap. For cEEGrid pairs, distance correlated r = 0.84 with classification accuracy. Noise also rises with spacing, but the high-density ear-EEG study found SNR still improves. In-ear configurations with the shortest spacing (single-canal bipolar) gave the weakest alpha: 3–7 dB below scalp, with alpha detectable in only 52% of users.

### Cited Findings
- **Bleichner et al. 2016, J Neural Eng** (cEEGrid vs high-density cap, auditory attention): "the larger the inter-electrode distance the higher the classification accuracy." The correlation between pair spacing and accuracy was r = 0.839, and pair angle also mattered. — [Bleichner et al. 2016, JNE](https://iopscience.iop.org/article/10.1088/1741-2560/13/6/066004)
- **Meiser et al. 2020:** a larger between-channel distance leads to higher amplitude. Same-ear horizontal pairs lose 93.38% vs vertical 75.61%. — [Meiser et al. 2020](https://link.springer.com/article/10.1007/s10548-020-00793-2); [Gou et al. 2026](https://doi.org/10.21203/rs.3.rs-10770070/v1)
- **Eidel et al. 2024, Front Hum Neurosci** (tactile P300, n = 37): vertical bipolar cEEGrid channels had the largest P300 amplitude, especially those with the greatest spacing. Amplitudes were still smaller than with the cap. — [Eidel et al. 2024](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2024.1371631/full)
- **High-density ear-EEG (J Neural Eng 2024):** amplitude grows with spacing and noise rises too. The amplitude gain outweighed the noise increase in SNR terms (search-summary). — [High-density ear-EEG, JNE 2024](https://iopscience.iop.org/article/10.1088/1741-2552/ad1783)
- **Spacing in the in-ear studies:**
  - Single-canal ipsilateral bipolar (Juez-Suárez 2026): alpha peak power 3.0–6.8 dB below scalp, RMS 3.2 µV vs 6–12 µV scalp. The authors attribute this to "small intra-canal electrode spacing."
  - Cross-ear L–R canal configuration (Moumane 2024): alpha about 2× lower than T7–T8, but correlated with scalp in 93% of users.
  - Fu 2026 also used a cross-ear (L canal vs R canal) reference.
  - — [Juez-Suárez et al. 2026](https://www.frontiersin.org/journals/neuroscience/articles/10.3389/fnins.2026.1992412/full); [Moumane et al. 2024](https://www.frontiersin.org/journals/neuroscience/articles/10.3389/fnins.2024.1441897/full); [Fu et al. 2026](https://pmc.ncbi.nlm.nih.gov/articles/PMC12845603/)
- Ear-centred devices' closely spaced electrodes generally produce lower amplitudes than conventional scalp recordings. — [Kosnacova et al. 2026](https://www.mdpi.com/2079-6374/16/7/374)

### Inferences (applied to the team's glasses montage; reasoning, not measured)
- **Supra-auricular temple to ipsilateral mastoid** is a short derivation (a few cm) with a mostly vertical orientation. Per Meiser, vertical is the better peri-auricular orientation, but the short spacing will cost amplitude.
- **Cross-head derivations** span much larger distances and should give larger amplitude: L temple to R mastoid reference, or L temple to R temple re-referenced offline. Both in-ear studies that kept usable alpha in most users used cross-ear rather than single-ear derivations.
- **Nose pad L–R** is the shortest derivation, about 1.5–2 cm across the bridge. It will carry little EEG and a lot of horizontal EOG.
- **Nose pad to same-side temple** is a long derivation, about 8–10 cm, roughly horizontal (anterior–posterior). It will pick up frontal and temporal EEG but also EOG and frontalis/temporalis EMG. Palmisciano's temple-vs-nose-pad montage did show alpha and P300, so this derivation is workable for temporal alpha.
- A design without the brow bar would lose prefrontal coverage, given the forward-model loss of about 97% for frontal cortex at peri-auricular sites.

### Gaps
- No study was found that quantifies amplitude for nose-pad derivations or nose-pad-to-temple derivations against scalp.
- Kappel/Kidmose distance-vs-amplitude curves for in-ear (in-ear vs same-ear reference vs cross-ear) were not retrieved in full.

---

## Q6. Behind-the-ear / mastoid / supra-auricular placement: which sources, how much alpha?

### Takeaway
Behind-the-ear and supra-auricular sites belong to the same peri-auricular family as cEEGrid. They see temporal and temporo-parietal activity and generalized events well: behind-the-ear seizure detection reached 94.5% sensitivity vs 100% for scalp. Alpha is present at about 10 Hz but with markedly different PSD from scalp. Direct behind-the-ear alpha validations against scalp are scarce. The mastoid is a common reference precisely because it carries comparatively little cortical signal, so a mastoid-referenced temple channel will be a short, low-amplitude peri-auricular derivation.

### Cited Findings
- **Gu et al. 2018, focal epilepsy:** behind-the-ear electrodes recorded at the same time as scalp EEG. Seizure waveforms and frequency content were similar, and coherence analysis confirmed that behind-the-ear EEG picked up the epileptic discharges. Median sensitivity was 94.5% for behind-the-ear vs 100% for scalp. False detections were 0.52/h for behind-the-ear vs 1.14/h for scalp, which the authors attribute partly to less eye-movement contamination. — [Gu et al. 2018, PMC5795884](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5795884/)
- **2023 behind-the-ear device (on-chip ML for emotion recognition):** alpha peaks at about 10 Hz at all sites, but PSD varies markedly between scalp and behind-the-ear recordings (search-summary; attribution to this specific paper is uncertain). — [IEEE Access 2023, BTE emotion recognition](https://doi.org/10.1109/ACCESS.2023.3276244)
- **Peri-auricular sites see temporal sources best:** about 16% loss in temporal cortex, about 97% loss frontal and occipital (Meiser 2020). Sleepiness-related alpha, which is occipital and fronto-parietal, was poorly captured (Van Klaren 2024). — [Gou et al. 2026](https://doi.org/10.21203/rs.3.rs-10770070/v1)
- **Glasses temple sites near T7/T8 and T5/T6** with a nose-pad reference showed significant eyes-closed alpha reactivity in all 20 users (Palmisciano 2026). This is the most direct evidence for alpha at supra-auricular, temple-arm positions. — [Palmisciano et al. 2026](https://iopscience.iop.org/article/10.1088/1741-2552/ae4271)

### Inferences
- The team's supra-auricular temple sites are likely to behave like the upper cEEGrid electrodes or T7/T8. They should record temporal alpha reactivity and auditory ERPs, and probably temporal-muscle EMG during jaw activity (cEEGrid literature treats jaw EMG as a major contaminant). They will not provide frontal asymmetry.
- Referencing to the right mastoid gives an asymmetric montage: the R temple to R mastoid derivation is short, while the L temple to R mastoid derivation is long. Left/right amplitudes will therefore not be comparable without re-referencing. This matters for any asymmetry metric.

### Gaps
- No dedicated behind-the-ear or supra-auricular alpha validation against simultaneous scalp EEG was found.
- No quantitative comparison of mastoid vs other references for wearable stress metrics was found.

---

## Q7. Summary comparison table (form factor → sites → captures well → misses → validation quality → stress/affect evidence → wearability)

### Takeaway
On form-factor science alone, the order of evidence quality is: **headband (forehead + mastoid/TP) ≈ ear-centred (in-ear / cEEGrid) > glasses > headphones**. Headbands have the only FAA validation and the most stress-classification studies. Ear-centred systems have the most rigorous simultaneous-scalp comparisons, but are temporal-only. Glasses have device-only alpha/P300/EOG validation and no stress validation. Headphones have only company data. A **glasses design that keeps a brow bar (Fp1/Fpz/Fp2) plus temple (T-line) electrodes** combines the two best-evidenced geometries, the Muse-like forehead and the cEEGrid-like temporal sites.

### Cited Findings
(Each cell draws on the sources cited in Q1–Q6. Key sources are repeated here.)

| Form factor | Typical sites / reference | Captures well | Misses / weak | Validation quality vs scalp | Stress / affect / workload evidence | Wearability notes |
|---|---|---|---|---|---|---|
| **Glasses (temple + nose pad)** | Temples about T5/T7/T6/T8; nose-pad reference/bias ([Palmisciano 2026](https://iopscience.iop.org/article/10.1088/1741-2552/ae4271)). TP9/TP10 with nose-bridge reference (GAPses). F7/F8/T7/T8 (e-Glass) ([review](https://www.mdpi.com/2079-6374/16/7/374)) | Eyes-closed alpha reactivity (20/20), auditory P300 ([Palmisciano](https://iopscience.iop.org/article/10.1088/1741-2552/ae4271)). EOG and eye-movement classes, 96.7% across 11 classes ([GAPses](https://arxiv.org/abs/2406.07903)) | Frontal sources unless brow electrodes are added; no scalp correlation published | **Low**: device-only, n ≤ 20, no simultaneous scalp (e-Glass r ≤ 0.93 unverified) | None peer-reviewed for stress. AttentivU engagement work done mainly with a headband; glasses n = 6 and n = 20 ([Kosmyna & Maes 2019](https://doi.org/10.3390/s19235200)) | Socially normal. Loose fit causes motion artifacts ([review](https://www.mdpi.com/2079-6374/16/7/374)). Impedance depends on head breadth, about 12%/mm for pin electrodes ([Palmisciano](https://iopscience.iop.org/article/10.1088/1741-2552/ae4271)) |
| **Glasses + brow bar (Fp1/Fpz/Fp2)** | Adds forehead sites similar to Muse AF7/AF8/Fpz | By analogy with Muse: frontal alpha and FAA, reward positivity ([Krigolson 2017](https://www.frontiersin.org/articles/10.3389/fnins.2017.00109/full); [Cannard 2021](https://www.biorxiv.org/content/10.1101/2021.11.02.466989v1.full.pdf)) | Heavy EOG and frontalis EMG at Fp | Inferred from headband data; not validated on glasses | Inferred from Muse stress studies | Needs a forehead contact surface |
| **In-ear (earbuds)** | Canal electrodes; cross-ear L–R or single-canal bipolar ([Moumane 2024](https://www.frontiersin.org/journals/neuroscience/articles/10.3389/fnins.2024.1441897/full); [Juez-Suárez 2026](https://www.frontiersin.org/journals/neuroscience/articles/10.3389/fnins.2026.1992412/full)) | Temporal and auditory sources, near-scalp SNR for near-ear sources ([Mikkelsen 2015](https://www.frontiersin.org/journals/neuroscience/articles/10.3389/fnins.2015.00438/pdf)); sleep (r about 0.5) | Alpha about 2× lower; alpha peak in only 52% (single-canal); ASSR detection low; IAF agreement weak; frontal and occipital | **High** (several simultaneous-scalp studies, n about 29) | Stress 77–78% binary cross-subject, 51% three-class, n = 55, cold pressor ([Fu 2026](https://pmc.ncbi.nlm.nih.gov/articles/PMC12845603/)). Emotion valence 71% and arousal 73% ([Athavipach 2019](https://www.mdpi.com/1424-8220/19/18/4014)) | Discreet. Jaw movement and fit degrade signal; not for high mobility ([Moumane](https://www.frontiersin.org/journals/neuroscience/articles/10.3389/fnins.2024.1441897/full); [Fu](https://pmc.ncbi.nlm.nih.gov/articles/PMC12845603/)) |
| **Around-ear (cEEGrid)** | 10 electrodes per ear in a C-shape, 12–18 mm spacing; linked-mastoid or bipolar references ([Gou 2026](https://doi.org/10.21203/rs.3.rs-10770070/v1)) | Temporal sources (16% loss), auditory attention, sleep, spectral workload markers; parietal ERPs attenuated but detectable ([Meiser 2020](https://link.springer.com/article/10.1007/s10548-020-00793-2); [Pacharra 2017](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5462961/)) | Frontal and occipital (97% loss); vigilance alpha; ABR and SSSEP | **High** (forward model plus many simultaneous-cap studies) | Workload r = 0.31 with expert ratings (n = 216), weak individual retest ([PMC10790874](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10790874/)). Emotion similar to scalp ([JNE 2026](https://iopscience.iop.org/article/10.1088/1741-2552/ae94b1)). No psychosocial-stress study found | Adhesive plus gel; 10–30 kΩ over 7 h; only 11/67 studies outside the lab ([Gou 2026](https://doi.org/10.21203/rs.3.rs-10770070/v1)) |
| **Behind-ear / mastoid** | Retro-auricular electrodes | Temporal and generalized events; seizures 94.5% vs 100% scalp ([Gu 2018](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5795884/)) | Alpha spectrum differs from scalp; frontal | **Low–moderate** | Multimodal behind-ear EEG + in-ear PPG 97.6% (fused data) ([JBHI 2025](https://doi.org/10.1109/jbhi.2025.3598354)) | Hidden by hair or glasses arms |
| **Forehead headband (Muse type)** | AF7/AF8 plus TP9/TP10, Fpz reference ([Krigolson 2017](https://www.frontiersin.org/articles/10.3389/fnins.2017.00109/full)) | N200, P300 (at TP9/TP10), reward positivity (at AF7/AF8); FAA r = 0.67 vs BioSemi; alpha reliability 0.95 ([Cannard 2021](https://www.biorxiv.org/content/10.1101/2021.11.02.466989v1.full.pdf)) | Broadband power inflation; poor test-retest; missing alpha peak in one session (n = 5) ([Ratti 2017](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2017.00398/full)); ERP polarity differs from standard | **Moderate** (n = 60 ERP, not simultaneous; FAA single-lab) | Perceived stress about 92.9% two-class, n = 28 (secondary-source figure) ([Arsalan 2019](https://www.semanticscholar.org/paper/Classification-of-Perceived-Mental-Stress-Using-A-Arsalan-Majid/0d9e5771d194c180ecfd55d8eced43e3c8471b13)) | Setup under 10 min; fit issues with head shape and hair ([Krigolson](https://www.frontiersin.org/articles/10.3389/fnins.2017.00109/full)); visible on the head |
| **Headphones / earcups** | Dry fabric electrodes in ear pads, e.g. MW75, 12 channels ([review](https://www.mdpi.com/2079-6374/16/7/374)) | Presumably peri-auricular temporal, by cEEGrid analogy | Presumably frontal | **Very low** (company white paper n = 132; preprint) ([SoundGuys](https://www.soundguys.com/mw75-neuro-review-123859/)) | Company claims only | Socially accepted while listening; bulky for all-day wear |

### Inferences
- **For this team:** the science supports glasses as a viable form factor *if* the design keeps forehead electrodes (brow bar) and uses long or cross-head derivations for the temples. On this geometry it is a hybrid of the two best-evidenced form factors.
- Nose pads are best treated as **EOG/blink channels or reference/bias**, not stress-EEG channels. The Palmisciano and AttentivU designs both used the nose region for reference or EOG.
- A temples-plus-mastoid-only design (no brow bar) would be functionally an ear-centred device: temporal alpha and auditory ERPs, but little frontal information. Its stress evidence would then rest on the in-ear and cEEGrid literature, about 77% binary for a physical stressor.
- If the team switched form factor purely on evidence, a **forehead headband with mastoid/TP references** has the most direct FAA and stress validation. It is less wearable day-to-day than glasses.
- Across all form factors, reported stress and affect accuracies come from small, lab-based, often subject-dependent protocols. Data-splitting inflation is a documented risk ([JNE 2026 cEEGrid emotion](https://iopscience.iop.org/article/10.1088/1741-2552/ae94b1)). No form factor has independently replicated, real-world psychosocial-stress validation.

### Gaps
- No head-to-head study compares glasses, earbuds and a headband for stress in the same subjects.
- Wearability and compliance data (hours worn per day, dropout) were not systematically retrieved for any form factor.
- The table's glasses-plus-brow-bar row is an inference from headband data; it has not been validated on glasses.
