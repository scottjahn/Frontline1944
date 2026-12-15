'use strict';
// ---- the Hangar tab on the campaign menu: build a jet from parts. Drag a part from the tray onto a glowing socket on the
// 3D airframe (or click it to fit it in the first socket it suits); click a fitted part to adjust or remove it.
// The designs themselves (parts, sockets, stats, balance, storage) are in customjets.js; the models in models.js (mCustomJet).
const HG = { draft: null, flight: false, view: null, sel: null, drag: null, undo: [], redo: [] };
const hgCopy = j => JSON.parse(JSON.stringify(j));
function hgPick(id) {
  const j = Hangar.list.find(o => o.id === id);
  HG.draft = j ? hgCopy(j) : newJet(); HG.sel = null; HG.undo = []; HG.redo = [];
}
function hgDirty() { const j = Hangar.list.find(o => o.id === HG.draft.id); return !j || JSON.stringify(cleanJet(hgCopy(HG.draft))) !== JSON.stringify(j); }
function hgMark() { HG.undo.push(JSON.stringify(HG.draft)); if (HG.undo.length > 80) HG.undo.shift(); HG.redo = []; }
function hgUndo(back) {
  const from = back ? HG.undo : HG.redo, to = back ? HG.redo : HG.undo; if (!from.length) return;
  to.push(JSON.stringify(HG.draft)); HG.draft = JSON.parse(from.pop()); renderHangar();
}
// fit part id in socket slot (null takes the part out)
function hgFit(slot, id) {
  const j = HG.draft; if (id && !jetFits(j, id, slot)) return;
  hgMark(); j.parts[slot] = id; jetTidy(j); HG.sel = slot; renderHangar();
}
// a click on a tray card: the socket it suits best (an empty one first)
function hgAutoFit(id) {
  const j = HG.draft, ok = JET_KITBY[id].fits.filter(s => jetFits(j, id, s)).sort((a, b) => (b === 'bay') - (a === 'bay')); if (!ok.length) return;
  hgFit(ok.find(s => !j.parts[s]) || ok.find(s => j.parts[s] !== id) || ok[0], id);
}
function hgWhyNot(id) {
  const j = HG.draft, p = JET_KITBY[id];
  if (p.fits.every(s => s === 'bay')) return 'Only a stealth fuselage has a weapons bay.';
  if (p.fits.every(s => s === 'tip' || s === 'inner' || s === 'outer' || s === 'bay')) return j.parts.wing ? 'No socket for it on swing wings.' : 'Fit wings first.';
  return 'No socket for it on this airframe.';
}
function hgEffect(p) {
  const e = [];
  if (p.spd) e.push((p.spd > 0 ? '+' : '') + p.spd + ' speed');
  if (p.trn) e.push((p.trn > 0 ? '+' : '') + p.trn + ' agility');
  if (p.hp) e.push((p.hp > 0 ? '+' : '') + p.hp + ' HP');
  if (p.gun) e.push(`${p.gun.dmg} damage a round`);
  const a = JET_ARMS[p.id]; if (a) e.push(a.kind === 'bomb' ? `${a.dmg} damage each` : `${a.dmg} damage, ${a.range}m range`);
  return e.join(', ');
}
const hgEl = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (parent) parent.append(e); return e; };
function renderHangar() {
  const box = $('hangar'); box.innerHTML = '';
  if (!HG.draft) hgPick(Hangar.list.length ? Hangar.list[0].id : null);
  const j = HG.draft, el = hgEl, saved = Hangar.list.some(o => o.id === j.id);
  const wrap = el('div', 'hg', box);
  // saved designs
  const side = el('div', 'hgside', wrap);
  el('div', 'k', side, `Your jets · ${Hangar.list.length} of ${JET_MAX}`);
  for (const o of Hangar.list) {
    const b = el('button', 'hgjet' + (o.id === j.id ? ' on' : ''), side), st = jetStats(o);
    el('b', '', b, o.name); el('small', '', b, `Tier ${st.tier} · ${(JET_KITBY[o.parts.wing] || { name: 'no wings' }).name}`);
    b.onclick = () => { hgPick(o.id); renderHangar(); };
  }
  const nb = el('button', 'hgjet new', side, '+ New jet'); nb.disabled = Hangar.list.length >= JET_MAX;
  nb.onclick = () => { hgPick(null); HG.draft.name = 'Jet ' + (Hangar.list.length + 1); HG.draft.code = 'MJ ' + String(Hangar.list.length + 1).padStart(2, '0'); renderHangar(); };
  if (!saved) { const b = el('button', 'hgjet on', side); el('b', '', b, j.name); el('small', '', b, 'Not saved yet'); }
  const main = el('div', 'hgmain', wrap);
  // the workbench: the airframe on its stand, and the tray of parts
  const bench = el('div', 'hgbench', main);
  const view = el('div', 'hgview', bench); view.append(hgCanvas());
  const tg = el('button', 'tab hgfly', view, HG.flight ? 'In flight' : 'On the stand'); tg.title = 'Show it flying or parked';
  tg.onclick = () => { HG.flight = !HG.flight; tg.textContent = HG.flight ? 'In flight' : 'On the stand'; };
  const tools = el('div', 'hgtools', view);
  const ub = el('button', 'tab', tools, '↶ Undo'); ub.disabled = !HG.undo.length; ub.onclick = () => hgUndo(true); ub.title = 'Undo (Ctrl+Z)';
  const rb = el('button', 'tab', tools, '↷ Redo'); rb.disabled = !HG.redo.length; rb.onclick = () => hgUndo(false); rb.title = 'Redo (Ctrl+Y)';
  el('div', 'hghint', view, 'Drag a part onto a glowing socket · click a part to adjust it · drag the jet to turn it');
  hgTray(el('div', 'hgtray', el('div', 'hgtraybox', bench)));
  // under the bench: the part being worked on, and what the jet flies like
  const under = el('div', 'hgunder', main);
  hgInspector(el('div', 'hginsp', under));
  HG.statsBox = el('div', 'hgstats', under); hgStats();
  // paint, name and fin code
  const form = el('div', 'hgform', main), names = el('div', 'hgnames', form);
  const field = (label, key, max, fix) => {
    const l = el('label', '', names); el('span', '', l, label); const i = el('input', '', l); i.value = j[key]; i.maxLength = max; i.spellcheck = false; i.autocomplete = 'off';
    i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); };
    i.onfocus = () => hgMark();
    i.oninput = () => { if (fix) i.value = fix(i.value); j[key] = i.value; hgModel(); };
    i.onchange = () => renderHangar();
  };
  field('Name', 'name', 24);
  field('Fin code', 'code', 6, v => v.toUpperCase().replace(/[^A-Z0-9 -]/g, ''));
  const swatches = (label, list, key) => {
    const row = el('div', 'hgrow', form); el('b', '', row, label); const chips = el('div', 'chips', row);
    for (const o of list) {
      const c = el('button', 'chip' + (o.id === j[key] ? ' on' : ''), chips), i = el('i', '', c);
      i.style.background = o.sw || (o.hex === null ? 'transparent' : css(o.hex)); c.append(o.name);
      c.onclick = () => { hgMark(); j[key] = o.id; renderHangar(); };
    }
  };
  swatches('Paint', JET_PAINTS, 'paint'); swatches('Tail flash', JET_ACCENTS, 'accent');
  // save, fly, delete
  const s = jetStats(j), have = Account.tier('air') >= s.tier, ready = !s.missing.length;
  const row = el('div', 'row hgbtns', main);
  const btn = (label, alt, fn, on) => { const b = el('button', 'btn' + (alt ? ' alt' : ''), row, label); b.onclick = fn; b.disabled = on === false; return b; };
  const full = !saved && Hangar.list.length >= JET_MAX;
  btn(!ready ? 'Needs ' + s.missing[0].toLowerCase() : saved ? (hgDirty() ? 'Save changes' : 'Saved') : 'Save jet', false, () => {
    if (Hangar.put(HG.draft)) { HG.draft = hgCopy(Hangar.list.find(o => o.id === j.id)); showMsg(`${j.name} is in the hangar`, 'good'); renderHangar(); }
  }, ready && (!saved || hgDirty()) && !full);
  btn(have ? 'Save and fly it' : `Needs Air tier ${s.tier}`, false, () => {
    if (!Hangar.put(HG.draft)) return;
    menuTab = 'Deploy'; lastBought = sideId(j.id, me.team) || j.id;
    if (state === 'menu' || state === 'dead' || (state === 'map' && me.deployCd <= 0)) deploy(sideId(j.id, me.team) || j.id); else renderMenu();
  }, have && ready && !full);
  if (saved) btn('Scrap this jet', true, () => {
    if (!confirm(`Scrap ${j.name}? The design will be gone for good.`)) return;
    Hangar.remove(j.id); HG.draft = null; renderHangar();
  });
  if (full) el('div', 'hgsmall', main, `The hangar holds ${JET_MAX} jets. Scrap one to make room.`);
  hgModel();
}
// the tray: every part, by kind. Drag one out onto the airframe, or click it.
function hgTray(tray) {
  const j = HG.draft, el = hgEl;
  for (const cat of JET_CATS) {
    el('div', 'hgcat', tray, cat);
    for (const p of JET_KIT.filter(q => q.cat === cat)) {
      const fitted = Object.keys(JET_SLOTS).filter(s => j.parts[s] === p.id), can = p.fits.some(s => jetFits(j, p.id, s));
      const c = el('button', 'hgpart' + (fitted.length ? ' on' : '') + (can ? '' : ' off'), tray);
      const h = el('div', 'hgpn', c); el('b', '', h, p.name); if (p.pts) el('em', '', h, '+' + p.pts);
      const fx = hgEffect(p); if (fx) el('small', '', c, fx);
      if (fitted.length && JET_SLOTS[fitted[0]].store) el('small', 'hgon', c, 'On: ' + fitted.map(s => JET_SLOTS[s].label.toLowerCase()).join(', '));
      c.title = can ? (p.note ? p.note + ' ' : '') + 'Drag it onto the jet, or click to fit it.' : hgWhyNot(p.id);
      if (can) hgDraggable(c, p.id);
    }
  }
}
// dragging a tray card: a tag follows the pointer, the sockets it fits light up, and letting go over one fits it there
function hgDraggable(card, id) {
  card.onpointerdown = e => {
    if (e.button) return;
    const start = { x: e.clientX, y: e.clientY }; let ghost = null;
    card.setPointerCapture(e.pointerId);
    card.onpointermove = ev => {
      if (!ghost && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return;
      if (!ghost) { ghost = hgEl('div', 'hgghost', document.body, JET_KITBY[id].name); HG.drag = { id, hot: null }; }
      ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px';
      HG.drag.hot = hgSocketAt(ev.clientX, ev.clientY, 90, id);
      ghost.classList.toggle('ok', !!HG.drag.hot);
      ghost.textContent = JET_KITBY[id].name + (HG.drag.hot ? ' → ' + JET_SLOTS[HG.drag.hot].label.toLowerCase() : '');
    };
    card.onpointerup = card.onpointercancel = ev => {
      card.onpointermove = card.onpointerup = card.onpointercancel = null;
      if (!ghost) { if (ev.type === 'pointerup') hgAutoFit(id); return; }
      ghost.remove(); const hot = HG.drag && HG.drag.hot; HG.drag = null;
      if (hot && ev.type === 'pointerup') hgFit(hot, id);
    };
  };
}
// the selected socket: what's in it, its sliders, swap or remove it
function hgInspector(box) {
  const j = HG.draft, el = hgEl, slot = HG.sel;
  if (!slot || !jetOpenSlots(j).includes(slot)) {
    el('div', 'k', box, 'Workbench');
    el('p', 'hgsmall', box, 'Drag parts from the tray onto the glowing sockets: orange ones the jet still needs, blue ones are optional. Wings, tailplanes and pylons go on both sides at once.');
    el('p', 'hgsmall', box, 'Click a fitted part on the jet to move it, resize it or take it off. Where the wings sit changes the balance.');
    return;
  }
  const S = JET_SLOTS[slot], id = j.parts[slot], p = JET_KITBY[id];
  el('div', 'k', box, S.label + (S.pair ? ' · both sides' : ''));
  if (p) {
    el('b', 'hgin', box, p.name);
    const fx = [p.note, hgEffect(p)].filter(Boolean).join(' '); if (fx) el('p', 'hgsmall', box, fx);
    for (const [key, label, lo, hi, step] of JET_ADJUST[slot] || []) {
      const l = el('label', 'hgslider', box); el('span', '', l, label);
      const r = el('input', '', l); r.type = 'range'; r.min = lo; r.max = hi; r.step = step; r.value = j[key];
      const show = el('em', '', l);
      const txt = () => show.textContent = key === 'wingZ' || key === 'canZ' ? (j[key] > 0 ? j[key].toFixed(1) + ' m forward' : j[key] < 0 ? (-j[key]).toFixed(1) + ' m back' : 'standard') : Math.round(j[key] * 100) + '%';
      txt();
      r.onpointerdown = r.onkeydown = () => { if (!r.marked) { hgMark(); r.marked = 1; } };
      r.oninput = () => { j[key] = +r.value; txt(); hgModel(); hgStats(); };
      r.onchange = () => { r.marked = 0; renderHangar(); };
    }
  } else el('p', 'hgsmall', box, S.need ? 'Empty. The jet can\'t fly without one.' : 'Empty.');
  const alts = JET_KIT.filter(q => q.id !== id && jetFits(j, q.id, slot));
  if (alts.length) {
    el('div', 'hgsub', box, p ? 'Swap for' : 'Fit');
    const chips = el('div', 'chips', box);
    for (const q of alts) { const c = el('button', 'chip', chips, q.name); if (q.pts) el('small', '', c, '+' + q.pts); c.title = [q.note, hgEffect(q)].filter(Boolean).join(' '); c.onclick = () => hgFit(slot, q.id); }
  }
  const row = el('div', 'hgirow', box);
  if (p && S.store) {
    const others = Object.keys(JET_SLOTS).filter(s => s !== slot && JET_SLOTS[s].store && jetFits(j, id, s) && j.parts[s] !== id);
    if (others.length) { const b = el('button', 'chip', row, 'Load it on every station'); b.onclick = () => { hgMark(); for (const s of others) j.parts[s] = id; renderHangar(); }; }
  }
  if (p && slot !== 'fus') { const b = el('button', 'chip bad', row, 'Take it off'); b.onclick = () => hgFit(slot, null); }
}
// what the jet flies like, with its balance
function hgStats() {
  const box = HG.statsBox; if (!box) return; box.innerHTML = '';
  const j = HG.draft, s = jetStats(j), el = hgEl, have = Account.tier('air') >= s.tier;
  const t = el('div', 'hgtier ' + (s.missing.length ? 'lock' : have ? 'ok' : 'lock'), box);
  el('b', '', t, 'Tier ' + s.tier);
  el('span', '', t, s.missing.length ? 'Still needs: ' + s.missing.join(', ').toLowerCase() : have ? `${s.pts} design points · ready to fly` : `${s.pts} design points · unlock Air tier ${s.tier} in the Armory to fly it`);
  const firepower = (s.gun.dmg / s.gun.rate) / 3.4 + (s.alt ? s.alt.dmg * (s.alt.count || 1) / s.alt.cd * 0.55 : 0);
  const bar = (label, v, max, txt) => { const r = el('div', 'hgbar', box); el('span', '', r, label); const b = el('div', 'bar', r); const i = el('i', '', b); i.style.width = Math.max(0, Math.min(100, v / max * 100)) + '%'; el('em', '', r, txt); };
  bar('Speed', s.speed - 100, 110, String(s.speed));
  bar('Agility', s.turn - 0.7, 1.5, s.turn.toFixed(2));
  bar('Armour', s.hp, 420, s.hp + ' HP');
  bar('Firepower', firepower, 300, s.gun.dmg + (s.alt ? ' + ' + s.alt.label.toLowerCase() : ''));
  // balance: where the centre of mass sits against the centre of lift
  const b = s.bal, r = el('div', 'hgbar', box); el('span', '', r, 'Balance');
  const g = el('div', 'hgbal', r), lo = -0.5, hi = 3.3, pc = v => Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100));
  const band = el('i', '', g); band.style.left = pc(JET_BAL[0]) + '%'; band.style.width = pc(JET_BAL[1]) - pc(JET_BAL[0]) + '%';
  const mk = el('b', '', g); mk.style.left = pc(b.margin) + '%';
  el('em', b.word === 'Balanced' ? '' : 'warn', r, b.word + (s.balCost ? ` −${s.balCost.toFixed(2)}` : ''));
  if (b.word === 'Tail-heavy') el('div', 'hgsmall warn', box, 'Too much weight at the back: slide the wings back or add weight up front.');
  if (b.word === 'Nose-heavy') el('div', 'hgsmall warn', box, 'Too much weight at the front: slide the wings forward or lighten the nose.');
  if (s.alt) el('div', 'hgsmall', box, `Space fires ${s.alt.label.toLowerCase()} from ${s.arms.stations} station${s.arms.stations === 1 ? '' : 's'}: ` +
    (s.alt.kind === 'bomb' ? `${s.alt.count} at a time, every ${s.alt.cd}s.` : `one every ${s.alt.cd}s.`));
  else el('div', 'hgsmall', box, 'No weapons on the pylons: cannon only.');
  if (s.arms.spare.length) el('div', 'hgsmall warn', box, 'Carried but never fired: ' + s.arms.spare.map(k => JET_KITBY[k].name.toLowerCase()).join(', ') + '. Only the weapon on the most stations fires.');
  if (j.parts.fus === 'stealth') el('div', 'hgsmall' + (s.lowObs ? '' : ' warn'), box, s.lowObs ? 'Stealth: enemies only see it up close.' : 'Weapons hung outside give the stealth jet away.');
  el('div', 'hgsmall', box, `Computer escort: $${s.cost.toLocaleString()} in battle.`);
}
// ---- the 3D workbench: its own small renderer, running only while the Hangar is on screen
const HG_COL = { need: 0xff9a2e, opt: 0x45b8ff, full: 0xffffff, sel: 0xf2c14e, drop: 0x6dff7a };
function hgCanvas() {
  let V = HG.view;
  if (!V) {
    const W = 800, H = 450, cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.className = 'hgcanvas';
    const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.setSize(W, H, false);
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight(0xffffff, 0x4a4a3c, 0.8));
    const sun = new THREE.DirectionalLight(0xfff2d8, 0.85); sun.position.set(-0.6, 1, 0.5); sc.add(sun);
    const back = new THREE.DirectionalLight(0x9ab4ff, 0.3); back.position.set(0.6, 0.3, -1); sc.add(back);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 48), new THREE.MeshLambertMaterial({ color: 0x3a3e38 })); floor.rotation.x = -Math.PI / 2; sc.add(floor);
    sc.add(new THREE.GridHelper(32, 16, 0x6b6a50, 0x4c4d42));
    for (const x of [-0.3, 0.3]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 30), new THREE.MeshBasicMaterial({ color: 0xd8d2b0 })); l.rotation.x = -Math.PI / 2; l.position.set(x * 18, 0.01, 0); sc.add(l); }
    const cam = new THREE.PerspectiveCamera(34, W / H, 0.5, 400);
    const marks = new THREE.Group(); sc.add(marks);
    V = HG.view = { cv, r, sc, cam, marks, list: [], model: null, def: null, yaw: 2.3, pitch: 0.38, dist: 25, drag: null, raf: 0, last: 0, hover: null,
      fake: { speed: 0, roll: 0, pitch: 0, takeoff: true, id: 0 }, fv: {} };
    cv.onpointerdown = e => { V.drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = e => {
      if (!V.drag) { V.hover = hgSocketAt(e.clientX, e.clientY, 34); cv.style.cursor = V.hover ? 'pointer' : 'grab'; cv.title = V.hover ? hgSockTitle(V.hover) : ''; return; }
      V.yaw -= (e.clientX - V.drag.x) * 0.01; V.pitch = Math.max(-0.2, Math.min(1.2, V.pitch + (e.clientY - V.drag.y) * 0.006)); V.drag.x = e.clientX; V.drag.y = e.clientY;
    };
    cv.onpointerup = e => {
      const d = V.drag; V.drag = null; if (!d || Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 5) return;
      const s = hgSocketAt(e.clientX, e.clientY, 34); if (s !== HG.sel) { HG.sel = s; renderHangar(); }
    };
    cv.onpointercancel = () => { V.drag = null; };
    cv.onpointerleave = () => { V.hover = null; };
    cv.onwheel = e => { e.preventDefault(); V.dist = Math.max(14, Math.min(48, V.dist + e.deltaY * 0.02)); };
    document.addEventListener('keydown', e => {
      if (!(e.ctrlKey || e.metaKey) || !V.cv.isConnected || !V.cv.getClientRects().length || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
      const k = e.key.toLowerCase(); if (k !== 'z' && k !== 'y') return;
      e.preventDefault(); e.stopPropagation(); hgUndo(k === 'z' && !e.shiftKey);
    }, true);
  }
  if (!V.raf) V.raf = requestAnimationFrame(hgFrame);
  return V.cv;
}
function hgSockTitle(s) { const id = HG.draft.parts[s]; return JET_SLOTS[s].label + ': ' + (id ? JET_KITBY[id].name : 'empty'); }
// the socket under a point on screen (within px pixels); with part, only sockets that part fits
function hgSocketAt(cx, cy, px, part) {
  const V = HG.view; if (!V || !V.list.length) return null;
  const rc = V.cv.getBoundingClientRect(), P = new THREE.Vector3(); let best = null, bd = px;
  for (const m of V.list) {
    if (part ? !jetFits(HG.draft, part, m.slot) : !m.mesh.visible) continue;
    m.mesh.getWorldPosition(P); P.project(V.cam);
    const d = Math.hypot((P.x + 1) / 2 * rc.width + rc.left - cx, (1 - P.y) / 2 * rc.height + rc.top - cy);
    if (d < bd) { bd = d; best = m.slot; }
  }
  return best;
}
const HG_DOT = new THREE.SphereGeometry(0.3, 12, 8), HG_RING = new THREE.TorusGeometry(0.5, 0.06, 6, 20);
function hgMarks() {
  const V = HG.view, j = HG.draft; V.marks.clear(); V.list = [];
  const P = jetSockets(j);
  for (const slot of jetOpenSlots(j)) {
    const at = P[slot]; if (!at) continue;
    for (const s of JET_SLOTS[slot].pair && at[0] ? [1, -1] : [1]) {
      const g = new THREE.Group(); g.position.set(at[0] * s, at[1], at[2]);
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false, opacity: 0.85 });
      const dot = new THREE.Mesh(HG_DOT, mat), ring = new THREE.Mesh(HG_RING, mat); dot.renderOrder = ring.renderOrder = 10;
      g.add(dot, ring); V.marks.add(g); V.list.push({ slot, mesh: g, mat, ring });
    }
  }
}
function hgModel() {
  const V = HG.view; if (!V || !HG.draft) return;
  if (V.model) {
    V.sc.remove(V.model);
    V.model.traverse(o => { if (o.isMesh && o.geometry !== NAV_GEO && o.geometry !== FLAME_GEO) o.geometry.dispose(); });
  }
  for (const k of V.list) k.mat.dispose();
  const d = jetDefOf(cleanJet(hgCopy(HG.draft)) || HG.draft); V.def = d;
  V.model = buildModel(d, ALLY); V.sc.add(V.model); V.fv = {};
  hgMarks();
}
function hgFrame(now) {
  const V = HG.view; V.raf = 0;
  if (!V.cv.isConnected || !V.cv.getClientRects().length) return;          // the Hangar closed: stop drawing until it opens again
  V.raf = requestAnimationFrame(hgFrame);
  const dt = Math.min(0.05, V.last ? (now - V.last) / 1000 : 0); V.last = now;
  if (!V.drag && !HG.drag && !HG.sel && !V.hover) V.yaw += dt * 0.12;
  const d = V.def, m = V.model; if (!m) return;
  const f = V.fake, tsec = now / 1000, G = d.gear || 1.5;
  f.takeoff = !HG.flight; f.speed = d.speed * (HG.flight ? 1 : 0.35);
  f.roll = HG.flight ? Math.sin(tsec * 0.7) * 0.6 : 0; f.pitch = HG.flight ? Math.sin(tsec * 0.9) * 0.15 : 0;
  m.position.y = HG.flight ? 6 + Math.sin(tsec * 0.8) * 0.4 : G;
  m.rotation.set(-f.pitch * 0.4, 0, f.roll * 0.5, 'YXZ');
  V.marks.position.copy(m.position); V.marks.rotation.copy(m.rotation);
  animJet(f, V.fv, m.userData, d, dt, tsec);
  const cy = Math.cos(V.pitch);
  V.cam.position.set(Math.sin(V.yaw) * cy * V.dist, Math.sin(V.pitch) * V.dist + 2, Math.cos(V.yaw) * cy * V.dist);
  V.cam.lookAt(0, HG.flight ? 5 : 1.5, 0);
  // the sockets: where the dragged part fits (green), the selected one (gold), empty ones the jet needs (orange) or may have
  // (blue), fitted parts faintly (white)
  const j = HG.draft, pulse = 0.5 + 0.5 * Math.sin(tsec * 5), drag = HG.drag;
  for (const k of V.list) {
    const full = !!j.parts[k.slot];
    let col, size, op = 0.85, show = true;
    if (drag) { show = jetFits(j, drag.id, k.slot); col = HG_COL.drop; size = drag.hot === k.slot ? 1.7 : 1.1 + pulse * 0.25; }
    else if (k.slot === HG.sel) { col = HG_COL.sel; size = 1.35; }
    else if (!full) { col = JET_SLOTS[k.slot].need ? HG_COL.need : HG_COL.opt; size = 0.9 + pulse * 0.2; }
    else { col = HG_COL.full; op = k.slot === V.hover ? 0.75 : 0.22; size = 0.75; }
    if (k.slot === V.hover && !drag) size *= 1.25;
    k.mesh.visible = show && !HG.flight; k.mat.color.setHex(col); k.mat.opacity = op; k.mesh.scale.setScalar(size);
    k.ring.lookAt(V.cam.position);
  }
  V.r.render(V.sc, V.cam);
}
