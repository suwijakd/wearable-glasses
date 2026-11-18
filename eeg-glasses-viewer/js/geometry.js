/* ==========================================================================
   Procedural geometry for both variants.
   Coordinates in mm. +X = wearer's left, +Y = up, +Z = forward (out of the
   face). Origin = centre of the frame front at lens-centre height.
   Groups: front (tilted by pantoscopic angle), templeL / templeR (origin at
   the hinge pivot), rear (prototype strap and battery pod).
   ========================================================================== */
(function (EEG) {
  'use strict';
  const G = (EEG.geo = {});
  let T = null;
  let A = null;
  const KOFF = 1.25; // hinge knuckle radius: pivot sits this far inboard of the temple's inner face

  G.MATS = {
    tr90:      { color: 0x25292f, roughness: 0.5 },
    pa12:      { color: 0x80868f, roughness: 0.85 },
    pa12d:     { color: 0x5c626b, roughness: 0.85 },
    tpe:       { color: 0x2f343b, roughness: 0.92 },
    pcabs:     { color: 0x3b4048, roughness: 0.6 },
    lens:      { color: 0xa9d3ef, roughness: 0.05, transparent: true, opacity: 0.3 },
    pcb:       { color: 0x1f6b3c, roughness: 0.5 },
    pcbdark:   { color: 0x163a29, roughness: 0.5 },
    chip:      { color: 0x1b1c1f, roughness: 0.35, metalness: 0.2 },
    can:       { color: 0xb9bcc1, roughness: 0.32, metalness: 0.85 },
    ceramic:   { color: 0xd9d2c3, roughness: 0.6 },
    gold:      { color: 0xd6a63c, roughness: 0.28, metalness: 1.0 },
    agcl:      { color: 0xb1afa8, roughness: 0.6, metalness: 0.35 },
    csil:      { color: 0x3c3e42, roughness: 0.75 },
    steel:     { color: 0xb6bbc1, roughness: 0.3, metalness: 1.0 },
    nisilver:  { color: 0xd0d0c7, roughness: 0.3, metalness: 1.0 },
    cell:      { color: 0xc8ccd2, roughness: 0.35, metalness: 0.7 },
    flex:      { color: 0xc9781e, roughness: 0.45 },
    wire:      { color: 0x2b2d31, roughness: 0.6 },
    strap:     { color: 0x353c47, roughness: 0.95 },
    silicone:  { color: 0x2d3137, roughness: 0.8 },
    siliconep: { color: 0x5d636d, roughness: 0.8 },
    magnet:    { color: 0x8e939a, roughness: 0.4, metalness: 0.9 },
    led:       { color: 0xf2f6ff, roughness: 0.2, emissive: 0x4f8cff, emissiveIntensity: 0.6 },
    ledg:      { color: 0x6fe08a, roughness: 0.2, emissive: 0x1f8f3a, emissiveIntensity: 0.5 },
    pipe:      { color: 0xe6edf5, roughness: 0.1, transparent: true, opacity: 0.75 },
    default:   { color: 0x999999, roughness: 0.6 }
  };

  G.init = function (THREE, addons) { T = THREE; A = addons; };
  G.KOFF = KOFF;

  /* ---------------- helpers ---------------- */
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const toV = (p) => (p.isVector3 ? p : V(p[0], p[1], p[2]));
  const deg = (d) => (d * Math.PI) / 180;
  const qFrom = (from, dir) => new T.Quaternion().setFromUnitVectors(from, dir.clone().normalize());

  function mat(kind) {
    const d = G.MATS[kind] || G.MATS.default;
    const m = new T.MeshStandardMaterial({
      color: d.color, roughness: d.roughness == null ? 0.6 : d.roughness, metalness: d.metalness || 0,
      transparent: !!d.transparent, opacity: d.opacity == null ? 1 : d.opacity, side: T.DoubleSide
    });
    if (d.emissive) { m.emissive = new T.Color(d.emissive); m.emissiveIntensity = d.emissiveIntensity || 1; }
    return m;
  }
  function mesh(geom, kind) {
    const m = new T.Mesh(geom, mat(kind));
    m.userData.kind = kind;
    return m;
  }
  G.mat = mat;
  function rboxGeom(w, h, d, r) {
    const rr = Math.min(r == null ? 0.3 : r, Math.min(w, h, d) / 2 - 0.01);
    if (rr < 0.05) return new T.BoxGeometry(w, h, d);
    return new A.RoundedBoxGeometry(w, h, d, 3, rr);
  }
  function box(parent, kind, x0, x1, y0, y1, z0, z1, r) {
    const m = mesh(rboxGeom(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), r), kind);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    parent.add(m);
    return m;
  }
  function cyl(parent, kind, r, h, axis, x, y, z, seg) {
    const g = new T.CylinderGeometry(r, r, h, seg || 24);
    if (axis === 'x') g.rotateZ(Math.PI / 2);
    else if (axis === 'z') g.rotateX(Math.PI / 2);
    const m = mesh(g, kind);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function cylAlong(parent, kind, r, p0, p1, seg) {
    p0 = toV(p0); p1 = toV(p1);
    const dir = p1.clone().sub(p0);
    const m = mesh(new T.CylinderGeometry(r, r, dir.length(), seg || 16), kind);
    m.position.copy(p0).add(p1).multiplyScalar(0.5);
    m.quaternion.copy(qFrom(V(0, 1, 0), dir));
    parent.add(m);
    return m;
  }
  function ellipsoid(parent, kind, rx, ry, rz, x, y, z) {
    const m = mesh(new T.SphereGeometry(1, 28, 18), kind);
    m.scale.set(rx, ry, rz);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function curveOf(pts) {
    const c = new T.CatmullRomCurve3(pts.map(toV));
    c.curveType = 'centripetal';
    return c;
  }
  function tube(parent, kind, pts, r, segs, caps) {
    const curve = curveOf(pts);
    const m = mesh(new T.TubeGeometry(curve, segs || 64, r, 12, false), kind);
    parent.add(m);
    if (caps) {
      const a = mesh(new T.SphereGeometry(r, 14, 10), kind); a.position.copy(curve.getPoint(0)); parent.add(a);
      const b = mesh(new T.SphereGeometry(r, 14, 10), kind); b.position.copy(curve.getPoint(1)); parent.add(b);
    }
    return m;
  }
  /* Rectangular section swept along a curve: w along `up`, t across. */
  function sweepGeom(pts, w, t, upHint, segs) {
    const curve = curveOf(pts);
    segs = segs || 64;
    const up = toV(upHint).normalize();
    const pos = [];
    const idx = [];
    const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    const rings = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const p = curve.getPointAt(u);
      const tan = curve.getTangentAt(u);
      const wd = up.clone().sub(tan.clone().multiplyScalar(up.dot(tan))).normalize();
      const nd = V(0, 0, 0).crossVectors(tan, wd).normalize();
      rings.push(corners.map(([a, b]) => p.clone().addScaledVector(wd, (a * w) / 2).addScaledVector(nd, (b * t) / 2)));
    }
    for (let k = 0; k < 4; k++) {
      const base = pos.length / 3;
      for (let i = 0; i <= segs; i++) {
        const c0 = rings[i][k], c1 = rings[i][(k + 1) % 4];
        pos.push(c0.x, c0.y, c0.z, c1.x, c1.y, c1.z);
      }
      for (let i = 0; i < segs; i++) {
        const a = base + i * 2, b = a + 1, c = a + 2, d = a + 3;
        idx.push(a, c, b, b, c, d);
      }
    }
    for (const ri of [0, segs]) {
      const base = pos.length / 3;
      rings[ri].forEach((c) => pos.push(c.x, c.y, c.z));
      if (ri === 0) idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
      else idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  function sweep(parent, kind, pts, w, t, up, segs) {
    const m = mesh(sweepGeom(pts, w, t, up, segs), kind);
    parent.add(m);
    return m;
  }
  function superPts(a, b, n, cx, cy, seg, taper) {
    const pts = [];
    for (let i = 0; i < seg; i++) {
      const th = (i / seg) * Math.PI * 2;
      const c = Math.cos(th), s = Math.sin(th);
      let x = a * Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
      const y = b * Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
      if (taper && y < 0) x *= 1 - taper * (-y / b);
      pts.push(new T.Vector2(cx + x, cy + y));
    }
    return pts;
  }
  function ringGeom(outer, inner, depth, bevel) {
    const shape = new T.Shape(outer);
    shape.holes.push(new T.Path(inner));
    const d = Math.max(0.2, depth - 2 * bevel);
    const g = new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 2, curveSegments: 8 });
    g.translate(0, 0, -d / 2);
    return g;
  }
  function helixGeom(r, len, turns, wire) {
    const curve = new T.Curve();
    curve.getPoint = function (t, target) {
      const a = t * turns * Math.PI * 2;
      return (target || V(0, 0, 0)).set(r * Math.cos(a), r * Math.sin(a), t * len);
    };
    return new T.TubeGeometry(curve, Math.round(turns * 20), wire, 6, false);
  }
  /* A sub-group whose local +Z points along `dir`, placed at `origin`. */
  function frameAt(parent, origin, dir) {
    const g = new T.Group();
    g.position.copy(toV(origin));
    g.quaternion.copy(qFrom(V(0, 0, 1), toV(dir)));
    parent.add(g);
    return g;
  }

  /* ---------------- head model (schematic) ---------------- */
  G.headModel = function (p) {
    const rx = p.headBreadth / 2, ry = 115, rz = p.headLength / 2;
    const cx = 0, cy = 10, cz = -12.5 - rz;
    const h = {
      rx, ry, rz, cx, cy, cz,
      halfWidthAt(y, z) { const q = 1 - ((y - cy) / ry) ** 2 - ((z - cz) / rz) ** 2; return q > 0 ? rx * Math.sqrt(q) : 0; },
      frontZAt(x, y) { const q = 1 - (x / rx) ** 2 - ((y - cy) / ry) ** 2; return q > 0 ? cz + rz * Math.sqrt(q) : cz; },
      gap(pt) {
        const f = Math.sqrt(((pt.x - cx) / rx) ** 2 + ((pt.y - cy) / ry) ** 2 + ((pt.z - cz) / rz) ** 2);
        const d = Math.hypot(pt.x - cx, pt.y - cy, pt.z - cz);
        return d * (1 - 1 / f);
      },
      /* Schematic nose: ridge z, half-width and depth by height. */
      noseRow(y) {
        const rows = [[14, 6, -12, 3], [0, 9, -5, 6], [-10, 11, 0, 10], [-22, 15, 7, 16], [-31, 17, 8, 19]];
        if (y >= rows[0][0]) return rows[0];
        for (let i = 0; i < rows.length - 1; i++) {
          const a = rows[i], b = rows[i + 1];
          if (y <= a[0] && y >= b[0]) {
            const t = (a[0] - y) / (a[0] - b[0]);
            return [y, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
          }
        }
        return rows[rows.length - 1];
      },
      noseZ(x, y) { const r = h.noseRow(y); const u = Math.min(1, Math.abs(x) / r[1]); return r[2] - r[3] * Math.pow(u, 1.6); },
      /* Point on the cranium along a ray from the EEG centre (for 10–20 marks). */
      tenTwenty(r, az) {
        const th = deg(r * 90), ph = deg(az);
        const d = V(Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph));
        const o = V(0, 40, cz);
        const oc = V((o.x - cx) / rx, (o.y - cy) / ry, (o.z - cz) / rz);
        const dd = V(d.x / rx, d.y / ry, d.z / rz);
        const a = dd.dot(dd), b = 2 * oc.dot(dd), c = oc.dot(oc) - 1;
        const t = (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a);
        return o.addScaledVector(d, t);
      }
    };
    return h;
  };

  G.TEN20 = [
    ['Nz', 1.2, 0], ['Fpz', 1, 0], ['Fp1', 1, 18], ['Fp2', 1, -18], ['AF7', 1, 36], ['AF8', 1, -36], ['F7', 1, 54], ['F8', 1, -54],
    ['FT7', 1, 72], ['FT8', 1, -72], ['T7', 1, 90], ['T8', 1, -90], ['TP7', 1, 108], ['TP8', 1, -108], ['P7', 1, 126], ['P8', 1, -126],
    ['PO7', 1, 144], ['PO8', 1, -144], ['O1', 1, 162], ['O2', 1, -162], ['Oz', 1, 180],
    ['F9', 1.2, 54], ['F10', 1.2, -54], ['FT9', 1.2, 72], ['FT10', 1.2, -72], ['T9', 1.2, 90], ['T10', 1.2, -90], ['TP9', 1.2, 108], ['TP10', 1.2, -108],
    ['AFz', 0.75, 0], ['Fz', 0.5, 0], ['F3', 0.64, 39], ['F4', 0.64, -39], ['FCz', 0.25, 0], ['Cz', 0, 0], ['C3', 0.5, 90], ['C4', 0.5, -90],
    ['CPz', 0.25, 180], ['Pz', 0.5, 180], ['P3', 0.64, 141], ['P4', 0.64, -141]
  ];

  /* ---------------- build context ---------------- */
  function Ctx(variant, p) {
    this.v = variant;
    this.isProto = variant === 'proto';
    this.p = p;
    this.parts = {};
    this.groups = {};
    this.cavities = [];
    this.dims = [];
    this.contacts = {};
    this.info = {};
    this.tip = {};
    this.root = new T.Group();
    for (const n of ['front', 'templeL', 'templeR', 'rear']) {
      const g = new T.Group();
      g.name = n;
      this.groups[n] = g;
      this.root.add(g);
    }
    this.groupExplode = { front: [0, 0, 0], templeL: [30, 0, -12], templeR: [-30, 0, -12], rear: [0, -6, -45] };
  }
  Ctx.prototype.part = function (id, group, opts) {
    const g = new T.Group();
    g.name = id;
    g.userData.partId = id;
    this.parts[id] = Object.assign({ obj: g, group: group, cavity: null, clash: false }, opts || {});
    this.groups[group].add(g);
    return g;
  };
  Ctx.prototype.cavity = function (id, name, group, x0, x1, y0, y1, z0, z1) {
    this.cavities.push({ id, name, group, min: [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)], max: [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)] });
  };
  Ctx.prototype.dim = function (group, a, b, o, label) { this.dims.push({ group, a: toV(a), b: toV(b), o: toV(o), label }); };
  Ctx.prototype.contact = function (id, group, p, n) { this.contacts[id] = { group, p: toV(p).clone(), n: toV(n).clone().normalize() }; };

  /* ---------------- lofted / swept shape helpers ---------------- */
  const smooth = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
  /* Rounded rectangle in (d, y): ri on the d0 (skin) side, ro on the d1 (outer) side. CCW. */
  function rrectPts(d0, d1, y0, y1, ri, ro, seg) {
    const w = d1 - d0, h = y1 - y0;
    seg = seg || 6;
    ri = Math.max(0.02, Math.min(ri, h / 2 - 0.01, w - 0.06));
    ro = Math.max(0.02, Math.min(ro, h / 2 - 0.01, w - ri - 0.01));
    const pts = [];
    const arc = (cx, cy, r, a0, a1) => { for (let i = 0; i <= seg; i++) { const a = a0 + ((a1 - a0) * i) / seg; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } };
    arc(d1 - ro, y1 - ro, ro, 0, Math.PI / 2);
    arc(d0 + ri, y1 - ri, ri, Math.PI / 2, Math.PI);
    arc(d0 + ri, y0 + ri, ri, Math.PI, 1.5 * Math.PI);
    arc(d1 - ro, y0 + ro, ro, 1.5 * Math.PI, 2 * Math.PI);
    return pts;
  }
  /* Loft a section function along z. toXYZ maps (d, y, z) to local coordinates. */
  function loftGeom(zs, secFn, toXYZ) {
    const rings = zs.map((z) => secFn(z).map(([d, y]) => toXYZ(d, y, z)));
    const n = rings[0].length;
    const pos = [], idx = [];
    rings.forEach((r) => r.forEach((v) => pos.push(v[0], v[1], v[2])));
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) {
      const a = i * n + j, b = i * n + ((j + 1) % n), c = a + n, d = b + n;
      idx.push(a, c, b, b, c, d);
    }
    [[0, false], [rings.length - 1, true]].forEach(([ri, flip]) => {
      const r = rings[ri];
      const cen = [0, 0, 0];
      r.forEach((v) => { cen[0] += v[0] / n; cen[1] += v[1] / n; cen[2] += v[2] / n; });
      const ci = pos.length / 3;
      pos.push(cen[0], cen[1], cen[2]);
      const base = pos.length / 3;
      r.forEach((v) => pos.push(v[0], v[1], v[2]));
      for (let j = 0; j < n; j++) { const a = base + j, b = base + ((j + 1) % n); if (flip) idx.push(ci, a, b); else idx.push(ci, b, a); }
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  /* Round tube whose radius goes from r0 to r1 along the curve. */
  function tubeVarGeom(pts, r0, r1, segs, radial) {
    const curve = curveOf(pts);
    segs = segs || 80; radial = radial || 18;
    const fr = curve.computeFrenetFrames(segs, false);
    const pos = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs, p = curve.getPointAt(u), r = r0 + (r1 - r0) * u;
      const N = fr.normals[i], B = fr.binormals[i];
      for (let j = 0; j <= radial; j++) {
        const a = (j / radial) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        pos.push(p.x + r * (c * N.x + s * B.x), p.y + r * (c * N.y + s * B.y), p.z + r * (c * N.z + s * B.z));
      }
    }
    for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j, b = a + 1, c = a + radial + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return { geom: g, curve };
  }
  /* Smooth shading across coincident vertices (extrusions are non-indexed).
     Each geometry group (extrusion caps vs. sides) is smoothed on its own, so the
     flat faces keep clean normals and only the bevels and walls are rounded. */
  function smoothNormals(g) {
    const pos = g.attributes.position, n = pos.count, index = g.index;
    const keys = new Array(n), acc = new Map(), grp = new Int16Array(n);
    if (!index) (g.groups || []).forEach((gr, gi) => { for (let i = gr.start; i < Math.min(n, gr.start + gr.count); i++) grp[i] = gi; });
    for (let i = 0; i < n; i++) keys[i] = grp[i] + ':' + Math.round(pos.getX(i) * 100) + ',' + Math.round(pos.getY(i) * 100) + ',' + Math.round(pos.getZ(i) * 100);
    const a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0), ab = V(0, 0, 0), ac = V(0, 0, 0);
    const tris = index ? index.count / 3 : n / 3;
    for (let t = 0; t < tris; t++) {
      const i0 = index ? index.getX(3 * t) : 3 * t, i1 = index ? index.getX(3 * t + 1) : 3 * t + 1, i2 = index ? index.getX(3 * t + 2) : 3 * t + 2;
      a.fromBufferAttribute(pos, i0); b.fromBufferAttribute(pos, i1); c.fromBufferAttribute(pos, i2);
      ab.subVectors(b, a); ac.subVectors(c, a); ab.cross(ac);
      for (const vi of [i0, i1, i2]) { const v = acc.get(keys[vi]) || [0, 0, 0]; v[0] += ab.x; v[1] += ab.y; v[2] += ab.z; acc.set(keys[vi], v); }
    }
    const out = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = acc.get(keys[i]), l = Math.hypot(v[0], v[1], v[2]) || 1;
      out[3 * i] = v[0] / l; out[3 * i + 1] = v[1] / l; out[3 * i + 2] = v[2] / l;
    }
    g.setAttribute('normal', new T.BufferAttribute(out, 3));
    return g;
  }

  /* ---------------- frame geometry info ----------------
     The front is one molded piece: a continuous outline with a flat brow
     line across the bridge, endpieces that flare out to meet the temples,
     a keyhole bridge underside and two lens openings. Rim widths scale from
     the rim-face parameter (brow 1.3×, side 1×, bottom 0.85×, nasal 0.75×). */
  function frameInfo(ctx) {
    const p = ctx.p, isP = ctx.isProto;
    const fi = { a: p.A / 2, b: p.B / 2, n: isP ? 3.2 : 4.2, taper: isP ? 0.04 : 0.07 };
    fi.nOut = fi.n + 0.5;
    fi.rT = p.rimW * 1.3; fi.rS = p.rimW; fi.rB = p.rimW * 0.85; fi.rN = p.rimW * 0.75;
    fi.bev = isP ? 0.7 : 0.8;
    fi.xc = p.DBL / 2 + fi.a;
    fi.xRimOut = p.DBL / 2 + p.A + fi.rS;
    fi.xEndOut = fi.xRimOut + p.endW;
    fi.topY = fi.b + fi.rT;
    fi.Tf = isP ? p.barT : p.templeT;
    fi.Hf = isP ? p.barH : p.templeH;
    fi.yh = fi.topY - 1.0 - fi.Hf / 2; // temple top continues the brow line
    fi.archC = fi.b * 0.78;             // bridge underside at the centre (keyhole)
    fi.archSide = fi.b * 0.52;          // where the arch meets the nasal rim
    fi.bridgeMid = (fi.topY + fi.archC) / 2;
    const wrapR = p.wrap > 0.01 ? fi.xEndOut / Math.tan(deg(p.wrap)) : Infinity;
    fi.wz = (x) => (isFinite(wrapR) ? -(x * x) / (2 * wrapR) : 0);
    fi.pivotF = {};
    const zp = -p.rimD / 2 + fi.wz(fi.xEndOut - fi.Tf / 2) - 4.2;
    for (const [k, s] of [['L', 1], ['R', -1]]) fi.pivotF[k] = V(s * (fi.xEndOut - fi.Tf - KOFF), fi.yh, zp);
    fi.zEndBack = zp + 4.2;
    fi.half = frontHalfOutline(fi, p);
    return fi;
  }
  /* Left half of the front outline (x ≥ 0), clockwise from the brow centre to the bridge underside. */
  function frontHalfOutline(fi, p) {
    const ax_o = fi.a + fi.rS, ax_n = fi.a + fi.rN, byT = fi.b + fi.rT, byB = fi.b + fi.rB, n = fi.nOut, bev = fi.bev;
    const rSE = (phi) => {
      const c = Math.cos(phi), s = Math.sin(phi);
      let ax = c >= 0 ? ax_o : ax_n;
      const by = s >= 0 ? byT : byB;
      if (s < 0) ax *= 1 - fi.taper * Math.abs(s);
      return 1 / Math.pow(Math.pow(Math.abs(c) / ax, n) + Math.pow(Math.abs(s) / by, n), 1 / n);
    };
    // endpiece pad (squircle) in lens-centre coordinates, softly merged with the rim
    const x0 = ax_o * 0.45, x1 = fi.xEndOut - fi.xc;
    const y0 = fi.yh - fi.Hf / 2 - 0.8, y1 = Math.min(fi.yh + fi.Hf / 2 + 0.8, byT - 0.4);
    const pc = [(x0 + x1) / 2, (y0 + y1) / 2], ph = [(x1 - x0) / 2, (y1 - y0) / 2], m = 6;
    const inPad = (x, y) => Math.pow(Math.abs((x - pc[0]) / ph[0]), m) + Math.pow(Math.abs((y - pc[1]) / ph[1]), m) <= 1;
    const rPad = (phi) => {
      const c = Math.cos(phi), s = Math.sin(phi);
      let t = 150;
      while (t > 0 && !inPad(t * c, t * s)) t -= 0.5;
      if (t <= 0) return 0;
      let lo = t, hi = t + 0.5;
      for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (inPad(mid * c, mid * s)) lo = mid; else hi = mid; }
      return lo;
    };
    const smax = (u, v) => Math.pow(Math.pow(u, 10) + Math.pow(v, 10), 0.1);
    const pts = [];
    for (let i = 0; i <= 6; i++) pts.push([(fi.xc * i) / 6, byT - bev]);
    for (let deg1 = 88.5; deg1 >= -90; deg1 -= 1.5) {
      const phi = deg(deg1);
      const r = smax(rSE(phi), rPad(phi)) - bev;
      pts.push([fi.xc + r * Math.cos(phi), r * Math.sin(phi)]);
    }
    let last = null;
    for (let deg1 = -91.5; deg1 >= -270; deg1 -= 1.5) {
      const phi = deg(deg1);
      const r = rSE(phi) - bev;
      const pt = [fi.xc + r * Math.cos(phi), r * Math.sin(phi)];
      if (deg1 < -180 && pt[1] >= fi.archSide + bev) {
        const t = (fi.archSide + bev - last[1]) / (pt[1] - last[1]);
        pts.push([last[0] + (pt[0] - last[0]) * t, fi.archSide + bev]);
        break;
      }
      pts.push(pt);
      last = pt;
    }
    const s0 = pts[pts.length - 1], ctl = [s0[0] * 0.5, fi.archC + bev], end = [0, fi.archC + bev];
    for (let i = 1; i <= 10; i++) {
      const t = i / 10, u = 1 - t;
      pts.push([u * u * s0[0] + 2 * u * t * ctl[0] + t * t * end[0], u * u * s0[1] + 2 * u * t * ctl[1] + t * t * end[1]]);
    }
    return pts;
  }
  /* Height of the outline's top edge at x (for routing along the brow band). */
  function outTop(fi, x) {
    const ax = Math.abs(x), pts = fi.half;
    if (ax <= fi.xc) return pts[0][1];
    for (let i = 6; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      if (b[1] < fi.yh) break;
      if ((a[0] - ax) * (b[0] - ax) <= 0 && a[0] !== b[0]) return a[1] + ((b[1] - a[1]) * (ax - a[0])) / (b[0] - a[0]);
    }
    return fi.yh + fi.Hf / 2;
  }
  function lensTop(fi, x) {
    const u = Math.abs(Math.abs(x) - fi.xc) / fi.a;
    return u >= 1 ? 0 : fi.b * Math.pow(1 - Math.pow(u, fi.n), 1 / fi.n);
  }
  function rimMidTop(ctx, x) {
    const p = ctx.p, fi = ctx.fi, ax = Math.abs(x);
    if (ax < p.DBL / 2 - fi.rN * 0.3) return fi.bridgeMid;
    const lt = lensTop(fi, ax), ot = outTop(fi, ax);
    return lt > 0 ? (lt + ot) / 2 : Math.max(ot - fi.rS / 2, fi.yh + 2);
  }

  /* ---------------- temple profiles (temple-local, z ≤ 0) ---------------- */
  function templeProfile(ctx) {
    const p = ctx.p;
    if (ctx.isProto) {
      const H0 = p.barH, T0 = p.barT, top0 = H0 / 2, zA = -6, zB = -(p.lenBend - 10), zE = -(p.lenBend - 3);
      return { zA, zB, zE, H0, T0, top0, at(z) {
        if (z >= zA) return { H: H0, T: T0, top: top0 };
        if (z >= zB) { const e = smooth((zA - z) / (zA - zB)); return { H: H0 * (1 - 0.12 * e), T: T0, top: top0 - 0.3 * e }; }
        const e = smooth((zB - z) / (zB - zE)), Hb = H0 * 0.88, topB = top0 - 0.3;
        const H = Hb + (6.2 - Hb) * e;
        return { H, T: T0, top: topB - (Hb - H) * 0.6 };
      } };
    }
    const H0 = p.templeH, Hr = Math.min(p.templeHr, H0), T0 = p.templeT, top0 = H0 / 2;
    const zA = -10, zB = -(p.lenBend - 12), zE = -(p.lenBend - 1.5), Ht = 6.2, Tt = 4.9;
    return { zA, zB, zE, H0, Hr, T0, top0, at(z) {
      if (z >= zA) return { H: H0, T: T0, top: top0 };
      if (z >= zB) { const e = smooth((zA - z) / (zA - zB)); return { H: H0 + (Hr - H0) * e, T: T0, top: top0 - 0.35 * e }; }
      const e = smooth((zB - z) / (zB - zE));
      const topB = top0 - 0.35, topT = topB - Hr / 2 - 0.6 + Ht / 2;
      return { H: Hr + (Ht - Hr) * e, T: T0 + (Tt - T0) * e, top: topB + (topT - topB) * e };
    } };
  }
  /* Product temple bays: conservative axis-aligned cavities inside the taper. */
  function productBays(p) {
    const pr = templeProfile({ p, isProto: false }), W = p.wall;
    const range = (z0, z1) => {
      let top = Infinity, bot = -Infinity, T = Infinity;
      for (let i = 0; i <= 48; i++) { const s = pr.at(z0 + ((z1 - z0) * i) / 48); top = Math.min(top, s.top); bot = Math.max(bot, s.top - s.H); T = Math.min(T, s.T); }
      return { y0: bot + W, y1: top - W, d0: W, d1: T - W, z0, z1, yc: (bot + top) / 2, h: top - bot - 2 * W };
    };
    return { prof: pr, front: range(-9, -47.9), rear: range(-47.6, pr.zB + W) };
  }
  G.productBays = productBays;
  /* Left hinge pivot in front-group coordinates for a parameter set (bundled CAD is placed on it). */
  G.pivotFront = function (variant, p) { return frameInfo({ p, isProto: variant === 'proto' }).pivotF.L.clone(); };

  function placeTemples(ctx) {
    const p = ctx.p, fi = ctx.fi;
    const tilt = deg(p.tilt), droop = deg(p.droop || 0);
    const pr = templeProfile(ctx);
    ctx.prof = pr;
    ctx.temple = {};
    ctx.info.earSupport = {};
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      const pw = fi.pivotF[k].clone().applyAxisAngle(V(1, 0, 0), tilt);
      const yb = pw.y - p.lenBend * Math.sin(droop), zb = pw.z - p.lenBend * Math.cos(droop);
      const hw = ctx.head.halfWidthAt(yb, zb);
      const inner = Math.abs(pw.x) + KOFF;
      const splay = Math.atan2(hw - inner, p.lenBend);
      const g = ctx.groups['temple' + k];
      g.position.copy(pw);
      g.rotation.order = 'YXZ';
      g.rotation.set(-droop, -s * splay, 0);
      g.userData.s = s;
      g.userData.splay = splay;
      g.userData.base = pw.clone();
      ctx.temple[k] = { s, splay, pivot: pw, headHalfWidth: hw };
      const sb = pr.at(-p.lenBend);
      ctx.info.earSupport[k] = V(s * KOFF, sb.top - sb.H, -p.lenBend);
    }
    ctx.info.splayDeg = (ctx.temple.L.splay * 180) / Math.PI;
    ctx.info.droopDeg = p.droop || 0;
  }

  /* ---------------- shared front ---------------- */
  function buildFrontBase(ctx) {
    const p = ctx.p, fi = ctx.fi, isP = ctx.isProto;
    const kind = isP ? 'pa12' : 'tr90';
    const fr = ctx.part('FR-01', 'front');
    // one-piece outline: left half + mirrored right half
    const L = fi.half;
    const R = L.slice(1, -1).reverse().map(([x, y]) => [-x, y]);
    const shape = new T.Shape(L.concat(R).map(([x, y]) => new T.Vector2(x, y)));
    for (const s of [1, -1]) shape.holes.push(new T.Path(superPts(fi.a + fi.bev, fi.b + fi.bev, fi.n, s * fi.xc, 0, 180, fi.taper)));
    const bt = 0.9, depth = Math.max(0.4, p.rimD - 2 * bt);
    const fg = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bt, bevelSize: fi.bev, bevelSegments: 3, curveSegments: 8 });
    fg.translate(0, 0, -depth / 2);
    const fp = fg.attributes.position;
    for (let i = 0; i < fp.count; i++) fp.setZ(i, fp.getZ(i) + fi.wz(fp.getX(i)));
    fr.add(mesh(smoothNormals(fg), kind));

    // endpiece blocks: start at the front corner's height and taper into the temple's own section,
    // built in temple coordinates so the parting line at the hinge is flush
    ctx.groups.front.updateMatrix();
    const inv = new T.Matrix4().copy(ctx.groups.front.matrix).invert();
    const s0 = ctx.prof.at(0);
    const cTop = Math.max(s0.top, fi.topY - fi.bev - 0.3 - fi.yh), cBot = -fi.Hf / 2 - 0.8;
    const sec = (z) => {
      const u = smooth((z - 0.3) / 3.9);
      const top = s0.top + (cTop - s0.top) * u, bot = s0.top - s0.H + (cBot - (s0.top - s0.H)) * u;
      return rrectPts(0, s0.T, bot, top, 1.0, Math.min(s0.T - 1.05, (top - bot) / 2) * 0.95, 7);
    };
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      const g = ctx.groups['temple' + k];
      g.updateMatrix();
      const M = new T.Matrix4().multiplyMatrices(inv, g.matrix);
      const X = (d) => s * (KOFF + d);
      const rg = loftGeom([6.2, 4.2, 3.4, 2.6, 1.9, 1.3, 0.8, 0.3], sec, (d, y, z) => [X(d), y, z]);
      rg.applyMatrix4(M);
      fr.add(mesh(rg, kind));
    }

    for (const s of [1, -1]) {
      const l = ctx.part(s > 0 ? 'OP-01' : 'OP-02', 'front');
      const g = new T.ExtrudeGeometry(new T.Shape(superPts(fi.a + 0.7, fi.b + 0.7, fi.n, s * fi.xc, 0, 140, fi.taper)),
        { depth: 1.4, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.2, bevelSegments: 1, curveSegments: 8 });
      g.translate(0, 0, -0.7 + p.rimD * 0.12);
      const lp = g.attributes.position;
      for (let i = 0; i < lp.count; i++) lp.setZ(i, lp.getZ(i) + fi.wz(lp.getX(i)));
      l.add(mesh(smoothNormals(g), 'lens'));
    }
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      const h = ctx.part(s > 0 ? 'HG-01' : 'HG-02', 'front');
      const pv = fi.pivotF[k];
      cyl(h, 'nisilver', 1.2, 1.5, 'y', pv.x, pv.y + 1.85, pv.z);
      cyl(h, 'nisilver', 1.2, 1.5, 'y', pv.x, pv.y - 1.85, pv.z);
      box(h, 'nisilver', pv.x - s * 0.4, pv.x + s * (KOFF + 2.0), pv.y - 2.7, pv.y + 2.7, pv.z + 0.6, pv.z + 3.4, 0.2);
    }
    // key frame dimensions (front-local)
    const zf = p.rimD / 2 + 0.6, yb = -(fi.b + fi.rB);
    ctx.dim('front', [p.DBL / 2, yb, zf], [p.DBL / 2 + p.A, yb, zf], [0, -9, 0], 'A');
    ctx.dim('front', [-p.DBL / 2, yb, zf], [p.DBL / 2, yb, zf], [0, -9, 0], 'DBL');
    ctx.dim('front', [-fi.xc, 0, zf], [fi.xc, 0, zf], [0, yb - 20, 0], 'Frame PD');
    ctx.dim('front', [-(p.DBL / 2 + p.A * 0.5), -fi.b, zf], [-(p.DBL / 2 + p.A * 0.5), fi.b, zf], [-(fi.xEndOut - p.DBL / 2 - p.A * 0.5 + 8), 0, 0], 'B');
    const topY = fi.topY + (isP ? p.browH + 8 : 0);
    ctx.dim('front', [-fi.xEndOut, fi.yh, zf], [fi.xEndOut, fi.yh, zf], [0, topY - fi.yh + 10, 0], 'Frame width');
    ctx.info.frameWidth = fi.xEndOut * 2;
    ctx.info.frameHeight = p.B + fi.rT + fi.rB;
    ctx.info.framePD = p.A + p.DBL;
  }

  /* ---------------- temple tip curve ---------------- */
  /* Ear-bend centre line after the bend point, at templeLen - lenBend = L0. The product follows the uploaded
     Wayfarer-style design (hardware/lab-frame/tools/export_workbench.py, cad/product-frame.json tipCentreLocal), whose
     tip centre also sits about 2.6 mm further inboard than the parametric housing's. */
  const TIP = {
    proto: { L0: 42.25, off: [[-1.8, -7, -11], [-4.2, -19, -21], [-5.6, -31, -27]] },
    product: { L0: 43.5, off: [[-3.95, -2.2, -10.1], [-7.3, -7.9, -20.4], [-11.2, -13.1, -30.6], [-14.5, -15.4, -38.7]] }
  };
  function tipCurvePts(ctx, s, xt, yt, zStart) {
    const p = ctx.p, tc = ctx.isProto ? TIP.proto : TIP.product;
    const k = (p.templeLen - p.lenBend) / tc.L0;
    const P1 = V(xt, yt, -p.lenBend);
    const off = tc.off;
    return [V(xt, yt, zStart), P1].concat(off.map((o) => V(P1.x + s * o[0] * k, P1.y + o[1] * k, P1.z + o[2] * k)));
  }
  function onTip(pts, u, s) {
    const c = curveOf(pts);
    const pt = c.getPointAt(u), tan = c.getTangentAt(u);
    const inward = V(-s, 0, 0);
    const n = inward.clone().sub(tan.clone().multiplyScalar(inward.dot(tan))).normalize();
    return { p: pt, n, tan };
  }
  /* z stations for a loft: 1.5 mm pitch, finer through the tip taper. */
  function loftStations(z0, z1, zFine) {
    const zs = [];
    for (let z = z0; z > z1; z -= z > zFine ? 1.5 : 0.75) zs.push(z);
    zs.push(z1);
    return zs;
  }

  /* ---------------- PRODUCT ---------------- */
  function buildProductFront(ctx) {
    const p = ctx.p, fi = ctx.fi;
    const fr = ctx.parts['FR-01'].obj;
    for (const [s, id] of [[1, 'EL-01'], [-1, 'EL-02']]) {
      const c = V(s * (p.DBL / 2 - 0.2), -fi.b * 0.3, -p.rimD / 2 - 4.5);
      const n = V(-s * 0.825, 0, -0.565);
      cylAlong(fr, 'tr90', 0.9, [s * (p.DBL / 2 - fi.rN * 0.5), -fi.b * 0.16, -p.rimD / 2 + 0.6], c.clone().addScaledVector(n, -1.2));
      const e = ctx.part(id, 'front');
      const pad = ellipsoid(e, 'csil', 1.6, 6, 4, c.x, c.y, c.z);
      pad.rotation.y = -s * 0.6;
      const ins = ellipsoid(e, 'agcl', 0.9, 3.8, 2.4, c.x + n.x * 0.9, c.y, c.z + n.z * 0.9);
      ins.rotation.y = -s * 0.6;
      ctx.contact(id, 'front', c.clone().addScaledVector(n, 1.6), n);
    }
    // front flex along the brow line, with branches to both nose pads
    const flex = ctx.part('IC-01', 'front');
    const zc = (x) => -p.rimD / 2 + 0.25 + fi.wz(x);
    const pts = [];
    for (const s of [1, -1]) {
      const pv = fi.pivotF[s > 0 ? 'L' : 'R'];
      const xs = [fi.xc + fi.a * 0.7, fi.xc, fi.xc - fi.a * 0.7];   // straight from behind the endpiece to the brow
      const side = [
        [pv.x + s * 0.6, fi.yh + 2.4, pv.z + 0.5],
        [s * (fi.xEndOut - fi.Tf - KOFF - 2.2), fi.yh + 3.0, pv.z + 4.0]  // head side of the hinge, behind the endpiece
      ].concat(xs.map((x) => [s * x, rimMidTop(ctx, x), zc(x)]), [[s * (p.DBL / 2 - 0.4), fi.bridgeMid, zc(p.DBL / 2)]]);
      if (s > 0) pts.push(...side); else pts.push(...side.reverse());
      if (s > 0) pts.push([0, fi.bridgeMid, zc(0)]);
    }
    sweep(flex, 'flex', pts, 2.6, 0.25, [0, 1, 0], 160);
    for (const s of [1, -1]) {
      const x = s * (p.DBL / 2 - fi.rN * 0.45);
      sweep(flex, 'flex', [[s * (p.DBL / 2 - 0.4), fi.bridgeMid - 0.5, zc(p.DBL / 2)], [x, fi.b * 0.3, zc(x) - 0.05], [x, -fi.b * 0.12, zc(x) - 0.1], [s * (p.DBL / 2 - 0.8), -fi.b * 0.24, -p.rimD / 2 - 1.8]], 1.2, 0.22, [1, 0, 0], 40);
    }
  }

  function buildProductTemple(ctx, k) {
    const p = ctx.p, s = k === 'L' ? 1 : -1, g = 'temple' + k;
    const W = p.wall;
    const X = (d) => s * (KOFF + d);
    const bays = productBays(p), pr = bays.prof, F = bays.front, Rb = bays.rear;
    const at = (z) => pr.at(z);
    const mid = (z) => { const q = at(z); return q.top - q.H / 2; };
    const ids = k === 'R'
      ? { outer: 'FR-02', inner: 'FR-03', tip: 'FR-04', hinge: 'HG-03', hs: 'FS-01', cs: 'FS-02', cell: 'PW-01', te: 'EL-03', me: 'EL-04', flex: 'IC-02' }
      : { outer: 'FR-05', inner: 'FR-06', tip: 'FR-07', hinge: 'HG-04', hs: 'FS-03', cs: 'FS-04', cell: 'PW-02', te: 'EL-05', me: 'EL-06', flex: 'IC-03' };
    const cav = 'CAV-' + k, cav2 = 'CAV-' + k + '2';
    ctx.cavity(cav, 'Temple ' + k + ' electronics bay', g, X(F.d0), X(F.d1), F.y0, F.y1, F.z0, F.z1);
    ctx.cavity(cav2, 'Temple ' + k + ' cell bay', g, X(Rb.d0), X(Rb.d1), Rb.y0, Rb.y1, Rb.z0, Rb.z1);

    // lofted housing: rounded outer shell + flat skin-side cover, tapering into the tip
    const zs = loftStations(-0.6, pr.zE, pr.zB + 2);
    const xyz = (d, y, z) => [X(d), y, z];
    const outer = ctx.part(ids.outer, g);
    outer.add(mesh(loftGeom(zs, (z) => { const q = at(z); return rrectPts(W, q.T, q.top - q.H, q.top, 0.3, Math.min(q.T - W - 0.35, q.H / 2) * 0.95, 7); }, xyz), 'tpe'));
    const inner = ctx.part(ids.inner, g);
    inner.add(mesh(loftGeom(zs, (z) => { const q = at(z); return rrectPts(0, W + 0.35, q.top - q.H + 0.12, q.top - 0.12, 1.1, 0.05, 6); }, xyz), 'pcabs'));

    const hg = ctx.part(ids.hinge, g);
    cyl(hg, 'nisilver', 1.2, 1.5, 'y', 0, 0, 0);
    box(hg, 'nisilver', X(-KOFF), X(0.8), -1.4, 1.4, -0.4, -3.2, 0.2);
    box(hg, 'steel', X(W + 0.3), X(pr.T0 - W - 0.3), -2.3, 2.3, -1.4, -8.4, 0.3);
    const hs = ctx.part(ids.hs, g);
    cyl(hs, 'steel', 0.7, 5.4, 'y', 0, 0, 0, 16);
    cyl(hs, 'steel', 1.15, 0.6, 'y', 0, 3.0, 0, 20);

    // housing screws driven up from the underside, heads out of sight
    const cs = ctx.part(ids.cs, g);
    for (const z of [-9.6, pr.zB + 3.4]) {
      const q = at(z), yb = q.top - q.H, d = q.T * 0.55;
      cyl(cs, 'steel', 1.0, 0.5, 'y', X(d), yb + 0.25, z, 18);
      cyl(cs, 'steel', 0.6, 2.6, 'y', X(d), yb + 1.8, z, 12);
    }

    const pcbIn = W + 0.35, pcbOut = W + 0.95, cOut = pcbOut, yf = (F.y0 + F.y1) / 2;
    const tail = [[X(pcbIn + 0.3), yf + 2.2, -10.4], [X(pcbIn + 0.3), yf + 2.6, -6.5], [X(-KOFF * 0.5), 2.4, -0.6]];
    if (k === 'R') {
      const opt = (EEG.variants.product.afeOptions[p.afe] || EEG.variants.product.afeOptions.compact);
      const pcbW = Math.max(7, opt.lead + 1.6);
      ctx.info.pcbW = pcbW;
      const pcb = ctx.part('EC-01', g, { cavity: cav, clash: true });
      box(pcb, 'pcbdark', X(pcbIn), X(pcbOut), yf - pcbW / 2, yf + pcbW / 2, -10, -47.5, 0.15);
      sweep(pcb, 'flex', tail, 2.4, 0.2, [0, 1, 0], 24).userData.noCheck = true;
      const ant = ctx.part('EC-06', g, { cavity: cav, clash: true });
      box(ant, 'ceramic', X(cOut), X(cOut + 1.1), yf + pcbW / 2 - 1.8, yf + pcbW / 2 - 0.2, -10.8, -14.0, 0.1);
      const soc = ctx.part('EC-02', g, { cavity: cav, clash: true });
      box(soc, 'chip', X(cOut), X(cOut + 0.5), yf - 1.5, yf + 1.5, -16.4, -19.6, 0.05);
      const xt = ctx.part('EC-05', g, { cavity: cav, clash: true });
      box(xt, 'can', X(cOut), X(cOut + 0.45), yf - pcbW / 2 + 0.6, yf - pcbW / 2 + 1.8, -21, -22.6, 0.05);
      box(xt, 'can', X(cOut), X(cOut + 0.45), yf + 1.0, yf + 2.0, -21, -22.6, 0.05);
      const imu = ctx.part('EC-04', g, { cavity: cav, clash: true });
      box(imu, 'chip', X(cOut), X(cOut + 0.8), yf - 1.25, yf + 1.25, -24.4, -27.4, 0.05);
      const prt = ctx.part('EC-07', g, { cavity: cav, clash: true });
      box(prt, 'chip', X(cOut), X(cOut + 0.35), yf - 2.6, yf - 0.5, -29.4, -32, 0.05);
      box(prt, 'chip', X(cOut), X(cOut + 0.35), yf + 0.5, yf + 2.6, -29.4, -32, 0.05);
      const afe = ctx.part('EC-03', g, { cavity: cav, clash: true });
      if (p.afe === 'ads1299') {
        box(afe, 'steel', X(cOut), X(cOut + 0.2), yf - 6, yf + 6, -35, -47, 0.05);
        box(afe, 'chip', X(cOut), X(cOut + 1.0), yf - 5, yf + 5, -36, -46, 0.08);
      } else if (p.afe === 'asic') {
        box(afe, 'chip', X(cOut), X(cOut + 0.5), yf - 1.5, yf + 1.5, -38.5, -41.5, 0.05);
      } else {
        box(afe, 'chip', X(cOut), X(cOut + 0.9), yf - 2.5, yf + 2.5, -34, -39, 0.08);
        box(afe, 'chip', X(cOut), X(cOut + 0.9), yf - 2.5, yf + 2.5, -40.5, -45.5, 0.08);
      }
    } else {
      const pb = ctx.part('EC-08', g, { cavity: cav, clash: true });
      box(pb, 'pcbdark', X(pcbIn), X(pcbOut), yf - 3.5, yf + 3.5, -10, -46, 0.15);
      sweep(pb, 'flex', tail, 2.4, 0.2, [0, 1, 0], 24).userData.noCheck = true;
      const pm = ctx.part('EC-09', g, { cavity: cav, clash: true });
      box(pm, 'chip', X(cOut), X(cOut + 0.55), yf - 1.5, yf + 1.5, -18, -21, 0.05);
      const bf = ctx.part('EC-12', g, { cavity: cav, clash: true });
      box(bf, 'chip', X(cOut), X(cOut + 0.5), yf - 0.8, yf + 0.8, -39.6, -41.2, 0.05);
      const led = ctx.part('EC-10', g);
      const tl = at(-13.5).top;
      box(led, 'led', X(cOut), X(cOut + 0.5), yf + 2.3, yf + 3.3, -13, -14, 0.05);
      cyl(led, 'pipe', 0.55, tl - (yf + 3.3) + 0.1, 'y', X(cOut + 0.25), (tl + yf + 3.3) / 2 + 0.05, -13.5, 14);
      const bt = ctx.part('EC-11', g);
      const tb = at(-27.3).top;
      box(bt, 'chip', X(cOut), X(cOut + 1.0), yf + 1.8, yf + 3.4, -26, -28.6, 0.1);
      cyl(bt, 'tpe', 1.0, tb - (yf + 3.4) + 0.5, 'y', X(cOut + 0.5), (tb + yf + 3.4 + 0.5) / 2, -27.3, 16);
      const cc = ctx.part('PW-03', g);
      cyl(cc, 'gold', 0.9, pcbIn + 0.1, 'x', X(pcbIn / 2 - 0.05), yf + 2.2, -15, 16);
      cyl(cc, 'gold', 0.9, pcbIn + 0.1, 'x', X(pcbIn / 2 - 0.05), yf - 2.2, -15, 16);
      cyl(cc, 'magnet', 1.6, W + 0.2, 'x', X((W + 0.2) / 2 - 0.05), yf, -18.6, 18);
    }

    // cell in the rear bay
    const cell = ctx.part(ids.cell, g, { cavity: cav2, clash: true, cell: true });
    const z0 = -48.6, yr = (Rb.y0 + Rb.y1) / 2;
    box(cell, 'cell', X(W + 0.3), X(W + 0.3 + p.battT), yr - p.battW / 2, yr + p.battW / 2, z0, z0 - p.battL, 0.5);
    box(cell, 'pcb', X(W + 0.3), X(W + 0.3 + Math.min(1.2, p.battT)), yr - p.battW * 0.4, yr + p.battW * 0.4, z0 + 0.45, z0, 0.1);

    // temple electrode (supra-auricular), spring lands on temple-flex pad
    const ze = -(p.lenBend - 14.1), ye = mid(ze);
    const te = ctx.part(ids.te, g, { clash: true });
    const dome = ellipsoid(te, 'gold', 1.3, 3.5, 3.5, X(0), ye, ze);
    dome.userData.kind = 'gold';
    cyl(te, 'tpe', 4.2, 0.5, 'x', X(0.1), ye, ze, 28);
    cyl(te, 'gold', 1.6, W + 0.2, 'x', X((W + 0.2) / 2), ye, ze, 16);
    const spr = mesh(helixGeom(1.05, 1.4, 4, 0.12), 'steel');
    spr.position.set(X(W + 0.15), ye, ze);
    spr.quaternion.copy(qFrom(V(0, 0, 1), V(s, 0, 0)));
    te.add(spr);
    ctx.contact(ids.te, g, V(X(-1.3), ye, ze), V(-s, 0, 0));

    // tip: continues the housing's end section, tapering toward the ear
    const qe = at(pr.zE);
    const r0 = Math.min(qe.H, qe.T) / 2 + 0.05, r1 = 2.0;
    const tipPts = tipCurvePts(ctx, s, X(qe.T / 2), qe.top - qe.H / 2, pr.zE + 4);
    const tip = ctx.part(ids.tip, g);
    const tv = tubeVarGeom(tipPts, r0, r1, 90, 20);
    tip.add(mesh(tv.geom, 'silicone'));
    const cap = mesh(new T.SphereGeometry(r1, 16, 12), 'silicone');
    cap.position.copy(tv.curve.getPoint(1));
    tip.add(cap);
    ctx.tip[k] = tipPts[tipPts.length - 1].clone();
    const um = 0.78, rm = r0 + (r1 - r0) * um;
    const atm = onTip(tipPts, um, s);
    const me = ctx.part(ids.me, g);
    const mf = frameAt(me, atm.p.clone().addScaledVector(atm.n, rm + 0.25), atm.n);
    cyl(mf, 'csil', 4, 1.0, 'z', 0, 0, 0, 28);
    cyl(mf, 'agcl', 2.2, 0.3, 'z', 0, 0, 0.6, 20);
    ctx.contact(ids.me, g, atm.p.clone().addScaledVector(atm.n, rm + 1.15), atm.n);

    // temple flex: board → floor of the cell bay → electrode pad → tip
    const fl = ctx.part(ids.flex, g);
    const yb = Rb.y0 + 0.15;
    sweep(fl, 'flex', [[X(pcbIn + 0.3), yf - 2.6, -46.5], [X(W + 1.1), yb, -49.5], [X(W + 1.1), yb, ze + 3], [X(W + 1.1), yb, Rb.z1 - 0.5]], 1.6, 0.2, [1, 0, 0], 40);
    box(fl, 'flex', X(W + 1.55), X(W + 1.75), ye - 2.6, ye + 2.6, ze - 2.6, ze + 2.6, 0.05);
    sweep(fl, 'flex', [[X(W + 1.65), ye - 2.4, ze], [X(W + 1.4), yb + 0.4, ze + 0.5]], 1.4, 0.2, [0, 0, 1], 8);
    const lead = tipPts.slice(1).map((v, i) => (i === 0 ? V(v.x, v.y - 0.6, v.z + 6) : v.clone()));
    const leadEnd = onTip(tipPts, 0.74, s).p;
    const leadCurve = curveOf(lead);
    const lpts = [];
    for (let i = 0; i <= 20; i++) { const u = (i / 20) * 0.74; lpts.push(leadCurve.getPointAt(u)); }
    lpts[lpts.length - 1] = leadEnd;
    tube(fl, 'wire', lpts, 0.35, 48);

    // side view dimensions on the left temple
    if (k === 'L') {
      ctx.dim(g, [X(pr.T0), pr.top0, 0], [X(pr.T0), pr.top0, -p.lenBend], [0, 9, 0], 'Length to bend');
      const q = at(-24);
      ctx.dim(g, [X(q.T), q.top - q.H, -24], [X(q.T), q.top, -24], [0, 0, 20], 'Housing H');
      const qr = at(pr.zB);
      ctx.dim(g, [X(qr.T), qr.top - qr.H, pr.zB], [X(qr.T), qr.top, pr.zB], [0, -16, 0], 'Rear H');
    }
  }

  function buildProduct(ctx) {
    buildFrontBase(ctx);
    buildProductFront(ctx);
    buildProductTemple(ctx, 'R');
    buildProductTemple(ctx, 'L');
  }

  /* ---------------- PROTOTYPE ---------------- */
  function buildProtoFront(ctx) {
    const p = ctx.p, fi = ctx.fi;
    const defHead = G.headModel(EEG.variants.proto.params);
    const yBar = fi.b + p.rimW + p.browH;
    const depth = 3.7 - 0.5; // electrode stack minus 0.5 mm compression
    // bar centre-line follows a mid-size forehead, solved in the tilted front frame
    const ct = Math.cos(deg(p.tilt)), st = Math.sin(deg(p.tilt));
    const barZ = (x) => {
      let z = defHead.frontZAt(x, yBar) + depth + 2;
      for (let i = 0; i < 4; i++) {
        const yw = yBar * ct - z * st, zw = yBar * st + z * ct;
        z -= (zw - (defHead.frontZAt(x, yw) + depth + 2)) / ct;
      }
      return z;
    };
    const xb = fi.xc + fi.a * 0.55;
    const pathPts = [];
    for (let i = 0; i <= 24; i++) { const x = -xb + (2 * xb * i) / 24; pathPts.push([x, yBar, barZ(x)]); }
    const bar = ctx.part('FR-02', 'front');
    sweep(bar, 'pa12d', pathPts, 8, 4, [0, 1, 0], 96);
    const xp = p.DBL / 2 + fi.a * 0.9;
    const posts = [];
    for (const s of [1, -1]) {
      const yr = rimMidTop(ctx, xp) + fi.rT * 0.35;
      const z0 = -0.6 + fi.wz(xp);
      const pp = [[s * xp, yr - 1.2, z0], [s * xp, (yr + yBar) / 2, (barZ(xp) + z0) / 2 - 1], [s * xp, yBar - 3, barZ(xp) + 1.2]];
      sweep(bar, 'pa12d', pp, 6, 3, [1, 0, 0], 24);
      posts.push({ s, yr, z0 });
    }
    const bs = ctx.part('FS-01', 'front');
    for (const { s, yr, z0 } of posts) {
      cyl(bs, 'steel', 1.7, 1.2, 'y', s * xp, yr + 0.2, z0, 20);
      cyl(bs, 'steel', 1.0, 6, 'y', s * xp, yr - 3.2, z0, 14);
    }
    // electrode modules on the bar's head-facing side
    const barNormal = (x) => {
      const h = 0.5, dz = (barZ(x + h) - barZ(x - h)) / (2 * h);
      return V(dz, 0, -1).normalize();
    };
    const brow = [['EL-01', 28], ['EL-02', -28], ['EL-03', 0]];
    for (const [id, x] of brow) {
      const n = barNormal(x);
      const o = V(x, yBar, barZ(x)).addScaledVector(n, 2);
      const e = ctx.part(id, 'front');
      const f = frameAt(e, o, n);
      cyl(f, 'gold', 6, 1.2, 'z', 0, 0, 0.6, 32);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        cyl(f, 'gold', 0.5, 2.5, 'z', 3.6 * Math.cos(a), 3.6 * Math.sin(a), 1.2 + 1.25, 10);
        const tipb = mesh(new T.SphereGeometry(0.5, 10, 8), 'gold'); tipb.position.set(3.6 * Math.cos(a), 3.6 * Math.sin(a), 3.7); f.add(tipb);
      }
      cyl(f, 'steel', 2.6, 4.2, 'z', 0, 0, -2.1, 18);
      box(f, 'pcb', -4.5, 4.5, -4.5, 4.5, -5.4, -4.2, 0.2);
      ctx.contact(id, 'front', o.clone().addScaledVector(n, 3.7), n);
    }
    const eda = ctx.part('EL-04', 'front');
    for (const x of [42, -42]) {
      const n = barNormal(x);
      const o = V(x, yBar, barZ(x)).addScaledVector(n, 2);
      const f = frameAt(eda, o, n);
      cyl(f, 'pa12d', 5, 2.7, 'z', 0, 0, 1.35, 28);
      cyl(f, 'agcl', 4, 1.0, 'z', 0, 0, 3.2, 28);
    }
    ctx.contact('EL-04', 'front', V(42, yBar, barZ(42)).addScaledVector(barNormal(42), 5.7), barNormal(42));

    // nose-pad arms and pads
    const arms = ctx.part('FR-03', 'front');
    for (const [s, id] of [[1, 'EL-05'], [-1, 'EL-06']]) {
      const c = V(s * (p.DBL / 2 + 0.5), -fi.b * 0.33, -p.rimD / 2 - 5.5);
      const n = V(-s * 0.825, 0, -0.565);
      const back = c.clone().addScaledVector(n, -1.6);
      const xa = p.DBL / 2 - fi.rN * 0.5;
      tube(arms, 'steel', [[s * xa, -fi.b * 0.05, -p.rimD / 2 + 0.3], [s * (xa + 0.2), -fi.b * 0.2, -p.rimD / 2 - 2.6], [back.x + s * 0.8, back.y + 1, back.z + 0.6], back], 0.5, 24, true);
      const e = ctx.part(id, 'front');
      const pad = ellipsoid(e, 'csil', 1.8, 6.5, 4.2, c.x, c.y, c.z);
      pad.rotation.y = -s * 0.6;
      const ins = ellipsoid(e, 'agcl', 1.0, 4, 2.6, c.x + n.x * 0.95, c.y, c.z + n.z * 0.95);
      ins.rotation.y = -s * 0.6;
      ctx.contact(id, 'front', c.clone().addScaledVector(n, 1.8), n);
    }

    // front harness: hinge → brow band → post → bar → post → brow band → hinge
    const hn = ctx.part('IC-01', 'front');
    const zr = (x) => -p.rimD / 2 + 0.4 + fi.wz(x);
    const main = [];
    for (const s of [1, -1]) {
      const pv = fi.pivotF[s > 0 ? 'L' : 'R'];
      const ps = posts.find((q) => q.s === s);
      const side = [
        [pv.x + s * 0.4, fi.yh + 2.6, pv.z + 0.6],
        [s * (fi.xEndOut - fi.Tf / 2 - 1), fi.yh + 3.2, pv.z + 2.8],
        [s * (fi.xRimOut - 2.5), rimMidTop(ctx, fi.xRimOut - 2.5), zr(fi.xRimOut - 2.5)],
        [s * (xp + 5), rimMidTop(ctx, xp + 5) + 0.5, zr(xp + 5)],
        [s * (xp - 1.5), ps.yr + 0.6, ps.z0 - 0.8],
        [s * (xp - 1.5), (ps.yr + yBar) / 2 + 1, (barZ(xp) + ps.z0) / 2 - 1],
        [s * (xp - 2), yBar + 4.5, barZ(xp - 2)],
        [s * xp * 0.5, yBar + 4.5, barZ(xp * 0.5)]
      ];
      if (s > 0) main.push(...side); else main.push(...side.reverse());
      if (s > 0) main.push([0, yBar + 4.5, barZ(0)]);
    }
    tube(hn, 'wire', main, 0.8, 200);
    for (const s of [1, -1]) {
      const xa = p.DBL / 2 - fi.rN * 0.5;
      tube(hn, 'wire', [[s * (p.DBL / 2 - 1), fi.bridgeMid, zr(p.DBL / 2)], [s * (p.DBL / 2 - fi.rN * 0.45), fi.b * 0.25, zr(p.DBL / 2)], [s * xa, -fi.b * 0.05, -p.rimD / 2 - 0.2]], 0.45, 24);
      tube(hn, 'wire', [[s * (p.DBL / 2 + 1), fi.bridgeMid, zr(p.DBL / 2)], [s * (p.DBL / 2 + 6), rimMidTop(ctx, p.DBL / 2 + 6), zr(p.DBL / 2 + 6)], [s * (xp - 6), rimMidTop(ctx, xp - 6) + 0.5, zr(xp - 6)], [s * (xp - 1.5), rimMidTop(ctx, xp) + 1, zr(xp) - 0.6]], 0.45, 30);
    }
    ctx.dim('front', [fi.xc + fi.a * 0.95, fi.topY, p.rimD / 2 + 0.6], [fi.xc + fi.a * 0.95, yBar, p.rimD / 2 + 0.6], [xb - fi.xc - fi.a * 0.95 + 12, 0, 0], 'Brow bar');
  }

  function buildProtoTemple(ctx, k) {
    const p = ctx.p, s = k === 'L' ? 1 : -1, g = 'temple' + k;
    const W = p.wall, pT = p.podT, pH = p.podH, pL = p.podL;
    const X = (d) => s * (KOFF + d);
    const pr = ctx.prof, at = (z) => pr.at(z), mid = (z) => { const q = at(z); return q.top - q.H / 2; };
    const bT = pr.T0, bH = pr.H0;
    const podY = -2, py0 = podY - pH / 2, py1 = podY + pH / 2, pz0 = -8, pz1 = -8 - pL;
    const ids = k === 'R'
      ? { body: 'FR-04', lid: 'FR-05', tip: 'FR-06', clip: 'FR-07', hinge: 'HG-03', hs: 'FS-02', ls: 'FS-03', te: 'EL-07', me: 'EL-08', harness: 'IC-02' }
      : { body: 'FR-08', lid: 'FR-09', tip: 'FR-10', clip: 'FR-11', hinge: 'HG-04', hs: 'FS-04', ls: 'FS-05', te: 'EL-09', me: 'EL-10', harness: 'IC-03' };
    const cav = 'CAV-' + k;
    ctx.cavity(cav, 'Pod ' + k, g, X(W), X(pT - W), py0 + W, py1 - W, pz0 - W, pz1 + W);

    const body = ctx.part(ids.body, g);
    const zs = loftStations(-0.6, pr.zE, pr.zB + 2);
    body.add(mesh(loftGeom(zs, (z) => { const q = at(z); return rrectPts(0, q.T, q.top - q.H, q.top, 1.0, Math.min(q.T - 1.05, q.H / 2) * 0.9, 6); }, (d, y, z) => [X(d), y, z]), 'pa12'));
    box(body, 'pa12', X(0), X(pT - W), py0, py1, pz0, pz1, 2.0);
    const lid = ctx.part(ids.lid, g);
    box(lid, 'pa12d', X(pT - W), X(pT), py0 + 0.2, py1 - 0.2, pz0 - 0.2, pz1 + 0.2, 1.0);
    const ls = ctx.part(ids.ls, g);
    for (const [y, z] of [[py1 - 2.6, pz0 - 3.2], [py0 + 2.6, pz1 + 3.2]]) {
      cyl(ls, 'steel', 1.4, 0.9, 'x', X(pT + 0.45), y, z, 18);
      cyl(ls, 'steel', 0.8, 4, 'x', X(pT - 2), y, z, 12);
    }
    const hg = ctx.part(ids.hinge, g);
    cyl(hg, 'nisilver', 1.2, 1.5, 'y', 0, 0, 0);
    box(hg, 'nisilver', X(-KOFF), X(1.2), -1.5, 1.5, -0.4, -4.5, 0.2);
    const hs = ctx.part(ids.hs, g);
    cyl(hs, 'steel', 0.7, 5.4, 'y', 0, 0, 0, 16);
    cyl(hs, 'steel', 1.15, 0.6, 'y', 0, 3.0, 0, 20);

    const bIn = 3.4, bOut = 4.4;
    const zt = -(p.lenBend - 26), yt = mid(zt);
    if (k === 'R') {
      const afeb = ctx.part('EC-01', g, { cavity: cav, clash: true });
      box(afeb, 'pcb', X(bIn), X(bOut), -9, 5, -10, -40, 0.2);
      const ads = ctx.part('EC-02', g, { cavity: cav, clash: true });
      box(ads, 'steel', X(bOut), X(bOut + 0.22), -8, 4, -24, -36, 0.05);
      box(ads, 'chip', X(bOut), X(bOut + 1.0), -7, 3, -25, -35, 0.1);
      const sup = ctx.part('EC-03', g, { cavity: cav, clash: true });
      box(sup, 'chip', X(bOut), X(bOut + 1.2), -7.5, -5, -12, -14.5, 0.3);
      box(sup, 'chip', X(bOut), X(bOut + 0.6), -4, -2, -12, -14, 0.05);
      box(sup, 'chip', X(bOut), X(bOut + 0.6), 0, 2, -12, -14, 0.05);
      const sd = ctx.part('EC-04', g, { cavity: cav, clash: true });
      box(sd, 'can', X(bIn - 1.5), X(bIn), -7.75, 3.75, -11, -23.5, 0.1);
      const mcub = ctx.part('EC-05', g, { cavity: cav, clash: true });
      box(mcub, 'pcb', X(bIn), X(bOut), -9, 5, -41.5, -58, 0.2);
      const mod = ctx.part('EC-06', g, { cavity: cav, clash: true });
      box(mod, 'can', X(bOut), X(bOut + 2.2), -7, 3, -42.3, -57.8, 0.2);
      const jack = ctx.part('EC-07', g, { clash: true });
      cyl(jack, 'pa12d', 3.0, 6.5, 'x', X(pT - W - 2.2 + 3.25), podY, -30, 24);
      cyl(jack, 'gold', 0.8, 2, 'x', X(pT + 1.1), podY, -30, 12);
      const ts = ctx.part('EC-08', g);
      box(ts, 'pcb', X(-1.2), X(1.4), yt - 2.5, yt + 2.5, zt - 2.5, zt + 2.5, 0.3);
      cyl(ts, 'steel', 1.2, 0.2, 'x', X(-1.3), yt, zt, 16);
    } else {
      const ab = ctx.part('EC-09', g, { cavity: cav, clash: true });
      box(ab, 'pcb', X(bIn), X(bOut), -9, 5, -10, -50, 0.2);
      const eda = ctx.part('EC-10', g, { cavity: cav, clash: true });
      box(eda, 'chip', X(bOut), X(bOut + 0.9), -4, 0, -14, -18, 0.05);
      const imu = ctx.part('EC-11', g, { cavity: cav, clash: true });
      box(imu, 'chip', X(bOut), X(bOut + 0.8), -3, -0.5, -22, -25, 0.05);
      const ppga = ctx.part('EC-12', g, { cavity: cav, clash: true });
      box(ppga, 'chip', X(bOut), X(bOut + 0.6), -3, -1, -30, -32, 0.05);
      const trig = ctx.part('EC-14', g, { clash: true });
      cyl(trig, 'pa12d', 2.4, 5.5, 'x', X(pT - W - 1.6 + 2.75), podY, -42, 22);
      cyl(trig, 'steel', 0.6, 2, 'x', X(pT + 1.1), podY, -42, 12);
      const ppg = ctx.part('EC-13', g);
      box(ppg, 'pcb', X(-1.2), X(1.4), yt - 2.5, yt + 2.5, zt - 3.5, zt + 3.5, 0.3);
      box(ppg, 'ledg', X(-1.35), X(-1.15), yt - 1.8, yt - 0.6, zt + 1.2, zt + 2.4, 0.05);
      box(ppg, 'chip', X(-1.35), X(-1.15), yt - 0.9, yt + 0.9, zt - 2.2, zt - 0.6, 0.05);
    }

    // comb electrode with buffer pod on the outer face
    const ze = -(p.lenBend - 14), ye = mid(ze), Te = at(ze).T;
    const te = ctx.part(ids.te, g, { clash: false });
    cyl(te, 'gold', 4.0, 0.8, 'x', X(-0.4), ye, ze, 28);
    for (const y of [-1.5, 1.5]) for (const dz of [-2.4, 0, 2.4]) {
      cyl(te, 'gold', 0.6, 1.8, 'x', X(-0.8 - 0.9), ye + y, ze + dz, 10);
      const b = mesh(new T.SphereGeometry(0.6, 10, 8), 'gold'); b.position.set(X(-2.6), ye + y, ze + dz); te.add(b);
    }
    cyl(te, 'steel', 2.0, Te, 'x', X(Te / 2), ye, ze, 16);
    box(te, 'pa12d', X(Te), X(Te + 3.2), ye - 4.5, ye + 4.5, ze - 4.5, ze + 4.5, 1.0);
    ctx.contact(ids.te, g, V(X(-3.2), ye, ze), V(-s, 0, 0));

    const qe = at(pr.zE);
    const tipPts = tipCurvePts(ctx, s, X(qe.T / 2), qe.top - qe.H / 2, pr.zE + 3);
    const tip = ctx.part(ids.tip, g);
    tube(tip, 'siliconep', tipPts, 3.0, 90, true);
    ctx.tip[k] = tipPts[tipPts.length - 1].clone();
    const atm = onTip(tipPts, 0.76, s);
    const me = ctx.part(ids.me, g);
    const mf = frameAt(me, atm.p.clone().addScaledVector(atm.n, 2.4), atm.n);
    const dm = ellipsoid(mf, 'csil', 5, 5, 2.0, 0, 0, 0);
    dm.userData.kind = 'csil';
    cyl(mf, 'steel', 2.2, 1.2, 'z', 0, 0, -1.6, 18);
    ctx.contact(ids.me, g, atm.p.clone().addScaledVector(atm.n, 4.4), atm.n);
    const clip = ctx.part(ids.clip, g);
    const tp = ctx.tip[k];
    box(clip, 'pa12d', tp.x - 3, tp.x + 3, tp.y - 6, tp.y + 3, tp.z - 2, tp.z + 5, 1.2);

    const hn = ctx.part(ids.harness, g);
    const hy = (z) => { const q = at(z); return q.top - q.H + 1.4; };
    const hz = [pz1 - 4, ze + 6, -p.lenBend + 6];
    const tail = tipPts.slice(1, 4).map((v) => v.clone());
    tube(hn, 'wire', [[X(3), py0 + 3, pz1 + 4]].concat(hz.map((z) => [X(at(z).T * 0.5), hy(z), z])).concat(tail.slice(1)), 0.7, 80);

    if (k === 'L') {
      ctx.dim(g, [X(pT), bH / 2, 0], [X(pT), bH / 2, -p.lenBend], [0, 16, 0], 'Length to bend');
      ctx.dim(g, [X(pT), py0, pz0], [X(pT), py0, pz1], [0, -8, 0], 'Pod L');
      ctx.dim(g, [X(pT), py0, pz1], [X(pT), py1, pz1], [0, 0, -10], 'Pod H');
    }
  }

  function buildProtoRear(ctx) {
    const p = ctx.p, h = ctx.head;
    ctx.root.updateMatrixWorld(true);
    const tl = ctx.groups.templeL.localToWorld(ctx.tip.L.clone());
    const tr = ctx.groups.templeR.localToWorld(ctx.tip.R.clone());
    const ys = (tl.y + tr.y) / 2 - 2;
    const q = Math.sqrt(Math.max(0.05, 1 - ((ys - h.cy) / h.ry) ** 2));
    const ax = h.rx * q, az = h.rz * q, o = 1.4;
    const psi0 = Math.atan2(tl.x / (ax + o), (tl.z - h.cz) / (az + o));
    const pts = [[tl.x, ys, tl.z]];
    const n = 16;
    for (let i = 0; i <= n; i++) {
      const psi = psi0 + 0.18 + ((2 * Math.PI - 2 * psi0 - 0.36) * i) / n;
      pts.push([(ax + o) * Math.sin(psi), ys, h.cz + (az + o) * Math.cos(psi)]);
    }
    pts.push([tr.x, ys, tr.z]);
    const strap = ctx.part('FR-12', 'rear');
    sweep(strap, 'strap', pts, 20, 1.6, [0, 1, 0], 160);
    const zIn = h.cz - (az + 2 * o);
    const pz0 = zIn - 16, pz1 = zIn;
    const pod = ctx.part('FR-13', 'rear');
    box(pod, 'pa12d', -25, 25, ys - 18, ys + 18, pz0, pz1, 3);
    ctx.cavity('CAV-REAR', 'Rear pod', 'rear', -23.4, 23.4, ys - 16.4, ys + 16.4, pz0 + 1.6, pz1 - 1.6);
    const cell = ctx.part('PW-01', 'rear', { cavity: 'CAV-REAR', clash: true, cell: true });
    const cz1 = pz1 - 1.6 - 0.3, cz0 = cz1 - p.battT;
    box(cell, 'cell', -p.battL / 2, p.battL / 2, ys - p.battW / 2, ys + p.battW / 2, cz0, cz1, 0.8);
    const pb = ctx.part('EC-15', 'rear', { cavity: 'CAV-REAR', clash: true });
    const bz1 = cz0 - 0.6, bz0 = bz1 - 1.0;
    box(pb, 'pcb', -15, 15, ys - 13, ys + 7, bz0, bz1, 0.3);
    box(pb, 'can', -4.5, 4.5, ys - 17.4, ys - 9, bz0 - 2.6, bz1 + 0.5, 0.6).userData.noCheck = true;
    box(pb, 'chip', 4, 7, ys - 2, ys + 1, bz0 - 0.8, bz0, 0.05);
    box(pb, 'led', -10, -9, ys + 5, ys + 6, bz0 - 0.5, bz0, 0.05);
    const cab = ctx.part('IC-04', 'rear');
    const cp = pts.slice(Math.floor(n / 2) + 1).map((v) => {
      const r = Math.hypot(v[0], v[2] - h.cz) || 1;
      return [v[0] * (1 + 1.6 / r), v[1] + 8.5, h.cz + (v[2] - h.cz) * (1 + 1.6 / r)];
    });
    tube(cab, 'wire', [[0, ys + 8.5, zIn - 1]].concat(cp), 0.9, 80);
  }

  function buildProto(ctx) {
    buildFrontBase(ctx);
    buildProtoFront(ctx);
    buildProtoTemple(ctx, 'R');
    buildProtoTemple(ctx, 'L');
    buildProtoRear(ctx);
  }

  /* ---------------- schematic head (ghost) ---------------- */
  G.buildHead = function (ctx, ghostColor) {
    const h = ctx.head, p = ctx.p;
    const grp = new T.Group();
    grp.name = 'head';
    const gm = () => new T.MeshStandardMaterial({ color: ghostColor, roughness: 0.9, transparent: true, opacity: 0.16, depthWrite: false, side: T.DoubleSide });
    const add = (geom, sx, sy, sz, x, y, z) => { const m = new T.Mesh(geom, gm()); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.userData.ghost = true; grp.add(m); return m; };
    add(new T.SphereGeometry(1, 48, 32), h.rx, h.ry, h.rz, h.cx, h.cy, h.cz);
    add(new T.SphereGeometry(1, 40, 24), h.rx * 0.78, 64, 62, 0, -52, -74);
    add(new T.CylinderGeometry(1, 1, 1, 32), 44, 80, 46, 0, -125, -112);
    // nose
    const nx = 14, ny = 14, pos = [], idx = [];
    for (let j = 0; j <= ny; j++) {
      const y = 14 - (45 * j) / ny;
      const row = h.noseRow(y);
      for (let i = 0; i <= nx; i++) {
        const u = -1 + (2 * i) / nx;
        const x = u * row[1];
        pos.push(x, y, h.noseZ(x, y));
      }
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const ng = new T.BufferGeometry();
    ng.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    ng.setIndex(idx);
    ng.computeVertexNormals();
    add(ng, 1, 1, 1, 0, 0, 0);
    // ears: top of each ear sits just under the temple at the bend
    ctx.root.updateMatrixWorld(true);
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      const es = ctx.info.earSupport && ctx.info.earSupport[k];
      const yTop = es ? ctx.groups['temple' + k].localToWorld(es.clone()).y - 0.5 : ctx.temple[k].pivot.y - ctx.fi.Hf / 2 - 0.5;
      const hw = h.halfWidthAt(yTop - 20, -p.earDist - 10);
      const e = add(new T.SphereGeometry(1, 32, 20), 5, 27, 14, s * (hw + 3), yTop - 24, -p.earDist - 11);
      e.rotation.x = -0.18;
    }
    return grp;
  };

  /* ---------------- public build ---------------- */
  G.build = function (variant, params) {
    const ctx = new Ctx(variant, params);
    ctx.head = G.headModel(params);
    ctx.fi = frameInfo(ctx);
    ctx.groups.front.rotation.x = deg(params.tilt);
    placeTemples(ctx);
    if (ctx.isProto) buildProto(ctx); else buildProduct(ctx);
    ctx.root.updateMatrixWorld(true);
    return ctx;
  };
})(window.EEG = window.EEG || {});
