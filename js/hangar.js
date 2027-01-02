'use strict';
// ---- the Hangar Workshop on the campaign menu: build a jet freely from parts, Kerbal-style.
// Drag a part from the tray onto the jet: fuselage parts, noses and engines snap to the free ends of the fuselage; wings,
// fins, pods, intakes, guns, armour and weapons stick wherever you drop them, mirrored (2×) or four ways round (4×).
// Click a fitted part to slide, sweep, tilt, resize or remove it; drag it to move it (with everything stuck to it), or
// drag it back onto the tray to scrap it. The design, its physics and its checks are in customjets.js; models in models.js.
const HG = { draft: null, flight: false, view: null, sel: null, sym: 2, drag: null, grab: null, undo: [], redo: [], marks: true };
const hgCopy = j => JSON.parse(JSON.stringify(j));
function hgPick(id) {
  const j = Hangar.list.find(o => o.id === id);
  HG.draft = j ? hgCopy(j) : jetStarter(); HG.sel = null; HG.undo = []; HG.redo = [];
}
function hgDirty() { const j = Hangar.list.find(o => o.id === HG.draft.id); return !j || JSON.stringify(cleanJet(hgCopy(HG.draft))) !== JSON.stringify(j); }
function hgMark() { HG.undo.push(JSON.stringify(HG.draft)); if (HG.undo.length > 100) HG.undo.shift(); HG.redo = []; }
function hgUndo(back) {
  const from = back ? HG.undo : HG.redo, to = back ? HG.redo : HG.undo; if (!from.length) return;
  to.push(JSON.stringify(HG.draft)); HG.draft = JSON.parse(from.pop()); if (HG.sel && !jetPart(HG.draft, HG.sel)) HG.sel = null; renderHangar();
}
function hgSay(text) { const h = document.querySelector('.hghint'); if (!h) return; h.textContent = text; h.classList.add('say'); clearTimeout(hgSay.t); hgSay.t = setTimeout(() => { h.classList.remove('say'); h.textContent = HG_HINT; }, 2600); }
const HG_HINT = window.matchMedia && matchMedia('(pointer: coarse)').matches ? 'Slide the list to scroll · hold a part a moment, or pull it sideways, to pick it up · tap a fitted part to adjust it'
  : 'Drag parts onto the jet · click a part to adjust it · drag a part to move it, or back to the tray to scrap it';
function hgEffect(D) {
  const e = [];
  if (D.thrust) e.push(D.thrust + ' thrust');
  if (D.area) e.push(Math.round(D.area) + ' m² of wing');
  if (D.hp && !D.wing) e.push('+' + D.hp + ' HP');
  if (D.gun) e.push(`${D.gun.dmg} damage a round`);
  if (D.drag < 0) e.push('less drag');
  const a = JET_ARMS[D.arms]; if (a) e.push(a.kind === 'bomb' ? `${a.dmg} damage` : `${a.dmg} damage, ${a.range}m range`);
  return e.join(', ');
}
const hgEl = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (parent) parent.append(e); return e; };
function renderHangar() {
  const box = $('hangar'), old = box.querySelector('.hgtray'), keep = old ? old.scrollTop : 0; box.innerHTML = '';
  if (!HG.draft) hgPick(Hangar.list.length ? Hangar.list[0].id : null);
  const j = HG.draft, el = hgEl, saved = Hangar.list.some(o => o.id === j.id);
  const wrap = el('div', 'hg', box);
  // saved designs
  const side = el('div', 'hgside', wrap);
  el('div', 'k', side, `Your jets · ${Hangar.list.length} of ${JET_MAX}`);
  for (const o of Hangar.list) {
    const b = el('button', 'hgjet' + (o.id === j.id ? ' on' : ''), side), st = jetStats(o);
    el('b', '', b, o.name); el('small', '', b, `Tier ${st.tier} · ${o.parts.length} parts`);
    b.onclick = () => { hgPick(o.id); renderHangar(); };
  }
  const nb = el('button', 'hgjet new', side, '+ New jet'); nb.disabled = Hangar.list.length >= JET_MAX; nb.title = 'Starts from a ready-made fighter: change it as much as you like';
  nb.onclick = () => { hgPick(null); HG.draft.name = 'Jet ' + (Hangar.list.length + 1); HG.draft.code = 'MJ ' + String(Hangar.list.length + 1).padStart(2, '0'); renderHangar(); };
  if (!saved) { const b = el('button', 'hgjet on', side); el('b', '', b, j.name); el('small', '', b, 'Not saved yet'); }
  const main = el('div', 'hgmain', wrap);
  // the workbench: the jet on its stand, and the tray of parts
  const bench = el('div', 'hgbench', main);
  const view = el('div', 'hgview', bench); view.append(hgCanvas());
  const left = el('div', 'hgtl', view);
  const tg = el('button', 'tab', left, HG.flight ? 'In flight' : 'On the stand'); tg.title = 'Show it flying (no building while it flies)';
  tg.onclick = () => { HG.flight = !HG.flight; HG.sel = null; renderHangar(); };
  const sy = el('div', 'hgsym', left); el('span', '', sy, 'Symmetry');
  for (const n of [1, 2, 4]) { const b = el('button', 'tab' + (HG.sym === n ? ' on' : ''), sy, n + '×'); b.title = n === 1 ? 'One at a time' : n === 2 ? 'Mirrored left and right' : 'Four ways round the body'; b.onclick = () => { HG.sym = n; renderHangar(); }; }
  const mk = el('button', 'tab' + (HG.marks ? ' on' : ''), left, 'Centres'); mk.title = 'Show the centres of weight (yellow), lift (blue) and thrust (orange)';
  mk.onclick = () => { HG.marks = !HG.marks; renderHangar(); };
  const tools = el('div', 'hgtools', view);
  const ub = el('button', 'tab', tools, '↶ Undo'); ub.disabled = !HG.undo.length; ub.onclick = () => hgUndo(true); ub.title = 'Undo (Ctrl+Z)';
  const rb = el('button', 'tab', tools, '↷ Redo'); rb.disabled = !HG.redo.length; rb.onclick = () => hgUndo(false); rb.title = 'Redo (Ctrl+Y)';
  const cl = el('button', 'tab', tools, 'Strip'); cl.title = 'Take off everything but the cockpit';
  cl.onclick = () => { if (!confirm('Strip the jet down to its cockpit?')) return; hgMark(); j.parts = j.parts.filter(p => !p.p); HG.sel = null; renderHangar(); };
  if (HG.marks) { const lg = el('div', 'hglegend', view); for (const [c, t] of [['#ffd84a', 'weight'], ['#4ab0ff', 'lift'], ['#ff8a2e', 'thrust']]) { const s = el('span', '', lg); el('i', '', s).style.background = c; s.append(t); } }
  el('div', 'hghint', view, HG_HINT);
  const tray = el('div', 'hgtray', el('div', 'hgtraybox', bench)); hgTray(tray); tray.scrollTop = keep;
  // under the bench: the selected part, and how the jet flies
  const under = el('div', 'hgunder', main);
  hgInspector(el('div', 'hginsp', under));
  hgStats(el('div', 'hgstats', under));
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
  const st = el('div', 'hgrow', form); el('b', '', st, 'Coating'); const sc = el('div', 'chips', st);
  for (const [v, t] of [[false, 'Plain paint'], [true, 'Stealth coating']]) {
    const c = el('button', 'chip' + (!!j.stealth === v ? ' on' : ''), sc, t); if (v) el('small', '', c, '+3');
    c.title = v ? 'Enemies only spot it up close, as long as nothing hangs outside: carry weapons in a weapons bay.' : '';
    c.onclick = () => { hgMark(); j.stealth = v; renderHangar(); };
  }
  // save, fly, delete
  const s = jetStats(j), have = true, bad = s.checks.find(c => !c.ok);
  const row = el('div', 'row hgbtns', main);
  const btn = (label, alt, fn, on) => { const b = el('button', 'btn' + (alt ? ' alt' : ''), row, label); b.onclick = fn; b.disabled = on === false; return b; };
  const full = !saved && Hangar.list.length >= JET_MAX;
  btn(bad ? 'Can\'t fly yet' : saved ? (hgDirty() ? 'Save changes' : 'Saved') : 'Save jet', false, () => {
    if (Hangar.put(HG.draft)) { HG.draft = hgCopy(Hangar.list.find(o => o.id === j.id)); showMsg(`${j.name} is in the hangar`, 'good'); renderHangar(); }
  }, !bad && (!saved || hgDirty()) && !full);
  btn(have ? 'Save and fly it' : `Needs Air tier ${s.tier}`, false, () => {
    if (!Hangar.put(HG.draft)) return;
    menuTab = 'Deploy'; lastBought = sideId(j.id, me.team) || j.id;
    if (state === 'menu' || state === 'dead' || (state === 'map' && me.deployCd <= 0)) deploy(sideId(j.id, me.team) || j.id); else renderMenu();
  }, have && !bad && !full);
  if (saved) btn('Scrap this jet', true, () => {
    if (!confirm(`Scrap ${j.name}? The design will be gone for good.`)) return;
    Hangar.remove(j.id); HG.draft = null; renderHangar();
  });
  if (full) el('div', 'hgsmall', main, `The hangar holds ${JET_MAX} jets. Scrap one to make room.`);
  hgModel();
}
// the tray: every part, by kind. Drag one onto the jet.
function hgTray(tray) {
  const el = hgEl;
  for (const cat of JET_CATS) {
    el('div', 'hgcat', tray, cat);
    for (const D of JET_KIT.filter(q => q.cat === cat && !q.root)) {
      const c = el('button', 'hgpart', tray);
      const h = el('div', 'hgpn', c); el('b', '', h, D.name); if (D.pts) el('em', '', h, '+' + D.pts);
      const fx = hgEffect(D); if (fx) el('small', '', c, fx);
      c.title = (D.note ? D.note + ' ' : '') + (D.stack ? 'Drag it onto a free end of the fuselage (the glowing rings).' : 'Drag it onto the jet.');
      hgDraggable(c, D.id);
    }
  }
  const c = el('div', 'hgcat', tray, 'Cockpit'); c.title = 'Swap the cockpit';
  const root = HG.draft.parts.find(p => !p.p);
  for (const D of JET_KIT.filter(q => q.root)) {
    const b = el('button', 'hgpart' + (root && root.t === D.id ? ' on' : ''), tray); const h = el('div', 'hgpn', b); el('b', '', h, D.name);
    if (D.note) el('small', '', b, D.note);
    b.onpointerdown = e => { if (e.pointerType !== 'mouse') hgFinger(b, e); };
    b.onclick = () => { if (b.slid || !root || root.t === D.id) return; hgMark(); hgSwapRoot(D.id); renderHangar(); };
  }
}
// swapping the cockpit for a longer or shorter one moves whatever is joined to its front
function hgSwapRoot(t) {
  const j = HG.draft, root = j.parts.find(p => !p.p), d = JET_KITBY[t].len - JET_KITBY[root.t].len; root.t = t;
  const front = j.parts.find(p => p.p === root.k && p.n === 'top');
  if (front) jetMove(j, front, new THREE.Matrix4().makeTranslation(0, 0, d).multiply(JM(front.m)));
  for (const p of j.parts) if (p.p === root.k && !p.n) { const v = new THREE.Vector3().setFromMatrixPosition(JM(p.m)); if (v.z > JET_KITBY[t].len * 0.5) jetMove(j, p, new THREE.Matrix4().makeTranslation(0, 0, d).multiply(JM(p.m))); }
}
// A finger on the tray: sliding up or down scrolls the list, wherever it started, and the list coasts on when let go.
// pick (parts that can be dragged): called when the finger goes sideways or is held still for a moment instead, and the
// drag is then the part's. Without pick, every slide scrolls. Returns what it has decided: '' not yet, 'scroll' or 'pick'.
function hgFinger(card, e, pick) {
  const tray = card.closest('.hgtray'), f = { mode: '', x: e.clientX, y: e.clientY, last: e.clientY, at: e.timeStamp, v: 0 }, id = e.pointerId; card.slid = false; hgFinger.glide = 0;
  const take = (x, y) => { clearTimeout(hold); f.mode = 'pick'; pick(x, y); };
  const hold = pick ? setTimeout(() => { if (!f.mode) take(f.x, f.y); }, 320) : 0;
  const move = ev => {
    if (ev.pointerId !== id || f.mode === 'pick') return;
    const dx = Math.abs(ev.clientX - f.x), dy = Math.abs(ev.clientY - f.y);
    if (!f.mode) { if (Math.max(dx, dy) < 7) return; if (pick && dx > dy * 1.2) { take(ev.clientX, ev.clientY); return; } clearTimeout(hold); f.mode = 'scroll'; card.slid = true; }
    const d = f.last - ev.clientY, t = Math.max(1, ev.timeStamp - f.at); tray.scrollTop += d; f.v = f.v * 0.5 + d / t * 0.5; f.last = ev.clientY; f.at = ev.timeStamp;
  };
  const end = ev => {
    if (ev.pointerId !== id) return; clearTimeout(hold); removeEventListener('pointermove', move, true); removeEventListener('pointerup', end, true); removeEventListener('pointercancel', end, true);
    if (f.mode !== 'scroll' || ev.timeStamp - f.at > 80) return;
    const run = hgFinger.glide = {}; let v = f.v * 16; const roll = () => { if (hgFinger.glide !== run || Math.abs(v) < 0.4 || !tray.isConnected) return; tray.scrollTop += v; v *= 0.95; requestAnimationFrame(roll); }; roll();
  };
  addEventListener('pointermove', move, true); addEventListener('pointerup', end, true); addEventListener('pointercancel', end, true); return f;
}
// dragging a part out of the tray
function hgDraggable(card, t) {
  card.onpointerdown = e => {
    if (e.button || HG.flight) return;
    const start = { x: e.clientX, y: e.clientY }; let tag = null;
    const lift = (x, y) => { tag = hgEl('div', 'hgghost', document.body, JET_KITBY[t].name); HG.drag = { t, tag }; tag.style.left = x + 'px'; tag.style.top = y + 'px'; };
    const finger = e.pointerType === 'mouse' ? null : hgFinger(card, e, lift);
    card.setPointerCapture(e.pointerId);
    card.onpointermove = ev => {
      if (finger && finger.mode !== 'pick') return;
      if (!tag && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return;
      if (!tag) { tag = hgEl('div', 'hgghost', document.body, JET_KITBY[t].name); HG.drag = { t, tag }; }
      tag.style.left = ev.clientX + 'px'; tag.style.top = ev.clientY + 'px';
      hgAim(ev.clientX, ev.clientY);
    };
    card.onpointerup = card.onpointercancel = ev => {
      card.onpointermove = card.onpointerup = card.onpointercancel = null;
      if (!tag) { if (ev.type === 'pointerup' && !(finger && finger.mode)) hgQuickFit(t); return; }
      tag.remove(); const d = HG.drag; HG.drag = null; hgGhost(null);
      if (ev.type === 'pointerup' && d.cand && !d.cand.why) { hgMark(); HG.draft.parts.push(...d.cand.parts); HG.sel = d.cand.parts[0].k; renderHangar(); }
      else if (d.cand && d.cand.why) hgSay(d.cand.why);
    };
  };
}
// a click on a tray card: a fuselage part goes on the free end it suits; anything else has to be dragged
function hgQuickFit(t) {
  const D = JET_KITBY[t]; if (!D.stack) { hgSay(`Drag the ${D.name.toLowerCase()} onto the jet where you want it.`); return; }
  const nodes = jetNodes(HG.draft).sort((a, b) => D.thrust ? a.dir.z - b.dir.z : D.end === 'base' ? b.dir.z - a.dir.z : 0);
  for (const n of nodes) {
    const c = hgCand(t, { node: n }); if (c.why) continue;
    hgMark(); HG.draft.parts.push(...c.parts); HG.sel = c.parts[0].k; renderHangar(); return;
  }
  hgSay('No free end of the fuselage for it. Take something off first.');
}
// where a dragged part would go, for the pointer at (cx, cy): its copies and why it can't go there (if it can't)
function hgAim(cx, cy) {
  const d = HG.drag || HG.grab, V = HG.view; if (!d || !V) return;
  const rc = V.cv.getBoundingClientRect(), over = cx >= rc.left && cx <= rc.right && cy >= rc.top && cy <= rc.bottom;
  let cand = null;
  if (over) {
    const D = JET_KITBY[d.t];
    if (D.stack) { const n = hgNodeAt(cx, cy, 70); if (n) cand = hgCand(d.t, { node: n }, HG.grab); }
    else { const h = hgHit(cx, cy); if (h) cand = hgCand(d.t, { parent: h.p, pos: h.pos, n: h.n }, HG.grab); }
  }
  d.cand = cand; d.over = over;
  if (d.tag) { d.tag.classList.toggle('ok', !!cand && !cand.why); d.tag.classList.toggle('bad', !!cand && !!cand.why); d.tag.textContent = JET_KITBY[d.t].name + (cand && cand.why ? ': ' + cand.why : ''); }
  hgGhost(cand);
}
// the parts a placement makes, with the subtree of a grabbed part copied onto each copy
function hgCand(t, at, grab) {
  const j = HG.draft, parts = jetPlace(j, t, at, JET_KITBY[t].stack ? 1 : HG.sym);
  if (!parts.length) return { parts, why: 'It won\'t stick there.' };
  if (grab) {
    const mode = parts[0].gm || 'm', M0 = JM(parts[0].m), gids = grab.sub.map(() => jetKey(j) + 's');
    for (const c of parts) {
      c.s = grab.s; if (grab.load) c.load = grab.load;
      const made = [];
      grab.sub.forEach((q, i) => {
        const n = { k: jetKey(j) + 'c' + i + (c.gi || 0), t: q.t, p: q.pi < 0 ? c.k : made[q.pi].k, m: jround(jetSymM(M0.clone().multiply(q.rel), mode, c.gi || 0)), s: q.s };
        if (q.n) n.n = q.n; if (q.load) n.load = q.load;
        if (parts.length > 1) { n.g = gids[i]; n.gm = mode; n.gi = c.gi || 0; }
        made.push(n);
      });
      parts.push(...made);
    }
  } else for (const c of parts) if (JET_KITBY[t].bay) c.load = 'amraam';
  const all = j.parts.concat(parts);
  if (all.length > JET_PARTS_MAX) return { parts, why: `That makes more than ${JET_PARTS_MAX} parts.` };
  for (const q of parts) for (const o of all) {
    if (o === q || o.k === q.p || q.k === o.p) continue;
    if (jetClash(q, o)) return { parts, why: `it would go inside the ${JET_KITBY[o.t].name.toLowerCase()}.` };
  }
  return { parts, why: null };
}
// the selected part: what it is, and the tools to move it
function hgInspector(box) {
  const j = HG.draft, el = hgEl, p = HG.sel && jetPart(j, HG.sel);
  if (!p) {
    el('div', 'k', box, 'Workshop');
    el('p', 'hgsmall', box, 'Drag parts from the tray onto the jet. Fuselage sections, noses and engines join onto the glowing rings at the ends; everything else sticks where you drop it. Symmetry puts copies on the other side (2×) or all the way round (4×).');
    el('p', 'hgsmall', box, 'Click a part to adjust it. Drag a part to move it with everything stuck to it, or back onto the tray to scrap it.');
    el('p', 'hgsmall', box, 'Keys: Delete removes the selected part, X changes symmetry, Q/E sweeps it, W/S tilts it, A/D slides it.');
    return;
  }
  const D = JET_KITBY[p.t], grp = jetGroup(j, p), kids = jetTree(j, p).length - 1;
  el('div', 'k', box, D.cat + (grp.length > 1 ? ` · ${grp.length} copies` : ''));
  el('b', 'hgin', box, D.name);
  const fx = [D.note, hgEffect(D)].filter(Boolean).join(' '); if (fx) el('p', 'hgsmall', box, fx);
  if (!D.stack) {
    const pad = el('div', 'hgpad', box);
    const tool = (label, title, fn) => { const b = el('button', 'chip', pad, label); b.title = title; b.onclick = fn; };
    tool('◀ Back', 'Slide it towards the tail (A)', () => hgNudge(p, 'z', -0.25));
    tool('Forward ▶', 'Slide it towards the nose (D)', () => hgNudge(p, 'z', 0.25));
    tool('▲ Up', 'Slide it across the surface', () => hgNudge(p, 'x', 0.2));
    tool('▼ Down', 'Slide it across the surface the other way', () => hgNudge(p, 'x', -0.2));
    tool('⟲ Sweep', 'Turn it on the surface (Q)', () => hgNudge(p, 'rx', 7.5));
    tool('⟳ Sweep', 'Turn it the other way (E)', () => hgNudge(p, 'rx', -7.5));
    tool('↥ Tilt', 'Tilt it up (W)', () => hgNudge(p, 'rz', 7.5));
    tool('↧ Tilt', 'Tilt it down (S)', () => hgNudge(p, 'rz', -7.5));
  }
  if (D.size) {
    const l = el('label', 'hgslider', box); el('span', '', l, 'Size');
    const r = el('input', '', l); r.type = 'range'; r.min = D.size[0]; r.max = D.size[1]; r.step = 0.05; r.value = p.s || 1;
    const show = el('em', '', l, Math.round((p.s || 1) * 100) + '%');
    r.onpointerdown = r.onkeydown = () => { if (!r.marked) { hgMark(); r.marked = 1; r.was = p.s || 1; } };
    r.oninput = () => { jetResize(j, p, +r.value); show.textContent = Math.round(p.s * 100) + '%'; hgModel(); };
    r.onchange = () => { r.marked = 0; const off = !hgStillOn(p); if (off) jetResize(j, p, r.was); renderHangar(); if (off) hgSay('At that size it comes off the jet.'); };
  }
  if (D.bay) {
    el('div', 'hgsub', box, 'Carries');
    const chips = el('div', 'chips', box);
    for (const a of JET_BAYLOAD) { const c = el('button', 'chip' + (p.load === a ? ' on' : ''), chips, JET_KITBY[a].name + 's'); c.onclick = () => { hgMark(); p.load = a; renderHangar(); }; }
  }
  const row = el('div', 'hgirow', box);
  if (p.p) {
    const b = el('button', 'chip bad', row, kids ? `Remove (and the ${kids} part${kids === 1 ? '' : 's'} on it)` : 'Remove');
    b.onclick = () => hgDelete(p);
  } else el('p', 'hgsmall', row, 'The cockpit is the heart of the jet: everything hangs from it. Swap it at the bottom of the tray.');
}
function hgDelete(p) { if (!p || !p.p) return; hgMark(); jetRemove(HG.draft, p); HG.sel = null; renderHangar(); }
// is a part still touching what it's stuck to?
function hgStillOn(p) { const j = HG.draft; return jetGroup(j, p).every(q => { const par = jetPart(j, q.p); return !par || jetBoxesHit(jetBox(q, 1.08), jetBox(par, 1.08)); }); }
// slide (x / z, in metres) or turn (rx / rz, in degrees) a part in its own frame; refused if it would come off or go inside something
function hgNudge(p, how, v) {
  const j = HG.draft, before = JSON.stringify(j.parts), M = JM(p.m), T = new THREE.Matrix4();
  if (how === 'x') T.makeTranslation(v, 0, 0); else if (how === 'z') T.makeTranslation(0, 0, v);
  else if (how === 'rx') T.makeRotationX(v * Math.PI / 180); else T.makeRotationZ(v * Math.PI / 180);
  jetMove(j, p, M.multiply(T));
  const mine = new Set(); for (const q of jetGroup(j, p)) for (const c of jetTree(j, q)) mine.add(c);
  let why = hgStillOn(p) ? null : 'That would take it off the jet.';
  if (!why) for (const q of mine) for (const o of j.parts) if (!mine.has(o) && o.k !== q.p && jetClash(q, o)) { why = `It would go inside the ${JET_KITBY[o.t].name.toLowerCase()}.`; break; }
  if (why) { j.parts = JSON.parse(before); hgSay(why); return; }
  HG.undo.push(JSON.stringify(Object.assign({}, j, { parts: JSON.parse(before) }))); HG.redo = [];
  renderHangar();
}
// how the jet flies, and what's stopping it
function hgStats(box) {
  const j = HG.draft, s = jetStats(j), el = hgEl, have = true;
  const t = el('div', 'hgtier ' + (s.ok && have ? 'ok' : 'lock'), box);
  el('b', '', t, 'Tier ' + s.tier);
  el('span', '', t, `${s.pts} design points · ${j.parts.length} of ${JET_PARTS_MAX} parts` + (s.ok ? have ? ' · ready to fly' : ` · unlock Air tier ${s.tier} to fly it` : ''));
  const firepower = (s.gun.dmg / s.gun.rate) / 3.4 + (s.alt ? s.alt.dmg * (s.alt.count || 1) / s.alt.cd * 0.55 : 0);
  const bar = (label, v, max, txt) => { const r = el('div', 'hgbar', box); el('span', '', r, label); const b = el('div', 'bar', r); const i = el('i', '', b); i.style.width = Math.max(0, Math.min(100, v / max * 100)) + '%'; el('em', '', r, txt); };
  bar('Speed', s.speed - 80, 140, String(s.speed));
  bar('Agility', s.turn - 0.6, 1.5, s.turn.toFixed(2));
  bar('Armour', s.hp, 500, s.hp + ' HP');
  bar('Firepower', firepower, 300, s.gun.dmg + (s.guns > 1 ? ' ×' + s.guns : '') + (s.alt ? ' + ' + s.alt.label.toLowerCase() : ''));
  const r = el('div', 'hgbar', box); el('span', '', r, 'Balance');
  const g = el('div', 'hgbal', r), lo = -1.5, hi = 5, pc = v => Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100));
  const band = el('i', '', g); band.style.left = pc(0.2) + '%'; band.style.width = pc(2.6) - pc(0.2) + '%';
  if (s.liftA) { const m = el('b', '', g); m.style.left = pc(s.margin) + '%'; }
  el('em', s.margin < 0.2 || s.margin > 2.6 ? 'warn' : '', r, !s.liftA ? 'no wings' : s.margin < 0.2 ? 'tail-heavy' : s.margin > 2.6 ? 'nose-heavy' : 'balanced');
  const ck = el('div', 'hgchecks', box);
  for (const c of s.checks) { const d = el('div', c.ok ? 'ok' : 'no', ck); el('i', '', d, c.ok ? '✔' : '✖'); el('span', '', d, c.ok ? c.text : c.text + ': ' + c.fix); }
  for (const w of s.warns) el('div', 'hgsmall warn', box, w);
  if (s.alt) el('div', 'hgsmall', box, `Space fires ${s.alt.label.toLowerCase()} from ${Math.min(6, s.stations)} station${s.stations === 1 ? '' : 's'}: ` + (s.alt.kind === 'bomb' ? `${s.alt.count} at a time, every ${s.alt.cd}s.` : `one every ${s.alt.cd}s.`));
  if (s.lowObs) el('div', 'hgsmall', box, 'Stealth: enemies only see it up close.');
}
// ---- the 3D workshop: its own small renderer, running only while the Hangar is on screen
function hgCanvas() {
  let V = HG.view;
  if (!V) {
    const W = 800, H = 450, cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.className = 'hgcanvas'; cv.tabIndex = 0;
    const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.setSize(W, H, false);
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight(0xffffff, 0x4a4a3c, 0.8));
    const sun = new THREE.DirectionalLight(0xfff2d8, 0.85); sun.position.set(-0.6, 1, 0.5); sc.add(sun);
    const back = new THREE.DirectionalLight(0x9ab4ff, 0.3); back.position.set(0.6, 0.3, -1); sc.add(back);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(20, 48), new THREE.MeshLambertMaterial({ color: 0x3a3e38 })); floor.rotation.x = -Math.PI / 2; sc.add(floor);
    sc.add(new THREE.GridHelper(40, 20, 0x6b6a50, 0x4c4d42));
    const cam = new THREE.PerspectiveCamera(34, W / H, 0.5, 400);
    const jet = new THREE.Group(), extra = new THREE.Group(); sc.add(jet); jet.add(extra);
    V = HG.view = { cv, r, sc, cam, jet, extra, ghost: null, model: null, ud: null, yaw: 2.3, pitch: 0.42, dist: 30, raf: 0, last: 0, down: null, orbit: false,
      fake: { speed: 0, roll: 0, pitch: 0, takeoff: true, id: 0 }, fv: {}, ray: new THREE.Raycaster(), ndc: new THREE.Vector2() };
    cv.onpointerdown = e => {
      if (e.button) return;
      V.down = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, hit: HG.flight ? null : hgHit(e.clientX, e.clientY) };
      cv.setPointerCapture(e.pointerId); cv.focus();
    };
    cv.onpointermove = e => {
      const d = V.down;
      if (HG.grab) { hgAim(e.clientX, e.clientY); return; }
      if (!d) { const h = HG.flight ? null : hgHit(e.clientX, e.clientY); cv.style.cursor = h ? (h.p.p ? 'move' : 'pointer') : 'grab'; cv.title = h ? JET_KITBY[h.p.t].name : ''; return; }
      if (!V.orbit && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6) {
        if (d.hit && d.hit.p.p) { hgGrab(d.hit.p); hgAim(e.clientX, e.clientY); return; }
        V.orbit = true;
      }
      if (V.orbit) { V.yaw -= (e.clientX - d.x) * 0.01; V.pitch = Math.max(-0.3, Math.min(1.35, V.pitch + (e.clientY - d.y) * 0.006)); d.x = e.clientX; d.y = e.clientY; }
    };
    cv.onpointerup = cv.onpointercancel = e => {
      const d = V.down; V.down = null; const orbit = V.orbit; V.orbit = false;
      if (HG.grab) { hgDrop(e.type === 'pointerup' ? e : null); return; }
      if (!d || orbit || e.type !== 'pointerup') return;
      const k = d.hit ? d.hit.p.k : null; if (k !== HG.sel) { HG.sel = k; renderHangar(); }
    };
    cv.onwheel = e => { e.preventDefault(); V.dist = Math.max(12, Math.min(60, V.dist + e.deltaY * 0.025)); };
    document.addEventListener('keydown', e => {
      if (!V.cv.isConnected || !V.cv.getClientRects().length || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
      const k = e.key.toLowerCase(), p = HG.sel && jetPart(HG.draft, HG.sel);
      let done = true;
      if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) hgUndo(k === 'z' && !e.shiftKey);
      else if (e.ctrlKey || e.metaKey || e.altKey) done = false;
      else if (k === 'x') { HG.sym = HG.sym === 1 ? 2 : HG.sym === 2 ? 4 : 1; renderHangar(); hgSay('Symmetry ' + HG.sym + '×'); }
      else if ((k === 'delete' || k === 'backspace') && p) hgDelete(p);
      else if (p && !JET_KITBY[p.t].stack && 'qeswad'.includes(k) && k.length === 1) hgNudge(p, { q: 'rx', e: 'rx', w: 'rz', s: 'rz', a: 'z', d: 'z' }[k], { q: 7.5, e: -7.5, w: 7.5, s: -7.5, a: -0.25, d: 0.25 }[k]);
      else if (k === 'escape' && HG.sel) { HG.sel = null; renderHangar(); }
      else done = false;
      if (done) { e.preventDefault(); e.stopPropagation(); }
    }, true);
  }
  if (!V.raf) V.raf = requestAnimationFrame(hgFrame);
  return V.cv;
}
// the part under the pointer: the part, and the point and surface direction there (in the design's own space)
function hgHit(cx, cy) {
  const V = HG.view; if (!V || !V.model) return null;
  const rc = V.cv.getBoundingClientRect(); V.ndc.set((cx - rc.left) / rc.width * 2 - 1, -((cy - rc.top) / rc.height) * 2 + 1);
  V.ray.setFromCamera(V.ndc, V.cam); V.jet.updateMatrixWorld(true);
  for (const h of V.ray.intersectObjects(V.model.children, true)) {
    if (h.object.userData.fx || h.object.userData.decal || !h.face) continue;
    let o = h.object; while (o && o.userData.k === undefined) o = o.parent;
    const p = o && jetPart(HG.draft, o.userData.k); if (!p) continue;
    const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
    return { p, pos: V.model.worldToLocal(h.point.clone()), n };
  }
  return null;
}
// the free fuselage end nearest the pointer (within px pixels)
function hgNodeAt(cx, cy, px) {
  const V = HG.view, rc = V.cv.getBoundingClientRect(); let best = null, bd = px;
  for (const n of jetNodes(HG.draft)) {
    const P = V.model.localToWorld(n.pos.clone()).project(V.cam);
    const d = Math.hypot((P.x + 1) / 2 * rc.width + rc.left - cx, (1 - P.y) / 2 * rc.height + rc.top - cy);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}
// pick up a fitted part (with its copies and everything stuck to them) to move it
function hgGrab(p) {
  const j = HG.draft, before = JSON.stringify(j), inv = JM(p.m).invert(), tree = jetTree(j, p).slice(1);
  const sub = tree.map(q => ({ t: q.t, s: q.s, n: q.n, load: q.load, rel: inv.clone().multiply(JM(q.m)), pi: q.p === p.k ? -1 : tree.findIndex(o => o.k === q.p) }));
  jetRemove(j, p); HG.sel = null;
  HG.grab = { t: p.t, s: p.s || 1, load: p.load, sub, before, tag: hgEl('div', 'hgghost', document.body, JET_KITBY[p.t].name) };
  hgModel();
}
// let go of a picked-up part: on the jet it goes there; on the tray it's scrapped; anywhere else it goes back
function hgDrop(e) {
  const g = HG.grab; HG.grab = null; g.tag.remove(); hgGhost(null);
  const tray = document.querySelector('.hgtray'), r = tray && tray.getBoundingClientRect();
  if (e && r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
    HG.undo.push(g.before); HG.redo = []; renderHangar(); hgSay(`${JET_KITBY[g.t].name} scrapped.`); return;
  }
  if (e && g.cand && !g.cand.why) { HG.undo.push(g.before); HG.redo = []; HG.draft.parts.push(...g.cand.parts); HG.sel = g.cand.parts[0].k; renderHangar(); return; }
  HG.draft = JSON.parse(g.before); renderHangar(); if (e && g.cand && g.cand.why) hgSay(g.cand.why);
}
const HG_GHOST = [new THREE.MeshBasicMaterial({ color: 0x6dff7a, transparent: true, opacity: 0.45, depthWrite: false }), new THREE.MeshBasicMaterial({ color: 0xff5a4a, transparent: true, opacity: 0.45, depthWrite: false })];
// a see-through copy of the part(s) about to be placed: green where they fit, red where they don't
function hgGhost(cand) {
  const V = HG.view; if (!V) return;
  const key = cand ? JSON.stringify(cand.parts.map(p => p.m)) + cand.why : '';
  if (V.ghostKey === key) return; V.ghostKey = key;
  if (V.ghost) { V.model.remove(V.ghost); V.ghost.traverse(o => { if (o.isMesh && o.geometry !== NAV_GEO && o.geometry !== FLAME_GEO) o.geometry.dispose(); }); V.ghost = null; }
  if (!cand) return;
  const m = HG_GHOST[cand.why ? 1 : 0], g = new THREE.Group(), look = { body: m, burners: [], code: '', accent: null, ink: '#000' };
  for (const p of cand.parts) { const pg = jetPartMesh(p, look); pg.traverse(o => { if (o.isMesh) { o.material = m; if (o.userData.fx) o.visible = false; } }); pg.matrixAutoUpdate = false; pg.matrix.copy(jetPM(p)); g.add(pg); }
  V.ghost = g; V.model.add(g);
}
// rebuild the jet on the stand: a group per part (so the pointer can find them), the centre markers, the free ends
const HG_MK = { com: new THREE.MeshBasicMaterial({ color: 0xffd84a, depthTest: false, transparent: true }), col: new THREE.MeshBasicMaterial({ color: 0x4ab0ff, depthTest: false, transparent: true }),
  cot: new THREE.MeshBasicMaterial({ color: 0xff8a2e, depthTest: false, transparent: true }), node: new THREE.MeshBasicMaterial({ color: 0x6dff7a, depthTest: false, transparent: true, opacity: 0.8 }),
  sel: new THREE.LineBasicMaterial({ color: 0xf2c14e, depthTest: false, transparent: true }) };
const HG_BALL = new THREE.SphereGeometry(0.42, 14, 10), HG_CONE = new THREE.ConeGeometry(0.42, 1.2, 12), HG_RING = new THREE.TorusGeometry(0.95, 0.07, 6, 28);
function hgModel() {
  const V = HG.view; if (!V || !HG.draft) return;
  if (V.model) { V.jet.remove(V.model); V.model.traverse(o => { if (o.isMesh && o.geometry !== NAV_GEO && o.geometry !== FLAME_GEO && o.geometry !== HG_BALL && o.geometry !== HG_CONE && o.geometry !== HG_RING) o.geometry.dispose(); }); }
  V.ghost = null; V.ghostKey = '';
  const j = HG.draft, s = jetStats(j), look = jetLook(j, ALLY), burners = []; look.burners = burners;
  const model = new THREE.Group();
  for (const p of j.parts) {
    look.fin = s.finBig && s.finBig.p.k === p.k;
    const pg = jetPartMesh(p, look); pg.matrixAutoUpdate = false; pg.matrix.copy(jetPM(p)); pg.userData.k = p.k; model.add(pg);
    if (HG.sel && jetGroup(j, jetPart(j, HG.sel) || p).includes(p) && jetPart(j, HG.sel)) {
      pg.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(pg), h = new THREE.Box3Helper(b, 0xf2c14e); h.material = HG_MK.sel; h.userData.fx = 1; model.add(h);
    }
  }
  for (const f of burners) f.userData.len = f.scale.z;
  if (HG.marks && !HG.flight) {
    const mk = (geo, m, v, ry) => { const o = new THREE.Mesh(geo, m); o.position.copy(v); o.renderOrder = 20; o.userData.fx = 1; if (ry) o.rotation.x = ry; model.add(o); return o; };
    mk(HG_BALL, HG_MK.com, s.com); if (s.liftA) mk(HG_BALL, HG_MK.col, s.col).scale.setScalar(0.8); if (s.T) mk(HG_CONE, HG_MK.cot, s.cot, -Math.PI / 2);
  }
  if (!HG.flight) for (const n of jetNodes(j)) { const o = new THREE.Mesh(HG_RING, HG_MK.node); o.position.copy(n.pos); o.lookAt(n.pos.clone().add(n.dir)); o.renderOrder = 19; o.userData.fx = 1; o.userData.node = 1; model.add(o); }
  V.model = model; V.jet.add(model);
  V.ud = { jet: true, burners, ailerons: [], stabs: [], canards: [], strobes: [] };
  V.def = { speed: s.speed, gear: Math.max(1.6, 0.7 - s.lo.y) }; V.cz = (s.lo.z + s.hi.z) / 2; V.len = s.hi.z - s.lo.z; V.fv = {};
}
function hgFrame(now) {
  const V = HG.view; V.raf = 0;
  if (!V.cv.isConnected || !V.cv.getClientRects().length) return;          // the Hangar closed: stop drawing until it opens again
  V.raf = requestAnimationFrame(hgFrame);
  const dt = Math.min(0.05, V.last ? (now - V.last) / 1000 : 0); V.last = now;
  if (!V.down && !HG.drag && !HG.grab && !HG.sel && HG.flight) V.yaw += dt * 0.15;
  const m = V.jet; if (!V.model) return;
  const f = V.fake, tsec = now / 1000;
  f.takeoff = !HG.flight; f.speed = V.def.speed * (HG.flight ? 1 : 0.35);
  f.roll = HG.flight ? Math.sin(tsec * 0.7) * 0.6 : 0; f.pitch = HG.flight ? Math.sin(tsec * 0.9) * 0.15 : 0;
  m.position.set(0, HG.flight ? 7 + Math.sin(tsec * 0.8) * 0.4 : V.def.gear, 0); V.model.position.z = -V.cz;
  m.rotation.set(-f.pitch * 0.4, 0, f.roll * 0.5, 'YXZ');
  animJet(f, V.fv, V.ud, V.def, dt, tsec);
  for (const o of V.model.children) if (o.userData.node) o.scale.setScalar(HG.drag && JET_KITBY[HG.drag.t].stack || HG.grab && JET_KITBY[HG.grab.t].stack ? 1.25 + 0.2 * Math.sin(tsec * 6) : 0.85);
  const cy = Math.cos(V.pitch), dist = V.dist * Math.max(1, V.len / 19);
  V.cam.position.set(Math.sin(V.yaw) * cy * dist, Math.sin(V.pitch) * dist + 2, Math.cos(V.yaw) * cy * dist);
  V.cam.lookAt(0, HG.flight ? 6 : 1.5, 0);
  V.r.render(V.sc, V.cam);
}
