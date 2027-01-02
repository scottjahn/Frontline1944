'use strict';
// ====================================================================
//  Frontline 1944 - the rules of the battle
//  Everything in here runs without a screen: in the browser for single player, or in Node on a game server.
//  It never touches the page, WebGL or sound. What players should see and hear goes out through Out, and what
//  they do comes in through each player's ctl (see controlUnit).
// ====================================================================
const units = [], projs = [];
let time = 0, uid = 0, battleT = WAR ? WAR.len || 600 : BATTLE_LEN, battleOver = false, raidT = 28, crewT = 6, capT = 0, incomeT = INCOME_PERIOD, frontVer = 0;
let startOwned = TEAMS.map(() => 0);
const teamAI = TEAMS.map(t => ({ budget: 250, timer: t ? 4 + t % 3 : 6 }));
const plots = TEAMS.map(() => []);
// Warlords: each army's score, and headquarters waiting to be rebuilt
const Score = TEAMS.map(() => 0), hqRebuild = [];
// the tiers both armies may field (single player: the tiers the player has unlocked)
const Rules = { tiers: { air: 1, land: 1, sea: 1 }, forces: null };
// wrecks that blow up a while after they were destroyed, and ground left burning by firebombs
const blasts = [], fires = [];
let fireT = 0;
// people out of their vehicles: the computer leaves them alone (and the wreck blasts do too)
const PERSON = { pilot: 1, raft: 1 };
// buildings that come back a minute after they fall (a side's prison)
const rebuilds = [];
const V = () => new THREE.Vector3();
const T1 = V(), T2 = V(), T3 = V(), TA = V(), TB = V(), TC = V();

function fwd(yaw, pitch, out) { const c = Math.cos(pitch); return (out || V()).set(Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c); }
function angDiff(a, b) { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }
function hdist(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }
const SEA_AT = team => !!(TH.seaHome && TH.seaHome[team]);        // a side whose headquarters floats: no airfield, docks or buildings
function seaY() { return SPACE ? 0 : World.water; }              // the level ships sail at (in space there is no sea under them)
function ground(x, z) { return Math.max(terrainH(x, z), World.water); }
function tierOk(id, tiers) { const d = DEFS[id]; return !!d && (d.tier || 1) <= (tiers[d.domain] || 1); }
function has(id) { return tierOk(id, Rules.tiers); }

// -------------------------------------------------------------- what goes out to the players
// The screen (game.js) or the network replaces these. team -1 means everyone; pl is one player.
const Out = {
  fx(pos, color, s0, s1, life, rise, op) { }, sfx(type, pos) { }, nuke(pos) { },
  msg(team, text, cls) { }, tell(pl, text, cls) { }, banner(team, title, sub) { },
  killed(u) { }, died(pl, u) { }, clearWreck(id) { }, hurt(pl) { }, control(pl, u) { },
  over(winner) { }, season(info) { },
  captive(pl, van) { }, freed(pl, how) { }
};
World.onSeason = s => Out.season(s);
function fx(pos, color, s0, s1, life, rise, op) { Out.fx(pos, color, s0, s1, life, rise, op); }
function sfx(type, pos) { Out.sfx(type, pos); }
function explode(pos, size) {
  fx(pos, 0xffd060, size * 0.3, size, 0.35); fx(pos, 0xff6a10, size * 0.2, size * 0.75, 0.55);
  fx(pos, 0x2e2e2e, size * 0.4, size * 1.5, 1.8, 7, 0.6);
  sfx(size > 12 ? 'boom' : 'shell', pos);
}
function splashFx(pos, size) { if (SPACE) return; TC.set(pos.x, World.water, pos.z); fx(TC, 0xffffff, size * 0.25, size, 0.7, 9, 0.75); sfx('splash', pos); }
function say(team, text, cls) { Out.msg(team, text, cls); }
function tell(pl, text, cls) { if (pl) Out.tell(pl, text, cls); }
function tellU(u, text, cls) { if (u && u.ctrl) Out.tell(u.ctrl, text, cls); }
// everyone but one side (with two sides: the enemy)
function foesOf(team) { return TEAMS.filter(t => t !== team); }
function sayFoes(team, text, cls) { for (const t of foesOf(team)) say(t, text, cls); }
// Warlords: what an army is called in messages, its player's name if a person leads it
function lord(t) { if (TH.world) return TH.countries[t]; if (SKIRMISH) return `the ${SIDE_PL[t]}`; const p = players.find(q => q.team === t); return p ? `${p.name} (${TEAM_NAME[t]})` : `the ${TEAM_NAME[t]} warlord`; }

// -------------------------------------------------------------- players
// A player is a person in the battle: their side, the vehicle they command (if any), their war chest and the
// controls they are holding. Units without a player are flown, driven and sailed by the computer.
const players = [];
function blankStats() { return { kills: 0, defect: 0, caps: 0, credits: 0, killCr: 0, capCr: 0 }; }
function blankCtl() { return { w: false, s: false, a: false, d: false, e: false, q: false, fire: false, alt: false, w3: false, w4: false, yaw: 0, aimDir: V().set(0, 0, 1), aimPoint: V(), lock: null, glock: null }; }
let playerId = 0;
function addPlayer(team, o) {
  o = o || {};
  const pl = { id: ++playerId, name: o.name || 'Player', team, unit: null, money: 600, deployCd: 0, hqMsgT: -99,
    tiers: o.tiers || Rules.tiers, stats: blankStats(), ctl: blankCtl() };
  players.push(pl); return pl;
}
function removePlayer(pl) {
  const i = players.indexOf(pl); if (i >= 0) players.splice(i, 1);
  if (pl.unit && pl.unit.ctrl === pl) pl.unit.ctrl = null;
  pl.unit = null;
}
function teamPlayers(team) { return players.filter(p => p.team === team); }

// -------------------------------------------------------------- units
function spawn(id, team, x, z, o) {
  o = o || {}; const d = DEFS[id];
  const u = {
    id: ++uid, def: d, team, hp: d.hp, maxHp: d.hp, pos: V(), prev: V(), vel: V(), steer: V(),
    yaw: o.yaw !== undefined ? o.yaw : FACE[team] * Math.PI / 2, pitch: 0, roll: 0, speed: 0,
    throttle: 0, turnIn: 0, throttleT: 1, aimYaw: 0, cdGun: rnd(0, 1), cdAlt: rnd(1, 4), cdAA: 0, cd3: rnd(8, 30), cd4: rnd(8, 30), camo: '',
    target: null, aaTarget: null, thinkT: rnd(0, 0.6), aaT: rnd(0, 0.5), breakT: 0, breakPt: V(), patrol: null,
    bombQ: 0, bombT: 0, dead: false, built: o.build ? 0 : 1, raid: !!o.raid, ctrl: null,
    dive: 0, diveT: 0, cdDC: rnd(0, 2), takeoff: false, hv: V(), mine: false, cargo: null, chute: 0
  };
  u.aimYaw = u.yaw;
  if (d.role === 'bomber' && d.alt && d.alt.kind === 'bomb' && Math.random() < 0.25) u.altW = makeOrdnance(d, ['cluster', 'fire', 'heavy'][Math.floor(Math.random() * 3)]);
  if (d.domain === 'air') { u.pos.set(x, o.alt || 140, z); u.speed = d.speed; }
  else if (d.domain === 'sea') u.pos.set(x, seaY(), z);
  else u.pos.set(x, d.model === 'seafort' || (d.model === 'hq' && SEA_AT(team) && !TH.story) ? 0 : terrainH(x, z), z);
  u.prev.copy(u.pos);
  fwd(u.yaw, 0, u.steer);
  units.push(u);
  return u;
}
function airportOf(team) { for (const u of units) if (u.def.model === 'airport' && u.team === team) return u; return null; }
// aircraft start on the airport runway, ground units at the base, ships off the dock
// ---- campaign geometry: capture points, objectives and the front line ----
// the first point from a team's home side that it does not hold: that is where it attacks. null = it holds the whole lane
function reach(team, lane) {
  if (team === ALLY) { for (let c = 0; c < COLS; c++) if (PT(c, lane).owner !== ALLY) return PT(c, lane); }
  else for (let c = COLS - 1; c >= 0; c--) if (PT(c, lane).owner !== AXIS) return PT(c, lane);
  return null;
}
// unit vector from a place in a lane back toward that team's own rear
function behind(team, lane, col) {
  const N = NODE[lane], a = N[col + 1], b = N[team === ALLY ? col : col + 2], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return [(b.x - a.x) / l, (b.z - a.z) / l];
}
// where a side falls back to when it holds nothing in a lane. The Allies have no foothold across the water
// then: their ground forces have to land at the first point of the chain.
function homeSpot(team, lane) {
  if (lane !== SEA_LANE && team === ALLY) { const p = PT(0, lane); return { x: p.x, z: p.z, lane, col: 0 }; }
  const n = NODE[lane][team === ALLY ? 0 : COLS + 1]; return { x: n.x, z: n.z, lane, col: team === ALLY ? 0 : COLS - 1 };
}
// where a team musters in a lane: its foremost held point (no further forward than column `col`, if given)
function stage(team, lane, col) {
  const s = team === ALLY ? 1 : -1, o = reach(team, lane);
  let c = o ? o.col - s : (team === ALLY ? COLS - 1 : 0);
  if (col !== undefined) c = team === ALLY ? Math.min(c, col) : Math.max(c, col);
  for (; c >= 0 && c < COLS; c -= s) if (PT(c, lane).owner === team) return PT(c, lane);
  return homeSpot(team, lane);
}
// position along a lane's chain of places; idx may be fractional (0 = Allied home ... COLS + 1 = Axis home)
function lanePos(l, idx) {
  const N = NODE[l], i = clamp(Math.floor(idx), 0, N.length - 2), t = idx - i;
  return { x: lerp(N[i].x, N[i + 1].x, t), z: lerp(N[i].z, N[i + 1].z, t) };
}
// the front in a lane lies half way between the foremost Allied point and the foremost Axis point
function frontIdx(lane) {
  let a = -1, b = COLS;
  for (let c = 0; c < COLS; c++) { const o = PT(c, lane).owner; if (o === ALLY) a = Math.max(a, c); else if (o === AXIS) b = Math.min(b, c); }
  return clamp((a + b + 2) / 2, 0.5, COLS + 0.5);
}
function frontPos(lane) { return lanePos(lane, frontIdx(lane)); }
// the front line as a path: from out at sea, through each lane's front, to deep inland
function frontPath() {
  const f0 = frontPos(0), f1 = frontPos(1), f2 = frontPos(2), ext = (a, b) => { const l = Math.hypot(a.x - b.x, a.z - b.z) || 1; return [a.x + (a.x - b.x) / l * 900, a.z + (a.z - b.z) / l * 900]; };
  return [ext(f2, f1), [f2.x, f2.z], [f1.x, f1.z], [f0.x, f0.z], ext(f0, f1)];
}
// a point can only be taken by the side that already holds its neighbour (or its own home edge): no leap-frogging
function canCap(p, team) {
  if (WAR) return p.home === team || (p.open && p.open.includes(team)) || p.from.some(i => POINTS[i].owner === team);    // Warlords: next to a point it holds
  if (p.eng) return team === ALLY ? (p.col === 0 || ENG[p.col - 1].owner === ALLY) : (p.col === ENG.length - 1 ? calaisHeld() : ENG[p.col + 1].owner === AXIS);
  return team === ALLY ? (p.col === 0 || PT(p.col - 1, p.lane).owner === ALLY) : (p.col === COLS - 1 || PT(p.col + 1, p.lane).owner === AXIS);
}
// ---- the Allied homeland: the Axis can only invade while they hold the invasion point (Calais / Wake)
function invasionOpen() { return PT(INVADE.col, INVADE.lane).owner === AXIS; }
const calaisHeld = invasionOpen;
// the next English point a side has to take (Allies work outward from home, the Axis inland from Dover); null = it holds them all
function engObjective(team) {
  if (team === ALLY) { for (const p of ENG) if (p.owner !== ALLY) return p; }
  else for (let c = ENG.length - 1; c >= 0; c--) if (ENG[c].owner !== AXIS) return ENG[c];
  return null;
}
// where the Allies muster in England: the last point they still hold before the fighting, or the home base
function engStage() {
  const o = engObjective(ALLY); if (!o) return ENG[ENG.length - 1];
  return o.col > 0 ? ENG[o.col - 1] : { x: BASE[ALLY].x + FACE[ALLY] * 260, z: BASE[ALLY].z, lane: ENG_LANE, col: 0 };
}
function engThreat() { return ENG.some(p => p.owner !== ALLY) || units.some(u => u.team === AXIS && u.def.domain === 'land' && u.lane === ENG_LANE); }
function beachNear(x, z) {             // downhill from a place to the nearest shore; n points inland
  let g = 0; while (sdf(x, z) > 0 && g++ < 400) { const n = sdGrad(x, z); x -= n[0] * 10; z -= n[1] * 10; }
  return softShore(x, z);
}
// the nearest stretch of shore that isn't a cliff, looking both ways along the coast from a spot on it
function softShore(x, z) {
  const out = { x, z, n: sdGrad(x, z) }; if (cliffAt(x, z) < 0.25) return out;
  for (const s of [1, -1]) {
    let px = x, pz = z;
    for (let i = 0; i < 70; i++) {
      const n = sdGrad(px, pz); px += -n[1] * s * 20; pz += n[0] * s * 20;
      const d = sdf(px, pz), m = sdGrad(px, pz); px -= m[0] * d; pz -= m[1] * d;
      if (Math.abs(px) > MAP.x || Math.abs(pz) > MAP.z) break;
      if (cliffAt(px, pz) < 0.2) { if (out.run === undefined || i < out.run) { out.x = px; out.z = pz; out.n = sdGrad(px, pz); out.run = i; } break; }
    }
  }
  return out;
}
// landing craft carry Axis ground forces from the invasion point to the beaches of the Allied homeland
function ferry(ids) {
  const src = PT(INVADE.col, INVADE.lane), dst = ENG[ENG.length - 1];
  const u = sealift(AXIS, ids, dst, INVADE.fromSea ? null : src);
  say(ALLY, `WARNING: ${TEAM_NAME[AXIS]} landing craft are ${INVADE.fromSea ? 'closing on' : 'crossing from ' + src.name + ' to'} ${dst.name}!`, 'bad');
  return u;
}
// ---- island warfare (the Pacific): ground forces cannot drive from one island to the next, so they go ashore
// on a beach of the island they are attacking. The beach faces the way the landing comes from.
function beachhead(o, from) {
  let dx = from.x - o.x, dz = from.z - o.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  let x = o.x, z = o.z, g = 0;
  while (sdf(x, z) > 0 && g++ < 400) { x += dx * 10; z += dz * 10; }
  if (cliffAt(x, z) > 0.25) { const b = softShore(x, z); return { x: b.x + b.n[0] * 90, z: b.z + b.n[1] * 90 }; }
  return { x: x - dx * 110, z: z - dz * 110 };
}
// where ground forces of a lane enter the fight: p = the spot, assault = landing on an enemy island, o = what they attack
function landZone(team, lane, col) {
  const sp = stage(team, lane, col);
  if (!TH.islands) return { p: sp };
  const o = reach(team, lane) || (team === ALLY ? { x: BASE[AXIS].x, z: BASE[AXIS].z, lane, col: COLS - 1 } : null);
  if (!o) return { p: sp };
  const held = sp.owner === team;
  // the computer sends a third of its ground forces to stiffen the island it already holds; the player
  // lands when they pick a sector the Allies do not hold yet
  const assault = !held || (col === undefined ? Math.random() < 0.65 : !POINTS.some(p => secOf(p) === col && p.owner === team));
  if (!assault || (held && islandOf(sp.x, sp.z) === islandOf(o.x, o.z))) return { p: sp };
  const b = beachhead(o, held ? sp : NODE[lane][team === ALLY ? 0 : COLS + 1]);
  return { p: { x: b.x, z: b.z, lane, col: o.col }, assault: true, o };
}
// a headquarters can only be hurt once the enemy holds every other capture point on the map (homeland included)
function hqLeft(team) { return WAR ? ownedBy(team) : POINTS.filter(p => p.owner !== 1 - team).length; }
function hqOpen(team) { return hqLeft(team) === 0; }
function ownedBy(team) { return POINTS.filter(p => p.owner === team).length; }
function allyOwned() { return ownedBy(ALLY); }
// a random spot on dry land (or in deep water) between r0 and r1 from a centre, preferring the side given by bv
function landSpot(cx, cz, r0, r1, bv) {
  for (let i = 0; i < 30; i++) {
    const a = rnd(0, 6.283), r = rnd(r0, r1); let dx = Math.sin(a) * r, dz = Math.cos(a) * r;
    if (bv && i < 16 && dx * bv[0] + dz * bv[1] < 0) { dx = -dx; dz = -dz; }
    if (sdf(cx + dx, cz + dz) > 45) return [cx + dx, cz + dz];
  }
  return [cx, cz];
}
function seaSpot(cx, cz, r0, r1, bv) {
  for (let i = 0; i < 30; i++) {
    const a = rnd(0, 6.283), r = rnd(r0, r1); let dx = Math.sin(a) * r, dz = Math.cos(a) * r;
    if (bv && i < 16 && dx * bv[0] + dz * bv[1] < 0) { dx = -dx; dz = -dz; }
    if (sdf(cx + dx, cz + dz) < -150) return [cx + dx, cz + dz];
  }
  return [cx, cz];
}
const NV = { x: 0, z: 0 };
function carrierOf(team, near, maxD) {
  let best = null, bd = maxD;
  for (const u of units) if (u.team === team && u.def.role === 'carrier' && !u.ctrl) { const dd = Math.hypot(u.pos.x - near.x, u.pos.z - near.z); if (dd < bd) { bd = dd; best = u; } }
  return best;
}
// catapult an aircraft off a carrier's flight deck
function deckLaunch(id, c, slot) {
  const d = DEFS[id], y = c.yaw, k = c.def.len * 0.3 - (slot || 0) * 16;
  const u = spawn(id, c.team, c.pos.x + Math.sin(y) * k, c.pos.z + Math.cos(y) * k, { alt: c.pos.y + 6.6 + (d.gear || 1.6), yaw: y });
  u.speed = d.heli ? 0 : d.speed * 0.7; u.pitch = 0.12; fwd(y, 0.22, u.steer);
  u.breakT = 5; u.breakPt.set(c.pos.x + Math.sin(y) * 900, 170, c.pos.z + Math.cos(y) * 900);
  TC.copy(u.pos); fx(TC, 0xffffff, 1, 5, 0.6, 2, 0.5);
  return u;
}
function launchWing(c) {
  const own = c.def.wing || TH.wing;
  let ids = (own || ['p38', 'mustang', 'spitfire']).map(i => sideId(i, c.team)).filter(i => i && has(i));
  if (!ids.length) ids = [sideId((TH.basic || { air: 'spitfire' }).air, c.team)];
  let n = 0; for (const u of units) if (u.wingOf === c) n++;
  if (n >= 4) { tellU(c, 'The whole air wing is already airborne.'); return false; }
  const k = Math.min(2, 4 - n);
  c.wingN = c.wingN || 0; const up = [];
  for (let i = 0; i < k; i++) { const id = c.def.wing ? ids[c.wingN++ % ids.length] : ids[0]; deckLaunch(id, c, i).wingOf = c; up.push(DEFS[id].name); }   // a mixed air group takes turns
  say(c.team, `${c.def.name} launched ${up.length > 1 && up[0] === up[1] ? '2 ' + up[0] + 's' : up.join(' and ')}`, 'good');
  return true;
}
// Where things enter the battle. Combat units arrive just behind their side's front (or behind sector `col` when a
// player picks one); supply vehicles work from the home base. Aircraft use the home runway, a carrier deck, or arrive airborne.
function spawnAt(id, team, col) {
  if (WAR) return warSpawn(id, team, col);
  const d = DEFS[id], b = BASE[team], s = team === ALLY ? 1 : -1, f = FACE[team], ap = AIRPORT[team], rear = !!NONCOMBAT[d.role];
  if (d.domain === 'air') {
    if (rear || col === -1) {             // supply flights, and anyone deploying in the homeland, use the home runway
      if (!airportOf(team)) return spawn(id, team, clamp(ap.x - f * 900, -MAP.x, MAP.x), ap.z + rnd(-200, 200), { alt: 160 + rnd(0, 40) });   // airfield lost: fly in from the rear
      if (d.heli) { const x = ap.x + 62 + rnd(-6, 6), z = ap.z - 29 + rnd(-6, 6); return spawn(id, team, x, z, { alt: terrainH(x, z) + 2.3 }); }
      const x = ap.x - f * 150, z = ap.z + rnd(-7, 7);
      const u = spawn(id, team, x, z, { alt: terrainH(x, z) + (d.gear || 1.5), yaw: f * Math.PI / 2 }); u.takeoff = true; u.speed = 0; return u;
    }
    const sp = stage(team, col === undefined ? Math.floor(Math.random() * LANES) : 1, col);
    if (col !== undefined) { const c = carrierOf(team, sp, 3200); if (c) return deckLaunch(id, c, 0); }
    const bv = behind(team, sp.lane, sp.col), r = rnd(900, 1500);
    const x = clamp(sp.x + bv[0] * r + rnd(-300, 300), -MAP.x, MAP.x), z = clamp(sp.z + bv[1] * r + rnd(-300, 300), -MAP.z, MAP.z);
    return spawn(id, team, x, z, { alt: d.heli ? ground(x, z) + 60 : 170 + rnd(0, 40), yaw: Math.atan2(sp.x - x, sp.z - z) });
  }
  if (d.domain === 'land') {
    if (rear) { const q = landSpot(b.x + f * 190, b.z, 0, 110); return spawn(id, team, q[0], q[1]); }
    let lane = Math.random() < 0.5 ? 0 : 1, sp = col === -1 ? engStage() : stage(team, lane, col);
    if (col === -1) lane = ENG_LANE;
    else if (col !== undefined) { const o = stage(team, 1 - lane, col); if ((o.col - sp.col) * s > 0) { sp = o; lane = 1 - lane; } }
    if (col !== -1) {
      const lz = landZone(team, lane, col);
      if (lz.assault) {                   // amphibious landing on the beach of the island under attack
        const q = landSpot(lz.p.x, lz.p.z, 0, 70), u = spawn(id, team, q[0], q[1], { yaw: Math.atan2(lz.o.x - q[0], lz.o.z - q[1]) });
        u.lane = lane; u.landedAt = lz.o; TC.set(q[0], World.water, q[1]); splashFx(TC, 8); return u;
      }
    }
    const bv = behind(team, sp.lane, sp.col), q = landSpot(sp.x, sp.z, 50, 160, bv);
    const u = spawn(id, team, q[0], q[1], { yaw: Math.atan2(-bv[0], -bv[1]) }); u.lane = lane; return u;
  }
  if (rear) { const P = HOME[team].port, q = seaSpot(P.x, P.z, 0, 160); return spawn(id, team, q[0], q[1], { yaw: HOME[team].dockYaw }); }
  const sp = stage(team, SEA_LANE, col), bv = behind(team, sp.lane, sp.col), q = seaSpot(sp.x, sp.z, 120, 380, bv);
  return spawn(id, team, q[0], q[1], { yaw: Math.atan2(-bv[0], -bv[1]) });
}
// Warlords: at the army's base, or at a point it holds (`at`, a point index; -1 = the base). The computer sometimes
// sends new forces to the held point closest to what it is attacking.
function warSpawn(id, team, at) {
  const d = DEFS[id], b = BASE[team], ap = AIRPORT[team], f = FACE[team], rear = !!NONCOMBAT[d.role], l = Math.hypot(b.x, b.z) || 1;
  const cx = -b.x / l, cz = -b.z / l, inYaw = Math.atan2(cx, cz);          // the way to the middle of the map
  let p = at >= 0 && POINTS[at] && POINTS[at].owner === team ? POINTS[at] : null;
  if (!p && at === undefined && !rear) p = warStage(team, d.domain);
  if (p && (d.domain === 'sea') !== p.sea && d.domain !== 'air') p = null;
  if (d.domain === 'air') {
    if (at !== undefined && !rear) { const c = carrierOf(team, p || b, 2600); if (c) return deckLaunch(id, c, 0); }
    if (rear || !p) {
      if (!airportOf(team)) return spawn(id, team, clamp(b.x - cx * 700 + rnd(-250, 250), -MAP.x, MAP.x), clamp(b.z - cz * 700 + rnd(-250, 250), -MAP.z, MAP.z), { alt: 160 + rnd(0, 40), yaw: inYaw });
      if (d.heli) { const x = ap.x + 62 + rnd(-6, 6), z = ap.z - 29 + rnd(-6, 6); return spawn(id, team, x, z, { alt: terrainH(x, z) + 2.3 }); }
      const x = ap.x - f * 150, z = ap.z + rnd(-7, 7);
      const u = spawn(id, team, x, z, { alt: terrainH(x, z) + (d.gear || 1.5), yaw: f * Math.PI / 2 }); u.takeoff = true; u.speed = 0; return u;
    }
    let bx = b.x - p.x, bz = b.z - p.z; const bl = Math.hypot(bx, bz) || 1, r = rnd(600, 1000); bx /= bl; bz /= bl;
    const x = clamp(p.x + bx * r + rnd(-200, 200), -MAP.x, MAP.x), z = clamp(p.z + bz * r + rnd(-200, 200), -MAP.z, MAP.z);
    return spawn(id, team, x, z, { alt: d.heli ? ground(x, z) + 60 : 170 + rnd(0, 40), yaw: Math.atan2(p.x - x, p.z - z) });
  }
  if (d.domain === 'land') {
    if (!p && SEA_AT(team)) return landingRun(team, [id], POINTS[at] || landGoal(team), at !== undefined);
    const q = rear ? landSpot(b.x + cx * 120, b.z + cz * 120, 0, 90) : p ? landSpot(p.x, p.z, 50, 160) : landSpot(b.x + cx * 260, b.z + cz * 260, 0, 140);
    return spawn(id, team, q[0], q[1], { yaw: inYaw });
  }
  const P = p || HOME[team].port, q = seaSpot(P.x, P.z, p ? 120 : 0, p ? 380 : 200);
  return spawn(id, team, q[0], q[1], { yaw: rear ? HOME[team].dockYaw : Math.atan2(-P.x, -P.z) });
}
// ---- an invasion from the sea (D-Day): soldiers and tanks start in landing craft and run in to a beach
function landGoal(team) {
  const l = POINTS.filter(p => !p.sea && p.owner !== team && canCap(p, team)), b = l.filter(p => p.beach), a = b.length ? b : l.length ? l : POINTS.filter(p => !p.sea);
  return a[Math.floor(Math.random() * a.length)];
}
// near: the player's own craft, which starts close in
function landingRun(team, ids, goal, near) {
  const heavy = ids.some(i => DEFS[i].armor), to = { x: goal.x + rnd(-170, 170), z: goal.z + rnd(-60, 60) };
  const u = sealift(team, ids, to, null, { boat: heavy && !near ? 'lst' : 'higgins', dist: near ? 480 : rnd(620, 1000) });
  u.goalPt = goal; return u;
}
let landT = 8;
function landings(dt) {
  const L = TH.landing; if (!L || battleOver) return;
  landT -= dt; if (landT > 0) return; landT = L.every * rnd(0.8, 1.2);
  let n = 0; for (const u of units) if (u.team === L.team && (u.def.domain === 'land' || u.def.role === 'lander')) n++;
  if (n > 26 * sizeOf(L.team)) return;
  const g = landGoal(L.team); if (!g || g.owner === L.team) return;
  const foot = 'troops', tank = ['pershing', 'sherman', 'stuart', 'halftrack'].find(i => has(i) && allowed(i, L.team));
  for (let i = 0; i < 3; i++) landingRun(L.team, [foot, foot].filter(j => allowed(j, L.team)), g);
  if (tank && Math.random() < 0.6) landingRun(L.team, [tank, foot], g);
  say(L.team, `A wave of landing craft is running in to ${g.name}`, 'good');
  sayFoes(L.team, `WARNING: landing craft heading for ${g.name}!`, 'bad');
}
// the held point (of the right kind) nearest to what the army is going for next; null: start from home
function warStage(team, dom) {
  if (Math.random() < 0.4) return null;
  const sea = dom === 'sea', o = warGoal(team, sea, BASE[team], Math.floor(Math.random() * 100)); if (!o) return null;
  let best = null, bd = 1e9;
  for (const p of POINTS) if (p.owner === team && p.sea === sea && p.post) { const dd = Math.hypot(p.x - o.x, p.z - o.z); if (dd < bd) { bd = dd; best = p; } }
  return best;
}
// The point a unit of `team` near `from` should go for: one it may capture and does not hold, the closer the
// better, with the Citadel worth a longer drive. seed spreads a side's units over several goals.
const islePt = p => p.isl === undefined ? (p.isl = islandOf(p.x, p.z)) : p.isl;
function warGoal(team, sea, from, seed) {
  let best = null, bs = 1e9; const isl = TH.world && !sea ? islandOf(from.x, from.z) : -2;
  for (const p of POINTS) {
    if (p.sea !== sea || p.owner === team || !canCap(p, team)) continue;
    let s = Math.hypot(p.x - from.x, p.z - from.z) / (p.cit ? 1.7 : 1) * (1 + ((seed * 7 + p.i * 13) % 10) / 9);
    if (isl !== -2 && islePt(p) !== isl) s *= 6;          // across the ocean: only when there is nothing left to take on this side
    if (p.home === team) s *= 0.5;                        // our own Keep or Harbour: take it back first
    if (s < bs) { bs = s; best = p; }
  }
  return best;
}
// a point the side already holds, to guard when there is nothing to take (spread by seed)
function warHold(team, sea, seed) {
  const own = POINTS.filter(p => p.sea === sea && p.owner === team);
  if (!own.length) return sea ? HOME[team].port : BASE[team];
  const cit = own.filter(p => p.cit);
  return (cit.length && seed % 3 ? cit : own)[seed % (cit.length && seed % 3 ? cit.length : own.length)];
}
// taken out of the battle without a fight (flew home, shipped out, a player's old vehicle withdrawn): no wreck
function despawn(u) {
  u.dead = true; const i = units.indexOf(u); if (i >= 0) units.splice(i, 1);
}
// ---- reinforcements: ground forces arrive by military cargo plane (parachute) or by landing ship
function airlift(team, ids) {
  const lane = Math.random() < 0.5 ? 0 : 1, sp = stage(team, lane), bv = behind(team, sp.lane, sp.col), lz = landZone(team, lane);
  const q = lz.assault ? landSpot(lz.p.x, lz.p.z, 0, 90) : landSpot(sp.x, sp.z, 60, 220, bv);
  const cx = v => clamp(v, -MAP.x - 100, MAP.x + 100), cz = v => clamp(v, -MAP.z - 100, MAP.z + 100);
  const u = spawn(KIT[team] === ALLY ? 'c54' : 'me323', team, cx(q[0] + bv[0] * 1700), cz(q[1] + bv[1] * 1700), { alt: 190, yaw: Math.atan2(-bv[0], -bv[1]) });
  u.cargo = ids; u.dropLane = lane; u.dropPt = V().set(q[0], terrainH(q[0], q[1]) + 100, q[1]);
  u.exitPt = V().set(cx(q[0] + bv[0] * 2600 + rnd(-300, 300)), 230, cz(q[1] + bv[1] * 2600 + rnd(-300, 300)));
  return u;
}
function paradrop(u) {
  for (const id of u.cargo) {
    const x = u.pos.x + rnd(-25, 25), z = u.pos.z + rnd(-25, 25), n = spawn(id, u.team, x, z);
    n.chute = Math.max(5, u.pos.y - terrainH(x, z) - 6);
    n.pos.y = terrainH(x, z) + n.chute; n.prev.copy(n.pos); n.lane = u.dropLane;
    say(u.team, `${u.def.name} dropped reinforcements: ${n.def.name}`, 'good');
  }
  u.cargo = null;
}
// to: the place to land near (default: the side's foremost coast town). from: a held port to sail from (default: in from the open sea)
function sealift(team, ids, to, from, o) {
  o = o || {}; to = to || landZone(team, 1).p;
  const b = beachNear(to.x, to.z), n = b.n; let sx, sz;
  if (from) { const f = beachNear(from.x, from.z), q = seaSpot(f.x - f.n[0] * 200, f.z - f.n[1] * 200, 0, 120); sx = q[0]; sz = q[1]; }
  else { let k = o.dist || 900; while (k > 200 && sdf(b.x - n[0] * k, b.z - n[1] * k) > -100) k -= 100; sx = b.x - n[0] * k; sz = b.z - n[1] * k; }
  const u = spawn(sideId(o.boat && DEFS[o.boat] ? o.boat : 'lst', team), team, sx, sz, { yaw: Math.atan2(b.x - sx, b.z - sz) });
  u.cargo = ids; u.landLane = to.eng ? ENG_LANE : to.lane === 0 ? 0 : 1;
  u.beach = { x: b.x - n[0] * 50, z: b.z - n[1] * 50 }; u.landPt = { x: b.x + n[0] * 35, z: b.z + n[1] * 35 }; u.exit = { x: sx, z: sz };
  return u;
}
function unload(u) {
  const pl = u.ctrl; let first = null;
  if (pl) {                            // the player beached her: everyone goes over the ramp right here
    let x = u.pos.x, z = u.pos.z; for (let k = 0; k < 40 && sdf(x, z) < 16; k++) { const n = sdGrad(x, z); x += n[0] * 6; z += n[1] * 6; }
    u.landPt = { x, z };
  }
  for (const id of u.cargo) { const q = landSpot(u.landPt.x, u.landPt.z, 0, pl ? 14 : 45), n = spawn(id, u.team, pl && !first ? u.landPt.x : q[0], pl && !first ? u.landPt.z : q[1], { yaw: u.yaw }); n.lane = u.landLane; first = first || n; }
  if (pl) { first.mine = u.mine; first.altW = u.rideW || null; u.mine = false; setControl(pl, first); u.diveT = 0; tell(pl, 'Ramp down! Go, go, go! Get off the beach and knock out the bunkers.', 'gold'); }
  say(u.team, `${u.def.name} landed ${u.cargo.length} units on the beach`, 'good');
  if (u.team === AXIS && u.landLane === ENG_LANE) say(ALLY, `${TEAM_NAME[AXIS]} troops are ashore in ${HOME_NAME}! ${u.cargo.length} units landed near ${ENG[ENG.length - 1].name}.`, 'bad');
  u.cargo = null;
}
// a single battle's paratroops: dropped over a point the side holds
function warDrop(id, team) {
  const own = POINTS.filter(p => !p.sea && p.owner === team), p = own[Math.floor(Math.random() * own.length)], q = landSpot(p.x, p.z, 60, 200), n = spawn(id, team, q[0], q[1]);
  n.chute = 110; n.pos.y = terrainH(q[0], q[1]) + 110; n.prev.copy(n.pos); return n;
}
function requisition(id, team) {
  const d = DEFS[id];
  if (WAR) return d.domain === 'land' && d.role !== 'cargo' && !SEA_AT(team) && !TH.noChutes && (SKIRMISH || TH.world) && Math.random() < 0.35 && POINTS.some(p => !p.sea && p.owner === team) ? warDrop(id, team) : spawnAt(id, team);
  if (TH.noChutes && d.domain === 'land' && d.role !== 'cargo') {
    if (team === AXIS && invasionOpen() && Math.random() < 0.15 && units.filter(u => u.team === team && u.def.role === 'lander').length < 2) return ferry([id]);
    return spawnAt(id, team, team === ALLY && engThreat() && Math.random() < 0.45 ? -1 : undefined);
  }
  if (d.domain !== 'land' || d.role === 'cargo') return spawnAt(id, team);
  const landers = units.filter(u => u.team === team && u.def.role === 'lander').length;
  if (team === AXIS && invasionOpen() && landers < 2 && Math.random() < 0.3) return ferry([id].concat(allowed('grenadier', team) ? ['grenadier'] : []));   // invade the Allied homeland
  if (team === ALLY && engThreat() && Math.random() < 0.45) return spawnAt(id, team, -1);                           // home forces turn out to meet them
  if (Math.random() < 0.3 && !landers)
    return sealift(team, [id].concat((KIT[team] === ALLY ? ['troops', 'jeep'] : ['grenadier', 'kubel']).filter(i => allowed(i, team))));
  return airlift(team, [id]);
}

// -------------------------------------------------------------- movement
// battle damage changes how an aeroplane flies. The same thresholds as the damage the client draws (game.js damageView),
// and the same side, so what you see is what you fly: below 60% an aileron is shot away (slower rolls, a slight pull
// toward that side); below 30% the whole wing is gone: the plane keeps turning and rolling toward the missing wing
// (the stick can slow that but not stop it), can't climb, sinks, and has half its agility left; a fire below 45% costs engine power. Repairs above 85% put it right.
function airHurt(u) {
  const f = u.hp / u.maxHp, s = u.id % 2 ? 1 : -1, d = u.def, h = HURT;
  if (u.doomed) { h.turn = u.ctrl ? 0.6 : 0.3; h.power = 0.95; h.pull = s * 0.22; h.sink = 0.16; h.climb = -0.12; return h; }   // going down in flames
  if (d.heli || !u.maxHp) { h.turn = h.power = 1; h.pull = h.sink = 0; h.climb = 9; return h; }
  if (d.cj) {                                       // a jet built in the Hangar loses whole parts instead (jetHit in customjets.js)
    if (f > 0.85 && u.cjLost && u.cjLost.length) { u.cjLost = []; u.cjFly = null; u.cjHits = 0; tellU(u, 'Repaired: every part is back on.', 'good'); }
    const c = u.cjFly; u.dmgA = 0; u.dmgW = c ? c.dw : 0;
    h.turn = c ? c.turn * (c.dw ? 0.6 : 1) : 1; h.sink = c ? c.sink + (c.dw ? 0.1 : 0) : 0; h.climb = c ? Math.min(c.climb, c.dw ? -0.03 : 9) : 9;
    h.power = (c ? c.power : 1) * (f < 0.45 ? 0.9 : 1);
    h.pull = (d.pull || 0) + (c ? c.pull + (c.wobble ? Math.sin(time * 1.7 + u.id) * c.wobble : 0) : 0);
    return h;
  }
  if (f > 0.85) u.dmgA = u.dmgW = 0;
  if (f < 0.6 && !u.dmgA) { u.dmgA = s; tellU(u, `Your ${s > 0 ? 'left' : 'right'} aileron is shot away: the plane rolls slowly and pulls ${s > 0 ? 'left' : 'right'}.`, 'bad'); }
  if (f < 0.3 && !u.dmgW) { u.dmgW = s; tellU(u, `You've lost your ${s > 0 ? 'left' : 'right'} wing! The plane is rolling ${s > 0 ? 'left' : 'right'} and sinking: steer ${s > 0 ? 'right' : 'left'} to hold it level.`, 'bad'); }
  const pullMax = Math.min(0.35, d.turn * 0.4);
  h.turn = u.dmgW ? 0.5 : u.dmgA ? 0.8 : 1;
  h.pull = u.dmgW ? u.dmgW * pullMax : u.dmgA ? u.dmgA * pullMax * 0.15 : 0;
  h.sink = u.dmgW ? 0.1 : 0; h.climb = u.dmgW ? -0.03 : 9;
  h.power = (u.dmgW ? 0.85 : 1) * (f < 0.45 ? 0.9 : 1);
  h.pull += d.pull || 0;                           // a lopsided jet built in the Hangar pulls to one side all the time
  return h;
}
const HURT = { turn: 1, pull: 0, sink: 0, climb: 9, power: 1 };
// ---- tanks, trucks and ships lose whole parts as they are hit: a track, a wheel, a gun, a funnel, a turret.
// Which parts and in what order follow from the unit's id and its health alone, so every screen (and the server) agrees
// without sending anything more: one part per VEH_STEP of health lost, back on again as it is repaired.
// Each part is [key, effect, name, side]: models.js draws the part in a group under the same key (userData.vParts),
// side +1 is the vehicle's left. Effects: track/wheel (slower, pulls to that side), engine (slower), gun (main gun reloads
// slowly and shoots wide), turret (a ship's guns: fewer of them), aa, alt (secondary weapon slower), funnel (slower),
// bridge/rudder (turns slowly), radar (AA slower), none (just for show).
const VEH_STEP = { land: 0.15, sea: 0.11 };
const VEH_PARTS = {
  tank: () => [['trackL', 'track', 'left track', 1], ['trackR', 'track', 'right track', -1], ['gun', 'gun', 'gun barrel'], ['deck', 'engine', 'engine deck'], ['hatch', 'none', "commander's hatch"]],
  halftrack: () => [['trackL', 'track', 'left track', 1], ['trackR', 'track', 'right track', -1], ['wheelL', 'wheel', 'left front wheel', 1], ['wheelR', 'wheel', 'right front wheel', -1], ['guns', 'aa', 'quad guns'], ['cab', 'engine', 'cab']],
  truck: () => [['wheelFL', 'wheel', 'left front wheel', 1], ['wheelFR', 'wheel', 'right front wheel', -1], ['wheelBL', 'wheel', 'left rear wheels', 1], ['wheelBR', 'wheel', 'right rear wheels', -1], ['cab', 'engine', 'bonnet'], ['cover', 'none', 'canvas cover']],
  prisonvan: () => VEH_PARTS.truck(),
  vtank: () => VEH_PARTS.tank(),
  robotank: () => VEH_PARTS.tank().slice(0, 4),
  armcar: () => VEH_PARTS.humvee().slice(0, 5).map(p => p[0] === 'gun' ? ['gun', 'gun', 'gun barrel'] : p),
  buggy: () => VEH_PARTS.humvee().slice(0, 5),
  jeep: () => [['wheelFL', 'wheel', 'left front wheel', 1], ['wheelFR', 'wheel', 'right front wheel', -1], ['wheelBL', 'wheel', 'left rear wheel', 1], ['wheelBR', 'wheel', 'right rear wheel', -1], ['gun', 'gun', 'machine gun'], ['screen', 'none', 'windscreen']],
  humvee: () => [['wheelFL', 'wheel', 'left front wheel', 1], ['wheelFR', 'wheel', 'right front wheel', -1], ['wheelBL', 'wheel', 'left rear wheel', 1], ['wheelBR', 'wheel', 'right rear wheel', -1], ['gun', 'gun', 'roof gun'], ['hood', 'engine', 'bonnet']],
  stryker: () => [['wheelFL', 'wheel', 'left front wheels', 1], ['wheelFR', 'wheel', 'right front wheels', -1], ['wheelBL', 'wheel', 'left rear wheels', 1], ['wheelBR', 'wheel', 'right rear wheels', -1], ['podL', 'aa', 'left missile pod', 1], ['podR', 'aa', 'right missile pod', -1], ['radar', 'aa', 'radar'], ['gun', 'gun', 'cannon']],
  launcher: () => [['wheelFL', 'wheel', 'left front wheels', 1], ['wheelFR', 'wheel', 'right front wheels', -1], ['wheelBL', 'wheel', 'left rear wheels', 1], ['wheelBR', 'wheel', 'right rear wheels', -1], ['cab', 'engine', 'cab']],
  moderntank: d => [['trackL', 'track', 'left track', 1], ['trackR', 'track', 'right track', -1], ['skirtL', 'none', 'left side skirt', 1], ['skirtR', 'none', 'right side skirt', -1], ['gun', 'gun', 'gun barrel']]
    .concat(d.kind === 'ifv' ? [['box', 'alt', 'missile launcher', 1]] : (d.kind || 'mbt') === 'mbt' ? [['rgun', 'none', 'remote gun'], ['bustle', 'engine', 'turret bustle']] : []),
  ship: d => shipTurrets(d).concat(d.modern
    ? [['radarL', 'radar', 'left radar panel', 1], ['radarR', 'radar', 'right radar panel', -1], ['bridge', 'bridge', 'bridge'], ['flag', 'none', 'ensign']]
      .concat(d.stealthShip ? [] : [['mast', 'radar', 'mast']].concat(nums(d.funnels || 1).map(i => ['funnel' + i, 'funnel', 'funnel'])), nums(d.vls || 2).map(i => ['vls' + i, 'alt', 'missile cells']))
    : [['mast', 'radar', 'mast'], ['bridge', 'bridge', 'bridge'], ['flag', 'none', 'ensign']].concat(nums(d.funnels || 1).map(i => ['funnel' + i, 'funnel', 'funnel']))),
  merchant: () => nums(6).map(i => ['crate' + i, 'none', 'cargo', i % 2 ? 1 : -1]).concat([['mastF', 'none', 'foremast'], ['mastA', 'none', 'mainmast'], ['funnel0', 'funnel', 'funnel'], ['bridge', 'bridge', 'bridge']]),
  sub: d => d.modern ? [['planes', 'rudder', 'sail planes'], ['scope', 'none', 'masts'], ['tail', 'rudder', 'tail fins']]
    : [['gun', 'gun', 'deck gun'], ['scope', 'none', 'periscope'], ['flag', 'none', 'ensign'], ['rail', 'none', 'deck rail']],
  carrier: d => [['t0', 'aa', 'forward gun mount'], ['t1', 'aa', 'aft gun mount'], ['bridge', 'bridge', 'bridge'], ['mast', 'radar', 'radar mast']]
    .concat(d.modern ? [] : [['funnel0', 'funnel', 'funnel']], nums(5).map(i => ['tub' + i, 'aa', 'gun tub', 1]), nums(3).map(i => ['plane' + i, 'none', 'parked plane'])),
};
function nums(n) { return Array.from({ length: n }, (_, i) => i); }
function shipTurrets(d) { const n = (d.turrets ? d.turrets[0] + d.turrets[1] : 0); return nums(n).map(i => ['t' + i, 'turret', 'gun turret']); }
// a def's parts, shuffled for one unit (the order they come off in)
function vehParts(u) {
  if (u.vParts) return u.vParts;
  const d = u.def, mk = d.domain !== 'air' && d.domain !== 'bld' && VEH_PARTS[d.model];
  let a = mk ? mk(d) : [];
  let s = (u.id * 2654435761) >>> 0; const r = () => { s = (s ^ (s << 13)) >>> 0; s = (s ^ (s >>> 17)) >>> 0; s = (s ^ (s << 5)) >>> 0; return s / 4294967296; };
  for (let i = a.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  return u.vParts = a;
}
// how many parts a ground or sea unit has lost at its present health
function vehLostN(u) {
  const st = VEH_STEP[u.def.domain]; if (!st || !u.maxHp) return 0;
  return Math.min(vehParts(u).length, Math.max(0, Math.floor((1 - u.hp / u.maxHp) / st + 1e-6)));
}
// the effect of the parts gone, worked out again whenever the health changes; tells a player's crew what just went
const VHURT0 = { speed: 1, turn: 1, pull: 0, gun: 1, spread: 0, aa: 1, alt: 1, list: 0, n: 0 };
function vehHurt(u) {
  if (u.vHp === u.hp && u.vHurt) return u.vHurt;
  const n = vehLostN(u), was = u.vHurt ? u.vHurt.n : 0; u.vHp = u.hp;
  if (!n) { if (was) tellU(u, 'Repaired: every part is back on.', 'good'); return u.vHurt = VHURT0; }
  const ps = vehParts(u), lost = ps.slice(0, n), h = { speed: 1, turn: 1, pull: 0, gun: 1, spread: 0, aa: 1, alt: 1, list: 0, n };
  const T = ps.filter(p => p[1] === 'turret').length; let tl = 0;
  for (const [, e, , s] of lost) {
    if (e === 'track') { h.speed *= 0.35; h.turn *= 0.75; h.pull += (s || 0) * 0.35; }
    else if (e === 'wheel') { h.speed *= 0.8; h.pull += (s || 0) * 0.1; }
    else if (e === 'engine') h.speed *= 0.6;
    else if (e === 'funnel') h.speed *= 0.8;
    else if (e === 'gun') { h.gun *= 2.5; h.spread += 0.02; }
    else if (e === 'turret') tl++;
    else if (e === 'aa' || e === 'radar') h.aa *= 1.6;
    else if (e === 'alt') h.alt *= 1.8;
    else if (e === 'bridge') h.turn *= 0.6;
    else if (e === 'rudder') h.turn *= 0.75;
  }
  if (tl) h.gun *= tl >= T ? 4 : T / (T - tl);
  if (u.def.domain === 'sea') h.list = (u.id % 2 ? 1 : -1) * Math.min(0.07, n * 0.012);   // she takes on water and lists
  h.pull = clamp(h.pull, -0.4, 0.4);
  if (n > was) for (const p of lost.slice(was)) tellU(u, vehLossMsg(u, p, h), 'bad');
  else if (n < was) tellU(u, `Repaired: the ${ps.slice(n, was).map(p => p[2]).join(' and the ')} ${was - n > 1 ? 'are' : 'is'} back on.`, 'good');
  return u.vHurt = h;
}
function vehLossMsg(u, p, h) {
  const [, e, name, s] = p, side = s > 0 ? 'left' : 'right';
  const t = {
    track: `You can only crawl, and she drags ${side}: steer ${s > 0 ? 'right' : 'left'} to hold a line.`,
    wheel: `She's slower and pulls ${side}.`,
    engine: "The engine's hit: she's slower.",
    funnel: 'The boilers lose draught: she\'s slower.',
    gun: 'The main gun reloads slowly and shoots wide.',
    turret: h.gun >= 4 ? 'Every main gun is out: the last crews fire slowly by hand.' : 'Fewer guns: the broadsides come slower.',
    aa: 'The anti-aircraft fire is slower.', radar: 'The anti-aircraft guns lose their gun director: slower to fire.',
    alt: 'The missiles take longer to reload.', bridge: 'Steering from the emergency position: she turns slowly.',
    rudder: 'She answers the helm slowly.', none: '',
  }[e];
  return `Your ${name} ${name.endsWith('s') && !name.endsWith('ss') ? 'are' : 'is'} blown off!${t ? ' ' + t : ''}`;
}
function moveAir(u, dt) {
  const d = u.def, dir = u.steer;
  if (u.takeoff) {                     // roll down the runway, then climb out
    u.speed = Math.min(d.speed, u.speed + d.speed * 0.3 * dt); u.roll = 0;
    const lift = u.speed > d.speed * 0.6;
    u.pitch = lift ? Math.min(0.28, u.pitch + 0.35 * dt) : 0;
    fwd(u.yaw, u.pitch, T3); u.pos.addScaledVector(T3, u.speed * dt);
    const gy = terrainH(u.pos.x, u.pos.z) + (d.gear || 1.5);
    if (!lift || u.pos.y < gy) u.pos.y = gy;
    if (u.pos.y > gy + 28) { u.takeoff = false; fwd(u.yaw, 0.15, u.steer); }
    return;
  }
  if (Math.abs(u.pos.x) > MAP.x + 200 || Math.abs(u.pos.z) > MAP.z + 200) { dir.set(-u.pos.x, 60 - u.pos.y * 0.2, -u.pos.z).normalize(); }
  if (u.pos.y > 520 && dir.y > 0) { dir.y = 0; dir.normalize(); }
  const hurt = airHurt(u), dw = u.dmgW;
  const wy = Math.atan2(dir.x, dir.z), wp = Math.asin(clamp(dir.y, -1, 1));
  const dy = angDiff(wy, u.yaw), mt = d.turn * dt * hurt.turn;
  let step = clamp(dy, -mt, mt);
  if (dw && step * dw < 0) step = clamp(step, -mt * 0.25, mt * 0.25);   // with one wing it barely turns away from the missing side
  u.yaw += step + hurt.pull * dt;
  u.pitch = clamp(u.pitch + clamp(Math.min(wp, hurt.climb) - u.pitch, -mt * 0.8, mt * 0.8) - hurt.sink * dt, -1.2, 1.2);
  let tr = clamp(-dy * 1.6, -1.25, 1.25) - (dw ? dw * 0.9 : u.dmgA ? u.dmgA * 0.15 : 0) - (d.cj ? hurt.pull * 2 : 0);   // a Hangar jet leans into its pull
  if (dw) tr = dw > 0 ? Math.min(tr, -0.5) : Math.max(tr, 0.5);     // the good wing lifts: it always leans toward the missing one
  u.roll += (tr - u.roll) * Math.min(1, dt * 4);
  u.speed += (d.speed * u.throttleT * hurt.power * (u.boostT > time ? 1.7 : 1) - u.speed) * Math.min(1, dt * (u.boostT > time ? 2 : 0.8));
  fwd(u.yaw, u.pitch, T3); u.pos.addScaledVector(T3, u.speed * dt);
  if (dw) u.pos.y -= 5 * dt;                         // the lift that went with the wing
  if (SPACE && !u.doomed) { if (u.pos.y < -235) u.pos.y = -235; return; }           // nothing to crash into out here
  if (u.pos.y < ground(u.pos.x, u.pos.z) + 1.2) {
    if (d.kami || u.doomed) { crashBlast(u, null); return; }
    tellU(u, 'You flew into the ' + (terrainH(u.pos.x, u.pos.z) > World.water ? 'ground' : 'sea') + '.', 'bad'); kill(u, null, null);
  }
}
function moveHeli(u, dt) {
  const d = u.def, k = Math.min(1, dt * 1.6);
  if (u.doomed) { u.hv.y = -14; u.aimYaw = u.yaw + 2; if (u.pos.y < ground(u.pos.x, u.pos.z) + 2.6) { crashBlast(u, null); return; } }
  u.vel.x += (u.hv.x - u.vel.x) * k; u.vel.z += (u.hv.z - u.vel.z) * k; u.vel.y += (u.hv.y - u.vel.y) * Math.min(1, dt * 2.2);
  u.pos.addScaledVector(u.vel, dt);
  u.pos.x = clamp(u.pos.x, -MAP.x - 100, MAP.x + 100); u.pos.z = clamp(u.pos.z, -MAP.z - 100, MAP.z + 100);
  const g = ground(u.pos.x, u.pos.z) + 2.2;
  if (u.pos.y < g) u.pos.y = g; if (u.pos.y > 420) u.pos.y = 420;
  u.yaw += clamp(angDiff(u.aimYaw, u.yaw), -d.turn * dt, d.turn * dt);
  const sy = Math.sin(u.yaw), cy = Math.cos(u.yaw), f = u.vel.x * sy + u.vel.z * cy, l = u.vel.x * cy - u.vel.z * sy;
  u.pitch += (-f / d.speed * 0.32 - u.pitch) * Math.min(1, dt * 3);
  u.roll += (-l / d.speed * 0.32 - u.roll) * Math.min(1, dt * 3);
  u.speed = Math.hypot(u.vel.x, u.vel.z);
}
function moveLand(u, dt) {
  const d = u.def;
  if (u.chute > 0) {                   // still under the parachute (a pilot drifts down slower, and can land in the sea)
    const pil = d.role === 'pilot', base = pil ? ground(u.pos.x, u.pos.z) : terrainH(u.pos.x, u.pos.z);
    u.chute = Math.max(0, u.chute - (pil ? 9 : 26) * dt); u.pos.y = base + u.chute; u.speed = 0;
    if (pil) { u.pos.x += u.drift ? u.drift.x * dt : 0; u.pos.z += u.drift ? u.drift.z * dt : 0; }
    if (pil && !u.chute && terrainH(u.pos.x, u.pos.z) < World.water - 0.5) toRaft(u);
    return;
  }
  const hurt = vehHurt(u);                       // parts blown off: a lost track crawls and drags to its side
  u.yaw += u.turnIn * d.turn * hurt.turn * dt + hurt.pull * dt * clamp(u.speed / (d.speed * 0.3 || 1), -1, 1);
  const here = terrainH(u.pos.x, u.pos.z), wet = here < World.water;
  u.cover = forestAt(u.pos.x, u.pos.z);         // woods and mountains are slow going
  const want = u.throttle * d.speed * (u.siren ? 1.5 : 1) * (u.boostT > time ? 1.8 : 1) * hurt.speed * (u.throttle < 0 ? 0.5 : 1) * (wet ? 0.45 : 1) * (1 - 0.35 * Math.min(1, u.cover)) * (1 - 0.45 * roughAt(u.pos.x, u.pos.z));
  u.speed += (want - u.speed) * Math.min(1, dt * 3);
  const nx = clamp(u.pos.x + Math.sin(u.yaw) * u.speed * dt, -MAP.x, MAP.x), nz = clamp(u.pos.z + Math.cos(u.yaw) * u.speed * dt, -MAP.z, MAP.z);
  const nh = terrainH(nx, nz);
  if (nh < World.water - 1.3 && nh < here) u.speed = 0;
  else if (cliffFace(nx, nz) && !(cliffFace(u.pos.x, u.pos.z) && sdf(nx, nz) > sdf(u.pos.x, u.pos.z))) {      // vehicles can't take a cliff; men on foot climb it with ropes
    if (d.model !== 'squad') { if (Math.abs(u.speed) > 4) tellU(u, 'A cliff! Find another way round.', 'bad'); u.speed = 0; }
    else { u.speed *= 0.4; u.pos.x += (nx - u.pos.x) * 0.4; u.pos.z += (nz - u.pos.z) * 0.4; }
  }
  else { u.pos.x = nx; u.pos.z = nz; }
  u.pos.y = terrainH(u.pos.x, u.pos.z);
  if (d.model !== 'squad') {
    const s = Math.sin(u.yaw) * 3, c = Math.cos(u.yaw) * 3;
    u.pitch = Math.atan2(terrainH(u.pos.x + s, u.pos.z + c) - terrainH(u.pos.x - s, u.pos.z - c), 6);
  }
}
function moveSea(u, dt) {
  const d = u.def;
  if (d.sub) u.dive = clamp(u.dive + (u.diveT > 0.5 ? dt : -dt) * 0.45, 0, 1);
  const hurt = vehHurt(u), top = d.speed * hurt.speed * (d.sub ? 1 - 0.35 * u.dive : 1);
  u.speed += (u.throttle * top * (u.throttle < 0 ? 0.4 : 1) - u.speed) * Math.min(1, dt * 0.6);
  u.yaw += u.turnIn * d.turn * hurt.turn * dt * clamp(Math.abs(u.speed) / (d.speed * 0.4), 0.25, 1);
  const here = terrainH(u.pos.x, u.pos.z);
  const nx = clamp(u.pos.x + Math.sin(u.yaw) * u.speed * dt, -MAP.x, MAP.x), nz = clamp(u.pos.z + Math.cos(u.yaw) * u.speed * dt, -MAP.z, MAP.z);
  const nh = terrainH(nx, nz);
  if (nh > World.water - (d.model === 'higgins' ? 0.7 : 2.6) && nh > here) { u.speed *= 0.5; if (!u.aground) { u.aground = true; tellU(u, 'Shallows! You are running aground.', 'bad'); } }
  else { u.pos.x = nx; u.pos.z = nz; u.aground = false; }
  u.pos.y = seaY() - (d.sub ? u.dive * d.diveDepth : 0);
  if (u.ctrl && u.cargo && d.role === 'lander' && (sdf(u.pos.x, u.pos.z) > -16 || (u.aground && sdf(u.pos.x, u.pos.z) > -60)) && cliffAt(u.pos.x, u.pos.z) < 0.4) { unload(u); return; }
  u.roll = hurt.list + (SPACE ? 0 : 1) * Math.sin(time * 0.9 + u.id) * 0.025 - u.turnIn * 0.04 * (u.speed / d.speed);
  u.pitch = SPACE ? 0 : Math.sin(time * 0.7 + u.id * 2) * 0.012;
}

// -------------------------------------------------------------- weapons
let projId = 0;
function addProj(kind, o, vel, owner, dmg, splash, life) {
  const p = { id: ++projId, kind, look: '', pos: o.clone(), prev: o.clone(), vel, team: owner.team, owner, pl: owner.ctrl || null, dmg, splash, life, swim: false };
  projs.push(p); return p;
}
// stealth (lowObs) aircraft can only be spotted, locked and shot at from much closer in
// how close an enemy has to be before it is spotted: stealth, and ground forces hidden in the woods, need a closer look
function spotR(e, r) { return (e.def.lowObs ? r * 0.4 : r) * (e.cover > 0.35 ? 0.6 : 1) * (e.camo && camoHides(e) ? 0.6 : 1); }
// paint that matches what is around the vehicle (CAMOS in defs.js): it has to come much closer before it is spotted
function camoHides(e) {
  const c = CAMOS[e.camo]; if (!c || !c.fits) return false; if (c.fits === 'night') return nightK() > 0.6;
  const x = e.pos.x, z = e.pos.z, h = terrainH(x, z), at = SPACE ? 'night' : h < World.water ? 'sea' : World.info.snow || World.info.ice || h > 94 ? 'snow' : TH.ground === 'sand' ? 'sand' : 'green';
  return c.fits.includes(at);
}
// ---- homing air-to-air missiles (Modern Era fighters)
// the enemy aircraft closest to a direction, within a cone of maxAng radians and the missile's range
// gnd: a ground-attack missile, which looks for anything but aircraft
function airLock(team, from, dir, maxAng, range, gnd) {
  let best = null, ba = maxAng;
  for (const e of units) {
    if (e.team === team || e.dead || (e.def.domain === 'air') === !!gnd) continue;
    if (gnd && (PERSON[e.def.role] || (e.def.sub && e.dive > 0.5))) continue;
    centerOf(e, TC).sub(from); const dist = TC.length(); if (dist > spotR(e, range * World.vis) || dist < 20) continue;
    const ang = Math.acos(clamp(TC.dot(dir) / dist, -1, 1)); if (ang < ba) { ba = ang; best = e; }
  }
  return best;
}
// a player's seeker lock, as their screen reported it: only a live enemy aircraft counts
function ctlLock(u, gnd) {
  const t = u.ctrl && u.ctrl.ctl[gnd ? 'glock' : 'lock'];
  return t && !t.dead && t.team !== u.team && (t.def.domain === 'air') !== !!gnd ? t : null;
}
const isMsl = a => !!a && (a.kind === 'aam' || a.kind === 'agm' || a.kind === 'ggm'), HITS_GROUND = { agm: 1, ggm: 1 };
// the third and fourth weapons (R and F, moreWeapons in defs.js) go through fireAlt with a reload clock of their own
function fireSlot(u, n, aim, lock) {
  const a = moreWeapons(u.def)[n - 3], key = 'cd' + n; if (!a || u[key] > 0) return false;
  const w = u.altW, c = u.cdAlt; u.altW = a; u.cdAlt = u[key]; const ok = fireAlt(u, aim, lock); u[key] = u.cdAlt; u.altW = w; u.cdAlt = c; return ok;
}
// computer crews use them now and then on something big enough to be worth it
function aiExtras(u) {
  const t = u.target; if (!t || t.dead || t.def.domain === 'air' || PERSON[t.def.role] || (u.cd3 > 0 && u.cd4 > 0) || (u.def.tier || 1) < 2) return;
  const W = moreWeapons(u.def), dist = u.pos.distanceTo(t.pos);
  if (u.def.domain === 'air' && !u.def.heli) { T2.subVectors(t.pos, u.pos).normalize(); if (T2.dot(fwd(u.yaw, u.pitch, T3)) < 0.8) return; }
  if (W[0] && u.cd3 <= 0 && isMsl(W[0]) && dist < W[0].range * 0.6 && dist > 90) { fireSlot(u, 3, centerOf(t, V()), t); u.cd3 *= 2; }
  else if (W[1] && u.cd4 <= 0 && W[1].kind === 'shell' && dist < (W[1].range || 300) * 0.8) { fireSlot(u, 4, centerOf(t, V())); u.cd4 *= 2; }
}
// the weapon on Space: the plane's chosen ordnance, or the vehicle's own
function altOf(u) { return u.altW || u.def.alt; }
const BOMBS = { bomb: 1, nuke: 1, cluster: 1, fire: 1, guided: 1, depth: 1 };
function fireMissile(u, aim, lock) {
  const a = altOf(u), gnd = u.def.domain !== 'air', dir = fwd(u.yaw, u.pitch, V());
  const toG = !!HITS_GROUND[a.kind], tgt = u.ctrl ? ctlLock(u, toG) : lock || (u.target && (u.target.def.domain === 'air') !== toG ? u.target : null);
  const o = T2.copy(u.pos);
  if (gnd) {                                 // surface-to-air: rises off the launcher rails, nosing up toward the target
    o.y += (u.def.centerY || 1.5) + 2.5;
    dir.subVectors(tgt ? centerOf(tgt, T3) : aim, o).normalize(); dir.y += toG ? 1 : 0.6; dir.normalize();
  } else {
    o.addScaledVector(dir, u.def.radius * 0.6); o.y -= 1.2;
    if (!tgt) dir.subVectors(aim, o).normalize().lerp(fwd(u.yaw, u.pitch, T3), 0.5).normalize();   // no lock: fly where the pilot aims
  }
  const p = addProj('aam', o, dir.multiplyScalar(gnd ? 50 : Math.max(u.speed, 60) + 40), u, a.dmg, a.splash, a.range / a.vel * 1.5);
  if (toG) { p.look = a.look || a.kind; p.toG = 1; p.loft = gnd; if (!tgt) p.spot = aim.clone(); }
  if (gnd) fx(o, 0xd8d4cc, 1.4, 5, 1.2, 1, 0.8);
  p.tgt = tgt; p.vmax = a.vel; p.turn = a.turn;
  if (!u.ctrl) u.cdAlt *= 1.8;
  sfx('shell', u.pos);
  if (tgt && tgt.ctrl && time - (tgt.warnT || -99) > 3) { tgt.warnT = time; tell(tgt.ctrl, toG ? 'MISSILE INBOUND! Keep moving!' : gnd ? 'SAM LAUNCH! Turn hard to shake it off!' : 'MISSILE INBOUND! Turn hard to shake it off!', 'bad'); }
  if (u.ctrl) tell(u.ctrl, tgt ? `${gnd || toG ? 'Missile away' : 'Fox two! Missile away'} at the ${tgt.def.name}` : toG ? 'Missile away, flying to where you aimed' : 'Missile away, no lock', tgt ? 'good' : '');
}
function steerMissile(p, dt) {
  let sp = p.vel.length(); sp = Math.min(p.vmax, sp + 320 * dt);
  const dir = T3.copy(p.vel).normalize();
  if (p.tgt && (p.tgt.dead || p.tgt.team === p.team)) { if (p.toG) p.spot = p.tgt.pos.clone(); p.tgt = null; }
  if (p.toG) {                         // ground attack: no flares to fool it. Launched from the ground it climbs over the hills first.
    const g = p.tgt ? centerOf(p.tgt, TA).addScaledVector(p.tgt.vel, Math.min(2, p.pos.distanceTo(p.tgt.pos) / sp) * 0.7) : p.spot ? TA.copy(p.spot) : null;
    if (g) {
      const hd = Math.hypot(g.x - p.pos.x, g.z - p.pos.z); if (p.loft && hd > 110) g.y += Math.min(170, hd * 0.4); else if (p.loft) p.loft = false;
      if (hd < 4 && !p.tgt) p.spot = null;
      g.sub(p.pos).normalize(); const ang = Math.acos(clamp(dir.dot(g), -1, 1)); dir.lerp(g, Math.min(1, p.turn * dt / Math.max(ang, 1e-4))).normalize();
    }
    p.vel.copy(dir).multiplyScalar(sp); return;
  }
  if (p.tgt) {
    const dist = p.pos.distanceTo(p.tgt.pos), t = p.tgt;
    // a jet turning hard with a missile close behind pops flares, and they often fool the seeker
    TA.copy(t.vel).normalize(); const turnRate = p.lastV ? Math.acos(clamp(TA.dot(p.lastV), -1, 1)) / dt : 0;
    if (!p.lastV) p.lastV = V(); p.lastV.copy(TA);
    if (dist < 320 && turnRate > 0.7 && Math.random() < 1.3 * dt) {
      for (let i = 0; i < 6; i++) { TA.copy(t.pos).add(T2.set(rnd(-4, 4), rnd(-3, 1), rnd(-4, 4))); fx(TA, i % 2 ? 0xfff4c8 : 0xffa040, 1.6, 0.4, 1.3, -10, 1); }
      tellU(t, 'Flares! The missile is fooled.', 'good');
      // the missile chases the flares, falling behind and below the jet, and can no longer hit it
      TA.copy(t.pos).addScaledVector(t.vel, -0.8); TA.y -= 25; dir.copy(TA.sub(p.pos).normalize());
      p.tgt = null; p.ignore = t; p.vel.copy(dir).multiplyScalar(sp); return;
    }
    centerOf(p.tgt, TA).addScaledVector(p.tgt.vel, Math.min(2, dist / sp) * 0.8).sub(p.pos).normalize();
    const ang = Math.acos(clamp(dir.dot(TA), -1, 1)), k = Math.min(1, p.turn * dt / Math.max(ang, 1e-4));
    if (ang > 1.6) p.tgt = null;                 // overshot: the seeker loses the target
    else dir.lerp(TA, k).normalize();
  }
  p.vel.copy(dir).multiplyScalar(sp);
}
function shoot(u, w, aim, xs) {
  const d = u.def, o = T2;
  const nose = d.domain === 'air' && !d.heli && !d.gunship;
  if (d.gunship) {                       // side guns in the left of the fuselage, firing down only
    o.set(u.pos.x + Math.cos(u.yaw) * 2, u.pos.y - 1, u.pos.z - Math.sin(u.yaw) * 2);
    if (aim.y > o.y - 5) return;
  } else if (nose) { fwd(u.yaw, u.pitch, T3); o.copy(u.pos).addScaledVector(T3, d.radius); }
  else {
    const y = Math.atan2(aim.x - u.pos.x, aim.z - u.pos.z), k = d.len ? d.beam * 0.7 : 2.6;
    o.set(u.pos.x + Math.sin(y) * k, u.pos.y + (d.heli ? -0.9 : (d.centerY || 1) + (d.len ? d.beam * 0.6 : 0.8)), u.pos.z + Math.cos(y) * k);
  }
  const dir = V().subVectors(aim, o).normalize();
  if (nose && dir.dot(T3) < 0.93) dir.copy(T3);
  const sp = (w.spread || 0.004) + xs; dir.x += rnd(-sp, sp); dir.y += rnd(-sp, sp); dir.z += rnd(-sp, sp); dir.normalize();
  const p = addProj(w.kind, o, dir.multiplyScalar(w.vel), u, w.dmg, w.splash || 0, w.range / w.vel); if (w.ap) p.ap = 1; if (w.look) p.look = w.look;
  if (w.kind === 'shell' && w.vel <= 210) { const f = Math.hypot(aim.x - o.x, aim.y - o.y, aim.z - o.z) / w.vel; p.g = 22; p.vel.y += Math.min(p.g * f / 2, w.vel * 0.9); p.life = Math.max(p.life, f) * 1.4; }   // thrown, not fired: it flies in an arc
  sfx(w.kind === 'bullet' ? 'gun' : 'shell', u.pos);
  if (w.kind === 'shell' && !/stone|arrow|bolt/.test(w.look || '')) fx(o, 0xffd9a0, 0.8, 3.2, 0.15);
}
function fireGun(u, aim, xs) {
  const g = u.def.gun; if (!g || u.cdGun > 0 || (u.def.sub && u.dive > 0.3)) return;
  const h = vehHurt(u);
  u.cdGun = g.rate * World.reload * (u.ctrl ? 1 : 1.6) * h.gun;
  shoot(u, g, aim, (xs || 0) + h.spread);
}
function d_label(a) { return a.label === 'Charge!' ? 'CHARGE!' : 'Full boost!'; }
function fireAlt(u, aim, lock) {
  const a = altOf(u); if (!a || u.cdAlt > 0 || u.doomed) return false;
  u.cdAlt = a.cd * World.reload * vehHurt(u).alt;
  if (a.kind === 'launch') { if (!launchWing(u)) u.cdAlt = 4; return true; }
  if (a.kind === 'boost') { u.boostT = time + 3; u.throttleT = 1.2; tellU(u, d_label(a), 'good'); return true; }
  if (isMsl(a)) { fireMissile(u, aim, lock); return true; }
  if (BOMBS[a.kind]) { u.bombA = a; u.bombQ = a.count || 1; u.bombT = 0; u.bombAim = (u.bombAim || V()).copy(aim); }
  else if (a.kind === 'torpedo') {
    let yaw, ox, oz, oy;
    if (u.def.domain === 'air') { yaw = u.yaw; ox = u.pos.x; oz = u.pos.z; oy = u.pos.y - 2; }
    else { yaw = Math.atan2(aim.x - u.pos.x, aim.z - u.pos.z); ox = u.pos.x + Math.sin(yaw) * (u.def.len * 0.5 + 4); oz = u.pos.z + Math.cos(yaw) * (u.def.len * 0.5 + 4); oy = World.water + 1; }
    addProj('torpedo', T2.set(ox, oy, oz), V().set(Math.sin(yaw) * 58, 0, Math.cos(yaw) * 58), u, a.dmg, a.splash, 14);
    sfx('splash', u.pos);
  } else if (a.salvo) { for (let i = 0; i < a.salvo; i++) shoot(u, a, aim, 0.012 + i * 0.006); }   // a rocket barrage
  else shoot(u, a, aim, 0);
  return true;
}
function centerOf(u, out) { return out.copy(u.pos).setY(u.pos.y + (u.def.centerY || 0)); }
// distance from point to a unit's body (0 when inside)
function distToUnit(u, p) {
  const d = u.def; centerOf(u, TC);
  if (d.len) {
    const fx_ = Math.sin(u.yaw), fz = Math.cos(u.yaw);
    const s = clamp((p.x - TC.x) * fx_ + (p.z - TC.z) * fz, -d.len / 2, d.len / 2);
    TC.x += fx_ * s; TC.z += fz * s;
    const dy = p.y - TC.y; // tall superstructure: forgive height
    return Math.max(0, Math.hypot(p.x - TC.x, p.z - TC.z, dy > 0 ? dy * 0.5 : dy) - d.radius);
  }
  return Math.max(0, p.distanceTo(TC) - d.radius * (d.domain === 'air' ? 1.15 : 1));
}
function hitTest(u, p) {
  const reach = (u.def.len ? u.def.len * 0.5 : u.def.radius) + 30;
  if (Math.abs(p.pos.x - u.pos.x) > reach || Math.abs(p.pos.z - u.pos.z) > reach) return false;
  if (distToUnit(u, p.pos) <= 0) return true;
  T3.lerpVectors(p.prev, p.pos, 0.5); if (distToUnit(u, T3) <= 0) return true;
  return distToUnit(u, p.prev) <= 0;
}
function updateProjs(dt) {
  for (let i = projs.length - 1; i >= 0; i--) {
    const p = projs[i]; p.prev.copy(p.pos); p.life -= dt;
    if (p.kind === 'aam') steerMissile(p, dt); else if (p.g) p.vel.y -= p.g * dt;
    if ((BOMBS[p.kind] && !p.sinking) || (p.kind === 'torpedo' && !p.swim)) p.vel.y -= 40 * dt;
    if (p.kind === 'guided' && p.aim) {                   // a glide bomb steers for the spot it was aimed at
      const dx = p.aim.x - p.pos.x, dz = p.aim.z - p.pos.z, h = Math.hypot(dx, dz), fall = Math.max(0.6, Math.sqrt(Math.max(0, 2 * (p.pos.y - p.aim.y) / 40)));
      const k = Math.min(1, dt * 2.5); p.vel.x += (dx / fall - p.vel.x) * k; p.vel.z += (dz / fall - p.vel.z) * k;
      if (h < 3) { p.vel.x *= 0.5; p.vel.z *= 0.5; }
    }
    if (p.sinking) { p.vel.set(0, -6, 0); p.fuse -= dt; }
    p.pos.addScaledVector(p.vel, dt);
    const th = terrainH(p.pos.x, p.pos.z);
    if (p.kind === 'cluster' && p.pos.y < Math.max(th, World.water) + 45) {       // bursts open into bomblets
      for (let k = 0; k < 8; k++) { const b = addProj('bomb', p.pos, V().set(p.vel.x + rnd(-14, 14), p.vel.y * 0.6, p.vel.z + rnd(-14, 14)), p.owner, p.dmg, p.splash, 6); b.pl = p.pl; b.team = p.team; }
      fx(p.pos, 0xffd27a, 1, 4, 0.25); projs.splice(i, 1); continue;
    }
    if (p.kind === 'depth' && p.sinking) { if (p.fuse <= 0) { impact(p, null, th); projs.splice(i, 1); } continue; }
    let done = false, hit = null;
    if (p.kind === 'torpedo') {
      if (!p.swim && p.pos.y <= World.water - 0.3) { if (th > World.water - 0.8) done = true; else { p.swim = true; p.vel.y = 0; splashFx(p.pos, 5); } }
      if (p.swim) { p.pos.y = World.water - 0.3; if (th > World.water - 0.8) done = true; }
    } else if (p.kind === 'depth' && th < World.water - 2 && p.pos.y <= World.water) { p.sinking = true; p.fuse = 1.3; splashFx(p.pos, 5); continue; }   // a depth charge sinks, then blows
    else if (p.pos.y <= Math.max(th, World.water)) { done = true; p.pos.y = Math.max(th, World.water); }
    if (!done && Hazards.animals.length && Hazards.shot(p) && p.kind === 'bullet') { projs.splice(i, 1); continue; }
    if (!done && p.tgt && distToUnit(p.tgt, p.pos) < 5) hit = p.tgt;              // proximity fuse
    if (!done && !hit) for (const u of units) {
      if (u.team === p.team || u.dead || u === p.ignore) continue;
      if (p.kind === 'torpedo' && (u.def.domain !== 'sea' || !p.swim)) continue;
      if (u.def.sub && u.dive > 0.5 && p.kind !== 'torpedo') continue;   // submerged: only torpedoes and blast reach it
      if (hitTest(u, p)) { hit = u; break; }
    }
    if (hit || done || p.life <= 0) {
      if (hit || done) impact(p, hit, th);
      projs.splice(i, 1);
    }
  }
}
function nukeBlast(p) {
  const pos = p.pos.clone(), R = p.splash;
  Out.nuke(pos); sfx('nuke', pos);
  fx(pos, 0xffffff, 30, R * 0.9, 1.3, 0, 1); fx(pos, 0xffe08a, 20, R * 0.6, 2.4, 6, 0.95); fx(pos, 0xff7a20, 15, R * 0.42, 3.8, 10, 0.9);
  for (let i = 0; i < 9; i++) { TC.copy(pos); TC.y += i * 22; fx(TC, i > 6 ? 0x6a5a50 : 0x4a4038, 14, i > 6 ? 110 : 38, 9 + i * 0.6, 16, 0.75); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; TC.set(pos.x + Math.sin(a) * R * 0.55, pos.y + 4, pos.z + Math.cos(a) * R * 0.55); fx(TC, 0xd8d0c0, 10, 48, 3.2, 3, 0.5); }
  for (const u of units.slice()) {
    if (u.team === p.team || u.dead) continue;
    const dd = distToUnit(u, pos);
    if (dd < R) damage(u, p.dmg * (1 - dd / R) * (u.def.model === 'hq' ? 0.35 : 1), p.owner, p.pl);
  }
  Hazards.blast(pos.x, pos.z, R, p.dmg, p.pl);
  say(p.team, 'ATOMIC BOMB DETONATED. Everything beneath it is gone.', 'gold');
  sayFoes(p.team, `The ${SIDE_PL[p.team]} have dropped an atomic bomb!`, 'bad');
}
function impact(p, hit, th) {
  if (p.kind === 'nuke') { nukeBlast(p); return; }
  const pos = p.pos.clone(), wet = th < World.water && !SPACE;
  if (p.kind === 'fire' && !wet) {                    // a firebomb: a burst of flame, then the ground keeps burning
    fires.push({ x: pos.x, z: pos.z, r: p.splash, dps: p.dmg * 0.14, until: time + 8, team: p.team, owner: p.owner, pl: p.pl });
    fx(pos, 0xff7a20, 3, p.splash * 0.9, 0.8, 4, 0.8);
  }
  if (p.kind === 'depth') {                           // under water: only ships and submarines feel it, dived or not
    explode(pos, 6); splashFx(pos, p.splash * 1.2);
    for (const u of units.slice()) {
      if (u.team === p.team || u.dead || u.def.domain !== 'sea') continue;
      const dd = distToUnit(u, pos); if (dd < p.splash) damage(u, p.dmg * (u.def.sub ? 1.6 : 1) * (1 - dd / p.splash), p.owner, p.pl);
    }
    return;
  }
  if (hit) damage(hit, p.dmg * (p.kind === 'bullet' && hit.def.armor ? (p.ap ? 0.7 : 0.2) : 1), p.owner, p.pl);   // ap: armour-piercing cannon
  if (p.splash) {
    explode(pos, p.splash * 0.8); Hazards.blast(pos.x, pos.z, p.splash, p.dmg, p.pl);
    if (wet || p.kind === 'torpedo') splashFx(pos, p.splash * 0.9);
    for (const u of units.slice()) {
      if (u.team === p.team || u === hit || u.dead) continue;
      if (p.kind === 'torpedo' && u.def.domain !== 'sea') continue;
      if (u.def.sub && u.dive > 0.5 && p.kind === 'shell') continue;
      const dd = distToUnit(u, pos);
      if (dd < p.splash) damage(u, p.dmg * 0.6 * (1 - dd / p.splash) * (u.def.domain === 'air' ? 0.3 : 1), p.owner, p.pl);
    }
  } else if (hit) fx(pos, 0xffe9a0, 0.5, 1.8, 0.14);
  else if (wet) { TC.copy(pos); fx(TC, 0xffffff, 0.4, 1.6, 0.35, 4, 0.6); }
  else fx(pos, 0x8a7a5a, 0.4, 1.5, 0.3, 2, 0.5);
}

// -------------------------------------------------------------- damage, defection, death
// pl: the player whose shot it was (null when the computer fired it)
function bountyOf(d) { return d.model === 'hq' ? 2000 : Math.round(Math.max(40, (d.aiCost || d.cost || 300) * 0.3) / 5) * 5; }
// raw: full damage even with no player behind it (blasts, kamikazes, fires)
function damage(u, amt, att, pl, raw) {
  if (u.dead || u.doomed) return;
  if (u.def.model === 'hq' && (!hqOpen(u.team) || u.shieldT > time)) {
    if (pl && time - pl.hqMsgT > 8) {
      pl.hqMsgT = time;
      tell(pl, u.shieldT > time ? `The ${TEAM_NAME[u.team]} headquarters has just been rebuilt and cannot be hurt yet.`
        : WAR ? `The ${TEAM_NAME[u.team]} headquarters is out of reach while ${SKIRMISH ? 'they hold' : 'its warlord holds'} any point (${hqLeft(u.team)} still held).`
          : `The ${TEAM_NAME[u.team]} headquarters is out of reach until every other point is taken (${hqLeft(u.team)} still to go).`, 'bad');
    }
    return;
  }
  if (!pl && !raw) amt *= 0.45;    // AI gunnery is weaker than the players': keeps the war from burning out
  if (u.cover > 0.35) amt *= 0.75; // the trees soak up some of it
  u.hp -= amt;
  if (u.def.cj && typeof jetHit === 'function') jetHit(u, amt);   // a Hangar jet loses parts (customjets.js)
  if (u.ctrl) Out.hurt(u.ctrl);
  if (u.def.domain === 'sea' && !u.ctrl && !u.rolled && u.hp < u.maxHp * 0.25) {
    u.rolled = true;
    if (!TH.story && Math.random() < 0.38 && (!WAR || (pl && pl.team !== u.team))) { defect(u, pl); return; }
  }
  if (u.hp <= 0) {
    // a player's aircraft doesn't just vanish: it goes down in flames, and they can bail out (X) or aim the wreck
    if (u.ctrl && u.def.domain === 'air' && !u.takeoff && !TH.noChutes && u.pos.y - ground(u.pos.x, u.pos.z) > 12) { doom(u, att, pl); return; }
    kill(u, att, pl);
  }
}
function doom(u, att, pl) {
  u.hp = 0; u.doomed = time + 9; u.doomAtt = att; u.doomPl = pl; u.target = null;
  tellU(u, 'You are going down! Press X to BAIL OUT, or steer the burning plane into the enemy.', 'bad');
}
// a kamikaze (or a plane going down) hits something or the ground: one big explosion that hurts whatever it hit
function crashBlast(u, hit) {
  if (u.dead) return;
  const d = u.def, kami = !!d.kami, pl = u.ctrl || null, pos = centerOf(u, V());
  const dmg = (kami ? d.kamiDmg : Math.min(500, u.maxHp * 0.6 + 60)) * (pl ? 1 : 0.75), R = kami ? d.kamiSplash : Math.max(14, d.radius * 2.2);
  explode(pos, R * 0.9); fx(pos, 0xffe08a, 2, R * 1.2, 0.5, 0, 0.9);
  if (terrainH(pos.x, pos.z) < World.water && pos.y < World.water + 4) splashFx(pos, R);
  if (hit && !hit.dead) damage(hit, dmg, u, pl, true);
  for (const e of units.slice()) {
    if (e === u || e === hit || e.dead || e.team === u.team || PERSON[e.def.role]) continue;
    const dd = distToUnit(e, pos); if (dd < R) damage(e, dmg * 0.6 * (1 - dd / R), u, pl, true);
  }
  if (pl && hit) tell(pl, `${kami ? 'Kamikaze strike' : 'You crashed into'} the ${hit.def.name}!`, 'gold');
  u.noBlast = true;
  kill(u, u.doomAtt || null, u.doomPl || null);
}
function kamiHit(u) {
  const r = u.def.radius * 0.55;
  for (const e of units) {
    if (e === u || e.team === u.team || e.dead || PERSON[e.def.role]) continue;
    const reach = (e.def.len ? e.def.len * 0.5 : e.def.radius) + r + 4;
    if (Math.abs(e.pos.x - u.pos.x) > reach || Math.abs(e.pos.z - u.pos.z) > reach) continue;
    if (distToUnit(e, u.pos) < r) { crashBlast(u, e); return true; }
  }
  return false;
}
function defect(u, pl) {
  const old = u.team; u.team = WAR ? pl.team : 1 - old;
  u.hp = Math.max(u.hp, u.maxHp * 0.4); u.target = null; u.aaTarget = null; u.route = null; u.patrol = null;
  TC.copy(u.pos).setY(u.pos.y + 14); fx(TC, 0xffffff, 3, 16, 1.2, 4, 0.7);
  for (const p of teamPlayers(u.team)) p.stats.defect++;
  const bonus = pl && pl.team === u.team ? bountyOf(u.def) : 0; if (bonus) pl.money += bonus;
  say(u.team, `${u.def.name} strikes her colours and DEFECTS to the ${SIDE_PL[u.team]}!${bonus ? ' +$' + bonus : ''}`, 'gold');
  say(old, `Mutiny! ${u.def.name} has defected to the ${SIDE_PL[u.team]}!`, 'bad');
}
function kill(u, att, pl) {
  if (u.dead) return;
  u.dead = true; const i = units.indexOf(u); if (i >= 0) units.splice(i, 1);
  // foe: the side that gets the credit (Warlords: whoever fired the shot; -1 nobody)
  const d = u.def, foe = WAR ? (pl ? pl.team : att && att.team !== undefined ? att.team : SKIRMISH ? 1 - u.team : -1) : 1 - u.team;
  const person = !!PERSON[d.role];
  explode(centerOf(u, TA), person ? 2 : d.len ? d.len * 0.45 : d.radius * 2.4);
  const b = person ? 0 : bountyOf(d);
  if (person) { }
  else if (pl && pl.team === foe) { const cr = Math.max(10, Math.round(b * 0.4 / 5) * 5); pl.money += b; pl.stats.kills++; pl.stats.credits += cr; pl.stats.killCr += cr; tell(pl, `Destroyed ${d.name}  +$${b} · +${cr} credits`, 'gold'); }
  else if (foe >= 0) teamAI[foe].budget += b * 0.5;
  if (WAR && foe >= 0 && foe !== u.team) Score[foe] += u.ctrl ? 15 : d.model === 'hq' ? 0 : d.domain === 'bld' ? 3 : NONCOMBAT[d.role] ? 1 : 2;
  if (d.domain === 'bld') say(u.team, `We lost a ${d.name}!`, 'bad');
  Out.killed(u);
  if (d.domain === 'bld') { const pl_ = plots[u.team].find(p => p.unit === u); if (pl_) { pl_.unit = null; pl_.rubble = u.id; } const cp = POINTS.find(p => p.post === u); if (cp) cp.rubble = u.id; }
  const raft = aftermath(u);
  if (u.ctrl) {
    const p = u.ctrl; if (p.unit === u) p.unit = null;
    if (raft) { setControl(p, raft); tell(p, 'Abandon ship! You made it into a yellow life raft. Paddle to a friendly ship or the shore (or press M to rejoin the battle).', 'bad'); }
    else { Out.died(p, u); tell(p, PERSON[d.role] ? 'You were killed.' : 'Your vehicle was destroyed.', 'bad'); }
  }
  if (d.model === 'hq' && !TH.story) { if (LORDS) hqSacked(u, foe); else endBattle(1 - u.team); }
  if (d.model === 'prison') rebuilds.push({ id: 'prison', team: u.team, at: time + 60, x: u.pos.x, z: u.pos.z, yaw: u.yaw, wreck: u.id });
}
// what is left after a vehicle is destroyed: the crew of a ship that was on the surface take to the life rafts,
// pilots of computer aircraft often bail out, the prisoners in a prison van run for it, and the wreck blows up 10 s later
function aftermath(u) {
  const d = u.def; let raft = null;
  if (u.carry) freeCaptives(u);
  if (PERSON[d.role] || d.domain === 'bld') return null;
  if (d.domain === 'sea' && d.model !== 'seafort' && !TH.noRafts && !TH.medieval && !(d.sub && u.dive > 0.5)) raft = abandonShip(u);
  if (d.domain === 'air' && !u.ctrl && !u.bailed && !d.kami && !u.noBlast && !TH.noChutes && u.pos.y - ground(u.pos.x, u.pos.z) > 35 && Math.random() < 0.55) spawnPilot(u, null);
  if (!u.noBlast && !TH.noBlast) {
    const R = Math.max(18, Math.min(70, d.len ? d.len * 0.55 : d.radius * 3.2)), dmg = Math.min(450, Math.max(60, u.maxHp * 0.3));
    let x = u.pos.x, z = u.pos.z, y = u.pos.y;
    if (d.domain === 'air') {                  // where the falling wreck comes down
      const t = Math.min(4, Math.sqrt(Math.max(0, 2 * (u.pos.y - ground(x, z)) / 32)));
      x += u.vel.x * t * 0.75; z += u.vel.z * t * 0.75; y = ground(x, z);
    } else if (d.domain === 'sea') y = World.water;
    blasts.push({ at: time + 10, warn: time + 7, x, y, z, r: R, dmg, name: d.name, fxT: 0 });
  }
  return raft;
}
// Warlords: a sacked headquarters scores big for whoever did it, and is rebuilt a minute later
function hqSacked(u, foe) {
  const t = u.team;
  if (foe >= 0 && foe !== t) { Score[foe] += 100; say(foe, `We sacked the ${TEAM_NAME[t]} headquarters! +100 score`, 'gold'); Out.banner(foe, 'Headquarters sacked', `${lord(t)} is reeling`); }
  Out.banner(t, 'Our headquarters is sacked', 'It will be rebuilt in a minute. Take back your Keep!');
  for (const o of TEAMS) if (o !== t && o !== foe) say(o, `${foe >= 0 ? lord(foe) : 'Someone'} sacked the headquarters of ${lord(t)}`, '');
  hqRebuild.push({ team: t, at: time + 60, x: u.pos.x, z: u.pos.z, yaw: u.yaw, wreck: u.id });
}
function warTick() {
  for (let i = hqRebuild.length - 1; i >= 0; i--) {
    const r = hqRebuild[i]; if (time < r.at) continue;
    hqRebuild.splice(i, 1); Out.clearWreck(r.wreck);
    const u = spawn('hq', r.team, r.x, r.z, { yaw: r.yaw, build: true }); u.shieldT = time + 90;
    say(r.team, 'Our headquarters has been rebuilt.', 'good');
  }
}
function leader() { let w = 0; for (const t of TEAMS) if (Score[t] > Score[w]) w = t; return w; }

// -------------------------------------------------------------- survivors and prisoners
// A pilot drifts down under a parachute (spawnPilot); in the sea they climb into a life raft (toRaft). A raft paddles to
// a friendly ship (rescued) or the shore (the pilot wades out). Enemy prison vans arrest pilots on the ground and beaten
// rifle squads and drive them to their prison; a player taken that way loses $100 (jail).
function spawnPilot(u, pl) {
  const g = ground(u.pos.x, u.pos.z), n = spawn(sideId('pilot', u.team) || 'pilot', u.team, u.pos.x, u.pos.z, { yaw: u.yaw });
  n.chute = Math.max(4, u.pos.y - g - 2); n.pos.y = g + n.chute; n.prev.copy(n.pos);
  n.drift = V().set(u.vel.x * 0.12, 0, u.vel.z * 0.12); n.lifeT = time + 75;
  if (pl) setControl(pl, n);
  return n;
}
function bailOut(pl) {
  const u = pl.unit; if (!u || u.dead || u.def.domain !== 'air') return false;
  if (TH.noChutes) { tell(pl, TH.story ? 'Stay with her! We need you up here.' : TH.medieval ? 'Parachutes have not been invented yet. Hold on tight!' : 'There is nowhere to land out here.', 'bad'); return false; }
  if (u.takeoff || u.pos.y - ground(u.pos.x, u.pos.z) < 18) { tell(pl, 'Too low to bail out: climb first!', 'bad'); return false; }
  u.bailed = true; u.ctrl = null; pl.unit = null;
  if (!u.doomed) { u.doomed = time + 12; u.doomAtt = null; u.doomPl = null; }
  spawnPilot(u, pl);
  tell(pl, 'You bailed out! Float down, then make for friendly lines. Look out for enemy prison vans. Press M to rejoin the battle.', 'good');
  return true;
}
function toRaft(u) {
  const r = spawn(sideId('raft', u.team) || 'raft', u.team, u.pos.x, u.pos.z, { yaw: u.yaw }), pl = u.ctrl;
  r.lifeT = time + 90; despawn(u); splashFx(r.pos, 3);
  if (pl) { setControl(pl, r); tell(pl, 'Splashdown! You climb into your yellow life raft. Paddle to a friendly ship or the shore.', ''); }
  return r;
}
// the crew take to the rafts: one to three of them round the ship (the first is the player's, if they commanded her)
function abandonShip(u) {
  const d = u.def, n = clamp(Math.round((d.len || 20) / 40) + 1, 1, 3), sy = Math.sin(u.yaw), cy = Math.cos(u.yaw), out = [];
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? -1 : 1, k = (d.beam || 4) / 2 + 6, along = rnd(-(d.len || 10) / 3, (d.len || 10) / 3);
    const x = u.pos.x + cy * side * k + sy * along, z = u.pos.z - sy * side * k + cy * along;
    const r = spawn(sideId('raft', u.team) || 'raft', u.team, x, z, { yaw: u.yaw + side * Math.PI / 2 }); r.lifeT = time + 100; out.push(r);
  }
  return out[0] || null;
}
function seaFriend(u, e) { return e.team === u.team && e.def.domain === 'sea' && !PERSON[e.def.role] && !e.dead && !(e.def.sub && e.dive > 0.5); }
function raftWork(u) {
  for (const e of units) {
    if (!seaFriend(u, e) || Math.abs(e.pos.x - u.pos.x) > 90 || Math.abs(e.pos.z - u.pos.z) > 90) continue;
    if (distToUnit(e, u.pos) < 6) { rescue(u, e); return; }
  }
  if (u.aground) { toShore(u); return; }
  if (!u.ctrl && time > (u.lifeT || 0)) despawn(u);
}
function rescue(u, ship) {
  const pl = u.ctrl; despawn(u); TC.copy(u.pos); TC.y += 2; fx(TC, 0xffffff, 1, 4, 0.6, 2, 0.6);
  if (pl) {
    if (!ship.ctrl && !NONCOMBAT[ship.def.role]) { setControl(pl, ship); tell(pl, `Rescued! The crew of the ${ship.def.name} pulled you aboard, and you take command.`, 'good'); }
    else { tell(pl, `Rescued by the ${ship.def.name}! Pick a vehicle to rejoin the battle.`, 'good'); Out.freed(pl, 'rescued'); }
  } else if (ship.ctrl) { ship.ctrl.money += 50; tell(ship.ctrl, 'You picked up the crew of a life raft. +$50', 'good'); }
}
function toShore(u) {
  let x = u.pos.x, z = u.pos.z; const sy = Math.sin(u.yaw), cy = Math.cos(u.yaw);
  for (let k = 0; k < 24 && sdf(x, z) < 4; k++) { x += sy * 6; z += cy * 6; }
  if (sdf(x, z) < 4) return;
  const pl = u.ctrl, n = spawn(sideId('pilot', u.team) || 'pilot', u.team, x, z, { yaw: u.yaw }); n.lifeT = time + 60;
  despawn(u);
  if (pl) { setControl(pl, n); tell(pl, 'You paddled ashore. You are on foot now: watch out for enemy prison vans!', ''); }
}
function aiRaft(u) {
  let best = null, bd = 900;
  for (const e of units) if (seaFriend(u, e)) { const dd = hdist(u.pos, e.pos); if (dd < bd) { bd = dd; best = e; } }
  let want;
  if (best) want = Math.atan2(best.pos.x - u.pos.x, best.pos.z - u.pos.z);
  else { const g = sdGrad(u.pos.x, u.pos.z); want = Math.atan2(g[0], g[1]); }       // no ship in sight: make for the shore
  u.turnIn = clamp(angDiff(want, u.yaw) * 2, -1, 1); u.throttle = 0.8;
}
// a pilot the computer looks after walks back toward the nearest point their side holds, and is picked up there
function aiPilot(u) {
  if (u.chute > 0) return;
  if (!u.safe) {
    let best = BASE[u.team], bd = hdist(u.pos, best);
    for (const p of POINTS) if (!p.sea && p.owner === u.team) { const dd = hdist(u.pos, p); if (dd < bd) { bd = dd; best = p; } }
    u.safe = best;
  }
  if (hdist(u.pos, u.safe) < 45 || time > (u.lifeT || 0)) { despawn(u); return; }
  u.turnIn = clamp(angDiff(Math.atan2(u.safe.x - u.pos.x, u.safe.z - u.pos.z), u.yaw) * 2, -1, 1); u.throttle = 1;
}
function prisonOf(team) { for (const u of units) if (u.def.model === 'prison' && u.team === team && !u.dead) return u; return null; }
// where a van takes its prisoners: its side's prison if that is near enough, otherwise the nearest building its side
// holds on the same island (a command post, a house, a factory ...), so a ride never crosses the whole map
function jailOf(van) {
  const isl = islandOf(van.pos.x, van.pos.z); let best = null, bd = 1e9, pr = null, pd = 1e9;
  for (const u of units) {
    if (u.team !== van.team || u.dead || u.def.domain !== 'bld' || u.built < 1 || u.def.model === 'seafort' || ground(u.pos.x, u.pos.z) < World.water || islandOf(u.pos.x, u.pos.z) !== isl) continue;
    const dd = hdist(u.pos, van.pos);
    if (u.def.model === 'prison') { if (dd < pd) { pd = dd; pr = u; } } else if (dd < bd) { bd = dd; best = u; }
  }
  return pr && pd < bd + 1200 ? pr : best || pr || prisonOf(van.team);
}
// who a prison van can arrest: a pilot on the ground, or a rifle squad that is nearly beaten
function capturable(e, team) {
  if (e.team === team || e.dead) return false;
  return (e.def.role === 'pilot' && !(e.chute > 0)) || (e.def.model === 'squad' && e.hp < e.maxHp * 0.35);
}
function prisonWork(u) {
  if ((u.carry ? u.carry.length : 0) < 6) for (const e of units) {
    if (!capturable(e, u.team) || Math.abs(e.pos.x - u.pos.x) > 14 || Math.abs(e.pos.z - u.pos.z) > 14) continue;
    if (hdist(e.pos, u.pos) < u.def.radius + 5) { arrest(u, e); break; }
  }
  if (!u.carry || !u.carry.length) return;
  if (!u.jailTo || u.jailTo.dead || time > (u.jailT || 0)) { u.jailTo = jailOf(u); u.jailT = time + 5; }
  const pr = u.jailTo, late = u.rideT && time > u.rideT && u.carry.some(c => c.pl);   // a long ride: they get there in the end
  if (pr && (late || hdist(u.pos, pr.pos) < pr.def.radius + 30)) lockUp(u, pr);
}
function arrest(van, e) {
  (van.carry = van.carry || []).push({ pl: e.ctrl || null, name: e.def.name });
  const pl = e.ctrl;
  if (pl) {
    e.ctrl = null; if (pl.unit === e) pl.unit = null; pl.captive = van; van.siren = true; van.rideT = time + 75;
    van.jailTo = jailOf(van); van.jailT = time + 5;
    Out.captive(pl, van);
    tell(pl, `CAPTURED by an enemy ${van.def.name}! They are driving you to their ${van.jailTo ? van.jailTo.def.name.toLowerCase() : 'prison'}, where you'll lose $100. (Enter skips the ride.)`, 'bad');
    say(van.team, `Our ${van.def.name} has captured ${pl.name}!`, 'gold');
  }
  TC.copy(e.pos); TC.y += 2; fx(TC, 0xffffff, 1, 5, 0.6, 2, 0.6);
  despawn(e);
  tellU(van, `Arrested: ${e.def.name}! ${van.carry.length} aboard. Drive to your prison to lock them up.`, 'good');
}
function jail(pl, van) {
  const lost = Math.max(0, Math.min(100, Math.floor(pl.money))); pl.money -= lost; pl.captive = null;
  tell(pl, `Locked up by the ${TEAM_NAME[van.team]}. You lost $${lost}. Pick a vehicle to rejoin the battle.`, 'bad');
  Out.freed(pl, 'jailed');
}
function lockUp(van, pr) {
  const n = van.carry.length, pay = 100 * n;
  for (const c of van.carry) if (c.pl && c.pl.captive === van) jail(c.pl, van);
  van.carry = []; van.siren = false; van.rideT = 0; pr.inmates = (pr.inmates || 0) + n;
  if (van.ctrl) { const p = van.ctrl; p.money += pay; p.stats.credits += 30 * n; p.stats.killCr += 30 * n; tell(p, `${n} prisoner${n > 1 ? 's' : ''} locked up! +$${pay} · +${30 * n} credits`, 'gold'); }
  else teamAI[van.team].budget += pay * 0.5;
  say(van.team, `${van.def.name} locked up ${n} prisoner${n > 1 ? 's' : ''}`, 'good');
}
// a captive player can skip the ride: straight to the cells
function jailNow(pl) {
  const van = pl.captive; if (!van) return;
  van.carry = (van.carry || []).filter(c => c.pl !== pl); van.siren = van.carry.some(c => c.pl);
  if (van.ctrl) { van.ctrl.money += 100; tell(van.ctrl, `Your prisoner ${pl.name} was locked up. +$100`, 'gold'); } else teamAI[van.team].budget += 50;
  jail(pl, van);
}
function freeCaptives(van) {
  for (const c of van.carry) if (c.pl && c.pl.captive === van) { c.pl.captive = null; tell(c.pl, 'The prison van was destroyed. You escaped!', 'gold'); Out.freed(c.pl, 'escaped'); }
  van.carry = [];
}
// a computer prison van: hunts for someone to arrest behind the fighting, and takes a full load (or a player) home
function aiPrison(u, dt) {
  const load = u.carry ? u.carry.length : 0, hurry = load && u.carry.some(c => c.pl), pr = load ? u.jailTo || jailOf(u) : null;
  u.huntT = (u.huntT || 0) - dt;
  if (u.huntT <= 0) {
    u.huntT = 1; u.prey = null;
    if (load < 4 && !hurry) { let bd = 1600; for (const e of units) if (capturable(e, u.team)) { const dd = hdist(e.pos, u.pos); if (dd < bd) { bd = dd; u.prey = e; } } }
  }
  let gx, gz, stop = 0;
  if (u.prey && capturable(u.prey, u.team)) { gx = u.prey.pos.x; gz = u.prey.pos.z; }
  else if (load && pr) { gx = pr.pos.x; gz = pr.pos.z; stop = 5; }
  else { const s = WAR ? BASE[u.team] : stage(u.team, 1); gx = s.x + (u.id % 5 - 2) * 30; gz = s.z + ((u.id >> 2) % 5 - 2) * 30; stop = 45; }
  driveTo(u, gx, gz, stop);
}
function driveTo(u, gx, gz, stop) {
  const dist = Math.hypot(gx - u.pos.x, gz - u.pos.z);
  navTo(u.pos.x, u.pos.z, gx, gz, false, NV);
  let want = Math.atan2(NV.x - u.pos.x, NV.z - u.pos.z);
  if (sdf(u.pos.x + Math.sin(u.yaw) * 25, u.pos.z + Math.cos(u.yaw) * 25) < 12) {
    const g = sdGrad(u.pos.x, u.pos.z); let tx = -g[1], tz = g[0]; if (tx * (gx - u.pos.x) + tz * (gz - u.pos.z) < 0) { tx = -tx; tz = -tz; }
    want = Math.atan2(g[0] + tx * 0.8, g[1] + tz * 0.8);
  }
  const dy = angDiff(want, u.yaw);
  u.turnIn = clamp(dy * 2, -1, 1); u.throttle = dist > stop ? (Math.abs(dy) < 1 ? 1 : 0.3) : 0; u.aimYaw = u.yaw;
}
// ---- fires left by firebombs, and wrecks that blow up 10 s after they were destroyed
function tickFires(dt) {
  fireT -= dt; if (fireT > 0) return; fireT = 0.5;
  for (let i = fires.length - 1; i >= 0; i--) {
    const f = fires[i]; if (time > f.until) { fires.splice(i, 1); continue; }
    for (let k = 0; k < 2; k++) { const a = rnd(0, 6.283), r = rnd(0, f.r * 0.8); TC.set(f.x + Math.sin(a) * r, 0, f.z + Math.cos(a) * r); TC.y = ground(TC.x, TC.z) + 1; fx(TC, Math.random() < 0.5 ? 0xff7a20 : 0xffb040, 1.5, 5, 0.7, 4, 0.8); }
    for (const u of units.slice()) {
      if (u.dead || u.team === f.team || u.def.domain === 'air' || Math.abs(u.pos.x - f.x) > f.r + 20 || Math.abs(u.pos.z - f.z) > f.r + 20) continue;
      if (distToUnit(u, TC.set(f.x, ground(f.x, f.z), f.z)) < f.r) damage(u, f.dps * 0.5, f.owner, f.pl);
    }
  }
}
function tickBlasts(dt) {
  for (let i = blasts.length - 1; i >= 0; i--) {
    const b = blasts[i];
    if (b.warn && time > b.warn) {
      b.warn = 0;
      for (const pl of players) if (pl.unit && Math.hypot(pl.unit.pos.x - b.x, pl.unit.pos.z - b.z) < b.r * 1.6) tell(pl, `The burning wreck of the ${b.name} is about to blow! Get clear!`, 'bad');
    }
    b.fxT -= dt; if (b.fxT <= 0) { b.fxT = time > b.at - 3 ? 0.3 : 0.9; TC.set(b.x + rnd(-2, 2), b.y + 2, b.z + rnd(-2, 2)); fx(TC, 0xff8a20, 1, time > b.at - 3 ? 6 : 4, 0.5, 3, 0.8); }
    if (time < b.at) continue;
    blasts.splice(i, 1);
    TB.set(b.x, b.y + 2, b.z); explode(TB, b.r); fx(TB, 0xfff0b0, 2, b.r * 1.1, 0.45, 0, 0.9);
    for (const e of units.slice()) {
      if (e.dead || PERSON[e.def.role] || (e.def.domain === 'air' && e.pos.y - b.y > b.r)) continue;
      const dd = distToUnit(e, TB); if (dd < b.r) damage(e, b.dmg * (1 - dd / b.r), null, null, true);
    }
  }
  for (let i = rebuilds.length - 1; i >= 0; i--) {
    const r = rebuilds[i]; if (time < r.at) continue;
    rebuilds.splice(i, 1); Out.clearWreck(r.wreck); spawn(r.id, r.team, r.x, r.z, { yaw: r.yaw, build: true });
  }
}
// ---- battle setup: how big each side's forces are and which vehicles they field (side 0: the player's side, 1: the enemy)
function forceSide(team) { return WAR ? (team === 0 ? 0 : 1) : team === ALLY ? 0 : 1; }
function canonId(id) { const d = DEFS[id]; return d && d.team === AXIS && d.base ? d.base : id; }
const ONLY = TH.only ? new Set(Object.values(TH.only).flat()) : null;      // this theatre's own list of vehicles
function allowed(id, team) { if (ONLY && !ONLY.has(canonId(id))) return false; const f = Rules.forces, o = f && f.off && f.off[forceSide(team)]; return !o || !o.includes(canonId(id)); }
function sizeOf(team) { const f = Rules.forces; return f && f.size ? f.size[forceSide(team)] || 1 : 1; }
function setForces(o) {
  if (!o || typeof o !== 'object') { Rules.forces = null; return; }
  const sz = Array.isArray(o.size) ? o.size : [1, 1], off = Array.isArray(o.off) ? o.off : [[], []];
  Rules.forces = { size: [0, 1].map(i => clamp(+sz[i] || 1, 0.25, 2.5)), off: [0, 1].map(i => (Array.isArray(off[i]) ? off[i] : []).filter(id => typeof id === 'string' && DEFS[id]).slice(0, 200)) };
  const nat = o.nature && typeof o.nature === 'object' ? o.nature : {}, keep = {}; for (const k of ['storms', 'disasters', 'animals', 'day']) if ([0, 1, 2].includes(nat[k])) keep[k] = nat[k];      // hazards.js: natureOf
  Rules.forces.nature = keep;
}
// a side's starting force, resized and with the vehicles it may not field swapped for ones it may
function startForce(team, ids, basic) {
  const k = sizeOf(team), out = [], pool = ROSTER[KIT[team]].filter(i => has(i) && allowed(i, team) && !NONCOMBAT[DEFS[i].role] && !DEFS[i].max && DEFS[i].role !== 'prison');
  const fix = id => {
    if (NONCOMBAT[DEFS[id].role]) return allowed(id, team) ? id : null;
    const i = has(id) ? id : basic[DEFS[id].domain]; if (allowed(i, team)) return i;
    const same = pool.filter(j => DEFS[j].domain === DEFS[id].domain);
    return same.length ? same[Math.floor(Math.random() * same.length)] : null;
  };
  for (let i = 0, n = Math.round(ids.length * k); i < n; i++) { const id = fix(ids[i % ids.length]); if (id) out.push(id); }
  return out;
}

// -------------------------------------------------------------- AI
function weight(d, e) {
  const ed = e.def.domain;
  if (PERSON[e.def.role] || e.doomed) return 0;
  if (d.role === 'fighter' && SPACE) return ed === 'air' ? 3 : ed === 'sea' ? 1.6 : 0.6;
  if (d.role === 'fighter' && TH.medieval) return ed === 'air' ? 2 : ed === 'land' ? 1.6 : ed === 'sea' ? 1.6 : e.def.model === 'hq' ? 0.5 : 1.3;
  switch (d.role) {
    case 'kamikaze': return ed === 'sea' ? 3 : ed === 'land' ? (e.def.armor ? 1.5 : 0.6) : ed === 'bld' ? (e.def.model === 'hq' ? 0 : 1.2) : 0;
    case 'fighter': return ed === 'air' ? 3 : ed === 'land' ? (e.def.armor ? 0.5 : 1.2) : ed === 'sea' ? 0.25 : 0.15;
    case 'bomber': return ed === 'bld' ? 3 : ed === 'sea' ? 2 : ed === 'land' ? 1 : 0;
    case 'torpedo': return ed === 'sea' ? 1 : 0;
    case 'aa': return ed === 'air' ? 3 : ed === 'land' ? 1 : ed === 'bld' ? 0.6 : 0;
    case 'infantry': case 'tank': return ed === 'land' ? 2 : ed === 'bld' ? 1.5 : ed === 'sea' ? 0.4 : 0;
    case 'warship': case 'carrier': return ed === 'sea' ? 2 : ed === 'land' ? 1 : ed === 'bld' ? 1 : 0;
    case 'heli': return ed === 'land' ? 2.5 : ed === 'bld' ? 1 : ed === 'sea' ? 0.8 : 0.4;
    case 'gunship': return ed === 'land' ? 2.5 : ed === 'bld' ? 2 : ed === 'sea' ? 1.2 : 0;
    case 'sub': return ed === 'sea' ? 2 : 0;
  }
  return 0;
}
function pickTarget(u) {
  const d = u.def; if (!d.gun && !d.alt) { u.target = null; return; }
  const far = d.role === 'bomber' || d.role === 'torpedo' || d.role === 'gunship' || d.role === 'kamikaze';
  const sight = far ? 99999 : (d.domain === 'air' ? 1300 : d.domain === 'sea' ? 950 : Math.max(520, d.gun ? d.gun.range : 0)) * World.vis;
  let best = null, bs = 1e9;
  for (const e of units) {
    if (e.team === u.team) continue;
    let w = weight(d, e); if (w <= 0) continue;
    if (e.def.model === 'hq' && !hqOpen(e.team)) continue;
    const dist = u.pos.distanceTo(e.pos); if (dist > spotR(e, sight)) continue;
    if (e.def.sub && e.dive > 0.5 && (!(d.asw || d.sub || d.role === 'torpedo') || dist > 450)) continue;   // only sonar finds a dived sub
    if (d.sub && NONCOMBAT[e.def.role]) w *= 2;
    const ed = e.def.domain;
    if (d.domain === 'land' && ed === 'sea' && dist > d.gun.range) continue;
    if (d.domain === 'sea' && (ed === 'land' || ed === 'bld') && dist > d.gun.range + 120) continue;
    const s = dist / w; if (s < bs) { bs = s; best = e; }
  }
  u.target = best;
}
function pickAA(u) {
  const r = u.def.aa.range * Math.max(World.vis, 0.5); let best = null, bd = r;
  for (const e of units) { if (e.team === u.team || e.def.domain !== 'air' || e.doomed) continue; const dd = u.pos.distanceTo(e.pos); if (dd < bd && dd < spotR(e, r)) { bd = dd; best = e; } }
  u.aaTarget = best;
}
function autoAA(u, dt) {
  u.aaT -= dt; if (u.aaT <= 0) { u.aaT = 0.5; pickAA(u); }
  const t = u.aaTarget; if (!t || t.dead || t.team === u.team) { u.aaTarget = null; return; }
  const a = u.def.aa, dist = u.pos.distanceTo(t.pos);
  if (u.def.domain === 'bld') u.aimYaw = Math.atan2(t.pos.x - u.pos.x, t.pos.z - u.pos.z);
  if (u.cdAA > 0 || dist > a.range) return;
  u.cdAA = a.rate * World.reload * vehHurt(u).aa;
  const o = TB.copy(u.pos); o.y += (u.def.centerY || 2) + (u.def.len ? u.def.beam * 0.7 : 2);
  if (u.def.domain === 'air') o.y = u.pos.y + 2;
  const vel = 620, tt = dist / vel;
  const dir = V().copy(t.pos).addScaledVector(t.vel, tt).sub(o).normalize();
  const sp = 0.035; dir.x += rnd(-sp, sp); dir.y += rnd(-sp, sp); dir.z += rnd(-sp, sp); dir.normalize();
  addProj('bullet', o, dir.multiplyScalar(vel), u, a.dmg, 0, a.range * 1.2 / vel);
  if (Math.random() < 0.3) sfx('gun', u.pos);
}
// bunkers and coastal batteries: their crews shoot at soldiers, vehicles, landing craft and ships in range
function shoreGun(u, dt) {
  const g = u.def.sg; u.thinkT -= dt;
  if (u.thinkT <= 0) {
    u.thinkT = 0.6; let best = null, bd = g.range * Math.max(0.6, World.vis);
    for (const e of units) {
      const ed = e.def.domain; if (e.team === u.team || e.dead || ed === 'air' || ed === 'bld' || PERSON[e.def.role] || (e.def.sub && e.dive > 0.5)) continue;
      const dd = hdist(u.pos, e.pos) / (g.sea ? (ed === 'sea' && e.def.armor ? 2 : 1) : ed === 'land' && !e.def.armor ? 1.6 : 1); if (dd < bd && hdist(u.pos, e.pos) < g.range) { bd = dd; best = e; }
    }
    u.target = best;
  }
  const t = u.target; if (!t || t.dead) return;
  const dist = u.pos.distanceTo(t.pos); u.aimYaw = Math.atan2(t.pos.x - u.pos.x, t.pos.z - u.pos.z);
  if (u.cdGun > 0) return; u.cdGun = g.rate * World.reload * rnd(0.8, 1.3);
  centerOf(t, TA).addScaledVector(t.vel, dist / g.vel); if (g.sea) { TA.x += rnd(-9, 9); TA.z += rnd(-9, 9); }
  shoot(u, g, TA, 0.012);
}
function setBreak(u, t, dist, alt, jink) {
  u.breakT = t; const y = u.yaw + (jink ? rnd(-1.1, 1.1) : rnd(-0.3, 0.3));
  u.breakPt.set(u.pos.x + Math.sin(y) * dist, alt, u.pos.z + Math.cos(y) * dist);
}
function patrolPoint(u) {
  const d = u.def, cx = v => clamp(v, -MAP.x * 0.95, MAP.x * 0.95), cz = v => clamp(v, -MAP.z * 0.95, MAP.z * 0.95);
  if (TH.story) { const o = u.order || (u.team === AXIS && players[0] && players[0].unit ? players[0].unit.pos : units.find(e => e.team !== u.team) || u).pos || u.pos, x = cx(o.x + rnd(-350, 350)), z = cz(o.z + rnd(-350, 350)); return V().set(x, ground(x, z) + rnd(120, 200), z); }
  if (WAR) {                           // somewhere worth fighting over: a point to take, or one of our own
    const sea = d.role === 'torpedo', o = Math.random() < 0.7 ? warGoal(u.team, sea, u.pos, u.id + Math.floor(time / 30)) : null, q = o || warHold(u.team, sea, u.id);
    const x = cx(q.x + rnd(-500, 500)), z = cz(q.z + rnd(-500, 500));
    return V().set(x, d.role === 'bomber' ? 190 : sea ? 100 : SPACE ? rnd(-130, 220) : ground(x, z) + rnd(110, 200), z);
  }
  if (d.role === 'torpedo') { const f = frontPos(SEA_LANE); return V().set(cx(f.x + rnd(-900, 900)), 100, cz(f.z + rnd(-700, 700))); }
  const lane = Math.floor(Math.random() * LANES);
  if (d.role === 'bomber') { const sp = stage(u.team, lane); return V().set(sp.x + rnd(-300, 300), 190, sp.z + rnd(-300, 300)); }
  const f = frontPos(lane), x = cx(f.x + rnd(-700, 700)), z = cz(f.z + rnd(-600, 600));
  return V().set(x, ground(x, z) + rnd(110, 200), z);
}
function aiAir(u, dt) {
  const d = u.def, t = u.target, g = T1, sy = Math.sin(u.yaw), cy = Math.cos(u.yaw);
  // look ahead along the flight path too, so the computer's pilots climb over mountains instead of into them
  const gr = Math.max(ground(u.pos.x, u.pos.z), ground(u.pos.x + sy * 160, u.pos.z + cy * 160), ground(u.pos.x + sy * 360, u.pos.z + cy * 360));
  if (d.role === 'cargo') {            // supply run: airport <-> far rear depot
    if (!u.route) {
      const ap = AIRPORT[u.team], dp = HOME[u.team].airDepot;
      u.route = { i: 1, loaded: false, pts: [V().set(ap.x, 80, ap.z), V().set(dp.x + rnd(-200, 200), 210, dp.z + rnd(-200, 200))] };
    }
    const r = u.route, p = r.pts[r.i]; g.copy(p);
    if (hdist(u.pos, p) < 90) { if (r.i === 0 && r.loaded) { deliver(u); r.loaded = false; } if (r.i === 1) r.loaded = true; r.i = 1 - r.i; }
  } else if (d.role === 'airlift') {
    if (u.cargo) { g.copy(u.dropPt); if (hdist(u.pos, u.dropPt) < 70) paradrop(u); }
    else { g.copy(u.exitPt); if (hdist(u.pos, u.exitPt) < 220) { despawn(u); return; } }
  }
  else if (u.breakT > 0) { u.breakT -= dt; g.copy(u.breakPt); if (SPACE) g.y = u.id % 2 ? 180 : -120; }
  else if (!t || (d.role === 'torpedo' && u.cdAlt > 0)) {
    if (!u.patrol || hdist(u.pos, u.patrol) < 160) u.patrol = patrolPoint(u);
    g.copy(u.patrol);
  } else {
    const hd = hdist(u.pos, t.pos), al = Math.abs(angDiff(Math.atan2(t.pos.x - u.pos.x, t.pos.z - u.pos.z), u.yaw));
    if (d.role === 'bomber') {
      const alt = Math.max(gr, t.pos.y) + (d.model === 'b52' ? 240 : 170);
      g.set(t.pos.x, alt, t.pos.z);
      const tf = Math.sqrt(Math.max(0, 2 * (u.pos.y - t.pos.y) / 40)), lead = u.speed * tf;
      if (u.cdAlt <= 0 && al < 0.25 && hd < lead + d.alt.count * 5 && hd > lead - 30) fireAlt(u, t.pos);
      if (hd < 40 || (hd < 260 && al > 1)) setBreak(u, 8, 1000, alt);
    } else if (d.role === 'kamikaze') {          // climb over the target, then dive straight into it
      const dist = u.pos.distanceTo(t.pos); centerOf(t, g).addScaledVector(t.vel, dist / Math.max(80, u.speed) * 0.7);
      if (hd > 650) g.y = Math.max(gr + 150, g.y + 140);
      else if (u.cdAlt <= 0 && hd < 420) fireAlt(u, g);
    } else if (d.role === 'gunship') {
      // a pylon turn: aim for a point a little further round a circle about the target, so it stays off the left wing
      const a = Math.atan2(u.pos.x - t.pos.x, u.pos.z - t.pos.z) + (hd > 600 ? 0 : 0.7);
      g.set(t.pos.x + Math.sin(a) * 340, Math.max(gr, t.pos.y) + 210, t.pos.z + Math.cos(a) * 340);
      const dist = u.pos.distanceTo(t.pos); centerOf(t, TA).addScaledVector(t.vel, dist / d.gun.vel);
      if (!u.ctrl && dist < d.gun.range) fireGun(u, TA, 0.02);           // a player's gunship: the player is on the guns
      if (!u.ctrl && u.cdAlt <= 0 && dist < d.alt.range) fireAlt(u, TA);
    } else if (d.role === 'torpedo') {
      g.set(t.pos.x, World.water + (hd > 650 ? 90 : 20), t.pos.z);
      if (hd < 340 && al < 0.15 && u.pos.y < World.water + 60) { fireAlt(u, t.pos); setBreak(u, 5, 800, World.water + 120, true); }
      else if (hd < 200) setBreak(u, 6, 900, World.water + 110);
    } else {
      const dist = u.pos.distanceTo(t.pos), air = t.def.domain === 'air';
      g.copy(t.pos).addScaledVector(t.vel, dist / d.gun.vel); g.y += t.def.centerY || 0;
      T2.subVectors(g, u.pos).normalize(); fwd(u.yaw, u.pitch, TA);
      const dot = T2.dot(TA);
      if (dist < d.gun.range && dot > 0.995) fireGun(u, g, 0.02);
      if (d.alt && d.alt.kind === 'shell' && u.cdAlt <= 0 && dist < d.alt.range * 0.8 && dot > 0.985) fireAlt(u, g);
      if (air && d.alt && d.alt.kind === 'aam' && u.cdAlt <= 0 && dist > 140 && dist < d.alt.range * 0.7 && dot > 0.9) fireAlt(u, t.pos);
      if (dist < (air ? 50 : 150) || (!air && dist < 260 && dot < 0.4)) setBreak(u, air ? 1.6 : 4.5, 550, gr + 150, true);
    }
  }
  u.steer.subVectors(g, u.pos).normalize();
  if (u.pos.y - gr < 40 && !(d.role === 'kamikaze' && t && hdist(u.pos, t.pos) < 260)) { u.steer.y = Math.max(u.steer.y, 0.5); u.steer.normalize(); }
}
function aiHeli(u, dt) {
  const d = u.def, t = u.target; let gx, gz, gy;
  if (t) {
    const a = Math.atan2(u.pos.x - t.pos.x, u.pos.z - t.pos.z) + 0.3 * (u.id % 2 ? 1 : -1);   // hold a stand-off orbit
    gx = t.pos.x + Math.sin(a) * 230; gz = t.pos.z + Math.cos(a) * 230;
    gy = Math.max(ground(u.pos.x, u.pos.z), t.pos.y) + (t.def.domain === 'air' ? 8 : 55);
    const d3 = u.pos.distanceTo(t.pos); centerOf(t, TA).addScaledVector(t.vel, d3 / d.gun.vel);
    u.aimYaw = Math.atan2(TA.x - u.pos.x, TA.z - u.pos.z);
    if (d3 < d.gun.range) fireGun(u, TA, 0.02);
    if (u.cdAlt <= 0 && d3 < d.alt.range && t.def.domain !== 'air') fireAlt(u, TA);
  } else {
    if (!u.patrol || hdist(u.pos, u.patrol) < 120) u.patrol = patrolPoint(u);
    gx = u.patrol.x; gz = u.patrol.z; gy = ground(u.pos.x, u.pos.z) + 70; u.aimYaw = Math.atan2(gx - u.pos.x, gz - u.pos.z);
  }
  T1.set(gx - u.pos.x, 0, gz - u.pos.z); const l = T1.length();
  if (l > 1) T1.multiplyScalar(Math.min(d.speed, l * 0.8) / l);
  u.hv.set(T1.x, clamp((gy - u.pos.y) * 0.8, -d.speed * 0.4, d.speed * 0.5), T1.z);
}
// Island warfare: when a ground unit's goal lies across the water it cannot drive there. It takes any point on
// its own island that is still open to it, otherwise it holds the nearest friendly point. Idle garrisons far
// behind the front are shipped out after a while (refunded to their commander) so they don't clog the force limit.
function garrison(u, dt, jx, jz, gx, gz) {
  u.hold = null;
  const here = islandOf(u.pos.x, u.pos.z);
  if (here < 0 || here === islandOf(gx, gz)) { u.idle = 0; return true; }
  let best = null, bd = 1e9, own = null, od = 1e9;
  for (const p of POINTS) {
    if (p.sea || p.isl !== here) continue;
    const dd = Math.hypot(p.x - u.pos.x, p.z - u.pos.z);
    if (p.owner !== u.team && canCap(p, u.team) && dd < bd) { bd = dd; best = p; }
    if (p.owner === u.team && dd < od) { od = dd; own = p; }
  }
  if (best) { u.lane = best.eng ? ENG_LANE : best.lane; u.hold = { x: best.x + jx, z: best.z + jz, stop: 20 }; u.idle = 0; return true; }
  const p = own || { x: u.pos.x, z: u.pos.z };
  u.hold = { x: p.x + jx * 2, z: p.z + jz * 2, stop: 40 };
  u.idle = u.target ? 0 : (u.idle || 0) + dt;
  if (u.idle > 90 && !u.mine) {
    const sp = stage(u.team, u.lane === ENG_LANE ? 1 : u.lane), front = islandOf(sp.x, sp.z) === here;
    let mates = 0; for (const v of units) if (v.team === u.team && v.def.domain === 'land' && v.idle > 30) mates++;
    if (!front || mates > 8) { teamAI[u.team].budget += (u.def.aiCost || u.def.cost) * 0.5; despawn(u); return false; }
    u.idle = 60;
  }
  return true;
}
function aiLand(u, dt) {
  const d = u.def, t = u.target; let gx, gz, stop;
  if (d.role === 'pilot') return aiPilot(u);
  if (d.role === 'prison') return aiPrison(u, dt);
  if (d.role === 'cargo' && u.order) { gx = u.order.x; gz = u.order.z; stop = 40; }
  else if (t) {
    gx = t.pos.x; gz = t.pos.z; stop = d.gun.range * 0.7;
    if (t !== u.foe || t.hp < u.foeHp) { u.foe = t; u.foeHp = t.hp; u.foeT = time; }
    else if (time - u.foeT > 7) stop = Math.min(stop, 45);       // nothing is getting through (a rise in between, say): close in
  }
  else if (d.role === 'cargo') {       // supply truck: base <-> depot up the road
    if (!u.route) {
      const b = BASE[u.team], s = FACE[u.team], dp = HOME[u.team].depot;
      u.route = { i: 1, loaded: false, pts: [{ x: b.x + s * 170, z: b.z + rnd(-60, 60) }, { x: dp.x + rnd(-60, 60), z: dp.z + rnd(-60, 60) }] };
    }
    const r = u.route, p = r.pts[r.i]; gx = p.x; gz = p.z; stop = 0;
    if (Math.hypot(gx - u.pos.x, gz - u.pos.z) < 35) { if (r.i === 0 && r.loaded) { deliver(u); r.loaded = false; } if (r.i === 1) r.loaded = true; r.i = 1 - r.i; }
  }
  else {                               // advance on this lane's objective and hold it
    if (TH.story) { const o = u.order || u.pos; gx = o.x; gz = o.z; stop = o.stop || 25; }
    else if (WAR) {
      const jx = (u.id % 5 - 2) * 30, jz = ((u.id >> 2) % 5 - 2) * 30;
      if (!u.goal || u.goal.owner === u.team || !canCap(u.goal, u.team) || time > (u.goalT || 0)) { u.goal = warGoal(u.team, false, u.pos, u.id); u.goalT = time + 20; }
      const o = u.goal || warHold(u.team, false, u.id);
      gx = o.x + jx * (u.goal ? 1 : 2); gz = o.z + jz * (u.goal ? 1 : 2); stop = u.goal ? 20 : 40;
    } else {
    if (u.lane === undefined) { let bd = 1e9; for (const p of POINTS) if (!p.sea) { const dd = Math.hypot(p.x - u.pos.x, p.z - u.pos.z); if (dd < bd) { bd = dd; u.lane = p.lane; } } }
    const jx = (u.id % 5 - 2) * 30, jz = ((u.id >> 2) % 5 - 2) * 30, eng = u.lane === ENG_LANE;
    const o = eng ? engObjective(u.team) : reach(u.team, u.lane);
    if (o) { gx = o.x + jx; gz = o.z + jz; stop = 20; }
    else if (eng && u.team === ALLY) { const p = ENG[ENG.length - 1]; gx = p.x + jx * 2; gz = p.z + jz * 2; stop = 30; }   // the homeland is secure: stand guard at the beach
    else if (eng) { const b = BASE[ALLY]; gx = b.x; gz = b.z + jx; stop = 60; }                                   // the homeland has fallen: on to the Allied headquarters
    else if (u.team === ALLY) { const b = BASE[AXIS]; gx = b.x; gz = b.z + jx; stop = 60; }      // lane won: on to the Axis capital
    else { const p = PT(0, u.lane); gx = p.x + jx; gz = p.z + jz; stop = 40; }                   // the Axis cannot cross the water: dig in on the coast
    if (TH.islands) {
      if (!garrison(u, dt, jx, jz, gx, gz)) return;
      if (u.hold) { gx = u.hold.x; gz = u.hold.z; stop = u.hold.stop; }
    }
    }
  }
  const dist = Math.hypot(gx - u.pos.x, gz - u.pos.z);
  navTo(u.pos.x, u.pos.z, gx, gz, false, NV);
  let want = Math.atan2(NV.x - u.pos.x, NV.z - u.pos.z);
  if (sdf(u.pos.x + Math.sin(u.yaw) * 25, u.pos.z + Math.cos(u.yaw) * 25) < 12) {   // water ahead: turn inland and along the shore toward the goal
    const g = sdGrad(u.pos.x, u.pos.z); let tx = -g[1], tz = g[0]; if (tx * (gx - u.pos.x) + tz * (gz - u.pos.z) < 0) { tx = -tx; tz = -tz; }
    want = Math.atan2(g[0] + tx * 0.8, g[1] + tz * 0.8);
  }
  const dy = angDiff(want, u.yaw);
  u.turnIn = clamp(dy * 2, -1, 1);
  u.throttle = dist > stop ? (Math.abs(dy) < 1 ? 1 : 0.3) : 0;
  if (t) {
    const d3 = u.pos.distanceTo(t.pos);
    centerOf(t, TA).addScaledVector(t.vel, d3 / d.gun.vel);
    u.aimYaw = Math.atan2(TA.x - u.pos.x, TA.z - u.pos.z);
    if (d3 < d.gun.range) fireGun(u, TA, 0.02);
    if (d.alt && d.alt.kind !== 'aam' && u.cdAlt <= 0 && d3 < (d.alt.range || 150) && (t.def.armor || TH.medieval)) fireAlt(u, TA);
  } else u.aimYaw = u.yaw;
  if (d.alt && d.alt.kind === 'aam' && u.cdAlt <= 0) {     // SAM launcher: fires on any aircraft in range, even while its gun is busy
    let air = t && t.def.domain === 'air' ? t : null;
    if (!air) { let bd = d.alt.range * 0.8 * World.vis; for (const e of units) if (e.team !== u.team && !e.dead && e.def.domain === 'air') { const dd = u.pos.distanceTo(e.pos); if (dd < bd && dd < spotR(e, d.alt.range * 0.8 * World.vis)) { bd = dd; air = e; } } }
    if (air) { const dd = u.pos.distanceTo(air.pos); if (dd > 100 && dd < d.alt.range * 0.8 * World.vis) fireAlt(u, air.pos, air); }
  }
}
function dockOf(team) { for (const u of units) if (u.def.model === 'dock' && u.team === team) return u; return null; }
function aiSea(u, dt) {
  const d = u.def, t = u.target; let gx, gz, thr = 1, direct = false;
  if (d.role === 'raft') return aiRaft(u);
  if (d.alt && d.alt.kind === 'aam' && u.cdAlt <= 0) { const r = d.alt.range * 0.6 * World.vis; let a = null, bd = r; for (const e of units) if (e.team !== u.team && !e.dead && e.def.domain === 'air') { const dd = u.pos.distanceTo(e.pos); if (dd < bd) { bd = dd; a = e; } } if (a) fireAlt(u, a.pos, a); else u.cdAlt = 0.6; }
  if (d.role === 'carrier' && u.cdAlt <= 0 && !u.ctrl) fireAlt(u, u.pos);
  if (u.order && (d.role === 'merchant' || !t)) { gx = u.order.x; gz = u.order.z; u.aimYaw = u.yaw; if (Math.hypot(gx - u.pos.x, gz - u.pos.z) < (u.order.stop || 40)) thr = 0.12; }
  else if (d.role === 'merchant') {
    if (!u.route) {
      const H = HOME[u.team];
      u.route = { i: 1, loaded: false, pts: [{ x: H.port.x + rnd(-40, 40), z: H.port.z + rnd(-40, 40) }, { x: H.seaFar.x + rnd(-200, 200), z: H.seaFar.z + rnd(-150, 150) }] };
    }
    const r = u.route, p = r.pts[r.i]; gx = p.x; gz = p.z;
    if (Math.hypot(gx - u.pos.x, gz - u.pos.z) < 60) {
      if (r.i === 0 && r.loaded) { deliver(u); r.loaded = false; }
      if (r.i === 1) r.loaded = true;
      r.i = 1 - r.i;
    }
  } else if (d.role === 'lander') {    // run in to the beach, unload, sail back out
    if (u.cargo) {
      gx = u.beach.x; gz = u.beach.z; const dd = Math.hypot(gx - u.pos.x, gz - u.pos.z); direct = dd < 500;
      if (dd < 40 || (u.aground && dd < 180)) unload(u);
    } else { gx = u.exit.x; gz = u.exit.z; if (Math.hypot(gx - u.pos.x, gz - u.pos.z) < 100) { despawn(u); return; } }
  } else if (t) {
    const dist = u.pos.distanceTo(t.pos), deep = t.def.sub && t.dive > 0.5;
    if (d.sub) u.diveT = 1;
    if (deep || dist > d.gun.range * 0.7 || (d.sub && dist > 330)) { gx = t.pos.x; gz = t.pos.z; }
    else { const b = Math.atan2(t.pos.x - u.pos.x, t.pos.z - u.pos.z) + Math.PI / 2 * (u.id % 2 ? 1 : -1); gx = u.pos.x + Math.sin(b) * 200; gz = u.pos.z + Math.cos(b) * 200; thr = 0.55; direct = true; }
    centerOf(t, TA).addScaledVector(t.vel, dist / d.gun.vel);
    u.aimYaw = Math.atan2(TA.x - u.pos.x, TA.z - u.pos.z);
    if (dist < d.gun.range && !deep) fireGun(u, TA, 0.015);
    if (d.alt && d.alt.kind === 'torpedo' && u.cdAlt <= 0 && t.def.domain === 'sea' && dist < 430) { TB.copy(t.pos).addScaledVector(t.vel, dist / 58 * 0.8); fireAlt(u, TB); }
    else if (d.alt && d.alt.kind === 'shell' && u.cdAlt <= 0 && !deep && dist < d.alt.range * 0.9) fireAlt(u, TA);
  } else {
    if (d.sub) u.diveT = 0;
    if (!u.patrol || hdist(u.pos, u.patrol) < 90) {   // hold the contested sea point; with the sea lane won, blockade the enemy port
      const o = WAR ? warGoal(u.team, true, u.pos, u.id + Math.floor(time / 40)) || warHold(u.team, true, u.id) : reach(u.team, SEA_LANE) || homeSpot(1 - u.team, SEA_LANE), q = seaSpot(o.x, o.z, 0, 260);
      u.patrol = V().set(q[0], 0, q[1]);
    }
    gx = u.patrol.x; gz = u.patrol.z; u.aimYaw = u.yaw;
  }
  if (direct) { NV.x = gx; NV.z = gz; } else navTo(u.pos.x, u.pos.z, gx, gz, true, NV);
  let want = Math.atan2(NV.x - u.pos.x, NV.z - u.pos.z);
  const sy = Math.sin(u.yaw), cy = Math.cos(u.yaw);
  if (!(d.role === 'lander' && u.cargo) && (sdf(u.pos.x + sy * 45, u.pos.z + cy * 45) > -60 || sdf(u.pos.x + sy * 100, u.pos.z + cy * 100) > -60)) {
    // shallows ahead: turn out to sea and along the shore toward the goal
    const g = sdGrad(u.pos.x, u.pos.z); let tx = -g[1], tz = g[0]; if (tx * (gx - u.pos.x) + tz * (gz - u.pos.z) < 0) { tx = -tx; tz = -tz; }
    want = Math.atan2(-g[0] + tx * 0.7, -g[1] + tz * 0.7);
  }
  for (const b of World.icebergs) {
    if (b.k < 0.3) continue;
    const dx = b.x - u.pos.x, dz = b.z - u.pos.z, dd = Math.hypot(dx, dz);
    if (dd < b.r + d.len * 0.5 + 75) { const rel = angDiff(Math.atan2(dx, dz), u.yaw); if (Math.abs(rel) < 1.0) { want = u.yaw - (rel >= 0 ? 1 : -1) * 1.3; break; } }
  }
  const dy = angDiff(want, u.yaw);
  u.turnIn = clamp(dy * 2, -1, 1); u.throttle = thr * (Math.abs(dy) > 1.5 ? 0.5 : 1);
}
// a supply run pays the side's players; a side with no players puts it toward the computer's next reinforcements
function deliver(u) {
  const pay = u.def.pay || 100, pls = teamPlayers(u.team);
  if (pls.length) { for (const p of pls) p.money += pay; say(u.team, `${u.def.name} delivered cargo  +$${pay}`, 'good'); }
  else teamAI[u.team].budget += pay * 0.6;
}
// destroyers, cruisers and torpedo boats roll depth charges onto any dived submarine close by
function aswAuto(u, dt) {
  u.cdDC -= dt; if (u.cdDC > 0) return; u.cdDC = 0.4;
  for (const e of units) {
    if (e.team === u.team || !e.def.sub || e.dive < 0.3) continue;
    const dx = e.pos.x - u.pos.x, dz = e.pos.z - u.pos.z; if (Math.hypot(dx, dz) > 150) continue;
    u.cdDC = 2.2 * World.reload; const t = 1.3;
    T2.copy(u.pos); T2.y += 4;
    addProj('bomb', T2, V().set((dx + e.vel.x * t) / t + rnd(-6, 6), 22, (dz + e.vel.z * t) / t + rnd(-6, 6)), u, 170, 30, 8);
    return;
  }
}

// A player's gunship has a computer crew for whichever job the player isn't doing (C swaps them). With the player
// on the guns, the pilot hunts down targets and circles them, keeping them off the left wing. With the player
// flying, the gunner works the 40mm on the nearest enemy below and in reach; the 105mm stays with the player.
function crewGunship(u, dt) {
  const d = u.def; u.thinkT -= dt;
  if (u.target && (u.target.dead || u.target.team === u.team)) u.target = null;
  if (u.diveT > 0.5) {
    if (u.thinkT <= 0) { u.thinkT = rnd(0.6, 1); pickTarget(u); }
    aiAir(u, dt); return;
  }
  if (u.thinkT <= 0) {
    u.thinkT = 0.4; let best = null, bd = d.gun.range * 0.95;
    for (const e of units) {
      if (e.team === u.team || weight(d, e) <= 0 || e.pos.y > u.pos.y - 30) continue;
      if (e.def.model === 'hq' && !hqOpen(e.team)) continue;
      if (e.def.sub && e.dive > 0.5) continue;
      const dd = u.pos.distanceTo(e.pos); if (dd < bd && dd < spotR(e, d.gun.range)) { bd = dd; best = e; }
    }
    u.target = best;
  }
  const t = u.target; if (!t) return;
  const dist = u.pos.distanceTo(t.pos); if (dist > d.gun.range) return;
  centerOf(t, TA).addScaledVector(t.vel, dist / d.gun.vel); fireGun(u, TA, 0.02);
}

// -------------------------------------------------------------- per-unit update
function updateUnit(u, dt) {
  if (u.dead) return;
  const d = u.def; u.cdGun -= dt; u.cdAlt -= dt; u.cdAA -= dt; u.cd3 -= dt; u.cd4 -= dt; u.prev.copy(u.pos);
  if (d.domain === 'bld') {
    if (u.built < 1) { u.built = Math.min(1, u.built + dt / 8); if (u.built >= 1) say(u.team, `${d.name} is operational`, 'good'); }
  } else {
    if (u.doomed && time > u.doomed) { kill(u, u.doomAtt, u.doomPl); return; }
    if (u.doomed && !u.ctrl) {              // nobody at the controls: it noses over and goes in
      if (d.domain === 'air' && !d.heli) { u.steer.y = Math.min(u.steer.y - dt * 0.3, -0.25); u.steer.normalize(); }
    } else if (!u.ctrl) {
      u.thinkT -= dt; if (u.thinkT <= 0) { u.thinkT = rnd(0.6, 1); pickTarget(u); }
      if (u.target && (u.target.dead || u.target.team === u.team)) u.target = null;
      u.throttleT = 1;
      (d.heli ? aiHeli : d.domain === 'air' ? aiAir : d.domain === 'land' ? aiLand : aiSea)(u, dt);
      if (u.dead) return; aiExtras(u);
    } else if (d.gunship && !u.takeoff) crewGunship(u, dt);
    (d.heli ? moveHeli : d.domain === 'air' ? moveAir : d.domain === 'land' ? moveLand : moveSea)(u, dt);
    if (u.dead) return;
    if ((d.kami || u.doomed) && d.domain === 'air' && kamiHit(u)) return;
    if (d.role === 'prison') prisonWork(u);
    else if (d.role === 'raft') { raftWork(u); if (u.dead) return; }
    if (d.asw) aswAuto(u, dt);
    u.vel.subVectors(u.pos, u.prev).divideScalar(dt);
  }
  if (d.aa && u.built >= 1) autoAA(u, dt);
  if (d.sg) shoreGun(u, dt);
  if (u.bombQ > 0) {
    u.bombT -= dt;
    if (u.bombT <= 0) {
      u.bombT = 0.09; u.bombQ--; const a = u.bombA || altOf(u); T2.copy(u.pos); T2.y -= 2.5;
      const p = addProj(a.kind, T2, u.vel.clone().multiplyScalar(0.97), u, a.dmg, a.splash, 30);
      if (a.kind === 'guided' && u.bombAim) p.aim = u.bombAim.clone().add(T3.set(rnd(-4, 4), 0, rnd(-4, 4)));
    }
  }
}
function sepR(u) { return u.def.len ? u.def.len * 0.36 : u.def.radius; }
function separation() {
  for (let i = 0; i < units.length; i++) {
    const a = units[i], da = a.def.domain; if (da === 'air') continue;
    for (let j = i + 1; j < units.length; j++) {
      const b = units[j], db = b.def.domain; if (db === 'air' || (da === 'bld' && db === 'bld')) continue;
      if (da !== db && !((da === 'bld' && db === 'land') || (da === 'land' && db === 'bld'))) continue;
      const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, r = sepR(a) + sepR(b), dd = dx * dx + dz * dz;
      if (dd >= r * r || dd < 0.0001) continue;
      const dist = Math.sqrt(dd), push = (r - dist) * 0.5, nx = dx / dist, nz = dz / dist;
      const ka = da === 'bld' ? 0 : db === 'bld' ? 2 : 1, kb = db === 'bld' ? 0 : da === 'bld' ? 2 : 1;
      a.pos.x -= nx * push * ka; a.pos.z -= nz * push * ka; b.pos.x += nx * push * kb; b.pos.z += nz * push * kb;
    }
  }
}
function icebergHits(dt) {
  for (const b of World.icebergs) {
    if (b.k < 0.4) continue;
    for (const u of units) {
      if (u.def.domain !== 'sea') continue;
      const dx = u.pos.x - b.x, dz = u.pos.z - b.z, dd = Math.hypot(dx, dz), r = b.r * 0.9 + u.def.beam;
      if (dd < r) {
        u.pos.x += dx / dd * (r - dd); u.pos.z += dz / dd * (r - dd); u.speed *= 0.6;
        if (u.ctrl && time - (u.iceMsg || 0) > 4) { u.iceMsg = time; tell(u.ctrl, 'ICEBERG! The hull is taking damage.', 'bad'); sfx('boom', u.pos); }
        damage(u, 160 * dt + Math.abs(u.speed) * 0.9, null, null);
        if (u.dead) break;
      }
    }
  }
}

// -------------------------------------------------------------- economy & commanders
function incomeOf(team) { let s = TH.income || 0; for (const u of units) if (u.team === team && u.def.domain === 'bld' && u.built >= 1) s += u.def.people * u.def.perHead; if (TOWNS.length) s += townIncome(team); return s; }
function build(team, id, instant) {
  const p = plots[team].find(p => !p.unit); if (!p) return null;
  if (p.rubble) { Out.clearWreck(p.rubble); p.rubble = null; }
  p.unit = spawn(id, team, p.x, p.z, { build: !instant, yaw: 0 }); return p.unit;
}
function commander(team, dt) {
  if (TH.story) return;                  // story missions send in their own forces
  const ai = teamAI[team];
  let own = 0, foe = 0;
  for (const u of units) if (u.def.domain !== 'bld') { if (u.team === team) own++; else foe++; }
  foe /= NTEAMS - 1;                     // Warlords: measured against the average rival
  // the losing side gets reinforcements faster, so the front line keeps moving both ways
  ai.budget += dt * (9 + incomeOf(team) / INCOME_PERIOD * (WAR ? 0.75 : team === AXIS ? 1 : 0.5)) * clamp((foe + 4) / (own + 4), 0.8, 2.2);
  ai.timer -= dt; if (ai.timer > 0) return; ai.timer = rnd(4, 8);
  if (!SEA_AT(team) && (WAR ? !teamPlayers(team).length : team === AXIS) && Math.random() < 0.22) {
    const id = AI_BUILDS[Math.floor(Math.random() * AI_BUILDS.length)];
    if (ai.budget >= DEFS[id].cost + 200 && build(team, id)) ai.budget -= DEFS[id].cost;
    return;
  }
  let mobile = 0;
  for (const u of units) if (u.team === team && u.def.domain !== 'bld') mobile++;
  if (mobile >= teamCap(team)) return;
  const list = ROSTER[KIT[team]].filter(i => has(i) && allowed(i, team)); if (!list.length) return;
  const id = list[Math.floor(Math.random() * list.length)], d = DEFS[id], c = d.aiCost || d.cost;
  if (d.max && units.filter(u => u.team === team && u.def === d).length >= d.max) return;
  if (c <= ai.budget) { ai.budget -= c; requisition(id, team); }
}
// how many vehicles each side's commander keeps in the field (Warlords: shared out between the armies)
function teamCap(team) { return Math.round((WAR ? Math.round(clamp(100 / NTEAMS, TH.world ? 8 : 12, UNIT_CAP)) : UNIT_CAP) * (team === undefined ? 1 : sizeOf(team))); }
function raids(dt) {
  if (WAR) return;
  raidT -= dt; if (raidT > 0) return; raidT = rnd(26, 44);
  const team = Math.random() < 0.5 ? ALLY : AXIS, cx = v => clamp(v, -MAP.x - 100, MAP.x + 100), cz = v => clamp(v, -MAP.z - 100, MAP.z + 100);
  const bid = KIT[team] === ALLY ? 'b25' : 'ju88', tid = KIT[team] === ALLY ? 'avenger' : 'fi167';
  const kid = KIT[team] === ALLY ? 'kami' : 'kamiax', ships = units.some(u => u.team !== team && u.def.domain === 'sea' && !PERSON[u.def.role]);
  if (Math.random() < (team === AXIS ? 0.3 : 0.12) && has(kid) && allowed(kid, team) && ships) {      // a kamikaze wave goes for the enemy fleet
    const sp = stage(team, SEA_LANE), bv = behind(team, sp.lane, sp.col), f = frontPos(SEA_LANE), r = rnd(1300, 1800), n = 3 + (Math.random() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) spawn(kid, team, cx(f.x + bv[0] * r - bv[1] * (i - 1) * 50), cz(f.z + bv[1] * r + bv[0] * (i - 1) * 50), { alt: 230, yaw: Math.atan2(-bv[0], -bv[1]), raid: true });
    say(team, `${TEAM_NAME[team]} kamikaze attack on the enemy fleet!`, 'good');
    sayFoes(team, `WARNING: ${TEAM_NAME[team]} kamikazes are diving on our ships!`, 'bad');
    return;
  }
  if (Math.random() < 0.45 && has(bid) && allowed(bid, team)) {          // level-bomber formation crossing the front from its own rear
    const lane = Math.random() < 0.5 ? 0 : 1, sp = stage(team, lane), bv = behind(team, sp.lane, sp.col), f = frontPos(lane), yaw = Math.atan2(-bv[0], -bv[1]);
    for (let i = 0; i < 3; i++) spawn(bid, team, cx(f.x + bv[0] * (2300 + i * 45) - bv[1] * (i - 1) * 55), cz(f.z + bv[1] * (2300 + i * 45) + bv[0] * (i - 1) * 55), { alt: 210, raid: true, yaw });
    say(team, `${TEAM_NAME[team]} bomber formation crossing the front!`, 'good');
    sayFoes(team, `WARNING: ${TEAM_NAME[team]} bomber formation inbound!`, 'bad');
    return;
  }
  if (!has(tid) || !allowed(tid, team) || !ships) return;
  const sp = stage(team, SEA_LANE), bv = behind(team, sp.lane, sp.col), f = frontPos(SEA_LANE), r = rnd(1100, 1700), n = 2 + (Math.random() < 0.4 ? 1 : 0);
  for (let i = 0; i < n; i++) spawn(tid, team, cx(f.x + bv[0] * r - bv[1] * i * 40), cz(f.z + bv[1] * r + bv[0] * i * 40), { alt: 110, yaw: Math.atan2(-bv[0], -bv[1]), raid: true });
  say(team, `${TEAM_NAME[team]} torpedo bombers inbound over the sea!`, 'good');
  sayFoes(team, `WARNING: ${TEAM_NAME[team]} torpedo bombers hunting our ships!`, 'bad');
}
// ---- capture points: destroy the command post, then hold the ground (or the water) to take the point
function setOwner(p, team) {
  p.owner = team; p.prog = 0;
  for (const u of units) u.patrol = null;
  frontVer++;
}
function setupPoints() {
  for (const p of POINTS) {
    p.isl = islandOf(p.x, p.z);
    p.y = p.sea ? 0 : terrainH(p.x, p.z);
    if (p.owner >= 0) p.post = spawn(p.sea ? 'seafort' : 'outpost', p.owner, p.x, p.z, { yaw: 0 });
  }
  startOwned = TEAMS.map(ownedBy); frontVer++;
}
// byPl: the player who led the capture, if any
function capture(p, team, byPl) {
  if (p.rubble) { Out.clearWreck(p.rubble); p.rubble = null; }
  setOwner(p, team);
  p.post = spawn(p.sea ? 'seafort' : 'outpost', team, p.x, p.z, { build: true, yaw: 0 });
  const paid = byPl && byPl.team === team, lost = p.lost; p.lost = -1;
  for (const pl of teamPlayers(team)) pl.stats.caps++;
  if (paid) { byPl.stats.credits += 250; byPl.stats.capCr += 250; byPl.money += 400; }
  if (WAR) {
    Score[team] += 10;
    Out.banner(team, p.name + (p.home === team ? ' retaken' : ' captured'), p.cit ? (SKIRMISH ? 'This one scores fastest of all: hold it!' : 'The Citadel scores fastest of all: hold it!') : TH.str.advance);
    say(team, `${p.name} is ours!  +10 score` + (paid ? ' · +$400 · +250 credits' : ''), 'gold');
    if (lost >= 0 && lost !== team) Out.banner(lost, p.name + ' lost', `Taken by ${lord(team)}`);
    for (const t of TEAMS) if (t !== team) say(t, `${lord(team)} has taken ${p.name}`, t === lost ? 'bad' : '');
    return;
  }
  const engSub = team === ALLY ? 'The invaders are pushed back toward the sea' : `The invasion of ${HOME_NAME} advances`;
  Out.banner(team, p.name + (p.eng && team === ALLY ? ' retaken' : ' captured'), p.eng ? engSub : TH.str.advance);
  say(team, `${p.name} is ours!` + (paid ? '  +$400 · +250 credits' : ''), 'gold');
  Out.banner(1 - team, p.name + ' lost', p.eng ? engSub : TH.str.retreat);
  sayFoes(team, `The ${SIDE_PL[team]} have taken ${p.name}!`, 'bad');
}
function updatePoints(dt) {
  capT -= dt; if (capT > 0) return; capT = 0.5;
  if (WAR) for (const p of POINTS) if (p.owner >= 0 && p.post) Score[p.owner] += p.cit ? 0.5 : 0.1;     // Citadel 1 a second, others 0.2
  for (const p of POINTS) {
    if (p.post && p.post.dead) {
      const old = p.owner; p.post = null; setOwner(p, -1); p.lost = old;
      sayFoes(old, `${p.name}: ${TEAM_NAME[old]} command post destroyed. Move in and hold it!`, 'good');
      say(old, `${p.name}: our command post has fallen! Hold the ground or lose the sector.`, 'bad');
    }
    p.contest = false;
    if (p.post) continue;
    const R = p.sea ? CAP_R_SEA : CAP_R, n = TEAMS.map(() => 0), pc = TEAMS.map(() => null);
    for (const u of units) {
      const d = u.def;
      if (p.sea ? (d.domain !== 'sea' || NONCOMBAT[d.role] || (d.sub && u.dive > 0.5)) : (d.domain !== 'land' || d.role === 'cargo' || d.role === 'pilot' || d.role === 'prison' || u.chute > 0)) continue;
      if (Math.abs(u.pos.x - p.x) > R || Math.hypot(u.pos.x - p.x, u.pos.z - p.z) > R) continue;
      n[u.team]++; if (u.ctrl) pc[u.team] = u.ctrl;
    }
    const step = 0.5 / 28;             // one unit takes 28 s; three or more take about 9 s
    if (WAR) {                         // one army alone on a point wears down anyone else's progress, then builds its own
      let k = 0, who = -1; for (const t of TEAMS) if (n[t]) { k++; who = t; }
      p.contest = k > 1;
      if (k === 1 && canCap(p, who)) {
        const s = step * Math.min(n[who], 3);
        if (p.by !== who && p.prog > 0) p.prog = Math.max(0, p.prog - s);
        else { p.by = who; p.prog += s; if (pc[who]) p.plCap = pc[who]; }
      } else if (!k) { p.prog = Math.max(0, p.prog - step * 0.5); }
      if (!p.prog) p.by = -1;
      if (p.prog >= 1) { capture(p, p.by, p.plCap); p.plCap = null; p.by = -1; }
      continue;
    }
    p.contest = n[0] > 0 && n[1] > 0;
    if (n[0] && !n[1] && canCap(p, ALLY)) { p.prog += step * Math.min(n[0], 3); if (pc[0]) p.plCap = pc[0]; }
    else if (n[1] && !n[0] && canCap(p, AXIS)) { p.prog -= step * Math.min(n[1], 3); if (pc[1]) p.plCap = pc[1]; }
    else if (!n[0] && !n[1]) p.prog -= Math.sign(p.prog) * Math.min(Math.abs(p.prog), step * 0.5);
    if (p.prog >= 1) { capture(p, ALLY, p.plCap); p.plCap = null; }
    else if (p.prog <= -1) { capture(p, AXIS, p.plCap); p.plCap = null; }
  }
}
const GRIPES = [
  'Sailor: "My socks are wet. Again."', 'Gunner: "Can\'t see a thing through this rain, sir."', 'Loader: "Shells keep slipping out of my hands!"',
  'Deckhand: "Permission to complain about the weather, sir?"', 'Gunner: "The breech is flooded. Give me a minute."', 'Cook: "The soup is 40% rainwater now."',
  'Private: "I joined the army to get OUT of the rain."', 'Helmsman: "Wipers. Somebody invent wipers."'
];
// every few seconds each side's buildings pay its players
function economy(dt) {
  incomeT -= dt;
  if (incomeT <= 0) { incomeT = INCOME_PERIOD; const inc = TEAMS.map(incomeOf); for (const p of players) p.money += inc[p.team]; }
  if (World.info.rain && !TH.medieval && !SPACE) { crewT -= dt; if (crewT <= 0) { crewT = rnd(9, 15); say(-1, GRIPES[Math.floor(Math.random() * GRIPES.length)], 'crew'); } }
}

// -------------------------------------------------------------- what players do
// pl.ctl is filled in by the player's screen (or arrives over the network) before each step:
// w/s/a/d/e/q and fire/alt are held buttons, yaw is the camera heading, aimDir/aimPoint where they aim,
// lock the enemy aircraft in their missile seeker.
function setControl(pl, u) {
  if (pl.unit && pl.unit.ctrl === pl) pl.unit.ctrl = null;
  pl.unit = u; u.ctrl = pl;
  u.hv.set(0, 0, 0); u.target = null; u.breakT = 0; u.throttleT = 1; u.cdGun = 0; u.cdAlt = Math.min(u.cdAlt, 1); u.cd3 = Math.min(u.cd3, 1.5); u.cd4 = Math.min(u.cd4, 1.5);
  Out.control(pl, u);
}
function controlUnit(pl, dt) {
  const u = pl.unit; if (!u || u.dead) return;
  const d = u.def, c = pl.ctl;
  if (d.heli) {                        // forward-back, strafe, climb-descend; the nose follows the camera
    const f = (c.w ? 1 : 0) - (c.s ? 1 : 0), st = (c.a ? 1 : 0) - (c.d ? 1 : 0), up = (c.e ? 1 : 0) - (c.q ? 1 : 0);
    const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw);
    u.hv.set((sy * f + cy * st) * d.speed, up * d.speed * 0.5, (cy * f - sy * st) * d.speed); u.aimYaw = c.yaw;
  } else if (d.domain === 'air') {
    if (!(d.gunship && u.diveT > 0.5)) u.steer.copy(c.aimDir);   // a gunship's gunner leaves the flying to the crew (crewGunship)
    if (c.w) u.throttleT = Math.min(1.2, u.throttleT + dt * 0.5);
    if (c.s) u.throttleT = Math.max(0.55, u.throttleT - dt * 0.5);
  } else {
    u.throttle = (c.w ? 1 : 0) - (c.s ? 1 : 0); u.turnIn = (c.a ? 1 : 0) - (c.d ? 1 : 0);
    u.aimYaw = Math.atan2(c.aimPoint.x - u.pos.x, c.aimPoint.z - u.pos.z);
  }
  if (c.fire && !u.doomed) fireGun(u, c.aimPoint, 0);
  if (c.alt) fireAlt(u, c.aimPoint);
  if (c.w3 && !u.doomed) fireSlot(u, 3, c.aimPoint);
  if (c.w4 && !u.doomed) fireSlot(u, 4, c.aimPoint);
}
function plHas(pl, id) { return tierOk(id, pl.tiers) && sideOk(id, pl.team); }
// a vehicle a side may field: its own (buildings belong to nobody)
function sideOk(id, team) { const d = DEFS[id]; return !!d && (d.team === undefined || d.team === KIT[team]); }
// the same kind of vehicle for the other side: the shop lists name the Allied ones; the Axis version is the mirror
// built from it (null when the Axis has no counterpart)
const SIDE_IDS = {};
function sideId(id, team) {
  const d = DEFS[id]; if (!d) return null;
  const k = KIT[team]; if (d.team === undefined || d.team === k) return id;
  const key = id + '>' + k;
  if (!(key in SIDE_IDS)) { const m = Object.values(DEFS).find(o => o.team === k && (o.base === id || (d.base && o.id === d.base))); SIDE_IDS[key] = m ? m.id : null; }
  return SIDE_IDS[key];
}
// take command of a vehicle (free in any unlocked tier) in sector col. A player's previous own vehicle is withdrawn.
// Swapping out of a vehicle that is still fighting (a redeploy) has a 20 s cooldown; after losing one there is none.
function deployPlayer(pl, id, col, load, camo) {
  if (!DEFS[id] || !plHas(pl, id) || NONCOMBAT[DEFS[id].role] || battleOver || pl.captive) return null;
  if (!WAR && col < 0 && pl.team !== ALLY && !POINTS.some(p => p.eng && p.owner === pl.team)) col = COLS - 1;   // only the Allies start in their homeland
  const old = pl.unit, redeploy = !!(old && !old.dead && !PERSON[old.def.role]);   // a pilot or a raft can always rejoin
  if (redeploy && pl.deployCd > 0) return null;
  const u = spawnAt(id, pl.team, col); u.mine = true; u.altW = makeOrdnance(u.def, load); u.camo = camo && camo !== 'std' && CAMOS[camo] ? camo : '';
  if (u.cargo) { u.rideW = makeOrdnance(DEFS[id], load); if (!TH.landingTold) { TH.landingTold = 1; tell(pl, 'You are in the landing craft. Steer her straight at the beach (W): the ramp drops when you touch the sand.', 'gold'); } } setControl(pl, u);
  if (redeploy) pl.deployCd = 20;
  if (old && (old.mine || PERSON[old.def.role]) && !old.dead) despawn(old);
  return u;
}
// hop into the next combat vehicle on the player's side that nobody else is commanding
function switchUnit(pl) {
  if (TH.story) return false;             // a mission is played in the vehicle it gives you
  const list = units.filter(u => u.team === pl.team && u.def.domain !== 'bld' && !NONCOMBAT[u.def.role] && (!u.ctrl || u.ctrl === pl));
  if (list.length < 2) return false;
  const i = list.indexOf(pl.unit); setControl(pl, list[(i + 1) % list.length]); tell(pl, 'Now commanding: ' + pl.unit.def.name);
  return true;
}
function toggleDive(pl) {
  const u = pl.unit; if (u && u.def.combo) { castOff(pl); return; }
  if (!u || !(u.def.sub || u.def.gunship)) return;
  if (u.def.gunship) {                 // C swaps the gunship between flying it and working its guns
    u.diveT = u.diveT > 0.5 ? 0 : 1; u.target = null; u.thinkT = 0;
    tell(pl, u.diveT ? 'Gunner: the pilot hunts down targets and circles them. Aim with the mouse.' : 'Pilot: you fly. Your gunner fires the 40mm at anything below in reach.');
    return;
  }
  u.diveT = u.diveT > 0.5 ? 0 : 1; tell(pl, u.diveT ? 'Dive! Dive! Dive!' : 'Surfacing.');
}
// planes strapped together in the Hangar (piggyback, single player): C casts off. The carrier and every rider fly on
// as planes of their own; the player takes the first rider and the rest fight on as computer wingmen.
function castOff(pl) {
  const u = pl.unit, c = u && u.def.combo; if (!c || u.takeoff) return;
  const f = Math.max(0.15, u.hp / u.maxHp), team = u.team, sy = Math.sin(u.yaw), cy = Math.cos(u.yaw);
  const mk = (id, dx, dy, dz) => {
    const d = DEFS[sideId(id, team) || id]; if (!d) return null;
    const n = spawn(d.id, team, u.pos.x + cy * dx + sy * dz, u.pos.z - sy * dx + cy * dz, { alt: u.pos.y + dy, yaw: u.yaw });
    n.pitch = u.pitch; n.speed = Math.max(u.speed, d.speed * 0.8); n.hp = Math.max(1, d.hp * f); fwd(u.yaw, Math.max(0.05, u.pitch), n.steer);
    if (d.heli) n.hv.set(sy * d.speed * 0.5, 0, cy * d.speed * 0.5);
    return n;
  };
  const base = mk(c.base, 0, -4, 0), offs = { top: [0, 10, 4], belly: [0, -12, 4], left: [16, 0, 2], right: [-16, 0, 2] };
  let first = null;
  for (const r of c.riders) { const o = offs[r.at] || offs.top, n = mk(r.id, o[0], o[1], o[2]); if (n && !first) first = n; }
  despawn(u);
  if (!first) { if (base) { base.mine = true; setControl(pl, base); } return; }
  first.mine = true; setControl(pl, first);
  tell(pl, `Cast off! You fly the ${first.def.name}${base ? `; the ${base.def.name} fights on beside you` : ''}.`, 'good');
}
// Extra computer-run escorts, supply vehicles and buildings are paid for from the player's war chest.
// col: the sector escorts join in. Returns true when it was bought.
function buyFor(pl, id, col) {
  const d = DEFS[id], nc = NONCOMBAT[d.role], isB = d.domain === 'bld';
  if (!sideOk(id, pl.team) || (!isB && !nc && !plHas(pl, id))) return false;
  if (pl.money < d.cost) return false;
  if (isB) { const u = build(pl.team, id); if (!u) return false; pl.money -= d.cost; tell(pl, `Construction started: ${d.name}`, 'good'); return true; }
  pl.money -= d.cost;
  if (nc) {
    if (d.role === 'lander' && SEA_AT(pl.team)) { const g = landGoal(pl.team); landingRun(pl.team, d.cargo.slice(), POINTS[col] && !POINTS[col].sea ? POINTS[col] : g); tell(pl, `${d.name} is running in to ${g.name}`, 'good'); }
    else if (d.role === 'lander') { sealift(pl.team, d.cargo.slice(), WAR ? warGoal(pl.team, false, HOME[pl.team].port, 0) || warHold(pl.team, false, 0) : undefined); tell(pl, `${d.name} convoy is heading for the beaches`, 'good'); }
    else { spawnAt(id, pl.team); tell(pl, `${d.name} has started its supply runs`, 'good'); }
  } else if (d.domain === 'land' && !WAR && !TH.noChutes) { airlift(pl.team, [id]); tell(pl, `${d.name} is being flown in by cargo plane`, 'good'); }
  else { spawnAt(id, pl.team, col); tell(pl, `${d.name} has joined the fight`, 'good'); }
  return true;
}

// -------------------------------------------------------------- the battle
// A battle ends when the clock runs out, when it is called off, or when a headquarters falls (winner: that side).
function endBattle(winner) {
  if (battleOver) return; battleOver = true;
  if (WAR && winner === undefined && !TH.story) winner = TH.judge ? TH.judge(POINTS.map(p => p.owner)) : leader();
  Out.over(winner);
}
// Warlords: every army gets a base like the two campaign sides, and a smaller starting force the more armies there are
const WAR_START = [
  ['troops', 'sherman', 'spitfire', 'ward', 'troops', 'jeep', 'truck', 'c47', 'liberty', 'spitfire', 'sherman', 'halftrack', 'pt', 'troops', 'mustang', 'gato', 'truck', 'r4', 'ward', 'atlanta', 'liberty'],
  ['grenadier', 'panzer4', 'bf109', 'z23', 'grenadier', 'kubel', 'opel', 'ju52', 'freighter', 'bf109', 'panzer4', 'flakwagen', 'sboot', 'grenadier', 'fw190', 'uboat', 'opel', 'fa223', 'z23', 'hipper', 'freighter']
];
function setupWar() {
  setupPoints();
  for (const team of TEAMS) {
    const b = BASE[team], l = Math.hypot(b.x, b.z) || 1, cx = -b.x / l, cz = -b.z / l, k = KIT[team];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) plots[team].push({ x: b.x + (c - 2) * 46, z: b.z + (r - 1.5) * 46, unit: null, rubble: null });
    const force = TH.force ? (Array.isArray(TH.force[0]) ? TH.force[team] : TH.force).map(i => sideId(i, team)).filter(Boolean) : WAR_START[k].slice(0, Math.round(clamp(48 / NTEAMS, 8, 21)));
    const basic = {}, bs = TH.basic || { air: 'spitfire', land: 'troops', sea: 'ward' }; for (const q in bs) basic[q] = sideId(bs[q], team);
    if (SEA_AT(team)) {                  // the headquarters floats among its fleet
      plots[team].length = 0; if (!TH.story || TH.storyHQ) spawn('hq', team, b.x, b.z, { yaw: Math.atan2(cx, cz) });
      for (const id of startForce(team, force, basic)) spawnAt(id, team);
      continue;
    }
    plots[team].sort((p, q) => Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z));
    spawn('hq', team, b.x - cx * 120 - cz * 150, b.z - cz * 120 + cx * 150, { yaw: Math.atan2(cx, cz) });
    spawn('dock', team, HOME[team].dock.x, HOME[team].dock.z, { yaw: HOME[team].dockYaw });
    spawn('airport', team, AIRPORT[team].x, AIRPORT[team].z - 45, { yaw: 0 });
    for (const id of ['factory', 'house', 'house', 'aagun', 'aagun']) build(team, id, true);
    if (!TH.noPrison) { const q = landSpot(b.x - cx * 40 + cz * 150, b.z - cz * 40 - cx * 150, 0, 60); spawn('prison', team, q[0], q[1], { yaw: Math.atan2(cx, cz) }); }
    for (const id of startForce(team, force, basic)) spawnAt(id, team);
  }
  for (const s of TH.structures || []) { const p = LL(s[2], s[3]), q = { x: p.x, z: p.z }; snapTo(q, 30); const g = sdGrad(q.x, q.z); spawn(s[0], s[1], q.x, q.z, { yaw: Math.atan2(-g[0], -g[1]) }); }   // bunkers face the sea
}
function setupTeams() {
  if (WAR) return setupWar();
  setupPoints();
  for (const team of [ALLY, AXIS]) {
    const b = BASE[team], s = FACE[team];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) plots[team].push({ x: b.x + (c - 2) * 46 - s * 10, z: b.z + (r - 1.5) * 46, unit: null, rubble: null });
    // interleave so early buildings spread out
    plots[team].sort((p, q) => Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z));
    spawn('hq', team, b.x - s * 170, b.z, { yaw: s * Math.PI / 2 });
    spawn('dock', team, HOME[team].dock.x, HOME[team].dock.z, { yaw: HOME[team].dockYaw });
    spawn('airport', team, AIRPORT[team].x, AIRPORT[team].z - 45, { yaw: 0 });
    for (const id of ['factory', 'house', 'house', 'aagun', 'aagun']) build(team, id, true);
    const ids = TH.force ? TH.force.map(i => sideId(i, team)).filter(Boolean) : team === ALLY ? ['spitfire', 'spitfire', 'mustang', 'r4', 'c47', 'troops', 'troops', 'troops', 'jeep', 'sherman', 'sherman', 'halftrack', 'truck', 'truck', 'ward', 'ward', 'pt', 'gato', 'atlanta', 'liberty', 'liberty']
      : ['bf109', 'bf109', 'fw190', 'fa223', 'ju52', 'grenadier', 'grenadier', 'grenadier', 'kubel', 'panzer4', 'panzer4', 'flakwagen', 'opel', 'opel', 'z23', 'z23', 'sboot', 'uboat', 'hipper', 'freighter', 'freighter'];
    // both armies are limited to the unlocked tiers: anything above that is swapped for the basic type
    const basic = {}, bs = TH.basic || { air: 'spitfire', land: 'troops', sea: 'ward' }; for (const q in bs) basic[q] = sideId(bs[q], team);
    if (!TH.noPrison) { const q = landSpot(b.x - s * 110, b.z + 125, 0, 60); spawn('prison', team, q[0], q[1], { yaw: s * Math.PI / 2 }); }
    for (const id of startForce(team, ids, basic)) spawnAt(id, team);
    if (team === ALLY) for (let i = 0; i < 2; i++) spawnAt(basic.land, ALLY, -1);      // the garrison of the homeland
  }
}
// advance the whole battle by dt seconds
function step(dt) {
  time += dt; World.update(dt);
  for (const pl of players) { if (pl.deployCd > 0) pl.deployCd -= dt; controlUnit(pl, dt); }
  for (const u of units.slice()) updateUnit(u, dt);
  separation(); icebergHits(dt);
  updateProjs(dt); tickFires(dt); tickBlasts(dt);
  for (const t of TEAMS) commander(t, dt);
  raids(dt); economy(dt);
  if (LORDS) warTick();
  landings(dt); Hazards.tick(dt);         // storms, disasters, animals and towns (hazards.js)
  if (Rules.script) Rules.script(dt);     // a story mission's own events (story.js)
  if (!battleOver) { updatePoints(dt); battleT -= dt; if (battleT <= 0) endBattle(); }
}
