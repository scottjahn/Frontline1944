'use strict';
// ---------- models for the vehicles in vehicles.js ----------
// Same helpers and rules as models.js and eramodels.js: nose / bow at +Z, y = 0 on the ground (land), at the waterline
// (ships) or at the middle (aircraft). Parts put in vp(g, key) groups can be shot off (VEH_PARTS in sim.js).
const modernSkin = team => team === ALLY ? skin('camo', 0xa89a72, 0x8f8360, 0xb6a985, 6) : skin('splinter', 0x5f6e45, 0x4a5838, 0x76804f, 6);
const FIRE_MATS = [0xff5a14, 0xffa01e, 0xffe070].map(c => new THREE.MeshBasicMaterial({ color: c })), ICE_MATS = [0x2a6cff, 0x46b4ff, 0xc8f0ff].map(c => new THREE.MeshBasicMaterial({ color: c }));
function wheelAt(g, r, w, x, z, m) { cyl(g, r, r, w, m || mat(0x1e1e1a), x, r, z, 'x'); cyl(g, r * 0.5, r * 0.5, w + 0.04, mat(0x55564c), x, r, z, 'x'); }
function rider(g, tm, uni, helm, x, y, z) {
  const s = new THREE.Group(); s.position.set(x, y, z);
  bx(s, 0.55, 0.85, 0.36, uni, 0, 0.5, 0); part(s, HEAD_GEO, mat(SKIN), 0, 1.18, 0); part(s, new THREE.SphereGeometry(0.33, 7, 5, 0, 6.3, 0, 1.6), helm, 0, 1.2, 0); bx(s, 0.58, 0.16, 0.4, tm, 0, 0.72, 0);
  for (const e of [1, -1]) { const a = bx(s, 0.15, 0.15, 0.7, uni, e * 0.34, 0.62, 0.38); a.rotation.x = 0.25; const l = bx(s, 0.2, 0.2, 0.7, uni, e * 0.22, 0.1, 0.3); l.rotation.x = 0.4; }
  mergeParts(s); s.userData.person = true; g.add(s); return s;
}
function mMotorbike(team) {
  const g = new THREE.Group(), tm = teamMat(team), body = landSkin(team), dark = mat(0x26261f), metal = mat(0x7a7d80), uni = mat(team === ALLY ? 0x5a6a3c : 0x6a6d60), helm = mat(team === ALLY ? 0x3f4a2a : 0x3c4046);
  wheelAt(g, 0.52, 0.2, 0.55, 1.35); wheelAt(g, 0.52, 0.2, 0.55, -1.05); wheelAt(g, 0.48, 0.2, -1.55, -0.55);
  bx(g, 0.3, 0.3, 1.9, dark, 0.55, 0.75, 0.05); bx(g, 0.55, 0.45, 0.6, metal, 0.55, 0.6, 0.1); const tank = bx(g, 0.42, 0.36, 0.85, body, 0.55, 1.08, 0.35); tank.rotation.x = 0.08; bx(g, 0.45, 0.14, 0.7, dark, 0.55, 1.08, -0.45);
  const fk = bx(g, 0.24, 1.2, 0.1, metal, 0.55, 1.0, 1.15); fk.rotation.x = -0.35; cyl(g, 0.04, 0.04, 1.1, dark, 0.55, 1.52, 0.92, 'x'); part(g, new THREE.SphereGeometry(0.17, 8, 6), GLASS, 0.55, 1.3, 1.2);
  for (const z of [1.35, -1.05]) bx(g, 0.26, 0.07, 0.8, body, 0.55, 1.1, z); for (const s of [0.28, 0.82]) cyl(g, 0.06, 0.08, 1.3, metal, s, 0.4, -0.7);
  // the sidecar: a boat-shaped tub
  const tub = lathe(g, [[0.3, -1.1], [0.55, -0.6], [0.55, 0.3], [0.2, 1.4]], body, -0.75, 0.75, 0, 10); tub.scale.y = 0.75; bx(g, 0.75, 0.1, 0.9, dark, -0.75, 1.13, -0.25); bx(g, 0.9, 0.12, 0.16, dark, -0.1, 0.6, -0.3);
  bx(g, 0.62, 0.12, 0.5, tm, -0.75, 1.05, 0.62); wheelAt(g, 0.42, 0.16, -0.75, -1.25); mergeParts(g);
  rider(g, tm, uni, helm, 0.55, 1.12, -0.4); rider(g, tm, uni, helm, -0.75, 0.85, -0.35);
  const t = new THREE.Group(); t.position.set(-0.75, 1.42, 0.45); bx(t, 0.16, 0.2, 0.7, dark, 0, 0, 0.1); cyl(t, 0.05, 0.05, 1.1, dark, 0, 0.03, 0.9); bx(t, 0.2, 0.22, 0.2, mat(0x6b6a40), -0.18, -0.02, 0.1); mergeParts(t); g.add(t);
  g.userData.turrets = [t]; g.userData.teamMat = tm; return g;
}
// armoured car with 6 or 8 wheels and a small turret
function mArmCar(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), body = landSkin(team), dark = mat(0x26261f), eight = d.wheels === 8, L = eight ? 6.4 : 5.4;
  bx(g, 2.3, 0.75, L, body, 0, 1.15, 0); bx(g, 1.8, 0.55, L * 0.72, body, 0, 1.75, -0.25);
  const n = bx(g, 1.9, 0.16, 1.5, body, 0, 1.72, L * 0.36); n.rotation.x = 0.42; const b = bx(g, 1.8, 0.16, 1.3, body, 0, 1.75, -L * 0.42); b.rotation.x = -0.4;
  for (const s of [1, -1]) { const p = bx(g, 0.14, 0.75, L * 0.8, body, s * 1.06, 1.7, -0.1); p.rotation.z = s * 0.35; bx(g, 0.5, 0.12, L * 0.92, body, s * 1.2, 1.5, 0); bx(g, 0.35, 0.3, 1, mat(0x5a5038), s * 1.25, 1.75, -0.4); }
  for (const s of [0.45, -0.45]) bx(g, 0.45, 0.1, 0.08, dark, s, 1.95, L * 0.4);
  for (const z of eight ? [2.35, 0.85, -0.85, -2.35] : [1.8, -0.75, -1.95]) for (const x of [-1.2, 1.2]) wheelAt(vp(g, wheelKey(x, z)), 0.56, 0.42, x, z);
  decal(g, team, 0.75, 1.17, 1.15, 0.2, 'right'); decal(g, team, 0.75, -1.17, 1.15, 0.2, 'left');
  const t = new THREE.Group(); t.position.set(0, 2.02, 0.15); cyl(t, 0.72, 0.92, 0.7, body, 0, 0.35, 0, 'y'); bx(t, 0.7, 0.45, 0.4, body, 0, 0.36, 0.8);
  cyl(vp(g, 'gun', t), 0.07, 0.09, 2.3, dark, 0, 0.4, 2.0); cyl(t, 0.035, 0.035, 0.9, dark, 0.28, 0.38, 1.3); bx(t, 0.8, 0.1, 0.7, tm, 0, 0.74, -0.2); cyl(t, 0.02, 0.02, 2.2, dark, -0.6, 1.4, -0.5, 'y');
  g.add(t); g.userData.turrets = [t]; if (d.big) g.scale.setScalar(d.big); g.userData.teamMat = tm; return g;
}
// tanks built on the usual one: 'flame' tows a fuel trailer and has a flame projector, 'super' is a giant
function mVTank(team, d) {
  if (d.look === 'super') return mSuperTank(team, d);
  const g = mTank(team, Object.assign({}, d, { barrel: 2.4, barrelR: 0.15 })), body = landSkin(team), dark = mat(0x26261f);
  cyl(g, 0.13, 0.16, 1.1, dark, 0.8, 1.25, 3.4); cyl(g, 0.22, 0.22, 0.25, mat(0x7a3a1a), 0.8, 1.25, 4.0);
  bx(g, 0.25, 0.2, 1.8, dark, 0, 0.8, -3.8); const tr = lathe(g, [[0.01, -1.75], [0.7, -1.7], [0.95, -1.3], [0.95, 1.3], [0.7, 1.7], [0.01, 1.75]], body, 0, 1.35, -6.1, 12); tr.scale.x = 1.15;
  for (const z of [-5.2, -7]) bx(g, 2.24, 0.14, 0.16, dark, 0, 1.35, z); for (const x of [-1.3, 1.3]) wheelAt(g, 0.6, 0.35, x, -6.1);
  for (const s of [1, -1]) bx(g, 0.1, 0.8, 5.4, body, s * 2.15, 1.05, 0); return g;
}
function mSuperTank(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), body = landSkin(team), dark = mat(0x26261f), tr = trackSkin();
  bx(g, 3.9, 1.5, 7.4, body, 0, 1.25, 0); const n = bx(g, 3.9, 0.3, 1.7, body, 0, 1.75, 3.95); n.rotation.x = 0.6; bx(vp(g, 'deck'), 3, 0.35, 2.2, body, 0, 2.15, -2.4);
  for (const s of [1, -1]) {
    const v = vp(g, s > 0 ? 'trackL' : 'trackR'); bx(v, 1.0, 1.15, 7.9, tr, s * 2.05, 0.58, 0); for (let i = 0; i < 7; i++) cyl(v, 0.46, 0.46, 1.06, dark, s * 2.06, 0.5, -3.2 + i * 1.07, 'x');
    bx(g, 0.14, 1.0, 7.0, body, s * 2.62, 1.35, 0); for (let i = 0; i < 4; i++) bx(g, 0.06, 0.94, 0.08, dark, s * 2.7, 1.35, -2.6 + i * 1.75);
  }
  decal(g, team, 1.1, 2.71, 1.4, -1.7, 'right'); decal(g, team, 1.1, -2.71, 1.4, -1.7, 'left');
  const t = new THREE.Group(); t.position.set(0, 2.0, -0.6); bx(t, 3.1, 1.35, 3.8, body, 0, 0.7, 0); cyl(t, 1.45, 1.55, 1.35, body, 0, 0.7, 1.7, 'y');
  const br = d.barrelR || 0.22, gn = vp(g, 'gun', t); cyl(gn, br, br * 1.25, 5.4, dark, 0, 0.75, 5.4); cyl(gn, br * 1.7, br * 1.7, 0.7, dark, 0, 0.75, 8.0); if (team === AXIS) cyl(gn, 0.11, 0.11, 3.4, dark, 0.6, 0.75, 4.6);
  cyl(gn, 0.5, 0.6, 0.7, body, 0, 0.75, 3.0); cyl(vp(g, 'hatch', t), 0.42, 0.42, 0.3, dark, 0.8, 1.5, -0.4, 'y'); bx(t, 1.6, 0.14, 1.3, tm, -0.4, 1.42, -0.9); cyl(t, 0.03, 0.03, 2.6, dark, -1.3, 2.6, -1.5, 'y');
  g.add(t); g.userData.turrets = [t]; g.scale.setScalar((d.big || 1) * 0.92); g.userData.teamMat = tm; return g;
}
// two-seat dive bomber; gull: the Stuka's bent wings
function mDiveBomber(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), body = airSkin(team), dark = mat(0x2a2a2a);
  cyl(g, 0.72, 0.95, 5.2, body, 0, 0, 0.4); cyl(g, 0.15, 0.7, 1.1, team === AXIS ? mat(0xd8b21a) : dark, 0, 0, 3.5); cyl(g, 0.95, 0.28, 5, body, 0, 0, -4.7); cyl(g, 1.8, 1.8, 0.05, PROP, 0, 0, 4.1);
  for (const s of [1, -1]) {
    if (d.gull) {
      const a = bx(g, 2.3, 0.22, 2.2, body, s * 1.5, -0.62, 0.3); a.rotation.z = -s * 0.32; const b = bx(g, 4.2, 0.18, 2, body, s * 4.6, -0.55, 0.2); b.rotation.z = s * 0.2; const c = bx(g, 1.3, 0.2, 2.02, tm, s * 6.2, -0.23, 0.2); c.rotation.z = s * 0.2;
    } else { const b = bx(g, 5.6, 0.18, 2.2, body, s * 3.2, -0.35, 0.3); b.rotation.z = s * 0.06; const c = bx(g, 1.3, 0.2, 2.22, tm, s * 5.4, -0.21, 0.3); c.rotation.z = s * 0.06; for (let i = 0; i < 4; i++) bx(g, 0.5, 0.06, 0.4, dark, s * (1.4 + i * 0.9), -0.36, -0.95); }
    if (d.gull || team === AXIS) { const x = s * 2.45; bx(g, 0.34, 1.3, 1.1, body, x, -1.55, 0.6); cyl(g, 0.5, 0.5, 0.24, dark, x, -2.15, 0.6, 'x'); }
    bx(g, 2.2, 0.12, 1.2, body, s * 1.1, 0.25, -6.6); decal(g, team, 1.6, s * 4, d.gull ? -0.52 : -0.18, 0.3, 'up');
  }
  bx(g, 0.14, 1.8, 1.3, tm, 0, 1.0, -6.7); const c = part(g, new THREE.SphereGeometry(0.7, 9, 6), GLASS, 0, 0.75, -0.6); c.scale.set(0.8, 0.85, 2.6); for (const z of [-1.7, -0.6, 0.5]) bx(g, 0.08, 1.24, 0.08, dark, 0, 0.75, z);
  const rg = cyl(g, 0.05, 0.05, 1.5, dark, 0, 1.25, -2.8); rg.rotation.x = 0.25;
  lathe(g, [[0.1, -1.2], [0.42, -0.8], [0.42, 0.7], [0.05, 1.3]], dark, 0, -1.35, 0.2, 10); decal(g, team, 1.2, 0.78, 0.05, -3, 'right'); decal(g, team, 1.2, -0.78, 0.05, -3, 'left');
  if (d.big) g.scale.setScalar(d.big); g.userData.teamMat = tm; return g;
}
// airship: the gondola is at the unit's own height, the gas bag above it
function mBlimp(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), dark = mat(0x33373a), bag = skin('hull', team === ALLY ? 0xb8bec4 : 0x9a9d94, 0x8a8c88, 5, 14), Y = 8.4, props = [];
  const k = d.rigid ? 1.18 : 1; lathe(g, [[0.05, -17 * k], [1.6, -14.5 * k], [3.8, -8 * k], [4.9, 0], [4.6, 6 * k], [3.1, 11 * k], [1.4, 13.6 * k], [0.05, 14.4 * k]], bag, 0, Y, 0, 18);
  lathe(g, [[4.94, -1.2], [5.0, 0], [4.94, 1.2]], tm, 0, Y, 0, 18);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, f = planform([[0, 2.2], [3.6, 0.2], [3.6, -2.4], [0, -2.6]], 0.3, i % 2 ? tm : bag); f.position.set(Math.cos(a) * 1.6, Y + Math.sin(a) * 1.6, -13 * k); f.rotation.z = a; g.add(f); }
  bx(g, 2.3, 1.9, 8, mat(0x6d747a), 0, 1.6, 1); bx(g, 2.36, 0.7, 6.4, GLASS, 0, 2.0, 1.4); bx(g, 1.9, 1, 1.2, GLASS, 0, 1.7, 5.1); bx(g, 1.2, 1.1, 6, bag, 0, 3.1, 1); bx(g, 0.5, 0.5, 4.8, dark, 0, 0.5, 1);
  for (const s of [1, -1]) { bx(g, 1.9, 0.18, 0.7, dark, s * 1.9, 1.6, -0.8); cyl(g, 0.5, 0.55, 2, dark, s * 2.9, 1.6, -0.7); const p = new THREE.Group(); p.position.set(s * 2.9, 1.6, 0.5); bx(p, 0.18, 2.8, 0.06, dark, 0, 0, 0); cyl(p, 1.45, 1.45, 0.03, PROP, 0, 0, 0); g.add(p); props.push(p); decal(g, team, 3.4, s * 4.98, Y, 0, s > 0 ? 'right' : 'left'); }
  mergeParts(g); const t = new THREE.Group(); t.position.set(0, 0.3, 3.6); for (const x of [-0.25, 0.25]) cyl(t, 0.07, 0.07, 1.9, dark, x, 0, 1); bx(t, 0.8, 0.5, 0.8, dark, 0, 0, 0); g.add(t); g.userData.turrets = [t];
  g.userData.anim = (u, v, dt) => { for (const p of props) p.rotation.z += dt * 16; }; g.userData.teamMat = tm; return g;
}
function mRocketShip(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), hull = shipSkin(team), sup = supSkin(team), dark = mat(0x2b2f33), L = d.len, B = d.beam;
  bx(g, B, 3.2, L * 0.9, hull, 0, 0.5, -L * 0.03); const bow = bx(g, B, 3.4, 4, hull, 0, 1.2, L * 0.44); bow.rotation.x = -0.4; bx(g, B * 0.94, 0.15, L * 0.88, deckSkin(), 0, 2.15, -L * 0.03);
  for (const s of [1, -1]) bx(g, 0.3, 1, L * 0.86, hull, s * B * 0.48, 2.6, -L * 0.03);
  for (let r = 0; r < 7; r++) { const z = L * 0.34 - r * 3.7, k = new THREE.Group(); k.position.set(0, 2.6, z); k.rotation.x = -0.75; for (let i = 0; i < 6; i++) { cyl(k, 0.26, 0.26, 2.3, dark, (i - 2.5) * 1.15, 0, 0.9); cyl(k, 0.17, 0.02, 0.5, mat(0xc85a2a), (i - 2.5) * 1.15, 0, 2.2); } bx(k, B * 0.8, 0.2, 0.3, sup, 0, -0.35, 0.4); mergeParts(k); g.add(k); }
  bx(g, B * 0.6, 2.6, 6, sup, 0, 3.4, -L * 0.36); bx(g, B * 0.5, 1.6, 3, sup, 0, 5.4, -L * 0.34); bx(g, B * 0.51, 0.6, 3.05, GLASS, 0, 5.7, -L * 0.34); bx(g, B * 0.52, 0.25, 3.1, tm, 0, 6.3, -L * 0.34); cyl(g, 0.5, 0.6, 2.4, dark, 0, 5.5, -L * 0.42, 'y');
  cyl(g, 0.12, 0.16, 6, dark, 0, 8.4, -L * 0.36, 'y'); bx(g, 0.12, 1.6, 2.6, tm, 0, 10.2, -L * 0.36 - 1.4); mergeParts(g); const ts = [];
  for (const s of [1, -1]) { const t = new THREE.Group(); t.position.set(s * B * 0.36, 2.3, -L * 0.26); cyl(t, 0.7, 0.8, 0.9, sup, 0, 0.45, 0, 'y'); cyl(t, 0.09, 0.09, 2.6, dark, 0, 0.8, 1.6); g.add(t); ts.push(t); }
  g.userData.turrets = ts; g.userData.teamMat = tm; return g;
}
function mMidget(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), hull = skin('hull', team === ALLY ? 0x55606a : 0x4a5048, 0x3c342c, 0, 8), dark = mat(0x23272b), L = d.len, r = d.beam / 2;
  lathe(g, [[0.1, -L * 0.5], [r * 0.6, -L * 0.36], [r, -L * 0.12], [r, L * 0.26], [r * 0.7, L * 0.42], [0.1, L * 0.5]], hull, 0, 0, 0, 14); bx(g, r * 0.7, 0.3, L * 0.6, dark, 0, r * 0.95, 0);
  bx(g, 1.1, 1.2, 2.4, hull, 0, r + 0.6, 0.4); bx(g, 1.14, 0.3, 2.44, tm, 0, r + 0.95, 0.4); part(g, new THREE.SphereGeometry(0.42, 8, 6), GLASS, 0, r + 1.2, 0.9); cyl(g, 0.07, 0.07, 2.4, dark, 0.2, r + 2.1, -0.2, 'y');
  for (const s of [1, -1]) { cyl(g, 0.38, 0.38, L * 0.52, mat(0x6d7276), s * (r + 0.32), -0.35, 0.4); cyl(g, 0.05, 0.38, 0.7, mat(0xb03a2a), s * (r + 0.32), -0.35, L * 0.26 + 0.75); bx(g, 1.6, 0.12, 1, hull, s * 0.9, 0, -L * 0.42); }
  bx(g, 0.12, 2, 1.2, hull, 0, 0, -L * 0.44); cyl(g, 0.7, 0.7, 0.1, PROP, 0, 0, -L * 0.51); mergeParts(g); g.userData.teamMat = tm; return g;
}
// ---------------------------------------------------------------- modern and Cold War
function mBuggy(team) {
  const g = new THREE.Group(), tm = teamMat(team), body = modernSkin(team), dark = mat(0x26261f), uni = mat(team === ALLY ? 0x8b8462 : 0x4f6040), bar = (x, y, z, w, h, l, rx) => { const b = bx(g, w, h, l, dark, x, y, z); if (rx) b.rotation.x = rx; };
  bx(g, 1.9, 0.35, 4.6, body, 0, 0.85, 0); const n = bx(g, 1.6, 0.4, 1.4, body, 0, 1.15, 1.75); n.rotation.x = 0.2; bx(g, 1.8, 0.5, 1.2, body, 0, 1.25, -1.9); bx(g, 1.62, 0.14, 0.7, tm, 0, 1.4, 1.7);
  for (const s of [1, -1]) { bar(s * 0.95, 1.8, 0.75, 0.1, 1.5, 0.1, -0.4); bar(s * 0.95, 1.8, -1.2, 0.1, 1.5, 0.1); bar(s * 0.95, 2.5, -0.35, 0.1, 0.1, 1.8); bar(s * 0.95, 1.3, -0.3, 0.1, 0.1, 2.2); part(g, new THREE.SphereGeometry(0.16, 7, 5), GLASS, s * 0.5, 1.25, 2.45); }
  for (const z of [0.5, -1.2]) bar(0, 2.5, z, 1.9, 0.1, 0.1); for (const z of [1.6, -1.6]) for (const x of [-1.15, 1.15]) wheelAt(vp(g, wheelKey(x, z)), 0.62, 0.45, x, z);
  for (const x of [-0.45, 0.45]) { rider(g, tm, uni, mat(0x3a3d38), x, 0.95, -0.15); }
  const t = new THREE.Group(); t.position.set(0, 2.55, -0.7); cyl(t, 0.45, 0.45, 0.15, dark, 0, 0.08, 0, 'y'); const gn = vp(g, 'gun', t); bx(gn, 0.22, 0.25, 0.8, dark, 0.15, 0.45, 0.3); cyl(gn, 0.05, 0.05, 1.3, dark, 0.15, 0.48, 1.2); cyl(t, 0.17, 0.17, 1.7, body, -0.45, 0.6, 0.2); bx(t, 0.5, 0.12, 0.3, dark, -0.25, 0.42, 0.1); bx(t, 0.12, 0.4, 0.2, dark, 0, 0.25, 0.1); cyl(t, 0.13, 0.13, 0.05, MISSILE, -0.45, 0.6, 1.07);
  g.add(t); g.userData.turrets = [t]; g.userData.teamMat = tm; return g;
}
function mRobotTank(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), body = modernSkin(team), dark = mat(0x26261f), tr = trackSkin(), eye = new THREE.MeshBasicMaterial({ color: team === ALLY ? 0x5ad0ff : 0xff5038 });
  bx(g, 2.4, 0.8, 5, body, 0, 1.05, 0); const n = bx(g, 2.4, 0.2, 1.9, body, 0, 1.35, 2.5); n.rotation.x = 0.42; for (const s of [0.7, -0.7]) bx(g, 0.5, 0.16, 0.1, eye, s, 1.2, 3.25);
  for (const s of [1, -1]) { const v = vp(g, s > 0 ? 'trackL' : 'trackR'); bx(v, 0.75, 0.8, 5.4, tr, s * 1.5, 0.5, 0); const f = bx(v, 0.75, 0.6, 1.3, tr, s * 1.5, 0.78, 2.9); f.rotation.x = -0.5; for (let i = 0; i < 5; i++) cyl(v, 0.38, 0.38, 0.8, dark, s * 1.52, 0.42, -2.1 + i * 1.05, 'x'); bx(g, 0.85, 0.1, 5.2, body, s * 1.5, 1.05, 0); }
  bx(vp(g, 'deck'), 2, 0.3, 1.5, dark, 0, 1.55, -1.6); const t = new THREE.Group(); t.position.set(0, 1.5, 0.3); bx(t, 1.5, 0.6, 1.9, body, 0, 0.35, 0); const w = bx(t, 1.4, 0.4, 0.8, body, 0, 0.3, 1.1); w.rotation.x = 0.3;
  cyl(vp(g, 'gun', t), 0.075, 0.1, 2.9, dark, 0, 0.4, 2.3); for (const s of [1, -1]) { bx(t, 0.45, 0.5, 1.5, dark, s * 1.05, 0.55, -0.1); cyl(t, 0.16, 0.16, 0.05, MISSILE, s * 1.05, 0.55, 0.67); }
  cyl(t, 0.09, 0.09, 0.9, dark, 0.4, 1.0, -0.4, 'y'); bx(t, 0.5, 0.35, 0.4, dark, 0.4, 1.5, -0.4); bx(t, 0.34, 0.16, 0.05, eye, 0.4, 1.52, -0.18); bx(t, 0.8, 0.1, 0.9, tm, -0.25, 0.7, -0.3);
  g.add(t); g.userData.turrets = [t]; g.scale.setScalar((d.big || 1) * 1.05); g.userData.teamMat = tm; return g;
}
// tiltrotor: the engines point up to hover and swing forward with speed
function mOsprey(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), body = skin('metal', team === ALLY ? 0x7b858c : 0x6b7466, 0, 0, 9), dark = mat(0x2a2d30), pods = [];
  lathe(g, [[0.4, -7.5], [1.1, -5], [1.45, -2.5], [1.5, 3], [1.2, 5], [0.3, 6.6]], body, 0, 0, 0, 14); const c = part(g, new THREE.SphereGeometry(1.1, 10, 7), GLASS, 0, 0.5, 4.7); c.scale.set(0.95, 0.75, 1.3);
  bx(g, 13, 0.4, 2.2, body, 0, 1.5, 0.2); bx(g, 1.8, 0.5, 2.6, body, 0, 1.4, 0.2); bx(g, 5.4, 0.18, 1.3, body, 0, 1.0, -7); for (const s of [1, -1]) { bx(g, 0.18, 2.4, 1.7, tm, s * 2.7, 1.5, -7.1); bx(g, 0.9, 0.9, 4.2, body, s * 1.45, -1, -0.8); cyl(g, 0.35, 0.35, 0.25, dark, s * 1.3, -1.65, -2, 'x'); decal(g, team, 1.3, s * 1.52, 0.2, -2.6, s > 0 ? 'right' : 'left'); }
  bx(g, 1.2, 0.25, 0.9, dark, 0, -1.5, 2.6); mergeParts(g);
  for (const s of [1, -1]) { const p = new THREE.Group(); p.position.set(s * 6.7, 1.6, 0.3); lathe(p, [[0.5, -1.8], [0.75, -1], [0.75, 1.1], [0.4, 1.9]], body, 0, 0, 0, 10); const r = new THREE.Group(); r.position.z = 2; for (let i = 0; i < 3; i++) { const b = bx(r, 0.42, 5.2, 0.08, dark, 0, 0, 0); b.geometry.translate(0, 2.6, 0); b.rotation.z = i * 2.094; } cyl(r, 5.2, 5.2, 0.03, PROP, 0, 0, 0); mergeParts(p); p.add(r); g.add(p); p.rotation.x = -Math.PI / 2; pods.push([p, r, s]); }
  const t = new THREE.Group(); t.position.set(0, -1.6, 2.7); cyl(t, 0.07, 0.07, 1.7, dark, 0, -0.1, 0.9); g.add(t); g.userData.turrets = [t];
  g.userData.anim = (u, v, dt) => { const w = -Math.PI / 2 * (1 - clamp(Math.abs(u.speed) / (u.def.speed || 1) * 1.25 - 0.1, 0, 0.95)); for (const [p, r, s] of pods) { p.rotation.x += (w - p.rotation.x) * Math.min(1, dt * 2.2); r.rotation.z += s * dt * 22; } };
  if (d.big) g.scale.setScalar(d.big); g.userData.teamMat = tm; return g;
}
function mTrimaran(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), hull = skin('hull', team === ALLY ? 0x7d8890 : 0x68727a, 0x4a4540, 1, 14), dark = mat(0x2b2f33), L = d.len;
  part(g, hullGeo(L, 4.6, 3.4), hull, 0, -1.4, 0); for (const s of [1, -1]) { part(g, hullGeo(L * 0.5, 1.5, 2.4), hull, s * 5.6, -1.2, -L * 0.12); const a = bx(g, 4.4, 0.45, 3.4, hull, s * 3.7, 1.9, -L * 0.1); a.rotation.z = -s * 0.2; }
  bx(g, 4, 0.12, L * 0.62, mat(0x565c60), 0, 2.05, -L * 0.1); const h = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.4, 3.6, 4, 1), hull); h.rotation.y = Math.PI / 4; h.position.set(0, 3.8, -1); h.scale.z = 1.7; g.add(h); bx(g, 1.9, 0.4, 3, tm, 0, 5.6, -1);
  cyl(g, 0.12, 0.2, 5, dark, 0, 8, -1.6, 'y'); part(g, new THREE.SphereGeometry(0.9, 9, 7), mat(0xe4e8ea), 0, 7, -1.6); bx(g, 2.6, 0.2, 0.2, dark, 0, 9.4, -1.6); for (const z of [-9, -12]) bx(g, 2.4, 1.4, 2, hull, 0, 2.7, z);
  bx(g, 0.1, 1.5, 2.4, tm, 0, 4.6, -L * 0.45); cyl(g, 0.08, 0.08, 3.4, dark, 0, 3.7, -L * 0.42, 'y'); mergeParts(g);
  const t = new THREE.Group(); t.position.set(0, 2, L * 0.24); bx(t, 1.5, 1, 1.8, hull, 0, 0.5, 0); cyl(t, 0.09, 0.11, 2.6, dark, 0, 0.65, 2); g.add(t); vpSet(g, 't0', t); g.userData.turrets = [t]; g.userData.teamMat = tm; return g;
}
function mBlackbird(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), black = mat(0x1d2126), B2 = mat(0x2a2f36), fl = [];
  const f = lathe(g, [[0.25, -8], [0.8, -5], [0.95, 0], [0.8, 4], [0.35, 7.6], [0.04, 9.6]], black, 0, 0, 0, 12); f.scale.y = 0.85; const c = part(g, new THREE.SphereGeometry(0.5, 8, 6), CANOPY[0], 0, 0.62, 4.4); c.scale.set(0.8, 0.8, 2.2);
  for (const s of [1, -1]) {
    surf(g, [[s * 0.4, 8], [s * 1.5, 3], [s * 1.6, 0], [s * 5.8, -5], [s * 5.8, -6.6], [s * 0.4, -7]], 0.2, B2, 0, -0.05, 0, 9); lathe(g, [[0.62, -6.4], [0.85, -4], [0.85, 0], [0.7, 1.2]], black, s * 3.1, 0, 0, 12); cone(g, 0.5, 2, mat(0x3a4048), s * 3.1, 0, 1.9).rotation.x = Math.PI / 2;
    fin(g, -4.2, -6.8, 2.6, -5.6, -7, black, s * 3.1, 0.6, -s * 0.26); bx(g, 0.24, 0.8, 1.2, tm, s * 2.85, 1.7, -5.8); decal(g, team, 1.3, s * 4.6, 0.12, -5, 'up');
  }
  engines(g, [[-3.1, 0, -6.2, 0.55], [3.1, 0, -6.2, 0.55]], ALLY, fl); for (const [q] of fl) q.material.color.setHex(0xff8a30);
  mergeParts(g); g.scale.setScalar(d.big || 1); g.userData.anim = flicker(fl); g.userData.teamMat = tm; return g;
}
// wing-in-ground-effect ship: rides about two metres up at speed, floats when it stops
function mEkrano(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), hull = skin('metal', team === ALLY ? 0xc4ccd2 : 0x8d979c, 0, 0, 11), dark = mat(0x2b2f33), h = new THREE.Group(), L = d.len; g.add(h);
  lathe(h, [[0.4, -L * 0.5], [1.7, -L * 0.3], [2.3, 0], [2.2, L * 0.3], [1.3, L * 0.45], [0.2, L * 0.52]], hull, 0, 2.2, 0, 14); bx(h, 1.6, 1.4, L * 0.6, dark, 0, 0.2, 0);
  for (const s of [1, -1]) { surf(h, [[s * 1.8, 6], [s * 12, 2.5], [s * 12, -3.5], [s * 1.8, -6.5]], 0.6, hull, 0, 1.8, 0, 11); bx(h, 0.4, 1.7, 7.5, tm, s * 12, 1.4, -0.5); surf(h, [[0, -L * 0.36], [s * 9, -L * 0.47], [s * 9, -L * 0.53], [0, -L * 0.5]], 0.4, hull, 0, 9.6, 0, 11); decal(h, team, 3, s * 8, 2.15, -0.5, 'up'); }
  bx(h, 0.6, 8, 5.2, hull, 0, 6, -L * 0.43); bx(h, 0.64, 1.6, 5.3, tm, 0, 7.9, -L * 0.43); bx(h, 6.6, 0.6, 2, hull, 0, 4.4, L * 0.3); bx(h, 3, 1, 2.4, GLASS, 0, 3.8, L * 0.385);
  for (const x of [-3.5, -2, 2, 3.5]) { cyl(h, 0.62, 0.72, 3, hull, x, 4.9, L * 0.3); cyl(h, 0.5, 0.5, 0.06, dark, x, 4.9, L * 0.3 + 1.52); }
  for (let i = 0; i < 3; i++) { const m = new THREE.Group(); m.position.set(0, 5, 4 - i * 6); m.rotation.x = -0.3; for (const x of [-0.8, 0.8]) { cyl(m, 0.62, 0.62, 4.6, mat(0x5c666c), x, 0, 0); cyl(m, 0.46, 0.46, 0.05, MISSILE, x, 0, 2.32); } mergeParts(m); h.add(m); }
  mergeParts(h); const t = new THREE.Group(); t.position.set(0, 4.7, L * 0.16); cyl(t, 0.7, 0.8, 0.6, dark, 0, 0, 0, 'y'); for (const x of [-0.25, 0.25]) cyl(t, 0.07, 0.07, 2, dark, x, 0.25, 1.2); h.add(t); g.userData.turrets = [t];
  g.userData.anim = (u, v, dt) => { const y = 2.4 * clamp(Math.abs(u.speed) / 40, 0, 1); h.position.y += (y - h.position.y) * Math.min(1, dt * 1.5); }; g.userData.teamMat = tm; return g;
}
// ---------------------------------------------------------------- medieval
function mPhoenix(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), F = team === ALLY ? FIRE_MATS : ICE_MATS;
  lathe(g, [[0.15, -1.8], [0.6, -0.9], [0.72, 0.3], [0.4, 1.4]], F[0], 0, 0, 0, 10); const n = cyl(g, 0.24, 0.42, 1.5, F[1], 0, 0.5, 1.6); n.rotation.x = -0.6; part(g, new THREE.SphereGeometry(0.38, 8, 6), F[1], 0, 1.0, 2.25); const k = cone(g, 0.15, 0.7, mat(0x3a2a14), 0, 0.92, 2.8); k.rotation.x = 1.7;
  for (const s of [1, -1]) bx(g, 0.08, 0.12, 0.12, mat(0x101010), s * 0.32, 1.1, 2.4); for (let i = 0; i < 3; i++) { const c = cone(g, 0.09, 0.8, F[2], 0, 1.5 + i * 0.05, 2.1 - i * 0.25, 5); c.rotation.x = -0.7 - i * 0.25; }
  bx(g, 1.2, 0.2, 0.7, tm, 0, 0.66, 0.2); bx(g, 0.45, 0.8, 0.34, tm, 0, 1.15, 0.1); part(g, HEAD_GEO, mat(SKIN), 0, 1.75, 0.1); mergeParts(g);
  const tail = []; for (let i = 0; i < 5; i++) { const q = new THREE.Group(); q.position.set((i - 2) * 0.2, 0, -1.6); const e = planform([[0, 0], [0.28, -2], [0.1, -4.6 + Math.abs(i - 2) * 0.6], [-0.28, -2]], 0.06, F[i % 2 ? 1 : 0]); q.add(e); part(q, new THREE.SphereGeometry(0.2, 6, 5), F[2], 0, 0, -4.3 + Math.abs(i - 2) * 0.6); q.rotation.y = (i - 2) * 0.17; g.add(q); tail.push([q, q.rotation.y]); }
  const ws = wingPair(g, 6.4, 2.4, F[0], F[2], 0.35, 0.3, true); for (const [a, b, s] of ws) for (let i = 0; i < 3; i++) { const e = planform([[0, 0.3], [s * 0.5, -1.5], [0, -2.1], [-s * 0.3, -1.3]], 0.1, F[1]); e.position.set(s * (0.6 + i * 0.9), 0.02, -0.6); b.add(e); }
  g.userData.anim = flapper(ws, 6.5, (u, t) => { tail.forEach(([q, y], i) => { q.rotation.y = y + Math.sin(t * 3 + i) * 0.08; q.rotation.x = Math.sin(t * 2.4 + i * 0.8) * 0.12; }); });
  g.scale.setScalar((d.big || 1) * 1.15); g.userData.teamMat = tm; return g;
}
function mElephant(team) {
  const g = new THREE.Group(), tm = teamMat(team), hide = mat(0x7d7a78), hide2 = mat(0x6b6866), tusk = mat(0xf2ead6), legs = [];
  part(g, new THREE.SphereGeometry(1.7, 12, 9), hide, 0, 3.3, -0.3).scale.set(0.95, 0.95, 1.45); const head = new THREE.Group(); head.position.set(0, 4, 2.3); part(head, new THREE.SphereGeometry(1.05, 10, 8), hide, 0, 0.1, 0.3).scale.set(0.95, 1.1, 1);
  const trunk = []; let par = head; for (let i = 0; i < 4; i++) { const q = new THREE.Group(); q.position.set(0, i ? -0.75 : -0.3, i ? 0 : 1.15); cyl(q, 0.36 - i * 0.06, 0.3 - i * 0.06, 0.85, hide2, 0, -0.36, 0, 'y'); par.add(q); trunk.push(q); par = q; }
  for (const s of [1, -1]) { const e = part(head, new THREE.SphereGeometry(1, 9, 7), hide2, s * 1.2, 0.2, -0.1); e.scale.set(0.75, 1.05, 0.14); e.rotation.y = s * 0.5; const k = cone(head, 0.14, 1.7, tusk, s * 0.5, -0.75, 1.5); k.rotation.x = 1.25; bx(head, 0.1, 0.14, 0.14, mat(0x101010), s * 0.85, 0.35, 0.95); }
  bx(head, 1.2, 0.5, 0.2, tm, 0, 0.95, 0.95).rotation.x = -0.6; mergeParts(head); g.add(head);
  for (const x of [-0.85, 0.85]) for (const z of [1.2, -1.7]) { const l = new THREE.Group(); l.position.set(x, 2.5, z); cyl(l, 0.46, 0.52, 2.5, hide, 0, -1.25, 0, 'y'); cyl(l, 0.54, 0.56, 0.25, hide2, 0, -2.38, 0, 'y'); mergeParts(l); g.add(l); legs.push(l); }
  const tl = cyl(g, 0.05, 0.09, 1.7, hide2, 0, 3, -2.9, 'y'); tl.rotation.x = 0.25;
  for (const s of [1, -1]) bx(g, 0.12, 1.9, 2.6, tm, s * 1.62, 3.5, -0.3); bx(g, 3, 0.16, 2.6, tm, 0, 4.9, -0.3); bx(g, 2.6, 0.2, 2.8, WOOD2, 0, 5.05, -0.3); for (const s of [1, -1]) { bx(g, 0.16, 1, 2.8, WOOD, s * 1.25, 5.6, -0.3); bx(g, 2.6, 1, 0.16, WOOD, 0, 5.6, -0.3 + s * 1.35); for (const z of [1, -1.6]) bx(g, 0.18, 2.6, 0.18, WOOD2, s * 1.2, 6.3, z); } bx(g, 2.9, 0.16, 3.1, tm, 0, 7.6, -0.3); mergeParts(g);
  for (const [x, z] of [[-0.55, 0.4], [0.55, 0.4], [0, -0.9]]) { const m = new THREE.Group(); m.position.set(x, 5.1, z); bx(m, 0.5, 1, 0.36, tm, 0, 0.6, 0); part(m, HEAD_GEO, mat(SKIN), 0, 1.35, 0); part(m, new THREE.SphereGeometry(0.31, 6, 4, 0, 6.3, 0, 1.6), IRON, 0, 1.38, 0); const b = part(m, new THREE.TorusGeometry(0.6, 0.04, 4, 8, Math.PI), WOOD2, 0.2, 0.9, 0.5); b.rotation.z = -Math.PI / 2; mergeParts(m); g.add(m); }
  g.userData.anim = (u, v, dt, t) => { const k = clamp(Math.abs(u.speed) / 10, 0, 1), f = t * (u.boostT > t ? 9 : 5) + u.id; legs.forEach((l, i) => { l.rotation.x = Math.sin(f + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.42 * k; }); trunk.forEach((q, i) => { q.rotation.x = (u.boostT > t ? -0.55 : 0.1) + Math.sin(t * 1.6 + i * 0.6 + u.id) * 0.13; }); head.rotation.y = Math.sin(t * 0.7 + u.id) * 0.12; };
  g.userData.teamMat = tm; return g;
}
function mRam(team) {
  const g = new THREE.Group(), tm = teamMat(team);
  for (const x of [-1.7, 1.7]) for (const z of [2.2, 0, -2.2]) { cyl(g, 0.7, 0.7, 0.3, WOOD2, x, 0.7, z, 'x'); cyl(g, 0.2, 0.2, 0.4, IRON, x, 0.7, z, 'x'); }
  for (const s of [1, -1]) { bx(g, 0.35, 0.35, 6.4, WOOD2, s * 1.4, 0.95, 0); for (const z of [2.6, 0, -2.6]) bx(g, 0.28, 2.6, 0.28, WOOD2, s * 1.4, 2.3, z); const r = bx(g, 2.3, 0.16, 6.8, mat(0x7a5a3c), s * 0.92, 4.2, 0); r.rotation.z = -s * 0.75; for (let i = 0; i < 4; i++) { const p = bx(g, 1.9, 0.06, 1.2, mat(i % 2 ? 0x8a6a48 : 0x64482e), s * 1.0, 4.26, -2.5 + i * 1.65); p.rotation.z = -s * 0.75; } }
  for (const z of [2.6, 0, -2.6]) bx(g, 3, 0.25, 0.25, WOOD2, 0, 3.5, z); bx(g, 0.3, 0.3, 7, tm, 0, 5.05, 0); flag(g, tm, 0, 5, -3, 0.5);
  for (const s of [1, -1]) for (const z of [1.4, -1.4]) { const m = new THREE.Group(); m.position.set(s * 0.95, 0, z); bx(m, 0.55, 1, 0.4, tm, 0, 1.2, 0); bx(m, 0.45, 0.75, 0.32, mat(0x5a4028), 0, 0.38, 0); part(m, HEAD_GEO, mat(SKIN), 0, 1.95, 0); mergeParts(m); g.add(m); } mergeParts(g);
  const log = new THREE.Group(); log.position.y = 1.9; cyl(log, 0.42, 0.46, 7.4, WOOD, 0, 0, 0.5); cyl(log, 0.55, 0.55, 0.9, IRON, 0, 0, 4.2); part(log, new THREE.SphereGeometry(0.55, 8, 6), IRON, 0, 0, 4.65); for (const s of [1, -1]) { const h = cone(log, 0.12, 0.7, tm, s * 0.55, 0.4, 4.3, 6); h.rotation.z = -s * 0.9; } for (const z of [2.6, 0, -2.6]) cyl(log, 0.5, 0.5, 0.14, ROPE, 0, 0, z); mergeParts(log); g.add(log);
  let last = 0; g.userData.anim = (u, v, dt) => { if (u.cdGun > last + 0.4) v.swing = 1; last = u.cdGun; v.swing = Math.max(0, (v.swing || 0) - dt * 1.3); log.position.z = Math.sin(v.swing * Math.PI) * 2.4; }; g.userData.teamMat = tm; return g;
}
function mSerpent(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), hide = d.hide || 0x1f8a6a, H = skin('camo', hide, new THREE.Color(hide).multiplyScalar(0.7).getHex(), new THREE.Color(hide).multiplyScalar(1.25).getHex(), 5), belly = mat(0xe0d49a), horn = mat(0xf0e4c0), finM = mat(new THREE.Color(hide).multiplyScalar(0.55).getHex()), humps = [];
  // humps of the body rising out of the water behind the neck
  for (let i = 0; i < 4; i++) { const r = 2.5 - i * 0.42, q = new THREE.Group(); q.position.set(0, -1.2, 6 - i * 9); const T = part(q, new THREE.TorusGeometry(4 - i * 0.5, r, 9, 14, Math.PI), H, 0, 0, 0); T.rotation.y = Math.PI / 2; for (let k = -1; k < 2; k++) { const f = cone(q, 0.8 - i * 0.1, 2.6 - i * 0.3, finM, 0, (4 - i * 0.5 + r) * (k ? 0.82 : 1) + 0.9, k * 3.3, 4); f.scale.x = 0.25; f.rotation.x = k * 0.6; } mergeParts(q); g.add(q); humps.push(q); }
  const tl = new THREE.Group(); tl.position.set(0, 1, -28); cyl(tl, 0.35, 0.9, 5, H, 0, 0, 0, 'y').rotation.x = -0.4; const tf = planform([[0, 1.4], [2.6, -1.4], [0, -0.5], [-2.6, -1.4]], 0.3, finM); tf.position.set(0, 3, -1.4); tf.rotation.x = 1; tl.add(tf); g.add(tl);
  const neck = new THREE.Group(); neck.position.set(0, -1, 13); for (let i = 0; i < 7; i++) { const a = i / 6, y = i * 1.7, z = Math.sin(a * 2.6) * 3.6; const s = cyl(neck, 1.7 - i * 0.08, 1.8 - i * 0.08, 2.2, H, 0, y, z, 'y'); s.rotation.x = Math.cos(a * 2.6) * 0.55; const b = cyl(neck, 1.3 - i * 0.07, 1.35 - i * 0.07, 2, belly, 0, y, z + 0.6, 'y'); b.rotation.x = s.rotation.x; const f = cone(neck, 0.6, 1.7, finM, 0, y + 0.4, z - 1.9, 4); f.scale.x = 0.3; f.rotation.x = -1.1; }
  const hd = new THREE.Group(); hd.position.set(0, 11, 2.6); bx(hd, 2.6, 1.7, 3, H, 0, 0.4, 0.6); bx(hd, 1.9, 0.9, 3.2, H, 0, 0.35, 3.4); bx(hd, 1.7, 0.4, 3.4, belly, 0, -0.55, 2.9); for (const s of [1, -1]) { bx(hd, 0.24, 0.5, 0.6, FIRE_MATS[2], s * 1.28, 0.8, 1.5); const h = cone(hd, 0.3, 2.6, horn, s * 0.9, 1.9, -0.9, 6); h.rotation.x = -0.9; const e = planform([[0, 1.2], [s * 2.6, -0.6], [s * 1.6, -1], [s * 2, -2], [0, -1.2]], 0.16, finM); e.position.set(s * 1.2, 0.3, 0); e.rotation.z = s * 0.4; hd.add(e); for (let i = 0; i < 4; i++) { const k = cone(hd, 0.12, 0.55, horn, s * 0.75, -0.2, 2.3 + i * 0.8, 5); k.rotation.x = Math.PI; } }
  mergeParts(hd); neck.add(hd); mergeParts(neck); g.add(neck);
  bx(g, 2.6, 0.5, 2, tm, 0, 5.3, 6); bx(g, 0.7, 1.2, 0.5, tm, 0, 6.2, 6); part(g, HEAD_GEO, mat(0xb4bac0), 0, 7.1, 6); bx(g, 0.12, 1.8, 2.6, tm, 0, 9.6, 4); cyl(g, 0.08, 0.08, 5, WOOD2, 0, 8, 5.2, 'y'); mergeParts(g);
  g.userData.anim = (u, v, dt, t) => { humps.forEach((q, i) => { q.position.y = -1.4 + Math.sin(t * 1.9 - i * 1.1 + u.id) * (i ? 0.9 : 0.15); q.position.x = Math.sin(t * 1.4 - i * 0.9 + u.id) * i * 0.5; }); neck.rotation.x = Math.sin(t * 1.1 + u.id) * 0.06; hd.rotation.y = clamp(angDiff(u.aimYaw || u.yaw, u.yaw), -0.9, 0.9); tl.rotation.z = Math.sin(t * 1.7) * 0.3; };
  g.userData.teamMat = tm; return g;
}
// ---------------------------------------------------------------- space
function mPodRacer(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), H = shipHull(team), dark = mat(0x2a2d33), fl = [], A = team === ALLY;
  lathe(g, [[0.3, -2.6], [0.65, -1.8], [0.6, 0], [0.12, 1.6]], H, 0, 0, -1.8, 10); part(g, new THREE.SphereGeometry(0.5, 8, 6), CANOPY[0], 0, 0.45, -2.2).scale.set(0.8, 0.8, 1.6); fin(g, -3, -4.6, 1.7, -4.2, -4.8, tm, 0, 0.3, 0);
  for (const s of [1, -1]) { lathe(g, A ? [[0.6, -2.4], [0.85, -1.4], [0.9, 1.6], [0.7, 2.6]] : [[0.3, -2.8], [0.95, -1], [0.8, 1.4], [0.15, 3.8]], H, s * 2.1, 0, 2.6, 12); if (A) cyl(g, 0.62, 0.62, 0.1, dark, s * 2.1, 0, 5.22); cyl(g, 0.93, 0.93, 0.5, tm, s * 2.1, 0, 3.2); for (let i = 0; i < 3; i++) { const f = bx(g, 0.1, 0.9, 1.5, dark, s * 2.1 + Math.sin(i * 2.1) * 1.1, Math.cos(i * 2.1) * 1.1, 1.6); f.rotation.z = -i * 2.1; } const c = bx(g, 0.12, 0.12, 4, dark, s * 1.3, 0, -0.9); c.rotation.y = s * 0.45; cyl(g, 0.06, 0.08, 2.4, dark, s * 2.1, -0.95, 4.4); }
  const arc = bx(g, 2.6, 0.12, 0.12, engineGlow(team), 0, 0, 2.2); arc.userData.fx = 1; engines(g, [[-2.1, 0, 0.3, 0.6], [2.1, 0, 0.3, 0.6]], team, fl); mergeParts(g); const fk = flicker(fl);
  g.scale.setScalar(d.big || 1); g.userData.anim = (u, v, dt, t) => { fk(u, v, dt, t); arc.scale.y = arc.scale.z = 0.5 + Math.random() * 1.4; }; g.userData.teamMat = tm; return g;
}
// giant robot: flies flat out leaning forward, stands up straight as it slows
function mMech(team, d) {
  const g = new THREE.Group(), r = new THREE.Group(), tm = teamMat(team), H = shipHull(team), dark = mat(0x2a2d33), eye = winGlow(team), fl = [], A = team === ALLY; g.add(r);
  bx(r, 3, 2.2, 1.9, H, 0, 1.4, 0); bx(r, 2, 0.9, 0.5, tm, 0, 1.7, 1.05); cyl(r, 0.42, 0.42, 0.1, eye, 0, 1.0, 1.02); bx(r, 1.8, 1.2, 1.3, dark, 0, -0.2, 0); bx(r, 2.2, 0.8, 1.5, H, 0, -1, 0); cyl(r, 0.3, 0.35, 0.5, dark, 0, 2.7, 0, 'y');
  bx(r, 1.05, 1, 1.1, H, 0, 3.3, 0.05); bx(r, 0.9, 0.24, 0.1, eye, 0, 3.4, 0.62); if (A) for (const s of [1, -1]) { const a = bx(r, 0.12, 1.2, 0.14, tm, s * 0.45, 4.1, 0.4); a.rotation.z = -s * 0.6; } else for (const s of [1, -1]) { const h = cone(r, 0.2, 1.5, dark, s * 0.6, 4, 0, 6); h.rotation.z = -s * 0.5; }
  const limb = (x, y, parts) => { const q = new THREE.Group(); q.position.set(x, y, 0); for (const [w, h, l, m, a, b, c] of parts) bx(q, w, h, l, m, a, b, c); mergeParts(q); r.add(q); return q; }, legs = [], arms = [];
  for (const s of [1, -1]) {
    legs.push(limb(s * 0.75, -1.3, [[0.85, 1.9, 0.95, H, 0, -0.9, 0], [0.7, 0.5, 0.8, dark, 0, -2, 0], [1, 2.1, 1.15, H, 0, -3.1, 0], [0.6, 0.6, 0.3, tm, 0, -2.4, 0.6], [1.1, 0.5, 1.9, dark, 0, -4.3, 0.3]]));
    arms.push(limb(s * 2.05, 2.1, [[1.2, 1.1, 1.4, tm, s * 0.1, 0.1, 0], [0.7, 1.5, 0.75, dark, 0, -1, 0], [0.95, 1.6, 1, H, 0, -2.3, 0], [0.6, 0.6, 0.7, dark, 0, -3.3, 0]])); bx(r, 0.95, 0.8, 1.6, dark, s * 1.35, 3.1, -0.4); for (let i = 0; i < 4; i++) cyl(r, 0.15, 0.15, 0.05, MISSILE, s * 1.35 + (i % 2 ? 0.2 : -0.2), 2.95 + (i > 1 ? 0.35 : 0), 0.42); const w = planform([[0, 0.8], [s * 3.4, -1.2], [s * 3.2, -2], [0, -0.6]], 0.2, H); w.position.set(s * 0.7, 1.6, -1.2); w.rotation.z = s * 0.4; r.add(w);
  }
  const gn = arms[1]; bx(gn, 0.5, 0.7, 3, dark, 0, -3.4, 1.2); cyl(gn, 0.14, 0.18, 2.6, H, 0, -3.3, 3.8); cyl(gn, 0.22, 0.22, 0.3, eye, 0, -3.3, 5); mergeParts(gn); bx(arms[0], 0.25, 3.4, 2, tm, 0.75, -2, 0.1);
  engines(r, [[-0.8, 1.4, -1.4, 0.42], [0.8, 1.4, -1.4, 0.42]], team, fl); mergeParts(r); const fk = flicker(fl); gn.rotation.x = -1.35;
  g.userData.anim = (u, v, dt, t) => { fk(u, v, dt, t); const k = clamp(Math.abs(u.speed) / (u.def.speed || 1), 0, 1); r.rotation.x += (0.25 + k * 0.7 - r.rotation.x) * Math.min(1, dt * 2); gn.rotation.x = -1.35 - r.rotation.x * 0.25; arms[0].rotation.x = 0.35 * k + Math.sin(t * 1.6 + u.id) * 0.06; legs.forEach((l, i) => { l.rotation.x = 0.15 + 0.35 * k * (i ? 1 : 0.6) + Math.sin(t * 1.3 + i * 2) * 0.06; }); };
  g.scale.setScalar(d.big || 1); g.userData.teamMat = tm; return g;
}
function mRingShip(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), H = shipHull(team), dark = mat(0x2a2d33), win = winGlow(team), L = d.len, R = d.beam / 2, fl = [], ts = [], ring = new THREE.Group();
  lathe(g, [[2.4, -L * 0.45], [5, -L * 0.3], [4.6, 0], [3.4, L * 0.25], [1.6, L * 0.44], [0.2, L * 0.5]], H, 0, 0, 0, 14); bx(g, 3, 4.4, L * 0.16, H, 0, 5.2, -L * 0.24); bx(g, 5, 1.6, L * 0.07, H, 0, 8, -L * 0.24); bx(g, 5.1, 0.5, L * 0.071, win, 0, 8.2, -L * 0.24); lathe(g, [[4.75, -2], [4.85, 0], [4.6, 2]], tm, 0, 0, 2, 14);
  part(ring, new THREE.TorusGeometry(R - 2, 1.9, 8, 36), H, 0, 0, 0); part(ring, new THREE.TorusGeometry(R - 2, 2.05, 5, 36, 0.9), tm, 0, 0, 0); part(ring, new THREE.TorusGeometry(R - 2, 2.05, 5, 36, 0.9), tm, 0, 0, 0).rotation.z = Math.PI;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, s = bx(ring, 1.3, R - 5, 2.4, dark, Math.sin(a) * R * 0.52, Math.cos(a) * R * 0.52, 0); s.rotation.z = -a; } for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; bx(ring, 0.9, 0.5, 0.4, win, Math.sin(a) * (R - 2), Math.cos(a) * (R - 2), 1.85).rotation.z = -a; }
  mergeParts(ring); ring.position.z = -L * 0.04; g.add(ring); const n = rng32(77 + team); for (let i = 0; i < 26; i++) { const a = n() * 6.283; bx(g, 0.5, 0.5, 1, win, Math.sin(a) * 4.7, Math.cos(a) * 4.7, -L * 0.28 + n() * L * 0.24); }
  starTurret(g, ts, H, dark, 13, 0, 3.4, L * 0.24); starTurret(g, ts, H, dark, 13, 0, 4.4, -L * 0.36); engines(g, [[-2, 0, -L * 0.46, 1.5], [2, 0, -L * 0.46, 1.5], [0, 2.6, -L * 0.45, 1.2]], team, fl); mergeParts(g); const fk = flicker(fl);
  g.userData.turrets = ts; g.userData.anim = (u, v, dt, t) => { fk(u, v, dt, t); ring.rotation.z += dt * 0.5; }; g.userData.teamMat = tm; return g;
}
// ---------------------------------------------------------------- which model to use
function vehModel(d, team) {
  switch (d.model) {
    case 'motorbike': return mMotorbike(team);
    case 'armcar': return mArmCar(team, d);
    case 'vtank': return mVTank(team, d);
    case 'divebomber': return mDiveBomber(team, d);
    case 'blimp': return mBlimp(team, d);
    case 'rocketship': return mRocketShip(team, d);
    case 'midget': return mMidget(team, d);
    case 'buggy': return mBuggy(team);
    case 'robotank': return mRobotTank(team, d);
    case 'osprey': return mOsprey(team, d);
    case 'trimaran': return mTrimaran(team, d);
    case 'blackbird': return mBlackbird(team, d);
    case 'ekrano': return mEkrano(team, d);
    case 'phoenix': return mPhoenix(team, d);
    case 'elephant': return mElephant(team);
    case 'ram': return mRam(team);
    case 'serpent': return mSerpent(team, d);
    case 'podracer': return mPodRacer(team, d);
    case 'mech': return mMech(team, d);
    case 'ringship': return mRingShip(team, d);
  }
  return null;
}
