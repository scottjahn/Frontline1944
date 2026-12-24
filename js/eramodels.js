'use strict';
// ---------- models for the other timelines and battles: D-Day, the floating fleet base, medieval armies and starships ----------
// Built from the same helpers as models.js (nose / bow at +Z). eraModel is asked first by buildBase; null means "use the usual model".
// userData.anim(u, v, dt, t), if set, runs every frame (wings flapping, legs galloping, oars rowing).
const WOOD = skin('planks', 0x8a6a42, 0, 0, 5), WOOD2 = skin('planks', 0x6b4e30, 0, 0, 5), IRON = mat(0x6a6f76), DARKW = mat(0x4a3520), ROPE = mat(0xc9b78a);
const STONE = skin('hull', 0xa39d8d, 0x6b6456, 3, 10), STONE2 = skin('hull', 0x8d8778, 0x5c5548, 3, 10), THATCH = mat(0xb99a55), SLATE = mat(0x5b5f6b), HORSE = [0x6b4a2c, 0x3a2a1e, 0x8a7a68, 0x9c6b3c].map(c => mat(c));
const CLOTH = 0xece2c8;
function sailMat(team) {
  return MatCache['sail' + team] || (MatCache['sail' + team] = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, map: tex('sail' + team, 128, 128, (c, w, h) => {
    c.fillStyle = css(CLOTH); c.fillRect(0, 0, w, h); c.fillStyle = css(TEAM_COL[team]); for (let i = 0; i < 4; i++) c.fillRect(i * 32, 0, 16, h);
    c.fillStyle = 'rgba(0,0,0,.12)'; for (let y = 0; y < h; y += 26) c.fillRect(0, y, w, 2);
  }) }));
}
function cone(g, r, h, m, x, y, z, seg) { return part(g, new THREE.ConeGeometry(r, h, seg || 10), m, x, y, z); }
// ---------------------------------------------------------------- D-Day
function mHiggins(team) {
  const g = new THREE.Group(), tm = teamMat(team), hull = skin('hull', team === ALLY ? 0x6d7a80 : 0x5a5f58, 0x5a4a3a, 0, 9), dark = mat(0x2b2f33), wood = WOOD2;
  for (const s of [1, -1]) { bx(g, 0.35, 2.4, 13.4, hull, s * 2.3, 0.9, 0); bx(g, 0.5, 0.2, 13.5, dark, s * 2.3, 2.15, 0); }
  bx(g, 4.6, 0.5, 13, hull, 0, -0.1, 0); bx(g, 4.2, 0.12, 12.6, wood, 0, 0.2, 0); bx(g, 4.6, 2.4, 0.4, hull, 0, 0.9, -6.6); bx(g, 4.2, 1.2, 2.6, hull, 0, 1.2, -5.2);
  const ramp = new THREE.Group(); ramp.position.set(0, 0, 6.6); bx(ramp, 4.4, 2.7, 0.3, hull, 0, 1.3, 0); g.add(ramp);
  bx(g, 1.1, 1.2, 1, dark, -1.2, 2.2, -4.6); bx(g, 4.62, 0.4, 2, tm, 0, 1.75, -5.4);
  const men = new THREE.Group(), m = mat(team === ALLY ? 0x5a6a3c : 0x6a6d60), hm = mat(team === ALLY ? 0x3f4a2a : 0x3c4046);
  for (let i = 0; i < 12; i++) { const x = (i % 3 - 1) * 1.25, z = 4.4 - Math.floor(i / 3) * 1.9; bx(men, 0.6, 1.2, 0.45, m, x, 0.9, z); part(men, HEAD_GEO, mat(SKIN), x, 1.75, z); bx(men, 0.6, 0.22, 0.66, hm, x, 1.98, z); }
  mergeParts(men); g.add(men);
  cyl(g, 0.07, 0.07, 3, dark, 1.9, 3, -6.2, 'y'); bx(g, 0.08, 1, 1.6, tm, 1.9, 4.1, -7);
  g.userData.anim = u => { men.visible = Online.code ? true : !!u.cargo; ramp.rotation.x = u.cargo || Online.code ? 0 : 1.45; };
  mergeParts(g); g.userData.teamMat = tm; return g;
}
function mBunker(team) {
  const g = new THREE.Group(), tm = teamMat(team), conc = skin('hull', 0x8f8d84, 0x5a5248, 4, 9), dark = mat(0x14161a);
  bx(g, 11, 4.2, 9, conc, 0, 1.6, 0); bx(g, 12.6, 1.1, 10.4, conc, 0, 4.1, 0.2); bx(g, 8.6, 0.9, 0.5, dark, 0, 2.7, 4.4); bx(g, 3, 0.4, 3, tm, 0, 4.85, -1);
  for (const s of [1, -1]) { const w = bx(g, 1.2, 4, 7, conc, s * 6.4, 1.4, -1.5); w.rotation.y = s * 0.25; bx(g, 3, 1.2, 1.2, mat(0xa89a72), s * 4, 0.6, 5.6); }
  mergeParts(g); const t = new THREE.Group(); t.position.set(0, 2.7, 2.6); cyl(t, 0.09, 0.11, 3.4, dark, 0, 0, 1.6); g.add(t);
  g.userData.turrets = [t]; g.userData.teamMat = tm; return g;
}
function mBattery(team) {
  const g = new THREE.Group(), tm = teamMat(team), conc = skin('hull', 0x8f8d84, 0x5a5248, 4, 9), dark = mat(0x2c3034);
  bx(g, 19, 7, 11, conc, 0, 3, -4.5); bx(g, 21, 1.8, 17, conc, 0, 7.3, -1.8); for (const s of [1, -1]) bx(g, 3, 6.4, 8, conc, s * 8.8, 2.9, 3.2);
  bx(g, 6, 0.4, 6, tm, 0, 8.4, -3); cyl(g, 6, 6.4, 0.8, conc, 0, 0.3, 4, 'y');
  mergeParts(g); const t = new THREE.Group(); t.position.set(0, 1.4, 3.2); bx(t, 3.6, 3, 3, dark, 0, 1.3, 0); cyl(t, 0.32, 0.5, 11, dark, 0, 1.9, 5.6); g.add(t);
  g.userData.turrets = [t]; g.userData.teamMat = tm; return g;
}
// ---------------------------------------------------------------- the fleet's floating headquarters
function mSeaHQ(team) {
  const g = new THREE.Group(), tm = teamMat(team), hull = shipSkin(team), sup = supSkin(team), dark = mat(0x2b2f33);
  part(g, hullGeo(76, 26, 11), [deckSkin(), hull], 0, -4, 0);
  bx(g, 17, 6, 34, sup, 0, 10, -2); bx(g, 13, 5, 20, sup, 0, 15.5, 0); bx(g, 13.2, 1.2, 20.2, GLASS, 0, 16.4, 0); bx(g, 9, 4, 10, sup, 0, 20, 2); bx(g, 17.2, 0.9, 34.2, tm, 0, 12.4, -2);
  for (const z of [-8, -14]) cyl(g, 1.8, 2.1, 9, dark, 0, 19, z, 'y');
  cyl(g, 0.4, 0.6, 24, dark, 0, 32, 3, 'y'); bx(g, 9, 0.4, 0.4, dark, 0, 34, 3); bx(g, 6, 3, 0.4, dark, 0, 39, 3); bx(g, 0.25, 5, 9, tm, 0, 41, -2);
  for (let i = 0; i < 6; i++) bx(g, 2, 1.6, 5, mat(0xd8d2c0), (i % 2 ? 1 : -1) * 10.4, 9, -12 + Math.floor(i / 2) * 9);
  mergeParts(g); const ts = [];
  for (const z of [27, -27]) { const t = new THREE.Group(); t.position.set(0, 7, z); bx(t, 6, 3, 7, sup, 0, 1.5, 0); for (const x of [-1.4, 1.4]) cyl(t, 0.35, 0.4, 8, dark, x, 1.9, 7); g.add(t); ts.push(t); }
  g.userData.turrets = ts; g.userData.teamMat = tm; return g;
}
// ---------------------------------------------------------------- medieval: people and animals
function mFootmen(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), chain = mat(0x8d939a), leather = mat(0x6a4c30), helm = mat(0xb4bac0), soldiers = [];
  const bow = d.arms === 'bow', cross = bow && team === AXIS;
  for (let i = 0; i < 8; i++) {
    const s = new THREE.Group();
    bx(s, 0.66, 1.0, 0.42, tm, 0, 1.2, 0); bx(s, 0.5, 0.75, 0.32, bow ? leather : chain, 0, 0.38, 0); part(s, HEAD_GEO, mat(SKIN), 0, 1.95, 0);
    if (bow) { const h = part(s, new THREE.SphereGeometry(0.34, 6, 4, 0, 6.3, 0, 1.6), leather, 0, 1.98, -0.03); h.scale.y = 1.05; } else { cyl(s, 0.18, 0.34, 0.5, helm, 0, 2.12, 0, 'y'); bx(s, 0.1, 0.3, 0.1, helm, 0, 1.95, 0.27); }
    if (cross) { bx(s, 0.1, 0.12, 0.9, WOOD2, 0.36, 1.35, 0.5); bx(s, 0.9, 0.07, 0.1, WOOD2, 0.36, 1.35, 0.85); }
    else if (bow) { const b = part(s, new THREE.TorusGeometry(0.85, 0.04, 4, 10, 2.4), WOOD2, 0.4, 1.35, 0.1); b.rotation.set(0, -Math.PI / 2, 0.37); bx(s, 0.18, 0.7, 0.18, leather, -0.15, 1.5, -0.3); }
    else { bx(s, 0.08, 1.35, 0.1, helm, 0.46, 1.9, 0.3); bx(s, 0.34, 0.07, 0.1, WOOD2, 0.46, 1.3, 0.3); bx(s, 0.1, 0.95, 0.7, tm, -0.46, 1.2, 0.15); bx(s, 0.12, 0.8, 0.1, mat(CLOTH), -0.48, 1.2, 0.15); bx(s, 0.12, 0.1, 0.6, mat(CLOTH), -0.48, 1.25, 0.15); }
    s.position.set((i % 2 ? 1 : -1) * 1.3 + (Math.random() - 0.5) * 0.6, 0, (Math.floor(i / 2) - 1.5) * 2.2 + (Math.random() - 0.5) * 0.5); s.userData.ph = Math.random() * 6;
    g.add(mergeParts(s)); soldiers.push(s);
  }
  const f = soldiers[0]; cyl(f, 0.05, 0.05, 4.6, WOOD2, -0.5, 3, -0.2, 'y'); bx(f, 0.05, 1.1, 1.7, tm, -0.5, 4.7, -1.05);
  g.userData.soldiers = soldiers; g.userData.teamMat = tm; return g;
}
// one horse: legs in two pairs that swing as it gallops
function horse(m, tm) {
  const h = new THREE.Group(); bx(h, 0.8, 0.95, 2.3, m, 0, 1.75, 0); const n = bx(h, 0.42, 1.25, 0.6, m, 0, 2.5, 1.25); n.rotation.x = 0.5; const hd = bx(h, 0.36, 0.42, 0.95, m, 0, 3.0, 1.8); hd.rotation.x = 0.35;
  const mane = bx(h, 0.12, 1.1, 0.35, mat(0x241a12), 0, 2.65, 0.95); mane.rotation.x = 0.5; const tl = bx(h, 0.16, 1.1, 0.2, mat(0x241a12), 0, 1.6, -1.25); tl.rotation.x = -0.25;
  if (tm) bx(h, 0.9, 0.95, 1.9, tm, 0, 1.6, -0.15);
  mergeParts(h); const legs = [];
  for (const p of [0, 1]) { const l = new THREE.Group(); l.position.y = 1.45; for (const [x, z] of p ? [[0.27, 0.85], [-0.27, -0.9]] : [[-0.27, 0.85], [0.27, -0.9]]) bx(l, 0.2, 1.5, 0.24, m, x, -0.72, z); mergeParts(l); h.add(l); legs.push(l); }
  h.userData.legs = legs; return h;
}
function trot(hs, u, t, k) { const mv = Math.min(1, Math.abs(u.speed) / 6); hs.forEach((h, i) => { const s = Math.sin(t * (k || 10) + i * 1.7) * 0.55 * mv; h.userData.legs[0].rotation.x = s; h.userData.legs[1].rotation.x = -s; h.position.y = Math.abs(Math.sin(t * (k || 10) + i * 1.7)) * 0.22 * mv; }); }
function mRiders(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), n = d.arms === 'lance' ? 4 : 3, hs = [], steel = mat(0xb4bac0);
  for (let i = 0; i < n; i++) {
    const h = horse(HORSE[(i + team) % 4], d.arms === 'lance' ? tm : null); h.position.set((i % 2 ? 1 : -1) * 1.35, 0, 1.8 - Math.floor(i / 2) * 3.6);
    const r = new THREE.Group(); r.position.y = 2.2; bx(r, 0.7, 1.0, 0.45, d.arms === 'lance' ? steel : tm, 0, 0.6, -0.1); bx(r, 1.15, 0.7, 0.3, d.arms === 'lance' ? steel : mat(0x5a4028), 0, -0.1, 0.1); part(r, HEAD_GEO, d.arms === 'lance' ? steel : mat(SKIN), 0, 1.4, -0.1);
    if (d.arms === 'lance') { cyl(r, 0.04, 0.1, 5.2, WOOD, 0.55, 0.75, 1.6); bx(r, 0.1, 0.9, 0.7, tm, -0.5, 0.6, 0.1); cyl(r, 0.02, 0.09, 0.5, tm, 0, 1.85, -0.15, 'y'); }
    else { const b = part(r, new THREE.TorusGeometry(0.6, 0.04, 4, 8, 2.4), WOOD2, 0.45, 0.8, 0.3); b.rotation.set(0, -Math.PI / 2, 0.37); }
    h.add(mergeParts(r)); g.add(h); hs.push(h);
  }
  g.userData.anim = (u, v, dt, t) => trot(hs, u, t); g.userData.teamMat = tm; return g;
}
function mWagon(team) {
  const g = new THREE.Group(), tm = teamMat(team);
  bx(g, 2.4, 0.3, 4.4, WOOD2, 0, 1.2, -1.2); for (const s of [1, -1]) bx(g, 0.14, 0.8, 4.4, WOOD, s * 1.2, 1.7, -1.2);
  const c = part(g, new THREE.CylinderGeometry(1.3, 1.3, 4, 10, 1, false, 0, Math.PI), mat(CLOTH), 0, 2, -1.3); c.rotation.set(Math.PI / 2, 0, Math.PI / 2, 'YXZ'); c.rotation.set(-Math.PI / 2, Math.PI / 2, 0);
  bx(g, 2.5, 0.3, 0.5, tm, 0, 1.75, 1); for (const x of [-1.35, 1.35]) for (const z of [0.2, -2.6]) { cyl(g, 0.75, 0.75, 0.16, WOOD2, x, 0.75, z, 'x'); cyl(g, 0.2, 0.2, 0.24, IRON, x, 0.75, z, 'x'); }
  bx(g, 0.12, 0.12, 3, WOOD2, 0, 1.2, 2.4); mergeParts(g); const hs = [-0.6, 0.6].map((x, i) => { const h = horse(HORSE[i]); h.position.set(x, 0, 3.4); g.add(h); return h; });
  g.userData.anim = (u, v, dt, t) => trot(hs, u, t, 8); g.userData.teamMat = tm; return g;
}
function mSiege(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), t = new THREE.Group(), K = d.kind;
  const wheels = (w, zs, r) => { for (const x of [-w, w]) for (const z of zs) cyl(g, r, r, 0.3, WOOD2, x, r, z, 'x'); };
  if (K === 'bombard') {
    bx(t, 1.8, 0.8, 5, WOOD2, 0, 0.9, -0.6); cyl(t, 0.72, 0.62, 3.6, IRON, 0, 1.75, 1.5); cyl(t, 0.42, 0.46, 1.8, IRON, 0, 1.7, -1.1); cyl(t, 0.5, 0.5, 0.05, mat(0x0c0c0c), 0, 1.75, 3.32); for (const z of [0.1, 1.2, 2.3, 3.1]) cyl(t, 0.8, 0.8, 0.22, mat(0x54585e), 0, 1.75, z); bx(t, 1.9, 0.2, 0.8, tm, 0, 1.4, -2.6);
    wheels(1.3, [1.3, -1.6], 0.85);
  } else if (K === 'ballista') {
    wheels(1.3, [0.9, -1.2], 0.7); bx(g, 2.2, 0.3, 3.4, WOOD2, 0, 0.8, 0); cyl(t, 0.3, 0.4, 1.2, WOOD2, 0, 1.5, 0, 'y'); bx(t, 0.4, 0.35, 4.4, WOOD, 0, 2.1, 0.3);
    for (const s of [1, -1]) { const a = bx(t, 2.4, 0.2, 0.22, WOOD2, s * 1.2, 2.15, 1.5); a.rotation.y = s * 0.4; const r = bx(t, 2.3, 0.05, 0.05, ROPE, s * 1.05, 2.2, 0.1); r.rotation.y = -s * 0.45; }
    cyl(t, 0.03, 0.09, 3.4, WOOD2, 0, 2.4, 1.1); bx(t, 0.6, 0.3, 0.6, tm, 0, 2.05, -1.8);
  } else {
    const big = K === 'trebuchet', s = big ? 1.9 : 1;
    wheels(1.3 * s, [1.6 * s, -1.6 * s], 0.7 * (big ? 1.3 : 1)); for (const x of [-1, 1]) { bx(t, 0.32 * s, 0.35 * s, 4.6 * s, WOOD2, x * s, 0.95 * s, 0); for (const z of [-1, 1]) { const b = bx(t, 0.25 * s, 3 * s, 0.25 * s, WOOD, x * s, 2.2 * s, z * 0.7 * s); b.rotation.x = -z * 0.45; } }
    bx(t, 2.3 * s, 0.3 * s, 0.3 * s, WOOD2, 0, 0.95 * s, 2 * s); bx(t, 2.3 * s, 0.3 * s, 0.3 * s, WOOD2, 0, 0.95 * s, -2 * s); cyl(t, 0.13 * s, 0.13 * s, 2.3 * s, IRON, 0, 3.4 * s, 0, 'x'); bx(t, 2.35 * s, 0.4 * s, 0.4, tm, 0, 1.4 * s, -2.1 * s);
    const arm = new THREE.Group(); arm.position.set(0, 3.4 * s, 0); bx(arm, 0.26 * s, 0.26 * s, 5.4 * s, WOOD, 0, 0, -1.4 * s);
    if (big) { bx(arm, 1.5 * s, 1.3 * s, 1.1 * s, WOOD2, 0, -0.9 * s, 1.5 * s); part(arm, new THREE.SphereGeometry(0.7, 7, 5), STONE2, 0, -1.6, -4.1 * s); bx(arm, 0.05, 1.5, 0.05, ROPE, 0, -0.8, -4.1 * s); }
    else { cyl(arm, 0.6, 0.4, 0.3, WOOD2, 0, 0.2, -4, 'y'); part(arm, new THREE.SphereGeometry(0.45, 7, 5), STONE2, 0, 0.6, -4); }
    mergeParts(arm); arm.rotation.x = -0.6; t.add(arm); let last = 0;
    g.userData.anim = (u, v, dt) => { if (u.cdGun > last + 0.5) v.fling = 1; last = u.cdGun; v.fling = Math.max(0, (v.fling || 0) - dt * 0.7); arm.rotation.x = -0.6 + (v.fling > 0.8 ? (1 - v.fling) * 5 : v.fling / 0.8) * 1.7; };
  }
  for (const s of [1, -1]) { const m = new THREE.Group(); bx(m, 0.55, 1, 0.4, tm, 0, 1.2, 0); bx(m, 0.45, 0.75, 0.32, mat(0x5a4028), 0, 0.38, 0); part(m, HEAD_GEO, mat(SKIN), 0, 1.95, 0); mergeParts(m); m.position.set(s * (K === 'trebuchet' ? 3.6 : 2.3), 0, -1.6); g.add(m); }
  mergeParts(t); g.add(t); mergeParts(g); g.userData.turrets = [t]; g.userData.teamMat = tm; return g;
}
// ---- griffins and dragons: wings in two joints that beat; more slowly the bigger they are
function wingPair(g, span, chord, skinM, boneM, y, z, feather) {
  const out = [], memb = (pts, m) => { const p = planform(pts, feather ? 0.16 : 0.08, m, 3); return p; };
  for (const s of [1, -1]) {
    const a = new THREE.Group(), b = new THREE.Group(), L = span * 0.45, R = span * 0.55; a.position.set(s * 0.5, y, z);
    a.add(memb([[0, chord * 0.5], [s * L, chord * 0.62], [s * L, -chord * 0.45], [0, -chord * 0.5]], skinM)); cyl(a, 0.13, 0.2, L, boneM, s * L / 2, 0.05, chord * 0.55, 'x');
    b.position.set(s * L, 0, 0);
    b.add(memb(feather ? [[0, chord * 0.62], [s * R * 0.7, chord * 0.5], [s * R, chord * 0.05], [s * R * 0.75, -chord * 0.4], [0, -chord * 0.45]] : [[0, chord * 0.62], [s * R * 0.55, chord * 0.55], [s * R, -chord * 0.35], [s * R * 0.72, -chord * 0.25], [s * R * 0.5, -chord * 0.75], [s * R * 0.28, -chord * 0.4], [0, -chord * 0.75]], skinM));
    cyl(b, 0.07, 0.13, R * 0.62, boneM, s * R * 0.3, 0.05, chord * 0.58, 'x'); a.add(b); g.add(a); out.push([a, b, s]);
  }
  return out;
}
function flapper(ws, rate, extra) { return (u, v, dt, t) => { const f = t * rate * (u.pitch > 0.1 ? 1.4 : u.pitch < -0.25 ? 0.25 : 1) + u.id, amp = u.pitch < -0.25 ? 0.15 : 0.62; for (const [a, b, s] of ws) { a.rotation.z = s * (Math.sin(f) * amp + 0.12); b.rotation.z = s * Math.sin(f - 0.9) * amp * 0.9; } if (extra) extra(u, t, f); }; }
function mGriffin(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), fur = mat(team === ALLY ? 0xb98a4a : 0x9c8f86), feath = mat(team === ALLY ? 0x7a5a34 : 0x5c5550), white = mat(0xf0ece0), beak = mat(0xe0a020);
  cyl(g, 0.75, 0.6, 2.6, fur, 0, 0, -0.3); part(g, new THREE.SphereGeometry(0.85, 9, 7), feath, 0, 0.1, 0.9); const n = cyl(g, 0.45, 0.7, 1.4, white, 0, 0.65, 1.7); n.rotation.x = -0.5; part(g, new THREE.SphereGeometry(0.5, 8, 6), white, 0, 1.05, 2.45); const k = cone(g, 0.2, 0.7, beak, 0, 0.92, 3.05); k.rotation.x = Math.PI / 2 + 0.25;
  for (const s of [1, -1]) { bx(g, 0.1, 0.1, 0.1, mat(0x111111), s * 0.42, 1.18, 2.65); cone(g, 0.12, 0.4, white, s * 0.25, 1.6, 2.3); const l = bx(g, 0.24, 1.1, 0.3, fur, s * 0.45, -0.75, -1.1); l.rotation.x = 0.7; const f = bx(g, 0.16, 0.9, 0.2, beak, s * 0.4, -0.75, 1.1); f.rotation.x = 0.8; }
  const tl = cyl(g, 0.08, 0.12, 2, fur, 0, 0, -2.4); tl.rotation.x = 0.15; part(g, new THREE.SphereGeometry(0.28, 6, 5), feath, 0, -0.15, -3.5);
  bx(g, 1.55, 0.2, 1, tm, 0, 0.55, -0.1);
  if (d.cargoLook) { for (const s of [1, -1]) bx(g, 0.7, 0.9, 1.5, WOOD, s * 1.05, 0, -0.3); }
  bx(g, 0.5, 0.85, 0.35, tm, 0, 1.15, -0.1); part(g, HEAD_GEO, mat(SKIN), 0, 1.8, -0.1); mergeParts(g);
  const ws = wingPair(g, 5.6, 2.3, feath, fur, 0.4, 0.4, true); g.userData.anim = flapper(ws, 6); g.scale.setScalar((d.big || 1) * 1.15); g.userData.teamMat = tm; return g;
}
function mDragon(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), hide = d.hide || 0xa32a1c, H = skin('camo', hide, new THREE.Color(hide).multiplyScalar(0.72).getHex(), new THREE.Color(hide).multiplyScalar(1.2).getHex(), 3), belly = mat(0xd8b878), memb = new THREE.MeshLambertMaterial({ color: new THREE.Color(hide).multiplyScalar(0.6), side: THREE.DoubleSide }), horn = mat(0xe8dfc4);
  lathe(g, [[0.2, -3], [0.8, -2], [1.05, -0.4], [0.95, 0.9], [0.55, 2.1]], H, 0, 0, 0, 10); lathe(g, [[0.1, -2], [0.6, -1.2], [0.75, 0], [0.5, 1.2]], belly, 0, -0.42, 0, 8);
  const neck = new THREE.Group(); neck.position.set(0, 0.15, 1.7);
  for (let i = 0; i < 5; i++) { const s = cyl(neck, 0.4 - i * 0.03, 0.46 - i * 0.03, 0.85, H, 0, 0.18 * i + (i > 2 ? 0.05 : 0), i * 0.62); s.rotation.x = -0.28; const c = cone(neck, 0.1, 0.34, horn, 0, 0.55 + 0.18 * i, i * 0.62, 5); c.rotation.x = -0.4; }
  bx(neck, 0.72, 0.52, 0.95, H, 0, 0.98, 3.35); bx(neck, 0.5, 0.28, 0.9, H, 0, 0.95, 4.1); bx(neck, 0.44, 0.14, 0.95, H, 0, 0.66, 3.95); for (const s of [1, -1]) { const h = cone(neck, 0.1, 0.95, horn, s * 0.28, 1.42, 2.85, 5); h.rotation.x = -1.0; bx(neck, 0.08, 0.13, 0.18, new THREE.MeshBasicMaterial({ color: 0xffd21a }), s * 0.36, 1.1, 3.55); for (let i = 0; i < 3; i++) cone(neck, 0.035, 0.16, horn, s * 0.2, 0.74, 3.7 + i * 0.26, 4).rotation.x = Math.PI; }
  mergeParts(neck); g.add(neck);
  const tail = []; let par = g; for (let i = 0; i < 5; i++) { const q = new THREE.Group(); q.position.set(0, 0, i ? -1.25 : -2.7); cyl(q, 0.42 - i * 0.07, 0.34 - i * 0.07, 1.4, H, 0, 0, -0.6); cone(q, 0.09, 0.3, horn, 0, 0.45 - i * 0.06, -0.6, 5); if (i === 4) { const e = planform([[0, 0.6], [0.7, -0.2], [0, -1.1], [-0.7, -0.2]], 0.1, memb, 3); e.position.z = -1.5; q.add(e); } par.add(q); tail.push(q); par = q; }
  for (const s of [1, -1]) { const l = bx(g, 0.36, 1.3, 0.5, H, s * 0.75, -0.8, -1.2); l.rotation.x = 0.8; const f = bx(g, 0.26, 1, 0.34, H, s * 0.7, -0.75, 1); f.rotation.x = 0.8; }
  for (let i = 0; i < 4; i++) cone(g, 0.14, 0.5, horn, 0, 1.15 - Math.abs(i - 1) * 0.08, 0.8 - i * 0.9, 5);
  bx(g, 1.3, 0.25, 0.8, tm, 0, 1.0, 1.2); bx(g, 0.5, 0.9, 0.35, tm, 0, 1.6, 1.15); part(g, HEAD_GEO, mat(0xb4bac0), 0, 2.25, 1.15); mergeParts(g);
  const big = d.big || 1, ws = wingPair(g, 7.4, 3.2, memb, H, 0.55, 0.3, false);
  g.userData.anim = flapper(ws, 4.6 / Math.sqrt(big), (u, t, f) => { tail.forEach((q, i) => { q.rotation.y = Math.sin(t * 2.2 - i * 0.7 + u.id) * 0.16; q.rotation.x = Math.sin(f - i * 0.6) * 0.07; }); neck.rotation.x = Math.sin(f + 0.5) * 0.06; });
  g.scale.setScalar(big * 1.2); g.userData.teamMat = tm; return g;
}
// ---- wooden ships
function mMedShip(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), L = d.len, B = d.beam, H = B * (d.low ? 0.42 : 0.62), top = H * 0.6, hull = skin('planks', team === ALLY ? 0x7a5632 : 0x5e4630, 0, 0, 4);
  part(g, hullGeo(L, B, H), [WOOD, hull], 0, -H * 0.4, 0); const Y = top;
  for (const s of [1, -1]) { bx(g, 0.3, H * 0.28, L * 0.66, hull, s * B * 0.49, Y + H * 0.1, -L * 0.02); for (let i = 0; i < Math.floor(L / 5); i++) if (d.low || d.oars) cyl(g, 0.55, 0.55, 0.14, i % 2 ? tm : mat(CLOTH), s * B * 0.52, Y + H * 0.12, -L * 0.3 + i * (L * 0.62 / Math.floor(L / 5)), 'x'); }
  const bow = bx(g, 0.5, H * (d.low ? 1.5 : 0.9), 0.8, hull, 0, Y + H * 0.4, L * 0.485); bow.rotation.x = 0.25; if (d.low) { cone(g, 0.5, 1.8, hull, 0, Y + H * 1.25, L * 0.51, 6).rotation.x = 1.2; const st = bx(g, 0.5, H * 1.5, 0.8, hull, 0, Y + H * 0.4, -L * 0.485); st.rotation.x = -0.25; }
  const castle = (z, w, l, h) => { bx(g, w, h, l, WOOD2, 0, Y + h / 2, z); bx(g, w + 0.3, 0.5, l + 0.3, tm, 0, Y + h, z); const n = Math.max(3, Math.round(w / 1.8)); for (let i = 0; i < n; i++) for (const e of [1, -1]) bx(g, 0.9, 1, 0.3, WOOD, (i - (n - 1) / 2) * w / n, Y + h + 0.7, z + e * l / 2); };
  if (d.castle) { castle(-L * 0.36, B * 0.82, L * 0.17, H * (0.7 + 0.25 * d.castle)); castle(L * 0.35, B * 0.6, L * 0.12, H * (0.45 + 0.2 * d.castle)); }
  const n = d.mast || 1, zs = n === 1 ? [0] : n === 2 ? [L * 0.17, -L * 0.14] : [L * 0.24, 0, -L * 0.24], sails = [], sm = sailMat(team);
  zs.forEach((z, i) => {
    const h = (n === 3 && i === 1 ? 1 : 0.82) * Math.min(L * 0.62, B * 2.6 + 6), w = Math.min(B * 1.9, L * 0.34);
    cyl(g, 0.16 + B * 0.012, 0.25 + B * 0.02, h, WOOD2, 0, Y + h / 2, z, 'y'); cyl(g, 0.16, 0.16, w * 1.08, WOOD2, 0, Y + h * 0.9, z + 0.3, 'x'); cyl(g, B * 0.13, B * 0.1, 0.9, WOOD, 0, Y + h * 0.97, z, 'y');
    const geo = new THREE.PlaneGeometry(w, h * 0.66, 6, 5), p = geo.attributes.position; for (let k = 0; k < p.count; k++) { const u = p.getX(k) / w * 2, v = p.getY(k) / (h * 0.66) * 2; p.setZ(k, (1 - u * u) * (1 - v * v * 0.8) * w * 0.17); } geo.computeVertexNormals();
    const s = new THREE.Mesh(geo, sm); s.position.set(0, Y + h * 0.56, z + 0.5); g.add(s); sails.push(s); bx(g, 0.08, 0.9, 2.6, tm, 0, Y + h + 0.7, z - 1.3);
  });
  for (let i = 0; i < 5; i++) { const m = new THREE.Group(); bx(m, 0.55, 1, 0.4, i % 2 ? tm : mat(0x6a4c30), 0, 0.6, 0); part(m, HEAD_GEO, mat(SKIN), 0, 1.35, 0); mergeParts(m); m.position.set((i % 2 ? 1 : -1) * B * 0.28, Y, L * (0.2 - i * 0.1)); g.add(m); }
  if (d.gun && d.gun.look === 'stone' && d.castle) for (const s of [1, -1]) for (let i = 0; i < Math.floor(L / 12); i++) cyl(g, 0.28, 0.32, 2, IRON, s * B * 0.55, Y + H * 0.02, -L * 0.2 + i * L * 0.42 / Math.floor(L / 12), 'x');
  if (d.role === 'merchant') for (let i = 0; i < 4; i++) cyl(g, 0.7, 0.7, 1.3, WOOD2, (i % 2 ? 1 : -1) * 1.2, Y + 0.65, -L * 0.2 - Math.floor(i / 2) * 2, 'y');
  mergeParts(g); const oars = [];
  if (d.oars) for (const s of [1, -1]) { const o = new THREE.Group(), k = Math.floor(L / 3.4); o.position.set(s * B * 0.46, Y * 0.8, 0); for (let i = 0; i < k; i++) { const q = cyl(o, 0.07, 0.09, B * 0.95, WOOD, s * B * 0.4, -B * 0.13, -L * 0.3 + i * L * 0.58 / k, 'x'); q.rotation.z = -s * 0.32; } mergeParts(o); g.add(o); oars.push([o, s]); }
  g.userData.anim = (u, v, dt, t) => { const k = Math.min(1, Math.abs(u.speed) / 8); for (const [o, s] of oars) { o.rotation.y = Math.sin(t * 2.6) * 0.14 * k; o.rotation.z = s * Math.cos(t * 2.6) * 0.1 * k; } for (const q of sails) q.scale.z = 0.8 + 0.25 * Math.sin(t * 1.1 + u.id); };
  g.userData.teamMat = tm; return g;
}
// ---- castles, watchtowers and the village
function crenel(g, w, l, y, x, z, m, s) { const k = s || 1.6; for (let i = 0; i * k * 2 < w; i++) for (const e of [1, -1]) bx(g, k, k, 0.7, m, x - w / 2 + k / 2 + i * k * 2, y + k / 2, z + e * l / 2); for (let i = 0; i * k * 2 < l; i++) for (const e of [1, -1]) bx(g, 0.7, k, k, m, x + e * w / 2, y + k / 2, z - l / 2 + k / 2 + i * k * 2); }
function flag(g, tm, x, y, z, s) { cyl(g, 0.12 * s, 0.16 * s, 7 * s, WOOD2, x, y + 3.5 * s, z, 'y'); bx(g, 0.12, 2.1 * s, 3.6 * s, tm, x, y + 5.8 * s, z - 1.9 * s); }
function mCastle(team) {
  const g = new THREE.Group(), tm = teamMat(team), dark = mat(0x1c1a18);
  bx(g, 15, 24, 15, STONE, 0, 12, -2); crenel(g, 15, 15, 24, 0, -2, STONE2); flag(g, tm, 0, 24, -2, 1.7);
  for (const x of [-19, 19]) for (const z of [-17, 15]) { cyl(g, 4, 4.5, 18, STONE2, x, 9, z, 'y'); cone(g, 5, 7, team === ALLY ? SLATE : mat(0x7a3b2c), x, 21.5, z); }
  for (const x of [-19, 19]) { bx(g, 2.4, 11, 28, STONE, x, 5.5, -1); crenel(g, 2.4, 28, 11, x, -1, STONE2, 1.3); } for (const z of [-17, 15]) { bx(g, 34, 11, 2.4, STONE, 0, 5.5, z); crenel(g, 34, 2.4, 11, 0, z, STONE2, 1.3); }
  bx(g, 11, 14, 5, STONE2, 0, 7, 15.5); crenel(g, 11, 5, 14, 0, 15.5, STONE, 1.3); bx(g, 5, 7.5, 0.4, WOOD2, 0, 3.7, 18.1); bx(g, 5.4, 0.5, 6, WOOD2, 0, 0.4, 21); bx(g, 3.4, 5.5, 0.3, tm, -8.8, 7, 16.5); bx(g, 3.4, 5.5, 0.3, tm, 8.8, 7, 16.5);
  for (let i = 0; i < 6; i++) bx(g, 0.7, 2.4, 0.2, dark, -5 + (i % 3) * 5, 9 + Math.floor(i / 3) * 8, 5.55);
  mergeParts(g); g.userData.teamMat = tm; return g;
}
function mWatchtower(team, sea) {
  const g = new THREE.Group(), tm = teamMat(team), y0 = sea ? 6 : 0;
  if (sea) { for (const x of [-5, 5]) for (const z of [-5, 5]) cyl(g, 0.9, 1.1, 36, WOOD2, x, -10, z, 'y'); part(g, new THREE.DodecahedronGeometry(10, 0), STONE2, 0, -3, 0).scale.set(1.2, 0.7, 1.2); }
  cyl(g, 4.6, 5.8, 13, STONE, 0, y0 + 6.5, 0, 'y'); cyl(g, 5.9, 5.1, 1.6, STONE2, 0, y0 + 13.5, 0, 'y'); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; bx(g, 1.3, 1.5, 1.3, STONE2, Math.sin(a) * 5.2, y0 + 15, Math.cos(a) * 5.2); }
  bx(g, 2.2, 3.6, 0.6, WOOD2, 0, y0 + 1.8, 5.5); cyl(g, 5.95, 5.95, 0.7, tm, 0, y0 + 12.4, 0, 'y'); flag(g, tm, 0, y0 + 14, -2.5, 1.5);
  if (!sea) for (let i = 0; i < 14; i++) { if (i === 7) continue; const a = i / 14 * 6.283, p = cyl(g, 0.02, 0.4, 3.6, WOOD2, Math.sin(a) * 11.5, 1.7, -Math.cos(a) * 11.5, 'y'); p.scale.set(1.8, 1, 1.8); }
  mergeParts(g); const t = new THREE.Group(); t.position.set(0, y0 + 14.4, 0); bx(t, 0.35, 0.3, 3, WOOD, 0, 1.2, 0.6); for (const s of [1, -1]) { const a = bx(t, 1.6, 0.16, 0.18, WOOD2, s * 0.8, 1.25, 1.5); a.rotation.y = s * 0.4; } g.add(t);
  g.userData.turrets = [t]; g.userData.teamMat = tm; return g;
}
function mCottage(team, smith) {
  const g = new THREE.Group(), tm = teamMat(team), w = smith ? 15 : 9, l = smith ? 9 : 7, plaster = mat(0xe6dcc0);
  bx(g, w, 4, l, smith ? STONE : plaster, 0, 2, 0); for (const x of [-w / 2, -w / 6, w / 6, w / 2]) bx(g, 0.35, 4, l + 0.2, WOOD2, x, 2, 0); bx(g, w + 0.2, 0.35, l + 0.2, WOOD2, 0, 3.8, 0);
  const s = new THREE.Shape(); s.moveTo(-l / 2 - 0.8, 0); s.lineTo(0, 4); s.lineTo(l / 2 + 0.8, 0); const r = part(g, new THREE.ExtrudeGeometry(s, { depth: w + 1.4, bevelEnabled: false }), smith ? SLATE : THATCH, -w / 2 - 0.7, 3.9, 0); r.rotation.y = Math.PI / 2;
  bx(g, 1.4, 2.4, 0.2, DARKW, 0, 1.2, l / 2 + 0.1); bx(g, 1.8, 6, 1.8, STONE2, w * 0.33, 5, 0); bx(g, 0.2, 1, 1.6, tm, w / 2 + 0.3, 3, 1);
  if (smith) { bx(g, 1.6, 0.6, 0.8, IRON, -3, 1.4, l / 2 + 2); cyl(g, 0.4, 0.5, 1.1, WOOD2, -3, 0.5, l / 2 + 2, 'y'); g.userData.stack = new THREE.Vector3(w * 0.33, 8.4, 0); }
  mergeParts(g); g.userData.teamMat = tm; return g;
}
function mBallistaTower(team) {
  const g = new THREE.Group(), tm = teamMat(team); for (const x of [-1.6, 1.6]) for (const z of [-1.6, 1.6]) cyl(g, 0.22, 0.28, 5, WOOD2, x, 2.5, z, 'y'); bx(g, 5, 0.4, 5, WOOD, 0, 5, 0); for (const s of [1, -1]) { bx(g, 5, 1, 0.2, tm, 0, 5.7, s * 2.4); bx(g, 0.2, 1, 5, WOOD, s * 2.4, 5.7, 0); } mergeParts(g);
  const t = new THREE.Group(); t.position.set(0, 5.4, 0); cyl(t, 0.25, 0.3, 1.2, WOOD2, 0, 0.6, 0, 'y'); bx(t, 0.4, 0.35, 3.8, WOOD, 0, 1.4, 0.3).rotation.x = -0.4; for (const s of [1, -1]) { const a = bx(t, 2, 0.2, 0.22, WOOD2, s, 1.9, 1.3); a.rotation.y = s * 0.4; } g.add(t); g.userData.turrets = [t]; g.userData.teamMat = tm; return g;
}
function mRoost(team) {              // where the griffins and dragons live: a grassy field with a stone tower
  const g = new THREE.Group(), tm = teamMat(team);
  cyl(g, 9, 11, 14, STONE, 0, 7, 0, 'y'); cyl(g, 12, 9.4, 2, STONE2, 0, 15, 0, 'y'); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, s = cyl(g, 0.1, 0.5, 5, WOOD2, Math.sin(a) * 11, 17, Math.cos(a) * 11, 'y'); s.rotation.set(Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35); }
  bx(g, 7, 9, 1, mat(0x141210), 0, 4.5, 10.4); bx(g, 8.4, 1, 1.4, STONE2, 0, 9.4, 10.4); for (const x of [-7, 7]) bx(g, 2.4, 6, 0.3, tm, x, 8, 8.8); flag(g, tm, 0, 15, 0, 1.8); for (let i = 0; i < 5; i++) part(g, new THREE.SphereGeometry(1.1, 8, 6), mat([0xc8502a, 0x4a78a8, 0xd8c8a0][i % 3]), -3 + i * 1.6, 16.6, (i % 2) * 2 - 1).scale.y = 1.35;
  mergeParts(g); g.userData.teamMat = tm; return g;
}
// ---------------------------------------------------------------- space
const shipHull = team => team === ALLY ? skin('metal', 0xb9c2cc, 0, 0, 12) : skin('splinter', 0x57476a, 0x41344f, 0x6d5a80, 12);
const engineGlow = team => MatCache['eng' + team] || (MatCache['eng' + team] = new THREE.MeshBasicMaterial({ color: team === ALLY ? 0x6fd0ff : 0x9dff5a }));
const winGlow = team => MatCache['win' + team] || (MatCache['win' + team] = new THREE.MeshBasicMaterial({ color: team === ALLY ? 0xfff0b8 : 0xc8ff9a }));
function engines(g, list, team, flames) { for (const [x, y, z, r] of list) { cyl(g, r * 1.05, r * 1.3, r * 1.4, mat(0x2a2d33), x, y, z); cyl(g, r, r, 0.1, engineGlow(team), x, y, z - r * 0.72); const f = new THREE.Mesh(FLAME_GEO, new THREE.MeshBasicMaterial({ color: team === ALLY ? 0x59b8ff : 0x86ff48, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); f.position.set(x, y, z - r * 0.7); f.scale.set(r, r, r * 5); f.userData.fx = 1; g.add(f); flames.push([f, r]); } }
function flicker(flames) { return (u, v, dt, t) => { const k = clamp(Math.abs(u.speed) / (u.def.speed || 1), 0.15, 1.3) * (u.boostT > t ? 1.6 : 1); flames.forEach(([f, r], i) => { f.scale.z = r * (2 + 4 * k) * (0.85 + 0.15 * Math.sin(t * 40 + i * 2)); }); }; }
function mStarfighter(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), H = shipHull(team), dark = mat(0x2a2d33), W = d.wings, fl = [];
  if (team === ALLY) {
    lathe(g, [[0.55, -3.2], [0.8, -1.5], [0.8, 0.8], [0.4, 3], [0.06, 5]], H, 0, 0, 0, 12); part(g, new THREE.SphereGeometry(0.6, 9, 7), CANOPY[0], 0, 0.6, 0.7).scale.set(0.8, 0.75, 1.9);
    if (W === 4) { for (const s of [1, -1]) for (const v of [1, -1]) { const w = planform([[0, 0.4], [s * 5, -1.2], [s * 5, -2.4], [0, -2.6]], 0.16, H); w.position.y = v * 0.2; w.rotation.z = s * v * 0.28; g.add(w); const y = v * 0.2 + v * 5 * Math.sin(0.28), x = s * 5 * Math.cos(0.28); cyl(g, 0.07, 0.1, 4, dark, x, y, 0.2); bx(g, 0.35, 0.35, 1.8, tm, x, y, -1.6); } }
    else if (W === 5) { bx(g, 5.4, 1.1, 5.4, H, 0, 0, -1); for (const s of [1, -1]) { bx(g, 1.3, 1.6, 6.4, H, s * 3.2, 0, -0.8); bx(g, 1.34, 0.4, 3, tm, s * 3.2, 0.75, -0.8); cyl(g, 0.18, 0.2, 3, dark, s * 3.2, -0.3, 3.4); cyl(g, 0.35, 0.35, 2, dark, s * 1.6, -0.7, 2.2); } cyl(g, 0.5, 0.6, 0.6, dark, 0, 0.9, -1.6, 'y'); }
    else { wings(g, 0.5, 0.9, -2.4, W === 3 ? 5.6 : 4.6, -1.6, -2.8, 0.18, H, 0, 0); for (const s of [1, -1]) { bx(g, 0.24, 0.24, 2.6, tm, s * (W === 3 ? 5.6 : 4.6), 0, -1.6); cyl(g, 0.06, 0.09, 3, dark, s * 2.2, -0.05, 1); fin(g, -1.4, -3, 1.8, -2.4, -3.2, H, s * (W === 3 ? 1.4 : 0.5), 0.2, s * 0.35); } if (W === 3) for (const s of [1, -1]) cyl(g, 0.45, 0.5, 4, H, s * 1.7, 0, -1.4); }
    decal(g, team, 1.3, W === 5 ? 1.4 : 2.6, W === 4 ? 2 : W === 5 ? 0.6 : 0.12, -1, 'up'); if (W === 4) g.children[g.children.length - 1].visible = false;
    engines(g, W === 5 ? [[-3.2, 0, -4.3, 0.55], [3.2, 0, -4.3, 0.55], [0, 0, -4, 0.6]] : W === 3 ? [[-1.7, 0, -3.6, 0.42], [1.7, 0, -3.6, 0.42]] : W === 4 ? [[-0.55, 0, -3.4, 0.34], [0.55, 0, -3.4, 0.34]] : [[0, 0, -3.5, 0.5]], team, fl);
  } else {
    part(g, new THREE.SphereGeometry(1.1, 10, 8), H, 0, 0, 0).scale.set(1, 0.7, 1.9); part(g, new THREE.SphereGeometry(0.55, 8, 6), new THREE.MeshLambertMaterial({ color: 0x9dff5a, emissive: 0x2c5a18 }), 0, 0.35, 1.2);
    for (const s of [1, -1]) { surf(g, W === 5 ? [[s * 0.6, 1.8], [s * 4.4, 3.2], [s * 5, -0.6], [s * 3, -3.4], [s * 0.6, -2]] : [[s * 0.6, 1], [s * 3, 0.6], [s * (4 + W * 0.3), 3.6], [s * (4.4 + W * 0.3), -0.6], [s * 2.2, -2.8], [s * 0.6, -1.5]], W === 5 ? 0.9 : 0.24, H, 0, 0, 0); bx(g, 0.3, 0.32, 1.6, tm, s * (W === 5 ? 4.4 : 4.1), 0, 0.6); cyl(g, 0.05, 0.12, 2.2, dark, s * 1.3, -0.1, 2.2); if (W > 3) surf(g, [[s * 0.4, -0.6], [s * 2.8, -2.6], [s * 0.4, -2.2]], 0.2, H, 0, 0.6, 0); }
    engines(g, W === 5 ? [[-1.8, 0, -3, 0.5], [1.8, 0, -3, 0.5]] : [[-0.6, 0, -2.2, 0.36], [0.6, 0, -2.2, 0.36]], team, fl);
  }
  mergeParts(g); g.scale.setScalar(d.big || 1); g.userData.anim = flicker(fl); g.userData.teamMat = tm; return g;
}
function starTurret(g, ts, sup, dark, B, x, y, z) { const t = new THREE.Group(); t.position.set(x, y, z); cyl(t, B * 0.1, B * 0.13, B * 0.07, dark, 0, B * 0.03, 0, 'y'); bx(t, B * 0.2, B * 0.11, B * 0.26, sup, 0, B * 0.12, 0); for (const s of [1, -1]) cyl(t, B * 0.02, B * 0.025, B * 0.42, dark, s * B * 0.05, B * 0.13, B * 0.3); mergeParts(t); g.add(t); ts.push(t); }
function mStarship(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), H = shipHull(team), dark = mat(0x2a2d33), win = winGlow(team), L = d.len, B = d.beam, C = d.cls, fl = [], ts = [], h = B * 0.42, A = team === ALLY;
  if (C === 'hauler') {
    bx(g, B * 0.25, B * 0.25, L * 0.8, dark, 0, 0, 0); bx(g, B * 0.6, B * 0.5, L * 0.16, H, 0, 0, L * 0.4); bx(g, B * 0.5, B * 0.1, 0.4, win, 0, B * 0.12, L * 0.482); bx(g, B * 0.7, B * 0.6, L * 0.14, H, 0, 0, -L * 0.4);
    for (let i = 0; i < 4; i++) for (const s of [1, -1]) bx(g, B * 0.36, B * 0.42, L * 0.13, mat([0xa86a32, 0x4f7a5a, 0x8a8f96, 0xb0503a][(i + (s > 0 ? 1 : 0)) % 4]), s * B * 0.32, 0, L * 0.24 - i * L * 0.15); bx(g, B * 0.62, B * 0.08, L * 0.05, tm, 0, B * 0.28, L * 0.4); engines(g, [[-B * 0.2, 0, -L * 0.48, B * 0.13], [B * 0.2, 0, -L * 0.48, B * 0.13]], team, fl);
  } else {
    if (A) {                              // Terran: a long wedge with stepped decks and a tower
      const pts = C === 'carrier' ? [[B * 0.36, L * 0.5], [B * 0.5, L * 0.1], [B * 0.5, -L * 0.45], [-B * 0.5, -L * 0.45], [-B * 0.5, L * 0.1], [-B * 0.36, L * 0.5]] : [[B * 0.07, L * 0.5], [B * 0.28, L * 0.14], [B * 0.5, -L * 0.25], [B * 0.42, -L * 0.45], [-B * 0.42, -L * 0.45], [-B * 0.5, -L * 0.25], [-B * 0.28, L * 0.14], [-B * 0.07, L * 0.5]];
      surf(g, pts, h, H, 0, 0, 0, 14); surf(g, pts.map(p => [p[0] * 0.72, p[1] * 0.78 - L * 0.04]), h * 0.5, H, 0, h * 0.7, 0, 14); surf(g, pts.map(p => [p[0] * 0.7, p[1] * 0.7]), h * 0.4, dark, 0, -h * 0.65, 0, 14); surf(g, pts.map(p => [p[0] * 1.02, p[1] * 1.004]), h * 0.12, tm, 0, 0, 0, 14);
      const bz = -L * 0.24, bx0 = C === 'carrier' ? B * 0.3 : 0; bx(g, B * 0.2, h * 1.1, L * 0.12, H, bx0, h * 1.3, bz); bx(g, B * 0.36, h * 0.45, L * 0.06, H, bx0, h * 1.95, bz); bx(g, B * 0.37, h * 0.12, L * 0.061, win, bx0, h * 2.0, bz); cyl(g, 0.15, 0.3, h * 1.3, dark, bx0, h * 2.7, bz, 'y');
      if (C === 'carrier') { for (const s of [1, -1]) { bx(g, B * 0.12, h * 0.55, L * 0.3, dark, s * B * 0.46, 0, L * 0.02); bx(g, 0.3, h * 0.35, L * 0.27, win, s * B * 0.525, 0, L * 0.02); } bx(g, B * 0.3, h * 0.1, L * 0.55, dark, -B * 0.12, h * 0.98, 0); for (let i = 0; i < 5; i++) bx(g, B * 0.04, h * 0.11, L * 0.05, win, -B * 0.12, h * 0.985, -L * 0.22 + i * L * 0.11); }
    } else {                              // Zorvan: a dark, hooked shell with glowing green ribs
      part(g, new THREE.SphereGeometry(1, 14, 10), H, 0, 0, 0).scale.set(B * 0.3, h * 0.75, L * 0.46); part(g, new THREE.SphereGeometry(1, 10, 8), dark, 0, h * 0.3, -L * 0.1).scale.set(B * 0.2, h * 0.8, L * 0.2);
      for (const s of [1, -1]) { surf(g, [[s * B * 0.15, L * 0.1], [s * B * 0.42, L * 0.02], [s * B * 0.5, L * 0.44], [s * B * 0.56, -L * 0.1], [s * B * 0.3, -L * 0.42], [s * B * 0.12, -L * 0.3]], h * 0.36, H, 0, 0, 0, 14); bx(g, B * 0.05, h * 0.4, L * 0.24, tm, s * B * 0.5, 0, L * 0.05); for (let i = 0; i < 5; i++) bx(g, 0.35, h * 0.5, L * 0.012, win, s * B * (0.285 - i * 0.012), h * 0.05, L * 0.12 - i * L * 0.07); if (C === 'dread' || C === 'carrier') surf(g, [[s * B * 0.05, 0], [s * B * 0.3, -L * 0.2], [s * B * 0.24, -L * 0.48], [s * B * 0.05, -L * 0.3]], h * 0.3, H, 0, h * 0.7, 0, 14); }
      part(g, new THREE.SphereGeometry(B * 0.07, 8, 6), win, 0, h * 0.75, L * 0.16);
    }
    const R = rng32(L * 7 + team), n = Math.round(L / 3); for (let i = 0; i < n; i++) bx(g, 0.25, 0.4, 0.9, win, (R() < 0.5 ? 1 : -1) * B * (A ? 0.28 : 0.16) * (0.6 + R() * 0.6), h * (A ? 0.93 : 0.6), -L * 0.36 + R() * L * 0.42);
    const tr = d.turrets || [1, 1], Y = A ? h * 0.98 : h * 0.62; for (let i = 0; i < tr[0]; i++) starTurret(g, ts, H, dark, Math.max(B * 0.8, 9), 0, Y - i * 0.01, L * (0.24 - i * 0.12)); for (let i = 0; i < tr[1]; i++) starTurret(g, ts, H, dark, Math.max(B * 0.8, 9), A && C !== 'corvette' ? (i % 2 ? -1 : 1) * B * 0.2 : 0, Y, -L * (0.12 + (A ? 0.02 : 0.08) + Math.floor(i / (A ? 2 : 1)) * 0.1));
    const e = B * (C === 'corvette' ? 0.13 : 0.1); engines(g, C === 'corvette' ? [[-B * 0.2, 0, -L * 0.47, e], [B * 0.2, 0, -L * 0.47, e]] : [[-B * 0.28, 0, -L * 0.47, e], [0, 0, -L * 0.48, e * 1.2], [B * 0.28, 0, -L * 0.47, e]], team, fl);
  }
  mergeParts(g); g.userData.turrets = ts; g.userData.anim = flicker(fl); g.userData.teamMat = tm; return g;
}
function mStation(team, big) {
  const g = new THREE.Group(), tm = teamMat(team), H = shipHull(team), dark = mat(0x2a2d33), win = winGlow(team), k = big ? 2 : 1, ring = new THREE.Group();
  cyl(g, 4 * k, 4 * k, 18 * k, H, 0, 0, 0, 'y'); cyl(g, 1.5 * k, 4 * k, 7 * k, H, 0, 12.5 * k, 0, 'y'); cyl(g, 4 * k, 1.2 * k, 9 * k, H, 0, -13.5 * k, 0, 'y'); for (const y of [-5, 0, 5]) cyl(g, 4.1 * k, 4.1 * k, 0.7 * k, y ? win : tm, 0, y * k, 0, 'y'); cyl(g, 0.2 * k, 0.4 * k, 12 * k, dark, 0, 21 * k, 0, 'y');
  const tor = new THREE.TorusGeometry(13 * k, 1.7 * k, 8, 36); tor.rotateX(Math.PI / 2); part(ring, tor, H, 0, 0, 0); const t2 = new THREE.TorusGeometry(13 * k, 1.74 * k, 4, 36); t2.rotateX(Math.PI / 2); part(ring, t2, tm, 0, 0.1 * k, 0).scale.set(1.01, 0.3, 1.01);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, s = cyl(ring, 0.7 * k, 0.7 * k, 26 * k, H, 0, 0, 0, 'x'); s.rotation.y = a; } for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283; bx(ring, 0.5 * k, 0.6 * k, 0.5 * k, win, Math.sin(a) * 14.7 * k, 0, Math.cos(a) * 14.7 * k); }
  mergeParts(ring); g.add(ring); mergeParts(g); g.userData.anim = (u, v, dt) => { ring.rotation.y += dt * 0.12; }; g.userData.teamMat = tm; return g;
}
// ---------------------------------------------------------------- which model to use
function eraModel(d, team) {
  switch (d.model) {
    case 'higgins': return mHiggins(team);
    case 'bunker': return mBunker(team);
    case 'battery': return mBattery(team);
    case 'griffin': return mGriffin(team, d);
    case 'dragon': return mDragon(team, d);
    case 'horse': return mRiders(team, d);
    case 'wagon': return mWagon(team);
    case 'siege': return mSiege(team, d);
    case 'medship': return mMedShip(team, d);
    case 'starfighter': return mStarfighter(team, d);
    case 'starship': return mStarship(team, d);
    case 'squad': return d.arms ? mFootmen(team, d) : null;
    case 'hq': return SPACE ? mStation(team, true) : TH.medieval ? mCastle(team) : SEA_AT(team) && !TH.story ? mSeaHQ(team) : null;
    case 'seafort': return SPACE ? mStation(team) : TH.medieval ? mWatchtower(team, true) : null;
  }
  if (TH.medieval) switch (d.model) {
    case 'outpost': return mWatchtower(team);
    case 'house': return mCottage(team);
    case 'factory': return mCottage(team, true);
    case 'aagun': return mBallistaTower(team);
    case 'airport': return mRoost(team);
  }
  return null;
}
