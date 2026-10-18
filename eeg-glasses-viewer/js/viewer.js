/* ==========================================================================
   3D viewer: scene, cameras, pose (explode / fold / assembly), labels with
   leader lines, dimensions, measure, section, colour modes and analysis.
   ========================================================================== */
(function (EEG) {
  'use strict';
  let T = null;
  let A = null;
  const XRAY_CATS = new Set(['frame', 'optics']);
  const deg = (d) => (d * Math.PI) / 180;
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#888';

  EEG.initViewer = function (THREE, addons) { T = THREE; A = addons; };

  function Viewer(el, cb) {
    this.el = el;
    this.cb = cb || {};
    this.wrap = el.querySelector('.vp-canvas');
    this.svg = el.querySelector('.vp-svg');
    this.layer = el.querySelector('.vp-labels');
    this.tipEl = el.querySelector('.vp-tip');

    const r = (this.renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }));
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.localClippingEnabled = true;
    r.outputColorSpace = T.SRGBColorSpace;
    this.wrap.appendChild(r.domElement);

    this.scene = new T.Scene();
    const pm = new T.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new A.RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.75;
    this.hemi = new T.HemisphereLight(0xffffff, 0x8a94a6, 0.9);
    this.scene.add(this.hemi);
    const key = new T.DirectionalLight(0xffffff, 1.6); key.position.set(180, 260, 240); this.scene.add(key);
    const fill = new T.DirectionalLight(0xffffff, 0.55); fill.position.set(-260, 80, -120); this.scene.add(fill);

    this.persp = new T.PerspectiveCamera(32, 1, 1, 6000);
    this.ortho = new T.OrthographicCamera(-100, 100, 100, -100, -6000, 6000);
    this.camera = this.persp;
    this.persp.position.set(230, 150, 260);
    this.controls = new A.OrbitControls(this.persp, r.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.14;
    this.controls.screenSpacePanning = true;
    this.controls.addEventListener('change', () => { this.dirty = true; });

    this.grid = new T.GridHelper(400, 40, 0x888888, 0xcccccc);
    this.grid.position.y = -48;
    this.grid.material.transparent = true;
    this.grid.material.opacity = 0.55;
    this.scene.add(this.grid);
    this.fx = new T.Group();
    this.scene.add(this.fx);

    this.display = { labels: 'all', dims: false, xray: false, head: false, ten20: false, cog: false, cavities: false, grid: true, color: 'realistic', issues: false };
    this.explode = 0;
    this.fold = 0;
    this.hidden = new Set();
    this.hiddenCats = new Set();
    this.isolate = null;
    this.selected = null;
    this.hover = null;
    this.assembly = { active: false, step: 0, steps: [] };
    this.tool = null;
    this.measures = [];
    this.mPending = null;
    this.section = { on: false, axis: 'x', pos: 0, flip: false };
    this.plane = new T.Plane(new T.Vector3(1, 0, 0), 0);
    this.issueIds = new Set();
    this.statusOf = (id) => (this.parts[id] && this.parts[id].spec ? this.parts[id].spec.status : 'concept');
    this.anims = [];
    this.parts = {};
    this.labelEls = {};
    this.pool = { dim: [], meas: [], misc: [] };

    this._bindEvents();
    this.refreshTheme();
    this._ro = new ResizeObserver(() => this.resize());
    this._ro.observe(this.wrap);
    this.resize();
    const loop = (t) => { this._frame(t); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  const P = Viewer.prototype;

  /* ---------------- theme ---------------- */
  P.refreshTheme = function () {
    this.colors = {
      accent: css('--accent'), markup: css('--markup'), critical: css('--critical'), ghost: css('--ghost'),
      gridA: css('--grid-a'), gridB: css('--grid-b'), bg: css('--viewport'),
      ax: [css('--ax-x'), css('--ax-y'), css('--ax-z')],
      cat: {}, status: {}, role: {}
    };
    for (const c of EEG.categories) this.colors.cat[c.key] = css('--c' + c.slot);
    EEG.statusList.forEach((s, i) => { this.colors.status[s.key] = css('--st-' + i); });
    for (const k of ['signal', 'ref', 'bias', 'eda', 'aux']) this.colors.role[k] = css('--role-' + k);
    const vis = this.grid.visible;
    this.scene.remove(this.grid);
    this.grid.geometry.dispose();
    this.grid = new T.GridHelper(400, 40, this.colors.gridA, this.colors.gridB);
    this.grid.position.y = -48;
    this.grid.material.transparent = true;
    this.grid.material.opacity = 0.6;
    this.grid.visible = vis;
    this.scene.add(this.grid);
    this.colors.scan = css('--scan');
    if (this.head) this.head.traverse((o) => { if (o.isMesh) o.material.color.set(this.colors.ghost); });
    if (this.scanObj) this.scanObj.children.forEach((m) => m.material.color.set(this.colors.scan));
    if (this.model) { this.applyColors(); this._rebuildFx(); }
    this.dirty = true;
  };

  /* ---------------- model ---------------- */
  P.load = function (ctx, vspec, keepCamera) {
    if (this.model) {
      this.scene.remove(this.model.root);
      this.model.root.traverse((o) => { if (o.geometry && !o.userData.imported) o.geometry.dispose(); if (o.material) o.material.dispose && o.material.dispose(); });
      if (this.head) { this.scene.remove(this.head); this.head.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
      if (this.ten20) { this.scene.remove(this.ten20); this.ten20.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    }
    this.ctx = ctx;
    this.vspec = vspec;
    this.model = { root: ctx.root };
    const byId = {};
    vspec.parts.forEach((p) => { byId[p.id] = p; });
    const imp = this._attachImports(ctx, vspec.imports || {});
    const parts = {};
    for (const id of Object.keys(ctx.parts)) {
      const rec = ctx.parts[id];
      const spec = byId[id];
      if (!spec) console.warn('[viewer] geometry without spec:', id);
      const meshes = [];
      rec.obj.traverse((o) => {
        if (o.isMesh) {
          meshes.push(o);
          o.userData.partId = id;
          o.userData.baseEmissive = o.material.emissive.clone();
          o.userData.baseEI = o.material.emissiveIntensity;
        }
      });
      const side = spec ? spec.side : 'C';
      const sg = side === 'L' ? 1 : side === 'R' ? -1 : 0;
      const e = (spec && spec.explode) || {};
      parts[id] = { id, spec: spec || { id, name: id, cat: 'frame', qty: 1, mass: 0 }, obj: rec.obj, group: rec.group, cavity: rec.cavity, clash: rec.clash, cell: rec.cell,
        meshes, ev: new T.Vector3((e.out || 0) * sg, e.up || 0, e.fwd || 0), f: 0, imp: imp[id] || null };
    }
    vspec.parts.forEach((p) => { if (!p.bomOnly && !parts[p.id]) console.warn('[viewer] spec without geometry:', p.id); });
    this.parts = parts;
    this.scene.add(ctx.root);
    ctx.root.updateMatrixWorld(true);
    for (const p of Object.values(parts)) this._partMetrics(p);
    this.head = EEG.geo.buildHead(ctx, this.colors.ghost);
    this.scene.add(this.head);
    this._buildTen20();
    this._buildContacts();
    this._buildDims();
    this._buildCavities();
    this._buildLabels();
    this.selected = this.parts[this.selected] ? this.selected : null;
    this.assembly.steps = vspec.steps || [];
    this.applyAll();
    this.analysis = this.analyze();
    this._rebuildFx();
    if (!keepCamera) this.setView('iso', true);
    this.dirty = true;
  };

  P.applyAll = function () {
    this.applyPose();
    this.applyVisibility();
    this.applyColors();
    this.applyXray();
    this.applyHighlight();
    this.applyClipping();
    this.applyDisplay();
  };

  /* ---------------- imported CAD ----------------
     Each record (EEG.imp) carries file geometries and an alignment matrix in
     the assembly frame (world, as the STL export) or the part's group frame.
     Replace: procedural meshes are dropped and the CAD becomes the part.
     Overlay: CAD is added for comparison and left out of packaging/clash. */
  P._attachImports = function (ctx, map) {
    const out = {};
    for (const id of Object.keys(map)) {
      const rec = map[id], pr = ctx.parts[id];
      if (!pr || !rec || !rec.geoms || !rec.matrix) continue;
      const obj = pr.obj;
      const proc = [];
      obj.traverse((o) => { if (o.isMesh) proc.push(o); });
      const inv = new T.Matrix4().copy(obj.matrixWorld).invert();
      const box = new T.Box3(), tmp = new T.Box3(), m4 = new T.Matrix4(), kinds = {};
      for (const m of proc) {
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        box.union(tmp.copy(m.geometry.boundingBox).applyMatrix4(m4.multiplyMatrices(inv, m.matrixWorld)));
        kinds[m.userData.kind] = (kinds[m.userData.kind] || 0) + 1;
      }
      const kind = Object.keys(kinds).sort((a, b) => kinds[b] - kinds[a])[0] || 'default';
      const replace = rec.mode !== 'overlay';
      if (replace) for (const m of proc) { m.parent.remove(m); m.geometry.dispose(); m.material.dispose(); }
      const base = inv.clone();
      if (rec.frame === 'group') base.multiply(ctx.groups[pr.group].matrixWorld);
      for (const g of rec.geoms) {
        const m = new T.Mesh(g, EEG.geo.mat(kind));
        Object.assign(m.userData, { kind, imported: true, base, overlay: !replace, noCheck: !replace });
        m.matrixAutoUpdate = false;
        m.matrix.multiplyMatrices(base, rec.matrix);
        m.userData.partBox = exactBox(g, m.matrix);
        obj.add(m);
      }
      obj.updateMatrixWorld(true);
      out[id] = { rec, kind, procBox: box.isEmpty() ? null : box };
    }
    return out;
  };
  /* Label anchor, size and mass centre (rest pose). CAD that replaces a part
     and is a closed solid contributes its volume centroid to the CoM. */
  P._partMetrics = function (p) {
    const box = this.worldBox(p, new T.Box3());
    p.c0 = p.obj.worldToLocal(box.getCenter(new T.Vector3()));
    p.size0 = box.getSize(new T.Vector3()).length();
    p.cm = p.c0;
    if (p.imp && p.imp.rec.mode !== 'overlay' && p.imp.rec.closed) {
      const m = p.meshes.find((x) => x.userData.imported);
      if (m) p.cm = p.imp.rec.centroid.clone().applyMatrix4(m.matrix);
    }
  };
  /* World AABB of a part's own meshes, expanded into `box`: same as
     Box3.expandByObject, minus the selection box and comparison overlays. */
  P.worldBox = function (p, box) {
    const tmp = new T.Box3();
    p.obj.updateMatrixWorld(true);
    for (const m of p.meshes) {
      if (m.userData.overlay) continue;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      box.union(tmp.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld));
    }
    return box;
  };
  P.updateImportPose = function (id) {
    const p = this.parts[id];
    if (!p || !p.imp) return;
    for (const m of p.meshes) if (m.userData.imported) { m.matrix.multiplyMatrices(m.userData.base, p.imp.rec.matrix); m.userData.partBox = exactBox(m.geometry, m.matrix); }
    this.ctx.root.updateMatrixWorld(true);
    this._updateSelBox();
    this.dirty = true;
  };
  P.refreshPart = function (id) {
    const p = this.parts[id];
    if (!p) return;
    this.withPose({ explode: 0, fold: 0 }, () => this._partMetrics(p));
    this._remeasure = true;
  };
  /* Procedural envelope of a part in world (rest pose), even when replaced. */
  P.envelopeBox = function (id) {
    const p = this.parts[id];
    if (!p) return null;
    return this.withPose({ explode: 0, fold: 0 }, () => (p.imp && p.imp.procBox ? p.imp.procBox.clone() : this.partLocalBox(p, p.obj)).applyMatrix4(p.obj.matrixWorld));
  };
  /* World ← alignment frame for a part import (rest pose). */
  P.alignFrame = function (id, frame) {
    const p = this.parts[id];
    if (!p || frame !== 'group') return new T.Matrix4();
    return this.withPose({ explode: 0, fold: 0 }, () => this.ctx.groups[p.group].matrixWorld.clone());
  };
  P.importDims = function (id) {
    const p = this.parts[id];
    if (!p || !p.imp) return null;
    const box = new T.Box3();
    for (const m of p.meshes) if (m.userData.partBox) box.union(m.userData.partBox);
    return { cad: box.getSize(new T.Vector3()), env: p.imp.procBox ? p.imp.procBox.getSize(new T.Vector3()) : null };
  };
  /* Exact vertex bounds of an imported mesh in its part's frame, so the
     packaging and clash boxes are not inflated by the alignment rotation. */
  function exactBox(geo, m4) {
    const a = geo.attributes.position.array, e = m4.elements, b = new T.Box3();
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < a.length; i += 3) {
      const x = a[i], y = a[i + 1], z = a[i + 2];
      const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14];
      if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; if (Z < z0) z0 = Z; if (Z > z1) z1 = Z;
    }
    return b.set(new T.Vector3(x0, y0, z0), new T.Vector3(x1, y1, z1));
  }

  /* ---------------- head scan ---------------- */
  P.setScan = function (rec) {
    if (this.scanObj) { this.scene.remove(this.scanObj); this.scanObj.children.forEach((m) => m.material.dispose()); this.scanObj = null; }
    this.scan = rec || null;
    if (rec) {
      const g = new T.Group();
      g.name = 'scan';
      g.matrixAutoUpdate = false;
      for (const geo of rec.geoms) {
        const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color: this.colors.scan, roughness: 0.85, metalness: 0, side: rec.orient < 0 ? T.BackSide : T.FrontSide }));
        m.userData.scan = true;
        g.add(m);
      }
      this.scene.add(g);
      this.scanObj = g;
      this.updateScan();
    }
    this.applyClipping();
    this.applyDisplay();
  };
  P.updateScan = function () {
    const s = this.scan, g = this.scanObj;
    if (!s || !g) return;
    g.matrix.copy(s.matrix);
    g.matrixWorldNeedsUpdate = true;
    const op = s.opacity == null ? 0.6 : s.opacity;
    g.children.forEach((m) => { m.material.transparent = op < 0.99; m.material.opacity = op; m.material.depthWrite = op >= 0.99; m.material.needsUpdate = true; });
    this.applyDisplay();
  };
  /* Model-side landmarks the scan is aligned to: nasion at the schematic
     nose bridge, ear tops under the temple bend at the frame-to-ear distance. */
  P.landmarkTargets = function () {
    const ctx = this.ctx, h = ctx.head, prm = ctx.p;
    return this.withPose({ explode: 0, fold: 0 }, () => {
      const y = ctx.groups.templeL.localToWorld(earLocal(ctx, 'L')).y;
      const z = -prm.earDist, hw = h.halfWidthAt(y, z);
      return [new T.Vector3(0, 12, h.noseZ(0, 12)), new T.Vector3(hw, y, z), new T.Vector3(-hw, y, z)];
    });
  };
  P.setLandmarks = function (pts) {
    pts = pts || [];
    const was = (this.landmarks || []).length;
    this.landmarks = pts;
    if (pts.length || was) this._rebuildFx();
  };

  /* ---------------- pose ---------------- */
  P.applyPose = function () {
    const ctx = this.ctx;
    if (!ctx) return;
    const asm = this.assembly.active;
    const eg = asm ? 0 : this.explode;
    for (const k of ['L', 'R']) {
      const g = ctx.groups['temple' + k], u = g.userData;
      const ge = ctx.groupExplode['temple' + k];
      g.position.set(u.base.x + ge[0] * eg, u.base.y + ge[1] * eg, u.base.z + ge[2] * eg);
      g.rotation.y = u.s * (deg(this.fold) - u.splay);
    }
    const re = ctx.groupExplode.rear;
    ctx.groups.rear.position.set(re[0] * eg, re[1] * eg, re[2] * eg);
    for (const p of Object.values(this.parts)) {
      const f = asm ? p.f : this.explode;
      p.obj.position.copy(p.ev).multiplyScalar(f);
    }
    ctx.root.updateMatrixWorld(true);
    this.dirty = true;
  };
  P.setExplode = function (v) { this.explode = v; this.applyPose(); this.applyDisplay(); };
  P.setFold = function (v) { this.fold = v; this.applyPose(); this.applyVisibility(); this.applyDisplay(); };
  P.animateExplode = function (to, ms) {
    const from = this.explode, t0 = performance.now(), d = ms || 900;
    this.anims = this.anims.filter((a) => a.kind !== 'explode');
    this.anims.push({ kind: 'explode', step: (t) => {
      const u = Math.min(1, (t - t0) / d), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      this.explode = from + (to - from) * e;
      this.applyPose(); this.applyDisplay();
      if (this.cb.onExplode) this.cb.onExplode(this.explode);
      return u < 1;
    } });
  };

  /* assembly mode */
  P.stepOf = function (id) {
    const s = this.assembly.steps;
    for (let i = 0; i < s.length; i++) if (s[i].parts.indexOf(id) >= 0) return i;
    return 0;
  };
  P.setAssembly = function (active, step) {
    this.assembly.active = active;
    const n = this.assembly.steps.length;
    this.assembly.step = Math.max(0, Math.min(n - 1, step || 0));
    const k = this.assembly.step;
    for (const p of Object.values(this.parts)) p.f = this.stepOf(p.id) < k ? 0 : 1.5;
    const cur = active ? (this.assembly.steps[k] || { parts: [] }).parts : [];
    const t0 = performance.now();
    this.anims = this.anims.filter((a) => a.kind !== 'asm');
    if (active) {
      this.anims.push({ kind: 'asm', step: (t) => {
        const u = Math.min(1, (t - t0) / 850), e = 1 - Math.pow(1 - u, 3);
        cur.forEach((id) => { if (this.parts[id]) this.parts[id].f = 1.5 * (1 - e); });
        this.applyPose();
        return u < 1;
      } });
    }
    this.applyPose();
    this.applyVisibility();
    this.applyHighlight();
    this.applyDisplay();
  };

  /* ---------------- visibility / colours / x-ray / highlight ---------------- */
  P.applyVisibility = function () {
    const asm = this.assembly.active;
    this.pickables = [];
    for (const p of Object.values(this.parts)) {
      let v = !this.hidden.has(p.id) && !this.hiddenCats.has(p.spec.cat);
      if (this.isolate) v = v && this.isolate.has(p.id);
      if (asm) v = v && this.stepOf(p.id) <= this.assembly.step;
      p.obj.visible = v;
      if (v) p.meshes.forEach((m) => this.pickables.push(m));
    }
    if (this.ctx) this.ctx.groups.rear.visible = this.fold < 1;
    if (this.ctx && this.fold >= 1) this.pickables = this.pickables.filter((m) => this.parts[m.userData.partId].group !== 'rear');
    this.dirty = true;
  };
  P.applyColors = function () {
    const mode = this.display.color;
    for (const p of Object.values(this.parts)) {
      let col = null;
      if (mode === 'category') col = this.colors.cat[p.spec.cat];
      else if (mode === 'status') col = this.colors.status[this.statusOf(p.id)] || this.colors.status.concept;
      if (this.display.issues && this.issueIds.has(p.id)) col = this.colors.critical;
      for (const m of p.meshes) {
        const b = EEG.geo.MATS[m.userData.kind] || EEG.geo.MATS.default;
        const c = col || (m.userData.overlay ? this.colors.markup : null);
        if (c) { m.material.color.set(c); m.material.metalness = 0.05; m.material.roughness = 0.62; }
        else { m.material.color.setHex(b.color); m.material.metalness = b.metalness || 0; m.material.roughness = b.roughness == null ? 0.6 : b.roughness; }
      }
    }
    this.dirty = true;
  };
  P.applyXray = function () {
    for (const p of Object.values(this.parts)) {
      const x = this.display.xray && XRAY_CATS.has(p.spec.cat);
      for (const m of p.meshes) {
        const b = EEG.geo.MATS[m.userData.kind] || EEG.geo.MATS.default;
        const base = Math.min(b.opacity == null ? 1 : b.opacity, m.userData.overlay ? 0.45 : 1);
        const see = !!b.transparent || !!m.userData.overlay;
        m.material.transparent = x || see;
        m.material.opacity = x ? Math.min(0.13, base) : base;
        m.material.depthWrite = !x && !see;
        m.renderOrder = x ? 2 : 0;
        m.material.needsUpdate = true;
      }
    }
    this.dirty = true;
  };
  P.applyHighlight = function () {
    const acc = new T.Color(this.colors.accent);
    for (const p of Object.values(this.parts)) {
      const sel = p.id === this.selected, hov = p.id === this.hover;
      for (const m of p.meshes) {
        if (sel || hov) { m.material.emissive.copy(acc); m.material.emissiveIntensity = sel ? 0.5 : 0.25; }
        else { m.material.emissive.copy(m.userData.baseEmissive); m.material.emissiveIntensity = m.userData.baseEI; }
      }
    }
    this._updateSelBox();
    this.dirty = true;
  };
  P.applyClipping = function () {
    const s = this.section;
    const n = new T.Vector3(s.axis === 'x' ? 1 : 0, s.axis === 'y' ? 1 : 0, s.axis === 'z' ? 1 : 0);
    if (s.flip) n.negate();
    this.plane.normal.copy(n);
    this.plane.constant = -(s.flip ? -s.pos : s.pos);
    const planes = s.on ? [this.plane] : null;
    const apply = (root) => root && root.traverse((o) => { if (o.isMesh && o.material) { o.material.clippingPlanes = planes; o.material.needsUpdate = true; } });
    apply(this.ctx && this.ctx.root);
    apply(this.head);
    apply(this.scanObj);
    if (this.planeHelper) this.planeHelper.visible = s.on;
    if (s.on) this._placePlaneHelper();
    this.dirty = true;
  };
  P.setSection = function (patch) { Object.assign(this.section, patch); this.applyClipping(); };
  P.sectionRange = function () {
    const b = this.modelBox();
    const k = this.section.axis;
    return [Math.floor(b.min[k]) - 2, Math.ceil(b.max[k]) + 2];
  };

  P.setDisplay = function (patch) {
    const prev = Object.assign({}, this.display);
    Object.assign(this.display, patch);
    if (patch.color !== undefined || patch.issues !== undefined) this.applyColors();
    if (patch.xray !== undefined) this.applyXray();
    if (patch.color !== undefined || patch.issues !== undefined || patch.xray !== undefined) this.applyHighlight();
    if (prev.labels !== this.display.labels) this._remeasure = true;
    this.applyDisplay();
  };
  P.applyDisplay = function () {
    const d = this.display;
    const rest = this.explode < 0.01 && this.fold < 0.5 && !this.assembly.active;
    if (this.head) this.head.visible = d.head;
    if (this.ten20) this.ten20.visible = d.ten20;
    if (this.contactGrp) Object.values(this.contactGrp).forEach((g) => { g.visible = d.ten20; });
    (this.dimObjs || []).forEach((o) => { o.visible = d.dims && rest; });
    (this.cavObjs || []).forEach((o) => { o.visible = d.cavities; });
    if (this.cogObj) this.cogObj.visible = d.cog && rest;
    const scanOn = !!(this.scanObj && this.scan && this.scan.visible !== false);
    if (this.scanObj) this.scanObj.visible = scanOn;
    if (this.gapObj) this.gapObj.visible = d.ten20 && rest && scanOn;
    this.grid.visible = d.grid && !d.head && !scanOn;
    this.dirty = true;
  };

  /* ---------------- selection ---------------- */
  P.select = function (id, focus) {
    this.selected = id && this.parts[id] ? id : null;
    this.applyHighlight();
    if (focus && this.selected) this.focusPart(this.selected);
    if (this.cb.onSelect) this.cb.onSelect(this.selected);
  };
  P._updateSelBox = function () {
    if (this.selBox) { this.selBox.parent && this.selBox.parent.remove(this.selBox); this.selBox.geometry.dispose(); this.selBox = null; }
    if (!this.selected) return;
    const p = this.parts[this.selected];
    const b = this.partLocalBox(p, p.obj);
    if (b.isEmpty()) return;
    const geo = new T.EdgesGeometry(new T.BoxGeometry(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z));
    const ls = new T.LineSegments(geo, new T.LineBasicMaterial({ color: this.colors.markup, depthTest: false, transparent: true, opacity: 0.9 }));
    ls.position.copy(b.getCenter(new T.Vector3()));
    ls.renderOrder = 30;
    ls.userData.box = b.clone();
    p.obj.add(ls);
    this.selBox = ls;
  };
  P.partLocalBox = function (p, frameObj, forCheck) {
    frameObj.updateMatrixWorld(true);
    const inv = new T.Matrix4().copy(frameObj.matrixWorld).invert();
    const box = new T.Box3(), tmp = new T.Box3(), m4 = new T.Matrix4();
    for (const m of p.meshes) {
      if (forCheck && m.userData.noCheck) continue;
      if (m.userData.partBox) { box.union(tmp.copy(m.userData.partBox).applyMatrix4(m4.multiplyMatrices(inv, p.obj.matrixWorld))); continue; }
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      tmp.copy(m.geometry.boundingBox).applyMatrix4(m4.multiplyMatrices(inv, m.matrixWorld));
      box.union(tmp);
    }
    return box;
  };
  P.partDims = function (id) {
    const p = this.parts[id];
    if (!p) return null;
    const b = this.partLocalBox(p, p.obj);
    if (b.isEmpty()) return null;
    const s = b.getSize(new T.Vector3());
    return { x: s.x, y: s.y, z: s.z };
  };

  /* ---------------- cameras ---------------- */
  P.modelBox = function () {
    const b = new T.Box3();
    for (const p of Object.values(this.parts)) if (p.obj.visible && (p.group !== 'rear' || this.fold < 1)) b.expandByObject(p.obj);
    if (b.isEmpty()) b.set(new T.Vector3(-70, -40, -150), new T.Vector3(70, 40, 10));
    return b;
  };
  P.setView = function (name, instant, withScan) {
    const b = this.modelBox();
    if (withScan && this.scanObj && this.scanObj.visible) { this.scanObj.updateMatrixWorld(true); b.union(new T.Box3().setFromObject(this.scanObj)); }
    const c = b.getCenter(new T.Vector3());
    const r = b.getSize(new T.Vector3()).length() / 2;
    const dirs = { iso: [0.62, 0.42, 0.66], front: [0, 0.0001, 1], back: [0, 0.0001, -1], top: [0, 1, 0.0008], left: [1, 0.0001, 0], right: [-1, 0.0001, 0], under: [0, -1, 0.0008] };
    const d = new T.Vector3().fromArray(dirs[name] || dirs.iso).normalize();
    const dist = r / Math.sin(deg(this.persp.fov / 2)) * 0.9;
    this._flyTo(c, c.clone().addScaledVector(d, dist), instant);
  };
  P.focusPart = function (id) {
    const p = this.parts[id];
    if (!p) return;
    const c = p.obj.localToWorld(p.c0.clone());
    const cam = this.camera;
    const dir = cam.position.clone().sub(this.controls.target).normalize();
    const dist = Math.max(45, p.size0 * 3.2);
    this._flyTo(c, c.clone().addScaledVector(dir, dist));
  };
  P._flyTo = function (target, pos, instant) {
    const cam = this.camera;
    if (this.camera.isOrthographicCamera) {
      const dist = pos.distanceTo(target);
      const h = dist * Math.tan(deg(this.persp.fov / 2));
      this._orthoHalfH = h;
      this.ortho.zoom = 1;
      this.resize();
    }
    if (instant) { cam.position.copy(pos); this.controls.target.copy(target); cam.lookAt(target); this.controls.update(); this.dirty = true; return; }
    const p0 = cam.position.clone(), t0 = this.controls.target.clone(), s = performance.now();
    this.anims = this.anims.filter((a) => a.kind !== 'cam');
    this.anims.push({ kind: 'cam', step: (t) => {
      const u = Math.min(1, (t - s) / 600), e = 1 - Math.pow(1 - u, 3);
      cam.position.lerpVectors(p0, pos, e);
      this.controls.target.lerpVectors(t0, target, e);
      this.controls.update();
      return u < 1;
    } });
  };
  P.setOrtho = function (on) {
    const from = this.camera, to = on ? this.ortho : this.persp;
    if (from === to) return;
    to.position.copy(from.position);
    to.quaternion.copy(from.quaternion);
    if (on) {
      const dist = from.position.distanceTo(this.controls.target);
      this._orthoHalfH = dist * Math.tan(deg(this.persp.fov / 2));
      this.ortho.zoom = 1;
    } else {
      const h = this._orthoHalfH / (this.ortho.zoom || 1);
      const dist = h / Math.tan(deg(this.persp.fov / 2));
      const dir = from.position.clone().sub(this.controls.target).normalize();
      to.position.copy(this.controls.target).addScaledVector(dir, dist);
    }
    this.camera = to;
    this.controls.object = to;
    this.resize();
    this.controls.update();
    this.dirty = true;
  };
  P.resize = function () {
    const w = this.wrap.clientWidth || 1, h = this.wrap.clientHeight || 1;
    this.width = w; this.height = h;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = w + 'px';
    this.renderer.domElement.style.height = h + 'px';
    this.persp.aspect = w / h;
    this.persp.updateProjectionMatrix();
    const hh = this._orthoHalfH || 120;
    this.ortho.left = (-hh * w) / h; this.ortho.right = (hh * w) / h; this.ortho.top = hh; this.ortho.bottom = -hh;
    this.ortho.updateProjectionMatrix();
    this.svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    this.dirty = true;
  };

  /* ---------------- events ---------------- */
  P._bindEvents = function () {
    const dom = this.renderer.domElement;
    this.ray = new T.Raycaster();
    let down = null;
    dom.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
    dom.addEventListener('pointerup', (e) => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      down = null;
      if (moved > 5) return;
      if (this.tool === 'landmark') { const h = this.pick(e, 'scan'); if (h && this.cb.onLandmark) this.cb.onLandmark(h.point.clone()); return; }
      if (this.tool === 'measure') { const h = this.pick(e, 'measure'); if (h) this._measureClick(h.point.clone()); return; }
      const hit = this.pick(e);
      this.select(hit ? hit.object.userData.partId : null);
    });
    dom.addEventListener('dblclick', (e) => { const hit = this.pick(e); if (hit) this.focusPart(hit.object.userData.partId); });
    let raf = 0, last = null;
    dom.addEventListener('pointermove', (e) => {
      last = e;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (e.buttons) { this._setHover(null); return; }
        const hit = this.pick(last);
        this._setHover(hit ? hit.object.userData.partId : null, last);
      });
    });
    dom.addEventListener('pointerleave', () => this._setHover(null));
  };
  /* mode: parts (default) | measure (parts + visible scan) | scan (scan only) */
  P.pick = function (e, mode) {
    const scan = this.scanObj && this.scanObj.visible ? this.scanObj.children : [];
    const list = mode === 'scan' ? scan : mode === 'measure' ? (this.pickables || []).concat(scan) : this.pickables || [];
    if (!list.length) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new T.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    let hits = this.ray.intersectObjects(list, false);
    if (this.section.on) hits = hits.filter((h) => this.plane.distanceToPoint(h.point) >= 0);
    if (!hits.length) return null;
    if (this.display.xray) {
      const solid = hits.find((h) => { const p = this.parts[h.object.userData.partId]; return !p || !XRAY_CATS.has(p.spec.cat); });
      if (solid) return solid;
    }
    return hits[0];
  };
  P._setHover = function (id, e) {
    if (id !== this.hover) { this.hover = id; this.applyHighlight(); }
    const t = this.tipEl;
    if (!id || !e) { t.hidden = true; return; }
    const p = this.parts[id];
    const rect = this.el.getBoundingClientRect();
    t.innerHTML = '<b>' + this.cb.partCode(id) + '</b> ' + EEG.util.esc(p.spec.name);
    t.hidden = false;
    t.style.transform = 'translate(' + (e.clientX - rect.left + 14) + 'px,' + (e.clientY - rect.top + 12) + 'px)';
  };

  /* ---------------- measure ---------------- */
  P.setTool = function (tool) {
    this.tool = tool;
    this.mPending = null;
    this.renderer.domElement.style.cursor = tool === 'measure' || tool === 'landmark' ? 'crosshair' : '';
    this._rebuildFx();
  };
  P._measureClick = function (pt) {
    if (!this.mPending) { this.mPending = pt; }
    else { this.measures.push({ a: this.mPending, b: pt }); this.mPending = null; if (this.cb.onMeasure) this.cb.onMeasure(this.measures); }
    this._rebuildFx();
  };
  P.clearMeasures = function () { this.measures = []; this.mPending = null; this._rebuildFx(); if (this.cb.onMeasure) this.cb.onMeasure(this.measures); };
  P.removeMeasure = function (i) { this.measures.splice(i, 1); this._rebuildFx(); if (this.cb.onMeasure) this.cb.onMeasure(this.measures); };

  /* ---------------- fx (measure lines, cog, plane) ---------------- */
  P._rebuildFx = function () {
    while (this.fx.children.length) { const o = this.fx.children.pop(); o.traverse((c) => { if (c.geometry) c.geometry.dispose(); }); }
    const lm = () => new T.LineBasicMaterial({ color: this.colors.markup, depthTest: false, transparent: true });
    const dot = (p, r) => { const m = new T.Mesh(new T.SphereGeometry(r || 1.1, 14, 10), new T.MeshBasicMaterial({ color: this.colors.markup, depthTest: false, transparent: true })); m.position.copy(p); m.renderOrder = 40; this.fx.add(m); };
    for (const m of this.measures) {
      const g = new T.BufferGeometry().setFromPoints([m.a, m.b]);
      const l = new T.Line(g, lm()); l.renderOrder = 40; this.fx.add(l);
      dot(m.a); dot(m.b);
    }
    if (this.mPending) dot(this.mPending, 1.4);
    // scan landmarks
    for (const l of this.landmarks || []) {
      const m = new T.Mesh(new T.SphereGeometry(1.8, 16, 12), new T.MeshBasicMaterial({ color: this.colors.accent, depthTest: false, transparent: true }));
      m.position.copy(l.p); m.renderOrder = 42; this.fx.add(m);
    }
    // electrode-to-scan gap lines (rest pose)
    this.gapObj = null;
    const cs = this.analysis && this.analysis.contactSource === 'scan' ? this.analysis.contacts.filter((c) => c.hit) : [];
    if (cs.length) {
      const g = new T.Group();
      const pts = [];
      cs.forEach((c) => pts.push(c.p, c.hit));
      const ls = new T.LineSegments(new T.BufferGeometry().setFromPoints(pts), lm()); ls.renderOrder = 36; g.add(ls);
      cs.forEach((c) => { const d = new T.Mesh(new T.SphereGeometry(0.7, 10, 8), new T.MeshBasicMaterial({ color: this.colors.markup, depthTest: false, transparent: true })); d.position.copy(c.hit); d.renderOrder = 36; g.add(d); });
      this.fx.add(g);
      this.gapObj = g;
    }
    // centre of mass
    this.cogObj = null;
    if (this.analysis && this.analysis.cog) {
      const g = new T.Group();
      const c = this.analysis.cog;
      const s = new T.Mesh(new T.SphereGeometry(2, 18, 12), new T.MeshBasicMaterial({ color: this.colors.markup, depthTest: false, transparent: true }));
      s.renderOrder = 41; g.add(s);
      const pts = [[-9, 0, 0], [9, 0, 0], [0, -9, 0], [0, 9, 0], [0, 0, -9], [0, 0, 9]].map((v) => new T.Vector3().fromArray(v));
      const ls = new T.LineSegments(new T.BufferGeometry().setFromPoints(pts), lm()); ls.renderOrder = 41; g.add(ls);
      g.position.copy(c);
      const sup = this.analysis.supports;
      if (sup) {
        const sp = [sup.nose, sup.earL, sup.earR];
        sp.forEach((v) => { const d = new T.Mesh(new T.OctahedronGeometry(1.8), new T.MeshBasicMaterial({ color: this.colors.accent, depthTest: false, transparent: true })); d.position.copy(v).sub(c); d.renderOrder = 41; g.add(d); });
        const ll = new T.LineSegments(new T.BufferGeometry().setFromPoints([sup.nose.clone().sub(c), sup.earL.clone().sub(c), sup.nose.clone().sub(c), sup.earR.clone().sub(c)]), new T.LineDashedMaterial({ color: this.colors.accent, depthTest: false, transparent: true, dashSize: 3, gapSize: 2 }));
        ll.computeLineDistances(); ll.renderOrder = 41; g.add(ll);
      }
      this.fx.add(g);
      this.cogObj = g;
    }
    // section plane
    const pg = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: this.colors.accent, transparent: true, opacity: 0.08, side: T.DoubleSide, depthWrite: false }));
    this.fx.add(pg);
    this.planeHelper = pg;
    pg.visible = this.section.on;
    if (this.section.on) this._placePlaneHelper();
    this.applyDisplay();
  };
  P._placePlaneHelper = function () {
    const pg = this.planeHelper;
    if (!pg) return;
    const b = this.modelBox(), c = b.getCenter(new T.Vector3()), s = b.getSize(new T.Vector3());
    const ax = this.section.axis;
    pg.rotation.set(0, 0, 0);
    if (ax === 'x') { pg.rotation.y = Math.PI / 2; pg.scale.set(s.z + 20, s.y + 20, 1); pg.position.set(this.section.pos, c.y, c.z); }
    if (ax === 'y') { pg.rotation.x = Math.PI / 2; pg.scale.set(s.x + 20, s.z + 20, 1); pg.position.set(c.x, this.section.pos, c.z); }
    if (ax === 'z') { pg.scale.set(s.x + 20, s.y + 20, 1); pg.position.set(c.x, c.y, this.section.pos); }
  };

  /* ---------------- static overlays built per model ---------------- */
  P._buildDims = function () {
    this.dimObjs = [];
    for (const d of this.ctx.dims) {
      const g = this.ctx.groups[d.group];
      const on = d.o.clone().normalize();
      const a2 = d.a.clone().add(d.o), b2 = d.b.clone().add(d.o);
      const dir = b2.clone().sub(a2).normalize();
      const pts = [
        d.a.clone().addScaledVector(on, 1.5), a2.clone().addScaledVector(on, 2),
        d.b.clone().addScaledVector(on, 1.5), b2.clone().addScaledVector(on, 2),
        a2, b2,
        a2, a2.clone().addScaledVector(dir, 3).addScaledVector(on, 1.1), a2, a2.clone().addScaledVector(dir, 3).addScaledVector(on, -1.1),
        b2, b2.clone().addScaledVector(dir, -3).addScaledVector(on, 1.1), b2, b2.clone().addScaledVector(dir, -3).addScaledVector(on, -1.1)
      ];
      const ls = new T.LineSegments(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: this.colors.markup, depthTest: false, transparent: true }));
      ls.renderOrder = 25;
      ls.userData.dim = { mid: a2.clone().add(b2).multiplyScalar(0.5), text: d.label + ' ' + d.a.distanceTo(d.b).toFixed(1) };
      g.add(ls);
      this.dimObjs.push(ls);
    }
  };
  P._buildCavities = function () {
    this.cavObjs = [];
    for (const c of this.ctx.cavities) {
      const g = this.ctx.groups[c.group];
      const size = [c.max[0] - c.min[0], c.max[1] - c.min[1], c.max[2] - c.min[2]];
      const ls = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(size[0], size[1], size[2])), new T.LineDashedMaterial({ color: this.colors.accent, dashSize: 1.5, gapSize: 1, depthTest: false, transparent: true }));
      ls.computeLineDistances();
      ls.position.set((c.min[0] + c.max[0]) / 2, (c.min[1] + c.max[1]) / 2, (c.min[2] + c.max[2]) / 2);
      ls.renderOrder = 24;
      ls.userData.cav = c;
      g.add(ls);
      this.cavObjs.push(ls);
    }
  };
  P._buildTen20 = function () {
    const h = this.ctx.head;
    this.ten20 = new T.Group();
    this.ten20Pts = [];
    const mat = new T.MeshBasicMaterial({ color: this.colors.ghost, transparent: true, opacity: 0.9 });
    for (const [name, r, az] of EEG.geo.TEN20) {
      const p = h.tenTwenty(r, az);
      const m = new T.Mesh(new T.SphereGeometry(1.3, 10, 8), mat);
      m.position.copy(p);
      this.ten20.add(m);
      const n = new T.Vector3((p.x - h.cx) / (h.rx * h.rx), (p.y - h.cy) / (h.ry * h.ry), (p.z - h.cz) / (h.rz * h.rz)).normalize();
      this.ten20Pts.push({ name, p, n });
    }
    this.scene.add(this.ten20);
  };
  P._buildContacts = function () {
    this.contactGrp = {};
    this.contactPts = [];
    for (const id of Object.keys(this.ctx.contacts)) {
      const c = this.ctx.contacts[id];
      const spec = this.parts[id] && this.parts[id].spec;
      if (!spec || !spec.electrode) continue;
      const role = spec.electrode.role;
      const g = this.contactGrp[c.group] || (this.contactGrp[c.group] = new T.Group());
      if (!g.parent) this.ctx.groups[c.group].add(g);
      const m = new T.Mesh(new T.SphereGeometry(1.7, 14, 10), new T.MeshBasicMaterial({ color: this.colors.role[role] || this.colors.accent, depthTest: false, transparent: true }));
      m.position.copy(c.p);
      m.renderOrder = 35;
      g.add(m);
      this.contactPts.push({ id, ch: spec.electrode.ch, role, obj: m });
    }
  };

  /* ---------------- labels ---------------- */
  P._buildLabels = function () {
    this.layer.innerHTML = '';
    this.labelEls = {};
    const esc = EEG.util.esc;
    for (const p of Object.values(this.parts)) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'lbl';
      el.dataset.id = p.id;
      el.innerHTML = '<i style="background:var(--c' + EEG.util.cat(p.spec.cat).slot + ')"></i><b>' + esc(p.id) + '</b><span>' + esc(p.spec.name) + '</span>';
      el.addEventListener('click', () => this.select(p.id));
      this.layer.appendChild(el);
      this.labelEls[p.id] = { el, w: 0, h: 0, last: null };
    }
    this.pool = { dim: [], misc: [] };
    this._remeasure = true;
  };
  P._poolEl = function (kind, i, cls) {
    const arr = this.pool[kind];
    if (!arr[i]) { const d = document.createElement('div'); d.className = cls; this.layer.appendChild(d); arr[i] = d; }
    return arr[i];
  };
  P._measureLabels = function () {
    for (const id of Object.keys(this.labelEls)) {
      const L = this.labelEls[id];
      L.el.hidden = false;
      L.el.style.transform = 'translate(-9999px,-9999px)';
      L.w = L.el.offsetWidth; L.h = L.el.offsetHeight;
    }
    this._remeasure = false;
  };
  P.project = function (v) {
    const p = v.clone().project(this.camera);
    return { x: ((p.x + 1) / 2) * this.width, y: ((1 - p.y) / 2) * this.height, z: p.z, ok: p.z > -1 && p.z < 1 };
  };
  P._layout = function () {
    if (!this.ctx) return;
    const firstL = this.labelEls[Object.keys(this.labelEls)[0]];
    if (this._remeasure || (firstL && firstL.w === 0 && this.width > 50)) this._measureLabels();
    const W = this.width, H = this.height, d = this.display;
    const safe = { x0: 8, y0: 58, x1: W - 8, y1: H - 74 };
    let lead = '', dots = '';
    const placed = [];
    const overlaps = (r) => {
      for (const q of placed) if (r.x < q.x + q.w + 4 && r.x + r.w + 4 > q.x && r.y < q.y + q.h + 3 && r.y + r.h + 3 > q.y) return true;
      return false;
    };
    const mc = this.project(this.modelBox().getCenter(new T.Vector3()));
    const items = [];
    const wp = new T.Vector3();
    for (const p of Object.values(this.parts)) {
      const L = this.labelEls[p.id];
      if (!L) continue;
      const show = p.obj.visible && d.labels !== 'off' && (d.labels === 'all' || p.id === this.selected);
      if (!show) { L.el.hidden = true; continue; }
      wp.copy(p.c0); p.obj.localToWorld(wp);
      const s = this.project(wp);
      if (!s.ok || s.x < -40 || s.x > W + 40 || s.y < -40 || s.y > H + 40) { L.el.hidden = true; continue; }
      const prio = (p.id === this.selected ? 1000 : 0) + (p.id === this.hover ? 500 : 0) + EEG.util.cat(p.spec.cat).prio * 10 + Math.min(9, p.size0 / 10);
      items.push({ p, L, s, prio });
    }
    items.sort((a, b) => b.prio - a.prio);
    const offs = [0, 22, -22, 45, -45, 70, -70, 100, -100, 140, -140, 180];
    const dists = [30, 54, 82, 116, 156];
    for (const it of items) {
      let dx = it.s.x - mc.x, dy = it.s.y - mc.y;
      const len = Math.hypot(dx, dy);
      if (len < 2) { dx = 0.7; dy = -0.7; } else { dx /= len; dy /= len; }
      const cands = [];
      if (it.L.last) cands.push(it.L.last);
      for (const dist of dists) for (const o of offs) cands.push([dist, o]);
      let found = null;
      for (const [dist, o] of cands) {
        const a = deg(o), cx = dx * Math.cos(a) - dy * Math.sin(a), cy = dx * Math.sin(a) + dy * Math.cos(a);
        const lx = it.s.x + cx * dist, ly = it.s.y + cy * dist;
        const r = { x: cx >= 0 ? lx : lx - it.L.w, y: ly - it.L.h / 2, w: it.L.w, h: it.L.h };
        if (r.x < safe.x0 || r.y < safe.y0 || r.x + r.w > safe.x1 || r.y + r.h > safe.y1) continue;
        if (overlaps(r)) continue;
        found = { r, cx, ly, key: [dist, o] };
        break;
      }
      if (!found && it.p.id === this.selected) {
        const r = { x: Math.min(safe.x1 - it.L.w, Math.max(safe.x0, it.s.x + 24)), y: Math.min(safe.y1 - it.L.h, Math.max(safe.y0, it.s.y - 40)), w: it.L.w, h: it.L.h };
        found = { r, cx: 1, ly: r.y + r.h / 2, key: null };
      }
      if (!found) { it.L.el.hidden = true; it.L.last = null; continue; }
      placed.push(found.r);
      it.L.last = found.key;
      it.L.el.hidden = false;
      it.L.el.classList.toggle('is-sel', it.p.id === this.selected);
      it.L.el.style.transform = 'translate(' + found.r.x.toFixed(1) + 'px,' + found.r.y.toFixed(1) + 'px)';
      const ex = found.cx >= 0 ? found.r.x : found.r.x + found.r.w;
      lead += 'M' + it.s.x.toFixed(1) + ' ' + it.s.y.toFixed(1) + 'L' + ex.toFixed(1) + ' ' + found.ly.toFixed(1);
      dots += 'M' + (it.s.x - 2).toFixed(1) + ' ' + it.s.y.toFixed(1) + 'a2 2 0 1 0 4 0a2 2 0 1 0 -4 0';
    }

    // dimension, measurement, bbox, 10-20, contact, cog labels
    let mi = 0;
    const misc = (text, v, cls) => {
      const s = this.project(v);
      const el = this._poolEl('misc', mi++, 'tag');
      if (!s.ok) { el.hidden = true; return; }
      el.className = 'tag ' + (cls || '');
      el.textContent = text;
      el.hidden = false;
      el.style.transform = 'translate(' + s.x.toFixed(1) + 'px,' + s.y.toFixed(1) + 'px) translate(-50%,-50%)';
    };
    for (const o of this.dimObjs || []) if (o.visible) misc(o.userData.dim.text, o.localToWorld(o.userData.dim.mid.clone()), 'tag-dim');
    this.measures.forEach((m, i) => {
      const dv = m.b.clone().sub(m.a);
      misc('M' + (i + 1) + ' ' + dv.length().toFixed(2) + ' mm', m.a.clone().add(m.b).multiplyScalar(0.5), 'tag-dim');
    });
    if (this.selBox && this.selBox.userData.box) {
      const b = this.selBox.userData.box, o = this.selBox.parent;
      const sz = b.getSize(new T.Vector3());
      misc('X ' + sz.x.toFixed(1), o.localToWorld(new T.Vector3((b.min.x + b.max.x) / 2, b.min.y, b.max.z)), 'tag-box');
      misc('Y ' + sz.y.toFixed(1), o.localToWorld(new T.Vector3(b.max.x, (b.min.y + b.max.y) / 2, b.max.z)), 'tag-box');
      misc('Z ' + sz.z.toFixed(1), o.localToWorld(new T.Vector3(b.max.x, b.min.y, (b.min.z + b.max.z) / 2)), 'tag-box');
    }
    if (d.ten20 && this.head && this.ten20Pts) {
      const camDir = new T.Vector3();
      for (const t of this.ten20Pts) {
        camDir.copy(this.camera.position).sub(t.p).normalize();
        if (this.camera.isOrthographicCamera) camDir.set(0, 0, 1).applyQuaternion(this.camera.quaternion);
        if (camDir.dot(t.n) > 0.15) misc(t.name, t.p, 'tag-1020');
      }
    }
    if (d.ten20) for (const c of this.contactPts || []) if (this.parts[c.id].obj.visible) misc(c.ch, c.obj.localToWorld(new T.Vector3(0, 4.5, 0)), 'tag-ch role-' + c.role);
    for (const l of this.landmarks || []) misc(l.name, l.p.clone().add(new T.Vector3(0, 5, 0)), 'tag-box');
    if (this.cogObj && this.cogObj.visible && this.analysis) {
      const a = this.analysis;
      misc('CoM · nose ' + Math.round(a.noseFrac * 100) + ' % · ears ' + Math.round((1 - a.noseFrac) * 100) + ' %', a.cog.clone().add(new T.Vector3(0, 12, 0)), 'tag-dim');
    }
    for (let i = mi; i < this.pool.misc.length; i++) this.pool.misc[i].hidden = true;

    // axis triad
    const q = this.camera.quaternion.clone().invert();
    const o = { x: 40, y: H - 92 };
    let ax = '';
    const names = ['X', 'Y', 'Z'];
    [new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1)].forEach((v, i) => {
      v.applyQuaternion(q);
      ax += '<line x1="' + o.x + '" y1="' + o.y + '" x2="' + (o.x + v.x * 24).toFixed(1) + '" y2="' + (o.y - v.y * 24).toFixed(1) + '" stroke="' + this.colors.ax[i] + '" stroke-width="2" stroke-linecap="round"/>' +
        '<text x="' + (o.x + v.x * 32).toFixed(1) + '" y="' + (o.y - v.y * 32 + 4).toFixed(1) + '" fill="' + this.colors.ax[i] + '" text-anchor="middle">' + names[i] + '</text>';
    });
    if (this.grid.visible) ax += '<text class="gridnote" x="' + (o.x - 22) + '" y="' + (o.y + 36) + '">grid 10 mm</text>';
    this.svg.innerHTML = '<path class="lead" d="' + lead + '"/><path class="dot" d="' + dots + '"/><g class="triad">' + ax + '</g>';
  };

  /* ---------------- frame loop ---------------- */
  P._frame = function (t) {
    if (this.anims.length) { this.anims = this.anims.filter((a) => a.step(t)); this.dirty = true; }
    if (this.controls.update()) this.dirty = true;
    if (!this.dirty) return;
    this.dirty = false;
    this.renderer.render(this.scene, this.camera);
    this._layout();
  };

  /* ---------------- pose helper for analysis ---------------- */
  P.withPose = function (pose, fn) {
    const saved = { e: this.explode, f: this.fold, a: this.assembly.active, pf: Object.values(this.parts).map((p) => p.f) };
    this.explode = pose.explode || 0;
    this.fold = pose.fold || 0;
    this.assembly.active = false;
    this.applyPose();
    let out;
    try { out = fn(); } finally {
      this.explode = saved.e; this.fold = saved.f; this.assembly.active = saved.a;
      Object.values(this.parts).forEach((p, i) => { p.f = saved.pf[i]; });
      this.applyPose();
    }
    return out;
  };

  /* ---------------- analysis ---------------- */
  P.analyze = function () {
    const ctx = this.ctx, prm = ctx.p, head = ctx.head;
    const res = this.withPose({ explode: 0, fold: 0 }, () => {
      const out = { parts: {}, cavities: [], clashes: [], contacts: [] };
      let m = 0, mL = 0, mR = 0, extra = 0;
      const c = new T.Vector3();
      for (const p of Object.values(this.parts)) {
        const mass = (p.spec.mass || 0) * (p.spec.qty || 1);
        const w = p.obj.localToWorld((p.cm || p.c0).clone());
        m += mass;
        c.addScaledVector(w, mass);
        if (w.x > 0.5) mL += mass; else if (w.x < -0.5) mR += mass; else { mL += mass / 2; mR += mass / 2; }
      }
      for (const s of this.vspec.parts) if (s.bomOnly && ['Consumable', 'Reference instrument', 'Accessory'].indexOf(s.sub) < 0) extra += (s.mass || 0) * (s.qty || 1);
      out.cog = m > 0 ? c.multiplyScalar(1 / m) : new T.Vector3();
      out.mass = m + extra;
      out.massL = mL; out.massR = mR;
      // supports
      const noseIds = Object.keys(ctx.contacts).filter((id) => { const s = this.parts[id] && this.parts[id].spec.electrode; return s && /^Nose/.test(s.site); });
      const nose = new T.Vector3();
      noseIds.forEach((id) => { const k = ctx.contacts[id]; nose.add(ctx.groups[k.group].localToWorld(k.p.clone())); });
      if (noseIds.length) nose.multiplyScalar(1 / noseIds.length);
      const earL = ctx.groups.templeL.localToWorld(earLocal(ctx, 'L'));
      const earR = ctx.groups.templeR.localToWorld(earLocal(ctx, 'R'));
      const zEar = (earL.z + earR.z) / 2;
      out.supports = { nose, earL, earR };
      out.noseFrac = Math.max(0, Math.min(1.2, (out.cog.z - zEar) / (nose.z - zEar)));
      out.bendZ = zEar;
      // packaging
      for (const cav of ctx.cavities) {
        const g = ctx.groups[cav.group];
        for (const p of Object.values(this.parts)) {
          if (p.cavity !== cav.id) continue;
          const b = this.partLocalBox(p, g, true);
          const cl = [b.min.x - cav.min[0], cav.max[0] - b.max.x, b.min.y - cav.min[1], cav.max[1] - b.max.y, b.min.z - cav.min[2], cav.max[2] - b.max.z];
          const axes = { x: Math.min(cl[0], cl[1]), y: Math.min(cl[2], cl[3]), z: Math.min(cl[4], cl[5]) };
          const min = Math.min(axes.x, axes.y, axes.z);
          out.cavities.push({ cavity: cav, id: p.id, axes, min, status: min < -1e-4 ? 'fail' : min < 0.3 - 1e-4 ? 'tight' : 'ok' });
        }
      }
      // clashes (AABB, same group, internal parts)
      const byGroup = {};
      for (const p of Object.values(this.parts)) if (p.clash) (byGroup[p.group] = byGroup[p.group] || []).push({ p, b: this.partLocalBox(p, ctx.groups[p.group], true) });
      for (const list of Object.values(byGroup)) {
        for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
          const a = list[i].b, b = list[j].b;
          const ox = Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x);
          const oy = Math.min(a.max.y, b.max.y) - Math.max(a.min.y, b.min.y);
          const oz = Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z);
          if (ox > 0.05 && oy > 0.05 && oz > 0.05) out.clashes.push({ a: list[i].p.id, b: list[j].p.id, depth: Math.min(ox, oy, oz) });
        }
      }
      // electrode contact: ray along the contact normal to a loaded head scan, else the schematic head
      const scan = this.scan && this.scan.use !== false && this.scan.matrix ? this.scan : null;
      out.contactSource = scan ? 'scan' : 'schematic';
      for (const id of Object.keys(ctx.contacts)) {
        const k = ctx.contacts[id];
        const spec = this.parts[id] && this.parts[id].spec;
        if (!spec || !spec.electrode) continue;
        const grp = ctx.groups[k.group];
        const w = grp.localToWorld(k.p.clone());
        let gap, hit = null;
        if (scan) {
          const r = EEG.imp.rayGap(scan, w, k.n.clone().transformDirection(grp.matrixWorld));
          gap = r ? r.gap : null;
          hit = r ? r.point : null;
        } else if (/^Nose/.test(spec.electrode.site)) gap = (w.z - head.noseZ(w.x, w.y)) * 0.6;
        else gap = head.gap(w);
        const status = gap == null || gap > 2 ? 'fail' : gap > 0.4 ? 'tight' : gap < -3 ? 'tight' : 'ok';
        out.contacts.push({ id, ch: spec.electrode.ch, role: spec.electrode.role, site: spec.electrode.site, gap, status, p: w, hit });
      }
      return out;
    });
    // folded envelope
    res.folded = this.withPose({ explode: 0, fold: 86 }, () => {
      const b = new T.Box3();
      for (const p of Object.values(this.parts)) if (p.group !== 'rear') this.worldBox(p, b);
      const s = b.getSize(new T.Vector3());
      return { x: s.x, y: s.y, z: s.z };
    });
    res.assembled = this.withPose({ explode: 0, fold: 0 }, () => {
      const b = new T.Box3();
      for (const p of Object.values(this.parts)) this.worldBox(p, b);
      const s = b.getSize(new T.Vector3());
      return { x: s.x, y: s.y, z: s.z };
    });
    // fit
    const t = ctx.temple;
    res.fit = {
      splayDeg: (t.L.splay * 180) / Math.PI,
      bendBehindEar: -res.bendZ - prm.earDist,
      frameWidth: ctx.info.frameWidth,
      framePD: ctx.info.framePD,
      decentration: (ctx.info.framePD - prm.PD) / 2,
      widthRatio: ctx.info.frameWidth / prm.headBreadth
    };
    const ids = new Set();
    res.cavities.filter((c) => c.status === 'fail').forEach((c) => ids.add(c.id));
    res.clashes.forEach((c) => { ids.add(c.a); ids.add(c.b); });
    this.issueIds = ids;
    this.analysis = res;
    return res;
  };
  function G_KOFF() { return EEG.geo.KOFF; }
  /* Where the temple rests on the ear (temple-local): bottom of the temple at the bend. */
  function earLocal(ctx, k) {
    const es = ctx.info.earSupport && ctx.info.earSupport[k];
    return es ? es.clone() : new T.Vector3((k === 'L' ? 1 : -1) * G_KOFF(), -2, -ctx.p.lenBend);
  }

  /* ---------------- exports ---------------- */
  P.snapshot = function () {
    this.renderer.render(this.scene, this.camera);
    this._layout();
    const dpr = this.renderer.getPixelRatio();
    const W = this.width, H = this.height;
    const cv = document.createElement('canvas');
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const g = cv.getContext('2d');
    g.fillStyle = this.colors.bg;
    g.fillRect(0, 0, cv.width, cv.height);
    g.drawImage(this.renderer.domElement, 0, 0, cv.width, cv.height);
    g.scale(dpr, dpr);
    const lead = this.svg.querySelector('path.lead');
    if (lead) { g.strokeStyle = css('--ink-2'); g.lineWidth = 1; g.stroke(new Path2D(lead.getAttribute('d'))); }
    const font = getComputedStyle(document.body).fontFamily;
    const drawBox = (el, bg, fg, border) => {
      const r = el.getBoundingClientRect(), base = this.layer.getBoundingClientRect();
      const x = r.left - base.left, y = r.top - base.top;
      g.fillStyle = bg; g.strokeStyle = border; g.lineWidth = 1;
      g.beginPath(); g.rect(x + 0.5, y + 0.5, r.width - 1, r.height - 1); g.fill(); g.stroke();
      g.fillStyle = fg; g.font = '600 11px ' + font; g.textBaseline = 'middle';
      const text = el.classList.contains('lbl') ? el.querySelector('b').textContent + '  ' + el.querySelector('span').textContent : el.textContent;
      g.fillText(text, x + (el.classList.contains('lbl') ? 16 : 6), y + r.height / 2);
    };
    this.layer.querySelectorAll('.lbl:not([hidden])').forEach((el) => drawBox(el, css('--panel'), css('--ink'), css('--line')));
    this.layer.querySelectorAll('.tag:not([hidden])').forEach((el) => drawBox(el, css('--panel'), css('--markup'), css('--markup')));
    return new Promise((res) => cv.toBlob((b) => res(b), 'image/png'));
  };
  P.exportSTL = function (code, slug) {
    const exp = new A.STLExporter();
    const files = {};
    const all = new T.Group();
    const helpers = [];
    this.ctx.root.traverse((o) => { if (o.isMesh && (!o.userData.partId || o.userData.overlay)) helpers.push(o); });
    if (this.selBox) helpers.push(this.selBox);
    const parents = helpers.map((o) => o.parent);
    helpers.forEach((o) => o.parent.remove(o));
    const restore = () => helpers.forEach((o, i) => parents[i].add(o));
    return this.withPose({ explode: 0, fold: 0 }, () => {
      try {
      for (const p of Object.values(this.parts)) {
        if (!p.obj.visible) continue;
        const dv = exp.parse(p.obj, { binary: true });
        files[code + '-' + p.id + '-' + slug(p.spec.name) + '.stl'] = new Uint8Array(dv.buffer);
      }
      const dvAll = exp.parse(this.ctx.root, { binary: true });
      files[code + '-assembly.stl'] = new Uint8Array(dvAll.buffer);
      files['README.txt'] = new TextEncoder().encode(
        'EEG glasses ' + code + ' — STL export (assembled pose, millimetres).\n' +
        'Axes: +X wearer left, +Y up, +Z forward; origin at frame-front centre.\n' +
        'Procedural envelopes for packaging and keep-out studies, not manufacturing geometry.\n' +
        (Object.values(this.parts).some((p) => p.imp && p.imp.rec.mode !== 'overlay')
          ? 'Parts with imported CAD (replace mode) are exported as the aligned CAD: ' + Object.values(this.parts).filter((p) => p.imp && p.imp.rec.mode !== 'overlay').map((p) => p.id).join(', ') + '.\n' : ''));
      all.clear();
      return files;
      } finally { restore(); }
    });
  };

  EEG.Viewer = Viewer;
})(window.EEG = window.EEG || {});
