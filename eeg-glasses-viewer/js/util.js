/* ==========================================================================
   Utilities: formatting, DOM helpers, per-viewer prefs, shared tracker
   store (artifact db when available, browser storage otherwise), downloads.
   ========================================================================== */
(function (EEG) {
  'use strict';
  const U = (EEG.util = {});

  U.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.cat = (key) => EEG.categories.find((c) => c.key === key) || EEG.categories[0];
  U.num = (n, d) => (n == null || isNaN(n) ? '—' : Number(n).toFixed(d == null ? 1 : d));
  U.money = (n) => (n == null || isNaN(n) ? '—' : (n >= 100 ? '$' + Math.round(n).toLocaleString('en-US') : '$' + n.toFixed(2)));
  U.slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  U.fill = (str, vals) => String(str || '').replace(/\{(\w+)\}/g, (m, k) => (vals[k] == null ? m : (typeof vals[k] === 'number' ? (+vals[k].toFixed(2)).toString() : vals[k])));
  U.debounce = (fn, ms) => { let t = 0; return function () { const a = arguments; clearTimeout(t); t = setTimeout(() => fn.apply(null, a), ms); }; };
  U.clone = (o) => JSON.parse(JSON.stringify(o || {}));
  U.merge = function merge(a, b) {
    for (const k of Object.keys(b || {})) {
      if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) { a[k] = merge(a[k] && typeof a[k] === 'object' ? a[k] : {}, b[k]); }
      else a[k] = b[k];
    }
    return a;
  };
  U.pill = (status, text) => {
    const icon = { ok: '✓', tight: '!', fail: '✕', info: 'i', none: '–' }[status] || '–';
    return '<span class="pill pill-' + status + '"><span aria-hidden="true">' + icon + '</span>' + U.esc(text) + '</span>';
  };

  /* per-viewer preferences */
  U.prefs = {
    key: 'eegwb.prefs.v1',
    get() { try { return JSON.parse(localStorage.getItem(this.key) || '{}'); } catch (e) { return {}; } },
    set(obj) { try { localStorage.setItem(this.key, JSON.stringify(obj)); } catch (e) { /* storage unavailable */ } }
  };

  /* toast */
  U.toast = function (msg, ms) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(U._tt);
    U._tt = setTimeout(() => { t.hidden = true; }, ms || 2600);
  };

  /* downloads: the artifact's downloads capability when present, else a plain link */
  U._dl = null;
  U.initDownloads = async function () {
    try { if (window.claude && window.claude.use) U._dl = await window.claude.use('downloads'); } catch (e) { U._dl = null; }
  };
  U.inFrame = (function () { try { return window.self !== window.top; } catch (e) { return true; } })();
  U.download = async function (filename, data) {
    if (U._dl) {
      try { await U._dl.save({ filename, data }); U.toast('Saved ' + filename); return true; }
      catch (e) {
        if (e && e.code === 'declined') { U.toast('Download cancelled'); return false; }
        U.toast('This view cannot save files (' + ((e && e.code) || 'unavailable') + ')');
        return false;
      }
    }
    if (U.inFrame && window.claude) { U.toast('Saving files is not available in this view'); return false; }
    const blob = data instanceof Blob ? data : new Blob([data]);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    return true;
  };

  /* ---------------- tracker store ----------------
     Shared engineering state: part notes, part status overrides,
     requirement statuses, gate checklists and decisions.
     Uses the artifact's shared db when this page runs as a published
     artifact; otherwise keeps it in this browser. */
  const DOCS = ['notes', 'status', 'reqs', 'gates', 'decisions'];
  const S = (EEG.store = {
    docs: { notes: {}, status: {}, reqs: {}, gates: {}, decisions: {} },
    backend: 'local',
    readOnly: false,
    listeners: [],
    lsKey: 'eegwb.tracker.v1',
    _db: null, _exists: {}, _pending: {}, _inflight: {},
    onChange(fn) { this.listeners.push(fn); },
    _emit(doc) { this.listeners.forEach((fn) => fn(doc)); },
    get(doc, path) {
      let o = this.docs[doc];
      for (const k of path) { if (o == null) return undefined; o = o[k]; }
      return o;
    },
    load() {
      try { const raw = JSON.parse(localStorage.getItem(this.lsKey) || '{}'); DOCS.forEach((d) => { if (raw[d]) this.docs[d] = raw[d]; }); } catch (e) { /* ignore */ }
    },
    _saveLocal() { try { localStorage.setItem(this.lsKey, JSON.stringify(this.docs)); } catch (e) { /* ignore */ } },
    async connect() {
      if (!(window.claude && window.claude.use)) return;
      let db = null;
      try { db = await window.claude.use('db'); } catch (e) { db = null; }
      if (!db) return;
      this._db = db;
      this.backend = 'shared';
      this._emit('*');
      for (const d of DOCS) {
        const ref = db.doc('tracker/' + d);
        ref.onSnapshot((snap) => {
          this._exists[d] = snap.exists;
          if (snap.exists) {
            const data = U.clone(snap.data());
            if (this._pending[d]) U.merge(data, this._pending[d]);
            this.docs[d] = data;
          } else if (Object.keys(this.docs[d] || {}).length && !this.readOnly) {
            this._queue(d, U.clone(this.docs[d]));
          }
          this._saveLocal();
          this._emit(d);
        }, (err) => { console.warn('[store] subscription ended', err && err.code); });
      }
    },
    /* patch: nested object merged into the doc, e.g. {proto: {'FR-01': 'text'}} */
    set(doc, patch) {
      U.merge(this.docs[doc], U.clone(patch));
      this._saveLocal();
      this._emit(doc);
      if (this.backend === 'shared' && !this.readOnly) this._queue(doc, patch);
    },
    _queue(doc, patch) {
      this._pending[doc] = U.merge(this._pending[doc] || {}, U.clone(patch));
      if (!this._inflight[doc]) this._flush(doc);
    },
    async _flush(doc) {
      this._inflight[doc] = true;
      const ref = this._db.doc('tracker/' + doc);
      while (this._pending[doc]) {
        const patch = this._pending[doc];
        this._pending[doc] = null;
        try {
          if (this._exists[doc]) await ref.update(patch);
          else { await ref.set(U.clone(this.docs[doc])); this._exists[doc] = true; }
        } catch (e) {
          const code = e && e.code;
          if (code === 'invalid_argument' && !this._exists[doc]) {
            try { await ref.set(U.clone(this.docs[doc])); this._exists[doc] = true; continue; } catch (e2) { /* fall through */ }
          }
          if (code === 'invalid_argument' || code === 'revoked' || code === 'not_granted') { this.readOnly = true; this._emit('*'); break; }
          if (code === 'unavailable') { await new Promise((r) => setTimeout(r, 400 + Math.random() * 600)); this._pending[doc] = U.merge(patch, this._pending[doc] || {}); continue; }
          console.warn('[store] write failed', code);
          break;
        }
      }
      this._inflight[doc] = false;
    }
  });
})(window.EEG = window.EEG || {});
