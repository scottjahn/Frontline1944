'use strict';
// ---------- what nature looks like: storms, tornadoes, tsunamis, the level 10 flood, day and night, animals, snakes, towns ----------
// Only draws what hazards.js decides, and puts the storms on the maps. The rules never look in here.

// several simple shapes joined into one, each in its own colour: [geometry, colour, x, y, z, turn x, turn y, turn z]
function paintedGeo(list) {
  const parts = list.map(([g, col, x, y, z, a, b, c]) => {
    const q = g.index ? g.toNonIndexed() : g; if (a) q.rotateX(a); if (c) q.rotateZ(c); if (b) q.rotateY(b); q.translate(x || 0, y || 0, z || 0); return [q, new THREE.Color(col)];
  }), n = parts.reduce((s, p) => s + p[0].attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), cl = new Float32Array(n * 3); let i = 0;
  for (const [q, k] of parts) { const m = q.attributes.position.count; pos.set(q.attributes.position.array, i * 3); nor.set(q.attributes.normal.array, i * 3); for (let j = 0; j < m; j++) { cl[(i + j) * 3] = k.r; cl[(i + j) * 3 + 1] = k.g; cl[(i + j) * 3 + 2] = k.b; } i += m; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); return g;
}
const BoxG = (w, h, d) => new THREE.BoxGeometry(w, h, d), BallG = (r, sx, sy, sz) => new THREE.SphereGeometry(r, 7, 5).scale(sx || 1, sy || 1, sz || 1), ConeG = (r, h, n) => new THREE.ConeGeometry(r, h, n || 6), TubeG = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n || 6);

// ---- the animals, in our units (one is about three feet), nose toward +z
function beastGeo(k) {
  const legs = (c, x, z, h, w) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [BoxG(w, h, w), c, a * x, h / 2, b * z]);
  const four = (c, o) => { const h = o.leg, L = o.len, w = o.w, y = h + o.fat / 2; return [[BoxG(w, o.fat, L), c, 0, y, 0], ...legs(o.legc || c, w * 0.36, L * 0.4, h, o.lw || 0.14), [BoxG(w * 0.5, o.neck || 0.5, w * 0.5), c, 0, y + (o.neck || 0.5) * 0.45, L * 0.5, 0.5], [BoxG(w * 0.6, o.head, o.head * 1.7), o.headc || c, 0, y + (o.neck || 0.5) * 0.95, L * 0.5 + o.head * 0.9]]; };
  const fish = (c, belly, L, r) => [[BallG(1, r, r, L / 2), c, 0, 0, 0], [BallG(1, r * 0.8, r * 0.7, L * 0.42), belly, 0, -r * 0.35, 0.05 * L], [ConeG(r * 0.55, r * 1.4, 4), c, 0, r * 1.1, -L * 0.05, -0.4], [BoxG(r * 2.6, r * 0.14, r * 0.9), c, 0, 0, -L * 0.52], [BoxG(r * 3, r * 0.12, r * 0.7), c, 0, -r * 0.3, L * 0.18]];
  switch (k) {
    case 'deer': return [...four(0x9a6a3c, { leg: 0.75, len: 1.5, w: 0.45, fat: 0.5, neck: 0.8, head: 0.28 }), [BoxG(0.05, 0.6, 0.05), 0xd8c49a, 0.16, 2.1, 0.9, 0, 0, -0.5], [BoxG(0.05, 0.6, 0.05), 0xd8c49a, -0.16, 2.1, 0.9, 0, 0, 0.5], [BoxG(0.2, 0.2, 0.1), 0xf4efe4, 0, 1.15, -0.78]];
    case 'cow': return [...four(0xf2efe8, { leg: 0.7, len: 2.1, w: 0.85, fat: 0.9, neck: 0.5, head: 0.42, lw: 0.2, headc: 0x2a2522 }), [BoxG(0.88, 0.5, 0.7), 0x2a2522, 0, 1.3, -0.3], [BoxG(0.4, 0.2, 0.4), 0xe8a8a0, 0, 0.66, -0.5]];
    case 'sheep': return [[BallG(0.62, 0.9, 0.85, 1.25), 0xf3f0e6, 0, 0.95, 0], ...legs(0x2c2826, 0.24, 0.4, 0.5, 0.11), [BoxG(0.28, 0.34, 0.46), 0x2c2826, 0, 1.2, 0.9]];
    case 'horse': return [...four(0x6e4326, { leg: 1.05, len: 1.9, w: 0.55, fat: 0.7, neck: 1, head: 0.36 }), [BoxG(0.1, 0.9, 0.4), 0x1e1612, 0, 2.15, 0.8, 0.5], [BoxG(0.14, 0.9, 0.14), 0x1e1612, 0, 1.2, -1.05, 0.25]];
    case 'boar': return [...four(0x4a3a30, { leg: 0.35, len: 1.2, w: 0.5, fat: 0.6, neck: 0.25, head: 0.36 }), [BoxG(0.3, 0.06, 0.2), 0xf0ead8, 0, 0.75, 1.15]];
    case 'wolf': return [...four(0x80858a, { leg: 0.55, len: 1.25, w: 0.38, fat: 0.42, neck: 0.4, head: 0.28 }), [BoxG(0.14, 0.14, 0.7), 0x5c6166, 0, 0.8, -0.9, 0.5]];
    case 'bear': return [...four(0x5a3d28, { leg: 0.5, len: 1.9, w: 0.95, fat: 1, neck: 0.4, head: 0.55, lw: 0.3 })];
    case 'polarbear': return [...four(0xf4f5f2, { leg: 0.6, len: 2.1, w: 1, fat: 1, neck: 0.5, head: 0.55, lw: 0.32 }), [BoxG(0.16, 0.14, 0.1), 0x111111, 0, 1.6, 2.02]];
    case 'camel': return [...four(0xc79a5c, { leg: 1.2, len: 1.9, w: 0.6, fat: 0.7, neck: 1.1, head: 0.36 }), [BallG(0.45), 0xb98b4e, 0, 2.05, -0.1]];
    case 'elephant': return [...four(0x83858a, { leg: 1.1, len: 3.2, w: 1.7, fat: 1.9, neck: 0.5, head: 1.1, lw: 0.55 }), [BoxG(0.3, 1.9, 0.3), 0x7a7c82, 0, 1.5, 3.3, -0.15], [BoxG(1.1, 1.2, 0.1), 0x74767c, 1, 2.5, 2], [BoxG(1.1, 1.2, 0.1), 0x74767c, -1, 2.5, 2], [BoxG(0.12, 0.12, 0.9), 0xf4efe0, 0.4, 1.9, 3.4, -0.4], [BoxG(0.12, 0.12, 0.9), 0xf4efe0, -0.4, 1.9, 3.4, -0.4]];
    case 'giraffe': return [...four(0xd9a24a, { leg: 2, len: 1.9, w: 0.65, fat: 0.9, neck: 3, head: 0.45, lw: 0.2 }), [BoxG(0.7, 0.3, 0.4), 0x8a5526, 0, 2.6, 0.3], [BoxG(0.7, 0.3, 0.4), 0x8a5526, 0, 2.4, -0.5]];
    case 'lion': return [...four(0xc8944c, { leg: 0.6, len: 1.7, w: 0.55, fat: 0.6, neck: 0.3, head: 0.42 }), [BallG(0.55), 0x7a4a22, 0, 1.2, 0.95], [BoxG(0.08, 0.08, 1), 0xc8944c, 0, 1, -1.3, -0.5]];
    case 'penguin': return [[BallG(0.3, 1, 1.6, 0.9), 0x1a1c22, 0, 0.5, 0], [BallG(0.25, 0.9, 1.5, 0.6), 0xf6f6f2, 0, 0.48, 0.13], [BallG(0.19), 0x1a1c22, 0, 1.08, 0], [ConeG(0.06, 0.2, 4), 0xf0a030, 0, 1.06, 0.25, 1.57]];
    case 'kangaroo': return [[BallG(0.4, 0.9, 1.5, 1), 0xa8713f, 0, 1, 0, 0.4], [BoxG(0.22, 0.34, 0.5), 0xa8713f, 0, 1.85, 0.35], [BoxG(0.06, 0.35, 0.08), 0xa8713f, 0.1, 2.15, 0.2], [BoxG(0.06, 0.35, 0.08), 0xa8713f, -0.1, 2.15, 0.2], [BoxG(0.14, 0.14, 1.4), 0x96633a, 0, 0.4, -0.9, 0.3], [BoxG(0.14, 0.2, 0.9), 0x96633a, 0.25, 0.12, 0.1], [BoxG(0.14, 0.2, 0.9), 0x96633a, -0.25, 0.12, 0.1]];
    case 'dolphin': return fish(0x6f8698, 0xdfe7ea, 2.8, 0.42);
    case 'shark': return fish(0x5d666e, 0xe6e6e0, 4.6, 0.62);
    case 'whale': return fish(0x33465a, 0xa9b6be, 17, 2.1);
    case 'turtle': return [[BallG(0.6, 1, 0.45, 1.2), 0x54602f, 0, 0, 0], [BoxG(2, 0.1, 0.4), 0x7a8a4a, 0, -0.05, 0.3], [BoxG(0.3, 0.25, 0.4), 0x7a8a4a, 0, 0.05, 0.9]];
  }
  return [[BoxG(1, 1, 1), 0xff00ff, 0, 0.5, 0]];
}
// how each snake is painted: back, belly and a pattern every so often along it; r: how thick
const SNAKE_LOOK = {
  garter: { r: 0.11, back: 0x2f4a24, belly: 0xc8c070, mark: 0xd9c94a, stripe: 1 }, rattler: { r: 0.17, back: 0xb39663, belly: 0xe0cf9e, mark: 0x5a4226, every: 3 },
  cobra: { r: 0.22, back: 0x4a4326, belly: 0xd8c878, mark: 0xe2d08a, every: 5, hood: 1 }, boa: { r: 0.42, back: 0x8a5a34, belly: 0xd2b184, mark: 0x3a2214, every: 4 },
  titanoboa: { r: 1.9, back: 0x3f4a2a, belly: 0xb9ad74, mark: 0x1e2414, every: 4 }, xsnake: { r: 1.05, back: 0x08080a, belly: 0x1a1a1f, mark: 0x08080a, red: 1 }
};
const SN_RINGS = 34, SN_SIDES = 8;

const Wild = {
  storms: new Map(), beasts: new Map(), town: [], townVer: -1, flash: 0, shake: 0, k: { rough: 0, dark: 0, rain: 0 },

  init(scene) {
    this.scene = scene; this.lamps = [];
    if (SPACE) return;
    // the sky: stars, the sun and the moon travel with the camera
    const sp = new Float32Array(900 * 3), R = rng32(4); for (let i = 0; i < 900; i++) { const a = R() * 6.283, h = 0.04 + R() * 0.96, q = Math.sqrt(1 - h * h); sp[i * 3] = Math.cos(a) * q * 9000; sp[i * 3 + 1] = h * 9000; sp[i * 3 + 2] = Math.sin(a) * q * 9000; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    const disc = (key, draw) => new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(key, 128, 128, draw), transparent: true, fog: false, depthWrite: false }));
    this.sunS = disc('sun', c => { const g = c.createRadialGradient(64, 64, 6, 64, 64, 62); g.addColorStop(0, '#fffdf0'); g.addColorStop(0.28, '#fff0b0'); g.addColorStop(0.36, 'rgba(255,220,130,.35)'); g.addColorStop(1, 'rgba(255,200,100,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }); this.sunS.scale.setScalar(1900);
    this.moonS = disc('moon', c => { c.fillStyle = '#e9edf2'; c.beginPath(); c.arc(64, 64, 40, 0, 6.3); c.fill(); c.fillStyle = 'rgba(150,160,175,.5)'; for (const [x, y, r] of [[52, 50, 10], [78, 62, 7], [60, 82, 9], [82, 84, 4]]) { c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill(); } }); this.moonS.scale.setScalar(900);
    for (const o of [this.stars, this.sunS, this.moonS]) { o.frustumCulled = false; o.renderOrder = -2; scene.add(o); }
    // lightning is one bright light that comes and goes
    this.cloudTex = tex('stormcloud', 512, 512, (c, w, h, Q) => {
      for (let i = 0; i < 2600; i++) {
        const t = Math.pow(Q(), 0.7), arm = Math.floor(Q() * 4) / 4 * 6.283, r = 20 + t * 232, a = arm + Math.log(r) * 2.4 + (Q() - 0.5) * 0.95, x = 256 + Math.cos(a) * r, y = 256 + Math.sin(a) * r, s = 5 + Q() * 17 * (0.4 + t), v = 70 + Q() * 90 | 0;
        c.fillStyle = `rgba(${v},${v + 6},${v + 14},${0.1 + 0.2 * (1 - t)})`; c.beginPath(); c.arc(x, y, s, 0, 6.3); c.fill();
      }
      c.globalCompositeOperation = 'destination-out'; const g = c.createRadialGradient(256, 256, 4, 256, 256, 26); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 512, 512);
    });
    this.wallTex = tex('stormwall', 256, 128, (c, w, h, Q) => { for (let i = 0; i < 420; i++) { const x = Q() * 256, y = Q() * 128, v = 70 + Q() * 60 | 0; c.fillStyle = `rgba(${v},${v + 5},${v + 12},.16)`; for (const o of [-256, 0, 256]) { c.beginPath(); c.ellipse(x + o, y, 14 + Q() * 22, 7 + Q() * 9, 0, 0, 6.3); c.fill(); } } });
    this.funnelTex = tex('funnel', 128, 128, (c, w, h, Q) => { c.fillStyle = 'rgba(96,92,86,.75)'; c.fillRect(0, 0, 128, 128); for (let i = 0; i < 60; i++) { const y = Q() * 128; c.strokeStyle = `rgba(${Q() < 0.5 ? '40,38,36' : '170,164,154'},.35)`; c.lineWidth = 2 + Q() * 4; c.beginPath(); c.moveTo(0, y); c.lineTo(128, y + 26); c.stroke(); c.beginPath(); c.moveTo(0, y - 128); c.lineTo(128, y - 102); c.stroke(); } });
    this.initBirds(); this.initTowns();
  },

  // ---- towns: every kind of house is built once and stamped out where it stands; a flattened one is rubble
  initTowns() {
    if (!TOWNS.length) return; const by = {}; for (const t of TOWNS) for (const h of t.houses) (by[h.kind + (h.kind === 'home' ? Math.floor(h.v * 3) : '')] = by[h.kind + (h.kind === 'home' ? Math.floor(h.v * 3) : '')] || []).push(h);
    for (const k in by) { const g = mergeParts(townHouse(k)); for (const o of g.children) { o.updateMatrix(); const geo = o.geometry.clone().applyMatrix4(o.matrix), m = new THREE.InstancedMesh(geo, o.material, by[k].length); m.frustumCulled = false; this.scene.add(m); this.town.push([m, by[k]]); } }
    this.syncTowns();
  },
  syncTowns() {
    this.townVer = Hazards.townVer; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
    for (const [mesh, list] of this.town) { list.forEach((h, i) => { const dead = h.hp <= 0; q.setFromAxisAngle(up, h.yaw); p.set(h.x, terrainH(h.x, h.z) - (dead ? 0.1 : 0.5), h.z); s.set(dead ? 1.12 : 1, dead ? 0.09 : 1, dead ? 1.12 : 1); mesh.setMatrixAt(i, m.compose(p, q, s)); }); mesh.instanceMatrix.needsUpdate = true; }
  },

  // ---- birds, for company: one flock that circles wherever the camera is
  initBirds() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.5, 0, 0, -0.4, 1.6, 0.35, -0.2, 0, 0, 0.5, -1.6, 0.35, -0.2, 0, 0, -0.4], 3));
    const m = new THREE.MeshBasicMaterial({ color: 0x2b2e33, side: THREE.DoubleSide }); this.birds = []; for (let i = 0; i < 11; i++) { const b = new THREE.Mesh(g, m); b.userData = { a: rnd(0, 6.28), r: rnd(60, 130), y: rnd(38, 66), s: rnd(0.1, 0.16), p: rnd(0, 6) }; this.scene.add(b); this.birds.push(b); }
    this.birdC = new THREE.Vector3();
  },

  // ---- the light and the colour of the sky right now: the season's, then the hour, then any storm overhead
  sky(c, cam, dt) {
    const o = this.out || (this.out = { sky: new THREE.Color(), fog: 0, light: 1, tint: null, tk: 0 }); o.sky.copy(c.sky); o.fog = c.fog; o.light = c.light; o.tint = c.tint; o.tk = c.tk; if (SPACE) return o;
    const n = nightK(), h = hourNow(), K = this.k, dusk = Hazards.dayOn ? Math.max(0, 1 - Math.abs(h - 6) / 1.5, 1 - Math.abs(h - 19) / 1.6) : 0;
    o.sky.lerp(this.cDusk || (this.cDusk = new THREE.Color(0xe08a4c)), dusk * 0.55); o.sky.lerp(this.cNight || (this.cNight = new THREE.Color(0x0b1326)), n * 0.94); o.light *= 1 - n * 0.62;
    let rough = 0, dark = 0, rain = 0; for (const s of Hazards.storms) { if (s.kind === 'tornado') { const d = Math.hypot(cam.position.x - s.x, cam.position.z - s.z); dark = Math.max(dark, 0.35 * clamp(1.4 - d / 900, 0, 1)); continue; } const d = Math.hypot(cam.position.x - s.x, cam.position.z - s.z), q = s.k * clamp((s.r * 1.25 - d) / (s.r * 0.4), 0, 1); rough = Math.max(rough, q * s.level); dark = Math.max(dark, q * (0.25 + s.level * 0.06)); rain = Math.max(rain, s.level >= 2 ? q : q * 0.4); }
    if (Hazards.wave) rough = Math.max(rough, 2);
    const e = Math.min(1, dt * 0.8); K.rough += (rough - K.rough) * e; K.dark += (dark - K.dark) * e; K.rain += (rain - K.rain) * e;
    o.sky.lerp(this.cStorm || (this.cStorm = new THREE.Color(0x39424c)), K.dark * (1 - n * 0.8)); o.light *= 1 - K.dark * 0.45; o.fog += K.dark * 0.00045;
    this.flash = Math.max(0, this.flash - dt * 4); if (K.rough > 3.5 && Math.random() < dt * K.rough * 0.045) { this.flash = 1; if (running()) playSfx('boom', T1.copy(cam.position).add(T2.set(rnd(-900, 900), 300, rnd(-900, 900)))); }
    if (this.flash > 0) { o.light += this.flash * 1.1; o.sky.lerp(this.cFlash || (this.cFlash = new THREE.Color(0xdfe6f5)), this.flash * 0.5); }
    const day = clamp((h - 6) / 13, -0.1, 1.1) * Math.PI, sun = Scenery.sun; if (Hazards.dayOn) { const a = n > 0.5 ? 1.1 : day; sun.position.set(-Math.cos(a), Math.max(0.25, Math.sin(a)), 0.35); sun.color.setHex(n > 0.5 ? 0x9fb4e0 : dusk > 0.3 ? 0xffb878 : 0xfff2d8); Waves.u.uSun.value.copy(sun.position).normalize(); }
    const p = cam.position; this.stars.position.copy(p); this.stars.material.opacity = n * (1 - K.dark); this.stars.visible = n > 0.05;
    this.sunS.position.set(p.x - Math.cos(day) * 8600, p.y + Math.sin(day) * 7000, p.z + 3000); this.sunS.material.opacity = (1 - n) * (1 - K.dark); this.sunS.material.color.setHex(dusk > 0.3 ? 0xff9a50 : 0xffffff); this.sunS.visible = Hazards.dayOn && n < 0.95 && !World.info.rain && !World.info.snow;
    this.moonS.position.set(p.x + 4200, p.y + 5200, p.z - 5600); this.moonS.material.opacity = n * (1 - K.dark); this.moonS.visible = n > 0.05;
    GLASS.emissive.setRGB(0.95 * n, 0.72 * n, 0.3 * n); return o;
  },

  render(dt, cam) {
    if (SPACE) return; if (this.townVer !== Hazards.townVer) this.syncTowns();
    const t = performance.now() / 1000, live = new Set(); this.t = t;
    for (const s of Hazards.storms) { live.add(s.id); let v = this.storms.get(s.id); if (!v) { v = s.kind === 'tornado' ? this.makeTornado(s) : this.makeStorm(s); this.storms.set(s.id, v); this.scene.add(v.g); } if (Online.code) { s.x += s.vx * dt * (s.fl ? 0 : 1); s.z += s.vz * dt * (s.fl ? 0 : 1); } s.kind === 'tornado' ? this.drawTornado(s, v, dt, cam) : this.drawStorm(s, v, dt, cam); }
    for (const [id, v] of this.storms) if (!live.has(id)) { this.scene.remove(v.g); v.g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); this.storms.delete(id); }
    this.drawWave(dt); this.drawBeasts(dt, cam); this.drawBirds(dt, cam);
    const q = Hazards.quake; if (q && running()) { const d = Math.hypot(cam.position.x - q.x, cam.position.z - q.z), k = clamp(1.3 - d / q.r, 0, 1) * q.mag * 0.07 * Math.sin(Math.min(1, q.t / q.life) * Math.PI); cam.position.x += rnd(-k, k); cam.position.y += rnd(-k, k); cam.rotation.z += rnd(-k, k) * 0.02; }
  },
  makeStorm(s) {
    const g = new THREE.Group(), mat = (map, op, side) => new THREE.MeshBasicMaterial({ map, transparent: true, opacity: op, depthWrite: false, side: side || THREE.DoubleSide });
    const top = new THREE.Mesh(new THREE.CircleGeometry(s.r * 1.25, 48).rotateX(Math.PI / 2), mat(this.cloudTex, 0)); top.position.y = 560; g.add(top);
    const wt = this.wallTex.clone(); wt.needsUpdate = true; wt.repeat.set(8, 1); const wall = new THREE.Mesh(new THREE.CylinderGeometry(s.r * 1.12, s.r * 0.98, 560, 40, 1, true), mat(wt, 0)); wall.position.y = 280; g.add(wall);
    const v = { g, top, wall };
    if (s.level >= 10) {                                               // the sea, a mile and a half up
      v.sea = new THREE.Mesh(new THREE.CylinderGeometry(s.r * 0.9, s.r, 1, 48, 1), new THREE.MeshLambertMaterial({ color: 0x1d5a80, transparent: true, opacity: 0.93, emissive: 0x06202e })); v.sea.visible = false; g.add(v.sea);
      v.foam = new THREE.Mesh(new THREE.TorusGeometry(s.r * 0.95, 26, 6, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xeaf5fa, transparent: true, opacity: 0.8 })); v.foam.visible = false; g.add(v.foam);
    }
    return v;
  },
  drawStorm(s, v, dt, cam) {
    v.g.position.set(s.x, 0, s.z); const op = s.k * (0.45 + s.level * 0.05), n = 1 - nightK() * 0.7, c = n * (1 - 0.03 * s.level);
    v.top.rotation.y += dt * (0.02 + s.level * 0.006); v.top.material.opacity = Math.min(0.95, op * 1.1); v.top.material.color.setScalar(c); v.wall.material.opacity = op * 0.55; v.wall.material.color.setScalar(c); v.wall.rotation.y += dt * (0.03 + s.level * 0.012);
    if (!v.sea) return; v.sea.visible = v.foam.visible = s.fl > 2; if (!v.sea.visible) return; v.sea.scale.y = s.fl; v.sea.position.y = World.water + s.fl / 2; v.foam.position.y = World.water + s.fl; v.sea.material.color.setHex(0x1d5a80).multiplyScalar(0.4 + 0.6 * n);
    v.sea.rotation.y += dt * 0.03; if (running()) for (let i = 0; i < 2; i++) { const a = rnd(0, 6.283); fxSpawn(TC.set(s.x + Math.sin(a) * s.r, World.water + rnd(0, 30), s.z + Math.cos(a) * s.r), 0xffffff, 12, 46, 1.4, 20, 0.5); }
  },
  makeTornado(s) {
    const g = new THREE.Group(), N = 12, seg = [], t = this.funnelTex.clone(); t.needsUpdate = true; const m = new THREE.MeshLambertMaterial({ map: t, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }); t.repeat.set(3, 1); const H = 360, R = i => s.r * (0.16 + 1.25 * Math.pow(i / N, 1.8));
    for (let i = 0; i < N; i++) { const o = new THREE.Mesh(new THREE.CylinderGeometry(R(i + 1), R(i), H / N * 1.12, 18, 1, true), m); o.position.y = (i + 0.5) * H / N; g.add(o); seg.push(o); }
    return { g, seg, m, tex: t, fx: 0 };
  },
  drawTornado(s, v, dt, cam) {
    const y = ground(s.x, s.z), t = this.t; v.g.position.set(s.x, y, s.z); v.m.opacity = 0.82 * s.k; v.tex.offset.x -= dt * 1.6;
    v.seg.forEach((o, i) => { const k = i / v.seg.length; o.position.x = Math.sin(t * 1.3 + k * 3.4) * 26 * k; o.position.z = Math.cos(t * 1.05 + k * 2.9) * 24 * k; o.rotation.y -= dt * (7 - k * 4); });
    v.fx -= dt; if (v.fx > 0 || !running() || cam.position.distanceTo(v.g.position) > 2200) return; v.fx = 0.07; const wet = sdf(s.x, s.z) < 0, a = rnd(0, 6.283);
    fxSpawn(TC.set(s.x + Math.sin(a) * s.r * 0.5, y + 3, s.z + Math.cos(a) * s.r * 0.5), wet ? 0xeaf4f8 : 0x8a7a5e, 5, s.r * 0.6, 1.3, 16, 0.5); if (Math.random() < 0.4) fxSpawn(TC.set(s.x + Math.cos(a) * s.r * 0.4, y + rnd(20, 90), s.z + Math.sin(a) * s.r * 0.4), 0x4a3a28, 1.5, 2.5, 1.1, 26, 1);
  },
  // the tsunami: a long curling wall of water with foam on top
  drawWave(dt) {
    const w = Hazards.wave; if (!w) { if (this.tsu) this.tsu.visible = false; return; }
    if (!this.tsu) {
      const P = [[-120, 0, 0], [-60, 0.35, 0], [-22, 0.82, 0], [-4, 1, 1], [6, 0.93, 1], [7, 0.72, 0.5], [1, 0.4, 0], [5, 0.12, 0.2], [22, 0, 1]], N = 30, pos = [], col = [], idx = [];
      for (let i = 0; i <= N; i++) for (const [a, h, f] of P) { const u = i / N * 2 - 1, e = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u), 5))); pos.push(u, h * e * (0.94 + 0.06 * Math.sin(i * 1.9)), a + Math.sin(i * 0.8) * 5); const k = f * 0.85; col.push(0.1 + 0.83 * k, 0.34 + 0.62 * k + h * 0.08 * (1 - k), 0.46 + 0.51 * k); }
      const q = P.length; for (let i = 0; i < N; i++) for (let j = 0; j < q - 1; j++) { const a = i * q + j; idx.push(a, a + 1, a + q, a + 1, a + q + 1, a + q); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
      this.tsu = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })); this.tsu.frustumCulled = false; this.scene.add(this.tsu);
    }
    const m = this.tsu, H = Math.max(0.5, w.now || 0); m.visible = true; if (Online.code) { w.x += w.dx * 62 * dt; w.z += w.dz * 62 * dt; } m.position.set(w.x, World.water - 0.5, w.z); m.rotation.y = Math.atan2(w.dx, w.dz); m.scale.set(w.w, H * 1.15, Math.max(0.5, H / 22));
    if (running()) for (let i = 0; i < 3; i++) { const u = rnd(-0.95, 0.95) * w.w; fxSpawn(TC.set(w.x + w.dz * u, World.water + H, w.z - w.dx * u), 0xffffff, 2, H * 0.5, 0.9, 5, 0.55); }
  },

  // ---- animals and snakes
  drawBeasts(dt, cam) {
    const live = new Set(), t = this.t;
    for (const a of Hazards.animals) {
      live.add(a.id); let v = this.beasts.get(a.id); const D = ANIMALS[a.k];
      if (Online.code && a.nx !== undefined) { const k = Math.min(1, dt * 10); a.x += (a.nx - a.x) * k; a.z += (a.nz - a.z) * k; }
      if (!v) { v = D.snake ? this.makeSnake(a) : { m: new THREE.Mesh(this.geo(a.k), this.beastMat || (this.beastMat = new THREE.MeshLambertMaterial({ vertexColors: true }))), yaw: a.yaw, ph: rnd(0, 6) }; this.beasts.set(a.id, v); this.scene.add(v.m); if (v.red) this.scene.add(v.red); }
      if (D.snake) { this.drawSnake(a, v, dt); continue; }
      const far = Math.hypot(a.x - cam.position.x, a.z - cam.position.z) > 900; v.m.visible = !far; if (far) continue;
      v.yaw += angDiff(a.yaw, v.yaw) * Math.min(1, dt * 4); let y;
      if (D.sea) { const s = Math.sin(t * (a.k === 'dolphin' ? 1.9 : 0.5) + v.ph), up = a.k === 'dolphin' ? s * 1.5 - 0.35 : a.k === 'whale' ? s * 1.3 - 1 : a.k === 'shark' ? -0.35 : -0.05; y = World.water + up; v.m.rotation.set(a.k === 'dolphin' || a.k === 'whale' ? -Math.cos(t * (a.k === 'dolphin' ? 1.9 : 0.5) + v.ph) * (a.k === 'dolphin' ? 0.6 : 0.12) : 0, v.yaw, 0, 'YXZ'); if (a.k === 'whale' && s > 0.96 && running() && Math.random() < dt * 9) fxSpawn(TC.set(a.x + Math.sin(v.yaw) * 5, World.water + 3, a.z + Math.cos(v.yaw) * 5), 0xffffff, 0.8, 4, 1.3, 7, 0.6); }
      else { const hop = a.k === 'kangaroo' ? 1.3 : 0.16; y = Scenery.meshH(a.x, a.z) + (a.v > 0.5 ? Math.abs(Math.sin(t * (4 + a.v * 0.25) + v.ph)) * hop : 0); v.m.rotation.set(a.v > 6 ? Math.sin(t * 9 + v.ph) * 0.07 : 0, v.yaw, 0, 'YXZ'); }
      v.m.position.set(a.x, y, a.z);
    }
    for (const [id, v] of this.beasts) if (!live.has(id)) { this.scene.remove(v.m); if (v.red) this.scene.remove(v.red); if (v.own) { v.m.geometry.dispose(); if (v.red) v.red.geometry.dispose(); } this.beasts.delete(id); }
  },
  geo(k) { const G = this.geos || (this.geos = {}); if (!G[k]) { G[k] = paintedGeo(beastGeo(k)); const s = { penguin: 1.3, turtle: 1.5 }[k]; G[k].scale(s || 1.25, s || 1.25, s || 1.25); } return G[k]; },
  // a snake is a tube that follows where its head has been
  makeSnake(a) {
    const L = SNAKE_LOOK[a.k], D = ANIMALS[a.k], n = SN_RINGS * SN_SIDES, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), idx = [], back = new THREE.Color(L.back), belly = new THREE.Color(L.belly), mark = new THREE.Color(L.mark);
    for (let i = 0; i < SN_RINGS; i++) for (let j = 0; j < SN_SIDES; j++) { const up = Math.sin(j / SN_SIDES * 6.283), c = up < -0.3 ? belly : L.stripe ? (up > 0.9 || Math.abs(up) < 0.1 ? mark : back) : L.every && i % L.every === 0 && i > 1 ? mark : back; c.toArray(col, (i * SN_SIDES + j) * 3); }
    for (let i = 0; i < SN_RINGS - 1; i++) for (let j = 0; j < SN_SIDES; j++) { const p = i * SN_SIDES + j, q = i * SN_SIDES + (j + 1) % SN_SIDES; idx.push(p, q, p + SN_SIDES, q, q + SN_SIDES, p + SN_SIDES); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
    const v = { m: new THREE.Mesh(g, this.snakeMat || (this.snakeMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))), own: 1, r: L.r, len: D.len, trail: [], red: null, rear: 0 }; v.m.frustumCulled = false;
    if (L.red) { const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SN_RINGS * 4 * 3), 3)); const ri = []; for (let i = 0; i < SN_RINGS - 1; i++) for (const o of [0, 2]) { const p = i * 4 + o; ri.push(p, p + 4, p + 1, p + 1, p + 4, p + 5); } rg.setIndex(ri); v.red = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xff1020, side: THREE.DoubleSide })); v.red.frustumCulled = false; }
    const eye = new THREE.Mesh(paintedGeo([[BallG(L.r * 1.25, 1, 0.75, 1.5), L.back, 0, 0, 0], ...(L.hood ? [[BallG(L.r * 2.1, 1, 1.1, 0.35), L.back, 0, -L.r * 1.2, -L.r]] : []), [BallG(L.r * 0.24), L.red ? 0xff2030 : 0xffd020, L.r * 0.72, L.r * 0.5, L.r * 0.9], [BallG(L.r * 0.24), L.red ? 0xff2030 : 0xffd020, -L.r * 0.72, L.r * 0.5, L.r * 0.9], [BoxG(L.r * 0.12, L.r * 0.06, L.r * 1.1), 0xd02030, 0, -L.r * 0.2, L.r * 2.1]]), new THREE.MeshLambertMaterial({ vertexColors: true })); v.head = eye; v.m.add(eye);
    for (let i = 0; i <= 60; i++) v.trail.push([a.x - Math.sin(a.yaw) * D.len * i / 60, a.z - Math.cos(a.yaw) * D.len * i / 60]); return v;
  },
  drawSnake(a, v, dt) {
    const T = v.trail, step = v.len / 60, lx = a.x - T[0][0], lz = a.z - T[0][1], far = Math.hypot(lx, lz); if (far > v.len) { T.length = 0; for (let i = 0; i <= 60; i++) T.push([a.x - Math.sin(a.yaw) * step * i, a.z - Math.cos(a.yaw) * step * i]); }
    else if (far > step) { T.unshift([a.x, a.z]); while (T.length > 90) T.pop(); }
    const P = v.m.geometry.attributes.position.array, red = v.red && v.red.geometry.attributes.position.array, wet = sdf(a.x, a.z) < 0, t = this.t, biting = a.bite > 0 && !a.v; v.rear += ((biting || (a.tgt && !a.v) ? 1 : 0.25) - v.rear) * Math.min(1, dt * 4);
    let x = a.x, z = a.z, k = 0, px = a.x, pz = a.z; const seg = v.len / (SN_RINGS - 1); let yaw = a.yaw;
    for (let i = 0; i < SN_RINGS; i++) {
      if (i) { let need = seg; while (need > 0 && k < T.length) { const dx = T[k][0] - x, dz = T[k][1] - z, d = Math.hypot(dx, dz); if (d > need) { x += dx / d * need; z += dz / d * need; need = 0; } else { x = T[k][0]; z = T[k][1]; need -= d; k++; } } if (px !== x || pz !== z) yaw = Math.atan2(px - x, pz - z); px = x; pz = z; }
      const f = i / (SN_RINGS - 1), cs = Math.cos(yaw), sn = Math.sin(yaw), wig = Math.sin(f * 15 - t * (a.v ? 6 : 1.5)) * v.len * 0.045 * Math.min(1, f * 5), cx = x + cs * wig, cz = z - sn * wig, r = v.r * (f < 0.06 ? 0.75 : 1) * (1 - Math.pow(f, 2.6) * 0.92);
      const lift = Math.pow(Math.max(0, 1 - f * 6), 1.5) * v.rear * Math.min(4, v.len * 0.16), y = (wet || sdf(cx, cz) < 0 ? World.water + Waves.height(cx, cz) * 0.6 + (v.r > 1 ? Math.sin(f * 11 - t * 2) * v.r * 0.55 : 0) : Scenery.meshH(cx, cz) + r * 0.75) + lift;
      for (let j = 0; j < SN_SIDES; j++) { const q = j / SN_SIDES * 6.283, o = (i * SN_SIDES + j) * 3, s = Math.cos(q) * r; P[o] = cx + cs * s; P[o + 1] = y + Math.sin(q) * r * 0.85; P[o + 2] = cz - sn * s; }
      if (red) for (let j = 0; j < 4; j++) { const s = [-0.72, -0.3, 0.3, 0.72][j] * r, o = (i * 4 + j) * 3; red[o] = cx + cs * s; red[o + 1] = y + Math.sqrt(Math.max(0, r * r - s * s)) * 0.85 + 0.06 * v.r; red[o + 2] = cz - sn * s; }
      if (!i) { v.head.position.set(cx, y, cz); v.head.rotation.set(0, a.yaw, 0); }
    }
    v.m.geometry.attributes.position.needsUpdate = true; v.m.geometry.computeVertexNormals(); if (red) v.red.geometry.attributes.position.needsUpdate = true;
  },
  drawBirds(dt, cam) {
    const show = nightK() < 0.6 && this.k.dark < 0.4 && cam.position.y < 260, c = this.birdC, t = this.t; if (Math.hypot(cam.position.x - c.x, cam.position.z - c.z) > 500) c.set(cam.position.x + rnd(-120, 120), 0, cam.position.z + rnd(-120, 120)); const g = ground(c.x, c.z);
    for (const b of this.birds) { b.visible = show; if (!show) continue; const u = b.userData, a = u.a + t * u.s; b.position.set(c.x + Math.sin(a) * u.r, g + u.y + Math.sin(t + u.p) * 2, c.z + Math.cos(a) * u.r); b.rotation.y = a + Math.PI / 2; b.scale.y = Math.sin(t * 9 + u.p) * 2.2; }
  },

  // ---- tracking storms: on the corner map, the campaign map and the Warlords map. Ring = its reach, dashes = where it is heading.
  drawMap(c, X, Z, big) {
    const now = performance.now() / 1000; c.save(); c.textAlign = 'center';
    for (const s of Hazards.storms) {
      const x = X(s.x), z = Z(s.z), r = Math.abs(X(s.x + s.r) - x), col = s.level >= 8 ? '#ff4a4a' : s.level >= 5 ? '#ff9a3a' : '#9fd8ff';
      c.beginPath(); c.arc(x, z, Math.max(3, r), 0, 6.3); c.fillStyle = s.level >= 8 ? 'rgba(200,40,40,.25)' : 'rgba(150,170,200,.25)'; c.fill(); c.strokeStyle = col; c.lineWidth = s.perm ? 1.5 : 2; if (s.perm) c.setLineDash([2, 3]); c.stroke(); c.setLineDash([]);
      if (s.vx || s.vz) { const T = 50, ex = X(s.x + s.vx * T), ez = Z(s.z + s.vz * T), a = Math.atan2(ez - z, ex - x), L = Math.hypot(ex - x, ez - z); if (L > 8) { c.setLineDash([5, 4]); c.beginPath(); c.moveTo(x, z); c.lineTo(ex, ez); c.stroke(); c.setLineDash([]); c.beginPath(); c.moveTo(ex, ez); c.lineTo(ex - Math.cos(a - 0.5) * 8, ez - Math.sin(a - 0.5) * 8); c.lineTo(ex - Math.cos(a + 0.5) * 8, ez - Math.sin(a + 0.5) * 8); c.fillStyle = col; c.fill(); } }
      const q = big ? 9 : 7; c.lineWidth = 2; for (const o of [0, Math.PI]) { c.beginPath(); for (let i = 0; i <= 8; i++) { const a = o + i * 0.34 - now * 2, d = q * 0.35 + i * q * 0.1; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, z + Math.sin(a) * d); } c.strokeStyle = '#fff'; c.stroke(); }
      const label = (s.kind === 'hurricane' ? s.name + ' ' : s.kind === 'tornado' ? 'Tornado ' : 'Storm ') + 'L' + s.level; c.font = `700 ${big ? 11 : 9}px "Trebuchet MS",sans-serif`; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.8)'; c.strokeText(label, x, z - q - 5); c.fillStyle = col; c.fillText(label, x, z - q - 5);
    }
    const w = Hazards.wave; if (w) { c.strokeStyle = '#5fd0ff'; c.lineWidth = 3; c.beginPath(); c.moveTo(X(w.x + w.dz * w.w), Z(w.z - w.dx * w.w)); c.lineTo(X(w.x - w.dz * w.w), Z(w.z + w.dx * w.w)); c.stroke(); c.beginPath(); c.moveTo(X(w.x), Z(w.z)); c.lineTo(X(w.x + w.dx * 260), Z(w.z + w.dz * 260)); c.stroke(); }
    const k = Hazards.quake; if (k) { c.strokeStyle = '#ffcf5a'; c.lineWidth = 2; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(X(k.x), Z(k.z), Math.abs(X(k.x + k.r) - X(k.x)) * ((now * 0.7 + i / 3) % 1), 0, 6.3); c.stroke(); } }
    if (!big) for (const a of Hazards.animals) if (ANIMALS[a.k].snake) { c.fillStyle = ANIMALS[a.k].dmg >= 100 ? '#ff3b6b' : '#d8e04a'; c.fillRect(X(a.x) - 1.5, Z(a.z) - 1.5, 3, 3); }
    c.fillStyle = 'rgba(225,215,190,.8)'; for (const t of TOWNS) { const x = X(t.x), z = Z(t.z), q = big ? 2 : 3; for (const [a, b] of [[-1, -1], [1, 0], [-0.4, 1]]) c.fillRect(x + a * q * 1.3 - q / 2, z + b * q * 1.3 - q / 2, q, q); }
    c.restore();
  },
  // the line under the season: the time, and the nearest storm with how far and which way
  hudText(at) {
    let t = Hazards.dayOn ? (nightK() > 0.6 ? '🌙 ' : '☀ ') + clockText() : '', b = null, bd = 1e9; if (!at) return t;
    for (const s of Hazards.storms) { const d = Math.hypot(s.x - at.x, s.z - at.z) - s.r; if (d < bd) { bd = d; b = s; } }
    if (b) { const a = Math.atan2(b.x - at.x, -(b.z - at.z)), dir = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][(Math.round(a / (Math.PI / 4)) + 8) % 8]; t += `${t ? ' · ' : ''}🌀 ${b.kind === 'hurricane' ? 'Hurricane ' + b.name : b.name} level ${b.level}: ` + (bd <= 0 ? 'you are inside it!' : `${(bd * 3 / 5280).toFixed(1)} mi ${dir}`); }
    return t;
  }
};
function running() { return Online.code ? true : state === 'playing' || state === 'dead' || state === 'over' || state === 'captive'; }

// ---- houses for the towns
function townHouse(k) {
  const g = new THREE.Group(), door = mat(0x4a3320), stone = skin('brick', 0xa8a294, 0x7d786c, 0, 5);
  const gable = (w, h, d, m, y) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); const q = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); q.scale(1, 1, 1); q.translate(0, 0, -d / 2); const uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 5, uv.getY(i) / 5); part(g, q, m, 0, y, 0); };
  const win = (x, y, z, side) => side ? bx(g, 0.15, 1.3, 1.1, GLASS, x, y, z) : bx(g, 1.1, 1.3, 0.15, GLASS, x, y, z);
  if (k === 'church') { bx(g, 8, 7, 14, stone, 0, 3.5, 0); gable(9, 4.5, 14.6, skin('tiles', 0x4b5158, 0x33383d, 0, 5), 7); bx(g, 4.5, 15, 4.5, stone, 0, 7.5, 8.5); part(g, new THREE.ConeGeometry(3.6, 8, 4).rotateY(Math.PI / 4), skin('tiles', 0x4b5158, 0x33383d, 0, 5), 0, 19, 8.5); bx(g, 0.3, 2.4, 0.3, mat(0xd8b23a), 0, 24, 8.5); bx(g, 1.4, 0.3, 0.3, mat(0xd8b23a), 0, 24.3, 8.5); bx(g, 1.8, 3.4, 0.2, door, 0, 1.7, 10.8); for (const z of [-4, 0, 4]) for (const s of [1, -1]) win(s * 4.05, 4, z, 1); win(0, 10, 10.8); return g; }
  if (k === 'flats') { const w = skin('brick', 0xb07a5a, 0x8a5a42, 0, 5); bx(g, 13, 20, 10, w, 0, 10, 0); bx(g, 13.6, 0.8, 10.6, mat(0x8d8a82), 0, 20.2, 0); bx(g, 3, 2.4, 3, mat(0x77746c), 3, 21.6, 0); for (let f = 0; f < 5; f++) for (let i = 0; i < 4; i++) { win(-4.6 + i * 3.1, 2.8 + f * 3.8, 5.05); win(-4.6 + i * 3.1, 2.8 + f * 3.8, -5.05); } bx(g, 2, 2.8, 0.2, door, 0, 1.4, 5.1); return g; }
  if (k === 'shop') { bx(g, 10, 6, 8, skin('brick', 0xc2a878, 0x957c52, 0, 5), 0, 3, 0); bx(g, 10.6, 0.7, 8.6, mat(0x6b665c), 0, 6.3, 0); bx(g, 7.5, 2.4, 0.15, GLASS, -0.8, 1.9, 4.05); const a = bx(g, 9.6, 0.2, 2.2, skin('awning', 0xc23a32, 0xf2ede0, 0, 3), 0, 3.9, 5); a.rotation.x = 0.35; bx(g, 1.3, 2.6, 0.2, door, 4, 1.3, 4.05); bx(g, 5, 1, 0.25, mat(0x2f4f3a), 0, 5.1, 4.1); return g; }
  const v = +k.slice(-1) || 0, wall = [skin('brick', 0xa9583f, 0x7e3e2c, 0, 4), skin('planks', 0xd9d2bd, 0, 0, 7), skin('stucco', 0xe9dfc4, 0xcabf9f, 0, 7)][v], roof = skin('tiles', [0x5b4038, 0x8f4030, 0xa5533a][v], [0x40302a, 0x6a2c20, 0x7d3c28][v], 0, 5);
  bx(g, 8, 5.2, 9, wall, 0, 2.6, 0); gable(9.2, 3.8, 10, roof, 5.2); bx(g, 1, 3, 1, skin('brick', 0xa9583f, 0x7e3e2c, 0, 4), 2.2, 8, -2); bx(g, 1.3, 2.5, 0.2, door, 0, 1.25, 4.55); win(-2.5, 2.8, 4.55); win(2.5, 2.8, 4.55); for (const z of [-2.5, 2]) { win(4.05, 2.9, z, 1); win(-4.05, 2.9, z, 1); } return g;
}
