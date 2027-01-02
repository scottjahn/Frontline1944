'use strict';
// ---------- nature: storms, disasters, day and night, animals, snakes and towns ----------
// Rules only, like sim.js (no screen, no sound): loaded after sim.js by the browser, the game server and the tests, and
// run by step(). What it all looks like is in wild.js. Nothing here happens in story missions or out in space.
const NATURE_ON = !SPACE && !TH.story;
// how much of each kind a battle gets, from the Battle setup page: 0 off, 1 normal, 2 wild
function natureOf(k) { const n = Rules.forces && Rules.forces.nature; return !NATURE_ON ? 0 : n && n[k] !== undefined ? n[k] : 1; }

// ---- day and night: a day takes six minutes. The clock follows the battle's own time, so every screen agrees.
const DAY_LEN = 360, DAY_START = 9;
function hourNow() { return Hazards.dayOn ? (DAY_START + time / DAY_LEN * 24) % 24 : 12; }
function nightK() { const h = hourNow(); return h < 4.5 || h > 20.5 ? 1 : h < 7 ? (7 - h) / 2.5 : h > 18 ? (h - 18) / 2.5 : 0; }   // 0 broad day .. 1 night
function clockText() { const h = hourNow(), m = Math.floor(h % 1 * 60 / 10) * 10, q = Math.floor(h); return `${q % 12 || 12}:${('0' + m).slice(-2)} ${q < 12 ? 'am' : 'pm'}`; }

// ---- storms. The scale: 1 medium waves, 2 sinks life rafts, 3 sinks one patrol boat in ten, 4 one destroyer in ten, and so
// on up through cruisers and battleships. Every level above a ship's own sinks more of her kind. 10 sinks them all: the sea
// in its range rises a mile and a half and destroys everything under it.
const STORM_TEXT = ['', 'medium waves', 'sinks life rafts', 'sinks 1 in 10 patrol boats', 'sinks 1 in 10 destroyers', 'sinks 1 in 10 cruisers and submarines', 'sinks 1 in 10 battleships and carriers',
  'tears planes apart', 'wrecks buildings on shore', 'sinks almost every ship', 'the sea rises a mile and a half'];
const STORM_NAMES = ['Ada', 'Bruno', 'Clara', 'Dexter', 'Elsa', 'Felix', 'Greta', 'Hugo', 'Iris', 'Jasper', 'Kira', 'Leo', 'Mabel', 'Nico', 'Opal', 'Percy', 'Queenie', 'Rex', 'Stella', 'Titan', 'Ursula', 'Victor', 'Wanda', 'Xavier', 'Yara', 'Zeus'];
const FLOOD_H = 2640;                    // a mile and a half, at three feet to a unit
const SINK = [0.1, 0.25, 0.45, 0.65, 0.8, 0.9, 0.95];
function shipClass(d) {                  // the storm level that starts to sink this kind of ship
  if (d.role === 'raft') return 2;
  if (d.len < 32 && !d.sub) return 3;
  if (d.role === 'carrier' || d.hp >= 3400 || d.len > 100) return 6;
  if (d.sub || d.hp >= 1500) return 5;
  return 4;
}
function sinkChance(d, level) { const k = Math.floor(level) - shipClass(d); return level >= 10 ? 1 : k < 0 ? 0 : d.role === 'raft' ? 1 : SINK[Math.min(k, SINK.length - 1)]; }

// ---- animals. Snakes: dmg is the health one bite takes, and a snake that has hold of you bites every five seconds.
const ANIMALS = {
  deer: { sp: 17, flee: 75 }, cow: { sp: 6, flee: 22 }, sheep: { sp: 7, flee: 30 }, horse: { sp: 20, flee: 55 }, boar: { sp: 12, flee: 35 }, wolf: { sp: 16, flee: 45 }, bear: { sp: 11, flee: 25 },
  camel: { sp: 10, flee: 25 }, elephant: { sp: 7, flee: 20 }, giraffe: { sp: 12, flee: 50 }, lion: { sp: 15, flee: 30 }, penguin: { sp: 3, flee: 25 }, polarbear: { sp: 9, flee: 20 }, kangaroo: { sp: 18, flee: 60 },
  dolphin: { sea: 1, sp: 20, flee: 30 }, whale: { sea: 1, sp: 7, flee: 0 }, shark: { sea: 1, sp: 13, flee: 0 }, turtle: { sea: 1, sp: 3, flee: 0 },
  garter: { snake: 1, name: 'Garter snake', dmg: 10, len: 3, sp: 7, hp: 8, see: 70, pay: 10 },
  rattler: { snake: 1, name: 'Rattlesnake', dmg: 50, len: 4.5, sp: 8, hp: 20, see: 80, pay: 40 },
  cobra: { snake: 1, name: 'King cobra', dmg: 100, len: 7, sp: 11, hp: 45, see: 110, pay: 80 },
  boa: { snake: 1, name: 'Boa constrictor', dmg: 150, len: 10, sp: 7, hp: 110, see: 90, pay: 120 },
  titanoboa: { snake: 1, name: 'TITANOBOA', dmg: 500, len: 46, sp: 21, hp: 700, see: 300, pay: 600, wet: 1 },
  xsnake: { snake: 1, name: 'X-SNAKE', dmg: 100, len: 28, sp: 18, hp: 320, see: 220, pay: 300, wet: 2 }          // wet: 1 water only, 2 land and water
};
const SNAKES_LAND = ['garter', 'garter', 'garter', 'garter', 'rattler', 'rattler', 'cobra', 'cobra', 'boa', 'xsnake'], SNAKES_SEA = ['titanoboa', 'xsnake', 'xsnake'];
const BITE_EVERY = 5;
// which animals live at a spot
function wildlife(x, z) {
  if (TH.world) {
    const lat = GEO.lat1 - (z / MAP.z + 1) / 2 * (GEO.lat1 - GEO.lat0), lon = GEO.lon0 + (x / MAP.x + 1) / 2 * (GEO.lon1 - GEO.lon0);
    if (lat > 62) return ['polarbear', 'polarbear', 'wolf']; if (lat < -50) return ['penguin'];
    if (lon > 110 && lon < 156 && lat < -10) return ['kangaroo', 'kangaroo', 'sheep'];
    if (lon > -18 && lon < 52 && lat < 15) return ['elephant', 'giraffe', 'lion']; if (lon > -18 && lon < 62 && lat < 34) return ['camel'];
  }
  if (TH.ground === 'sand') return ['camel', 'camel', 'horse'];
  if (World.info.snow || World.info.ice) return ['deer', 'wolf', 'bear'];
  return forestAt(x, z) > 0.3 ? ['deer', 'deer', 'boar', 'wolf', 'bear'] : ['cow', 'sheep', 'horse', 'deer', 'sheep', 'cow'];
}

// ---- towns: streets of houses away from the bases. They belong to whoever holds the point they stand by and pay them
// rent. Bombs, storms and floods can flatten them. Laid out the same way on every machine (TOWN_R is a seeded generator).
const TOWNS = [];
(function () {
  if (!NATURE_ON || SEA_AT(0) || TH.noTowns) return;
  let s = 20261; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const lands = POINTS.filter(p => !p.sea && !p.cit), want = Math.min(12, lands.length);
  const clear = (x, z) => sdf(x, z) > 95 && roughAt(x, z) < 0.3 && !cliffFace(x, z) && BASE.every(b => Math.hypot(b.x - x, b.z - z) > 430) && AIRPORT.every(a => Math.hypot(a.x - x, a.z - z) > 430)
    && POINTS.every(p => p.sea || Math.hypot(p.x - x, p.z - z) > 235) && TOWNS.every(t => Math.hypot(t.x - x, t.z - z) > 520);
  for (let i = 0; i < want; i++) {
    const p = lands[Math.floor(i * lands.length / want)], a0 = R() * 6.283;
    for (let k = 0; k < 24; k++) {
      const a = a0 + k * 0.785, d = 300 + Math.floor(k / 8) * 70, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (Math.abs(x) > MAP.x * 0.97 || Math.abs(z) > MAP.z * 0.95 || !clear(x, z)) continue;
      const yaw = R() * 3.14, big = TOWNS.length % 3 === 0, nx = big ? 5 : 4, nz = big ? 4 : 3, t = { id: TOWNS.length, name: /\b(town|city)\b/i.test(p.name) ? p.name : p.name + (big ? ' Town' : ' Village'), x, z, yaw, r: big ? 105 : 85, p, big, houses: [] };
      const c = Math.cos(yaw), q = Math.sin(yaw);
      for (let j = 0; j < nz; j++) for (let n = 0; n < nx; n++) {
        const lx = (n - (nx - 1) / 2) * 32 + (R() - 0.5) * 5, lz = (j - (nz - 1) / 2) * 38 + (j % 2 ? -6 : 6), hx = x + c * lx + q * lz, hz = z - q * lx + c * lz;
        if (sdf(hx, hz) < 45) continue;
        const kind = n === Math.floor(nx / 2) && j === 1 ? 'church' : big && (n + j * 2) % 5 === 0 ? 'flats' : R() < 0.24 ? 'shop' : 'home';
        t.houses.push({ x: hx, z: hz, yaw: yaw + (j % 2 ? 0 : Math.PI), kind, hp: kind === 'flats' ? 900 : kind === 'church' ? 600 : 300, v: R() });
      }
      if (t.houses.length > 5) TOWNS.push(t); break;
    }
  }
})();
function townOwner(t) { return t.p.owner; }
function townIncome(team) { let s = 0; for (const t of TOWNS) if (t.p.owner === team) for (const h of t.houses) if (h.hp > 0) s += h.kind === 'flats' ? 3 : 1; return s; }
// a blast at (x, z): every house in reach is hurt, and falls down when it has had enough
function hurtTowns(x, z, r, dmg, quiet) {
  for (const t of TOWNS) {
    if (Math.abs(t.x - x) > r + t.r + 20 || Math.abs(t.z - z) > r + t.r + 20) continue;
    for (const h of t.houses) {
      if (h.hp <= 0) continue; const dd = Math.max(0, Math.hypot(h.x - x, h.z - z) - 7); if (dd > r) continue;
      h.hp -= dmg * (1 - dd / r * 0.6); if (h.hp > 0) continue;
      h.hp = 0; Hazards.townVer++; if (!quiet) { TC.set(h.x, terrainH(h.x, h.z) + 3, h.z); explode(TC.clone(), 11); }
    }
  }
}

const Hazards = {
  storms: [], animals: [], quake: null, wave: null, blaze: null,
  dayOn: false, flood: 0, floodTo: 0, floodUntil: 0, nid: 0, townVer: 0, mend: 0,
  stormT: 0, disT: 0, fxT: 0, hitT: 0, beastT: 0, bldT: 0, mana: 0,

  // once, at the start of a battle
  init() {
    this.dayOn = natureOf('day') > 0; this.stormT = rnd(50, 90); this.disT = rnd(80, 130);
    if (!NATURE_ON) return;
    for (const s of TERRAIN) if (s[0] === 'storm') { const p = LL(s[1], s[2]); this.addStorm('zone', p.x, p.z, clamp(s[4] || 3, 1, 10), { r: Math.max(60, s[3]), perm: true, k: 1 }); }
  },
  addStorm(kind, x, z, level, o) {
    const s = Object.assign({ id: ++this.nid, kind, name: kind === 'hurricane' ? STORM_NAMES[Math.floor(Math.random() * STORM_NAMES.length)] : kind === 'tornado' ? 'Tornado' : 'Permanent storm', x, z, level,
      r: kind === 'tornado' ? 22 + level * 5 : 460 + level * 95, vx: 0, vz: 0, k: 0, t: 0, life: 1e9, fl: 0, perm: false, rolls: new Map() }, o || {});
    this.storms.push(s); return s;
  },
  // somewhere worth hitting: usually near a player, so that somebody sees it
  place(land) {
    let list = POINTS.filter(p => !land || !p.sea); if (!list.length) list = POINTS; const pl = players.filter(p => p.unit), u = pl.length && Math.random() < 0.65 ? pl[Math.floor(Math.random() * pl.length)].unit.pos : null;
    if (!list.length) return null;
    if (u) { const near = list.filter(p => hdist(p, u) < 2200); if (near.length) return near[Math.floor(Math.random() * near.length)]; }
    return list[Math.floor(Math.random() * list.length)];
  },
  pickLevel() { const w = [8, 12, 16, 16, 15, 12, 9, 6, 4, 2], up = natureOf('storms') > 1 ? 2 : 0; let r = Math.random() * 100, i = 0; while (i < 9 && (r -= w[i]) > 0) i++; return Math.min(10, i + 1 + up); },

  // ---- starting things off. Each returns true if there was somewhere for it to happen.
  hurricane(level, tgt) {
    level = level || this.pickLevel(); tgt = tgt || this.place(false); if (!tgt) return false;
    let x = 0, z = 0, ok = false;
    for (let i = 0; i < 60 && !ok; i++) { const a = rnd(0, 6.283), d = rnd(1300, 2300); x = clamp(tgt.x + Math.sin(a) * d, -MAP.x * 0.95, MAP.x * 0.95); z = clamp(tgt.z + Math.cos(a) * d, -MAP.z * 0.95, MAP.z * 0.95); ok = sdf(x, z) < -150; }
    const a = Math.atan2(tgt.x - x, tgt.z - z) + rnd(-0.15, 0.15), sp = rnd(17, 25);
    const s = this.addStorm('hurricane', x, z, level, { vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, life: Math.max(120, Math.hypot(tgt.x - x, tgt.z - z) * 1.7 / sp) });
    Out.banner(-1, `Hurricane ${s.name}`, `Level ${level}: ${STORM_TEXT[level]}. Track it on your map.`); say(-1, `STORM WARNING: Hurricane ${s.name}, level ${level} of 10, is heading for ${tgt.name || 'the battlefield'}.`, 'bad'); return true;
  },
  tornado(level, tgt) {
    level = level || clamp(Math.round(rnd(2, 8)), 1, 10); tgt = tgt || this.place(true); if (!tgt) return false;
    const a = rnd(0, 6.283), x = tgt.x + Math.sin(a) * 420, z = tgt.z + Math.cos(a) * 420, sp = rnd(13, 19), h = a + Math.PI + rnd(-0.3, 0.3);
    this.addStorm('tornado', x, z, level, { vx: Math.sin(h) * sp, vz: Math.cos(h) * sp, life: rnd(50, 75) });
    say(-1, `TORNADO near ${tgt.name || 'you'}! Level ${level}. Get out of its way.`, 'bad'); return true;
  },
  earthquake(level, tgt) {
    tgt = tgt || this.place(true); if (!tgt || this.quake) return false;
    const mag = level || clamp(rnd(5, 9), 1, 10); this.quake = { x: tgt.x + rnd(-250, 250), z: tgt.z + rnd(-250, 250), r: 500 + mag * 90, mag, t: 0, life: 9, tick: 0 };
    Out.banner(-1, 'Earthquake!', `Magnitude ${mag.toFixed(1)} near ${tgt.name || 'you'}`); say(-1, `EARTHQUAKE, magnitude ${mag.toFixed(1)}, near ${tgt.name || 'you'}!`, 'bad');
    return true;
  },
  tsunami(level, tgt) {
    if (this.wave) return false;
    for (let i = 0; i < 25; i++) {
      const p = tgt || this.place(true); if (!p) return false;
      let x = p.x, z = p.z, n = 0; while (sdf(x, z) > 0 && n++ < 120) { const g = sdGrad(x, z); x -= g[0] * 14; z -= g[1] * 14; }
      if (n >= 120) { tgt = null; continue; }
      const g = sdGrad(x, z); let run = 0; while (run < 1500 && sdf(x - g[0] * (run + 60), z - g[1] * (run + 60)) < -20 && Math.abs(x - g[0] * run) < MAP.x && Math.abs(z - g[1] * run) < MAP.z) run += 40;
      if (run < 400) { tgt = null; continue; }
      const h = level ? 8 + level * 3.4 : rnd(14, 34);
      this.wave = { x: x - g[0] * run, z: z - g[1] * run, dx: g[0], dz: g[1], w: 1100, h, sp: 62, gone: 0, run, end: run + 260 + h * 11, hit: new Set() };
      Out.banner(-1, 'Tsunami!', `A giant wave is heading for ${p.name || 'the coast'}. Get to high ground.`); say(-1, `TSUNAMI WARNING: a wave ${Math.round(h * 3)} feet high is heading for ${p.name || 'the coast'}!`, 'bad'); return true;
    }
    for (let i = 0; i < 40; i++) {                                          // no shore near enough: a giant rogue wave out at sea
      const p = this.place(false) || { x: 0, z: 0 }, a = rnd(0, 6.283), dx = Math.sin(a), dz = Math.cos(a), h = level ? 8 + level * 3.4 : rnd(14, 34); if (sdf(p.x, p.z) > -150 || sdf(p.x - dx * 900, p.z - dz * 900) > -60) continue;
      this.wave = { x: p.x - dx * 900, z: p.z - dz * 900, dx, dz, w: 900, h, sp: 62, gone: 0, run: 900, end: 1900, hit: new Set() };
      Out.banner(-1, 'Rogue wave!', `A giant wave is heading for ${p.name || 'the fleet'}`); say(-1, `A rogue wave ${Math.round(h * 3)} feet high is heading for ${p.name || 'the fleet'}!`, 'bad'); return true;
    }
    return false;
  },
  floodNow(level) {
    if (this.floodTo) return false;
    this.floodTo = level ? 1 + level * 0.7 : rnd(3, 6.5); this.floodUntil = time + 55;
    Out.banner(-1, 'Flood!', 'The water is rising over the low ground. Drive uphill.'); say(-1, 'FLOOD: the water is rising over the low ground near the coast.', 'bad'); return true;
  },
  wildfire(level, tgt) {
    for (let i = 0; i < 40; i++) {
      const p = tgt || this.place(true); if (!p) return false;
      const a = rnd(0, 6.283), d = rnd(150, 420), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (sdf(x, z) < 60) continue;
      if (i < 25 && forestAt(x, z) < 0.25) continue;
      this.blaze = { until: time + 50 + (level || 5) * 5, max: 8 + (level || 5) * 2, next: 0, name: p.name }; this.light(x, z);
      say(-1, `WILDFIRE near ${p.name || 'you'}! It spreads quickly through the woods.`, 'bad'); return true;
    }
    return false;
  },
  light(x, z) { fires.push({ x, z, r: 27, dps: 32, until: time + rnd(20, 30), team: -9, owner: null, pl: null, wild: 1 }); hurtTowns(x, z, 22, 400); },
  // the Battle setup page can set one off on purpose (single player)
  summon(kind, level, at) {
    if (!NATURE_ON) return false;
    const spot = at ? { x: at.x, z: at.z, name: '' } : null;
    return kind === 'hurricane' ? this.hurricane(level, spot) : kind === 'tornado' ? this.tornado(level, spot) : kind === 'earthquake' ? this.earthquake(level, spot) : kind === 'tsunami' ? this.tsunami(level, spot)
      : kind === 'flood' ? this.floodNow(level) : kind === 'wildfire' ? this.wildfire(level, spot) : false;
  },

  // ---- every step of the battle
  tick(dt) {
    if (!this.mana) { this.mana = 1; this.init(); }
    if (!NATURE_ON) return;
    World.dim = 1 - 0.25 * nightK();
    const st = natureOf('storms'), di = natureOf('disasters');
    if (st && !this.storms.some(s => s.kind === 'hurricane')) { this.stormT -= dt * st; if (this.stormT <= 0) { this.stormT = rnd(110, 190); this.hurricane(); } }
    if (di) { this.disT -= dt * di; if (this.disT <= 0) { this.disT = rnd(75, 130); const list = [this.tornado, this.earthquake, this.tsunami, this.floodNow, this.wildfire]; list[Math.floor(Math.random() * list.length)].call(this); } }
    this.tickStorms(dt); this.tickQuake(dt); this.tickWave(dt); this.tickFlood(dt); this.tickBlaze(dt); this.tickBeasts(dt); this.tickBuildings(dt); this.bump();
  },

  tickStorms(dt) {
    this.hitT -= dt; const hit = this.hitT <= 0; if (hit) this.hitT = 0.5;
    for (let i = this.storms.length - 1; i >= 0; i--) {
      const s = this.storms[i]; s.t += dt;
      const going = s.perm || s.t < s.life || s.fl > 0; s.k = clamp(s.k + (going ? dt / 8 : -dt / 8), 0, 1); if (!going && s.k <= 0) { this.storms.splice(i, 1); say(-1, s.kind === 'tornado' ? 'The tornado has blown itself out.' : `Hurricane ${s.name} has blown itself out.`); continue; }
      if (!s.fl) {
        if (s.kind === 'tornado') { const a = Math.sin(s.t * 0.5 + s.id) * 0.5 * dt, c = Math.cos(a), q = Math.sin(a), vx = s.vx * c - s.vz * q; s.vz = s.vx * q + s.vz * c; s.vx = vx; }
        s.x += s.vx * dt; s.z += s.vz * dt;
        if (Math.abs(s.x) > MAP.x) { s.vx = -s.vx; s.x = clamp(s.x, -MAP.x, MAP.x); } if (Math.abs(s.z) > MAP.z) { s.vz = -s.vz; s.z = clamp(s.z, -MAP.z, MAP.z); }
      }
      this.wind(s, dt); if (s.level >= 10 && s.kind !== 'tornado') this.megaFlood(s, dt);
      if (hit && s.k > 0.4) this.stormHits(s, 0.5);
    }
  },
  // planes are thrown about, and a tornado drags in whatever is near it
  wind(s, dt) {
    const tw = s.kind === 'tornado', R = tw ? s.r * 2.6 : s.r;
    for (const u of units) {
      const d = u.def; if (d.domain === 'bld' || d.domain === 'sea' || (!tw && d.domain !== 'air') || u.takeoff) continue;
      const dx = u.pos.x - s.x, dz = u.pos.z - s.z, dd = Math.hypot(dx, dz) || 1; if (dd > R || (tw && u.pos.y - ground(u.pos.x, u.pos.z) > 260)) continue;
      const f = s.k * s.level * dt * (tw ? 1.7 * (1 - dd / R) : 1.1), nx = dx / dd, nz = dz / dd, heavy = d.armor ? 0.45 : 1;
      const px = u.pos.x + (nz * f - (tw ? nx * f * 0.8 : 0)) * heavy, pz = u.pos.z + (-nx * f - (tw ? nz * f * 0.8 : 0)) * heavy;
      if (d.domain === 'land' && sdf(px, pz) < 5) continue;
      u.pos.x = px; u.pos.z = pz; if (d.domain === 'land') { u.pos.y = terrainH(px, pz); if (tw && dd < s.r) u.yaw += dt * 2.5 * heavy; }
    }
  },
  stormHits(s, dt) {
    const L = s.level, tw = s.kind === 'tornado';
    for (const u of units.slice()) {
      if (u.dead) continue; const d = u.def, dom = d.domain, dd = Math.hypot(u.pos.x - s.x, u.pos.z - s.z); if (dd > s.r + (tw ? d.radius : 0)) continue;
      if (tw) {
        if (u.pos.y - ground(u.pos.x, u.pos.z) > 260) continue;
        if (u.ctrl && time - (u.windMsg || -99) > 6) { u.windMsg = time; tellU(u, 'You are inside the tornado!', 'bad'); }
        damage(u, L * (dom === 'bld' ? 9 : d.armor ? 7 : 12) * dt, null, null, true); continue;
      }
      if (u.ctrl && s.warned !== u.id) { s.warned = u.id; tellU(u, s.perm ? `You are sailing into a permanent storm, level ${L}: ${STORM_TEXT[L]}.` : `You are inside Hurricane ${s.name}, level ${L}: ${STORM_TEXT[L]}.`, 'bad'); }
      if (dom === 'sea') {
        if (d.sub && u.dive > 0.5 && L < 10) continue;                       // it is calm down there
        let r = s.rolls.get(u.id);                                             // each ship takes her chances once in each storm
        if (!r) { r = { at: Math.random() < sinkChance(d, L) ? time + rnd(4, 22) : 1e9 }; s.rolls.set(u.id, r); }
        if (time > r.at) { if (u.ctrl) tellU(u, `The storm has sunk the ${d.name}!`, 'bad'); else if (d.role !== 'raft') say(u.team, `The ${d.name} has gone down in the storm.`, 'bad'); kill(u, null, null); continue; }
        if (L >= shipClass(d) && u.hp > u.maxHp * 0.4) damage(u, u.maxHp * 0.004 * (L - shipClass(d) + 1) * dt * 2, null, null, true);
      } else if (dom === 'air') { if (L >= 7 && !u.takeoff && u.pos.y < 420) damage(u, (L - 6) * 5 * dt, null, null, true); }
      else if (dom === 'land') { if (L >= 6 && !(u.hp < 15 && d.role === 'pilot')) damage(u, (L - 5) * (d.armor ? 1.5 : 4) * dt, null, null, true); }
      else if (L >= 8 && d.model !== 'hq') damage(u, (L - 7) * 9 * dt, null, null, true);
    }
    if (tw) hurtTowns(s.x, s.z, s.r, L * 26, false); else if (L >= 8 && Math.random() < 0.3) hurtTowns(s.x + rnd(-0.7, 0.7) * s.r, s.z + rnd(-0.7, 0.7) * s.r, 60, 160, true);
  },
  // level 10: inside the storm the sea climbs a mile and a half, stands there, then falls back. Only the headquarters,
  // airport and docks are left (badly damaged), so that a battle can go on afterwards.
  megaFlood(s, dt) {
    s.ft = (s.ft || 0) + dt * (s.k >= 1 ? 1 : 0); const t = s.ft % 170;
    if (t < 20) { s.fl = 0; s.told = 0; return; }
    if (!s.told) { s.told = 1; Out.banner(-1, 'The sea is rising!', s.perm ? 'Everything inside the level 10 storm is about to go under' : `Everything inside Hurricane ${s.name} is about to go under`); say(-1, 'LEVEL 10: the sea is rising a mile and a half inside the storm. Get out of its range!', 'bad'); }
    const q = t - 20; s.fl = q < 30 ? FLOOD_H * Math.pow(q / 30, 2.2) : q < 42 ? FLOOD_H : Math.max(0, FLOOD_H * (1 - (q - 42) / 18)); if (q >= 60) { if (s.fl === 0 && !s.perm) { s.life = Math.min(s.life, s.t); } return; }
    if (this.hitT !== 0.5) return;                                          // twice a second
    const top = World.water + s.fl;
    for (const u of units.slice()) {
      if (u.dead || Math.hypot(u.pos.x - s.x, u.pos.z - s.z) > s.r || (u.def.domain !== 'sea' && u.pos.y > top)) continue;
      if (/^(hq|airport|dock)$/.test(u.def.model)) { u.hp = Math.min(u.hp, u.maxHp * 0.25); continue; }
      if (u.def.domain === 'sea' && s.fl < 12) continue;
      tellU(u, 'The wave has swallowed you!', 'bad'); u.noBlast = true; kill(u, null, null);
    }
    for (const t of TOWNS) for (const h of t.houses) if (h.hp > 0 && Math.hypot(h.x - s.x, h.z - s.z) < s.r && terrainH(h.x, h.z) < top) { h.hp = 0; this.townVer++; }
    for (let i = this.animals.length - 1; i >= 0; i--) { const a = this.animals[i]; if (!ANIMALS[a.k].sea && Math.hypot(a.x - s.x, a.z - s.z) < s.r) this.animals.splice(i, 1); }
  },

  tickQuake(dt) {
    const q = this.quake; if (!q) return; q.t += dt;
    if (q.t > q.life) { const near = sdf(q.x, q.z) < 700 && Math.random() < 0.45; this.quake = null; if (near) this.tsunami(0, { x: q.x, z: q.z, name: '' }); return; }
    q.tick -= dt; if (q.tick > 0) return; q.tick = 0.5;
    for (let i = 0; i < 3; i++) { const a = rnd(0, 6.283), d = Math.sqrt(Math.random()) * q.r * 0.7; TC.set(q.x + Math.sin(a) * d, 0, q.z + Math.cos(a) * d); if (sdf(TC.x, TC.z) < 0) continue; TC.y = terrainH(TC.x, TC.z); fx(TC, 0x9a8a6a, 3, 22, 1.6, 4, 0.5); }
    if (Math.random() < 0.5) sfx('boom', TC.set(q.x, ground(q.x, q.z), q.z));
    for (const u of units.slice()) {
      if (u.dead || u.def.domain === 'air' || u.def.domain === 'sea') continue; const dd = Math.hypot(u.pos.x - q.x, u.pos.z - q.z); if (dd > q.r) continue;
      const f = (q.mag - 3) * 0.1 * (1 - dd / q.r * 0.7) / (q.life * 2);
      if (u.def.domain === 'bld') { if (u.def.model !== 'hq') damage(u, u.maxHp * f, null, null, true); } else { damage(u, u.maxHp * f * 0.3, null, null, true); u.speed *= 0.6; }
    }
    hurtTowns(q.x + rnd(-0.5, 0.5) * q.r, q.z + rnd(-0.5, 0.5) * q.r, q.r * 0.35, q.mag * 11);
  },
  tickWave(dt) {
    const w = this.wave; if (!w) return; const m = w.sp * dt; w.x += w.dx * m; w.z += w.dz * m; w.gone += m; if (w.gone > w.end) { this.wave = null; return; }
    const inland = Math.max(0, (w.gone - w.run) / (w.end - w.run)), H = w.h * (1 - inland) * (w.gone < w.run ? 0.45 + 0.55 * Math.pow(w.gone / w.run, 2) : 1);
    w.now = H;
    for (const u of units.slice()) {
      const d = u.def; if (u.dead || w.hit.has(u.id)) continue; const rx = u.pos.x - w.x, rz = u.pos.z - w.z, al = rx * w.dx + rz * w.dz, la = Math.abs(rx * w.dz - rz * w.dx);
      if (al > 14 || al < -45 || la > w.w || (d.sub && u.dive > 0.5) || u.pos.y > World.water + H) continue;
      w.hit.add(u.id);
      if (d.domain === 'sea') { const L = H / 3.6; tellU(u, 'The tsunami hits!', 'bad'); if (Math.random() < sinkChance(d, Math.min(9, L))) kill(u, null, null); else damage(u, H * 7, null, null, true); }
      else if (d.domain === 'air') { tellU(u, 'The wave has pulled you out of the sky!', 'bad'); damage(u, 400, null, null, true); }
      else if (d.model !== 'hq') { tellU(u, 'The tsunami hits!', 'bad'); if (d.domain === 'land') { const px = u.pos.x + w.dx * 35, pz = u.pos.z + w.dz * 35; if (sdf(px, pz) > 20) { u.pos.x = px; u.pos.z = pz; } } damage(u, H * (d.domain === 'bld' ? 22 : 16), null, null, true); }
    }
    for (const t of TOWNS) { const rx = t.x - w.x, rz = t.z - w.z; if (Math.abs(rx * w.dx + rz * w.dz) < 150) for (const h of t.houses) { const al = (h.x - w.x) * w.dx + (h.z - w.z) * w.dz, la = Math.abs((h.x - w.x) * w.dz - (h.z - w.z) * w.dx); if (h.hp > 0 && al < 5 && al > -40 && la < w.w && terrainH(h.x, h.z) < World.water + H) { h.hp = 0; this.townVer++; } } }
  },
  tickFlood(dt) {
    if (this.floodTo && time > this.floodUntil) this.floodTo = 0;
    const surge = this.storms.reduce((m, s) => Math.max(m, s.kind === 'hurricane' ? s.k * Math.max(0, s.level - 6) * 0.7 : 0), 0), want = Math.max(this.floodTo, surge);
    this.flood += clamp(want - this.flood, -dt * 0.3, dt * 0.3); World.surge = this.flood;
    if (this.flood < 0.8) return; this.wetT = (this.wetT || 0) - dt; if (this.wetT > 0) return; this.wetT = 1;
    for (const u of units.slice()) {
      const d = u.def; if (u.dead || d.domain === 'air' || d.domain === 'sea' || d.model === 'hq' || d.model === 'seafort' || d.model === 'dock') continue;
      const deep = World.water - terrainH(u.pos.x, u.pos.z); if (deep < 1.4) continue;
      if (u.ctrl && time - (u.wetMsg || -99) > 6) { u.wetMsg = time; tellU(u, 'You are under water! Drive uphill, away from the sea.', 'bad'); }
      damage(u, d.domain === 'bld' ? u.maxHp * 0.012 : 11, null, null, true);
    }
  },
  tickBlaze(dt) {
    const b = this.blaze; if (!b) return; const mine = fires.filter(f => f.wild);
    if (!mine.length) { this.blaze = null; say(-1, 'The wildfire has burned out.'); return; }
    b.next -= dt; if (b.next > 0) return; b.next = 1.1;
    for (let i = 0; i < 2; i++) { const f = mine[Math.floor(Math.random() * mine.length)]; TC.set(f.x + rnd(-15, 15), ground(f.x, f.z) + 8, f.z + rnd(-15, 15)); fx(TC, 0x2a2622, 7, 34, 4.5, 13, 0.55); fx(TC, 0xff6a18, 4, 13, 0.9, 7, 0.75); }
    if (time > b.until || mine.length >= b.max) return;
    for (let i = 0; i < 6; i++) {
      const f = mine[Math.floor(Math.random() * mine.length)], a = rnd(0, 6.283), d = rnd(34, 50), x = f.x + Math.sin(a) * d, z = f.z + Math.cos(a) * d;
      if (sdf(x, z) < 40 || roughAt(x, z) > 0.6 || mine.some(o => Math.hypot(o.x - x, o.z - z) < 24) || Math.random() > 0.35 + forestAt(x, z) * 1.5 - (World.info.rain ? 0.3 : 0)) continue;
      this.light(x, z); break;
    }
  },

  // ---- animals: a few around each player, gone again when they are left behind
  tickBeasts(dt) {
    const on = natureOf('animals'), A = this.animals; this.beastT -= dt;
    if (this.beastT <= 0) {
      this.beastT = 0.4;
      for (let i = A.length - 1; i >= 0; i--) if (!players.some(p => p.unit && hdist(p.unit.pos, A[i]) < 820)) A.splice(i, 1);
      if (on) for (const pl of players) {
        const u = pl.unit; if (!u || u.dead) continue; const low = u.pos.y - ground(u.pos.x, u.pos.z) < 40;
        const near = A.filter(a => hdist(a, u.pos) < 820), sn = near.filter(a => ANIMALS[a.k].snake).length, lots = players.length > 3 ? 7 : 13;
        if (near.length - sn < lots) { const a = rnd(0, 6.283), d = rnd(140, 620); this.put(null, u.pos.x + Math.sin(a) * d, u.pos.z + Math.cos(a) * d); }
        if (!TH.noSnakes && low && u.def.domain !== 'air' && !u.takeoff && time > 20 && sn < (on > 1 ? 6 : 3) && Math.random() < (on > 1 ? 0.12 : 0.045)) {
          const wet = u.def.domain === 'sea', list = wet ? SNAKES_SEA : SNAKES_LAND, a = u.yaw + rnd(-1.6, 1.6), d = wet ? rnd(190, 300) : rnd(75, 170);
          this.put(list[Math.floor(Math.random() * list.length)], u.pos.x + Math.sin(a) * d, u.pos.z + Math.cos(a) * d);
        }
      }
    }
    for (let i = A.length - 1; i >= 0; i--) { const a = A[i]; if (ANIMALS[a.k].snake) this.slither(a, dt); else this.graze(a, dt); }
  },
  put(k, x, z) {
    if (Math.abs(x) > MAP.x || Math.abs(z) > MAP.z) return null; const d = sdf(x, z), sea = ['dolphin', 'dolphin', 'whale', 'shark', 'turtle'];
    if (!k) { if (d > 35) { if (roughAt(x, z) > 0.6) return null; const l = wildlife(x, z); k = l[Math.floor(Math.random() * l.length)]; } else if (d < -160) k = sea[Math.floor(Math.random() * sea.length)]; else return null; }
    const D = ANIMALS[k]; if (D.snake && !this.canBe(D, d)) return null;
    const a = { id: ++this.nid, k, x, z, yaw: rnd(0, 6.283), t: rnd(0, 5), go: 0, hp: D.hp || 1, bite: 0, tgt: null, v: 0 }; this.animals.push(a); return a;
  },
  canBe(D, d) { return D.sea ? d < -60 : D.wet === 1 ? d < -14 : D.wet ? true : d > 9; },
  move(a, D, sp, dt) { const x = a.x + Math.sin(a.yaw) * sp * dt, z = a.z + Math.cos(a.yaw) * sp * dt; a.v = sp; if (!this.canBe(D, sdf(x, z)) || Math.abs(x) > MAP.x || Math.abs(z) > MAP.z) { a.yaw += 2.2; a.v = 0; return false; } a.x = x; a.z = z; return true; },
  graze(a, dt) {
    const D = ANIMALS[a.k]; a.t -= dt;
    if (a.t <= 0) {
      a.t = rnd(1.5, 5); a.go = D.sea ? 1 : Math.random() < 0.45 ? 0.3 : 0; a.yaw += rnd(-1, 1);
      if (D.flee) for (const u of units) { if (u.def.domain === 'bld' || (u.def.domain === 'air' && u.pos.y - ground(u.pos.x, u.pos.z) > 60)) continue; if (Math.abs(u.pos.x - a.x) < D.flee && Math.abs(u.pos.z - a.z) < D.flee) { a.yaw = Math.atan2(a.x - u.pos.x, a.z - u.pos.z) + rnd(-0.4, 0.4); a.go = 1; a.t = rnd(1, 2.5); break; } }
    } else if (D.flee && a.go < 1 && a.t < 4) { const u = players.find(p => p.unit && hdist(p.unit.pos, a) < D.flee && p.unit.pos.y - ground(a.x, a.z) < 60); if (u) a.t = 0; }
    if (a.go) this.move(a, D, D.sp * a.go, dt); else a.v = 0;
  },
  slither(a, dt) {
    const D = ANIMALS[a.k]; a.t -= dt; if (a.hold > 0) a.hold -= dt;
    if (a.t <= 0) {
      a.t = 0.5; let best = null, bd = D.see;
      for (const u of units) { const d = u.def; if (d.domain === 'bld' || (d.domain === 'air' && (u.pos.y - ground(u.pos.x, u.pos.z) > 8)) || u.chute > 0 || (d.sub && u.dive > 0.5 && !D.wet)) continue; const dd = hdist(u.pos, a); if (dd < bd) { bd = dd; best = u; } }
      if (best && best !== a.tgt && best.ctrl && D.dmg >= 50) tellU(best, `${D.name} nearby! Shoot it or keep moving.`, 'bad');
      a.tgt = best;
    }
    const u = a.tgt; if (!u || u.dead) { a.tgt = null; a.bite = 0; if (Math.random() < dt) a.yaw += rnd(-0.8, 0.8); this.move(a, D, D.sp * 0.35, dt); return; }
    const dx = u.pos.x - a.x, dz = u.pos.z - a.z; a.yaw += clamp(angDiff(Math.atan2(dx, dz), a.yaw), -3 * dt, 3 * dt);
    TB.set(a.x, u.pos.y + (u.def.centerY || 0), a.z);
    if (distToUnit(u, TB) > D.len * 0.25 + 2) { a.bite = Math.max(0, a.bite - dt); this.move(a, D, D.sp, dt); return; }
    a.v = 0; if (u.def.domain === 'land' && Math.abs(u.speed) > 2 && D.len > 8) u.speed *= 1 - Math.min(0.9, dt * 1.5);              // a big one wraps round you and drags
    a.bite -= dt; if (a.bite > 0) return; a.bite = BITE_EVERY;
    tellU(u, `${D.name} bite! -${D.dmg} health. Shoot it or get away.`, 'bad'); fx(TC.set(a.x, u.pos.y + 1.5, a.z), 0xc02018, 0.5, 2.5 + D.len * 0.05, 0.5, 2, 0.8);
    damage(u, D.dmg / (u.cover > 0.35 ? 0.75 : 1), null, null, true);
  },
  hitSnake(a, dmg, pl) {
    a.hp -= dmg; if (a.hp > 0) return; const D = ANIMALS[a.k], i = this.animals.indexOf(a); if (i < 0) return; this.animals.splice(i, 1);
    TB.set(a.x, ground(a.x, a.z) + 1, a.z); fx(TB, 0x8a2018, 1, 3 + D.len * 0.15, 0.7, 2, 0.7);
    if (pl) { pl.money += D.pay; tell(pl, `You got the ${D.name.toLowerCase()}!  +$${D.pay}`, 'gold'); }
  },
  // a shot passing close to a snake hits it (called for every shot in flight)
  shot(p) {
    for (const a of this.animals) {
      const D = ANIMALS[a.k]; if (!D.snake) continue; if (Math.abs(a.x - p.pos.x) > 60 || Math.abs(a.z - p.pos.z) > 60) continue;
      const y = ground(a.x, a.z) + 1, ax = p.prev.x, ay = p.prev.y, az = p.prev.z, bx = p.pos.x - ax, by = p.pos.y - ay, bz = p.pos.z - az, l = bx * bx + by * by + bz * bz || 1;
      const t = clamp(((a.x - ax) * bx + (y - ay) * by + (a.z - az) * bz) / l, 0, 1), r = 2.2 + D.len * 0.2; if (Math.hypot(ax + bx * t - a.x, ay + by * t - y, az + bz * t - a.z) > r) continue;
      this.hitSnake(a, p.dmg, p.pl); return true;
    }
    return false;
  },
  // an explosion: snakes and houses in it
  blast(x, z, r, dmg, pl) {
    for (const a of this.animals.slice()) if (ANIMALS[a.k].snake && Math.hypot(a.x - x, a.z - z) < r + 2) this.hitSnake(a, dmg * 0.7, pl);
    if (TOWNS.length) hurtTowns(x, z, r, dmg);
  },

  // ---- buildings with a job: hospitals mend, barracks train, missile silos shoot (defs.js)
  tickBuildings(dt) {
    this.bldT -= dt; if (this.bldT > 0) return; this.bldT = 1;
    for (const b of units.slice()) {
      const d = b.def; if (d.domain !== 'bld' || b.dead || b.built < 1) continue;
      if (d.heals) { for (const u of units) if (u.team === b.team && u.def.domain !== 'bld' && !u.doomed && u.hp < u.maxHp && hdist(u.pos, b.pos) < d.heals && u.pos.y - b.pos.y < 60) u.hp = Math.min(u.maxHp, u.hp + Math.max(4, u.maxHp * 0.025)); }
      else if (d.trains) { b.trainT = (b.trainT === undefined ? 25 : b.trainT) - 1; if (b.trainT <= 0) { b.trainT = 45; if (units.filter(u => u.team === b.team && u.def.domain !== 'bld').length < teamCap(b.team) + 5) { const id = sideId('troops', b.team); if (id && allowed(id, b.team)) { const q = landSpot(b.pos.x, b.pos.z, 18, 40); spawn(id, b.team, q[0], q[1]); say(b.team, `${DEFS[id].name} trained at the ${d.name}`, 'good'); } } } }
      else if (d.alt && d.alt.kind === 'ggm' && b.cdAlt <= 0) {
        let t = null, bd = d.alt.range; for (const e of units) if (e.team !== b.team && !e.dead && e.def.domain !== 'air' && !PERSON[e.def.role] && !(e.def.sub && e.dive > 0.5) && !(e.def.model === 'hq' && !hqOpen(e.team))) { const dd = hdist(e.pos, b.pos) * (e.def.domain === 'bld' ? 1.5 : 1); if (dd < bd) { bd = dd; t = e; } }
        if (t) fireAlt(b, t.pos, t); else b.cdAlt = 3;
      }
    }
  },
  // a player's vehicle cannot drive through the houses
  bump() {
    for (const pl of players) {
      const u = pl.unit; if (!u || u.dead || u.def.domain !== 'land' || u.chute > 0) continue;
      for (const t of TOWNS) { if (Math.abs(t.x - u.pos.x) > t.r + 20 || Math.abs(t.z - u.pos.z) > t.r + 20) continue; for (const h of t.houses) { if (h.hp <= 0) continue; const dx = u.pos.x - h.x, dz = u.pos.z - h.z, r = 6.5 + Math.min(5, u.def.radius * 0.5), dd = Math.hypot(dx, dz); if (dd < r && dd > 0.01) { u.pos.x = h.x + dx / dd * r; u.pos.z = h.z + dz / dd * r; u.speed *= 0.8; } } }
    }
  },
  // the worst storm over a spot, for the waves and the warnings
  over(x, z) { let b = null; for (const s of this.storms) if (s.kind !== 'tornado' && Math.hypot(x - s.x, z - s.z) < s.r && (!b || s.level > b.level)) b = s; return b; },

  // ---- online: what the screens need to draw all this, and how they take it in
  pack() {
    const r = Math.round, r2 = v => Math.round(v * 100) / 100;
    return { d: this.dayOn ? 1 : 0, s: this.storms.map(s => [s.id, s.kind, s.name, r(s.x), r(s.z), r(s.r), s.level, r2(s.k), r(s.fl), s.perm ? 1 : 0, r2(s.vx), r2(s.vz)]),
      q: this.quake ? [r(this.quake.x), r(this.quake.z), r(this.quake.r), r2(this.quake.mag), r2(this.quake.t)] : 0, w: this.wave ? [r(this.wave.x), r(this.wave.z), r2(this.wave.dx), r2(this.wave.dz), this.wave.w, r2(this.wave.now || 0)] : 0,
      a: this.animals.map(a => [a.id, a.k, r(a.x * 10) / 10, r(a.z * 10) / 10, r2(a.yaw), r(a.v)]), t: TOWNS.map(t => t.houses.reduce((m, h, i) => m + (h.hp > 0 ? 0 : 2 ** i), 0)) };
  },
  unpack(h) {
    this.dayOn = !!h.d; this.storms = h.s.map(a => ({ id: a[0], kind: a[1], name: a[2], x: a[3], z: a[4], r: a[5], level: a[6], k: a[7], fl: a[8], perm: !!a[9], vx: a[10], vz: a[11] }));
    this.quake = h.q ? { x: h.q[0], z: h.q[1], r: h.q[2], mag: h.q[3], t: h.q[4], life: 9 } : null; this.wave = h.w ? { x: h.w[0], z: h.w[1], dx: h.w[2], dz: h.w[3], w: h.w[4], now: h.w[5] } : null;
    const old = new Map(this.animals.map(a => [a.id, a])); this.animals = h.a.map(a => { const o = old.get(a[0]) || { id: a[0], k: a[1], x: a[2], z: a[3] }; o.nx = a[2]; o.nz = a[3]; o.yaw = a[4]; o.v = a[5]; return o; });
    h.t.forEach((m, i) => { const t = TOWNS[i]; if (t) t.houses.forEach((q, j) => { const dead = Math.floor(m / 2 ** j) % 2 === 1; if (dead !== (q.hp <= 0)) { q.hp = dead ? 0 : 300; this.townVer++; } }); });
  }
};
