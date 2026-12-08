# Site-specific signal quality, artifacts, contact and reference engineering for glasses-reachable dry EEG sites

Scope: forehead/brow (Fp1/Fpz/Fp2, AF7/AF8), nose bridge and nose pads, temples (over temporalis), supra-auricular, behind-ear/mastoid, earlobe, in-ear/concha. Device context: glasses with nose pads L/R and supra-auricular temples L/R as candidate electrodes, reference right mastoid, bias (DRL) left mastoid, and a prototype brow bar Fp1/Fpz/Fp2. Research done December 2026. Publication years are given for each source. Preprints are flagged. Stress neurophysiology and form-factor validation are covered by other researchers and are left out here.

---

## Q1. EMG contamination at temporal and forehead sites, and whether stress-related muscle tension can fake "stress EEG"

### Takeaway
Frontalis and temporalis EMG covers about 0 to more than 200 Hz. It peaks at 20–30 Hz over the forehead and has a 40–80 Hz plateau (plus a smaller 20 Hz peak) over the temple. Even a weak 15% contraction reaches 5–10 Hz at facial and anterior scalp sites and shows up near the vertex. Signals above about 20 Hz on the scalp are mostly muscle (paralysis studies found 10- to 200-fold power differences). Facial EMG (corrugator, frontalis, jaw elevators) rises with mental effort and stress. So any beta or gamma "stress" feature from forehead, temple, supra-auricular or ear electrodes is presumed EMG-confounded until shown otherwise. I found no paper that shows directly that a published EEG stress classifier relies on EMG. That is a gap, but the mechanism is well documented.

### Cited Findings
**Spectral and topographic characteristics (Goncharova et al., Clin Neurophysiol 2003; 25 adults, 64 scalp + 4 facial channels, 15/30/70% MVC of frontalis or temporalis)**
- In the average data, EMG covered 0 to more than 200 Hz. Amplitude was greatest at 20–30 Hz frontally and 40–80 Hz temporally, and temporalis spectra also had a smaller peak around 20 Hz. These components weakened and broadened toward the center of the scalp — [Goncharova 2003 PDF](https://www.neurotechcenter.org/sites/default/files/misc/EMG%20contamination%20of%20EEG%20spectral%20and%20topographical%20characteristics.pdf)
- Even a weak (15%) contraction produced EMG detectable near the vertex (P < 0.001) at frequencies above 12 Hz in the average data, and above 8 Hz in some individuals — [Goncharova 2003](https://www.neurotechcenter.org/sites/default/files/misc/EMG%20contamination%20of%20EEG%20spectral%20and%20topographical%20characteristics.pdf)
- Strong contractions (70% and maximum) affected all frequencies from 0 to 200 Hz at all locations. Weak and moderate contractions (15% and 30%) affected **5–10 Hz to 200 Hz at facial and anterior scalp sites** and 15–20 Hz to 200 Hz at central sites — [Goncharova 2003](https://www.neurotechcenter.org/sites/default/files/misc/EMG%20contamination%20of%20EEG%20spectral%20and%20topographical%20characteristics.pdf)
- At the frontal and facial sites, spectra peaked at about 30 Hz, and the peak frequency rose with contraction level from 20–25 Hz to 35–38 Hz. At T7/T8 the spectra showed a broad elevation from 45 to 120 Hz — [Goncharova 2003](https://www.neurotechcenter.org/sites/default/files/misc/EMG%20contamination%20of%20EEG%20spectral%20and%20topographical%20characteristics.pdf)
- EMG spectra often had sharp peaks in the beta range that resembled EEG beta rhythms. For frontalis the individual peak frequency ranged from 16 to 38 Hz (65% of subjects at 22–27 Hz). For temporalis it ranged from 13 to 34 Hz (69% at 19–24 Hz) — [Goncharova 2003](https://www.neurotechcenter.org/sites/default/files/misc/EMG%20contamination%20of%20EEG%20spectral%20and%20topographical%20characteristics.pdf)
- In the monopolar montage, EMG covered the entire scalp by the 22 Hz bin for temporalis contraction and the 38 Hz bin for frontalis. Near the contracting muscles, contamination began at 0 Hz. The authors concluded that "during even modest muscle contractions these scalp electrodes record mostly EMG rather than EEG activity" for peripheral electrodes — [Goncharova 2003](https://www.neurotechcenter.org/sites/default/files/misc/EMG%20contamination%20of%20EEG%20spectral%20and%20topographical%20characteristics.pdf)
- Conclusion: even weak contractions can produce EMG that obscures or mimics alpha, mu or beta rhythms over the whole scalp, and topography varies a lot between individuals. Recognising it "is likely to require recording from an appropriate set of peripheral scalp locations." The common assumption that EMG is flat from about 20 to above 100 Hz was found wrong for most scalp areas — [Goncharova 2003](https://www.neurotechcenter.org/sites/default/files/misc/EMG%20contamination%20of%20EEG%20spectral%20and%20topographical%20characteristics.pdf)
- Laplacian spatial filtering did not remove EMG. It was more sensitive to EMG at 0–20 Hz than monopolar or common-average referencing, because EMG comes from many motor units and muscles in different places — [Goncharova 2003](https://www.neurotechcenter.org/sites/default/files/misc/EMG%20contamination%20of%20EEG%20spectral%20and%20topographical%20characteristics.pdf)

**Paralysis evidence**
- Whitham et al., Clin Neurophysiol 2007 (118:1877–1888): scalp EEG was recorded with and without complete neuromuscular blockade (2 subjects in this report) during rest and cognitive tasks. Power above 20 Hz differed **10- to 200-fold**, and the authors concluded that most scalp EEG above 20 Hz is of EMG origin — [Whitham 2007, DOI](https://doi.org/10.1016/j.clinph.2007.04.027); [PubMed 17574912](https://pubmed.ncbi.nlm.nih.gov/17574912)
- Follow-up (Whitham et al. 2008, "Thinking activates EMG in scalp electrical recordings"): gamma-range scalp rhythms induced by mental tasks are largely EMG unrelated to cognitive effort — [PubMed 18329954](https://pubmed.ncbi.nlm.nih.gov/18329954/)
- In the paralysis work, scalp "noisiness" was greatest over the peripheral scalp (the ring a glasses frame reaches), and 3 of 4 induced gamma responses in an auditory oddball task were hidden by EMG. CAUTION: this came from a search-engine summary of the Whitham/Pope/Fitzgibbon paralysis papers, and I could not confirm which paper it belongs to. The likely candidate is [PMC3404517](https://pmc.ncbi.nlm.nih.gov/articles/PMC3404517); verify before quoting.

**EMG is psychologically reactive, which is the stress confound**
- Shackman et al. 2009 (Brain Topography 22:7–12): EMG "poses a serious risk to inferential validity" for frequency-domain EEG because of its high amplitude, broad spectrum and **sensitivity to psychological processes**. Even weak EMG is detectable across the scalp down to the alpha band. Within-subject GLM correction suits ongoing and induced spectral changes, and ICA "may not represent a panacea" — [Shackman 2009 (PMC2712576)](https://pmc.ncbi.nlm.nih.gov/articles/PMC2712576); [PubMed 19214730](https://pubmed.ncbi.nlm.nih.gov/19214730/)
- Frontalis, corrugator supercilii and orbicularis oris EMG rose steadily over a sustained task while performance stayed stable. The authors read it as "a sensitive index of the degree of exerted mental effort" (van Boxtel group, Tilburg, 1990s) — [Tilburg repository](https://repository.tilburguniversity.edu/server/api/core/bitstreams/72c0c5a1-3bb9-43b6-815f-f60731eb475d/content)
- In a simulated workday, corrugator and frontalis EMG fell during the day, rose again in the evening, and rose during test periods (compensatory effort, TNO 2003) — [TNO](https://repository.tno.nl/SingleDoc?docId=8840)
- Corrugator and lateral frontalis EMG were both sensitive to workload manipulations in a remotely piloted aircraft task (2017) — [Wright State ISAP 2017](https://corescholar.libraries.wright.edu/isap_2017/36); [DTIC report](https://apps.dtic.mil/sti/html/tr/AD1028193/index.html)
- Medial frontalis (mid-forehead) EMG rose with stress-eliciting stimuli and fell under "stress buffering" manipulations (Kukde & Neufeld 1994) — [Kukde & Neufeld 1994](https://publish.uwo.ca/~rneufeld/Neufeld_Webpages/Kukde%20&%20Neufeld%201994.pdf)
- Corrugator activity rose with mental effort but fell when a hard task carried a larger monetary reward (2023 study, via news coverage). Corrugator activity mixes effort and affect — [MedicalXpress 2023 (secondary)](https://medicalxpress.com/news/2023-05-hard-complex-problems-results-distinct.html)

**Facial-movement contamination in emotion-type EEG**
- Zeng et al. 2022 (Frontiers in Neuroscience; 68 participants, 128 channels): spontaneous micro-expressions affected on average **11.5%** of EEG power-spectral features, falling to **3.7%** after artifact removal. Macro-expressions affected about 31% of causality tests, falling to 9% after removal. Effects were mainly high-frequency components at **frontal and temporal** electrodes, and brow and mouth regions explained up to 15%. The study did not test classifier accuracy — [Zeng 2022](https://www.frontiersin.org/journals/neuroscience/articles/10.3389/fnins.2022.1048199/full)
- A 2024 classroom mental-stress study with 11 frontal channels used ASR to reconstruct muscle- and motion-contaminated portions, then ICA, and reported 77–78% balanced accuracy. Frontal-only montages remain exposed to forehead EMG (arXiv preprint) — [arXiv 2405.11394](https://arxiv.org/html/2405.11394v1)

**Temple/temporalis specifics**
- Even **resting (tonic)** temporalis single-motor-unit activity produced prominent reflections in the EEG, largest near the motor unit. EEG filters set at 0.1–70 Hz cannot separate it because the spectra overlap (single-motor-unit study, Frontiers in Human Neuroscience 2014) — [PMC4092367](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4092367/)
- Ear-EEG vs scalp (Kappel et al., BioMedical Engineering OnLine 2017; n = 9): **jaw clenching and biting were the most severe artifacts**. They were larger at ear electrodes than on the scalp, caused the greatest SNR loss in the **gamma** band, and were mainly EMG — [Kappel 2017 (PMC5553928)](https://pmc.ncbi.nlm.nih.gov/articles/PMC5553928); [DOI](https://doi.org/10.1186/s12938-017-0391-2)
- Patent statement: most of the temporalis bulk lies above the hairline, and EMG from the part outside the hairline is much weaker. This bears on how far forward or down a "temple" electrode sits (patent, not peer-reviewed) — [US 10736560](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/10736560)
- Surface EMG from jaw muscles measured directly over the muscle can reach 0–10 mV peak-to-peak (0–1.5 mV RMS), with usable energy mostly at 50–150 Hz (patent, generic sEMG figures, not EEG-site values) — [US 8588883](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/8588883)

### Inferences
- For the team's montage, the supra-auricular temple electrodes sit over or beside the temporalis muscle body. They should be treated as mixed EEG+EMG channels. Their beta and gamma power will mostly track jaw clenching, chewing, talking and tonic temporalis tension. Brow-bar Fp channels will carry frontalis and corrugator EMG at about 20–38 Hz, right in the EEG beta band.
- Because frowning, corrugator and frontalis activity, and jaw tension all rise with effort and stress, a classifier given beta or gamma band power from these sites could reach above-chance "stress" accuracy by detecting muscle tension. That would make it a facial-EMG stress detector, not an EEG one. This is legitimate as a wellness feature if labelled honestly. It is a validity problem if marketed as "brain" stress.
- Recommended engineering controls:
  - (a) Compute a per-epoch EMG index, for example 70–>100 Hz power (sample at ≥250–500 Hz) at the temple channels, and use it as a covariate or rejection criterion.
  - (b) Report stress-model performance with and without beta/gamma features and with EMG-matched epochs.
  - (c) Prefer theta and alpha features (4–13 Hz), noting that weak contractions still reach 5–10 Hz at anterior sites.
  - (d) Consider a deliberate "EMG reference" channel at the anterior temple, used as a regressor and never as a feature.
- Laplacian or bipolar derivations between nearby frame electrodes will not remove EMG, per Goncharova's Laplacian finding.

### Gaps
- I found no study that directly shows a published EEG stress or emotion classifier exploiting EMG (for example by ablation or with paralysed subjects). This is inferred from mechanism and the effect-size evidence above.
- I found no absolute µV values for temporalis or masseter EMG measured at glasses-like sites (temple skin, supra-auricular, nose pad) during jaw clench. Goncharova reports spectra and R² maps, and my extract had no µV values.
- No numeric data was found for corrugator or procerus (frown) EMG at the nose bridge or nose pads.

---

## Q2. EOG contamination at nose and forehead sites, few-channel removal options, and EOG as a stress or fatigue feature

### Takeaway
Blinks exceed about 100–200 µV at Fp1/Fp2, versus about 30 µV at Cz. Ocular propagation falls from frontal to parietal sites and is larger for saccades than for blinks. Nose-pad and bridge electrodes are in practice EOG electrodes: commercial EOG glasses (JINS MEME) use exactly bridge + L/R nose-pad dry electrodes. EOG mainly corrupts delta and theta. With fewer than about 16 channels, ICA is weak, so regression against dedicated EOG channels, ASR, and wavelet methods are the practical tools. Blink rate and blink-rate variability are emerging stress and anxiety features, although the direction of change depends on the task.

### Cited Findings
- Blink artifacts typically exceed **200 µV at Fp1 and Fp2**, versus about **30 µV at Cz** (ERP methods paper) — [PMC10516012](https://pmc.ncbi.nlm.nih.gov/articles/PMC10516012)
- Blink peaks exceed 100 µV, and Fp1, Fp2, Fz, F3 and F4 are the frontal sites most affected (blink-detection paper, arXiv preprint 2025) — [arXiv 2509.04951](https://arxiv.org/html/2509.04951v1)
- Ocular propagation factors decrease from frontal to parietal electrodes and are larger for saccades than for blinks. This is the basis of regression-based ocular correction (Gratton, Coles & Donchin 1983) — [PubMed 6187540](https://pubmed.ncbi.nlm.nih.gov/6187540/)
- Blinks produce spike-shaped waveforms, and vertical eye movements produce square-like ones — [arXiv 2001.00693](https://arxiv.org/pdf/2001.00693)
- Kappel 2017: eye blinks did **not** reduce ear-EEG SNR but reduced scalp SNR in **delta and theta**. Eye movements reduced SNR at frontal, temporal **and** ear electrodes — [Kappel 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5553928)
- Around-ear (cEEGrid) electrodes still capture EOG: a horizontal derivation tracked lateral eye movements and a vertical-ish derivation tracked blinks, with morphology similar to conventional EOG. Eye artifact processing must be planned (Bleichner & Debener 2017) — [Frontiers Hum Neurosci 2017](https://frontiersin.org/articles/10.3389/fnhum.2017.00163/full)
- Ear-EEG sensitivity modelling (Yarici, Thornton, Mandic; arXiv preprint 2022): ocular sources (blink, vertical and horizontal saccades) are prominent in ear-EEG — [arXiv 2207.08497](https://arxiv.org/abs/2207.08497)
- Periauricular "earEOG" (arXiv preprint 2025): a 7.5° horizontal saccade gave about −14.2 µV and a 15° saccade about −39.2 µV, roughly linear (about 2.6 µV/degree for that montage). EOG gain at sites away from the orbit is much smaller than at canthal sites — [arXiv 2506.07193](https://arxiv.org/pdf/2506.07193)
- **Nose-pad EOG glasses (JINS MEME):** voltage is measured unipolarly with three electrodes at the bridge (centre), left nose pad and right nose pad. A Japanese conference abstract describes three metal **dry** electrodes near the nasion and on both sides of the rhinion, giving horizontal and vertical EOG — [Univ. Malta comparative study](https://www.um.edu.mt/library/oar/bitstream/123456789/91738/1/Comparative%20performance%20analysis%20of%20a%20commercial%20wearable%20EOG%20glasses%20for%20an%20asynchronous%20virtual%20keyboard.pdf); [JSMBE abstract](https://www.jstage.jst.go.jp/article/jsmbe/53/Supplement/53_S167_03/_article)
- With these glasses, saccades and blinks were reliably detected and labelled compared with gel EOG, although typing speed in an EOG keyboard was lower (9.9 vs 11.9 characters/min) — [Univ. Malta study](https://www.um.edu.mt/library/oar/bitstream/123456789/91738/1/Comparative%20performance%20analysis%20of%20a%20commercial%20wearable%20EOG%20glasses%20for%20an%20asynchronous%20virtual%20keyboard.pdf)
- The same glasses' blink waveforms were good enough for clinical blink quantification (blepharospasm; higher horizontal-channel blink amplitude in patients) — [PubMed 37332074](https://pubmed.ncbi.nlm.nih.gov/37332074/)
- **Few-channel removal:**
  - Systematic review of wearable-EEG artifact handling (Sensors 2025, 58 studies): ASR pipelines are widely used for ocular, movement and instrumental artifacts. Wavelet transforms and ICA (often with thresholding) are the most common for ocular and muscular artifacts. Channel counts "typically below sixteen" limit spatial resolution and impair source-separation methods. Few studies address dry-electrode or mobility-specific artifact features — [Sensors 2025, 25(18):5770](https://www.mdpi.com/1424-8220/25/18/5770)
  - Comparison of artifact-removal methods for daily-life EEG with few channels (IEEE MeMeA 2022): the literature has rarely considered artifact removal for a limited number of channels, and the minimum channel count needed is not clearly identified — [Politecnico di Torino](https://iris.polito.it/retrieve/handle/11583/2972115/606082)
  - ASR and ICA perform comparably, but ASR is faster and better suited to online correction (review) — [arXiv 2106.13081](https://arxiv.org/pdf/2106.13081)
  - Single-channel options decompose first (DWT or CEEMDAN) then apply ICA to the decomposed components — [PMC9532603](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9532603/)
- **EOG as a stress or fatigue feature:**
  - Blink rate tends to rise under difficult tasks or anxiety-provoking situations, but blink rate can fall under visual or mental workload. EOG is often filtered out in stress studies, discarding the information (arXiv preprint 2024) — [arXiv 2411.17935](https://arxiv.org/abs/2411.17935v2)
  - EOG + EDA during a cold-pressor test gave several anxiety-specific markers, including blink-rate variability (JMIR 2025) — [JMIR XMed 2025](https://xmed.jmir.org/2025/1/e69472)
  - Spontaneous blink rate, blink amplitude and their variability were proposed as state and trait anxiety biomarkers (PLOS ONE, December 2025) — [PMC12694841](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12694841/)

### Inferences
- In the team's montage, the nose pads referenced to the right mastoid will be dominated by ocular potentials. The difference between left and right nose pads gives a horizontal-EOG-like channel, and the bridge or mean of the pads against the mastoid gives a vertical-EOG-like channel, mirroring JINS MEME. Their best use is (a) EOG regressors for the Fp and temple channels and (b) blink and saccade features (rate, duration, amplitude, variability) for the stress model. They are not good primary EEG channels.
- Brow-bar Fp channels will see blinks of hundreds of µV. Delta and theta from Fp sites are unusable without blink rejection or regression. Frontal-theta stress features are therefore most exposed to EOG, while alpha is less affected.
- With 4–7 channels, ICA is unreliable. A practical pipeline is: dedicated EOG channels (nose pads) with regression or adaptive filtering, then ASR or wavelet thresholding, then epoch rejection using EOG and EMG indices.

### Gaps
- No published blink or saccade amplitude (µV) was found specifically for **nose-pad** electrodes (JINS MEME papers in my results do not report µV values). Inference: amplitudes are similar to or larger than Fp sites because the pads are closer to the orbit, but this needs bench measurement.
- No study was found that quantifies EOG leakage into supra-auricular electrodes.

---

## Q3. Dry-electrode performance: impedance by site and material, skin preparation, pressure, sweat, comfort

### Takeaway
Wet Ag/AgCl targets under 5–10 kΩ. Dry contacts on hairless skin typically reach tens to a few hundred kΩ, and on hairy sites hundreds of kΩ to MΩ. Clinical dry-pin systems run at about 0.3–0.4 MΩ median. Hairless glasses sites (forehead, nose, behind ear) are the easiest for dry contact. Higher and fluctuating impedance mainly shows up as extra delta/theta power, more baseline noise and more mains pickup, while alpha and beta are largely preserved at rest. About 2–3 N of contact force per electrode is a reported comfort/impedance optimum. Sweat lowers dry-contact impedance over minutes, but displacement resets it.

### Cited Findings
- **Hinrichs et al. 2020** (Scientific Reports; F1 dry headset with 19 spring-loaded double-pin electrodes vs Inomed wet Ag/AgCl):
  - Dry impedance mean **0.4 MΩ**, median **0.31 MΩ**, maximum 7.6 MΩ, with 74% of channels under 0.5 MΩ. Wet electrodes were kept under 5 kΩ.
  - Artifact-free epochs were lower for dry: resting EEG 85.6% vs 88.1%, VEP 88.5% vs 95.5%, P3 83.3% vs 92.2%.
  - Pre-stimulus baseline SD was higher for dry: P3 2.2 vs 1.7 µV, P100 0.43 vs 0.37 µV.
  - Resting **delta power was higher with dry at all impedance ranges, theta higher at 0.31–8 MΩ, and alpha and beta did not differ**. The authors read the extra low-frequency power as "underlying artifactual signal fluctuations."
  - Comfort at 60 min was 5.07 (dry) vs 3.24 (wet) on a 7-point scale. Preparation took 4.0 vs 6.4 min.
  — [Hinrichs 2020 (PMC7090045)](https://pmc.ncbi.nlm.nih.gov/articles/PMC7090045)
- Kam et al. 2019 (NeuroImage; same dry-vs-wet comparison programme): significant positive correlations (r = 0.54–0.89) between dry and wet systems across electrophysiological metrics (figure from search summary) — [Kam 2019 record](https://cris.huji.ac.il/en/publications/systematic-comparison-between-a-wireless-eeg-system-with-dry-elec/)
- Electrode review (Biosensors 2023, 13(1):101), with tabulated contact impedances (frequency rarely given):
  - Wet in practice: 2.8–130 kΩ
  - Semi-dry: 1.5–61.3 kΩ
  - Dry-contact overall: 2.5 kΩ–5.0 MΩ
  - **Multipin, forehead <200 kΩ vs occipital <600 kΩ** (Fiedler 2016)
  - Ag NWs/PDMS: 10 kΩ without hair, <20 kΩ with hair
  - Another dry-contact sensor: <10 kΩ without hair, <20 kΩ with hair
  - Foam: 4–12 kΩ
  - Polyaniline-coated foam: 1.45 MΩ
  - Comb-shaped polymer: 183.5–530 kΩ
  - Capacitive/non-contact: 1–5 MΩ (foam capacitive 1.5 MΩ hairless, 5 MΩ hairy)
  - Microneedles: about 1 kΩ to 2.4 MΩ
  - PEDOT:PSS silk: 0.2 kΩ
  - Reduced graphene oxide on nylon: <32 kΩ
  - Ear-EEG: porous Pt 5 kΩ; CNT/PDMS canal-type 20 kΩ–1 MΩ
  - Bristle sensors rose from 80 kΩ to 150–200 kΩ after 10 months of use
  — [Biosensors 2023 review (PMC9855417)](https://pmc.ncbi.nlm.nih.gov/articles/PMC9855417); [MDPI](https://www.mdpi.com/2079-6374/13/1/101)
- Contact force (same review): an unloaded polymer microneedle electrode measured >200 kΩ, and above 8 N it fell below 10 kΩ (Arai et al.). More pins (21 vs 13) gave lower impedance — [Biosensors 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC9855417)
- Lopez-Gordo et al. 2014 (Sensors review): dry approaches are spiky, capacitive/non-contact or heterogeneous. The first disadvantage without gel or abrasion is higher electrode impedance — [Lopez-Gordo 2014 (PMC4168519)](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4168519/)
- Chi, Jung & Cauwenberghs 2010 (IEEE Reviews in Biomedical Engineering 3:106–119):
  - Dry electrodes rely on skin moisture (sweat), and their impedance "can be quite comparable to wet electrodes after a few minutes due to sweat and moisture buildup."
  - Successful designs either use an active electrode to buffer before any cabling or penetrate the stratum corneum (10–40 µm).
  - The traditional alternative is abrasion to a few kΩ.
  - For fingered dry sensors on hair, "the high skin-contact impedance results in a much larger motion artifact."
  - Soft rubber, fabric and foam electrodes conform better, and a foam electrode showed better motion-artifact resistance than wet or rigid dry Ag/AgCl.
  — [Chi 2010 PDF](https://isn.ucsd.edu/pub/papers/rbme10.pdf)
- In-ear vs forehead (Mandekar et al., Sensors 2022): in-ear electrode impedance at 10 Hz was **20–25 kΩ** across subjects. SNR was **6 (in-ear) vs 8 (forehead)**, and alpha attenuation with eyes open was significant at all in-ear electrodes — [Mandekar 2022 (PMC8879675)](https://pmc.ncbi.nlm.nih.gov/articles/PMC8879675)
- Dry-contact ear-EEG (Kappel et al., IEEE TBME 2019; 12 subjects, actively shielded nano-structured electrodes in individualised earpieces) performed on par with scalp EEG measured near the ear when referenced to Cz. The high dry-contact impedance demands careful instrumentation design — [PubMed 29993415](https://www.pubmed.gov/29993415/)
- **Pressure and comfort:**
  - A study of 12 volunteers varied the electrode normal force up to 4 N and found the best balance of stable impedance and comfort at **2–3 N**, with Shore A90–A98 substrates (Current Directions in Biomedical Engineering 2020) — [DOAJ record](https://doaj.org/article/33abe50013ba4802864e1b694fb3d1f5)
  - Antwerp study (AHFE 2018/2019): a headset with controllable pressure at 14 sites was stepped between 10 and 30 kPa in 2 kPa steps, with discomfort rated by VAS over 30 min. Per-site thresholds are not in the abstract — [TU Delft repository record](https://repository.tudelft.nl/record/uuid:802bc076-12f0-4477-9384-9401b1cee9b9)
  - Eyeglass nose-pad patents describe pressure concentrating at small rigid pad contacts, causing "discomfort, redness, irritation, and even scarring," and propose conformable soft pads (patents) — [US 6340228](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/6340228); [US 4834524](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/4834524)
  - Optical-industry guidance: maximise pad contact area, and well-fitted temple arms should give only slight pressure behind the ear (non-peer-reviewed) — [ZEISS](https://www.zeiss.com/vision-care/us/eye-health-and-care/health-prevention/when-eyeglasses-are-too-tight-the-best-tips-for-relaxed-vision-and-the-perfect-fit.html)
- **Sweat and displacement:** a patent describes sweat building up under a dry electrode so that impedance falls and settles. If the electrode shifts, the new interface lacks the sweat layer, a motion artifact appears, and impedance stays high until sweat re-forms (patent) — [US 9955881](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/9955881)
- Around-ear cEEGrid over 9 h (wet, adhesive): impedance dropped at first and then stayed constant. One spike came from **glasses frames pressing on the electrodes** — [Bleichner & Debener 2017](https://frontiersin.org/articles/10.3389/fnhum.2017.00163/full)
- Consumer forehead/TP9-TP10 dry headband (Muse; flat conductive-ink electrodes at Fpz (reference), AF7, AF8, TP9, TP10): in 2024 comparisons it had "several limitations in signal quality" and the poorest alignment with a research amplifier among devices tested. Spectral measures are more problematic than ERPs — [Kleeva et al. 2024 (PMC10873917)](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10873917/); [PMC11679099](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11679099/); [Frontiers Neurosci 2024](https://www.frontiersin.org/articles/10.3389/fnins.2024.1326139)

### Inferences
- Hairless glasses sites (Fp/brow, nose pads, mastoid skin behind the ear) should reach roughly 10–200 kΩ with soft conductive (Ag/AgCl-coated, conductive silicone, or foam) dry contacts after sweat settling. Supra-auricular sites at the hairline will be higher and more variable unless pins or bristles part the hair.
- Expect the main dry-electrode penalty at **delta/theta (drift and fluctuation)** and in mains pickup, not at alpha. That favours alpha-based stress features and argues for high-pass filtering around 0.5–1 Hz plus impedance-aware epoch rejection.
- Nose-pad force is set by frame weight and temple-arm clamp. Typical spectacles weigh tens of grams, giving well under 1 N per pad (my estimate, unverified). That is below the 2–3 N optimum reported for scalp dry electrodes, so nose-pad contact will be light and easily modulated by facial movement and slippage. Larger, softer conductive pads (more area, not more force) are the comfort-compatible fix.

### Gaps
- No per-site pressure-pain thresholds (kPa) were found for the nasal bridge, nose sides or temple skin. The Antwerp per-site results are behind a paywall.
- No peer-reviewed time course of dry-electrode impedance with sweating during multi-hour **EEG** wear was found (the patent claim and Chi's qualitative statement only).
- The suggested "Li et al. 2017/2020" dry-electrode reviews could not be verified in my searches, and neither could the specific "Seok et al." wearable artifact reviews.
- No paper measured behind-ear vs forehead dry impedance side by side. A Farabbi et al. 2025 behind-ear impedance study exists (BIOSIGNALS 2025, over-the-ear gold brush electrodes best), but its PDF was not retrievable.

---

## Q4. Motion artifacts: walking, talking, chewing, head movement, cable and triboelectric effects, frame slippage

### Takeaway
Motion artifacts come from electrode–skin impedance changes (transverse motion), friction and triboelectric charge (lateral motion), and cable sway. All of them scale with contact impedance. Cable sway was the largest contributor in phantom tests. Jaw activity (clench, bite, chewing) is the worst "motion" artifact at ear and temple sites. Monitoring impedance mismatch continuously, for example by injecting a 1 kHz carrier through the DRL, is an emerging way to cancel motion artifact adaptively.

### Cited Findings
- Chi 2010:
  - Transverse motion causes instantaneous, possibly discontinuous changes in coupling impedance, "similar to the signal arising due to membrane deflections in a microphone."
  - Lateral motion causes friction and triboelectric charge. For this, "no satisfying quantitative models exist," but low skin-electrode impedance (low resistance or high capacitance) directly reduces it.
  - Motion artifacts are not unique to dry electrodes. They can be reduced but not eliminated by mechanically containing relative motion, at some cost in comfort.
  - There is "no known solution to friction-induced artifacts" for non-contact electrodes.
  — [Chi 2010](https://isn.ucsd.edu/pub/papers/rbme10.pdf)
- Chi 2010: non-contact high-impedance inputs settle slowly, taking more than 10–15 s to recover after a lead disruption with a 0.05 Hz high-pass. Practical non-contact designs therefore limit the high-pass to about 0.5–1 Hz — [Chi 2010](https://isn.ucsd.edu/pub/papers/rbme10.pdf)
- Symeonidou et al. 2018 (Sensors; phantom head on a hexapod, vertical 4 cm motion at 1–2 Hz to mimic walking, BioSemi active electrodes):
  - Cable sway is "a major contributor to motion artifacts," causing about a 10% overall SNR drop, and it still mattered with active electrodes.
  - A larger electrode area (6 vs 4 mm) improved SNR by 5–10% at mid frequencies.
  - Up to about 3× electrode mass had no significant effect.
  — [Symeonidou 2018](https://mdpi.com/1424-8220/18/4/1073)
- A 2023 UCF thesis challenges the idea that cable sway alone causes the artifact: correlations were low, and it suggests the electrode itself must move as well — [Rojas 2023 thesis](https://stars.library.ucf.edu/etd2020/1770)
- Kappel 2017: head-movement artifacts were significant for ear electrodes in some bands, and jaw clenching and biting were the most severe artifacts at the ear — [Kappel 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5553928)
- Mobile ear-EEG dataset (24 participants; standing, slow and fast walking, slight running; scalp + cEEGrid): ear-EEG SSVEP accuracy was 40–70% vs 80–95% for scalp. This is partly due to distance from occipital cortex — [arXiv 2112.04176 (dataset paper)](https://arxiv.org/pdf/2112.04176)
- Wet cEEGrids recorded good ERPs seated and during outdoor walking (Debener et al., Scientific Reports 2015) — [Debener 2015](https://www.nature.com/articles/srep16743)
- Dry vs wet during treadmill walking and cycling: dry and wet signals correlated highly, motion artifacts during walking and cycling exceeded background EEG in amplitude for both, and ICA was used before scoring — [PMC5978408](https://pmc.ncbi.nlm.nih.gov/articles/PMC5978408)
- Electrode–motion comparisons (Biosensors 2023 review): a semi-dry vs wet correlation of 90.65% while jogging, and a textile dry vs wet correlation of 95.6% while jogging. A pinned dry electrode during exercise had only 50% correlation, 24% coherence and 1.9 dB SNR — [Biosensors 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC9855417)
- **DRL-stimulus impedance-mismatch monitoring (arXiv preprint September 2026, accepted to IEEE BioCAS 2026; Atapattu, …, Kappel, … Edussooriya):**
  - A 1 kHz sinusoid is injected through the DRL electrode and demodulated to estimate electrode–skin impedance mismatch, which feeds an NLMS adaptive filter followed by a Hampel filter.
  - In 4 participants (head nodding, electrode tapping, jaw clenching), artifact power fell by 6.5 dB (77.6%), 12.6 dB (92.8%) and 9.0 dB (86.4%). The abstract does not map these values to activities explicitly.
  - Alpha modulation was preserved.
  — [arXiv 2609.02777](https://arxiv.org/abs/2609.02777)
- Eyewear ECG on similar frames: ECG from nose-pad, ear-pad and frame dry electrodes was of good quality at rest (HRV r > 0.9 vs chest) but dropped slightly during **talking** (GNB 2025 conference paper). An IEEE Access 2025 paper validated eyewear single-lead ECG in 25 participants — [GNB 2025 paper](https://re.public.polimi.it/retrieve/bb3f20bc-b167-4858-9c2f-a254383a3800/GNB_2025_paper_016.pdf); [IEEE Access 2025 (DOAJ)](https://doaj.org/article/644a84ece45e474e887f4fe53332cbaf)
- Accelerometer-flagged motion classes for EEG headsets (patent): talking-type motion falls around 1.0–2.0 Hz — [patent family "System and method for testing contact quality…"](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11432770)

### Inferences
- In glasses, the electrode wiring runs inside the rigid frame, so classic cable sway is small. The dominant mechanisms are likely:
  - (a) **frame slippage and rocking on the nose** (transverse and lateral motion at the nose pads with every step or head nod)
  - (b) **temple-arm flex from jaw movement**, since chewing and talking move the skin over temporalis and around the ear and modulate supra-auricular contact
  - (c) the battery or electronics pod acting as a swinging mass at the temple tips
- Mitigations:
  - Soft, high-area conductive pads at the nose
  - Spring-loaded or compliant supra-auricular contacts
  - An on-frame IMU to flag gait (about 1–2 Hz) and jaw events
  - Active (buffered) electrodes or very short high-impedance runs
  - Continuous impedance or mismatch monitoring via a small carrier on the bias electrode (as in the 2026 preprint), used both for epoch quality scoring and as an adaptive-filter reference
- Talking and chewing are confounded with stress-relevant daily contexts (meetings, eating under time pressure). Artifact rejection rates should therefore be reported per context so that "stress" is not decoded from activity type.

### Gaps
- No study was found that quantifies EEG artifact amplitude separately at nose-pad, temple or supra-auricular glasses sites during walking, talking or chewing.
- No measurement of glasses frame slippage (mm) and its electrical consequence was found.
- Triboelectric artifact magnitudes for frame materials (acetate, TR90, metal) on skin were not found.

---

## Q5. Reference and bias/DRL placement: mastoid vs earlobe vs nose vs linked vs average; short inter-electrode distance

### Takeaway
Reference choice strongly changes anterior alpha asymmetry. Hagemann et al. 2001 found poor agreement across references at anterior sites but good agreement at posterior sites, and substantial alpha at the reference sites themselves. Ear and mastoid references are not electrically quiet: they pick up ECG and pulse (carotid) and jaw/neck EMG. Signal amplitude scales roughly linearly with inter-electrode distance, so a supra-auricular electrode referenced to the same-side mastoid will record small differential signals. DRL works even when capacitively coupled, and its site can sit on any low-artifact skin.

### Cited Findings
- Hagemann et al. 2001 ("The quest for the EEG reference revisited: a glance from brain asymmetry research," Psychophysiology): EEG was recorded against Cz and re-derived to linked ears, average reference and CSD. **Alpha asymmetry agreed poorly across reference schemes at anterior sites but agreed well at posterior sites**, and there was substantial alpha activity at the reference sites — [Hagemann 2001 record](https://acnpsearch.tweb-dev.unibo.it/singlejournalindex/84525795)
- Linked ears or mastoids did not appear to change asymmetry magnitudes much in an older small-sample study (flagged as small samples). CAUTION: this came from a search summary and the source is uncertain. It may be the 1995 P300 asymmetry paper ([Downstate PDF](https://www.downstate.edu/research/centers-departments/henri-begleiter-neurodynamics-laboratory/_documents/pdf/1995-Alexander-P300%20hemispheric%20amplitude%20asymmetries.pdf)), and it concerns P300, not resting alpha.
- A 2022 resting frontal alpha asymmetry study (n = 139) compared mastoid-referenced and CSD-transformed indices — [PMC9532346](https://pmc.ncbi.nlm.nih.gov/articles/PMC9532346)
- **ECG and pulse at ear and mastoid:** ECG artifact "is observed best in referential montages using earlobe electrodes A1 and A2." The cardiac field reaches the head especially when impedance is high or a reference sits near a vessel over the mastoid or earlobe — [Medscape/eMedicine EEG Artifacts](https://www.emedicine.com/neuro/topic678.htm)
- The pulse artifact affects the mastoid region because the carotid artery is close, and re-referencing to mastoids spreads the pulse to all channels (vendor technical note) — [Brain Products](https://pressrelease.brainproducts.com/eeg-artifacts-handling-in-analyzer/?seq_no=2)
- Eyewear dry electrodes at the nose pad and ear pad record good single-lead ECG (IEEE Access 2025). The cardiac field is therefore readily measurable between glasses contact points, which implies ECG contamination of nose-pad/mastoid EEG derivations — [IEEE Access 2025](https://doaj.org/article/644a84ece45e474e887f4fe53332cbaf)
- Ear-EEG modelling (arXiv preprint 2022): expected signal amplitude scales **roughly linearly with inter-electrode distance**, and bilateral (cross-head) montages give larger potentials — [arXiv 2207.08497](https://arxiv.org/pdf/2207.08497)
- Around-ear electrodes can span larger distances than in-ear ones, which supports larger amplitudes (Meiser et al. 2020, Brain Topography forward modelling) — [PMC7593286](https://pmc.ncbi.nlm.nih.gov/articles/PMC7593286)
- In-ear recordings are generally weaker than scalp because of source distance and electrode geometry — [PMC11207223](https://pmc.ncbi.nlm.nih.gov/articles/PMC11207223)
- cEEGrid: ear-EEG amplitudes are much smaller than scalp because of short inter-electrode distance. For a transverse temporal source, the best bipolar cEEGrid channel is "small in amplitude." In that system, the reference and DRL are two electrodes behind the right ear — [Bleichner & Debener 2017](https://frontiersin.org/articles/10.3389/fnhum.2017.00163/full)
- Dry in-ear vs scalp (Moumane et al., Frontiers in Neuroscience 2024): alpha during eye closure had smaller amplitude and slightly lower SNR in-ear. Cross-correlations with scalp were significant in about 80% of cases, especially for the FT11–FT12 and T7–T8 derivations — [Moumane 2024](https://frontiersin.org/articles/10.3389/fnins.2024.1441897/full)
- Dry-contact ear-EEG matched scalp EEG near the ear **when referenced to Cz**, showing that the reference distance drives usable amplitude — [Kappel 2019](https://www.pubmed.gov/29993415/)
- Muse uses **Fpz as reference** with AF7/AF8/TP9/TP10 actives, and its spectral validity is contested — [Frontiers Neurosci 2024](https://www.frontiersin.org/articles/10.3389/fnins.2024.1326139); [PMC11679099](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11679099/)
- Patent guidance for hearing-aid EEG: place the reference well away from active electrodes (for example the opposite ear) to enlarge the potential difference and reduce cross-talk (patent) — [US 9700261](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/9700261)
- **DRL:** conventional systems use a driven-right-leg active ground to minimise common-mode noise. Kim et al. showed that an active ground is highly effective at reducing line noise **even when capacitively coupled**. A wireless, isolated, shielded system with an active ground had "virtually absent" 60 Hz — [Chi 2010](https://isn.ucsd.edu/pub/papers/rbme10.pdf)
- DRL loops can have stability problems, and DRL-less front ends (differential amp + notch) and single-ended active-electrode driving circuits have been proposed — [Unibo "Driving Right Leg" paper](https://cris.unibo.it/retrieve/handle/11585/551032/e1dcb339-b036-7715-e053-1705fe0a6cc9/PP%20A_Driving_Right_Leg_Circuit_DgRL.pdf); [Wikipedia: DRL overview](https://en.wikipedia.org/wiki/Driven_right_leg_circuit)

### Inferences (applied to the team's montage)
- **Right supra-auricular vs right-mastoid reference:** the electrodes are a few cm apart on the same side, so this channel will have small brain amplitude (distance scaling) and will be dominated by local temporalis EMG and mastoid ECG/pulse. **Left supra-auricular vs right mastoid** is a long, cross-head derivation with larger amplitude. Expect left/right asymmetry in amplitude that is a montage artifact, not brain asymmetry. Consider computing derived bipolars after acquisition (for example L-supra minus R-supra, Fp1 minus Fp2), or a digitally linked-mastoid reference if a left-mastoid recording channel can be added.
- **Alpha asymmetry from Fp1/Fp2 with a single right-mastoid reference is reference-biased.** The right-side reference is closer to right-hemisphere sites, and Hagemann found anterior asymmetry to be reference-unstable. Prefer reporting the Fp1–Fp2 bipolar or a linked-mastoid re-reference, and validate against a cap.
- **Mastoid reference pros:** hairless, mechanically stable under a temple tip, low EOG. **Cons:** ECG/pulse (carotid), posterior-auricular and sternocleidomastoid EMG, and head-turn motion. An earlobe clip is classically equivalent but impractical on glasses and also carries ECG.
- **Nose as reference** is a poor choice for this application because the nose pads are EOG-dominated. A nose reference would inject EOG into every channel.
- **DRL/bias placement:** left mastoid is reasonable (symmetric to the reference, hairless, stable). Alternatives are the nose bridge or a wide temple-arm contact. DRL quality matters less than balancing the impedance of the reference and active inputs. A larger-area bias contact gives a lower and more stable common-mode return.

### Gaps
- No quantitative study was found of mastoid-reference-induced cancellation at adjacent temporal electrodes (a µV or percentage reduction). This is supported only by distance-scaling modelling.
- No study was found on DRL placement specifically in glasses (nose vs temple vs mastoid) and its effect on CMRR.
- No published REST or common-average comparison was found for montages of 4–7 frame electrodes.

---

## Q6. Ambient interference: mains pickup, impedance mismatch, active vs passive electrodes

### Takeaway
With dry contacts of 0.1–1 MΩ, mains interference is driven mainly by electrode impedance mismatch converting common-mode displacement current into differential noise. In Hinrichs 2020, 50 Hz power in the dry system was lower than in the wet system when dry impedance was below the median (0.31 MΩ), but about 4× higher above it. Buffering at the electrode (active electrodes) or a very short shielded high-impedance path, plus a wireless, battery-isolated design and a good bias return, are the standard countermeasures.

### Cited Findings
- Hinrichs 2020, 50 Hz noise (µV², mean):
  - Below the median impedance of 0.31 MΩ: **dry 10.0 vs wet 33.1** (dry better; the dry system was wireless)
  - Above the median: **dry 45.0 vs wet 11.1**
  - The authors point to path length to the amplifier and shielding effectiveness as possible contributors.
  — [Hinrichs 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7090045)
- Dry-electrode headset patent: matching data-electrode and ground-electrode impedances is "typically not achievable" with dry contacts above about 100 kΩ. External noise sources inject displacement current that the data and ground electrode impedances convert into extra noise (patent) — [US 9060671](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/9060671)
- Chi 2010:
  - Successful dry designs use an active electrode circuit to buffer the signal **before driving any cabling**.
  - Unity-gain active shielding with minimised input capacitance (for example a 5 pF op-amp input) reduces sensitivity to coupling-impedance changes.
  - Very high-impedance nodes are susceptible to stray interference.
  - A fully isolated wireless system with shielding and an active ground nearly eliminated 60 Hz.
  — [Chi 2010](https://isn.ucsd.edu/pub/papers/rbme10.pdf)
- Chi 2010: in noise theory, the input-referred noise is lowest at either very low contact resistance or very high (capacitive) coupling impedance. Intermediate, resistive, poorly coupled contacts (for example cotton at about 200 MΩ) are the worst. Wet Ag/AgCl showed excess low-frequency drift from half-cell offset mismatch — [Chi 2010](https://isn.ucsd.edu/pub/papers/rbme10.pdf)
- Active electrodes still showed cable-motion SNR loss in phantom tests, so buffering alone does not remove cable artifacts — [Symeonidou 2018](https://mdpi.com/1424-8220/18/4/1073)
- MIT glasses-EEG thesis: design changes for the glasses form factor raised impedance and noise, which limited the ability to distinguish brain states — [DSpace@MIT 1721.1/151823](https://dspace.mit.edu/handle/1721.1/151823)

### Inferences
- In a glasses frame, a wireless, battery-powered device with a small ground plane has low common-mode coupling, which helps. The residual mains pickup is set by (impedance mismatch) × (displacement current). The nose pads (light, variable contact) and supra-auricular contacts (hair) will have the largest and most variable mismatch against the mastoid reference.
- Design choices that follow:
  - Put a buffer or AFE input stage close to each electrode (an active electrode or AFE in the frame front and temple tips), or keep high-impedance traces short and guarded.
  - Use a high-input-impedance AFE (GΩ-range common-mode input impedance) so that 100 kΩ–1 MΩ mismatches do not limit CMRR.
  - Use the bias/DRL (it works even capacitively).
  - Run continuous lead-off or impedance monitoring to flag mismatch.
  - Expect notch filtering to be necessary indoors.

### Gaps
- No glasses-specific measurement of 50/60 Hz pickup vs electrode site was found. No published numeric CMRR-vs-mismatch curve for a specific AFE was retrieved in this session (well-known theory, but I did not source a number).

---

## Q7. Practical design guidance from engineering papers (summary of actionable points)

### Takeaway
The engineering literature agrees on several points. Contact physics, not amplifier quality, limits dry-electrode performance. Use soft, conformal, larger-area contacts with moderate force (about 2–3 N on the scalp). Buffer at the electrode and shield. Contain relative motion mechanically. Monitor impedance continuously. Plan for EOG and EMG with dedicated reference channels, because ICA with few channels is unreliable.

### Cited Findings
- "Nearly all aspects of the performance of an electrode are critically limited by the physical properties of the interface between skin and the electrode, rather than amplifier goodness criteria." Dry and non-contact electrodes are unlikely to replace hospital wet electrodes, but are suitable for long-term monitoring — [Chi 2010](https://isn.ucsd.edu/pub/papers/rbme10.pdf)
- Soft or foam dry electrodes increase comfort and contact area, and foam showed better motion-artifact resistance than wet or rigid dry Ag/AgCl — [Chi 2010](https://isn.ucsd.edu/pub/papers/rbme10.pdf)
- A larger electrode area gives a modest SNR gain (5–10%) during motion, and cable sway should be minimised — [Symeonidou 2018](https://mdpi.com/1424-8220/18/4/1073)
- About 2–3 N contact force is the comfort/impedance optimum, with substrate hardness Shore A90–98 — [CDBME 2020](https://doaj.org/article/33abe50013ba4802864e1b694fb3d1f5)
- Dry systems gain comfort (better after 30–60 min than wet) and setup speed (about 4 vs 6.4 min), at the cost of more artifactual epochs and more low-frequency power — [Hinrichs 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7090045)
- Recognising EMG needs peripheral scalp channels, and EMG topography is highly individual, so fixed spatial or spectral filters are inadequate — [Goncharova 2003](https://www.neurotechcenter.org/sites/default/files/misc/EMG%20contamination%20of%20EEG%20spectral%20and%20topographical%20characteristics.pdf)
- Within-subject GLM (regression) correction is sensitive and specific for ongoing and induced spectral EMG changes, and ICA is not a panacea — [Shackman 2009](https://pmc.ncbi.nlm.nih.gov/articles/PMC2712576)
- Wearable artifact pipelines rely on ASR, wavelets and ICA. Channel counts below 16 hinder source separation, and dry/mobility-specific artifacts are under-studied — [Sensors 2025 review](https://www.mdpi.com/1424-8220/25/18/5770)
- cEEGrid lessons:
  - Do not let electrodes touch the auricle (discomfort).
  - Use online impedance monitoring.
  - Coverage matters more than channel count.
  - Glasses frames pressing on around-ear electrodes cause impedance spikes.
  — [Bleichner & Debener 2017](https://frontiersin.org/articles/10.3389/fnhum.2017.00163/full)
- Eyewear multimodal (EEG+EOG+fNIRS) glasses: an SVM reached 79% with all three modalities vs 62% (EEG) and 63% (fNIRS) alone. EOG adds substantial information in a glasses form factor (MIT AttentivU) — [MIT Media Lab AttentivU](https://www.media.mit.edu/projects/attentivu-eeg-eog-fnirs-glasses/overview/)
- AttentivU EEG/EOG glasses used silver (not Ag/AgCl) dry electrodes and evaluated signal quality on 20 drivers in a simulator — [MIT Media Lab publication](https://www.media.mit.edu/publications/ttentivu-a-wearable-pair-of-eeg-and-eog-glasses-for-real-time-physiological-processing/); [AutomotiveUI paper page](https://www.media.mit.edu/publications/attentivu-designing-eeg-and-eog-compatible-glasses-for-physiological-sensing-and-feedback-in-the-car)

### Inferences (design checklist for the team)
1. **Treat nose pads as EOG + bias-quality sensors, not EEG.** Record them at full bandwidth and use them as regressors and for blink and saccade features.
2. **Brow bar (Fp1/Fpz/Fp2) is the best true-EEG site on the frame** (hairless, low impedance). Restrict stress features to theta and alpha with EOG regression, and use bipolar Fp1–Fp2 for asymmetry.
3. **Supra-auricular contacts:** accept them as EEG+EMG mixtures. Use them for (a) alpha (eyes-closed or relaxation markers) via the long cross-head derivation, and (b) an explicit EMG or jaw-tension channel (high-frequency power) to gate or regress the other channels.
4. **Reference:** keep the right mastoid but record the left mastoid as a channel (not only as bias) where the AFE allows, enabling a digitally linked-mastoid reference. Otherwise add a separate bias contact (for example a wide temple-arm pad) and move the reference so that it is symmetric.
5. **Impedance:** target under about 200 kΩ at 10–30 Hz on hairless sites, and track balance between each active electrode and the reference. Inject a small out-of-band carrier on bias for continuous mismatch monitoring.
6. **Mechanics:** use soft conductive-silicone or foam-backed nose pads with maximal area, compliant temple contacts, and an IMU for gait and jaw-event tagging.
7. **Validation protocol:** record jaw clench, frown, eyebrow raise, chewing, talking, walking and head turns per site, and report the band-power inflation (dB) per artifact per site. Test the stress model with beta/gamma removed and with EMG-index-matched epochs.

### Gaps
- No engineering paper evaluating a complete glasses EEG montage (nose pads + temples + mastoid) with quantified per-site artifact profiles was found. The closest are eyewear ECG (IEEE Access 2025), JINS MEME EOG, AttentivU and an MIT thesis.

---

## Q8. Per-site table: site → brain content → dominant artifacts → dry-contact feasibility/impedance → comfort → verdict for stress sensing

### Takeaway
On the frame, the brow (Fp) is the only site that gives reasonably clean dry-contact EEG, and even there blinks and frontalis/corrugator EMG are significant. Mastoid and earlobe are good reference sites with an ECG caveat. Temples and supra-auricular sites are EMG-dominated above about 15–20 Hz. Nose pads are EOG sensors. In-ear/concha gives alpha but is the most jaw-EMG-prone. For wellness stress sensing, the useful "brain" features are theta and alpha from Fp and cross-head derivations. Facial-EMG and EOG features from the temple and nose sites are valid peripheral-physiology features but must be labelled as such.

### Cited Findings
(The supporting citations are in Q1–Q7. The key ones for each site are repeated in the table below.)

| Site | Typical brain signal content | Dominant artifacts | Dry-contact feasibility / impedance | Comfort | Verdict for stress sensing |
|---|---|---|---|---|---|
| **Forehead/brow Fp1/Fpz/Fp2** | Prefrontal theta and alpha. Anterior alpha asymmetry is reference-sensitive ([Hagemann 2001](https://acnpsearch.tweb-dev.unibo.it/singlejournalindex/84525795)) | Blinks >200 µV at Fp1/Fp2 vs ~30 µV at Cz ([PMC10516012](https://pmc.ncbi.nlm.nih.gov/articles/PMC10516012)). Frontalis EMG peaking at 20–30 Hz, reaching 5–10 Hz at 15% MVC ([Goncharova 2003](https://www.neurotechcenter.org/sites/default/files/misc/EMG%20contamination%20of%20EEG%20spectral%20and%20topographical%20characteristics.pdf)). Corrugator/frontalis EMG rises with effort and stress ([Tilburg](https://repository.tilburguniversity.edu/server/api/core/bitstreams/72c0c5a1-3bb9-43b6-815f-f60731eb475d/content); [Kukde & Neufeld 1994](https://publish.uwo.ca/~rneufeld/Neufeld_Webpages/Kukde%20&%20Neufeld%201994.pdf)) | Best on the frame: hairless. Multipin <200 kΩ at forehead vs <600 kΩ occipital; ~10 kΩ for good soft dry contacts on hairless skin ([Biosensors 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC9855417)). Forehead SNR 8 vs in-ear 6 ([Mandekar 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC8879675)) | Good if pressure is spread. A brow bar adds a contact line above the lenses | **Usable**: theta and alpha with EOG regression. Beta/gamma not trustworthy (EMG). Use Fp1–Fp2 bipolar for asymmetry |
| **AF7/AF8 (lateral brow)** | Lateral prefrontal (Muse sites) | Horizontal EOG (saccades). Lateral frontalis and the anterior edge of temporalis | Hairless usually. Muse flat-ink electrodes showed weak spectral validity ([PMC10873917](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10873917/); [PMC11679099](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11679099/)) | Good | Moderate. As for Fp, but with more horizontal EOG and temporalis EMG |
| **Nose bridge / nose pads** | Little independent cortical signal (close to orbit and Fpz). Not used as EEG sites in the literature I found | **EOG dominant**: JINS MEME uses bridge + L/R nose pads with dry electrodes specifically for horizontal and vertical EOG ([Univ. Malta](https://www.um.edu.mt/library/oar/bitstream/123456789/91738/1/Comparative%20performance%20analysis%20of%20a%20commercial%20wearable%20EOG%20glasses%20for%20an%20asynchronous%20virtual%20keyboard.pdf); [JSMBE](https://www.jstage.jst.go.jp/article/jsmbe/53/Supplement/53_S167_03/_article)). ECG (nose-pad eyewear ECG validated: [IEEE Access 2025](https://doaj.org/article/644a84ece45e474e887f4fe53332cbaf)). Frame slippage. Frown and nose-wrinkle EMG (not quantified) | Hairless and works dry (commercial product), but contact force is low and variable (inference) | Pressure points cause redness or irritation with small rigid pads; use large conformable pads ([US 6340228](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/6340228)) | **Not an EEG site. Use as EOG channels**: regressor plus blink-rate and blink-variability stress features ([JMIR 2025](https://xmed.jmir.org/2025/1/e69472); [PMC12694841](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12694841/)). Do not use as reference |
| **Temple (over anterior temporalis, near F7/F8/FT)** | Weak fronto-temporal EEG | **Temporalis EMG**: 40–80 Hz plateau plus ~20 Hz peak, covering the whole scalp by the 22 Hz bin ([Goncharova 2003](https://www.neurotechcenter.org/sites/default/files/misc/EMG%20contamination%20of%20EEG%20spectral%20and%20topographical%20characteristics.pdf)). Present even at rest (tonic motor units) ([PMC4092367](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4092367/)). Jaw clench, chew, talk. Horizontal EOG | Hairless anterior temple works dry. Contact is modulated by jaw movement (inference) | Temple-arm pressure is acceptable if light | **Poor for brain stress features. Good as an EMG/jaw-tension reference channel** |
| **Supra-auricular (above ear, ~T7/T8 hairline)** | Temporal-lobe and auditory activity. Alpha is visible at around-ear and T7–T8 derivations ([Bleichner & Debener 2017](https://frontiersin.org/articles/10.3389/fnhum.2017.00163/full); [Moumane 2024](https://frontiersin.org/articles/10.3389/fnins.2024.1441897/full)) | T7/T8: broad EMG elevation at 45–120 Hz on contraction ([Goncharova 2003](https://www.neurotechcenter.org/sites/default/files/misc/EMG%20contamination%20of%20EEG%20spectral%20and%20topographical%20characteristics.pdf)). Jaw clench/bite are the worst artifacts near the ear, especially in gamma ([Kappel 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5553928)). Eye movements still reach the ear region. Head movement | Hair raises impedance. Pins or bristles are needed. Dry hairy-site values run 100s of kΩ–MΩ ([Biosensors 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC9855417); [Hinrichs 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7090045)) | Temple arms rest naturally here. Keep contacts off the auricle ([Bleichner & Debener 2017](https://frontiersin.org/articles/10.3389/fnhum.2017.00163/full)) | **Alpha usable via cross-head derivation. Beta/gamma EMG-dominated. Same-side mastoid reference gives small amplitude** ([arXiv 2207.08497](https://arxiv.org/pdf/2207.08497)) |
| **Behind-ear / mastoid (TP9/TP10)** | Low cortical signal relative to nearby sites; works well as reference. Alpha is visible at TP9/TP10 in consumer devices | ECG/pulse (carotid) ([Brain Products](https://pressrelease.brainproducts.com/eeg-artifacts-handling-in-analyzer/?seq_no=2); [eMedicine](https://www.emedicine.com/neuro/topic678.htm)). Neck/post-auricular EMG and head turns (inference) | Hairless, good dry contact. Wet cEEGrid behind-ear impedance stable over 9 h ([Bleichner & Debener 2017](https://frontiersin.org/articles/10.3389/fnhum.2017.00163/full)) | Temple tips give natural light pressure behind the ear (optician guidance, [ZEISS](https://www.zeiss.com/vision-care/us/eye-health-and-care/health-prevention/when-eyeglasses-are-too-tight-the-best-tips-for-relaxed-vision-and-the-perfect-fit.html)) | **Best reference and bias site on glasses.** Prefer linked or bilateral mastoids. Monitor ECG leakage |
| **Earlobe (A1/A2)** | Classic "quiet" reference | ECG best seen with earlobe references ([eMedicine](https://www.emedicine.com/neuro/topic678.htm)). Low EMG. Clip motion | Hairless. Needs a clip, so not natural for glasses | Clip pressure for long wear (not quantified) | Good reference electrically. Mechanically awkward for glasses |
| **In-ear / concha** | Temporal and auditory activity. Alpha with smaller amplitude than scalp ([Moumane 2024](https://frontiersin.org/articles/10.3389/fnins.2024.1441897/full)) | **Jaw clench/bite worse than on the scalp; largest SNR loss in gamma.** Blinks do not reduce ear SNR, but eye movements do ([Kappel 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5553928)) | 20–25 kΩ at 10 Hz in-ear ([Mandekar 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC8879675)). Dry ear-EEG feasible with an actively shielded design ([Kappel 2019](https://www.pubmed.gov/29993415/)). Concha impedance is reported higher than ear canal (patent, unverified) | Needs individual or soft earpieces | Only with an earbud add-on. Alpha possible. Very prone to jaw/stress EMG |

### Inferences
- In the current glasses montage, the only channels likely to carry mostly cortical stress-relevant EEG are the brow-bar Fp channels (theta and alpha) and cross-head supra-auricular derivations (alpha). Nose pads and same-side supra-auricular channels will mainly carry EOG and EMG.
- Because EOG (blink rate and variability) and facial/jaw EMG are themselves stress-related, the product can legitimately use them as **multimodal peripheral features**. A rigorous "EEG" claim needs ablation showing that the stress model holds when EMG-band (>~20 Hz) and EOG features are removed or matched.

### Gaps
- No peer-reviewed study was found that reports per-site impedance and artifact amplitudes for the exact set of nose pad, supra-auricular and mastoid sites on a glasses frame. The table combines adjacent evidence (scalp, ear-EEG, eyewear ECG/EOG) with engineering inference, and a bench characterisation on the team's own frame is needed.
- No quantitative comfort or pain thresholds were found for long-wear electrode pressure at the nose bridge, temple or retro-auricular skin.
