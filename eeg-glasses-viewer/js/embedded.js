/* ==========================================================================
   Embedded page: electronics, PCB and bare-metal firmware for both variants.
   Sub-sections: block diagram, boards, pinout, netlist, PCB, AFE registers,
   firmware, build. Also generates the firmware code pack (zip).
   ========================================================================== */
(function (EEG) {
  'use strict';
  const U = EEG.util, esc = U.esc, num = U.num;
  const D = () => EEG.embedded;
  const M = (EEG.emb = {});
  const TABS = [['overview', 'Block diagram'], ['boards', 'Boards & parts'], ['pinout', 'Pinout'], ['nets', 'Netlist'], ['pcb', 'PCB'], ['afe', 'AFE registers'], ['firmware', 'Firmware'], ['build', 'Build']];
  const hex = (v, w) => '0x' + v.toString(16).toUpperCase().padStart(w || 2, '0');
  const bin = (v) => v.toString(2).padStart(8, '0');

  /* ---------------- state ---------------- */
  function st(app) {
    const s = app.state;
    if (!s.emb) s.emb = {};
    const e = s.emb;
    e.tab = e.tab || 'overview';
    e.afe = e.afe || {};
    e.ble = Object.assign({ phy: '2M', ci: 15, mtu: 247, evt: 7.5 }, e.ble || {});
    e.build = e.build || {};
    e.net = e.net || { cls: '', q: '' };
    return e;
  }
  M.state = st;
  function vdef(app) { return D().variants[app.v]; }
  function afeKind(app) {
    if (app.v === 'proto') return 'ads1299';
    return app.p.afe || 'compact';
  }
  const inAfe = (app, item, kind) => !item.afe || app.v !== 'product' || item.afe.indexOf(kind || afeKind(app)) >= 0;
  function defaultAfe(vk, kind) {
    if (kind === 'ads1299') {
      const n = vk === 'proto' ? 8 : 4;
      return { fs: 250, sclk: vk === 'proto' ? 8 : 4, refbuf: true, bias: true, biasRefInt: true, srb1: true, test: false, testAmp: 0, testFreq: 0, loff: 'off',
        ch: Array.from({ length: n }, (_, i) => ({ on: true, gain: 12, mux: 'normal', bias: !(vk === 'proto' && i === 7), loff: true })) };
    }
    if (kind === 'compact') return { fs: 250, sclk: 4, refbuf: true, vref4: false, rld: true, test: false, loff: 'off', ch: Array.from({ length: 4 }, () => ({ on: true, gain: 6, mux: 'normal', rld: true, loff: true })) };
    return null;
  }
  function afeCfgOf(app, kind) {
    const e = st(app), key = app.v + ':' + kind;
    if (kind === 'asic') return null;
    if (!e.afe[key]) e.afe[key] = defaultAfe(app.v, kind);
    return e.afe[key];
  }
  function afeCfg(app) { return afeCfgOf(app, afeKind(app)); }

  /* ---------------- firmware target context ----------------
     The variant's own board, or (Product view only) the lab batch board "lab-b": its data from
     EEG.embedded.labBatch.fw is laid over the product definition. Lab-b always uses the compact AFE
     (2 × ADS1292R) and shares the product's compact AFE configuration. */
  function labDef() { const lb = D().labBatch; return lb && lb.fw ? lb.fw : null; }
  function ctxOf(app, lab) {
    const L = labDef();
    lab = !!(lab && L && app.v === 'product');
    const vd = lab ? Object.assign({}, vdef(app), L) : vdef(app);
    const kind = lab ? L.afe : afeKind(app);
    return { lab, vd, kind, cfg: afeCfgOf(app, kind), board: lab ? L.board : app.v === 'proto' ? 'proto_a' : 'product', name: lab ? app.vs.name + ' — ' + L.title : app.vs.name };
  }
  /* The context the Build tab and the code pack use: lab-b when one of its build targets is selected. */
  function fwCtx(app) {
    const L = labDef(), cur = st(app).build[app.v];
    return ctxOf(app, !!(L && app.v === 'product' && L.builds.some((b) => b.id === cur)));
  }
  function target(app, c) { const list = c.vd.builds; return list.find((x) => x.id === st(app).build[app.v]) || list[0]; }

  /* ---------------- register images ---------------- */
  function adsRegs(cfg) {
    const R = D().afeRegs.ads1299, n = cfg.ch.length;
    const muxCode = (m) => (R.muxes.find((x) => x[0] === m) || R.muxes[0])[1];
    const lo = cfg.loff, loOn = lo !== 'off';
    const ilead = lo === 'dc24n' ? 1 : 0, flead = { ac7: 1, ac31: 2, acdr4: 3 }[lo] || 0;
    const mask = (f) => cfg.ch.reduce((m, c, i) => (c.on && f(c) ? m | (1 << i) : m), 0);
    const regs = [];
    const add = (addr, name, val, fields) => regs.push({ addr, name, val: val & 0xff, fields });
    add(0x01, 'CONFIG1', 0x90 | R.rateCode[cfg.fs], [['1', 1, 1], ['DAISY_EN', 1, 0], ['CLK_EN', 1, 0], ['10', 2, 2], ['DR', 3, R.rateCode[cfg.fs]]]);
    add(0x02, 'CONFIG2', 0xC0 | (cfg.test ? 0x10 : 0) | (cfg.testAmp ? 0x04 : 0) | (cfg.testFreq & 3), [['110', 3, 6], ['INT_CAL', 1, cfg.test ? 1 : 0], ['0', 1, 0], ['CAL_AMP', 1, cfg.testAmp ? 1 : 0], ['CAL_FREQ', 2, cfg.testFreq & 3]]);
    add(0x03, 'CONFIG3', (cfg.refbuf ? 0x80 : 0) | 0x60 | (cfg.biasRefInt ? 0x08 : 0) | (cfg.bias ? 0x04 : 0), [['PD_REFBUF', 1, cfg.refbuf ? 1 : 0], ['11', 2, 3], ['BIAS_MEAS', 1, 0], ['BIASREF_INT', 1, cfg.biasRefInt ? 1 : 0], ['PD_BIAS', 1, cfg.bias ? 1 : 0], ['BIAS_LOFF_SENS', 1, 0], ['BIAS_STAT', 1, 0]]);
    add(0x04, 'LOFF', loOn ? (ilead << 2) | flead : 0, [['COMP_TH', 3, 0], ['0', 1, 0], ['ILEAD_OFF', 2, loOn ? ilead : 0], ['FLEAD_OFF', 2, loOn ? flead : 0]]);
    for (let i = 0; i < 8; i++) {
      const c = cfg.ch[i];
      const v = c && c.on ? (R.gainCode[c.gain] << 4) | muxCode(c.mux) : 0x81;
      add(0x05 + i, 'CH' + (i + 1) + 'SET', v, [['PD', 1, (v >> 7) & 1], ['GAIN', 3, (v >> 4) & 7], ['SRB2', 1, 0], ['MUX', 3, v & 7]]);
    }
    const bp = cfg.bias ? mask((c) => c.bias) : 0;
    add(0x0D, 'BIAS_SENSP', bp, [['BIASP8..1', 8, bp]]);
    add(0x0E, 'BIAS_SENSN', cfg.srb1 ? 0 : bp, [['BIASN8..1', 8, cfg.srb1 ? 0 : bp]]);
    const lp = loOn ? mask((c) => c.loff) : 0;
    add(0x0F, 'LOFF_SENSP', lp, [['LOFFP8..1', 8, lp]]);
    add(0x10, 'LOFF_SENSN', loOn && !cfg.srb1 ? lp : 0, [['LOFFN8..1', 8, loOn && !cfg.srb1 ? lp : 0]]);
    add(0x11, 'LOFF_FLIP', 0, [['LOFF_FLIP8..1', 8, 0]]);
    add(0x14, 'GPIO', 0x0F, [['GPIOD', 4, 0], ['GPIOC (inputs)', 4, 15]]);
    add(0x15, 'MISC1', cfg.srb1 ? 0x20 : 0, [['00', 2, 0], ['SRB1', 1, cfg.srb1 ? 1 : 0], ['00000', 5, 0]]);
    add(0x16, 'MISC2', 0, [['reserved', 8, 0]]);
    add(0x17, 'CONFIG4', loOn ? 0x02 : 0, [['0000', 4, 0], ['SINGLE_SHOT', 1, 0], ['0', 1, 0], ['PD_LOFF_COMP', 1, loOn ? 1 : 0], ['0', 1, 0]]);
    return [{ dev: 'U1 / U2 (ADS1299)', regs }];
  }
  function compactRegs(cfg) {
    const R = D().afeRegs.compact;
    const muxCode = (m) => (R.muxes.find((x) => x[0] === m) || R.muxes[0])[1];
    const lo = cfg.loff, loOn = lo !== 'off';
    const ilead = lo === 'dc22n' ? 1 : 0, flead = lo === 'ac' ? 1 : 0;
    const out = [];
    for (let dvi = 0; dvi < 2; dvi++) {
      const chs = cfg.ch.slice(dvi * 2, dvi * 2 + 2);
      const regs = [];
      const add = (addr, name, val, fields) => regs.push({ addr, name, val: val & 0xff, fields });
      const clkEn = dvi === 0 ? 1 : 0;
      add(0x01, 'CONFIG1', R.rateCode[cfg.fs], [['SINGLE_SHOT', 1, 0], ['0000', 4, 0], ['DR', 3, R.rateCode[cfg.fs]]]);
      const c2 = 0x80 | (loOn ? 0x40 : 0) | (cfg.refbuf ? 0x20 : 0) | (cfg.vref4 ? 0x10 : 0) | (clkEn ? 0x08 : 0) | (cfg.test ? 0x02 : 0);
      add(0x02, 'CONFIG2', c2, [['1', 1, 1], ['PDB_LOFF_COMP', 1, loOn ? 1 : 0], ['PDB_REFBUF', 1, cfg.refbuf ? 1 : 0], ['VREF_4V', 1, cfg.vref4 ? 1 : 0], ['CLK_EN', 1, clkEn], ['0', 1, 0], ['INT_TEST', 1, cfg.test ? 1 : 0], ['TEST_FREQ', 1, 0]]);
      add(0x03, 'LOFF', 0x10 | (loOn ? (ilead << 2) | flead : 0), [['COMP_TH', 3, 0], ['1', 1, 1], ['ILEAD_OFF', 2, loOn ? ilead : 0], ['0', 1, 0], ['FLEAD_OFF', 1, loOn ? flead : 0]]);
      chs.forEach((c, i) => {
        const v = c.on ? (R.gainCode[c.gain] << 4) | muxCode(c.mux) : 0x81;
        add(0x04 + i, 'CH' + (i + 1) + 'SET', v, [['PD', 1, (v >> 7) & 1], ['GAIN', 3, (v >> 4) & 7], ['MUX', 4, v & 15]]);
      });
      const rldOn = cfg.rld && dvi === 0;
      const rs = (rldOn ? 0x20 : 0) | chs.reduce((m, c, i) => (c.on && c.rld ? m | (1 << (i * 2)) : m), 0);
      add(0x06, 'RLD_SENS', rs, [['CHOP', 2, 0], ['PDB_RLD', 1, rldOn ? 1 : 0], ['RLD_LOFF_SENS', 1, 0], ['RLD2N', 1, 0], ['RLD2P', 1, (rs >> 2) & 1], ['RLD1N', 1, 0], ['RLD1P', 1, rs & 1]]);
      const ls = loOn ? chs.reduce((m, c, i) => (c.on && c.loff ? m | (1 << (i * 2)) : m), 0) : 0;
      add(0x07, 'LOFF_SENS', ls, [['00', 2, 0], ['FLIP2', 1, 0], ['FLIP1', 1, 0], ['LOFF2N', 1, 0], ['LOFF2P', 1, (ls >> 2) & 1], ['LOFF1N', 1, 0], ['LOFF1P', 1, ls & 1]]);
      add(0x09, 'RESP1', 0x02, [['RESP_DEMOD_EN1', 1, 0], ['RESP_MOD_EN', 1, 0], ['RESP_PH', 4, 0], ['1', 1, 1], ['RESP_CTRL', 1, 0]]);
      add(0x0A, 'RESP2', 0x03, [['CALIB_ON', 1, 0], ['000', 3, 0], ['0', 1, 0], ['RESP_FREQ', 1, 0], ['RLDREF_INT', 1, 1], ['1', 1, 1]]);
      add(0x0B, 'GPIO', 0x0C, [['0000', 4, 0], ['GPIOC', 2, 3], ['GPIOD', 2, 0]]);
      out.push({ dev: (dvi === 0 ? 'U2' : 'U3') + ' (CH' + (dvi * 2 + 1) + '–CH' + (dvi * 2 + 2) + ')', regs });
    }
    return out;
  }
  function regImage(app, c) {
    c = c || ctxOf(app);
    if (!c.cfg) return null;
    return c.kind === 'ads1299' ? adsRegs(c.cfg) : compactRegs(c.cfg);
  }

  /* ---------------- derived numbers ---------------- */
  M.calc = function (app, c) {
    c = c || ctxOf(app);
    const kind = c.kind, cfg = c.cfg, vd = c.vd, e = st(app);
    const R = kind === 'asic' ? null : D().afeRegs[kind];
    const nch = vd.channels;
    const fs = cfg ? cfg.fs : 250;
    const sclk = cfg ? cfg.sclk : 4;
    const vref = R ? (kind === 'compact' && cfg.vref4 ? R.vrefAlt : R.vref) : 1.2;
    const frameBytes = kind === 'ads1299' ? 3 + 3 * (app.v === 'proto' ? 8 : 4) : kind === 'compact' ? 2 * 9 : 3 + 3 * nch;
    const tFrame = (frameBytes * 8) / (sclk * 1e6) * 1e6 + (kind === 'compact' ? 4 : 0);
    const gains = cfg ? cfg.ch.map((c) => c.gain) : [1];
    const lsb = gains.map((g) => ((2 * vref) / g / Math.pow(2, 24)) * 1e6);
    const fsr = gains.map((g) => (vref / g) * 1000);
    const bw = R ? R.bwFactor * fs : fs / 4;
    // BLE
    const b = e.ble, hdr = 10, payload = b.mtu - 3, bytesPerSample = nch * 3;
    const nsamp = Math.max(1, Math.floor((payload - hdr) / bytesPerSample));
    const notifPerS = fs / nsamp;
    const rawBps = notifPerS * (hdr + nsamp * bytesPerSample);
    const auxBps = app.v === 'proto' ? 1420 : 0;
    const featBps = app.v === 'product' ? 56 : 0;
    const reqBps = rawBps + auxBps + featBps;
    const llPayload = Math.min(251, payload + 7);
    const bitsPerByte = b.phy === '2M' ? 4 : 8; // µs per byte
    const pre = b.phy === '2M' ? 2 : 1;
    const tData = (pre + 4 + 2 + llPayload + 3) * bitsPerByte, tEmpty = (pre + 4 + 2 + 3) * bitsPerByte;
    const tPkt = tData + 150 + tEmpty + 150;
    const pktPerEvt = Math.max(1, Math.floor((Math.min(b.evt, b.ci) * 1000) / tPkt));
    const achBps = (pktPerEvt * payload) / (b.ci / 1000);
    const margin = achBps / reqBps;
    // CPU and radio budget (per second)
    const isrUs = 8, packUs = 4;
    const sdUs = app.v === 'proto' ? ((rawBps + auxBps) / 512) * 60 : 0;
    const featUs = app.v === 'product' ? nch * 300 : 0;
    const bleUs = (notifPerS + (auxBps ? auxBps / payload : 0)) * 40;
    const cpuUs = fs * (isrUs + packUs) + sdUs + featUs + bleUs;
    const radioPct = ((notifPerS + auxBps / payload + featBps / 56) * tPkt) / 1e6 * 100;
    return { kind, nch, fs, sclk, vref, frameBytes, tFrame, lsb, fsr, bw, nsamp, notifPerS, rawBps, auxBps, featBps, reqBps, achBps, margin, tPkt, pktPerEvt, payload,
      cpu: { isr: fs * isrUs, pack: fs * packUs, sd: sdUs, feat: featUs, ble: bleUs, total: cpuUs, pct: cpuUs / 1e4 }, radioPct, periodUs: 1e6 / fs };
  };

  /* ---------------- checks ---------------- */
  M.pinChecks = function (app, ctx) {
    ctx = ctx || ctxOf(app);
    const vd = ctx.vd, pins = vd.pins.filter((p) => inAfe(app, p, ctx.kind)), issues = [];
    const seen = {};
    pins.forEach((p) => { if (/^P\d\.\d\d$/.test(p.pin)) { (seen[p.pin] = seen[p.pin] || []).push(p.net); } });
    Object.keys(seen).forEach((k) => { if (seen[k].length > 1) issues.push(['fail', k + ' assigned to ' + seen[k].join(', ')]); });
    const used = new Set(pins.map((p) => p.per));
    (D().sharedIds[vd.mcu.chip] || []).forEach((grp) => { const u = grp.filter((x) => used.has(x)); if (u.length > 1) issues.push(['fail', u.join(' and ') + ' share one peripheral ID']); });
    if (vd.mcu.chip === 'nrf52832' && used.has('SPIM3')) issues.push(['fail', 'SPIM3 does not exist on nRF52832']);
    const c = ctx.cfg;
    if (c) {
      const maxMcu = vd.mcu.chip === 'nrf52832' ? 8 : (pins.some((p) => p.per === 'SPIM3' && /AFE/.test(p.net)) ? 32 : 8);
      const R = D().afeRegs[ctx.kind];
      if (c.sclk > maxMcu) issues.push(['fail', 'AFE SCLK ' + c.sclk + ' MHz exceeds the MCU SPIM limit (' + maxMcu + ' MHz)']);
      if (c.sclk > R.maxSclkMHz) issues.push(['fail', 'AFE SCLK ' + c.sclk + ' MHz exceeds the AFE limit (' + R.maxSclkMHz + ' MHz)']);
    }
    const hw = vd.afeHw;
    if (hw && hw.regSclkMHz * 1000 > 2 * hw.fclkKHz) issues.push(['fail', 'AFE register access at ' + hw.regSclkMHz + ' MHz exceeds 2 × fCLK (' + 2 * hw.fclkKHz + ' kHz)']);
    const gte = pins.filter((p) => p.per === 'GPIOTE').length;
    if (gte > 8) issues.push(['fail', gte + ' GPIOTE channels needed; the nRF52 has 8']);
    vd.irqs.forEach((q) => { const pr = parseInt(q.prio, 10); if (!/SoftDevice/.test(q.src) && D().reservedPrio.indexOf(pr) >= 0) issues.push(['fail', q.src + ' uses reserved priority ' + pr]); });
    if (vd.mcu.chip === 'nrf52832' && pins.some((p) => p.pin === 'P0.21' && p.net !== 'NRESET')) issues.push(['tight', 'P0.21 is the reset pin on nRF52832']);
    if (vd.mcu.chip === 'nrf52840' && pins.some((p) => p.pin === 'P0.18' && p.net !== 'NRESET')) issues.push(['tight', 'P0.18 is the reset pin on nRF52840']);
    if (pins.some((p) => p.pin === 'P0.09' || p.pin === 'P0.10')) issues.push(['tight', 'P0.09/P0.10 are NFC pins: set UICR NFCPINS to use them as GPIO']);
    return issues;
  };
  function afeWarnings(app, c) {
    const out = [];
    if (!c) return out;
    const k = M.calc(app);
    const minFsr = Math.min.apply(null, k.fsr);
    if (minFsr < 300) out.push(['tight', 'Full scale ±' + num(minFsr, 0) + ' mV: dry-electrode DC offsets can reach ±100–300 mV and saturate the input. Consider a lower gain.']);
    if (k.tFrame > k.periodUs * 0.5) out.push(['fail', 'SPI frame (' + num(k.tFrame, 0) + ' µs) takes more than half the sample period']);
    if (k.margin < 1) out.push(['fail', 'BLE cannot carry this data rate at the chosen connection settings']);
    else if (k.margin < 2) out.push(['tight', 'BLE margin below 2× — expect drops in noisy RF environments']);
    if (c.fs > 500 && app.v === 'product') out.push(['tight', 'Data rates above 500 SPS add little for stress features and cost battery life']);
    return out;
  }

  /* ---------------- template values (product AFE option) ---------------- */
  function tvals(app) {
    const d = app.derived(), k = afeKind(app);
    const o = { cellmAh: Math.round(d.cellmAh), packmAh: Math.round(d.packmAh), afeLabel: d.afe ? d.afe.label : 'ADS1299 · 8 ch', afeRail: '', pcbW: app.p.afe ? num(Math.max(7, (EEG.variants.product.afeOptions[app.p.afe] || {}).lead + 1.6), 1) : '', boardFile: vdef(app).mcu.boardFile };
    if (k === 'compact') Object.assign(o, { afeRefs: 'U2 + U3 AFE', afeIn1: 'U2.IN1P', afeIn2: 'U2.IN2P', afeIn3: 'U3.IN1P', afeIn4: 'U3.IN2P', afeRef: 'U2.IN1N/IN2N, U3.IN1N/IN2N', afeBias: 'U2.RLDOUT', andU3: ' + U3' });
    else if (k === 'ads1299') Object.assign(o, { afeRefs: 'U2 ADS1299-4', afeIn1: 'U2.IN1P', afeIn2: 'U2.IN2P', afeIn3: 'U2.IN3P', afeIn4: 'U2.IN4P', afeRef: 'U2.SRB1', afeBias: 'U2.BIASOUT', andU3: '' });
    else Object.assign(o, { afeRefs: 'U2 AFE ASIC', afeIn1: 'U2.IN1', afeIn2: 'U2.IN2', afeIn3: 'U2.IN3', afeIn4: 'U2.IN4', afeRef: 'U2.REF', afeBias: 'U2.BIAS', andU3: '' });
    return o;
  }
  const f = (app, s) => U.fill(s, tvals(app));
  function nets(app) {
    return D().nets[app.v].filter((n) => !n[5] || app.v !== 'product' || n[5].indexOf(afeKind(app)) >= 0)
      .map((n) => ({ net: n[0], cls: n[1], from: f(app, n[2]), to: f(app, n[3]), route: n[4] }));
  }

  /* ---------------- rendering ---------------- */
  M.render = function (app) {
    const e = st(app), vd = vdef(app);
    let h = '<div class="doc"><div class="doc-h"><div><div class="eyebrow">Embedded · ' + esc(app.vs.short) + '</div><h1>Electronics, PCB and firmware</h1>' +
      '<p class="muted">Bare-metal C on ' + esc(vd.mcu.name) + ' with ' + esc(vd.mcu.sd) + ', nRF5 SDK 17.1.0, GCC + CMake + J-Link. Net names follow KiCad conventions.</p></div>' +
      '<div class="btns"><button class="btn btn-p" data-emb="pack">Download code pack' + (fwCtx(app).lab ? ' (lab-b)' : '') + '</button></div></div>';
    h += '<div class="subnav" role="tablist" aria-label="Embedded sections">' + TABS.map(([k, l]) => '<button type="button" role="tab" data-embtab="' + k + '" aria-selected="' + (e.tab === k) + '">' + l + '</button>').join('') + '</div>';
    const fn = { overview, boards, pinout, netsView, pcb, afe: afeView, firmware, build }[e.tab === 'nets' ? 'netsView' : e.tab] || overview;
    h += '<div class="emb">' + fn(app) + '</div></div>';
    return h;
  };

  function overview(app) {
    const vd = vdef(app), k = M.calc(app), mem = memUse(app);
    const issues = M.pinChecks(app);
    let h = '<div class="tiles tiles-row">' +
      EEG.ui.tile('MCU', esc(vd.mcu.name.split(' (')[0]), vd.mcu.core + ' · ' + vd.mcu.flashKB + ' KB / ' + vd.mcu.ramKB + ' KB', 'info') +
      EEG.ui.tile('EEG AFE', k.kind === 'asic' ? 'ASIC' : k.kind === 'compact' ? '2 × ADS1292-class' : 'ADS1299', k.nch + ' ch · ' + k.fs + ' SPS', 'info') +
      EEG.ui.tile('SPI frame', num(k.tFrame, 0) + ' µs', 'of ' + num(k.periodUs, 0) + ' µs period', k.tFrame < k.periodUs * 0.25 ? 'ok' : 'tight') +
      EEG.ui.tile('BLE margin', num(k.margin, 1) + '×', num(k.reqBps / 1000, 1) + ' kB/s needed', k.margin >= 2 ? 'ok' : k.margin >= 1 ? 'tight' : 'fail') +
      EEG.ui.tile('App flash', num(mem.flashPct, 0) + ' %', num(mem.flash, 0) + ' of ' + num(mem.flashAvail, 0) + ' KB', mem.flashPct < 70 ? 'ok' : mem.flashPct < 90 ? 'tight' : 'fail') +
      EEG.ui.tile('Pin map', issues.filter((i) => i[0] === 'fail').length ? 'Conflicts' : 'Clean', issues.length ? issues.length + ' note' + (issues.length > 1 ? 's' : '') : 'no shared IDs or duplicates', issues.some((i) => i[0] === 'fail') ? 'fail' : issues.length ? 'tight' : 'ok') +
      '</div>';
    h += '<h2 class="h2">Electrical block diagram</h2><p class="muted">Boards are lanes; blocks name their reference designators. Click a block to open its part in the 3D model.</p>';
    h += '<div class="diagram">' + EEG.ui.blockDiagram(app, vd.blocks, tvals(app)) + '</div>';
    h += '<div class="legend"><span class="lg lg-signal">Biopotential</span><span class="lg lg-data">Digital bus</span><span class="lg lg-power">Power</span></div>';
    h += '<h2 class="h2">Signal path, one sample</h2><ol class="flow">' + (app.v === 'proto'
      ? ['Dry electrode → OPA333-class buffer at the electrode → shielded harness', 'R 10 kΩ + C 4.7 nF + TVS → ADS1299 INxP; all INxN on SRB1 = right mastoid', 'ADS1299 converts at ' + k.fs + ' SPS and pulls DRDY low', 'PPI ch0: DRDY → TIMER1 capture (µs timestamp) and SPIM3 START — no CPU involved', 'SPIM3 END ISR (prio 2) moves ' + k.frameBytes + ' bytes into the ring buffer', 'Main loop packs ' + k.nsamp + ' samples per notification, writes 512-byte blocks to microSD']
      : ['Dry electrode → short shielded flex (CH3 buffered on the power board, shield driven by U6B)', 'R 10 kΩ + C 4.7 nF + TVS → AFE inputs; REF = right mastoid', 'AFE converts at ' + k.fs + ' SPS; DRDY → PPI: TIMER1 capture, CS low, SPIM2 START', 'SPIM2 END → CS high' + (k.kind === 'compact' ? ', ISR starts the U3 read on the same DRDY' : '') + '; frame into ring buffer', 'DSP worker (SWI3, prio 7) computes band power and FAA once per second', 'FEATURES notify at 1 Hz; raw EEG_DATA only when the app asks']).map((s) => '<li>' + esc(s) + '</li>').join('') + '</ol>';
    return h;
  }

  function boards(app) {
    const vd = vdef(app);
    let h = '<p class="muted">Reference designators are unique per variant. Candidate parts are marked “-class”; confirm availability and footprint before layout.</p><div class="bgrid">';
    for (const b of vd.boards) {
      const parts = b.parts.filter((x) => inAfe(app, x));
      h += '<section class="card"><div class="card-h"><div><h3>' + esc(b.name) + '</h3><div class="muted sm">' + esc(f(app, b.size)) + ' · ' + esc(b.fab) + '</div></div>' +
        (b.part ? '<button class="chip chip-b mono" data-open="' + b.part + '">' + esc(app.code(b.part)) + '</button>' : '') + '</div>' +
        '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Ref</th><th>Part</th><th>Package</th><th>Function</th></tr></thead><tbody>' +
        parts.map((x) => '<tr><td class="mono nowrap">' + (x.part ? '<button class="lnk" data-open="' + x.part + '">' + esc(x.ref) + '</button>' : esc(x.ref)) + '</td><td>' + esc(f(app, x.value)) + '</td><td class="sm nowrap">' + esc(x.pkg) + '</td><td class="sm">' + esc(f(app, x.func)) + '</td></tr>').join('') +
        '</tbody></table></div></section>';
    }
    h += '</div>';
    const lb = D().labBatch;
    if (app.v === 'product' && lb && lb.fw) {
      const li = M.pinChecks(app, ctxOf(app, true));
      h += '<h2 class="h2">Lab batch Rev ' + esc(lb.rev) + ' (Proto-B works-like)</h2><p class="muted">' + esc(lb.summary) +
        ' KiCad projects in <span class="mono">' + esc(lb.path) + '</span>; see its README for what to verify before ordering.</p>' +
        '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Board</th><th>Size</th><th>Build</th><th>Contents</th><th>Assembled envelope</th><th>Open links</th></tr></thead><tbody>' +
        lb.boards.map((b) => '<tr><td><b>' + esc(b.name) + '</b><div class="mono sm">' + esc(lb.path + '/' + b.id) + '</div></td><td class="sm nowrap">' + esc(b.size) +
          '</td><td class="sm">' + esc(b.stack) + '</td><td class="sm">' + esc(b.content) + '</td><td class="sm">' + esc(b.fit) + '</td><td class="mono">' +
          (b.open ? b.open + ' to route' : U.pill('ok', 'Done')) + '</td></tr>').join('') + '</tbody></table></div>' +
        '<div class="split"><div><h3 class="h3">Deviations from the product design</h3><ul class="issues">' +
        lb.deviations.map((d) => '<li>' + esc(d) + '</li>').join('') + '</ul>' +
        '<p class="hint">Firmware: Build → <span class="mono">lab-b</span> targets generate <span class="mono">include/' + esc(lb.fw.mcu.boardFile) + '</span> and the rest of the code pack for these boards.</p></div>' +
        '<div><h3 class="h3">nRF52832 QFN48 pin map (lab batch)</h3>' +
        '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Pin</th><th>Net</th><th>Function</th><th>Notes</th></tr></thead><tbody>' +
        lb.fw.pins.map((p) => '<tr><td class="mono nowrap">' + esc(p.pin) + '</td><td class="mono nowrap"><b>' + esc(p.net) + '</b></td><td class="sm">' + esc(p.fn) + '</td><td class="sm">' + esc(p.note) + '</td></tr>').join('') +
        '</tbody></table></div>' + pinCheckList(li) + '</div></div>';
    }
    return h;
  }

  function pinout(app) {
    const vd = vdef(app), pins = vd.pins.filter((p) => inAfe(app, p)), issues = M.pinChecks(app);
    const dup = new Set();
    const cnt = {};
    pins.forEach((p) => { cnt[p.pin] = (cnt[p.pin] || 0) + 1; });
    Object.keys(cnt).forEach((k) => { if (cnt[k] > 1 && /^P/.test(k)) dup.add(k); });
    let h = '<div class="split"><div>';
    h += '<h2 class="h2 h2-first">' + esc(vd.mcu.name) + ' pin map</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Pin</th><th>Net</th><th>Function</th><th>Peripheral</th><th>Dir</th><th>Notes</th></tr></thead><tbody>' +
      pins.map((p) => '<tr' + (dup.has(p.pin) ? ' class="is-bad"' : '') + '><td class="mono nowrap">' + esc(p.pin) + '</td><td class="mono nowrap"><b>' + esc(p.net) + '</b></td><td class="sm">' + esc(p.fn) + '</td><td class="mono sm">' + esc(p.per) + '</td><td class="sm">' + esc(p.dir) + '</td><td class="sm">' + esc(p.note) + '</td></tr>').join('') +
      '</tbody></table></div></div><div>';
    h += '<h2 class="h2 h2-first">Checks</h2>' + pinCheckList(issues);
    const per = {};
    pins.forEach((p) => { if (/SPIM|TWIM|SAADC|GPIOTE/.test(p.per)) (per[p.per] = per[p.per] || []).push(p.net); });
    h += '<h3 class="sub-h">Peripheral allocation</h3><table class="mini"><thead><tr><th>Instance</th><th>Used by</th></tr></thead><tbody>' +
      Object.keys(per).sort().map((k) => '<tr><td class="mono">' + k + '</td><td class="sm">' + esc(per[k].join(', ')) + '</td></tr>').join('') +
      '<tr><td class="mono">TIMER1</td><td class="sm">Free-running 1 MHz timebase (PPI captures)</td></tr><tr><td class="mono">RTC2</td><td class="sm">1 Hz housekeeping</td></tr>' +
      '<tr><td class="mono">TIMER0, RTC0, RADIO…</td><td class="sm">Reserved by the SoftDevice</td></tr></tbody></table>';
    h += '<h3 class="sub-h">PPI channels</h3><table class="mini"><thead><tr><th>Ch</th><th>Event → task</th></tr></thead><tbody>' +
      vd.ppi.map((q) => '<tr><td class="mono">' + q.ch + '</td><td class="sm">' + esc(q.eep) + ' → ' + esc(q.tep) + (q.fork !== '—' ? ' + ' + esc(q.fork) : '') + '<br><span class="muted">' + esc(q.why) + '</span></td></tr>').join('') + '</tbody></table>' +
      '<p class="hint">The SoftDevice reserves the upper PPI channels and groups; keep application channels low and check the SoftDevice Specification for your version.</p>';
    return h + '</div></div>';
  }

  function pinCheckList(issues) {
    return issues.length ? '<ul class="issues">' + issues.map((i) => '<li>' + U.pill(i[0], i[0] === 'fail' ? 'Conflict' : 'Note') + ' ' + esc(i[1]) + '</li>').join('') + '</ul>' : '<p>' + U.pill('ok', 'No conflicts') + ' Pins unique, no shared-ID peripherals, no reserved priorities.</p>';
  }

  function netsView(app) {
    const e = st(app), all = nets(app);
    const q = (e.net.q || '').toLowerCase(), cls = e.net.cls;
    const list = all.filter((n) => (!cls || n.cls === cls) && (!q || (n.net + ' ' + n.from + ' ' + n.to + ' ' + n.route).toLowerCase().indexOf(q) >= 0));
    const classes = D().netClasses;
    let h = '<div class="filters"><label class="fld fld-i"><span>Net class</span><select id="embCls"><option value="">All (' + all.length + ')</option>' +
      classes.filter((c) => all.some((n) => n.cls === c.cls)).map((c) => '<option value="' + c.cls + '"' + (cls === c.cls ? ' selected' : '') + '>' + c.cls + '</option>').join('') + '</select></label>' +
      '<label class="fld fld-i fld-grow"><span>Search</span><input id="embNetQ" type="search" value="' + esc(e.net.q) + '" placeholder="Net, pin, connector…"></label>' +
      '<div class="btns"><button class="btn" data-emb="netcsv">Export netlist CSV</button></div></div>';
    h += '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Net</th><th>Class</th><th>From</th><th>To</th><th>Route</th></tr></thead><tbody>' +
      list.map((n) => '<tr><td class="mono nowrap"><b>' + esc(n.net) + '</b></td><td><span class="chip mono">' + esc(n.cls) + '</span></td><td class="sm mono">' + esc(n.from) + '</td><td class="sm mono">' + esc(n.to) + '</td><td class="sm">' + esc(n.route) + '</td></tr>').join('') +
      '</tbody></table></div>';
    h += '<h2 class="h2">Connector and flex pinouts</h2><div class="bgrid">' + D().harness[app.v].map((c) =>
      '<section class="card"><h3>' + esc(c.name) + '</h3><ol class="pins">' + c.pins.map((p) => '<li><span class="mono">' + esc(p) + '</span></li>').join('') + '</ol><p class="muted sm">' + c.pins.length + ' conductors</p></section>').join('') + '</div>';
    return h;
  }

  function pcb(app) {
    const vd = vdef(app), S = D().stackups;
    const keys = []; vd.boards.forEach((b) => { if (keys.indexOf(b.stack) < 0) keys.push(b.stack); });
    let h = '<h2 class="h2 h2-first">Stackups</h2><div class="bgrid">';
    for (const k of keys) {
      const s = S[k], total = s.layers.reduce((a, l) => a + l[2], 0);
      h += '<section class="card"><h3>' + esc(s.name) + '</h3><div class="stack">' + s.layers.map((l) => {
        const bar = Math.max(2, Math.min(26, l[2] * 40));
        return '<div class="stk stk-' + l[1] + '"><i style="height:' + bar.toFixed(1) + 'px"></i><span class="mono">' + esc(l[0]) + '</span><span class="muted mono">' + num(l[2] * 1000, 0) + ' µm</span><span class="sm">' + esc(l[3]) + '</span></div>';
      }).join('') + '</div><p class="muted sm">Nominal total ≈ ' + num(total, 2) + ' mm (confirm with the fab’s stackup calculator)</p></section>';
    }
    h += '</div><h2 class="h2">Layout rules</h2><div class="tbl-wrap"><table class="tbl"><tbody>' + D().pcbRules[app.v].map((r) => '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>').join('') + '</tbody></table></div>';
    h += '<h2 class="h2">Net classes (KiCad)</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Class</th><th>Use</th><th class="r">Track mm</th><th class="r">Clearance mm</th><th>Rules</th></tr></thead><tbody>' +
      D().netClasses.map((c) => '<tr><td class="mono"><b>' + c.cls + '</b></td><td class="sm">' + esc(c.desc) + '</td><td class="r mono">' + c.width.toFixed(2) + '</td><td class="r mono">' + c.clear.toFixed(2) + '</td><td class="sm">' + esc(c.rules) + '</td></tr>').join('') + '</tbody></table></div>';
    h += '<p class="hint">The code pack includes <span class="mono">docs/eeg_netclasses.kicad_dru</span> with these clearances and widths as custom design rules, and netclass patterns for Board Setup.</p>';
    h += codeBlock('KiCad custom rules (.kicad_dru)', dru());
    return h;
  }

  function afeView(app) {
    const kind = afeKind(app), cfg = afeCfg(app);
    if (!cfg) return '<div class="callout"><b>Custom AFE ASIC selected.</b> There is no public register map to configure here. Switch the product AFE option under Parameters to see the ADS1299-4 or compact configuration.</div>';
    const R = D().afeRegs[kind], k = M.calc(app), img = regImage(app);
    const sel = (key, opts, cur, extra) => '<select data-afe="' + key + '"' + (extra || '') + '>' + opts.map((o) => '<option value="' + o[0] + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
    let h = '<div class="split"><div>';
    h += '<h2 class="h2 h2-first">' + esc(R.name) + ' configuration</h2><div class="formgrid">' +
      '<label class="fld"><span>Data rate</span>' + sel('fs', R.rates.map((r) => [r, r + ' SPS']), cfg.fs) + '</label>' +
      '<label class="fld"><span>SPI clock</span>' + sel('sclk', [1, 2, 4, 8, 16].map((r) => [r, r + ' MHz']), cfg.sclk) + '</label>' +
      '<label class="fld"><span>Lead-off</span>' + sel('loff', R.loff, cfg.loff) + '</label>' +
      (kind === 'ads1299'
        ? '<label class="tgl"><input type="checkbox" data-afe="srb1"' + (cfg.srb1 ? ' checked' : '') + '><span>SRB1 reference to all inputs</span></label>' +
          '<label class="tgl"><input type="checkbox" data-afe="bias"' + (cfg.bias ? ' checked' : '') + '><span>Bias drive on</span></label>' +
          '<label class="tgl"><input type="checkbox" data-afe="biasRefInt"' + (cfg.biasRefInt ? ' checked' : '') + '><span>Internal bias reference</span></label>' +
          '<label class="tgl"><input type="checkbox" data-afe="refbuf"' + (cfg.refbuf ? ' checked' : '') + '><span>Internal reference buffer</span></label>' +
          '<label class="tgl"><input type="checkbox" data-afe="test"' + (cfg.test ? ' checked' : '') + '><span>Internal test signal</span></label>'
        : '<label class="tgl"><input type="checkbox" data-afe="rld"' + (cfg.rld ? ' checked' : '') + '><span>Right-leg drive (U2)</span></label>' +
          '<label class="tgl"><input type="checkbox" data-afe="refbuf"' + (cfg.refbuf ? ' checked' : '') + '><span>Internal reference buffer</span></label>' +
          '<label class="tgl"><input type="checkbox" data-afe="vref4"' + (cfg.vref4 ? ' checked' : '') + '><span>4.033 V reference (needs AVDD ≥ 4.4 V)</span></label>' +
          '<label class="tgl"><input type="checkbox" data-afe="test"' + (cfg.test ? ' checked' : '') + '><span>Internal test signal</span></label>') +
      '</div>';
    const el = app.parts().filter((p) => p.electrode && (p.electrode.role === 'signal' || p.electrode.role === 'aux'));
    const chName = (i) => { const e = el.find((p) => p.electrode.ch === 'CH' + (i + 1)); return e ? e.electrode.site : ''; };
    h += '<h3 class="sub-h">Channels</h3><div class="tbl-wrap"><table class="tbl tbl-pw"><thead><tr><th>Ch</th><th>Site</th><th>On</th><th>Gain</th><th>Input</th><th>' + (kind === 'ads1299' ? 'Bias' : 'RLD') + '</th><th>Lead-off</th><th class="r th-raw">LSB µV</th><th class="r th-raw">FS ± mV</th></tr></thead><tbody>' +
      cfg.ch.map((c, i) => '<tr><td class="mono">CH' + (i + 1) + '</td><td class="sm">' + esc(chName(i)) + '</td>' +
        '<td><input type="checkbox" data-afech="' + i + '" data-k="on"' + (c.on ? ' checked' : '') + ' aria-label="CH' + (i + 1) + ' on"></td>' +
        '<td><select data-afech="' + i + '" data-k="gain" aria-label="CH' + (i + 1) + ' gain">' + R.gains.map((g) => '<option' + (g === c.gain ? ' selected' : '') + '>' + g + '</option>').join('') + '</select></td>' +
        '<td><select data-afech="' + i + '" data-k="mux" aria-label="CH' + (i + 1) + ' input">' + R.muxes.map((m) => '<option value="' + m[0] + '"' + (m[0] === c.mux ? ' selected' : '') + '>' + esc(m[2]) + '</option>').join('') + '</select></td>' +
        '<td><input type="checkbox" data-afech="' + i + '" data-k="' + (kind === 'ads1299' ? 'bias' : 'rld') + '"' + ((kind === 'ads1299' ? c.bias : c.rld) ? ' checked' : '') + ' aria-label="CH' + (i + 1) + ' in bias"></td>' +
        '<td><input type="checkbox" data-afech="' + i + '" data-k="loff"' + (c.loff ? ' checked' : '') + ' aria-label="CH' + (i + 1) + ' lead-off"></td>' +
        '<td class="r mono">' + num(k.lsb[i], 4) + '</td><td class="r mono">' + num(k.fsr[i], 0) + '</td></tr>').join('') + '</tbody></table></div>';
    const warns = afeWarnings(app, cfg);
    h += warns.length ? '<ul class="issues">' + warns.map((w) => '<li>' + U.pill(w[0], w[0] === 'fail' ? 'Problem' : 'Check') + ' ' + esc(w[1]) + '</li>').join('') + '</ul>' : '';
    h += '<div class="tiles">' + EEG.ui.tile('−3 dB bandwidth', num(k.bw, 0) + ' Hz', '≈ ' + R.bwFactor + ' × data rate', 'info') +
      EEG.ui.tile('Frame', k.frameBytes + ' B', num(k.tFrame, 0) + ' µs at ' + cfg.sclk + ' MHz', 'info') +
      EEG.ui.tile('Reference', num(k.vref, 2) + ' V', 'LSB = 2·VREF / gain / 2²⁴', 'info') + '</div>';
    h += '<button class="btn btn-s" data-emb="afereset">Reset to recommended</button></div><div>';
    h += '<h2 class="h2 h2-first">Register image</h2><p class="hint">Write after SDATAC, in address order, then read back and compare. Bit fields follow the device family — verify against the datasheet revision you build with.</p>';
    for (const dv of img) {
      h += '<h3 class="sub-h">' + esc(dv.dev) + '</h3><div class="tbl-wrap"><table class="tbl regtbl"><thead><tr><th>Addr</th><th>Register</th><th>Value</th><th>Bits</th></tr></thead><tbody>' +
        dv.regs.map((r) => '<tr><td class="mono">' + hex(r.addr) + '</td><td class="mono"><b>' + r.name + '</b></td><td class="mono">' + hex(r.val) + '</td><td>' + bitsHtml(r) + '</td></tr>').join('') + '</tbody></table></div>';
    }
    h += '<h3 class="sub-h">SPI commands</h3><table class="mini"><tbody>' + R.commands.map((c) => '<tr><td class="mono">' + c[0] + '</td><td class="mono">' + esc(c[1]) + '</td></tr>').join('') + '</tbody></table>' +
      '<p class="hint">' + esc(R.timing) + '</p>';
    return h + '</div></div>';
  }
  function bitsHtml(r) {
    let pos = 8, s = '<span class="bits">';
    for (const fd of r.fields) {
      pos -= fd[1];
      const v = (r.val >> pos) & ((1 << fd[1]) - 1);
      s += '<span class="bf" style="flex:' + fd[1] + '" title="' + esc(fd[0]) + ' = ' + v + '"><i class="mono">' + v.toString(2).padStart(fd[1], '0') + '</i><em>' + esc(fd[0]) + '</em></span>';
    }
    return s + '</span>';
  }

  function memUse(app, c) {
    c = c || ctxOf(app);
    const vd = c.vd, mods = modules(app, c);
    const flash = mods.reduce((a, m) => a + m.flash, 0) + 6, ram = mods.reduce((a, m) => a + m.ram, 0) + (app.v === 'proto' ? 16 : 6); // + heap and stack
    const fApp = vd.memory.flash.find((r) => r[3] === 'app'), rApp = vd.memory.ram.find((r) => r[3] === 'app');
    const flashAvail = (fApp[2] - fApp[1]) / 1024, ramAvail = (rApp[2] - rApp[1]) / 1024;
    return { flash, ram, flashAvail, ramAvail, flashPct: (flash / flashAvail) * 100, ramPct: (ram / ramAvail) * 100 };
  }
  function modules(app, c) { const kind = (c || ctxOf(app)).kind; return D().fwModules.filter((m) => m.v.indexOf(app.v) >= 0 && inAfe(app, m, kind)); }

  function firmware(app) {
    const vd = vdef(app), k = M.calc(app), e = st(app);
    const mods = modules(app), layers = ['App', 'Service', 'Driver', 'BSP', 'SDK'];
    const fwStatus = (id) => EEG.store.get('status', [app.v, 'FW-' + id]) || 'todo';
    const stLabels = [['todo', 'To do'], ['wip', 'In progress'], ['done', 'Done'], ['tested', 'Bench-tested']];
    let h = '<h2 class="h2 h2-first">Architecture</h2><p class="muted">Super-loop with event flags: interrupts only capture and flag; the loop does the work and sleeps with <span class="mono">sd_app_evt_wait()</span>. Module status is saved with the tracker.</p><div class="fwl">';
    for (const L of layers) {
      const list = mods.filter((m) => m.layer === L);
      h += '<div class="fwl-row"><div class="fwl-l">' + L + '</div><div class="fwl-m">' + list.map((m) => {
        const s = fwStatus(m.id);
        return '<div class="fwm fwm-' + s + '"><div class="fwm-h"><b class="mono">' + esc(f(app, m.file)) + '</b><select data-fwmod="' + m.id + '" aria-label="Status of ' + esc(m.file) + '"' + (EEG.store.readOnly ? ' disabled' : '') + '>' +
          stLabels.map((o) => '<option value="' + o[0] + '"' + (o[0] === s ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></div><p>' + esc(m.desc) + '</p>' +
          (m.flash || m.ram ? '<span class="muted sm mono">≈ ' + m.flash + ' KB flash · ' + m.ram + ' KB RAM</span>' : '') + '</div>';
      }).join('') + '</div></div>';
    }
    h += '<div class="fwl-row"><div class="fwl-l">Binary</div><div class="fwm fwm-sd"><b class="mono">MBR + SoftDevice ' + esc(vd.mcu.sd) + '</b><p>Precompiled BLE stack; owns RADIO, TIMER0, RTC0 and interrupt priorities 0, 1, 4.</p></div></div></div>';

    h += '<div class="split"><div><h2 class="h2">Interrupt priorities</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Source</th><th class="r">Prio</th><th>Handler</th><th>Rule</th></tr></thead><tbody>' +
      vd.irqs.map((q) => '<tr><td class="sm">' + esc(q.src) + '</td><td class="r mono">' + esc(q.prio) + '</td><td class="mono sm">' + esc(q.isr) + '</td><td class="sm">' + esc(q.note) + '</td></tr>').join('') + '</tbody></table></div></div>';
    h += '<div><h2 class="h2">Sample-period budget</h2><p class="muted">CPU time per second at ' + k.fs + ' SPS (estimates; measure with GPIO toggles and a logic analyser).</p>';
    const bars = [['DRDY frame ISR', k.cpu.isr], ['Packing', k.cpu.pack], ['microSD blocks', k.cpu.sd], ['Feature DSP', k.cpu.feat], ['BLE stack', k.cpu.ble]].filter((b) => b[1] > 0);
    const mx = Math.max.apply(null, bars.map((b) => b[1]));
    h += '<div class="tbl-wrap"><table class="tbl tbl-pw"><tbody>' + bars.map((b) => '<tr><td class="sm">' + b[0] + '</td><td class="r mono">' + num(b[1] / 1000, 1) + ' ms/s</td><td class="bar-c"><div class="pbar"><i style="width:' + ((b[1] / mx) * 100).toFixed(1) + '%"></i><span>' + num(b[1] / 1e4, 1) + ' %</span></div></td></tr>').join('') +
      '</tbody><tfoot><tr><td>CPU load</td><td class="r mono">' + num(k.cpu.pct, 1) + ' %</td><td class="sm">Radio on-air ≈ ' + num(k.radioPct, 1) + ' %</td></tr></tfoot></table></div></div></div>';

    const b = e.ble;
    h += '<h2 class="h2">BLE throughput</h2><div class="split"><div><div class="formgrid">' +
      '<label class="fld"><span>PHY</span><select data-ble="phy"><option' + (b.phy === '2M' ? ' selected' : '') + '>2M</option><option' + (b.phy === '1M' ? ' selected' : '') + '>1M</option></select></label>' +
      '<label class="fld"><span>Connection interval (ms)</span><input type="number" class="num" data-ble="ci" min="7.5" max="100" step="1.25" value="' + b.ci + '"></label>' +
      '<label class="fld"><span>ATT MTU</span><input type="number" class="num" data-ble="mtu" min="23" max="247" step="1" value="' + b.mtu + '"></label>' +
      '<label class="fld"><span>Event length (ms)</span><input type="number" class="num" data-ble="evt" min="1.25" max="100" step="1.25" value="' + b.evt + '"></label></div>' +
      '<p class="hint">Event length is the SoftDevice <span class="mono">NRF_SDH_BLE_GAP_EVENT_LENGTH</span> (1.25 ms units). Phones may grant longer intervals than requested; design for the worst case you see in testing.</p></div><div><div class="tiles">' +
      EEG.ui.tile('Needed', num(k.reqBps / 1000, 2) + ' kB/s', num(k.notifPerS, 1) + ' notifications/s, ' + k.nsamp + ' samples each', 'info') +
      EEG.ui.tile('Achievable', num(k.achBps / 1000, 1) + ' kB/s', k.pktPerEvt + ' packets per event, ' + num(k.tPkt, 0) + ' µs each', 'info') +
      EEG.ui.tile('Margin', num(k.margin, 1) + '×', 'target ≥ 2×', k.margin >= 2 ? 'ok' : k.margin >= 1 ? 'tight' : 'fail') +
      EEG.ui.tile('Latency', '≤ ' + num(k.nsamp / k.fs * 1000 + b.ci, 0) + ' ms', 'fill + one interval', 'info') + '</div></div></div>';

    h += '<h2 class="h2">GATT table</h2><p class="muted">Custom base UUID <span class="mono">' + D().gatt.base + '</span>; 16-bit values go in bytes 12–13.</p><div class="tbl-wrap"><table class="tbl"><thead><tr><th>UUID</th><th>Name</th><th>Properties</th><th class="r">Bytes</th><th>Content</th></tr></thead><tbody>' +
      gattRows(app).map((c) => '<tr><td class="mono">' + c.uuid + '</td><td class="mono"><b>' + esc(c.name) + '</b></td><td class="sm">' + esc(c.props) + '</td><td class="r mono">' + esc(c.size) + '</td><td class="sm">' + esc(c.desc) + '</td></tr>').join('') + '</tbody></table></div>';
    h += '<h2 class="h2">Packet formats</h2><div class="split"><div>' + codeBlock('EEG_DATA notification (' + (10 + k.nsamp * k.nch * 3) + ' B)', packetStruct(app, k)) + '</div><div>' +
      (app.v === 'product' ? codeBlock('FEATURES notification (56 B)', featureStruct()) : codeBlock('AUX_DATA payload (≈ 1.4 kB/s)', auxStruct())) + '</div></div>';
    h += '<h2 class="h2">State machine</h2><div class="diagram">' + fsmSvg() + '</div><div class="tbl-wrap"><table class="tbl"><tbody>' +
      D().fsm.states.map((s) => '<tr><td class="mono"><b>' + s.id + '</b></td><td class="sm">' + esc(s.desc) + '</td></tr>').join('') + '</tbody></table></div>';
    return h;
  }
  function gattRows(app, c) {
    const g = (c || ctxOf(app)).vd.gatt;
    return D().gatt.chars.filter((c) => c.when === 'all' || g[c.when]);
  }

  function build(app) {
    const c = fwCtx(app), vd = c.vd, t = target(app, c), L = labDef();
    const mem = memUse(app, c);
    const seg = (list, label) => '<div class="seg seg-s" role="group" aria-label="' + label + '">' +
      list.map((x) => '<button data-buildt="' + x.id + '" aria-pressed="' + (x.id === t.id) + '">' + x.id + '</button>').join('') + '</div>';
    let h = '<div class="split"><div><h2 class="h2 h2-first">Targets</h2>' + seg(vdef(app).builds, 'Build target');
    if (L && app.v === 'product') h += '<p class="hint tgt-l">Lab batch Rev A boards (<span class="mono">' + esc(D().labBatch.path) + '</span>), board <span class="mono">' + esc(L.id) + '</span>:</p>' + seg(L.builds, 'Lab batch build target');
    h += '<p class="hint">' + esc(t.what) + '</p><dl class="kv">' +
      '<div><dt>Chip / SoftDevice</dt><dd class="mono">' + vd.mcu.define + ' · ' + vd.mcu.sdDefine + '</dd></div>' +
      '<div><dt>Board / AFE</dt><dd class="mono">' + vd.mcu.board + ' · AFE_' + c.kind.toUpperCase() + '</dd></div>' +
      (c.lab ? labKv(app, c) : '') +
      '<div><dt>Defines</dt><dd class="mono sm">' + esc(defines(app, t, c).join(' ')) + '</dd></div>' +
      '<div><dt>Optimisation</dt><dd class="mono">' + esc(t.opt) + '</dd></div>' +
      '<div><dt>CPU flags</dt><dd class="mono sm">-mcpu=cortex-m4 -mthumb -mfloat-abi=hard -mfpu=fpv4-sp-d16</dd></div></dl>';
    if (c.lab) h += '<h3 class="sub-h">Pin map checks (lab-b)</h3>' + pinCheckList(M.pinChecks(app, c));
    h += codeBlock('Configure, build, flash', commands(app, t, c));
    h += '</div><div><h2 class="h2 h2-first">Memory map</h2>' + memBar('Flash', vd.memory.flash, vd.mcu.flashKB * 1024, mem.flash) + memBar('RAM', vd.memory.ram, vd.mcu.ramKB * 1024, mem.ram, 0x20000000) +
      '<div class="tiles">' + EEG.ui.tile('App flash', num(mem.flash, 0) + ' KB', num(mem.flashPct, 0) + ' % of ' + num(mem.flashAvail, 0) + ' KB', mem.flashPct < 70 ? 'ok' : 'tight') +
      EEG.ui.tile('App RAM', num(mem.ram, 0) + ' KB', num(mem.ramPct, 0) + ' % of ' + num(mem.ramAvail, 0) + ' KB', mem.ramPct < 70 ? 'ok' : mem.ramPct < 90 ? 'tight' : 'fail') + '</div>' +
      '<p class="hint">Sizes are module estimates. The SoftDevice RAM boundary depends on the BLE configuration — use the value <span class="mono">nrf_sdh_ble_enable()</span> reports in a debug build. Check the SoftDevice size in its release notes.</p>';
    h += '<h3 class="sub-h">Toolchain</h3><table class="mini"><tbody>' + D().platform.toolchain.map((x) => '<tr><td><b>' + esc(x.name) + '</b></td><td class="mono sm">' + esc(x.ver) + '</td><td class="sm">' + esc(x.use) + '</td></tr>').join('') + '</tbody></table></div></div>';
    const gates = EEG.store.docs.gates || {};
    const done = vd.bringup.filter((b) => gates[b.id]).length;
    h += '<h2 class="h2">Board bring-up</h2><div class="prog" role="progressbar" aria-valuenow="' + done + '" aria-valuemin="0" aria-valuemax="' + vd.bringup.length + '" aria-label="Bring-up progress"><i style="width:' + ((done / vd.bringup.length) * 100).toFixed(0) + '%"></i></div>' +
      '<ul class="check">' + vd.bringup.map((b) => '<li><label><input type="checkbox" data-gate="' + b.id + '"' + (gates[b.id] ? ' checked' : '') + (EEG.store.readOnly ? ' disabled' : '') + '><span><span class="mono muted">' + b.id + '</span> ' + esc(b.text) + '</span></label></li>').join('') + '</ul>';
    return h;
  }
  /* Lab-b PMIC settings: charge current from the product pack capacity, register tokens filled. */
  function pmicVals(app, L) {
    const P = L.pmic, pack = app.derived('product', null, true).packmAh;
    const mA = Math.max(P.chargeMinmA, Math.min(P.chargeMaxmA, Math.floor((P.chargeC * pack) / 2) * 2)), idx = mA / 2;
    const vterm = P.vtermMV <= 3650 ? Math.round((P.vtermMV - 3500) / 50) : 4 + Math.round((P.vtermMV - 4000) / 50);
    const vbus = P.vbusLimitmA <= 100 ? 1 : Math.min(15, Math.round(P.vbusLimitmA / 100));
    const tok = { iset_msb: idx >> 1, iset_lsb: idx & 1, vterm, vbus };
    return { P, packmAh: pack, chargemA: mA, init: P.init.map((r) => ({ reg: r[0], val: typeof r[1] === 'string' ? tok[r[1]] : r[1], name: r[2], note: r[3] })) };
  }
  function labKv(app, c) {
    const L = c.vd, hw = L.afeHw, pm = pmicVals(app, L);
    return '<div><dt>Regulator</dt><dd>' + esc(L.mcu.regulatorNote) + '</dd></div>' +
      '<div><dt>AFE</dt><dd>' + hw.count + ' × ' + esc(hw.part) + ', ID ' + hex(hw.id) + '; registers at ' + hw.regSclkMHz + ' MHz, data at ' + (c.cfg ? c.cfg.sclk : 4) + ' MHz. Register image from the product’s compact AFE configuration.</dd></div>' +
      '<div><dt>PMIC</dt><dd>' + esc(pm.P.part) + ' at ' + hex(pm.P.addr) + ': charge ' + pm.chargemA + ' mA (' + pm.P.chargeC + ' C of ' + Math.round(pm.packmAh) + ' mAh, 2 mA steps), VBUS limit ' + pm.P.vbusLimitmA + ' mA, ' + num(pm.P.ntcOhm / 1000, 0) + ' kΩ NTC, LDSW1 as ' + num(pm.P.ldsw1mV / 1000, 1) + ' V LDO</dd></div>';
  }
  function memBar(label, regions, total, appUsedKB, base) {
    base = base || 0;
    let h = '<div class="memmap"><div class="memmap-h"><b>' + label + '</b><span class="mono muted sm">' + hex(base, 8) + ' – ' + hex(base + total - 1, 8) + '</span></div><div class="memmap-b">';
    for (const r of regions) {
      const w = ((r[2] - r[1]) / total) * 100;
      const used = r[3] === 'app' ? Math.min(100, (appUsedKB * 1024 / (r[2] - r[1])) * 100) : 0;
      h += '<div class="mm mm-' + r[3] + '" style="width:' + w.toFixed(2) + '%" title="' + esc(r[0]) + ': ' + hex(r[1], base ? 8 : 5) + ' – ' + hex(r[2] - 1, base ? 8 : 5) + ' (' + num((r[2] - r[1]) / 1024, 0) + ' KB)">' +
        (used ? '<i style="width:' + used.toFixed(1) + '%"></i>' : '') + '</div>';
    }
    h += '</div><ul class="mm-l">' + regions.map((r) => '<li><i class="mm-' + r[3] + '"></i><span>' + esc(r[0]) + '</span><span class="mono sm">' + hex(r[1], base ? 8 : 5) + ' · ' + num((r[2] - r[1]) / 1024, 0) + ' KB</span></li>').join('') + '</ul></div>';
    return h;
  }

  /* ---------------- generated text ---------------- */
  function codeBlock(title, text) {
    return '<div class="code"><div class="code-h"><span>' + esc(title) + '</span><button class="btn btn-s" data-copy="1">Copy</button></div><pre>' + esc(text) + '</pre></div>';
  }
  function defines(app, t, c) {
    c = c || ctxOf(app);
    const vd = c.vd;
    return [vd.mcu.define, vd.mcu.sdDefine, 'SOFTDEVICE_PRESENT', 'NRF_SD_BLE_API_VERSION=7', 'FLOAT_ABI_HARD', 'CONFIG_GPIO_AS_PINRESET', vd.mcu.board, 'AFE_' + c.kind.toUpperCase()].concat(t.defs);
  }
  function commands(app, t, c) {
    c = c || ctxOf(app);
    const vd = c.vd, board = c.board, sd = vd.mcu.sdDefine.toLowerCase();
    const dir = 'build/' + t.id;
    let s = '# once per shell\nexport NRF5_SDK_ROOT=/path/to/nRF5_SDK_17.1.0\n\n' +
      '# configure + build\ncmake -S . -B ' + dir + ' -G Ninja \\\n  -DCMAKE_TOOLCHAIN_FILE=cmake/arm-none-eabi.cmake \\\n  -DBOARD=' + board + ' -DAFE=' + c.kind + ' -DCMAKE_BUILD_TYPE=' + t.type + '\ncmake --build ' + dir + '\n\n' +
      '# first flash' + (c.lab ? ' over the TC2030 SWD tab (bootloader too, before snapping the tab off)' : '') + ': erase + SoftDevice\nnrfjprog -f NRF52 --eraseall\nnrfjprog -f NRF52 --program $NRF5_SDK_ROOT/components/softdevice/' + sd + '/hex/' + sd + '_nrf52_7.2.0_softdevice.hex --verify\n\n' +
      '# application\nnrfjprog -f NRF52 --program ' + dir + '/eeg_fw.hex --sectorerase --verify --reset\n\n' +
      '# RTT log (debug builds)\nJLinkRTTViewer   # or: JLinkExe -device ' + (vd.mcu.chip === 'nrf52840' ? 'nRF52840_xxAA' : 'nRF52832_xxAA') + ' -if SWD -speed 4000 -autoconnect 1\n';
    if (app.v === 'product') s += '\n# signed DFU package (FWID of the SoftDevice from its release notes)\nnrfutil pkg generate --hw-version 52 --sd-req <SD_FWID> \\\n  --application ' + dir + '/eeg_fw.hex --application-version 1 \\\n  --key-file keys/private.pem ' + dir + '/eeg_fw_dfu.zip\n\n# production image: SoftDevice + bootloader + settings + app\nnrfutil settings generate --family NRF52 --application ' + dir + '/eeg_fw.hex \\\n  --application-version 1 --bootloader-version 1 --bl-settings-version 2 ' + dir + '/settings.hex\nmergehex -m sd.hex bootloader.hex ' + dir + '/settings.hex ' + dir + '/eeg_fw.hex -o ' + dir + '/production.hex\n';
    else s += '\n# merged image for hand-off\nmergehex -m $NRF5_SDK_ROOT/components/softdevice/' + sd + '/hex/' + sd + '_nrf52_7.2.0_softdevice.hex ' + dir + '/eeg_fw.hex -o ' + dir + '/merged.hex\n';
    return s;
  }
  function packetStruct(app, k) {
    return 'typedef struct __attribute__((packed)) {\n  uint8_t  type;     /* 0x01 raw EEG            */\n  uint8_t  nsamp;    /* samples in this packet  */\n  uint16_t seq;      /* increments per packet   */\n  uint32_t t0_us;    /* TIMER1 capture, sample 0 */\n  uint16_t loff;     /* lead-off P/N status     */\n} eeg_pkt_hdr_t;     /* 10 bytes */\n\n' +
      '/* then nsamp × ' + k.nch + ' channels × 3 bytes, big-endian two\'s complement as read from the AFE */\n' +
      '#define EEG_SAMPLES_PER_PKT ' + k.nsamp + '   /* (MTU ' + st(app).ble.mtu + ' − 3 − 10) / ' + (k.nch * 3) + ' */\n#define EEG_PKTS_PER_S      ' + num(k.notifPerS, 1);
  }
  function featureStruct() {
    return 'typedef struct __attribute__((packed)) {\n  uint8_t  type;               /* 0x10 features            */\n  uint8_t  flags;              /* bit0 worn, bit1 charging */\n  uint16_t seq;\n  uint32_t t_s;                /* seconds since sync       */\n  uint16_t band_log100[4][5];  /* δ θ α β γ, 100·log10(µV²) */\n  int16_t  faa_x1000;          /* ln α(R) − ln α(L) ×1000  */\n  uint8_t  artefact_mask;      /* per channel              */\n  uint8_t  quality[4];         /* 0–100                    */\n  uint8_t  battery_pct;\n} eeg_features_t;              /* 56 bytes */';
  }
  function auxStruct() {
    return '/* type 0x02, same 10-byte header (nsamp = IMU samples) */\n/* PPG  25 Hz × 2 LEDs × 3 B   = 150 B/s  */\n/* EDA  16 Hz × 4 B (µS × 1e4) =  64 B/s  */\n/* IMU 100 Hz × 12 B (acc+gyro)= 1200 B/s */\n/* TEMP  1 Hz × 2 B (0.0078 °C) =   2 B/s  */\n/* sub-records tagged by a 1-byte id, timestamps on TIMER1 */';
  }
  function dru() {
    let s = '(version 1)\n';
    D().netClasses.forEach((c) => {
      s += '\n(rule "' + c.cls + ' clearance"\n  (condition "A.NetClass == \'' + c.cls + '\'")\n  (constraint clearance (min ' + c.clear.toFixed(2) + 'mm)))\n';
      s += '(rule "' + c.cls + ' width"\n  (condition "A.NetClass == \'' + c.cls + '\'")\n  (constraint track_width (min ' + c.width.toFixed(2) + 'mm)))\n';
    });
    s += '\n(rule "No digital under EEG inputs"\n  (condition "A.NetClass == \'EEG_IN\' && (B.NetClass == \'SPI_FAST\' || B.NetClass == \'SPI\' || B.NetClass == \'DCDC\')")\n  (constraint clearance (min 0.5mm)))\n';
    return s;
  }
  function fsmSvg() {
    const F = D().fsm, W = 1000, H = 300, nx = (x) => 70 + x * 210, ny = (y) => 50 + (y + 0.4) * 75;
    const pos = {};
    F.states.forEach((s) => { pos[s.id] = { x: nx(s.x), y: ny(s.y) }; });
    const NW = 124, NH = 34;
    let svg = '<svg class="fsm" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="Firmware state machine"><defs><marker id="fa" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z" fill="context-stroke"/></marker></defs>';
    const has = {};
    F.edges.forEach((e) => { has[e[0] + '>' + e[1]] = 1; });
    F.edges.forEach(([a, b, lbl]) => {
      const A = pos[a], B = pos[b];
      const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
      const off = has[b + '>' + a] ? 6 : 0, px = -uy * off, py = ux * off;
      const clip = (ux2, uy2) => Math.min(Math.abs(ux2) > 1e-6 ? (NW / 2 + 3) / Math.abs(ux2) : 1e9, Math.abs(uy2) > 1e-6 ? (NH / 2 + 3) / Math.abs(uy2) : 1e9);
      const t0 = clip(ux, uy), x1 = A.x + ux * t0 + px, y1 = A.y + uy * t0 + py, x2 = B.x - ux * t0 + px, y2 = B.y - uy * t0 + py;
      svg += '<path class="fsm-e" d="M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + 'L' + x2.toFixed(1) + ' ' + y2.toFixed(1) + '" marker-end="url(#fa)"/>';
      svg += '<text class="fsm-t" x="' + ((x1 + x2) / 2 + px * 1.6).toFixed(1) + '" y="' + ((y1 + y2) / 2 + py * 1.6 - 4).toFixed(1) + '" text-anchor="middle">' + esc(lbl) + '</text>';
    });
    F.states.forEach((s) => {
      const p = pos[s.id];
      svg += '<g class="fsm-n"><rect x="' + (p.x - NW / 2) + '" y="' + (p.y - NH / 2) + '" width="' + NW + '" height="' + NH + '" rx="17"/><text x="' + p.x + '" y="' + (p.y + 4) + '" text-anchor="middle">' + s.id + '</text></g>';
    });
    return svg + '</svg>';
  }

  /* ---------------- code pack ---------------- */
  /* lab-b extras: board defines, nPM1300 start-up writes, README notes */
  function labBoardDefs(L, pm) {
    const P = pm.P, hw = L.afeHw;
    return '#define AFE_SPI_FREQ_REG  NRF_SPIM_FREQ_' + hw.regSclkMHz + 'M   /* register access: SCLK <= 2 x fCLK (' + 2 * hw.fclkKHz + ' kHz); RDATAC reads use AFE_SPI_FREQ */\n' +
      '\n/* Supply: ' + L.mcu.regulatorNote + '\n * main.c also calls sd_power_dcdc_mode_set(NRF_POWER_DCDC_DISABLE). Costs about +15 % MCU supply power against the product. */\n#define BOARD_REG1_LDO_MODE  1\n' +
      '\n/* Charge interlock: Q601 holds the AFE LDO (TPS7A2030) enable low while CHG_DET is high, whatever AFE_PWR_EN does.\n * Raise PIN_AFE_PWR_EN only while PIN_CHG_DET reads low, and stop acquisition when it goes high. */\n#define CHG_DET_ACTIVE_HIGH  1\n' +
      '\n/* I2C devices on TWIM0 (400 kHz) */\n' + L.i2c.map((d) => '#define ' + (d[0] + '_I2C_ADDR').padEnd(20) + ' ' + hex(d[1]) + '   /* ' + d[2] + ' */').join('\n') + '\n' +
      '\n/* ' + P.part + ' settings applied by pmic_init() (src/pmic_init.c) */\n' +
      '#define PMIC_BUCK1_MV        ' + P.buck1mV + '   /* VDD_1V8, set by VSET1 (47 kOhm) at power-up; BUCK2 off (VSET2 grounded) */\n' +
      '#define PMIC_LDSW1_LDO_MV    ' + P.ldsw1mV + '   /* VDD_3V0B for the CH3 buffer U801 */\n' +
      '#define PMIC_CHARGE_MA       ' + pm.chargemA + '   /* ' + P.chargeC + ' C of the ' + Math.round(pm.packmAh) + ' mAh pack (two cells in parallel), rounded down to 2 mA steps */\n' +
      '#define PMIC_VTERM_MV        ' + P.vtermMV + '   /* match the cell datasheet */\n' +
      '#define PMIC_VBUS_LIMIT_MA   ' + P.vbusLimitmA + '\n#define PMIC_NTC_OHMS        ' + P.ntcOhm + '\n' +
      '\n/* Flex jumper: fitted the other way round, SCL/SDA, PMIC_INT/CHG_DET and CH3/BIAS swap. No ACK from PMIC_I2C_ADDR at boot\n * means the jumper is missing or mirrored. Mirrored, CHG_DET and the Q601 interlock see the PMIC interrupt line instead\n * of the charger divider, so keep the AFE off and report the fault. */\n#define BOARD_JUMPER_CHECK   1\n';
  }
  function pmicSource(head, L, pm) {
    const P = pm.P, vb = pm.init.filter((r) => r.name === 'VBUSINILIM0' || r.name === 'TASKUPDATEILIMSW');
    return head(P.part + ' start-up configuration (lab batch power board, I2C ' + hex(P.addr) + ')') +
      '#include <stdint.h>\n#include <stdbool.h>\n#include "app_error.h"\n#include "board.h"\n\n' +
      '/* Register addresses are 16-bit (base << 8 | offset), sent MSB first after the device address, then the value.\n * From the ' + P.part + ' Product Specification register map: verify each one against the PS revision you build with. */\n' +
      'typedef struct { uint16_t reg; uint8_t value; } pmic_reg_t;\n\n' +
      '/* Implement in drv/npm1300.c: TWIM0 write of { reg >> 8, reg & 0xFF, value } to PMIC_I2C_ADDR; false on NACK. */\nbool pmic_write(uint16_t reg, uint8_t value);\n\n' +
      'static const pmic_reg_t pmic_init_seq[] = {\n' + pm.init.map((r) => '    { ' + hex(r.reg, 4) + ', ' + hex(r.val) + ' },   /* ' + r.name.padEnd(22) + ' ' + r.note + ' */').join('\n') + '\n};\n\n' +
      'void pmic_init(void)\n{\n    for (uint32_t i = 0; i < sizeof(pmic_init_seq) / sizeof(pmic_init_seq[0]); i++)\n    {\n        /* No ACK: flex jumper missing or mirrored (see ' + L.mcu.boardFile + '). */\n        if (!pmic_write(pmic_init_seq[i].reg, pmic_init_seq[i].value)) APP_ERROR_CHECK(NRF_ERROR_INTERNAL);\n    }\n}\n\n' +
      '/* If the input limit falls back to its start-up value when a charger is reconnected (check the PS),\n * call this on every VBUS-detected event. */\nvoid pmic_apply_vbus_limit(void)\n{\n' +
      vb.map((r) => '    (void)pmic_write(' + hex(r.reg, 4) + ', ' + hex(r.val) + ');   /* ' + r.name + ' */\n').join('') + '}\n';
  }
  function labReadme(L, pm, cfg) {
    const hw = L.afeHw, P = pm.P, lb = D().labBatch;
    return '## Lab batch board notes (' + L.id + ')\n\n' +
      '- Hardware: `' + lb.path + '` Rev ' + lb.rev + '. ' + lb.boards.map((b) => b.name + ': ' + b.content).join('. ') + '.\n' +
      '- Supply: ' + L.mcu.regulatorNote + '\n' +
      '- AFE: ' + hw.count + ' × ' + hw.part + ', ID ' + hex(hw.id) + '. ' + hw.devs.join('. ') + '. RLDREF_INT = 1 on both. Register access at ' + hw.regSclkMHz + ' MHz (≤ 2 × fCLK on the ' + hw.fclkKHz + ' kHz clock); RDATAC reads at ' + (cfg ? cfg.sclk : 4) + ' MHz.\n' +
      '- Charge interlock: Q601 forces the AFE LDO off while CHG_DET is high; firmware raises AFE_PWR_EN only when CHG_DET is low.\n' +
      '- PMIC: ' + P.part + ' at ' + hex(P.addr) + '. BUCK1 ' + num(P.buck1mV / 1000, 1) + ' V and BUCK2 off come from the VSET resistors; `pmic_init()` sets the ' + num(P.ntcOhm / 1000, 0) + ' kΩ NTC, charge current ' + pm.chargemA + ' mA (' + P.chargeC + ' C of ' + Math.round(pm.packmAh) + ' mAh, rounded down to 2 mA steps), VTERM ' + num(P.vtermMV / 1000, 2) + ' V, VBUS limit ' + P.vbusLimitmA + ' mA and LDSW1 as a ' + num(P.ldsw1mV / 1000, 1) + ' V LDO for the CH3 buffer. ' + L.i2c.filter((d) => d[0] !== 'PMIC').map((d) => d[2].split(',')[0] + ' at ' + hex(d[1])).join(', ') + '.\n' +
      '- Flash the SoftDevice, bootloader and app over the TC2030 tab before snapping it off; afterwards update over BLE DFU.\n' +
      '- START is tied low on both AFEs: start conversions with the START command (0x08), U2 then U3. U3 DRDY goes to TP12 only; read U3 right after U2 on AFE_DRDY (both run on U2 clock).\n\n';
  }

  M.codePack = function (app) {
    const cx = fwCtx(app), vd = cx.vd, k = M.calc(app, cx), cfg = cx.cfg, kind = cx.kind;
    const e = st(app), t = target(app, cx), lab = cx.lab ? vd : null, pm = lab ? pmicVals(app, lab) : null;
    const stamp = new Date().toISOString().slice(0, 10);
    const head = (what) => '/* ' + what + '\n * Generated by EEG Glasses Workbench on ' + stamp + ' for ' + cx.name + ' (' + vd.mcu.board + ', AFE_' + kind.toUpperCase() + ').\n * Regenerate from the workbench instead of editing by hand. Verify against current datasheets. */\n';
    const files = {};
    const enc = (s) => new TextEncoder().encode(s);
    const guard = (n) => n.toUpperCase().replace(/[^A-Z0-9]/g, '_');
    // board header
    const pins = vd.pins.filter((p) => inAfe(app, p, kind) && /^P\d\.\d\d$/.test(p.pin));
    let bh = head('Board pin map') + '#ifndef ' + guard(vd.mcu.boardFile) + '\n#define ' + guard(vd.mcu.boardFile) + '\n\n#include "nrf_gpio.h"\n\n#define BOARD_NAME "' + cx.name + '"\n\n';
    pins.forEach((p) => { const m = p.pin.match(/^P(\d)\.(\d\d)$/); bh += '#define PIN_' + guard(p.net).padEnd(14) + ' NRF_GPIO_PIN_MAP(' + m[1] + ', ' + parseInt(m[2], 10) + ')   /* ' + p.fn + (p.note ? ' — ' + p.note : '') + ' */\n'; });
    const inst = {};
    pins.forEach((p) => { const mm = p.per.match(/^(SPIM|TWIM)(\d)$/); if (mm) inst[p.net.split('_')[0] + '_' + mm[1]] = mm[2]; });
    bh += '\n/* peripheral instances */\n' + Object.keys(inst).map((n) => '#define ' + n + '_INSTANCE ' + inst[n]).join('\n') + '\n';
    if (cfg) { const fq = { 1: '1M', 2: '2M', 4: '4M', 8: '8M', 16: '16M' }[cfg.sclk]; bh += '#define AFE_SPI_FREQ  NRF_SPIM_FREQ_' + fq + '\n#define AFE_SPI_MODE  NRF_SPIM_MODE_1\n'; }
    if (lab) bh += labBoardDefs(lab, pm);
    bh += '\n/* interrupt priorities (SoftDevice reserves 0, 1, 4) */\n' + vd.irqs.filter((q) => !/SoftDevice/.test(q.src)).map((q) => '/* ' + q.src + ' → ' + q.prio + ' */').join('\n') + '\n';
    bh += '#define IRQ_PRIO_AFE_FRAME 2\n#define IRQ_PRIO_GPIOTE     3\n#define IRQ_PRIO_BUS        6\n#define IRQ_PRIO_HOUSEKEEP  6\n#define IRQ_PRIO_WORKER     7\n\n/* PPI channel map */\n' +
      vd.ppi.map((q) => '#define PPI_CH_' + guard(q.why.split(' ')[0] + '_' + q.ch) + ' ' + q.ch + '   /* ' + q.eep + ' -> ' + q.tep + (q.fork !== '—' ? ' + ' + q.fork : '') + ' */').join('\n') + '\n\n#endif\n';
    files['include/' + vd.mcu.boardFile] = enc(bh);
    const allBoards = [D().variants.proto.mcu, D().variants.product.mcu].concat(labDef() ? [labDef().mcu] : []);
    files['include/board.h'] = enc(head('Board selector') + '#ifndef BOARD_H\n#define BOARD_H\n' +
      allBoards.map((b, i) => (i ? '#elif' : '#if') + ' defined(' + b.board + ')\n#include "' + b.boardFile + '"\n').join('') +
      '#else\n#error "Define ' + allBoards.slice(0, -1).map((b) => b.board).join(', ') + ' or ' + allBoards[allBoards.length - 1].board + '"\n#endif\n#endif\n');
    // AFE config
    const img = regImage(app, cx);
    let ah = head('AFE register image and constants') + '#ifndef AFE_CONFIG_H\n#define AFE_CONFIG_H\n\n#include <stdint.h>\n\ntypedef struct { uint8_t addr; uint8_t value; } afe_reg_t;\n\n';
    ah += '#define AFE_NUM_CHANNELS   ' + k.nch + '\n#define AFE_DATA_RATE_SPS  ' + k.fs + '\n#define AFE_FRAME_BYTES    ' + k.frameBytes + '\n#define AFE_VREF_MV        ' + Math.round(k.vref * 1000) + '\n';
    if (lab) {
      const hw = lab.afeHw;
      ah += '#define AFE_NUM_DEVICES    ' + hw.count + '   /* ' + hw.part + ': afe_init_dev0 = U2, afe_init_dev1 = U3 */\n#define AFE_ID_EXPECT      ' + hex(hw.id) + '   /* ID register (0x00) on an ' + hw.part + ' */\n' +
        '#define AFE_FCLK_HZ        ' + hw.fclkKHz * 1000 + '\n#define AFE_REG_SCLK_HZ    ' + hw.regSclkMHz * 1000000 + '   /* register access: SCLK <= 2 x fCLK; stream RDATAC at AFE_SPI_FREQ */\n' +
        hw.devs.map((d) => '/* ' + d + ' */').join('\n') + '\n';
    }
    if (cfg) cfg.ch.forEach((c, i) => { ah += '#define AFE_CH' + (i + 1) + '_GAIN       ' + c.gain + '   /* LSB ' + num(k.lsb[i], 5) + ' uV, FS ±' + num(k.fsr[i], 1) + ' mV */\n'; });
    if (kind !== 'asic') ah += '\n/* SPI commands */\n' + D().afeRegs[kind].commands.filter((c) => /^0x[0-9A-F]{2}$/.test(c[1])).map((c) => '#define AFE_CMD_' + c[0].padEnd(10) + ' ' + c[1]).join('\n') + '\n#define AFE_CMD_RREG(a)    (0x20u | (a))\n#define AFE_CMD_WREG(a)    (0x40u | (a))\n';
    if (img) img.forEach((dv, i) => { ah += '\nextern const afe_reg_t afe_init_' + (img.length > 1 ? 'dev' + i : 'regs') + '[];\nextern const uint32_t afe_init_' + (img.length > 1 ? 'dev' + i : 'regs') + '_count;\n'; });
    ah += '\n#endif\n';
    files['include/afe_config.h'] = enc(ah);
    if (img) {
      let ac = head('AFE register image') + '#include "afe_config.h"\n';
      img.forEach((dv, i) => {
        const nm = 'afe_init_' + (img.length > 1 ? 'dev' + i : 'regs');
        ac += '\n/* ' + dv.dev + ' */\nconst afe_reg_t ' + nm + '[] = {\n' + dv.regs.map((r) => '  { ' + hex(r.addr) + ', ' + hex(r.val) + ' },   /* ' + r.name.padEnd(11) + ' ' + bin(r.val) + ' */').join('\n') + '\n};\nconst uint32_t ' + nm + '_count = sizeof(' + nm + ') / sizeof(' + nm + '[0]);\n';
      });
      files['src/afe_config.c'] = enc(ac);
    }
    // packets + UUIDs
    files['include/eeg_packet.h'] = enc(head('BLE packet formats') + '#ifndef EEG_PACKET_H\n#define EEG_PACKET_H\n\n#include <stdint.h>\n#include "afe_config.h"\n\n#define EEG_PKT_TYPE_RAW       0x01\n#define EEG_PKT_TYPE_AUX       0x02\n#define EEG_PKT_TYPE_FEATURES  0x10\n#define EEG_ATT_MTU            ' + e.ble.mtu + '\n#define EEG_PKT_HDR_BYTES      10\n#define EEG_SAMPLES_PER_PKT    ((EEG_ATT_MTU - 3 - EEG_PKT_HDR_BYTES) / (AFE_NUM_CHANNELS * 3))\n\n' +
      'typedef struct __attribute__((packed)) {\n  uint8_t  type;\n  uint8_t  nsamp;\n  uint16_t seq;\n  uint32_t t0_us;\n  uint16_t loff;\n} eeg_pkt_hdr_t;\n_Static_assert(sizeof(eeg_pkt_hdr_t) == EEG_PKT_HDR_BYTES, "header size");\n\n' +
      'typedef struct __attribute__((packed)) {\n  uint8_t  type;\n  uint8_t  flags;\n  uint16_t seq;\n  uint32_t t_s;\n  uint16_t band_log100[AFE_NUM_CHANNELS][5];\n  int16_t  faa_x1000;\n  uint8_t  artefact_mask;\n  uint8_t  quality[AFE_NUM_CHANNELS];\n  uint8_t  battery_pct;\n} eeg_features_t;\n\n#endif\n');
    const base = D().gatt.base.replace(/-/g, '').match(/../g).map((b) => '0x' + b).reverse();
    files['include/ble_uuids.h'] = enc(head('Custom GATT UUIDs (little-endian base for sd_ble_uuid_vs_add)') + '#ifndef BLE_UUIDS_H\n#define BLE_UUIDS_H\n\n/* ' + D().gatt.base + ' */\n#define EEG_UUID_BASE { ' + base.join(', ') + ' }\n\n' +
      gattRows(app, cx).filter((c) => /^0x000/.test(c.uuid)).map((c) => '#define EEG_UUID_' + guard(c.name).padEnd(14) + ' ' + c.uuid + '   /* ' + c.props + ' */').join('\n') + '\n\n#endif\n');
    // main skeleton
    files['src/main.c'] = enc(head('Bare-metal super-loop skeleton (nRF5 SDK 17.1, SoftDevice)') +
      '#include <stdint.h>\n#include <stdbool.h>\n#include "nrf.h"\n#include "app_error.h"\n#include "app_util_platform.h"\n#include "nrf_sdh.h"\n#include "nrf_pwr_mgmt.h"\n' + (lab ? '#include "nrf_soc.h"\n' : '') + '#include "board.h"\n#include "afe_config.h"\n#include "eeg_packet.h"\n\n' +
      '/* Event flags set from interrupt context, consumed by the loop. */\n#define EVT_AFE_FRAME   (1u << 0)\n#define EVT_TRIGGER     (1u << 1)\n#define EVT_AUX_READY   (1u << 2)\n#define EVT_BLE_TX_DONE (1u << 3)\n#define EVT_HOUSEKEEP   (1u << 4)\n#define EVT_VBUS        (1u << 5)\n\nvolatile uint32_t g_events;\n\nstatic inline void evt_set(uint32_t e) { CRITICAL_REGION_ENTER(); g_events |= e; CRITICAL_REGION_EXIT(); }\n\n' +
      '/* Implemented in svc/ and drv/ (see the Firmware section of the workbench). */\nvoid ble_stack_init(void);\nvoid acq_init(void);          /* SPIM + GPIOTE + PPI + TIMER1 chain */\nvoid acq_process(void);       /* drain ring buffer, pack notifications */\nvoid power_init(void);\nvoid power_housekeeping(void);\nvoid app_state_on_vbus(bool present);\n' +
      (lab ? 'void pmic_init(void);              /* src/pmic_init.c: NTC, charger, VBUS limit, LDSW1 3.0 V LDO */\nvoid pmic_apply_vbus_limit(void);  /* call on every VBUS-detected PMIC event */\n' : '') + '\n' +
      'int main(void)\n{\n    APP_ERROR_CHECK(nrf_pwr_mgmt_init());\n    ble_stack_init();   /* nrf_sdh_enable_request + nrf_sdh_ble_enable */\n' +
      (lab ? '    APP_ERROR_CHECK(sd_power_dcdc_mode_set(NRF_POWER_DCDC_DISABLE));   /* REG1 stays in LDO mode: DCC is not connected */\n    pmic_init();        /* nPM1300 over TWIM0; VDD_3V0B (CH3 buffer) comes up here */\n    power_init();       /* raise AFE_PWR_EN only while CHG_DET is low (Q601 also forces it in hardware) */\n' : '    power_init();\n') +
      '    acq_init();\n\n    for (;;)\n    {\n        uint32_t ev;\n        CRITICAL_REGION_ENTER();\n        ev = g_events;\n        g_events = 0;\n        CRITICAL_REGION_EXIT();\n\n        if (ev & EVT_AFE_FRAME) acq_process();\n        if (ev & EVT_HOUSEKEEP) power_housekeeping();\n        if (ev & EVT_VBUS)      app_state_on_vbus(true);\n\n        if (ev == 0) nrf_pwr_mgmt_run();   /* sd_app_evt_wait() under the SoftDevice */\n    }\n}\n');
    // CMake
    const sd = vd.mcu.sdDefine.toLowerCase(), chipN = vd.mcu.chip === 'nrf52840' ? 'nrf52840' : 'nrf52';
    const startup = vd.mcu.chip === 'nrf52840' ? 'gcc_startup_nrf52840.S' : 'gcc_startup_nrf52.S', system = vd.mcu.chip === 'nrf52840' ? 'system_nrf52840.c' : 'system_nrf52.c';
    const ld = 'eeg_' + vd.mcu.chip + '_' + sd + '.ld';
    files['CMakeLists.txt'] = enc('# Generated by EEG Glasses Workbench on ' + stamp + '. Skeleton — add your svc/ and drv/ sources.\ncmake_minimum_required(VERSION 3.20)\nproject(eeg_fw C ASM)\n\nset(NRF5_SDK_ROOT "$ENV{NRF5_SDK_ROOT}" CACHE PATH "nRF5 SDK 17.1.0 root")\nset(BOARD "' + cx.board + '" CACHE STRING "proto_a | product' + (labDef() ? ' | ' + labDef().board : '') + '")\nset(AFE "' + kind + '" CACHE STRING "ads1299 | compact | asic")\nset(SDK ${NRF5_SDK_ROOT})\n\n' +
      'set(MDK_STARTUP ${SDK}/modules/nrfx/mdk/' + startup + ')\nset(MDK_SYSTEM  ${SDK}/modules/nrfx/mdk/' + system + ')\nset(LINKER_SCRIPT ${CMAKE_SOURCE_DIR}/linker/' + ld + ')\n\n' +
      'file(GLOB APP_SRC ${CMAKE_SOURCE_DIR}/src/*.c ${CMAKE_SOURCE_DIR}/src/*/*.c)\n\nset(SDK_SRC\n  ${MDK_STARTUP} ${MDK_SYSTEM}\n  ${SDK}/components/softdevice/common/nrf_sdh.c\n  ${SDK}/components/softdevice/common/nrf_sdh_ble.c\n  ${SDK}/components/softdevice/common/nrf_sdh_soc.c\n  ${SDK}/components/libraries/util/app_error.c\n  ${SDK}/components/libraries/util/app_error_handler_gcc.c\n  ${SDK}/components/libraries/util/app_error_weak.c\n  ${SDK}/components/libraries/util/app_util_platform.c\n  ${SDK}/components/libraries/pwr_mgmt/nrf_pwr_mgmt.c\n  ${SDK}/components/libraries/experimental_section_vars/nrf_section_iter.c\n  ${SDK}/components/libraries/atomic/nrf_atomic.c\n  ${SDK}/components/libraries/strerror/nrf_strerror.c\n  ${SDK}/components/libraries/log/src/nrf_log_frontend.c\n  ${SDK}/components/libraries/log/src/nrf_log_default_backends.c\n  ${SDK}/components/libraries/log/src/nrf_log_backend_rtt.c\n  ${SDK}/components/libraries/log/src/nrf_log_backend_serial.c\n  ${SDK}/components/libraries/log/src/nrf_log_str_formatter.c\n  ${SDK}/components/libraries/memobj/nrf_memobj.c\n  ${SDK}/components/libraries/balloc/nrf_balloc.c\n  ${SDK}/components/libraries/ringbuf/nrf_ringbuf.c\n  ${SDK}/external/fprintf/nrf_fprintf.c\n  ${SDK}/external/fprintf/nrf_fprintf_format.c\n  ${SDK}/external/segger_rtt/SEGGER_RTT.c\n  ${SDK}/external/segger_rtt/SEGGER_RTT_Syscalls_GCC.c\n  ${SDK}/external/segger_rtt/SEGGER_RTT_printf.c\n  ${SDK}/components/ble/common/ble_advdata.c\n  ${SDK}/components/ble/common/ble_conn_params.c\n  ${SDK}/components/ble/common/ble_srv_common.c\n  ${SDK}/components/ble/ble_advertising/ble_advertising.c\n  ${SDK}/components/ble/nrf_ble_gatt/nrf_ble_gatt.c\n  ${SDK}/components/ble/nrf_ble_qwr/nrf_ble_qwr.c\n  ${SDK}/modules/nrfx/drivers/src/nrfx_spim.c\n  ${SDK}/modules/nrfx/drivers/src/nrfx_twim.c\n  ${SDK}/modules/nrfx/drivers/src/nrfx_gpiote.c\n  ${SDK}/modules/nrfx/drivers/src/nrfx_ppi.c\n  ${SDK}/modules/nrfx/drivers/src/nrfx_timer.c\n  ${SDK}/modules/nrfx/drivers/src/nrfx_rtc.c\n  ${SDK}/modules/nrfx/drivers/src/nrfx_saadc.c\n' +
      (app.v === 'proto' ? '  ${SDK}/external/fatfs/src/ff.c\n  ${SDK}/components/libraries/block_dev/sdc/nrf_block_dev_sdc.c\n  ${SDK}/components/drivers_nrf/sdcard/app_sdcard.c\n' : '') +
      ')\n\nset(SDK_INC\n  ${CMAKE_SOURCE_DIR}/include ${CMAKE_SOURCE_DIR}/config\n  ${SDK}/components ${SDK}/components/softdevice/common\n  ${SDK}/components/softdevice/' + sd + '/headers ${SDK}/components/softdevice/' + sd + '/headers/nrf52\n  ${SDK}/components/libraries/util ${SDK}/components/libraries/log ${SDK}/components/libraries/log/src\n  ${SDK}/components/libraries/pwr_mgmt ${SDK}/components/libraries/experimental_section_vars\n  ${SDK}/components/libraries/atomic ${SDK}/components/libraries/strerror ${SDK}/components/libraries/delay\n  ${SDK}/components/libraries/memobj ${SDK}/components/libraries/balloc ${SDK}/components/libraries/ringbuf\n  ${SDK}/external/fprintf ${SDK}/external/segger_rtt\n  ${SDK}/components/ble/common ${SDK}/components/ble/ble_advertising ${SDK}/components/ble/nrf_ble_gatt ${SDK}/components/ble/nrf_ble_qwr\n  ${SDK}/modules/nrfx ${SDK}/modules/nrfx/hal ${SDK}/modules/nrfx/mdk ${SDK}/modules/nrfx/drivers/include\n  ${SDK}/integration/nrfx ${SDK}/components/toolchain/cmsis/include\n)\n\n' +
      'add_executable(eeg_fw.elf ${APP_SRC} ${SDK_SRC})\ntarget_include_directories(eeg_fw.elf PRIVATE ${SDK_INC})\ntarget_compile_definitions(eeg_fw.elf PRIVATE\n  ' + defines(app, { defs: [] }, cx).filter((d) => d !== vd.mcu.board && !/^AFE_/.test(d)).join('\n  ') + '\n  BOARD_$<UPPER_CASE:${BOARD}>\n  AFE_$<UPPER_CASE:${AFE}>\n  "$<$<CONFIG:Debug>:DEBUG;NRF_LOG_ENABLED=1;NRF_LOG_BACKEND_RTT_ENABLED=1>"\n  "$<$<CONFIG:Release>:NDEBUG;NRF_LOG_ENABLED=0>"\n  __HEAP_SIZE=' + (app.v === 'proto' ? 8192 : 2048) + ' __STACK_SIZE=' + (app.v === 'proto' ? 8192 : 4096) + ')\n\n' +
      'set(CPU -mcpu=cortex-m4 -mthumb -mabi=aapcs -mfloat-abi=hard -mfpu=fpv4-sp-d16)\ntarget_compile_options(eeg_fw.elf PRIVATE ${CPU} -Wall -Werror=implicit-function-declaration\n  -ffunction-sections -fdata-sections -fno-strict-aliasing -fno-builtin -fshort-enums\n  "$<$<CONFIG:Debug>:-Og;-g3>" "$<$<CONFIG:Release>:-Os;-g>")\ntarget_link_options(eeg_fw.elf PRIVATE ${CPU} -Wl,--gc-sections --specs=nano.specs\n  -L${SDK}/modules/nrfx/mdk -T${LINKER_SCRIPT} -Wl,-Map=eeg_fw.map)\ntarget_link_libraries(eeg_fw.elf PRIVATE c nosys m)\n\n' +
      'add_custom_command(TARGET eeg_fw.elf POST_BUILD\n  COMMAND ${CMAKE_OBJCOPY} -O ihex eeg_fw.elf eeg_fw.hex\n  COMMAND ${CMAKE_OBJCOPY} -O binary eeg_fw.elf eeg_fw.bin\n  COMMAND ${CMAKE_SIZE} eeg_fw.elf)\n');
    files['cmake/arm-none-eabi.cmake'] = enc('# Arm GNU toolchain file\nset(CMAKE_SYSTEM_NAME Generic)\nset(CMAKE_SYSTEM_PROCESSOR arm)\nset(CMAKE_TRY_COMPILE_TARGET_TYPE STATIC_LIBRARY)\nset(TOOLCHAIN_PREFIX arm-none-eabi-)\nset(CMAKE_C_COMPILER   ${TOOLCHAIN_PREFIX}gcc)\nset(CMAKE_ASM_COMPILER ${TOOLCHAIN_PREFIX}gcc)\nset(CMAKE_OBJCOPY      ${TOOLCHAIN_PREFIX}objcopy)\nset(CMAKE_SIZE         ${TOOLCHAIN_PREFIX}size)\nset(CMAKE_FIND_ROOT_PATH_MODE_PROGRAM NEVER)\nset(CMAKE_FIND_ROOT_PATH_MODE_LIBRARY ONLY)\nset(CMAKE_FIND_ROOT_PATH_MODE_INCLUDE ONLY)\n');
    const fA = vd.memory.flash.find((r) => r[3] === 'app'), rA = vd.memory.ram.find((r) => r[3] === 'app');
    files['linker/' + ld] = enc('/* Memory regions for ' + vd.mcu.name + ' + ' + vd.mcu.sd + ' (generated ' + stamp + ').\n * Copy the SECTIONS block from the SDK example linker script\n * (examples/ble_peripheral/ble_app_uart/' + (vd.mcu.chip === 'nrf52840' ? 'pca10056/s140' : 'pca10040/s132') + '/armgcc/*.ld) below the MEMORY block,\n * and set RAM ORIGIN to the value nrf_sdh_ble_enable() reports in a debug build. */\nSEARCH_DIR(.)\nGROUP(-lgcc -lc -lnosys)\n\nMEMORY\n{\n  FLASH (rx) : ORIGIN = ' + hex(fA[1], 5) + ', LENGTH = ' + hex(fA[2] - fA[1], 5) + '\n  RAM (rwx) :  ORIGIN = ' + hex(rA[1], 8) + ', LENGTH = ' + hex(rA[2] - rA[1], 5) + '\n}\n\n/* SECTIONS { ... }  ← paste from the SDK example */\n\nINCLUDE "nrf_common.ld"\n');
    files['config/README.md'] = enc('# sdk_config.h\n\nCopy `sdk_config.h` from `examples/ble_peripheral/ble_app_uart/' + (vd.mcu.chip === 'nrf52840' ? 'pca10056/s140' : 'pca10040/s132') + '/config/` and enable:\n\n' +
      '- NRFX_SPIM_ENABLED with the instance(s) from `board.h` (' + Object.keys(inst).filter((x) => /SPIM/.test(x)).map((x) => 'SPIM' + inst[x]).join(', ') + ')\n- NRFX_TWIM_ENABLED (TWIM' + (inst.I2C_TWIM || '0') + ')\n- NRFX_GPIOTE_ENABLED, NRFX_PPI_ENABLED\n- NRFX_TIMER_ENABLED (TIMER1), NRFX_RTC_ENABLED (RTC2), NRFX_SAADC_ENABLED\n- NRF_SDH_BLE_GAP_DATA_LENGTH 251, NRF_SDH_BLE_GATT_MAX_MTU_SIZE ' + e.ble.mtu + ', NRF_SDH_BLE_GAP_EVENT_LENGTH ' + Math.round(e.ble.evt / 1.25) + '\n- NRF_SDH_BLE_VS_UUID_COUNT 1\n' + (app.v === 'proto' ? '- APP_SDCARD_ENABLED, FatFs (ff.c)\n' : '- CMSIS-DSP for the feature module\n') +
      (lab ? '- Keep POWER_CONFIG_DEFAULT_DCDCEN and NRFX_POWER_CONFIG_DEFAULT_DCDCEN at 0: this board runs REG1 in LDO mode (no DC/DC inductors)\n- TWIM0 at 400 kHz for the nPM1300 (0x6B) and BMI270 (0x68)\n' : ''));
    if (lab) files['src/pmic_init.c'] = enc(pmicSource(head, lab, pm));
    // docs
    const csv = (rows) => rows.map((r) => r.map((c) => { const s = String(c == null ? '' : c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n');
    const netRows = lab ? lab.nets.map((n) => ({ net: n[0], cls: n[1], from: n[2], to: n[3], route: n[4] })) : nets(app);
    files['docs/pinout.csv'] = enc(csv([['Pin', 'Net', 'Function', 'Peripheral', 'Direction', 'Notes']].concat(vd.pins.filter((p) => inAfe(app, p, kind)).map((p) => [p.pin, p.net, p.fn, p.per, p.dir, p.note]))));
    files['docs/netlist.csv'] = enc(csv([['Net', 'Class', 'From', 'To', 'Route']].concat(netRows.map((n) => [n.net, n.cls, n.from, n.to, n.route]))));
    files['docs/harness.csv'] = enc(csv([['Connector', 'Pin', 'Net']].concat([].concat.apply([], (lab ? lab.harness : D().harness[app.v]).map((c) => c.pins.map((p, i) => [c.name, i + 1, p]))))));
    files['docs/eeg_netclasses.kicad_dru'] = enc(dru());
    files['docs/netclass_patterns.md'] = enc('# KiCad netclass assignments\n\nBoard Setup → Net Classes → Netclass assignments (pattern → class):\n\n' + D().netClasses.map((c) => '- `' + ({ EEG_IN: 'EEG_*', BIAS: 'EEG_BIAS', AE_SUPPLY: 'AE_*', AFE_PWR: '*VDD*', SPI_FAST: 'AFE_S*', SPI: 'SD_* | AUX_*', I2C: 'I2C_*', GPIO: '*_INT | *_EN | AFE_DRDY', RF_50R: 'RF_*', DCDC: 'DCC', POWER: 'VBAT | V3V3 | VBUS*', DEBUG: 'SWD* | NRESET' }[c.cls] || c.cls) + '` → **' + c.cls + '** (track ' + c.width + ' mm, clearance ' + c.clear + ' mm)').join('\n') + '\n\nThen add `eeg_netclasses.kicad_dru` under Board Setup → Custom Rules.\n');
    files['docs/memory_map.md'] = enc('# Memory map — ' + vd.mcu.name + '\n\n| Region | Start | End | Size |\n|---|---|---|---|\n' + vd.memory.flash.concat(vd.memory.ram).map((r) => '| ' + r[0] + ' | ' + hex(r[1], r[1] >= 0x20000000 ? 8 : 5) + ' | ' + hex(r[2] - 1, r[2] > 0x20000000 ? 8 : 5) + ' | ' + num((r[2] - r[1]) / 1024, 0) + ' KB |').join('\n') + '\n\nVerify the SoftDevice size in its release notes and the RAM start reported by nrf_sdh_ble_enable().\n');
    files['docs/bringup.md'] = enc('# Bring-up — ' + cx.name + '\n\n' + vd.bringup.map((b) => '- [ ] ' + b.id + ' — ' + b.text).join('\n') + '\n');
    files['README.md'] = enc('# EEG glasses firmware — ' + cx.name + '\n\nGenerated by the EEG Glasses Workbench on ' + stamp + '. Bare-metal C, nRF5 SDK 17.1.0, ' + vd.mcu.sd + ', arm-none-eabi-gcc + CMake + J-Link.\n\n' +
      '## Contents\n\n- `include/board.h`, `include/' + vd.mcu.boardFile + '` — pin map, peripheral instances, IRQ priorities, PPI channels' + (lab ? ', regulator, I²C addresses, PMIC settings' : '') + '\n- `include/afe_config.h`, `src/afe_config.c` — AFE register image (' + (img ? img.length + ' device' + (img.length > 1 ? 's' : '') : 'none') + ')\n' +
      (lab ? '- `src/pmic_init.c` — nPM1300 start-up writes (NTC, charge current, VBUS limit, LDSW1 3.0 V LDO, interrupts)\n' : '') +
      '- `include/eeg_packet.h`, `include/ble_uuids.h` — BLE payloads and UUIDs\n- `src/main.c` — super-loop skeleton\n- `CMakeLists.txt`, `cmake/arm-none-eabi.cmake`, `linker/' + ld + '` — build system\n- `config/README.md` — what to enable in sdk_config.h\n- `docs/` — pinout, netlist, harness, KiCad rules, memory map, bring-up list\n\n' +
      (lab ? labReadme(lab, pm, cfg) : '') +
      '## Build — ' + t.id + '\n\n```sh\n' + commands(app, t, cx) + '```\n\n## Notes\n\n- This is a skeleton: the svc/ and drv/ modules listed in the workbench are yours to write.\n- Register bit fields, pin functions and memory addresses come from the workbench data; verify against current datasheets before release.\n');
    return files;
  };

  /* ---------------- events ---------------- */
  M.bind = function (app) {
    const root = document.getElementById('pages');
    const rerender = () => { app.renderPage(); app.savePrefs && app.savePrefs(); };
    root.addEventListener('click', (ev) => {
      const pg = ev.target.closest('.page[data-page="embedded"]');
      if (!pg) return;
      const b = ev.target.closest('button');
      if (!b) return;
      const e = st(app);
      if (b.dataset.embtab) { e.tab = b.dataset.embtab; rerender(); return; }
      if (b.dataset.buildt) { e.build[app.v] = b.dataset.buildt; rerender(); return; }
      if (b.dataset.copy) {
        const pre = b.closest('.code').querySelector('pre');
        const txt = pre.textContent;
        const done = () => U.toast('Copied');
        try { navigator.clipboard.writeText(txt).then(done, () => { selectText(pre); U.toast('Press Ctrl+C to copy'); }); } catch (x) { selectText(pre); }
        return;
      }
      if (b.dataset.emb === 'pack') { M.downloadPack(app); return; }
      if (b.dataset.emb === 'netcsv') {
        const rows = [['Net', 'Class', 'From', 'To', 'Route']].concat(nets(app).map((n) => [n.net, n.cls, n.from, n.to, n.route]));
        U.download('eeg-glasses-' + app.vs.code + '-netlist.csv', '﻿' + rows.map((r) => r.map((c) => (/[",\n]/.test(c) ? '"' + String(c).replace(/"/g, '""') + '"' : c)).join(',')).join('\r\n'));
        return;
      }
      if (b.dataset.emb === 'afereset') { delete e.afe[app.v + ':' + afeKind(app)]; rerender(); }
    });
    const onInput = (ev) => {
      const pg = ev.target.closest('.page[data-page="embedded"]');
      if (!pg) return;
      const t = ev.target, e = st(app), cfg = afeCfg(app);
      if (t.dataset.afe && cfg) {
        const key = t.dataset.afe;
        cfg[key] = t.type === 'checkbox' ? t.checked : (isNaN(+t.value) ? t.value : +t.value);
        rerender();
      } else if (t.dataset.afech != null && cfg) {
        const c = cfg.ch[+t.dataset.afech], key = t.dataset.k;
        c[key] = t.type === 'checkbox' ? t.checked : (key === 'gain' ? +t.value : t.value);
        rerender();
      } else if (t.dataset.ble) {
        const v = t.dataset.ble === 'phy' ? t.value : parseFloat(t.value);
        if (t.dataset.ble !== 'phy' && (isNaN(v) || v <= 0)) return;
        e.ble[t.dataset.ble] = v;
        if (ev.type === 'change' || t.tagName === 'SELECT') rerender(); else debRender();
      } else if (t.id === 'embCls') { e.net.cls = t.value; rerender(); }
      else if (t.id === 'embNetQ') { e.net.q = t.value; debRender(); }
      else if (t.dataset.fwmod) EEG.store.set('status', { [app.v]: { ['FW-' + t.dataset.fwmod]: t.value } });
    };
    const debRender = U.debounce(rerender, 350);
    root.addEventListener('change', onInput);
    root.addEventListener('input', (ev) => { if (ev.target.type === 'number' || ev.target.type === 'search') onInput(ev); });
  };
  function selectText(el) { const r = document.createRange(); r.selectNodeContents(el); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); }
  M.downloadPack = function (app) {
    if (!window.fflate) { U.toast('Zip library did not load; the code pack needs internet access to cdn.jsdelivr.net'); return; }
    const files = M.codePack(app), sfx = fwCtx(app).lab ? '-' + labDef().id : '';
    const root = 'eeg-fw-' + app.vs.code.toLowerCase() + sfx + '/';
    const z = {};
    Object.keys(files).forEach((k) => { z[root + k] = files[k]; });
    U.download('eeg-glasses-' + app.vs.code + sfx + '-firmware-pack.zip', new Blob([window.fflate.zipSync(z, { level: 6 })], { type: 'application/zip' }));
  };
})(window.EEG = window.EEG || {});
