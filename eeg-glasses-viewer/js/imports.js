/* ==========================================================================
   CAD and head-scan import: parse STL / GLB / OBJ / PLY into plain
   geometries, hold them in memory for this viewer, compose alignment
   matrices, align a scan by three landmarks, and measure electrode skin
   gaps by raycasting against the scan (uniform grid in scan coordinates).
   Meshes are never written to browser storage. Only the alignment numbers
   are remembered per file name, so reloading the same file restores them.
   ========================================================================== */
(function (EEG) {
  'use strict';
  let T = null;
  let A = null;
  const SCAN = '__scan';
  const rad = (d) => (d * Math.PI) / 180;
  const r2 = (x) => Math.round(x * 100) / 100;

  const I = (EEG.imp = {
    SCAN,
    parts: { proto: {}, product: {} },  // variant -> part id -> record
    scan: null,                          // head scan record (shared by both variants)
    UNITS: { mm: 1, cm: 10, m: 1000, in: 25.4 },
    MAX_TRIS: 4e6,
    MAX_BYTES: 300 * 1024 * 1024,
    RAY: 25                              // skin-gap search distance either side of the tip, mm
  });
  I.init = function (THREE, addons) { T = THREE; A = addons; };
  I.ready = () => !!(T && A && A.STLLoader && A.GLTFLoader);

  /* ---------------- parsing ---------------- */
  I.parse = async function (file) {
    const name = file.name || 'file';
    const fmt = ((name.match(/\.([a-z0-9]+)$/i) || [])[1] || '').toLowerCase();
    if (file.size > I.MAX_BYTES) throw new Error('file is larger than ' + Math.round(I.MAX_BYTES / 1048576) + ' MB');
    let geoms = [], root = null;
    if (fmt === 'stl') geoms = [new A.STLLoader().parse(await file.arrayBuffer())];
    else if (fmt === 'ply') {
      const g = new A.PLYLoader().parse(await file.arrayBuffer());
      if (!g.index) throw new Error('this PLY is a point cloud (no faces); export a mesh');
      geoms = [g];
    } else if (fmt === 'obj') root = new A.OBJLoader().parse(await file.text());
    else if (fmt === 'glb' || fmt === 'gltf') root = (await parseGLTF(fmt === 'glb' ? await file.arrayBuffer() : await file.text())).scene;
    else throw new Error('unsupported type “.' + fmt + '” (use STL, GLB, OBJ or PLY)');
    if (root) {
      root.updateMatrixWorld(true);
      root.traverse((o) => {
        if (!o.isMesh || !o.geometry || !o.geometry.getAttribute('position')) return;
        const g = o.geometry.clone();
        g.applyMatrix4(o.matrixWorld);
        geoms.push(g);
      });
    }
    geoms = geoms.map(clean).filter(Boolean);
    if (!geoms.length) throw new Error('no triangles found');
    const st = stats(geoms);
    if (st.tris > I.MAX_TRIS) { geoms.forEach((g) => g.dispose()); throw new Error((st.tris / 1e6).toFixed(1) + ' M triangles is too many (limit ' + I.MAX_TRIS / 1e6 + ' M); decimate the mesh first'); }
    return Object.assign({ name, size: file.size, fmt, geoms }, st);
  };
  /* A mesh given as float32 xyz positions and uint32 triangle indices (bundled CAD). */
  I.parseArrays = function (name, pos, idx) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setIndex(new T.BufferAttribute(idx, 1));
    let geoms = [clean(g)].filter(Boolean);
    if (!geoms.length) throw new Error('no triangles found');
    // CAD meshes mix smooth surfaces and sharp edges: keep normals smooth only across edges under 35°
    if (A.toCreasedNormals) geoms = geoms.map((x) => { const c = A.toCreasedNormals(x, Math.PI * 35 / 180); c.computeBoundingBox(); c.computeBoundingSphere(); if (c !== x) x.dispose(); return c; });
    return Object.assign({ name, size: pos.byteLength + idx.byteLength, fmt: 'json', geoms }, stats(geoms));
  };
  function parseGLTF(data) {
    return new Promise((res, rej) => new A.GLTFLoader().parse(data, '', res, (e) => {
      const m = String((e && e.message) || e);
      rej(new Error(/DRACO|meshopt|KTX2/i.test(m) ? 'compressed glTF (Draco / meshopt / KTX2) is not supported; export without compression'
        : /fetch|load|uri/i.test(m) ? 'glTF with external files cannot be read; export a single .glb' : m));
    }));
  }
  /* Keep only plain float positions (+ index), then flat/smooth normals. */
  function clean(g) {
    const pos = g.getAttribute('position');
    if (!pos || pos.count < 3) return null;
    let arr;
    if (!pos.isInterleavedBufferAttribute && pos.itemSize === 3 && pos.array instanceof Float32Array && pos.array.length === pos.count * 3) arr = pos.array;
    else {
      arr = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) { arr[3 * i] = pos.getX(i); arr[3 * i + 1] = pos.getY(i); arr[3 * i + 2] = pos.getZ(i); }
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(arr, 3));
    if (g.index) {
      const n = g.index.count - (g.index.count % 3);
      if (n < 3) return null;
      const ix = pos.count > 65535 ? new Uint32Array(n) : new Uint16Array(n);
      for (let i = 0; i < n; i++) ix[i] = g.index.getX(i);
      out.setIndex(new T.BufferAttribute(ix, 1));
    } else if (pos.count % 3) return null;
    if (g !== out) g.dispose();
    out.computeVertexNormals();
    out.computeBoundingBox();
    out.computeBoundingSphere();
    return out;
  }
  function triSource(g) {
    const ix = g.index ? g.index.array : null;
    return { p: g.attributes.position.array, ix, n: ix ? ix.length / 3 : g.attributes.position.count / 3 };
  }
  function readTri(s, t, o) {
    let a, b, c;
    if (s.ix) { a = s.ix[3 * t] * 3; b = s.ix[3 * t + 1] * 3; c = s.ix[3 * t + 2] * 3; } else { a = 9 * t; b = a + 3; c = a + 6; }
    const p = s.p;
    o[0] = p[a]; o[1] = p[a + 1]; o[2] = p[a + 2]; o[3] = p[b]; o[4] = p[b + 1]; o[5] = p[b + 2]; o[6] = p[c]; o[7] = p[c + 1]; o[8] = p[c + 2];
  }
  /* Bounding box, triangle count, signed volume and centroid (file units).
     The sign of the volume tells whether faces wind outward (+1) or inward
     (-1); comparing two reference points tells whether the mesh is closed. */
  function stats(geoms) {
    const box = new T.Box3();
    geoms.forEach((g) => box.union(g.boundingBox));
    const c0 = box.getCenter(new T.Vector3()), c1 = box.min;
    const v = new Float64Array(9);
    let tris = 0, vol0 = 0, vol1 = 0, cx = 0, cy = 0, cz = 0;
    for (const g of geoms) {
      const s = triSource(g);
      for (let t = 0; t < s.n; t++) {
        readTri(s, t, v);
        const ax = v[0] - c0.x, ay = v[1] - c0.y, az = v[2] - c0.z, bx = v[3] - c0.x, by = v[4] - c0.y, bz = v[5] - c0.z, qx = v[6] - c0.x, qy = v[7] - c0.y, qz = v[8] - c0.z;
        const d = (ax * (by * qz - bz * qy) + ay * (bz * qx - bx * qz) + az * (bx * qy - by * qx)) / 6;
        vol0 += d; cx += d * (ax + bx + qx) / 4; cy += d * (ay + by + qy) / 4; cz += d * (az + bz + qz) / 4;
        const ex = v[0] - c1.x, ey = v[1] - c1.y, ez = v[2] - c1.z, fx = v[3] - c1.x, fy = v[4] - c1.y, fz = v[5] - c1.z, hx = v[6] - c1.x, hy = v[7] - c1.y, hz = v[8] - c1.z;
        vol1 += (ex * (fy * hz - fz * hy) + ey * (fz * hx - fx * hz) + ez * (fx * hy - fy * hx)) / 6;
        tris++;
      }
    }
    const closed = Math.abs(vol0) > 1e-12 && Math.abs(vol0 - vol1) <= 0.01 * Math.abs(vol0);
    const centroid = Math.abs(vol0) > 1e-12 ? new T.Vector3(cx / vol0 + c0.x, cy / vol0 + c0.y, cz / vol0 + c0.z) : c0.clone();
    return { tris, bbox: box, vol: Math.abs(vol0), closed, centroid, orient: vol0 < 0 ? -1 : 1 };
  }

  /* ---------------- records and alignment ---------------- */
  I.k = (rec) => (I.UNITS[rec.units] || 1) * (rec.scale || 1);
  I.matrix = function (rec) {
    const k = I.k(rec);
    const q = new T.Quaternion().setFromEuler(new T.Euler(rad(rec.rot[0]), rad(rec.rot[1]), rad(rec.rot[2]), 'XYZ'));
    return new T.Matrix4().compose(new T.Vector3().fromArray(rec.offset), q, new T.Vector3(k, k, k));
  };
  /* Unit whose scaled size is closest to the expected size (log ratio). */
  I.guessUnits = function (rawDiag, expectDiag, fmt) {
    let best = fmt === 'glb' || fmt === 'gltf' ? 'm' : 'mm', err = Infinity;
    if (!(rawDiag > 0) || !(expectDiag > 0)) return best;
    for (const u of Object.keys(I.UNITS)) {
      const e = Math.abs(Math.log((rawDiag * I.UNITS[u]) / expectDiag));
      if (e < err - 1e-9) { err = e; best = u; }
    }
    return best;
  };
  /* Offset that puts the file's bbox centre at `target` (alignment frame). */
  I.centreOffset = function (rec, target) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(rad(rec.rot[0]), rad(rec.rot[1]), rad(rec.rot[2]), 'XYZ'));
    const c = rec.bbox.getCenter(new T.Vector3()).multiplyScalar(I.k(rec)).applyQuaternion(q);
    return [r2(target.x - c.x), r2(target.y - c.y), r2(target.z - c.z)];
  };
  I.record = function (parsed, extra) {
    return Object.assign({
      file: parsed.name, size: parsed.size, fmt: parsed.fmt, geoms: parsed.geoms, tris: parsed.tris, bbox: parsed.bbox,
      vol: parsed.vol, closed: parsed.closed, centroid: parsed.centroid, orient: parsed.orient,
      units: 'mm', offset: [0, 0, 0], rot: [0, 0, 0], scale: 1
    }, extra || {});
  };
  I.dispose = function (rec) { if (rec && rec.geoms) rec.geoms.forEach((g) => g.dispose()); };
  /* Raw file size in mm along X / Y / Z after units and scale (before rotation). */
  I.sizeMM = function (rec) { return rec.bbox.getSize(new T.Vector3()).multiplyScalar(I.k(rec)); };

  /* Alignment numbers only, keyed by target + file name + byte size. */
  const MEM = 'eegwb.importAlign.v1';
  const FIELDS = ['mode', 'frame', 'units', 'offset', 'rot', 'scale', 'landmarks', 'visible', 'use', 'opacity'];
  I.key = (target, vk, rec) => (target === SCAN ? 'scan' : vk + '/' + target) + '|' + rec.file + '|' + rec.size;
  I.recall = function (key) {
    try { const all = JSON.parse(localStorage.getItem(MEM) || '{}'); return all[key] ? all[key].d : null; } catch (e) { return null; }
  };
  I.remember = function (key, rec) {
    try {
      const all = JSON.parse(localStorage.getItem(MEM) || '{}');
      const d = {};
      FIELDS.forEach((f) => { if (rec[f] !== undefined) d[f] = rec[f]; });
      all[key] = { t: Date.now(), d };
      const keys = Object.keys(all).sort((a, b) => all[b].t - all[a].t);
      keys.slice(40).forEach((k) => delete all[k]);
      localStorage.setItem(MEM, JSON.stringify(all));
    } catch (e) { /* storage unavailable */ }
  };

  /* ---------------- landmark alignment ----------------
     src: nasion, left ear top, right ear top picked on the scan (file units).
     tgt: the same landmarks on the model (world mm). Rotation comes from the
     ear line and the nasion direction; the nasion lands exactly on target. */
  function frameOf(N, L, R) {
    const o = L.clone().add(R).multiplyScalar(0.5);
    const x = L.clone().sub(R).normalize();
    const z = N.clone().sub(o);
    z.addScaledVector(x, -z.dot(x)).normalize();
    const y = new T.Vector3().crossVectors(z, x);
    return { o, x, y, z, m: new T.Matrix4().makeBasis(x, y, z) };
  }
  I.landmarkAlign = function (rec, srcRaw, tgt, earDist) {
    const k = I.k(rec);
    const src = srcRaw.map((a) => new T.Vector3().fromArray(a).multiplyScalar(k));
    const fs = frameOf(src[0], src[1], src[2]), ft = frameOf(tgt[0], tgt[1], tgt[2]);
    const R = ft.m.clone().multiply(fs.m.clone().transpose());
    const e = new T.Euler().setFromRotationMatrix(R, 'XYZ');
    const n = src[0].clone().applyMatrix4(R);
    const offset = [r2(tgt[0].x - n.x), r2(tgt[0].y - n.y), r2(tgt[0].z - n.z)];
    const depthS = src[0].clone().sub(fs.o).dot(fs.z), depthT = tgt[0].clone().sub(ft.o).dot(ft.z);
    const M = new T.Matrix4().makeRotationFromEuler(e).setPosition(offset[0], offset[1], offset[2]);
    const miss = (src[1].clone().applyMatrix4(M).distanceTo(tgt[1]) + src[2].clone().applyMatrix4(M).distanceTo(tgt[2])) / 2;
    return {
      offset, rot: [r2((e.x * 180) / Math.PI), r2((e.y * 180) / Math.PI), r2((e.z * 180) / Math.PI)],
      info: { earDist: earDist + depthS - depthT, earWidth: src[1].distanceTo(src[2]), earWidthModel: tgt[1].distanceTo(tgt[2]), miss }
    };
  };

  /* ---------------- scan raycasting ---------------- */
  I.buildGrid = function (geoms) {
    const srcs = geoms.map(triSource);
    const off = [];
    let N = 0;
    for (const s of srcs) { off.push(N); N += s.n; }
    const box = new T.Box3();
    geoms.forEach((g) => box.union(g.boundingBox));
    const size = box.getSize(new T.Vector3());
    const per = Math.max(8, Math.min(160, Math.round(Math.cbrt(N / 2))));
    const cs = Math.max(size.x, size.y, size.z, 1e-9) / per;
    const n = [Math.floor(size.x / cs) + 1, Math.floor(size.y / cs) + 1, Math.floor(size.z / cs) + 1];
    const min = [box.min.x, box.min.y, box.min.z];
    const nc = n[0] * n[1] * n[2];
    const count = new Uint32Array(nc + 1);
    const v = new Float64Array(9);
    const cell = (x, a) => Math.min(n[a] - 1, Math.max(0, Math.floor((x - min[a]) / cs)));
    const range = (out) => {
      for (let a = 0; a < 3; a++) {
        const lo = Math.min(v[a], v[a + 3], v[a + 6]), hi = Math.max(v[a], v[a + 3], v[a + 6]);
        out[2 * a] = cell(lo, a); out[2 * a + 1] = cell(hi, a);
      }
    };
    const rg = new Int32Array(6);
    const each = (fn) => {
      for (let si = 0; si < srcs.length; si++) {
        const s = srcs[si];
        for (let t = 0; t < s.n; t++) {
          readTri(s, t, v); range(rg);
          for (let z = rg[4]; z <= rg[5]; z++) for (let y = rg[2]; y <= rg[3]; y++) for (let x = rg[0]; x <= rg[1]; x++) fn((z * n[1] + y) * n[0] + x, off[si] + t);
        }
      }
    };
    each((c) => { count[c + 1]++; });
    for (let i = 1; i <= nc; i++) count[i] += count[i - 1];
    const items = new Uint32Array(count[nc]);
    const cur = count.slice(0, nc);
    each((c, t) => { items[cur[c]++] = t; });
    return { srcs, off, min, cs, n, start: count, items };
  };
  function srcOf(grid, t) {
    let lo = 0, hi = grid.off.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (grid.off[m] <= t) lo = m; else hi = m - 1; }
    return lo;
  }
  /* All crossings of segment o→o+d (file units): [{t in 0..1, f = dot(face normal, d)}]. */
  I.segmentHits = function (grid, o, d) {
    const hits = [], seen = new Set();
    const O = [o.x, o.y, o.z], D = [d.x, d.y, d.z], n = grid.n, cs = grid.cs, min = grid.min;
    let t0 = 0, t1 = 1;
    for (let a = 0; a < 3; a++) {
      const lo = min[a], hi = min[a] + n[a] * cs;
      if (Math.abs(D[a]) < 1e-15) { if (O[a] < lo || O[a] > hi) return hits; continue; }
      let ta = (lo - O[a]) / D[a], tb = (hi - O[a]) / D[a];
      if (ta > tb) { const s = ta; ta = tb; tb = s; }
      t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
      if (t0 > t1) return hits;
    }
    const ix = [0, 0, 0], step = [0, 0, 0], tMax = [0, 0, 0], tDel = [0, 0, 0];
    for (let a = 0; a < 3; a++) {
      const p = O[a] + D[a] * t0;
      ix[a] = Math.min(n[a] - 1, Math.max(0, Math.floor((p - min[a]) / cs)));
      step[a] = D[a] > 0 ? 1 : D[a] < 0 ? -1 : 0;
      tMax[a] = step[a] ? (min[a] + (ix[a] + (step[a] > 0 ? 1 : 0)) * cs - O[a]) / D[a] : Infinity;
      tDel[a] = step[a] ? cs / Math.abs(D[a]) : Infinity;
    }
    const v = new Float64Array(9);
    for (let guard = 0; guard < 4096; guard++) {
      const c = (ix[2] * n[1] + ix[1]) * n[0] + ix[0];
      for (let k = grid.start[c]; k < grid.start[c + 1]; k++) {
        const t = grid.items[k];
        if (seen.has(t)) continue;
        seen.add(t);
        const si = srcOf(grid, t);
        readTri(grid.srcs[si], t - grid.off[si], v);
        const e1x = v[3] - v[0], e1y = v[4] - v[1], e1z = v[5] - v[2], e2x = v[6] - v[0], e2y = v[7] - v[1], e2z = v[8] - v[2];
        const px = D[1] * e2z - D[2] * e2y, py = D[2] * e2x - D[0] * e2z, pz = D[0] * e2y - D[1] * e2x;
        const det = e1x * px + e1y * py + e1z * pz;
        if (Math.abs(det) < 1e-24) continue;
        const inv = 1 / det, tx = O[0] - v[0], ty = O[1] - v[1], tz = O[2] - v[2];
        const u = (tx * px + ty * py + tz * pz) * inv;
        if (u < 0 || u > 1) continue;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
        const w = (D[0] * qx + D[1] * qy + D[2] * qz) * inv;
        if (w < 0 || u + w > 1) continue;
        const s = (e2x * qx + e2y * qy + e2z * qz) * inv;
        if (s < 0 || s > 1) continue;
        hits.push({ t: s, f: -det });
      }
      let a = tMax[0] < tMax[1] ? (tMax[0] < tMax[2] ? 0 : 2) : (tMax[1] < tMax[2] ? 1 : 2);
      if (tMax[a] > t1) break;
      ix[a] += step[a];
      if (ix[a] < 0 || ix[a] >= n[a]) break;
      tMax[a] += tDel[a];
    }
    return hits;
  };
  /* Skin gap along the contact normal n (world, pointing into the skin) from
     tip p (world): + = air gap to the first skin surface ahead, − = tip is
     under the skin by that depth. null = no surface within ±RAY mm. */
  I.rayGap = function (scan, p, n, R) {
    R = R || I.RAY;
    if (!scan.grid) scan.grid = I.buildGrid(scan.geoms);
    const inv = new T.Matrix4().copy(scan.matrix).invert();
    const a = p.clone().addScaledVector(n, -R).applyMatrix4(inv);
    const b = p.clone().addScaledVector(n, R).applyMatrix4(inv);
    const hits = I.segmentHits(scan.grid, a, b.clone().sub(a));
    let fwd = null, back = null;
    for (const h of hits) {
      const s = (h.t - 0.5) * 2 * R, enter = h.f * scan.orient < 0;
      if (s >= 0) { if (!fwd || s < fwd.s) fwd = { s, enter }; } else if (!back || -s < back.s) back = { s: -s, enter };
    }
    // nearest skin-facing surface wins: ahead = air gap, behind = tip is under it
    // (robust to inner shells and scan debris further along the ray)
    let gap = null;
    if (back && back.enter && !(fwd && fwd.enter && fwd.s < back.s)) gap = -back.s;
    else if (fwd && fwd.enter) gap = fwd.s;
    return gap == null ? null : { gap, point: p.clone().addScaledVector(n, gap) };
  };
})(window.EEG = window.EEG || {});
