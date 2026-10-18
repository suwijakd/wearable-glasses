/* ==========================================================================
   UI renderers. Each returns an HTML string; app.js wires the events.
   ========================================================================== */
(function (EEG) {
  'use strict';
  const U = EEG.util, esc = U.esc, num = U.num;
  const UI = (EEG.ui = {});
  const EYE = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M1.5 10S5 4 10 4s8.5 6 8.5 6-3.5 6-8.5 6S1.5 10 1.5 10Z" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="10" cy="10" r="2.6" fill="currentColor"/></svg>';
  const sw = (cat) => '<span class="sw" style="background:var(--c' + U.cat(cat).slot + ')"></span>';
  const roleLabel = { signal: 'Signal', ref: 'Reference', bias: 'Bias (DRL)', eda: 'EDA', aux: 'Aux (wet)' };
  const statusLabel = (k) => (EEG.statusList.find((s) => s.key === k) || EEG.statusList[0]).label;
  const contactText = (c) => (c.gap == null ? 'No surface' : c.gap > 2 ? 'No contact' : c.gap > 0.4 ? 'Marginal' : c.gap < -3 ? 'High pressure' : 'Contact');
  UI.contactText = contactText;
  const gapSource = (a) => (a && a.contactSource === 'scan' ? 'head scan' : 'schematic head');
  const bytes = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' kB');
  const dims3 = (s) => num(s.x) + ' × ' + num(s.y) + ' × ' + num(s.z);

  /* ================= viewer: parts tree ================= */
  UI.tree = function (app) {
    const q = (app.state.treeQuery || '').toLowerCase().trim();
    const parts = app.parts();
    const v = app.viewer;
    const match = (p) => !q || (p.id + ' ' + p.name + ' ' + (p.sub || '') + ' ' + (p.material || '')).toLowerCase().indexOf(q) >= 0;
    let html = '';
    for (const c of EEG.categories) {
      const list = parts.filter((p) => p.cat === c.key && !p.bomOnly && match(p));
      if (!list.length) continue;
      const ch = v && v.hiddenCats.has(c.key);
      html += '<div class="tg"><div class="tg-h">' + sw(c.key) + '<span class="tg-t">' + esc(c.label) + '</span><span class="tg-n">' + list.length + '</span>' +
        '<button class="eye' + (ch ? ' off' : '') + '" data-cateye="' + c.key + '" title="Show or hide ' + esc(c.label.toLowerCase()) + '" aria-label="Show or hide ' + esc(c.label) + '">' + EYE + '</button></div>';
      for (const p of list) {
        const hid = v && v.hidden.has(p.id);
        const cad = EEG.imp && EEG.imp.parts[app.v][p.id];
        html += '<div class="tr' + (app.state.selected === p.id ? ' is-sel' : '') + (hid || ch ? ' is-hid' : '') + '">' +
          '<button class="tr-b" data-sel="' + p.id + '"><span class="mono">' + p.id + '</span><span class="tr-n">' + esc(p.name) + '</span>' + (p.qty > 1 ? '<span class="tr-q">×' + p.qty + '</span>' : '') +
          (cad ? '<span class="tr-cad" title="Imported CAD: ' + esc(cad.file) + ' (' + (cad.mode === 'overlay' ? 'overlay' : 'replaces envelope') + ')">CAD</span>' : '') + '</button>' +
          '<button class="eye' + (hid ? ' off' : '') + '" data-eye="' + p.id + '" aria-label="Show or hide ' + esc(p.name) + '">' + EYE + '</button></div>';
      }
      html += '</div>';
    }
    const bo = parts.filter((p) => p.bomOnly && match(p));
    if (bo.length) {
      html += '<div class="tg"><div class="tg-h"><span class="sw sw-none"></span><span class="tg-t">BOM only · no geometry</span><span class="tg-n">' + bo.length + '</span></div>';
      for (const p of bo) html += '<div class="tr' + (app.state.selected === p.id ? ' is-sel' : '') + '"><button class="tr-b" data-sel="' + p.id + '"><span class="mono">' + p.id + '</span><span class="tr-n">' + esc(p.name) + '</span>' + (p.qty > 1 ? '<span class="tr-q">×' + p.qty + '</span>' : '') + '</button></div>';
      html += '</div>';
    }
    return html || '<p class="empty">No parts match “' + esc(q) + '”.</p>';
  };

  /* ================= viewer: inspector ================= */
  UI.inspector = function (app) {
    const id = app.state.selected;
    const p = id && app.part(id);
    if (!p) return UI.overview(app);
    const a = app.analysis;
    const dims = app.viewer && !p.bomOnly ? app.viewer.partDims(id) : null;
    const st = app.status(id);
    const note = EEG.store.get('notes', [app.v, id]) || '';
    let h = '<div class="ins">';
    h += '<div class="ins-h">' + sw(p.cat) + '<div><div class="mono ins-code">' + esc(app.code(id)) + '</div><h2 class="ins-name">' + esc(p.name) + '</h2>' +
      '<div class="chips"><span class="chip">' + esc(U.cat(p.cat).label) + '</span>' + (p.sub ? '<span class="chip">' + esc(p.sub) + '</span>' : '') +
      '<span class="chip">' + ({ front: 'Front', templeL: 'Left temple', templeR: 'Right temple', rear: 'Rear strap', none: 'Loose / accessory' }[p.group] || p.group) + '</span></div></div></div>';
    h += '<label class="fld"><span>Design status</span><select id="insStatus" data-id="' + id + '">' +
      EEG.statusList.map((s) => '<option value="' + s.key + '"' + (s.key === st ? ' selected' : '') + '>' + s.label + '</option>').join('') + '</select></label>';
    h += '<dl class="kv">' +
      kv('Quantity', p.qty) +
      kv('Unit mass', num(p.mass, 2) + ' g') + kv('Mass × qty', num(p.mass * p.qty, 2) + ' g') +
      kv('Unit cost', U.money(p.cost)) +
      (dims ? kv('Envelope X × Y × Z', num(dims.x) + ' × ' + num(dims.y) + ' × ' + num(dims.z) + ' mm') : '') +
      kv('Material', esc(p.material)) + kv('Process', esc(p.process)) + kv('Supplier / candidate', esc(p.supplier)) + '</dl>';
    if (!p.bomOnly && app.viewer && app.viewer.parts[id]) {
      const rec = EEG.imp.parts[app.v][id];
      h += '<h3 class="sub-h">Geometry</h3><dl class="kv">' +
        kv('Source', rec ? 'Imported CAD · <span class="mono">' + esc(rec.file) + '</span>' : 'Procedural envelope') +
        (rec ? kv('Mode', rec.mode === 'overlay' ? 'Overlay for comparison (checks use the envelope)' : 'Replaces the envelope (checks use the CAD)') + kv('Mesh', rec.tris.toLocaleString('en-US') + ' triangles' + (rec.closed ? ' · closed, ' + num((rec.vol * Math.pow(EEG.imp.k(rec), 3)) / 1000, 2) + ' cm³' : ' · open surface')) : '') +
        '</dl><div class="btns">' + (rec ? '<button class="btn" data-act="impOpen">Edit alignment</button>' : '') +
        '<button class="btn" data-act="cadLoad">' + (rec ? 'Replace file…' : 'Load STL / GLB…') + '</button></div>';
    }
    if (p.electrode) {
      const c = a && a.contacts.find((x) => x.id === id);
      h += '<h3 class="sub-h">Electrode</h3><dl class="kv">' + kv('Channel', '<b>' + esc(p.electrode.ch) + '</b> · ' + esc(roleLabel[p.electrode.role] || p.electrode.role)) +
        kv('Site', esc(p.electrode.site)) + kv('≈ 10–20 position', esc(p.electrode.ten20)) +
        (c ? kv('Skin gap (' + gapSource(a) + ')', (c.gap == null ? '—' : num(c.gap, 1) + ' mm') + ' ' + U.pill(c.status, contactText(c))) : '') + '</dl>';
    }
    if (a) {
      const cav = a.cavities.filter((c) => c.id === id);
      if (cav.length) {
        h += '<h3 class="sub-h">Packaging</h3>';
        for (const c of cav) h += '<dl class="kv">' + kv('Cavity', esc(c.cavity.name)) + kv('Clearance X / Y / Z', num(c.axes.x, 2) + ' / ' + num(c.axes.y, 2) + ' / ' + num(c.axes.z, 2) + ' mm') +
          kv('Result', U.pill(c.status, c.status === 'ok' ? 'Fits' : c.status === 'tight' ? 'Tight (< 0.3 mm)' : 'Interference')) + '</dl>';
      }
      const cl = a.clashes.filter((c) => c.a === id || c.b === id);
      if (cl.length) h += '<p class="warn">' + U.pill('fail', 'Clash') + ' overlaps ' + cl.map((c) => '<button class="lnk mono" data-sel="' + (c.a === id ? c.b : c.a) + '">' + (c.a === id ? c.b : c.a) + '</button> by ' + num(c.depth, 2) + ' mm').join(', ') + '</p>';
    }
    const specs = Object.entries(p.specsFilled || {});
    if (specs.length) h += '<h3 class="sub-h">Key specs</h3><dl class="kv">' + specs.map(([k, v]) => kv(esc(k), esc(v))).join('') + '</dl>';
    if (p.desc) h += '<h3 class="sub-h">Function</h3><p class="desc">' + esc(p.desc) + '</p>';
    const risks = EEG.risks.filter((r) => (r.parts || []).indexOf(id) >= 0);
    if (risks.length) h += '<h3 class="sub-h">Linked risks</h3><ul class="links">' + risks.map((r) => '<li><button class="lnk" data-goto="reqs" data-risk="' + r.id + '"><span class="mono">' + r.id + '</span> ' + esc(r.title) + '</button> ' + riskPill(r) + '</li>').join('') + '</ul>';
    h += '<label class="fld"><span>Engineering notes <em class="muted" id="noteState">' + (EEG.store.backend === 'shared' ? 'shared with collaborators' : 'saved in this browser') + '</em></span>' +
      '<textarea id="insNote" data-id="' + id + '" rows="4" placeholder="Supplier quotes, test results, open questions…">' + esc(note) + '</textarea></label>';
    if (!p.bomOnly) h += '<div class="btns"><button class="btn" data-act="focus">Focus</button><button class="btn" data-act="isolate">' + (app.viewer && app.viewer.isolate ? 'Show all' : 'Isolate') + '</button><button class="btn" data-act="hide">Hide</button></div>';
    h += '</div>';
    return h;
  };
  function kv(k, v) { return '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>'; }
  function riskPill(r) { const s = r.s * r.l; return U.pill(s >= 15 ? 'fail' : s >= 8 ? 'tight' : 'ok', 'S' + r.s + '×L' + r.l + ' = ' + s); }
  UI.riskPill = riskPill;

  UI.overview = function (app) {
    const vs = app.vs, d = app.derived(), a = app.analysis;
    const t = vs.targets;
    const massOk = a ? (a.mass <= t.mass ? 'ok' : 'fail') : 'none';
    const lifeOk = d.life >= t.battLife ? 'ok' : d.life >= t.battLife * 0.8 ? 'tight' : 'fail';
    const issues = a ? a.cavities.filter((c) => c.status !== 'ok').length + a.clashes.length : 0;
    const noContact = a ? a.contacts.filter((c) => c.status !== 'ok').length : 0;
    let h = '<div class="ins"><div class="eyebrow">' + esc(vs.short) + ' · ' + esc(vs.code) + '</div><h2 class="ins-name">' + esc(vs.name) + '</h2><p class="desc">' + esc(vs.summary) + '</p>';
    h += '<div class="tiles">' +
      tile('Mass', a ? num(a.mass, 1) + ' g' : '—', 'target ≤ ' + t.mass + ' g', massOk) +
      tile('Battery life', num(d.life, 1) + ' h', 'target ≥ ' + t.battLife + ' h', lifeOk) +
      tile('Nose load', a ? num(a.mass * a.noseFrac, 1) + ' g' : '—', 'target ≤ ' + t.noseLoad + ' g', a ? (a.mass * a.noseFrac <= t.noseLoad ? 'ok' : 'tight') : 'none') +
      tile('EEG channels', d.channels, d.electrodes + ' electrodes', 'info') +
      tile('BOM cost', U.money(d.cost), d.lines + ' lines', 'info') +
      tile('Packaging', issues ? issues + ' issue' + (issues > 1 ? 's' : '') : 'Clear', noContact ? noContact + ' electrode' + (noContact > 1 ? 's' : '') + ' off-skin' : 'all electrodes touch', issues ? 'fail' : noContact ? 'tight' : 'ok') +
      '</div>';
    h += '<p class="hint">Click a part in the model or the list to inspect it. Double-click to zoom to it.</p>' +
      '<dl class="keys"><div><dt>E</dt><dd>explode / collapse</dd></div><div><dt>L</dt><dd>labels</dd></div><div><dt>X</dt><dd>x-ray housings</dd></div><div><dt>H</dt><dd>head</dd></div><div><dt>M</dt><dd>measure</dd></div><div><dt>I</dt><dd>import CAD / scan</dd></div><div><dt>F</dt><dd>fit view</dd></div><div><dt>Esc</dt><dd>clear selection / tool</dd></div></dl></div>';
    return h;
  };
  function tile(label, value, sub, status) {
    return '<div class="tile"><div class="tile-l">' + esc(label) + '</div><div class="tile-v">' + value + '</div><div class="tile-s">' + (status && status !== 'info' && status !== 'none' ? U.pill(status, sub) : esc(sub)) + '</div></div>';
  }
  UI.tile = tile;

  /* ================= viewer: parameters ================= */
  UI.params = function (app) {
    const v = app.v, p = app.p;
    const defs = EEG.paramDefs.filter((d) => !d.only || d.only === v);
    const groups = [];
    defs.forEach((d) => { if (groups.indexOf(d.g) < 0) groups.push(d.g); });
    let h = '<div class="ins"><p class="hint">Changes rebuild the model and every check. Saved in this browser per variant.</p>';
    for (const g of groups) {
      h += '<h3 class="sub-h">' + esc(g) + '</h3>';
      for (const d of defs.filter((x) => x.g === g)) {
        const id = 'prm-' + d.key;
        if (d.type === 'select') {
          const opts = app.vs[d.options];
          h += '<label class="fld" for="' + id + '"><span>' + esc(d.label) + '</span><select id="' + id + '" data-param="' + d.key + '">' +
            Object.keys(opts).map((k) => '<option value="' + k + '"' + (p[d.key] === k ? ' selected' : '') + '>' + esc(opts[k].label) + '</option>').join('') + '</select></label>';
          continue;
        }
        const def = app.vs.params[d.key];
        h += '<div class="prm' + (p[d.key] !== def ? ' changed' : '') + '"><label for="' + id + '">' + esc(d.label) + '</label>' +
          '<input type="range" id="' + id + '" data-param="' + d.key + '" min="' + d.min + '" max="' + d.max + '" step="' + d.step + '" value="' + p[d.key] + '">' +
          '<input type="number" class="num" data-param="' + d.key + '" min="' + d.min + '" max="' + d.max + '" step="' + d.step + '" value="' + p[d.key] + '" aria-label="' + esc(d.label) + ' value"><span class="unit">' + esc(d.unit || '') + '</span></div>';
      }
    }
    const d = app.derived();
    h += '<p class="hint">Frame marking <b class="mono">' + p.A + ' □ ' + p.DBL + ' – ' + p.templeLen + '</b>. Cell ≈ ' + Math.round(d.cellmAh) + ' mAh each (' + num(d.cellWh, 2) + ' Wh).</p>';
    h += '<div class="btns"><button class="btn" data-act="resetParams">Reset ' + esc(app.vs.short.toLowerCase()) + ' defaults</button></div></div>';
    return h;
  };

  /* ================= viewer: checks ================= */
  UI.checks = function (app) {
    const a = app.analysis;
    if (!a) return '<div class="ins"><p class="hint">Checks run once the 3D model has loaded.</p></div>';
    const t = app.vs.targets, d = app.display;
    const f = a.fit;
    let h = '<div class="ins">';
    h += '<h3 class="sub-h">Mass and balance</h3><dl class="kv">' +
      kv('Total mass', num(a.mass, 1) + ' g ' + U.pill(a.mass <= t.mass ? 'ok' : 'fail', '≤ ' + t.mass + ' g')) +
      kv('Left / right', num(a.massL, 1) + ' / ' + num(a.massR, 1) + ' g') +
      kv('Centre of mass', 'x ' + num(a.cog.x) + ' · y ' + num(a.cog.y) + ' · z ' + num(a.cog.z) + ' mm') +
      kv('Nose load', num(a.mass * a.noseFrac, 1) + ' g (' + Math.round(a.noseFrac * 100) + ' % of mass) ' + U.pill(a.mass * a.noseFrac <= t.noseLoad ? 'ok' : 'tight', '≤ ' + t.noseLoad + ' g')) + '</dl>' +
      '<p class="hint">Two-support model: nose pads and ear bends. ' + (app.v === 'proto' ? 'Ignores strap tension, which unloads the nose further.' : 'Mass behind the ear line (cells, tips) shifts load from the nose to the ears.') + '</p>' +
      toggle('cog', 'Show centre of mass', d.cog);
    h += '<h3 class="sub-h">Fit on schematic head</h3><dl class="kv">' +
      kv('Temple splay', num(f.splayDeg, 1) + '° per side') +
      kv('Bend behind ear top', num(f.bendBehindEar, 1) + ' mm ' + U.pill(f.bendBehindEar >= 0 && f.bendBehindEar <= 6 ? 'ok' : 'tight', '0–6 mm')) +
      kv('Frame width / head breadth', num(f.frameWidth, 1) + ' / ' + app.p.headBreadth + ' mm (' + num(f.widthRatio, 2) + ') ' + U.pill(f.widthRatio >= 0.86 && f.widthRatio <= 0.96 ? 'ok' : 'tight', '0.86–0.96')) +
      kv('Frame PD vs wearer PD', num(f.framePD, 1) + ' vs ' + app.p.PD + ' mm · decentre ' + num(f.decentration, 1) + ' mm/eye ' + U.pill(Math.abs(f.decentration) <= 4 ? 'ok' : 'tight', '≤ 4 mm')) + '</dl>';
    const scan = a.contactSource === 'scan' ? EEG.imp.scan : null;
    h += '<h3 class="sub-h">Electrode contact · ' + gapSource(a) + '</h3>' +
      '<table class="mini"><thead><tr><th>Ch</th><th>Site</th><th class="r">Gap</th><th>Contact</th></tr></thead><tbody>' +
      a.contacts.map((c) => '<tr><td><button class="lnk mono" data-sel="' + c.id + '">' + esc(c.ch) + '</button></td><td>' + esc(c.site) + '</td><td class="r mono">' + num(c.gap, 1) + '</td><td>' + U.pill(c.status, contactText(c)) + '</td></tr>').join('') + '</tbody></table>' +
      (scan
        ? '<p class="hint">Measured on <b>' + esc(scan.file) + '</b>: ray from each electrode tip along its contact normal, ±' + EEG.imp.RAY + ' mm. Negative means the tip sits under the skin surface (preload); “No surface” means the ray found no skin, so check the alignment.' + (scan.landmarks ? '' : ' The scan is not landmark-aligned yet.') + '</p>'
        : '<p class="hint">Gap from each electrode tip to a schematic ellipsoid head; negative means preload into the skin. Load a head scan (Import) to measure on a real head.</p>') +
      toggle('head', 'Show schematic head', d.head) + toggle('ten20', 'Show 10–20 positions and channels' + (scan ? ' (and gap rays)' : ''), d.ten20) +
      '<div class="btns"><button class="btn btn-s" data-act="impOpen" data-t="__scan">' + (EEG.imp.scan ? 'Head scan settings' : 'Load head scan…') + '</button></div>';
    const imps = EEG.imp.parts[app.v], ids = Object.keys(imps).filter((id) => app.viewer && app.viewer.parts[id]);
    if (ids.length) {
      h += '<h3 class="sub-h">Imported CAD</h3><table class="mini"><thead><tr><th>Part</th><th>Mode</th><th class="r">CAD X × Y × Z</th><th class="r">Envelope</th></tr></thead><tbody>' +
        ids.map((id) => {
          const r = imps[id], dm = app.viewer.importDims(id);
          return '<tr><td><button class="lnk mono" data-act="impOpen" data-t="' + id + '">' + id + '</button></td><td>' + (r.mode === 'overlay' ? 'Overlay' : 'Replace') + '</td><td class="r mono">' + (dm ? dims3(dm.cad) : '—') + '</td><td class="r mono">' + (dm && dm.env ? dims3(dm.env) : '—') + '</td></tr>';
        }).join('') + '</tbody></table><p class="hint">Sizes in mm, in each part\'s own frame. Replaced parts feed the mass centre, envelope, packaging and clash checks; overlays are for comparison only.</p>';
    }
    const issues = a.cavities.filter((c) => c.status !== 'ok');
    h += '<h3 class="sub-h">Packaging</h3>' +
      '<table class="mini"><thead><tr><th>Part</th><th>Cavity</th><th class="r">Min gap</th><th>Result</th></tr></thead><tbody>' +
      a.cavities.slice().sort((x, y) => x.min - y.min).map((c) => '<tr><td><button class="lnk mono" data-sel="' + c.id + '">' + c.id + '</button></td><td>' + esc(c.cavity.name) + '</td><td class="r mono">' + num(c.min, 2) + '</td><td>' + U.pill(c.status, c.status === 'ok' ? 'Fits' : c.status === 'tight' ? 'Tight' : 'Interference') + '</td></tr>').join('') +
      '</tbody></table>' +
      (a.clashes.length ? '<p class="warn">' + a.clashes.map((c) => U.pill('fail', 'Clash') + ' <button class="lnk mono" data-sel="' + c.a + '">' + c.a + '</button> × <button class="lnk mono" data-sel="' + c.b + '">' + c.b + '</button> ' + num(c.depth, 2) + ' mm').join('<br>') + '</p>' : '<p class="hint">' + U.pill('ok', 'No clashes') + ' between internal parts (bounding-box test).</p>') +
      (issues.length ? '' : '<p class="hint">Every internal part clears its cavity by at least 0.3 mm.</p>') +
      toggle('cavities', 'Show cavities', d.cavities) + toggle('issues', 'Colour parts with issues', d.issues);
    h += '<h3 class="sub-h">Envelope</h3><dl class="kv">' +
      kv('Worn (X × Y × Z)', num(a.assembled.x, 0) + ' × ' + num(a.assembled.y, 0) + ' × ' + num(a.assembled.z, 0) + ' mm') +
      kv('Folded, for case design', num(a.folded.x, 0) + ' × ' + num(a.folded.y, 0) + ' × ' + num(a.folded.z, 0) + ' mm') + '</dl>';
    h += '</div>';
    return h;
  };
  function toggle(key, label, on) {
    return '<label class="tgl"><input type="checkbox" data-disp="' + key + '"' + (on ? ' checked' : '') + '><span>' + esc(label) + '</span></label>';
  }

  /* ================= viewer: CAD / head-scan import panel ================= */
  UI.importPanel = function (app) {
    const I = EEG.imp, st = app.state.imp, v = app.viewer;
    const SC = I.SCAN, tgt = app.impTarget(), isScan = tgt === SC;
    const imps = I.parts[app.v];
    const parts = app.parts().filter((p) => !p.bomOnly && v && v.parts[p.id]);
    let h = '<div class="tp-h"><b>Import geometry</b><button class="btn btn-s" data-act="impClose">Close</button></div>';
    h += '<label class="fld"><span>Attach to</span><select id="impTarget"><option value="' + SC + '"' + (isScan ? ' selected' : '') + '>Head scan' + (I.scan ? ' ✓' : '') + '</option>' +
      '<optgroup label="Parts · ' + esc(app.vs.short) + '">' + parts.map((p) => '<option value="' + p.id + '"' + (tgt === p.id ? ' selected' : '') + '>' + p.id + ' · ' + esc(p.name) + (imps[p.id] ? ' ✓' : '') + '</option>').join('') + '</optgroup></select></label>';
    h += '<button type="button" class="drop" data-act="impChoose">' + (st.busy ? 'Reading ' + esc(st.busy) + '…' : (isScan ? 'Drop a head scan (STL, OBJ, PLY)' : 'Drop an STL or GLB') + ' here or <u>choose a file</u>') + '</button>';
    if (st.pending) h += '<div class="imp-pend"><span><b>' + esc(st.pending.name) + '</b> · ' + bytes(st.pending.size) + '</span><button class="btn btn-s btn-p" data-act="impAttach">Attach to ' + (isScan ? 'head scan' : tgt) + '</button></div>';
    const rec = isScan ? I.scan : imps[tgt];
    if (!rec) {
      h += '<p class="hint">' + (isScan
        ? 'A head scan replaces the schematic head for electrode skin gaps. Units are guessed from its size; align it with three landmark clicks.'
        : 'The file replaces this part\'s procedural envelope (or overlays it) and joins explode, labels, colours, x-ray, section, measure and the checks. Coordinates as in the STL export: mm, +X wearer\'s left, +Y up, +Z forward, origin at the frame-front centre.') + '</p>';
    } else {
      const sz = I.sizeMM(rec);
      h += '<div class="imp-file"><span class="mono">' + esc(rec.file) + '</span><span class="muted">' + rec.tris.toLocaleString('en-US') + ' tris · ' + bytes(rec.size) + ' · ' + dims3(sz) + ' mm</span><button class="lnk" data-act="impRemove">Remove</button></div>';
      if (!isScan) {
        h += '<div class="seg seg-s" role="group" aria-label="Import mode"><button data-imp-mode="replace" aria-pressed="' + (rec.mode !== 'overlay') + '">Replace envelope</button><button data-imp-mode="overlay" aria-pressed="' + (rec.mode === 'overlay') + '">Overlay</button></div>' +
          '<label class="fld"><span>File coordinates</span><select data-imp="frame"><option value="assembly"' + (rec.frame !== 'group' ? ' selected' : '') + '>Assembly (as the STL export)</option><option value="group"' + (rec.frame === 'group' ? ' selected' : '') + '>Part group (' + (v.parts[tgt].group === 'front' ? 'frame front, untilted' : /^temple/.test(v.parts[tgt].group) ? 'hinge pivot' : 'world') + ')</option></select></label>';
      }
      h += '<div class="xyz"><span>Units</span><select data-imp="units" aria-label="File units">' + Object.keys(I.UNITS).map((u) => '<option' + (u === rec.units ? ' selected' : '') + '>' + u + '</option>').join('') + '</select>' +
        '<span class="xyz-l">Scale</span><input type="number" data-imp="scale" step="0.01" min="0.01" value="' + rec.scale + '" aria-label="Scale factor"></div>';
      const row = (label, f, vals, step, unit) => '<div class="xyz xyz-3"><span>' + label + ' <em>' + unit + ' · X / Y / Z</em></span>' + ['X', 'Y', 'Z'].map((a, i) => '<input type="number" data-imp="' + f + '" data-i="' + i + '" step="' + step + '" value="' + vals[i] + '" aria-label="' + label + ' ' + a + '" title="' + a + '">').join('') + '</div>';
      h += row('Offset', 'offset', rec.offset, 0.1, 'mm') + row('Rotate', 'rot', rec.rot, 0.5, '°');
      h += '<div class="btns"><button class="btn btn-s" data-act="impCentre">' + (isScan ? 'Centre on schematic head' : 'Centre on envelope') + '</button><button class="btn btn-s" data-act="impReset">Reset</button></div>';
      if (!isScan) {
        const dm = v.importDims(tgt);
        if (dm) h += '<p class="hint mono">CAD ' + dims3(dm.cad) + (dm.env ? '<br>Env ' + dims3(dm.env) : '') + ' mm</p>';
      } else {
        h += '<label class="tgl"><input type="checkbox" data-imp="visible"' + (rec.visible !== false ? ' checked' : '') + '><span>Show scan</span></label>' +
          '<label class="tgl"><input type="checkbox" data-imp="use"' + (rec.use !== false ? ' checked' : '') + '><span>Use for electrode skin gaps</span></label>' +
          '<label class="tp-r"><input type="range" data-imp="opacity" min="0.1" max="1" step="0.05" value="' + (rec.opacity == null ? 0.6 : rec.opacity) + '" aria-label="Scan opacity"><output class="mono">opacity</output></label>';
        const lm = st.lm;
        const names = ['the nasion (deepest point of the nose bridge)', 'the top of the wearer\'s LEFT ear (where the temple rests)', 'the top of the wearer\'s RIGHT ear'];
        h += '<div class="lm"><b>Landmark alignment</b>';
        if (lm) h += '<p class="hint">Click ' + names[lm.pts.length] + ' on the scan. ' + lm.pts.length + ' / 3</p><div class="btns"><button class="btn btn-s" data-act="lmCancel">Cancel</button></div>';
        else {
          h += '<p class="hint">' + (rec.landmarks ? 'Aligned: nasion on the frame\'s nose bridge, ear tops toward the temple bends.' : 'Click nasion, left ear top and right ear top on the scan to place it under the frame.') + '</p>' +
            '<div class="btns"><button class="btn btn-s btn-p" data-act="lmStart">' + (rec.landmarks ? 'Pick again' : 'Align by landmarks') + '</button>' + (rec.landmarks ? '<button class="btn btn-s" data-act="lmRealign">Re-align</button>' : '') + '</div>';
          const inf = rec.lmInfo;
          if (inf) {
            const ed = Math.round(inf.earDist * 2) / 2;
            h += '<dl class="kv kv-s"><div><dt>Ear tops off target</dt><dd class="mono">' + num(inf.miss, 1) + ' mm</dd></div><div><dt>Ear-top width</dt><dd class="mono">' + num(inf.earWidth, 1) + ' (model ' + num(inf.earWidthModel, 1) + ') mm</dd></div>' +
              '<div><dt>Frame-to-ear</dt><dd class="mono">scan ' + num(inf.earDist, 1) + ' · param ' + app.p.earDist + ' mm</dd></div></dl>' +
              (Math.abs(ed - app.p.earDist) >= 0.5 && ed >= 85 && ed <= 115 ? '<button class="btn btn-s" data-act="lmEar" data-v="' + ed + '">Set frame-to-ear to ' + ed + ' mm</button>' : '');
          }
        }
        h += '</div>';
      }
    }
    const others = Object.keys(imps).filter((id) => id !== tgt && v.parts[id]);
    if (others.length || (I.scan && !isScan)) h += '<div class="chips">' + (I.scan && !isScan ? '<button class="chip chip-b" data-act="impEdit" data-t="' + SC + '">Head scan</button>' : '') + others.map((id) => '<button class="chip chip-b mono" data-act="impEdit" data-t="' + id + '">' + id + '</button>').join('') + '</div>';
    h += '<p class="hint">Imports stay in this tab\'s memory only: not saved, not shared. Alignment numbers are remembered per file in this browser.</p>';
    return h;
  };

  /* ================= viewer: assembly steps ================= */
  UI.steps = function (app) {
    const steps = app.vs.steps || [];
    const asm = app.viewer && app.viewer.assembly;
    const active = asm && asm.active, cur = asm ? asm.step : 0;
    let h = '<div class="ins"><p class="hint">Assembly sequence with work instructions. In assembly mode each step flies its parts in; later steps stay hidden.</p><div class="btns">' +
      (active ? '<button class="btn" data-act="asmPrev"' + (cur === 0 ? ' disabled' : '') + '>Previous</button><button class="btn btn-p" data-act="asmNext"' + (cur >= steps.length - 1 ? ' disabled' : '') + '>Next step</button><button class="btn" data-act="asmExit">Exit</button>'
        : '<button class="btn btn-p" data-act="asmStart">Start assembly mode</button>') + '</div><ol class="steps">';
    steps.forEach((s, i) => {
      h += '<li class="' + (active && i === cur ? 'is-cur' : active && i < cur ? 'is-done' : '') + '"><button class="step-h" data-step="' + i + '"><span class="step-n">' + (i + 1) + '</span><span>' + esc(s.title) + '</span></button>' +
        '<p>' + esc(s.text) + '</p>' + (s.parts.length ? '<div class="chips">' + s.parts.map((id) => '<button class="chip chip-b mono" data-sel="' + id + '">' + id + '</button>').join('') + '</div>' : '') + '</li>';
    });
    return h + '</ol></div>';
  };

  /* ================= BOM page ================= */
  UI.bom = function (app) {
    const f = app.state.bomFilter || { cat: '', status: '', q: '' };
    const sort = app.state.bomSort || { k: 'id', dir: 1 };
    const all = app.parts();
    let list = all.filter((p) => (!f.cat || p.cat === f.cat) && (!f.status || app.status(p.id) === f.status) &&
      (!f.q || (p.id + ' ' + p.name + ' ' + p.material + ' ' + p.supplier).toLowerCase().indexOf(f.q.toLowerCase()) >= 0));
    const key = { id: (p) => p.id, name: (p) => p.name, cat: (p) => EEG.categories.indexOf(U.cat(p.cat)), qty: (p) => p.qty, mass: (p) => p.mass * p.qty, cost: (p) => p.cost * p.qty, status: (p) => EEG.statusList.findIndex((s) => s.key === app.status(p.id)) }[sort.k] || ((p) => p.id);
    list = list.slice().sort((a, b) => { const x = key(a), y = key(b); return (x > y ? 1 : x < y ? -1 : 0) * sort.dir; });
    const d = app.derived();
    const tm = list.reduce((s, p) => s + p.mass * p.qty, 0), tc = list.reduce((s, p) => s + p.cost * p.qty, 0), tq = list.reduce((s, p) => s + p.qty, 0);
    const th = (k, label, cls) => '<th class="' + (cls || '') + '"><button class="sort' + (sort.k === k ? ' on' : '') + '" data-sort="' + k + '">' + label + (sort.k === k ? (sort.dir > 0 ? ' ↑' : ' ↓') : '') + '</button></th>';
    let h = '<div class="doc"><div class="doc-h"><div><div class="eyebrow">Bill of materials · ' + esc(app.vs.short) + '</div><h1>' + esc(app.vs.name) + '</h1><p class="muted">' + esc(app.vs.costBasis) + '</p></div>' +
      '<div class="btns"><button class="btn" data-act="csv">Export CSV</button><button class="btn" data-act="json">Export parts JSON</button></div></div>';
    h += '<div class="tiles tiles-row">' + tile('BOM lines', d.lines, tq + ' pieces in view', 'info') + tile('Wearable mass', num(d.massSpec, 1) + ' g', 'from part masses', 'info') +
      tile('Est. cost', U.money(d.cost), app.v === 'proto' ? 'per rig, incl. reference kit' : 'per unit at volume', 'info') + tile('Status', d.statusMix, 'concept → validated', 'info') + '</div>';
    h += '<div class="filters"><label class="fld fld-i"><span>Category</span><select id="bomCat"><option value="">All</option>' + EEG.categories.map((c) => '<option value="' + c.key + '"' + (f.cat === c.key ? ' selected' : '') + '>' + esc(c.label) + '</option>').join('') + '</select></label>' +
      '<label class="fld fld-i"><span>Status</span><select id="bomStatus"><option value="">All</option>' + EEG.statusList.map((s) => '<option value="' + s.key + '"' + (f.status === s.key ? ' selected' : '') + '>' + s.label + '</option>').join('') + '</select></label>' +
      '<label class="fld fld-i fld-grow"><span>Search</span><input id="bomQ" type="search" value="' + esc(f.q) + '" placeholder="Part, material, supplier…"></label></div>';
    h += '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + th('id', 'Part no.') + th('name', 'Name') + th('cat', 'Category') + th('qty', 'Qty', 'r') + '<th class="r">Unit g</th>' + th('mass', 'Mass g', 'r') +
      '<th class="r">Unit $</th>' + th('cost', 'Ext. $', 'r') + '<th>Material · process</th><th>Supplier / candidate</th>' + th('status', 'Status') + '<th>Notes</th></tr></thead><tbody>';
    for (const p of list) {
      const note = EEG.store.get('notes', [app.v, p.id]) || '';
      h += '<tr data-row="' + p.id + '"><td class="mono nowrap"><button class="lnk" data-open="' + p.id + '">' + esc(app.code(p.id)) + '</button></td><td>' + esc(p.name) + (p.bomOnly ? ' <span class="chip">BOM only</span>' : '') + '</td>' +
        '<td class="nowrap">' + sw(p.cat) + esc(U.cat(p.cat).label) + '</td><td class="r mono">' + p.qty + '</td><td class="r mono">' + num(p.mass, 2) + '</td><td class="r mono">' + num(p.mass * p.qty, 2) + '</td>' +
        '<td class="r mono">' + U.money(p.cost) + '</td><td class="r mono">' + U.money(p.cost * p.qty) + '</td><td class="sm">' + esc(p.material) + '<br><span class="muted">' + esc(p.process) + '</span></td>' +
        '<td class="sm">' + esc(p.supplier) + '</td><td>' + statusChip(app.status(p.id)) + '</td><td class="sm note">' + esc(note) + '</td></tr>';
    }
    h += '</tbody><tfoot><tr><td colspan="3">Total (' + list.length + ' lines)</td><td class="r mono">' + tq + '</td><td></td><td class="r mono">' + num(tm, 1) + '</td><td></td><td class="r mono">' + U.money(tc) + '</td><td colspan="4"></td></tr></tfoot></table></div>';
    h += '<p class="hint">Mass totals include consumables and reference instruments only when they are on the head; the 3D checks use wearable parts only. Click a part number to open it in the 3D model.</p>';
    h += UI.compare(app) + '</div>';
    return h;
  };
  function statusChip(k) {
    const i = EEG.statusList.findIndex((s) => s.key === k);
    return '<span class="st st-' + i + '"><i></i>' + statusLabel(k) + '</span>';
  }
  UI.statusChip = statusChip;

  UI.compare = function (app) {
    const rows = [];
    const dp = app.derived('proto'), dd = app.derived('product');
    const pp = app.state.params.proto, pd = app.state.params.product;
    const ap = app.analysisFor('proto'), ad = app.analysisFor('product');
    const afe = EEG.variants.product.afeOptions[pd.afe] || {};
    rows.push(['Purpose', 'Montage exploration and sensor comparison study', 'Everyday wellness wear']);
    rows.push(['EEG channels', dp.channels + ' (incl. aux wet CH8)', dd.channels]);
    rows.push(['Electrode sites', 'Fp1 · Fpz · Fp2 · nose L/R · supra-auricular L/R · mastoids', 'Nose L/R · supra-auricular L/R · mastoids']);
    rows.push(['Comparison sensors', 'PPG · forehead EDA · skin temp · IMU · trigger in', 'IMU (artefact flags)']);
    rows.push(['EEG AFE', 'ADS1299 8-ch (TQFP-64)', afe.label || '—']);
    rows.push(['Radio / MCU', 'nRF52840 module + microSD log', 'nRF52832-class SoC, on-device features']);
    rows.push(['Battery', '1 × ' + Math.round(dp.cellmAh) + ' mAh, rear strap pod', '2 × ' + Math.round(dd.cellmAh) + ' mAh, temple tips']);
    rows.push(['Est. battery life', num(dp.life, 1) + ' h', num(dd.life, 1) + ' h']);
    rows.push(['Mass', ap ? num(ap.mass, 1) + ' g' : num(dp.massSpec, 1) + ' g', ad ? num(ad.mass, 1) + ' g' : num(dd.massSpec, 1) + ' g']);
    rows.push(['Est. BOM cost', U.money(dp.cost) + ' per rig', U.money(dd.cost) + ' at volume']);
    rows.push(['Frame marking', pp.A + ' □ ' + pp.DBL + ' – ' + pp.templeLen, pd.A + ' □ ' + pd.DBL + ' – ' + pd.templeLen]);
    rows.push(['Fabrication', 'MJF / SLA prints, hand-assembled boards, wires', 'Injection molding, rigid-flex PCBA, overmolded electrodes']);
    if (ap && ad) rows.push(['Folded envelope', num(ap.folded.x, 0) + ' × ' + num(ap.folded.y, 0) + ' × ' + num(ap.folded.z, 0) + ' mm', num(ad.folded.x, 0) + ' × ' + num(ad.folded.y, 0) + ' × ' + num(ad.folded.z, 0) + ' mm']);
    return '<h2 class="h2">Prototype vs. product</h2><div class="tbl-wrap"><table class="tbl tbl-cmp"><thead><tr><th></th><th>Prototype · Proto-A</th><th>Product · DVT target</th></tr></thead><tbody>' +
      rows.map((r) => '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td></tr>').join('') + '</tbody></table></div>';
  };

  /* ================= System & power ================= */
  UI.system = function (app) {
    const d = app.derived();
    let h = '<div class="doc"><div class="doc-h"><div><div class="eyebrow">System &amp; power · ' + esc(app.vs.short) + '</div><h1>Signal chain and power budget</h1>' +
      '<p class="muted">Click a block to open its parts in the 3D model.</p></div></div>';
    h += '<div class="diagram">' + UI.blockDiagram(app) + '</div>';
    h += '<div class="legend"><span class="lg lg-signal">Biopotential</span><span class="lg lg-data">Data bus</span><span class="lg lg-power">Power</span></div>';
    h += '<h2 class="h2">Power budget</h2><div class="pw">';
    const pw = app.vs.power, mode = app.powerMode();
    h += '<div class="pw-l"><div class="filters"><label class="fld fld-i"><span>Operating mode</span><select id="pwMode">' + Object.keys(pw.modes).map((k) => '<option value="' + k + '"' + (k === mode ? ' selected' : '') + '>' + esc(pw.modes[k].label) + '</option>').join('') + '</select></label>' +
      '<button class="btn" data-act="pwReset">Reset to estimates</button></div>';
    const maxW = Math.max.apply(null, d.loads.map((l) => l.avg));
    h += '<div class="tbl-wrap"><table class="tbl tbl-pw"><thead><tr><th>Load</th><th class="r">Active mW</th><th class="r">Duty %</th><th class="r">Avg mW</th><th class="bar-h">Share of total</th></tr></thead><tbody>';
    for (const l of d.loads) {
      const share = d.loadTotal > 0 ? (l.avg / d.loadTotal) * 100 : 0;
      h += '<tr><td>' + esc(l.name) + ' <button class="lnk mono sm" data-open="' + l.part + '">' + l.part + '</button></td>' +
        '<td class="r"><input class="num" type="number" step="0.01" min="0" data-pw="' + l.id + '" data-f="mW" value="' + +l.mW.toFixed(3) + '" aria-label="' + esc(l.name) + ' active power"' + (l.fixed ? ' disabled title="Set by the AFE option"' : '') + '></td>' +
        '<td class="r"><input class="num" type="number" step="0.1" min="0" max="100" data-pw="' + l.id + '" data-f="duty" value="' + l.duty + '" aria-label="' + esc(l.name) + ' duty cycle"></td>' +
        '<td class="r mono">' + num(l.avg, 2) + '</td><td class="bar-c"><div class="pbar" title="' + esc(l.name) + ': ' + num(l.avg, 2) + ' mW (' + num(share, 1) + ' %)"><i style="width:' + (maxW > 0 ? (l.avg / maxW) * 100 : 0).toFixed(1) + '%"></i><span>' + num(share, 0) + ' %</span></div></td></tr>';
    }
    h += '</tbody><tfoot><tr><td>Total at loads</td><td></td><td></td><td class="r mono">' + num(d.loadTotal, 2) + '</td><td></td></tr></tfoot></table></div></div>';
    const t = app.vs.targets;
    h += '<div class="pw-r"><div class="tiles">' +
      tile('Estimated life', num(d.life, 1) + ' h', '≥ ' + t.battLife + ' h target', d.life >= t.battLife ? 'ok' : d.life >= 0.8 * t.battLife ? 'tight' : 'fail') +
      tile('Battery draw', num(d.pBatt, 2) + ' mW', 'after ' + Math.round(pw.eff * 100) + ' % conversion', 'info') +
      tile('Pack', Math.round(d.packmAh) + ' mAh', pw.cells + ' × ' + Math.round(d.cellmAh) + ' mAh · ' + num(d.packWh, 2) + ' Wh', 'info') +
      tile('Usable energy', num(d.packWh * pw.usable * 1000, 0) + ' mWh', Math.round(pw.usable * 100) + ' % of nominal', 'info') +
      '</div><p class="hint">Cell capacity comes from the cell size and energy density under Parameters. Replace estimates with measured currents as boards come up; edits are saved in this browser.</p></div></div>';
    if (app.v === 'product') h += UI.afeTable(app);
    else h += '<div class="callout"><b>Analog supply.</b> The ADS1299 needs a 4.75–5.25 V analog rail. From a single Li-Po this means a low-noise boost followed by an LDO; that conversion loss is the second-largest load above. Keep the boost switch node and inductor away from the electrode inputs and use a solid ground under the AFE.</div>';
    return h + '</div>';
  };
  UI.afeTable = function (app) {
    const opts = app.vs.afeOptions, p = app.p;
    const innerH = EEG.geo && EEG.geo.productBays ? EEG.geo.productBays(p).front.h : p.templeH - 2 * p.wall;
    let h = '<h2 class="h2">EEG AFE trade-off</h2><p class="muted">Board width = package footprint + 1.6 mm routing margin, compared with the inner height of the electronics bay in the tapered temple (' + num(innerH, 1) + ' mm).</p>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Option</th><th>Noise (typ.)</th><th>Supply</th><th class="r">AFE mW</th><th class="r">Est. life</th><th>Fits temple</th><th class="r">Unit $</th><th>Pros</th><th>Cons</th><th></th></tr></thead><tbody>';
    for (const k of Object.keys(opts)) {
      const o = opts[k];
      const life = app.derived('product', { afe: k }).life;
      const w = Math.max(7, o.lead + 1.6);
      const fits = w <= innerH - 0.6 ? 'ok' : w <= innerH ? 'tight' : 'fail';
      h += '<tr' + (p.afe === k ? ' class="is-cur"' : '') + '><td><b>' + esc(o.label) + '</b></td><td class="sm">' + esc(o.noise) + '</td><td class="sm">' + esc(o.supply) + '</td><td class="r mono">' + num(o.power + o.conv, 1) + '</td>' +
        '<td class="r mono">' + num(life, 0) + ' h</td><td>' + U.pill(fits, 'board ' + num(w, 1) + ' mm') + '</td><td class="r mono">' + U.money(o.cost * o.count) + '</td><td class="sm">' + esc(o.pros) + '</td><td class="sm">' + esc(o.cons) + '</td>' +
        '<td>' + (p.afe === k ? '<span class="chip">In use</span>' : '<button class="btn btn-s" data-afe="' + k + '">Use</button>') + '</td></tr>';
    }
    return h + '</tbody></table></div><p class="hint">Dry electrodes typically add several µV of noise of their own, so a slightly noisier compact AFE may cost little in practice. Measure both on Proto-B before deciding (DEC-01).</p>';
  };

  UI.blockDiagram = function (app, sysIn, extra) {
    const sys = sysIn || app.vs.system, d = app.derived();
    const vals = Object.assign({ cellmAh: Math.round(d.cellmAh), packmAh: Math.round(d.packmAh), afeLabel: d.afe ? d.afe.label : '', afeRail: d.afe && d.afe.conv ? ' · 5 V boost' : '' }, extra || {});
    const NW = 162, NH = 62, CG = 214, RG = 78, LT = 34, LP = 18;
    const nh = (n) => NH + ((n.h || 1) - 1) * RG; // n.h: rows a block spans
    const lanes = sys.lanes.map((name, i) => ({ name, rows: Math.max.apply(null, sys.nodes.filter((n) => n.lane === i).map((n) => (n.row || 0) + (n.h || 1))) }));
    let y = 6;
    lanes.forEach((l) => { l.y = y; l.h = LT + l.rows * RG; y += l.h + LP; });
    const W = 16 + 6 * CG, H = y;
    const pos = {};
    for (const n of sys.nodes) {
      const L = lanes[n.lane];
      pos[n.id] = { x: 16 + n.col * CG, y: L.y + LT + (n.row || 0) * RG, n };
    }
    let s = '<svg class="blk" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="Block diagram of the ' + esc(app.vs.short) + '">' +
      '<defs><marker id="ah" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z" fill="context-stroke"/></marker></defs>';
    lanes.forEach((l) => { s += '<rect class="lane" x="4" y="' + l.y + '" width="' + (W - 8) + '" height="' + l.h + '" rx="8"/><text class="lane-t" x="16" y="' + (l.y + 21) + '">' + esc(l.name.toUpperCase()) + '</text>'; });
    // spread several connections on one side of a block so arrows and labels do not stack
    const ports = {};
    const port = (id, side, i, other) => { (ports[id + side] = ports[id + side] || []).push({ i, other }); };
    const tk = (e, i) => (e[4] ? 'bus:' + e[4] : i); // bus edges (5th element) share one port on the target
    sys.edges.forEach((e, i) => {
      const a = pos[e[0]], b = pos[e[1]];
      if (!a || !b || a.n.col === b.n.col) return;
      const side = b.n.col > a.n.col ? ['R', 'L'] : ['L', 'R'];
      port(e[0], side[0], i, b.y);
      if (!(ports[e[1] + side[1]] || []).some((q) => q.i === tk(e, i))) port(e[1], side[1], tk(e, i), a.y);
    });
    Object.keys(ports).forEach((k) => ports[k].sort((u, v) => u.other - v.other));
    const py = (id, side, i) => {
      const list = ports[id + side] || [], k = list.findIndex((q) => q.i === i), n = list.length;
      const h = nh(pos[id].n);
      return pos[id].y + (n <= 1 ? Math.min(h / 2, NH / 2) : 10 + ((h - 20) * k) / (n - 1));
    };
    sys.edges.forEach((e, i) => {
      const a = pos[e[0]], b = pos[e[1]];
      if (!a || !b) return;
      let x1, y1, x2, y2, path;
      if (e[4] && b.n.col > a.n.col) {
        x1 = a.x + NW; y1 = py(e[0], 'R', i); x2 = b.x - 2; y2 = py(e[1], 'L', tk(e, i));
        const tx = x1 + 12;
        s += '<path class="edge edge-' + e[2] + '" d="M' + x1 + ' ' + y1 + 'H' + tx + 'V' + y2 + 'H' + x2 + '" marker-end="url(#ah)"/>';
        if (e[3]) s += '<text class="edge-t" x="' + (tx + 6) + '" y="' + (y1 + 4) + '">' + esc(e[3]) + '</text>';
        return;
      }
      if (b.n.col > a.n.col) { x1 = a.x + NW; y1 = py(e[0], 'R', i); x2 = b.x - 2; y2 = py(e[1], 'L', i); const mx = (x1 + x2) / 2; path = 'M' + x1 + ' ' + y1 + 'C' + mx + ' ' + y1 + ' ' + mx + ' ' + y2 + ' ' + x2 + ' ' + y2; }
      else if (b.n.col < a.n.col) { x1 = a.x; y1 = py(e[0], 'L', i); x2 = b.x + NW + 2; y2 = py(e[1], 'R', i); const mx = (x1 + x2) / 2; path = 'M' + x1 + ' ' + y1 + 'C' + mx + ' ' + y1 + ' ' + mx + ' ' + y2 + ' ' + x2 + ' ' + y2; }
      else { const down = b.y > a.y; x1 = a.x + NW / 2; y1 = down ? a.y + nh(a.n) : a.y; x2 = b.x + NW / 2; y2 = down ? b.y - 2 : b.y + nh(b.n) + 2; path = 'M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2; }
      s += '<path class="edge edge-' + e[2] + '" d="' + path + '" marker-end="url(#ah)"/>';
      // labels on vertical links sit beside the line, where the gap between blocks has room
      if (e[3]) s += x1 === x2 ? '<text class="edge-t" x="' + (x1 + 6) + '" y="' + ((y1 + y2) / 2 + 4) + '">' + esc(e[3]) + '</text>'
        : '<text class="edge-t" x="' + ((x1 + x2) / 2) + '" y="' + ((y1 + y2) / 2 - 5) + '" text-anchor="middle">' + esc(e[3]) + '</text>';
    });
    for (const n of sys.nodes) {
      const p = pos[n.id];
      const sub = wrap(U.fill(n.sub, vals), 28);
      const c = n.cat !== 'none' ? 'var(--c' + U.cat(n.cat).slot + ')' : 'var(--muted)';
      s += '<g class="node' + (n.parts.length ? ' node-a' : '') + '" data-node="' + n.id + '"' + (n.parts.length ? ' tabindex="0" role="button" aria-label="' + esc(U.fill(n.title, vals)) + '"' : '') + '><rect x="' + p.x + '" y="' + p.y + '" width="' + NW + '" height="' + nh(n) + '" rx="6"/>' +
        '<circle cx="' + (p.x + 13) + '" cy="' + (p.y + 17) + '" r="4.5" fill="' + c + '"/><text class="node-t" x="' + (p.x + 24) + '" y="' + (p.y + 21) + '">' + esc(U.fill(n.title, vals)) + '</text>' +
        sub.map((line, i) => '<text class="node-s" x="' + (p.x + 12) + '" y="' + (p.y + 38 + i * 14) + '">' + esc(line) + '</text>').join('') + '</g>';
    }
    return s + '</svg>';
  };
  function wrap(text, max) {
    const words = text.split(' ');
    const lines = [''];
    for (const w of words) {
      const cur = lines[lines.length - 1];
      if ((cur + ' ' + w).trim().length > max && cur) { if (lines.length === 2) { lines[1] = (lines[1] + ' ' + w).trim(); continue; } lines.push(w); }
      else lines[lines.length - 1] = (cur + ' ' + w).trim();
    }
    if (lines[1] && lines[1].length > max) lines[1] = lines[1].slice(0, max - 1) + '…';
    return lines;
  }

  /* ================= Montage & sensors ================= */
  UI.montage = function (app) {
    const els = app.parts().filter((p) => p.electrode);
    const a = app.analysis;
    let h = '<div class="doc"><div class="doc-h"><div><div class="eyebrow">Montage &amp; sensors · ' + esc(app.vs.short) + '</div><h1>Electrode montage</h1>' +
      '<p class="muted">Top view, nose up, left hemisphere on the left. The dashed ring is the Fpz–T7–Oz–T8 line; positions are approximate 10–20 equivalents for a mid-size head.</p></div>' +
      '<div class="btns"><button class="btn" data-act="montage3d">Show on 3D head</button></div></div>';
    h += '<div class="mont"><div class="mont-map">' + UI.headMap(app, els) + '<div class="legend">' + ['signal', 'ref', 'bias', 'eda', 'aux'].filter((r) => els.some((e) => e.electrode.role === r)).map((r) => '<span class="lg"><i class="dotr role-' + r + '"></i>' + roleLabel[r] + '</span>').join('') + '</div></div>';
    h += '<div class="mont-t"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Ch</th><th>Site</th><th>≈ 10–20</th><th>Role</th><th>Contact type</th><th>Skin gap · ' + gapSource(a) + '</th></tr></thead><tbody>';
    const order = (e) => { const ch = e.electrode.ch; const n = parseInt(ch.replace(/\D/g, ''), 10); return isNaN(n) ? 100 + ['REF', 'BIAS', 'EDA'].indexOf(ch) : n; };
    for (const e of els.slice().sort((x, y) => order(x) - order(y))) {
      const c = a && a.contacts.find((x) => x.id === e.id);
      h += '<tr><td class="mono"><b>' + esc(e.electrode.ch) + '</b></td><td><button class="lnk" data-open="' + e.id + '">' + esc(e.electrode.site) + '</button></td><td>' + esc(e.electrode.ten20) + '</td>' +
        '<td><i class="dotr role-' + e.electrode.role + '"></i>' + esc(roleLabel[e.electrode.role]) + '</td><td class="sm">' + esc(e.sub) + '</td><td>' + (c ? U.pill(c.status, contactText(c) + (c.gap == null ? '' : ' · ' + num(c.gap, 1) + ' mm')) : '<span class="muted">—</span>') + '</td></tr>';
    }
    h += '</tbody></table></div>';
    h += a && a.contactSource === 'scan'
      ? '<p class="hint">Skin gaps measured on the head scan <b>' + esc(EEG.imp.scan.file) + '</b> by a ray along each electrode\'s contact normal. Negative = preload into the skin.</p>'
      : '<p class="hint">Skin gaps against the schematic ellipsoid head. Import a head scan in the 3D model to measure on a real head.</p>';
    h += app.v === 'proto'
      ? '<div class="callout"><b>Emulating the product on Proto-A.</b> Every product site (nose L/R, supra-auricular L/R) is recorded against the same reference as the product (right mastoid), with bias on the left mastoid. Select CH4–CH7 offline and you have the product montage; add CH1–CH3 to measure what a brow contact would gain (DEC-02). Re-referencing to linked mastoids or Fpz is a subtraction away.</div>'
      : '<div class="callout"><b>Provisional.</b> This montage is the current best guess for a normal-looking frame. Confirm it with the Proto-A study: if the frontal brow channels carry most of the stress information, revisit DEC-02 before tooling.</div>';
    h += '</div></div>';
    h += '<h2 class="h2">Comparison sensors (Proto-A study)</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Sensor</th><th>Where</th><th>Signal</th><th>Stress features</th><th>Rate</th><th>Role</th><th>In product</th></tr></thead><tbody>' +
      EEG.sensors.map((s) => '<tr><td><b>' + esc(s.name) + '</b></td><td class="sm">' + esc(s.where) + '</td><td class="sm">' + esc(s.signal) + '</td><td class="sm">' + esc(s.features) + '</td><td class="sm nowrap">' + esc(s.rate) + '</td><td><span class="chip chip-' + s.role + '">' + esc(s.role === 'candidate' ? 'Candidate' : s.role === 'reference' ? 'Reference' : 'Context') + '</span></td><td class="sm">' + esc(s.product) + '</td></tr>').join('') +
      '</tbody></table></div><p class="hint">Candidates are compared against reference instruments. Keep all streams on one clock: hardware trigger into the glasses plus LSL timestamps on the host.</p></div>';
    return h;
  };
  UI.headMap = function (app, els) {
    const W = 440, H = 420, cx = W / 2, cy = 232, R = 128;
    const pt = (r, az) => [cx - R * r * Math.sin((az * Math.PI) / 180), cy - R * r * Math.cos((az * Math.PI) / 180)];
    let s = '<svg class="hmap" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Electrode positions, top view">';
    const hr = 1.28;
    const n0 = pt(hr - 0.02, 9), n1 = pt(hr + 0.2, 0), n2 = pt(hr - 0.02, -9);
    s += '<path class="hm-head" d="M' + n0.join(' ') + 'L' + n1.join(' ') + 'L' + n2.join(' ') + '"/>';
    for (const sgn of [1, -1]) { const e = pt(hr + 0.04, 90 * sgn); s += '<ellipse class="hm-head" cx="' + e[0] + '" cy="' + e[1] + '" rx="11" ry="26"/>'; }
    s += '<circle class="hm-head hm-fill" cx="' + cx + '" cy="' + cy + '" r="' + R * hr + '"/>';
    s += '<circle class="hm-ring" cx="' + cx + '" cy="' + cy + '" r="' + R + '"/>';
    // glasses footprint
    const arc = (r, a0, a1) => { const pts = []; for (let a = a0; a <= a1 + 0.01; a += 4) pts.push(pt(r, a)); return pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(''); };
    s += '<path class="hm-frame" d="' + arc(1.34, -40, 40) + '"/>';
    for (const sgn of [1, -1]) {
      const pts = [pt(1.34, 40 * sgn), pt(1.26, 60 * sgn), pt(1.23, 80 * sgn), pt(1.24, 98 * sgn), pt(1.3, 112 * sgn)];
      s += '<path class="hm-frame" d="M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + '"/>';
    }
    if (app.v === 'proto') s += '<path class="hm-frame hm-thin" d="' + arc(1.09, -48, 48) + '"/>';
    for (const [name, r, az] of EEG.geo.TEN20) {
      const p = pt(r, az);
      s += '<circle class="hm-pt" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="2.4"/><text class="hm-lbl" x="' + p[0].toFixed(1) + '" y="' + (p[1] - 5).toFixed(1) + '" text-anchor="middle">' + name + '</text>';
    }
    for (const e of els) {
      const m = e.electrode.map;
      const list = m.pair ? [[m.r, m.az], [m.r, -m.az]] : [[m.r, m.az]];
      for (const [r, az] of list) {
        const p = pt(r, az);
        const out = r >= 1 ? 1 : -1;
        const lp = pt(r + 0.13 * out, az + (az === 0 ? 0 : 0));
        s += '<g class="hm-el' + (m.aux ? ' hm-aux' : '') + '" data-open="' + e.id + '" tabindex="0" role="button" aria-label="' + esc(e.electrode.ch + ' ' + e.electrode.site) + '"><circle class="role-' + e.electrode.role + '" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="7.5"/>' +
          '<text class="hm-ch" x="' + lp[0].toFixed(1) + '" y="' + (lp[1] + 4).toFixed(1) + '" text-anchor="middle">' + esc(e.electrode.ch) + '</text></g>';
      }
    }
    s += '<text class="hm-note" x="' + cx + '" y="18" text-anchor="middle">NOSE</text><text class="hm-note" x="14" y="' + cy + '">L</text><text class="hm-note" x="' + (W - 22) + '" y="' + cy + '">R</text>';
    return s + '</svg>';
  };

  /* ================= Requirements & risks ================= */
  UI.reqs = function (app) {
    const f = app.state.reqArea || '';
    const areas = [];
    EEG.requirements.forEach((r) => { if (areas.indexOf(r.area) < 0) areas.push(r.area); });
    const list = EEG.requirements.filter((r) => !f || r.area === f);
    const counts = {};
    EEG.requirements.forEach((r) => { const s = app.reqStatus(r); counts[s.label] = (counts[s.label] || 0) + 1; });
    let h = '<div class="doc"><div class="doc-h"><div><div class="eyebrow">Requirements &amp; risks · ' + esc(app.vs.short) + '</div><h1>Requirements and verification</h1>' +
      '<p class="muted">Targets switch with the variant. Rows marked Live are evaluated from the model; set the status of the rest as tests complete.</p></div></div>';
    h += '<div class="tiles tiles-row">' + ['Pass', 'Fail', 'In progress', 'Not started'].map((k) => tile(k, counts[k] || 0, 'of ' + EEG.requirements.length, 'info')).join('') + '</div>';
    h += '<div class="filters"><label class="fld fld-i"><span>Area</span><select id="reqArea"><option value="">All areas</option>' + areas.map((a) => '<option' + (a === f ? ' selected' : '') + '>' + esc(a) + '</option>').join('') + '</select></label></div>';
    h += '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>ID</th><th>Requirement</th><th>Target</th><th>Verification</th><th>Gate</th><th>Model value</th><th>Status</th></tr></thead><tbody>';
    for (const r of list) {
      const live = r.live ? app.liveReq(r) : null;
      const s = app.reqStatus(r);
      h += '<tr><td class="mono nowrap">' + r.id + '</td><td>' + esc(r.text) + '<div class="muted sm">' + esc(r.area) + '</div></td><td class="sm">' + esc(r.target[app.v]) + '</td><td class="sm">' + esc(r.method) + '</td><td class="mono">' + r.gate + '</td>' +
        '<td class="sm">' + (live ? '<span class="chip">Live</span> ' + U.pill(live.status, live.text) : '<span class="muted">—</span>') + '</td>' +
        '<td><select class="sel-s" data-req="' + r.id + '" aria-label="Status of ' + r.id + '">' + EEG.reqStatuses.map((k) => '<option' + (k === s.label ? ' selected' : '') + '>' + k + '</option>').join('') + '</select></td></tr>';
    }
    h += '</tbody></table></div>';
    h += UI.risks(app) + '</div>';
    return h;
  };
  UI.risks = function (app) {
    const sel = app.state.riskCell;
    const focus = app.state.riskFocus;
    let h = '<h2 class="h2">Risk register</h2><div class="risk"><div class="rmx-wrap"><div class="rmx" role="grid" aria-label="Risk matrix: severity by likelihood">';
    for (let s = 5; s >= 1; s--) {
      h += '<div class="rmx-y">' + s + '</div>';
      for (let l = 1; l <= 5; l++) {
        const n = EEG.risks.filter((r) => r.s === s && r.l === l).length;
        const sc = s * l, band = sc >= 15 ? 'fail' : sc >= 8 ? 'tight' : 'ok';
        h += '<button class="rmx-c b-' + band + (sel === s + '-' + l ? ' on' : '') + '" data-cell="' + s + '-' + l + '" aria-label="Severity ' + s + ', likelihood ' + l + ': ' + n + ' risks">' + (n || '') + '</button>';
      }
    }
    h += '<div></div>' + [1, 2, 3, 4, 5].map((l) => '<div class="rmx-x">' + l + '</div>').join('') + '</div><div class="rmx-ax"><span>Likelihood →</span><span>↑ Severity</span></div>' +
      (sel ? '<button class="btn btn-s" data-cell="">Show all risks</button>' : '') + '</div>';
    const list = EEG.risks.filter((r) => !sel || r.s + '-' + r.l === sel).sort((a, b) => b.s * b.l - a.s * a.l);
    h += '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>ID</th><th>Risk</th><th>Cause → effect</th><th>Score</th><th>Mitigation</th><th>Parts</th></tr></thead><tbody>';
    for (const r of list) {
      h += '<tr' + (focus === r.id ? ' class="is-cur"' : '') + ' id="risk-' + r.id + '"><td class="mono nowrap">' + r.id + '</td><td><b>' + esc(r.title) + '</b></td><td class="sm">' + esc(r.cause) + ' → ' + esc(r.effect) + '</td><td class="nowrap">' + riskPill(r) + '</td>' +
        '<td class="sm">' + esc(r.mitigation) + '</td><td>' + (r.parts || []).filter((id) => app.part(id)).map((id) => '<button class="chip chip-b mono" data-open="' + id + '">' + id + '</button>').join('') + '</td></tr>';
    }
    return h + '</tbody></table></div></div>';
  };

  /* ================= Roadmap ================= */
  UI.roadmap = function (app) {
    const gates = EEG.store.docs.gates || {};
    const phase = gates.current || 'G0';
    let h = '<div class="doc"><div class="doc-h"><div><div class="eyebrow">Roadmap</div><h1>Stage gates from research rig to production</h1>' +
      '<p class="muted">Tick deliverables as they close. Mark the gate you are working in; each gate opens the matching variant in the 3D model.</p></div></div>';
    h += '<ol class="gates">';
    EEG.phases.forEach((ph) => {
      const done = ph.items.filter((it) => gates[it.id]).length;
      h += '<li class="' + (ph.id === phase ? 'is-cur' : '') + '"><button class="gate-b" data-phase="' + ph.id + '"><span class="mono">' + ph.id + '</span><span>' + esc(ph.name) + '</span><span class="gate-p">' + done + '/' + ph.items.length + '</span></button></li>';
    });
    h += '</ol><div class="phases">';
    EEG.phases.forEach((ph) => {
      const done = ph.items.filter((it) => gates[it.id]).length;
      const pct = Math.round((done / ph.items.length) * 100);
      h += '<section class="phase' + (ph.id === phase ? ' is-cur' : '') + '" id="phase-' + ph.id + '"><div class="phase-h"><div><span class="mono eyebrow">' + ph.id + (ph.id === phase ? ' · current gate' : '') + '</span><h2>' + esc(ph.name) + '</h2></div>' +
        '<div class="btns">' + (ph.id !== phase ? '<button class="btn btn-s" data-setphase="' + ph.id + '">Mark as current</button>' : '') + '<button class="btn btn-s" data-variant3d="' + ph.variant + '">Open ' + esc(EEG.variants[ph.variant].short.toLowerCase()) + ' in 3D</button></div></div>' +
        '<p>' + esc(ph.goal) + '</p><div class="prog" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100" aria-label="' + esc(ph.name) + ' progress"><i style="width:' + pct + '%"></i></div>' +
        '<ul class="check">' + ph.items.map((it) => '<li><label><input type="checkbox" data-gate="' + it.id + '"' + (gates[it.id] ? ' checked' : '') + (EEG.store.readOnly ? ' disabled' : '') + '><span>' + esc(it.text) + '</span></label></li>').join('') + '</ul>' +
        '<p class="exit"><b>Exit criteria.</b> ' + esc(ph.exit) + '</p></section>';
    });
    h += '</div><h2 class="h2">Open design decisions</h2><div class="decs">';
    const dec = EEG.store.docs.decisions || {};
    for (const d of EEG.decisions) {
      const choice = dec[d.id];
      h += '<div class="dec"><div class="dec-h"><span class="mono">' + d.id + '</span><b>' + esc(d.q) + '</b><span class="chip">' + d.phase + '</span>' + (choice != null && choice !== '' ? U.pill('ok', 'Decided') : U.pill('tight', 'Open')) + '</div>' +
        '<div class="seg seg-s" role="group" aria-label="' + esc(d.q) + '">' + d.options.map((o, i) => '<button data-dec="' + d.id + '" data-opt="' + i + '" aria-pressed="' + (String(choice) === String(i)) + '"' + (EEG.store.readOnly ? ' disabled' : '') + '>' + esc(o) + '</button>').join('') +
        (choice != null && choice !== '' ? '<button class="seg-x" data-dec="' + d.id + '" data-opt="" aria-label="Reopen decision">Reopen</button>' : '') + '</div><p class="muted sm">' + esc(d.note) + '</p></div>';
    }
    return h + '</div></div>';
  };
})(window.EEG = window.EEG || {});
