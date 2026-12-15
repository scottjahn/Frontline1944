'use strict';
// ---- the Hangar tab on the campaign menu: design a jet part by part, watch it take shape in 3D, save it and fly it.
// The designs themselves (parts, stats, storage) are in customjets.js; the models in models.js (mCustomJet).
const HG = { draft: null, flight: false, view: null };
function hgPick(id) {
  const j = Hangar.list.find(o => o.id === id);
  HG.draft = j ? Object.assign({}, j) : newJet();
}
function hgDirty() { const j = Hangar.list.find(o => o.id === HG.draft.id); return !j || JSON.stringify(cleanJet(HG.draft)) !== JSON.stringify(j); }
function renderHangar() {
  const box = $('hangar'); box.innerHTML = '';
  if (!HG.draft) hgPick(Hangar.list.length ? Hangar.list[0].id : null);
  const j = HG.draft, s = jetStats(j), have = Account.tier('air') >= s.tier, saved = Hangar.list.some(o => o.id === j.id);
  const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (parent) parent.append(e); return e; };
  const wrap = el('div', 'hg', box);
  // saved designs
  const side = el('div', 'hgside', wrap);
  el('div', 'k', side, `Your jets · ${Hangar.list.length} of ${JET_MAX}`);
  for (const o of Hangar.list) {
    const b = el('button', 'hgjet' + (o.id === j.id ? ' on' : ''), side), st = jetStats(o);
    el('b', '', b, o.name); el('small', '', b, `Tier ${st.tier} · ${jetOpt(o, 'wing').name}`);
    b.onclick = () => { hgPick(o.id); renderHangar(); };
  }
  const nb = el('button', 'hgjet new', side, '+ New jet'); nb.disabled = Hangar.list.length >= JET_MAX;
  nb.onclick = () => { HG.draft = newJet(); HG.draft.name = 'Jet ' + (Hangar.list.length + 1); HG.draft.code = 'MJ ' + String(Hangar.list.length + 1).padStart(2, '0'); renderHangar(); };
  if (!saved) { const b = el('button', 'hgjet on', side); el('b', '', b, j.name); el('small', '', b, 'Not saved yet'); }
  // preview and numbers
  const main = el('div', 'hgmain', wrap), top = el('div', 'hgtop', main);
  const view = el('div', 'hgview', top); view.append(hgCanvas());
  const tg = el('button', 'tab hgfly', view, HG.flight ? 'In flight' : 'On the runway'); tg.title = 'Show it flying or parked';
  tg.onclick = () => { HG.flight = !HG.flight; tg.textContent = HG.flight ? 'In flight' : 'On the runway'; };
  el('div', 'hghint', view, 'Drag to turn it around');
  const stats = el('div', 'hgstats', top);
  const t = el('div', 'hgtier ' + (have ? 'ok' : 'lock'), stats);
  el('b', '', t, 'Tier ' + s.tier); el('span', '', t, have ? `${s.pts} design points · ready to fly` : `${s.pts} design points · unlock Air tier ${s.tier} in the Armory to fly it`);
  const firepower = (s.gun.dmg / s.gun.rate) / 3.4 + (s.alt ? s.alt.dmg * (s.alt.count || 1) / s.alt.cd * 0.55 : 0);
  const bar = (label, v, max, txt) => { const r = el('div', 'hgbar', stats); el('span', '', r, label); const b = el('div', 'bar', r); const i = el('i', '', b); i.style.width = Math.min(100, v / max * 100) + '%'; el('em', '', r, txt); };
  bar('Speed', s.speed - 100, 110, String(s.speed));
  bar('Agility', s.turn - 0.7, 1.5, s.turn.toFixed(2));
  bar('Armour', s.hp, 420, s.hp + ' HP');
  bar('Firepower', firepower, 300, s.gun.dmg + ' + ' + s.alt.label.toLowerCase());
  el('div', 'hgsmall', stats, (j.stealth ? 'Stealth: enemies only see it up close. ' : '') + `Computer escort: $${s.cost.toLocaleString()} in battle.`);
  // name and fin code
  const form = el('div', 'hgform', main), names = el('div', 'hgnames', form);
  const field = (label, key, max, fix) => {
    const l = el('label', '', names); el('span', '', l, label); const i = el('input', '', l); i.value = j[key]; i.maxLength = max; i.spellcheck = false; i.autocomplete = 'off';
    i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); };
    i.oninput = () => { if (fix) i.value = fix(i.value); j[key] = i.value; hgModel(); };
    i.onchange = () => renderHangar();
  };
  field('Name', 'name', 24);
  field('Fin code', 'code', 6, v => v.toUpperCase().replace(/[^A-Z0-9 -]/g, ''));
  // every part
  for (const p of JET_PARTS) {
    const row = el('div', 'hgrow', form); el('b', '', row, p.label);
    const chips = el('div', 'chips', row);
    for (const o of p.opts) {
      const c = el('button', 'chip' + (o.id === j[p.key] ? ' on' : ''), chips);
      if (o.sw || o.hex !== undefined) { const i = el('i', '', c); i.style.background = o.sw || (o.hex === null ? 'transparent' : css(o.hex)); }
      c.append(o.name); if (o.pts) el('small', '', c, '+' + o.pts);
      c.title = (o.note ? o.note + ' ' : '') + hgEffect(o);
      c.onclick = () => { j[p.key] = o.id; renderHangar(); };
    }
    const o = jetOpt(j, p.key), n = [o.note, hgEffect(o)].filter(Boolean).join(' ');
    if (n && !p.look) el('div', 'hgnote', form, n);
  }
  // save, fly, delete
  const row = el('div', 'row hgbtns', main);
  const btn = (label, alt, fn, on) => { const b = el('button', 'btn' + (alt ? ' alt' : ''), row, label); b.onclick = fn; b.disabled = on === false; return b; };
  const full = !saved && Hangar.list.length >= JET_MAX;
  btn(saved ? (hgDirty() ? 'Save changes' : 'Saved') : 'Save jet', false, () => { if (Hangar.put(HG.draft)) { HG.draft = Object.assign({}, Hangar.list.find(o => o.id === j.id)); showMsg(`${j.name} is in the hangar`, 'good'); renderHangar(); } }, (!saved || hgDirty()) && !full);
  btn(have ? 'Save and fly it' : `Needs Air tier ${s.tier}`, false, () => {
    if (!Hangar.put(HG.draft)) return;
    menuTab = 'Deploy'; lastBought = sideId(j.id, me.team) || j.id;
    if (state === 'menu' || state === 'dead' || (state === 'map' && me.deployCd <= 0)) deploy(sideId(j.id, me.team) || j.id); else renderMenu();
  }, have && !full);
  if (saved) btn('Scrap this jet', true, () => {
    if (!confirm(`Scrap ${j.name}? The design will be gone for good.`)) return;
    Hangar.remove(j.id); HG.draft = null; renderHangar();
  });
  if (full) el('div', 'hgsmall', main, `The hangar holds ${JET_MAX} jets. Scrap one to make room.`);
  hgModel();
}
function hgEffect(o) {
  const e = [];
  if (o.spd) e.push((o.spd > 0 ? '+' : '') + o.spd + ' speed');
  if (o.trn) e.push((o.trn > 0 ? '+' : '') + o.trn + ' agility');
  if (o.hp) e.push((o.hp > 0 ? '+' : '') + o.hp + ' HP');
  if (o.gun) e.push(`${o.gun.dmg} damage a round`);
  if (o.alt) e.push(o.alt.kind === 'bomb' ? `${o.alt.count} × ${o.alt.dmg} damage` : `${o.alt.dmg} damage, ${o.alt.range}m range`);
  return e.length ? '(' + e.join(', ') + ')' : '';
}
// ---- the 3D preview: its own small renderer, running only while the Hangar is on screen
function hgCanvas() {
  let V = HG.view;
  if (!V) {
    const cv = document.createElement('canvas'); cv.width = 640; cv.height = 340; cv.className = 'hgcanvas';
    const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.setSize(640, 340, false);
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight(0xffffff, 0x4a4a3c, 0.8));
    const sun = new THREE.DirectionalLight(0xfff2d8, 0.85); sun.position.set(-0.6, 1, 0.5); sc.add(sun);
    const back = new THREE.DirectionalLight(0x9ab4ff, 0.3); back.position.set(0.6, 0.3, -1); sc.add(back);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 48), new THREE.MeshLambertMaterial({ color: 0x3a3e38 })); floor.rotation.x = -Math.PI / 2; sc.add(floor);
    const grid = new THREE.GridHelper(32, 16, 0x6b6a50, 0x4c4d42); sc.add(grid);
    for (const x of [-0.3, 0.3]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 30), new THREE.MeshBasicMaterial({ color: 0xd8d2b0 })); l.rotation.x = -Math.PI / 2; l.position.set(x * 18, 0.01, 0); sc.add(l); }
    const cam = new THREE.PerspectiveCamera(34, 640 / 340, 0.5, 400);
    V = HG.view = { cv, r, sc, cam, floor, grid, model: null, def: null, yaw: 2.3, pitch: 0.32, dist: 30, drag: null, raf: 0, last: 0, fake: { speed: 0, roll: 0, pitch: 0, takeoff: true, id: 0 }, fv: {} };
    cv.onpointerdown = e => { V.drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = e => { if (!V.drag) return; V.yaw -= (e.clientX - V.drag.x) * 0.01; V.pitch = Math.max(-0.2, Math.min(1.2, V.pitch + (e.clientY - V.drag.y) * 0.006)); V.drag = { x: e.clientX, y: e.clientY }; };
    cv.onpointerup = cv.onpointercancel = () => { V.drag = null; };
    cv.onwheel = e => { e.preventDefault(); V.dist = Math.max(16, Math.min(48, V.dist + e.deltaY * 0.02)); };
  }
  if (!V.raf) V.raf = requestAnimationFrame(hgFrame);
  return V.cv;
}
function hgModel() {
  const V = HG.view; if (!V || !HG.draft) return;
  if (V.model) {
    V.sc.remove(V.model);
    V.model.traverse(o => { if (o.isMesh && o.geometry !== NAV_GEO && o.geometry !== FLAME_GEO) o.geometry.dispose(); });
  }
  const d = jetDefOf(cleanJet(HG.draft) || HG.draft); V.def = d;
  V.model = buildModel(d, ALLY); V.sc.add(V.model); V.fv = {};
}
function hgFrame(now) {
  const V = HG.view; V.raf = 0;
  if (!V.cv.isConnected || !V.cv.getClientRects().length) return;          // the Hangar closed: stop drawing until it opens again
  V.raf = requestAnimationFrame(hgFrame);
  const dt = Math.min(0.05, V.last ? (now - V.last) / 1000 : 0); V.last = now;
  if (!V.drag) V.yaw += dt * 0.25;
  const d = V.def, m = V.model; if (!m) return;
  const f = V.fake, tsec = now / 1000, G = d.gear || 1.5;
  f.takeoff = !HG.flight; f.speed = d.speed * (HG.flight ? 1 : 0.35);
  f.roll = HG.flight ? Math.sin(tsec * 0.7) * 0.6 : 0; f.pitch = HG.flight ? Math.sin(tsec * 0.9) * 0.15 : 0;
  m.position.y = HG.flight ? 6 + Math.sin(tsec * 0.8) * 0.4 : G;
  m.rotation.set(-f.pitch * 0.4, 0, f.roll * 0.5, 'YXZ');
  animJet(f, V.fv, m.userData, d, dt, tsec);
  const cy = Math.cos(V.pitch);
  V.cam.position.set(Math.sin(V.yaw) * cy * V.dist, Math.sin(V.pitch) * V.dist + 2, Math.cos(V.yaw) * cy * V.dist);
  V.cam.lookAt(0, HG.flight ? 5 : 1.5, 0);
  V.r.render(V.sc, V.cam);
}
