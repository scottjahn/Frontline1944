'use strict';
// ---------- more vehicles for every timeline ----------
// Written like the `extras` in theatres.js (copied from a base vehicle, changed by `o`, with a counterpart `cn` for the
// other side) and added by defs.js to whichever theatre is being played. Their models are in vehmodels.js.
// Which set a theatre gets: newVehicles(). A battle with its own short list (TH.only) names the ones it takes in VEH_ONLY.
const FLAMER = (dmg, rate, range) => ({ kind: 'bullet', dmg, rate, range, vel: 170, spread: 0.05, ap: 1, look: 'flame' });
const VEH_WW2 = [
  mUnit('motorbike', 'jeep', 'Land', 'jeep', { tier: 1, name: 'Harley WLA Sidecar', model: 'motorbike', cost: 200, aiCost: 130, hp: 120, speed: 46, turn: 2.6, radius: 3, crew: 2, armor: 0, camDist: 16, camH: 5.5,
    desc: 'Motorcycle with a machine gunner in the sidecar. The quickest thing on the ground, but do not get hit.', gunLabel: 'Machine gun', gun: { kind: 'bullet', dmg: 5, rate: 0.09, range: 360, vel: 600, spread: 0.022 } }, 'bmwr75', 'BMW R75 Sidecar'),
  mUnit('greyhound', 'stuart', 'Land', 'stuart', { tier: 2, name: 'M8 Greyhound', model: 'armcar', wheels: 6, big: 1, cost: 600, aiCost: 330, hp: 290, speed: 38, turn: 1.7, crew: 4,
    desc: 'Six-wheeled armoured car. Faster than any tank, with a small quick-firing cannon.', gunLabel: '37mm cannon', gun: { kind: 'shell', dmg: 48, splash: 7, rate: 1.0, range: 420, vel: 350 } }, 'puma', 'Sd.Kfz. 234 Puma', { wheels: 8 }),
  mUnit('crocodile', 'sherman', 'Land', 'priest', { tier: 3, name: 'Churchill Crocodile', model: 'vtank', look: 'flame', big: 1.12, cost: 1100, aiCost: 600, hp: 720, speed: 17, turn: 1.0, crew: 5,
    desc: 'Heavily armoured flamethrower tank that tows its own fuel. Drive up close and burn out bunkers. Space fires the cannon.', gunLabel: 'Flamethrower', gun: FLAMER(13, 0.07, 190),
    alt: { kind: 'shell', dmg: 100, splash: 11, cd: 3.2, vel: 340, range: 430, label: '75mm cannon' } }, 'flammpanzer', 'Flammpanzer III'),
  mUnit('superheavy', 'pershing', 'Land', 'pershing', { tier: 5, name: 'T28 Super Heavy', model: 'vtank', look: 'super', big: 1.35, cost: 3200, aiCost: 2000, max: 1, hp: 2400, speed: 10, turn: 0.6, radius: 9, crew: 8, camDist: 34, camH: 12, centerY: 2.2,
    desc: 'One of the heaviest tanks ever built. Very slow, very hard to stop, with an enormous gun.', gunLabel: '105mm gun', gun: { kind: 'shell', dmg: 330, splash: 17, rate: 3.4, range: 640, vel: 420 } }, 'maus', 'Panzer VIII Maus', { barrelR: 0.26 }),
  mUnit('dauntless', 'b25', 'Air', 'corsair', { tier: 2, name: 'SBD Dauntless', model: 'divebomber', big: 1.1, cost: 700, aiCost: 420, hp: 260, speed: 106, turn: 1.4, radius: 7, crew: 2, camDist: 36, camH: 8, gear: 1.5,
    desc: 'Dive bomber with one very big bomb. Point the nose at the target, let go, then pull up. A rear gunner guards the tail.', gunLabel: 'Machine guns', gun: { kind: 'bullet', dmg: 7, rate: 0.1, range: 480, vel: 640, spread: 0.014 },
    alt: { kind: 'bomb', dmg: 520, splash: 36, count: 1, cd: 7, label: '1,000 lb bomb' }, aa: { dmg: 3, rate: 0.24, range: 260 } }, 'stuka', 'Ju 87 Stuka', { gull: 1 }),
  mUnit('blimp', 'h5', 'Air', 'catalina', { tier: 3, name: 'K-Class Blimp', model: 'blimp', kindName: 'Airship', big: 1, cost: 900, aiCost: 520, max: 1, hp: 820, speed: 42, turn: 0.9, radius: 14, crew: 10, camDist: 74, camH: 20,
    desc: 'Airship. Hovers like a helicopter and soaks up a lot of hits. Load it with depth charges to hunt submarines.', gunLabel: 'Heavy machine guns', gun: { kind: 'bullet', dmg: 11, rate: 0.08, range: 480, vel: 640, spread: 0.014 },
    alt: { kind: 'shell', dmg: 95, splash: 15, cd: 3.4, vel: 280, range: 560, salvo: 3, label: 'Rockets' }, aa: { dmg: 4, rate: 0.2, range: 300 } }, 'zepp', 'Graf Zeppelin II', { rigid: 1 }),
  mUnit('rocketship', 'pbr', 'Sea', 'pt', { tier: 2, name: 'LCT(R) Rocket Ship', model: 'rocketship', cost: 900, aiCost: 560, hp: 700, speed: 20, turn: 0.6, radius: 8, len: 46, beam: 9, crew: 18, camDist: 60, camH: 19, centerY: 2.5, armor: 1,
    desc: 'A landing craft filled with rocket launchers. Space fires a huge barrage at the shore or at ships.', gunLabel: 'Cannons', gun: { kind: 'shell', dmg: 34, splash: 7, rate: 0.7, range: 470, vel: 380 },
    alt: { kind: 'shell', dmg: 80, splash: 16, cd: 10, vel: 270, range: 780, salvo: 14, label: 'Rocket barrage' } }, 'siebel', 'Rocket Siebel Ferry'),
  mUnit('midget', 'gato', 'Sea', 'gato', { tier: 1, name: 'X-Craft Midget Sub', model: 'midget', cost: 500, aiCost: 300, max: 2, hp: 240, speed: 25, turn: 0.95, radius: 3.5, len: 19, beam: 3.2, crew: 3, camDist: 34, camH: 10, diveDepth: 5,
    desc: 'Tiny submarine. Dive (C), creep in close, and let go a torpedo.', gunLabel: 'Machine gun', gun: { kind: 'bullet', dmg: 5, rate: 0.12, range: 330, vel: 600, spread: 0.02 },
    alt: { kind: 'torpedo', dmg: 380, splash: 12, cd: 9, label: 'Torpedo' } }, 'seehund', 'Seehund Midget Sub')
];
const VEH_MOD = [
  mUnit('buggy', 'jeep', 'Land', 'jeep', { tier: 2, name: 'Flyer 72 Buggy', model: 'buggy', cost: 500, aiCost: 300, hp: 190, speed: 48, turn: 2.4, radius: 4, crew: 3, armor: 0, camDist: 19, camH: 6.5,
    desc: 'Open desert buggy for special forces. Very fast, with an anti-tank missile on the roof.', gunLabel: 'Machine gun', gun: { kind: 'bullet', dmg: 7, rate: 0.07, range: 430, vel: 660, spread: 0.018 },
    alt: { kind: 'shell', dmg: 210, splash: 10, cd: 6, vel: 300, range: 620, label: 'Anti-tank missile' } }, 'lynx', 'Lynx CS/VP4'),
  mUnit('ripsaw', 'stuart', 'Land', 'hellcat', { tier: 3, name: 'Ripsaw M5 Robot Tank', model: 'robotank', big: 1, cost: 1000, aiCost: 560, hp: 480, speed: 36, turn: 1.9, crew: 0,
    desc: 'A tank with nobody inside. Quick 30mm cannon and two missiles, driven by remote control.', gunLabel: '30mm cannon', gun: { kind: 'shell', dmg: 38, splash: 6, rate: 0.38, range: 470, vel: 480 },
    alt: { kind: 'shell', dmg: 190, splash: 12, cd: 6, vel: 310, range: 640, salvo: 2, label: 'Missiles' } }, 'sharpclaw', 'Sharp Claw Robot Tank'),
  mUnit('osprey', 'gunheli', 'Air', 'gunheli', { tier: 3, name: 'V-22 Osprey', model: 'osprey', kindName: 'Tiltrotor', big: 1, cost: 1300, aiCost: 700, max: 2, hp: 460, speed: 88, turn: 1.8, radius: 9, crew: 4, camDist: 42, camH: 11,
    desc: 'Takes off like a helicopter, then tilts its rotors forward and flies like a plane.', gunLabel: 'Belly gun', gun: { kind: 'bullet', dmg: 9, rate: 0.05, range: 500, vel: 700, spread: 0.014 },
    alt: { kind: 'shell', dmg: 125, splash: 16, cd: 3, vel: 310, range: 580, salvo: 2, label: 'Guided rockets' } }, 'ur6000', 'R6000 Tiltrotor'),
  mUnit('seahunter', 'fletcher', 'Sea', 'pbr', { tier: 2, name: 'Sea Hunter Drone Ship', model: 'trimaran', modern: 1, cost: 800, aiCost: 480, hp: 520, speed: 42, turn: 0.9, radius: 7, len: 42, beam: 13, crew: 0, camDist: 56, camH: 17, turrets: [1, 0],
    desc: 'Robot warship with three hulls and no crew. Fast, and very good at finding submarines.', gunLabel: 'Deck gun', gun: { kind: 'shell', dmg: 42, splash: 8, rate: 0.6, range: 560, vel: 460 },
    alt: { kind: 'torpedo', dmg: 380, splash: 12, cd: 6, label: 'Torpedo' }, aa: { dmg: 5, rate: 0.16, range: 380 } }, 'jari', 'JARI Drone Ship')
];
const VEH_COLD = [
  mUnit('lav25', 'stuart', 'Land', 'stuart', { tier: 2, name: 'LAV-25', model: 'armcar', wheels: 8, big: 1.05, cost: 650, aiCost: 360, hp: 340, speed: 36, turn: 1.6, crew: 3,
    desc: 'Eight-wheeled armoured vehicle with a rapid 25mm cannon.', gunLabel: '25mm cannon', gun: { kind: 'shell', dmg: 24, splash: 5, rate: 0.28, range: 440, vel: 480 } }, 'btr80', 'BTR-80'),
  mUnit('yf12', 'mustang', 'Air', 'f15c', { tier: 5, name: 'YF-12 Blackbird', model: 'blackbird', big: 1.15, cost: 2300, aiCost: 1250, max: 2, hp: 300, speed: 215, turn: 0.95, radius: 10, crew: 2, camDist: 50, camH: 11, gear: 1.7,
    desc: 'The fighter version of the SR-71 Blackbird: the fastest plane in the game. Wide turns, very long-range missiles.', gunLabel: 'Cannon', gun: { kind: 'bullet', dmg: 11, rate: 0.08, range: 600, vel: 800, spread: 0.009 },
    alt: { kind: 'aam', dmg: 210, splash: 18, cd: 6, vel: 340, range: 2600, turn: 1.8, label: 'Falcon missiles' } }, 'mig25', 'MiG-25 Foxbat', { model: 'jet', twinTail: 1, big: 1.25 }),
  mUnit('x114', 'pbr', 'Sea', 'pbr', { tier: 3, name: 'X-114 Wing Ship', model: 'ekrano', cost: 1500, aiCost: 850, max: 2, hp: 620, speed: 76, turn: 0.75, radius: 9, len: 44, beam: 10, crew: 10, camDist: 72, camH: 20, centerY: 4, armor: 1,
    desc: 'Half ship, half plane. It skims just above the waves on a cushion of air, far faster than any ship, and fires a rack of missiles.', gunLabel: 'Twin cannons', gun: { kind: 'bullet', dmg: 9, rate: 0.06, range: 480, vel: 680, spread: 0.016 },
    alt: { kind: 'shell', dmg: 230, splash: 18, cd: 9, vel: 330, range: 1000, salvo: 3, label: 'Anti-ship missiles' } }, 'lun', 'Lun Ekranoplan')
];
const VEH_MED = [
  mUnit('phoenix', 'mustang', 'Air', 'wyvern', { tier: 3, name: 'Phoenix', model: 'phoenix', big: 1.1, cost: 1000, aiCost: 560, hp: 280, speed: 108, turn: 1.9, crew: 1,
    desc: 'A bird made of fire: the fastest flyer in the land. It throws three fireballs at a time.', gunLabel: 'Flames', gun: { kind: 'bullet', dmg: 11, rate: 0.07, range: 230, vel: 210, spread: 0.045, look: 'flame', ap: 1 },
    alt: { kind: 'shell', dmg: 85, splash: 14, cd: 4, vel: 220, range: 440, salvo: 3, label: 'Fire feathers', look: 'fireball' } }, 'frostphoenix', 'Azure Phoenix', { hide: 0x2f7fe0 }),
  mUnit('elephant', 'halftrack', 'Land', 'knights', { tier: 3, name: 'War Elephant', model: 'elephant', kindName: 'War beast', role: 'tank', cost: 900, aiCost: 520, hp: 760, speed: 19, turn: 1.1, radius: 5.5, crew: 4, armor: 0, aa: undefined, camDist: 27, camH: 10, centerY: 3,
    desc: 'Archers in a tower on its back, and nothing stops it. (Real war elephants fought in Asia and Africa, never in this war.) Space: stampede!', gunLabel: 'Tower archers', gun: M_ARROW(13, 0.16, 330),
    alt: { kind: 'boost', cd: 10, label: 'Stampede!' } }, 'frelephant', 'French War Elephant'),
  mUnit('ram', 'sherman', 'Land', 'ballista', { tier: 2, name: 'Battering Ram', model: 'ram', kindName: 'Siege engine', cost: 500, aiCost: 300, hp: 620, speed: 13, turn: 0.9, crew: 10, armor: 0, radius: 6, camDist: 26, camH: 9, centerY: 2,
    desc: 'A tree trunk with an iron head under a roof that keeps arrows off. Push it right up to a castle or tower and swing.', gunLabel: 'Ram', gun: M_MELEE(210, 1.6, 75) }, 'frram', 'French Battering Ram'),
  mUnit('serpent', 'atlanta', 'Sea', 'galley', { tier: 4, name: 'Sea Serpent', model: 'serpent', kindName: 'Sea monster', asw: 0, armor: 0, cost: 2000, aiCost: 1200, max: 1, hp: 1700, speed: 34, turn: 0.85, radius: 10, len: 52, beam: 6, crew: 1, aa: null, camDist: 76, camH: 24, centerY: 3,
    desc: 'A sea monster from the edge of the old maps, with a very brave rider. Breathes fire and spits a ball of it.', gunLabel: 'Fire breath', gun: { kind: 'bullet', dmg: 17, rate: 0.06, range: 270, vel: 200, spread: 0.05, look: 'flame', ap: 1 },
    alt: { kind: 'shell', dmg: 260, splash: 24, cd: 5, vel: 210, range: 520, label: 'Fireball', look: 'fireball' } }, 'frserpent', 'Abyss Serpent', { hide: 0x4a3a8a })
];
const VEH_SPACE = [
  mUnit('meteor', 'spitfire', 'Air', 'comet', { tier: 3, name: 'Meteor Racer', model: 'podracer', big: 1, cost: 1000, aiCost: 560, hp: 170, speed: 225, turn: 2.0,
    desc: 'Two giant engines pulling a tiny cockpit. The fastest thing out here, and it breaks easily.', gunLabel: 'Lasers', gun: LASER(12, 0.1, 620), alt: SPM(100, 4.5) }, 'zstinger', 'Zorvan Stinger'),
  mUnit('mech', 'p47', 'Air', 'hammer', { tier: 5, name: 'Titan Battle Robot', model: 'mech', kindName: 'Battle robot', big: 1.5, cost: 2600, aiCost: 1500, max: 2, hp: 1300, speed: 128, turn: 1.7, radius: 13, crew: 1, camDist: 54, camH: 14,
    desc: 'A giant robot with a pilot inside. Heavy laser rifle, and a rack of plasma rockets on its shoulders.', gunLabel: 'Laser rifle', gun: LASER(30, 0.11, 720),
    alt: { kind: 'shell', dmg: 170, splash: 22, cd: 5, vel: 400, range: 900, salvo: 6, label: 'Shoulder rockets', look: 'plasma' }, aa: { dmg: 6, rate: 0.2, range: 340 } }, 'zmech', 'Zorvan Colossus'),
  mUnit('ringship', 'baltimore', 'Sea', 'spcruiser', { tier: 4, name: 'Ring Destroyer', model: 'ringship', turrets: [1, 1], cost: 3000, aiCost: 1900, max: 2, hp: 2300, speed: 34, turn: 0.55, len: 100, beam: 40, crew: 400,
    desc: 'A fast warship built around a spinning ring. Fires waves of homing missiles.', gunLabel: 'Plasma cannons', gun: PLASMA(105, 15, 0.8, 820), alt: SPM(260, 3.6, 2000), aa: { dmg: 8, rate: 0.1, range: 460 } }, 'zring', 'Zorvan Halo')
];
// what the other side drives in the Pacific
const VEH_PAC = {
  bmwr75: { name: 'Type 97 Rikuo Sidecar' }, puma: { name: 'Type 92 Armoured Car', wheels: 6 }, crocodile: { name: 'Sherman Flamethrower' }, flammpanzer: { name: 'Type 97 Flame Tank' }, maus: { name: 'O-I Super-Heavy Tank' },
  stuka: { name: 'D3A Val', gull: 0 }, zepp: { name: 'Navy Patrol Airship', rigid: 0 }, siebel: { name: 'Rocket Barge' }, seehund: { name: 'Ko-hyoteki Midget Sub' }
};
const VEH_ONLY = { sea: ['dauntless', 'blimp', 'midget', 'rocketship'], dday: ['motorbike', 'greyhound', 'crocodile', 'dauntless', 'rocketship'] };
function newVehicles() {
  if (TH.story) return [];                             // the story missions hand out their own vehicles
  const base = TH.baseId || TH.id, only = VEH_ONLY[base];
  const list = TH.medieval ? VEH_MED : TH.space ? VEH_SPACE : base === 'cold' ? VEH_COLD : (TH.era || base) === 'mod' ? VEH_MOD : only ? VEH_WW2.filter(x => only.includes(x.id)) : VEH_WW2;
  return list.map(x => base === 'pac' ? Object.assign({}, x, { o: Object.assign({}, x.o, VEH_PAC[x.id]), cn: Object.assign({}, x.cn, { name: (VEH_PAC[x.cn.id] || x.cn).name, o: Object.assign({}, x.cn.o, VEH_PAC[x.cn.id]) }) }) : x);
}
// a battle's own list of vehicles with the new ones put in after the vehicle each one names
function withNew(only, list) {
  const r = {}; for (const k in only) r[k] = only[k].slice();
  for (const x of list) { const s = r[x.shop]; if (!s) continue; const i = s.indexOf(x.after); s.splice(i < 0 ? s.length : i + 1, 0, x.id); }
  return r;
}
// ---- the giants, and missile trucks: added to the lists above
const GIANT_GUN = (dmg, rate, range) => ({ kind: 'shell', dmg, splash: 28, rate, range, vel: 430 });
const mLand = (id, name, cid, cname, o) => mUnit(id, 'pershing', 'Land', 'superheavy', Object.assign({ tier: 5, name, model: 'landship', kindName: 'Landship', cost: 9000, aiCost: 7000, max: 1, hp: 8000, speed: 8, turn: 0.32, radius: 17, crew: 41, camDist: 82, camH: 30, centerY: 7,
  desc: 'A battleship on tracks, as big as a building. Two battleship guns, and a barrage that flattens everything around the target. Very slow.', gunLabel: 'Twin 280mm guns', gun: GIANT_GUN(430, 3, 950),
  alt: { kind: 'shell', dmg: 190, splash: 22, cd: 11, vel: 330, range: 850, salvo: 8, label: 'Full broadside' }, aa: { dmg: 9, rate: 0.09, range: 420 } }, o || {}), cid, cname);
const mMissT = (name, cname, pow) => mUnit('mtruck', 'halftrack', 'Land', 'priest', { tier: 4, name, model: 'missiletruck', kindName: 'Missile launcher', role: 'tank', cost: 1700, aiCost: 950, max: 3, hp: 320, speed: 22, turn: 1.1, radius: 7, crew: 5, armor: 0, camDist: 34, camH: 11, centerY: 2, aa: undefined,
  desc: 'Carries one giant ground-to-ground missile. Aim near a far-away target until it locks, then press Space.', gunLabel: 'Machine gun', gun: { kind: 'bullet', dmg: 5, rate: 0.12, range: 340, vel: 600, spread: 0.022 },
  alt: { kind: 'ggm', dmg: pow, splash: 32, cd: 15, vel: 300, range: 2800, turn: 1.8, label: 'Ballistic missile' } }, 'axmtruck', cname);
const mSuperShip = (id, name, cid, cname, o, co) => mUnit(id, 'iowa', 'Sea', 'iowa', Object.assign({ tier: 5, name, cost: 9000, aiCost: 7200, max: 1, hp: 8200, speed: 18, turn: 0.24, radius: 20, len: 156, beam: 20, crew: 2900, turrets: [3, 2], camDist: 185, camH: 56, centerY: 7,
  desc: 'The biggest battleship there is. Five turrets and armour that shrugs off most hits.', gun: GIANT_GUN(380, 2.3, 1100) }, o || {}), cid, cname, co);
const mSuperPlane = (name, cname, o, co) => mUnit('peacemaker', 'b17', 'Air', 'b17', Object.assign({ tier: 5, name, big: 1.9, silver: 1, cost: 8500, aiCost: 6000, max: 1, hp: 1900, speed: 104, turn: 0.5, radius: 26, crew: 15, camDist: 112, camH: 25, gear: 4,
  desc: 'A giant bomber, far bigger than a Flying Fortress. Sixteen bombs in one run, and a Mega Bomb on F.', alt: { kind: 'bomb', dmg: 280, splash: 44, count: 16, cd: 11, label: 'Giant bomb load' }, aa: { dmg: 8, rate: 0.1, range: 420 } }, o || {}), 'axgiant', cname, co);
const mSkyC = (name, cname) => mUnit('skycarrier', 'gunheli', 'Air', 'gunheli', { tier: 5, name, model: 'skycarrier', kindName: 'Flying carrier', big: 1, cost: 12000, aiCost: 9000, max: 1, hp: 6500, speed: 34, turn: 0.4, radius: 34, crew: 300, camDist: 150, camH: 42, centerY: 0, twin: 0,
  desc: 'An aircraft carrier that flies, held up by four enormous rotors. The biggest thing in the sky.', gunLabel: 'Heavy cannons', gun: { kind: 'shell', dmg: 90, splash: 12, rate: 0.5, range: 760, vel: 460 },
  alt: { kind: 'shell', dmg: 150, splash: 20, cd: 7, vel: 340, range: 900, salvo: 10, label: 'Missile storm' }, aa: { dmg: 11, rate: 0.07, range: 520 } }, 'axskycarrier', cname);
VEH_WW2.push(mMissT('Corporal Missile Truck', 'V-2 Launcher', 560), mLand('landship', 'T-1000 Landship', 'ratte', 'P.1000 Ratte'), mSuperShip('montana', 'USS Montana', 'h44', 'H-44 Battleship'), mSuperPlane('B-36 Peacemaker', 'Me 264 Amerika Bomber', null, { silver: 0 }));
VEH_MOD.push(mMissT('ATACMS Launcher', 'DF-15 Launcher', 680), mLand('landship', 'Colossus Landship', 'ratte', 'Great Wall Landship'), mSuperShip('montana', 'Super Arsenal Ship', 'h44', 'Type 100 Arsenal Ship', { modern: 1, turrets: [1, 1], vls: 9, desc: 'A giant ship packed with missile tubes from end to end.', alt: { kind: 'ggm', dmg: 620, splash: 30, cd: 7, vel: 320, range: 3000, turn: 2, label: 'Cruise missile' } }), mSkyC('Helicarrier', 'Sky Dragon Carrier'));
VEH_COLD.push(mMissT('Pershing II Launcher', 'Scud Launcher', 680), mLand('landship', 'Goliath Landship', 'ratte', 'Object 1000 Landship'), mSuperShip('montana', 'USS Montana (rebuilt)', 'h44', 'Sovetsky Soyuz', { modern: 1, turrets: [2, 1], vls: 6, alt: { kind: 'ggm', dmg: 560, splash: 28, cd: 8, vel: 320, range: 2800, turn: 2, label: 'Tomahawk missile' } }), mSkyC('Helicarrier', 'Red Star Sky Carrier'));
VEH_MED.push(mLand('landship', 'Walking Castle', 'ratte', 'French Walking Castle', { model: 'walkcastle', kindName: 'Siege monster', armor: 1, aa: undefined, crew: 60, desc: 'A whole castle on wheels, pulled along by an army. Giant cannon on the walls, archers in every tower.', gunLabel: 'Giant bombard', gun: Object.assign(GIANT_GUN(430, 4, 760), { vel: 260, look: 'stone' }), alt: { kind: 'shell', dmg: 60, splash: 9, cd: 8, vel: 205, range: 460, salvo: 16, label: 'Arrow storm', look: 'arrow' } }),
  mUnit('titandragon', 'elderdragon', 'Air', 'elderdragon', { tier: 5, name: 'Titan Dragon', big: 3.2, hide: 0x5a1f6a, cost: 9500, aiCost: 7000, max: 1, hp: 5200, speed: 72, turn: 0.6, radius: 28, camDist: 128, camH: 32, desc: 'The mother of all dragons. Her shadow covers a whole village.' }, 'frtitan', 'Ice Titan Dragon', { hide: 0x9fd4ea }));
VEH_SPACE.push(mUnit('worldship', 'spdread', 'Sea', 'spdread', { tier: 5, name: 'World Ship', cost: 12000, aiCost: 9500, max: 1, hp: 13000, speed: 14, turn: 0.18, len: 300, beam: 66, crew: 20000, radius: 34, camDist: 320, camH: 96, desc: 'A starship as big as a city. Nothing in the belt can match it.' }, 'zworld', 'Zorvan World Eater'));
VEH_ONLY.sea.push('montana'); VEH_ONLY.dday.push('mtruck', 'landship', 'montana', 'peacemaker');
VEH_PAC.axmtruck = { name: 'I-Go Missile Truck' }; VEH_PAC.ratte = { name: 'O-I Land Battleship' }; VEH_PAC.h44 = { name: 'Super Yamato' }; VEH_PAC.axgiant = { name: 'G10N Fugaku', silver: 0 };
