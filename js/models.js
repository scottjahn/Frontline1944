'use strict';
// ---------- procedural low-poly models (nose / bow points +Z) ----------
const MatCache = {};
function mat(c) { return MatCache[c] || (MatCache[c] = new THREE.MeshLambertMaterial({ color: c })); }
function part(g, geo, m, x, y, z) { const me = new THREE.Mesh(geo, m); me.position.set(x || 0, y || 0, z || 0); g.add(me); return me; }

// ---------- procedural textures: painted on small canvases at start-up, no image files needed ----------
const TexCache = {};
const css = c => '#' + ('00000' + c.toString(16)).slice(-6);
function rng32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function tex(key, w, h, draw) {
  if (TexCache[key]) return TexCache[key];
  let seed = 7; for (let i = 0; i < key.length; i++) seed = seed * 31 + key.charCodeAt(i) | 0;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h, rng32(seed));
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return TexCache[key] = t;
}
// irregular paint blotch that wraps around the tile edges, so the texture repeats without seams
function blob(c, S, x, y, r, R) {
  for (let k = 0; k < 6; k++) {
    const a = R() * 6.283, d = R() * r * 0.7, rr = r * (0.45 + R() * 0.45), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { c.beginPath(); c.arc(px + ox, py + oy, rr, 0, 6.283); c.fill(); }
  }
}
function shard(c, S, x, y, r, R) {
  const n = 3 + Math.floor(R() * 3), a0 = R() * 6.283, pts = [];
  for (let k = 0; k < n; k++) { const a = a0 + k / n * 6.283 + R() * 0.5, rr = r * (0.55 + R() * 0.7); pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { c.beginPath(); pts.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](x + ox + q[0], y + oy + q[1])); c.closePath(); c.fill(); }
}
function grit(c, S, R, n, a) {
  for (let i = 0; i < n; i++) { c.fillStyle = R() < 0.55 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a * 0.7})`; c.fillRect(R() * S, R() * S, 1 + R() * 2, 1 + R() * 2); }
}
function panelLines(c, S, step, a) {
  c.fillStyle = `rgba(0,0,0,${a})`;
  for (let v = 0; v < S; v += step) { c.fillRect(v, 0, 1, S); c.fillRect(0, v, S, 1); }
  c.fillStyle = `rgba(255,255,255,${a * 0.35})`;
  for (let v = 0; v < S; v += step) { c.fillRect(v + 1, 0, 1, S); c.fillRect(0, v + 1, S, 1); }
  c.fillStyle = `rgba(0,0,0,${a * 0.9})`;                         // rivets
  for (let v = 0; v < S; v += step) for (let k = 4; k < S; k += 8) { c.fillRect(v + 4, k, 1, 1); c.fillRect(k, v + 4, 1, 1); }
}
// a textured material. kind: camo | splinter | metal | hull | planks | tread | canvas. tile = world units per repeat.
function skin(kind, a, b, c2, tile) {
  const key = kind + '_' + a + '_' + b + '_' + c2 + '_' + tile; if (MatCache[key]) return MatCache[key];
  const S = 256;
  const t = tex(key, S, S, (c, w, h, R) => {
    c.fillStyle = css(a); c.fillRect(0, 0, S, S);
    if (kind === 'camo') {
      c.fillStyle = css(b); for (let i = 0; i < 9; i++) blob(c, S, R() * S, R() * S, 26 + R() * 22, R);
      c.fillStyle = css(c2); for (let i = 0; i < 7; i++) blob(c, S, R() * S, R() * S, 15 + R() * 18, R);
      grit(c, S, R, 1500, 0.07); panelLines(c, S, 64, 0.2);
    } else if (kind === 'splinter') {
      c.fillStyle = css(b); for (let i = 0; i < 7; i++) shard(c, S, R() * S, R() * S, 40 + R() * 30, R);
      c.fillStyle = css(c2); for (let i = 0; i < 5; i++) shard(c, S, R() * S, R() * S, 28 + R() * 22, R);
      grit(c, S, R, 1200, 0.06); panelLines(c, S, 64, 0.24);
    } else if (kind === 'metal') {
      for (let y = 0; y < S; y += 64) for (let x = 0; x < S; x += 64) { c.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${0.03 + R() * 0.06})`; c.fillRect(x, y, 64, 64); }
      for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(255,255,255,${R() * 0.07})`; c.fillRect(0, R() * S, S, 1); }
      grit(c, S, R, 500, 0.05); panelLines(c, S, 64, 0.34);
    } else if (kind === 'hull') {
      for (let y = 0; y < S; y += 32) for (let x = 0; x < S; x += 64) { c.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${0.02 + R() * 0.05})`; c.fillRect(x + (y / 32 % 2) * 32, y, 64, 32); }
      c.fillStyle = 'rgba(0,0,0,.22)';
      for (let y = 0; y < S; y += 32) { c.fillRect(0, y, S, 1); for (let x = (y / 32 % 2) * 32; x < S; x += 64) c.fillRect(x, y, 1, 32); }
      for (let i = 0; i < 26; i++) {                               // rust and salt streaks running down the plates
        const x = R() * S, y = R() * S, l = 20 + R() * 60, g = c.createLinearGradient(0, y, 0, y + l);
        const col = R() < 0.7 ? css(b) : '#e8ecf0';
        g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.16 + R() * 0.2; c.fillStyle = g;
        for (const oy of [-S, 0]) c.fillRect(x, y + oy, 1 + R() * 3, l);
      }
      c.globalAlpha = 1; grit(c, S, R, 900, 0.06);
    } else if (kind === 'planks') {
      for (let x = 0; x < S; x += 8) {
        c.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,240,200'},${0.03 + R() * 0.1})`; c.fillRect(x, 0, 8, S);
        c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x, 0, 1, S);
        for (let k = 0; k < 3; k++) c.fillRect(x, R() * S, 8, 1);
      }
      grit(c, S, R, 700, 0.05);
    } else if (kind === 'tread') {
      for (let y = 0; y < S; y += 16) { c.fillStyle = css(b); c.fillRect(0, y, S, 7); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(0, y, S, 1); }
      c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(S * 0.46, 0, S * 0.08, S); grit(c, S, R, 900, 0.1);
    } else if (kind === 'digital') {
      for (const [col, n] of [[css(b), 420], [css(c2), 300]]) { c.fillStyle = col; for (let i = 0; i < n; i++) c.fillRect(Math.floor(R() * 32) * 8, Math.floor(R() * 32) * 8, 8 * (1 + Math.floor(R() * 3)), 8 * (1 + Math.floor(R() * 2))); }
      grit(c, S, R, 900, 0.06); panelLines(c, S, 64, 0.16);
    } else if (kind === 'brick') {
      c.fillStyle = css(b); c.fillRect(0, 0, S, S); for (let y = 0; y < S; y += 16) for (let x = -32; x < S; x += 32) { const q = 0.82 + R() * 0.3; c.fillStyle = '#' + new THREE.Color(a).multiplyScalar(Math.min(1.15, q)).getHexString(); c.fillRect(x + (y / 16 % 2) * 16 + 1, y + 1, 30, 14); }
      grit(c, S, R, 1600, 0.08);
    } else if (kind === 'tiles') {
      for (let y = 0; y < S; y += 32) for (let x = 0; x < S; x += 32) { const q = 0.8 + R() * 0.35, o = (y / 32 % 2) * 16; c.fillStyle = '#' + new THREE.Color(a).multiplyScalar(Math.min(1.15, q)).getHexString(); c.fillRect(x + o, y, 31, 32); if (o) c.fillRect(x + o - S, y, 31, 32); c.fillStyle = css(b); c.fillRect(x, y + 27, 32, 5); }
      grit(c, S, R, 1000, 0.07);
    } else if (kind === 'stucco' || kind === 'concrete') {
      c.globalAlpha = 0.35; c.fillStyle = css(b || 0x77756e); for (let i = 0; i < 12; i++) blob(c, S, R() * S, R() * S, 12 + R() * 22, R); c.globalAlpha = 1; grit(c, S, R, 3200, 0.07);
      if (kind === 'concrete') { c.fillStyle = 'rgba(0,0,0,.22)'; for (let v = 0; v < S; v += 64) { c.fillRect(0, v, S, 2); c.fillRect(v, 0, 1, S); } }
    } else if (kind === 'awning') {
      c.fillStyle = css(b); for (let x = 0; x < S; x += 64) c.fillRect(x, 0, 32, S); grit(c, S, R, 500, 0.05);
    } else if (kind === 'canvas') {
      c.fillStyle = 'rgba(0,0,0,.06)'; for (let v = 0; v < S; v += 3) { c.fillRect(v, 0, 1, S); c.fillRect(0, v, S, 1); }
      for (let x = 0; x < S; x += 64) { const g = c.createLinearGradient(x, 0, x + 64, 0); g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(0.25, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(0,0,0,.2)'); c.fillStyle = g; c.fillRect(x, 0, 64, S); }
      c.fillStyle = 'rgba(40,30,15,.12)'; for (let i = 0; i < 12; i++) blob(c, S, R() * S, R() * S, 10 + R() * 14, R);
    }
  });
  const m = new THREE.MeshLambertMaterial({ map: t }); m.userData.tile = tile; m.userData.kind = kind;
  return MatCache[key] = m;
}
function airSkin(team, tile) { return team === ALLY ? skin('camo', 0x5d6b45, 0x48563a, 0x717d54, tile || 8) : skin('splinter', 0x69737c, 0x47584e, 0x868f96, tile || 8); }
function landSkin(team) { return team === ALLY ? skin('camo', 0x56633a, 0x404c2a, 0x6c794c, 6) : skin('camo', 0x9a8a5c, 0x5b6438, 0x6e4c33, 6); }
function trackSkin() { return skin('tread', 0x1c1c18, 0x35352d, 0, 3); }
function shipSkin(team) { return skin('hull', team === ALLY ? 0x76828e : 0x4d555e, 0x6b4a36, 0, 16); }
function supSkin(team) { return skin('hull', team === ALLY ? 0x94a0ab : 0x626b74, 0x5a5048, 1, 12); }
function deckSkin() { return skin('planks', 0x9c8a66, 0, 0, 6); }
// national markings: white star for the Allies, straight-armed cross (or Japan's red disc, or China's red star) for the Axis
const DecalMat = [];
function decal(g, team, size, x, y, z, face) {
  if (!DecalMat[team]) {
    const t = tex('insignia' + team, 64, 64, c => {
      if (team === ALLY && TH.redAlly) {                       // the Red Army's star
        c.fillStyle = '#d3201f'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 11.5 : 29; c[i ? 'lineTo' : 'moveTo'](32 + Math.cos(a) * q, 33 + Math.sin(a) * q); } c.closePath(); c.fill();
      } else if (team === ALLY && SIDES.adj[0] === 'British') {   // the RAF's roundel
        for (const [r, f] of [[30, '#22386f'], [20, '#f2f2f2'], [10, '#c02a2a']]) { c.fillStyle = f; c.beginPath(); c.arc(32, 32, r, 0, 6.3); c.fill(); }
      } else if (team === ALLY) {
        c.fillStyle = '#f2f2f2'; c.fillRect(2, 25, 60, 14); c.fillStyle = '#1c3566'; c.fillRect(4, 27, 56, 10); c.fillStyle = '#f2f2f2'; c.fillRect(6, 29, 52, 6);
        c.fillStyle = '#1c3566'; c.beginPath(); c.arc(32, 32, 21, 0, 6.283); c.fill();
        c.fillStyle = '#f2f2f2'; c.beginPath();
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 7.6 : 20; c[i ? 'lineTo' : 'moveTo'](32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
        c.closePath(); c.fill();
      } else if ((TH.baseId || TH.id) === 'pac') {             // red disc for Japan
        c.fillStyle = '#f2f2f2'; c.beginPath(); c.arc(32, 32, 29, 0, 6.283); c.fill();
        c.fillStyle = '#c8102e'; c.beginPath(); c.arc(32, 32, 25, 0, 6.283); c.fill();
      } else if ((TH.era || TH.baseId || TH.id) === 'mod') {             // red star with a yellow edge for China
        const cold = (TH.baseId || TH.id) === 'cold', star = (r, f) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.4 : r; c[i ? 'lineTo' : 'moveTo'](32 + Math.cos(a) * q, 33 + Math.sin(a) * q); } c.closePath(); c.fill(); };
        star(30, cold ? '#f4f4f4' : '#ffd21f'); star(25, '#d81e1e');
      } else {
        c.fillStyle = '#f2f2f2'; c.fillRect(21, 4, 22, 56); c.fillRect(4, 21, 56, 22);
        c.fillStyle = '#111'; c.fillRect(26, 6, 12, 52); c.fillRect(6, 26, 52, 12);
      }
    });
    DecalMat[team] = new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), DecalMat[team]); m.position.set(x, y, z);
  if (face === 'up') m.rotation.x = -Math.PI / 2; else if (face === 'right') m.rotation.y = Math.PI / 2; else if (face === 'left') m.rotation.y = -Math.PI / 2;
  m.userData.decal = true; g.add(m); return m;
}
function tileOf(m) { return m && m.userData && m.userData.tile; }
function bx(g, w, h, d, m, x, y, z) {
  const geo = new THREE.BoxGeometry(w, h, d), T = tileOf(m);
  if (T) {                             // keep the paint the same scale on every panel, whatever its size
    const uv = geo.attributes.uv, off = (w * 7.3 + d * 3.1 + h) % 1;
    for (let i = 0; i < 24; i++) { const f = i >> 2; uv.setXY(i, uv.getX(i) * (f < 2 ? d : w) / T + off, uv.getY(i) * (f < 2 || f > 3 ? h : d) / T + off); }
  }
  return part(g, geo, m, x, y, z);
}
// cylinder: rFront = radius at +axis end
function cyl(g, rFront, rBack, len, m, x, y, z, axis) {
  const geo = new THREE.CylinderGeometry(rFront, rBack, len, 10), T = tileOf(m);
  if (T) {
    const uv = geo.attributes.uv, ku = Math.max(1, Math.round(6.283 * Math.max(rFront, rBack) / T)), kv = len / T;
    for (let i = 0; i < 22; i++) uv.setXY(i, uv.getX(i) * ku, uv.getY(i) * kv);
  }
  if (axis === 'x') geo.rotateZ(-Math.PI / 2); else if (axis !== 'y') geo.rotateX(Math.PI / 2);
  return part(g, geo, m, x, y, z);
}
const FIG_GEO = new THREE.BoxGeometry(0.5, 1.5, 0.4);
const HEAD_GEO = new THREE.SphereGeometry(0.28, 6, 5);
const SKIN = 0xd9a77a;
function figure(color) {
  const m = new THREE.Mesh(FIG_GEO, mat(color));
  const head = new THREE.Mesh(HEAD_GEO, mat(SKIN)); head.position.y = 1.0; m.add(head);
  return m;
}
function teamMat(team) { return new THREE.MeshLambertMaterial({ color: TEAM_COL[team] }); }
const GLASS = new THREE.MeshLambertMaterial({ color: 0x9fd0e8 });
const PROP = new THREE.MeshBasicMaterial({ color: 0x999999, transparent: true, opacity: 0.35 });

function mFighter(team, d) {
  const g = new THREE.Group(), tm = teamMat(team);
  const body = airSkin(team), dark = mat(0x2a2a2a);
  cyl(g, 0.6, 0.9, 6, body, 0, 0, 0);
  cyl(g, 0.15, 0.6, 1.2, team === AXIS ? mat(0xd8b21a) : dark, 0, 0, 3.6);
  cyl(g, 0.9, 0.25, 4.5, body, 0, 0, -5.2);
  for (const s of [1, -1]) bx(g, 5.5, 0.18, 2, body, s * 2.75, -0.25, 0.4);       // each half its own piece, so one can be shot off
  bx(g, 1.3, 0.2, 2.02, tm, 5.2, -0.25, 0.4); bx(g, 1.3, 0.2, 2.02, tm, -5.2, -0.25, 0.4);
  bx(g, 4, 0.12, 1.1, body, 0, 0.1, -6.8);
  bx(g, 0.14, 1.6, 1.2, tm, 0, 0.8, -6.9);
  const c = part(g, new THREE.SphereGeometry(0.65, 8, 6), GLASS, 0, 0.65, -0.4); c.scale.set(0.8, 0.8, 1.7);
  cyl(g, 1.7, 1.7, 0.05, PROP, 0, 0, 4.25);
  if (d.role === 'torpedo') cyl(g, 0.3, 0.3, 4, dark, 0, -1, 0);
  if (d.twin) for (const x of [-2.3, 2.3]) {
    cyl(g, 0.5, 0.55, 5, body, x, -0.1, 1.2); cyl(g, 0.5, 0.2, 7, body, x, -0.1, -4.6);
    cyl(g, 1.5, 1.5, 0.05, PROP, x, -0.1, 3.75); bx(g, 0.12, 1.2, 1, tm, x, 0.6, -7.2);
  }
  for (const x of [-3.3, 3.3]) decal(g, team, 1.7, x, -0.14, 0.4, 'up');
  decal(g, team, 1.1, 0.72, 0.05, -3.4, 'right'); decal(g, team, 1.1, -0.72, 0.05, -3.4, 'left');
  if (d.big) g.scale.setScalar(d.big);
  g.userData.teamMat = tm; return g;
}
function mBomber(team, d) {
  const g = new THREE.Group(), tm = teamMat(team);
  const body = d.silver ? skin('metal', 0xc2c7cc, 0, 0, 12) : d.cargoLook ? (team === ALLY ? skin('camo', 0x7d8468, 0x6c7458, 0x8a9174, 13) : skin('splinter', 0x8a8f94, 0x767c82, 0x999ea3, 13)) : airSkin(team, 13), dark = mat(0x2a2a2a);
  cyl(g, 1.3, 1.5, 14, body, 0, 0, 1);
  const nose = part(g, new THREE.SphereGeometry(1.3, 8, 6), d.cargoLook ? body : GLASS, 0, 0, 8);
  nose.scale.z = 1.3;
  cyl(g, 1.5, 0.5, 9, body, 0, 0, -10.5);
  for (const s of [1, -1]) bx(g, 16, 0.35, 4.5, body, s * 8, 0, 1.5);
  bx(g, 2.4, 0.37, 4.52, tm, 14.8, 0, 1.5); bx(g, 2.4, 0.37, 4.52, tm, -14.8, 0, 1.5);
  for (const x of d.engines === 2 ? [-6, 6] : [-10, -5, 5, 10]) {
    cyl(g, 0.75, 0.75, 3.4, dark, x, -0.2, 3.6);
    cyl(g, 1.8, 1.8, 0.05, PROP, x, -0.2, 5.4);
  }
  bx(g, 11, 0.2, 2.6, body, 0, 0.3, -14);
  bx(g, 0.25, 4, 3.2, tm, 0, 2.2, -14);
  bx(g, 0.9, 0.5, 2.4, GLASS, 0, 1.4, 4.5);
  const t = part(g, new THREE.SphereGeometry(0.7, 6, 5), GLASS, 0, 1.5, -1);
  t.scale.y = 0.7; t.visible = !d.cargoLook;
  if (d.cargoLook) bx(g, 2.72, 0.7, 6, tm, 0, 0, -2);
  if (d.gunship) for (const [z, r, l] of [[5.5, 0.18, 2.2], [0.5, 0.28, 2.6], [-4.5, 0.45, 3.2]]) {   // 25mm, 40mm and 105mm out of the left side
    cyl(g, r, r, l, dark, 1.2 + l / 2, -0.6, z, 'x');
  }
  for (const x of [-10.5, 10.5]) decal(g, team, 3.4, x, 0.2, 1.5, 'up');
  decal(g, team, 2.1, 1.47, 0, -5, 'right'); decal(g, team, 2.1, -1.47, 0, -5, 'left');
  if (d.big) g.scale.setScalar(d.big);
  g.userData.teamMat = tm; return g;
}
function mB52(team) {
  const g = new THREE.Group(), tm = teamMat(team);
  const body = team === ALLY ? skin('metal', 0xb9bec4, 0, 0, 16) : skin('splinter', 0x6f787f, 0x4d5c54, 0x8a9298, 16), dark = mat(0x3a3d42), belly = mat(0x8d9299);
  cyl(g, 2.1, 2.1, 36, body, 0, 0, 0);
  cyl(g, 0.6, 2.1, 6, body, 0, 0, 21);
  cyl(g, 2.1, 0.7, 10, body, 0, 0, -23);
  bx(g, 2.6, 0.8, 3, GLASS, 0, 1.5, 18);
  bx(g, 2.2, 0.5, 20, belly, 0, -2, 0);
  for (const s of [1, -1]) {
    const w = bx(g, 30, 0.5, 6.5, body, s * 14, 1.6, -5);
    w.rotation.y = s * 0.55;
    const tip = bx(g, 3, 0.52, 3.6, tm, s * 26.5, 1.6, -13); tip.rotation.y = s * 0.55;
    for (const x of [9, 18]) {
      const z = -x * 0.6 + 4;
      bx(g, 0.3, 1.4, 3, dark, s * x, 0.7, z);
      cyl(g, 0.75, 0.75, 4.2, dark, s * x - 0.85, -0.2, z + 1.5);
      cyl(g, 0.75, 0.75, 4.2, dark, s * x + 0.85, -0.2, z + 1.5);
    }
    const tp = bx(g, 9, 0.3, 3.5, body, s * 4.5, 0.6, -25); tp.rotation.y = s * 0.45;
  }
  bx(g, 0.45, 9, 6, body, 0, 5.5, -24);
  bx(g, 0.5, 2.2, 6.05, tm, 0, 8.6, -24);
  decal(g, team, 3, 2.16, 0, 9, 'right'); decal(g, team, 3, -2.16, 0, 9, 'left');
  g.userData.teamMat = tm; return g;
}
// a part of a vehicle or ship that can be blown off (VEH_PARTS in sim.js): a group under par (the model itself if not
// given), filed under its key in the model's userData.vParts
function vp(g, key, par) {
  const ud = g.userData; ud.vParts = ud.vParts || {};
  let p = ud.vParts[key]; if (!p) { p = new THREE.Group(); p.userData.k = key; (par || g).add(p); ud.vParts[key] = p; }
  return p;
}
function wheelKey(x, z) { return 'wheel' + (z > 0 ? 'F' : 'B') + (x > 0 ? 'L' : 'R'); }
function vpSet(g, key, o) { (g.userData.vParts = g.userData.vParts || {})[key] = o; o.userData.k = key; return o; }
function mTank(team, d) {
  const g = new THREE.Group(), tm = teamMat(team);
  const body = landSkin(team), dark = mat(0x26261f), tr = trackSkin();
  bx(g, 3.2, 1.1, 6, body, 0, 1.0, 0);
  bx(vp(g, 'trackL'), 0.85, 1.0, 6.5, tr, 1.7, 0.5, 0); bx(vp(g, 'trackR'), 0.85, 1.0, 6.5, tr, -1.7, 0.5, 0);
  for (const x of [-1.72, 1.72]) for (let i = 0; i < 5; i++) cyl(vp(g, x > 0 ? 'trackL' : 'trackR'), 0.42, 0.42, 0.9, dark, x, 0.45, -2.6 + i * 1.3, 'x');
  decal(g, team, 0.9, 1.61, 1.05, -1.2, 'right'); decal(g, team, 0.9, -1.61, 1.05, -1.2, 'left');
  bx(vp(g, 'deck'), 2.6, 0.3, 1.6, body, 0, 1.6, -2);
  const t = new THREE.Group(); t.position.set(0, 1.55, 0.2); g.add(t);
  bx(t, 2.3, 0.95, 2.7, body, 0, 0.47, 0);
  const bl = d.barrel || 4.2, br = d.barrelR || 0.17;
  cyl(vp(g, 'gun', t), br, br, bl, dark, 0, 0.5, 1.1 + bl / 2);
  if (d.rack) { const rk = bx(t, 2.6, 1.0, 1.6, dark, 0, 1.75, 0.2); for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) cyl(t, 0.12, 0.12, 1.7, mat(0x4a4a40), -0.9 + i * 0.6, 1.5 + k * 0.5, 0.25); rk.rotation.x = -0.12; }
  if (d.aaMount) for (const x of [-0.35, 0.35]) { const b = cyl(t, 0.06, 0.06, 1.8, dark, x, 1.35, 0.4); b.rotation.x = -0.7; }
  bx(t, 0.9, 0.16, 0.9, tm, 0, 1.0, -0.5);
  cyl(vp(g, 'gun', t), 0.3, 0.3, 0.5, dark, 0, 0.5, 1.35); cyl(vp(g, 'hatch', t), 0.35, 0.35, 0.25, dark, 0.55, 1.0, 0.4, 'y'); g.userData.turrets = [t];
  if (d.big) g.scale.setScalar(d.big);
  g.userData.teamMat = tm; return g;
}
function mHalftrack(team) {
  const g = new THREE.Group(), tm = teamMat(team);
  const body = landSkin(team), dark = mat(0x26261f), tr = trackSkin();
  bx(g, 3, 1.2, 6.4, body, 0, 1.1, 0);
  bx(vp(g, 'cab'), 2.8, 1.1, 1.8, body, 0, 2.1, 1.6);
  bx(vp(g, 'trackL'), 0.8, 0.9, 3.2, tr, 1.6, 0.45, -1.4); bx(vp(g, 'trackR'), 0.8, 0.9, 3.2, tr, -1.6, 0.45, -1.4);
  decal(g, team, 0.9, 1.51, 1.2, 0.2, 'right'); decal(g, team, 0.9, -1.51, 1.2, 0.2, 'left');
  cyl(vp(g, 'wheelL'), 0.55, 0.55, 0.5, dark, 1.6, 0.55, 2.3, 'x'); cyl(vp(g, 'wheelR'), 0.55, 0.55, 0.5, dark, -1.6, 0.55, 2.3, 'x');
  const t = new THREE.Group(); t.position.set(0, 1.8, -1.6);
  bx(t, 1.6, 0.8, 1.4, dark, 0, 0.4, 0);
  for (const x of [-0.6, -0.25, 0.25, 0.6]) { const b = cyl(vp(g, 'guns', t), 0.07, 0.07, 2.6, dark, x, 1.2, 1.2); b.rotation.x = -0.5; }
  bx(t, 1.7, 0.12, 0.5, tm, 0, 0.86, -0.4);
  g.add(t); g.userData.turrets = [t];
  g.userData.teamMat = tm; return g;
}
function mSquad(team, d) {
  const g = new THREE.Group(), tm = teamMat(team);
  const uni = mat(d.uni || (team === ALLY ? 0x5a6a3c : 0x6a6d60)), legs = mat(d.legs || 0x3b3b30), dark = mat(0x1f1f1f);
  const helm = mat(d.helm || (team === ALLY ? 0x3f4a2a : 0x3c4046));
  const soldiers = [];
  for (let i = 0; i < 8; i++) {
    const s = new THREE.Group();
    bx(s, 0.62, 0.9, 0.36, uni, 0, 1.25, 0);
    bx(s, 0.5, 0.8, 0.3, legs, 0, 0.4, 0);
    part(s, HEAD_GEO, mat(SKIN), 0, 1.95, 0);
    const h = part(s, new THREE.SphereGeometry(0.32, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2), helm, 0, 1.98, 0);
    h.scale.y = 0.9;
    bx(s, 0.08, 0.08, 1.3, dark, 0.36, 1.35, 0.45);
    bx(s, 0.16, 0.22, 0.4, tm, -0.36, 1.45, 0);
    s.position.set((i % 2 ? 1 : -1) * 1.3 + (Math.random() - 0.5) * 0.6, 0, (Math.floor(i / 2) - 1.5) * 2.2 + (Math.random() - 0.5) * 0.5);
    s.userData.ph = Math.random() * 6;
    g.add(s); soldiers.push(s);
  }
  g.userData.soldiers = soldiers; g.userData.teamMat = tm; return g;
}
function hullGeo(len, beam, h) {
  const s = new THREE.Shape(), L = len / 2, B = beam / 2;
  s.moveTo(0, -L); s.quadraticCurveTo(B, -L * 0.55, B, -L * 0.1); s.lineTo(B, L * 0.8);
  s.quadraticCurveTo(B * 0.8, L, 0, L); s.quadraticCurveTo(-B * 0.8, L, -B, L * 0.8);
  s.lineTo(-B, -L * 0.1); s.quadraticCurveTo(-B, -L * 0.55, 0, -L);
  const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 6 });
  // extrusion UVs are in world units: scale them to the deck (caps) and hull (sides) texture tiles
  const uv = geo.attributes.uv;
  for (const gr of geo.groups) { const T = gr.materialIndex ? 16 : 6; for (let i = gr.start; i < gr.start + gr.count; i++) uv.setXY(i, uv.getX(i) / T, uv.getY(i) / T); }
  geo.rotateX(-Math.PI / 2); return geo;
}
function mShip(team, d) {
  if (d.modern) return mModernShip(team, d);
  const g = new THREE.Group(), tm = teamMat(team);
  const len = d.len, beam = d.beam, h = beam * 0.6, deck = h * 0.55;
  const hullM = shipSkin(team), sup = supSkin(team), dark = mat(0x2b2f33);
  part(g, hullGeo(len, beam, h), [deckSkin(), hullM], 0, -h * 0.45, 0);
  bx(g, beam * 0.6, h * 0.6, len * 0.3, sup, 0, deck + h * 0.3, 0);
  const br = vp(g, 'bridge'), ma = vp(g, 'mast');
  bx(br, beam * 0.45, h * 0.6, len * 0.1, sup, 0, deck + h * 0.9, len * 0.09);
  bx(br, beam * 0.47, h * 0.15, len * 0.1 + 0.1, GLASS, 0, deck + h * 1.0, len * 0.09);
  for (let i = 0; i < (d.funnels || 1); i++) cyl(vp(g, 'funnel' + i), beam * 0.11, beam * 0.13, h * 1.2, dark, 0, deck + h * 1.1, -len * 0.02 - i * len * 0.09, 'y');
  cyl(ma, 0.2, 0.25, h * 2.4, dark, 0, deck + h * 1.8, len * 0.12, 'y');
  bx(ma, beam * 0.5, 0.15, 0.15, dark, 0, deck + h * 2.4, len * 0.12);
  const turrets = [];
  const tz = [];
  for (let i = 0; i < d.turrets[0]; i++) tz.push(len * (0.3 - i * 0.1));
  for (let i = 0; i < d.turrets[1]; i++) tz.push(-len * (0.3 + i * 0.1));
  for (const z of tz) {
    const t = new THREE.Group(); t.position.set(0, deck + (z > 0 && z < len * 0.25 || z < 0 && z > -len * 0.35 ? h * 0.25 : 0), z);
    bx(t, beam * 0.42, h * 0.32, beam * 0.5, sup, 0, h * 0.16, 0);
    cyl(t, beam * 0.03, beam * 0.03, beam * 0.9, dark, beam * 0.09, h * 0.2, beam * 0.6);
    cyl(t, beam * 0.03, beam * 0.03, beam * 0.9, dark, -beam * 0.09, h * 0.2, beam * 0.6);
    g.add(t); vpSet(g, 't' + turrets.length, t); turrets.push(t);
  }
  cyl(vp(g, 'flag'), 0.12, 0.12, 5, dark, 0, deck + 2.5, -len * 0.46, 'y');
  bx(vp(g, 'flag'), 0.15, 2.2, 3.4, tm, 0, deck + 4, -len * 0.46 - 1.8);
  bx(br, beam * 0.46, 0.2, len * 0.1, tm, 0, deck + h * 1.22, len * 0.09);
  for (let i = 0; i < 5; i++) {
    const f = figure(team === ALLY ? 0xe8e8e8 : 0x30384a);
    f.position.set((Math.random() - 0.5) * beam * 0.7, deck + 0.75, (Math.random() - 0.5) * len * 0.75);
    if (Math.abs(f.position.x) < beam * 0.32) f.position.x = Math.sign(f.position.x || 1) * beam * 0.38;
    f.userData.person = true; g.add(f);
  }
  g.userData.turrets = turrets; g.userData.teamMat = tm; return g;
}
function mMerchant(team, d) {
  const g = new THREE.Group(), tm = teamMat(team);
  const len = d.len, beam = d.beam, h = beam * 0.7, deck = h * 0.55;
  const hullM = d.mil ? shipSkin(team) : skin('hull', team === ALLY ? 0x4a4f55 : 0x3b3530, 0x8a4a28, 2, 16), sup = mat(d.mil ? 0x94a0ab : 0xd8d2c0), dark = mat(0x2b2f33);
  part(g, hullGeo(len, beam, h), [d.mil ? mat(0x5d666e) : deckSkin(), hullM], 0, -h * 0.45, 0);
  bx(g, beam * 0.7, h * 0.9, len * 0.14, sup, 0, deck + h * 0.45, -len * 0.3);
  cyl(vp(g, 'funnel0'), beam * 0.1, beam * 0.12, h * 1.1, dark, 0, deck + h * 1.3, -len * 0.3, 'y');
  const cols = d.mil ? [0x56633a, 0x4d5a34, 0x56633a, 0x4d5a34] : [0x8a5a2b, 0x5c7a3a, 0x7a3a2e, 0x8a7a4a];
  for (let i = 0; i < 6; i++) bx(vp(g, 'crate' + i), beam * 0.32, h * 0.4, len * 0.09, mat(cols[i % 4]), (i % 2 ? 1 : -1) * beam * 0.19, deck + h * 0.2, len * (0.3 - Math.floor(i / 2) * 0.16));
  cyl(vp(g, 'mastF'), 0.2, 0.25, h * 2, dark, 0, deck + h, len * 0.38, 'y');
  cyl(vp(g, 'mastA'), 0.2, 0.25, h * 2, dark, 0, deck + h, -len * 0.08, 'y');
  bx(g, 0.15, 2.2, 3.4, tm, 0, deck + h * 1.2, -len * 0.45);
  bx(vp(g, 'bridge'), beam * 0.72, 0.25, len * 0.14, tm, 0, deck + h * 0.95, -len * 0.3);
  g.userData.teamMat = tm; return g;
}
function mHouse(team) {
  const g = new THREE.Group(), tm = teamMat(team);
  bx(g, 8, 5, 7, team === ALLY ? skin('brick', 0xb5654a, 0xd8cdb8, 0, 4) : skin('stucco', 0xcfc8b8, 0xa59d8a, 0, 6), 0, 2.5, 0);
  const r = part(g, new THREE.ConeGeometry(6.4, 3.4, 4), skin('tiles', team === ALLY ? 0x8f3a2a : 0x4a4038, 0x2c221c, 0, 5), 0, 6.7, 0);
  r.rotation.y = Math.PI / 4; r.scale.z = 0.9;
  bx(g, 1, 2.6, 1, mat(0x6b4a3a), 2.2, 6.8, 1);
  bx(g, 1.4, 2.6, 0.2, mat(0x5a3d22), 0, 1.3, 3.55);
  bx(g, 1.4, 1.3, 0.2, GLASS, -2.5, 3, 3.55); bx(g, 1.4, 1.3, 0.2, GLASS, 2.5, 3, 3.55);
  bx(g, 8.1, 0.5, 7.1, tm, 0, 4.9, 0);
  g.userData.teamMat = tm; return g;
}
function mFactory(team) {
  const g = new THREE.Group(), tm = teamMat(team);
  const brick = team === ALLY ? skin('brick', 0xa9583f, 0x7e4636, 0, 5) : skin('brick', 0x77706a, 0x55504a, 0, 5), roof = skin('tiles', 0x53575b, 0x34373a, 0, 5);
  bx(g, 20, 8, 13, brick, 0, 4, 0);
  for (let i = 0; i < 4; i++) { const r = bx(g, 4.8, 2.4, 13, roof, -7.5 + i * 5, 8.6, 0); r.rotation.z = 0.35; }
  cyl(g, 0.9, 1.2, 14, brick, 7.5, 7, -4, 'y'); cyl(g, 0.9, 1.2, 12, brick, 4.5, 6, -4, 'y');
  bx(g, 4, 4, 0.3, mat(0x33363a), -5, 2, 6.55);
  for (let i = 0; i < 4; i++) bx(g, 2, 1.6, 0.2, GLASS, 0 + i * 2.6, 5, 6.55);
  bx(g, 20.1, 0.7, 13.1, tm, 0, 7.4, 0);
  g.userData.teamMat = tm; g.userData.stack = new THREE.Vector3(7.5, 15, -4); return g;
}
function mAAGun(team) {
  const g = new THREE.Group(), tm = teamMat(team);
  const sand = mat(0xa89a72), dark = mat(0x2d3033);
  const ring = part(g, new THREE.CylinderGeometry(4.6, 5, 1.6, 10, 1, true), sand, 0, 0.8, 0);
  ring.material = new THREE.MeshLambertMaterial({ color: 0xa89a72, side: THREE.DoubleSide });
  const t = new THREE.Group(); t.position.set(0, 0.2, 0);
  cyl(t, 1.2, 1.5, 1.4, dark, 0, 0.7, 0, 'y');
  bx(t, 1.6, 1.2, 1.8, dark, 0, 1.9, 0);
  for (const x of [-0.45, 0.45]) { const b = cyl(t, 0.12, 0.14, 5, dark, x, 3.2, 2.2); b.rotation.x = -0.6; }
  bx(t, 1.7, 0.2, 1.0, tm, 0, 2.6, -0.5);
  g.add(t); g.userData.turrets = [t];
  bx(g, 0.2, 3, 0.2, dark, 4, 1.5, -4); bx(g, 0.1, 1.2, 2, tm, 4, 2.6, -5);
  g.userData.teamMat = tm; return g;
}
function mHQ(team) {
  const g = new THREE.Group(), tm = teamMat(team);
  const wall = skin('brick', team === ALLY ? 0xbdb79c : 0x8b8881, team === ALLY ? 0x8f8a74 : 0x625f59, 0, 6), roof = skin('concrete', 0x5c5f58, 0x3e403a, 0, 8);
  bx(g, 24, 9, 16, wall, 0, 4.5, 0);
  bx(g, 25, 1, 17, roof, 0, 9.5, 0);
  bx(g, 7, 16, 7, wall, 0, 8, -2);
  bx(g, 8, 1, 8, roof, 0, 16.5, -2);
  for (let i = 0; i < 5; i++) { bx(g, 2, 2.2, 0.3, GLASS, -9 + i * 4.5, 6, 8.05); bx(g, 2, 2.2, 0.3, GLASS, -9 + i * 4.5, 2.5, 8.05); }
  cyl(g, 0.2, 0.2, 12, mat(0x2d3033), 0, 23, -2, 'y');
  bx(g, 0.2, 4, 7, tm, 0, 26.5, -5.6);
  bx(g, 24.1, 1, 16.1, tm, 0, 8.3, 0);
  g.userData.teamMat = tm; return g;
}
function mDock(team) {
  const g = new THREE.Group(), tm = teamMat(team);
  const wood = skin('planks', 0x7e684a, 0, 0, 7), dark = mat(0x2d3033);
  bx(g, 14, 1.2, 70, wood, 0, 4.4, 30);
  for (let i = 0; i < 7; i++) { bx(g, 1, 12, 1, wood, 6, -1, i * 11 - 2); bx(g, 1, 12, 1, wood, -6, -1, i * 11 - 2); }
  bx(g, 12, 6, 10, mat(0x7f7466), 0, 6, -8);
  bx(g, 12.1, 0.6, 10.1, tm, 0, 8.8, -8);
  bx(g, 1.2, 14, 1.2, dark, 4, 12, 45);
  const arm = bx(g, 1, 1, 16, dark, 4, 18.5, 50); arm.rotation.x = -0.25;
  for (let i = 0; i < 4; i++) bx(g, 3, 3, 3, mat([0x8a5a2b, 0x5c7a3a, 0x7a3a2e, 0x8a7a4a][i]), -3 + (i % 2) * 3.2, 6.5, 14 + Math.floor(i / 2) * 3.4);
  g.userData.teamMat = tm; return g;
}
function mHeli(team, d) {
  const g = new THREE.Group(), tm = teamMat(team);
  const body = airSkin(team, 6), dark = mat(0x2a2a2a);
  const c = part(g, new THREE.SphereGeometry(1.4, 8, 6), GLASS, 0, 0, 1.6); c.scale.set(1, 1, 1.3);
  bx(g, 2.2, 2.2, 3, body, 0, 0, -0.6);
  cyl(g, 0.6, 0.2, 7, body, 0, 0.4, -5.4);
  bx(g, 0.15, 1.8, 1.1, tm, 0, 1.1, -8.6);
  cyl(g, 1.1, 1.1, 0.05, PROP, 0.25, 0.9, -8.6, 'x');
  cyl(g, 0.2, 0.2, 1.3, dark, 0, 1.6, -0.4, 'y');
  cyl(g, 6, 6, 0.06, PROP, 0, 2.3, -0.4, 'y');
  const rotor = new THREE.Group(); rotor.position.set(0, 2.25, -0.4);
  bx(rotor, 12, 0.08, 0.5, dark, 0, 0, 0); bx(rotor, 0.5, 0.08, 12, dark, 0, 0, 0);
  g.add(rotor); g.userData.rotor = rotor;
  for (const x of [-1.2, 1.2]) {
    bx(g, 0.15, 0.15, 4.6, dark, x, -1.9, 0); bx(g, 0.1, 0.9, 0.1, dark, x, -1.5, 1); bx(g, 0.1, 0.9, 0.1, dark, x, -1.5, -1);
    cyl(g, 0.16, 0.16, 1.8, dark, x * 1.25, -0.8, 0.8);
  }
  bx(g, 2.25, 0.5, 3.02, tm, 0, 0.6, -0.6);
  decal(g, team, 1.1, 1.12, -0.35, -0.6, 'right'); decal(g, team, 1.1, -1.12, -0.35, -0.6, 'left');
  if (d && d.big) g.scale.setScalar(d.big);
  g.userData.teamMat = tm; return g;
}
// a downed pilot: one figure (the parachute is added by game.js while u.chute > 0)
function mPilot(team) {
  const g = new THREE.Group(), tm = teamMat(team);
  const f = figure(team === ALLY ? 0x6b5a3a : 0x5a5f52); f.position.y = 0.75; g.add(f);
  bx(g, 0.55, 0.3, 0.45, mat(0x4a3a24), 0, 1.1, -0.3);                      // the chute pack
  bx(g, 0.52, 0.12, 0.42, tm, 0, 1.45, 0);
  g.scale.setScalar(1.6); g.userData.teamMat = tm; return g;
}
// a yellow life raft with a survivor or two in it
function mRaft(team) {
  const g = new THREE.Group(), tm = teamMat(team), yel = mat(0xf2c200), dark = mat(0x8a6a00);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.42, 6, 14), yel); ring.rotation.x = Math.PI / 2; ring.scale.set(1, 1.55, 1); ring.position.y = 0.4; g.add(ring);
  bx(g, 2.2, 0.15, 3.6, dark, 0, 0.1, 0);
  for (const z of [0.7, -0.8]) { const f = figure(team === ALLY ? 0x6b5a3a : 0x5a5f52); f.position.set(0, 0.7, z); f.scale.setScalar(0.85); g.add(f); }
  const oar = bx(g, 0.1, 0.1, 2.6, dark, 1.3, 0.9, 0.6); oar.rotation.z = 0.5;
  bx(g, 0.05, 0.8, 0.6, tm, 0, 1.6, -1.7);
  g.userData.teamMat = tm; return g;
}
// a prison van: a truck with a steel cage on the back
function mPrisonVan(team) {
  const g = new THREE.Group(), tm = teamMat(team);
  const body = mat(team === ALLY ? 0x3f4a5a : 0x3a3a3a), dark = mat(0x1c1c1c), bars = mat(0x8a8f94);
  bx(g, 2.5, 0.6, 6.8, dark, 0, 0.95, 0);
  bx(g, 2.5, 1.7, 1.7, body, 0, 2.1, 1.7);
  bx(vp(g, 'cab'), 2.2, 1.0, 1.4, body, 0, 1.75, 3.1);
  bx(g, 2.3, 0.7, 0.1, GLASS, 0, 2.5, 2.57);
  const cv = vp(g, 'cover');
  bx(cv, 2.6, 0.15, 4.2, body, 0, 3.4, -1.4);
  for (const x of [-1.25, 1.25]) for (let i = 0; i < 7; i++) bx(cv, 0.1, 2.1, 0.1, bars, x, 2.3, -3.3 + i * 0.63);
  for (let i = 0; i < 5; i++) bx(cv, 0.1, 2.1, 0.1, bars, -1 + i * 0.5, 2.3, -3.45);
  bx(g, 2.7, 0.35, 0.3, mat(0xb0281e), 0, 3.15, 2.55);                       // a red stripe/light bar
  bx(g, 0.5, 0.25, 0.4, mat(0x2a5ad0), 0, 3.1, 2.0);
  decal(g, team, 0.8, 1.26, 2.0, 1.7, 'right'); decal(g, team, 0.8, -1.26, 2.0, 1.7, 'left');
  for (const z of [2.6, -1.2, -2.6]) for (const x of [-1.3, 1.3]) cyl(vp(g, wheelKey(x, z)), 0.6, 0.6, 0.5, dark, x, 0.6, z, 'x');
  g.userData.teamMat = tm; return g;
}
// a prison camp: a walled yard, a cell block and a guard tower
function mPrison(team) {
  const g = new THREE.Group(), tm = teamMat(team);
  const wall = mat(0x8a8478), dark = mat(0x3a3a36), wire = mat(0x5a5a52), roof = mat(0x5b4a3c);
  const W = 22;
  for (const s of [1, -1]) { bx(g, W, 4, 0.8, wall, 0, 2, s * W / 2); bx(g, 0.8, 4, W, wall, s * W / 2, 2, 0); }
  for (const s of [1, -1]) { bx(g, W, 0.12, 0.12, wire, 0, 4.6, s * W / 2); bx(g, 0.12, 0.12, W, wire, s * W / 2, 4.6, 0); }
  bx(g, 4, 3.4, 0.9, dark, 0, 1.7, W / 2 + 0.05);                         // the gate
  bx(g, 12, 4.5, 6, wall, -3, 2.25, -5);                                   // the cell block
  bx(g, 12.4, 0.5, 6.4, roof, -3, 4.7, -5);
  for (let i = 0; i < 5; i++) for (const s of [0, 1]) bx(g, 0.1, 1, 0.1, dark, -7.5 + i * 2.2 + s * 0.3, 3, -1.95);
  const tw = new THREE.Group(); tw.position.set(W / 2 - 1.5, 0, W / 2 - 1.5); g.add(tw);
  for (const x of [-1, 1]) for (const z of [-1, 1]) bx(tw, 0.3, 9, 0.3, roof, x, 4.5, z);
  bx(tw, 3, 0.3, 3, roof, 0, 9, 0); bx(tw, 3, 1, 0.15, roof, 0, 9.6, 1.45); bx(tw, 3.4, 0.3, 3.4, dark, 0, 11.6, 0);
  bx(tw, 0.1, 2.4, 0.1, dark, 1.6, 10.4, 1.6); bx(tw, 0.1, 2.4, 0.1, dark, -1.6, 10.4, -1.6);
  bx(g, 0.12, 6, 0.12, dark, -W / 2 + 1, 7, W / 2 - 1); bx(g, 0.1, 1.4, 2.2, tm, -W / 2 + 1, 9.2, W / 2 - 2.2);
  g.userData.teamMat = tm; return g;
}
// planes strapped together in the Hangar: a carrier plane with others mounted on top, under the belly or on the wings
function mCombo(team, d) {
  const g = new THREE.Group(), c = d.combo, base = DEFS[c.base] ? buildModel(DEFS[c.base], team) : new THREE.Group();
  g.add(base); g.userData.teamMat = base.userData.teamMat;
  if (base.userData.rotor) g.userData.rotor = base.userData.rotor;
  const bb = new THREE.Box3().setFromObject(base);
  for (const r of c.riders || []) {
    const rd = DEFS[r.id]; if (!rd) continue;
    const m = buildModel(rd, team); m.scale.multiplyScalar(r.scale || 0.8);
    const rb = new THREE.Box3().setFromObject(m), rh = (rb.max.y - rb.min.y), rw = (rb.max.x - rb.min.x);
    if (r.at === 'top') m.position.set(0, bb.max.y + rh * 0.5 - 0.3, 0);
    else if (r.at === 'belly') m.position.set(0, bb.min.y - rh * 0.5 + 0.3, 0);
    else { const s = r.at === 'left' ? 1 : -1; m.position.set(s * (bb.max.x * 0.55 + rw * 0.3), bb.min.y - rh * 0.2, -0.5); }
    m.traverse(o => { if (o.material === PROP) o.visible = false; });
    g.add(m);
    for (const s of [1, -1]) bx(g, 0.15, Math.abs(m.position.y) + 0.4, 0.15, mat(0x30302c), m.position.x * 0.5 + s * 0.6, m.position.y / 2, s * 1.2);
  }
  return g;
}
function mTruck(team) {
  const g = new THREE.Group(), tm = teamMat(team);
  const body = landSkin(team), dark = mat(0x26261f), canvas = skin('canvas', team === ALLY ? 0x8a8a62 : 0x8f8a78, 0, 0, 4);
  bx(g, 2.5, 0.6, 6.8, dark, 0, 0.95, 0);
  bx(g, 2.5, 1.7, 1.7, body, 0, 2.1, 1.7);
  bx(vp(g, 'cab'), 2.2, 1.0, 1.4, body, 0, 1.75, 3.1);
  bx(g, 2.3, 0.7, 0.1, GLASS, 0, 2.5, 2.57);
  bx(vp(g, 'cover'), 2.7, 2.0, 4.0, canvas, 0, 2.3, -1.4);
  bx(vp(g, 'cover'), 2.74, 0.45, 4.02, tm, 0, 3.0, -1.4);
  decal(g, team, 0.8, 1.26, 2.0, 1.7, 'right'); decal(g, team, 0.8, -1.26, 2.0, 1.7, 'left');
  for (const z of [2.6, -1.2, -2.6]) for (const x of [-1.3, 1.3]) cyl(vp(g, wheelKey(x, z)), 0.6, 0.6, 0.5, dark, x, 0.6, z, 'x');
  g.userData.teamMat = tm; return g;
}
function mJeep(team) {
  const g = new THREE.Group(), tm = teamMat(team);
  const body = landSkin(team), dark = mat(0x26261f);
  bx(g, 2.0, 0.8, 4.2, body, 0, 1.0, 0);
  decal(g, team, 0.9, 0, 1.81, 1.3, 'up');
  bx(g, 1.8, 0.5, 1.4, body, 0, 1.55, 1.3);
  bx(vp(g, 'screen'), 1.8, 0.7, 0.08, GLASS, 0, 2.1, 0.55);
  bx(g, 1.7, 0.12, 1.0, tm, 0, 1.83, 1.3);
  for (const z of [1.4, -1.4]) for (const x of [-1.05, 1.05]) cyl(vp(g, wheelKey(x, z)), 0.5, 0.5, 0.4, dark, x, 0.5, z, 'x');
  const d1 = figure(team === ALLY ? 0x5a6a3c : 0x6a6d60); d1.position.set(0.5, 1.9, -0.1); d1.userData.person = true; g.add(d1);
  const t = new THREE.Group(); t.position.set(0, 1.4, -1.2);
  const jg = vp(g, 'gun', t); cyl(jg, 0.08, 0.08, 1.4, dark, 0, 0.7, 0, 'y'); bx(jg, 0.25, 0.25, 0.7, dark, 0, 1.45, 0.1); cyl(jg, 0.05, 0.05, 1.6, dark, 0, 1.45, 1.1);
  const gn = figure(team === ALLY ? 0x5a6a3c : 0x6a6d60); gn.position.set(0, 0.8, -0.6); gn.userData.person = true; t.add(gn);
  g.add(t); g.userData.turrets = [t];
  g.userData.teamMat = tm; return g;
}
function mSub(team, d) {
  if (d.modern) return mModernSub(team, d);
  const g = new THREE.Group(), tm = teamMat(team), len = d.len, r = d.beam / 2;
  const hull = skin('hull', team === ALLY ? 0x4a545c : 0x3a4046, 0x4a3a2c, 3, 12), dark = mat(0x23272b);
  cyl(g, r, r, len * 0.6, hull, 0, -r * 0.3, 0);
  cyl(g, r * 0.25, r, len * 0.2, hull, 0, -r * 0.3, len * 0.4);
  cyl(g, r, r * 0.2, len * 0.2, hull, 0, -r * 0.3, -len * 0.4);
  bx(g, r * 1.1, 0.4, len * 0.8, dark, 0, r * 0.7, 0);
  bx(g, r * 0.8, r * 1.3, len * 0.14, hull, 0, r * 1.5, len * 0.03);
  bx(g, r * 0.82, 0.5, len * 0.141, tm, 0, r * 1.9, len * 0.03);
  cyl(vp(g, 'scope'), 0.15, 0.15, r * 1.0, dark, 0, r * 2.4, len * 0.05, 'y');
  bx(vp(g, 'flag'), 0.15, 2, 2.6, tm, 0, r * 0.7 + 1.6, -len * 0.4);
  for (const s of [1, -1]) bx(vp(g, 'rail'), 0.08, 0.5, len * 0.3, dark, s * r * 0.5, r * 0.95, -len * 0.2);
  const t = new THREE.Group(); t.position.set(0, r * 0.75, len * 0.18);
  const sg = vp(g, 'gun', t); bx(sg, 1, 0.9, 1.2, dark, 0, 0.45, 0); cyl(sg, 0.14, 0.14, 3, dark, 0, 0.7, 1.8);
  g.add(t); g.userData.turrets = [t]; g.userData.teamMat = tm; return g;
}
function mAirport(team) {
  // origin = control tower; the runway lies 45 units south (+z) and runs east-west
  const g = new THREE.Group(), tm = teamMat(team);
  const tarmac = mat(0x3c3f42), line = mat(0xd8d8d0), conc = mat(0x8c8c84), shed = mat(team === ALLY ? 0x6f7468 : 0x66696c), dark = mat(0x2d3033);
  bx(g, 380, 0.3, 30, tarmac, 0, 0.12, 45);
  for (let i = -8; i <= 8; i++) bx(g, 12, 0.32, 1, line, i * 21, 0.13, 45);
  bx(g, 3, 0.32, 24, line, -184, 0.13, 45); bx(g, 3, 0.32, 24, line, 184, 0.13, 45);
  bx(g, 150, 0.24, 32, conc, 0, 0.1, 16);
  bx(g, 7, 14, 7, conc, 0, 7, 0); bx(g, 9.5, 3, 9.5, GLASS, 0, 15.5, 0); bx(g, 10.5, 0.7, 10.5, tm, 0, 17.3, 0);
  cyl(g, 0.15, 0.15, 5, dark, 0, 20, 0, 'y');
  for (const x of [-42, 42]) {
    bx(g, 26, 9, 22, shed, x, 4.5, -6);
    const r = cyl(g, 13, 13, 22, shed, x, 9, -6); r.scale.y = 0.35;
    bx(g, 19, 7, 0.4, dark, x, 3.5, 5.1);
    bx(g, 26.1, 0.8, 22.1, tm, x, 8.6, -6);
  }
  cyl(g, 9, 9, 0.3, tarmac, 62, 0.14, 16, 'y');
  bx(g, 8, 0.34, 1.2, line, 62, 0.16, 16); bx(g, 1.2, 0.34, 8, line, 59, 0.16, 16); bx(g, 1.2, 0.34, 8, line, 65, 0.16, 16);
  bx(g, 0.25, 6, 0.25, dark, -80, 3, 26); bx(g, 0.2, 1, 3, tm, -80, 5.6, 27.5);
  g.userData.teamMat = tm; return g;
}
function flightDeck(team) {
  const key = 'flightdeck' + team; if (MatCache[key]) return MatCache[key];
  const t = tex(key, 128, 512, (c, w, h, R) => {
    c.fillStyle = team === ALLY ? '#39434e' : '#4b4438'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < h; y += 6) c.fillRect(0, y, w, 1);
    for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(0,0,0,${0.04 + R() * 0.08})`; c.fillRect(20 + R() * 88, R() * h, 2 + R() * 5, 20 + R() * 60); }   // tyre marks
    c.fillStyle = 'rgba(240,240,235,.85)';
    for (let y = 14; y < h - 20; y += 40) c.fillRect(62, y, 4, 24);
    c.fillRect(8, 6, 2, h - 12); c.fillRect(118, 6, 2, h - 12);
    for (let x = 22; x < 108; x += 12) { c.fillRect(x, 8, 6, 22); c.fillRect(x, h - 30, 6, 22); }
    c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 2; c.strokeRect(42, 120, 44, 50); c.strokeRect(42, 330, 44, 50);
    c.strokeStyle = 'rgba(240,210,60,.8)'; c.strokeRect(45, 123, 38, 44); c.strokeRect(45, 333, 38, 44);
  });
  return MatCache[key] = new THREE.MeshLambertMaterial({ map: t });
}
// her deck: blue-stained planks, a dashed centre line, and a big 6 at each end
function enterpriseDeck(team) {
  const key = 'cv6deck' + team; if (MatCache[key]) return MatCache[key];
  const t = tex(key, 256, 1024, (c, w, h, R) => {
    c.fillStyle = '#3b4c5e'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) { c.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${0.03 + R() * 0.06})`; c.fillRect(0, y, w, 3); }
    c.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < 90; i++) c.fillRect(40 + R() * 170, R() * h, 4 + R() * 8, 40 + R() * 90);
    c.fillStyle = 'rgba(240,240,232,.9)'; for (let y = 130; y < h - 140; y += 62) c.fillRect(w / 2 - 3, y, 6, 36); c.fillRect(16, 10, 4, h - 20); c.fillRect(w - 20, 10, 4, h - 20);
    for (let y = h * 0.55; y < h - 150; y += 34) { c.fillStyle = 'rgba(20,20,20,.45)'; c.fillRect(24, y, w - 48, 2); }          // arresting wires
    c.fillStyle = '#f2f2ea'; c.font = '900 120px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; const n = team === ALLY ? '6' : 'キ'; c.fillText(n, w / 2, h - 74); c.save(); c.translate(w / 2, 74); c.rotate(Math.PI); c.fillText(n, 0, 0); c.restore();
  });
  return MatCache[key] = new THREE.MeshLambertMaterial({ map: t });
}
function mCarrier(team, d) {
  const g = new THREE.Group(), tm = teamMat(team);
  const len = d.len, beam = d.beam, deckY = 6.6, ix = beam * 0.5, iz = d.modern ? -len * 0.16 : len * 0.06;
  const hullM = d.modern ? skin('hull', team === ALLY ? 0x8a939b : 0x7d8790, 0x5a5048, 0, 16) : shipSkin(team), sup = supSkin(team), dark = mat(0x2b2f33), edge = mat(team === ALLY ? 0x4a535d : 0x3c3f42);
  part(g, hullGeo(len, beam * 0.86, 9), [edge, hullM], 0, -3.6, 0);
  bx(g, beam * 0.84, 1.3, len * 0.86, sup, 0, 5.5, 0);                // hangar deck under the overhang
  const fd = new THREE.Mesh(new THREE.BoxGeometry(beam * 1.22, 0.7, len * 0.98), [edge, edge, flightDeck(team), edge, edge, edge]);
  fd.position.set(0, deckY - 0.35, 0); g.add(fd);
  bx(g, 3.4, 6, 24, sup, ix, deckY + 3, iz);                          // island
  bx(vp(g, 'bridge'), 3.0, 3, 12, sup, ix, deckY + 7.5, iz + 2);
  bx(vp(g, 'bridge'), 3.1, 0.9, 12.1, GLASS, ix, deckY + 8.2, iz + 2);
  bx(g, 3.45, 0.7, 24.1, tm, ix, deckY + 5.6, iz);
  if (!d.modern) cyl(vp(g, 'funnel0'), 1.3, 1.6, 6, dark, ix, deckY + 9, iz - 7, 'y');
  else { const a = bx(g, beam * 0.5, 0.72, len * 0.42, flightDeck(team), -beam * 0.3, deckY - 0.33, -len * 0.12); a.rotation.y = 0.16; }   // angled landing deck
  const cm = vp(g, 'mast'); cyl(cm, 0.2, 0.25, 12, dark, ix, deckY + 15, iz + 4, 'y');
  bx(cm, 5, 0.2, 0.2, dark, ix, deckY + 19, iz + 4); bx(cm, 3.4, 1.7, 0.2, dark, ix, deckY + 21.4, iz + 4);
  const turrets = [];
  for (const z of [iz + 17, iz - 17]) {
    const t = new THREE.Group(); t.position.set(ix, deckY, z);
    bx(t, 2.6, 1.6, 3, sup, 0, 0.8, 0);
    cyl(t, 0.14, 0.14, 3.6, dark, 0.5, 1.1, 2.6); cyl(t, 0.14, 0.14, 3.6, dark, -0.5, 1.1, 2.6);
    g.add(t); vpSet(g, 't' + turrets.length, t); turrets.push(t);
  }
  for (let i = 0; i < 5; i++) { bx(vp(g, 'tub' + i), 1.8, 1.2, 2.6, dark, -beam * 0.63, deckY - 0.5, -len * 0.36 + i * len * 0.18); cyl(vp(g, 'tub' + i), 0.08, 0.08, 2.4, dark, -beam * 0.63, deckY + 0.9, -len * 0.36 + i * len * 0.18 + 0.8); }
  for (let i = 0; i < 3; i++) {                                       // aircraft spotted aft
    const p = d.modern ? mJet(team, { twinTail: 1 }) : mFighter(team, {}); p.scale.setScalar(d.modern ? 0.7 : 0.8); p.position.set(-3.5 + (i % 2) * 6.5, deckY + 1.1, -len * 0.26 - i * 8); p.rotation.y = i % 2 ? -0.3 : 0.3;
    p.traverse(o => { if (o.material === PROP) o.visible = false; }); g.add(p); vpSet(g, 'plane' + i, p);
  }
  for (let i = 0; i < 7; i++) {
    const f = figure([0xd8c23a, 0x3a6ab0, 0xb03a3a, 0x3a8a4a][i % 4]); f.position.set((Math.random() - 0.5) * beam * 0.9, deckY + 0.75, (Math.random() - 0.3) * len * 0.6);
    f.userData.person = true; g.add(f);
  }
  cyl(g, 0.12, 0.12, 6, dark, 0, deckY + 3, -len * 0.48, 'y');
  bx(g, 0.15, 2.4, 3.8, tm, 0, deckY + 4.8, -len * 0.48 - 2);
  if (d.cv6) {                            // USS Enterprise, CV-6: wooden deck, big flat funnel, tripod mast, 5-inch guns in the corners and her number
    fd.material[2] = enterpriseDeck(team); bx(vp(g, 'funnel0'), 3.3, 7, 11, sup, ix, deckY + 8, iz - 7); bx(vp(g, 'funnel0'), 3.5, 1.2, 11.4, dark, ix, deckY + 11.8, iz - 7);
    for (const [x, z] of [[1.1, 0], [-1.1, 0], [0, -2.4]]) { const l = cyl(cm, 0.16, 0.2, 13, dark, ix + x * 0.7, deckY + 14, iz + 5 + z * 0.6, 'y'); l.rotation.set(z * -0.06, 0, -x * 0.08); }
    bx(cm, 2.6, 1.6, 2.6, sup, ix, deckY + 18.6, iz + 4.4); for (const s of [1, -1]) for (const z of [len * 0.4, len * 0.34, -len * 0.38, -len * 0.32]) { const q = vp(g, 'tub' + (s > 0 ? 1 : 0)); bx(q, 2.6, 0.8, 3.4, sup, s * beam * 0.68, deckY - 1.2, z); const b = cyl(q, 0.16, 0.2, 4, dark, s * beam * 0.72, deckY + 0.2, z, 'x'); b.rotation.z = s * 0.35; }
    for (let i = 0; i < 9; i++) for (const s of [1, -1]) bx(g, 0.2, 2.6, len * 0.05, mat(0x20262c), s * beam * 0.425, 4.4, -len * 0.32 + i * len * 0.075);      // open hangar doors
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) bx(g, 1.1, 1.1, 5, mat(0xb8bcc0), s * beam * 0.5, 3.6, -len * 0.2 + i * len * 0.1);                       // ship's boats
    for (const z of [len * 0.36, len * 0.02, -len * 0.3]) bx(g, beam * 0.42, 0.1, len * 0.055, mat(team === ALLY ? 0x4f5a64 : 0x5c5244), 0, deckY + 0.05, z);         // three lifts
  }
  g.userData.turrets = turrets; g.userData.teamMat = tm; return g;
}
// field command post that holds a capture point
function mOutpost(team) {
  const g = new THREE.Group(), tm = teamMat(team);
  const conc = skin('hull', 0x8d8a7c, 0x5a5248, 4, 9), sand = mat(0xa89a72), dark = mat(0x2d3033), tent = skin('canvas', team === ALLY ? 0x6f7450 : 0x7d7862, 0, 0, 5);
  const ring = part(g, new THREE.CylinderGeometry(13, 13.8, 2, 14, 1, true), new THREE.MeshLambertMaterial({ color: 0xa89a72, side: THREE.DoubleSide }), 0, 1, 0);
  ring.userData.keep = 1;
  bx(g, 11, 4.6, 8, conc, 0, 2.3, -1);
  bx(g, 11.6, 0.7, 8.6, conc, 0, 4.9, -1);
  bx(g, 6, 0.7, 0.3, dark, 0, 3.2, 3.05);
  bx(g, 11.1, 0.6, 8.1, tm, 0, 4.2, -1);
  for (const x of [-9, 9]) { const t = part(g, new THREE.ConeGeometry(3.4, 3.6, 4), tent, x, 1.8, 5); t.rotation.y = Math.PI / 4; }
  for (let i = 0; i < 5; i++) bx(g, 1.6, 1.3, 1.6, mat([0x6b5a3a, 0x4d5a34, 0x7a6a45][i % 3]), -8 + (i % 3) * 1.7, 0.65 + Math.floor(i / 3) * 1.3, -7);
  const t = new THREE.Group(); t.position.set(0, 5.2, -1);
  cyl(t, 1.1, 1.4, 1.2, dark, 0, 0.6, 0, 'y'); bx(t, 1.5, 1.1, 1.7, dark, 0, 1.7, 0);
  for (const x of [-0.4, 0.4]) { const b = cyl(t, 0.11, 0.13, 4.6, dark, x, 2.9, 2); b.rotation.x = -0.6; }
  g.add(t); g.userData.turrets = [t];
  cyl(g, 0.16, 0.2, 22, dark, 7.5, 11, -6, 'y'); bx(g, 3, 0.15, 0.15, dark, 7.5, 20, -6); bx(g, 2, 0.15, 0.15, dark, 7.5, 17.5, -6);   // radio mast
  cyl(g, 0.18, 0.22, 26, mat(0xd8d8d0), -7.5, 13, -5, 'y');
  bx(g, 0.2, 4.6, 8, tm, -7.5, 23.5, -9.1);                           // the flag
  g.userData.teamMat = tm; return g;
}
// armed platform on stilts that holds a capture point at sea
function mSeaFort(team) {
  const g = new THREE.Group(), tm = teamMat(team);
  const steel = skin('hull', 0x7a7f84, 0x7a4a2e, 5, 10), dark = mat(0x2d3033);
  for (const x of [-6, 6]) for (const z of [-6, 6]) { const l = cyl(g, 1.1, 1.5, 38, steel, x, -10, z, 'y'); l.userData.keep = 1; }
  bx(g, 17, 2.4, 17, steel, 0, 10, 0);
  bx(g, 17.2, 0.6, 17.2, tm, 0, 11.4, 0);
  bx(g, 9, 5, 9, steel, -2, 13.7, -2);
  bx(g, 9.1, 0.9, 9.1, GLASS, -2, 14.6, -2);
  bx(g, 10, 0.6, 10, dark, -2, 16.5, -2);
  const t = new THREE.Group(); t.position.set(5, 11.2, 5);
  cyl(t, 1.2, 1.5, 1.4, dark, 0, 0.7, 0, 'y'); bx(t, 1.6, 1.2, 1.8, dark, 0, 1.9, 0);
  for (const x of [-0.45, 0.45]) { const b = cyl(t, 0.12, 0.14, 5, dark, x, 3.2, 2.2); b.rotation.x = -0.6; }
  g.add(t); g.userData.turrets = [t];
  cyl(g, 0.18, 0.22, 16, mat(0xd8d8d0), -2, 24.5, -2, 'y');
  bx(g, 0.2, 4.2, 7, tm, -2, 30, -5.6);
  bx(g, 3, 1, 12, steel, 9.5, 6, 0); bx(g, 0.4, 9, 0.4, dark, 10.5, 2, 5);   // boat landing
  g.userData.teamMat = tm; return g;
}
// ---------- modern era: jets, a flying wing, attack helicopters, modern armour ----------
const GLOW = new THREE.MeshBasicMaterial({ color: 0xffa040 });
const MISSILE = mat(0xe4e4dc);
// grey jet paint: light grey for the US, a bluer grey for China; stealth jets are darker
function jetSkin(team, d, tile) {
  if (d.stealth) return skin('metal', team === ALLY ? 0x5d646b : 0x56606a, 0, 0, tile || 8);
  return team === ALLY ? skin('metal', 0x8e979f, 0, 0, tile || 8) : skin('splinter', 0x8b98a3, 0x76848f, 0x9aa6b0, tile || 8);
}
// a flat flying surface from its planform: pts are [x, z] pairs (z forward), extruded to thickness th
function planform(pts, th, m, tile) {
  const s = new THREE.Shape(); pts.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0], -p[1]));
  const geo = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false });
  const uv = geo.attributes.uv, T = tile || 8; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / T, uv.getY(i) / T);
  geo.rotateX(-Math.PI / 2); geo.translate(0, -th / 2, 0);
  return new THREE.Mesh(geo, m);
}
function surf(g, pts, th, m, x, y, z, tile) { const me = planform(pts, th, m, tile); me.position.set(x || 0, y || 0, z || 0); g.add(me); return me; }
// both halves of a wing or tailplane: root leading/trailing edge z, tip x, tip leading/trailing edge z
function wings(g, root, rl, rt, tip, tl, tt, th, m, y, z) {
  for (const s of [1, -1]) surf(g, [[s * root, rl], [s * tip, tl], [s * tip, tt], [s * root, rt]], th, m, 0, y, z);
}
// a fin standing up from the body: base leading/trailing z, height, top leading/trailing z; cant tilts it outward
function fin(g, bl, bt, h, tl, tt, m, x, y, cant) {
  const f = planform([[0, bl], [h, tl], [h, tt], [0, bt]], 0.16, m); f.rotation.z = Math.PI / 2 - (cant || 0); f.position.set(x || 0, y || 0, 0); g.add(f); return f;
}
function jetPod(g, r, len, m, x, y, z) {
  cyl(g, r, r * 1.1, len, m, x, y, z); cyl(g, r * 0.75, r * 0.75, 0.2, GLOW, x, y, z - len / 2 - 0.05);
  cyl(g, r * 0.8, r * 0.8, 0.2, mat(0x1c1e20), x, y, z + len / 2 + 0.02);
}
// ---------- detailed jets: one builder for every fighter, and for the planes designed in the Hangar ----------
// The finished model merges its fixed parts into one mesh per material (mergeParts), so the extra detail costs
// few draw calls. Moving parts live in groups of their own and are animated by animJet: afterburner flames, ailerons,
// all-moving tailplanes and canards, swing wings, landing gear (down on the runway) and blinking strobes.
const NOZ = new THREE.MeshPhongMaterial({ color: 0x4c4e52, specular: 0x777777, shininess: 35, flatShading: true });
const RADOME = mat(0x5f656b), MOUTH = mat(0x0e0f10), WHEEL = mat(0x171717), STRUT = mat(0xc4c8cb), SEAT = mat(0x2c2e30);
const HELMET = mat(0xe2ded2), VISOR = mat(0x1a1d22), BOMB = mat(0x55603f), POD = mat(0x6a6f62), BAY = mat(0x474d53);
const CANOPY = [new THREE.MeshPhongMaterial({ color: 0x4d7186, specular: 0xffffff, shininess: 110, transparent: true, opacity: 0.5 }),
  new THREE.MeshPhongMaterial({ color: 0x8c6c2a, specular: 0xfff0b0, shininess: 110, transparent: true, opacity: 0.62 })];
const NAVL = [0xff2a1a, 0x22ff55, 0xffffff].map(c => new THREE.MeshBasicMaterial({ color: c }));
const NAV_GEO = new THREE.SphereGeometry(0.11, 6, 4);
const FLAME = [0xff8a2a, 0xa8c8ff].map((c, i) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: i ? 0.85 : 0.65,
  blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
const FLAME_GEO = new THREE.CylinderGeometry(1, 0.05, 1, 10, 1, true); FLAME_GEO.rotateX(Math.PI / 2); FLAME_GEO.translate(0, 0, -0.5);

// merge a group's fixed meshes into one mesh per material
function mergeParts(g) {
  const by = new Map();
  for (const o of g.children) {
    if (!o.isMesh || Array.isArray(o.material) || o.userData.fx) continue;
    const k = o.material.uuid; if (!by.has(k)) by.set(k, []); by.get(k).push(o);
  }
  for (const list of by.values()) {
    if (list.length < 2) continue;
    const geos = list.map(o => { o.updateMatrix(); const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); q.applyMatrix4(o.matrix); return q; });
    const n = geos.reduce((s, q) => s + q.attributes.position.count, 0);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let i = 0;
    for (const q of geos) {
      pos.set(q.attributes.position.array, i * 3); nor.set(q.attributes.normal.array, i * 3);
      if (q.attributes.uv) uv.set(q.attributes.uv.array, i * 2);
      i += q.attributes.position.count; q.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const me = new THREE.Mesh(geo, list[0].material); me.userData = Object.assign({}, list[0].userData); g.add(me);
    for (const o of list) { g.remove(o); o.geometry.dispose(); }
  }
  return g;
}
// a body of revolution along z: prof is [radius, z] pairs from the tail forward
function lathe(g, prof, m, x, y, z, seg) {
  const geo = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), seg || 16), T = tileOf(m);
  if (T) {
    const uv = geo.attributes.uv, rm = Math.max(...prof.map(p => p[0])), len = prof[prof.length - 1][1] - prof[0][1], ku = Math.max(1, Math.round(6.283 * rm / T));
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ku, uv.getY(i) * len / T);
  }
  geo.rotateX(Math.PI / 2);
  return part(g, geo, m, x, y, z);
}
// an air-to-air missile with its fins, a bomb, a rocket pod, the pylon they hang from
function missile(g, x, y, z, len, r) {
  const m = MISSILE;
  cyl(g, r, r, len * 0.78, m, x, y, z - len * 0.11); cyl(g, 0.015, r, len * 0.22, m, x, y, z + len * 0.39);
  bx(g, r * 4.6, 0.025, len * 0.12, m, x, y, z - len * 0.42); bx(g, 0.025, r * 4.6, len * 0.12, m, x, y, z - len * 0.42);
  bx(g, r * 3.2, 0.025, len * 0.07, m, x, y, z + len * 0.2); bx(g, 0.025, r * 3.2, len * 0.07, m, x, y, z + len * 0.2);
}
function bomb(g, x, y, z, len, r) {
  cyl(g, r, r * 0.85, len * 0.6, BOMB, x, y, z - len * 0.05); cyl(g, 0.05, r, len * 0.26, BOMB, x, y, z + len * 0.38);
  cyl(g, r * 0.85, r * 0.35, len * 0.16, BOMB, x, y, z - len * 0.43);
  bx(g, r * 2.6, 0.03, len * 0.14, BOMB, x, y, z - len * 0.44); bx(g, 0.03, r * 2.6, len * 0.14, BOMB, x, y, z - len * 0.44);
}
function rocketPod(g, x, y, z, len, r) {
  cyl(g, r, r, len, POD, x, y, z); cyl(g, r * 0.8, r * 0.8, 0.05, MOUTH, x, y, z + len / 2 + 0.01);
  cyl(g, r * 0.9, r * 0.5, len * 0.2, POD, x, y, z - len * 0.6);
}
function pylon(g, x, y, z, len, m) { bx(g, 0.1, 0.34, len, m, x, y, z); }
// bubble canopy with its frames, the pilots' helmets and seat backs showing through the glass
function canopy(g, zc, L, y, w, h, seats, gold) {
  const c = part(g, new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), CANOPY[gold ? 1 : 0], 0, y, zc); c.scale.set(w, h, L / 2);
  const zs = seats === 2 ? [zc + L * 0.2, zc - L * 0.2] : [zc + L * 0.04];
  for (const z of zs) {
    part(g, new THREE.SphereGeometry(0.21, 8, 6), HELMET, 0, y + h * 0.52, z);
    bx(g, 0.3, 0.1, 0.06, VISOR, 0, y + h * 0.5, z + 0.19);
    bx(g, 0.44, 0.62, 0.12, SEAT, 0, y + h * 0.3, z - 0.3);
  }
  const frames = seats === 2 ? [zc + L * 0.36, zc] : [zc + L * 0.36];
  for (const z of frames) { const f = part(g, new THREE.TorusGeometry(1, 0.045, 4, 14, Math.PI), MOUTH, 0, y, z); f.scale.set(w * 0.99, h * (z === zc ? 1 : 0.82), 1); }
}
// an engine nozzle: dark converging petals, a hot core, and an afterburner flame that animJet stretches with the throttle
function nozzle(g, x, y, z, r, burners) {
  cyl(g, r, r * 0.84, 1.1, NOZ, x, y, z - 0.55).userData.keep = 1;
  cyl(g, r * 0.78, r * 0.78, 0.04, MOUTH, x, y, z - 1.12).userData.keep = 1;
  cyl(g, r * 0.5, r * 0.5, 0.04, GLOW, x, y, z - 1.15).userData.keep = 1;
  (g.userData.hot = g.userData.hot || []).push([x, y, z - 0.6]);
  for (const [k, m, len] of [[0.7, FLAME[0], 3.6], [0.42, FLAME[1], 2]]) {
    const f = new THREE.Mesh(FLAME_GEO, m); f.position.set(x, y, z - 1.16); f.scale.set(r * k, r * k, r * len);
    f.userData.fx = 1; f.userData.keep = 1; f.userData.len = r * len; g.add(f); burners.push(f);
  }
}
function navLight(g, i, x, y, z) { const n = new THREE.Mesh(NAV_GEO, NAVL[i]); n.position.set(x, y, z); n.userData.fx = 1; g.add(n); return n; }
// landing gear: wheels on struts under the nose and the wings, folded away once the jet leaves the runway
function gearSet(g, ud, G, yb, nose, mains, m) {
  const gr = new THREE.Group();
  const leg = (x, z, r, w) => {
    const top = yb, bot = -G + r, len = top - bot;
    cyl(gr, 0.07, 0.07, len, STRUT, x, (top + bot) / 2, z, 'y');
    cyl(gr, r, r, w, WHEEL, x, bot, z, 'x'); cyl(gr, r * 0.55, r * 0.55, w + 0.02, STRUT, x, bot, z, 'x');
    bx(gr, 0.04, len * 0.75, r * 2.6, m, x + (x >= 0 ? 0.22 : -0.22), top - len * 0.4, z);
  };
  leg(0, nose, 0.26, 0.18);
  for (const [x, z] of mains) leg(x, z, 0.36, 0.26);
  mergeParts(gr); gr.visible = false; g.add(gr); ud.gear = gr;
}
// a part fixed to a fin, given in the fin's own coordinates (x up the fin, z along the body), baked into the model
function onFin(g, f, geo, m, lx, ly, lz) { geo.translate(lx, ly, lz); f.updateMatrix(); geo.applyMatrix4(f.matrix); return part(g, geo, m); }
// the squadron code (and a coloured flash) painted on both sides of a fin
const FinMat = {};
function finMark(code, accent, ink) {
  const key = code + '|' + accent + '|' + ink; if (FinMat[key]) return FinMat[key];
  const t = tex('fin_' + key, 128, 128, c => {
    c.clearRect(0, 0, 128, 128);
    if (accent !== null) { c.fillStyle = css(accent); c.fillRect(0, 0, 128, 30); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, 30, 128, 3); }
    c.fillStyle = ink; c.font = 'bold ' + (code.length > 4 ? 30 : 40) + 'px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(code, 64, 78);
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return FinMat[key] = new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}
function finDecal(g, f, spec, bl, bt, h, tl, tt) {
  const k = 0.56, cz = ((bl + bt) / 2) * (1 - k) + ((tl + tt) / 2) * k, m = finMark(spec.code, spec.accent, spec.ink);
  const chord = ((tl - tt) * 0.6 + (bl - bt) * 0.4) * 0.82, sweep = ((tl + tt) - (bl + bt)) / 2 / h;
  for (const side of [1, -1]) {
    const geo = new THREE.PlaneGeometry(chord, h * 0.7);
    // image right runs toward the nose on both faces, image up runs up the fin, slanted back with the fin's sweep
    const X = new THREE.Vector3(0, 0, side), Y = new THREE.Vector3(1, 0, 0), N = new THREE.Vector3(0, side, 0);
    geo.applyMatrix4(new THREE.Matrix4().makeBasis(X, Y, N));
    geo.applyMatrix4(new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, sweep, 0, 1, 0, 0, 0, 0, 1));
    onFin(g, f, geo, m, h * k, side * 0.095, cz).userData.decal = true;
  }
}
// half-wing planforms [root x, root leading z, root trailing z, tip x, tip leading z, tip trailing z]
const JET_WINGS = {
  swept: { w: [0.8, 1.6, -3.0, 5.2, -2.3, -3.5], stab: [0.8, -4.8, -6.9, 3.1, -6.3, -7.2], lerx: [0.75, 4.2, 1.6, 1.4, 1.6, 1.2] },
  delta: { w: [0.8, 2.8, -4.6, 5.4, -3.7, -4.8] },
  canard: { w: [0.8, 2.6, -4.4, 5.4, -3.4, -4.7], can: [0.9, 4.6, 3.4, 2.7, 3.7, 3.05] },
  diamond: { w: [0.8, 1.8, -4.4, 5.2, -3.4, -4.6], stab: [0.8, -5.0, -7.0, 3.2, -6.7, -7.4], lerx: [0.75, 3.6, 1.6, 1.25, 1.6, 1.3] },
  swing: { swing: 1, glove: [0.9, 3.6, -1.6, 2.2, -0.6, -2.0], stab: [0.9, -4.9, -7.0, 3.3, -6.6, -7.5] },
  forward: { w: [0.8, 0.4, -3.4, 5.0, 1.5, 0.3], can: [0.9, 4.6, 3.6, 2.4, 3.9, 3.2], stab: [0.8, -5.0, -6.8, 2.6, -6.4, -7.0] }
};
// where along a half wing a station at fraction f of the span sits: x and the leading / trailing edge there
function wingAt(w, f) { return { x: lerp(w[0], w[3], f), le: lerp(w[1], w[4], f), te: lerp(w[2], w[5], f) }; }
// an all-moving surface pair (tailplanes or canards): both halves turn together about a line across the body
function movingPair(g, w, th, m, y) {
  const zm = (w[1] + w[2]) / 2, p = new THREE.Group(); p.position.set(0, y, zm); g.add(p);
  wings(p, w[0], w[1], w[2], w[3], w[4], w[5], th, m, 0, -zm); mergeParts(p); return p;
}
// spec: wing, tail ('single' | 'twin' | 'vtail' | 'none'), engines (1 | 2), intake ('chin' | 'side' | 'caret'), seats,
// arms ('aam' | 'amraam' | 'phoenix' | 'bombs' | 'gbombs' | 'rockets' | 'internal'), body (paint material), gold canopy,
// code / accent / ink for the fin markings
function buildJet(team, d, spec) {
  const g = new THREE.Group(), ud = g.userData, tm = teamMat(team), body = spec.body, burners = [], W = spec.shape || JET_WINGS[spec.wing] || JET_WINGS.swept;
  ud.jet = true; ud.burners = burners; ud.ailerons = []; ud.stabs = []; ud.canards = []; ud.strobes = []; ud.teamMat = tm;
  const twinEng = spec.engines === 2, wy = -0.15, flat = 0.9, ts = spec.tailSize || 1;
  // fuselage and radome
  lathe(g, [[0, -7.3], [0.74, -7.3], [0.86, -6.5], [0.97, -4.8], [1.02, -2.0], [1.0, 0.5], [0.92, 2.6], [0.78, 4.3], [0.6, 5.8]], body).scale.y = flat;
  lathe(g, [[0.6, 5.8], [0.5, 6.8], [0.34, 7.7], [0.15, 8.4], [0, 8.7]], spec.stealth ? body : RADOME).scale.y = flat;
  cyl(g, 0.025, 0.025, 1.3, STRUT, 0, 0, 9.3);                                         // pitot probe
  const sp = lathe(g, [[0, -6.0], [0.3, -5.6], [0.46, -3.2], [0.46, -0.6], [0.34, 1.2], [0, 1.9]], body, 0, 0.5, 0); sp.scale.set(1.15, 0.75, 1);   // dorsal spine
  if (spec.gun !== null) bx(g, 0.06, 0.14, 0.5, MOUTH, 0.74, 0.28, 3.4);              // gun port
  if (spec.gun === 'gau12') bx(g, 0.22, 0.26, 1.6, body, 0.78, 0.2, 3.1);           // a gun fairing
  if (spec.gun === 'gsh30') { bx(g, 0.24, 0.3, 1.4, body, 0.8, 0.22, 3.2); cyl(g, 0.07, 0.07, 0.6, NOZ, 0.84, 0.22, 4.1); }   // and a 30mm barrel
  if (twinEng) for (const s of [1, -1]) cyl(g, 0.64, 0.7, 5.8, body, s * 0.62, -0.08, -4.4);
  // intakes
  if (!spec.intake) { }
  else if (spec.intake === 'chin') {
    bx(g, 1.25, 0.72, 3.6, body, 0, -0.9, 1.3); bx(g, 1.08, 0.56, 0.06, MOUTH, 0, -0.9, 3.12);
    bx(g, 1.32, 0.08, 0.6, body, 0, -0.52, 2.9);
  } else for (const s of [1, -1]) {
    const tilt = spec.intake === 'caret' ? s * 0.3 : 0;
    bx(g, 0.8, 1.0, 3.6, body, s * 1.12, -0.18, 0.9).rotation.z = tilt;
    bx(g, 0.66, 0.84, 0.06, MOUTH, s * 1.12, -0.18, 2.71).rotation.z = tilt;
    if (spec.intake === 'side') bx(g, 0.05, 1.05, 1.0, body, s * 0.7, -0.18, 2.8);   // boundary-layer splitter
  }
  // canopy and crew
  const L = spec.seats === 2 ? 3.0 : 2.0, zc = spec.seats === 2 ? 3.4 : 3.8;
  if (spec.seats) canopy(g, zc, L, 0.52, 0.56, 0.62, spec.seats, spec.gold);
  else bx(g, 0.9, 0.08, 2.0, MOUTH, 0, 0.62, 3.8);                                    // an empty cockpit tub
  // wings (with ailerons), the tailplanes and foreplanes
  let tip;
  if (spec.noWing) { }
  else if (W.swing) {
    const gl = W.glove; wings(g, gl[0], gl[1], gl[2], gl[3], gl[4], gl[5], 0.22, body, wy, 0);
    ud.swing = [];
    for (const s of [1, -1]) {
      const p = new THREE.Group(); p.position.set(s * 2.0, wy, -0.9 + (W.dz || 0)); p.rotation.y = s * 0.45; p.userData.s = s; g.add(p);
      surf(p, [[0, 0.7], [s * 6.2, -0.3], [s * 6.2, -1.2], [0, -1.0]], 0.18, body);
      bx(p, 0.45, 0.22, 0.9, tm, s * 6.0, 0, -0.75);
      if (spec.wingMark !== false) decal(p, team, 1.2, s * 3.4, 0.1, -0.4, 'up');
      mergeParts(p); navLight(p, s > 0 ? 0 : 1, s * 6.25, 0, -0.75);
      ud.swing.push(p);
    }
  } else {
    const w = W.w; wings(g, w[0], w[1], w[2], w[3], w[4], w[5], 0.2, body, wy, 0); tip = w;
    for (const s of [1, -1]) {
      const a = wingAt(w, 0.55), b = wingAt(w, 0.9), ang = Math.atan2(b.te - a.te, b.x - a.x), len = (b.x - a.x) / Math.cos(ang);
      const h = new THREE.Group(); h.position.set(s * (a.x + b.x) / 2, wy, (a.te + b.te) / 2); h.rotation.y = -s * ang; g.add(h);
      const p = new THREE.Group(); p.userData.s = s; h.add(p); bx(p, len, 0.12, 0.55, body, 0, 0, -0.27); ud.ailerons.push(p);
      const t = wingAt(w, 1);
      bx(g, 0.42, 0.24, Math.max(0.8, (t.le - t.te) * 0.9), tm, s * (t.x - 0.18), wy, (t.le + t.te) / 2);
      navLight(g, s > 0 ? 0 : 1, s * (t.x + 0.06), wy, (t.le + t.te) / 2 - 0.1);
      decal(g, team, 1.3, s * lerp(w[0], w[3], 0.55), wy + 0.12, lerp((w[1] + w[2]) / 2, (w[4] + w[5]) / 2, 0.55), 'up');
    }
  }
  if (W.lerx && !spec.noWing) { const x = W.lerx; wings(g, x[0], x[1], x[2], x[3], x[4], x[5], 0.16, body, wy + 0.08, 0); }
  const stab = spec.stab === undefined ? (spec.tail !== 'none' && W.stab) : spec.stab && (W.stab || JET_WINGS.swept.stab);
  const can = spec.canard === undefined ? W.can : spec.canard && JET_WINGS.canard.can.map((v, i) => i === 1 || i === 2 || i === 4 || i === 5 ? v + (spec.canZ || 0) : v);
  if (stab) ud.stabs.push(movingPair(g, stab, 0.14, body, 0));
  if (can) ud.canards.push(movingPair(g, can, 0.13, body, 0.22));
  // fins: team-coloured caps, squadron markings, a white light on top
  const FINS = { single: [[0, 0.55, 0, -3.4, -6.9, 3.1, -5.9, -7.2]], twin: [[0.9, 0.4, 0.38, -3.8, -6.6, 2.7, -5.6, -7.1], [-0.9, 0.4, -0.38, -3.8, -6.6, 2.7, -5.6, -7.1]],
    vtail: [[0.7, 0.35, 0.72, -4.0, -6.8, 2.6, -6.0, -7.3], [-0.7, 0.35, -0.72, -4.0, -6.8, 2.6, -6.0, -7.3]] }[spec.tail] || [];
  FINS.forEach(([x, y, cant, bl, bt, h, tl, tt], i) => {
    if (ts !== 1) { h *= ts; tl = bl + (tl - bl) * ts; tt = bt + (tt - bt) * ts; bl = bt + (bl - bt) * ts; }
    const f = fin(g, bl, bt, h, tl, tt, body, x, y, cant);
    onFin(g, f, new THREE.BoxGeometry(0.26, 0.2, tl - tt + 0.06), tm, h - 0.1, 0, (tl + tt) / 2);
    finDecal(g, f, spec, bl, bt, h, tl, tt);
    if (i === 0) { const v = new THREE.Vector3(h - 0.05, 0, tt - 0.05); f.updateMatrix(); v.applyMatrix4(f.matrix); navLight(g, 2, v.x, v.y, v.z); }
  });
  if (spec.tail === 'twin') for (const s of [1, -1]) bx(g, 0.05, 0.55, 1.7, body, s * 0.72, -0.98, -5.4);   // ventral strakes
  // engines
  if (!spec.noEngine) for (const x of twinEng ? [0.62, -0.62] : [0]) nozzle(g, x, twinEng ? -0.08 : 0, -7.3, twinEng ? 0.6 : 0.68, burners);
  if (spec.burn) for (const f of burners) f.userData.len *= spec.burn;
  if (spec.armour) for (const s of [1, -1]) {                                       // bolted-on armour plates round the cockpit and engines
    const x = s * (twinEng ? 1.3 : 1.0), dark = mat(0x4a4e52);
    bx(g, 0.1, 0.62, 2.4, dark, x, 0.05, 2.0); if (spec.armour === 'hvy') { bx(g, 0.1, 0.7, 3.0, dark, x, 0.0, -2.2); bx(g, 0.9, 0.1, 2.6, dark, s * 0.45, -0.95, 0.4); }
  }
  // weapons: wingtip rails, wing pylons, belly stations; stealth jets carry theirs inside, behind bay doors
  const arms = spec.arms;
  if (arms === 'internal') { bx(g, 1.3, 0.04, 4.2, BAY, 0, -0.93, -0.6); for (const s of [1, -1]) bx(g, 0.04, 0.05, 4.2, MOUTH, s * 0.66, -0.94, -0.6); }
  else {
    if (tip) for (const s of [1, -1]) { const t = wingAt(tip, 1); missile(g, s * (t.x + 0.14), wy, (t.le + t.te) / 2 + 0.3, 2.3, 0.095); }
    const stations = tip ? [0.42, 0.7].map(f => wingAt(tip, f)) : [];
    stations.forEach((st, i) => {
      for (const s of [1, -1]) {
        const x = s * st.x, z = (st.le + st.te) / 2 + 0.25, y = wy - 0.62;
        pylon(g, x, wy - 0.27, z, Math.max(0.9, (st.le - st.te) * 0.6), body);
        if (arms === 'aam') missile(g, x, y, z, 2.8, 0.12);
        else if (arms === 'amraam') missile(g, x, y, z, 3.3, 0.14);
        else if (arms === 'phoenix') { if (!i) missile(g, x, y - 0.06, z, 3.7, 0.2); else missile(g, x, y, z, 2.6, 0.1); }
        else if (arms === 'bombs') bomb(g, x, y - 0.06, z, 2.5, 0.27);
        else if (arms === 'gbombs') { if (!i) bomb(g, x, y - 0.12, z, 3.3, 0.36); else missile(g, x, y, z, 2.6, 0.1); }
        else if (arms === 'rockets') rocketPod(g, x, y - 0.04, z, 2.1, 0.32);
      }
    });
    if (W.swing || arms === 'amraam' || arms === 'phoenix')                         // belly stations
      for (const s of [1, -1]) for (const z of W.swing ? [1.2, -2.6] : [-1.2]) missile(g, s * 0.55, -1.08, z, arms === 'phoenix' ? 3.5 : 3.1, arms === 'phoenix' ? 0.19 : 0.13);
    if (arms === 'gbombs') { cyl(g, 0.17, 0.17, 2.0, POD, -0.95, -0.85, 1.0); part(g, new THREE.SphereGeometry(0.17, 8, 6), VISOR, -0.95, -0.85, 2.0); }   // targeting pod
  }
  // markings and lights
  const sideX = twinEng ? 1.3 : 1.0;
  decal(g, team, 0.9, sideX, 0.05, -3.6, 'right'); decal(g, team, 0.9, -sideX, 0.05, -3.6, 'left');
  ud.strobes.push(navLight(g, 0, 0, 0.95, -2.6), navLight(g, 0, 0, -0.95, -1.6));
  gearSet(g, ud, (d.gear || 1.5) / (d.big || 1), -0.55, 5.2, twinEng || W.swing ? [[1.3, -1.7], [-1.3, -1.7]] : [[1.15, -1.5], [-1.15, -1.5]], body);
  splitAir(g, 1.45, -5.3, 1.5);
  mergeParts(g);
  if (d.big) g.scale.setScalar(d.big);
  return g;
}
// fin codes for the built-in jets: unit letters and a serial for the Americans, a five-digit number in red for China
const JET_CODES = { spitfire: 'WW', mustang: 'NK', p38: 'HL', f14: 'AJ', f15: 'SJ', f22: 'FF', ju88: 'JH' };
function jetCode(d, team) {
  let h = 7; for (const ch of d.id || 'deck') h = h * 31 + ch.charCodeAt(0) | 0; h = Math.abs(h);
  return team === ALLY ? (JET_CODES[d.id] || 'AF') + ' ' + (100 + h % 800) : String(10000 + h % 89999);
}
// fighter jet. d.twinTail: two canted fins; d.canard: foreplanes, no tailplane; d.stealth: dark, angular, missiles inside;
// d.raptor: the F-22's diamond wing. Single-tail jets get the F-16's chin intake.
function mJet(team, d) {
  const stealth = !!d.stealth, raptor = d.raptor && team === ALLY, twin = !!(d.twinTail || stealth);
  return buildJet(team, d, {
    wing: d.canard || stealth && team === AXIS ? 'canard' : stealth ? 'diamond' : 'swept',
    tail: twin ? 'twin' : 'single', engines: stealth && !raptor && team === ALLY ? 1 : twin ? 2 : 1,
    intake: stealth ? 'caret' : twin ? 'side' : 'chin', seats: d.crew >= 2 ? 2 : 1, stealth, gold: stealth,
    arms: stealth ? 'internal' : d.role === 'bomber' ? 'bombs' : 'aam', body: jetSkin(team, d),
    code: jetCode(d, team), accent: null, ink: team === ALLY ? (stealth ? 'rgba(20,22,24,.55)' : 'rgba(30,34,38,.8)') : '#c81e1e'
  });
}
// paint schemes and accent colours offered in the Hangar
const JET_PAINT = {
  grey: () => skin('metal', 0x8e979f, 0, 0, 8), dark: () => skin('metal', 0x5d646b, 0, 0, 8), navy: () => skin('metal', 0x5b6e82, 0, 0, 8),
  black: () => skin('metal', 0x2a2d31, 0, 0, 8), desert: () => skin('camo', 0xc4ab7c, 0x9b7d50, 0xd9c69e, 8), jungle: () => skin('camo', 0x5d6b45, 0x45523a, 0x2f3a26, 8),
  arctic: () => skin('splinter', 0xe4e8ec, 0xb4bcc4, 0x8c96a0, 8), tiger: () => skin('splinter', 0xd8892a, 0x26221e, 0xe9a948, 8),
  aggressor: () => skin('splinter', 0x86a4c2, 0x3f5f88, 0xc8d2dc, 8), red: () => skin('splinter', 0xb03a2e, 0x6e2620, 0xd8d0c0, 8)
};
const DARK_PAINT = { dark: 1, black: 1, jungle: 1, red: 1, navy: 1 };
// ---------- jets built in the Hangar Workshop (d.cj is the design; see customjets.js) ----------
// Each part is drawn in its own frame (stack parts along +y, surface parts with +y out of the surface and +z forward),
// then placed by its matrix. In battle the parts are baked into one model and merged like any other jet.
const ARMOUR = mat(0x4a4e52);
function lathY(g, prof, m) { const me = lathe(g, prof.map(p => [p[0], p[1]]), m, 0, 0, 0, 14); me.geometry.rotateX(-Math.PI / 2); return me; }
function wingMesh(g, shape, m) {
  const me = planform(shape, 0.2, m);                       // span along x, chord along z, thickness along y ...
  me.geometry.applyMatrix4(new THREE.Matrix4().set(0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1));   // ... turned to span y, thickness x
  g.add(me); return me;
}
function flameAt(g, burners, y, r, len) {
  for (const [k, m, l] of [[0.7, FLAME[0], 3.6 * len], [0.42, FLAME[1], 2 * len]]) {
    const f = new THREE.Mesh(FLAME_GEO, m); f.position.set(0, y, 0); f.rotation.x = Math.PI / 2; f.scale.set(r * k, r * k, r * l);
    f.userData.fx = 1; f.userData.keep = 1; f.userData.len = r * l; g.add(f); burners.push(f);
  }
}
// one part of a Workshop jet, in its own frame. o: { body, tm, burners, stealth, code, accent, ink, fin (draw the fin code) }
function jetPartMesh(p, o) {
  const D = JET_KITBY[p.t], g = new THREE.Group(), body = o.body, L = D.len;
  if (D.root) {
    lathY(g, [[0.95, 0], [0.95, L * 0.35], [0.88, L * 0.7], [0.75, L]], body);
    const Lc = D.seats === 2 ? 3.2 : 2.1, yc = L * 0.62, c = new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    c.rotateX(Math.PI / 2); c.scale(0.56, Lc / 2, 0.62); c.translate(0, yc, 0.62); part(g, c, CANOPY[o.stealth ? 1 : 0]);
    for (const y of D.seats === 2 ? [yc + Lc * 0.2, yc - Lc * 0.2] : [yc]) { part(g, new THREE.SphereGeometry(0.21, 8, 6), HELMET, 0, y, 1.0); bx(g, 0.44, 0.12, 0.6, SEAT, 0, y - 0.32, 0.9); }
    const f = part(g, new THREE.TorusGeometry(1, 0.045, 4, 14, Math.PI), MOUTH, 0, yc + Lc * 0.36, 0.62); f.rotation.x = Math.PI / 2; f.rotation.z = Math.PI / 2; f.scale.set(0.62, 0.56, 1);
  } else if (D.stack && D.end === 'base' && !D.thrust) {                                       // noses
    lathY(g, D.id === 'needle' ? [[0.75, 0], [0.55, L * 0.4], [0.3, L * 0.8], [0, L]] : [[0.75, 0], [0.62, L * 0.35], [0.4, L * 0.72], [0, L]], o.stealth || D.id === 'needle' ? body : RADOME);
    cyl(g, 0.025, 0.025, 1.2, STRUT, 0, L + 0.5, 0, 'y');
  } else if (D.stack && D.thrust) {                                                             // engines
    const xs = D.twin ? [0.52, -0.52] : [0], r = D.twin ? 0.5 : 0.66;
    if (D.twin) { lathY(g, [[0.95, 0], [0.95, L * 0.5], [0.85, L]], body).scale.x = 1.25; }
    else lathY(g, [[0.95, 0], [0.9, L * 0.5], [0.72, L]], body);
    for (const x of xs) {
      cyl(g, r * 0.84, r, 1.1, NOZ, x, L + 0.5, 0, 'y'); cyl(g, r * 0.78, r * 0.78, 0.04, MOUTH, x, L + 1.07, 0, 'y'); cyl(g, r * 0.5, r * 0.5, 0.04, GLOW, x, L + 1.1, 0, 'y');
      const before = o.burners.length; flameAt(g, o.burners, L + 1.12, r, D.burn ? 1 : 0.55);
      for (const f of o.burners.slice(before)) f.position.x = x;
    }
  } else if (D.stack) {                                                                         // fuselage sections
    cyl(g, D.r1, D.r0, L, body, 0, L / 2, 0, 'y');
    if (D.bay) { bx(g, 1.2, L * 0.8, 0.04, BAY, 0, L / 2, -0.94); for (const x of [0.6, -0.6]) bx(g, 0.04, L * 0.8, 0.05, MOUTH, x, L / 2, -0.95); }
  } else if (D.wing) {
    const S = WING_SHAPES[D.wing]; wingMesh(g, S, body);
    if (o.fin) {                                                                                 // the squadron code on a fin
      const m = finMark(o.code, o.accent, o.ink), ch = ((S[0][1] - S[3][1]) * 0.4 + (S[1][1] - S[2][1]) * 0.6) * 0.8, h = S[1][0] * 0.55, cz = (S[0][1] + S[3][1] + S[1][1] + S[2][1]) / 4;
      for (const side of [1, -1]) {
        const geo = new THREE.PlaneGeometry(ch, h);
        geo.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -side), new THREE.Vector3(0, 1, 0), new THREE.Vector3(side, 0, 0)));
        const me = part(g, geo, m, side * 0.11, S[1][0] * 0.55, cz); me.userData.decal = true;
      }
    }
  } else if (D.thrust) {                                                                         // engine pods
    bx(g, 0.12, 0.5, 1.8, body, 0, 0.25, 0);
    cyl(g, 0.55, 0.6, 3.6, body, 0, 0.95, -0.2); cyl(g, 0.45, 0.45, 0.05, MOUTH, 0, 0.95, 1.62);
    cyl(g, 0.5, 0.42, 0.9, NOZ, 0, 0.95, -2.45);
    const before = o.burners.length; flameAt(g, o.burners, 0, 0.45, D.burn ? 1 : 0.55);
    for (const f of o.burners.slice(before)) { f.rotation.x = 0; f.position.set(0, 0.95, -2.9); }
  } else if (D.intake) {
    bx(g, 0.9, 0.72, 3.2, body, 0, 0.36, 0); bx(g, 0.74, 0.56, 0.06, MOUTH, 0, 0.38, 1.62); bx(g, 0.96, 0.08, 0.6, body, 0, 0.74, 1.4);
  } else if (D.gun) {
    const big = D.id === 'gsh30' ? 1.3 : D.id === 'gau12' ? 1.15 : 1;
    bx(g, 0.34 * big, 0.3 * big, 1.8 * big, body, 0, 0.17 * big, 0);
    if (D.id === 'gau12') for (const a of [0, 2.1, 4.2]) cyl(g, 0.035, 0.035, 0.8, NOZ, Math.cos(a) * 0.07, 0.22 + Math.sin(a) * 0.07, 1.3);
    else cyl(g, 0.05 * big, 0.05 * big, 0.7 * big, NOZ, 0, 0.2 * big, 1.1 * big + 0.2);
  } else if (D.id === 'armour') {
    bx(g, 1.6, 0.12, 2.6, ARMOUR, 0, 0.06, 0);
    for (const x of [-0.6, 0.6]) for (const z of [-1.1, 1.1]) part(g, new THREE.SphereGeometry(0.06, 5, 4), STRUT, x, 0.13, z);
  } else if (D.arms) {
    const y = 0.32 + D.rad;
    bx(g, 0.1, 0.34, Math.max(0.8, D.len * 0.35), body, 0, 0.17, 0);
    if (D.arms === 'bombs' || D.arms === 'gbombs') bomb(g, 0, y, 0, D.len, D.rad);
    else if (D.arms === 'rockets') rocketPod(g, 0, y, 0, D.len, D.rad);
    else missile(g, 0, y, 0, D.len, D.rad);
  }
  return g;
}
// what jetPartMesh needs from a design
function jetLook(j, team) {
  const paint = JET_PAINT[j.paint] ? j.paint : 'grey';
  return { body: JET_PAINT[paint](), tm: teamMat(team), stealth: !!j.stealth, code: (j.code || 'CJ 01').slice(0, 6), accent: j.accentHex !== undefined ? j.accentHex : (JET_ACCENTS.find(a => a.id === j.accent) || {}).hex,
    ink: DARK_PAINT[paint] ? '#ececec' : '#22262a' };
}
function mCustomJet(team, d) {
  const j = d.cj, s = jetStats(j), g = new THREE.Group(), ud = g.userData, o = jetLook(j, team), burners = [];
  o.burners = burners;
  ud.jet = true; ud.burners = burners; ud.ailerons = []; ud.stabs = []; ud.canards = []; ud.strobes = []; ud.teamMat = o.tm; ud.hot = [];
  // each part is a group of its own (its meshes baked into model space), inside the group of the part it's stuck to,
  // so a part shot off in battle (damageView in game.js) takes everything on it along
  const cz = (s.lo.z + s.hi.z) / 2, shift = new THREE.Matrix4().makeTranslation(0, 0, -cz), parts = ud.cjParts = {};
  for (const p of j.parts) {
    o.fin = s.finBig && s.finBig.p.k === p.k;
    const pg = jetPartMesh(p, o), M = shift.clone().multiply(jetPM(p)), grp = new THREE.Group();
    for (const c of pg.children.slice()) { c.applyMatrix4(M); grp.add(c); }
    grp.userData.k = p.k; parts[p.k] = grp;
  }
  for (const p of j.parts) (parts[p.p] || g).add(parts[p.k]);
  for (const f of burners) { f.userData.len = f.scale.z; ud.hot.push(f.position.toArray()); }
  ud.hot = ud.hot.filter((h, i) => i % 2 === 0);
  // roundels on the biggest wings, lights on their tips and on the spine
  for (const w of [s.wingL, s.wingR]) if (w) {
    const c = w.p._c, wg = parts[w.p.k], tip = jetBox(w.p);
    decal(wg, team, Math.min(2.2, 0.6 + w.a * 0.07), c.x, c.y + 0.14, c.z - cz, 'up');
    const far = tip.c.clone().addScaledVector(tip.ax[1], tip.h[1] * 0.95);
    navLight(wg, w === s.wingL ? 0 : 1, far.x, far.y, far.z - cz);
  }
  ud.strobes.push(navLight(g, 0, 0, 1.0, s.com.z - cz), navLight(g, 0, 0, -1.0, s.com.z - cz + 1));
  gearSet(g, ud, (d.gear || 1.9), -0.75, Math.min(s.hi.z - cz - 2.5, 4.5), [[1.3, s.com.z - cz - 1], [-1.3, s.com.z - cz - 1]], o.body);
  for (const k in parts) mergeParts(parts[k]);
  return g;
}
// all the moving parts of a jet, every frame. u needs speed, roll, pitch, takeoff and id.
function animJet(u, v, ud, d, dt, t) {
  if (!ud.jet) return;
  const k = Math.max(0, Math.min(1.25, u.speed / (d.speed || 1)));
  for (const f of ud.burners) { f.visible = k > 0.15; f.scale.z = f.userData.len * (0.25 + k * k * 0.85) * (0.86 + Math.random() * 0.28); }
  const roll = Math.max(-1, Math.min(1, u.roll || 0));
  for (const a of ud.ailerons) a.rotation.x = a.userData.s * roll * 0.45;
  if (ud.stabs.length || ud.canards.length) {
    const pr = dt > 0 && v.lp !== undefined ? Math.max(-1, Math.min(1, (u.pitch - v.lp) / dt)) : 0; v.lp = u.pitch;
    v.pr = (v.pr || 0) + (pr - (v.pr || 0)) * Math.min(1, dt * 6);
    for (const s of ud.stabs) s.rotation.x = v.pr * 0.5 - roll * 0.05;
    for (const s of ud.canards) s.rotation.x = -v.pr * 0.5;
  }
  if (ud.swing) { const sw = 0.3 + 0.75 * Math.max(0, Math.min(1, (k - 0.55) / 0.45)); for (const w of ud.swing) w.rotation.y += (w.userData.s * sw - w.rotation.y) * Math.min(1, dt * 1.5); }
  if (ud.gear) ud.gear.visible = !!u.takeoff;
  const on = (t + (u.id || 0) * 0.37) % 1.3 < 0.09; for (const s of ud.strobes) s.visible = on;
}
// stealth flying wing (B-2 / H-20)
function mFlyingWing(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), body = skin('metal', team === ALLY ? 0x3f454b : 0x4a535b, 0, 0, 14), dark = mat(0x1d1f22);
  surf(g, [[0, 10], [18, -4], [17, -6.5], [11.5, -3.6], [6, -7.2], [0, -4], [-6, -7.2], [-11.5, -3.6], [-17, -6.5], [-18, -4]], 1.1, body, 0, 0, 0, 14);
  const hump = part(g, new THREE.SphereGeometry(2.6, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), body, 0, 0.4, 2); hump.scale.set(1.5, 0.6, 3);
  for (const s of [1, -1]) { const k = part(g, new THREE.SphereGeometry(1.1, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), body, s * 3.6, 0.4, 0.5); k.scale.set(1, 0.6, 3.2); }
  bx(g, 2.4, 0.45, 1.2, mat(0x2b3a48), 0, 1.75, 6.6);
  for (const s of [1, -1]) bx(g, 2.2, 0.12, 0.7, dark, s * 3.6, 0.6, -3.6);
  for (const s of [1, -1]) bx(g, 2.2, 1.14, 1.3, tm, s * 17.2, 0, -5.1);
  for (const s of [1, -1]) decal(g, team, 2.6, s * 10, 0.6, -2.6, 'up');
  g.scale.setScalar(d && d.big || 1.05);
  g.userData.teamMat = tm; return g;
}
// swept-wing heavy jet bomber (B-1B / H-6K)
function mJetBomber(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), body = jetSkin(team, { stealth: d.stealth }, 13), dark = mat(0x26282b);
  cyl(g, 1.5, 1.7, 22, body, 0, 0, 0);
  cyl(g, 0.1, 1.5, 7, body, 0, 0.1, 14.5);
  cyl(g, 1.7, 0.6, 8, body, 0, 0.2, -15);
  bx(g, 2.2, 0.6, 2.4, GLASS, 0, 1.2, 11.5);
  wings(g, 1.4, 5, -1.5, 15, -6, -8.2, 0.4, body, 0.6, 0);
  wings(g, 0.4, -13.5, -18, 7, -17.5, -19.4, 0.3, body, 1.8, 0);
  fin(g, -11, -18.5, 6, -16.5, -19.6, body, 0, 1.2, 0);
  bx(g, 0.2, 1.6, 2.6, tm, 0, 6.6, -17.6);
  for (const s of [1, -1]) bx(g, 1.2, 0.42, 2.4, tm, s * 14.6, 0.6, -7.2);
  const pods = d.engines === 2 ? [3.2] : [2.6, 4.6];
  for (const s of [1, -1]) for (const x of pods) jetPod(g, 0.75, 5, dark, s * x, -0.9, -4.5);
  for (const s of [1, -1]) decal(g, team, 3, s * 8, 1.05, -3.5, 'up');
  decal(g, team, 2, 1.62, 0, -6, 'right'); decal(g, team, 2, -1.62, 0, -6, 'left');
  if (d.big) g.scale.setScalar(d.big);
  g.userData.teamMat = tm; return g;
}
// A-10 Warthog: straight wing, engines high on the tail, twin fins, big gun in the nose
function mA10(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), body = skin('metal', team === ALLY ? 0x6c747a : 0x7f8b94, 0, 0, 10), dark = mat(0x26282b);
  cyl(g, 1.0, 1.1, 11, body, 0, 0, 0.5);
  cyl(g, 0.5, 1.0, 2.6, body, 0, -0.1, 7.3);
  cyl(g, 0.12, 0.12, 1.6, dark, 0, -0.35, 9.2);
  cyl(g, 1.1, 0.4, 5, body, 0, 0.1, -7.4);
  const can = part(g, new THREE.SphereGeometry(0.7, 10, 6), GLASS, 0, 0.95, 4.6); can.scale.set(1, 0.9, 1.5);
  wings(g, 0.9, 2.4, -0.6, 9.5, 1.6, -0.2, 0.3, body, -0.4, 0);
  for (const s of [1, -1]) { jetPod(g, 0.95, 3.6, body, s * 1.9, 1.35, -4.2); bx(g, 0.4, 0.9, 1.4, body, s * 1.4, 0.75, -4.2); }
  wings(g, 0.3, -7.2, -9.4, 3.6, -8.4, -9.4, 0.2, body, 0.3, 0);
  for (const s of [1, -1]) { fin(g, -7.8, -9.6, 3.2, -8.6, -9.8, body, s * 3.6, -0.8, 0); bx(g, 0.24, 0.8, 1.4, tm, s * 3.6, 2.05, -9.2); }
  for (const s of [1, -1]) for (const x of [3.2, 5.4, 7.4]) cyl(g, 0.28, 0.28, 2.4, x > 5 ? MISSILE : dark, s * x, -0.85, 0.6);
  for (const s of [1, -1]) decal(g, team, 1.6, s * 6, -0.2, 0.6, 'up');
  decal(g, team, 1.2, 1.1, 0, -2.6, 'right'); decal(g, team, 1.2, -1.1, 0, -2.6, 'left');
  if (d.big) g.scale.setScalar(d.big);
  g.userData.teamMat = tm; return g;
}
// big jet: C-17 / Y-20 transport (high wing, T-tail, four engines) or P-8 patrol plane (low wing, two engines)
function mJetliner(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), body = skin('metal', team === ALLY ? 0x7b848c : 0x87929b, 0, 0, 13), dark = mat(0x26282b);
  const r = d.highWing ? 2.1 : 1.5, L = d.highWing ? 22 : 20;
  cyl(g, r, r, L, body, 0, 0, 0);
  const n = part(g, new THREE.SphereGeometry(r, 10, 7), body, 0, 0, L / 2); n.scale.z = 1.6;
  cyl(g, r, 0.5, 8, body, 0, d.highWing ? 0.6 : 0.3, -L / 2 - 4);
  bx(g, r * 1.1, 0.5, 1, GLASS, 0, r * 0.55, L / 2 + 1.6);
  const wy = d.highWing ? r * 0.9 : -r * 0.6;
  wings(g, r * 0.8, 4, -2, 15, -3.6, -5.6, 0.4, body, wy, 0);
  for (const s of [1, -1]) bx(g, 1.2, 0.42, 2, tm, s * 14.6, wy, -4.6);
  for (const s of [1, -1]) for (const x of d.engines === 4 ? [5, 9.5] : [5.5]) {
    jetPod(g, 0.85, 4, dark, s * x, wy - 1.3, 1.4 - x * 0.35); bx(g, 0.3, 0.9, 2, dark, s * x, wy - 0.6, 0.8 - x * 0.35);
  }
  const fh = d.highWing ? 6 : 5;
  fin(g, -L / 2 - 1.5, -L / 2 - 7.6, fh, -L / 2 - 6, -L / 2 - 8.4, body, 0, 0.8, 0);
  if (d.highWing) wings(g, 0.1, -L / 2 - 5.4, -L / 2 - 8.2, 6, -L / 2 - 7.4, -L / 2 - 8.6, 0.3, body, 0.8 + fh, 0);
  else wings(g, 0.4, -L / 2 - 3.8, -L / 2 - 7.2, 6, -L / 2 - 6.6, -L / 2 - 7.8, 0.3, body, 0.5, 0);
  bx(g, 0.22, 1.6, 2.6, tm, 0, 0.8 + fh - 0.6, -L / 2 - 6.9);
  for (const s of [1, -1]) decal(g, team, 3, s * 9, wy + 0.25, -2.5, 'up');
  decal(g, team, 2, r + 0.02, 0, -5, 'right'); decal(g, team, 2, -r - 0.02, 0, -5, 'left');
  if (d.big) g.scale.setScalar(d.big);
  g.userData.teamMat = tm; return g;
}
// attack helicopter (Apache / Z-10): slim body, two-seat stepped canopy, stub wings with rocket pods, four blades
function mAttackHeli(team) {
  const g = new THREE.Group(), tm = teamMat(team), body = team === ALLY ? skin('camo', 0x4a5040, 0x3e4436, 0x555c48, 6) : skin('splinter', 0x7d8a8e, 0x66747a, 0x8f9a9e, 6), dark = mat(0x222426);
  bx(g, 1.5, 1.8, 5.2, body, 0, 0, 0);
  cyl(g, 0.4, 0.75, 2.2, body, 0, -0.2, 3.6);
  bx(g, 1.3, 0.8, 1.6, GLASS, 0, 0.7, 2.4); bx(g, 1.3, 0.8, 1.6, GLASS, 0, 1.15, 0.9);
  for (const s of [1, -1]) cyl(g, 0.55, 0.55, 2.2, body, s * 1.05, 0.8, -0.6);
  cyl(g, 0.55, 0.3, 7.4, body, 0, 0.3, -6.2);
  fin(g, -9.0, -10.4, 2.4, -9.8, -10.8, body, 0, 0.3, 0);
  wings(g, 0.1, -9.2, -10.2, 1.6, -9.4, -10.2, 0.12, body, 0, 0);
  cyl(g, 1.1, 1.1, 0.05, PROP, 0.3, 1.6, -10.2, 'x');
  cyl(g, 0.08, 0.08, 1.4, dark, 0, -1.15, 3.4); bx(g, 0.4, 0.4, 0.5, dark, 0, -0.95, 3.0);   // chin gun
  for (const s of [1, -1]) {
    bx(g, 2.2, 0.18, 1.0, body, s * 1.8, -0.1, 0.2);
    cyl(g, 0.32, 0.32, 1.6, dark, s * 2.2, -0.55, 0.3); cyl(g, 0.32, 0.32, 1.6, dark, s * 2.85, -0.55, 0.3);
    for (const z of [1.6, -1.6]) cyl(g, 0.24, 0.24, 0.5, dark, s * 1.0, -1.25, z, 'x');
  }
  cyl(g, 0.22, 0.22, 1.1, dark, 0, 1.4, -0.3, 'y');
  cyl(g, 6.2, 6.2, 0.06, PROP, 0, 2.05, -0.3, 'y');
  const rotor = new THREE.Group(); rotor.position.set(0, 2.0, -0.3);
  bx(rotor, 12.4, 0.08, 0.5, dark, 0, 0, 0); bx(rotor, 0.5, 0.08, 12.4, dark, 0, 0, 0);
  g.add(rotor); g.userData.rotor = rotor;
  bx(g, 1.52, 0.45, 2.2, tm, 0, 0.5, -1.6);
  decal(g, team, 1.0, 0.76, -0.3, -1.6, 'right'); decal(g, team, 1.0, -0.76, -0.3, -1.6, 'left');
  g.userData.teamMat = tm; return g;
}
// modern armour. kind: 'mbt' main battle tank, 'ifv' infantry fighting vehicle, 'spg' self-propelled howitzer
function mModernTank(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), dark = mat(0x26261f), tr = trackSkin();
  const body = team === ALLY ? skin('camo', 0xa89a72, 0x8f8360, 0xb6a985, 6) : skin('splinter', 0x5f6e45, 0x4a5838, 0x76804f, 6);
  const kind = d.kind || 'mbt', hh = kind === 'mbt' ? 0.95 : 1.5;
  bx(g, 3.5, hh, 6.8, body, 0, 0.6 + hh / 2 + 0.2, -0.1);
  const glacis = bx(g, 3.5, 0.2, 1.6, body, 0, 0.8 + hh - 0.05, 3.7); glacis.rotation.x = 0.45;
  bx(vp(g, 'trackL'), 0.9, 1.0, 7.2, tr, 1.75, 0.5, 0); bx(vp(g, 'trackR'), 0.9, 1.0, 7.2, tr, -1.75, 0.5, 0);
  for (const x of [-1.78, 1.78]) for (let i = 0; i < 7; i++) cyl(vp(g, x > 0 ? 'trackL' : 'trackR'), 0.38, 0.38, 0.9, dark, x, 0.4, -2.9 + i * 0.97, 'x');
  for (const s of [1, -1]) bx(vp(g, s > 0 ? 'skirtL' : 'skirtR'), 0.12, 0.7, 6.6, body, s * 2.24, 1.0, 0);       // side skirts
  decal(g, team, 0.9, 2.31, 1.05, -1.4, 'right'); decal(g, team, 0.9, -2.31, 1.05, -1.4, 'left');
  const t = new THREE.Group(), top = 0.8 + hh; g.add(t); g.userData.turrets = [t];
  if (kind === 'mbt') {
    t.position.set(0, top, -0.2);
    bx(t, 3.0, 0.85, 3.4, body, 0, 0.42, 0);
    for (const s of [1, -1]) { const w = bx(t, 1.0, 0.85, 1.4, body, s * 1.05, 0.42, 1.9); w.rotation.y = -s * 0.5; }
    bx(vp(g, 'bustle', t), 2.6, 0.7, 1.3, body, 0, 0.4, -2.2);                                   // bustle
    cyl(vp(g, 'gun', t), 0.13, 0.13, 5.6, dark, 0, 0.45, 4.6); cyl(vp(g, 'gun', t), 0.22, 0.22, 0.8, dark, 0, 0.45, 4.0);
    bx(vp(g, 'rgun', t), 0.5, 0.4, 0.6, dark, 0.8, 1.05, 0.2); cyl(vp(g, 'rgun', t), 0.04, 0.04, 1.0, dark, 0.8, 1.1, 0.9);   // remote gun
    bx(t, 1.4, 0.12, 1.0, tm, -0.4, 0.9, -0.8);
  } else if (kind === 'ifv') {
    t.position.set(0.4, top, 0.6);
    bx(t, 1.9, 0.75, 2.1, body, 0, 0.37, 0);
    cyl(vp(g, 'gun', t), 0.07, 0.07, 3.2, dark, 0, 0.4, 2.6);
    bx(vp(g, 'box', t), 0.55, 0.55, 1.4, dark, -1.25, 0.55, -0.1);                            // missile launcher box
    bx(t, 1.2, 0.12, 0.9, tm, 0.1, 0.8, -0.5);
  } else {
    t.position.set(0, top, -1.2);
    bx(t, 3.1, 1.6, 4.2, body, 0, 0.8, 0);
    cyl(vp(g, 'gun', t), 0.2, 0.22, 7, dark, 0, 0.9, 5.6); cyl(vp(g, 'gun', t), 0.3, 0.3, 0.7, dark, 0, 0.9, 9.0);
    bx(t, 1.4, 0.12, 1.2, tm, 0, 1.65, -0.8);
  }
  if (d.big) g.scale.setScalar(Math.min(d.big, 1.15));
  g.userData.teamMat = tm; return g;
}
// Humvee / Mengshi: wide, low, armoured, a gunner in the roof ring
function mHumvee(team) {
  const g = new THREE.Group(), tm = teamMat(team), dark = mat(0x26261f);
  const body = team === ALLY ? skin('camo', 0xa89a72, 0x8f8360, 0xb6a985, 5) : skin('splinter', 0x5f6e45, 0x4a5838, 0x76804f, 5);
  bx(g, 2.6, 0.9, 5.0, body, 0, 1.15, 0);
  bx(g, 2.5, 0.9, 2.6, body, 0, 2.05, -0.4);
  bx(g, 2.3, 0.6, 0.08, GLASS, 0, 2.15, 0.92); for (const s of [1, -1]) bx(g, 0.08, 0.5, 1.8, GLASS, s * 1.26, 2.15, -0.3);
  bx(vp(g, 'hood'), 2.4, 0.5, 1.7, body, 0, 1.75, 1.6);
  for (const z of [1.7, -1.7]) for (const x of [-1.25, 1.25]) cyl(vp(g, wheelKey(x, z)), 0.6, 0.6, 0.5, dark, x, 0.6, z, 'x');
  bx(g, 2.52, 0.12, 2.62, tm, 0, 2.55, -0.4);
  decal(g, team, 0.9, 1.31, 1.2, -0.6, 'right'); decal(g, team, 0.9, -1.31, 1.2, -0.6, 'left');
  const t = new THREE.Group(); t.position.set(0, 2.5, -0.6);
  cyl(t, 0.5, 0.5, 0.2, dark, 0, 0.1, 0, 'y'); const hg = vp(g, 'gun', t); bx(hg, 0.9, 0.6, 0.1, dark, 0, 0.5, 0.45);
  bx(hg, 0.25, 0.25, 0.7, dark, 0, 0.55, 0.3); cyl(hg, 0.05, 0.05, 1.4, dark, 0, 0.55, 1.2);
  const gn = figure(team === ALLY ? 0x8b8462 : 0x4f6040); gn.position.set(0, 0.5, -0.2); gn.userData.person = true; t.add(gn);
  g.add(t); g.userData.turrets = [t];
  g.userData.teamMat = tm; return g;
}
// eight-wheeled armoured vehicle with an anti-aircraft turret (Stryker M-SHORAD / PGZ-09)
function mStryker(team) {
  const g = new THREE.Group(), tm = teamMat(team), dark = mat(0x26261f);
  const body = team === ALLY ? skin('camo', 0xa89a72, 0x8f8360, 0xb6a985, 6) : skin('splinter', 0x5f6e45, 0x4a5838, 0x76804f, 6);
  bx(g, 3.0, 1.5, 7.0, body, 0, 1.6, 0);
  const f = bx(g, 3.0, 0.2, 1.4, body, 0, 2.15, 3.8); f.rotation.x = 0.55;
  for (const z of [2.5, 1.2, -1.2, -2.5]) for (const x of [-1.45, 1.45]) cyl(vp(g, wheelKey(x, z)), 0.6, 0.6, 0.45, dark, x, 0.6, z, 'x');
  decal(g, team, 0.9, 1.51, 1.8, -0.8, 'right'); decal(g, team, 0.9, -1.51, 1.8, -0.8, 'left');
  const t = new THREE.Group(); t.position.set(0, 2.35, -0.6);
  bx(t, 1.8, 0.8, 1.8, body, 0, 0.4, 0);
  for (const s of [1, -1]) { const pg = vp(g, s > 0 ? 'podL' : 'podR', t); bx(pg, 0.5, 0.6, 1.6, dark, s * 1.2, 0.6, 0.1); for (const y of [0.45, 0.75]) cyl(pg, 0.1, 0.1, 0.05, MISSILE, s * 1.2, y, 0.92); }
  cyl(vp(g, 'gun', t), 0.06, 0.06, 2.2, dark, 0.3, 0.45, 1.7);
  bx(vp(g, 'radar', t), 0.6, 0.4, 0.4, dark, 0, 1.0, -0.4);                                     // radar
  bx(t, 1.2, 0.12, 0.8, tm, 0, 0.82, -0.3);
  g.add(t); g.userData.turrets = [t];
  g.userData.teamMat = tm; return g;
}

// modern warship: grey, angular superstructure with radar panels, one gun forward, missile cells and a helicopter deck aft
function mModernShip(team, d) {
  const g = new THREE.Group(), tm = teamMat(team);
  const len = d.len, beam = d.beam, h = beam * 0.6, deck = h * 0.55;
  const hullM = skin('hull', team === ALLY ? 0x8a939b : 0x7a858e, 0x5a5048, 0, 16), sup = mat(team === ALLY ? 0x9aa3ab : 0x8a959e), dark = mat(0x2b2f33), deckM = mat(0x55595e);
  part(g, hullGeo(len, beam, h), [deckM, hullM], 0, -h * 0.45, 0);
  const tall = d.stealthShip ? 1.4 : 1;
  const block = part(g, new THREE.CylinderGeometry(beam * 0.3, beam * 0.44, h * 1.3 * tall, 4), sup, 0, deck + h * 0.65 * tall, len * 0.08);
  block.rotation.y = Math.PI / 4; block.scale.z = len * 0.2 / beam;
  for (const s of [1, -1]) { const r = bx(vp(g, s > 0 ? 'radarL' : 'radarR'), 0.2, h * 0.5, h * 0.5, mat(0x3a4148), s * beam * 0.27, deck + h * 0.85 * tall, len * 0.08 + beam * 0.15); r.rotation.y = s * 0.6; }   // radar panels
  bx(vp(g, 'bridge'), beam * 0.3, h * 0.15, beam * 0.12, GLASS, 0, deck + h * 1.15 * tall, len * 0.08 + beam * 0.3);
  if (!d.stealthShip) {
    const mast = part(vp(g, 'mast'), new THREE.CylinderGeometry(beam * 0.04, beam * 0.12, h * 2, 4), dark, 0, deck + h * 2.2, len * 0.06); mast.rotation.y = Math.PI / 4;
    bx(vp(g, 'mast'), beam * 0.4, 0.15, 0.15, dark, 0, deck + h * 2.6, len * 0.06);
    for (let i = 0; i < (d.funnels || 1); i++) bx(vp(g, 'funnel' + i), beam * 0.26, h * 0.7, len * 0.05, sup, 0, deck + h * 0.55, -len * 0.06 - i * len * 0.08);
  }
  const vls = mat(0x3d4247), nV = d.vls || 2;
  for (let i = 0; i < nV; i++) bx(vp(g, 'vls' + i), beam * 0.4, 0.15, len * 0.07, vls, 0, deck + 0.05, (i % 2 ? -1 : 1) * len * (0.2 + Math.floor(i / 2) * 0.08));
  bx(g, beam * 0.7, 0.12, len * 0.14, mat(0x6b7076), 0, deck + 0.07, -len * 0.38);                 // helicopter deck
  bx(g, beam * 0.5, 0.14, 0.3, mat(0xe0e0d8), 0, deck + 0.08, -len * 0.38);
  const turrets = [], tz = [];
  for (let i = 0; i < d.turrets[0]; i++) tz.push(len * (0.32 - i * 0.08));
  for (let i = 0; i < d.turrets[1]; i++) tz.push(-len * (0.27 + i * 0.06));
  for (const z of tz) {
    const t = new THREE.Group(); t.position.set(0, deck, z);
    const sh = part(t, new THREE.CylinderGeometry(beam * 0.12, beam * 0.22, h * 0.4, 6), sup, 0, h * 0.2, 0); sh.scale.z = 1.3;
    cyl(t, beam * 0.025, beam * 0.03, beam * 0.9, dark, 0, h * 0.25, beam * 0.55);
    g.add(t); vpSet(g, 't' + turrets.length, t); turrets.push(t);
  }
  bx(vp(g, 'flag'), 0.15, 2.2, 3.4, tm, 0, deck + h * 1.4 * tall, -len * 0.02);
  bx(g, beam * 0.5, 0.2, len * 0.12, tm, 0, deck + h * 1.32 * tall, len * 0.08);
  for (let i = 0; i < 4; i++) {
    const f = figure(team === ALLY ? 0x2f4a6e : 0x30384a);
    f.position.set((Math.random() < 0.5 ? -1 : 1) * beam * 0.36, deck + 0.75, (Math.random() - 0.5) * len * 0.7); f.userData.person = true; g.add(f);
  }
  g.userData.turrets = turrets; g.userData.teamMat = tm; return g;
}
// nuclear attack submarine: smooth hull, tall sail with planes, cross-shaped tail
function mModernSub(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), len = d.len * 1.15, r = d.beam / 2;
  const hull = mat(team === ALLY ? 0x25292d : 0x2c3238), dark = mat(0x16181a);
  cyl(g, r, r, len * 0.62, hull, 0, -r * 0.3, 0);
  const n = part(g, new THREE.SphereGeometry(r, 10, 7), hull, 0, -r * 0.3, len * 0.31); n.scale.z = 1.6;
  cyl(g, r, r * 0.15, len * 0.3, hull, 0, -r * 0.3, -len * 0.46);
  bx(g, r * 0.55, r * 1.6, len * 0.12, hull, 0, r * 1.1, len * 0.14);
  bx(vp(g, 'planes'), r * 2.6, 0.2, len * 0.04, hull, 0, r * 1.3, len * 0.15);
  bx(g, r * 0.57, 0.4, len * 0.121, tm, 0, r * 1.85, len * 0.14);
  cyl(vp(g, 'scope'), 0.12, 0.12, r, dark, 0, r * 2.3, len * 0.16, 'y');
  const tl = vp(g, 'tail'); bx(tl, r * 2.4, 0.2, len * 0.05, hull, 0, -r * 0.3, -len * 0.56); bx(tl, 0.2, r * 2.4, len * 0.05, hull, 0, -r * 0.3, -len * 0.56);
  bx(tl, 0.15, 2, 2.6, tm, 0, r * 0.9 + 1.4, -len * 0.56);
  const t = new THREE.Group(); t.position.set(0, r * 0.7, len * 0.25); g.add(t);   // (the deck gun is gone; torpedoes and missiles fire from the hull)
  g.userData.turrets = [t]; g.userData.teamMat = tm; return g;
}
// F-117 Nighthawk: a black faceted arrowhead with swept V-tails and no visible engines
function mF117(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), body = skin('metal', team === ALLY ? 0x24272b : 0x2c3238, 0, 0, 10), dark = mat(0x121315);
  surf(g, [[0, 9], [8.2, -3.6], [6.4, -4.6], [1.6, -3.4], [0, -5.2], [-1.6, -3.4], [-6.4, -4.6], [-8.2, -3.6]], 0.5, body, 0, 0, 0, 10);
  const top = part(g, new THREE.ConeGeometry(1.9, 10, 4), body, 0, 0.55, 1.2); top.rotation.x = Math.PI / 2; top.rotation.z = Math.PI / 4; top.scale.set(1, 1, 0.35);
  const can = bx(g, 0.9, 0.35, 1.6, mat(0x3a2f20), 0, 1.0, 4.0); can.rotation.x = -0.2;
  for (const s of [1, -1]) { const f = fin(g, -2.4, -5.4, 2.8, -4.4, -6.2, body, s * 0.7, 0.4, s * 0.75); }
  for (const s of [1, -1]) bx(g, 1.4, 0.12, 0.35, dark, s * 1.1, 0.5, -3.6);      // exhaust slots
  for (const s of [1, -1]) bx(g, 0.8, 0.52, 0.8, tm, s * 7.4, 0, -3.9);
  for (const s of [1, -1]) decal(g, team, 1.2, s * 3.6, 0.26, -1.6, 'up');
  if (d.big) g.scale.setScalar(d.big);
  g.userData.teamMat = tm; return g;
}
// F-14 Tomcat / J-15: wide flat body, engines set far apart, twin fins, swing wings that sweep back as it speeds up
function mF14(team, d) {
  const g = new THREE.Group(), ud = g.userData, tm = teamMat(team), body = jetSkin(team, d), burners = [];
  ud.jet = true; ud.burners = burners; ud.ailerons = []; ud.stabs = []; ud.canards = []; ud.strobes = []; ud.teamMat = tm; ud.swing = [];
  lathe(g, [[0.86, -0.4], [0.84, 2.4], [0.72, 4.6], [0.54, 6.2]], body, 0, 0.2, 0).scale.y = 0.9;
  lathe(g, [[0.54, 6.2], [0.42, 7.3], [0.24, 8.4], [0, 9.1]], RADOME, 0, 0.2, 0).scale.y = 0.9;
  cyl(g, 0.025, 0.025, 1.2, STRUT, 0, 0.2, 9.6);
  canopy(g, 4.1, 3.2, 0.68, 0.56, 0.62, 2, false);
  bx(g, 4.2, 0.7, 7, body, 0, 0, -2.4);                                            // flat 'pancake' between the engines
  const sp = lathe(g, [[0, -5.6], [0.3, -5.0], [0.5, -2.6], [0.5, 0.4], [0.3, 2.0], [0, 2.6]], body, 0, 0.3, 0); sp.scale.set(1.1, 0.5, 1);
  for (const s of [1, -1]) {
    cyl(g, 0.85, 0.9, 9, body, s * 1.75, -0.15, -2.6);
    bx(g, 0.95, 1.05, 2.0, body, s * 1.75, -0.15, 2.0); bx(g, 0.8, 0.88, 0.06, MOUTH, s * 1.75, -0.15, 3.02);   // intakes
    nozzle(g, s * 1.75, -0.15, -7.1, 0.7, burners);
    const f = fin(g, -3.8, -6.6, 2.8, -5.8, -7.2, body, s * 1.75, 0.6, s * 0.12);
    finDecal(g, f, { code: jetCode(d, team), accent: null, ink: team === ALLY ? 'rgba(30,34,38,.8)' : '#c81e1e' }, -3.8, -6.6, 2.8, -5.8, -7.2);
    bx(g, 0.22, 0.4, 1.0, tm, s * 2.05, 3.25, -6.4);
    bx(g, 0.05, 0.6, 1.8, body, s * 1.75, -1.0, -5.2);                             // ventral fins
  }
  wings(g, 2.0, 2.8, -1.4, 3.0, -0.4, -1.8, 0.22, body, 0.05, 0);                     // fixed wing gloves
  for (const s of [1, -1]) {
    const p = new THREE.Group(); p.position.set(s * 2.9, 0.05, -1.1); p.rotation.y = s * 0.45; p.userData.s = s; g.add(p);
    surf(p, [[0, 0.55], [s * 6.0, -0.55], [s * 6.0, -1.5], [0, -1.25]], 0.18, body);
    bx(p, 0.5, 0.24, 1.0, tm, s * 5.8, 0, -1.0); decal(p, team, 1.3, s * 2.6, 0.1, -0.5, 'up');
    mergeParts(p); navLight(p, s > 0 ? 0 : 1, s * 6.05, 0, -1.0); ud.swing.push(p);
  }
  ud.stabs.push(movingPair(g, [2.0, -5.0, -7.2, 4.4, -6.8, -7.6], 0.14, body, 0));
  for (const s of [1, -1]) { pylon(g, s * 2.4, -0.3, 0.6, 1.4, body); missile(g, s * 2.4, -0.62, 0.6, 2.4, 0.1); }
  for (const z of [0.6, -3.0]) for (const x of [-0.8, 0.8]) missile(g, x, -0.62, z, 3.3, 0.2);   // Phoenixes under the belly
  decal(g, team, 1.0, 2.65, 0, -3.4, 'right'); decal(g, team, 1.0, -2.65, 0, -3.4, 'left');
  ud.strobes.push(navLight(g, 0, 0, 0.72, -4.4), navLight(g, 0, 0, -0.42, -1.0));
  navLight(g, 2, 0, 0.1, -6.2);
  gearSet(g, ud, (d.gear || 1.5) / (d.big || 1), -0.4, 6.2, [[2.2, -1.8], [-2.2, -1.8]], body);
  splitAir(g, 2.7, -5.3, 2.6);
  mergeParts(g);
  if (d.big) g.scale.setScalar(d.big);
  return g;
}
// MQ-9 Reaper / Wing Loong: slim body with a bulbous nose, long thin wings, V-tail, pusher propeller
function mDrone(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), body = skin('metal', team === ALLY ? 0x9aa1a6 : 0xa3aab0, 0, 0, 8), dark = mat(0x26282b);
  cyl(g, 0.55, 0.45, 9, body, 0, 0, 0);
  const n = part(g, new THREE.SphereGeometry(0.75, 10, 7), body, 0, 0.15, 4.6); n.scale.z = 1.5;
  cyl(g, 0.45, 0.2, 2.4, body, 0, 0, -5.6);
  part(g, new THREE.SphereGeometry(0.38, 8, 6), mat(0x1b2128), 0, -0.6, 3.2);     // sensor ball
  wings(g, 0.4, 1.0, -0.4, 10, 0.4, -0.2, 0.14, body, 0.1, 0);
  for (const s of [1, -1]) { const f = fin(g, -5.0, -6.6, 2.4, -6.2, -7.0, body, s * 0.2, 0.2, s * 0.85); }
  bx(g, 0.18, 1.4, 0.8, body, 0, -0.85, -5.6);                                     // ventral fin
  cyl(g, 1.3, 1.3, 0.05, PROP, 0, 0, -6.9);
  for (const s of [1, -1]) { cyl(g, 0.2, 0.2, 1.8, MISSILE, s * 3.4, -0.4, 0.2); bx(g, 0.5, 0.18, 0.8, tm, s * 9.6, 0.1, 0); }
  for (const s of [1, -1]) decal(g, team, 0.9, s * 6, 0.2, 0, 'up');
  if (d.big) g.scale.setScalar(d.big);
  g.userData.teamMat = tm; return g;
}
// wheeled missile launcher. kind 'himars': six-wheel truck with a rocket pod; 'patriot': tractor towing four tall canisters
function mLauncher(team, d) {
  const g = new THREE.Group(), tm = teamMat(team), dark = mat(0x26261f);
  const body = team === ALLY ? skin('camo', 0xa89a72, 0x8f8360, 0xb6a985, 6) : skin('splinter', 0x5f6e45, 0x4a5838, 0x76804f, 6);
  const pat = d.kind === 'patriot', L = pat ? 8.4 : 7;
  bx(g, 2.8, 0.6, L, body, 0, 1.2, 0);
  const cab = vp(g, 'cab'); bx(cab, 2.7, 1.7, 2.0, body, 0, 2.2, L / 2 - 1.0);                                // cab
  bx(cab, 2.5, 0.6, 0.08, GLASS, 0, 2.6, L / 2 + 0.01);
  for (const s of [1, -1]) bx(cab, 0.08, 0.5, 1.4, GLASS, s * 1.36, 2.6, L / 2 - 0.9);
  const zs = pat ? [2.9, 1.6, -1.6, -2.9] : [2.4, -0.8, -2.4];
  for (const z of zs) for (const x of [-1.35, 1.35]) cyl(vp(g, wheelKey(x, z)), 0.6, 0.6, 0.5, dark, x, 0.6, z, 'x');
  decal(g, team, 0.8, 1.41, 1.2, -0.8, 'right'); decal(g, team, 0.8, -1.41, 1.2, -0.8, 'left');
  const t = new THREE.Group(); t.position.set(0, 1.55, pat ? -1.2 : -1.0);
  if (pat) {
    const rack = new THREE.Group(); rack.rotation.x = -0.65; rack.position.set(0, 0.2, -1.5); t.add(rack);
    for (const x of [-0.55, 0.55]) for (const y of [0.45, 1.35]) { bx(rack, 1.0, 0.85, 5.4, body, x, y, 2.4); cyl(rack, 0.3, 0.3, 0.05, MISSILE, x, y, 5.12); }
    bx(t, 1.2, 0.12, 0.9, tm, 0, 0.05, 0.8);
  } else {
    bx(t, 2.3, 0.4, 2.0, dark, 0, 0.2, 0);
    const pod = new THREE.Group(); pod.rotation.x = -0.35; pod.position.set(0, 0.4, -0.8); t.add(pod);
    bx(pod, 2.1, 1.3, 3.6, body, 0, 0.65, 1.6);
    for (const x of [-0.6, 0, 0.6]) for (const y of [0.35, 0.95]) cyl(pod, 0.22, 0.22, 0.05, MISSILE, x, y, 3.42);
    bx(pod, 1.2, 0.12, 1.0, tm, 0, 1.32, 1.4);
  }
  g.add(t); g.userData.turrets = [t];
  g.userData.teamMat = tm; return g;
}
// ---------- airframes that come apart: the parts of each wing go in a group of their own (userData.wingG[1] / [-1],
// +x is the left wing) and the tail in another (userData.tailG), so damage can tear them off (see damageView in game.js).
function wingGroup(g, s) {
  const ud = g.userData; ud.wingG = ud.wingG || {};
  if (!ud.wingG[s]) { const w = new THREE.Group(); w.userData.s = s; w.userData.part = 'wing'; g.add(w); ud.wingG[s] = w; }
  return ud.wingG[s];
}
function tailGroup(g) { const ud = g.userData; if (!ud.tailG) { ud.tailG = new THREE.Group(); ud.tailG.userData.part = 'tail'; g.add(ud.tailG); } return ud.tailG; }
// sort a finished airframe's parts by where they sit: aft of zTail (and within xTail of the centre line) is the tail,
// further out than xMin is a wing. Parts marked keep (engine nozzles) stay on the fuselage.
function splitAir(g, xMin, zTail, xTail) {
  const ud = g.userData, c = new THREE.Vector3();
  for (const o of g.children.slice()) {
    if (o.userData.part || o.userData.keep || o === ud.gear) continue;
    if (o.isMesh) { o.updateMatrix(); if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); o.geometry.boundingBox.getCenter(c).applyMatrix4(o.matrix); }
    else c.copy(o.position);
    let to = null;
    if (c.z < zTail && Math.abs(c.x) < xTail) to = tailGroup(g);
    else if (Math.abs(c.x) > xMin) to = wingGroup(g, c.x > 0 ? 1 : -1);
    if (to) { g.remove(o); to.add(o); }
  }
  for (const k of [1, -1]) if (ud.wingG && ud.wingG[k]) mergeParts(ud.wingG[k]);
  if (ud.tailG) mergeParts(ud.tailG);
  return g;
}
// [xMin, zTail, xTail] for the aircraft that are not split as they are built (jets split themselves)
const AIR_SPLIT = { fighter: [1.2, -5.2, 3.2], divebomber: [1.2, -5.2, 3.2], bomber: [1.8, -9.5, 7], b52: [2.6, -20, 10], a10: [2.5, -7, 5], jetbomber: [2.0, -12, 8], jetliner: [2.6, -11.5, 7], drone: [1.0, -4.6, 3] };
function buildModel(d, team) {
  const g = buildBase(d, team), sp = AIR_SPLIT[d.model];
  if (sp && !g.userData.wingG) splitAir(g, sp[0], sp[1], sp[2]);
  return g;
}
function buildBase(d, team) {
  const era = eraModel(d, team) || vehModel(d, team) || giantModel(d, team); if (era) return era;           // D-Day, medieval and space models (eramodels.js)
  switch (d.model) {
    case 'f117': return mF117(team, d);
    case 'f14': return mF14(team, d);
    case 'cjet': return mCustomJet(team, d);
    case 'drone': return mDrone(team, d);
    case 'launcher': return mLauncher(team, d);
    case 'carrier': return mCarrier(team, d);
    case 'outpost': return mOutpost(team);
    case 'seafort': return mSeaFort(team);
    case 'fighter': return mFighter(team, d);
    case 'jet': return mJet(team, d);
    case 'flywing': return mFlyingWing(team, d);
    case 'jetbomber': return mJetBomber(team, d);
    case 'a10': return mA10(team, d);
    case 'jetliner': return mJetliner(team, d);
    case 'attackheli': return mAttackHeli(team, d);
    case 'moderntank': return mModernTank(team, d);
    case 'humvee': return mHumvee(team, d);
    case 'stryker': return mStryker(team, d);
    case 'bomber': return mBomber(team, d);
    case 'heli': return mHeli(team, d);
    case 'pilot': return mPilot(team);
    case 'raft': return mRaft(team);
    case 'prisonvan': return mPrisonVan(team);
    case 'prison': return mPrison(team);
    case 'combo': return mCombo(team, d);
    case 'truck': return mTruck(team);
    case 'jeep': return mJeep(team);
    case 'sub': return mSub(team, d);
    case 'airport': return mAirport(team);
    case 'b52': return mB52(team);
    case 'tank': return mTank(team, d);
    case 'halftrack': return mHalftrack(team);
    case 'squad': return mSquad(team, d);
    case 'ship': return mShip(team, d);
    case 'merchant': return mMerchant(team, d);
    case 'house': return mHouse(team);
    case 'factory': return mFactory(team);
    case 'aagun': return mAAGun(team);
    case 'hq': return mHQ(team);
    case 'dock': return mDock(team);
  }
  return new THREE.Group();
}
function mIceberg(r) {
  const geo = new THREE.IcosahedronGeometry(r, 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const hsh = Math.sin(p.getX(i) * 12.9 + p.getY(i) * 78.2 + p.getZ(i) * 37.7 + r) * 43758.5;
    const k = 0.75 + (hsh - Math.floor(hsh)) * 0.5;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * (p.getY(i) > 0 ? 1.3 : 0.5), p.getZ(i) * k);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0xe8f6ff, emissive: 0x24404f }));
}
