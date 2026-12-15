'use strict';
// ---- the Hangar: jets the player builds from parts. Each saved design becomes a vehicle of its own (DEFS 'cj…', with a
// Chinese copy 'cj…x' for whoever flies the other side's kit). Designs are kept in localStorage, apart from the save.
// They only exist in eras that fly jets, and only in single player: the game server knows nothing about them.
//
// A design is a fuselage with sockets (JET_SLOTS). Every part in the kit (JET_KIT) fits one or more sockets; wings,
// foreplanes, tailplanes and pylons are fitted in mirrored pairs. Some parts can be adjusted once fitted: the wings
// slide along the body and stretch, the foreplanes slide, the fins grow. Where the parts sit decides the jet's balance:
// its centre of mass against the centre of lift of its wings (jetBalance), and a badly balanced jet turns worse.
const JET_KEY = 'frontline1944.jets.v1', JET_MAX = 8;
const JETS_OK = !!DEFS.spitfire && DEFS.spitfire.model === 'jet';
// half-wing planforms [root x, root leading z, root trailing z, tip x, tip leading z, tip trailing z] (models.js draws them)
const JET_WINGS = {
  swept: { w: [0.8, 1.6, -3.0, 5.2, -2.3, -3.5], stab: [0.8, -4.8, -6.9, 3.1, -6.3, -7.2], lerx: [0.75, 4.2, 1.6, 1.4, 1.6, 1.2] },
  delta: { w: [0.8, 2.8, -4.6, 5.4, -3.7, -4.8] },
  canard: { w: [0.8, 2.6, -4.4, 5.4, -3.4, -4.7], can: [0.9, 4.6, 3.4, 2.7, 3.7, 3.05] },
  diamond: { w: [0.8, 1.8, -4.4, 5.2, -3.4, -4.6], stab: [0.8, -5.0, -7.0, 3.2, -6.7, -7.4], lerx: [0.75, 3.6, 1.6, 1.25, 1.6, 1.3] },
  swing: { swing: 1, glove: [0.9, 3.6, -1.6, 2.2, -0.6, -2.0], stab: [0.9, -4.9, -7.0, 3.3, -6.6, -7.5] },
  forward: { w: [0.8, 0.4, -3.4, 5.0, 1.5, 0.3], can: [0.9, 4.6, 3.6, 2.4, 3.9, 3.2], stab: [0.8, -5.0, -6.8, 2.6, -6.4, -7.0] }
};
const JET_STAB = JET_WINGS.swept.stab, JET_CAN = JET_WINGS.canard.can;
const jlerp = (a, b, f) => a + (b - a) * f;
function jetWingAt(w, f) { return { x: jlerp(w[0], w[3], f), le: jlerp(w[1], w[4], f), te: jlerp(w[2], w[5], f) }; }
// a wing's planform moved dz along the body and its span stretched by span
function jetWingShape(wing, dz, span) {
  const W = JET_WINGS[wing] || JET_WINGS.swept, o = Object.assign({}, W);
  if (W.w) o.w = [W.w[0], W.w[1] + dz, W.w[2] + dz, W.w[0] + (W.w[3] - W.w[0]) * span, W.w[4] + dz, W.w[5] + dz];
  if (W.glove) o.glove = [W.glove[0], W.glove[1] + dz, W.glove[2] + dz, W.glove[3], W.glove[4] + dz, W.glove[5] + dz];
  if (W.lerx) o.lerx = [W.lerx[0], W.lerx[1], W.lerx[2] + dz, W.lerx[3], W.lerx[4] + dz, W.lerx[5] + dz];
  o.dz = dz; o.span = span;
  return o;
}
// the sockets on the fuselage. need: the jet can't fly without it; pair: fitted on both sides; store: carries weapons
// (w: how much of a weapon's points a station costs)
const JET_SLOTS = {
  fus: { label: 'Fuselage', need: 1 },
  cockpit: { label: 'Cockpit', need: 1 },
  gun: { label: 'Cannon', need: 1 },
  intake: { label: 'Intakes', need: 1 },
  wing: { label: 'Wings', need: 1, pair: 1 },
  canard: { label: 'Foreplanes', pair: 1 },
  tail: { label: 'Tail fins' },
  stab: { label: 'Tailplanes', pair: 1 },
  engine: { label: 'Engines', need: 1 },
  armour: { label: 'Armour', pair: 1 },
  tip: { label: 'Wingtip rails', pair: 1, store: 1, w: 0.25 },
  inner: { label: 'Inner pylons', pair: 1, store: 1, w: 0.5 },
  outer: { label: 'Outer pylons', pair: 1, store: 1, w: 0.5 },
  belly: { label: 'Belly stations', store: 1, w: 0.5 },
  bay: { label: 'Weapons bay', store: 1, w: 0.5 }
};
// what fires when Space is pressed: the weapon on the most pylons (see jetArms)
const JET_ARMS = {
  aam: { kind: 'aam', dmg: 90, splash: 12, cd: 5, vel: 270, range: 1500, turn: 2.6, label: 'Dogfight missiles' },
  amraam: { kind: 'aam', dmg: 125, splash: 12, cd: 4.5, vel: 285, range: 1900, turn: 2.3, label: 'Long-range missiles' },
  phoenix: { kind: 'aam', dmg: 160, splash: 14, cd: 7, vel: 300, range: 2300, turn: 1.9, label: 'Heavy missiles' },
  rockets: { kind: 'shell', dmg: 90, splash: 12, cd: 1.6, vel: 300, range: 620, label: 'Rockets' },
  bombs: { kind: 'bomb', dmg: 200, splash: 30, count: 4, cd: 8, label: 'Bombs' },
  gbombs: { kind: 'bomb', dmg: 400, splash: 40, count: 2, cd: 9, label: 'Laser-guided bombs' }
};
// every part. cat groups the tray; fits are the sockets it goes in; pts add up to the tier the jet needs; spd / trn / hp
// change its performance; mass (per side for pairs, per engine) and where it sits set the balance.
const JET_KIT = [
  { id: 'light', cat: 'Fuselage', fits: ['fus'], name: 'Light fuselage', pts: 0, mass: 30, note: 'One engine. Small, light and cheap.' },
  { id: 'heavy', cat: 'Fuselage', fits: ['fus'], name: 'Heavy fuselage', pts: 2, spd: 8, hp: 50, mass: 40, note: 'Two engines: more thrust, and one can take a hit.' },
  { id: 'stealth', cat: 'Fuselage', fits: ['fus'], name: 'Stealth fuselage', pts: 5, spd: 8, hp: 20, mass: 40, note: 'Two engines and a weapons bay. Hard to spot, until you hang weapons outside.' },
  { id: 'single', cat: 'Cockpit', fits: ['cockpit'], name: 'Bubble canopy', pts: 0, mass: 3 },
  { id: 'tandem', cat: 'Cockpit', fits: ['cockpit'], name: 'Two-seat canopy', pts: 0, trn: -0.05, hp: 10, mass: 5, note: 'A weapons officer in the back.' },
  { id: 'm61', cat: 'Cannon', fits: ['gun'], name: '20mm Vulcan', pts: 0, mass: 2, gun: { kind: 'bullet', dmg: 9, rate: 0.075, range: 560, vel: 700, spread: 0.01 } },
  { id: 'gau12', cat: 'Cannon', fits: ['gun'], name: '25mm Gatling', pts: 1, mass: 2.5, gun: { kind: 'bullet', dmg: 12, rate: 0.055, range: 600, vel: 740, spread: 0.011 } },
  { id: 'gsh30', cat: 'Cannon', fits: ['gun'], name: '30mm cannon', pts: 2, mass: 3, gun: { kind: 'bullet', dmg: 17, rate: 0.08, range: 640, vel: 780, spread: 0.008, ap: 1 }, note: 'Punches through armour.' },
  { id: 'chin', cat: 'Intakes', fits: ['intake'], name: 'Chin intake', pts: 0, mass: 3 },
  { id: 'side', cat: 'Intakes', fits: ['intake'], name: 'Side intakes', pts: 0, mass: 3 },
  { id: 'swept', cat: 'Wings', fits: ['wing'], name: 'Swept wings', pts: 0, mass: 5, note: 'A sound all-rounder.' },
  { id: 'delta', cat: 'Wings', fits: ['wing'], name: 'Delta wings', pts: 1, spd: 10, trn: -0.1, mass: 6, note: 'Fast, but turns wide.' },
  { id: 'diamond', cat: 'Wings', fits: ['wing'], name: 'Diamond wings', pts: 2, spd: 8, trn: 0.1, mass: 5.5, note: 'Stealth-shaped, like the F-22.' },
  { id: 'swing', cat: 'Wings', fits: ['wing'], name: 'Swing wings', pts: 2, spd: 14, trn: 0.05, hp: 20, mass: 7, note: 'Sweep back as you speed up. No wingtip rails or outer pylons.' },
  { id: 'forward', cat: 'Wings', fits: ['wing'], name: 'Forward-swept wings', pts: 2, spd: -2, trn: 0.1, mass: 5, note: 'Very agile, best with foreplanes.' },
  { id: 'canard', cat: 'Tail', fits: ['canard'], name: 'Foreplanes', pts: 1, spd: -4, trn: 0.3, mass: 0.6, note: 'Small wings by the cockpit: quick to turn.' },
  { id: 'fin1', cat: 'Tail', fits: ['tail'], name: 'Single fin', pts: 0, spd: -8, trn: 0.15, mass: 2.5, note: 'Without fins the jet is faster but slides in turns.' },
  { id: 'fin2', cat: 'Tail', fits: ['tail'], name: 'Twin fins', pts: 1, spd: -8, trn: 0.25, hp: 20, mass: 3.5, note: 'Steadier in hard turns, and tougher.' },
  { id: 'vtail', cat: 'Tail', fits: ['tail'], name: 'V-tail', pts: 1, spd: -4, trn: 0.2, mass: 3, note: 'Slippery and low-drag.' },
  { id: 'stab', cat: 'Tail', fits: ['stab'], name: 'Tailplanes', pts: 0, spd: -2, trn: 0.1, mass: 1, note: 'All-moving tailplanes for pitch.' },
  { id: 'std', cat: 'Engines', fits: ['engine'], name: 'Turbofan', pts: 0, mass: 7 },
  { id: 'ab', cat: 'Engines', fits: ['engine'], name: 'Afterburning turbofan', pts: 2, spd: 14, mass: 8 },
  { id: 'sc', cat: 'Engines', fits: ['engine'], name: 'Supercruise turbofan', pts: 4, spd: 26, mass: 9, note: 'Flat-out speed without the afterburner.' },
  { id: 'med', cat: 'Armour', fits: ['armour'], name: 'Armour plate', pts: 1, hp: 70, trn: -0.1, mass: 2.5 },
  { id: 'hvy', cat: 'Armour', fits: ['armour'], name: 'Heavy armour', pts: 3, hp: 150, trn: -0.25, mass: 5, note: 'Shrugs off cannon fire.' },
  { id: 'aam', cat: 'Weapons', fits: ['tip', 'inner', 'outer', 'bay'], name: 'Dogfight missiles', pts: 1, mass: 0.8 },
  { id: 'amraam', cat: 'Weapons', fits: ['inner', 'outer', 'belly', 'bay'], name: 'Long-range missiles', pts: 2, mass: 1.2 },
  { id: 'phoenix', cat: 'Weapons', fits: ['inner', 'belly'], name: 'Heavy missiles', pts: 3, mass: 2.2 },
  { id: 'rockets', cat: 'Weapons', fits: ['inner', 'outer'], name: 'Rocket pods', pts: 1, mass: 1.6 },
  { id: 'bombs', cat: 'Weapons', fits: ['inner', 'outer', 'belly', 'bay'], name: 'Bombs', pts: 2, mass: 2.4 },
  { id: 'gbombs', cat: 'Weapons', fits: ['inner', 'belly', 'bay'], name: 'Laser-guided bombs', pts: 3, mass: 3 }
];
const JET_KITBY = {}; for (const p of JET_KIT) JET_KITBY[p.id] = p;
const JET_CATS = ['Fuselage', 'Wings', 'Engines', 'Intakes', 'Cockpit', 'Tail', 'Cannon', 'Armour', 'Weapons'];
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
// the sliders fitted parts have: [design key, label, min, max, step]; JET_RANGE keeps stored values in range
const JET_ADJUST = {
  wing: [['wingZ', 'Position', -1.2, 1.2, 0.1], ['wingSpan', 'Span', 0.8, 1.25, 0.05]],
  canard: [['canZ', 'Position', -0.6, 0.8, 0.1]],
  tail: [['tailSize', 'Size', 0.8, 1.25, 0.05]]
};
const JET_RANGE = { wingZ: [-1.2, 1.2, 0], wingSpan: [0.8, 1.25, 1], canZ: [-0.6, 0.8, 0], tailSize: [0.8, 1.25, 1] };
function jetEngines(j) { return j.parts.fus === 'light' ? 1 : 2; }
function jetShape(j) { return jetWingShape(j.parts.wing || 'swept', j.wingZ || 0, j.wingSpan || 1); }
// can part id go in socket slot of design j as it is now?
function jetFits(j, id, slot) {
  const p = JET_KITBY[id]; if (!p || !p.fits.includes(slot)) return false;
  if (slot === 'bay') return j.parts.fus === 'stealth';
  if (slot === 'tip' || slot === 'inner' || slot === 'outer') {
    if (!j.parts.wing) return false;
    if (j.parts.wing === 'swing' && slot !== 'inner') return false;
  }
  return true;
}
// drop whatever no longer fits (after a fuselage or wing change)
function jetTidy(j) {
  for (const s of Object.keys(JET_SLOTS)) if (j.parts[s] && !jetFits(j, j.parts[s], s)) j.parts[s] = null;
  return j;
}
// the sockets design j has open: those some part could go in now
function jetOpenSlots(j) { return Object.keys(JET_SLOTS).filter(s => JET_KIT.some(p => jetFits(j, p.id, s))); }
// where each socket sits on the model (x for the left-hand side of a pair; the model's +x is the left wing)
function jetSockets(j) {
  const S = jetShape(j), P = {}, wy = -0.15, twin = jetEngines(j) === 2;
  P.fus = [0, 0.9, -1.5]; P.cockpit = [0, 1.15, j.parts.cockpit === 'tandem' ? 3.4 : 3.8]; P.gun = [0.78, 0.28, 3.4];
  P.intake = j.parts.intake === 'side' ? [1.12, -0.18, 2.2] : [0, -1.05, 2.2];
  P.engine = [twin ? 0.62 : 0, 0, -7.9];
  P.armour = [twin ? 1.32 : 1.02, 0.1, 0.4];
  P.tail = [0, j.parts.tail === 'fin2' || j.parts.tail === 'vtail' ? 1.2 : 2.1 * (j.tailSize || 1), -5.8];
  P.stab = [2.0, 0, -6.1];
  P.canard = [1.8, 0.22, 4.0 + (j.canZ || 0)];
  P.belly = [0, -1.12, -1.4]; P.bay = [0, -1.0, -0.6];
  if (S.swing) {
    P.wing = [4.2, wy, -1.4 + S.dz];
    P.inner = [1.6, wy - 0.62, -0.4 + S.dz];
  } else {
    const w = S.w, a = jetWingAt(w, 0.5), t = jetWingAt(w, 1), i = jetWingAt(w, 0.42), o = jetWingAt(w, 0.7);
    P.wing = [a.x, wy, (a.le + a.te) / 2];
    P.tip = [t.x + 0.14, wy, (t.le + t.te) / 2 + 0.3];
    P.inner = [i.x, wy - 0.62, (i.le + i.te) / 2 + 0.25];
    P.outer = [o.x, wy - 0.62, (o.le + o.te) / 2 + 0.25];
  }
  return P;
}
// balance: the centre of mass against the centre of lift, in metres. 0.6 to 2.2 is right; less is tail-heavy (twitchy),
// more is nose-heavy (sluggish). Either costs agility.
const JET_BAL = [0.6, 2.2];
function jetBalance(j) {
  const P = jetSockets(j), S = jetShape(j), fus = j.parts.fus || 'light';
  let m = 0, mz = 0; const add = (mass, z) => { m += mass; mz += mass * z; };
  add(JET_KITBY[fus].mass, fus === 'light' ? 0.3 : -0.4);
  for (const s of Object.keys(JET_SLOTS)) {
    const id = j.parts[s]; if (!id || s === 'fus' || !P[s] && !/^(engine|armour|gun|intake)$/.test(s)) continue;
    const n = s === 'engine' ? jetEngines(j) : JET_SLOTS[s].pair ? 2 : 1;
    const z = s === 'engine' ? -5.8 : s === 'armour' ? 1.2 : s === 'gun' ? 3.4 : s === 'intake' ? 1.5 : P[s][2];
    add(JET_KITBY[id].mass * n * (s === 'tail' ? j.tailSize || 1 : 1), z);
  }
  const com = mz / m;
  let lw = 0, lz = 0; const lift = (w, z) => { lw += w; lz += w * z; };
  if (j.parts.wing) {
    if (S.swing) lift(1, -1.3 + S.dz);
    else { const w = S.w; lift(S.span, (w[1] + w[2] + w[4] + w[5]) / 4); }
  }
  if (j.parts.canard) lift(0.12, (JET_CAN[1] + JET_CAN[2]) / 2 + (j.canZ || 0));
  if (j.parts.stab) lift(0.2, (JET_STAB[1] + JET_STAB[2]) / 2);
  if (!lw) return { com, col: com, margin: 0, word: 'No wings' };
  const col = lz / lw, margin = com - col;
  const word = margin < JET_BAL[0] ? 'Tail-heavy' : margin > JET_BAL[1] ? 'Nose-heavy' : 'Balanced';
  return { com, col, margin, word };
}
// the weapon a design fires: the one on the most stations; more stations of it fire faster (or drop more bombs).
// Dogfight missiles on the wingtips join in when the main weapon is a missile too. Weapons cost the points of the
// dearest one carried, plus half a point for every station past the first two. Weapons hung outside a stealth
// fuselage give it away.
function jetArms(j) {
  const n = {}; let stealthy = j.parts.fus === 'stealth', top = 0, all = 0;
  for (const s of Object.keys(JET_SLOTS)) {
    const id = j.parts[s], S = JET_SLOTS[s]; if (!S.store || !id || s === 'tip') continue;
    n[id] = (n[id] || 0) + 1; all++; top = Math.max(top, JET_KITBY[id].pts);
    if (s !== 'bay') stealthy = false;
  }
  const tip = j.parts.tip; if (tip) { stealthy = false; all += 0.5; top = Math.max(top, JET_KITBY[tip].pts); }
  let kinds = Object.keys(n).sort((a, b) => n[b] - n[a] || JET_KITBY[b].pts - JET_KITBY[a].pts);
  if (tip && !(kinds.length && JET_ARMS[kinds[0]].kind === 'aam')) { n[tip] = (n[tip] || 0) + 0.5; kinds = Object.keys(n).sort((a, b) => n[b] - n[a] || JET_KITBY[b].pts - JET_KITBY[a].pts); }
  else if (tip) n[kinds[0]] += 0.5;
  if (!kinds.length) return { alt: undefined, main: null, stations: 0, spare: [], pts: 0, stealthy };
  const main = kinds[0], k = n[main], base = JET_ARMS[main], alt = Object.assign({}, base);
  if (base.kind === 'bomb') alt.count = Math.max(1, Math.round(base.count * k / 2));
  else alt.cd = Math.round(base.cd * 2.5 / (k + 0.5) * 10) / 10;
  return { alt, main, stations: k, spare: kinds.slice(1).filter(id => id !== tip || n[tip]), pts: Math.floor(top + 0.5 * Math.max(0, all - 2)), stealthy };
}
function newJet() {
  return { id: 'cj' + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 4), name: 'My Jet', code: 'MJ 01', v: 2,
    paint: 'grey', accent: 'yellow', wingZ: 0, wingSpan: 1, canZ: 0, tailSize: 1,
    parts: { fus: 'light', cockpit: 'single', gun: 'm61', intake: 'chin', wing: 'swept', canard: null, tail: 'fin1', stab: 'stab', engine: 'std',
      armour: null, tip: 'aam', inner: 'aam', outer: 'aam', belly: null, bay: null } };
}
// a design from the first Hangar (one choice per part) as parts on a fuselage
function jetFromOld(o) {
  const j = newJet(), P = j.parts, st = !!o.stealth;
  j.id = o.id; j.name = o.name; j.code = o.code; j.paint = o.paint; j.accent = o.accent;
  P.fus = st ? 'stealth' : o.engines === 2 ? 'heavy' : 'light';
  P.wing = o.wing === 'canard' ? 'delta' : JET_KITBY[o.wing] ? o.wing : 'swept';
  P.canard = o.wing === 'canard' || o.wing === 'forward' ? 'canard' : null;
  P.tail = { single: 'fin1', twin: 'fin2', vtail: 'vtail' }[o.tail] || null;
  P.stab = JET_WINGS[P.wing].stab && o.tail !== 'none' ? 'stab' : null;
  P.engine = JET_KITBY[o.power] ? o.power : 'std'; P.intake = o.intake === 'side' ? 'side' : 'chin';
  P.cockpit = o.seats === 2 ? 'tandem' : 'single'; P.gun = JET_KITBY[o.gun] ? o.gun : 'm61';
  P.armour = o.armour === 'med' ? 'med' : o.armour === 'heavy' ? 'hvy' : null;
  const a = JET_ARMS[o.arms] ? o.arms : 'aam';
  P.tip = P.inner = P.outer = P.belly = P.bay = null;
  if (st) P.bay = JET_KITBY[a].fits.includes('bay') ? a : 'amraam';
  else {
    P.tip = 'aam'; P.inner = a; P.outer = JET_KITBY[a].fits.includes('outer') ? a : null;
    if (a === 'amraam' || a === 'phoenix') P.belly = a;
  }
  jetTidy(j);
  // slide the wings to where the jet balances best, so an old design flies no worse for the move
  let best = 0, bd = 9;
  for (let z = -1.2; z <= 1.21; z += 0.1) { j.wingZ = Math.round(z * 10) / 10; const d = Math.abs(jetBalance(j).margin - 1.4); if (d < bd) { bd = d; best = j.wingZ; } }
  j.wingZ = best;
  return j;
}
// keep a stored design to known parts and sane values
function cleanJet(j) {
  if (!j || typeof j !== 'object' || !/^cj[a-z0-9]{3,12}$/.test(j.id)) return null;
  if (j.v !== 2) j = jetFromOld(j);
  const o = newJet(); o.id = j.id;
  o.name = String(j.name || 'My Jet').replace(/[<>]/g, '').trim().slice(0, 24) || 'My Jet';
  o.code = String(j.code || '').toUpperCase().replace(/[^A-Z0-9 -]/g, '').slice(0, 6) || 'CJ 01';
  o.paint = JET_PAINTS.some(p => p.id === j.paint) ? j.paint : 'grey';
  o.accent = JET_ACCENTS.some(p => p.id === j.accent) ? j.accent : 'yellow';
  for (const k in JET_RANGE) { const [lo, hi, def] = JET_RANGE[k], v = +j[k]; o[k] = isFinite(v) ? Math.round(Math.max(lo, Math.min(hi, v)) * 100) / 100 : def; }
  const P = j.parts || {};
  for (const s of Object.keys(JET_SLOTS)) o.parts[s] = JET_KITBY[P[s]] && JET_KITBY[P[s]].fits.includes(s) ? P[s] : null;
  if (!o.parts.fus) o.parts.fus = 'light';
  return jetTidy(o);
}
// what's missing before the jet can fly
function jetMissing(j) { return Object.keys(JET_SLOTS).filter(s => JET_SLOTS[s].need && !j.parts[s]).map(s => JET_SLOTS[s].label); }
// what a design flies like: its stats, weapons and the tier it needs
function jetStats(j) {
  let pts = 0, spd = 0, trn = 0, hp = 0;
  for (const s of Object.keys(JET_SLOTS)) {
    const id = j.parts[s]; if (!id || JET_SLOTS[s].store) continue;
    const p = JET_KITBY[id], k = s === 'tail' ? j.tailSize || 1 : 1;
    pts += p.pts || 0; spd += (p.spd || 0) * k; trn += (p.trn || 0) * k; hp += p.hp || 0;
  }
  const sp = j.wingSpan || 1; trn += (sp - 1) * 0.6; spd -= (sp - 1) * 30; hp += Math.round((sp - 1) * 40);
  const arms = jetArms(j), bal = jetBalance(j);
  pts += arms.pts;
  const off = bal.margin < JET_BAL[0] ? JET_BAL[0] - bal.margin : bal.margin > JET_BAL[1] ? bal.margin - JET_BAL[1] : 0, balCost = Math.min(0.45, off * 0.3);
  trn -= balCost;
  const tier = pts <= 3 ? 1 : pts <= 6 ? 2 : pts <= 9 ? 3 : pts <= 12 ? 4 : 5;
  const gun = JET_KITBY[j.parts.gun] || JET_KITBY.m61;
  return { pts, tier, speed: Math.round(150 + spd), turn: Math.round(Math.max(0.8, Math.min(2.2, 1.3 + trn)) * 100) / 100, hp: 190 + hp,
    gun: gun.gun, gunName: gun.name, alt: arms.alt, arms, bal, balCost, bomber: !!(arms.alt && arms.alt.kind === 'bomb'),
    lowObs: arms.stealthy, missing: jetMissing(j), cost: 300 + pts * 110 };
}
function jetDesc(j) {
  const s = jetStats(j), w = JET_KITBY[j.parts.wing];
  return `Your own design: ${JET_KITBY[j.parts.fus].name.toLowerCase()}, ${w ? w.name.toLowerCase() : 'no wings'}, ${(JET_KITBY[j.parts.engine] || JET_KITBY.std).name.toLowerCase()}. ` +
    `${s.gunName}${s.alt ? ' + ' + s.alt.label.toLowerCase() : ''}.` + (s.lowObs ? ' Stealthy.' : '');
}
// the vehicle a design becomes: a copy of this era's tier-1 fighter, rebuilt from the design
function jetDefOf(j) {
  const s = jetStats(j), a = JET_ACCENTS.find(o => o.id === j.accent);
  return Object.assign({}, DEFS.spitfire, {
    id: j.id, name: j.name, team: ALLY, base: undefined, custom: 1, cj: Object.assign({}, j, { accentHex: a ? a.hex : null }),
    tier: s.tier, role: s.bomber ? 'bomber' : 'fighter', model: 'cjet', big: 1, stealth: j.parts.fus === 'stealth', lowObs: s.lowObs || undefined,
    hp: s.hp, speed: s.speed, turn: s.turn, crew: j.parts.cockpit === 'tandem' ? 2 : 1, radius: 7, camDist: 34, camH: 7, gear: 1.9,
    cost: s.cost, aiCost: Math.round(s.cost * 0.55), gun: s.gun, gunLabel: s.gunName, alt: s.alt, desc: jetDesc(j)
  });
}
const Hangar = {
  list: [],
  load() {
    let a = []; try { a = JSON.parse(localStorage.getItem(JET_KEY)) || []; } catch (e) { a = []; }
    this.list = (Array.isArray(a) ? a : []).map(cleanJet).filter(j => j && !jetMissing(j).length).slice(0, JET_MAX);
    this.register();
  },
  save() { try { localStorage.setItem(JET_KEY, JSON.stringify(this.list)); } catch (e) { } this.register(); },
  // put every design in DEFS and at the end of the Air shop (the old entries go first)
  register() {
    for (const k of Object.keys(DEFS)) if (DEFS[k].custom) delete DEFS[k];
    SHOP.Air = SHOP.Air.filter(id => !/^cj/.test(id));
    if (!JETS_OK) return;
    for (const j of this.list) {
      def(j.id, jetDefOf(j));
      mirror(j.id + 'x', j.id, j.name, { custom: 1 });
      SHOP.Air.push(j.id);
    }
    if (typeof SIDE_IDS !== 'undefined') for (const k in SIDE_IDS) if (/^cj/.test(k)) delete SIDE_IDS[k];
  },
  put(j) {
    const c = cleanJet(JSON.parse(JSON.stringify(j))); if (!c || jetMissing(c).length) return null;
    const i = this.list.findIndex(o => o.id === c.id); if (i >= 0) this.list[i] = c; else if (this.list.length < JET_MAX) this.list.push(c); else return null;
    this.save(); return c;
  },
  remove(id) { this.list = this.list.filter(o => o.id !== id); this.save(); }
};
Hangar.load();
