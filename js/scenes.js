'use strict';
// ---------- the scenery of the special battles: the stars, planets and asteroids of space, and D-Day's beach obstacles ----------
Object.assign(Scenery, {
  initSpace(scene) {
    scene.fog = new THREE.FogExp2(0x03040c, 0.00001); this.hemi.color.setHex(0xaab8e8); this.hemi.groundColor.setHex(0x303048); this.hemi.intensity = 0.55; this.sun.intensity = 1.15;
    const R = rng32(77), g = this.sky = new THREE.Group(); scene.add(g);
    const N = 3800, p = new Float32Array(N * 3), c = new Float32Array(N * 3), v = new THREE.Vector3(), tint = [[1, 1, 1], [0.75, 0.85, 1], [1, 0.9, 0.7], [1, 0.7, 0.6]];
    for (let i = 0; i < N; i++) {
      v.set(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1); if (i > N * 0.55) v.y *= 0.22; if (v.lengthSq() < 0.01) v.x = 1;      // more of them along the Milky Way
      v.normalize().applyAxisAngle(new THREE.Vector3(0, 0, 1), 0.5).multiplyScalar(9500); p.set([v.x, v.y, v.z], i * 3); const t = tint[(R() * 4) | 0], b = 0.35 + R() * 0.65; c.set([t[0] * b, t[1] * b, t[2] * b], i * 3);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(p, 3)); sg.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const flat = o => { o.material.fog = false; o.material.depthWrite = false; o.frustumCulled = false; o.renderOrder = -5; g.add(o); return o; };
    flat(new THREE.Points(sg, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true })));
    const cloud = (key, col, x, y, z, s) => flat(new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, map: tex(key, 256, 256, (q, w, h, r) => {
      for (let i = 0; i < 46; i++) { const a = r() * 6.3, d = r() * r() * 82, X = 128 + Math.cos(a) * d * 1.15, Y = 128 + Math.sin(a) * d * 0.7, e = 14 + r() * 34, G = q.createRadialGradient(X, Y, 0, X, Y, e); G.addColorStop(0, col); G.addColorStop(1, 'rgba(0,0,0,0)'); q.globalAlpha = 0.12; q.fillStyle = G; q.fillRect(0, 0, w, h); } }) }))).position.set(x, y, z).parent;
    const place = (o, x, y, z, s) => { o.position.set(x, y, z); o.scale.setScalar(s); return o; };
    const neb = (key, col, x, y, z, s) => { cloud(key, col, x, y, z); place(g.children[g.children.length - 1], x, y, z, s); };
    neb('nebA', '#7a3cff', -5200, 1900, -6200, 6200); neb('nebB', '#ff4a7a', 6300, 2600, -4300, 5000); neb('nebC', '#2aa0ff', 3300, -2300, 7000, 6400);
    neb('sunglow', '#ffd890', -4400, 4600, 5200, 3600); flat(new THREE.Mesh(new THREE.SphereGeometry(230, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfff3d0 }))).position.set(-4400, 4600, 5200); this.sun.position.set(-4400, 4600, 5200).normalize();
    const planet = (key, r, x, y, z, cols, ring) => {
      const t = tex(key, 512, 256, (q, w, h, k) => { q.fillStyle = cols[0]; q.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { q.globalAlpha = 0.12 + k() * 0.3; q.fillStyle = cols[1 + (k() * (cols.length - 1) | 0)]; if (ring) q.fillRect(0, k() * h, w, 2 + k() * 14); else for (let j = 0; j < 7; j++) { q.beginPath(); q.ellipse(k() * w, k() * h, 12 + k() * 46, 5 + k() * 18, k() * 3, 0, 6.3); q.fill(); } } });
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 28), new THREE.MeshLambertMaterial({ map: t })); m.position.set(x, y, z); m.material.fog = false; m.renderOrder = -4; g.add(m);
      if (ring) { const o = new THREE.Mesh(new THREE.RingGeometry(r * 1.35, r * 2.1, 64), new THREE.MeshBasicMaterial({ color: 0xd8c8a0, transparent: true, opacity: 0.4, side: THREE.DoubleSide, fog: false, depthWrite: false })); o.rotation.set(1.25, 0.3, 0); m.add(o); }
      return m;
    };
    this.planets = [planet('plA', 1500, 2600, -2900, -7000, ['#2a5fa8', '#3d8a4a', '#e8eef4', '#8a7a4a', '#1c4a8a'], false), planet('plB', 900, -7800, 900, 1600, ['#c89a60', '#8a5a38', '#e8d0a0', '#a87048'], true), planet('plC', 300, 5200, 2300, 5600, ['#9a9a98', '#6c6c70', '#c4c4c0'], false)];
    // asteroids: drawn only (nothing collides with them), kept clear of the stations and out of the ships' lane
    const geo = new THREE.IcosahedronGeometry(1, 1), q = geo.attributes.position, key = new Map(); for (let i = 0; i < q.count; i++) { const k = q.getX(i).toFixed(2) + q.getY(i).toFixed(2) + q.getZ(i).toFixed(2); if (!key.has(k)) key.set(k, 0.72 + R() * 0.5); const f = key.get(k); q.setXYZ(i, q.getX(i) * f, q.getY(i) * f * 0.8, q.getZ(i) * f); } geo.computeVertexNormals();
    const A = 620, im = this.rocks = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0x8d8074, flatShading: true }), A), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler();
    for (let i = 0; i < A; i++) { const s = i < 60 ? 26 + R() * 60 : 2 + R() * 13, side = R() < 0.5 ? 1 : -1, y = side * (s * 1.1 + 48 + R() * R() * 330); P.set((R() * 2 - 1) * 6900, y, (R() * 2 - 1) * 3700); Q.setFromEuler(E.set(R() * 6, R() * 6, R() * 6)); S.set(s, s * (0.7 + R() * 0.5), s); im.setMatrixAt(i, M.compose(P, Q, S)); }
    im.frustumCulled = false; scene.add(im);
    const D = 500, dp = new Float32Array(D * 3); this.dustP = dp; for (let i = 0; i < D * 3; i++) dp[i] = (R() * 2 - 1) * 160; const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); this.dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0x9fb4d8, size: 0.5, transparent: true, opacity: 0.6 })); this.dust.frustumCulled = false; scene.add(this.dust);   // dust streaming past, so speed can be felt
  },
  renderSpace(dt, cam, time) {
    this.sky.position.copy(cam.position); this.planets.forEach((p, i) => { p.rotation.y = time * 0.006 * (i + 1); });
    const a = this.dustP, c = cam.position, W = 320; for (let i = 0; i < a.length; i += 3) { a[i] = c.x + (((a[i] - c.x + 160) % W) + W) % W - 160; a[i + 1] = c.y + (((a[i + 1] - c.y + 160) % W) + W) % W - 160; a[i + 2] = c.z + (((a[i + 2] - c.z + 160) % W) + W) % W - 160; }
    this.dust.geometry.attributes.position.needsUpdate = true; this.rain.visible = this.snow.visible = false;
  },
  // steel hedgehogs, stakes and wire along the invasion beaches (TH.props.hedgehogs: strips of coast as lon / lat pairs)
  // streets of bombed-out buildings: broken walls and rubble (scenery only, nothing collides with them)
  initRuins(scene, o) {
    const R = rng32(1945), list = [], put = (x, y, z, w, h, d, yaw, c) => list.push([x, y, z, w, h, d, yaw, c]);
    for (const [x0, z0, x1, z1] of o.ruins) for (let gx = x0; gx <= x1; gx += 58) for (let gz = z0; gz <= z1; gz += 58) {
      const x = gx + (R() - 0.5) * 10, z = gz + (R() - 0.5) * 10, W = 22 + R() * 14, D = 18 + R() * 12, tall = 7 + R() * 15, c = Math.floor(R() * 4);
      if (R() < 0.22 || Math.abs(z - o.avenue) < 40 || sdf(x, z) < 45 || o.clear.some(q => Math.hypot(x - q[0], z - q[1]) < q[2])) continue;
      const y = terrainH(x, z) - 1, n = 3;
      for (let s = 0; s < 4; s++) for (let i = 0; i < n; i++) {
        const h = R() < 0.2 ? 0 : tall * (0.35 + R() * 0.75); if (h < 1) continue; const t = (i + 0.5) / n - 0.5;
        if (s < 2) put(x + t * W, y + h / 2, z + (s ? 0.5 : -0.5) * D, W / n, h, 1.3, 0, c); else put(x + (s === 2 ? 0.5 : -0.5) * W, y + h / 2, z + t * D, 1.3, h, D / n, 0, c);
      }
      for (let i = 0; i < 4; i++) { const k = 2 + R() * 5; put(x + (R() - 0.5) * W * 1.3, y + 1, z + (R() - 0.5) * D * 1.3, k, k * 0.6, k, R() * 3, c); }
    }
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), list.length), M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Z = new THREE.Vector3(), C = new THREE.Color(), cols = [0x7d7468, 0x8a6a58, 0x6d6a66, 0x92866f];
    list.forEach((q, i) => { im.setMatrixAt(i, M.compose(P.set(q[0], q[1], q[2]), Q.setFromEuler(E.set(0, q[6], 0)), Z.set(q[3], q[4], q[5]))); im.setColorAt(i, C.setHex(cols[q[7]]).multiplyScalar(0.75 + R() * 0.35)); });
    im.frustumCulled = false; scene.add(im);
  },
  initProps(scene) {
    if (TH.props && TH.props.ruins) this.initRuins(scene, TH.props);
    const H = TH.props && TH.props.hedgehogs; if (!H) return;
    const g = new THREE.Group(), st = mat(0x5a3f30), wood = mat(0x5b4a35); for (let i = 0; i < 3; i++) { const b = bx(g, 0.35, 5, 0.35, st, 0, 1.2, 0); b.rotation.set(i === 0 ? 0.95 : i === 1 ? -0.95 : 0, 0, i === 2 ? 0.95 : i === 1 ? 0.55 : -0.55); } mergeParts(g);
    const s = new THREE.Group(); const pole = cyl(s, 0.2, 0.25, 6, wood, 0, 1.5, 0, 'y'); pole.rotation.x = 0.6; const disc = cyl(s, 0.5, 0.5, 0.3, st, 0, 4, 1.7, 'y'); disc.rotation.x = 0.6; s.updateMatrix(); for (const o of s.children) o.updateMatrix();
    const coil = new THREE.TorusGeometry(0.9, 0.05, 3, 8), wire = mat(0x3c3c3c), spots = [[], [], []], R = rng32(6);
    for (const [a0, b0, a1, b1] of H) {
      const p = LL(a0, b0), q = LL(a1, b1), n = Math.round(Math.hypot(q.x - p.x, q.z - p.z) / 15);
      for (let i = 0; i < n; i++) for (const [k, off] of [[0, -14], [1, -34], [0, 2], [2, 48], [2, 50]]) {
        if (k < 2 && R() < 0.35) continue; let x = p.x + (q.x - p.x) * (i + R()) / n, z = p.z + (q.z - p.z) * (i + R()) / n; for (let j = 0; j < 60; j++) { const d = sdf(x, z) - off; if (Math.abs(d) < 3) break; const gr = sdGrad(x, z); x -= gr[0] * clamp(d, -12, 12); z -= gr[1] * clamp(d, -12, 12); }
        if (cliffAt(x, z) > 0.2 || Math.abs(sdf(x, z) - off) > 8) continue; spots[k].push([x, terrainH(x, z), z, R() * 6.3]);
      }
    }
    const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    const inst = (geo, m, list, turn) => { if (!list.length) return; const im = new THREE.InstancedMesh(geo, m, list.length); list.forEach((q, i) => { P.set(q[0], q[1] + (turn ? 0.8 : 0), q[2]); im.setMatrixAt(i, M.compose(P, Q.setFromEuler(E.set(0, turn ? q[3] * 0.3 : q[3], 0)), one)); }); im.frustumCulled = false; scene.add(im); };
    inst(g.children[0].geometry, st, spots[0]); inst(pole.geometry.clone().applyMatrix4(pole.matrix), wood, spots[1]); inst(coil, wire, spots[2].concat(spots[2].map(q => [q[0] + 1.4, q[1], q[2] + 0.8, q[3]]), spots[2].map(q => [q[0] - 1.4, q[1], q[2] - 0.5, q[3]])), true);
  }
});
