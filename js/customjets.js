'use strict';
// ---- the Hangar: jets the player designs. Each saved design becomes a vehicle of its own (DEFS 'cj…', with a
// Chinese copy 'cj…x' for whoever flies the other side's kit). Designs are kept in localStorage, apart from the save.
// They only exist in eras that fly jets, and only in single player: the game server knows nothing about them.
const JET_KEY = 'frontline1944.jets.v1', JET_MAX = 8;
const JETS_OK = !!DEFS.spitfire && DEFS.spitfire.model === 'jet';
// every part the designer offers. pts add up to the tier the jet needs; spd / trn / hp change its performance.
const JET_PARTS = [
  { key: 'wing', label: 'Wings', opts: [
    { id: 'swept', name: 'Swept', pts: 0, note: 'A sound all-rounder.' },
    { id: 'delta', name: 'Delta', pts: 1, spd: 10, trn: -0.1, note: 'Fast, but turns wide.' },
    { id: 'canard', name: 'Canard delta', pts: 2, spd: 6, trn: 0.2, note: 'Foreplanes make it quick and agile.' },
    { id: 'diamond', name: 'Diamond', pts: 2, spd: 8, trn: 0.1, note: 'Stealth-shaped, like the F-22.' },
    { id: 'swing', name: 'Swing-wing', pts: 2, spd: 14, trn: 0.05, hp: 20, note: 'Sweeps back as you speed up.' },
    { id: 'forward', name: 'Forward-swept', pts: 3, spd: -6, trn: 0.4, note: 'The tightest turns in the sky.' }] },
  { key: 'tail', label: 'Tail', opts: [
    { id: 'single', name: 'Single fin', pts: 0 },
    { id: 'twin', name: 'Twin fins', pts: 1, trn: 0.1, hp: 20, note: 'Steadier in hard turns, and tougher.' },
    { id: 'vtail', name: 'V-tail', pts: 1, spd: 4, trn: 0.05, note: 'Slippery and low-drag.' },
    { id: 'none', name: 'Tailless', pts: 1, spd: 8, trn: -0.15, note: 'Less drag, less grip.' }] },
  { key: 'engines', label: 'Engines', opts: [
    { id: 1, name: 'Single', pts: 0 },
    { id: 2, name: 'Twin', pts: 2, spd: 8, hp: 50, note: 'More thrust, and one can take a hit.' }] },
  { key: 'power', label: 'Power', opts: [
    { id: 'std', name: 'Turbofan', pts: 0 },
    { id: 'ab', name: 'Afterburner', pts: 2, spd: 14 },
    { id: 'sc', name: 'Supercruise', pts: 4, spd: 26, note: 'Flat-out speed without the afterburner.' }] },
  { key: 'intake', label: 'Intakes', opts: [
    { id: 'chin', name: 'Chin', pts: 0 },
    { id: 'side', name: 'Side', pts: 0 }] },
  { key: 'seats', label: 'Crew', opts: [
    { id: 1, name: 'Single seat', pts: 0 },
    { id: 2, name: 'Two seats', pts: 0, trn: -0.05, hp: 10, note: 'A weapons officer in the back.' }] },
  { key: 'armour', label: 'Armour', opts: [
    { id: 'light', name: 'Light', pts: 0, trn: 0.1 },
    { id: 'med', name: 'Medium', pts: 1, hp: 70 },
    { id: 'heavy', name: 'Heavy', pts: 3, hp: 150, trn: -0.15, note: 'Shrugs off cannon fire.' }] },
  { key: 'gun', label: 'Cannon', opts: [
    { id: 'm61', name: '20mm Vulcan', pts: 0, gun: { kind: 'bullet', dmg: 9, rate: 0.075, range: 560, vel: 700, spread: 0.01 } },
    { id: 'gau12', name: '25mm Gatling', pts: 1, gun: { kind: 'bullet', dmg: 12, rate: 0.055, range: 600, vel: 740, spread: 0.011 } },
    { id: 'gsh30', name: '30mm cannon', pts: 2, gun: { kind: 'bullet', dmg: 17, rate: 0.08, range: 640, vel: 780, spread: 0.008, ap: 1 }, note: 'Punches through armour.' }] },
  { key: 'arms', label: 'Weapons', opts: [
    { id: 'aam', name: 'Dogfight missiles', pts: 1, alt: { kind: 'aam', dmg: 90, splash: 12, cd: 5, vel: 270, range: 1500, turn: 2.6, label: 'Dogfight missiles' } },
    { id: 'amraam', name: 'Long-range missiles', pts: 2, alt: { kind: 'aam', dmg: 125, splash: 12, cd: 4.5, vel: 285, range: 1900, turn: 2.3, label: 'Long-range missiles' } },
    { id: 'phoenix', name: 'Heavy missiles', pts: 3, alt: { kind: 'aam', dmg: 160, splash: 14, cd: 7, vel: 300, range: 2300, turn: 1.9, label: 'Heavy missiles' } },
    { id: 'rockets', name: 'Rocket pods', pts: 1, alt: { kind: 'shell', dmg: 90, splash: 12, cd: 1.6, vel: 300, range: 620, label: 'Rockets' } },
    { id: 'bombs', name: 'Bomb rack', pts: 2, bomber: 1, alt: { kind: 'bomb', dmg: 200, splash: 30, count: 4, cd: 8, label: 'Bombs' } },
    { id: 'gbombs', name: 'Laser-guided bombs', pts: 3, bomber: 1, alt: { kind: 'bomb', dmg: 400, splash: 40, count: 2, cd: 9, label: 'Laser-guided bombs' } }] },
  { key: 'stealth', label: 'Stealth', opts: [
    { id: 0, name: 'None', pts: 0 },
    { id: 1, name: 'Stealth coating', pts: 3, hp: -30, note: 'Enemies only spot you up close. Weapons ride inside.' }] },
  { key: 'paint', label: 'Paint', look: 1, opts: [
    { id: 'grey', name: 'Air-superiority grey', sw: '#8e979f' }, { id: 'dark', name: 'Dark grey', sw: '#5d646b' }, { id: 'navy', name: 'Navy blue', sw: '#5b6e82' },
    { id: 'black', name: 'Black', sw: '#2a2d31' }, { id: 'desert', name: 'Desert', sw: '#c4ab7c' }, { id: 'jungle', name: 'Jungle', sw: '#4f5c3c' },
    { id: 'arctic', name: 'Arctic', sw: '#e4e8ec' }, { id: 'tiger', name: 'Tiger', sw: '#d8892a' }, { id: 'aggressor', name: 'Aggressor', sw: '#86a4c2' },
    { id: 'red', name: 'Red Arrow', sw: '#b03a2e' }] },
  { key: 'accent', label: 'Tail flash', look: 1, opts: [
    { id: 'yellow', name: 'Yellow', hex: 0xf2c14e }, { id: 'red', name: 'Red', hex: 0xd83a2e }, { id: 'blue', name: 'Blue', hex: 0x2f6fd8 },
    { id: 'white', name: 'White', hex: 0xf0f0f0 }, { id: 'black', name: 'Black', hex: 0x1e1e1e }, { id: 'orange', name: 'Orange', hex: 0xff8a1e },
    { id: 'teal', name: 'Teal', hex: 0x1fb0a0 }, { id: 'purple', name: 'Purple', hex: 0x8a4fd0 }, { id: 'none', name: 'None', hex: null }] }
];
const JET_PART = {}; for (const p of JET_PARTS) JET_PART[p.key] = p;
function jetOpt(j, key) { const p = JET_PART[key]; return p.opts.find(o => o.id === j[key]) || p.opts[0]; }
function newJet() {
  const j = { id: 'cj' + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 4), name: 'My Jet', code: 'MJ 01' };
  for (const p of JET_PARTS) j[p.key] = p.opts[0].id;
  j.intake = 'chin'; j.arms = 'aam'; j.paint = 'grey'; j.accent = 'yellow';
  return j;
}
// keep a stored design to known parts and sane text
function cleanJet(j) {
  if (!j || typeof j !== 'object' || !/^cj[a-z0-9]{3,12}$/.test(j.id)) return null;
  const o = { id: j.id, name: String(j.name || 'My Jet').replace(/[<>]/g, '').trim().slice(0, 24) || 'My Jet', code: String(j.code || '').toUpperCase().replace(/[^A-Z0-9 -]/g, '').slice(0, 6) || 'CJ 01' };
  for (const p of JET_PARTS) o[p.key] = (p.opts.find(q => q.id === j[p.key]) || p.opts[0]).id;
  return o;
}
// what a design flies like: its stats, weapons and the tier it needs
function jetStats(j) {
  let pts = 0, spd = 0, trn = 0, hp = 0;
  for (const p of JET_PARTS) { const o = jetOpt(j, p.key); pts += o.pts || 0; spd += o.spd || 0; trn += o.trn || 0; hp += o.hp || 0; }
  const tier = pts <= 3 ? 1 : pts <= 6 ? 2 : pts <= 9 ? 3 : pts <= 12 ? 4 : 5;
  const arms = jetOpt(j, 'arms'), gun = jetOpt(j, 'gun');
  return { pts, tier, speed: 140 + spd, turn: Math.round(Math.max(0.9, Math.min(2.2, 1.45 + trn)) * 100) / 100, hp: 190 + hp,
    gun: gun.gun, gunName: gun.name, alt: arms.alt, bomber: !!arms.bomber, lowObs: !!j.stealth, cost: 300 + pts * 110 };
}
function jetDesc(j) {
  const parts = [jetOpt(j, 'wing').name.toLowerCase() + ' wing', jetOpt(j, 'engines').name.toLowerCase() + ' engine' + (j.engines === 2 ? 's' : ''), jetOpt(j, 'power').name.toLowerCase()];
  return `Your own design: ${parts.join(', ')}. ${jetOpt(j, 'gun').name} + ${jetOpt(j, 'arms').name.toLowerCase()}.` + (j.stealth ? ' Stealthy.' : '');
}
// the vehicle a design becomes: a copy of this era's tier-1 fighter, rebuilt from the design
function jetDefOf(j) {
  const s = jetStats(j), a = JET_PART.accent.opts.find(o => o.id === j.accent);
  return Object.assign({}, DEFS.spitfire, {
    id: j.id, name: j.name, team: ALLY, base: undefined, custom: 1, cj: Object.assign({}, j, { accentHex: a ? a.hex : null }),
    tier: s.tier, role: s.bomber ? 'bomber' : 'fighter', model: 'cjet', big: 1, stealth: !!j.stealth, lowObs: s.lowObs || undefined,
    hp: s.hp, speed: s.speed, turn: s.turn, crew: j.seats, radius: 7, camDist: 34, camH: 7, gear: 1.9,
    cost: s.cost, aiCost: Math.round(s.cost * 0.55), gun: s.gun, gunLabel: s.gunName, alt: s.alt, desc: jetDesc(j)
  });
}
const Hangar = {
  list: [],
  load() {
    let a = []; try { a = JSON.parse(localStorage.getItem(JET_KEY)) || []; } catch (e) { a = []; }
    this.list = (Array.isArray(a) ? a : []).map(cleanJet).filter(Boolean).slice(0, JET_MAX);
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
  put(j) { const c = cleanJet(j); if (!c) return null; const i = this.list.findIndex(o => o.id === c.id); if (i >= 0) this.list[i] = c; else if (this.list.length < JET_MAX) this.list.push(c); else return null; this.save(); return c; },
  remove(id) { this.list = this.list.filter(o => o.id !== id); this.save(); }
};
Hangar.load();
