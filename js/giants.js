'use strict';
// ---------- models of the biggest vehicles and the newer buildings, and camouflage paint (screen only) ----------
function mLandship(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), body = landSkin(team), dark = mat(0x26261f), tr = trackSkin(), steel = mat(0x4a4c46);
  bx(g, 13, 4.5, 31, body, 0, 5, 0); const n = bx(g, 13, 1, 6, body, 0, 5.6, 16.6); n.rotation.x = 0.55; bx(g, 10, 1.4, 27, body, 0, 7.9, -1);
  for (const s of [1, -1]) {
    const v = vp(g, s > 0 ? 'trackL' : 'trackR'); for (const x of [4.2, 7.6]) { bx(v, 3, 4, 32, tr, s * x, 2.1, 0); for (let i = 0; i < 9; i++) cyl(v, 1.5, 1.5, 3.1, dark, s * x, 1.7, -13.4 + i * 3.35, 'x'); }
    bx(g, 0.5, 3.2, 29, body, s * 9.2, 4.4, 0); decal(g, team, 3, s * 9.5, 4.6, -6, s > 0 ? 'right' : 'left');
    for (const z of [-9, 9]) { cyl(g, 1.1, 1.3, 1.4, steel, s * 5.6, 9, z, 'y'); cyl(g, 0.14, 0.14, 3, dark, s * 5.6, 9.5, z + 1.6); }
  }
  const t = new THREE.Group(); t.position.set(0, 8.6, 5.5); cyl(t, 5.2, 5.6, 1, steel, 0, 0.4, 0, 'y'); bx(t, 9.6, 3.8, 10.5, body, 0, 2.5, -0.6); const f = bx(t, 9.6, 1, 4, body, 0, 3.3, 5.3); f.rotation.x = 0.7; const gn = vp(g, 'gun', t);
  for (const s of [1, -1]) { cyl(gn, 0.52, 0.72, 13, dark, s * 2, 2.6, 11); cyl(gn, 0.72, 0.72, 1.5, dark, s * 2, 2.6, 17.2); } bx(t, 5, 0.3, 4, tm, 0, 4.5, -2); g.add(t);
  const b = vp(g, 'deck'); bx(b, 7, 4.5, 6, body, 0, 10.6, -8.5); bx(b, 7.1, 1, 5, GLASS, 0, 11.7, -8); bx(b, 5, 2.4, 4, body, 0, 14, -9); cyl(b, 0.16, 0.2, 9, dark, 0, 19, -9, 'y'); bx(b, 0.12, 2, 3.4, tm, 0, 22, -10.8); for (const x of [-2.4, 2.4]) cyl(b, 0.8, 0.9, 4, dark, x, 10.6, -13.6, 'y');
  g.userData.turrets = [t]; g.userData.teamMat = tm; return g;
}
function mWalkCastle(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), stone = skin('brick', 0x9a958a, 0x6f6a60, 0, 6), wood = skin('planks', 0x7a5c38, 0, 0, 6), dark = mat(0x2c2620);
  bx(g, 17, 2, 29, wood, 0, 4.2, 0); for (const s of [1, -1]) for (let i = 0; i < 5; i++) { cyl(g, 2.5, 2.5, 1.5, wood, s * 9, 2.5, -11 + i * 5.5, 'x'); cyl(g, 0.5, 0.5, 2, dark, s * 9.2, 2.5, -11 + i * 5.5, 'x'); }
  bx(g, 13, 9, 23, stone, 0, 9.6, 0); for (const x of [-6, 6]) for (const z of [-11, 11]) { cyl(g, 2.8, 2.9, 15, stone, x, 12.5, z, 'y'); part(g, new THREE.ConeGeometry(3.4, 5, 8), tm, x, 22.5, z); } bx(g, 7, 9, 7, stone, 0, 18, -4);
  for (let i = 0; i < 6; i++) for (const s of [1, -1]) bx(g, 1, 1.3, 1.6, stone, s * 6.2, 14.7, -7 + i * 2.8); bx(g, 4, 6, 0.3, wood, 0, 8.3, 11.7); for (const x of [-3.6, 3.6]) bx(g, 0.8, 2, 0.3, GLASS, x, 11, 11.7);
  const t = new THREE.Group(); t.position.set(0, 14.6, 5); bx(t, 3, 1.4, 4, wood, 0, 0.8, 0); cyl(t, 0.9, 1.3, 7.5, dark, 0, 1.9, 3.4); g.add(t); g.userData.turrets = [t]; g.userData.teamMat = tm; return g;
}
function mSkyCarrier(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), body = skin('metal', team === ALLY ? 0x77828c : 0x6c7068, 0, 0, 16), dark = mat(0x2a2e33), deck = mat(0x3a3f45), rot = [];
  bx(g, 24, 5, 74, body, 0, 0, 0); const n = bx(g, 24, 3.4, 12, body, 0, 0.5, 40); n.rotation.x = -0.2; bx(g, 27, 0.6, 84, deck, 0, 3, 2); for (let i = 0; i < 9; i++) bx(g, 0.5, 0.1, 5, mat(0xf0e9c8), 0, 3.36, -34 + i * 9); bx(g, 16, 3, 50, body, 0, -3.4, 0);
  const br = vp(g, 'bridge'); bx(br, 5, 8, 14, body, 10, 7, -6); bx(br, 5.1, 1.5, 10, GLASS, 10, 9.6, -5); bx(br, 3, 4, 6, body, 10, 13, -7); cyl(br, 0.2, 0.3, 9, dark, 10, 19, -7, 'y'); bx(br, 5.1, 0.6, 14.1, tm, 10, 6, -6);
  for (const s of [1, -1]) for (const z of [-26, 26]) { bx(g, 10, 1.6, 4, body, s * 17, -0.5, z); const r = part(g, new THREE.TorusGeometry(9, 1.5, 6, 24).rotateX(Math.PI / 2), body, s * 27, -0.5, z); r.userData.fx = 1; const p = new THREE.Group(); p.position.set(s * 27, -0.3, z); for (let i = 0; i < 3; i++) { const q = bx(p, 16.5, 0.16, 1.1, dark, 0, 0, 0); q.rotation.y = i * 1.047; } const c = part(p, new THREE.CircleGeometry(8.4, 20).rotateX(-Math.PI / 2), PROP, 0, 0.1, 0); c.userData.fx = 1; g.add(p); rot.push(p); }
  for (const [x, z, a] of [[-6, -22, 0.2], [-6, -8, 0.2], [-6, 6, 0.2]]) { const j = new THREE.Group(); j.position.set(x, 4, z); j.rotation.y = a; bx(j, 1, 0.9, 8, body, 0, 0, 0); bx(j, 7, 0.2, 3, body, 0, 0, -1); bx(j, 0.2, 1.8, 1.6, tm, 0, 1, -3.4); g.add(j); }
  decal(g, team, 5, 12.1, 0, 14, 'right'); decal(g, team, 5, -12.1, 0, 14, 'left'); g.userData.anim = (u, v, dt) => { for (const r of rot) r.rotation.y += dt * 22; }; g.scale.setScalar(d.big || 1); g.userData.teamMat = tm; return g;
}
// a ballistic missile lying on its truck, raised when it turns to fire
function mMissileTruck(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), body = landSkin(team), dark = mat(0x26261f), white = mat(0xe4e2d8); bx(g, 2.8, 0.7, 11, body, 0, 1.3, 0); const c = vp(g, 'cab'); bx(c, 2.8, 1.9, 2.2, body, 0, 2.5, 4.6); bx(c, 2.5, 0.7, 0.1, GLASS, 0, 2.9, 5.72);
  for (const z of [4.2, 1.6, -2.4, -4]) for (const x of [-1.35, 1.35]) cyl(vp(g, wheelKey(x, z)), 0.72, 0.72, 0.55, dark, x, 0.72, z, 'x'); const t = new THREE.Group(); t.position.set(0, 2, -2.4); bx(t, 1.8, 0.4, 2.4, dark, 0, 0, 0); const r = new THREE.Group(); r.rotation.x = -0.5; t.add(r);
  bx(r, 0.5, 0.35, 8, dark, 0, 0.3, 2.6); cyl(r, 0.62, 0.62, 6.8, white, 0, 1.1, 2.6); cyl(r, 0.04, 0.62, 2.2, tm, 0, 1.1, 7.1); for (const [w, h] of [[2.4, 0.1], [0.1, 2.4]]) bx(r, w, h, 1.1, tm, 0, 1.1, -0.4); g.add(t); decal(g, team, 0.9, 1.42, 2.4, 4.4, 'right'); decal(g, team, 0.9, -1.42, 2.4, 4.4, 'left'); g.userData.turrets = [t]; g.userData.teamMat = tm; return g;
}
// ---- buildings
function mNewBld(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), A = team === ALLY, stone = skin('brick', 0xcfc8b4, 0xa49d8a, 0, 7), conc = skin('concrete', A ? 0xa3a197 : 0x8d8c86, 0, 0, 8), dark = mat(0x2d3033), win = (x, y, z, w, h) => bx(g, w || 1.3, h || 1.5, 0.2, GLASS, x, y, z); g.userData.teamMat = tm;
  switch (d.model) {
    case 'bank': {
      bx(g, 17, 1.2, 15, stone, 0, 0.6, 0); bx(g, 14, 8, 11, stone, 0, 5, -1); for (let i = 0; i < 6; i++) cyl(g, 0.6, 0.7, 7, mat(0xece6d4), -6.5 + i * 2.6, 4.7, 6, 'y'); bx(g, 16, 1.2, 14, stone, 0, 8.8, 0);
      const s = new THREE.Shape(); s.moveTo(-8, 0); s.lineTo(8, 0); s.lineTo(0, 3.4); part(g, new THREE.ExtrudeGeometry(s, { depth: 13, bevelEnabled: false }).translate(0, 0, -6.5), mat(0xb5ab92), 0, 9.4, 0); cyl(g, 1.1, 1.1, 0.3, mat(0xe0b23a), 0, 10.6, 6.7); bx(g, 2.2, 4.4, 0.3, dark, 0, 3.4, 4.7); for (const x of [-4.4, 4.4]) win(x, 5, 4.6, 1.8, 2.6); bx(g, 16.1, 0.5, 14.1, tm, 0, 8.1, 0); return g; }
    case 'flats': {
      const w = skin('brick', A ? 0xb07a5a : 0x8f8678, A ? 0x8a5a42 : 0x6c6458, 0, 6); bx(g, 15, 24, 12, w, 0, 12, 0); bx(g, 15.8, 0.8, 12.8, conc, 0, 24.3, 0); cyl(g, 1.5, 1.5, 3, mat(0x6e5335), 4, 26.2, 1, 'y'); part(g, new THREE.ConeGeometry(1.8, 1.4, 8), dark, 4, 28.4, 1);
      for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { win(-5.4 + i * 3.6, 3 + f * 3.8, 6.05); win(-5.4 + i * 3.6, 3 + f * 3.8, -6.05); if (i % 2) bx(g, 2.6, 0.2, 1.2, dark, -5.4 + i * 3.6, 1.9 + f * 3.8, 6.6); } bx(g, 15.1, 0.7, 12.1, tm, 0, 22.9, 0); return g; }
    case 'hospital': {
      const w = skin('stucco', 0xf1efe8, 0xd8d5ca, 0, 7), red = mat(0xd02626); bx(g, 20, 8, 11, w, 0, 4, 0); bx(g, 8, 12, 12, w, 0, 6, 0); bx(g, 20.5, 0.6, 11.5, conc, 0, 8.3, 0); bx(g, 8.5, 0.6, 12.5, conc, 0, 12.3, 0); bx(g, 3.4, 1.1, 0.3, red, 0, 9.7, 6.1); bx(g, 1.1, 3.4, 0.3, red, 0, 9.7, 6.1); bx(g, 5, 0.1, 1.6, red, 0, 12.7, 0); bx(g, 1.6, 0.1, 5, red, 0, 12.7, 0);
      for (const y of [2.6, 5.8]) for (const x of [-8.4, -5.9, 5.9, 8.4]) win(x, y, 5.55); bx(g, 3, 3, 0.3, dark, 0, 1.5, 6.1); bx(g, 20.1, 0.5, 11.1, tm, 0, 7.5, 0); return g; }
    case 'barracks': {
      const c = A ? 0x6f7a4a : 0x6d6b5a; for (const x of [-7.5, 7.5]) { const q = new THREE.CylinderGeometry(4.4, 4.4, 17, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2); part(g, q, skin('metal', c, 0, 0, 6), x, 0.2, 0); bx(g, 2, 3, 0.3, dark, x, 1.5, 8.55); win(x - 2.4, 2, 8.55, 1, 1); win(x + 2.4, 2, 8.55, 1, 1); }
      cyl(g, 0.15, 0.2, 11, dark, 0, 5.5, 7, 'y'); bx(g, 0.1, 2.2, 3.6, tm, 0, 9.6, 5.1); for (let i = 0; i < 6; i++) bx(g, 1.3, 0.8, 0.9, mat(0xa89a72), -3.2 + i * 1.3, 0.4, 10.4); return g; }
    case 'silo': {
      bx(g, 19, 1, 19, conc, 0, 0.5, 0); cyl(g, 4.6, 5, 1.6, conc, 0, 1.5, 0, 'y'); cyl(g, 3.6, 3.6, 0.2, dark, 0, 2.35, 0, 'y'); cyl(g, 1.15, 1.15, 4.4, mat(0xe8e6dc), 0, 4, 0, 'y'); part(g, new THREE.ConeGeometry(1.15, 2.6, 10), tm, 0, 7.5, 0); for (const s of [1, -1]) { const q = bx(g, 4.2, 0.6, 8, mat(0x6a6c68), s * 6.3, 3.6, 0); q.rotation.z = s * 0.9; }
      bx(g, 5, 4, 4, conc, -6.5, 3, -7); bx(g, 5.1, 0.5, 4.1, tm, -6.5, 4.6, -7); cyl(g, 0.12, 0.12, 7, dark, -6.5, 8, -7, 'y'); for (let i = 0; i < 8; i++) bx(g, 1.2, 0.12, 0.5, mat(i % 2 ? 0x1e1e1a : 0xe8c02a), -8.4 + i * 2.4, 1.06, 9.1); return g; }
    case 'guntower': {
      cyl(g, 4.8, 6, 15, conc, 0, 7.5, 0, 'y'); cyl(g, 6, 5.2, 1.6, conc, 0, 15.6, 0, 'y'); for (let i = 0; i < 5; i++) { const a = i * 1.257; const q = bx(g, 1.2, 0.5, 0.3, dark, Math.sin(a) * 5.2, 9, Math.cos(a) * 5.2); q.rotation.y = a; } cyl(g, 5.1, 5.1, 0.7, tm, 0, 13.6, 0, 'y'); bx(g, 2, 3, 0.4, dark, 0, 1.5, 5.9);
      const t = new THREE.Group(); t.position.set(0, 16.4, 0); bx(t, 4.4, 2.4, 5, mat(0x5d6258), 0, 1.3, -0.3); for (const s of [1, -1]) cyl(t, 0.28, 0.36, 7.5, dark, s * 0.9, 1.6, 5.2); g.add(t); g.userData.turrets = [t]; return g; }
  }
  return g;
}
function giantModel(d, team) {
  switch (d.model) {
    case 'landship': return mLandship(team, d); case 'walkcastle': return mWalkCastle(team, d); case 'skycarrier': return mSkyCarrier(team, d); case 'missiletruck': return mMissileTruck(team, d);
    case 'bank': case 'flats': case 'hospital': case 'barracks': case 'silo': case 'guntower': return mNewBld(team, d);
  }
  return null;
}
// ---- camouflage: the vehicle's own paint is swapped for the chosen pattern; tracks, glass, guns and markings stay as they are
const PAINTED = { camo: 1, splinter: 1, metal: 1, hull: 1, digital: 1 };
function paintCamo(mesh, id) {
  const c = CAMOS[id]; if (!c || !c.kind) return; const swap = m => { const k = m && m.userData && m.userData.kind; return PAINTED[k] ? skin(c.kind, c.cols[0], c.cols[1], c.cols[2], m.userData.tile) : m; };
  mesh.traverse(o => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material); });
}
