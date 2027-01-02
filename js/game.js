'use strict';
// ====================================================================
//  Frontline 1944 - the screen: drawing the battle, sound, the HUD, menus and the player's controls.
//  The rules of the battle live in sim.js and never look in here. This file watches the battle (units, projs,
//  POINTS ...) and draws it, hears what happens through Out, and passes the player's controls in through me.ctl.
// ====================================================================
let scene, camera, renderer;
const fxPool = [], wrecks = [], wreckById = new Map(), views = new Map(), projViews = new Map();
let me = null, state = 'menu';
let camYaw = Math.PI / 2, camPitch = -0.12, fov = 60, zoomTarget = null, deadT = 0, hudT = 0;
let focus = null, focusDef = DEFS.spitfire;       // what the camera follows: your vehicle (or the wreck of it)
const aimDir = new THREE.Vector3(0, 0, 1), aimPoint = new THREE.Vector3();
const input = { keys: {}, fire: false, zoom: false };
let lastBought = 'spitfire', nukeFlash = 0, hurtFlash = 0, touchMode = false;
let selCol = 0, frontMesh = null, frontSeen = -1, menuTab = 'Deploy';
const $ = id => document.getElementById(id);

// -------------------------------------------------------------- audio
let actx = null, noiseBuf = null;
function playSfx(type, pos) {
  if (!actx) return;
  const d = pos ? pos.distanceTo(camera.position) : 0;
  const vol = type === 'nuke' ? Math.max(0.5, clamp(1 - d / 4000, 0, 1)) : clamp(1 - d / 900, 0, 1); if (vol <= 0.02) return;
  if (SPACE && type === 'gun') {             // lasers: a quick falling chirp
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime; o.type = 'sawtooth'; o.frequency.setValueAtTime(1500, t); o.frequency.exponentialRampToValueAtTime(260, t + 0.09);
    g.gain.setValueAtTime(0.028 * vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.1); o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + 0.11); return;
  }
  const src = actx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const f = actx.createBiquadFilter(), g = actx.createGain(), t = actx.currentTime;
  const cfg = { gun: [1800, 0.05, 0.06], shell: [500, 0.25, 0.22], boom: [160, 0.9, 0.5], splash: [900, 0.4, 0.12], nuke: [90, 3.8, 0.95] }[type].slice();
  if (TH.medieval && type === 'gun') { cfg[0] = 3200; cfg[1] = 0.12; cfg[2] = 0.025; }        // arrows only swish
  f.type = 'lowpass'; f.frequency.value = cfg[0];
  g.gain.setValueAtTime(cfg[2] * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + cfg[1]);
  src.connect(f); f.connect(g); g.connect(actx.destination); src.start(t, Math.random() * 0.5, cfg[1] + 0.05);
}
function initAudio() {
  if (actx) return;
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
    const ch = noiseBuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  } catch (e) { actx = null; }
}

// -------------------------------------------------------------- effects
const FX_GEO = new THREE.SphereGeometry(1, 8, 6);
function fxSpawn(pos, color, s0, s1, life, rise, op) {
  let e = null;
  for (const c of fxPool) if (!c.on) { e = c; break; }
  if (!e) {
    if (fxPool.length >= 320) return;
    e = { mesh: new THREE.Mesh(FX_GEO, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })), on: false };
    fxPool.push(e); scene.add(e.mesh);
  }
  e.on = true; e.t = 0; e.life = life; e.s0 = s0; e.s1 = s1; e.rise = rise || 0; e.op = op === undefined ? 0.9 : op;
  e.mesh.material.color.setHex(color); e.mesh.position.copy(pos); e.mesh.visible = true; e.mesh.scale.setScalar(s0);
}
function updateFx(dt) {
  for (const e of fxPool) {
    if (!e.on) continue;
    e.t += dt; const k = e.t / e.life;
    if (k >= 1) { e.on = false; e.mesh.visible = false; continue; }
    e.mesh.scale.setScalar(e.s0 + (e.s1 - e.s0) * k); e.mesh.material.opacity = e.op * (1 - k); e.mesh.position.y += e.rise * dt;
  }
}
// purely visual explosions and splashes (falling wrecks hitting the ground), drawn here without the rules
function boomFx(pos, size) {
  fxSpawn(pos, 0xffd060, size * 0.3, size, 0.35); fxSpawn(pos, 0xff6a10, size * 0.2, size * 0.75, 0.55);
  fxSpawn(pos, 0x2e2e2e, size * 0.4, size * 1.5, 1.8, 7, 0.6);
  playSfx(size > 12 ? 'boom' : 'shell', pos);
}
function splashLocal(pos, size) { if (SPACE) return; TC.set(pos.x, World.water, pos.z); fxSpawn(TC, 0xffffff, size * 0.25, size, 0.7, 9, 0.75); playSfx('splash', pos); }
function smokeFx(pos, size, col) { fxSpawn(pos, col || 0x222222, size * 0.5, size * 2.2, 2.6, 7, 0.5); }

// -------------------------------------------------------------- messages
function showMsg(text, cls) {
  const el = document.createElement('div'); el.textContent = text; if (cls) el.className = cls;
  const f = $('feed'); f.prepend(el);
  while (f.children.length > 7) f.lastChild.remove();
  setTimeout(() => { el.style.opacity = 0; setTimeout(() => el.remove(), 700); }, 7000);
}
function showBanner(title, sub) {
  const b = $('banner'); b.innerHTML = ''; b.append(title);
  const s = document.createElement('small'); s.textContent = sub || ''; b.append(s);
  b.style.opacity = 1; clearTimeout(showBanner.t); showBanner.t = setTimeout(() => b.style.opacity = 0, 4500);
}

// -------------------------------------------------------------- what the battle tells this screen
function wireOut() {
  Out.fx = fxSpawn; Out.sfx = playSfx;
  Out.nuke = () => { nukeFlash = 1.8; };
  Out.msg = (team, text, cls) => { if (team < 0 || team === me.team) showMsg(text, cls); };
  Out.tell = (pl, text, cls) => { if (pl === me) showMsg(text, cls); };
  Out.banner = (team, title, sub) => { if (team < 0 || team === me.team) showBanner(title, sub); };
  Out.killed = wreckUnit;
  Out.died = (pl, u) => { if (pl === me) playerDied(u); };
  Out.clearWreck = clearWreck;
  Out.hurt = pl => { if (pl === me) hurtFlash = 0.25; };
  Out.control = (pl, u) => { if (pl === me) onControl(u); };
  Out.over = showOver;
  Out.season = s => { showBanner(s.name, s.desc); showMsg(`Season change: ${s.name}. ${s.desc}.`); };
  Out.captive = (pl, van) => { if (pl === me) beCaptive(van); };
  Out.freed = (pl, how) => { if (pl === me) beFreed(how); };
}

// -------------------------------------------------------------- the units on screen
// Every unit in the battle gets a model here (keyed by its id), kept in step with it each frame. When the battle
// drops a unit the model goes too; when one is destroyed its model turns into a wreck.
function makeView(u) {
  // painted as its own side's vehicle (buildings: as its army's), banded in the colour of the army fielding it
  const d = u.def, k = d.team !== undefined ? d.team : KIT[u.team], v = { mesh: buildModel(d, k), team: k, people: [], chute: null, fxT: rnd(0, 1), seen: 0 };
  if (u.camo) paintCamo(v.mesh, u.camo);
  scene.add(v.mesh); views.set(u.id, v);
  if (d.domain === 'bld' && d.model !== 'dock' && d.model !== 'seafort' && !(d.model === 'hq' && SEA_AT(u.team)) && d.people) addPeople(u, v);
  return v;
}
function addPeople(u, v) {
  const d = u.def, n = Math.min(d.people, 6);
  const cols = d.job === 'workers' ? [0x3b5b8a, 0x2f4a70] : d.job === 'gunners' ? [KIT[u.team] === ALLY ? 0x5a6a3c : 0x6a6d60] : [0xb04a3a, 0x3a7a5a, 0xc9a23a, 0x6a4a8a, 0xdedede];
  for (let i = 0; i < n; i++) {
    const m = figure(cols[i % cols.length]); m.visible = false; scene.add(m);
    v.people.push({ mesh: m, a: rnd(0, 6.28), r: d.model === 'aagun' ? rnd(2, 3.2) : d.radius + rnd(1.5, 7), sp: (d.model === 'aagun' ? 0.15 : rnd(0.12, 0.3)) * (Math.random() < 0.5 ? -1 : 1) });
  }
}
const RIDE = { y: 0, pitch: 0, roll: 0 };
const CHUTE_GEO = new THREE.SphereGeometry(7, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2);
const CHUTE_MAT = new THREE.MeshLambertMaterial({ color: 0xf2efe2, side: THREE.DoubleSide });
function syncUnit(u, v, dt) {
  const m = v.mesh, d = u.def; m.position.copy(u.pos);
  if (v.team !== u.team) { v.team = u.team; if (m.userData.teamMat) m.userData.teamMat.color.setHex(TEAM_COL[u.team]); }   // defected
  if (d.domain === 'bld') { m.rotation.y = u.yaw; m.scale.y = Math.max(0.04, u.built); }
  else m.rotation.set(-u.pitch, u.yaw, u.roll, 'YXZ');
  if (d.domain === 'sea' && !SPACE) {            // she rides the swell (drawn only: the rules' sea is flat), less the deeper she is
    const near = camera.position.distanceTo(u.pos), k = (1 - (u.dive || 0) * 0.85) * clamp(1.5 - near / 1000, 0, 1);
    if (k > 0) { const w = Waves.ride(u, RIDE); m.position.y += w.y * k; m.rotation.set(-u.pitch - w.pitch * k, u.yaw, u.roll + w.roll * k, 'YXZ'); }
    if (dt > 0 && near < 700 && Math.abs(u.speed) > 5 && !(u.dive > 0.4)) {     // foam at the bow and a wake astern
      v.wakeT = (v.wakeT || 0) - dt;
      if (v.wakeT <= 0) {
        v.wakeT = 0.22; const L = (d.len || 5) * 0.5, sy = Math.sin(u.yaw) * Math.sign(u.speed), cy = Math.cos(u.yaw) * Math.sign(u.speed), B = (d.beam || 3) * 0.4;
        fxSpawn(TC.set(u.pos.x - sy * L, World.water + 0.1, u.pos.z - cy * L), 0xf4fbff, B * 0.6, B * 1.5, 2.2, 0, 0.32);
        if (d.len > 15) for (const s of [1, -1]) fxSpawn(TC.set(u.pos.x + sy * L * 0.82 + cy * B * 0.7 * s, World.water + 0.3, u.pos.z + cy * L * 0.82 - sy * B * 0.7 * s), 0xffffff, B * 0.2, B * 0.62, 0.8, 0.4, 0.45);
      }
    }
  }
  const ts = m.userData.turrets;
  if (ts) { const want = u.aimYaw - u.yaw; for (const t of ts) t.rotation.y += angDiff(want, t.rotation.y) * Math.min(1, dt * 5); }
  if (m.userData.rotor) m.userData.rotor.rotation.y += dt * 24;
  if (m.userData.anim) m.userData.anim(u, v, dt, time);
  if (m.userData.jet) animJet(u, v, m.userData, d, dt, time);
  if (dt > 0) damageView(u, v, dt);
  const sl = m.userData.soldiers;
  if (sl) {
    const alive = Math.ceil(u.hp / u.maxHp * sl.length), mv = Math.abs(u.speed) > 1;
    for (let i = 0; i < sl.length; i++) { sl[i].visible = i < alive; sl[i].position.y = mv ? Math.abs(Math.sin(time * 9 + sl[i].userData.ph)) * 0.25 : 0; }
  }
  if (u.chute > 0 && !v.chute) { v.chute = new THREE.Mesh(CHUTE_GEO, CHUTE_MAT); v.chute.position.y = 9; v.chute.userData.chute = true; m.add(v.chute); }
  else if (u.chute <= 0 && v.chute) { m.remove(v.chute); v.chute = null; }
  if (d.domain === 'bld' && u.built >= 1) {     // people going about their work, factory chimneys smoking
    const near = u.pos.distanceToSquared(camera.position) < 700 * 700;
    for (const p of v.people) {
      p.mesh.visible = near; if (!near) continue;
      p.a += p.sp * dt; const x = u.pos.x + Math.sin(p.a) * p.r, z = u.pos.z + Math.cos(p.a) * p.r;
      p.mesh.position.set(x, terrainH(x, z) + 0.75 + Math.abs(Math.sin(time * 7 + p.a * 9)) * 0.12, z); p.mesh.rotation.y = p.a + (p.sp > 0 ? Math.PI / 2 : -Math.PI / 2);
    }
    if (d.model === 'factory' && near && dt > 0) { v.fxT -= dt; if (v.fxT <= 0) { v.fxT = 0.5; TC.copy(m.userData.stack).add(u.pos); fxSpawn(TC, 0x777777, 1.2, 5, 3, 5, 0.4); } }
  }
  if (dt > 0 && (u.hp < u.maxHp * 0.5 && d.domain !== 'bld' || u.hp < u.maxHp * 0.35)) {     // damaged: trailing smoke
    v.fxT -= dt; if (v.fxT <= 0) { v.fxT = 0.3; centerOf(u, TC); TC.y += 1.5; smokeFx(TC, d.len ? 3.5 : 1.6, u.hp < u.maxHp * 0.25 ? 0x151515 : 0x555555); }
  }
}
function dropView(id, v) { v.mesh.visible = true; scene.remove(v.mesh); for (const p of v.people) scene.remove(p.mesh); views.delete(id); }
let viewFrame = 0;
// too far away to be more than a speck on the screen: not drawn (a big battle has hundreds of soldiers out of sight)
function bigEnough(u) {
  const d = u.def, s = d.len ? d.len / 2 : d.role === 'infantry' || PERSON[d.role] ? 2.6 : d.domain === 'bld' ? 24 : Math.max(d.radius || 6, 6);
  return u === me.unit || u.pos.distanceTo(camera.position) < s * 420 * 60 / camera.fov;
}
function syncView(dt) {
  viewFrame++;
  for (const u of units) { const v = views.get(u.id) || makeView(u); v.seen = viewFrame; syncUnit(u, v, dt); v.mesh.visible = bigEnough(u); }
  for (const [id, v] of views) if (v.seen !== viewFrame) dropView(id, v);
  syncProjs(dt); syncPoints();
  if (frontVer !== frontSeen) { frontSeen = frontVer; refreshFront(); }
}
// ---- wrecks: what is left of a destroyed unit falls, sinks or burns where it is
const WRECK_MAT = [0x1d1b19, 0x2e2a26, 0x3a2a20].map(c => new THREE.MeshLambertMaterial({ color: c }));
function wreckUnit(u) {
  const v = views.get(u.id) || makeView(u); syncUnit(u, v, 0);
  for (const p of v.people) scene.remove(p.mesh); views.delete(u.id);
  const m = v.mesh, d = u.def; let i = 0;
  m.traverse(o => {
    if (!o.isMesh) return;
    if (o.userData.person || o.userData.chute || o.userData.decal || o.userData.fx || o.material === PROP) { o.visible = false; return; }
    o.material = WRECK_MAT[(i++) % 3];
  });
  const w = { id: u.id, mesh: m, def: d, t: 0, k: 0, smokeFor: rnd(25, 45), smokeT: 0, vel: u.vel.clone(), state: 'burn', spin: rnd(-2.5, 2.5), yaw: u.yaw, pitch: u.pitch, roll: u.roll, tRoll: rnd(0.25, 0.6) * (Math.random() < 0.5 ? -1 : 1), baseY: u.pos.y };
  if (TH.medieval && d.domain === 'land') w.smokeFor = 0;
  if (d.domain === 'air') w.state = 'fall';
  else if (d.domain === 'sea') w.state = 'sink';
  else if (d.domain === 'bld') { m.scale.y = 0.28; m.rotation.z = rnd(-0.06, 0.06); }
  else if (m.userData.soldiers) for (const s of m.userData.soldiers) { s.visible = true; s.rotation.x = Math.PI / 2 * (Math.random() < 0.5 ? 1 : -1); s.rotation.y = rnd(0, 6); s.position.y = 0.3; }
  else { m.rotation.z = rnd(-0.18, 0.18); const t = m.userData.turrets && m.userData.turrets[0]; if (t && t.parent === m) t.rotation.set(rnd(-0.15, 0.1), rnd(0, 6), rnd(-0.2, 0.2)); }
  if (u.chute > 0) w.state = 'fall';
  breakUp(u, v, m);
  wrecks.push(w); wreckById.set(u.id, w);
  if (wrecks.length > 240) { const o = wrecks.shift(); scene.remove(o.mesh); wreckById.delete(o.id); }
}
// ---- battle damage, drawn from each unit's health alone (so it shows the same online): sparks and bits where hits
// land, burning engines, aircraft that lose an aileron and then a whole wing, and on destruction airframes that break
// apart and tanks that blow their turrets off. None of it changes the rules: a one-winged jet still flies until it dies.
const debris = [], DEBRIS_GEO = new THREE.BoxGeometry(1, 1, 1), DV = new THREE.Vector3(), DK = new THREE.Vector3();
function inModel(o, m) { for (let p = o; p; p = p.parent) if (p === m) return true; return false; }
function looseVel(u, out) { return u.vel && u.vel.lengthSq() > 1 ? out.copy(u.vel) : fwd(u.yaw || 0, u.pitch || 0, out).multiplyScalar(u.speed || 0); }
// a unit's own x axis in the world (+x is an aircraft's left wing)
function sideDir(u, out) { return out.set(Math.cos(u.yaw || 0), 0, -Math.sin(u.yaw || 0)); }
// tear a part off a model: it keeps where it was in the world and tumbles away on its own, burning for `burn` seconds
function detachPart(o, u, kick, burn) {
  if (!o || !o.parent) return null;
  o.parent.updateMatrixWorld(true); scene.attach(o);
  o.traverse(c => { if (c.userData.fx && c.material !== NAVL[0] && c.material !== NAVL[1] && c.material !== NAVL[2]) c.visible = false; });
  const b = { o, vel: looseVel(u, new THREE.Vector3()).add(kick), spin: new THREE.Vector3(rnd(-2.5, 2.5), rnd(-2, 2), rnd(-5, 5)), t: 0, fxT: 0, burn: burn || 0, state: 'fall' };
  debris.push(b); while (debris.length > 110) dropDebris(debris[0]);
  return b;
}
function dropDebris(b) { scene.remove(b.o); const i = debris.indexOf(b); if (i >= 0) debris.splice(i, 1); }
// small charred chunks thrown out from pos
function chunks(pos, n, size, vel, spread) {
  if (pos.distanceToSquared(camera.position) > 1200 * 1200) return;
  for (let i = 0; i < n; i++) {
    const me = new THREE.Mesh(DEBRIS_GEO, WRECK_MAT[i % 3]); me.position.copy(pos);
    me.scale.set(rnd(0.4, 1.2) * size, rnd(0.15, 0.5) * size, rnd(0.4, 1.4) * size); me.rotation.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); scene.add(me);
    debris.push({ o: me, small: 1, vel: new THREE.Vector3(rnd(-1, 1), rnd(0.2, 1.2), rnd(-1, 1)).multiplyScalar(spread).add(vel),
      spin: new THREE.Vector3(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8)), t: 0, fxT: 0, burn: Math.random() < 0.35 ? rnd(0.8, 2.5) : 0, state: 'fall' });
  }
  while (debris.length > 110) dropDebris(debris[0]);
}
function updateDebris(dt) {
  for (let i = debris.length - 1; i >= 0; i--) {
    const b = debris[i], o = b.o; b.t += dt;
    if (b.state === 'fall') {
      if (!SPACE) b.vel.y -= 32 * dt; else if (b.t > (b.small ? 4 : 14)) { dropDebris(b); continue; }
      b.vel.multiplyScalar(1 - (b.small ? 0.5 : 0.3) * dt);
      o.position.addScaledVector(b.vel, dt);
      o.rotation.x += b.spin.x * dt; o.rotation.y += b.spin.y * dt; o.rotation.z += b.spin.z * dt;
      if (b.burn > b.t) {
        b.fxT -= dt;
        if (b.fxT <= 0) { b.fxT = b.small ? 0.12 : 0.06; const k = b.small ? 0.5 : 1; fxSpawn(o.position, 0x1c1c1c, 0.8 * k, 4 * k, 1.4, 2, 0.55); if (Math.random() < 0.6) fxSpawn(o.position, 0xff7a20, 0.6 * k, 2.2 * k, 0.25); }
      }
      const th = terrainH(o.position.x, o.position.z);
      if (o.position.y <= Math.max(th, World.water) + 0.3) {
        b.t = 0;
        if (th >= World.water) {
          o.position.y = th + 0.3; b.state = 'rest'; o.rotation.x *= 0.2; o.rotation.z *= 0.2;
          if (b.small) fxSpawn(o.position, 0x8a7a60, 0.5, 2.5, 0.6, 1, 0.5); else boomFx(o.position, 5);
        } else { TC.set(o.position.x, World.water, o.position.z); fxSpawn(TC, 0xffffff, 0.4, b.small ? 2 : 6, 0.6, 6, 0.7); b.state = 'sink'; }
      }
    } else if (b.state === 'sink') { o.position.y -= dt * 2.5; if (b.t > 4) dropDebris(b); }
    else if (b.t > (b.small ? 14 : 40)) dropDebris(b);
  }
}
// what the damage looks like on a unit still in the fight, each frame
function damageView(u, v, dt) {
  const m = v.mesh, d = u.def, ud = m.userData, f = u.hp / u.maxHp, near = m.position.distanceToSquared(camera.position) < 1500 * 1500;
  if (v.hp0 === undefined) v.hp0 = u.hp;
  const lost = v.hp0 - u.hp; v.hp0 = u.hp;
  // patched up again (repairs): put a fresh model back together
  if ((v.chip || v.wingOff || (v.cjGone && !(u.cjLost && u.cjLost.length))) && f > 0.85) {
    scene.remove(m); v.mesh = buildModel(d, d.team !== undefined ? d.team : KIT[u.team]); scene.add(v.mesh);
    if (v.mesh.userData.teamMat) v.mesh.userData.teamMat.color.setHex(TEAM_COL[u.team]);
    v.chip = v.wingOff = 0; v.cjGone = null; return;
  }
  // a tank, truck or ship: the parts the sim says are gone (vehLostN in sim.js) come off; repaired ones go back on
  if (ud.vParts) {
    const n = vehLostN(u);
    if (v.vGone > n) {                                       // repaired: a fresh model, missing only what's still gone
      scene.remove(m); v.mesh = buildModel(d, d.team !== undefined ? d.team : KIT[u.team]); scene.add(v.mesh);
      if (v.mesh.userData.teamMat) v.mesh.userData.teamMat.color.setHex(TEAM_COL[u.team]);
      v.vGone = undefined; v.spots = null; return;
    }
    if (n > (v.vGone || 0) || v.vGone === undefined) { blowParts(u, v, m, v.vGone || 0, n, v.vGone === undefined || !near); v.vGone = n; }
  }
  if (lost > 0.5 && near) {                                  // a hit: a spark where it landed, and bits off a heavy one
    const r = (d.domain === 'sea' ? (d.len || 20) * 0.35 : d.radius || 4) * 0.6;
    DV.set(u.pos.x + rnd(-r, r), u.pos.y + (d.centerY || 0) + rnd(-r * 0.2, r * 0.4), u.pos.z + rnd(-r, r));
    fxSpawn(DV, 0xfff0b0, 0.3, 1.4 + Math.min(8, lost / u.maxHp * 30), 0.12);
    if (lost > u.maxHp * 0.06) { fxSpawn(DV, 0xff8a30, 0.5, 3, 0.3); chunks(DV, 2 + (Math.random() * 3 | 0), d.domain === 'sea' ? 1 : 0.45, looseVel(u, DK), 9); }
  }
  // a jet built in the Hangar loses the parts the sim says were shot off, each with what's stuck to it
  if (ud.cjParts && u.cjLost && u.cjLost.length > (v.cjGone || 0)) {
    m.updateMatrixWorld(true);
    for (const k of u.cjLost.slice(v.cjGone || 0)) {
      const p = ud.cjParts[k]; if (!p || !inModel(p, m)) continue;       // gone already, with the part it was stuck to
      const b = new THREE.Box3().setFromObject(p); if (b.isEmpty()) continue;
      b.getCenter(DV); const lx = m.worldToLocal(DV.clone()).x;
      fxSpawn(DV, 0xffd060, 0.8, 4, 0.3); fxSpawn(DV, 0xff6a10, 0.8, 3.5, 0.5); chunks(DV, 4, 0.4, looseVel(u, DK), 9);
      if (near) playSfx('shell', DV);
      detachPart(p, u, sideDir(u, DK).multiplyScalar(Math.sign(lx || 1) * rnd(4, 9)).setY(rnd(2, 5)), Math.random() < 0.5 ? rnd(2, 5) : 0);
    }
    v.cjGone = u.cjLost.length;
    ud.burners = ud.burners.filter(b => inModel(b, m));
  }
  // aircraft come apart in stages: an aileron at 60%, a whole wing at 30%
  if (d.domain === 'air' && ud.wingG) {
    const s = u.id % 2 ? 1 : -1, wg = ud.wingG[s];
    if (f < 0.6 && !v.chip && wg) {
      v.chip = 1;
      const a = ud.ailerons && ud.ailerons.find(p => inModel(p, wg));
      if (a) { detachPart(a.parent, u, sideDir(u, DK).multiplyScalar(s * 6).setY(3), 0); ud.ailerons = ud.ailerons.filter(p => p !== a); }
      m.updateMatrixWorld(true); DV.set(s * 3, 0, -1).applyMatrix4(m.matrixWorld);
      fxSpawn(DV, 0xff8a30, 0.6, 3, 0.3); chunks(DV, 4, 0.4, looseVel(u, DK), 8);
    }
    if (f < 0.3 && !v.wingOff && wg) {
      v.wingOff = s;
      m.updateMatrixWorld(true); DV.set(s * 1.5, 0, 0).applyMatrix4(m.matrixWorld);
      fxSpawn(DV, 0xffd060, 1, 6, 0.35); fxSpawn(DV, 0xff6a10, 1, 5, 0.6); playSfx('shell', DV);
      detachPart(wg, u, sideDir(u, DK).multiplyScalar(s * 10).setY(5), 8);
      delete ud.wingG[s];
      if (ud.ailerons) ud.ailerons = ud.ailerons.filter(p => inModel(p, m));
      if (ud.swing) ud.swing = ud.swing.filter(p => inModel(p, m));
      chunks(DV, 6, 0.5, looseVel(u, DK), 10);
    }
  }
  if (v.wingOff || (ud.cjParts && u.dmgW)) {                 // dragged down toward the missing wing, shaking
    m.rotation.z += Math.sin(time * 23 + u.id) * 0.04;      // the roll toward the missing wing is the sim's (airHurt)
    m.rotation.x += Math.sin(time * 17 + u.id) * 0.02;
  }
  // fires: an engine (or the torn wing root) on aircraft, a spot or two on deck for ships and vehicles
  if (f < 0.45 && near && d.domain !== 'bld') {
    v.fireT = (v.fireT || 0) - dt;
    if (v.fireT <= 0) {
      const air = d.domain === 'air', big = d.domain === 'sea';
      v.fireT = air ? 0.05 : 0.12;
      if (!v.spots) {
        const L = (d.len || 6) * 0.35, B = (d.beam || 3) * 0.3, y = (d.centerY || 1) + (big ? 2 : 0.8);
        v.spots = big ? [[rnd(-B, B), y, rnd(-L, L)], [rnd(-B, B), y, rnd(-L, L)]] : [[0, y, rnd(-1, 0)]];
      }
      let p;
      if (air && v.wingOff) p = [v.wingOff * 1.3, 0, -0.5];
      else if (air) p = ud.hot ? ud.hot[(Math.random() * ud.hot.length) | 0] : [0, 0, -1];
      else p = v.spots[(Math.random() * (f < 0.25 ? v.spots.length : 1)) | 0];
      m.updateMatrixWorld(); DV.set(p[0], p[1], p[2]).applyMatrix4(m.matrixWorld);
      const k = big ? 2.2 : air ? 1 : 1.3;
      fxSpawn(DV, Math.random() < 0.5 ? 0xff7a20 : 0xffb040, 0.5 * k, 2.2 * k, 0.28, air ? 0 : 3);
      if (Math.random() < 0.5) fxSpawn(DV, f < 0.25 ? 0x141414 : 0x353535, 0.8 * k, 4 * k, air ? 1.4 : 2.4, air ? 2 : 6, 0.5);
    }
  }
}
// knock parts from-to of a vehicle's shuffled list off its model (quiet: just take them away, e.g. for a model built
// while the unit was already damaged). Each one tumbles off to its own side with a flash.
function blowParts(u, v, m, from, to, quiet) {
  const ud = m.userData, ps = vehParts(u), sea = u.def.domain === 'sea';
  m.updateMatrixWorld(true);
  for (const [k] of ps.slice(from, to)) {
    const p = ud.vParts[k]; if (!p || !inModel(p, m)) continue;
    if (quiet) { p.parent.remove(p); continue; }
    const b = new THREE.Box3().setFromObject(p); if (b.isEmpty()) continue;
    b.getCenter(DV); const lx = m.worldToLocal(DV.clone()).x, k_ = sea ? 1.6 : 1;
    fxSpawn(DV, 0xffd060, 0.8 * k_, 4 * k_, 0.3); fxSpawn(DV, 0xff6a10, 0.8 * k_, 3.5 * k_, 0.5); fxSpawn(DV, 0x2a2a2a, 1 * k_, 5 * k_, 1.4, 3, 0.5);
    chunks(DV, 4, sea ? 0.8 : 0.4, looseVel(u, DK), 8);
    playSfx('shell', DV);
    const out = Math.abs(lx) > 0.4 ? Math.sign(lx) : (Math.random() < 0.5 ? 1 : -1);
    const bb = detachPart(p, u, sideDir(u, DK).multiplyScalar(out * rnd(3, 7) * k_).setY(rnd(5, 10) * (sea ? 1.3 : 1)), Math.random() < 0.6 ? rnd(2, 6) : 0);
    if (bb) bb.spin.multiplyScalar(1.6);
  }
  if (ud.turrets) ud.turrets = ud.turrets.filter(t => inModel(t, m));
}
// destroyed: the airframe breaks up, a tank's turret goes up in the air, bits everywhere
function breakUp(u, v, m) {
  const d = u.def, ud = m.userData, vel = looseVel(u, new THREE.Vector3());
  m.updateMatrixWorld(true);
  if (d.domain === 'air') {
    if (ud.wingG) for (const s of [1, -1]) if (ud.wingG[s] && Math.random() < 0.75) { detachPart(ud.wingG[s], u, sideDir(u, DK).multiplyScalar(s * rnd(8, 16)).setY(rnd(2, 8)), rnd(4, 9)); delete ud.wingG[s]; }
    if (ud.cjParts) for (const k in ud.cjParts) { const p = ud.cjParts[k]; if (p.parent !== m && inModel(p, m) && Math.random() < 0.3) detachPart(p, u, DK.set(rnd(-10, 10), rnd(3, 9), rnd(-10, 10)), rnd(0, 5)); }
    if (ud.tailG && Math.random() < 0.7) { detachPart(ud.tailG, u, DK.set(rnd(-6, 6), rnd(4, 10), rnd(-6, 6)), rnd(2, 6)); ud.tailG = null; }
    chunks(m.position, 7, 0.6, vel, 14);
  } else if (d.domain === 'land') {
    if (ud.vParts) for (const k in ud.vParts) { const p = ud.vParts[k]; if (inModel(p, m) && Math.random() < 0.35) detachPart(p, u, sideDir(u, DK).multiplyScalar(rnd(-8, 8)).setY(rnd(6, 14)), rnd(0, 4)); }
    const t = ud.turrets && ud.turrets[0];
    if (t && Math.random() < 0.75) { const b = detachPart(t, u, DK.set(rnd(-5, 5), rnd(18, 28), rnd(-5, 5)), rnd(3, 6)); if (b) b.spin.set(rnd(-3, 3), rnd(-6, 6), rnd(-3, 3)); }
    if (!ud.soldiers) { TC.copy(m.position); TC.y += (d.centerY || 1) + 1; chunks(TC, 6, 0.5, vel, 12); }
  } else {
    if (ud.vParts) for (const k in ud.vParts) { const p = ud.vParts[k]; if (inModel(p, m) && Math.random() < 0.3) detachPart(p, u, sideDir(u, DK).multiplyScalar(rnd(-10, 10)).setY(rnd(8, 18)), rnd(1, 6)); }
    TC.copy(m.position); TC.y += (d.centerY || 1) + 2; chunks(TC, d.domain === 'sea' ? 10 : 8, d.domain === 'sea' ? 1.4 : 1, vel, d.domain === 'sea' ? 16 : 12); }
}
// rubble cleared to make room for a new building or command post
function clearWreck(id) {
  const w = wreckById.get(id); if (!w) return;
  scene.remove(w.mesh); wreckById.delete(id); const i = wrecks.indexOf(w); if (i >= 0) wrecks.splice(i, 1);
}
function updateWrecks(dt) {
  for (const w of wrecks) {
    w.t += dt; const m = w.mesh;
    if (SPACE) {                               // no ground to fall to and no sea to sink in: she drifts, burning, and then goes up
      const big = w.def.len || 0, life = big ? 5 + big * 0.06 : w.def.domain === 'bld' ? 1e9 : 1.6;
      m.position.addScaledVector(w.vel, dt); w.vel.multiplyScalar(1 - 0.12 * dt); w.roll += (big ? w.tRoll * 0.25 : w.spin) * dt; w.pitch += (big ? 0.03 : 0.5) * w.tRoll * dt; if (w.def.domain !== 'bld') m.rotation.set(-w.pitch, w.yaw, w.roll, 'YXZ');
      w.smokeT -= dt; if (w.smokeT <= 0 && w.t < 60) { w.smokeT = big ? 0.3 : 0.07; const r = big * 0.35 || 2; TC.set(rnd(-0.3, 0.3) * r, rnd(-0.2, 0.3) * r, rnd(-1, 1) * r).applyEuler(m.rotation).add(m.position); fxSpawn(TC, Math.random() < 0.6 ? 0xff8a30 : 0xffd070, big ? 3 : 1, big ? 9 : 3, 0.6); }
      if (w.t > life) { boomFx(m.position, big ? big * 0.7 : 12); chunks(m.position, 8, big ? 2 : 0.5, w.vel, big ? 24 : 12); clearWreck(w.id); break; }
      continue;
    }
    if (w.state === 'fall') {
      w.vel.y -= 32 * dt; w.vel.x *= 1 - 0.25 * dt; w.vel.z *= 1 - 0.25 * dt;
      m.position.addScaledVector(w.vel, dt); w.roll += w.spin * dt; w.pitch = Math.max(-1.1, w.pitch - 0.5 * dt);
      m.rotation.set(-w.pitch, w.yaw, w.roll, 'YXZ');
      w.smokeT -= dt; if (w.smokeT <= 0) { w.smokeT = 0.06; fxSpawn(m.position, 0x1c1c1c, 1.5, 5, 1.6, 2, 0.6); if (Math.random() < 0.4) fxSpawn(m.position, 0xff7a20, 1, 2.5, 0.3); }
      const th = terrainH(m.position.x, m.position.z);
      if (m.position.y <= Math.max(th, World.water) + 1) {
        boomFx(m.position, w.def.radius * 2.5);
        if (th >= World.water) { m.position.y = th + 0.7; m.rotation.set(rnd(-0.25, 0.1), w.yaw, rnd(-0.5, 0.5), 'YXZ'); w.state = 'burn'; }
        else { splashLocal(m.position, w.def.radius * 2); m.position.y = World.water; w.baseY = World.water; w.state = 'sink'; w.t = 0; }
      }
      continue;
    }
    if (w.state === 'sink') {
      const air = w.def.domain === 'air', big = !air && w.def.len;
      // ships settle slowly (half a minute for a boat, over a minute for a battleship), then slip under for good
      w.k = Math.min(1, w.k + dt / (big ? clamp(w.def.len * 0.6, 30, 80) : 12));
      const depth = air ? w.def.radius * 0.25 : big ? w.def.beam * 0.42 + (w.k > 0.75 ? (w.k - 0.75) * 4 * (w.def.beam * 1.2 + 6) : 0) : (w.def.beam || 2) * 0.42;
      m.position.y = w.baseY - depth * w.k;
      if (air) m.rotation.set(0.5 * w.k, w.yaw, w.roll * (1 - w.k) + 0.3 * w.k, 'YXZ');
      else m.rotation.set((big ? 0.35 : 0.1) * w.k * w.k, w.yaw, w.tRoll * w.k, 'YXZ');
      if (w.k >= 1) { if (big) { clearWreck(w.id); break; } w.state = 'burn'; }
    }
    if (w.t < w.smokeFor) {
      w.smokeT -= dt;
      if (w.smokeT <= 0) {
        w.smokeT = 0.35;
        if (m.position.distanceToSquared(camera.position) < 1400 * 1400) { TC.copy(m.position); TC.y += (w.def.centerY || 1) + 2; smokeFx(TC, w.def.len ? 5 : 2.5); }
      }
    }
  }
}
// ---- shells, bullets, bombs, torpedoes and missiles in flight, with their trails
const PGEO = {
  bullet: new THREE.BoxGeometry(0.18, 0.18, 3.2), shell: new THREE.SphereGeometry(0.6, 6, 5),
  bomb: new THREE.CylinderGeometry(0.45, 0.3, 2.2, 6).rotateX(Math.PI / 2), nuke: new THREE.CylinderGeometry(1.5, 0.9, 6, 8).rotateX(Math.PI / 2), torpedo: new THREE.CylinderGeometry(0.45, 0.45, 5, 6).rotateX(Math.PI / 2),
  aam: new THREE.CylinderGeometry(0.24, 0.24, 3.6, 6).rotateX(Math.PI / 2)
};
PGEO.cluster = new THREE.CylinderGeometry(0.6, 0.45, 3, 6).rotateX(Math.PI / 2); PGEO.fire = PGEO.bomb;
PGEO.guided = new THREE.CylinderGeometry(0.5, 0.35, 3, 6).rotateX(Math.PI / 2); PGEO.depth = new THREE.CylinderGeometry(0.55, 0.55, 1.2, 8);
const PMAT = {
  bullet: new THREE.MeshBasicMaterial({ color: 0xffe27a }), shell: new THREE.MeshBasicMaterial({ color: 0xff9a3a }),
  bomb: new THREE.MeshLambertMaterial({ color: 0x2a2d28 }), nuke: new THREE.MeshLambertMaterial({ color: 0xd8c23a }), torpedo: new THREE.MeshLambertMaterial({ color: 0x30343a }),
  aam: new THREE.MeshBasicMaterial({ color: 0xf4f4ee })
};
PMAT.cluster = new THREE.MeshLambertMaterial({ color: 0x5a5a3a }); PMAT.fire = new THREE.MeshLambertMaterial({ color: 0x8a2a1a });
PMAT.guided = new THREE.MeshLambertMaterial({ color: 0x9aa0a6 }); PMAT.depth = new THREE.MeshLambertMaterial({ color: 0x2a3a4a });
// what the other eras shoot: arrows, bolts, stones, dragon fire, lasers and plasma (p.look, from the weapon that fired it)
const PLOOK = {
  arrow: [new THREE.BoxGeometry(0.07, 0.07, 1.7), new THREE.MeshLambertMaterial({ color: 0x6b4a2a })], bolt: [new THREE.CylinderGeometry(0.05, 0.13, 3.6, 5).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x54381f })],
  stone: [new THREE.DodecahedronGeometry(0.75, 0), new THREE.MeshLambertMaterial({ color: 0x7d776a })], none: [new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ visible: false })],
  flame: [new THREE.SphereGeometry(0.9, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0.7 })], fireball: [new THREE.SphereGeometry(1.4, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb040 })],
  laser: [new THREE.BoxGeometry(0.22, 0.22, 9), [0xff4a4a, 0x7dff5a].map(c => new THREE.MeshBasicMaterial({ color: c }))], plasma: [new THREE.SphereGeometry(1.15, 8, 6), [0x6fc8ff, 0xc77bff].map(c => new THREE.MeshBasicMaterial({ color: c }))]
};
PGEO.agm = new THREE.CylinderGeometry(0.34, 0.34, 4.2, 6).rotateX(Math.PI / 2); PGEO.ggm = new THREE.CylinderGeometry(0.16, 0.62, 7, 7).rotateX(Math.PI / 2);
PLOOK.agm = [PGEO.agm, new THREE.MeshLambertMaterial({ color: 0xd8dade, emissive: 0x333333 })]; PLOOK.ggm = [PGEO.ggm, new THREE.MeshLambertMaterial({ color: 0xe8e4d4, emissive: 0x333333 })];
function projMesh(p) { const k = PLOOK[p.look]; return k ? new THREE.Mesh(k[0], Array.isArray(k[1]) ? k[1][p.team === AXIS ? 1 : 0] : k[1]) : new THREE.Mesh(PGEO[p.kind], PMAT[p.kind]); }
function syncProjs(dt) {
  for (const p of projs) {
    let v = projViews.get(p.id);
    if (!v) { v = { mesh: projMesh(p), wake: 0, seen: 0 }; scene.add(v.mesh); projViews.set(p.id, v); }
    v.seen = viewFrame; v.mesh.position.copy(p.pos); T3.copy(p.pos).add(p.vel); v.mesh.lookAt(T3);
    if (dt > 0 && (p.look === 'flame' || p.look === 'fireball' || p.look === 'plasma') && p.pos.distanceToSquared(camera.position) < 810000) {
      v.wake -= dt; if (v.wake <= 0) { v.wake = 0.05; if (p.look === 'plasma') fxSpawn(p.pos, p.team === AXIS ? 0xa040ff : 0x3a9aff, 1.1, 0.3, 0.25, 0, 0.5); else { fxSpawn(p.pos, 0xff7a18, p.look === 'flame' ? 1 : 1.6, p.look === 'flame' ? 2.8 : 3, 0.35, 2, 0.7); if (Math.random() < 0.3) fxSpawn(p.pos, 0x2a2420, 1, 3.4, 0.9, 5, 0.35); } }
    }
    if (dt > 0 && (p.kind === 'aam' || (p.kind === 'torpedo' && p.swim))) {
      v.wake -= dt;
      if (v.wake <= 0 && p.kind === 'aam') { v.wake = 0.05; fxSpawn(p.pos, 0xe6e6e0, 0.7, 3.2, 0.8, 1, 0.5); }
      else if (v.wake <= 0) { v.wake = 0.12; TC.copy(p.pos).setY(World.water + 0.1); fxSpawn(TC, 0xffffff, 0.8, 2.4, 1.6, 0, 0.5); }
    }
  }
  for (const [id, v] of projViews) if (v.seen !== viewFrame) { scene.remove(v.mesh); projViews.delete(id); }
}
// ---- capture point beacons and the front line curtain
const BEAM_GEO = new THREE.CylinderGeometry(5, 5, 320, 8, 1, true);
const beams = [];
function ownerHex(o) { return o < 0 ? 0xf2f0e0 : TEAM_COL[o]; }
function ownerCss(o) { return o < 0 ? '#f2f0e0' : TEAM_CSS[o]; }
// a lighter shade of a side's colour, for small dots and text on dark maps
function lightCss(t) { const c = TEAM_COL[t]; return `rgb(${(c >> 16) + 255 >> 1},${(c >> 8 & 255) + 255 >> 1},${(c & 255) + 255 >> 1})`; }
// which way a capture point's progress bar is heading, and in whose colour
function progCss(p, light) { const t = WAR ? p.by : p.prog > 0 ? ALLY : AXIS; return t < 0 ? '#ccc' : light ? lightCss(t) : TEAM_CSS[t]; }
// Warlords: what an army is called on screen (its player's name, or its colour)
function lordName(t) { if (TH.world) return TH.countries[t]; if (SKIRMISH) return SIDE_PL[t][0].toUpperCase() + SIDE_PL[t].slice(1); const r = (Online.roster || []).find(q => q[2] === t); return r ? r[1] : t === me.team ? 'You' : TEAM_NAME[t] + ' warlord'; }
function lordLabel(t) { const n = lordName(t); return SKIRMISH || TH.world || n.endsWith(' warlord') ? n : `${n} (${TEAM_NAME[t]})`; }
function initPoints() {
  for (const p of POINTS) {
    const b = new THREE.Mesh(BEAM_GEO, new THREE.MeshBasicMaterial({ color: ownerHex(p.owner), transparent: true, opacity: 0.17, depthWrite: false, side: THREE.DoubleSide }));
    b.position.set(p.x, p.y + 175, p.z); b.userData.owner = p.owner; scene.add(b); beams.push(b);
  }
}
function syncPoints() {
  POINTS.forEach((p, i) => { const b = beams[i]; if (b && b.userData.owner !== p.owner) { b.userData.owner = p.owner; b.material.color.setHex(ownerHex(p.owner)); } });
}
// the front line, drawn in the world as a faint curtain following the ground
const FRONT_MAT = new THREE.MeshBasicMaterial({ color: 0xffb030, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
function refreshFront() {
  if (WAR) return;                     // no front line: everyone for themselves
  const path = frontPath(), pts = [], pos = [], H = 30;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 90));
    for (let k = 0; k < n; k++) pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  }
  pts.push(path[path.length - 1]);
  for (const q of pts) q[2] = Math.max(terrainH(q[0], q[1]), 3.5) + 0.5;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    pos.push(a[0], a[2], a[1], b[0], b[2], b[1], b[0], b[2] + H, b[1], a[0], a[2], a[1], b[0], b[2] + H, b[1], a[0], a[2] + H, a[1]);
  }
  if (frontMesh) { scene.remove(frontMesh); frontMesh.geometry.dispose(); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  frontMesh = new THREE.Mesh(geo, FRONT_MAT); frontMesh.frustumCulled = false; scene.add(frontMesh);
}

// -------------------------------------------------------------- the player
// the battle handed you a vehicle (deployed, or switched to another one)
function onControl(u) {
  focus = u.pos; focusDef = u.def; camYaw = u.yaw; camPitch = u.def.domain === 'air' && !u.def.heli ? 0 : -0.12;
  $('vname').textContent = u.def.name;
  $('vdomain').textContent = (PERSON[u.def.role] ? 'Survivor' : u.def.kindName ? u.def.kindName : TH.kinds && TH.kinds[u.def.domain] ? TH.kinds[u.def.domain] : u.def.heli ? 'Helicopter' : u.def.sub ? 'Submarine' : { air: 'Aircraft', land: 'Ground forces', sea: 'Warship' }[u.def.domain]) + ' · crew ' + u.def.crew;
  const alt = altOf(u);
  $('w2row').style.display = alt ? 'flex' : 'none'; if (alt) $('w2n').textContent = alt.label;
  const more = moreWeapons(u.def);
  [3, 4].forEach((n, i) => { const a = more[i]; $(`w${n}row`).style.display = a ? 'flex' : 'none'; $('touch').classList.toggle('no' + n, !a); if (a) { $(`w${n}n`).textContent = a.label; $('tW' + n).textContent = isMsl(a) ? 'Missile' : a.label.replace(/ fire$/i, '').split(' ').pop(); } });
  $('w1n').textContent = u.def.gun ? u.def.gunLabel || (u.def.gun.kind === 'shell' ? 'Main guns' : 'Machine guns') : 'Unarmed';
  const tc = $('touch'); tc.classList.toggle('heli', !!(u.def.heli || u.def.gunship)); tc.classList.toggle('sub', !!(u.def.sub || u.def.gunship || u.def.combo)); tc.classList.toggle('noalt', !alt);
  tc.classList.toggle('air', u.def.domain === 'air' && !TH.noChutes);
  if (alt) $('tAlt').textContent = alt.label.split(' ')[0];
  $('tDive').textContent = diveLabel(u);
  if (pendingDeploy) { const p = pendingDeploy; pendingDeploy = null; enterBattle(p.id, p.col, p.first, u); }
}
// C / the Dive button: a submarine dives or surfaces, a gunship swaps between pilot and gunner
function diveLabel(u) { if (u.def.combo) return 'Cast off'; return u.def.gunship ? (u.diveT > 0.5 ? 'Pilot' : 'Gunner') : u.diveT > 0.5 ? 'Rise' : 'Dive'; }
function diveKey() {
  if (state !== 'playing' || !me.unit || !(me.unit.def.sub || me.unit.def.gunship || me.unit.def.combo)) return;
  if (me.unit.def.gunship && me.unit.diveT > 0.5) { camYaw = me.unit.yaw; camPitch = 0; }   // back to pilot: level the view, which now steers
  if (Online.on) { Online.send({ t: 'dive' }); return; }        // the button label follows the next snapshot
  toggleDive(me); if (me.unit) $('tDive').textContent = diveLabel(me.unit);
}
// your vehicle is gone: the camera stays on the wreck until you pick another
function playerDied(u) {
  const w = wreckById.get(u.id); focus = w ? w.mesh.position : null;
  state = 'dead'; deadT = 2.6; input.fire = false; input.zoom = false;
}
// captured by an enemy prison van: the camera rides along with it to their prison (Enter skips the ride)
function beCaptive(van) {
  if (typeof van === 'number') van = units.find(u => u.id === van);
  state = 'captive'; input.fire = false; input.zoom = false;
  $('menu').classList.remove('on'); $('shop').classList.remove('on');
  if (van) { focus = van.pos; focusDef = van.def; }
  showBanner('Captured!', 'You are riding to the enemy prison. Press Enter (or Map) to skip the ride.');
}
function beFreed(how) {
  if (how === 'rescued' && state !== 'captive') { state = 'dead'; deadT = 2; return; }
  state = 'dead'; deadT = how === 'jailed' ? 2.5 : 1.5;
  showBanner(how === 'jailed' ? 'Locked up' : how === 'escaped' ? 'Escaped!' : 'Free', how === 'jailed' ? 'You lost $100. Pick a vehicle to rejoin the battle.' : 'Pick a vehicle to rejoin the battle.');
}
function skipRide() { if (state !== 'captive') return; if (Online.code) Online.send({ t: 'jail' }); else jailNow(me); }
// X: jump out of your aircraft (it flies on, burning, until it crashes)
function bailKey() {
  if (state !== 'playing' || !me.unit || me.unit.def.domain !== 'air') return;
  if (Online.code) Online.send({ t: 'bail' }); else bailOut(me);
}
function switchVehicle() { if (state !== 'playing') return; if (Online.on) Online.send({ t: 'switch' }); else switchUnit(me); }
function computeAim() {
  fwd(camYaw, camPitch, aimDir); const o = camera.position; let best = 1500;
  for (const u of units) {
    if (u === me.unit) continue;
    centerOf(u, TC).sub(o); const t = TC.dot(aimDir); if (t < 8 || t > best) continue;
    const r = u.def.len ? u.def.len * 0.4 : u.def.radius * 1.3;
    if (TC.lengthSq() - t * t < r * r) best = t;
  }
  for (let t = 10; t < best && !SPACE; t += 10) {
    TC.copy(o).addScaledVector(aimDir, t);
    if (TC.y < ground(TC.x, TC.z)) { best = t; break; }
  }
  aimPoint.copy(o).addScaledVector(aimDir, best);
}
function nearestToReticle(maxAng) {
  let best = null, ba = maxAng;
  for (const u of units) {
    if (u.team === me.team) continue;
    centerOf(u, TC).sub(camera.position); const dist = TC.length(); if (dist > 2600 * World.vis) continue;
    if (u.def.sub && u.dive > 0.5 && dist > 450) continue;
    const ang = Math.acos(clamp(TC.dot(aimDir) / dist, -1, 1)); if (ang < ba) { ba = ang; best = u; }
  }
  return best;
}
function snapZoom() {
  fwd(camYaw, camPitch, aimDir);
  const t = nearestToReticle(0.3); if (!t) return;
  centerOf(t, TC).sub(camera.position); const l = TC.length();
  camYaw = Math.atan2(TC.x, TC.z); camPitch = Math.asin(clamp(TC.y / l, -1, 1));
}
// the enemy aircraft in your missile seeker: the one you are zoomed on, or the nearest to the reticle
function playerLock() {
  const a = me.unit && altOf(me.unit); if (!a || a.kind !== 'aam') return null;
  if (zoomTarget && zoomTarget.def.domain === 'air' && !zoomTarget.dead) return zoomTarget;
  return airLock(me.team, camera.position, aimDir, 0.3, a.range);
}
// the same for missiles that hit tanks, ships and buildings
function groundLock() {
  const u = me.unit; if (!u) return null; const w = [altOf(u)].concat(moreWeapons(u.def)).filter(a => a && HITS_GROUND[a.kind]); if (!w.length) return null;
  if (zoomTarget && zoomTarget.def.domain !== 'air' && !zoomTarget.dead) return zoomTarget;
  return airLock(me.team, camera.position, aimDir, u.def.domain === 'air' ? 0.2 : 0.14, Math.max(...w.map(a => a.range)), true);
}
// what you are doing with the controls this frame, handed to the battle
function fillControls() {
  const c = me.ctl, k = input.keys, on = state === 'playing' && !!me.unit;
  if (on) computeAim();
  c.w = on && !!k.KeyW; c.s = on && !!k.KeyS; c.a = on && !!k.KeyA; c.d = on && !!k.KeyD; c.e = on && !!k.KeyE; c.q = on && !!k.KeyQ;
  c.fire = on && input.fire; c.alt = on && !!k.Space;
  c.yaw = camYaw; c.aimDir.copy(aimDir); c.aimPoint.copy(aimPoint); c.lock = on ? playerLock() : null;
  c.w3 = on && !!k.KeyR; c.w4 = on && !!k.KeyF; c.glock = on ? groundLock() : null;
}
function updateCamera(dt) {
  if (state === 'menu') {
    const a = performance.now() * 0.00006, B = BASE[me.team];
    const q = WAR ? (selCol < 0 || !POINTS[selCol] ? { x: B.x, y: SEA_AT(me.team) ? 0 : terrainH(B.x, B.z), z: B.z } : POINTS[selCol]) : selCol < 0 ? ENG[1] : PT(selCol, 1); camera.position.set(q.x + Math.sin(a) * 380, q.y + 150, q.z + Math.cos(a) * 380);
    camera.lookAt(q.x, q.y + 10, q.z); return;
  }
  if (TH.story && Story.view) { const v = Story.view; camera.position.set(v[0], v[1], v[2]); camera.lookAt(v[3], v[4], v[5]); return; }
  if (!focus) return;
  const d = focusDef; fov += ((input.zoom ? 17 : 60) - fov) * Math.min(1, dt * 10);
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
  const lim = d.domain === 'air' && !d.heli ? 1.3 : 1.0; camPitch = clamp(camPitch, -lim, lim);
  fwd(camYaw, camPitch, aimDir);
  const p = focus; camera.position.set(p.x, p.y + d.camH, p.z).addScaledVector(aimDir, -d.camDist);
  const g = ground(camera.position.x, camera.position.z) + (d.domain === 'sea' ? 3 : 1.5); if (camera.position.y < g) camera.position.y = g;
  T1.copy(camera.position).addScaledVector(aimDir, 100); camera.lookAt(T1);
}

// -------------------------------------------------------------- shop & menus
let shopTab = 'Air';
function statLine(d, load) {
  if (load && load !== 'std') { const a = makeOrdnance(d, load); if (a) d = Object.assign({}, d, { alt: a }); }
  if (d.domain === 'bld') return `${d.people} ${d.job}` + (d.perHead ? ` · +$${d.people * d.perHead} every ${INCOME_PERIOD}s` : '') + ` · ${d.hp} HP`;
  return `${d.hp} HP · speed ${d.speed}` + (d.gun ? ` · gun ${d.gun.dmg}` : '') + (d.alt ? ` · ${d.alt.label}` : '') + (d.pay ? ` · pays $${d.pay} a trip` : '');
}
function renderShop() {
  $('shopMoney').textContent = '$' + Math.floor(me.money).toLocaleString();
  const tabs = $('tabs'); tabs.innerHTML = '';
  const shopTabs = Object.keys(SHOP).filter(t => SHOP[t].length && !(t === 'Buildings' && SEA_AT(me.team))); if (!shopTabs.includes(shopTab)) shopTab = shopTabs[0];
  for (const t of shopTabs) {
    const b = document.createElement('button'); b.className = 'tab' + (t === shopTab ? ' on' : ''); b.textContent = t;
    b.onclick = () => { shopTab = t; renderShop(); }; tabs.append(b);
  }
  const box = $('shopCards'); box.innerHTML = '';
  const mobile = units.filter(u => u.team === me.team && u.def.domain !== 'bld').length;
  for (const id of SHOP[shopTab].map(i => sideId(i, me.team)).filter(id => id && !(Online.code && DEFS[id].custom))) {
    const d = DEFS[id], isB = d.domain === 'bld', nc = NONCOMBAT[d.role], own = isB || nc || Account.has(id);
    const full = isB ? !plots[me.team].some(p => !p.unit) : mobile >= UNIT_CAP + 8;
    const can = own && me.money >= d.cost && !full;
    const c = document.createElement('div'); c.className = 'card' + (own && (can || (!isB && !nc)) ? '' : ' no'); c.style.cursor = 'default';
    const price = isB || nc ? '$' + d.cost.toLocaleString() : `TIER ${d.tier} · ${own ? 'UNLOCKED' : 'LOCKED'}`;
    c.innerHTML = `<div class="k">${isB ? 'Building' : d.heli ? 'helicopter' : d.role}</div><div class="t"></div><div class="d"></div><div class="s"></div><div class="p">${price}</div><div class="row"></div>`;
    c.querySelector('.t').textContent = d.name; c.querySelector('.s').textContent = statLine(d);
    c.querySelector('.d').textContent = !own ? `Unlock ${BRANCH[d.domain]} tier ${d.tier} in the Armory on the campaign map.` : full && (isB || nc) ? (isB ? 'No free building plots.' : 'Force limit reached.') : d.desc;
    const row = c.querySelector('.row');
    const mk = (label, alt, fn, on) => { const b = document.createElement('button'); b.className = 'btn' + (alt ? ' alt' : ''); b.textContent = label; b.disabled = !on; b.onclick = fn; row.append(b); };
    if (isB) mk('Build', false, () => buy(id, false), can);
    else if (nc) mk(d.role === 'lander' ? 'Send convoy' : 'Launch', false, () => buy(id, false), can);
    else if (own) {
      mk(me.deployCd > 0 ? `Deploy in ${Math.ceil(me.deployCd)}s` : 'Deploy · free', false, () => buy(id, true), me.deployCd <= 0);
      mk('Escort $' + d.cost.toLocaleString(), true, () => buy(id, false), can);
    }
    box.append(c);
  }
}
// Every vehicle in a tier you have unlocked is free to deploy in (and respawn in). Extra computer-flown escorts,
// supply vehicles and buildings are paid for from this battle's war chest (buyFor in sim.js).
function buy(id, command) {
  const d = DEFS[id];
  if (command && d.domain !== 'bld' && !NONCOMBAT[d.role]) { deploy(id); return; }
  if (Online.on) { if (me.money >= d.cost) Online.send({ t: 'buy', id, col: selCol }); return; }   // the shop redraws with the next snapshot
  if (buyFor(me, id, selCol)) renderShop();
}
function toggleShop(on) {
  if (TH.story) return;                    // missions have no quartermaster
  if (on && state === 'playing') {
    state = 'shop'; $('shop').classList.add('on'); if (document.exitPointerLock) document.exitPointerLock(); input.fire = false; input.zoom = false;
    $('shopSub').textContent = Online.on ? 'The battle carries on while you shop: your vehicle keeps going.' : 'The battle is paused.'; renderShop();
  }
  else if (!on && state === 'shop') { state = 'playing'; $('shop').classList.remove('on'); }
}
// ---- campaign map: shown before the battle, after losing a vehicle, and on M (paused)
// The Allies push east from sector 0 (and their homeland, -1); the Axis push west from the last sector.
function frontCol() {
  if (WAR) return -1;
  const t = me.team; let c = t === ALLY ? 0 : COLS - 1;
  for (const p of POINTS) if (!p.eng && p.owner === t) c = t === ALLY ? Math.max(c, p.col) : Math.min(c, p.col);
  return c;
}
function canDeployIn(c) {
  if (WAR) return c < 0 || !!(POINTS[c] && (POINTS[c].owner === me.team || onBeach(c)));
  const t = me.team, home = t === ALLY ? c <= 0 : c === COLS - 1, next = frontCol() + (t === ALLY ? 1 : -1);
  return home || POINTS.some(p => secOf(p) === c && p.owner === t) || (TH.islands && c === next && c >= 0 && c < COLS);
}
// D-Day: the attackers can run in to any beach that is still in enemy hands
function onBeach(c) { return !!(WAR && TH.landing && TH.landing.team === me.team && POINTS[c] && POINTS[c].beach && POINTS[c].owner !== me.team); }
// islands: picking a sector the Allies hold nothing in means an amphibious landing there
function isLanding(c) { return !WAR && TH.islands && c >= 0 && !POINTS.some(p => secOf(p) === c && p.owner === me.team); }
function secPoints(c) { return WAR ? (c < 0 ? [] : [POINTS[c]]) : POINTS.filter(p => secOf(p) === c); }
function openMenu() {
  if (TH.story) return Story.pause();
  if (!canDeployIn(selCol)) selCol = frontCol();
  $('menu').classList.add('on'); if (document.exitPointerLock) document.exitPointerLock(); input.fire = false; input.zoom = false; renderMenu();
}
function toggleMap(on) {
  if (on && state === 'playing') { state = 'map'; openMenu(); }
  else if (!on && state === 'map' && TH.story) Story.resume();
  else if (!on && state === 'map') { state = 'playing'; $('menu').classList.remove('on'); }
}
function renderMenu() {
  const a = Account.data, mode = state;
  $('menuTitle').textContent = mode === 'dead' ? 'Vehicle lost' : mode === 'map' ? (WAR ? 'Battle map' : 'Campaign map') : LORDS && !TH.world ? 'Warlords' : (TH.game || 'Frontline 1944');
  const where = TH.landing && TH.landing.team === me.team ? 'the fleet, a beach or a point you hold' : WAR ? 'your base or a point you hold' : 'a sector on the map';
  $('menuSub').textContent = mode === 'dead' ? `The wreck stays where it fell. Pick ${where} and a vehicle to rejoin the battle.`
    : mode === 'map' ? (Online.on ? 'The battle carries on. Redeploy to another sector or visit the Armory.' : 'The battle is paused. Redeploy to another sector, visit the Armory, or end the ' + (SKIRMISH ? 'battle' : 'operation') + ' and bank your credits.')
      : Online.code ? (LORDS ? `Warlords battle ${Online.code} on the game server: you lead the ${TEAM_NAME[me.team]} army. Most score when the clock runs out wins. Pick ${where} and a vehicle.`
        : `Battle ${Online.code} on the game server. Pick ${where} and a vehicle to join the fight.`) : TH.str.goal;
  const ft = $('frontTabs'); ft.innerHTML = '';
  {                                                         // the war's real events, one mission after another
    const b = document.createElement('button'); b.className = 'tab story'; b.innerHTML = '★ Story of the War<small></small>'; b.querySelector('small').textContent = Story.progress();
    b.disabled = mode !== 'menu' || !!Online.code; b.onclick = () => Story.list(); ft.append(b);
  }
  for (const k of Object.keys(THEATRES).concat(Object.keys(BATTLES))) {
    const T = THEATRES[k] || BATTLES[k], b = document.createElement('button'); b.className = 'tab' + (k === TH.id ? ' on' : '');
    b.innerHTML = `${T.title}<small></small>`; b.querySelector('small').textContent = T.blurb;
    b.disabled = (mode !== 'menu' || Online.code) && k !== TH.id; if (b.disabled) b.title = Online.code ? 'Leave the online battle first' : 'End the operation first';
    b.onclick = () => { if (k !== TH.id && !b.disabled) switchTheatre(k); }; ft.append(b);
  }
  {                                                         // Warlords: everyone for themselves
    const b = document.createElement('button'); b.className = 'tab' + (LORDS && !TH.world ? ' on' : '');
    b.innerHTML = 'Warlords<small>Everyone for themselves</small>';
    b.disabled = (mode !== 'menu' || Online.code) && !(LORDS && !TH.world); if (b.disabled) b.title = Online.code ? 'Leave the online battle first' : 'End the operation first';
    b.onclick = () => { if (!(LORDS && !TH.world) && !b.disabled) switchTheatre('war4'); }; ft.append(b);
  }
  if (!Online.code && !WAR) for (const m of loadMaps()) {               // maps built in the map builder
    const k = 'map-' + m.id, b = document.createElement('button'); b.className = 'tab' + (k === TH.id ? ' on' : '');
    b.innerHTML = '<span></span><small></small>'; b.firstChild.textContent = m.name; b.querySelector('small').textContent = 'Custom · ' + THEATRES[m.base].title;
    b.disabled = mode !== 'menu' && k !== TH.id; if (b.disabled) b.title = 'End the operation first';
    b.onclick = () => { if (k !== TH.id && mode === 'menu') switchTheatre(k); }; ft.append(b);
  }
  if (mode === 'menu' && !Online.code && !WAR) {
    const b = document.createElement('button'); b.className = 'tab builder'; b.innerHTML = '✎ Map Builder<small>Make your own battlefield</small>';
    b.onclick = () => { location.href = 'editor.html' + (TH.custom ? '?map=' + TH.custom.id : ''); }; ft.append(b);
  }
  $('acct').innerHTML = `<b>${a.credits.toLocaleString()}</b> credits` + (mode !== 'menu' ? ` <i>+${me.stats.credits.toLocaleString()} this battle</i>` : '') + `<small>${a.battles} battles · ${a.wins} won · ${a.kills} kills · ${a.campaigns} campaigns won</small>`;
  const sec = secPoints(selCol), held = sec.filter(p => p.owner === me.team).length;
  if (WAR) {
    $('sectorInfo').innerHTML = (selCol < 0 ? (SEA_AT(me.team) ? 'Deploying with <b>your fleet</b>' : 'Deploying at <b>your base</b>' + (TH.noRunway ? '' : ' · runway and harbour')) : onBeach(selCol) ? `Landing at <b>${POINTS[selCol].name}</b> · ground forces go in by landing craft` : `Deploying at <b>${POINTS[selCol].name}</b>`) +
      (TH.landing && TH.landing.team === me.team ? ' · click a beach on the map to land there' : ' · click a point you hold on the map to deploy there') + (TH.goalLine ? ` · <b>${TH.goalLine(POINTS.map(p => p.owner))}</b>` : '');
    if (TH.world && mode === 'menu') {                               // which country to be
      const row = document.createElement('div'); row.className = 'warN'; row.innerHTML = '<span>Your country</span><select id="country" aria-label="Your country"></select>'; const s = row.lastChild;
      for (const c of COUNTRIES.slice().sort((a, b) => a[1] < b[1] ? -1 : 1)) { const o = document.createElement('option'); o.value = c[0]; o.textContent = c[1]; o.selected = c[0] === TH.country; s.append(o); }
      s.onchange = () => { try { localStorage.setItem(COUNTRY_KEY, s.value); } catch (e) { } location.reload(); }; $('sectorInfo').append(row);
    } else if (LORDS && mode === 'menu' && !Online.code) {                  // single player: how many armies
      const row = document.createElement('div'); row.className = 'warN'; row.innerHTML = '<span>Armies</span>';
      for (let k = 2; k <= 8; k++) { const b = document.createElement('button'); b.className = 'tab' + (k === NTEAMS ? ' on' : ''); b.textContent = k; b.onclick = () => { if (k !== NTEAMS) switchTheatre('war' + k); }; row.append(b); }
      $('sectorInfo').append(row);
    }
  } else
  $('sectorInfo').innerHTML = isLanding(selCol) ? `Landing on <b>${SECTORS[selCol]}</b> · ground forces make an amphibious assault on its beach; ships and aircraft join the battle offshore`
    : (selCol < 0 ? `Deploying in <b>${HOME_NAME}</b>` : `Deploying in the <b>${SECTORS[selCol]}</b> sector`) + ` · ${held} of ${sec.length} points held` + (selCol === frontCol() ? ' · front line' : '') + (selCol < 0 ? ' · home runway and harbour' : '');
  const tabs = $('menuTabs'); tabs.innerHTML = '';
  if ((menuTab === 'Hangar' || menuTab === 'Battle setup') && Online.code) menuTab = 'Deploy';
  if (menuTab === 'Hangar' && TH.only) menuTab = 'Deploy';
  for (const t of !Online.code ? ['Deploy'].concat(TH.only ? [] : ['Hangar'], ['Battle setup', 'Armory'], TH.world ? [] : ['Play together']) : ['Deploy', 'Armory', 'Play together']) {
    const b = document.createElement('button'); b.className = 'tab' + (t === menuTab ? ' on' : ''); b.textContent = t;
    b.onclick = () => { menuTab = t; renderMenu(); }; tabs.append(b);
  }
  $('starters').style.display = menuTab === 'Deploy' ? '' : 'none'; $('armory').style.display = menuTab === 'Armory' ? '' : 'none'; $('online').style.display = menuTab === 'Play together' ? '' : 'none';
  const kinds = hangarKinds(); if (!kinds.includes(hangarKind)) hangarKind = kinds[0];
  $('hangarKinds').style.display = menuTab === 'Hangar' ? '' : 'none';
  $('hangar').style.display = menuTab === 'Hangar' && hangarKind === 'Jets' ? '' : 'none';
  $('garage').style.display = menuTab === 'Hangar' && hangarKind !== 'Jets' ? '' : 'none';
  $('setup').style.display = menuTab === 'Battle setup' ? '' : 'none';
  if (menuTab === 'Deploy') renderStarters(); else if (menuTab === 'Armory') renderArmory(); else if (menuTab === 'Hangar') renderHangarKinds(); else if (menuTab === 'Battle setup') renderSetup(); else renderOnline();
  renderNameRow();
  const row = $('menuBtns'); row.innerHTML = '';
  const mk = (label, alt, fn) => { const b = document.createElement('button'); b.className = 'btn' + (alt ? ' alt' : ''); b.textContent = label; b.onclick = fn; row.append(b); };
  if (mode === 'map') mk('Back to battle', false, () => toggleMap(false));
  if (WAR && !Online.code && mode === 'menu') mk('Back to the campaign', true, () => switchTheatre('eu'));
  if (Online.code) {
    if (Online.on && Online.host && mode !== 'menu') mk('End the battle for everyone and bank credits', true, () => Online.send({ t: 'end' }));
    else if (Online.on && mode !== 'menu') mk('Leave the battle and bank credits', true, () => { Online.ws.close(); Online.on = false; showOver(); });
    else mk('Back to single player', true, () => Online.leave());
  } else if (mode !== 'menu') mk(SKIRMISH ? 'End the battle and bank credits' : WAR ? 'End the match and bank credits' : 'End operation and bank credits', true, () => endBattle());
}
// ---- the Hangar: the jet workshop (where jets fly), piggyback planes, tanks and boats
let hangarKind = 'Piggyback';
function hangarKinds() { return (JETS_OK ? ['Jets'] : []).concat(['Piggyback', 'Tanks', 'Boats']); }
function renderHangarKinds() {
  const row = $('hangarKinds'); row.innerHTML = '';
  for (const k of hangarKinds()) {
    const b = document.createElement('button'); b.className = 'tab' + (k === hangarKind ? ' on' : '');
    b.textContent = { Jets: 'Jet workshop', Piggyback: 'Strap planes together', Tanks: 'Tank workshop', Boats: 'Boat workshop' }[k];
    b.onclick = () => { hangarKind = k; renderMenu(); }; row.append(b);
  }
  if (hangarKind === 'Jets') renderHangar(); else renderGarage({ Piggyback: 'piggy', Tanks: 'tank', Boats: 'boat' }[hangarKind]);
}
// ---- Battle setup: how big each army is and which vehicles it may field (kept between visits; the host's go online)
const FORCES_KEY = 'frontline1944.forces';
function loadForces() { try { const o = JSON.parse(localStorage.getItem(FORCES_KEY)); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } }
function saveForces(o) { try { localStorage.setItem(FORCES_KEY, JSON.stringify(o)); } catch (e) { } if (!Online.code) setForces(o); }
const FORCE_SIZES = [[0.25, 'Tiny'], [0.5, 'Small'], [1, 'Normal'], [1.5, 'Large'], [2, 'Huge'], [2.5, 'Massive']];
function renderSetup() {
  const box = $('setup'); box.innerHTML = '';
  const f = loadForces() || { size: [1, 1], off: [[], []] }; f.size = f.size || [1, 1]; f.off = f.off || [[], []];
  const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (parent) parent.append(e); return e; };
  const cols = el('div', 'setupcols', box);
  for (const side of [0, 1]) {
    const col = el('div', 'arm', cols);
    el('div', 'k', col, side === 0 ? 'Your side' : 'The enemy');
    el('div', 't', col, side === 0 ? (LORDS ? 'Your army' : `${SIDE_PL[me.team]} and your allies`) : (LORDS ? 'Every other army' : `The ${SIDE_PL[1 - me.team]}`));
    const sr = el('div', 'grrow', col); el('span', 'lbl', sr, 'Army size');
    for (const [v, t] of FORCE_SIZES) { const b = el('button', 'tab' + (f.size[side] === v ? ' on' : ''), sr, t); b.onclick = () => { f.size[side] = v; saveForces(f); renderSetup(); }; }
    for (const br of ['Air', 'Land', 'Sea']) {
      if (!SHOP[br].length) continue;
      const g = el('div', 'grgroup', col), head = el('div', 'k', g, br + ' vehicles'), row = el('div', 'chips', g);
      const ids = SHOP[br].filter(id => DEFS[id] && !DEFS[id].custom && DEFS[id].role !== 'airlift' && !(DEFS[id].domain === 'bld'));
      const all = el('button', 'chip all', head, 'all'); all.onclick = () => { f.off[side] = f.off[side].filter(i => !ids.includes(i)); saveForces(f); renderSetup(); };
      const none = el('button', 'chip all', head, 'none'); none.onclick = () => { f.off[side] = f.off[side].filter(i => !ids.includes(i)).concat(ids); saveForces(f); renderSetup(); };
      for (const id of ids) {
        const sid = sideId(id, side === 0 ? me.team : WAR ? 1 : 1 - me.team) || id, on = !f.off[side].includes(id);
        const b = el('button', 'chip' + (on ? ' on' : ''), row, (DEFS[sid] || DEFS[id]).name); b.title = `Tier ${DEFS[id].tier} · ` + (DEFS[sid] || DEFS[id]).desc;
        b.onclick = () => { f.off[side] = on ? f.off[side].concat([id]) : f.off[side].filter(i => i !== id); saveForces(f); renderSetup(); };
      }
    }
  }
  renderNature(f, box, el);
  const n = el('div', 'note', box);
  n.textContent = 'Turned-off vehicles are never sent into battle by the computer (it picks others instead); the army size scales how many vehicles each side starts with and keeps in the field. ' +
    'Changes to which vehicles are used apply straight away; a new army size applies when a battle starts.' + (Online.code ? '' : ' Hosting an online battle uses these settings too.');
  const row = el('div', 'netrow', box);
  const rs = el('button', 'btn', row, state === 'menu' ? 'Restart the battle with these armies' : 'End this operation and restart with these armies');
  rs.onclick = () => { if (state !== 'menu' && !confirm('End this operation now (credits earned so far are banked) and start again?')) return; if (state !== 'menu') endBattle(); location.reload(); };
  const rd = el('button', 'btn alt', row, 'Back to normal armies'); rd.onclick = () => { localStorage.removeItem(FORCES_KEY); if (!Online.code) setForces(null); renderSetup(); };
}
// ---- nature in the Battle setup: how much of it there is, and (single player) setting a storm or a disaster off right now
const SUMMON = { level: 5 };
function renderNature(f, box, el) {
  if (!NATURE_ON) return; const nat = f.nature = f.nature || {}, col = el('div', 'arm nature', box); el('div', 'k', col, 'Nature'); el('div', 't', col, 'Storms, disasters and animals');
  for (const [k, name, opts] of [['storms', 'Hurricanes', [[0, 'Off'], [1, 'Normal'], [2, 'Wild']]], ['disasters', 'Disasters', [[0, 'Off'], [1, 'Normal'], [2, 'Wild']]], ['animals', 'Animals and snakes', [[0, 'Off'], [1, 'Normal'], [2, 'Wild']]], ['day', 'Day and night', [[0, 'Always day'], [1, 'On']]]]) {
    const r = el('div', 'grrow', col); el('span', 'lbl', r, name); const cur = nat[k] === undefined ? 1 : nat[k];
    for (const [v, t] of opts) { const b = el('button', 'tab' + (cur === v ? ' on' : ''), r, t); b.onclick = () => { nat[k] = v; saveForces(f); if (k === 'day' && !Online.code) Hazards.dayOn = v > 0; renderSetup(); }; }
  }
  if (Online.code) return;
  const r = el('div', 'grrow', col); el('span', 'lbl', r, 'Strength'); const i = el('input', '', r); i.type = 'range'; i.min = 1; i.max = 10; i.value = SUMMON.level; i.setAttribute('aria-label', 'Strength, 1 to 10'); const o = el('span', 'lvl', r); const show = () => { o.textContent = `Level ${SUMMON.level}: ${STORM_TEXT[SUMMON.level]}`; }; show(); i.oninput = () => { SUMMON.level = +i.value; show(); };
  const g = el('div', 'grrow', col); el('span', 'lbl', g, 'Start one now');
  for (const [k, t] of [['hurricane', 'Hurricane'], ['tornado', 'Tornado'], ['earthquake', 'Earthquake'], ['tsunami', 'Tsunami'], ['flood', 'Flood'], ['wildfire', 'Wildfire']]) { const b = el('button', 'tab', g, t); b.onclick = () => { const p = selCol >= 0 && secPoints(selCol)[0]; if (Hazards.summon(k, SUMMON.level, me.unit ? me.unit.pos : p || null)) { b.textContent = t + ' ✓'; setTimeout(() => { b.textContent = t; }, 1500); } else { b.textContent = 'No room here'; setTimeout(() => { b.textContent = t; }, 1500); } }; }
}
// ---- playing together on the game server: host a battle and read out its code, or join one with a code
function renderOnline() {
  const box = $('online'); box.innerHTML = '';
  const field = (label, id, value, ph) => {
    const l = document.createElement('label'); l.innerHTML = '<span></span><input>'; l.firstChild.textContent = label;
    const i = l.lastChild; i.id = id; i.value = value; i.placeholder = ph || ''; i.spellcheck = false; i.autocomplete = 'off'; box.append(l); return i;
  };
  const head = text => { const h = document.createElement('div'); h.className = 'nethead'; h.textContent = text; box.append(h); };
  const btn = (label, alt, fn, row) => { const b = document.createElement('button'); b.className = 'btn' + (alt ? ' alt' : ''); b.textContent = label; b.onclick = fn; row.append(b); return b; };
  const codeBox = (ph) => {
    const i = document.createElement('input'); i.className = 'netcodein'; i.placeholder = ph; i.maxLength = 8; i.autocomplete = 'off'; i.spellcheck = false;
    i.oninput = () => { i.value = i.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); }; return i;
  };
  if (Online.code) {                        // in a battle: its code, who is playing, and (versus) which side you are on
    const s = document.createElement('div'); s.className = 'netcode'; s.innerHTML = '<small>Battle code</small><b></b><span></span>';
    s.querySelector('b').textContent = Online.code; s.querySelector('span').textContent = Online.status; box.append(s);
    if (Online.roster.length) {
      head('Players');
      const list = document.createElement('div'); list.className = 'netlist';
      for (const r of Online.roster) {
        const d = document.createElement('div'); d.className = LORDS ? '' : r[2] === ALLY ? 'ally' : 'axis'; if (LORDS) d.style.borderLeftColor = TEAM_CSS[r[2]];
        const unit = r[3] && units.find(u => u.id === r[3]);
        d.innerHTML = '<b></b><span></span>'; d.firstChild.textContent = r[1] + (r[0] === me.id ? ' (you)' : '');
        d.lastChild.textContent = (LORDS ? TEAM_NAME[r[2]] + ' army · ' + (KIT[r[2]] === ALLY ? 'Allied' : 'Axis') + ' vehicles · score ' + Math.round(Score[r[2]]) : SIDE_PL[r[2]]) + ' · ' + (unit ? unit.def.name : 'choosing a vehicle'); list.append(d);
      }
      box.append(list);
    }
    if (Online.on && LORDS) {
      head('Your vehicles');
      const row = document.createElement('div'); row.className = 'netrow';
      for (const k of [ALLY, AXIS]) { const b = btn(`Fly the ${k === ALLY ? 'Allied' : 'Axis'} flag`, k !== KIT[me.team], () => Online.send({ t: 'kit', kit: k }), row); b.disabled = k === KIT[me.team] || !!me.unit; }
      box.append(row);
      const n = document.createElement('div'); n.className = 'note'; n.textContent = 'Your army fights in your colour either way; this picks which vehicles you and your computer forces field.' + (me.unit ? ' You can change it when you are not in a vehicle.' : ''); box.append(n);
    }
    if (Online.on && Online.mode === 'pvp') {
      head('Your side');
      const row = document.createElement('div'); row.className = 'netrow';
      for (const t of [ALLY, AXIS]) { const b = btn(`Fight for the ${SIDE_PL[t]}`, t !== me.team, () => Online.side(t), row); b.disabled = t === me.team || !!me.unit; }
      box.append(row);
      if (me.unit) { const n = document.createElement('div'); n.className = 'note'; n.textContent = 'You can change sides when you are not in a vehicle.'; box.append(n); }
    }
    return;
  }
  const addr = field('Game server', 'netAddr', Online.url(), 'e.g. frontline.scottjahn.opik.net');
  const name = field('Your name', 'netName', localStorage.getItem(NAME_KEY) || '', 'Shown above your vehicle to the other players');
  const save = () => { if (addr.value.trim()) localStorage.setItem(SERVER_KEY, addr.value.trim()); if (name.value.trim()) localStorage.setItem(NAME_KEY, name.value.trim().slice(0, 16)); };
  for (const i of [addr, name]) i.onkeydown = e => e.stopPropagation();
  head(LORDS || !TH.war ? `Host a battle on the ${TH.title}` : `Host a battle: ${TH.title}`);
  const hrow = document.createElement('div'); hrow.className = 'netrow';
  const own = codeBox('Code (optional)'); own.title = 'Pick your own code, 3 to 8 letters or numbers. Leave it empty for a random one.';
  hrow.append(own);
  btn('Co-op: all of us vs the computer', false, () => { save(); Online.hostGame(addr.value, 'coop', own.value); }, hrow);
  btn(`Versus: ${TEAM_NAME[ALLY]} vs ${TEAM_NAME[AXIS]}`, false, () => { save(); Online.hostGame(addr.value, 'pvp', own.value); }, hrow);
  own.onkeydown = e => e.stopPropagation();
  box.append(hrow);
  // Warlords: everyone for themselves, on a map made for the number of armies, for a set time
  const wrow = document.createElement('div'); wrow.className = 'netrow';
  const pick = (label, opts, val) => {
    const l = document.createElement('label'); l.className = 'netpick'; l.innerHTML = '<span></span><select></select>'; l.firstChild.textContent = label;
    for (const [v, t] of opts) { const o = document.createElement('option'); o.value = v; o.textContent = t; if (v === val) o.selected = true; l.lastChild.append(o); }
    wrow.append(l); return l.lastChild;
  };
  const armies = pick('Armies', [2, 3, 4, 5, 6, 7, 8].map(k => [k, k + (k === 2 ? ' armies' : '')]), LORDS ? NTEAMS : 4);
  const len = pick('Match', [5, 10, 15, 20, 30].map(k => [k, k + ' min']), 10);
  btn('Warlords: everyone for themselves', false, () => { save(); Online.hostGame(addr.value, 'ffa', own.value, { armies: +armies.value, len: +len.value }); }, wrow);
  box.append(wrow);
  head('Join a battle');
  const jrow = document.createElement('div'); jrow.className = 'netrow';
  const code = codeBox('CODE'); jrow.append(code);
  const join = btn('Join with code', true, () => { save(); Online.joinGame(code.value); }, jrow);
  code.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') join.onclick(); };
  box.append(jrow);
  const note = document.createElement('div'); note.className = 'note';
  note.textContent = Online.status || 'Co-op: everyone fights for the Allies against the computer, and the host\'s unlocks set how strong the enemy is. Versus: players split between the Allies and the Axis, with the computer filling both armies. Warlords: every player leads an army of their own colour (the computer leads the rest) and the best score when the clock runs out wins. Everyone keeps the credits they earn.';
  box.append(note);
}
// online: the name others see above your vehicle, changeable from the menu (and the respawn screen)
function renderNameRow() {
  const row = $('nameRow'); row.style.display = Online.code ? '' : 'none';
  if (!Online.code || row.firstChild) return;
  row.innerHTML = '<span>Playing as</span><input id="nameIn" maxlength="16" autocomplete="off" spellcheck="false"><small>Others see this above your vehicle</small>';
  const i = $('nameIn'); i.value = Online.name();
  const save = () => { if (i.value.trim() && i.value.trim() !== Online.name()) { Online.setName(i.value); showMsg(`You are now ${Online.name()}`, 'good'); } };
  i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); };
  i.onchange = save; i.onblur = save;
}
function renderStarters() {
  const box = $('starters'); box.innerHTML = ''; const cr = document.createElement('div'); cr.className = 'camorow'; cr.innerHTML = '<span>Camouflage</span>';
  for (const k in CAMOS) { const C = CAMOS[k], b = document.createElement('button'); b.className = 'camo' + (k === camoPick() ? ' on' : ''); b.textContent = C.label; const s = (C.cols || [0x6d7a4c, 0x8a8f94, 0x4d555e]).map((q, i) => '#' + ('00000' + (q || C.cols[0]).toString(16)).slice(-6)); b.style.backgroundImage = `linear-gradient(115deg, ${s[0]} 40%, ${s[1]} 40% 70%, ${s[2]} 70%)`; b.title = C.fits ? 'Hides you from the enemy where it matches the ground' : 'Just for looks'; b.onclick = () => { try { localStorage.setItem(CAMO_KEY, k); } catch (e) { } renderStarters(); }; cr.append(b); }
  box.append(cr);
  const ids = SHOP.Air.concat(SHOP.Land, SHOP.Sea).map(i => sideId(i, me.team)).filter(id => id && !NONCOMBAT[DEFS[id].role] && Account.has(id) && !(Online.code && DEFS[id].custom));
  if (!ids.includes(lastBought)) lastBought = ids[0];
  const wait = state === 'map' && me.deployCd > 0 && !onFoot();
  for (const id of ids) {
    const d = DEFS[id], c = document.createElement('button'); c.className = 'card' + (id === lastBought ? ' def' : '') + (wait ? ' no' : '');
    c.innerHTML = `<div class="k">${BRANCH[d.domain]} · tier ${d.tier}${id === lastBought && state === 'dead' ? ' · press Enter' : ''}</div><div class="t"></div><div class="d"></div><div class="s"></div>`;
    c.querySelector('.t').textContent = d.name; c.querySelector('.d').textContent = wait ? `Redeploy available in ${Math.ceil(me.deployCd)}s.` : d.desc; c.querySelector('.s').textContent = statLine(d);
    c.onclick = () => deploy(id); box.append(c);
    const opts = ordnanceOpts(d);
    if (opts.length > 1) {                    // aircraft: pick the bombs or missiles it carries
      const l = document.createElement('label'); l.className = 'load'; l.innerHTML = '<span>Load</span><select></select>';
      const sel = l.lastChild, cur = loadOf(id);
      for (const k of opts) { const o = document.createElement('option'); o.value = k; o.textContent = k === 'std' && d.alt ? d.alt.label : ORDNANCE[k].label; o.title = ORDNANCE[k].desc; if (k === cur) o.selected = true; sel.append(o); }
      for (const ev of ['click', 'mousedown', 'touchstart', 'keydown']) sel.addEventListener(ev, e => e.stopPropagation());
      l.addEventListener('click', e => e.stopPropagation());
      sel.onchange = () => { setLoad(id, sel.value); c.querySelector('.s').textContent = statLine(d, sel.value); };
      c.querySelector('.s').textContent = statLine(d, cur);
      c.append(l);
    }
  }
}
// the bombs or missiles you chose for each aircraft (kept between visits)
const CAMO_KEY = 'frontline1944.camo';
function camoPick() { try { const k = localStorage.getItem(CAMO_KEY); return CAMOS[k] ? k : 'std'; } catch (e) { return 'std'; } }
const LOADS_KEY = 'frontline1944.loads';
function loadsAll() { try { return JSON.parse(localStorage.getItem(LOADS_KEY)) || {}; } catch (e) { return {}; } }
function loadOf(id) { const d = DEFS[id], k = loadsAll()[id]; return d && k && ordnanceOpts(d).includes(k) ? k : 'std'; }
function setLoad(id, k) { const a = loadsAll(); a[id] = k; try { localStorage.setItem(LOADS_KEY, JSON.stringify(a)); } catch (e) { } }
function onFoot() { return !!(me.unit && !me.unit.dead && PERSON[me.unit.def.role]); }
function renderArmory() {
  const box = $('armory'); box.innerHTML = '';
  for (const br of ['air', 'land', 'sea']) {
    if (!SHOP[BRANCH[br]].length) continue;
    const t = Account.tier(br), col = document.createElement('div'); col.className = 'arm';
    col.innerHTML = `<div class="k">${BRANCH[br]} forces</div><div class="t">Tier ${t} of ${MAX_TIER}</div>`;
    for (let n = 1; n <= MAX_TIER; n++) {
      const names = SHOP[BRANCH[br]].filter(id => DEFS[id].tier === n && !NONCOMBAT[DEFS[id].role]).map(id => DEFS[id].name).join(', ');
      const r = document.createElement('div'); r.className = 'tier ' + (n <= t ? 'have' : n === t + 1 ? 'next' : 'lock');
      r.innerHTML = `<b>Tier ${n}${n <= t ? ' ✓' : ''}</b><span></span>`; r.querySelector('span').textContent = names;
      if (n === t + 1) {
        const b = document.createElement('button'); b.className = 'btn'; b.textContent = `Unlock · ${TIER_PRICE[n].toLocaleString()} credits`;
        b.disabled = Account.data.credits < TIER_PRICE[n]; b.onclick = () => { if (Account.unlock(br)) renderMenu(); }; r.append(b);
      }
      col.append(r);
    }
    box.append(col);
  }
  const note = document.createElement('div'); note.className = 'note';
  note.textContent = `Unlocks are permanent. Credits are paid out when a battle ends. The ${SIDE_PL[AXIS]} field the same tiers you have unlocked, so the war escalates with you.`;
  box.append(note);
}
// take command of a vehicle in the selected sector: free in any unlocked tier
// Online, the server hands the vehicle over a moment later (onControl), and the menu stays up until it does.
let pendingDeploy = null;
function deploy(id) {
  if (!Account.has(id) || !sideOk(id, me.team) || NONCOMBAT[DEFS[id].role] || state === 'over') return;
  const first = state === 'menu', redeploy = state === 'map' || state === 'shop', load = loadOf(id);
  if (redeploy && me.deployCd > 0 && !onFoot()) return;
  initAudio();
  if (Online.code) {
    if (!Online.on || pendingDeploy) return;
    const p = pendingDeploy = { id, col: selCol, first };
    Online.load = { id, load }; Online.send({ t: 'deploy', id, col: selCol, load, camo: camoPick() }); lockPointer();
    setTimeout(() => { if (pendingDeploy === p) { pendingDeploy = null; if (document.exitPointerLock) document.exitPointerLock(); showMsg('The server could not deploy that vehicle. Try again.', 'bad'); } }, 4000);
    return;
  }
  const u = deployPlayer(me, id, selCol, load, camoPick()); if (!u) return;     // your previous personal vehicle is withdrawn
  enterBattle(id, selCol, first, u);
}
function enterBattle(id, col, first, u) {
  lastBought = id;
  state = 'playing'; $('menu').classList.remove('on'); $('shop').classList.remove('on'); $('hud').style.display = 'block';
  if (first) { const s = World.info; showBanner(WAR ? (col < 0 ? (LORDS && !TH.world ? 'Warlords' : TH.game || TH.title) : secName(col)) : secName(col) + (col < 0 ? '' : ' sector'), LORDS ? `You are the ${TEAM_NAME[me.team]} army. ${s.name}: ${s.desc}.` : `${s.name}. ${s.desc}`); } else showMsg(`Deployed in ${DEFS[id].name}, ${secName(col)}`, 'good');
  if (u && u.landedAt) showMsg(`Amphibious landing! You are ashore below ${u.landedAt.name || 'the enemy capital'}.`, 'gold');
  if (!Online.code) lockPointer();
}
function lockPointer() { const cv = renderer.domElement; if (!touchMode && cv.requestPointerLock) { try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch (e) { } } }
const startAs = deploy;
function showRespawn() { openMenu(); }
// The battle is over (sim.js endBattle): winner is the side whose enemy headquarters fell, undefined when the clock
// ran out or the operation was called off. Credits are banked here; the state of the front is saved so the next
// battle carries on from it.
function showOver(winner) {
  if (TH.story) return Story.over(winner);
  if (WAR) return showWarOver(winner);
  const result = winner === undefined ? null : winner === me.team ? 'won' : 'lost', st = me.stats;
  state = 'over';
  $('menu').classList.remove('on'); $('shop').classList.remove('on'); if (document.exitPointerLock) document.exitPointerLock();
  const gain = ownedBy(me.team) - startOwned[me.team], win = result === 'won' || (!result && gain > 0);
  const rows = [[`Enemies destroyed (${st.kills})`, st.killCr], [`Points captured in person (${st.capCr / 250})`, st.capCr], ['Battle pay', 300]];
  if (gain > 0) rows.push([`Front line advanced (${gain} point${gain > 1 ? 's' : ''})`, gain * 150]);
  if (result === 'won') rows.push(['Campaign victory', 3000]);
  const total = rows.reduce((t, r) => t + r[1], 0);
  // the host's campaign carries on from this battle; someone who joined keeps their own campaign map as it was
  const keep = Online.code && (!Online.host || Online.mode === 'pvp');
  Account.reward({ credits: total, kills: st.kills, win, campaignWon: result === 'won' && !keep, owners: keep ? Account.data.camps[TH.id] : result ? null : POINTS.map(p => p.owner) });
  const vs = Online.mode === 'pvp';
  $('overTitle').textContent = result === 'won' ? (vs ? 'Victory' : 'Campaign won') : result === 'lost' ? (vs ? 'Defeat' : 'Campaign lost') : gain > 0 ? 'Ground gained' : gain < 0 ? 'Ground lost' : 'Stalemate';
  $('overSub').textContent = result === 'won' ? `The ${TEAM_NAME[1 - me.team]} headquarters is rubble. A new campaign begins, and you keep everything you have unlocked.`
    : result === 'lost' ? `The ${TEAM_NAME[me.team]} headquarters has fallen. The campaign starts over, but your unlocks and credits are safe.`
      : `The operation is over. The ${SIDE_PL[me.team]} hold ${ownedBy(me.team)} of ${POINTS.length} points; the front stays where you left it for the next battle.`;
  const box = $('overRows'); box.innerHTML = '';
  for (const r of rows.concat([['Credits earned', total], ['Credits in the bank', Account.data.credits]])) {
    const a = document.createElement('span'), b = document.createElement('b'); a.textContent = r[0]; b.textContent = (r[0] === 'Credits in the bank' ? '' : '+') + r[1].toLocaleString(); box.append(a, b);
  }
  setTimeout(() => $('over').classList.add('on'), result ? 2500 : 500);
}
// Warlords is a match of its own: it pays credits like a battle (more for a better place) and keeps no campaign map
function showWarOver(winner) {
  const st = me.stats, order = TEAMS.slice().sort((a, b) => Score[b] - Score[a]), place = order.indexOf(me.team) + 1;
  state = 'over';
  $('menu').classList.remove('on'); $('shop').classList.remove('on'); if (document.exitPointerLock) document.exitPointerLock();
  const rows = [[`Enemies destroyed (${st.kills})`, st.killCr], [`Points captured in person (${st.capCr / 250})`, st.capCr], ['Battle pay', 300]];
  const won = winner === me.team;
  if (SKIRMISH && won) rows.push(['Victory', 1000]);
  const placing = SKIRMISH ? 0 : Math.round(800 * (NTEAMS - place) / (NTEAMS - 1) / 50) * 50; if (placing > 0) rows.push([`Finished ${ordinal(place)} of ${NTEAMS}`, placing]);
  const total = rows.reduce((t, r) => t + r[1], 0);
  Account.reward({ credits: total, kills: st.kills, win: SKIRMISH ? won : place === 1, campaignWon: false, owners: null });
  $('overTitle').textContent = SKIRMISH ? (won ? 'Victory' : winner === undefined ? 'Battle called off' : 'Defeat') : place === 1 ? 'Victory' : ordinal(place) + ' place';
  $('overSub').textContent = (TH.goalLine ? TH.goalLine(POINTS.map(p => p.owner)) + '. ' : '') + order.map((t, i) => `${i + 1}. ${lordLabel(t)} ${Math.round(Score[t])}`).join(' · ');
  const box = $('overRows'); box.innerHTML = '';
  for (const r of rows.concat([['Credits earned', total], ['Credits in the bank', Account.data.credits]])) {
    const a = document.createElement('span'), b = document.createElement('b'); a.textContent = r[0]; b.textContent = (r[0] === 'Credits in the bank' ? '' : '+') + r[1].toLocaleString(); box.append(a, b);
  }
  setTimeout(() => $('over').classList.add('on'), 1200);
}
function ordinal(n) { return n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'); }
// -------------------------------------------------------------- HUD
let ovCtx, miniCtx, miniBg;
function drawOverlay() {
  const cv = $('ov'), w = cv.width, h = cv.height, c = ovCtx; c.clearRect(0, 0, w, h);
  if (state !== 'playing' && state !== 'dead' && state !== 'captive') { zoomTarget = null; return; }
  if (TH.story) Story.draw(c, w, h);
  zoomTarget = null;
  if (input.zoom && me.unit) zoomTarget = nearestToReticle(0.1);
  for (const u of units) {
    if (u === me.unit) continue;
    const pilot = Online.pilots.get(u.id), dist = u.pos.distanceTo(camera.position);
    // friends' vehicles are marked wherever they are; other markers only show nearby
    const maxD = pilot && pilot.team === me.team ? 9000 : (u.def.domain === 'bld' ? 1100 : 2000) * World.vis * (pilot ? 1.5 : 1);
    if (dist > maxD) continue;
    if (u.team !== me.team && u.def.sub && u.dive > 0.5 && dist > 450) continue;
    T1.copy(u.pos); T1.y += (u.def.centerY || 0) + (u.def.len ? u.def.beam * 1.6 : u.def.radius * 0.9) + 3; T1.project(camera);
    if (T1.z > 1 || Math.abs(T1.x) > 1 || Math.abs(T1.y) > 1) continue;
    const sx = (T1.x + 1) / 2 * w, sy = (1 - T1.y) / 2 * h, en = u.team !== me.team, s = u === zoomTarget ? 8 : 5;
    c.fillStyle = WAR ? TEAM_CSS[u.team] : en ? '#ff5a4d' : '#5b93ff'; c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 1;
    c.beginPath();
    if (en) { c.moveTo(sx, sy - s); c.lineTo(sx + s, sy); c.lineTo(sx, sy + s); c.lineTo(sx - s, sy); }
    else { c.moveTo(sx - s, sy - s * 0.7); c.lineTo(sx + s, sy - s * 0.7); c.lineTo(sx, sy + s * 0.8); }
    c.closePath(); c.fill(); c.stroke();
    if (pilot) {                          // a person, not the computer: ringed, with a name tag in their side's colour
      const col = WAR ? TEAM_CSS[u.team] : en ? '#e0443a' : '#2f6fe6';
      c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.55)'; c.beginPath(); c.arc(sx, sy, s + 7, 0, 6.283); c.stroke();
      c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke();
      c.font = '800 14px "Trebuchet MS",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const label = pilot.name + (dist > 600 ? '  ' + (dist * 3 / 5280).toFixed(1) + ' mi' : ''), tw = c.measureText(label).width + 14, ty = sy - s - 22;
      c.fillStyle = col; c.strokeStyle = '#fff'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(sx - tw / 2, ty - 10); c.lineTo(sx + tw / 2, ty - 10); c.lineTo(sx + tw / 2, ty + 10); c.lineTo(sx + 5, ty + 10); c.lineTo(sx, ty + 15);
      c.lineTo(sx - 5, ty + 10); c.lineTo(sx - tw / 2, ty + 10); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.fillText(label, sx, ty + 1); c.textBaseline = 'alphabetic';
    }
    if (dist < 420 || u === zoomTarget) {
      const bw = 34; c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(sx - bw / 2, sy - s - 8, bw, 4);
      c.fillStyle = en ? '#ff5a4d' : '#7fd66a'; c.fillRect(sx - bw / 2, sy - s - 8, bw * clamp(u.hp / u.maxHp, 0, 1), 4);
    }
  }
  c.font = '700 11px "Trebuchet MS",sans-serif'; c.textAlign = 'center';
  for (const p of POINTS) {                // capture point markers
    T1.set(p.x, p.y + 75, p.z); const dist = T1.distanceTo(camera.position); if (dist > 5200 || (TH.world && dist > 1700 && p.owner !== me.team && !canCap(p, me.team))) continue;
    T1.project(camera); if (T1.z > 1 || Math.abs(T1.x) > 1 || Math.abs(T1.y) > 1) continue;
    const sx = (T1.x + 1) / 2 * w, sy = (1 - T1.y) / 2 * h;
    c.fillStyle = WAR ? ownerCss(p.owner) : p.owner < 0 ? '#f2f0e0' : p.owner === ALLY ? '#5b93ff' : '#ff5a4d'; c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(sx - 5, sy - 12); c.lineTo(sx + 9, sy - 7); c.lineTo(sx - 5, sy - 2); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(sx - 5, sy - 13); c.lineTo(sx - 5, sy + 4); c.stroke();
    const label = p.name + ' · ' + (dist * 3 > 5000 ? (dist * 3 / 5280).toFixed(1) + ' mi' : Math.round(dist * 3 / 10) * 10 + ' ft');
    c.lineWidth = 3; c.strokeText(label, sx, sy + 17); c.fillStyle = '#f4f1e2'; c.fillText(label, sx, sy + 17);
    if (p.prog) { const bw = 46; c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(sx - bw / 2, sy + 22, bw, 5); c.fillStyle = progCss(p); c.fillRect(sx - bw / 2, sy + 22, bw * Math.min(1, Math.abs(p.prog)), 5); }
  }
  const gl = state === 'playing' ? groundLock() : null;
  if (gl) {                                 // ground missile lock: corner brackets
    T1.copy(gl.pos); T1.y += gl.def.centerY || 0; T1.project(camera); const a = altOf(me.unit), ready = me.unit.cd3 <= 0 || (a && HITS_GROUND[a.kind] && me.unit.cdAlt <= 0);
    if (T1.z < 1) { const sx = (T1.x + 1) / 2 * w, sy = (1 - T1.y) / 2 * h, b = 19; c.strokeStyle = ready ? '#ffb02e' : 'rgba(255,255,255,.45)'; c.lineWidth = 2.5; c.beginPath(); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(sx + i * b, sy + j * (b - 9)); c.lineTo(sx + i * b, sy + j * b); c.lineTo(sx + i * (b - 9), sy + j * b); } c.stroke(); }
  }
  const lk = state === 'playing' ? playerLock() : null;
  if (lk) {                                 // missile seeker lock box
    T1.copy(lk.pos); T1.y += lk.def.centerY || 0; T1.project(camera);
    if (T1.z < 1) {
      const sx = (T1.x + 1) / 2 * w, sy = (1 - T1.y) / 2 * h, ready = me.unit.cdAlt <= 0, b = 16;
      c.strokeStyle = ready ? '#ff3b30' : 'rgba(255,255,255,.6)'; c.lineWidth = 2; c.strokeRect(sx - b, sy - b, b * 2, b * 2);
      c.fillStyle = c.strokeStyle; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.6)';
      const t = ready ? 'LOCK' : 'RELOADING'; c.strokeText(t, sx, sy - b - 5); c.fillText(t, sx, sy - b - 5);
    }
  }
  if (state === 'playing' && me.unit && me.unit.doomed && !TH.noChutes && time % 0.6 < 0.4) {
    c.font = '800 24px "Trebuchet MS",sans-serif'; c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.7)'; c.fillStyle = '#ff5a1e'; c.textAlign = 'center';
    const t = touchMode ? 'GOING DOWN · TAP BAIL OUT' : 'GOING DOWN · PRESS X TO BAIL OUT'; c.strokeText(t, w / 2, h * 0.24); c.fillText(t, w / 2, h * 0.24);
  }
  if (state === 'captive') {
    c.font = '800 22px "Trebuchet MS",sans-serif'; c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.7)'; c.fillStyle = '#f2c14e'; c.textAlign = 'center';
    const t = 'CAPTURED · riding to the enemy prison · Enter skips the ride'; c.strokeText(t, w / 2, h * 0.72); c.fillText(t, w / 2, h * 0.72);
  }
  if (me.unit && projs.some(p => p.kind === 'aam' && p.tgt === me.unit) && time % 0.5 < 0.32) {
    c.font = '800 20px "Trebuchet MS",sans-serif'; c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.7)'; c.fillStyle = '#ff3b30';
    c.strokeText('MISSILE INBOUND · TURN HARD', w / 2, h * 0.3); c.fillText('MISSILE INBOUND · TURN HARD', w / 2, h * 0.3);
  }
  if (state === 'playing') {
    const cx = w / 2, cy = h / 2, r = input.zoom ? 26 : 14;
    c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 4; ret(c, cx, cy, r); c.strokeStyle = zoomTarget ? '#ff7a6a' : '#f2c14e'; c.lineWidth = 1.8; ret(c, cx, cy, r);
    c.fillStyle = c.strokeStyle; c.fillRect(cx - 1, cy - 1, 2, 2);
  }
  if (hurtFlash > 0) { c.fillStyle = `rgba(255,40,20,${hurtFlash * 0.7})`; c.fillRect(0, 0, w, h); }
  if (nukeFlash > 0) { c.fillStyle = `rgba(255,252,235,${Math.min(1, nukeFlash)})`; c.fillRect(0, 0, w, h); }
}
function ret(c, x, y, r) {
  c.beginPath(); c.arc(x, y, r, 0, 6.283); c.stroke(); c.beginPath();
  c.moveTo(x - r - 8, y); c.lineTo(x - r * 0.45, y); c.moveTo(x + r * 0.45, y); c.lineTo(x + r + 8, y);
  c.moveTo(x, y - r - 8); c.lineTo(x, y - r * 0.45); c.moveTo(x, y + r * 0.45); c.lineTo(x, y + r + 8); c.stroke();
}
// shared map drawing: a pre-rendered picture of the whole theatre, the front line, capture points and units
let mapBgCv = null, campCtx = null;
// a picture of deep space for the maps
function starMap(w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'), R = rng32(9); c.fillStyle = '#070a18'; c.fillRect(0, 0, w, h);
  for (const [x, y, r, k] of [[0.25, 0.3, 0.4, '#2a1450'], [0.8, 0.65, 0.45, '#0f2c50'], [0.55, 0.9, 0.3, '#3a1030']]) { const g = c.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * w); g.addColorStop(0, k); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
  for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(255,255,255,${0.15 + R() * 0.7})`; const s = R() < 0.06 ? 2 : 1; c.fillRect(R() * w, R() * h, s, s); }
  for (let i = 0; i < 160; i++) { c.fillStyle = 'rgba(150,135,115,.4)'; c.beginPath(); c.arc(R() * w, R() * h, 1 + R() * 3, 0, 6.3); c.fill(); }
  return cv;
}
function mapBg() {
  if (mapBgCv) return mapBgCv;
  if (SPACE) return mapBgCv = starMap(1400, 750);
  const w = 1400, h = 750; mapBgCv = document.createElement('canvas'); mapBgCv.width = w; mapBgCv.height = h; const b = mapBgCv.getContext('2d');
  const lo = TH.mapLand || (TH.ground === 'sand' ? '#9c875a' : ''), hi = lo ? '#' + new THREE.Color(lo).multiplyScalar(1.1).getHexString() : '';      // sand, ash or snow instead of grass
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
    const wx = (x / w * 2 - 1) * MAP.x, wz = (y / h * 2 - 1) * MAP.z, t = terrainH(wx, wz);
    b.fillStyle = t > 94 ? '#dcdcd6' : t > 34 ? '#7d735f' : t > 0.5 && forestAt(wx, wz) > 0.3 ? '#2f4c29' : t > 9 ? hi || '#4f6b3c' : t > 0.5 ? lo || '#46663a' : t > -3 ? '#8a8560' : t > -14 ? '#1c4a66' : '#17405a'; b.fillRect(x, y, 2, 2);
  }
  return mapBgCv;
}
function drawFrontLine(c, X, Z, lw) {
  if (WAR) return;
  const path = frontPath();
  c.beginPath(); path.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](X(q[0]), Z(q[1])));
  c.lineJoin = 'round'; c.strokeStyle = 'rgba(0,0,0,.65)'; c.lineWidth = lw + 2; c.stroke();
  c.setLineDash([7, 5]); c.strokeStyle = '#ffd24a'; c.lineWidth = lw; c.stroke(); c.setLineDash([]);
}
function drawPointDots(c, X, Z, r, names) {
  for (const p of POINTS) {
    const x = X(p.x), z = Z(p.z);
    c.beginPath(); c.arc(x, z, r, 0, 6.3); c.fillStyle = ownerCss(p.owner); c.fill();
    c.lineWidth = 1.5; c.strokeStyle = p.contest ? '#ffd24a' : '#101010'; c.stroke();
    if (p.prog) { c.beginPath(); c.arc(x, z, r + 3, -Math.PI / 2, -Math.PI / 2 + Math.abs(p.prog) * 6.283); c.strokeStyle = progCss(p, true); c.lineWidth = 2.5; c.stroke(); }
    if (names) { c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.75)'; c.strokeText(p.name, x, z + r + 13); c.fillStyle = '#f4f1e2'; c.fillText(p.name, x, z + r + 13); }
  }
}
function drawUnitDots(c, X, Z, k) {
  const fogR = 1500 * World.vis;
  for (const u of units) {
    if (u === me.unit || u.def.model === 'outpost' || u.def.model === 'seafort') continue;
    if (u.team !== me.team && World.vis < 0.6 && focus && hdist(u.pos, focus) > fogR && u.def.domain !== 'bld') continue;
    if (u.team !== me.team && u.def.sub && u.dive > 0.5 && focus && hdist(u.pos, focus) > 450) continue;
    c.fillStyle = WAR ? lightCss(u.team) : u.team === ALLY ? '#8fb8ff' : '#ff8a7a';
    const x = X(u.pos.x), z = Z(u.pos.z);
    if (u.def.model === 'airport') c.fillRect(x - 9 * k, z + 1, 18 * k, 2);
    if (u.def.domain === 'bld') { const q = (u.def.model === 'hq' ? 7 : 4) * k; c.fillRect(x - q / 2, z - q / 2, q, q); }
    else if (u.def.domain === 'air') { c.beginPath(); c.moveTo(x, z - 3 * k); c.lineTo(x + 3 * k, z + 2 * k); c.lineTo(x - 3 * k, z + 2 * k); c.fill(); }
    else { c.beginPath(); c.arc(x, z, (u.def.domain === 'sea' ? 3 : 2) * k, 0, 6.3); c.fill(); }
  }
  drawPilots(c, X, Z, 4, true);
}
// other people's vehicles on a map: a white ring and their name
function drawPilots(c, X, Z, r, names) {
  for (const u of units) {
    const pilot = Online.pilots.get(u.id); if (!pilot || (pilot.team !== me.team && hdist(u.pos, focus || u.pos) > 1500 * World.vis)) continue;
    const x = X(u.pos.x), z = Z(u.pos.z);
    c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, z, r, 0, 6.3); c.stroke();
    if (!names) continue;
    c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.8)'; c.strokeText(pilot.name, x, z - r - 3);
    c.fillStyle = WAR ? lightCss(pilot.team) : pilot.team === ALLY ? '#bcd4ff' : '#ffb3a8'; c.fillText(pilot.name, x, z - r - 3);
  }
}
// the corner map shows the ground around you; M opens the whole campaign
function drawMini() {
  const cv = $('mini'), w = cv.width, h = cv.height, c = miniCtx, bg = mapBg();
  const span = 1500, spanZ = span * h / w, f = focus ? focus : WAR ? (selCol < 0 || !POINTS[selCol] ? BASE[me.team] : POINTS[selCol]) : selCol < 0 ? ENG[1] : PT(selCol, 1);
  const cx = clamp(f.x, -MAP.x + span, MAP.x - span), cz = clamp(f.z, -MAP.z + spanZ, MAP.z - spanZ);
  const kx = bg.width / (2 * MAP.x), kz = bg.height / (2 * MAP.z);
  c.drawImage(bg, (cx - span + MAP.x) * kx, (cz - spanZ + MAP.z) * kz, 2 * span * kx, 2 * spanZ * kz, 0, 0, w, h);
  const X = x => (x - cx + span) / (2 * span) * w, Z = z => (z - cz + spanZ) / (2 * spanZ) * h;
  c.fillStyle = 'rgba(20,20,20,.8)'; for (const k of wrecks) c.fillRect(X(k.mesh.position.x) - 1, Z(k.mesh.position.z) - 1, 2, 2);
  c.fillStyle = '#fff'; for (const b of World.icebergs) if (b.k > 0.3) { c.beginPath(); c.arc(X(b.x), Z(b.z), 2, 0, 6.3); c.fill(); }
  drawFrontLine(c, X, Z, 1.5);
  c.font = '700 9px "Trebuchet MS",sans-serif'; c.textAlign = 'center';
  Wild.drawMap(c, X, Z, false); drawPointDots(c, X, Z, 5, true); drawUnitDots(c, X, Z, 1);
  if (focus) {
    const p = focus, x = X(p.x), z = Z(p.z);
    c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, z, 4, 0, 6.3); c.stroke();
    c.beginPath(); c.moveTo(x, z); c.lineTo(x + Math.sin(camYaw) * 12, z + Math.cos(camYaw) * 12); c.stroke();
  }
}
// ---- campaign map: the whole theatre from above, drawn from the same outlines the terrain is built from
let euBg = null;
function euXY(lon, lat, w, h) { return [(lon - GEO.lon0) / (GEO.lon1 - GEO.lon0) * w, (GEO.lat1 - lat) / (GEO.lat1 - GEO.lat0) * h]; }
function euWorld(x, z, w, h) { return [(x / MAP.x + 1) / 2 * w, (z / MAP.z + 1) / 2 * h]; }
function euLane(l, idx, w, h) { const q = lanePos(l, idx); return euWorld(q.x, q.z, w, h); }
function euPoint(p, w, h) { return euWorld(p.x, p.z, w, h); }
function euFront(l, w, h) { return euLane(l, frontIdx(l), w, h); }
function drawEuBg(w, h) {
  if (SPACE) { euBg = starMap(w, h); return; }
  euBg = document.createElement('canvas'); euBg.width = w; euBg.height = h; const c = euBg.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#163a52'); g.addColorStop(1, '#1d4a66'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(255,255,255,.05)'; c.lineWidth = 1;                 // graticule
  const gs = TH.grid;
  for (let lon = Math.ceil(GEO.lon0 / gs[0]) * gs[0]; lon < GEO.lon1; lon += gs[0]) { const q = euXY(lon, 0, w, h); c.beginPath(); c.moveTo(q[0], 0); c.lineTo(q[0], h); c.stroke(); }
  for (let lat = Math.ceil(GEO.lat0 / gs[1]) * gs[1]; lat < GEO.lat1; lat += gs[1]) { const q = euXY(0, lat, w, h); c.beginPath(); c.moveTo(0, q[1]); c.lineTo(w, q[1]); c.stroke(); }
  // the land (outlines plus any land / water stamps) as a mask, then shallows, the beach line and the land on top
  const mask = document.createElement('canvas'); mask.width = w; mask.height = h;
  paintLand(mask.getContext('2d'), LAND, TERRAIN, (lon, lat) => euXY(lon, lat, w, h), w / (2 * MAP.x), '#000');
  const layer = (col, grow) => {
    const L = document.createElement('canvas'); L.width = w; L.height = h; const lc = L.getContext('2d');
    for (let a = 0; a < 8 && grow; a++) lc.drawImage(mask, Math.cos(a * 0.785) * grow, Math.sin(a * 0.785) * grow);
    lc.drawImage(mask, 0, 0); lc.globalCompositeOperation = 'source-in'; lc.fillStyle = col; lc.fillRect(0, 0, w, h); return L;
  };
  c.globalAlpha = 0.25; c.drawImage(layer('rgb(120,170,190)', 4.5), 0, 0); c.globalAlpha = 1;   // shallows
  c.drawImage(layer('#c9c08f', 1.2), 0, 0); c.drawImage(layer(TH.mapLand || (TH.ground === 'sand' ? '#9c875a' : '#4b6a3d'), 0), 0, 0);
  // relief and woods, shaded from the real terrain heights
  if (TERRAIN.some(s => s[0] === 'mtn' || s[0] === 'hill' || s[0] === 'forest' || s[0] === 'cliff')) {
    const rw = 560, rh = 300, hs = new Float32Array(rw * rh), rc = document.createElement('canvas'); rc.width = rw; rc.height = rh;
    const X = i => ((i + 0.5) / rw * 2 - 1) * MAP.x, Z = j => ((j + 0.5) / rh * 2 - 1) * MAP.z;
    for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) hs[j * rw + i] = terrainH(X(i), Z(j));
    const im = rc.getContext('2d').createImageData(rw, rh), px = im.data;
    for (let j = 1; j < rh - 1; j++) for (let i = 1; i < rw - 1; i++) {
      const k = j * rw + i, t = hs[k]; if (t < 0.8) continue;
      const fo = forestAt(X(i), Z(j)), shade = clamp((hs[k - 1] - hs[k + 1] + hs[k - rw] - hs[k + rw]) * 0.025, -0.6, 0.6);
      let r = 75, g = 106, b = 61, a = 0;
      if (fo > 0.15) { r = 38; g = 70; b = 36; a = Math.min(1, fo * 1.5) * 0.85; }
      if (t > 28) { const q = Math.min(1, (t - 28) / 34); r += (128 - r) * q; g += (114 - g) * q; b += (88 - b) * q; a = Math.max(a, q * 0.9); }
      if (t > 94) { const q = Math.min(1, (t - 94) / 12); r += (236 - r) * q; g += (236 - g) * q; b += (232 - b) * q; }
      if (Math.abs(shade) > 0.02) { a = Math.max(a, Math.min(0.9, Math.abs(shade) * 1.4)); const s = shade > 0 ? 255 : 0, q = Math.abs(shade) * 0.6; r += (s - r) * q; g += (s - g) * q; b += (s - b) * q; }
      const o = k * 4; px[o] = r; px[o + 1] = g; px[o + 2] = b; px[o + 3] = a * 255;
    }
    rc.getContext('2d').putImageData(im, 0, 0); c.drawImage(rc, 0, 0, w, h);
  }
  const R = rng32(1944);
  for (let i = 0; i < 2600; i++) { c.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,220,.04)'; c.fillRect(R() * w, R() * h, 2 + R() * 3, 2 + R() * 3); }
  c.textAlign = 'center';
  for (const L of TH.labels) {
    const q = euXY(L[1], L[2], w, h), sea = !!L[4];
    c.font = (sea ? 'italic ' : '700 ') + L[3] + 'px "Trebuchet MS",sans-serif'; c.fillStyle = sea ? 'rgba(170,205,225,.6)' : 'rgba(20,30,15,.45)';
    c.fillText(sea ? L[0] : L[0].split('').join(' '), q[0], q[1]);
  }
}
function drawCamp() {
  const cv = $('camp'), w = cv.width, h = cv.height, c = campCtx;
  if (!euBg) drawEuBg(w, h);
  c.drawImage(euBg, 0, 0);
  if (WAR) return drawWarMap(c, w, h);
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (let l = 0; l < LANES; l++) {        // ground held: each lane washed in its owner's colour up to the front
    const f = frontIdx(l);
    for (const side of [0, 1]) {
      c.beginPath(); const from = side ? f : 0, to = side ? COLS + 1 : f;
      for (let k = 0; k <= 24; k++) { const q = euLane(l, from + (to - from) * k / 24, w, h); c[k ? 'lineTo' : 'moveTo'](q[0], q[1]); }
      c.strokeStyle = side ? 'rgba(240,60,45,.3)' : 'rgba(60,125,255,.34)'; c.lineWidth = 30; c.stroke();
    }
  }
  const sp = secPoints(selCol).map(p => euPoint(p, w, h));   // the sector you will deploy in
  c.beginPath(); sp.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1]));
  c.strokeStyle = 'rgba(242,193,78,.4)'; c.lineWidth = 40; c.stroke(); c.strokeStyle = '#f2c14e'; c.lineWidth = 2; c.stroke();
  const f0 = euFront(0, w, h), f1 = euFront(1, w, h), f2 = euFront(2, w, h);   // the front line, from the sea to deep inland
  const path = [[f2[0] + (f2[0] - f1[0]) * 0.8, f2[1] + (f2[1] - f1[1]) * 0.8], f2, f1, f0, [f0[0] + (f0[0] - f1[0]) * 0.8, f0[1] + (f0[1] - f1[1]) * 0.8]];
  c.beginPath(); path.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1]));
  c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 6; c.stroke(); c.setLineDash([9, 7]); c.strokeStyle = '#ffd24a'; c.lineWidth = 3; c.stroke(); c.setLineDash([]);
  if (invasionOpen()) {                    // the invasion route to the Allied homeland
    const a = euPoint(PT(INVADE.col, INVADE.lane), w, h), b = euPoint(ENG[ENG.length - 1], w, h);
    c.setLineDash([3, 5]); c.strokeStyle = '#ff8a7a'; c.lineWidth = 2; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); c.setLineDash([]);
  }
  Wild.drawMap(c, x => euWorld(x, 0, w, h)[0], z => euWorld(0, z, w, h)[1], true); c.textAlign = 'center';
  const text = (t, x, y, col) => { c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.8)'; c.strokeText(t, x, y); c.fillStyle = col || '#f4f1e2'; c.fillText(t, x, y); };
  c.font = '700 11px "Trebuchet MS",sans-serif';
  for (const team of [ALLY, AXIS]) {
    const q = euWorld(BASE[team].x, BASE[team].z, w, h);
    c.fillStyle = team === ALLY ? '#3f7dff' : '#f04a3c'; c.strokeStyle = '#101010'; c.lineWidth = 1.5; c.fillRect(q[0] - 9, q[1] - 9, 18, 18); c.strokeRect(q[0] - 9, q[1] - 9, 18, 18);
    c.fillStyle = '#fff'; c.fillText('HQ', q[0], q[1] + 4);
    text(TH.hqLabels[team], q[0], TH.hqBelow && TH.hqBelow[team] ? q[1] + 22 : q[1] - 15);
  }
  if (state !== 'menu') for (const u of units) {
    if (u === me.unit || u.def.domain === 'bld') continue;
    if (u.team !== me.team && u.def.sub && u.dive > 0.5) continue;
    const q = euWorld(u.pos.x, u.pos.z, w, h); c.fillStyle = u.team === ALLY ? '#bcd4ff' : '#ffb3a8'; c.fillRect(q[0] - 1.5, q[1] - 1.5, 3, 3);
  }
  c.font = '700 11px "Trebuchet MS",sans-serif'; c.textAlign = 'center';
  drawPilots(c, x => euWorld(x, 0, w, h)[0], z => euWorld(0, z, w, h)[1], 6, true);
  for (const p of POINTS) {
    const q = euPoint(p, w, h), r = p.lane === 1 ? 8 : p.eng ? 7 : 6;
    c.beginPath(); c.arc(q[0], q[1], r, 0, 6.3); c.fillStyle = p.owner < 0 ? '#f2f0e0' : p.owner === ALLY ? '#3f7dff' : '#f04a3c'; c.fill();
    c.lineWidth = 1.5; c.strokeStyle = p.contest ? '#ffd24a' : '#101010'; c.stroke();
    if (p.prog) { c.beginPath(); c.arc(q[0], q[1], r + 3, -Math.PI / 2, -Math.PI / 2 + Math.abs(p.prog) * 6.283); c.strokeStyle = p.prog > 0 ? '#9fc0ff' : '#ff9a8a'; c.lineWidth = 2.5; c.stroke(); }
    c.font = (p.lane === 1 ? '700 12px' : '700 10px') + ' "Trebuchet MS",sans-serif';
    if (p.lane === 1) text(SECTORS[p.col], q[0], q[1] + r + 13, p.col === selCol ? '#f2c14e' : canDeployIn(p.col) ? '#f4f1e2' : 'rgba(244,241,226,.65)');
    else if (p.eng) text(p.name, q[0], q[1] - r - 5, selCol < 0 ? '#f2c14e' : '#f4f1e2');
    else if (p.col === selCol) text(p.name, q[0], q[1] + (p.lane ? -r - 5 : r + 12));
  }
  if (state !== 'menu' && focus) { const q = euWorld(focus.x, focus.z, w, h); c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(q[0], q[1], 7, 0, 6.3); c.stroke(); }
}
function drawWarMap(c, w, h) {
  const P = p => euPoint(p, w, h);
  const text = (t, x, y, col) => { c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.8)'; c.strokeText(t, x, y); c.fillStyle = col || '#f4f1e2'; c.fillText(t, x, y); };
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const p of POINTS) for (const i of p.from) {     // the routes between points: bright where you can attack along them
    const q = POINTS[i]; if (i > p.i && q.from.includes(p.i)) continue;
    const a = P(p), b = P(q), open = q.owner === me.team && p.owner !== me.team;
    c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]);
    c.strokeStyle = open ? 'rgba(242,193,78,.75)' : p.sea ? 'rgba(150,200,230,.22)' : 'rgba(240,235,210,.22)'; c.lineWidth = open ? 2.5 : 1.5;
    c.setLineDash(open ? [] : [4, 5]); c.stroke(); c.setLineDash([]);
  }
  Wild.drawMap(c, x => euWorld(x, 0, w, h)[0], z => euWorld(0, z, w, h)[1], true);
  c.textAlign = 'center'; c.font = '700 11px "Trebuchet MS",sans-serif';
  for (const t of TEAMS) {                                  // every base, in its army's colour, named after its warlord
    const q = euWorld(BASE[t].x, BASE[t].z, w, h), sel = t === me.team && selCol < 0;
    c.fillStyle = TEAM_CSS[t]; c.strokeStyle = sel ? '#f2c14e' : '#101010'; c.lineWidth = sel ? 3 : 1.5;
    c.fillRect(q[0] - 9, q[1] - 9, 18, 18); c.strokeRect(q[0] - 9, q[1] - 9, 18, 18);
    c.fillStyle = '#fff'; c.fillText('HQ', q[0], q[1] + 4);
    text((SKIRMISH ? TH.hqLabels[t] : lordName(t)) + (t === me.team ? ' (you)' : '') + ' · ' + Math.round(Score[t]), q[0], q[1] + (BASE[t].z > 0 ? 24 : -15), t === me.team ? '#f2c14e' : lightCss(t));
  }
  if (state !== 'menu' || TH.story) for (const u of units) {
    if (u === me.unit || u.def.domain === 'bld' || (u.team !== me.team && u.def.sub && u.dive > 0.5)) continue;
    const q = euWorld(u.pos.x, u.pos.z, w, h); c.fillStyle = lightCss(u.team); c.fillRect(q[0] - 1.5, q[1] - 1.5, 3, 3);
  }
  drawPilots(c, x => euWorld(x, 0, w, h)[0], z => euWorld(0, z, w, h)[1], 6, true);
  for (const p of POINTS) {
    const q = P(p), r = p.cit ? 9 : 7, sel = p.i === selCol;
    if (sel) { c.beginPath(); c.arc(q[0], q[1], r + 7, 0, 6.3); c.strokeStyle = '#f2c14e'; c.lineWidth = 3; c.stroke(); }
    c.beginPath(); c.arc(q[0], q[1], r, 0, 6.3); c.fillStyle = ownerCss(p.owner); c.fill();
    c.lineWidth = 1.5; c.strokeStyle = p.contest ? '#ffd24a' : '#101010'; c.stroke();
    if (onBeach(p.i)) { c.beginPath(); c.arc(q[0], q[1], r + 4, 0, 6.3); c.setLineDash([3, 3]); c.strokeStyle = '#f2c14e'; c.lineWidth = 2; c.stroke(); c.setLineDash([]); }
    if (p.cit) { c.fillStyle = '#101010'; c.font = '700 10px "Trebuchet MS",sans-serif'; c.fillText('★', q[0], q[1] + 4); }
    if (p.prog) { c.beginPath(); c.arc(q[0], q[1], r + 3, -Math.PI / 2, -Math.PI / 2 + Math.abs(p.prog) * 6.283); c.strokeStyle = progCss(p, true); c.lineWidth = 2.5; c.stroke(); }
    c.font = (p.cit ? '700 11px' : '700 10px') + ' "Trebuchet MS",sans-serif';
    const side = p.cit && Math.abs(p.x) > 60 ? Math.sign(p.x) : 0;    // the Citadel's lower points are labelled to the side
    c.textAlign = side > 0 ? 'left' : side < 0 ? 'right' : 'center';
    if (p.cit || sel || p.owner === me.team || canCap(p, me.team)) text(p.name, q[0] + side * (r + 5), side ? q[1] + 4 : p.cit ? q[1] - r - 6 : q[1] + r + 12, sel ? '#f2c14e' : p.owner === me.team ? '#f4f1e2' : 'rgba(244,241,226,.7)');
    c.textAlign = 'center';
  }
  if (state !== 'menu' && focus) { const q = euWorld(focus.x, focus.z, w, h); c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(q[0], q[1], 7, 0, 6.3); c.stroke(); }
}
// Warlords: every army's score, best first
function renderScores() {
  const el = $('scores'); if (!WAR || TH.story) { el.style.display = 'none'; return; }
  el.style.display = '';
  const order = TEAMS.slice().sort((a, b) => Score[b] - Score[a]);
  if (TH.world) { const i = order.indexOf(me.team); order.splice(i > 6 ? 6 : 7); if (i > 6) order.push(me.team); }      // sixteen is too many for the screen: the best, and you
  el.innerHTML = order.map(t => `<i style="background:${TEAM_CSS[t]}"></i><span${t === me.team ? ' class="me"' : ''}></span><b>${Math.round(Score[t])}</b>`).join('');
  el.querySelectorAll('span').forEach((sp, i) => { const t = order[i]; sp.textContent = lordName(t) + ' · ' + ownedBy(t) + ' pts'; });
}
function updateHUD(dt) {
  if (hurtFlash > 0) hurtFlash -= dt;
  if (nukeFlash > 0) nukeFlash -= dt * 0.6;
  hudT -= dt; if (hudT > 0) return; hudT = 0.12;
  if (touchMode) $('tZoom').classList.toggle('on', input.zoom);
  $('money').textContent = '$' + Math.floor(me.money).toLocaleString();
  const bt = Math.max(0, Math.ceil(battleT));
  $('battle').textContent = `${TH.story ? 'Mission' : SKIRMISH ? 'Battle' : WAR ? 'Match' : 'Operation'} ends in ${Math.floor(bt / 60)}:${('0' + bt % 60).slice(-2)} · +${me.stats.credits.toLocaleString()} credits` + (TH.goalLine ? ` · ${TH.goalLine(POINTS.map(p => p.owner))}` : '');
  renderScores(); if (TH.story) Story.hud();
  const inc = incomeOf(me.team);
  $('income').textContent = TH.story ? '' : `+$${inc} every ${INCOME_PERIOD}s from ${SEA_AT(me.team) ? 'home' : 'buildings'}`;
  const s = World.info;
  $('season').textContent = `${s.icon} ${s.name}`; $('seasonDesc').textContent = s.desc;
  const wt = Wild.hudText(focus || BASE[me.team]), we = $('wild'); we.textContent = wt; we.classList.toggle('warn', /inside it/.test(wt));
  $('seasonBar').style.width = (World.remaining / SEASON_LEN * 100) + '%';
  const wx = $('wx'); wx.className = s.wx || '';
  let workers = 0, residents = 0, gunners = 0, sailors = 0, merch = 0, fac = 0, hou = 0;
  for (const u of units) {
    if (u.team !== me.team) continue; const d = u.def;
    if (d.domain === 'bld') { if (u.built < 1) continue; if (d.job === 'workers') { workers += d.people; if (d.model === 'factory') fac++; } else if (d.job === 'residents') { residents += d.people; hou++; } else if (d.job === 'gunners') gunners += d.people; }
    else if (d.domain === 'sea') { sailors += d.crew; if (d.role === 'merchant') merch++; if (d.aa) gunners += Math.round(d.crew * 0.1); }
    else if (d.aa) gunners += d.crew - 2;
  }
  $('people').innerHTML = TH.story ? '' : SPACE ? `<span>Crew aboard your starships</span><b>${sailors.toLocaleString()}</b><span>Ore haulers at work</span><b>${merch}</b>` : SEA_AT(me.team) ? `<span>Sailors at sea (${merch} merchants)</span><b>${sailors.toLocaleString()}</b><span>Gunners on duty</span><b>${gunners}</b>` : TH.medieval ? `<span>Smiths at work (${fac} forges)</span><b>${workers}</b><span>Villagers paying taxes (${hou} cottages)</span><b>${residents}</b><span>Sailors at sea (${merch} trading ships)</span><b>${sailors.toLocaleString()}</b><span>Archers on watch</span><b>${gunners}</b>` : `<span>Factory workers (${fac} factories)</span><b>${workers}</b><span>Residents paying bills (${hou} houses)</span><b>${residents}</b><span>Sailors at sea (${merch} merchants)</span><b>${sailors.toLocaleString()}</b><span>Gunners on duty</span><b>${gunners}</b>`;
  const m = $('morale');
  if (s.reload > 1) { m.textContent = SPACE ? 'Solar storm: guns reload slower' : TH.medieval ? 'Morale: soaked bowstrings (slower to shoot)' : 'Crew morale: soaked and grumbling (reloads 35% slower)'; m.style.color = '#9fc4e0'; }
  else { m.textContent = 'Crew morale: steady'; m.style.color = '#b9d48a'; }
  const u = me.unit;
  if (u) {
    const d = u.def;
    $('hp').firstElementChild.style.width = clamp(u.hp / u.maxHp * 100, 0, 100) + '%';
    $('hp').firstElementChild.style.background = u.hp < u.maxHp * 0.3 ? '#ff5a4d' : u.hp < u.maxHp * 0.6 ? '#f2c14e' : '#6fcf5a';
    let st = `HP ${Math.max(0, Math.ceil(u.hp))}/${u.maxHp} · ${Math.round(Math.abs(u.speed) * 2.2)} mph`;
    if (d.sub) st += u.dive > 0.5 ? ' · SUBMERGED' : ' · surfaced';
    if (d.domain === 'air' && !SPACE) st += ` · alt ${Math.round((u.pos.y - ground(u.pos.x, u.pos.z)) * 3)} ft · throttle ${Math.round(u.throttleT * 100)}%`;
    $('vstat').textContent = st;
    if (d.gun) $('w1').style.width = clamp(1 - u.cdGun / (d.gun.rate * World.reload), 0, 1) * 100 + '%';
    $('tW3').classList.toggle('wait', u.cd3 > 0); $('tW4').classList.toggle('wait', u.cd4 > 0);
    const mw = moreWeapons(d); if (mw[0]) $('w3').style.width = clamp(1 - u.cd3 / (mw[0].cd * World.reload), 0, 1) * 100 + '%'; if (mw[1]) $('w4').style.width = clamp(1 - u.cd4 / (mw[1].cd * World.reload), 0, 1) * 100 + '%';
    const alt = altOf(u); if (alt) $('w2').style.width = clamp(1 - u.cdAlt / (alt.cd * World.reload), 0, 1) * 100 + '%';
  }
  let cp = null; const capEl = $('cap');
  if (u && state === 'playing') for (const p of POINTS) if (Math.hypot(u.pos.x - p.x, u.pos.z - p.z) < (p.sea ? CAP_R_SEA : CAP_R) + 40) cp = p;
  if (cp) {
    const fits = cp.sea ? u.def.domain === 'sea' : u.def.domain === 'land';
    let txt, k = 0;
    if (cp.post) txt = cp.owner === me.team ? `${cp.name} · held by the ${SIDE_PL[me.team]}` : `${cp.name} · destroy the ${TEAM_NAME[cp.owner]} ${TH.bldNames && TH.bldNames[cp.sea ? 'seafort' : 'outpost'] ? TH.bldNames[cp.sea ? 'seafort' : 'outpost'].toLowerCase() : 'command post'} to open it for capture`;
    else if (!fits) txt = `${cp.name} · open: only ${SPACE ? 'starships' : cp.sea ? 'warships' : 'ground forces'} can capture it`;
    else if (cp.contest) txt = `${cp.name} · contested! Clear the enemy out`;
    else if (WAR && !canCap(cp, me.team)) txt = `${cp.name} · cut off: hold a point next to it first (see the map)`;
    else if (!canCap(cp, me.team)) { const k = me.team === ALLY ? -1 : 1, n = cp.eng ? ENG[cp.col + k] : PT(cp.col + k, cp.lane); txt = n ? `${cp.name} · cut off: take ${n.name} first` : `${cp.name} · cut off`; }
    else { txt = `Capturing ${cp.name}`; k = Math.max(0, cp.prog); }
    capEl.style.display = 'block'; $('capTxt').textContent = txt; $('capBar').style.width = k * 100 + '%'; $('capBar').parentNode.style.display = k > 0 || txt.startsWith('Capturing') ? '' : 'none';
  } else capEl.style.display = 'none';
  const tp = $('target');
  if (zoomTarget && !zoomTarget.dead) {
    tp.style.display = 'block'; const d = zoomTarget.def;
    $('tkind').textContent = TEAM_NAME[zoomTarget.team] + ' ' + ((TH.kinds && TH.kinds[d.domain] || '').toLowerCase() || { air: 'aircraft', land: 'ground unit', sea: 'vessel', bld: 'building' }[d.domain]);
    $('tname').textContent = d.name; $('thp').firstElementChild.style.width = clamp(zoomTarget.hp / zoomTarget.maxHp * 100, 0, 100) + '%';
    $('tdist').textContent = Math.round(zoomTarget.pos.distanceTo(focus) * 3) + ' ft';
  } else tp.style.display = 'none';
}

// -------------------------------------------------------------- setup & loop
let lastT = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min((now - lastT) / 1000, 0.05); lastT = now;
  // the shop and the map pause single player; an online battle runs on the server and never pauses
  const running = Online.code ? true : state === 'playing' || state === 'dead' || state === 'over' || state === 'captive';
  if (running) {
    fillControls();
    if (Online.code) Online.frame(dt); else step(dt);
    Scenery.update(dt); updateWrecks(dt); updateDebris(dt); updateFx(dt);
    if (state === 'dead') { deadT -= dt; if (deadT <= 0 && !$('menu').classList.contains('on')) showRespawn(); }
  }
  syncView(running ? dt : 0);
  updateCamera(dt); Scenery.render(dt, camera, now / 1000);
  renderer.render(scene, camera);
  if (TH.story) Story.frame(running ? dt : 0);
  drawOverlay(); drawMini(); updateHUD(dt);
  if ($('menu').classList.contains('on')) drawCamp();
}
function resize() {
  renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  const o = $('ov'); o.width = innerWidth; o.height = innerHeight;
  document.body.classList.toggle('compact', touchMode || innerWidth < 820 || innerHeight < 520);
}
// ---- touch controls: left thumb drives, right thumb aims, on-screen buttons do the rest
function setTouchMode() {
  if (touchMode) return; touchMode = true;
  document.body.classList.add('touch'); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); resize();
}
function bindTouch() {
  const cv = renderer.domElement, stick = $('stick'), knob = stick.firstElementChild, look = {};
  let stickId = null, sx = 0, sy = 0;
  const live = () => state === 'playing' || state === 'dead' || state === 'captive';
  const setStick = (dx, dy) => {
    const k = input.keys; k.KeyW = dy < -0.3; k.KeyS = dy > 0.3; k.KeyA = dx < -0.35; k.KeyD = dx > 0.35;
    knob.style.transform = `translate(${dx * 34}px,${dy * 34}px)`;
  };
  const endStick = () => { stickId = null; setStick(0, 0); stick.classList.remove('on'); stick.style.left = ''; stick.style.top = ''; stick.style.bottom = ''; };
  cv.addEventListener('touchstart', e => {
    e.preventDefault(); setTouchMode(); if (!live()) return;
    for (const t of e.changedTouches) {
      if (stickId === null && t.clientX < innerWidth * 0.42 && t.clientY > innerHeight * 0.35) {
        stickId = t.identifier; sx = t.clientX; sy = t.clientY; stick.classList.add('on');
        stick.style.left = (sx - 56) + 'px'; stick.style.top = (sy - 56) + 'px'; stick.style.bottom = 'auto';
      } else look[t.identifier] = { x: t.clientX, y: t.clientY };
    }
  }, { passive: false });
  addEventListener('touchmove', e => {
    if (e.target === cv || (e.target.closest && e.target.closest('#touch'))) e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) { let dx = (t.clientX - sx) / 46, dy = (t.clientY - sy) / 46; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } setStick(dx, dy); continue; }
      const l = look[t.identifier]; if (!l || !live()) continue;
      const s = 0.0052 * (fov / 60);
      camYaw -= (t.clientX - l.x) * s; camPitch = clamp(camPitch - (t.clientY - l.y) * s, -1.3, 1.3); l.x = t.clientX; l.y = t.clientY;
    }
  }, { passive: false });
  const end = e => { for (const t of e.changedTouches) { if (t.identifier === stickId) endStick(); delete look[t.identifier]; } };
  addEventListener('touchend', end); addEventListener('touchcancel', end);
  // a button that is held: touch (the Fire button also aims while dragged) or mouse
  const hold = (id, down, up, aim) => {
    const el = $(id);
    el.addEventListener('touchstart', e => { e.preventDefault(); setTouchMode(); const t = e.changedTouches[0]; if (aim) look[t.identifier] = { x: t.clientX, y: t.clientY }; el.classList.add('on'); down(); }, { passive: false });
    const off = e => { e.preventDefault(); el.classList.remove('on'); if (up) up(); };
    el.addEventListener('touchend', off); el.addEventListener('touchcancel', off);
    el.addEventListener('mousedown', e => { e.preventDefault(); down(); });
    if (up) { el.addEventListener('mouseup', up); el.addEventListener('mouseleave', up); }
  };
  hold('tFire', () => { if (state === 'playing') input.fire = true; }, () => { input.fire = false; }, true);
  hold('tAlt', () => { input.keys.Space = true; }, () => { input.keys.Space = false; });
  hold('tW3', () => { input.keys.KeyR = true; }, () => { input.keys.KeyR = false; });
  hold('tW4', () => { input.keys.KeyF = true; }, () => { input.keys.KeyF = false; });
  hold('tUp', () => { input.keys.KeyE = true; }, () => { input.keys.KeyE = false; });
  hold('tDown', () => { input.keys.KeyQ = true; }, () => { input.keys.KeyQ = false; });
  const tap = (id, fn) => { const el = $(id); el.addEventListener('touchstart', e => { e.preventDefault(); setTouchMode(); fn(); }, { passive: false }); el.addEventListener('mousedown', e => { e.preventDefault(); fn(); }); };
  tap('tZoom', () => { if (state !== 'playing') return; input.zoom = !input.zoom; if (input.zoom) snapZoom(); });
  tap('tDive', diveKey);
  tap('tShop', () => toggleShop(true));
  tap('tMap', () => { if (state === 'captive') skipRide(); else toggleMap(true); });
  tap('tBail', bailKey);
  tap('tSwitch', switchVehicle);
  $('shopClose').onclick = () => toggleShop(false);
  if ((window.matchMedia && matchMedia('(pointer: coarse)').matches) || /[?&]touch\b/.test(location.search)) setTouchMode();
}
function bindInput() {
  const cv = renderer.domElement;
  cv.addEventListener('mousedown', e => {
    if (state !== 'playing') return;
    if (document.pointerLockElement !== cv && cv.requestPointerLock) { try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch (err) { } }
    if (e.button === 0) input.fire = true;
    if (e.button === 2) { input.zoom = true; snapZoom(); }
  });
  addEventListener('mouseup', e => { if (touchMode && e.target.closest && e.target.closest('#touch')) return; if (e.button === 0) input.fire = false; if (e.button === 2) input.zoom = false; });
  addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('mousemove', e => {
    if (state !== 'playing' && state !== 'dead' && state !== 'captive') return;
    const s = 0.0023 * (fov / 60);
    camYaw -= (e.movementX || 0) * s; camPitch = clamp(camPitch - (e.movementY || 0) * s, -1.3, 1.3);
  });
  addEventListener('keydown', e => {
    if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat) switchVehicle(); return; }
    if (e.code === 'KeyB' && !e.repeat) { toggleShop(state !== 'shop'); return; }
    if ((e.code === 'KeyM' || e.code === 'Enter') && state === 'captive' && !e.repeat) { skipRide(); return; }
    if (e.code === 'KeyM' && !e.repeat) { toggleMap(state !== 'map'); return; }
    if (e.code === 'KeyX' && !e.repeat) { bailKey(); return; }
    if (e.code === 'Escape') { toggleShop(false); toggleMap(false); return; }
    if (e.code === 'Enter' && state === 'dead' && $('menu').classList.contains('on')) { deploy(lastBought); return; }
    if (e.code === 'KeyC' && !e.repeat) diveKey();
    if (e.code === 'Space') e.preventDefault();
    input.keys[e.code] = true;
  });
  addEventListener('keyup', e => { input.keys[e.code] = false; });
  addEventListener('blur', () => { input.keys = {}; input.fire = false; input.zoom = false; });
  addEventListener('resize', resize);
}
function init() {
  renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 1, 11000);
  ovCtx = $('ov').getContext('2d'); miniCtx = $('mini').getContext('2d'); campCtx = $('camp').getContext('2d');
  // single player: both armies field the tiers you have unlocked, and you fight for the Allies.
  // ?join=CODE: the battle runs on the game server instead, and this page only shows it (net.js).
  const join = new URLSearchParams(location.search).get('join');
  Rules.tiers = Account.tiers;
  me = addPlayer(ALLY, { name: 'You', tiers: Account.playTiers });
  wireOut();
  if (!join) setForces(loadForces());
  if (join) { for (const p of POINTS) { p.isl = islandOf(p.x, p.z); p.y = p.sea ? 0 : terrainH(p.x, p.z); } menuTab = 'Play together'; }
  else setupTeams();
  Scenery.init(scene); initPoints();
  if (join) Online.start(join.toUpperCase());
  $('overBtn').onclick = () => { if (Online.code) Online.leave(); else location.reload(); };
  bindInput(); bindTouch(); resize();
  selCol = frontCol();
  $('camp').addEventListener('click', e => {
    const cv = e.currentTarget, r = cv.getBoundingClientRect(), mx = (e.clientX - r.left) / r.width * cv.width, my = (e.clientY - r.top) / r.height * cv.height;
    let c = 0, bd = 1e9;                   // the sector whose nearest point is closest to the click
    for (const p of POINTS) { const q = euPoint(p, cv.width, cv.height), dd = Math.hypot(q[0] - mx, q[1] - my); if (dd < bd) { bd = dd; c = secOf(p); } }
    if (WAR) { const q = euWorld(BASE[me.team].x, BASE[me.team].z, cv.width, cv.height); if (Math.hypot(q[0] - mx, q[1] - my) < bd) c = -1; }
    if (canDeployIn(c)) { selCol = c; renderMenu(); }
    else if (!POINTS[c]) return;
    else $('sectorInfo').innerHTML = WAR ? `<b>${secName(c)}</b> is not yours: you can deploy at your base or at a point you hold.`
      : `The <b>${secName(c)}</b> sector is not in ${TEAM_NAME[me.team]} hands: you can only deploy where the ${SIDE_PL[me.team]} hold a point.`;
  });
  $('helpCampaign').innerHTML = TH.help;
  $('resetLink').onclick = () => { if (confirm('Start again from scratch? Every unlock, credit and the campaign map is lost.')) { Account.reset(); location.reload(); } };
  if (TH.medieval) $('tAlt').textContent = 'Alt'; if (SEA_AT(me.team) && SPACE) document.body.classList.add('space');
  renderMenu(); Story.init();
  requestAnimationFrame(loop);
}
// debug / test handle
window.G = { units, wrecks, projs, players, World, step(n, dt) { for (let i = 0; i < n; i++) step(dt || 0.033); }, get me() { return me; }, get player() { return me.unit; }, get money() { return me.money; }, set money(v) { me.money = v; }, get state() { return state; }, startAs, deploy, buy, toggleShop, toggleMap, switchVehicle, damage, kill, spawnAt, spawn, airlift, sealift, requisition, setControl, Account, POINTS, PT, capture, endBattle, reach, stage, frontPos, ferry, ENG, engObjective, calaisHeld, invasionOpen, landZone, islandOf, TH, navTo, sdf, get battleT() { return battleT; }, set battleT(v) { battleT = v; }, get selCol() { return selCol; }, set selCol(v) { selCol = v; }, get stats() { return me.stats; }, get lastBought() { return lastBought; }, get deployCd() { return me.deployCd; }, set deployCd(v) { me.deployCd = v; } };
init();
