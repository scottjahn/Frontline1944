'use strict';
// ---------- constants & unit definitions ----------
const SIDES = TH.sides || { adj: ['Allied', 'Axis'], pl: ['Allies', 'Axis'] };
const TEAM_NAME = SIDES.adj, SIDE_PL = SIDES.pl;          // 'Allied' / 'the Allies' (or 'US' / 'the Americans')
// Warlords (TH.war): n armies, each its own colour. KIT[t] is the vehicle set an army fields (ALLY or AXIS), so
// two warlords can both fly Spitfires; outside Warlords every side fields its own.
// A single battle (D-Day, Open Ocean, Space, the story: war.skirmish) uses the same free web of points with two sides.
const WAR = TH.war || null, NTEAMS = WAR ? WAR.n : 2, SKIRMISH = !!(WAR && WAR.skirmish), LORDS = !!WAR && !SKIRMISH;
const SPACE = !!TH.space;                 // no sea, no ground, no wrecks on the bottom (the Space battle)
const TEAM_COL = LORDS ? WAR_HEX.slice(0, NTEAMS) : [0x3a78ff, 0xd83030];
const TEAM_CSS = LORDS ? WAR_CSS.slice(0, NTEAMS) : ['#3f7dff', '#f04a3c'];
const KIT = Array.from({ length: NTEAMS }, (_, t) => TH.kits ? TH.kits[t] : WAR ? t % 2 : t);
const TEAMS = [...Array(NTEAMS).keys()];
// The battlefield is the theatre's map box seen from above: x runs west to east, z north to south.
const MAP = TH.size || { x: 7000, z: 3750 };
const GEO = TH.box, LAND = TH.land, TERRAIN = TH.terrain || [], FACE = TH.face, INVADE = TH.invade, HOME_NAME = TH.homeland.name;
// longitude / latitude -> battlefield coordinates
function LL(lon, lat) { return { x: Math.round(((lon - GEO.lon0) / (GEO.lon1 - GEO.lon0) * 2 - 1) * MAP.x), z: Math.round(((GEO.lat1 - lat) / (GEO.lat1 - GEO.lat0) * 2 - 1) * MAP.z) }; }
const LLq = q => LL(q[0], q[1]);
const BASE = TH.base.map(LLq);
const AIRPORT = TH.airport.map(LLq);             // runway centre; runs east-west
// supply routes and harbours. dock / port are worked out from the coastline when the terrain is built.
const HOME = TH.home.map(h => ({ depot: LLq(h.depot), airDepot: LLq(h.airDepot), dockFrom: LLq(h.dockFrom), dockDir: h.dockDir, dockYaw: h.dockYaw, seaFar: LLq(h.seaFar) }));

// ---- campaign: seven sectors between the two headquarters, each with three capture points:
// lane 0 inland, lane 1 the coast, lane 2 out at sea. NODE holds each lane's chain of places in battlefield coordinates.
const SECTORS = TH.sectors;
const COLS = SECTORS.length, LANES = 3, SEA_LANE = 2;
const NODE = TH.lanes.map(l => l.map(LLq));
const POINTS = [];
if (WAR) TH.points.forEach((q, i) => {                  // Warlords: a web of points (see warTheatre in theatres.js)
  const o = LLq(q.p);
  POINTS.push({ i, col: -9, lane: q.sea ? SEA_LANE : 0, sea: !!q.sea, name: q.name, x: o.x, z: o.z, owner: q.home === undefined ? -1 : q.home,
    home: q.home === undefined ? -1 : q.home, from: q.from, open: q.open || null, beach: !!q.beach, cit: !!q.cit, prog: 0, by: -1, post: null, rubble: null });
});
for (let c = 0; c < COLS; c++) for (let l = 0; l < LANES; l++)
  POINTS.push({ i: POINTS.length, col: c, lane: l, sea: l === SEA_LANE, name: (TH.pointNames && TH.pointNames[c][l]) || SECTORS[c] + TH.laneTags[l],
    x: NODE[l][c + 1].x, z: NODE[l][c + 1].z, owner: TH.start(c, l), prog: 0, post: null, rubble: null });
// ---- the Allied homeland (England / Hawaii): three more points on the road from the headquarters to the invasion
// beach. They form a lane of their own (lane 3). While the Axis hold the invasion point they can land troops there.
const ENG_LANE = 3, ENG_NAMES = TH.homeland.names;
NODE.push(TH.homeland.nodes.map(LLq));
const ENG = ENG_NAMES.map((name, c) => ({ i: POINTS.length + c, col: c, lane: ENG_LANE, eng: true, sea: false, name,
  x: NODE[ENG_LANE][c + 1].x, z: NODE[ENG_LANE][c + 1].z, owner: TH.homeStart[c], prog: 0, post: null, rubble: null }));
POINTS.push(...ENG);
function secOf(p) { return WAR ? p.i : p.eng ? -1 : p.col; }             // sector a point belongs to: -1 is England
function secName(c) { return WAR ? (c < 0 ? 'your base' : POINTS[c].name) : c < 0 ? HOME_NAME : SECTORS[c]; }
function PT(col, lane) { return POINTS[col * LANES + lane]; }
const CAP_R = 230, CAP_R_SEA = 330;
const BATTLE_LEN = 720;                 // one battle (operation) lasts twelve minutes
// permanent unlock tiers, per branch: price in credits to open tier N
const TIER_PRICE = [0, 0, 1500, 4000, 9000, 18000];
const MAX_TIER = 5;
const DEFS = {};

function def(id, o) { o.id = id; DEFS[id] = o; return o; }
function mirror(id, base, name, extra) {
  return def(id, Object.assign({}, DEFS[base], { name, team: AXIS, base }, extra || {}));
}
// tier   = the permanent unlock tier (per branch: air / land / sea) the vehicle belongs to
// cost   = war-chest price of an extra computer-controlled escort (your own vehicle is free once its tier is unlocked)
// aiCost = what computer commanders pay (also sets the bounty)

// ---- AIR ----
def('spitfire', { tier: 1, name: 'Spitfire', team: ALLY, domain: 'air', role: 'fighter', model: 'fighter', cost: 250, aiCost: 220,
  hp: 110, speed: 115, turn: 1.5, radius: 7, crew: 1, camDist: 34, camH: 7, gear: 1.4, desc: 'Nimble fighter. Guns + one bomb.',
  gun: { kind: 'bullet', dmg: 7, rate: 0.09, range: 520, vel: 650, spread: 0.012 },
  alt: { kind: 'bomb', dmg: 140, splash: 30, count: 1, cd: 7, label: 'Bomb' } });
def('mustang', { tier: 2, name: 'P-51 Mustang', team: ALLY, domain: 'air', role: 'fighter', model: 'fighter', cost: 800, aiCost: 450,
  hp: 170, speed: 138, turn: 1.75, radius: 7, crew: 1, camDist: 34, camH: 7, gear: 1.4, desc: 'Faster, tougher fighter. Two bombs.',
  gun: { kind: 'bullet', dmg: 10, rate: 0.08, range: 560, vel: 700, spread: 0.01 },
  alt: { kind: 'bomb', dmg: 160, splash: 32, count: 2, cd: 7, label: 'Bombs' } });
def('p38', { tier: 3, name: 'P-38 Lightning', team: ALLY, domain: 'air', role: 'fighter', model: 'fighter', twin: 1, big: 1.2, cost: 1300, aiCost: 700,
  hp: 270, speed: 146, turn: 1.45, radius: 8, crew: 1, camDist: 38, camH: 8, gear: 1.7, desc: 'Twin-engine heavy fighter. Nose cannons, three bombs.',
  gun: { kind: 'bullet', dmg: 15, rate: 0.07, range: 600, vel: 720, spread: 0.008 },
  alt: { kind: 'bomb', dmg: 180, splash: 32, count: 3, cd: 7, label: 'Bombs' } });
def('avenger', { tier: 2, name: 'TBF Avenger', team: ALLY, domain: 'air', role: 'torpedo', model: 'fighter', big: 1.3, cost: 700, aiCost: 400,
  hp: 160, speed: 98, turn: 1.1, radius: 8, crew: 3, camDist: 38, camH: 8, gear: 1.8, desc: 'Torpedo bomber. Ship killer.',
  gun: { kind: 'bullet', dmg: 6, rate: 0.12, range: 450, vel: 600, spread: 0.015 },
  alt: { kind: 'torpedo', dmg: 420, splash: 12, cd: 10, label: 'Torpedo' } });
def('r4', { tier: 3, name: 'R-4 Hoverfly', team: ALLY, domain: 'air', heli: 1, role: 'heli', model: 'heli', cost: 900, aiCost: 450, max: 2,
  hp: 230, speed: 55, turn: 2.4, radius: 6, crew: 2, camDist: 30, camH: 8, desc: 'Helicopter. Hovers, strafes, fires rockets at anything below.',
  gun: { kind: 'bullet', dmg: 8, rate: 0.07, range: 460, vel: 650, spread: 0.014 },
  alt: { kind: 'shell', dmg: 95, splash: 13, cd: 2.5, vel: 280, range: 520, label: 'Rockets' } });
def('b25', { tier: 3, name: 'B-25 Mitchell', team: ALLY, domain: 'air', role: 'bomber', model: 'bomber', big: 0.72, engines: 2, cost: 1600, aiCost: 800,
  hp: 380, speed: 112, turn: 0.9, radius: 10, crew: 6, camDist: 48, camH: 11, gear: 1.9, desc: 'Medium bomber. Four bombs, fast turnaround.',
  gun: { kind: 'bullet', dmg: 8, rate: 0.09, range: 500, vel: 640, spread: 0.018 },
  alt: { kind: 'bomb', dmg: 180, splash: 32, count: 4, cd: 8, label: 'Bomb stick' },
  aa: { dmg: 4, rate: 0.2, range: 300 } });
def('b17', { tier: 4, name: 'B-17 Flying Fortress', team: ALLY, domain: 'air', role: 'bomber', model: 'bomber', cost: 2800, aiCost: 1400,
  hp: 650, speed: 96, turn: 0.7, radius: 14, crew: 10, camDist: 62, camH: 14, gear: 2.4, desc: 'Heavy bomber with defensive gunners.',
  gun: { kind: 'bullet', dmg: 7, rate: 0.1, range: 480, vel: 620, spread: 0.02 },
  alt: { kind: 'bomb', dmg: 190, splash: 34, count: 6, cd: 9, label: 'Bomb stick' },
  aa: { dmg: 5, rate: 0.16, range: 340 } });
def('b24', { tier: 5, name: 'B-24 Superfortress', team: ALLY, domain: 'air', role: 'bomber', model: 'bomber', big: 1.18, silver: 1, cost: 8000,
  hp: 1100, speed: 128, turn: 0.65, radius: 16, crew: 11, camDist: 76, camH: 17, gear: 2.8, desc: 'Carries THE atomic bomb. One drop obliterates everything beneath it.',
  gun: { kind: 'bullet', dmg: 9, rate: 0.09, range: 520, vel: 660, spread: 0.018 },
  alt: { kind: 'nuke', dmg: 9000, splash: 340, count: 1, cd: 60, label: 'Atomic bomb' },
  aa: { dmg: 7, rate: 0.13, range: 400 } });
def('b52', { tier: 5, name: 'B-52 Stratofortress', team: ALLY, domain: 'air', role: 'bomber', model: 'b52', cost: 10000,
  hp: 2400, speed: 165, turn: 0.6, radius: 24, crew: 6, camDist: 115, camH: 24, gear: 3.6, desc: 'THE best plane. 24-bomb carpet. Nearly unstoppable.',
  gun: { kind: 'bullet', dmg: 12, rate: 0.06, range: 600, vel: 750, spread: 0.015 },
  alt: { kind: 'bomb', dmg: 340, splash: 50, count: 24, cd: 10, label: 'Carpet bomb' },
  aa: { dmg: 10, rate: 0.1, range: 460 } });
def('c47', { tier: 1, name: 'C-47 Skytrain', team: ALLY, domain: 'air', role: 'cargo', model: 'bomber', big: 0.7, engines: 2, cargoLook: 1, cost: 350, aiCost: 300, max: 2, pay: 150,
  hp: 260, speed: 88, turn: 0.8, radius: 10, crew: 4, camDist: 48, camH: 11, gear: 1.9, desc: 'Cargo plane. Flies supply runs and pays cash on every return.' });
def('c54', { tier: 1, name: 'C-54 Skymaster', team: ALLY, domain: 'air', role: 'airlift', model: 'bomber', big: 0.9, cargoLook: 1, cost: 0, aiCost: 400,
  hp: 420, speed: 100, turn: 0.75, radius: 13, crew: 5, camDist: 58, camH: 13, gear: 2.2, desc: 'Military transport. Parachutes ground reinforcements in.' });

// ---- LAND ----
def('troops', { tier: 1, name: 'Troop Squadron', team: ALLY, domain: 'land', role: 'infantry', model: 'squad', cost: 200, aiCost: 180,
  hp: 150, speed: 14, turn: 2.6, radius: 6, crew: 8, camDist: 20, camH: 6, centerY: 1.2, desc: 'Eight riflemen with a bazooka.',
  gun: { kind: 'bullet', dmg: 5, rate: 0.11, range: 290, vel: 520, spread: 0.03 },
  alt: { kind: 'shell', dmg: 95, splash: 12, cd: 5, vel: 220, range: 320, label: 'Bazooka' } });
def('jeep', { tier: 2, name: 'Willys Jeep', team: ALLY, domain: 'land', role: 'infantry', model: 'jeep', cost: 300, aiCost: 200,
  hp: 150, speed: 36, turn: 1.9, radius: 4, crew: 3, camDist: 18, camH: 6, centerY: 1.2, desc: 'Very fast scout car with a .50 cal.',
  gun: { kind: 'bullet', dmg: 8, rate: 0.08, range: 380, vel: 620, spread: 0.02 } });
def('halftrack', { tier: 2, name: 'M16 Half-track', team: ALLY, domain: 'land', role: 'aa', model: 'halftrack', cost: 600, aiCost: 350,
  hp: 260, speed: 25, turn: 1.6, radius: 6, crew: 5, camDist: 22, camH: 7, centerY: 1.5, armor: 1, desc: 'Quad .50 cal. Shreds aircraft.',
  gun: { kind: 'bullet', dmg: 8, rate: 0.05, range: 480, vel: 700, spread: 0.02 } });
def('sherman', { tier: 3, name: 'M4 Sherman', team: ALLY, domain: 'land', role: 'tank', model: 'tank', cost: 800, aiCost: 400,
  hp: 440, speed: 21, turn: 1.2, radius: 6, crew: 5, camDist: 24, camH: 8, centerY: 1.5, armor: 1, desc: 'Medium tank. 75mm cannon.',
  gun: { kind: 'shell', dmg: 85, splash: 10, rate: 2.0, range: 430, vel: 330 } });
def('priest', { tier: 4, name: 'M7 Priest', team: ALLY, domain: 'land', role: 'tank', model: 'tank', big: 1.12, spg: 1, cost: 1200, aiCost: 650,
  hp: 380, speed: 18, turn: 1.0, radius: 6, crew: 7, camDist: 26, camH: 9, centerY: 1.6, armor: 1, desc: 'Self-propelled artillery. Huge range and blast, slow to reload.',
  gun: { kind: 'shell', dmg: 170, splash: 22, rate: 4.0, range: 760, vel: 320 } });
def('pershing', { tier: 5, name: 'M26 Pershing', team: ALLY, domain: 'land', role: 'tank', model: 'tank', big: 1.3, cost: 1800, aiCost: 1000,
  hp: 900, speed: 19, turn: 1.0, radius: 7, crew: 5, camDist: 28, camH: 9, centerY: 1.8, armor: 1, desc: 'Heavy tank. 90mm cannon.',
  gun: { kind: 'shell', dmg: 150, splash: 13, rate: 2.3, range: 480, vel: 360 } });
def('truck', { tier: 1, name: 'Supply Truck', team: ALLY, domain: 'land', role: 'cargo', model: 'truck', cost: 150, aiCost: 150, max: 3, pay: 90,
  hp: 140, speed: 27, turn: 1.5, radius: 5, crew: 2, camDist: 20, camH: 7, centerY: 1.5, desc: 'Transport truck. Hauls supplies by road and pays on every delivery.' });

// ---- SEA ----
def('ward', { tier: 1, name: 'USS Ward', team: ALLY, domain: 'sea', role: 'warship', model: 'ship', cost: 600, aiCost: 500, asw: 1,
  hp: 720, speed: 25, turn: 0.55, radius: 8, len: 50, beam: 7, crew: 120, camDist: 70, camH: 22, centerY: 3, armor: 1,
  turrets: [1, 1], funnels: 2, desc: 'Destroyer. Guns, torpedoes, AA, depth charges.',
  gun: { kind: 'shell', dmg: 55, splash: 10, rate: 1.1, range: 580, vel: 400 },
  alt: { kind: 'torpedo', dmg: 380, splash: 12, cd: 8, label: 'Torpedo' },
  aa: { dmg: 4, rate: 0.2, range: 320 } });
def('pt', { tier: 2, name: 'PT Boat', team: ALLY, domain: 'sea', role: 'warship', model: 'ship', cost: 500, aiCost: 300, asw: 1,
  hp: 260, speed: 46, turn: 1.0, radius: 5, len: 26, beam: 6, crew: 14, camDist: 46, camH: 14, centerY: 2,
  turrets: [1, 0], funnels: 1, desc: 'Tiny, very fast torpedo boat. Depth charges too.',
  gun: { kind: 'bullet', dmg: 8, rate: 0.07, range: 430, vel: 640, spread: 0.02 },
  alt: { kind: 'torpedo', dmg: 380, splash: 12, cd: 6, label: 'Torpedo' } });
def('gato', { tier: 3, name: 'USS Gato', team: ALLY, domain: 'sea', role: 'sub', model: 'sub', sub: 1, diveDepth: 7.5, cost: 1100, aiCost: 600, max: 2,
  hp: 520, speed: 21, turn: 0.5, radius: 5, len: 52, beam: 6, crew: 60, camDist: 64, camH: 18, centerY: 1, armor: 1,
  desc: 'Submarine. Dive (C) to vanish from guns; hunts with torpedoes.',
  gun: { kind: 'shell', dmg: 45, splash: 8, rate: 1.6, range: 480, vel: 380 },
  alt: { kind: 'torpedo', dmg: 440, splash: 12, cd: 5, label: 'Torpedo' } });
def('atlanta', { tier: 3, name: 'USS Atlanta', team: ALLY, domain: 'sea', role: 'warship', model: 'ship', cost: 2600, aiCost: 1600, asw: 1,
  hp: 1800, speed: 22, turn: 0.42, radius: 11, len: 78, beam: 10, crew: 600, camDist: 100, camH: 30, centerY: 4, armor: 1,
  turrets: [2, 1], funnels: 2, desc: 'Cruiser. Heavy AA screen.',
  gun: { kind: 'shell', dmg: 85, splash: 13, rate: 0.8, range: 700, vel: 430 },
  alt: { kind: 'torpedo', dmg: 400, splash: 12, cd: 9, label: 'Torpedo' },
  aa: { dmg: 7, rate: 0.1, range: 420 } });
def('iowa', { tier: 5, name: 'USS Iowa', team: ALLY, domain: 'sea', role: 'warship', model: 'ship', cost: 5000, aiCost: 4200, max: 1,
  hp: 4800, speed: 19, turn: 0.3, radius: 15, len: 112, beam: 14, crew: 1900, camDist: 140, camH: 42, centerY: 5, armor: 1,
  turrets: [2, 1], funnels: 2, desc: 'Battleship. 16-inch guns.',
  gun: { kind: 'shell', dmg: 270, splash: 24, rate: 2.4, range: 950, vel: 460 },
  aa: { dmg: 8, rate: 0.08, range: 450 } });
def('arizona', { tier: 5, name: 'USS Arizona', team: ALLY, domain: 'sea', role: 'warship', model: 'ship', cost: 7500,
  hp: 7000, speed: 18, turn: 0.28, radius: 17, len: 128, beam: 16, crew: 2300, camDist: 160, camH: 48, centerY: 6, armor: 1,
  turrets: [2, 2], funnels: 2, desc: 'THE top battleship. Four turrets of 14-inch guns and a wall of AA.',
  gun: { kind: 'shell', dmg: 340, splash: 28, rate: 1.9, range: 1050, vel: 480 },
  aa: { dmg: 10, rate: 0.07, range: 480 } });
def('essex', { tier: 4, name: 'USS Essex', team: ALLY, domain: 'sea', role: 'carrier', model: 'carrier', cost: 3200, aiCost: 2400, max: 1,
  hp: 3400, speed: 20, turn: 0.3, radius: 17, len: 136, beam: 19, crew: 2600, camDist: 170, camH: 52, centerY: 7, armor: 1,
  desc: 'Aircraft carrier. Launches fighter flights from her deck (Space) and lets you take off far from home.',
  gun: { kind: 'shell', dmg: 50, splash: 10, rate: 0.9, range: 620, vel: 420 },
  alt: { kind: 'launch', cd: 28, label: 'Launch fighters' },
  aa: { dmg: 9, rate: 0.07, range: 480 } });
def('liberty', { tier: 1, name: 'Liberty Ship', team: ALLY, domain: 'sea', role: 'merchant', model: 'merchant', cost: 300, aiCost: 300, max: 3, pay: 400,
  hp: 460, speed: 14, turn: 0.4, radius: 9, len: 56, beam: 9, crew: 40, camDist: 80, camH: 24, centerY: 3, armor: 1,
  desc: 'Merchant vessel. Pays cash every delivery.' });
def('lst', { tier: 1, name: 'LST Landing Ship', team: ALLY, domain: 'sea', role: 'lander', model: 'merchant', mil: 1, cost: 1800, aiCost: 0,
  cargo: ['sherman', 'sherman', 'halftrack', 'troops'],
  hp: 800, speed: 17, turn: 0.4, radius: 9, len: 60, beam: 10, crew: 110, camDist: 80, camH: 24, centerY: 3, armor: 1,
  desc: 'Military cargo ship. Lands two Shermans, a half-track and a rifle squad on the beach.' });

// ---- AXIS mirrors ----
mirror('bf109', 'spitfire', 'Bf 109');
mirror('fw190', 'mustang', 'Fw 190');
mirror('bf110', 'p38', 'Bf 110');
mirror('fi167', 'avenger', 'Fi 167');
mirror('fa223', 'r4', 'Fa 223 Drache');
mirror('ju88', 'b25', 'Ju 88');
mirror('he111', 'b17', 'He 111');
mirror('ju52', 'c47', 'Ju 52');
mirror('me323', 'c54', 'Me 323 Gigant');
mirror('grenadier', 'troops', 'Grenadier Squad');
mirror('kubel', 'jeep', 'Kübelwagen');
mirror('flakwagen', 'halftrack', 'Sd.Kfz. 7 Flak');
mirror('panzer4', 'sherman', 'Panzer IV');
mirror('wespe', 'priest', 'Wespe');
mirror('tiger', 'pershing', 'Tiger I');
mirror('opel', 'truck', 'Opel Blitz');
mirror('z23', 'ward', 'Z-23 Destroyer');
mirror('sboot', 'pt', 'S-Boot');
mirror('uboat', 'gato', 'U-Boat Type VII');
mirror('hipper', 'atlanta', 'Admiral Hipper');
mirror('bismarck', 'iowa', 'Bismarck');
mirror('zeppelin', 'essex', 'Graf Zeppelin');
mirror('tirpitz', 'arizona', 'Tirpitz', { aiCost: 5200, max: 1 });
mirror('me264', 'b52', 'Me 264 Amerika', { aiCost: 3200, max: 1, hp: 1500, alt: { kind: 'bomb', dmg: 300, splash: 46, count: 12, cd: 12, label: 'Carpet bomb' } });
mirror('freighter', 'liberty', 'Axis Freighter');
mirror('mfp', 'lst', 'Marinefährprahm', { cargo: ['panzer4', 'panzer4', 'flakwagen', 'grenadier'] });

// ---- more vehicles of every kind (each with its Axis counterpart)
def('corsair', { tier: 2, name: 'F4U Corsair', team: ALLY, domain: 'air', role: 'fighter', model: 'fighter', big: 1.1, cost: 700, aiCost: 420,
  hp: 190, speed: 132, turn: 1.55, radius: 7, crew: 1, camDist: 35, camH: 7, gear: 1.5, desc: 'Gull-winged fighter-bomber. Guns and a salvo of rockets.',
  gun: { kind: 'bullet', dmg: 9, rate: 0.08, range: 540, vel: 680, spread: 0.011 },
  alt: { kind: 'shell', dmg: 80, splash: 12, cd: 3.5, vel: 300, range: 620, salvo: 3, label: 'Rockets' } });
def('p47', { tier: 3, name: 'P-47 Thunderbolt', team: ALLY, domain: 'air', role: 'fighter', model: 'fighter', big: 1.22, cost: 1200, aiCost: 650,
  hp: 300, speed: 140, turn: 1.3, radius: 8, crew: 1, camDist: 37, camH: 8, gear: 1.6, desc: 'The Jug: a heavy, armoured fighter-bomber. Eight guns and two big bombs.',
  gun: { kind: 'bullet', dmg: 11, rate: 0.06, range: 560, vel: 700, spread: 0.012 },
  alt: { kind: 'bomb', dmg: 250, splash: 34, count: 2, cd: 8, label: 'Heavy bombs' } });
def('catalina', { tier: 2, name: 'PBY Catalina', team: ALLY, domain: 'air', role: 'torpedo', model: 'bomber', big: 0.66, engines: 2, cost: 800, aiCost: 450,
  hp: 320, speed: 86, turn: 0.85, radius: 10, crew: 8, camDist: 48, camH: 11, gear: 1.9, desc: 'Flying boat. Hunts ships and submarines with torpedoes; door gunners keep fighters off.',
  gun: { kind: 'bullet', dmg: 6, rate: 0.11, range: 460, vel: 620, spread: 0.016 },
  alt: { kind: 'torpedo', dmg: 400, splash: 12, cd: 9, label: 'Torpedo' }, aa: { dmg: 4, rate: 0.22, range: 300 } });
def('kami', { tier: 2, name: 'Kamikaze Fighter', team: ALLY, domain: 'air', role: 'kamikaze', model: 'fighter', kami: 1, cost: 350, aiCost: 240,
  hp: 100, speed: 150, turn: 1.7, radius: 7, crew: 1, camDist: 34, camH: 7, gear: 1.4, kamiDmg: 700, kamiSplash: 34,
  desc: 'A flying bomb with a pilot. Dive it into a ship, tank or building and it blows up. Space gives a burst of speed.',
  gun: { kind: 'bullet', dmg: 6, rate: 0.1, range: 480, vel: 640, spread: 0.014 }, alt: { kind: 'boost', cd: 7, label: 'Dive boost' } });
def('h5', { tier: 1, name: 'Sikorsky H-5', team: ALLY, domain: 'air', heli: 1, role: 'heli', model: 'heli', big: 0.85, cost: 600, aiCost: 320, max: 2,
  hp: 180, speed: 62, turn: 2.7, radius: 6, crew: 2, camDist: 28, camH: 8, desc: 'Light helicopter. Quick and nimble, with a machine gun and a few rockets.',
  gun: { kind: 'bullet', dmg: 6, rate: 0.08, range: 440, vel: 640, spread: 0.015 },
  alt: { kind: 'shell', dmg: 70, splash: 11, cd: 2.2, vel: 280, range: 480, label: 'Rockets' } });
def('gunheli', { tier: 4, name: 'HRP Gunship', team: ALLY, domain: 'air', heli: 1, role: 'heli', model: 'heli', big: 1.35, cost: 1400, aiCost: 700, max: 2,
  hp: 420, speed: 50, turn: 2.0, radius: 8, crew: 5, camDist: 36, camH: 10, desc: 'Heavy gunship helicopter. Door gunners shoot at aircraft on their own; heavy rockets for everything else.',
  gun: { kind: 'bullet', dmg: 10, rate: 0.05, range: 500, vel: 680, spread: 0.012 },
  alt: { kind: 'shell', dmg: 130, splash: 18, cd: 2.8, vel: 290, range: 560, label: 'Heavy rockets' }, aa: { dmg: 4, rate: 0.25, range: 280 } });
def('stuart', { tier: 1, name: 'M5 Stuart', team: ALLY, domain: 'land', role: 'tank', model: 'tank', big: 0.82, cost: 500, aiCost: 280,
  hp: 300, speed: 28, turn: 1.5, radius: 5, crew: 4, camDist: 22, camH: 7, centerY: 1.3, armor: 1, desc: 'Light tank. Fast, with a 37mm gun.',
  gun: { kind: 'shell', dmg: 55, splash: 8, rate: 1.4, range: 400, vel: 330 } });
def('hellcat', { tier: 3, name: 'M18 Hellcat', team: ALLY, domain: 'land', role: 'tank', model: 'tank', cost: 900, aiCost: 480,
  hp: 360, speed: 31, turn: 1.4, radius: 6, crew: 5, camDist: 24, camH: 8, centerY: 1.5, armor: 1, desc: 'Tank destroyer. The fastest tracked vehicle of the war, with a hard-hitting 76mm gun.',
  gun: { kind: 'shell', dmg: 125, splash: 10, rate: 2.2, range: 520, vel: 380 } });
def('calliope', { tier: 4, name: 'T34 Calliope', team: ALLY, domain: 'land', role: 'tank', model: 'tank', big: 1.1, rack: 1, cost: 1300, aiCost: 700,
  hp: 520, speed: 19, turn: 1.0, radius: 7, crew: 5, camDist: 26, camH: 9, centerY: 1.6, armor: 1, desc: 'A Sherman with a 60-tube rocket launcher on top. Space fires a barrage.',
  gun: { kind: 'shell', dmg: 85, splash: 10, rate: 2.0, range: 430, vel: 330 },
  alt: { kind: 'shell', dmg: 85, splash: 15, cd: 8, vel: 260, range: 640, salvo: 8, label: 'Rocket barrage' } });
def('prisonvan', { tier: 1, name: 'Prison Van', team: ALLY, domain: 'land', role: 'prison', model: 'prisonvan', cost: 400, aiCost: 240, max: 3,
  hp: 260, speed: 30, turn: 1.6, radius: 5, crew: 2, camDist: 20, camH: 7, centerY: 1.5, armor: 1,
  desc: 'Unarmed. Drive into bailed-out enemy pilots and beaten squads to arrest them, then take them to your prison: $100 each.' });
def('pbr', { tier: 1, name: 'Patrol Gunboat', team: ALLY, domain: 'sea', role: 'warship', model: 'ship', cost: 400, aiCost: 260,
  hp: 240, speed: 44, turn: 1.1, radius: 4, len: 20, beam: 5, crew: 8, camDist: 40, camH: 12, centerY: 1.5, turrets: [1, 1], funnels: 1,
  desc: 'Small, quick gunboat with twin machine guns and a mortar.',
  gun: { kind: 'bullet', dmg: 7, rate: 0.06, range: 420, vel: 640, spread: 0.02 },
  alt: { kind: 'shell', dmg: 70, splash: 12, cd: 4, vel: 240, range: 500, label: 'Mortar' } });
def('fletcher', { tier: 2, name: 'USS Fletcher', team: ALLY, domain: 'sea', role: 'warship', model: 'ship', cost: 900, aiCost: 650, asw: 1,
  hp: 900, speed: 29, turn: 0.6, radius: 8, len: 54, beam: 7, crew: 330, camDist: 72, camH: 22, centerY: 3, armor: 1, turrets: [2, 2], funnels: 2,
  desc: 'Destroyer with five guns, ten torpedo tubes and depth charges.',
  gun: { kind: 'shell', dmg: 60, splash: 10, rate: 0.9, range: 600, vel: 410 },
  alt: { kind: 'torpedo', dmg: 400, splash: 12, cd: 7, label: 'Torpedo' }, aa: { dmg: 5, rate: 0.16, range: 360 } });
def('casablanca', { tier: 3, name: 'USS Casablanca', team: ALLY, domain: 'sea', role: 'carrier', model: 'carrier', cost: 2200, aiCost: 1500, max: 1,
  hp: 1800, speed: 19, turn: 0.36, radius: 13, len: 96, beam: 14, crew: 860, camDist: 130, camH: 40, centerY: 6, armor: 1,
  desc: 'Escort carrier. A small flight deck that launches fighters (Space).',
  gun: { kind: 'shell', dmg: 40, splash: 8, rate: 1.1, range: 560, vel: 400 },
  alt: { kind: 'launch', cd: 34, label: 'Launch fighters' }, aa: { dmg: 6, rate: 0.1, range: 420 } });
def('baltimore', { tier: 4, name: 'USS Baltimore', team: ALLY, domain: 'sea', role: 'warship', model: 'ship', cost: 3600, aiCost: 2400, max: 2,
  hp: 2800, speed: 21, turn: 0.38, radius: 13, len: 92, beam: 12, crew: 1100, camDist: 118, camH: 34, centerY: 4.5, armor: 1, turrets: [2, 1], funnels: 2,
  desc: 'Heavy cruiser. 8-inch guns and a thick AA screen.',
  gun: { kind: 'shell', dmg: 150, splash: 18, rate: 1.3, range: 820, vel: 440 }, aa: { dmg: 8, rate: 0.09, range: 440 } });
def('balao', { tier: 4, name: 'USS Balao', team: ALLY, domain: 'sea', role: 'sub', model: 'sub', sub: 1, diveDepth: 8, cost: 1700, aiCost: 900, max: 2,
  hp: 720, speed: 23, turn: 0.55, radius: 5, len: 56, beam: 6.5, crew: 80, camDist: 66, camH: 18, centerY: 1, armor: 1,
  desc: 'Deep-diving fleet submarine. Dive (C) to vanish; faster torpedo reloads.',
  gun: { kind: 'shell', dmg: 55, splash: 9, rate: 1.4, range: 500, vel: 390 },
  alt: { kind: 'torpedo', dmg: 480, splash: 12, cd: 4, label: 'Torpedo' } });
// the Big E: the most decorated US warship of the war, and the Japanese carrier she fought most often
def('enterprise', { tier: 4, name: 'USS Enterprise CV-6', team: ALLY, domain: 'sea', role: 'carrier', model: 'carrier', cv6: 1, cost: 4200, aiCost: 3000, max: 1,
  hp: 4400, speed: 24, turn: 0.34, radius: 17, len: 140, beam: 20, crew: 2919, camDist: 172, camH: 52, centerY: 7, armor: 1, wing: ['corsair', 'avenger', 'mustang'],
  desc: 'The Big E. Fought in almost every great battle of the Pacific and earned 20 battle stars. Launches a mixed air group of fighters and torpedo bombers (Space).',
  gun: { kind: 'shell', dmg: 65, splash: 11, rate: 0.8, range: 660, vel: 430 },
  alt: { kind: 'launch', cd: 24, label: 'Launch air group' }, aa: { dmg: 10, rate: 0.065, range: 500 } });
// a landing craft: carries soldiers from the ships to the beach and drops its ramp
def('higgins', { tier: 1, name: 'Higgins Boat', team: ALLY, domain: 'sea', role: 'lander', model: 'higgins', cost: 500, aiCost: 0, cargo: ['troops', 'troops'],
  hp: 260, speed: 24, turn: 0.9, radius: 5, len: 15, beam: 5, crew: 36, camDist: 34, camH: 13, centerY: 1.5, gunLabel: 'Machine guns',
  desc: 'Flat-bottomed landing craft made of plywood. Runs right up onto the sand and drops its ramp. Lands two rifle squads.',
  gun: { kind: 'bullet', dmg: 5, rate: 0.12, range: 320, vel: 560, spread: 0.03 } });
// people out of their vehicles: a pilot who bailed out (or swam ashore), and the yellow life raft of a sunken ship
def('pilot', { name: 'Downed Pilot', team: ALLY, domain: 'land', role: 'pilot', model: 'pilot', cost: 0, aiCost: 0,
  hp: 30, speed: 5.5, turn: 3, radius: 1.3, crew: 1, camDist: 20, camH: 8, centerY: 1, gunLabel: 'Pistol', desc: 'On foot with a pistol.',
  gun: { kind: 'bullet', dmg: 3, rate: 0.35, range: 160, vel: 420, spread: 0.035 } });
def('raft', { name: 'Life Raft', team: ALLY, domain: 'sea', role: 'raft', model: 'raft', cost: 0, aiCost: 0,
  hp: 45, speed: 5, turn: 1.4, radius: 2.4, len: 4.4, beam: 2.8, crew: 4, camDist: 16, camH: 6, centerY: 0.4, desc: 'A yellow life raft. Paddle to a friendly ship or to the shore.' });
mirror('ta152', 'corsair', 'Ta 152');
mirror('me262', 'p47', 'Me 262 Schwalbe', { twin: 1 });
mirror('bv138', 'catalina', 'BV 138 Seedrache');
mirror('kamiax', 'kami', 'Fi 103R Reichenberg');
mirror('fl282', 'h5', 'Fl 282 Kolibri');
mirror('fa284', 'gunheli', 'Fa 284 Gunship');
mirror('panzer2', 'stuart', 'Panzer II');
mirror('stug', 'hellcat', 'StuG III');
mirror('panzerwerfer', 'calliope', 'Panzerwerfer 42');
mirror('gefvan', 'prisonvan', 'Gefangenenwagen');
mirror('rboot', 'pbr', 'R-Boot');
mirror('narvik', 'fletcher', 'Narvik Destroyer');
mirror('aquila', 'casablanca', 'Aquila Carrier');
mirror('prinz', 'baltimore', 'Prinz Eugen');
mirror('typexxi', 'balao', 'Type XXI U-Boat');
mirror('shokaku', 'enterprise', 'Shokaku Carrier', { cv6: 0, desc: 'Fast fleet carrier with a big air group (Space).' });
mirror('sturmboot', 'higgins', 'Pionierlandungsboot', { cargo: ['grenadier', 'grenadier'] });
mirror('axpilot', 'pilot', 'Downed Pilot');
mirror('axraft', 'raft', 'Life Raft');
// what the new vehicles are called (and look like) in the other theatres
const MORE_NAMES = {
  pac: { kami: 'Kamikaze Wildcat', ta152: 'N1K George', me262: 'J2M Raiden', bv138: 'H8K Emily', kamiax: 'A6M Zero Kamikaze', fl282: 'Kayaba Ka-2', fa284: 'Kayaba Ka-3 Gunship',
    stuart: 'M3 Stuart', panzer2: 'Type 95 Ha-Go', stug: 'Type 1 Ho-Ni', panzerwerfer: 'Type 4 Rocket Tank', gefvan: 'Kempeitai Van',
    rboot: 'Daihatsu Gunboat', narvik: 'Kagero Destroyer', aquila: 'Taiyo Escort Carrier', prinz: 'Myoko Cruiser', typexxi: 'I-201 Submarine' },
  mod: { corsair: 'AV-8B Harrier II', ta152: 'J-31 Gyrfalcon', p47: 'F-15E Strike Eagle', me262: 'JH-7A Flying Leopard', catalina: 'P-3 Orion', bv138: 'Y-8Q Sub Hunter',
    kami: 'Switchblade Drone', kamiax: 'Shahed Drone', h5: 'MH-6 Little Bird', fl282: 'Z-19 Scout Helicopter', gunheli: 'UH-60 Black Hawk', fa284: 'Z-20 Gunship',
    stuart: 'M10 Booker', panzer2: 'ZTQ-15 Light Tank', hellcat: 'M1 Abrams SEPv3', stug: 'Type 15 Tank', calliope: 'M270 MLRS', panzerwerfer: 'PHL-03 MLRS',
    prisonvan: 'MP Prison Truck', gefvan: 'PAP Prison Truck', pbr: 'Mark VI Gunboat', rboot: 'Type 022 Gunboat', fletcher: 'Arleigh Burke Flight III', narvik: 'Type 052DL Destroyer',
    enterprise: 'USS Enterprise CVN-80', shokaku: 'Fujian Carrier', higgins: 'LCAC Landing Craft', sturmboot: 'Type 726 Landing Craft', casablanca: 'USS America', aquila: 'Shandong Carrier', baltimore: 'Ticonderoga Flagship', prinz: 'Type 055A Cruiser', balao: 'Seawolf-class Sub', typexxi: 'Type 095 Sub' }
};
const MORE_LOOKS = { mod: {
  corsair: { model: 'jet', speed: 140, alt: { kind: 'shell', dmg: 80, splash: 12, cd: 3.5, vel: 320, range: 650, salvo: 3, label: 'Rockets' } }, p47: { model: 'jet', twinTail: 1, big: 1.2, speed: 165 },
  catalina: { model: 'jetliner', engines: 4, big: 0.7, speed: 120 }, kami: { model: 'flywing', big: 0.22, speed: 160 },
  h5: { model: 'attackheli', big: 0.8, speed: 72 }, gunheli: { model: 'attackheli', big: 1.15, speed: 60 },
  stuart: { model: 'moderntank', kind: 'ifv' }, hellcat: { model: 'moderntank', kind: 'mbt' }, calliope: { model: 'launcher', kind: 'himars' },
  pbr: { modern: 1, turrets: [1, 0], vls: 0 }, fletcher: { modern: 1, turrets: [1, 0], vls: 3 }, casablanca: { modern: 1 }, enterprise: { modern: 1, cv6: 0, wing: null, crew: 5000, len: 150, beam: 24 }, baltimore: { modern: 1, turrets: [1, 1], vls: 5 }, balao: { modern: 1 } } };
{
  const th = TH.era || TH.baseId || TH.id, nm = MORE_NAMES[th] || {}, lk = MORE_LOOKS[th] || {};
  for (const k in nm) DEFS[k].name = nm[k];
  for (const k in lk) for (const id of [k].concat(Object.keys(DEFS).filter(i => DEFS[i].base === k))) {
    Object.assign(DEFS[id], lk[k]); if (/^(jet|attackheli)$/.test(DEFS[id].model)) DEFS[id].gunLabel = 'Cannon';
  }
}
for (const k in TH.names) if (DEFS[k]) DEFS[k].name = TH.names[k];
if (TH.looks) for (const k in TH.looks) { Object.assign(DEFS[k], TH.looks[k]); if (/^(jet|a10|attackheli)$/.test(DEFS[k].model)) DEFS[k].gunLabel = 'Cannon'; }
if (TH.alts) for (const k in DEFS) { const l = TH.alts[k] || TH.alts[DEFS[k].base]; if (l && DEFS[k].alt) DEFS[k].alt = Object.assign({}, DEFS[k].alt, { label: l }); }
if (TH.descs) for (const k in DEFS) { const d = TH.descs[k] || TH.descs[DEFS[k].base]; if (d) DEFS[k].desc = d; }

// ---- BUILDINGS (shared by both teams) ----
def('hq', { name: 'Headquarters', domain: 'bld', model: 'hq', cost: 0, hp: 6000, radius: 16, centerY: 6, armor: 1, people: 10, job: 'staff', perHead: 0 });
def('house', { name: 'House', domain: 'bld', model: 'house', cost: 150, hp: 260, radius: 8, centerY: 3, armor: 1,
  people: 5, job: 'residents', perHead: 2, desc: 'Five residents pay their bills to you.' });
def('factory', { name: 'Factory', domain: 'bld', model: 'factory', cost: 500, hp: 750, radius: 13, centerY: 5, armor: 1,
  people: 12, job: 'workers', perHead: 3, desc: 'Twelve workers churn out war profits.' });
def('aagun', { name: 'AA Battery', domain: 'bld', model: 'aagun', cost: 300, hp: 420, radius: 6, centerY: 2, armor: 1,
  people: 3, job: 'gunners', perHead: 0, desc: 'Three gunners defend the base from aircraft.',
  aa: { dmg: 8, rate: 0.12, range: 520 } });
def('outpost', { name: 'Command Post', domain: 'bld', model: 'outpost', cost: 0, aiCost: 1200, hp: 1500, radius: 11, centerY: 4, armor: 1,
  people: 4, job: 'gunners', perHead: 5, aa: { dmg: 6, rate: 0.16, range: 420 } });
def('seafort', { name: 'Sea Fort', domain: 'bld', model: 'seafort', cost: 0, aiCost: 1200, hp: 1800, radius: 12, centerY: 9, armor: 1,
  people: 0, job: 'gunners', perHead: 0, aa: { dmg: 7, rate: 0.14, range: 440 } });
def('dock', { name: 'Dock', domain: 'bld', model: 'dock', cost: 0, hp: 900, radius: 14, centerY: 2, armor: 1, people: 6, job: 'workers', perHead: 2 });
def('airport', { name: 'Airport', domain: 'bld', model: 'airport', cost: 0, aiCost: 1500, hp: 3500, radius: 17, centerY: 7, armor: 1, people: 8, job: 'ground crew', perHead: 0 });

// what the computer commanders may field; both sides are limited to the tiers the player has unlocked
const ROSTER = [
  ['spitfire', 'spitfire', 'mustang', 'p38', 'avenger', 'r4', 'b25', 'b17', 'c47', 'troops', 'troops', 'jeep', 'halftrack', 'sherman', 'sherman', 'priest', 'pershing', 'truck',
    'ward', 'ward', 'pt', 'gato', 'atlanta', 'essex', 'iowa', 'liberty'],
  ['bf109', 'bf109', 'fw190', 'bf110', 'fi167', 'fa223', 'ju88', 'he111', 'me264', 'ju52', 'grenadier', 'grenadier', 'kubel', 'flakwagen', 'panzer4', 'panzer4', 'wespe', 'tiger', 'opel',
    'z23', 'z23', 'sboot', 'uboat', 'hipper', 'zeppelin', 'bismarck', 'tirpitz', 'freighter']
];
const SHOP = {
  Air: ['c47', 'spitfire', 'mustang', 'avenger', 'r4', 'p38', 'b25', 'b17', 'b24', 'b52'],
  Land: ['truck', 'troops', 'jeep', 'halftrack', 'sherman', 'priest', 'pershing'],
  Sea: ['liberty', 'lst', 'ward', 'pt', 'gato', 'atlanta', 'essex', 'iowa', 'arizona'],
  Buildings: ['house', 'factory', 'aagun']
};
// the new vehicles join the shop (after the one named) and the computer's rosters
for (const [id, shop, after, ai] of [['kami', 'Air', 'spitfire', 1], ['h5', 'Air', 'avenger', 1], ['corsair', 'Air', 'mustang', 1], ['catalina', 'Air', 'avenger', 1], ['gunheli', 'Air', 'r4', 1],
  ['p47', 'Air', 'p38', 1], ['prisonvan', 'Land', 'truck', 1], ['stuart', 'Land', 'jeep', 1], ['hellcat', 'Land', 'sherman', 1], ['calliope', 'Land', 'priest', 1],
  ['pbr', 'Sea', 'pt', 1], ['fletcher', 'Sea', 'ward', 1], ['balao', 'Sea', 'gato', 1], ['casablanca', 'Sea', 'atlanta', 1], ['baltimore', 'Sea', 'casablanca', 1], ['enterprise', 'Sea', 'essex', 1], ['higgins', 'Sea', 'lst', 0]]) {
  const s = SHOP[shop], i = s.indexOf(after); s.splice(i < 0 ? s.length : i + 1, 0, id);
  if (!ai) continue;
  ROSTER[ALLY].push(id); const m = Object.values(DEFS).find(o => o.base === id); if (m) ROSTER[AXIS].push(m.id);
}
ROSTER[AXIS].push('kamiax');                       // the Axis fly more kamikazes
def('prison', { name: 'Prison', domain: 'bld', model: 'prison', cost: 0, hp: 1600, radius: 13, centerY: 4, armor: 1, people: 4, job: 'guards', perHead: 0 });
// ---- ordnance: what a plane can carry for Space, picked on the Deploy screen. Built from the plane's own weapon so
// a heavy bomber's cluster bombs still outweigh a fighter's.
const ORDNANCE = {
  std: { label: 'Standard load', desc: 'What it normally carries.' },
  cluster: { label: 'Cluster bombs', desc: 'Each bomb bursts open above the ground into a spray of bomblets.' },
  heavy: { label: 'Blockbuster', desc: 'One enormous bomb with a giant blast. Slow to reload.' },
  fire: { label: 'Firebombs', desc: 'Leave the ground burning for a while: anything in the fire keeps getting hurt.' },
  guided: { label: 'Glide bombs', desc: 'Steer themselves onto the spot you were aiming at when you let go.' },
  depth: { label: 'Depth charges', desc: 'Sink before they blow: they find submarines even when dived.' },
  rockets: { label: 'Rocket salvo', desc: 'Six rockets fired straight ahead.' },
  torpedo: { label: 'Torpedo', desc: 'Drop it low over the sea and it runs straight into ships.' },
  aam: { label: 'Air-to-air missiles', desc: 'Homing missiles that chase enemy aircraft.' },
  agm: { label: 'Air-to-ground missiles', desc: 'Lock on to a tank, ship or building and fly into it.' },
  thermo: { label: 'Thermobaric bomb', desc: 'A huge fireball that reaches a long way and leaves the ground burning.' },
  moab: { label: 'Mother of all bombs', desc: 'The biggest bomb there is, short of an atomic one. Very slow to reload.' }
};
function ordnanceOpts(d) {
  const a = d.alt;
  if (SPACE || TH.medieval || !d || d.domain !== 'air' || !a || a.kind === 'launch' || a.kind === 'boost' || d.gunship || d.combo) return ['std'];
  if (d.heli) return ['std', 'agm', 'aam', 'depth', 'cluster', 'fire'];
  if (a.kind === 'nuke') return ['std', 'moab', 'thermo', 'heavy', 'cluster', 'fire'];
  if (d.role === 'torpedo') return ['std', 'depth', 'rockets', 'cluster', 'guided'];
  if (d.role === 'bomber') return ['std', 'cluster', 'heavy', 'thermo'].concat((d.tier || 1) >= 4 ? ['moab'] : [], ['agm', 'fire', 'guided', 'depth', 'torpedo']);
  return ['std', 'agm', 'rockets', 'cluster', 'fire', 'guided', 'torpedo'].concat(a.kind === 'aam' ? ['heavy'] : ['aam']);
}
// the weapon a plane carries with ordnance `id` (null: its own)
function makeOrdnance(d, id) {
  if (!id || id === 'std' || !ORDNANCE[id] || !ordnanceOpts(d).includes(id)) return null;
  const a = d.alt, n = a.kind === 'bomb' ? a.count || 1 : d.role === 'bomber' ? 4 : 2, cd = a.cd || 8;
  const P = Math.min(2600, a.kind === 'bomb' || a.kind === 'nuke' ? Math.min(a.dmg, 600) * n : d.heli ? 260 : d.role === 'torpedo' ? 420 : 320);
  const L = ORDNANCE[id].label;
  switch (id) {
    case 'cluster': { const k = Math.max(1, Math.round(n / 2)); return { kind: 'cluster', dmg: Math.round(P * 1.1 / (k * 8)), splash: 13, count: k, cd, label: L }; }
    case 'heavy': return { kind: 'bomb', dmg: Math.round(P * 0.95), splash: Math.round(Math.min(90, (a.splash || 30) * 1.7)), count: 1, cd: cd * 1.5, big: 1, label: L };
    case 'fire': return { kind: 'fire', dmg: Math.round(P * 0.55 / n), splash: 26, count: n, cd, label: L };
    case 'guided': { const k = Math.min(2, n); return { kind: 'guided', dmg: Math.round(P * 0.75 / k), splash: 28, count: k, cd: cd * 1.2, label: L }; }
    case 'depth': return { kind: 'depth', dmg: 260, splash: 28, count: Math.max(2, Math.min(6, n)), cd: 8, label: L };
    case 'rockets': return { kind: 'shell', dmg: Math.round(Math.max(60, P * 0.13)), splash: 11, cd: 5, vel: 300, range: 650, salvo: 6, label: L };
    case 'torpedo': return { kind: 'torpedo', dmg: 420, splash: 12, cd: 10, label: L };
    case 'aam': return { kind: 'aam', dmg: 100, splash: 12, cd: 6, vel: 260, range: 1400, turn: 2.4, label: L };
    case 'agm': return { kind: 'agm', dmg: Math.round(Math.max(180, P * 0.6)), splash: 17, cd: 7, vel: 250, range: 1400, turn: 2.1, label: L };
    case 'thermo': return { kind: 'fire', dmg: Math.round(P * 0.9), splash: 60, count: 1, cd: cd * 1.8, big: 1, label: L };
    case 'moab': return { kind: 'bomb', dmg: Math.round(Math.max(2400, P * 1.5)), splash: 130, count: 1, cd: 45, big: 1, label: L };
  }
  return null;
}
// theatre tweaks to existing vehicles, then vehicles that exist only in this theatre (and their enemy counterparts)
if (TH.tweaks) for (const k in TH.tweaks) Object.assign(DEFS[k], TH.tweaks[k]);
const NEW_VEH = newVehicles();                       // vehicles.js
for (const x of (TH.extras || []).concat(NEW_VEH).filter(Boolean)) {
  const d = def(x.id, Object.assign({}, DEFS[x.base], { team: ALLY, base: undefined }, x.o));
  if (!d.gunLabel && /^(jet|a10|f14|attackheli)$/.test(d.model)) d.gunLabel = 'Cannon';
  const s = SHOP[x.shop], i = s.indexOf(x.after); s.splice(i < 0 ? s.length : i + 1, 0, x.id);
  ROSTER[ALLY].push(x.id);
  if (x.cn) { mirror(x.cn.id, x.id, x.cn.name, x.cn.o); ROSTER[AXIS].push(x.cn.id); }
}
// buildings with guns that shoot at tanks, soldiers and ships by themselves (D-Day's Atlantic Wall)
def('bunker', { name: 'Bunker', domain: 'bld', model: 'bunker', cost: 0, aiCost: 500, hp: 900, radius: 7, centerY: 3, armor: 1, people: 6, job: 'gunners', perHead: 0,
  sg: { kind: 'bullet', dmg: 4, rate: 0.14, range: 330, vel: 560, spread: 0.035 } });
def('battery', { name: 'Coastal Battery', domain: 'bld', model: 'battery', cost: 0, aiCost: 900, hp: 1700, radius: 11, centerY: 4, armor: 1, people: 12, job: 'gunners', perHead: 0,
  sg: { kind: 'shell', dmg: 110, splash: 14, rate: 6, range: 1250, vel: 380, sea: 1 } });
if (TH.bldNames) for (const k in TH.bldNames) DEFS[k].name = TH.bldNames[k];
// a theatre with its own short list of vehicles (TH.only): everything else leaves the shop and the computer's rosters
if (TH.only) {
  const only = withNew(TH.only, NEW_VEH), keep = new Set(Object.values(only).flat());
  for (const k in SHOP) SHOP[k] = only[k] || (k === 'Buildings' ? SHOP[k] : []);
  for (const t of [ALLY, AXIS]) ROSTER[t] = [...keep].map(id => t === ALLY ? id : (Object.values(DEFS).find(o => o.base === id) || {}).id).filter(id => id && DEFS[id].role !== 'lander' && DEFS[id].domain !== 'bld');
}
const BRANCH = { air: 'Air', land: 'Land', sea: 'Sea' };
const NONCOMBAT = { merchant: 1, cargo: 1, airlift: 1, lander: 1, pilot: 1, raft: 1 };
const INCOME_PERIOD = 5;
const UNIT_CAP = 40;
