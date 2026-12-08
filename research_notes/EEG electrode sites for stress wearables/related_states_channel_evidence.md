# Channel-selection and minimal-channel evidence for stress-related states (emotion, anxiety, workload, fatigue/drowsiness, relaxation): which 10-20/10-10 sites carry them, and which a glasses form factor can reach

Scope note: these notes cover which electrode sites carry states that are confounded with stress. Stress-specific markers and ear-EEG/glasses device validations are covered by other researchers, and are only touched here where they bear on site selection. Research done 7 Dec 2026. Abbreviations: SD = subject-dependent (within-subject) evaluation; SI = subject-independent (cross-subject, e.g., leave-one-subject-out, LOSO); CV = cross-validation; DE = differential entropy; EMG = muscle activity; EOG = eye activity; FAA = frontal alpha asymmetry.

Montage being evaluated (from the assignment): nose pads L/R; supra-auricular temple electrodes L/R (near T7/T8, FT7/FT8, TP7/TP8); reference right mastoid; bias left mastoid; prototype brow bar at Fp1/Fpz/Fp2.

---

## 1. Emotion recognition (SEED, DEAP and others): which channels matter, how much is kept with 4-6 channels, and how much of the "temporal" signal is EMG?

### Takeaway
The best-known minimal-channel result is Zheng & Lu (2015, SEED, 15 subjects, SD evaluation). Four lateral-temporal channels (FT7, FT8, T7, T8) gave 82.88% for 3-class positive/neutral/negative. Twelve temporal/parietal-lateral channels gave 86.65%, slightly better than all 62 channels (83.99% SVM, 86.08% DBN). These sites are almost exactly where the supra-auricular glasses electrodes sit. However, the "critical" information is in the beta/gamma bands at lateral temporal sites. That band and location is the classic temporalis/facial EMG signature. A 2026 J Neural Eng study shows such lateral high-gamma emotion decoding can be fully explained by facial EMG. Accuracy also collapses in cross-subject testing (about 61% for 3 classes on SEED with a linear SVM). Treat temporal-site "emotion" accuracy as an upper bound that is partly muscle-driven, not a brain-level valence measure.

### Cited Findings

**Zheng & Lu 2015 (IEEE Trans. Autonomous Mental Development 7(3):162-175), the SEED channel-selection paper**
- SEED: 62-channel EEG, 15 subjects, film clips, 3 classes (positive/neutral/negative). Average accuracies with all 62 channels: DBN 86.08%, SVM 83.99%, LR 82.70%, KNN 72.60%. — [Zheng & Lu 2015 (search abstract)](https://astro.paperswithcode.com/paper/investigating-critical-frequency-bands-and); [author PDF](https://bcmi.sjtu.edu.cn/home/zhengweilong/pdf/TAMD2014_zwl_final_Submitted.pdf)
- Reduced profiles (DE features): 4 channels = 82.88% (SD 10.92), 6 channels = 85.03% (SD 9.63), 9 channels = 84.02% (SD 10.34), 12 channels = 86.65%. The 4-channel set is FT7, FT8, T7, T8. The 12-channel set starts with FT7, T7, TP7, P7, C5... and is "even better than that of the original 62 channels" (the 62-channel SVM baseline was 83.99%). — [Zheng & Lu 2015 PDF (weilongzheng.github.io), via search snippet](https://weilongzheng.github.io/publication/zheng2015investigating/zheng2015investigating.pdf)
- A survey describes the selection as 6, 9 or 12 important channels in the frontal and temporal regions outperforming all 62 channels. — [ACM Computing Surveys, "Research Progress of EEG-Based Emotion Recognition: A Survey" (2024)](https://dl.acm.org/doi/full/10.1145/3666002)
- Another study reports a temporal subset (FT8, T7, T8, C5, C6, TP7, TP8, CP5, CP6, P7, P8) that beat all electrodes by 2.66%. This is consistent with the 12-channel lateral profile. — [Scientia Iranica paper](https://scientiairanica.sharif.edu/article_23512_41c7a1878568097e3d5e876d7bbf66e5.pdf)
- The critical frequency bands and channels found from the trained DBN weights were beta/gamma at lateral sites. The authors call these "consistent with the existing observations." — [Zheng & Lu 2015 (search abstract)](https://astro.paperswithcode.com/paper/investigating-critical-frequency-bands-and)
- Conflicting labels in later citations: one Transformer paper calls 86.65% an "average subject-dependent accuracy" on SEED, while an MDPI paper labels it a valence result. The original task is 3-class positive/neutral/negative under SD evaluation. — [Transformer paper, Physica A 2022](https://www.sciencedirect.com/science/article/abs/pii/S0378437122004642); [MDPI Sensors 2022 holographic feature maps](https://www.mdpi.com/1424-8220/22/9/3248)
- Earlier work from the same lab (Lu group, IEEE TAMD 2014) reported 87.5% with an 8-electrode set including F7, F8, T7, T8 (snippet text was garbled, so treat as approximate). — [search result referencing the Lu group](https://bcmi.sjtu.edu.cn/~blu/papers/2015/2015-16.pdf)

**Zheng, Zhu & Lu 2017 (IEEE Trans. Affective Computing), "Identifying stable patterns over time"**
- SEED subset: 15 subjects × 3 sessions at least one week apart, 62 channels. DEAP: 32 subjects, 32 channels. — [Zheng et al. 2017, arXiv 1601.02197](https://arxiv.org/abs/1601.02197)
- Stable neural patterns:
  - Lateral temporal areas: more activation for positive than negative emotion in beta and gamma.
  - Prefrontal sites: higher beta/gamma energy for negative than positive emotion.
  - Parietal/occipital sites: higher alpha for neutral, higher delta for negative.
  - Source: [Zheng et al. 2017](https://arxiv.org/abs/1601.02197)
- The top-20 subject-independent features came mostly from beta and gamma at lateral temporal and frontal sites. — [Zheng et al. 2017](https://arxiv.org/abs/1601.02197)
- Validation gap:
  - SEED DE + GELM, within-session 5-fold CV: 91.07% (SD 7.54).
  - Cross-session (same subject, different day): 79.28%.
  - Cross-subject LOSO (linear SVM, DE, 5 bands): 60.93% (SD 13.95), for 3 classes (chance about 33%).
  - Source: [Zheng et al. 2017](https://arxiv.org/abs/1601.02197)
- DEAP 4-quadrant (valence × arousal) result: 69.67% under 5-fold CV. The paper's text is internally inconsistent about which feature produced this. — [Zheng et al. 2017](https://arxiv.org/abs/1601.02197)

**Other channel-reduction studies (mostly SD and optimistic)**
- Graph neural network with channel selection (Comput. Methods Programs Biomed., 2023):
  - All channels: 90.74% (DEAP-Twente), 91% (DEAP-Geneva), 90.22% (SEED).
  - 20% of channels: 82.78%, 84%, 83.93%, i.e., about 7-8 points lost.
  - Source: [PubMed 36745954](https://pubmed.ncbi.nlm.nih.gov/36745954/)
- 1D-CNN with channel and feature selection (Diagnostics, 2023): DEAP 32→10 channels and SEED 62→10 channels. Accuracy roughly 89.0→84.2% (DEAP) and 95.3→91.7% (SEED). The column mapping was read from a table and is uncertain. — [PMC10453543](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10453543/)
- A "cross-subject" channel-wise study (Sensors 2020) claimed 98.93%/99.10% for DEAP valence/arousal and 99.63% for SEED. These figures are far above the cross-subject literature (about 61% in Zheng 2017) and should be treated as likely evaluation leakage. — [Sensors 2020, 20(23):6719](https://doi.org/10.3390/s20236719)
- An evaluation review argues that EEG emotion-recognition results are hard to compare because of dataset size, self-report scales, elicitation and evaluation protocols. It calls for a unified evaluation framework (arXiv preprint, 2025). — [arXiv 2505.18175](https://arxiv.org/pdf/2505.18175)

**EMG contribution to "temporal" emotion information**
- Tonic facial and temporalis muscle activity causes broadband power increases in beta and gamma in scalp EEG, with a lateral/temporal topography. — [Goncharova et al. 2003, Clin Neurophysiol, "EMG contamination of EEG: spectral and topographical characteristics"](https://www.researchgate.net/publication/10588394_EMG_contamination_of_EEG_Spectral_and_topographical_characteristics)
- Tang, Corballis & Hallum 2026 (J Neural Eng 23:056052; bioRxiv preprint March 2026):
  - Design: 64-channel EEG; 14 participants (overt vocalisation) and 21 (imagined vocalisation); 5 emotions; chance 20%.
  - Decoding accuracy: 78.1% overt and 36.4% imagined. High-gamma (50-100 Hz) features were best.
  - Most important channels: lateral T7, T8 and neighbours.
  - Lateral high-gamma EEG correlated with zygomaticus major and orbicularis oculi sEMG.
  - In the sEMG subsample (n=5), EMG-only features reached 42.8%, versus 34.5% for EEG-only. Combining them gave 43.5%, so EEG added nothing beyond EMG.
  - The authors state that SEED, DEAP and similar datasets raise "concern that involuntary facial muscle activity evoked by these emotional stimuli induced EMG contamination of EEG." This is a concern, not a demonstration, because sEMG was not recorded in SEED.
  - They also warn against assuming low-pass filtering removes EMG, because EMG and EEG spectra overlap.
  - Sources: [Tang et al. 2026, J Neural Eng](https://iopscience.iop.org/article/10.1088/1741-2552/aeb073); [bioRxiv version](https://www.biorxiv.org/content/10.64898/2026.03.18.712559v1.full.pdf)
- In Tang et al., Fp1/Fp2 importance for sadness was tentatively attributed to frontalis/corrugator activity. Prefrontal "emotion" features may therefore also be partly muscle-driven. — [Tang et al. 2026](https://iopscience.iop.org/article/10.1088/1741-2552/aeb073)

### Inferences
- **Site match:** The glasses' supra-auricular electrodes sit on the very sites (FT7/FT8, T7/T8, TP7/TP8) that carry most SEED "emotion" information. They also sit directly over the temporalis muscle. In daily life (chewing, talking, jaw clenching, smiling), a temple electrode's beta/gamma will be dominated by EMG.
- **What a temple-only emotion model learns:** Without concurrent EMG/IMU gating and restriction to sub-beta bands, such a model will largely learn facial-muscle state. That is not useless as an affect signal, but it is not "brain".
- **How much is EMG:** No study quantifies the EMG fraction of SEED/DEAP temporal-channel accuracy directly. The best available evidence (Tang 2026, n=5 with sEMG) suggests EMG can account for essentially all lateral high-gamma decoding in an emotion-vocalisation task. A reasonable working assumption: most temporal-site gamma information and a substantial part of temporal beta information is EMG.
- **Accuracy ladder (SEED, 3 classes):**
  - 4 temporal channels SD: about 83%.
  - 62 channels SD: 84-86% (91% with better features and within-session 5-fold CV).
  - Cross-day: about 79%.
  - Cross-subject: about 61%.
  - So the 4-channel penalty (about 1-3 points) is much smaller than the generalisation penalty (about 20-30 points). For a product, generalisation and EMG are the binding constraints, not channel count.
- **Leakage in SEED-style CV:** SEED features are typically computed on short (about 1 s) windows from the same film clip. Sample-level shuffled 5-fold CV places adjacent windows of the same trial in train and test, which inflates SD accuracies. Trial-wise or session-wise splits should be required when comparing.

### Gaps
- The exact 6- and 9-channel electrode lists of Zheng & Lu 2015 were not confirmed from the full text. The PDF exceeded fetch limits and only snippets were seen. Commonly cited lists (not verified here): 6 = FT7, FT8, T7, T8, TP7, TP8; 9 = 6 + Fp1, Fpz, Fp2. The exact train/test split (commonly described as first 9 trials train, last 6 test, per session) was also not verified.
- No study found that reruns SEED/DEAP channel selection after rigorous EMG removal, or restricts features to <30 Hz, and reports how temporal-channel importance changes. This is the key missing experiment.
- Channel-selection results for DREAMER, AMIGOS, MAHNOB-HCI and SEED-IV/V were not retrieved. DREAMER/AMIGOS use 14-channel Emotiv layouts per general knowledge, not verified here. A systematic cross-subject review exists ([arXiv 2212.08744](https://arxiv.org/pdf/2212.08744)) but was not read.
- Alarcão & Fonseca (2019, IEEE TAC) review was not retrieved in this session.

---

## 2. Arousal vs valence: best sites for each; is frontal alpha asymmetry useful for valence in practice?

### Takeaway
Valence-related discrimination in data-driven work comes mainly from lateral-temporal beta/gamma (positive > negative) and prefrontal beta/gamma (negative > positive). Both are EMG-prone. Arousal-like responses (startle) show up mainly as gamma/beta increases. FAA (F4−F3 or Fp2−Fp1 alpha) is theoretically linked to approach/withdrawal rather than valence per se. Its reliability is modest, and meta-analytic evidence (from depression research) shows small or null effects. It is a weak practical valence feature for single-user wearables.

### Cited Findings
- SEED stable patterns:
  - Positive vs negative: lateral-temporal beta/gamma higher for positive; prefrontal beta/gamma higher for negative.
  - Neutral: higher parietal/occipital alpha.
  - Negative: higher parietal/occipital delta.
  - Source: [Zheng et al. 2017](https://arxiv.org/abs/1601.02197)
- DEAP facts confirmed:
  - 32 participants and 40 one-minute music videos; correlates between EEG frequencies and valence/arousal/liking ratings were analysed. — [DEAP record, Univ. Twente](https://research.utwente.nl/en/publications/deap-a-database-for-emotion-analysis-using-physiological-signals/)
  - A later paper attributes valence/arousal accuracies of 72.87 ± 4.68% and 75.00 ± 7.48% to DEAP work. Attribution is unclear; see Gaps. — [Emotion recognition with KNN, Technol. Health Care (2018)](https://journals.sagepub.com/doi/abs/10.3233/THC-174836)
  - The same literature notes gamma-band features classify DEAP best, ahead of beta, alpha and theta. This is consistent with an EMG/high-frequency contribution. — [Technol. Health Care 2018 (search snippet)](https://journals.sagepub.com/doi/abs/10.3233/THC-174836)
- Arousal vs workload dissociation (preprint, 2025):
  - Single-channel EEG, 68 adults.
  - Startle stimuli (stress/arousal) elevated gamma; cognitively demanding auditory tasks elevated theta but not under startle.
  - Source: [Maimon et al. 2025, arXiv 2507.10093 (preprint)](https://arxiv.org/abs/2507.10093)
- FAA theory: the classic valence model links relatively greater left-frontal activity to positive and right-frontal to negative emotion. Researchers have argued this confounds valence with motivational direction (approach vs withdrawal; e.g., anger is negative but approach). — [Int J Psychophysiol 2024, high- vs low-approach sadness and FAA](https://www.sciencedirect.com/science/article/abs/pii/S0167876024001521)
- FAA meta-analyses (depression):
  - van der Vinne et al. 2017: only a small but significant effect, for F4−F3 only, with insufficient diagnostic value. — [ResearchGate](https://www.researchgate.net/publication/318450134_Frontal_alpha_asymmetry_as_a_diagnostic_marker_in_depression_Fact_or_fiction_A_meta-analysis)
  - 2025 npj meta-analysis (1,883 patients, 2,161 controls): non-significant effect sizes. — [npj Mental Health Research 2025](https://www.nature.com/articles/s44184-025-00117-x)
  - Translational Psychiatry 2022 meta-analysis on emotion regulation and hemispheric lateralization in depression. — [Transl Psychiatry 2022](https://www.nature.com/articles/s41398-022-01927-9)

### Inferences
- **Brow bar (Fp1/Fp2):** It is a reasonable FAA proxy location (AF3/AF4/F3/F4 are slightly higher). However, Fp sites are dominated by EOG/blink and frontalis EMG, and FAA effects are small. FAA should be treated as a slow, within-person trend feature (minutes to days), not a per-epoch valence classifier.
- **Arousal:** In the EEG evidence here, arousal is mostly a broadband high-frequency (beta/gamma) and peripheral phenomenon. That overlaps the EMG band at temples and forehead, so EEG-only arousal from glasses will be hard to separate from muscle tension.
- **Glasses temple electrodes:** These give left/right temporal asymmetry, not frontal asymmetry. No evidence was found validating T7-vs-T8 alpha asymmetry as a valence marker.

### Gaps
- The original DEAP (Koelstra et al. 2012) band × region correlation results were not retrieved. Both the PDF fetches failed. From memory (unverified): arousal correlates negatively with theta/alpha/gamma, central alpha decreases with arousal, and single-trial EEG accuracy is near 60% (SD). The 72.87%/75.00% attribution above is likely to a different study and conflicts with that recollection.
- No meta-analysis was found that tests FAA specifically as a valence classifier in healthy users under subject-independent evaluation.
- A reliability claim (FAA test-retest moderate within session, only fair across sessions) appeared in search summaries, but the source paper could not be pinned down.

---

## 3. Anxiety (state/trait; DASPS and similar): sites and features

### Takeaway
Anxiety-EEG classification evidence is thin and dataset-limited. The main open dataset, DASPS, has 23 participants recorded with a 14-channel Emotiv EPOC (frontal/temporal-heavy layout, mastoid references). Reported accuracies are 74-88% with varied label schemes, imbalance correction (SMOTE) and mostly unclear or SD validation. Features are frontal asymmetry indices and band powers from frontal and temporal Emotiv channels. There is no robust evidence that anxiety is separable from generic arousal/stress at any site.

### Cited Findings
- DASPS:
  - 23 participants; anxiety elicited by face-to-face psychological stimulation (recall and imagery of anxiety-inducing situations).
  - Emotiv EPOC, 14 channels plus 2 mastoid references, 10-20 placement.
  - Raw .edf and preprocessed .mat data, segmented into 6 situations per participant.
  - Sources: [Baghdadi et al., DASPS, arXiv 1901.02942](https://arxiv.org/pdf/1901.02942); [IEEE DataPort](https://ieee-dataport.org/open-access/dasps-database)
- Stacked sparse autoencoder on DASPS: 83.50% (2 anxiety levels) and 74.60% (4 levels). — [ResearchGate, SSAE anxiety classification](https://www.researchgate.net/publication/355512925_Stacked_Sparse_Autoencoder_and_Machine_Learning_Based_Anxiety_Classification_Using_EEG_Signals)
- State-anxiety framework (PLOS ONE 2022):
  - Uses DASPS with HAM-A labels.
  - Frequency-domain features from selected Emotiv channels: rational asymmetry (RASM), asymmetry index (AI) and mean power.
  - DWT + random forest with SMOTE: 87.5%.
  - The authors note the limitation of a single dataset with brief exposure trials.
  - Sources: [PLOS ONE 2022, PMC8932601](https://pmc.ncbi.nlm.nih.gov/articles/PMC8932601/); [PDF](https://journals.plos.org/plosone/article/file?id=10.1371%2Fjournal.pone.0265679&type=printable)
- Class imbalance is a recognised problem in DASPS and motivates SMOTE variants. — [Biomed Signal Process Control 2023, Safe-level SMOTE](https://www.sciencedirect.com/science/article/abs/pii/S1746809423000824)
- Frontal alpha asymmetry is cited in this literature as inversely related to stress/anxiety. Related work reports reduced frontal asymmetry in anxious vs relaxed states. — [DASPS-related feature paper (ResearchGate)](https://www.researchgate.net/publication/344865815_Psychological_stimulation_for_anxious_states_detection_based_on_EEG-related_features) (exact source of the asymmetry statement uncertain; it came from a search summary)
- An anxiety-detection BCI/neurofeedback paper also builds on this line of work. — [PMC13363975](https://pmc.ncbi.nlm.nih.gov/articles/PMC13363975/)

### Inferences
- **Emotiv layout vs glasses:** The Emotiv EPOC layout (standard: AF3, F7, F3, FC5, T7, P7, O1, O2, P8, T8, FC6, F4, F8, AF4) overlaps the glasses' temple sites (T7/T8, partly FC5/FC6, F7/F8) and brow sites (AF3/AF4 ≈ near Fp1/Fp2). Of the anxiety literature, DASPS-style features are therefore the most transferable to a glasses montage, but the evidence base is n=23 and a single lab.
- **Is it anxiety at all?** Anxiety elicitation by recall/imagery confounds anxiety with negative valence and arousal. Nothing here shows features that are anxiety-specific as opposed to arousal/negative affect.

### Gaps
- No study was found that isolates frontal-only or temporal-only Emotiv channels on DASPS and compares them with the full 14 channels.
- The validation scheme (SD vs SI) of DASPS papers was not verified. Trait anxiety and GAD resting-state EEG studies (clinical) were not retrieved.

---

## 4. Cognitive workload / mental effort (n-back, arithmetic, MATB, STEW): frontal-midline theta and parietal alpha — can forehead or around-ear sites capture them?

### Takeaway
The canonical workload signature is frontal(-midline) theta increase plus parietal/posterior alpha decrease. These canonical sites (Fz/FCz, Pz/POz) are not reachable by glasses. Around-ear evidence:
- Twelve around-ear cEEGrid channels matched a 84-channel cap within-subject (n-back 95% vs 96%).
- Two-channel models dropped to about 74-76% for both cap (O1/O2) and in-ear.
- A commercial in-ear device reached only 68.4% (2-class n-back) vs 92.9% for conventional EEG.

Prefrontal-only (Fp1/Fp2) workload classifiers exist but lack rigorous head-to-head comparison with Fz/Pz. Workload classifiers degrade when the affective (stress) context changes.

### Cited Findings
- Borghini et al. 2014 review (Neurosci Biobehav Rev 44:58-75), covering pilots and drivers:
  - High mental workload: theta power increases and alpha power decreases.
  - Transition from workload to mental fatigue: increased theta, delta and alpha.
  - Drowsiness: increased blink rate and decreased heart rate.
  - Sources: [Borghini et al. 2014, DOI](https://doi.org/10.1016/j.neubiorev.2012.10.003); [Sapienza IRIS record](https://iris.uniroma1.it/handle/11573/686658)
- Borghini's later research summary states that frontal theta increases and parietal alpha decreases correlate with experienced workload in pilots. This is a profile summary, not a primary paper. — [Borghini CV (Sapienza)](https://labnsi.web.uniroma1.it/sites/default/files/allegati/2026-03/CV_Gianluca_Borghini.pdf)
- Crétot-Richert, De Vos, Debener, Bleichner & Voix 2023 (Frontiers in Neuroscience 17):
  - 15 recruited (n-back n=14; arithmetic n=10).
  - Simultaneous 84-channel wet cap (nose-tip reference) and ear-EEG: two cEEGrids (10 electrodes per ear) plus 2 dry in-ear TIPtrodes.
  - 0-back vs 2-back and easy vs hard arithmetic; stepwise LDA on 1-100 Hz PSD; within-subject 10-fold CV; chance 57%.
  - Results:

    | Task | Channels | Cap EEG | Ear EEG |
    |---|---|---|---|
    | n-back | 12 | 96% | 95% |
    | n-back | 2 | 76% (O1/O2) | 74% (in-ear) |
    | Arithmetic | 12 | 82% | 85% |
    | Arithmetic | 2 | 70% | 69% |

  - Cap vs ear differences were not significant.
  - Alpha decrease with load was the most consistent n-back marker. High beta and gamma increased with load.
  - The authors flag possible overfitting of the 12-channel models. Small text/table inconsistencies exist (73% vs 74%; 81% vs 82%).
  - Source: [Crétot-Richert et al. 2023](https://www.frontiersin.org/articles/10.3389/fnins.2023.895094/full)
- Tremmel et al. 2024 (J Neural Eng 21:066022), commercial IDUN Guardian in-ear EEG alongside conventional EEG during n-back and arithmetic:
  - In-ear n-back: 44.1% (4 classes) and 68.4% (2 classes), above chance.
  - Conventional EEG: 80.3% and 92.9%, significantly better.
  - Source: [Tremmel et al. 2024](https://eprints.soton.ac.uk/499459/1/Tremmel_2024_J._Neural_Eng._21_066022.pdf)
- Prefrontal two-channel workload classification (Transformer, 3-class n-back game) exists. Accuracy and validation were not retrieved. — [ResearchGate 380244028](https://www.researchgate.net/publication/380244028_Assessment_of_Mental_Workload_Using_a_Transformer_Network_and_Two_Prefrontal_EEG_Channels_An_Unparameterized_Approach)
- A 2023 passive-BCI study reports 92.00% and 92.35% low-vs-high workload accuracy from frontal theta features (mean negative theta amplitudes) across several tasks. Only abstract-level detail was seen; the channel set and validation were not verified. — [ResearchGate 375885609](https://www.researchgate.net/publication/375885609_Assessment_of_mental_workload_across_cognitive_tasks_using_a_passive_brain-computer_interface_based_on_mean_negative_theta-band_amplitudes)
- Gevins and Smith-style findings (frontal-midline theta up, alpha down with n-back load) are restated in later neurophysiological workload literature. — [Frontiers editorial on working-memory state estimation](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6218507/)
- Workload across affective contexts (Mühl, Jeunet & Lotte 2014, Frontiers in Neuroscience; n=24; psychosocial stress manipulated during the workload task):
  - Subject-specific workload classifiers transferred between stressed and non-stressed contexts.
  - Performance suffered when training and test contexts differed, regardless of feature domain.
  - Source: [Mühl et al. 2014](https://www.frontiersin.org/articles/10.3389/fnins.2014.00114/full)
- An around-ear adhesive (cEEGrid) thesis classified workload in flight operations. Accuracy was not retrieved. — [Univ. Iowa thesis](https://iro.uiowa.edu/esploro/outputs/graduate/Using-around-the-ear-electroencephalography-EEG-adhesive/9983949695002771)

### Inferences
- **Site reach:** Glasses cannot reach Fz/FCz (frontal-midline theta generator, about 5-8 cm above the brow bar) or Pz/POz/O1/O2 (posterior alpha).
  - Brow bar (Fpz/Fp1/Fp2): sees attenuated, volume-conducted frontal theta. It is heavily contaminated by blinks and saccades, which themselves change with workload.
  - Supra-auricular temple sites: see temporal alpha/theta and, critically, temporalis EMG. In the Crétot-Richert data, high beta/gamma rose with load, and at temples that is plausibly partly EMG and effort-related muscle tension.
- **Expected performance:** The around-ear evidence suggests a few well-placed peri-auricular channels can classify workload within-subject at about 70-75% (2 channels) and much higher with 10+ channels. Glasses temple electrodes are a 1-2 channel analogue per side, so expect the lower range without per-user calibration.
- **Blink metrics:** Rate, duration and inhibition under visual load are available from nose pads and brow bar. They are known workload/fatigue covariates (see Borghini). For a glasses device, EOG-derived features may carry more workload information than the EEG itself.
- **Mühl et al. as a warning:** Stress context shifts the features used for workload. A stress classifier will in turn pick up workload unless training data cross stress × workload.

### Gaps
- No study found reports channel-wise workload accuracy comparing Fp1/Fp2 or forehead-only against Fz/Pz on the same subjects with SI validation. One unverified search summary listed Fp1, Fp2, AF7, AF8, AF3 and F7 as the "most active theta channels" and POz as the best alpha channel in some workload study; the source could not be pinned down.
- STEW dataset details were not retrieved (Lim et al. 2018, about 48 subjects, Emotiv 14 channels, SIMKAP multitasking; from memory, not verified), nor MATB-II channel-selection studies.
- Maglione et al. 2014's workload index (prefrontal theta + parietal alpha) was mentioned in search results, but the primary source was not retrieved.

---

## 5. Mental fatigue and drowsiness (driving): which sites, and how well do forehead EOG and temporal channels do?

### Takeaway
This is the state with the strongest evidence that a glasses-reachable montage works. In SEED-VIG (Zheng & Lu 2017, J Neural Eng; n=23; about 2 h simulated driving; PERCLOS labels):
- Four forehead electrodes (EOG + forehead EEG): forehead EOG alone r = 0.78, forehead EEG alone r = 0.70, fused r = 0.85.
- Temporal channels FT7, FT8, T7, T8, TP7, TP8 performed slightly better than forehead EEG; posterior (parietal-occipital) channels were best among EEG regions.

Drowsiness shows as posterior/parietal theta and alpha increases, temporal gamma decrease, and increased blinks and eye closure. Caveat: the label (PERCLOS) is itself eye-derived, which flatters EOG.

### Cited Findings
- SEED-VIG (Zheng & Lu 2017, J Neural Eng; arXiv 1611.08492):
  - 23 subjects (mean age 23.3, 12 female); about 2 h monotonous simulated highway driving in a real vehicle shell.
  - Continuous vigilance label = PERCLOS from SMI eye-tracking glasses.
  - Temporal EEG = FT7, FT8, T7, T8, TP7, TP8 (6 channels).
  - Posterior EEG = CP1, CPz, CP2, P1, Pz, P2, PO3, POz, PO4, O1, Oz, O2 (12 channels).
  - Forehead: 4 shared electrodes giving both VEO/HEO (EOG) and forehead EEG.
  - Source: [Zheng & Lu 2017, arXiv 1611.08492](https://arxiv.org/abs/1611.08492)
- SEED-VIG results (COR / RMSE):

  | Input | COR | RMSE |
  |---|---|---|
  | Forehead EOG alone (ICA-based) | 0.78 | 0.12 |
  | Forehead EEG alone | 0.70 | 0.13 |
  | Fusion of forehead EOG + EEG (CCNF temporal-dependency model) | 0.85 | 0.09 |
  | Fusion, SVR | 0.83 | 0.10 |
  | Fusion, CCRF | 0.84 | 0.10 |

  - Temporal EEG was slightly better than forehead EEG; posterior EEG was the best single EEG region.
  - The forehead setup "achieves comparative performance using only four shared electrodes in comparison with the temporal and posterior sites."
  - Drowsy vs awake: theta and alpha power increase (notably parietal) and gamma decreases (notably temporal).
  - Validation: each experiment was split into 5 sessions with 5-fold CV, i.e., effectively subject-specific. Cross-subject transfer was left as future work.
  - Source: [Zheng & Lu 2017](https://arxiv.org/abs/1611.08492)
- Follow-up multimodal work on SEED-VIG (deep autoencoder fusion of forehead EOG + EEG) confirms that fusion beats either modality. — [Wu et al., IEEE Trans. Cybernetics 52(5), 2022](https://bcmi.sjtu.edu.cn/~blu/papers/2022/2022-6.pdf)
- Borghini et al. 2014 review: workload→fatigue transition adds theta, delta and alpha power increases; drowsiness adds increased blink rate and lower HR. — [Borghini et al. 2014](https://doi.org/10.1016/j.neubiorev.2012.10.003)
- Driver-drowsiness review (Li & Chung 2022, Sensors 22(3):1100): montage (number, location and type of channels) is a primary design variable, closely tied to wearability and power. — [Sensors 2022](https://www.mdpi.com/1424-8220/22/3/1100); [PMC8840041](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8840041/)
- LaRocco et al. 2020 (Frontiers in Neuroinformatics) systematic review of low-cost headsets:
  - Spectral features can detect drowsiness even with consumer devices, but reliability issues remain for occupational use.
  - Muse dry electrodes sit at FPz (ref), AF7, AF8, TP9 and TP10.
  - Source: [LaRocco et al. 2020](https://frontiersin.org/article/10.3389/fninf.2020.553352/full)
- Stancin et al. 2021 review of EEG features for driver drowsiness detection. — [Sensors 2021, PMC8198610](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8198610/)

### Inferences
- **Near-direct analogue:** SEED-VIG's "temporal" region (FT7/FT8, T7/T8, TP7/TP8) is almost exactly the glasses' supra-auricular sites, and its forehead electrodes are close to the brow bar/nose pads. This is the closest published proof that a glasses-like montage carries vigilance information, though within-subject and in a simulator.
- **Strongest glasses signal:** Nose pads plus brow bar should capture vertical and horizontal EOG well (blink rate, blink duration, slow eye movements, eyelid-closure dynamics). These are the strongest drowsiness predictors available to glasses.
- **Mind the label:** PERCLOS is an eye-based label. EOG's lead over EEG in SEED-VIG partly reflects shared measurement, not superior insight into brain fatigue.
- **Fatigue looks like relaxation:** Posterior/parietal alpha increase is out of reach. The temporal gamma decrease with drowsiness that is reachable is again a band where EMG (reduced muscle tone when drowsy) can contribute. Fatigue-related alpha/theta increases overlap the "relaxation" signature, so a stress-reduction or relaxation detector will confuse calm with drowsy unless EOG/blink features are included.

### Gaps
- No cross-subject numbers were retrieved for SEED-VIG forehead/temporal configurations.
- Time-on-task mental fatigue (non-driving, e.g., prolonged cognitive work) channel studies were not retrieved. Evidence here is mainly driving/vigilance.

---

## 6. Relaxation / meditation / calm (Muse-like neurofeedback): which sites

### Takeaway
Consumer relaxation/meditation systems use forehead (AF7/AF8, Fpz reference) plus behind-ear (TP9/TP10) sites, the closest commercial analogue to a glasses montage. Their "calm" scores are proprietary and presumed alpha/theta-based. A 2025 meta-analysis found small samples and no conclusive evidence that users learn to modulate these targets. Site-level findings are exploratory: some meditation effects appear at TP9/TP10 but not AF7/AF8. The classic posterior-alpha relaxation marker is out of reach for glasses.

### Cited Findings
- Muse electrode positions: forehead AF7 and AF8, reference at Fpz, conductive-rubber ear sensors at TP9 and TP10. — [Treves et al. 2025, JMIR meta-analysis of consumer-grade neurofeedback with mindfulness](https://www.jmir.org/2025/1/e68204/PDF)
- The Muse algorithm is proprietary but likely rewards alpha and theta. The equations behind "Calm" scores were not shared by the manufacturer. — [Treves et al. 2025](https://www.jmir.org/2025/1/e68204/PDF)
- Meta-analysis: sample sizes were small, and there is no conclusive evidence that participants learn to modulate the brain targets (e.g., Muse "Calm" scores). — [Treves et al. 2025](https://www.jmir.org/2025/1/e68204/PDF); [author copy](https://static1.squarespace.com/static/5b313ae755b02cbfbf685a54/t/6852ee8fcaa03d1901e77656/1750265488540/Treves_2025.pdf)
- Juingong meditation study (Muse): the theta/alpha ratio change was significant at TP9/TP10 but not at AF7/AF8. — [Juingong meditation theta/alpha study](https://pdfs.semanticscholar.org/8b55/cee9c2809d995256936eee2cdc1ccf42da1d.pdf)
- Pilot in people with cognitive impairment (portable EEG, smart home): theta at TP9, TP10, AF7 and AF8 was significantly reduced in one meditation session vs rest. — [PMC10306118](https://pmc.ncbi.nlm.nih.gov/articles/PMC10306118/)

### Inferences
- **Electrode correspondence:** Glasses temple electrodes (supra-auricular, near T7/T8, TP7/TP8) are about 2-4 cm from Muse's TP9/TP10. Nose pads and brow bar are near Muse's Fpz/AF7/AF8. Muse-style relaxation metrics (alpha/theta ratios at temporal-mastoid and forehead sites) are therefore the most directly portable "calm" features.
- **Reference placement:** With the reference on the right mastoid, a right temple electrode is only a few cm from it, which will shrink right-side temporal alpha amplitude. Site and reference choice interact here.
- **Calm vs drowsy:** Alpha/theta increases at these sites are shared by relaxation and drowsiness (Section 5). A calm-vs-stress axis built on alpha/theta will mislabel drowsiness as calm unless EOG/blink features are used.

### Gaps
- Classic meditation EEG reviews (e.g., Cahn & Polich 2006; Lomas et al. 2015) and their site-specific findings (frontal-midline theta in focused attention; posterior alpha) were not retrieved this session.
- No validation was found of Muse "calm" against an independent physiological relaxation criterion.

---

## 7. Does a stress classifier confuse stress with workload, arousal or fatigue? Studies that separate them

### Takeaway
Yes. The evidence consistently shows overlap, with only partial separability:
- Workload classifiers degrade when the stress context changes (Mühl et al. 2014).
- Single-channel studies separate relaxed vs workload more easily than stress vs workload.
- Recent preprint and field work (2025-2026) suggests partial dissociation: theta/alpha tracks executive demand, gamma/beta tracks arousal/startle.

Gamma/beta at forehead and temple sites is exactly the EMG-prone band. A 2026 systematic review flags that stress, workload, fatigue and arousal are often computed from the same band-power ratios without controlling for confounds.

### Cited Findings
- Mühl, Jeunet & Lotte 2014 (n=24): subject-specific workload classifiers trained in a stressed or non-stressed context and tested in the other "are able to transfer between affective contexts, though performance suffers." — [Frontiers in Neuroscience 2014](https://www.frontiersin.org/articles/10.3389/fnins.2014.00114/full)
- Maimon, Molcho, Zaimer, Chibotero, Intrator & Yahalom 2025 (arXiv preprint, not peer-reviewed at time of retrieval):
  - 68 adults; single-channel "hdrEEG"; cognitively demanding auditory tasks vs unpredictable startle vs rest; modified STAI.
  - Theta (and a derived feature VC9) increased under cognitive load but not under startle.
  - Gamma (and feature A0) increased with startle.
  - Derived feature ST4 tracked effort and worry; T2 correlated negatively with self-rated calmness.
  - No accuracy figures.
  - Source: [arXiv 2507.10093](https://arxiv.org/abs/2507.10093)
- Field study 2026 (Int J Psychophysiol; 101 adults; single-channel EEG + cortisol + HRV):
  - Graded arousal pattern: startle > emotion > load > rest.
  - A "regulatory" feature (T2) was suppressed under load but not under acute stress.
  - Interpretation: theta/alpha track executive demand, gamma/beta track arousal. The authors cite Maimon et al. 2025 as confirming the double dissociation.
  - Source: [ScienceDirect S0167876026001042](https://www.sciencedirect.com/science/article/abs/pii/S0167876026001042)
- Single-channel EEG workload vs stress (Šečerbegović et al. 2017, CMBEBIH, Springer):
  - Relaxed vs high workload reached 86.66%.
  - Stress (public speaking) vs workload was harder to separate.
  - Detail came from a search summary; full paper not retrieved.
  - Sources: [Springer chapter](https://link.springer.com/chapter/10.1007/978-981-10-4166-2_78); [author PDF](https://www.researchgate.net/profile/Alma-Secerbegovic/publication/315006125_Mental_workload_vs_stress_differentiation_using_single-channel_EEG/links/63e21b122f0d126cd193175e/Mental-workload-vs-stress-differentiation-using-single-channel-EEG.pdf)
- 2026 systematic review of explainable AI for EEG stress and mental-state analysis (Discover Artificial Intelligence):
  - Band-stress associations are frequently interpreted without adequate control for artifact contamination, recording reference, task and vigilance confounds, or the overlap of stress, arousal, workload and fatigue.
  - Workload, fatigue and arousal are often computed from the same band-power ratios used for stress.
  - Source: [Springer, s44163-026-02393-8](https://link.springer.com/article/10.1007/s44163-026-02393-8)
- An in-ear EEG feasibility study assessed stress and mental workload together. This is relevant as a joint-design example; results not retrieved. — [PMC12845603](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12845603/)
- A thesis toward a passive BCI for simultaneous (workload and affect) estimation exists. — [Memorial University thesis](https://memorial.scholaris.ca/server/api/core/bitstreams/8af47a19-9361-45ec-9cdb-a844a459ee49/content)

### Inferences
- **Proposed dissociation axis:** frontal theta for cognitive demand vs high-frequency (beta/gamma) power for arousal/stress. At glasses sites, the high-frequency axis is heavily EMG-confounded (temporalis at temples, frontalis/corrugator at brow, plus jaw clenching under stress). A glasses "stress" detector built on beta/gamma will partly be a muscle-tension detector. That may still correlate with stress, but it will also fire on chewing, talking and concentration-related facial tension.
- **Study design to separate states:** A factorial protocol (stress × workload, plus a fatigue/time-on-task arm and a positive-arousal arm such as exciting video or exercise) is needed, with SI evaluation. Mühl 2014 is the closest template.
- **Drowsiness vs calm:** Use EOG/blink features from nose pads/brow bar as an explicit vigilance covariate so drowsiness is not scored as low stress or calm.
- **Possible conflict of interest:** Maimon et al. and the 2026 field study appear to use the same single-channel hdrEEG (Neurosteer-type, forehead patch per general knowledge). Several authors are likely affiliated with the device developer. This was not verified here; weight accordingly.

### Gaps
- No peer-reviewed study was found that trains a stress classifier and explicitly reports its false-positive rate on workload-only, fatigue-only and positive-arousal-only conditions. This is the key evidence a product team needs.
- The electrode location of the hdrEEG single channel was not stated on the arXiv abstract page.

---

## 8. Summary table: state → best sites → reachable by glasses? → evidence quality

### Takeaway
Glasses-reachable sites (brow bar Fp1/Fpz/Fp2, nose pads ≈ EOG/nasion, supra-auricular temporal FT7/8-T7/8-TP7/8, mastoids) are well-suited to drowsiness/vigilance (via EOG + temporal EEG). They are plausible for SD emotion/arousal (temporal beta/gamma, but EMG-dominated). They are weak for workload (canonical Fz theta / Pz alpha unreachable; around-ear 2-channel ≈ 70-75% SD) and weak for valence via FAA and for anxiety.

### Cited Findings

| State | Best sites in literature (10-20/10-10) | Reachable by glasses? | Typical accuracy / effect and validation | Evidence quality |
|---|---|---|---|---|
| Discrete emotion (positive/neutral/negative) | Lateral temporal FT7/FT8, T7/T8, TP7/TP8 (beta/gamma); prefrontal (gamma, negative); parietal/occipital alpha/delta (neutral/negative) — [Zheng & Lu 2015](https://weilongzheng.github.io/publication/zheng2015investigating/zheng2015investigating.pdf); [Zheng et al. 2017](https://arxiv.org/abs/1601.02197) | **Temporal: yes** (supra-auricular). Prefrontal: yes (brow bar). Parietal/occipital: no | 4 temporal channels 82.88% vs 62 channels 83.99-86.08% (3-class, SD, n=15). Cross-subject about 61% (3-class) | Moderate for SD; low for SI. High EMG confound risk ([Tang et al. 2026](https://iopscience.iop.org/article/10.1088/1741-2552/aeb073)) |
| Valence via FAA | F3/F4 (F4−F3), AF3/AF4, Fp1/Fp2 | Fp1/Fp2 yes (brow bar); F3/F4 no | Small or null effects in depression meta-analyses — [van der Vinne 2017](https://www.researchgate.net/publication/318450134_Frontal_alpha_asymmetry_as_a_diagnostic_marker_in_depression_Fact_or_fiction_A_meta-analysis); [npj 2025](https://www.nature.com/articles/s44184-025-00117-x) | Low; confounded with approach motivation |
| Arousal / startle | Broadband beta/gamma; peripheral signals — [Maimon 2025 preprint](https://arxiv.org/abs/2507.10093) | Yes, but this is the EMG band at temples and brow | No accuracies retrieved | Low-moderate; EMG-confounded |
| Anxiety (state) | Emotiv 14-channel frontal/temporal; asymmetry indices (RASM, AI) — [DASPS](https://arxiv.org/pdf/1901.02942); [PLOS ONE 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC8932601/) | Partly (T7/T8, F7/F8-ish, AF3/AF4 ≈ brow) | 74.6-87.5% (2-4 levels, n=23, SMOTE, validation unclear) | Low (single small dataset) |
| Workload | Frontal-midline theta (Fz/FCz); parietal/occipital alpha (Pz, POz, O1/O2) — [Borghini 2014](https://doi.org/10.1016/j.neubiorev.2012.10.003) | **No** for Fz/Pz/O1/O2. Partial via Fp (attenuated theta) and peri-auricular | Around-ear 12 channels 95% vs cap 96%; 2 channels 74-76% (SD, n=14) — [Crétot-Richert 2023](https://www.frontiersin.org/articles/10.3389/fnins.2023.895094/full). In-ear 68.4% vs scalp 92.9% (2-class) — [Tremmel 2024](https://eprints.soton.ac.uk/499459/1/Tremmel_2024_J._Neural_Eng._21_066022.pdf) | Strong for marker direction; moderate for wearable reach; affected by stress context ([Mühl 2014](https://www.frontiersin.org/articles/10.3389/fnins.2014.00114/full)) |
| Drowsiness / vigilance | Posterior (CPz-Pz-POz-Oz) theta/alpha; temporal gamma decrease; forehead EOG (blinks, eye closure) — [Zheng & Lu 2017](https://arxiv.org/abs/1611.08492) | **Yes**: forehead EOG (nose pads, brow) and temporal FT7-TP8. Posterior: no | Forehead EOG r = 0.78; forehead EEG r = 0.70; fusion r = 0.85 (SD, n=23, PERCLOS label) | Moderate-strong (label partly eye-derived; simulator) |
| Mental fatigue (time-on-task) | Theta, delta and alpha increases (frontal/parietal) — [Borghini 2014](https://doi.org/10.1016/j.neubiorev.2012.10.003) | Partial | Not quantified here | Moderate (review-level) |
| Relaxation / meditation | Alpha/theta; Muse AF7/AF8 + TP9/TP10 (Fpz ref); some effects only at TP9/TP10 — [Treves 2025](https://www.jmir.org/2025/1/e68204/PDF); [Juingong study](https://pdfs.semanticscholar.org/8b55/cee9c2809d995256936eee2cdc1ccf42da1d.pdf) | **Yes** (close analogue of the glasses montage) | Learnability of "calm" not established (meta-analysis, small n) | Low |

### Inferences
- **Sites glasses cannot reach:** Fz, FCz, Cz, F3/F4, C3/C4, Pz, POz, O1/O2 (midline and posterior). That excludes the canonical frontal-midline theta (workload, focused meditation) and posterior alpha (relaxation, drowsiness, workload). The device must rely on prefrontal (Fp), temporal (FT/T/TP) and EOG proxies.
- **Glasses' comparative advantage:** EOG (nose pads + brow bar) for vigilance and drowsiness, and temporal-site signals for arousal/affect. Both are partly non-neural (eye and muscle). This is not necessarily bad for a wellness product, but claims should be framed as physiological state, not cortical stress.
- **Separating stress from confounds with this montage (proposed design, not evidence):**
  1. EOG blink/eye-closure features as a vigilance/fatigue covariate.
  2. Low-frequency (theta/alpha, <13 Hz) temporal and prefrontal features for cognitive demand.
  3. High-frequency temporal power explicitly modelled as muscle tension, gated by IMU/jaw-motion detection.
  4. Per-user baselines, since every SI result here is far below SD.

### Gaps
- No study evaluated all of these states on the same subjects with a glasses-equivalent montage (Fp + nasal + supra-auricular + mastoid reference) and SI validation.
- The effect of the specific reference/bias choice (right mastoid reference, left mastoid bias) on temporal-site information content was not studied in the retrieved literature.
