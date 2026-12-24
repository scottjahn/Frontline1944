'use strict';
// ---- the Hangar Workshop: jets built freely from parts, Kerbal-style. Each saved design becomes a vehicle of its own
// (DEFS 'cj…', with a Chinese copy 'cj…x' for whoever flies the other side's kit). Designs are kept in localStorage,
// apart from the save. They only exist in eras that fly jets, and only in single player: the server knows nothing of them.
//
// A design is a tree of parts rooted at a cockpit. Stack parts (fuselage sections, noses, engines) join end to end at
// nodes; surface parts (wings, fins, pods, intakes, guns, weapons, armour) stick to any surface, and can be fitted in
// mirror (2×) or radial (4×) symmetry. Every part keeps its own place and turn (a 4×4 matrix in model space: +x is the
// left wing, +y up, +z the nose), so parts can be slid, swept, tilted and resized after they're fitted.
// How the jet flies comes from what it's made of (jetFly): weight, thrust, wing area, where the centres of mass, lift
// and thrust sit, and how lopsided it is. Sanity checks stop it saving if it can't fly or is built wrong, and the
// numbers level off so no build breaks the game.
const JET_KEY = 'frontline1944.jets.v1', JET_MAX = 8, JET_PARTS_MAX = 40;
const JETS_OK = !!DEFS.spitfire && DEFS.spitfire.model === 'jet';
// wing planforms: [span out from the root, chord position (+ forward)] round the outline, root first
const WING_SHAPES = {
  swept: [[0, 2.3], [4.4, -1.6], [4.4, -2.8], [0, -2.3]],
  delta: [[0, 3.7], [4.6, -2.8], [4.6, -3.9], [0, -3.7]],
  straight: [[0, 1.4], [4.8, 1.1], [4.8, -0.6], [0, -1.4]],
  forward: [[0, 1.9], [4.2, 3.0], [4.2, 1.8], [0, -1.9]],
  small: [[0, 1.0], [2.2, -0.2], [2.2, -0.8], [0, -1.0]],
  fin: [[0, 1.6], [3.0, -0.9], [3.0, -1.9], [0, -1.9]],
  strake: [[0, 2.4], [0.9, -0.4], [0.9, -0.9], [0, -1.2]]
};
function shapeInfo(pts) {
  let a = 0, cu = 0, cv = 0, u0 = 9, u1 = -9, v0 = 9, v1 = -9;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length], c = p[0] * q[1] - q[0] * p[1];
    a += c; cu += (p[0] + q[0]) * c; cv += (p[1] + q[1]) * c;
    u0 = Math.min(u0, p[0]); u1 = Math.max(u1, p[0]); v0 = Math.min(v0, p[1]); v1 = Math.max(v1, p[1]);
  });
  a /= 2;
  return { area: Math.abs(a), cu: cu / (6 * a), cv: cv / (6 * a), box: [0, (u0 + u1) / 2, (v0 + v1) / 2, 0.12, (u1 - u0) / 2, (v1 - v0) / 2] };
}
// what Space fires
const JET_ARMS = {
  aam: { kind: 'aam', dmg: 90, splash: 12, cd: 5, vel: 270, range: 1500, turn: 2.6, label: 'Dogfight missiles' },
  amraam: { kind: 'aam', dmg: 125, splash: 12, cd: 4.5, vel: 285, range: 1900, turn: 2.3, label: 'Long-range missiles' },
  phoenix: { kind: 'aam', dmg: 160, splash: 14, cd: 7, vel: 300, range: 2300, turn: 1.9, label: 'Heavy missiles' },
  rockets: { kind: 'shell', dmg: 90, splash: 12, cd: 1.6, vel: 300, range: 620, label: 'Rockets' },
  bombs: { kind: 'bomb', dmg: 200, splash: 30, count: 4, cd: 8, label: 'Bombs' },
  gbombs: { kind: 'bomb', dmg: 400, splash: 40, count: 2, cd: 9, label: 'Laser-guided bombs' }
};
// every part. stack: joins end to end (len, radius r0 at its base and r1 at its far end; end: 'base' has no far node).
// Surface parts: local +y points out of the surface they're stuck to and +z forward; box is [cx, cy, cz, hx, hy, hz].
// mass, thrust, drag, hp; pts add up to the tier; size: how far it can be resized; root: the cockpit everything hangs from.
const JET_KIT = [
  { id: 'cockpit', cat: 'Cockpits', name: 'Bubble cockpit', stack: 1, root: 1, len: 4.2, r0: 0.95, r1: 0.75, seats: 1, mass: 3.5, drag: 1, hp: 20, pts: 0 },
  { id: 'cockpit2', cat: 'Cockpits', name: 'Two-seat cockpit', stack: 1, root: 1, len: 5.2, r0: 0.95, r1: 0.75, seats: 2, mass: 4.5, drag: 1.2, hp: 30, pts: 0, note: 'A weapons officer in the back.' },
  { id: 'nose', cat: 'Fuselage', name: 'Radar nose', stack: 1, end: 'base', len: 3.2, r0: 0.75, r1: 0, mass: 1, drag: -1, pts: 0, note: 'A pointed end cuts drag.' },
  { id: 'needle', cat: 'Fuselage', name: 'Needle nose', stack: 1, end: 'base', len: 4.6, r0: 0.75, r1: 0, mass: 1.2, drag: -1.6, pts: 1, note: 'Long and sharp: the least drag.' },
  { id: 'tube_s', cat: 'Fuselage', name: 'Short fuselage', stack: 1, len: 2, r0: 0.95, r1: 0.95, mass: 2.5, drag: 0.5, hp: 15, pts: 0 },
  { id: 'tube_m', cat: 'Fuselage', name: 'Fuselage', stack: 1, len: 3.5, r0: 0.95, r1: 0.95, mass: 4, drag: 0.8, hp: 25, pts: 0 },
  { id: 'tube_l', cat: 'Fuselage', name: 'Long fuselage', stack: 1, len: 5, r0: 0.95, r1: 0.95, mass: 5.5, drag: 1.1, hp: 35, pts: 0 },
  { id: 'bay', cat: 'Fuselage', name: 'Weapons bay', stack: 1, len: 3.5, r0: 0.95, r1: 0.95, mass: 4.5, drag: 0.8, hp: 25, pts: 1, bay: 1, note: 'Carries a weapon inside: it counts as two stations and keeps a stealth jet hidden.' },
  { id: 'eng', cat: 'Engines', name: 'Turbofan', stack: 1, end: 'base', len: 2.6, r0: 0.95, r1: 0.72, engines: 1, thrust: 40, mass: 5, drag: 0.4, pts: 0 },
  { id: 'eng_ab', cat: 'Engines', name: 'Afterburner', stack: 1, end: 'base', len: 3.0, r0: 0.95, r1: 0.72, engines: 1, thrust: 54, mass: 5.5, drag: 0.4, pts: 2, burn: 1 },
  { id: 'eng_sc', cat: 'Engines', name: 'Supercruise engine', stack: 1, end: 'base', len: 3.0, r0: 0.95, r1: 0.72, engines: 1, thrust: 62, mass: 6, drag: 0.4, pts: 4, burn: 0.8, note: 'The most thrust of any single engine.' },
  { id: 'eng2', cat: 'Engines', name: 'Twin turbofans', stack: 1, end: 'base', len: 2.8, r0: 0.95, r1: 0.95, twin: 1, engines: 2, thrust: 72, mass: 9, drag: 0.8, hp: 40, pts: 2, note: 'Two engines side by side: one can take a hit.' },
  { id: 'eng2_ab', cat: 'Engines', name: 'Twin afterburners', stack: 1, end: 'base', len: 3.2, r0: 0.95, r1: 0.95, twin: 1, engines: 2, thrust: 98, mass: 10, drag: 0.8, hp: 40, pts: 4, burn: 1 },
  { id: 'pod', cat: 'Engines', name: 'Engine pod', box: [0, 0.75, -0.3, 0.62, 0.75, 2.2], engines: 1, thrust: 30, mass: 3.5, drag: 0.9, pts: 1, size: [0.7, 1.3], note: 'Hang it under a wing or on the body.' },
  { id: 'pod_ab', cat: 'Engines', name: 'Afterburner pod', box: [0, 0.75, -0.3, 0.62, 0.75, 2.2], engines: 1, thrust: 42, mass: 4, drag: 0.9, pts: 2, size: [0.7, 1.3], burn: 1 },
  { id: 'intake', cat: 'Engines', name: 'Air intake', box: [0, 0.38, 0, 0.5, 0.4, 1.7], intake: 1, mass: 0.8, drag: 0.4, pts: 0, size: [0.7, 1.3], note: 'Every two engines need one.' },
  { id: 'w_swept', cat: 'Wings', name: 'Swept wing', wing: 'swept', mass: 0.42, pts: 0, size: [0.6, 1.6], note: 'A sound all-rounder.' },
  { id: 'w_delta', cat: 'Wings', name: 'Delta wing', wing: 'delta', mass: 0.42, pts: 1, size: [0.6, 1.6], note: 'Big and strong: lots of lift, more drag.' },
  { id: 'w_straight', cat: 'Wings', name: 'Straight wing', wing: 'straight', mass: 0.4, pts: 0, size: [0.6, 1.6], note: 'Lifts well, but drags at speed.' },
  { id: 'w_fwd', cat: 'Wings', name: 'Forward-swept wing', wing: 'forward', mass: 0.4, pts: 1, size: [0.6, 1.6], note: 'Very agile.' },
  { id: 'w_small', cat: 'Wings', name: 'Tailplane / canard', wing: 'small', mass: 0.4, pts: 0, size: [0.6, 1.6], note: 'Small wings at the tail or nose to steer the pitch.' },
  { id: 'strake', cat: 'Wings', name: 'Strake', wing: 'strake', mass: 0.35, pts: 0, size: [0.6, 1.6], note: 'A thin wing root extension.' },
  { id: 'fin', cat: 'Wings', name: 'Fin', wing: 'fin', mass: 0.45, pts: 0, size: [0.6, 1.6], note: 'Stick it on top (or at an angle) to keep the jet pointing straight.' },
  { id: 'm61', cat: 'Guns', name: '20mm Vulcan', box: [0, 0.2, 0, 0.22, 0.22, 1.0], gunAt: 1, mass: 1, drag: 0.2, pts: 0, gun: { kind: 'bullet', dmg: 9, rate: 0.075, range: 560, vel: 700, spread: 0.01 } },
  { id: 'gau12', cat: 'Guns', name: '25mm Gatling', box: [0, 0.24, 0, 0.26, 0.26, 1.1], gunAt: 1, mass: 1.3, drag: 0.25, pts: 1, gun: { kind: 'bullet', dmg: 12, rate: 0.055, range: 600, vel: 740, spread: 0.011 } },
  { id: 'gsh30', cat: 'Guns', name: '30mm cannon', box: [0, 0.26, 0.2, 0.28, 0.28, 1.3], gunAt: 1, mass: 1.6, drag: 0.3, pts: 2, gun: { kind: 'bullet', dmg: 17, rate: 0.08, range: 640, vel: 780, spread: 0.008, ap: 1 }, note: 'Punches through armour.' },
  { id: 'armour', cat: 'Armour', name: 'Armour plate', box: [0, 0.06, 0, 0.8, 0.07, 1.3], mass: 1.6, drag: 0.15, hp: 45, pts: 1, size: [0.6, 1.5], note: 'Bolt it on: more HP, more weight.' },
  { id: 'aam', cat: 'Weapons', name: 'Dogfight missile', arms: 'aam', len: 2.8, rad: 0.12, mass: 0.35, drag: 0.2, pts: 1 },
  { id: 'amraam', cat: 'Weapons', name: 'Long-range missile', arms: 'amraam', len: 3.3, rad: 0.14, mass: 0.5, drag: 0.25, pts: 2 },
  { id: 'phoenix', cat: 'Weapons', name: 'Heavy missile', arms: 'phoenix', len: 3.7, rad: 0.2, mass: 1, drag: 0.35, pts: 3 },
  { id: 'rockets', cat: 'Weapons', name: 'Rocket pod', arms: 'rockets', len: 2.1, rad: 0.32, mass: 0.8, drag: 0.4, pts: 1 },
  { id: 'bombs', cat: 'Weapons', name: 'Bomb', arms: 'bombs', len: 2.5, rad: 0.27, mass: 1.2, drag: 0.4, pts: 2 },
  { id: 'gbombs', cat: 'Weapons', name: 'Laser-guided bomb', arms: 'gbombs', len: 3.3, rad: 0.36, mass: 1.6, drag: 0.45, pts: 3 }
];
const JET_KITBY = {}, JET_CATS = [];
for (const p of JET_KIT) {
  JET_KITBY[p.id] = p; if (!JET_CATS.includes(p.cat)) JET_CATS.push(p.cat);
  if (p.stack) p.box = [0, p.len / 2, 0, p.twin ? 1.25 : Math.max(p.r0, p.r1), p.len / 2, Math.max(p.r0, p.r1) * (p.twin ? 0.8 : 1)];
  if (p.wing) { const w = shapeInfo(WING_SHAPES[p.wing]); p.area = w.area; p.cu = w.cu; p.cv = w.cv; p.box = w.box; p.drag = w.area * 0.045; p.hp = Math.round(w.area); p.mass *= w.area; }
  if (p.arms) p.box = [0, 0.32 + p.rad, 0, p.rad + 0.12, 0.32 + p.rad, p.len / 2];
}
// paint (look only)
const JET_PAINTS = [
  { id: 'grey', name: 'Air-superiority grey', sw: '#8e979f' }, { id: 'dark', name: 'Dark grey', sw: '#5d646b' }, { id: 'navy', name: 'Navy blue', sw: '#5b6e82' },
  { id: 'black', name: 'Black', sw: '#2a2d31' }, { id: 'desert', name: 'Desert', sw: '#c4ab7c' }, { id: 'jungle', name: 'Jungle', sw: '#4f5c3c' },
  { id: 'arctic', name: 'Arctic', sw: '#e4e8ec' }, { id: 'tiger', name: 'Tiger', sw: '#d8892a' }, { id: 'aggressor', name: 'Aggressor', sw: '#86a4c2' },
  { id: 'red', name: 'Red Arrow', sw: '#b03a2e' }];
const JET_ACCENTS = [
  { id: 'yellow', name: 'Yellow', hex: 0xf2c14e }, { id: 'red', name: 'Red', hex: 0xd83a2e }, { id: 'blue', name: 'Blue', hex: 0x2f6fd8 },
  { id: 'white', name: 'White', hex: 0xf0f0f0 }, { id: 'black', name: 'Black', hex: 0x1e1e1e }, { id: 'orange', name: 'Orange', hex: 0xff8a1e },
  { id: 'teal', name: 'Teal', hex: 0x1fb0a0 }, { id: 'purple', name: 'Purple', hex: 0x8a4fd0 }, { id: 'none', name: 'None', hex: null }];
const JET_BAYLOAD = ['aam', 'amraam', 'bombs', 'gbombs'];

// ---- placing parts
const JV = () => new THREE.Vector3(), JM = a => new THREE.Matrix4().fromArray(a);
const JET_S = new THREE.Matrix4().makeScale(-1, 1, 1);
const jround = m => m.toArray().map(v => Math.round(v * 1e4) / 1e4);
// the drawn matrix of a part: where it sits, times its size
function jetPM(p) { const s = p.s || 1; return JM(p.m).multiply(new THREE.Matrix4().makeScale(s, s, s)); }
// a part's frame at a point on a surface: +y along the surface normal n, +z as close to forward (or, on a surface facing
// forward or back, to up) as it can be
function jetFrame(pos, n) {
  const Y = n.clone().normalize(), ref = Math.abs(Y.z) > 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
  const Z = ref.clone().addScaledVector(Y, -ref.dot(Y)).normalize(), X = new THREE.Vector3().crossVectors(Y, Z);
  return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(pos);
}
let jetSeq = 0;
function jetKey(j) { let k; do k = (Date.now() % 1e6 + jetSeq++).toString(36).slice(-4) + jetSeq.toString(36); while (j.parts.some(p => p.k === k)); return k; }
function jetPart(j, k) { return j.parts.find(p => p.k === k); }
function jetKids(j, p) { return j.parts.filter(q => q.p === p.k); }
function jetTree(j, p, out) { out = out || []; out.push(p); for (const c of jetKids(j, p)) jetTree(j, c, out); return out; }
function jetGroup(j, p) { return p.g ? j.parts.filter(q => q.g === p.g) : [p]; }
// the free stack nodes: the ends of fuselage parts nothing is joined to yet
function jetNodes(j) {
  const out = [];
  for (const p of j.parts) {
    const T = JET_KITBY[p.t]; if (!T.stack) continue;
    const M = jetPM(p), ends = [];
    if (T.end !== 'base') ends.push(['top', new THREE.Vector3(0, T.len, 0), new THREE.Vector3(0, 1, 0)]);
    if (T.root) ends.push(['base', new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -1, 0)]);
    for (const [node, at, dir] of ends) {
      if (j.parts.some(q => q.p === p.k && q.n === node)) continue;
      out.push({ p, node, pos: at.applyMatrix4(M), dir: dir.transformDirection(M) });
    }
  }
  return out;
}
// the oriented box round a part (shrink < 1 makes it a little smaller, for the overlap test)
function jetBox(p, shrink) {
  const T = JET_KITBY[p.t], M = jetPM(p), b = T.box, k = shrink || 1;
  const c = new THREE.Vector3(b[0], b[1], b[2]).applyMatrix4(M), ax = [], h = [];
  for (let i = 0; i < 3; i++) {
    const v = new THREE.Vector3().setFromMatrixColumn(M, i), l = v.length();
    ax.push(v.divideScalar(l)); h.push(b[3 + i] * l * k);
  }
  return { c, ax, h };
}
function jetBoxHas(B, pt, pad) { const d = pt.clone().sub(B.c); return B.ax.every((a, i) => Math.abs(d.dot(a)) <= B.h[i] + pad); }
// do two oriented boxes overlap? (separating axis test)
function jetBoxesHit(A, B) {
  const axes = A.ax.concat(B.ax); for (const a of A.ax) for (const b of B.ax) { const c = new THREE.Vector3().crossVectors(a, b); if (c.lengthSq() > 1e-6) axes.push(c.normalize()); }
  const d = B.c.clone().sub(A.c);
  for (const L of axes) {
    const ra = A.h.reduce((s, h, i) => s + h * Math.abs(A.ax[i].dot(L)), 0), rb = B.h.reduce((s, h, i) => s + h * Math.abs(B.ax[i].dot(L)), 0);
    if (Math.abs(d.dot(L)) > ra + rb) return false;
  }
  return true;
}
// points spread over a wing's planform (for the overlap test: a box round a swept wing is mostly air)
function jetWingPts(p) {
  const S = WING_SHAPES[JET_KITBY[p.t].wing], M = jetPM(p), out = [], u1 = S[1][0];
  for (const f of [0.08, 0.3, 0.55, 0.8, 0.97]) {
    const le = S[0][1] + (S[1][1] - S[0][1]) * f, te = S[3][1] + (S[2][1] - S[3][1]) * f;
    for (const g of [0.15, 0.5, 0.85]) out.push(new THREE.Vector3(0, u1 * f, te + (le - te) * g).applyMatrix4(M));
  }
  return out;
}
// is a point inside a wing (its outline, and within its thickness)?
function jetInWing(p, pt) {
  const S = WING_SHAPES[JET_KITBY[p.t].wing], l = pt.clone().applyMatrix4(jetPM(p).invert());
  if (Math.abs(l.x) > 0.1) return false;
  let inside = false;
  for (let i = 0, k = S.length - 1; i < S.length; k = i++) {
    const a = S[i], b = S[k];
    if ((a[1] > l.z) !== (b[1] > l.z) && l.y < (b[0] - a[0]) * (l.z - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
// do two parts overlap?
function jetClash(A, B) {
  const wa = JET_KITBY[A.t].wing, wb = JET_KITBY[B.t].wing;
  if (!wa && !wb) return jetBoxesHit(jetBox(A, 0.8), jetBox(B, 0.8));
  if (!jetBoxesHit(jetBox(A, 0.95), jetBox(B, 0.95))) return false;
  if (wa && wb) return jetWingPts(A).some(v => jetInWing(B, v)) || jetWingPts(B).some(v => jetInWing(A, v));
  const W = wa ? A : B, O = jetBox(wa ? B : A, 0.8);
  return jetWingPts(W).some(v => jetBoxHas(O, v, 0));
}
// the part whose surface a point is on (the smallest box holding it)
function jetPartAt(j, pt, skip) {
  let best = null, bv = 1e9;
  for (const p of j.parts) {
    if (skip && skip.includes(p)) continue;
    const B = jetBox(p); if (!jetBoxHas(B, pt, 0.2)) continue;
    const v = B.h[0] * B.h[1] * B.h[2]; if (v < bv) { bv = v; best = p; }
  }
  return best;
}
// the mirror image (k = 1) or quarter turns about the jet's axis (k = 1..3) of a part's matrix
function jetSymM(M, mode, k) {
  if (!k) return M.clone();
  if (mode === 'm') return JET_S.clone().multiply(M).multiply(JET_S);
  return new THREE.Matrix4().makeRotationZ(k * Math.PI / 2).multiply(M);
}
// where a new part of type t would go: on a free node (at.node), or stuck to a surface (at.pos, at.n, at.parent), with
// copies for symmetry sym (1, 2 or 4). Returns the parts, not yet added.
function jetPlace(j, t, at, sym) {
  const T = JET_KITBY[t];
  if (T.stack) {
    if (!at.node || T.root) return [];
    const M = jetFrame(at.node.pos, at.node.dir);
    return [{ k: jetKey(j), t, p: at.node.p.k, n: at.node.node, m: jround(M), s: 1 }];
  }
  if (!at.parent) return [];
  const M0 = jetFrame(at.pos, at.n), mode = sym === 4 ? 'r' : 'm', out = [], seen = [];
  const n = sym === 4 ? 4 : sym === 2 ? 2 : 1, g = n > 1 ? jetKey(j) + 'g' : 0;
  for (let k = 0; k < n; k++) {
    const M = jetSymM(M0, mode, k), pos = new THREE.Vector3().setFromMatrixPosition(M);
    if (seen.some(q => q.distanceTo(pos) < 0.3)) continue;
    const up = new THREE.Vector3().setFromMatrixColumn(M, 1);
    // a copy sticks to the matching copy of what the first one is stuck to (or the same part, if that's on the centre line)
    const P = at.parent, want = !P.g ? null : P.gm === mode ? (mode === 'm' ? (k ? 1 - P.gi : P.gi) : (P.gi + k) % 4) : -1;
    const parent = !k || !P.g ? P : want >= 0 ? jetGroup(j, P).find(q => q.gi === want) : jetPartAt(j, pos.clone().addScaledVector(up, -0.05));
    if (!parent) continue;
    seen.push(pos);
    out.push({ k: jetKey(j) + k, t, p: parent.k, m: jround(M), s: 1, g, gm: mode, gi: k });
  }
  if (out.length === 1) { delete out[0].g; delete out[0].gm; delete out[0].gi; }
  return out;
}
// move a part to matrix M, carrying everything stuck to it; its symmetry partners follow as mirror or radial images
function jetMove(j, p, M) {
  const set = (q, N) => {
    const d = N.clone().multiply(JM(q.m).invert());
    for (const c of jetTree(j, q).slice(1)) c.m = jround(d.clone().multiply(JM(c.m)));
    q.m = jround(N);
  };
  set(p, M);
  if (p.g) for (const q of jetGroup(j, p)) if (q !== p) {
    // undo p's own symmetry step, then take q's
    const base = p.gm === 'm' ? (p.gi ? JET_S.clone().multiply(M).multiply(JET_S) : M.clone()) : new THREE.Matrix4().makeRotationZ(-p.gi * Math.PI / 2).multiply(M);
    set(q, jetSymM(base, p.gm, q.gi));
  }
}
function jetResize(j, p, s) { for (const q of jetGroup(j, p)) q.s = Math.round(s * 100) / 100; }
// take a part off, with its symmetry partners and everything stuck to them
function jetRemove(j, p) {
  const gone = new Set(); for (const q of jetGroup(j, p)) for (const c of jetTree(j, q)) gone.add(c);
  j.parts = j.parts.filter(q => !gone.has(q));
}

// ---- how a design flies
function jetFly(j) {
  const P = j.parts, out = { checks: [], warns: [] };
  let m = 0, T = 0, drag = 4 + P.length * 0.12, hp = 0, engines = 0, intakes = 0, liftA = 0, sideA = 0, burn = 0;
  const com = JV(), col = JV(), cot = JV(), guns = [], arms = {}, lo = new THREE.Vector3(9, 9, 9), hi = new THREE.Vector3(-9, -9, -9);
  let rollM = 0, yawT = 0, ext = false, front = 0, back = 0, wingL = null, wingR = null, finBig = null;
  for (const p of P) {
    const D = JET_KITBY[p.t], M = jetPM(p), s = p.s || 1, s2 = D.stack ? 1 : s * s;
    const B = jetBox(p), mass = D.mass * s2;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const v = B.c.clone().addScaledVector(B.ax[0], sx * B.h[0]).addScaledVector(B.ax[1], sy * B.h[1]).addScaledVector(B.ax[2], sz * B.h[2]);
      lo.min(v); hi.max(v);
    }
    m += mass; com.addScaledVector(B.c, mass);
    drag += (D.drag || 0) * s2; hp += (D.hp || 0) * s2;
    if (D.thrust) { const t = D.thrust * s2; T += t; cot.addScaledVector(B.c, t); yawT += t * B.c.x; engines += D.engines; if (D.burn) burn = Math.max(burn, D.burn); }
    if (D.intake) intakes++;
    if (D.gun) guns.push(D);
    if (D.arms) { arms[D.arms] = (arms[D.arms] || 0) + 1; ext = true; }
    if (D.bay) { const l = JET_BAYLOAD.includes(p.load) ? p.load : 'amraam'; arms[l] = (arms[l] || 0) + 2; }
    if (D.thrust && !D.stack) ext = true;
    if (D.wing) {
      const n = new THREE.Vector3().setFromMatrixColumn(M, 0).normalize(), a = D.area * s2;
      const c = new THREE.Vector3(0, D.cu, D.cv).applyMatrix4(M), la = a * Math.abs(n.y), sa = a * Math.abs(n.x);
      liftA += la; sideA += sa; col.addScaledVector(c, la); rollM += la * c.x;
      if (la > 1 && c.x > 0.5 && (!wingL || la > wingL.a)) wingL = { p, a: la };
      if (la > 1 && c.x < -0.5 && (!wingR || la > wingR.a)) wingR = { p, a: la };
      if (sa > 0.5 && (!finBig || sa > finBig.a)) finBig = { p, a: sa };
      p._c = c; p._la = la;
    }
  }
  com.divideScalar(m || 1); if (liftA) col.divideScalar(liftA); if (T) cot.divideScalar(T);
  for (const p of P) if (p._la > 0.4) { if (p._c.z > com.z + 2) front++; if (p._c.z < com.z - 2) back++; }
  // the numbers
  const tw = T / m, wl = liftA / m, margin = com.z - col.z;
  const td = T / drag;
  let speed = 90 + 130 * (1 - Math.exp(-td / 5.5));
  let turn = 0.55 + 1.55 * (1 - Math.exp(-wl * 1.25)) + (front || back ? 0.12 : -0.15) + (front && back ? 0.06 : 0);
  if (sideA < liftA * 0.12) turn -= 0.1;
  const off = margin < 0.2 ? 0.2 - margin : margin > 2.6 ? margin - 2.6 : 0;
  turn -= Math.min(0.5, off * 0.35);
  if (tw < 0.9) speed -= (0.9 - tw) * 60;
  speed = Math.round(Math.min(220, Math.max(80, speed)));
  turn = Math.round(Math.min(2.1, Math.max(0.6, turn)) * 100) / 100;
  const maxHp = Math.round(Math.min(500, 60 + hp + m * 0.8));
  // lopsided: more lift one side rolls it away, more thrust one side yaws it away, more weight one side drags it down
  const pull = Math.max(-0.4, Math.min(0.4, -0.3 * rollM / Math.max(1, liftA) - 0.08 * yawT / Math.max(1, T) + 0.4 * com.x));
  // the gun: the strongest fitted fires; more guns fire faster
  const best = guns.slice().sort((a, b) => b.gun.dmg - a.gun.dmg)[0];
  const gun = best ? Object.assign({}, best.gun, { rate: Math.round(best.gun.rate / Math.min(2, 1 + 0.4 * (guns.length - 1)) * 1000) / 1000 }) : null;
  // the weapon on the most stations fires; more stations fire it faster (or drop more bombs)
  const kinds = Object.keys(arms).sort((a, b) => arms[b] - arms[a] || JET_KITBY[b].pts - JET_KITBY[a].pts);
  let alt;
  if (kinds.length) {
    const k = Math.min(6, arms[kinds[0]]), base = JET_ARMS[kinds[0]]; alt = Object.assign({}, base);
    if (base.kind === 'bomb') alt.count = Math.min(8, Math.max(1, Math.round(base.count * k / 2)));
    else alt.cd = Math.round(base.cd * 2.5 / (k + 0.5) * 10) / 10;
  }
  const stations = Object.values(arms).reduce((a, b) => a + b, 0), topArm = kinds.reduce((a, k) => Math.max(a, JET_KITBY[k].pts), 0);
  let pts = Math.floor(topArm + 0.5 * Math.max(0, stations - 2)) + (j.stealth ? 3 : 0);
  for (const p of P) if (!JET_KITBY[p.t].arms) pts += JET_KITBY[p.t].pts || 0;
  const tier = pts <= 3 ? 1 : pts <= 6 ? 2 : pts <= 9 ? 3 : pts <= 12 ? 4 : 5;
  // sanity checks: anything failed here keeps the jet in the hangar
  const C = (ok, text, fix) => out.checks.push({ ok, text, fix });
  const root = P.find(p => JET_KITBY[p.t].root);
  C(!!root, 'Has a cockpit', 'Every jet starts from a cockpit.');
  const loose = P.filter(p => p !== root && (!jetPart(j, p.p) || !jetBoxesHit(jetBox(p, 1.08), jetBox(jetPart(j, p.p), 1.08))));
  C(!loose.length, 'Everything is attached', loose.length ? `${JET_KITBY[loose[0].t].name} isn't touching what it's stuck to.` : '');
  const clash = [];
  for (let a = 0; a < P.length && clash.length < 1; a++) for (let b = a + 1; b < P.length; b++) {
    const A = P[a], B = P[b]; if (A.p === B.k || B.p === A.k) continue;
    if (jetClash(A, B)) { clash.push([A, B]); break; }
  }
  C(!clash.length, 'No parts inside each other', clash.length ? `${JET_KITBY[clash[0][0].t].name} and ${JET_KITBY[clash[0][1].t].name} overlap.` : '');
  C(P.length <= JET_PARTS_MAX, `At most ${JET_PARTS_MAX} parts`, `It has ${P.length}.`);
  C(engines > 0, 'Has an engine', 'Fit an engine on the back, or engine pods.');
  C(intakes * 2 >= engines, 'Enough air intakes', `${engines} engine${engines === 1 ? '' : 's'} need ${Math.ceil(engines / 2)} intake${engines > 2 ? 's' : ''}.`);
  C(!!gun, 'Has a gun', 'Stick a gun on the body.');
  C(!engines || tw >= 0.5, 'Enough thrust to take off', `Thrust is ${Math.round(tw * 100)}% of what it needs.`);
  C(wl >= 0.25, 'Wings big enough to lift it', liftA ? 'Add wing, or make them bigger.' : 'It has no wings.');
  C(sideA >= Math.max(1, liftA * 0.06), 'A fin to keep it straight', 'Without a fin it would spin. Put one on top.');
  C(!liftA || (margin > -0.8 && margin < 4.5), 'Weight and lift line up', margin <= -0.8 ? 'Too much weight at the back: it would flip over. Move the wings back.' : 'Too much weight up front: it couldn\'t lift its nose. Move the wings forward.');
  C(Math.abs(pull) < 0.3, 'Not too lopsided', 'One side is much heavier or stronger than the other.');
  // warnings: it flies, but not well
  const side = pull > 0 ? 'left' : 'right';
  if (Math.abs(pull) >= 0.03 && Math.abs(pull) < 0.3) out.warns.push(`Lopsided: it pulls to the ${side} and you'll have to hold it straight.`);
  if (liftA && margin < 0.2 && margin > -0.8) out.warns.push('Tail-heavy: twitchy and harder to turn. Move the wings back a little.');
  if (liftA && margin > 2.6 && margin < 4.5) out.warns.push('Nose-heavy: sluggish. Move the wings forward a little.');
  if (!(front || back)) out.warns.push('No tailplanes or foreplanes: slow to pitch.');
  if (kinds.length > 1) out.warns.push(`Only the weapon on the most stations fires: the ${kinds.slice(1).map(k => JET_KITBY[k].name.toLowerCase() + 's').join(', ')} come along for the ride.`);
  if (j.stealth && ext) out.warns.push('Weapons or pods hanging outside give the stealth coating away.');
  const ok = out.checks.every(c => c.ok);
  return Object.assign(out, { ok, m, T, tw, wl, liftA, sideA, margin, com, col, cot, speed, turn, hp: maxHp, pull: Math.abs(pull) < 0.03 ? 0 : Math.round(pull * 1000) / 1000,
    gun: gun || JET_KITBY.m61.gun, gunName: best ? best.name : 'none', guns: guns.length, alt, stations, kinds, pts, tier, engines, intakes,
    lowObs: !!j.stealth && !ext, bomber: !!(alt && alt.kind === 'bomb'), lo, hi, burn: burn || 0.55, wingL, wingR, finBig,
    seats: root ? JET_KITBY[root.t].seats : 1, cost: 300 + pts * 110 });
}
// what a design flies like (kept for each design until it changes)
const JetFlyCache = new WeakMap();
function jetStats(j) { const key = JSON.stringify([j.parts, j.stealth]); const c = JetFlyCache.get(j); if (c && c.key === key) return c.s; const s = jetFly(j); JetFlyCache.set(j, { key, s }); return s; }

// ---- designs
function jetBlank() {
  const j = { id: 'cj' + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 4), name: 'My Jet', code: 'MJ 01', v: 3, paint: 'grey', accent: 'yellow', stealth: false, parts: [] };
  j.parts.push({ k: 'root', t: 'cockpit', p: null, m: jround(jetFrame(JV(), new THREE.Vector3(0, 0, 1))), s: 1 });
  return j;
}
// a few helpers for building a jet in code (the starter jet and converted old designs)
function jetStack(j, t, under, node) {
  const nd = jetNodes(j).find(n => n.p === under && n.node === (node || 'top')); if (!nd) return null;
  const p = jetPlace(j, t, { node: nd })[0]; j.parts.push(p); return p;
}
// stick a part to parent at a point given on the parent's outside: x, y, z in model space and the surface normal there
function jetStick(j, t, parent, pos, n, sym, s) {
  const ps = jetPlace(j, t, { parent, pos: new THREE.Vector3(...pos), n: new THREE.Vector3(...n).normalize() }, sym || 1);
  for (const p of ps) { p.s = s || 1; j.parts.push(p); }
  return ps[0];
}
// the jet a new design starts from: an F-16-like fighter
function jetStarter(o) {
  o = o || {};
  const j = jetBlank(), root = j.parts[0];
  if (o.seats === 2) root.t = 'cockpit2';
  const R = JET_KITBY[root.t].len;
  jetStack(j, o.nose || 'nose', root, 'top');
  const t1 = jetStack(j, o.mid || 'tube_m', root, 'base'), t2 = jetStack(j, 'tube_l', t1);
  jetStack(j, o.engine || 'eng', t2);
  const wz = -4.2 + (o.wingZ || 0), wing = o.wing || 'w_swept', ws = o.wingSpan || 1;
  const wp = wz > -3.5 ? t1 : t2;
  const w = jetStick(j, wing, wp, [0.95, -0.15, wz], [1, -0.15, 0], 2, ws);
  if (o.canard) jetStick(j, 'w_small', root, [0.84, 0.15, 2.7], [1, 0.1, 0], 2, 0.8);
  if (o.stab !== false) jetStick(j, 'w_small', t2, [0.95, 0, -7.2], [1, 0, 0], 2);
  const fins = o.fins || 1;
  if (fins === 1) jetStick(j, 'fin', t2, [0, 0.95, -6.6], [0, 1, 0], 1, o.tailSize || 1);
  else if (fins === 2) jetStick(j, 'fin', t2, [0.55, 0.77, -6.6], [0.58, 0.82, 0], 2, (o.tailSize || 1) * 0.85);
  else if (fins === 3) jetStick(j, 'fin', t2, [0.75, 0.6, -6.6], [0.78, 0.62, 0], 2, (o.tailSize || 1) * 0.9);
  if (o.side) jetStick(j, 'intake', t1, [0.84, 0.45, -1.5], [0.88, 0.47, 0], 2);
  else jetStick(j, 'intake', t1, [0, -0.95, -0.6], [0, -1, 0], 1);
  jetStick(j, o.gun || 'm61', root, [0.8, 0.35, 0.8], [1, 0.4, 0], 1);
  if (o.armour) jetStick(j, 'armour', t1, [0.95, 0.15, -1.8], [1, 0.15, 0], 2, o.armour === 'hvy' ? 1.4 : 1);
  // weapons under the wing (two stations each side) and on the wingtips
  const arm = o.arms === undefined ? 'aam' : o.arms;
  if (w && arm) for (const f of [0.38, 0.68]) jetStick(j, arm, w, jetOnWing(w, f, -1), [0, -1, 0], 2);
  if (w && o.tips !== false) { const S = WING_SHAPES[JET_KITBY[wing].wing], M = jetPM(w), d = new THREE.Vector3(0, 1, 0).transformDirection(M);
    const v = new THREE.Vector3(0, S[1][0], (S[1][1] + S[2][1]) / 2).applyMatrix4(M); jetStick(j, 'aam', w, [v.x, v.y, v.z], [d.x, d.y, d.z], 2); }
  return j;
}
// a point on a wing's top (side 1) or bottom (side -1) skin, a fraction f of the way out, halfway along the chord
function jetOnWing(w, f, side) {
  const S = WING_SHAPES[JET_KITBY[w.t].wing], M = jetPM(w);
  const z = ((S[0][1] + S[3][1]) / 2) * (1 - f) + ((S[1][1] + S[2][1]) / 2) * f;
  const v = new THREE.Vector3(0, S[1][0] * f, z).applyMatrix4(M);
  return [v.x, v.y + side * 0.1, v.z];
}
// an old design (from the first Hangar, one option per part, or the socket builder) rebuilt as free parts
function jetFromOld(o) {
  let P = o.parts;
  if (!P) {                                     // the first Hangar's format
    P = { fus: o.stealth ? 'stealth' : o.engines === 2 ? 'heavy' : 'light', wing: o.wing === 'canard' ? 'delta' : o.wing, canard: o.wing === 'canard' || o.wing === 'forward',
      tail: { single: 'fin1', twin: 'fin2', vtail: 'vtail' }[o.tail] || null, engine: o.power, intake: o.intake, cockpit: o.seats === 2 ? 'tandem' : 'single',
      gun: o.gun, armour: o.armour === 'heavy' ? 'hvy' : o.armour === 'med' ? 'med' : null, inner: o.arms, stab: true };
  }
  const twin = P.fus === 'heavy' || P.fus === 'stealth';
  const eng = twin ? { std: 'eng2', ab: 'eng2_ab', sc: 'eng2_ab' }[P.engine] || 'eng2' : { std: 'eng', ab: 'eng_ab', sc: 'eng_sc' }[P.engine] || 'eng';
  const wing = { swept: 'w_swept', delta: 'w_delta', diamond: 'w_delta', swing: 'w_swept', forward: 'w_fwd' }[P.wing] || 'w_swept';
  const arm = P.inner || P.outer || P.bay || P.belly || (P.tip ? 'aam' : null);
  const j = jetStarter({ seats: P.cockpit === 'tandem' ? 2 : 1, engine: eng, wing, canard: !!P.canard, stab: !!P.stab, fins: { fin1: 1, fin2: 2, vtail: 3 }[P.tail] || 0,
    side: P.intake === 'side', gun: JET_KITBY[P.gun] ? P.gun : 'm61', armour: P.armour, arms: P.fus === 'stealth' ? null : JET_ARMS[arm] ? arm : 'aam',
    tips: P.fus !== 'stealth' && !!P.tip, wingZ: (o.wingZ || 0) * 0.8, wingSpan: o.wingSpan || 1, tailSize: o.tailSize || 1, mid: P.fus === 'stealth' ? 'bay' : 'tube_m' });
  if (P.fus === 'stealth') { const b = j.parts.find(p => p.t === 'bay'); if (b) b.load = JET_BAYLOAD.includes(P.bay) ? P.bay : 'amraam'; j.stealth = true; }
  if (!j.parts.some(p => p.t === 'fin')) jetStick(j, 'fin', j.parts.find(p => p.t === 'tube_l'), [0, 0.95, -6.6], [0, 1, 0], 1, 0.7);
  j.id = o.id; j.name = o.name; j.code = o.code; j.paint = o.paint; j.accent = o.accent;
  return j;
}
// keep a stored design to known parts and sane values
function cleanJet(j) {
  if (!j || typeof j !== 'object' || !/^cj[a-z0-9]{3,12}$/.test(j.id)) return null;
  if (j.v !== 3) { try { j = jetFromOld(j); } catch (e) { return null; } }
  const o = { id: j.id, v: 3 };
  o.name = String(j.name || 'My Jet').replace(/[<>]/g, '').trim().slice(0, 24) || 'My Jet';
  o.code = String(j.code || '').toUpperCase().replace(/[^A-Z0-9 -]/g, '').slice(0, 6) || 'CJ 01';
  o.paint = JET_PAINTS.some(p => p.id === j.paint) ? j.paint : 'grey';
  o.accent = JET_ACCENTS.some(p => p.id === j.accent) ? j.accent : 'yellow';
  o.stealth = !!j.stealth;
  const keys = new Set();
  o.parts = (Array.isArray(j.parts) ? j.parts : []).slice(0, 80).filter(p => p && JET_KITBY[p.t] && typeof p.k === 'string' && Array.isArray(p.m) && p.m.length === 16 && p.m.every(isFinite))
    .map(p => {
      const D = JET_KITBY[p.t], q = { k: p.k.slice(0, 12), t: p.t, p: p.p ? String(p.p) : null, m: p.m.map(Number), s: 1 };
      if (D.size) q.s = Math.max(D.size[0], Math.min(D.size[1], +p.s || 1));
      if (p.n === 'top' || p.n === 'base') q.n = p.n;
      if (p.g) { q.g = String(p.g).slice(0, 14); q.gm = p.gm === 'r' ? 'r' : 'm'; q.gi = Math.max(0, Math.min(3, p.gi | 0)); }
      if (D.bay) q.load = JET_BAYLOAD.includes(p.load) ? p.load : 'amraam';
      return q;
    }).filter(q => !keys.has(q.k) && keys.add(q.k));
  // exactly one cockpit at the root; anything whose parent is gone goes too
  const roots = o.parts.filter(p => JET_KITBY[p.t].root);
  if (!roots.length) return null;
  const root = roots[0]; root.p = null;
  const keep = new Set([root.k]); let grew = true;
  while (grew) { grew = false; for (const p of o.parts) if (!keep.has(p.k) && p !== root && !JET_KITBY[p.t].root && keep.has(p.p)) { keep.add(p.k); grew = true; } }
  o.parts = o.parts.filter(p => keep.has(p.k));
  return o;
}
function jetDesc(j) {
  const s = jetStats(j);
  return `Your own design: ${j.parts.length} parts, ${s.engines} engine${s.engines === 1 ? '' : 's'}. ${s.gunName}${s.alt ? ' + ' + s.alt.label.toLowerCase() : ''}.` + (s.lowObs ? ' Stealthy.' : '');
}
// the vehicle a design becomes: a copy of this era's tier-1 fighter, rebuilt from the design
function jetDefOf(j) {
  const s = jetStats(j), a = JET_ACCENTS.find(o => o.id === j.accent);
  const len = s.hi.z - s.lo.z, span = s.hi.x - s.lo.x;
  return Object.assign({}, DEFS.spitfire, {
    id: j.id, name: j.name, team: ALLY, base: undefined, custom: 1, cj: Object.assign({}, j, { accentHex: a ? a.hex : null }),
    tier: s.tier, role: s.bomber ? 'bomber' : 'fighter', model: 'cjet', big: 1, stealth: !!j.stealth, lowObs: s.lowObs || undefined,
    hp: s.hp, speed: s.speed, turn: s.turn, pull: s.pull || undefined, crew: s.seats, radius: Math.max(6, Math.min(12, Math.max(len, span) * 0.42)),
    camDist: Math.max(30, Math.min(48, len * 1.9)), camH: 7, gear: Math.max(1.6, 0.7 - s.lo.y),
    cost: s.cost, aiCost: Math.round(s.cost * 0.55), gun: s.gun, gunLabel: s.gunName, alt: s.alt, desc: jetDesc(j)
  });
}
// ---- battle damage on a Workshop jet. Every so often a hit takes a part off, with whatever is stuck to it, and the jet
// flies on what's left: a wing gone rolls it and drags it down, no engine makes it a glider, no fin makes it snake about.
// This runs in the sim (custom jets are single player, so it never has to go over the network).
const JET_FIXED = { tube_s: 1, tube_m: 1, tube_l: 1, bay: 1 };
function jetHit(u, amt) {
  const j = u.def.cj; if (!j || u.hp <= 0) return;
  u.cjHits = (u.cjHits || 0) + amt;
  const step = u.maxHp * 0.13; if (u.cjHits < step) return;
  u.cjHits -= step;
  const lost = new Set(u.cjLost || []), left = { parts: j.parts.filter(p => !lost.has(p.k)) };
  const cand = left.parts.filter(p => p.p && !JET_FIXED[p.t] && !JET_KITBY[p.t].gun);
  if (!cand.length) return;
  // the bigger the part, the likelier it is to be the one hit
  const w = cand.map(p => { const b = jetBox(p).h; return b[0] * b[1] + b[1] * b[2] + b[0] * b[2] + 0.3; });
  let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0;
  while (i < cand.length - 1 && (r -= w[i]) > 0) i++;
  const p = cand[i], gone = jetTree(left, p);
  for (const q of gone) lost.add(q.k);
  u.cjLost = [...lost];
  const was = u.cjFly || {}; jetRefly(u); const c = u.cjFly;
  const x = jetBox(p).c.x, side = x > 0.4 ? 'left ' : x < -0.4 ? 'right ' : '', D = JET_KITBY[p.t];
  let msg = `Your ${side}${D.name.toLowerCase()} is shot off${gone.length > 1 ? `, and ${gone.length - 1} part${gone.length > 2 ? 's' : ''} with it` : ''}!`;
  if (c.dw && !was.dw) msg += ` It's rolling ${c.dw > 0 ? 'left' : 'right'} and sinking: steer ${c.dw > 0 ? 'right' : 'left'} to hold it.`;
  else if (Math.abs(c.pull) >= 0.05 && Math.abs(c.pull) > Math.abs(was.pull || 0) + 0.02) msg += ` It pulls to the ${c.pull > 0 ? 'left' : 'right'}.`;
  if (!c.thrust && was.thrust !== 0) msg += ' No engines left: you\'re gliding, so head for home.';
  if (c.wobble && !was.wobble) msg += ' No fin: it snakes about.';
  if (c.lift < 0.7 && !c.dw && !((was.lift || 1) < 0.7)) msg += ' Not enough wing: it\'s sinking.';
  if (c.turn < (was.turn || 1) - 0.05 && !c.dw) msg += ' Slower to turn.';
  tellU(u, msg, 'bad');
}
// work out how a jet flies with its lost parts gone, as changes to the design's own flying (see airHurt in sim.js)
function jetRefly(u) {
  const d = u.def, j = d.cj, lost = new Set(u.cjLost || []);
  if (!lost.size) { u.cjFly = null; return; }
  const s0 = jetStats(j), s = jetFly({ parts: j.parts.filter(p => !lost.has(p.k)), stealth: j.stealth });
  const lift = s0.liftA ? s.liftA / s0.liftA : 1, pull = Math.max(-0.4, Math.min(0.4, s.pull || 0));
  const wobble = s.sideA < s0.sideA * 0.5 ? 0.22 : 0;
  u.cjFly = {
    lift, wobble, thrust: s.T ? 1 : 0,
    dw: Math.abs(pull) >= 0.25 ? Math.sign(pull) : 0,                 // badly lopsided: flies like a plane with a wing gone
    pull: pull - (d.pull || 0),
    turn: Math.max(0.35, Math.min(1.1, s.turn / s0.turn)),
    power: s.T ? Math.max(0.5, Math.min(1, s.speed / s0.speed)) : 0.55,
    sink: lift < 0.7 ? Math.min(0.25, (0.7 - lift) * 0.4) : 0,
    climb: !s.T ? -0.12 : lift < 0.5 ? -0.06 : lift < 0.8 ? 0.06 : 9
  };
}
const Hangar = {
  list: [],
  load() {
    let a = []; try { a = JSON.parse(localStorage.getItem(JET_KEY)) || []; } catch (e) { a = []; }
    this.list = (Array.isArray(a) ? a : []).map(cleanJet).filter(j => j && jetStats(j).ok).slice(0, JET_MAX);
    if (a.length && a.some(o => o && o.v !== 3)) this.save(); else this.register();
  },
  save() { try { localStorage.setItem(JET_KEY, JSON.stringify(this.list)); } catch (e) { } this.register(); },
  // put every design in DEFS and at the end of the Air shop (the old entries go first)
  register() {
    for (const k of Object.keys(DEFS)) if (DEFS[k].custom && /^cj/.test(k)) delete DEFS[k];
    SHOP.Air = SHOP.Air.filter(id => !/^cj/.test(id));
    if (!JETS_OK || TH.only) return;
    for (const j of this.list) {
      def(j.id, jetDefOf(j));
      mirror(j.id + 'x', j.id, j.name, { custom: 1 });
      SHOP.Air.push(j.id);
    }
    if (typeof SIDE_IDS !== 'undefined') for (const k in SIDE_IDS) if (/^cj/.test(k)) delete SIDE_IDS[k];
  },
  put(j) {
    const c = cleanJet(JSON.parse(JSON.stringify(j))); if (!c || !jetStats(c).ok) return null;
    const i = this.list.findIndex(o => o.id === c.id); if (i >= 0) this.list[i] = c; else if (this.list.length < JET_MAX) this.list.push(c); else return null;
    this.save(); return c;
  },
  remove(id) { this.list = this.list.filter(o => o.id !== id); this.save(); }
};
Hangar.load();
