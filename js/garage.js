'use strict';
// ====================================================================
//  The Hangar's other workshops: build your own tanks and boats from a few big choices, and strap planes onto
//  each other (a carrier plane with riders on top, under the belly or on the wings, cast off in flight with C).
//  Designs are stored in localStorage and become vehicles (DEFS) of their own, single player only, like the jets
//  in customjets.js. Tanks are 'ct…', boats 'cb…', piggyback planes 'pg…'; each has an Axis mirror ending in 'x'.
// ====================================================================
const GARAGE_KEY = 'frontline1944.garage.v1', GARAGE_MAX = 12;
const GARAGE_PRE = /^(ct|cb|pg)/;
const TANK_HULLS = {
  light: { label: 'Light', hp: 220, speed: 30, turn: 1.7, big: 0.82, tier: 1, armor: 0, crew: 3, desc: 'Quick and small, thin armour' },
  medium: { label: 'Medium', hp: 440, speed: 22, turn: 1.2, big: 1, tier: 2, armor: 1, crew: 5, desc: 'The all-rounder' },
  heavy: { label: 'Heavy', hp: 820, speed: 17, turn: 0.95, big: 1.25, tier: 3, armor: 1, crew: 5, desc: 'Thick armour, slow' },
  super: { label: 'Super-heavy', hp: 1300, speed: 12, turn: 0.7, big: 1.55, tier: 4, armor: 1, crew: 6, desc: 'A rolling fortress' }
};
const TANK_GUNS = {
  mg: { label: 'Machine guns', tier: 0, barrel: 2.2, barrelR: 0.08, gun: { kind: 'bullet', dmg: 9, rate: 0.08, range: 400, vel: 640, spread: 0.02 }, desc: 'Shreds troops and trucks' },
  short: { label: '75mm gun', tier: 0, gun: { kind: 'shell', dmg: 85, splash: 10, rate: 2.0, range: 430, vel: 330 }, desc: 'A good all-purpose cannon' },
  long: { label: '88mm long gun', tier: 1, barrel: 5.8, barrelR: 0.19, gun: { kind: 'shell', dmg: 135, splash: 12, rate: 2.4, range: 520, vel: 380 }, desc: 'Hits hard from far away' },
  howitzer: { label: 'Howitzer', tier: 1, spg: 1, barrel: 3.2, barrelR: 0.3, gun: { kind: 'shell', dmg: 170, splash: 22, rate: 4.0, range: 760, vel: 320 }, desc: 'Huge range and blast, slow to reload' }
};
const TANK_EXTRAS = {
  none: { label: 'Nothing', tier: 0 },
  rockets: { label: 'Rocket rack', tier: 1, alt: { kind: 'shell', dmg: 90, splash: 14, cd: 7, vel: 240, range: 560, salvo: 6, label: 'Rocket rack' } },
  flame: { label: 'Flamethrower', tier: 0, alt: { kind: 'shell', dmg: 70, splash: 16, cd: 2.5, vel: 150, range: 170, label: 'Flamethrower' } },
  bazooka: { label: 'Anti-tank launcher', tier: 0, alt: { kind: 'shell', dmg: 150, splash: 10, cd: 6, vel: 260, range: 380, label: 'AT launcher' } },
  aa: { label: 'AA guns', tier: 1, aa: { dmg: 5, rate: 0.15, range: 330 } }
};
const ENGINES = { standard: { label: 'Standard', speed: 1, hp: 1, tier: 0 }, tuned: { label: 'Tuned (faster, less armour)', speed: 1.25, hp: 0.88, tier: 0 }, armoured: { label: 'Up-armoured (tougher, slower)', speed: 0.85, hp: 1.3, tier: 1 } };
const BOAT_HULLS = {
  pt: { label: 'Patrol boat', model: 'ship', tier: 1, hp: 260, speed: 44, turn: 1.0, len: 24, beam: 6, crew: 14, radius: 5, camDist: 46, camH: 14, centerY: 2, turrets: [1, 0], funnels: 1 },
  destroyer: { label: 'Destroyer', model: 'ship', tier: 1, hp: 720, speed: 25, turn: 0.55, len: 50, beam: 7, crew: 120, radius: 8, camDist: 70, camH: 22, centerY: 3, turrets: [1, 1], funnels: 2, armor: 1 },
  cruiser: { label: 'Cruiser', model: 'ship', tier: 3, hp: 1800, speed: 22, turn: 0.42, len: 78, beam: 10, crew: 600, radius: 11, camDist: 100, camH: 30, centerY: 4, turrets: [2, 1], funnels: 2, armor: 1 },
  battleship: { label: 'Battleship', model: 'ship', tier: 5, hp: 4800, speed: 19, turn: 0.3, len: 112, beam: 14, crew: 1900, radius: 15, camDist: 140, camH: 42, centerY: 5, turrets: [2, 1], funnels: 2, armor: 1 },
  sub: { label: 'Submarine', model: 'sub', tier: 2, hp: 520, speed: 21, turn: 0.5, len: 52, beam: 6, crew: 60, radius: 5, camDist: 64, camH: 18, centerY: 1, sub: 1, diveDepth: 7.5, armor: 1 }
};
const BOAT_GUNS = {
  light: { label: 'Machine guns', tier: 0, gun: { kind: 'bullet', dmg: 9, rate: 0.07, range: 440, vel: 640, spread: 0.02 } },
  medium: { label: '5-inch guns', tier: 0, gun: { kind: 'shell', dmg: 60, splash: 10, rate: 1.1, range: 600, vel: 400 } },
  heavy: { label: '8-inch guns', tier: 1, gun: { kind: 'shell', dmg: 120, splash: 15, rate: 1.4, range: 760, vel: 430 } },
  huge: { label: '16-inch guns', tier: 2, gun: { kind: 'shell', dmg: 270, splash: 24, rate: 2.4, range: 950, vel: 460 } }
};
const BOAT_TURRETS = { few: { label: 'Few', k: 0.75, t: h => [1, Math.max(0, h.turrets[1] - 1)] }, standard: { label: 'Standard', k: 1, t: h => h.turrets }, many: { label: 'Many', k: 1.35, tier: 1, t: h => [h.turrets[0] + 1, h.turrets[1] + 1] } };
const BOAT_ALTS = {
  none: { label: 'Nothing', tier: 0 },
  torpedo: { label: 'Torpedoes', tier: 0, alt: { kind: 'torpedo', dmg: 400, splash: 12, cd: 7, label: 'Torpedo' } },
  depth: { label: 'Depth charges', tier: 0, alt: { kind: 'depth', dmg: 260, splash: 30, count: 4, cd: 8, label: 'Depth charges' } },
  rockets: { label: 'Rocket launcher', tier: 1, alt: { kind: 'shell', dmg: 80, splash: 13, cd: 8, vel: 260, range: 700, salvo: 8, label: 'Rocket barrage' } },
  mortar: { label: 'Mortar', tier: 0, alt: { kind: 'shell', dmg: 110, splash: 16, cd: 4, vel: 230, range: 620, label: 'Mortar' } }
};
const STRAP_AT = ['top', 'belly', 'left', 'right'];
const STRAP_NAME = { top: 'On top', belly: 'Under the belly', left: 'Left wing', right: 'Right wing' };

function garageId(kind, list) {
  const pre = kind === 'tank' ? 'ct' : kind === 'boat' ? 'cb' : 'pg';
  let n = 1; while (list.some(o => o.id === pre + n)) n++;
  return pre + n;
}
// a starting design of each kind
function garageStarter(kind, list) {
  const id = garageId(kind, list), n = list.filter(o => o.kind === kind).length + 1;
  if (kind === 'tank') return { kind, id, name: 'Tank ' + n, hull: 'medium', gun: 'short', extra: 'none', engine: 'standard' };
  if (kind === 'boat') return { kind, id, name: 'Boat ' + n, hull: 'destroyer', gun: 'medium', turrets: 'standard', alt: 'torpedo', aa: true, asw: true };
  return { kind: 'piggy', id, name: 'Piggyback ' + n, base: DEFS.b17 ? 'b17' : SHOP.Air[0], riders: [{ id: 'spitfire', at: 'top' }] };
}
function cleanDesign(o) {
  if (!o || typeof o !== 'object' || !GARAGE_PRE.test(String(o.id))) return null;
  const name = String(o.name || 'Custom').slice(0, 24);
  if (o.kind === 'tank') return { kind: 'tank', id: o.id, name, hull: TANK_HULLS[o.hull] ? o.hull : 'medium', gun: TANK_GUNS[o.gun] ? o.gun : 'short', extra: TANK_EXTRAS[o.extra] ? o.extra : 'none', engine: ENGINES[o.engine] ? o.engine : 'standard' };
  if (o.kind === 'boat') return { kind: 'boat', id: o.id, name, hull: BOAT_HULLS[o.hull] ? o.hull : 'destroyer', gun: BOAT_GUNS[o.gun] ? o.gun : 'medium', turrets: BOAT_TURRETS[o.turrets] ? o.turrets : 'standard', alt: BOAT_ALTS[o.alt] ? o.alt : 'none', aa: !!o.aa, asw: !!o.asw };
  if (o.kind === 'piggy') {
    const riders = (Array.isArray(o.riders) ? o.riders : []).filter(r => r && STRAP_AT.includes(r.at) && typeof r.id === 'string').slice(0, 4);
    return { kind: 'piggy', id: o.id, name, base: String(o.base || ''), riders: riders.filter((r, i) => riders.findIndex(q => q.at === r.at) === i).map(r => ({ id: r.id, at: r.at })) };
  }
  return null;
}
// the planes you can use in a piggyback stack (the strapped-together ones themselves can't be stacked again)
function strapPlanes() { return SHOP.Air.filter(id => DEFS[id] && !DEFS[id].combo && !NONCOMBAT_IDS(id)); }
function NONCOMBAT_IDS(id) { const r = DEFS[id].role; return r === 'cargo' || r === 'airlift' || r === 'pilot'; }
function axisOf(id) { const d = DEFS[id]; if (!d) return id; const m = Object.values(DEFS).find(o => o.team === AXIS && o.base === id); return m ? m.id : id; }
// a design as a vehicle
function garageDef(o) {
  if (o.kind === 'tank') {
    const h = TANK_HULLS[o.hull], g = TANK_GUNS[o.gun], x = TANK_EXTRAS[o.extra], e = ENGINES[o.engine], b = h.big;
    const tier = Math.min(MAX_TIER, h.tier + g.tier + x.tier + e.tier), hp = Math.round(h.hp * e.hp * (o.extra === 'aa' ? 0.95 : 1));
    return { tier, name: o.name, team: ALLY, domain: 'land', role: x.aa && o.gun === 'mg' ? 'aa' : 'tank', model: 'tank', big: b, spg: g.spg || 0, custom: 1, design: 'tank', barrel: g.barrel, barrelR: g.barrelR, rack: o.extra === 'rockets' ? 1 : 0, aaMount: o.extra === 'aa' ? 1 : 0,
      cost: 300 + tier * 300, aiCost: 200 + tier * 150, hp, speed: +(h.speed * e.speed).toFixed(1), turn: h.turn, radius: +(6 * b).toFixed(1), crew: h.crew,
      camDist: Math.round(24 * b), camH: +(8 * b).toFixed(1), centerY: +(1.5 * b).toFixed(2), armor: h.armor,
      desc: `Your ${h.label.toLowerCase()} tank: ${g.label}${x.alt || x.aa ? ', ' + x.label.toLowerCase() : ''}.`,
      gun: Object.assign({}, g.gun), alt: x.alt ? Object.assign({}, x.alt) : undefined, aa: x.aa ? Object.assign({}, x.aa) : undefined };
  }
  if (o.kind === 'boat') {
    const h = BOAT_HULLS[o.hull], g = BOAT_GUNS[o.gun], t = BOAT_TURRETS[o.turrets], a = BOAT_ALTS[o.alt];
    const tier = Math.min(MAX_TIER, h.tier + g.tier + (t.tier || 0) + a.tier), gun = Object.assign({}, g.gun);
    if (gun.kind === 'shell') { gun.dmg = Math.round(gun.dmg * t.k); gun.rate = +(gun.rate / Math.sqrt(t.k)).toFixed(2); }
    const d = { tier, name: o.name, team: ALLY, domain: 'sea', role: h.sub ? 'sub' : 'warship', model: h.model, custom: 1, design: 'boat',
      cost: 400 + tier * 500, aiCost: 300 + tier * 300, hp: Math.round(h.hp * (o.turrets === 'many' ? 1.1 : 1)), speed: h.speed, turn: h.turn, radius: h.radius,
      len: h.len, beam: h.beam, crew: h.crew, camDist: h.camDist, camH: h.camH, centerY: h.centerY, armor: h.armor || 0,
      desc: `Your ${h.label.toLowerCase()}: ${g.label.toLowerCase()}${a.alt ? ', ' + a.label.toLowerCase() : ''}${o.aa ? ', AA guns' : ''}.`,
      gun, alt: a.alt ? Object.assign({}, a.alt) : undefined };
    if (h.sub) { d.sub = 1; d.diveDepth = h.diveDepth; if (!d.alt) d.alt = Object.assign({}, BOAT_ALTS.torpedo.alt); }
    else { d.turrets = t.t(h).slice(); d.funnels = h.funnels; }
    if (o.aa && !h.sub) d.aa = { dmg: 4 + Math.round(h.len / 25), rate: 0.15, range: 300 + h.len };
    if (o.asw) d.asw = 1;
    return d;
  }
  // piggyback: the carrier plane, with the others along for the ride
  const B = DEFS[o.base]; if (!B || B.domain !== 'air') return null;
  const rs = o.riders.map(r => DEFS[r.id]).filter(Boolean);
  const all = [B].concat(rs), hp = Math.round(B.hp + rs.reduce((t, d) => t + d.hp * 0.5, 0));
  return { tier: Math.max(...all.map(d => d.tier || 1)), name: o.name, team: ALLY, domain: 'air', role: B.role === 'cargo' || B.role === 'airlift' ? 'bomber' : B.role,
    model: 'combo', custom: 1, design: 'piggy', heli: B.heli, combo: { base: o.base, riders: o.riders.filter(r => DEFS[r.id]).map(r => ({ id: r.id, at: r.at })) },
    cost: all.reduce((t, d) => t + (d.cost || 0), 0), aiCost: all.reduce((t, d) => t + (d.aiCost || 0), 0),
    hp, speed: Math.round(Math.min(...all.map(d => d.speed)) * 0.92), turn: +(B.turn * 0.8).toFixed(2), radius: Math.round(B.radius * 1.3), crew: all.reduce((t, d) => t + (d.crew || 1), 0),
    camDist: Math.round(B.camDist * 1.35), camH: Math.round(B.camH * 1.3), gear: B.gear, twin: B.twin, engines: B.engines,
    desc: `${B.name} carrying ${rs.map(d => d.name).join(', ') || 'nothing yet'}. Press C in flight to cast off and fly the first rider.`,
    gun: B.gun ? Object.assign({}, B.gun) : undefined, alt: B.alt ? Object.assign({}, B.alt) : undefined, aa: B.aa ? Object.assign({}, B.aa) : undefined };
}
const Garage = {
  list: [],
  load() {
    let a = []; try { a = JSON.parse(localStorage.getItem(GARAGE_KEY)) || []; } catch (e) { a = []; }
    this.list = (Array.isArray(a) ? a : []).map(cleanDesign).filter(Boolean).slice(0, GARAGE_MAX * 3);
    this.register();
  },
  save() { try { localStorage.setItem(GARAGE_KEY, JSON.stringify(this.list)); } catch (e) { } this.register(); },
  // every design as a vehicle (and its Axis mirror), at the end of its shop tab
  register() {
    for (const k of Object.keys(DEFS)) if (GARAGE_PRE.test(k)) delete DEFS[k];
    for (const t of ['Air', 'Land', 'Sea']) SHOP[t] = SHOP[t].filter(id => !GARAGE_PRE.test(id));
    if (TH.only) return;                    // this battle has its own short list of vehicles
    for (const o of this.list) {
      const d = garageDef(o); if (!d) continue;
      def(o.id, d);
      const ax = { custom: 1 };
      if (d.combo) ax.combo = { base: axisOf(d.combo.base), riders: d.combo.riders.map(r => ({ id: axisOf(r.id), at: r.at })) };
      mirror(o.id + 'x', o.id, o.name, ax);
      SHOP[d.domain === 'air' ? 'Air' : d.domain === 'land' ? 'Land' : 'Sea'].push(o.id);
    }
    if (typeof SIDE_IDS !== 'undefined') for (const k in SIDE_IDS) if (GARAGE_PRE.test(k)) delete SIDE_IDS[k];
  },
  put(o) {
    const c = cleanDesign(JSON.parse(JSON.stringify(o))); if (!c || !garageDef(c)) return null;
    const i = this.list.findIndex(q => q.id === c.id);
    if (i >= 0) this.list[i] = c; else if (this.list.filter(q => q.kind === c.kind).length < GARAGE_MAX) this.list.push(c); else return null;
    this.save(); return c;
  },
  remove(id) { this.list = this.list.filter(o => o.id !== id); this.save(); }
};
Garage.load();

// ---- the workshop screen (only in the page: the game server never loads the UI)
const GR = { kind: 'tank', draft: null, view: null };
function grPick(kind, id) {
  GR.kind = kind;
  const o = Garage.list.find(q => q.id === id && q.kind === kind) || Garage.list.find(q => q.kind === kind);
  GR.draft = o ? JSON.parse(JSON.stringify(o)) : garageStarter(kind, Garage.list);
}
function renderGarage(kind) {
  const box = $('garage'); box.innerHTML = '';
  if (!GR.draft || GR.draft.kind !== kind) grPick(kind);
  const o = GR.draft, el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (parent) parent.append(e); return e; };
  const saved = Garage.list.some(q => q.id === o.id), mine = Garage.list.filter(q => q.kind === kind);
  const wrap = el('div', 'hg', box), side = el('div', 'hgside', wrap);
  const noun = kind === 'tank' ? 'tanks' : kind === 'boat' ? 'boats' : 'piggyback planes';
  el('div', 'k', side, `Your ${noun} · ${mine.length} of ${GARAGE_MAX}`);
  for (const q of mine) {
    const b = el('button', 'hgjet' + (q.id === o.id ? ' on' : ''), side), d = garageDef(q);
    el('b', '', b, q.name); el('small', '', b, d ? `Tier ${d.tier} · ${d.hp} HP` : 'Broken design');
    b.onclick = () => { grPick(kind, q.id); renderGarage(kind); };
  }
  const nb = el('button', 'hgjet new', side, '+ New'); nb.disabled = mine.length >= GARAGE_MAX;
  nb.onclick = () => { GR.draft = garageStarter(kind, Garage.list); renderGarage(kind); };
  if (!saved) { const b = el('button', 'hgjet on', side); el('b', '', b, o.name); el('small', '', b, 'Not saved yet'); }
  const main = el('div', 'hgmain', wrap), bench = el('div', 'hgbench', main), view = el('div', 'hgview', bench);
  view.append(grCanvas());
  const opts = el('div', 'grform', bench);
  const name = el('label', 'grname', opts); el('span', '', name, 'Name'); const ni = el('input', '', name); ni.value = o.name; ni.maxLength = 24; ni.spellcheck = false;
  ni.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') ni.blur(); }; ni.oninput = () => { o.name = ni.value; };
  const group = (label, key, table, info) => {
    const g = el('div', 'grgroup', opts); el('div', 'k', g, label); const row = el('div', 'grrow', g);
    for (const k of Object.keys(table)) {
      const b = el('button', 'tab' + (o[key] === k ? ' on' : ''), row, table[k].label); if (info) b.title = info(table[k]) || '';
      b.onclick = () => { o[key] = k; renderGarage(kind); };
    }
  };
  const toggle = (label, key, tip) => {
    const b = el('button', 'tab' + (o[key] ? ' on' : ''), opts.lastChild.querySelector('.grrow') || opts, (o[key] ? '✓ ' : '') + label); b.title = tip;
    b.onclick = () => { o[key] = !o[key]; renderGarage(kind); };
  };
  if (kind === 'tank') {
    group('Hull', 'hull', TANK_HULLS, h => `${h.desc} · ${h.hp} HP · speed ${h.speed}`);
    group('Main gun', 'gun', TANK_GUNS, g => g.desc);
    group('Extra weapon', 'extra', TANK_EXTRAS);
    group('Engine', 'engine', ENGINES);
  } else if (kind === 'boat') {
    group('Hull', 'hull', BOAT_HULLS, h => `${h.hp} HP · speed ${h.speed} · ${h.len * 3} ft long`);
    group('Guns', 'gun', BOAT_GUNS);
    if (o.hull !== 'sub') group('Gun turrets', 'turrets', BOAT_TURRETS);
    group('Second weapon', 'alt', BOAT_ALTS);
    const g = el('div', 'grgroup', opts); el('div', 'k', g, 'Fittings'); el('div', 'grrow', g);
    if (o.hull !== 'sub') toggle('AA guns', 'aa', 'Shoots at aircraft on its own');
    toggle('Sub hunting', 'asw', 'Drops depth charges on submarines nearby on its own');
  } else grStrap(o, opts, el);
  const d = garageDef(o), st = el('div', 'grstats', opts);
  if (d) {
    const need = Account.has ? (d.domain === 'air' || d.tier <= Account.tier(d.domain)) : true;
    st.innerHTML = `<b>Tier ${d.tier}</b> · ${d.hp} HP · speed ${d.speed} · turn ${d.turn}` + (d.gun ? ` · gun ${d.gun.dmg}` : '') + (d.alt ? ` · ${d.alt.label}` : '') + (d.aa ? ' · AA' : '');
    if (!need) el('div', 'grwarn', st, `Needs ${BRANCH[d.domain]} tier ${d.tier} (unlock it in the Armory) before you can deploy in it.`);
  } else st.textContent = 'Pick a carrier plane.';
  const btns = el('div', 'grbtns', opts);
  const sv = el('button', 'btn', btns, saved ? 'Save changes' : 'Save to the Deploy list'); sv.disabled = !d;
  sv.onclick = () => { if (!o.name.trim()) o.name = 'Custom'; const c = Garage.put(o); if (c) { GR.draft = JSON.parse(JSON.stringify(c)); showMsg(`${c.name} saved: find it on the Deploy tab.`, 'good'); } else showMsg('Could not save: the workshop is full.', 'bad'); renderGarage(kind); };
  if (saved) { const rm = el('button', 'btn alt', btns, 'Scrap'); rm.onclick = () => { if (!confirm(`Scrap ${o.name}?`)) return; Garage.remove(o.id); GR.draft = null; renderGarage(kind); }; }
  if (saved && d && (d.domain === 'air' || d.tier <= Account.tier(d.domain))) { const go = el('button', 'btn alt', btns, 'Deploy in it'); go.onclick = () => { menuTab = 'Deploy'; deploy(o.id); }; }
  grModel();
}
// the piggyback builder: a carrier plane, and up to four riders strapped on
function grStrap(o, opts, el) {
  const planes = strapPlanes();
  const sel = (label, val, none, onch) => {
    const l = el('label', 'grpick', opts); el('span', '', l, label); const s = el('select', '', l);
    if (none) { const op = el('option', '', s, '(empty)'); op.value = ''; }
    for (const id of planes) { const op = el('option', '', s, DEFS[id].name + (DEFS[id].heli ? ' (helicopter)' : '')); op.value = id; if (id === val) op.selected = true; }
    s.onkeydown = e => e.stopPropagation(); s.onchange = () => onch(s.value); return s;
  };
  el('div', 'k', opts, 'Carrier plane');
  sel('Carries the rest', o.base, false, v => { o.base = v; renderGarage('piggy'); });
  el('div', 'k', opts, 'Strapped on (press C in flight to cast off)');
  for (const at of STRAP_AT) {
    const r = o.riders.find(q => q.at === at);
    sel(STRAP_NAME[at], r ? r.id : '', true, v => { o.riders = o.riders.filter(q => q.at !== at); if (v) o.riders.push({ id: v, at }); renderGarage('piggy'); });
  }
}
// the 3D preview: its own small renderer, like the jet workshop's
function grCanvas() {
  let V = GR.view;
  if (!V) {
    const W = 800, H = 450, cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.className = 'hgcanvas';
    const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.setSize(W, H, false);
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight(0xffffff, 0x4a4a3c, 0.85));
    const sun = new THREE.DirectionalLight(0xfff2d8, 0.85); sun.position.set(-0.6, 1, 0.5); sc.add(sun);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(400, 48), new THREE.MeshLambertMaterial({ color: 0x3a3e38 })); floor.rotation.x = -Math.PI / 2; sc.add(floor);
    const sea = new THREE.Mesh(new THREE.CircleGeometry(400, 48), new THREE.MeshLambertMaterial({ color: 0x24506e })); sea.rotation.x = -Math.PI / 2; sea.position.y = 0.02; sc.add(sea);
    const cam = new THREE.PerspectiveCamera(34, W / H, 0.5, 2000), hold = new THREE.Group(); sc.add(hold);
    V = GR.view = { cv, r, sc, cam, hold, sea, floor, model: null, yaw: 2.3, pitch: 0.38, size: 10, raf: 0, down: null };
    cv.onpointerdown = e => { V.down = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = e => { const d = V.down; if (!d) return; V.yaw -= (e.clientX - d.x) * 0.01; V.pitch = Math.max(-0.2, Math.min(1.3, V.pitch + (e.clientY - d.y) * 0.006)); d.x = e.clientX; d.y = e.clientY; };
    cv.onpointerup = cv.onpointercancel = () => { V.down = null; };
  }
  if (!V.raf) V.raf = requestAnimationFrame(grFrame);
  return V.cv;
}
function grModel() {
  const V = GR.view; if (!V || !GR.draft) return;
  if (V.model) V.hold.remove(V.model);
  const d = garageDef(GR.draft); V.model = null; if (!d) return;
  const m = buildModel(d, ALLY); V.model = m; V.hold.add(m);
  m.traverse(o => { if (o.userData && (o.userData.chute)) o.visible = false; });
  const b = new THREE.Box3().setFromObject(m), s = new THREE.Vector3(); b.getSize(s);
  V.size = Math.max(s.x, s.y, s.z); V.water = d.domain === 'sea';
  V.sea.visible = V.water; V.floor.visible = !V.water;
  m.position.y = d.domain === 'air' ? -b.min.y + V.size * 0.12 : d.domain === 'sea' ? 0 : -b.min.y;
}
function grFrame(now) {
  const V = GR.view; V.raf = 0;
  if (!V.cv.isConnected || !V.cv.getClientRects().length) return;
  V.raf = requestAnimationFrame(grFrame);
  if (!V.down) V.yaw += 0.003;
  if (V.model && V.model.userData.rotor) V.model.userData.rotor.rotation.y += 0.3;
  const dist = V.size * 1.9 + 8, cy = Math.cos(V.pitch);
  V.cam.position.set(Math.sin(V.yaw) * cy * dist, Math.sin(V.pitch) * dist + 2, Math.cos(V.yaw) * cy * dist);
  V.cam.lookAt(0, V.size * 0.2, 0);
  V.r.render(V.sc, V.cam);
}
