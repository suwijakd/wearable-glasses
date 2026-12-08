# EEG markers of mental stress and the electrode sites that carry them (for a glasses-form wearable)

Scope note: notes compiled 2026-12-07 from about 17 search/fetch operations. Where a fetched page was cut off or a figure was not readable, this is stated. Items that came only from search-engine summaries, not full-text reads, are marked "(search-summary level)". Leads I know of but could NOT verify in this session are listed under Gaps only, never as findings.

Montage under evaluation (for context): nose-pad L/R; supra-auricular temple L/R (around T7/T8 / FT7/FT8 / TP7/TP8); reference on right mastoid (about M2/TP10); bias/DRL on left mastoid; prototype brow bar at Fp1/Fpz/Fp2.

---

## Q1. What do systematic reviews and meta-analyses conclude about EEG stress markers?

### Takeaway
The only quantitative meta-analysis found (Vanhollebeke et al. 2022) supports exactly one robust marker: a drop in alpha power under acute psychosocial stress (SMD/Hedges' g = 0.6, 7 studies), reported mainly at frontal electrodes. Beta tends to rise but the pooled effect is not significant, and frontal alpha asymmetry (FAA) at F3/F4 and F7/F8 has a pooled effect of essentially zero. Narrative/ML reviews (Katmah 2021) agree that alpha goes down and beta goes up, call gamma unreliable, and do not pick frontal over temporal or parietal regions.

### Cited Findings
**Vanhollebeke et al. 2022, Neurobiology of Stress 18:100452 (systematic review + meta-analysis of spectral EEG under psychosocial stress)**
- Systematic review covers 34 articles, n = 1213 across 29 populations. The three most-used measures were alpha power, beta power and FAA. — [Vanhollebeke 2022, PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9095895)
- **Alpha power** (7 studies, random effects): SMD = 0.6, 95% CI [0.24, 0.96], Z = 3.30, p = 0.001; heterogeneity I² = 68% (p = 0.005); Egger's p = 0.336. 10 of 12 articles reported significant alpha *decreases*. The decrease held "regardless of stress phase" (anticipatory, reactive, recovery). One reactive-phase study (Betti et al. 2018) showed an increase. — [Vanhollebeke 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9095895)
- Without the two MIST studies the alpha effect shrinks to SMD = 0.42, p = 0.02. The reported CI [−0.06, 0.79] is internally inconsistent with p = 0.02 as printed. The authors note that the alpha effect may be **confounded by time pressure** in MIST: Ehrhardt et al. (2021) found no difference between time-pressure and time-pressure-plus-stress conditions. — [Vanhollebeke 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9095895)
- **Beta power** (5 studies): SMD = −0.31, CI [−0.88, 0.27], p = 0.29 (not significant), I² = 80%. 5 of 8 articles reported significant increases. The Discussion reports SMD = −0.34, p = 0.19, which is an internal inconsistency in the paper. — [Vanhollebeke 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9095895)
- **FAA F3–F4** (8 studies): SMD = −0.01, CI [−0.20, 0.22], p = 0.93, I² = 32%. **FAA F7–F8** (8 studies): SMD = −0.02, CI [−0.19, 0.15], p = 0.84, I² = 0%. Parietal asymmetry (3 studies) was also not significant. — [Vanhollebeke 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9095895)
- **Theta**: mixed. Evoked (ERP) theta increased in unexpected social rejection (Kortink 2018; van der Veen 2016). Induced theta *decreased* during the reactive phase versus control (Hafeez 2018; Minguillon 2016). Recovery theta was higher in Perrin 2019. — [Vanhollebeke 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9095895)
- **Delta**: mixed (decrease in van der Veen 2016, significant only at FCz; increase in Yao 2020). **Relative gamma** was higher during the reactive phase versus control at all electrode sites (Minguillon 2016). **Theta/alpha ratio** was higher under stress in the reactive phase (Subhani 2013, using Fz and Pz). — [Vanhollebeke 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9095895)
- Regional notes: alpha changes were "mainly reported at frontal electrodes". Beta differences versus control were significant only at frontal sites (Minguillon 2016). — [Vanhollebeke 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9095895)
- Limitations flagged by the authors: small samples were common (most articles scored "partial" on the sample-size risk-of-bias item), heterogeneity was high, Egger's test had low power, and coherence results were not corrected for multiple comparisons. — [Vanhollebeke 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9095895)
- Follow-up: Vanhollebeke et al. 2023 (Scientific Reports) tested a purely psychosocial stressor (negative peer comparison) at sensor and source level, keeping other stressors such as time pressure constant. Results were not read in this session. — [Vanhollebeke 2023, Sci Rep](https://www.nature.com/articles/s41598-023-35808-y)

**Katmah et al. 2021, Sensors 21(15):5043 ("A Review on Mental Stress Assessment Methods Using EEG Signals")** (page partly truncated; Table 1 did not render)
- Most reviewed studies report higher alpha in relaxation than under stress, and alpha decreases stepwise with arithmetic difficulty. — [Katmah 2021](https://www.mdpi.com/1424-8220/21/15/5043)
- Beta rose and alpha fell in the **right prefrontal cortex** during MIST. The right PFC was described as "the most dominant structure in stress detection" in one study, and the ventrolateral prefrontal area gave higher accuracy than other prefrontal subregions with MIST. — [Katmah 2021](https://www.mdpi.com/1424-8220/21/15/5043)
- Gamma: responses varied and generally decreased; the review concludes gamma "may not be sensitive" to stress-level variation. The beta/alpha ratio is not discussed. — [Katmah 2021](https://www.mdpi.com/1424-8220/21/15/5043)
- Connectivity: delta coherence was strong in prefrontal and temporal regions at higher stress. Delta/theta interhemispheric connectivity increased. Coherence decreased within and between prefrontal hemispheres in another study. After TSST, connectivity returned to pre-stress patterns within 20 minutes. — [Katmah 2021](https://www.mdpi.com/1424-8220/21/15/5043)
- The review states that **one or two frontal electrodes may be sufficient to detect stress vs. control, but more electrodes are better for estimating stress level**. It does not conclude that frontal, temporal or parietal regions are superior, and attributes inconsistency partly to differing regions of interest. — [Katmah 2021](https://www.mdpi.com/1424-8220/21/15/5043)
- Reported accuracies span 50–97.6%: MIST + LDA reached only 50.00% with EEG alone and 86.00% with physiological signals added; TSST + SVM with 4 bands reached 92.31%; SVM-ECOC reached 97.61/95.37/91.40% across stress levels; alpha asymmetry + logistic regression reached 85.15%. — [Katmah 2021](https://www.mdpi.com/1424-8220/21/15/5043)

### Inferences
- The alpha decrease is the one effect with meta-analytic support, but most underlying studies compare a task (arithmetic/MIST) against rest or an easier control. Part of the alpha drop is plausibly engagement or time pressure, not "stress" per se (the authors' own caveat). For a wellness wearable worn during daily activity, alpha power alone will not separate stress from concentration.
- Because the beta effect is heterogeneous (I² = 80%) and gamma is considered unreliable, beta/gamma-based stress claims should be treated as study-specific until they replicate.

### Gaps
- Giannakakis et al. 2019 (IEEE Trans. Affective Computing, "Review on psychological stress detection using biosignals") was not retrieved in this session, so its EEG conclusions are unverified here.
- No 2023–2026 meta-analysis with pooled effect sizes by electrode site was found. The 2026 XAI review (Q3) is ML-focused.
- The beta/alpha ratio as a stress index is not covered by either review read here.
- Frontal-midline theta (Fz/FCz) under stress: only the mixed theta findings above were found. A known lead (Gärtner et al. 2014, Frontiers in Behavioral Neuroscience, on FM-theta during mental arithmetic under stress) was not verified.

---

## Q2. Which channels/regions are repeatedly most discriminative in stress channel-selection studies?

### Takeaway
Where channel rankings exist, they are dominated by prefrontal/frontal sites (Fp1, Fp2, AF3, AF4, F7, F8, F3, F4, Fz), with occasional right-temporal or frontotemporal entries (T8, FT9, FC5/FC6). No study found here ranks a temporal site above the best prefrontal sites for stress. Most rankings come from subject-dependent pipelines or from DEAP-derived "stress" labels that are emotion ratings, not induced stress.

### Cited Findings
- **Hag et al. 2023, Brain Sciences 13(9):1340 (CCHP: correlation coefficient of Hjorth parameters)**: DEAP with stress defined as low valence (< 3) plus high arousal (> 5) and calm as mid valence plus low arousal. n = 25 of 32 (7 excluded). Selected 8 channels: **AF3, FC5, F8, Fp1, AF4, P7, Fp2, F7**, i.e. 6 of 8 prefrontal/frontal. SVM accuracy was **81.56% with 8 channels vs 85.68% with all 32** (RLDA 79.57 vs 82.34; KNN 75.68 vs 79.04). Validation: each subject was tested separately with 10-fold CV on 4-s non-overlapping segments of 60-s trials, i.e. **subject-dependent**. The exact rank order is only in a figure that was not readable. — [Hag 2023, PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10527440/); [MDPI](https://mdpi.com/2076-3425/13/9/1340)
- The same paper's related-work table shows other DEAP stress/calm studies with 32 channels reaching 73.38% (Hasan & Kim 2019) and 71.76% (Shon 2018). — [Hag 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10527440/)
- **Al-Shargie PhD thesis (arXiv 1903.08511, not peer-reviewed as a thesis)**: ranked electrodes by t-value and kept the top six, all frontal: **F4, Fp2, F8, Fz, F3, F7**. Alpha responded to stress more significantly than beta, so only alpha features were used. (search-summary level) — [arXiv 1903.08511](https://arxiv.org/pdf/1903.08511)
- **Genetic-algorithm channel search for psychological stress** (search-summary level; the specific paper was not opened, and it appears among IIUM repository results): the 8-channel set was **FT9, O1, FC6, Fp2, Oz, F4, T8, C3**, with best accuracy 84.18% (sensitivity 87.5%, specificity 81.76%) and mean 83.66% under 10-fold CV. This is notable as one of the few stress sets that includes **FT9 and T8** (frontotemporal/temporal). — [IIUM Repository](https://irep.iium.edu.my/105573/) (attribution to this exact record not confirmed)
- In a mental-task (not explicitly stress) wavelet-energy study, the highest accuracy came from **Fp1, F3, F4 and O2**. (search-summary level) — [Springer CSSP 2022](https://link.springer.com/article/10.1007/s00034-022-02057-9)
- **SAM-40 dataset** (Ghosh et al. 2022, Data in Brief): 40 subjects; Emotiv Epoc Flex gel kit with **32 channels (10-20 layout)**, 128 Hz; Stroop color-word, arithmetic, mirror-image recognition and relaxation; 3 trials of 25 s each. No per-channel importance analysis was found in the sources retrieved. — [SAM-40, PMC](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8749216/); [Figshare](https://figshare.com/articles/dataset/SAM_40_Dataset_of_40_Subject_EEG_Recordings_to_Monitor_the_Induced-Stress_while_performing_Stroop_Color-Word_Test_Arithmetic_Task_and_Mirror_Image_Recognition_Task/14562090)
- A 2024 SAM-40 study (EEG biometrics under stress) found that arithmetic and Stroop stress had the largest impact on system performance; no channel ranking was given. — [Sensors 2024, 24(13):4167](https://www.mdpi.com/1424-8220/24/13/4167)
- Katmah 2021 summarises that the **right PFC** was the most dominant structure, the **ventrolateral PFC** (about F7/F8/AF7/AF8 territory) gave the best accuracy with MIST, and the right hemisphere showed stronger effects. — [Katmah 2021](https://www.mdpi.com/1424-8220/21/15/5043)

### Inferences
- The consistent prefrontal/lateral-frontal emphasis (Fp1/Fp2/AF3/AF4/F7/F8) means the brow-bar Fp1/Fpz/Fp2 sites, and especially lateral forehead positions toward AF7/AF8/F7/F8, are better supported for stress than the supra-auricular sites. FT9/T8 appear in one GA-selected set, which gives weak support for frontotemporal sites near the temple.
- Ranking studies on DEAP use emotion-derived stress labels, and many use subject-dependent CV. Their channel rankings may reflect valence/arousal topography and per-subject idiosyncrasy rather than a generalisable stress signature.

### Gaps
- Per-channel rankings on SAM-40, EEGMAT (PhysioNet mental arithmetic, Zyma et al. 2019), DASPS and STEW were not found in this session. STEW and DASPS are workload/anxiety datasets anyway.
- Primary Al-Shargie papers (EEG+fNIRS MIST 2016; SVM-ECOC 2017/2018, right-PFC finding) and Attallah 2020 (Diagnostics, "minimum number of frontal electrodes") were not retrieved. Their exact channels, n and validation are unverified.
- No study found ranks T7/T8/TP7/TP8/TP9/TP10 against Fp/AF sites head-to-head under a subject-independent protocol.

---

## Q3. How well do single- or few-channel (1–4 ch) frontal or temporal setups perform, and how were they validated?

### Takeaway
Single-channel Fp1 and 4–5 channel consumer headsets give roughly 71–86% two-class accuracy for perceived (chronic) stress on 20–33 subjects. These come from 10-fold CV with tiny n and feature selection done on the full dataset, so the numbers are optimistic. Where subject-independent (LOSO) testing has been compared with subject-dependent testing on stress EEG, accuracy typically drops by about 20–30 points.

### Cited Findings
**Single channel (Fp1)**
- **Saeed et al. 2018, BioMed Research International, 2018:1049257**: NeuroSky single **dry electrode at Fp1, earlobe reference**; **n = 28** (18 M, 10 F; age 21–34); 3-min eyes-closed rest; PSS-10 two-class labels with threshold μ + σ/2 (μ = 17.6, σ = 4.04, giving T about 19.6). Correlation-based feature selection kept **high beta (18–30 Hz), low gamma (31–40 Hz) and low beta (13–17 Hz)**. SVM accuracy **78.57%**, kappa 0.44, F-measure 0.662, with **10-fold CV**. All bands with Naive Bayes reached 71.43%; low beta alone reached 71.43%. Beta power increased with PSS, while delta/theta/alpha changes were "not considerable". There were no per-band significance tests, and the kernel description conflicts between Methods and Results. — [Saeed 2018, PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC6323535/)
- A separate single-electrode stress study reported that **absolute power at Fp1 alone gave the lowest accuracy** among its feature sets (search-summary level). — [ResearchGate: EEG Stress Classification of Single Electrode using K-means and SVM](https://www.researchgate.net/publication/355463034_Electroencephalogram_Stress_Classification_of_Single_Electrode_using_K-means_Clustering_and_Support_Vector_Machine)
- (Adjacent, workload not stress) A PLOS ONE 2017 study concluded that a single dry Fp1 sensor (NeuroSky) gives a reasonable workload biomarker. — [PLOS ONE 2017](https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0174949)
- A 2025 arXiv preprint on personalised stress detection ("hdrEEG", linking EEG to cortisol, HRV and self-report) used **Fp1 and Fp2 with an Fpz reference**, the same geometry as the prototype brow bar. Results were not read; it is a preprint. — [arXiv 2509.13875](https://arxiv.org/pdf/2509.13875)

**4–5 channel consumer headsets**
- **Saeed et al. 2020, Sensors 20(7):1886**: Emotiv Insight at **AF3, AF4, T7, T8, Pz**, CMS/DRL on the left mastoid, 128 Hz; **n = 33** recorded, of whom 20 had expert labels (10 stress / 10 control) and 21 had PSS labels (12/9); 3-min eyes-closed rest. With PSS labels, **no feature was significant**. With expert labels (psychologist interview plus PSS), the significant features were beta at AF3 (p = 0.04), gamma at AF3 (p = 0.03) and the combined alpha asymmetry αa (p = 0.0005). Best accuracy was **85.20% (SVM) / 85.15% (LR) using αa alone**; gamma alone reached 70.32% and beta alone 55.07%. **10-fold CV**; no LOSO. — [Saeed 2020, PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC7180785); [arXiv preprint](https://arxiv.org/pdf/1907.07671)
- **Arsalan et al. 2019 (EMBC; arXiv 1905.06384)**: 4-channel **Interaxon Muse** plus GSR and PPG for perceived stress (PSS/STAI labels); best accuracy **75% (MLP)**. — [Arsalan EMBC 2019, arXiv](https://ar5iv.labs.arxiv.org/html/1905.06384)
- **Arsalan, Majid, Butt, Anwar 2019, IEEE JBHI (doi 10.1109/JBHI.2019.2926407)**, "Classification of Perceived Mental Stress Using A Commercially Available EEG Headband": its aim was to find the appropriate recording *phase* (pre-activity vs post-activity) for perceived-stress classification. A citing paper reports **92.85% with MLP**, but the phase, channels and validation were not confirmed in this session (search-summary level). — [Semantic Scholar](https://www.semanticscholar.org/paper/Classification-of-Perceived-Mental-Stress-Using-A-Arsalan-Majid/0d9e5771d194c180ecfd55d8eced43e3c8471b13); [scite](https://scite.ai/reports/classification-of-perceived-mental-stress-68bwE4g)
- A later Muse-based perceived-stress dataset (same group, per search results) used 28 participants, eyes closed, with commercially available Muse headbands. (search-summary level) — [SciTePress 2023](https://www.scitepress.org/Papers/2023/116283/116283.pdf)

**Validation and leakage**
- A 2026 systematic review of explainable AI for EEG stress/mental-state analysis (46 studies) assessed leakage risk: random splits, k-fold, or subject-independent testing. Studies reporting both protocols show a large, systematic drop under LOSO, e.g. **92.86% to 73.30%** on the same stress dataset. (search-summary level; final publication status not checked) — [Discover Artificial Intelligence 2026](https://link.springer.com/article/10.1007/s44163-026-02393-8)
- An EEG + VR stress study reported about **97% subject-specific vs about 67% LOSO** accuracy, which the authors read as strongly individual stress signatures. (search-summary level) — [MAKE 2026, MDPI](https://www.mdpi.com/2504-4990/8/9/255)
- Outside stress: a schizophrenia-EEG preprint cites an estimate that about 65% of published works use flawed evaluation such as epoch-based instead of subject-based splits (preprint). A neonatal-seizure EEG review of 48 studies found a significant association between leave-one-patient-out and lower reported accuracy. A preliminary arXiv study on data partitioning in cross-subject EEG deep learning addresses the same issue. — [medRxiv preprint](https://www.medrxiv.org/content/10.64898/2025.12.04.25341680v2.full); [Neonatal leakage review, PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC13339558/); [arXiv 2505.13021](https://arxiv.org/pdf/2505.13021)
- (Wearable, non-EEG) A 2026 Sensors paper on wearable stress detection reports **27–61 macro-F1 points of inflation under leakage**. — [Sensors 2026, doi 10.3390/s26206425](https://doi.org/10.3390/s26206425)
- Accuracies with many channels on acute-stress tasks reach the 90s (TSST 92.31%; SVM-ECOC up to 97.61%), but Katmah does not report validation schemes uniformly. — [Katmah 2021](https://www.mdpi.com/1424-8220/21/15/5043)

### Inferences
- In Saeed 2018 and 2020, each subject contributes one 3-minute recording, and 10-fold CV appears to be over subjects. That makes it effectively cross-subject, which is good. However, n is tiny (20–28), and features were chosen with t-tests or CFS on the full labelled set before CV. That is a selection-bias leak that inflates accuracy. Expect real-world cross-subject accuracy for perceived-stress classification from 1–5 channels to be well below the reported 78–85%.
- Window-level k-fold on SAM-40/DEAP-style data (overlapping or adjacent windows from the same trial in train and test) is the main leakage route. Any vendor or academic figure above about 90% from few channels should be checked for subject-wise or session-wise splits.
- For product design, the evidence favours a **personalised baseline** (within-user, longitudinal) over a universal classifier. The about 30-point LOSO drop implies large between-subject variance in stress signatures.

### Gaps
- Full text of Arsalan JBHI 2019 (n, phase-by-phase accuracy, channels selected, validation) was not accessible (Semantic Scholar returned 403).
- Attallah 2020 (minimum frontal electrodes) was not found by search; its results are unverified.
- No study found reports a 1–2 channel *temporal-only* (T7/T8 or TP9/TP10) stress classifier with LOSO validation.
- Brookshire et al. 2024 (Frontiers in Neuroscience, data leakage in translational EEG deep learning) is a known lead that was not verified in this session.

---

## Q4. Frontal alpha asymmetry: reliability, effect size, reference dependence, state vs trait

### Takeaway
For acute psychosocial stress, FAA's pooled effect is null (SMD about 0 at both F3/F4 and F7/F8, 8 studies each). Large-sample reliability work finds no population-level frontal asymmetry and urges care with frontal FAA. Methodologists stress that FAA results depend on reference montage, with CSD/Laplacian recommended to remove non-frontal alpha. The positive FAA results in stress ML papers (e.g. 85% in Saeed 2020) come from tiny samples and mix in temporal asymmetry.

### Cited Findings
- Vanhollebeke 2022: FAA F3–F4 SMD = −0.01 [−0.20, 0.22], p = 0.93 (8 studies). F7–F8 SMD = −0.02 [−0.19, 0.15], p = 0.84 (8 studies; I² = 0%). Parietal asymmetry (3 studies) was not significant. FAA "varies inconsistently" across stress phases. — [Vanhollebeke 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9095895)
- A large-scale short-term reliability study (Brain Structure and Function 2022) on distinct EEG systems found **no population-level alpha asymmetry at frontal electrodes**. It concludes that EEG alpha asymmetry is overall reliable but that **frontal** alpha asymmetry "should be assessed with more care". — [Brain Struct Funct 2022, PMC8843903](https://pmc.ncbi.nlm.nih.gov/articles/PMC8843903/); [Springer](https://link.springer.com/article/10.1007/s00429-021-02399-1)
- Allen et al. (2018 Psychophysiology special-issue overview, "Frontal EEG alpha asymmetry and emotion: from neural underpinnings and methodological considerations to psychopathology and social cognition"): methodological variability, **especially reference montage**, affects replicability of FAA. The surface Laplacian (CSD) can reduce contamination of frontal alpha by non-frontal alpha sources. — [Allen et al. 2018 PDF](https://static1.squarespace.com/static/57ab59ce893fc0d6eb450ccb/t/62e0483d87ef8402c14e2ffe/1658865725991/Allen_2017_frontal_EEG_alpha_asymmetry.pdf)
- Reznik & Allen 2018 (Psychophysiology, doi 10.1111/psyp.12965) argue that FAA should be explicitly modelled as a predictor, outcome, mediator or moderator (trait-like capability vs state response) to make research theory-driven. — [Reznik & Allen 2018, Wiley](https://onlinelibrary.wiley.com/doi/abs/10.1111/psyp.12965); [ResearchGate](https://www.researchgate.net/publication/318907206_Frontal_asymmetry_as_a_mediator_and_moderator_of_emotion_An_updated_review_REZNIK_and_ALLEN)
- Positive stress-ML result: Saeed 2020 combined frontal (AF3/AF4) and **temporal (T7/T8)** alpha asymmetry as αa = αf + αt. It was the most discriminative feature (p = 0.0005; 85.2% SVM), but with only 20 expert-labelled subjects, and no feature was significant under PSS labels. Each asymmetry was computed as a normalised difference against the CMS reference on the left mastoid. — [Saeed 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7180785)
- Katmah notes that amplitude asymmetry performed well for acute-stress estimation in one study but was influenced by HRV biofeedback. — [Katmah 2021](https://www.mdpi.com/1424-8220/21/15/5043)

### Inferences
- **Direct design implication:** with a single-mastoid reference (right mastoid, as in this product), L/R asymmetry indices are biased. The right temple electrode sits a few cm from M2, so its bipolar span (and alpha amplitude) is much smaller than the left temple's span to M2. The same holds to a lesser degree for left vs right nose pads or brow sites. Any asymmetry metric (FAA-style or the temporal αt of Saeed 2020) would then be dominated by reference geometry, not hemispheric activity. If asymmetry features are wanted, the montage needs a symmetric reference: linked or averaged mastoids, a midline reference (Fpz, as in the brow bar), or re-referencing to the average of the available channels. Alternatively, rely on within-hemisphere power features (alpha/beta power, ratios) normalised per user. This follows from Allen et al.'s reference-dependence point; it was not tested in any stress study found.
- Given null meta-analytic FAA effects for acute stress, FAA should not be the primary product feature. At most it is a secondary, per-user trended feature.

### Gaps
- Not verified this session (known leads): van der Vinne et al. 2017 (NeuroImage: Clinical) meta-analysis of FAA as a depression marker (reported as essentially null); Thibodeau et al. 2006 meta-analysis of FAA in depression/anxiety; Hagemann et al. on FAA reference dependence and the state/trait split; Allen et al. 2004 on FAA test-retest reliability. Effect sizes and ICCs from these should be pulled directly if the report needs them.
- No stress-specific study comparing mastoid vs average vs CSD reference for FAA was found.
- Exam-stress / naturalistic FAA studies (e.g. Lewis et al. 2007, Biological Psychology) and individual-alpha FAA in MAST (Quaedflieg et al. 2015) are known leads, not verified.

---

## Q5. Chronic / perceived stress (PSS) and resting EEG: which sites and features?

### Takeaway
Resting-state perceived-stress work relies almost entirely on prefrontal (Fp1, AF3/AF4, AF7/AF8) and, through Muse/Emotiv Insight, temporal (T7/T8, TP9/TP10) sites. Beta/high-beta and low-gamma at Fp1/AF3 rise with PSS, and a combined frontal+temporal alpha asymmetry discriminates expert-labelled stress. The findings come from one research group (UET Taxila / Majid, Anwar et al.), n = 20–40, eyes-closed resting recordings. With PSS-only labels, effects are weak or absent.

### Cited Findings
- Saeed 2018 (Fp1, n = 28, 3-min eyes closed, PSS-10): beta trends increased with PSS. The best feature set was high beta + low gamma + low beta (78.57%). Alpha/theta/delta changes were "not considerable". — [Saeed 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC6323535/)
- Saeed 2020 (AF3, AF4, T7, T8, Pz; n = 33; eyes closed 3 min): **PSS-only labels gave no significant features**. Expert labels (psychologist interview covering 18 symptoms plus PSS) gave significant beta at AF3, gamma at AF3, and combined frontal+temporal alpha asymmetry. 15 label disagreements arose between PSS-based and expert labels. — [Saeed 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7180785)
- Arsalan 2019 (Muse 4-ch, PSS/STAI): best 75% (MLP) in the EMBC version with EEG+GSR+PPG. The JBHI version studied pre- vs post-activity recording phase (details unverified). — [Arsalan EMBC 2019](https://ar5iv.labs.arxiv.org/html/1905.06384); [Semantic Scholar JBHI](https://www.semanticscholar.org/paper/Classification-of-Perceived-Mental-Stress-Using-A-Arsalan-Majid/0d9e5771d194c180ecfd55d8eced43e3c8471b13)
- Katmah: long-term stress affected **temporal-parietal and left central/temporal connectivity**. — [Katmah 2021](https://www.mdpi.com/1424-8220/21/15/5043)

### Inferences
- PSS is a weak, noisy label. Saeed 2020's disagreement between PSS and expert labels on 15 participants shows that a product validated only against PSS may not show significant EEG effects at all. Chronic-stress claims need better ground truth: clinician interview, cortisol, or longitudinal within-person designs.
- Beta/gamma rises at Fp1/AF3 in eyes-closed rest are vulnerable to frontalis/EMG and residual eye artifacts. "Chronic stress = more frontal high-beta/gamma" may partly reflect muscle tension, a stress correlate but not a cortical marker. This is more severe at nose-pad positions.

### Gaps
- Hamid et al. (resting EEG and stress, Malaysian group) was not retrieved; its sites and features are unverified.
- No large-n (> 100) resting-EEG vs PSS study was found.
- Muse electrode labels (TP9/AF7/AF8/TP10) are standard for that device, but the search did not confirm them for the specific Arsalan 2019 JBHI paper.

---

## Q6. Does stress show up at temporal/supra-auricular sites specifically, or is it mainly prefrontal? Parietal/occipital alpha?

### Takeaway
The weight of evidence is prefrontal/frontal: meta-analytic alpha and beta effects are "mainly frontal", channel rankings are mostly Fp/AF/F, and the right/ventrolateral PFC is highlighted. Temporal involvement is reported (parieto-temporal alpha/slow-beta, temporal delta coherence, T7/T8 asymmetry as part of a combined index, FT9/T8 in one GA set) but is secondary and less replicated. Parietal asymmetry is null, and Pz-based theta/alpha ratios appear only in single studies.

### Cited Findings
- Alpha changes "mainly reported at frontal electrodes"; beta differences vs control significant only at frontal sites (Minguillon 2016); parietal asymmetry (3 studies) not significant. — [Vanhollebeke 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9095895)
- Central and **parieto-temporal** areas were among the most affected regions for alpha and slow beta. The Stroop color-word task affects temporal and spatiotemporal regions. A temporal-lobe focus appeared in odor and traffic-noise stressor studies. Delta coherence was strong in prefrontal **and temporal** regions at higher stress. — [Katmah 2021](https://www.mdpi.com/1424-8220/21/15/5043)
- The temporal asymmetry αt = (T8−T7)/(T8+T7) contributed to the best discriminating combined feature in Saeed 2020. Only the combined αa (frontal + temporal) is reported as significant, not αt alone. — [Saeed 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7180785)
- The GA-selected 8-channel stress set includes **FT9 and T8** alongside Fp2/F4/FC6 (84.18%, 10-fold CV). (search-summary level) — [IIUM Repository](https://irep.iium.edu.my/105573/)
- The DEAP-derived CCHP set includes one parietal-temporal site (**P7**) among 6 frontal sites. — [Hag 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10527440/)
- The theta/alpha ratio at Fz and Pz was higher under stress (Subhani 2013). Relative gamma was elevated at all sites in Minguillon 2016. — [Vanhollebeke 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9095895)

### Inferences
- Supra-auricular temple sites (about T7/T8, FT7/FT8, TP7/TP8) sit over or near temporalis. Stress-related jaw clenching and temporalis EMG will dominate beta/gamma (> 20 Hz) there. Temporal "stress" features above about 20 Hz are likely muscle-driven, and the product may detect stress partly via EMG. That can be a useful proxy, but it should be labelled honestly and handled in artifact rejection.
- Temporal sites are probably more useful for **alpha-band** features (parieto-temporal alpha/slow-beta suppression), with a symmetric reference, than for beta/gamma.
- Nose-pad electrodes are not standard 10-20 positions. They are inferior to Fp1/Fp2, near the nasion, and will be dominated by EOG (blinks, saccades). No stress study using nose-pad sites was found. The prototype brow bar (Fp1/Fpz/Fp2) maps directly onto the best-supported literature sites, while the nose pads do not.
- Ranking for this montage, based on the cited evidence: brow Fp1/Fp2 (or more lateral AF7/AF8/F7/F8 if the frame allows) > supra-auricular temple (alpha only, with EMG caveats) > nose pads (no evidence, EOG-dominated).

### Gaps
- No study found tests stress at TP9/TP10 or T7/T8 alone vs Fp1/Fp2 alone with matched preprocessing and subject-independent validation.
- No study found reports stress effects at ear-EEG or around-ear (cEEGrid-type) sites. This is covered by other researchers per the brief.
- Occipital alpha (O1/O2) under stress: only incidental appearances (O1/Oz in the GA set; O2 in a mental-task set). No dedicated finding was located.

---

## Q7. Where do results conflict or fail to replicate?

### Takeaway
Conflicts cluster around FAA (null pooled effect vs positive single studies), beta (most studies show an increase, but the pooled effect is not significant and highly heterogeneous), theta and delta (direction flips with paradigm and analysis type), gamma (increase in some studies, "not sensitive" in others), and accuracy claims (subject-dependent 90%+ vs LOSO about 67–73%). Label choice (PSS vs expert) can flip a study from null to significant.

### Cited Findings
- FAA pooled SMD about 0 (F3/F4, F7/F8), while single ML studies report 85% with asymmetry features. — [Vanhollebeke 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9095895); [Saeed 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7180785)
- Beta: 5 of 8 articles report increases, but the pooled SMD is −0.31 (p = 0.29, I² = 80%), with inconsistent numbers between the paper's Results and Discussion sections. — [Vanhollebeke 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9095895)
- Theta: increased in evoked analyses, decreased in induced reactive-phase analyses, and increased in recovery. Delta: decrease vs increase depending on paradigm. — [Vanhollebeke 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9095895)
- Gamma: relative gamma increased at all sites (Minguillon 2016, via Vanhollebeke), whereas Katmah concludes gamma "may not be sensitive" to stress level. — [Vanhollebeke 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9095895); [Katmah 2021](https://www.mdpi.com/1424-8220/21/15/5043)
- Alpha decrease may reflect time pressure rather than stress (Ehrhardt 2021, as cited). — [Vanhollebeke 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9095895)
- PSS vs expert labels: no significant EEG features with PSS labels, but significant AF3 beta/gamma and asymmetry with expert labels, in the same subjects. — [Saeed 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7180785)
- Accuracy collapses under LOSO: 92.86% to 73.30% on the same stress dataset; 97% to 67% in VR-EEG stress. (search-summary level) — [Discover AI 2026 XAI review](https://link.springer.com/article/10.1007/s44163-026-02393-8); [MAKE 2026](https://www.mdpi.com/2504-4990/8/9/255)
- Channel reduction costs accuracy: 32 to 8 channels on DEAP-stress (85.68% to 81.56%, subject-dependent). — [Hag 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10527440/)
- MIST with EEG alone + LDA: 50.00%, vs 86.00% when physiological signals were added. Single-modality EEG can fail outright. — [Katmah 2021](https://www.mdpi.com/1424-8220/21/15/5043)

### Inferences
- The robust, replicable signal for a product is per-user, frontal alpha suppression (plus possibly beta increase) during acute stress, read against a personal baseline and ideally fused with HR/HRV or EDA. Asymmetry and gamma features should be exploratory.
- Validation for the product should use leave-subject-out (or leave-session-out for personalised models), naturalistic stressors beyond MIST/arithmetic to avoid confounding with cognitive load, and a label better than PSS alone.

### Gaps
- No replication attempt of the 4-channel Muse perceived-stress results by an independent group was found.
- No pre-registered stress-EEG study using wearable-geometry electrodes was found.
- Giannakakis 2019 and other 2023–2026 narrative reviews (e.g. deep-learning stress EEG reviews) were not read. They may hold additional channel-level syntheses.
