/* ==========================================================================
   App controller: state, derived values, rendering and event wiring.
   EEG.boot() renders the document pages immediately; EEG.start(THREE, …)
   is called by the module loader once three.js is available.
   ========================================================================== */
(function (EEG) {
  'use strict';
  const U = EEG.util;
  const $ = (s, r) => (r || document).querySelector(s);
  const PAGES = ['viewer', 'bom', 'system', 'embedded', 'montage', 'reqs', 'roadmap'];

  const app = (EEG.app = {
    state: {
      variant: 'product', page: 'viewer', selected: null, rightTab: 'inspect',
      params: { proto: U.clone(EEG.variants.proto.params), product: U.clone(EEG.variants.product.params) },
      pw: { proto: {}, product: {} }, pwMode: {},
      display: { labels: 'all', dims: false, xray: false, head: false, ten20: false, cog: false, cavities: false, color: 'realistic', issues: false },
      explode: 0, fold: 0, treeQuery: '', bomFilter: { cat: '', status: '', q: '' }, bomSort: { k: 'cat', dir: 1 },
      reqArea: '', riskCell: '', riskFocus: '',
      imp: { open: false, target: '', pending: null, busy: '', lm: null, realign: false }
    },
    viewer: null,
    analysis: null,
    analyses: {},
    get v() { return this.state.variant; },
    get vs() { return EEG.variants[this.state.variant]; },
    get p() { return this.state.params[this.state.variant]; },
    get display() { return this.viewer ? this.viewer.display : this.state.display; }
  });

  /* ---------------- parts and derived values ---------------- */
  app.code = function (id, vk) { return EEG.variants[vk || this.v].code + '-' + id; };
  app.templateVals = function (vk) {
    const d = this.derived(vk, null, true);
    return Object.assign({}, this.state.params[vk], {
      cellmAh: Math.round(d.cellmAh), cellWh: +d.cellWh.toFixed(2), packmAh: Math.round(d.packmAh),
      pcbW: d.afe ? +Math.max(7, d.afe.lead + 1.6).toFixed(1) : ''
    });
  };
  app.part = function (id, vk) {
    vk = vk || this.v;
    const vs = EEG.variants[vk];
    const base = vs.parts.find((p) => p.id === id);
    if (!base) return null;
    const p = Object.assign({}, base);
    const prm = this.state.params[vk];
    if (base.option === 'afe' && vs.afeOptions) {
      const o = vs.afeOptions[prm.afe] || vs.afeOptions.compact;
      p.name = o.name.replace(/^EEG AFE — /, 'EEG AFE — ');
      p.material = o.label + (o.count > 1 ? ' (×' + o.count + ')' : '');
      p.cost = o.cost * o.count;
      p.mass = o.mass;
      p.specs = Object.assign({ Noise: o.noise, Supply: o.supply, 'Power (AFE)': o.power + ' mW', Pros: o.pros, Cons: o.cons }, base.specs);
    }
    const vals = this._tv && this._tv[vk] ? this._tv[vk] : (this._tv = this._tv || {}, this._tv[vk] = this.templateVals(vk));
    p.specsFilled = {};
    for (const k of Object.keys(p.specs || {})) p.specsFilled[k] = U.fill(p.specs[k], vals);
    return p;
  };
  app.parts = function (vk) { vk = vk || this.v; return EEG.variants[vk].parts.map((p) => this.part(p.id, vk)); };
  app.invalidate = function () { this._tv = {}; };
  app.status = function (id, vk) {
    vk = vk || this.v;
    const o = EEG.store.get('status', [vk, id]);
    if (o) return o;
    const p = EEG.variants[vk].parts.find((x) => x.id === id);
    return p ? p.status : 'concept';
  };
  app.powerMode = function (vk) { vk = vk || this.v; return this.state.pwMode[vk] || EEG.variants[vk].power.defaultMode; };
  app.derived = function (vk, over, skipParts) {
    vk = vk || this.v;
    const vs = EEG.variants[vk];
    const p = Object.assign({}, this.state.params[vk], over || {});
    const pw = vs.power;
    const cellWh = ((p.battT * p.battW * p.battL) / 1000) * p.whL / 1000;
    const cellmAh = (cellWh / pw.vnom) * 1000;
    const afe = vs.afeOptions ? vs.afeOptions[p.afe] || vs.afeOptions.compact : null;
    const mode = this.powerMode(vk);
    const ovr = (pw.modes[mode] && pw.modes[mode].over) || {};
    const user = (this.state.pw[vk] && this.state.pw[vk][mode]) || {};
    const loads = pw.loads.map((l) => {
      let mW = l.mW, fixed = false;
      if (mW === 'afe') { mW = afe ? afe.power : 0; fixed = true; }
      else if (mW === 'afeconv') { mW = afe ? afe.conv : 0; fixed = true; }
      else if (ovr[l.id] != null) mW = ovr[l.id];
      const u = user[l.id] || {};
      if (!fixed && u.mW != null) mW = u.mW;
      const duty = u.duty != null ? u.duty : l.duty;
      return Object.assign({}, l, { mW, duty, fixed, avg: (mW * duty) / 100 });
    });
    const loadTotal = loads.reduce((s, l) => s + l.avg, 0);
    const pBatt = loadTotal / pw.eff;
    const packWh = cellWh * pw.cells;
    const out = { cellWh, cellmAh, packWh, packmAh: cellmAh * pw.cells, afe, loads, loadTotal, pBatt, life: pBatt > 0 ? (packWh * 1000 * pw.usable) / pBatt : 0 };
    if (skipParts) return out;
    const parts = this.parts(vk);
    out.lines = parts.length;
    out.cost = parts.reduce((s, x) => s + (x.cost || 0) * (x.qty || 1), 0);
    out.massSpec = parts.filter((x) => !x.bomOnly || ['Consumable', 'Reference instrument', 'Accessory'].indexOf(x.sub) < 0).reduce((s, x) => s + (x.mass || 0) * (x.qty || 1), 0);
    const els = parts.filter((x) => x.electrode);
    out.channels = els.filter((x) => x.electrode.role === 'signal' || x.electrode.role === 'aux').length;
    out.electrodes = els.reduce((s, x) => s + (x.qty || 1), 0) - els.filter((x) => x.electrode.role === 'aux').length;
    const mix = {};
    parts.forEach((x) => { const s = this.status(x.id, vk); mix[s] = (mix[s] || 0) + 1; });
    out.statusMix = EEG.statusList.map((s) => (mix[s.key] || 0)).join(' · ');
    return out;
  };
  app.analysisFor = function (vk) { return this.analyses[vk] || null; };

  app.liveReq = function (r) {
    const a = this.analysis, t = this.vs.targets, d = this.derived();
    switch (r.live) {
      case 'channels': {
        const need = this.v === 'proto' ? 8 : 4;
        return { text: d.channels + ' ch', status: d.channels >= need ? 'ok' : 'fail' };
      }
      case 'mass': return a ? { text: U.num(a.mass, 1) + ' g', status: a.mass <= t.mass ? 'ok' : 'fail' } : { text: '—', status: 'none' };
      case 'noseLoad': return a ? { text: U.num(a.mass * a.noseFrac, 1) + ' g', status: a.mass * a.noseFrac <= t.noseLoad ? 'ok' : 'tight' } : { text: '—', status: 'none' };
      case 'battLife': return { text: U.num(d.life, 1) + ' h', status: d.life >= t.battLife ? 'ok' : d.life >= 0.8 * t.battLife ? 'tight' : 'fail' };
      case 'packaging': {
        if (!a) return { text: '—', status: 'none' };
        const f = a.cavities.filter((c) => c.status === 'fail').length + a.clashes.length, tt = a.cavities.filter((c) => c.status === 'tight').length;
        return { text: f ? f + ' interference' : tt ? tt + ' tight' : 'all clear', status: f ? 'fail' : tt ? 'tight' : 'ok' };
      }
      case 'fit': {
        if (!a) return { text: '—', status: 'none' };
        const b = a.fit.bendBehindEar, off = a.contacts.filter((c) => c.status === 'fail').length;
        const ok = b >= 0 && b <= 6 && !off;
        return { text: 'bend +' + U.num(b, 1) + ' mm' + (off ? ', ' + off + ' off-skin' : ''), status: ok ? 'ok' : 'tight' };
      }
    }
    return null;
  };
  app.reqStatus = function (r) { return { label: EEG.store.get('reqs', [this.v, r.id]) || 'Not started' }; };

  /* ---------------- prefs ---------------- */
  const savePrefs = U.debounce(() => {
    const s = app.state;
    U.prefs.set({ variant: s.variant, page: s.page, rightTab: s.rightTab, params: s.params, paramsVersion: EEG.paramsVersion || 1, pw: s.pw, pwMode: s.pwMode, display: app.display, emb: s.emb || null });
  }, 400);
  app.savePrefs = () => savePrefs();
  function loadPrefs() {
    const pr = U.prefs.get();
    const s = app.state;
    if (pr.variant && EEG.variants[pr.variant]) s.variant = pr.variant;
    if (pr.page && PAGES.indexOf(pr.page) >= 0) s.page = pr.page;
    if (pr.rightTab) s.rightTab = pr.rightTab;
    // saved parameters only carry over while the default geometry generation is unchanged
    const sameGen = (pr.paramsVersion || 1) === (EEG.paramsVersion || 1);
    for (const vk of EEG.variantOrder) if (sameGen && pr.params && pr.params[vk]) s.params[vk] = Object.assign(U.clone(EEG.variants[vk].params), pr.params[vk]);
    if (pr.pw) s.pw = Object.assign({ proto: {}, product: {} }, pr.pw);
    if (pr.pwMode) s.pwMode = pr.pwMode;
    if (pr.emb && (pr.paramsVersion || 1) === (EEG.paramsVersion || 1)) s.emb = pr.emb;
    if (pr.display) Object.assign(s.display, pr.display);
    else if (window.innerWidth < 700) s.display.labels = 'selected';
    const h = (location.hash || '').replace('#', '');
    if (PAGES.indexOf(h) >= 0) s.page = h;
  }

  /* ---------------- rendering ---------------- */
  app.renderHeader = function () {
    document.querySelectorAll('#variantSeg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === this.v)));
    document.querySelectorAll('#tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.page === this.state.page)));
    document.querySelectorAll('.page').forEach((p) => { p.hidden = p.dataset.page !== this.state.page; });
    const s = $('#syncState');
    const st = EEG.store;
    s.textContent = st.backend === 'shared' ? (st.readOnly ? 'Tracker read-only' : 'Tracker shared') : 'Tracker saved in this browser';
    s.title = st.backend === 'shared' ? 'Notes, statuses, checklists and decisions are stored with this artifact and shared with collaborators.' : 'Notes, statuses, checklists and decisions are stored in this browser.';
    s.dataset.mode = st.backend;
  };
  app.renderTree = function () { $('#treeList').innerHTML = EEG.ui.tree(this); };
  app.renderRight = function () {
    document.querySelectorAll('#rtabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === this.state.rightTab)));
    const el = $('#rbody');
    const tab = this.state.rightTab;
    const ae = document.activeElement;
    if (tab === 'inspect' && ae && ae.id === 'insNote' && el.contains(ae) && ae.dataset.id === this.state.selected) return;
    const scroll = el.scrollTop;
    el.innerHTML = tab === 'params' ? EEG.ui.params(this) : tab === 'checks' ? EEG.ui.checks(this) : tab === 'steps' ? EEG.ui.steps(this) : EEG.ui.inspector(this);
    el.scrollTop = scroll;
  };
  app.renderPage = function () {
    const pg = this.state.page;
    if (pg === 'viewer') return;
    const el = document.querySelector('.page[data-page="' + pg + '"]');
    const ae = document.activeElement;
    let refocus = null;
    if (ae && el.contains(ae) && ae.id) refocus = { id: ae.id, s: ae.selectionStart, e: ae.selectionEnd };
    const main = document.getElementById('pages');
    const scroll = main.scrollTop;
    el.innerHTML = pg === 'bom' ? EEG.ui.bom(this) : pg === 'system' ? EEG.ui.system(this) : pg === 'embedded' ? EEG.emb.render(this) : pg === 'montage' ? EEG.ui.montage(this) : pg === 'reqs' ? EEG.ui.reqs(this) : EEG.ui.roadmap(this);
    if (refocus) { const n = document.getElementById(refocus.id); if (n) { n.focus(); try { n.setSelectionRange(refocus.s, refocus.e); } catch (e) { /* not a text field */ } } }
    main.scrollTop = scroll;
  };
  app.renderToolbar = function () {
    const d = this.display;
    document.querySelectorAll('[data-toggle]').forEach((b) => {
      const k = b.dataset.toggle;
      const on = k === 'labels' ? d.labels !== 'off' : !!d[k];
      b.setAttribute('aria-pressed', String(on));
      if (k === 'labels') b.querySelector('span').textContent = d.labels === 'selected' ? 'Labels: selected' : 'Labels';
    });
    $('#colorMode').value = d.color;
    $('#explode').value = Math.round((this.viewer ? this.viewer.explode : this.state.explode) * 100);
    $('#explodeOut').textContent = $('#explode').value + ' %';
    $('#fold').value = this.viewer ? this.viewer.fold : 0;
    $('#foldOut').textContent = $('#fold').value + '°';
    $('#orthoBtn').setAttribute('aria-pressed', String(!!(this.viewer && this.viewer.camera.isOrthographicCamera)));
    const tool = this.viewer ? this.viewer.tool : null;
    $('#measureBtn').setAttribute('aria-pressed', String(tool === 'measure'));
    $('#sectionBtn').setAttribute('aria-pressed', String(!!(this.viewer && this.viewer.section.on)));
    this.renderLegend();
    this.renderToolPanel();
  };
  app.renderLegend = function () {
    const d = this.display, el = $('#vpLegend');
    let h = '';
    if (d.color === 'category') h = EEG.categories.filter((c) => this.parts().some((p) => p.cat === c.key && !p.bomOnly)).map((c) => '<span class="lg"><i style="background:var(--c' + c.slot + ')"></i>' + U.esc(c.label) + '</span>').join('');
    else if (d.color === 'status') h = EEG.statusList.map((s, i) => '<span class="lg"><i style="background:var(--st-' + i + ')"></i>' + s.label + '</span>').join('');
    if (d.ten20) h += ['signal', 'ref', 'bias', 'eda', 'aux'].map((r) => '<span class="lg"><i class="dotr role-' + r + '"></i>' + { signal: 'Signal', ref: 'REF', bias: 'BIAS', eda: 'EDA', aux: 'Aux' }[r] + '</span>').join('');
    if (d.issues) h += '<span class="lg"><i style="background:var(--critical)"></i>Issue</span>';
    el.innerHTML = h;
    el.hidden = !h;
  };
  app.renderToolPanel = function (force) {
    const v = this.viewer, el = $('#toolPanel');
    const imp = this.state.imp.open;
    $('#importBtn').setAttribute('aria-pressed', String(imp));
    if (!v || (!v.tool && !v.section.on && !imp)) { el.hidden = true; return; }
    const ae = document.activeElement;
    if (!force && ae && el.contains(ae) && ae.tagName === 'INPUT' && ae.type !== 'checkbox' && ae.type !== 'range') return;
    let h = imp ? EEG.ui.importPanel(this) : '';
    if (v.section.on) {
      const [lo, hi] = v.sectionRange();
      const s = v.section;
      h += (h ? '<hr class="tp-sep">' : '') + '<div class="tp-h"><b>Section</b><button class="btn btn-s" data-act="sectionOff">Close</button></div>' +
        '<div class="seg seg-s" role="group" aria-label="Section axis">' + ['x', 'y', 'z'].map((a) => '<button data-axis="' + a + '" aria-pressed="' + (s.axis === a) + '">' + a.toUpperCase() + '</button>').join('') + '</div>' +
        '<label class="tp-r"><input type="range" id="secPos" min="' + lo + '" max="' + hi + '" step="0.5" value="' + Math.max(lo, Math.min(hi, s.pos)) + '" aria-label="Section position"><output class="mono">' + U.num(s.pos, 1) + ' mm</output></label>' +
        '<label class="tgl"><input type="checkbox" id="secFlip"' + (s.flip ? ' checked' : '') + '><span>Flip side</span></label>';
    }
    if (v.tool === 'measure') {
      h += (h ? '<hr class="tp-sep">' : '') + '<div class="tp-h"><b>Measure</b><button class="btn btn-s" data-act="measureOff">Close</button></div>' +
        '<p class="hint">' + (v.mPending ? 'Click the second point.' : 'Click two points on the model.') + '</p>' +
        (v.measures.length ? '<ul class="mlist">' + v.measures.map((m, i) => {
          const d = m.b.clone().sub(m.a);
          return '<li><b class="mono">M' + (i + 1) + ' ' + d.length().toFixed(2) + ' mm</b><span class="mono muted">Δx ' + d.x.toFixed(1) + ' Δy ' + d.y.toFixed(1) + ' Δz ' + d.z.toFixed(1) + '</span><button class="lnk" data-mdel="' + i + '" aria-label="Delete M' + (i + 1) + '">✕</button></li>';
        }).join('') + '</ul><button class="btn btn-s" data-act="measureClear">Clear all</button>' : '');
    }
    el.innerHTML = h;
    el.hidden = false;
  };
  app.renderAll = function () {
    this.invalidate();
    this.renderHeader();
    this.renderTree();
    this.renderRight();
    this.renderToolbar();
    this.renderPage();
  };

  /* ---------------- actions ---------------- */
  app.goto = function (page) {
    if (PAGES.indexOf(page) < 0) return;
    this.state.page = page;
    try { history.replaceState(null, '', '#' + page); } catch (e) { /* sandboxed */ }
    this.renderHeader();
    this.renderPage();
    if (page === 'viewer' && this.viewer) { this.viewer.resize(); this.viewer._remeasure = true; }
    document.getElementById('pages').scrollTop = 0;
    savePrefs();
  };
  app.select = function (id, opts) {
    opts = opts || {};
    this.state.selected = id || null;
    if (this.viewer) { this.viewer.selected = id && this.viewer.parts[id] ? id : null; this.viewer.applyHighlight(); }
    if (opts.focus && this.viewer && this.viewer.parts[id]) this.viewer.focusPart(id);
    if (id) this.state.rightTab = 'inspect';
    this.renderTree();
    this.renderRight();
    this.followSelection(id);
    if (this.viewer) this.viewer.dirty = true;
  };
  /* An open import panel follows part selection unless it is on the head scan. */
  app.followSelection = function (id) {
    const st = this.state.imp;
    if (st.open && st.target !== '__scan' && id && this.viewer && this.viewer.parts[id] && st.target !== id) { st.target = id; this.renderToolPanel(true); }
  };
  app.openPart = function (id) {
    if (!this.part(id)) return;
    this.goto('viewer');
    requestAnimationFrame(() => this.select(id, { focus: true }));
  };
  app.setVariant = function (vk) {
    if (!EEG.variants[vk] || vk === this.v) return;
    this.state.variant = vk;
    this.state.selected = null;
    if (this.viewer) {
      this.viewer.hidden.clear();
      this.viewer.isolate = null;
      this.viewer.assembly.active = false;
      this.viewer.clearMeasures();
      this.rebuild(false);
    }
    this.renderAll();
    savePrefs();
  };
  app.rebuild = function (keepCamera) {
    if (!this.viewer) return;
    this.invalidate();
    this.placeBundled(this.v);
    const ctx = EEG.geo.build(this.v, this.p);
    this.viewer.load(ctx, Object.assign({}, this.vs, { parts: this.parts(), imports: EEG.imp.parts[this.v] }), keepCamera);
    if (this.state.imp.realign && EEG.imp.scan && EEG.imp.scan.landmarks) {
      this.state.imp.realign = false;
      this.realignScan();
      this.viewer.analysis = this.viewer.analyze();
      this.viewer._rebuildFx();
    }
    this.syncLandmarks();
    this.analysis = this.viewer.analysis;
    this.analyses[this.v] = this.analysis;
    if (this.viewer.assembly.active) this.viewer.setAssembly(true, this.viewer.assembly.step);
  };
  const rebuildSoon = U.debounce(() => { app.rebuild(true); app.renderRight(); app.renderTree(); app.renderToolbar(); savePrefs(); }, 140);
  app.setParam = function (k, val) {
    const def = EEG.paramDefs.find((d) => d.key === k);
    if (!def) return;
    if (def.type !== 'select') {
      val = parseFloat(val);
      if (isNaN(val)) return;
      val = Math.max(def.min, Math.min(def.max, val));
    }
    this.p[k] = val;
    this.invalidate();
    document.querySelectorAll('[data-param="' + k + '"]').forEach((i) => { if (i !== document.activeElement) i.value = val; });
    rebuildSoon();
  };
  app.setDisplay = function (patch) {
    if (this.viewer) this.viewer.setDisplay(patch); else Object.assign(this.state.display, patch);
    this.renderToolbar();
    if (this.state.rightTab === 'checks') this.renderRight();
    savePrefs();
  };
  app.setTool = function (tool) {
    const v = this.viewer;
    if (!v) return;
    if (tool !== 'landmark') this.state.imp.lm = null;
    v.setTool(tool);
    this.syncLandmarks();
    this.renderToolbar();
  };
  /* Re-run the checks without rebuilding geometry (scan or CAD alignment edits). */
  app.reanalyze = function () {
    const v = this.viewer;
    if (!v || !v.ctx) return;
    this.analysis = this.analyses[this.v] = v.analyze();
    v._rebuildFx();
    this.renderRight();
    if (this.state.page !== 'viewer') this.renderPage();
  };
  const reanalyzeSoon = U.debounce(() => app.reanalyze(), 220);

  /* ---------------- CAD and head-scan import (in memory) ---------------- */
  const IMP = () => EEG.imp;
  const SCAN = '__scan';
  const LM = ['Nasion', 'Ear top L', 'Ear top R'];
  app.impRec = function (t) { return t === SCAN ? IMP().scan : IMP().parts[this.v][t] || null; };
  app.impTarget = function () {
    const st = this.state.imp, v = this.viewer;
    const ok = (t) => t === SCAN || (v && v.parts[t]);
    if (!st.target || !ok(st.target)) st.target = this.state.selected && ok(this.state.selected) ? this.state.selected : SCAN;
    return st.target;
  };
  app.toggleImport = function (open, target) {
    const st = this.state.imp;
    st.open = open == null ? !st.open : !!open;
    if (target) st.target = target;
    if (!st.open) { st.pending = null; if (this.viewer && this.viewer.tool === 'landmark') this.viewer.setTool(null); st.lm = null; }
    else this.impTarget();
    this.syncLandmarks();
    this.renderToolbar();
    this.renderToolPanel(true);
  };
  app.chooseFile = function (target) {
    this._fileTarget = target || this.impTarget();
    const inp = $('#cadFile');
    inp.accept = this._fileTarget === SCAN ? '.stl,.obj,.ply,.glb' : '.stl,.glb,.gltf,.obj,.ply';
    inp.value = '';
    inp.click();
  };
  app.guessTarget = function (name) {
    const v = this.viewer;
    const m = String(name).toUpperCase().match(/\b(FR|OP|HG|FS|EC|EL|IC|PW)-\d{2}\b/);
    if (m && v && v.parts[m[0]]) return m[0];
    if (/head|scan|face|bust|skull/i.test(name) || /\.(obj|ply)$/i.test(name)) return SCAN;
    return null;
  };
  app.importFile = async function (file, target) {
    const st = this.state.imp, v = this.viewer;
    if (!v || !IMP().ready()) { U.toast('The 3D engine has not loaded yet'); return; }
    if (!target) { st.pending = file; this.toggleImport(true); U.toast('Choose what ' + file.name + ' is, then press Attach', 4000); return; }
    st.pending = null;
    st.busy = file.name;
    if (!st.open) st.open = true;
    st.target = target;
    this.renderToolbar();
    this.renderToolPanel(true);
    await new Promise((r) => setTimeout(r, 30));
    let parsed;
    try { parsed = await IMP().parse(file); }
    catch (err) { st.busy = ''; this.renderToolPanel(true); U.toast('Could not import ' + file.name + ': ' + ((err && err.message) || err), 6000); return; }
    st.busy = '';
    if (target === SCAN) this.attachScan(parsed); else this.attachPart(target, parsed);
  };
  app.attachPart = function (id, parsed) {
    const v = this.viewer, I = IMP();
    if (!v.parts[id]) { I.dispose(parsed); U.toast(id + ' has no geometry in this variant'); return; }
    const rec = I.record(parsed, { mode: 'replace', frame: 'assembly' });
    rec.key = I.key(id, this.v, rec);
    const saved = I.recall(rec.key);
    const env = v.envelopeBox(id);
    if (saved) Object.assign(rec, saved);
    else {
      const envC = env.getCenter(new THREE_V()), envD = env.getSize(new THREE_V()).length();
      rec.units = I.guessUnits(rec.bbox.getSize(new THREE_V()).length(), envD, rec.fmt);
      const ib = rec.bbox.clone().applyMatrix4(I.matrix(rec));
      if (ib.getCenter(new THREE_V()).distanceTo(envC) > Math.max(5, 0.5 * envD)) { rec.offset = I.centreOffset(rec, envC); rec.autoCentred = true; }
    }
    rec.matrix = I.matrix(rec);
    const old = I.parts[this.v][id];
    I.parts[this.v][id] = rec;
    this.rebuild(true);
    if (old && old.geoms !== rec.geoms) I.dispose(old);
    I.remember(rec.key, rec);
    this.state.imp.target = id;
    this.select(id);
    this.renderToolPanel(true);
    U.toast(rec.file + ' → ' + id + ' (' + rec.tris.toLocaleString('en-US') + ' triangles, ' + rec.units + ')' + (saved ? ', alignment restored' : rec.autoCentred ? ', centred on the envelope' : ''), 4500);
  };
  app.attachScan = function (parsed) {
    const v = this.viewer, I = IMP(), h = v.ctx.head;
    const rec = I.record(parsed, { visible: true, use: true, opacity: 0.6, landmarks: null });
    rec.key = I.key(SCAN, this.v, rec);
    const saved = I.recall(rec.key);
    if (saved) Object.assign(rec, saved);
    else {
      rec.units = I.guessUnits(rec.bbox.getSize(new THREE_V()).length(), Math.hypot(2 * h.rx, 2 * h.ry, 2 * h.rz), rec.fmt);
      rec.offset = I.centreOffset(rec, new THREE_V(h.cx, h.cy, h.cz));
    }
    rec.matrix = I.matrix(rec);
    const old = I.scan;
    I.scan = rec;
    v.setScan(rec);
    if (old && old.geoms !== rec.geoms) I.dispose(old);
    I.remember(rec.key, rec);
    this.state.imp.target = SCAN;
    this.reanalyze();
    this.syncLandmarks();
    this.renderToolPanel(true);
    v.setView('left', false, true);
    U.toast(rec.file + ' loaded as head scan (' + rec.tris.toLocaleString('en-US') + ' triangles, ' + rec.units + ')' + (saved ? ', alignment restored' : '. Align it by landmarks'), 4500);
  };
  app.removeImport = function (t) {
    const I = IMP(), rec = this.impRec(t);
    if (!rec) return;
    if (t === SCAN) { I.scan = null; this.viewer.setScan(null); this.setTool(null); this.reanalyze(); }
    else { delete I.parts[this.v][t]; this.rebuild(true); this.renderTree(); this.renderRight(); }
    I.dispose(rec);
    this.syncLandmarks();
    this.renderToolPanel(true);
    U.toast(rec.file + ' removed');
  };
  const rememberSoon = U.debounce((rec) => IMP().remember(rec.key, rec), 500);
  const refreshPartSoon = U.debounce((id) => { if (app.viewer && app.viewer.parts[id]) { app.viewer.refreshPart(id); app.reanalyze(); } }, 220);
  /* Apply an edited record to the scene: cheap pose updates, rebuild only when needed. */
  app.applyImport = function (t, rebuild) {
    const rec = this.impRec(t), v = this.viewer;
    if (!rec || !v) return;
    rec.matrix = IMP().matrix(rec);
    if (t === SCAN) { v.updateScan(); this.syncLandmarks(); reanalyzeSoon(); }
    else if (rebuild) { this.rebuild(true); this.renderRight(); }
    else { v.updateImportPose(t); refreshPartSoon(t); }
    rememberSoon(rec);
  };
  /* Bundled CAD (cad/product-frame.json): the frame drawn from the uploaded design, loaded once over http(s). Each part
     replaces its procedural geometry like a user import (the import panel can remove it); a part the user has
     imported themselves wins. Front parts sit on the procedural left pivot, temple parts are already in
     temple-group coordinates. */
  app.loadBundledCad = async function () {
    const I = IMP();
    if (this.cad !== undefined || !I.ready() || !/^https?:$/.test(location.protocol)) return;
    this.cad = null;
    let man;
    try { const r = await fetch('cad/product-frame.json'); if (!r.ok) return; man = await r.json(); } catch (e) { return; }
    const vk = man.variant || 'product', recs = {};
    const bytes = (b64) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; };
    for (const id of Object.keys(man.parts)) {
      const d = man.parts[id];
      try {
        const parsed = I.parseArrays('product-frame ' + id, new Float32Array(bytes(d.pos)), new Uint32Array(bytes(d.idx)));
        recs[id] = I.record(parsed, { mode: 'replace', frame: 'group', units: 'mm', bundled: d.frame });
      } catch (e) { console.warn('[cad] ' + id + ': ' + ((e && e.message) || e)); }
      delete d.pos; delete d.idx;
    }
    this.cad = man;
    for (const id of Object.keys(recs)) { if (I.parts[vk][id]) I.dispose(recs[id]); else I.parts[vk][id] = recs[id]; }
    const keepV = this.v;
    if (keepV !== vk) { this.state.variant = vk; this.rebuild(true); this.state.variant = keepV; }
    this.rebuild(true);
    this.renderAll();
  };
  app.placeBundled = function (vk) {
    const I = IMP(), parts = I.parts[vk];
    if (!this.cad || !parts) return;
    let piv = null;
    for (const rec of Object.values(parts)) {
      if (!rec.bundled) continue;
      if (rec.bundled === 'front') { piv = piv || EEG.geo.pivotFront(vk, this.state.params[vk]); rec.offset = [0, Math.round(piv.y * 100) / 100, Math.round(piv.z * 100) / 100]; }
      rec.matrix = I.matrix(rec);
    }
  };
  app.setImportField = function (f, i, val) {
    const t = this.state.imp.target, rec = this.impRec(t);
    if (!rec) return;
    rec.bundled = null;   // hand-aligned from here on
    const x = parseFloat(val);
    let rebuild = false, realign = false;
    if (f === 'offset' || f === 'rot') { if (isNaN(x)) return; rec[f][+i] = x; }
    else if (f === 'scale') { if (!(x > 0)) return; rec.scale = Math.min(100, x); realign = true; }
    else if (f === 'units') { if (!IMP().UNITS[val]) return; rec.units = val; realign = true; }
    else if (f === 'opacity') { if (isNaN(x)) return; rec.opacity = Math.max(0.1, Math.min(1, x)); }
    else if (f === 'visible' || f === 'use') rec[f] = !!val;
    else if (f === 'mode' || f === 'frame') { rec[f] = val; rebuild = true; }
    else return;
    if (t === SCAN && realign && rec.landmarks) { this.realignScan(); this.syncImportInputs(); }
    this.applyImport(t, rebuild);
    if (t === SCAN && (f === 'visible' || f === 'use')) this.reanalyze();
    if (f === 'mode' || f === 'frame' || f === 'units' || f === 'visible' || f === 'use') this.renderToolPanel(true);
  };
  /* Refresh offset / rotation fields in place (keeps focus in the field being typed in). */
  app.syncImportInputs = function () {
    const rec = this.impRec(this.state.imp.target);
    if (!rec) return;
    document.querySelectorAll('#toolPanel input[data-imp=offset], #toolPanel input[data-imp=rot]').forEach((el) => {
      if (el !== document.activeElement) el.value = rec[el.dataset.imp][+el.dataset.i];
    });
  };
  app.centreImport = function (t) {
    const rec = this.impRec(t), v = this.viewer;
    if (!rec || !v) return;
    if (t === SCAN) { const h = v.ctx.head; rec.offset = IMP().centreOffset(rec, new THREE_V(h.cx, h.cy, h.cz)); }
    else rec.offset = IMP().centreOffset(rec, v.envelopeBox(t).getCenter(new THREE_V()).applyMatrix4(v.alignFrame(t, rec.frame).invert()));
    this.applyImport(t);
    this.renderToolPanel(true);
  };
  app.resetImport = function (t) {
    const rec = this.impRec(t);
    if (!rec) return;
    rec.offset = [0, 0, 0]; rec.rot = [0, 0, 0]; rec.scale = 1;
    if (t === SCAN) { rec.landmarks = null; rec.lmInfo = null; this.centreImport(t); return; }
    this.applyImport(t);
    this.renderToolPanel(true);
  };
  /* Landmarks: nasion, left ear top, right ear top, picked on the scan. */
  app.startLandmarks = function () {
    const s = IMP().scan;
    if (!s || !this.viewer) return;
    s.visible = true;
    this.viewer.updateScan();
    this.state.imp.lm = { pts: [] };
    this.viewer.setTool('landmark');
    this.syncLandmarks();
    this.renderToolbar();
    this.renderToolPanel(true);
  };
  app.onLandmark = function (pt) {
    const lm = this.state.imp.lm, s = IMP().scan;
    if (!lm || !s) return;
    lm.pts.push(pt.applyMatrix4(new THREE_M().copy(s.matrix).invert()).toArray());
    if (lm.pts.length < 3) { this.syncLandmarks(); this.renderToolPanel(true); return; }
    const prev = s.landmarks;
    s.landmarks = lm.pts;
    this.state.imp.lm = null;
    this.viewer.setTool(null);
    const ok = this.realignScan();
    if (!ok) s.landmarks = prev;
    this.applyImport(SCAN);
    this.renderToolbar();
    this.renderToolPanel(true);
    const i = s.lmInfo;
    if (!ok) U.toast('Those landmarks are too close together or in a line; pick them again', 5000);
    else U.toast('Scan aligned: nasion on the nose bridge' + (i ? ', ear tops off target by ' + U.num(i.miss, 1) + ' mm' : ''), 4500);
  };
  app.realignScan = function () {
    const s = IMP().scan, v = this.viewer;
    if (!s || !s.landmarks || !v) return false;
    const r = IMP().landmarkAlign(s, s.landmarks, v.landmarkTargets(), this.p.earDist);
    if (!r.offset.concat(r.rot).every(isFinite) || !(r.info.earWidth > 1)) return false;
    s.offset = r.offset; s.rot = r.rot; s.lmInfo = r.info;
    s.matrix = IMP().matrix(s);
    v.updateScan();
    this.syncLandmarks();
    return true;
  };
  app.syncLandmarks = function () {
    const v = this.viewer, s = IMP().scan, st = this.state.imp;
    if (!v) return;
    let pts = [];
    if (s && st.open && st.target === SCAN) {
      const src = st.lm ? st.lm.pts : s.landmarks || [];
      pts = src.map((a, i) => ({ name: LM[i], p: new THREE_V().fromArray(a).applyMatrix4(s.matrix) }));
    }
    v.setLandmarks(pts);
  };
  let THREE_V = null, THREE_M = null;

  /* ---------------- exports ---------------- */
  function csvCell(v) { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  app.exportCSV = function () {
    const rows = [['Part no.', 'Name', 'Category', 'Sub-type', 'Qty', 'Unit mass (g)', 'Mass (g)', 'Unit cost (USD)', 'Ext. cost (USD)', 'Material', 'Process', 'Supplier / candidate', 'Status', 'BOM only', 'Notes']];
    for (const p of this.parts()) {
      rows.push([this.code(p.id), p.name, U.cat(p.cat).label, p.sub, p.qty, p.mass, +(p.mass * p.qty).toFixed(3), p.cost, +(p.cost * p.qty).toFixed(2), p.material, p.process, p.supplier,
        this.status(p.id), p.bomOnly ? 'yes' : '', EEG.store.get('notes', [this.v, p.id]) || '']);
    }
    U.download('eeg-glasses-' + this.vs.code + '-bom.csv', '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n'));
  };
  app.exportJSON = function () {
    const a = this.analysis;
    const data = {
      variant: this.v, name: this.vs.name, exported: new Date().toISOString(), params: this.p,
      parts: this.parts().map((p) => Object.assign({ code: this.code(p.id), statusNow: this.status(p.id), note: EEG.store.get('notes', [this.v, p.id]) || '' }, p)),
      checks: a ? { mass: a.mass, cog: a.cog, noseFrac: a.noseFrac, fit: a.fit, folded: a.folded, cavities: a.cavities.map((c) => ({ part: c.id, cavity: c.cavity.id, min: c.min, status: c.status })), clashes: a.clashes,
        contactSource: a.contactSource, contacts: a.contacts.map((c) => ({ id: c.id, ch: c.ch, role: c.role, site: c.site, gap: c.gap, status: c.status })) } : null,
      imports: (() => {
        const al = (r) => ({ file: r.file, bytes: r.size, triangles: r.tris, units: r.units, offset: r.offset, rot: r.rot, scale: r.scale });
        const s = EEG.imp.scan;
        return {
          parts: Object.keys(EEG.imp.parts[this.v]).map((id) => { const r = EEG.imp.parts[this.v][id]; return Object.assign({ part: id, mode: r.mode, frame: r.frame }, al(r)); }),
          headScan: s ? Object.assign(al(s), { landmarks: s.landmarks, usedForContacts: s.use !== false }) : null
        };
      })(),
      power: (({ loads, loadTotal, pBatt, life, packmAh }) => ({ loads, loadTotal, pBatt, life, packmAh }))(this.derived())
    };
    U.download('eeg-glasses-' + this.vs.code + '-parts.json', JSON.stringify(data, null, 2));
  };
  app.exportPNG = async function () {
    if (!this.viewer) return;
    const blob = await this.viewer.snapshot();
    U.download('eeg-glasses-' + this.vs.code + '-view.png', blob);
  };
  app.exportSTL = function () {
    if (!this.viewer) return;
    if (!window.fflate) { U.toast('Zip library did not load; STL export needs internet access to cdn.jsdelivr.net'); return; }
    const files = this.viewer.exportSTL(this.vs.code, U.slug);
    const zip = window.fflate.zipSync(files, { level: 6 });
    U.download('eeg-glasses-' + this.vs.code + '-stl.zip', new Blob([zip], { type: 'application/zip' }));
  };

  /* ---------------- events ---------------- */
  function isTyping(e) { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable); }
  function bind() {
    $('#variantSeg').addEventListener('click', (e) => { const b = e.target.closest('button[data-v]'); if (b) app.setVariant(b.dataset.v); });
    $('#tabs').addEventListener('click', (e) => { const b = e.target.closest('button[data-page]'); if (b) app.goto(b.dataset.page); });

    // tree
    $('#treeSearch').addEventListener('input', (e) => { app.state.treeQuery = e.target.value; app.renderTree(); });
    $('#treeList').addEventListener('click', (e) => {
      const s = e.target.closest('[data-sel]'), eye = e.target.closest('[data-eye]'), ce = e.target.closest('[data-cateye]');
      const v = app.viewer;
      if (eye && v) { const id = eye.dataset.eye; v.hidden.has(id) ? v.hidden.delete(id) : v.hidden.add(id); v.applyVisibility(); app.renderTree(); return; }
      if (ce && v) { const k = ce.dataset.cateye; v.hiddenCats.has(k) ? v.hiddenCats.delete(k) : v.hiddenCats.add(k); v.applyVisibility(); app.renderTree(); return; }
      if (s) app.select(s.dataset.sel === app.state.selected ? null : s.dataset.sel);
    });
    $('#treeList').addEventListener('dblclick', (e) => { const s = e.target.closest('[data-sel]'); if (s && app.viewer) app.viewer.focusPart(s.dataset.sel); });
    $('#showAll').addEventListener('click', () => { const v = app.viewer; if (!v) return; v.hidden.clear(); v.hiddenCats.clear(); v.isolate = null; v.applyVisibility(); app.renderTree(); app.renderRight(); });

    // viewport toolbar
    $('#vpTop').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || !app.viewer) return;
      const v = app.viewer;
      if (b.dataset.view) { v.setView(b.dataset.view); return; }
      if (b.id === 'orthoBtn') { v.setOrtho(!v.camera.isOrthographicCamera); app.renderToolbar(); return; }
      if (b.id === 'fitBtn') { v.setView(currentViewName()); return; }
      const k = b.dataset.toggle;
      if (k === 'labels') { const d = v.display.labels; app.setDisplay({ labels: d === 'all' ? 'selected' : d === 'selected' ? 'off' : 'all' }); return; }
      if (k) app.setDisplay({ [k]: !v.display[k] });
    });
    $('#colorMode').addEventListener('change', (e) => app.setDisplay({ color: e.target.value }));
    $('#explode').addEventListener('input', (e) => { if (!app.viewer) return; app.viewer.setExplode(e.target.value / 100); $('#explodeOut').textContent = e.target.value + ' %'; });
    $('#explodePlay').addEventListener('click', () => { if (!app.viewer) return; app.viewer.animateExplode(app.viewer.explode > 0.5 ? 0 : 1); });
    $('#fold').addEventListener('input', (e) => { if (!app.viewer) return; app.viewer.setFold(+e.target.value); $('#foldOut').textContent = e.target.value + '°'; });
    $('#vpBottom').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || !app.viewer) return;
      const v = app.viewer;
      if (b.id === 'measureBtn') app.setTool(v.tool === 'measure' ? null : 'measure');
      if (b.id === 'importBtn') app.toggleImport();
      if (b.id === 'sectionBtn') { const on = !v.section.on; const r = v.sectionRange(); v.setSection({ on, pos: on && (v.section.pos < r[0] || v.section.pos > r[1]) ? (r[0] + r[1]) / 2 : v.section.pos }); app.renderToolbar(); }
      if (b.id === 'pngBtn') app.exportPNG();
      if (b.id === 'stlBtn') app.exportSTL();
    });
    $('#toolPanel').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || !app.viewer) return;
      const v = app.viewer;
      if (b.dataset.axis) { const r0 = v.section.axis; v.setSection({ axis: b.dataset.axis }); if (r0 !== b.dataset.axis) { const r = v.sectionRange(); v.setSection({ pos: (r[0] + r[1]) / 2 }); } app.renderToolPanel(); }
      if (b.dataset.act === 'sectionOff') { v.setSection({ on: false }); app.renderToolbar(); }
      if (b.dataset.act === 'measureOff') app.setTool(null);
      if (b.dataset.act === 'measureClear') v.clearMeasures();
      if (b.dataset.mdel != null) v.removeMeasure(+b.dataset.mdel);
      const t = app.state.imp.target, act = b.dataset.act;
      if (act === 'impClose') app.toggleImport(false);
      if (act === 'impChoose') app.chooseFile(app.impTarget());
      if (act === 'impAttach' && app.state.imp.pending) app.importFile(app.state.imp.pending, app.impTarget());
      if (act === 'impRemove') app.removeImport(t);
      if (act === 'impCentre') app.centreImport(t);
      if (act === 'impReset') app.resetImport(t);
      if (act === 'impEdit') { app.state.imp.target = b.dataset.t; app.syncLandmarks(); app.renderToolPanel(true); }
      if (act === 'lmStart') app.startLandmarks();
      if (act === 'lmCancel') { app.setTool(null); app.renderToolPanel(true); }
      if (act === 'lmRealign') { app.realignScan(); app.applyImport(SCAN); app.renderToolPanel(true); }
      if (act === 'lmEar') { app.state.imp.realign = true; app.setParam('earDist', b.dataset.v); app.renderToolPanel(true); }
      if (b.dataset.impMode) app.setImportField('mode', 0, b.dataset.impMode);
    });
    $('#toolPanel').addEventListener('input', (e) => {
      if (!app.viewer) return;
      const t = e.target;
      if (t.id === 'secPos') { app.viewer.setSection({ pos: +t.value }); t.nextElementSibling.textContent = (+t.value).toFixed(1) + ' mm'; }
      if (t.id === 'secFlip') app.viewer.setSection({ flip: t.checked });
      if (t.dataset.imp && t.type !== 'checkbox' && t.tagName !== 'SELECT') app.setImportField(t.dataset.imp, t.dataset.i, t.value);
    });
    $('#toolPanel').addEventListener('change', (e) => {
      const t = e.target;
      if (t.id === 'impTarget') { app.state.imp.target = t.value; app.syncLandmarks(); app.renderToolPanel(true); return; }
      if (t.dataset.imp && (t.type === 'checkbox' || t.tagName === 'SELECT')) app.setImportField(t.dataset.imp, t.dataset.i, t.type === 'checkbox' ? t.checked : t.value);
    });
    $('#cadFile').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (f) app.importFile(f, app._fileTarget || app.impTarget());
    });
    // drag and drop a CAD file or head scan onto the 3D view
    const vp = $('#vp');
    const hasFiles = (e) => e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0;
    let dragDepth = 0;
    vp.addEventListener('dragenter', (e) => { if (!hasFiles(e)) return; e.preventDefault(); dragDepth++; vp.classList.add('is-drop'); });
    vp.addEventListener('dragover', (e) => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
    vp.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) vp.classList.remove('is-drop'); });
    vp.addEventListener('drop', (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth = 0;
      vp.classList.remove('is-drop');
      const f = e.dataTransfer.files && e.dataTransfer.files[0];
      if (!f) return;
      const st = app.state.imp, sel = app.state.selected;
      const target = st.open ? app.impTarget() : app.viewer && app.viewer.parts[sel] ? sel : app.guessTarget(f.name);
      app.importFile(f, target);
    });
    // a file dropped elsewhere must not navigate away from the workbench
    window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
    window.addEventListener('drop', (e) => { if (hasFiles(e)) e.preventDefault(); });

    // right panel
    $('#rtabs').addEventListener('click', (e) => { const b = e.target.closest('button[data-tab]'); if (!b) return; app.state.rightTab = b.dataset.tab; app.renderRight(); savePrefs(); });
    const rb = $('#rbody');
    rb.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const v = app.viewer;
      if (b.dataset.sel) { app.select(b.dataset.sel, { focus: true }); return; }
      if (b.dataset.goto === 'reqs') { app.state.riskFocus = b.dataset.risk || ''; app.state.riskCell = ''; app.goto('reqs'); const r = document.getElementById('risk-' + app.state.riskFocus); if (r) r.scrollIntoView({ block: 'center' }); return; }
      if (b.dataset.step != null && v) { v.setAssembly(true, +b.dataset.step); app.renderRight(); app.renderToolbar(); return; }
      const act = b.dataset.act, id = app.state.selected;
      if (!act) return;
      if (act === 'focus' && v) v.focusPart(id);
      if (act === 'isolate' && v) { v.isolate = v.isolate ? null : new Set([id]); v.applyVisibility(); if (v.isolate) v.focusPart(id); app.renderRight(); }
      if (act === 'hide' && v) { v.hidden.add(id); v.applyVisibility(); app.select(null); }
      if (act === 'cadLoad' && v) app.chooseFile(id);
      if (act === 'impOpen' && v) app.toggleImport(true, b.dataset.t || id);
      if (act === 'resetParams') { app.state.params[app.v] = U.clone(app.vs.params); app.invalidate(); app.rebuild(true); app.renderAll(); savePrefs(); }
      if (act === 'asmStart' && v) { v.setExplode(0); v.setFold(0); v.setAssembly(true, 0); app.renderRight(); app.renderToolbar(); }
      if (act === 'asmNext' && v) { v.setAssembly(true, v.assembly.step + 1); app.renderRight(); }
      if (act === 'asmPrev' && v) { v.setAssembly(true, v.assembly.step - 1); app.renderRight(); }
      if (act === 'asmExit' && v) { v.setAssembly(false, 0); app.renderRight(); app.renderToolbar(); }
    });
    rb.addEventListener('input', (e) => {
      const t = e.target;
      if (t.dataset.param) app.setParam(t.dataset.param, t.value);
      if (t.id === 'insNote') saveNote(t.dataset.id, t.value);
    });
    rb.addEventListener('change', (e) => {
      const t = e.target;
      if (t.id === 'insStatus') { EEG.store.set('status', { [app.v]: { [t.dataset.id]: t.value } }); if (app.viewer) app.viewer.applyColors(); }
      if (t.dataset.param && t.tagName === 'SELECT') app.setParam(t.dataset.param, t.value);
      if (t.dataset.disp) app.setDisplay({ [t.dataset.disp]: t.checked });
    });
    const saveNote = U.debounce((id, text) => {
      EEG.store.set('notes', { [app.v]: { [id]: text } });
      const s = document.getElementById('noteState');
      if (s) s.textContent = EEG.store.backend === 'shared' ? 'saved · shared' : 'saved in this browser';
    }, 600);

    // document pages
    const main = $('#pages');
    main.addEventListener('click', (e) => {
      const t = e.target;
      const open = t.closest('[data-open]');
      if (open) { app.openPart(open.dataset.open); return; }
      const node = t.closest('[data-node]');
      if (node) {
        const pool = app.state.page === 'embedded' && EEG.embedded ? EEG.embedded.variants[app.v].blocks.nodes : app.vs.system.nodes;
        const n = pool.find((x) => x.id === node.dataset.node);
        if (n && n.parts.length) app.openPart(n.parts[0]);
        return;
      }
      const b = t.closest('button');
      if (!b) return;
      if (b.dataset.sort) { const s = app.state.bomSort; s.dir = s.k === b.dataset.sort ? -s.dir : 1; s.k = b.dataset.sort; app.renderPage(); return; }
      if (b.dataset.act === 'csv') app.exportCSV();
      if (b.dataset.act === 'json') app.exportJSON();
      if (b.dataset.act === 'pwReset') { app.state.pw[app.v] = {}; app.renderPage(); savePrefs(); }
      if (b.dataset.act === 'montage3d') { app.goto('viewer'); app.setDisplay({ head: true, ten20: true }); if (app.viewer) app.viewer.setView('left'); }
      if (b.dataset.afe) { app.setParam('afe', b.dataset.afe); setTimeout(() => app.renderPage(), 200); }
      if (b.dataset.cell != null) { app.state.riskCell = b.dataset.cell === app.state.riskCell ? '' : b.dataset.cell; app.renderPage(); }
      if (b.dataset.phase) { const el = document.getElementById('phase-' + b.dataset.phase); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      if (b.dataset.setphase) EEG.store.set('gates', { current: b.dataset.setphase });
      if (b.dataset.variant3d) { app.setVariant(b.dataset.variant3d); app.goto('viewer'); }
      if (b.dataset.dec) EEG.store.set('decisions', { [b.dataset.dec]: b.dataset.opt === '' ? '' : +b.dataset.opt });
    });
    main.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const n = e.target.closest('[data-node],[data-open]');
      if (n && n.tagName !== 'BUTTON') { e.preventDefault(); n.click(); }
    });
    main.addEventListener('input', (e) => {
      const t = e.target;
      if (t.id === 'bomQ') { app.state.bomFilter.q = t.value; app.renderPage(); }
      if (t.dataset.pw) {
        const mode = app.powerMode();
        const v = parseFloat(t.value);
        if (isNaN(v)) return;
        const pw = app.state.pw[app.v] = app.state.pw[app.v] || {};
        const m = pw[mode] = pw[mode] || {};
        m[t.dataset.pw] = Object.assign(m[t.dataset.pw] || {}, { [t.dataset.f]: v });
        pwRender();
        savePrefs();
      }
    });
    const pwRender = U.debounce(() => app.renderPage(), 450);
    main.addEventListener('change', (e) => {
      const t = e.target;
      if (t.id === 'bomCat') { app.state.bomFilter.cat = t.value; app.renderPage(); }
      if (t.id === 'bomStatus') { app.state.bomFilter.status = t.value; app.renderPage(); }
      if (t.id === 'pwMode') { app.state.pwMode[app.v] = t.value; app.renderPage(); savePrefs(); }
      if (t.id === 'reqArea') { app.state.reqArea = t.value; app.renderPage(); }
      if (t.dataset.req) EEG.store.set('reqs', { [app.v]: { [t.dataset.req]: t.value } });
      if (t.dataset.gate) EEG.store.set('gates', { [t.dataset.gate]: t.checked });
    });

    // keyboard
    document.addEventListener('keydown', (e) => {
      if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey || app.state.page !== 'viewer' || !app.viewer) return;
      const v = app.viewer, k = e.key.toLowerCase();
      if (k === 'e') { v.animateExplode(v.explode > 0.5 ? 0 : 1); }
      else if (k === 'l') { const d = v.display.labels; app.setDisplay({ labels: d === 'all' ? 'selected' : d === 'selected' ? 'off' : 'all' }); }
      else if (k === 'x') app.setDisplay({ xray: !v.display.xray });
      else if (k === 'h') app.setDisplay({ head: !v.display.head });
      else if (k === 'm') app.setTool(v.tool === 'measure' ? null : 'measure');
      else if (k === 'i') app.toggleImport();
      else if (k === 'f') v.setView(currentViewName());
      else if (k === 'escape') { if (v.tool) { app.setTool(null); app.renderToolPanel(true); } else app.select(null); }
      else return;
      e.preventDefault();
    });

    if (EEG.emb) EEG.emb.bind(app);
    EEG.store.onChange((doc) => {
      if (doc === '*') { app.renderHeader(); app.renderRight(); app.renderPage(); return; }
      if (doc === 'status' && app.viewer) app.viewer.applyColors();
      if (doc === 'notes' && app.state.page === 'viewer') return;
      if (app.state.page !== 'viewer') app.renderPage();
      else if (doc === 'status') { app.renderRight(); }
    });
  }
  let lastView = 'iso';
  function currentViewName() { return lastView; }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-view]'); if (b) lastView = b.dataset.view; });

  /* ---------------- boot ---------------- */
  let booted = false;
  EEG.boot = function () {
    if (booted) return;
    booted = true;
    loadPrefs();
    EEG.store.load();
    bind();
    app.renderAll();
    EEG.store.connect().then(() => app.renderHeader());
    U.initDownloads();
    setTimeout(() => {
      if (!app.viewer) {
        const m = $('#vpMsg');
        m.innerHTML = '<b>The 3D engine did not load.</b> The viewer needs three.js from cdn.jsdelivr.net. Check the network connection and reload; the other pages work offline.';
        m.hidden = false;
      }
    }, 12000);
  };
  EEG.start = function (THREE, addons) {
    EEG.boot();
    try {
      EEG.geo.init(THREE, addons);
      EEG.initViewer(THREE, addons);
      EEG.imp.init(THREE, addons);
      THREE_V = THREE.Vector3; THREE_M = THREE.Matrix4;
      const v = (app.viewer = new EEG.Viewer($('#vp'), {
        onSelect: (id) => { app.state.selected = id; if (id) app.state.rightTab = 'inspect'; app.renderTree(); app.renderRight(); app.followSelection(id); },
        onLandmark: (pt) => app.onLandmark(pt),
        onMeasure: () => app.renderToolPanel(),
        onExplode: (e) => { $('#explode').value = Math.round(e * 100); $('#explodeOut').textContent = Math.round(e * 100) + ' %'; },
        partCode: (id) => app.code(id)
      }));
      v.statusOf = (id) => app.status(id);
      Object.assign(v.display, app.state.display);
      // analyse both variants once so the comparison table has numbers
      const current = app.v;
      for (const vk of EEG.variantOrder) {
        if (vk === current) continue;
        app.state.variant = vk;
        app.rebuild(true);
      }
      app.state.variant = current;
      app.rebuild(false);
      $('#vpMsg').hidden = true;
      app.renderAll();
      app.loadBundledCad();
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const onTheme = () => { v.refreshTheme(); };
      if (mq.addEventListener) mq.addEventListener('change', onTheme);
      new MutationObserver(onTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { v._remeasure = true; v.dirty = true; });
    } catch (err) {
      console.error(err);
      const m = $('#vpMsg');
      m.innerHTML = '<b>The 3D model failed to build.</b> ' + U.esc(err && err.message);
      m.hidden = false;
    }
  };
  if (document.readyState !== 'loading') EEG.boot(); else document.addEventListener('DOMContentLoaded', () => EEG.boot());
})(window.EEG = window.EEG || {});
