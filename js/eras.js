'use strict';
// ---------- more timelines and battles: the Cold War, medieval times, D-Day, an ocean with no land, and space ----------
// The two timelines are campaigns like the ones in theatres.js. The battles are single fights on a map of their own:
// they share Warlords' free web of points (war: { n: 2, skirmish }) with two sides, and end when a headquarters falls
// or the clock runs out. Fields only used here are read by defs.js (only, names ...) and sim.js (seaHome, structures ...).
const NONE = [];
// seasons for a battle that is fought in one kind of weather
const DAY = o => [Object.assign({}, EU_SEASONS[0], { name: 'Clear day', icon: '☀', desc: 'Good visibility', water: 0, wx: '', tk: 0.05 }, o || {})];

// ---------------------------------------------------------------- Cold War: NATO against the Warsaw Pact
const COLD_THEATRE = Object.assign({}, EU_THEATRE, {
  id: 'cold', era: 'mod', title: 'Cold War', place: 'Central Europe', blurb: '1983: NATO vs the Warsaw Pact, from the Rhine to Warsaw', game: 'Frontline: Cold War', chalk: null,
  box: { lon0: 4.5, lon1: 24, lat0: 49.6, lat1: 56.17 },
  base: [[6.9, 50.75], [22.3, 52.3]], airport: [[5.9, 50.3], [22.6, 51.5]],
  home: [
    { depot: [7.4, 51.5], airDepot: [5.6, 52.0], dockFrom: [9.4, 54.55], dockDir: [1, 0], dockYaw: Math.PI / 2, seaFar: [10.8, 55.35] },
    { depot: [22.4, 53.3], airDepot: [23.3, 50.6], dockFrom: [21.6, 55.85], dockDir: [-1, 0], dockYaw: -Math.PI / 2, seaFar: [19.4, 55.95] }
  ],
  land: [
    [[4.2, 42], [4.2, 52.1], [4.5, 52.4], [4.7, 52.95], [5.4, 53.25], [6.2, 53.45], [7.1, 53.55], [8, 53.6], [8.5, 53.55], [8.6, 53.9], [8.9, 54.3], [8.6, 55], [8.1, 55.6], [8.1, 57], [10.2, 57], [10.5, 56.3], [10.2, 55.8], [9.7, 55.2], [10, 54.7], [10.9, 54.35], [11.1, 54], [12.1, 54.15], [13, 54.45], [13.6, 54.5], [13.8, 54.1], [14.3, 53.9], [16, 54.25], [17.4, 54.75], [18.5, 54.78], [18.6, 54.35], [19.4, 54.3], [19.95, 54.6], [20.1, 54.95], [21.0, 55.25], [21.1, 56], [21.0, 57], [30, 57], [30, 42]],
    [[11, 55.7], [11.2, 55.25], [12.2, 55.15], [12.5, 55.6], [12.6, 56.1], [11.6, 55.95]],                 // Zealand
    [[12.8, 56.4], [12.9, 55.4], [14.2, 55.4], [14.4, 56], [15.9, 56.1], [16.4, 57], [12.8, 57]],          // southern Sweden
    islandBlob([15.0, 55.15], 0.33, 0.2, -0.3, 31), islandBlob([18.4, 57.0], 0.4, 0.3, 0.5, 33)            // Bornholm
  ],
  terrain: [
    ...stampLine('hill', [[8.9, 50.3], [9.8, 50.1], [10.4, 50.5]], 260, 3), ...stampLine('forest', [[8.6, 51.2], [9.3, 51.0]], 230, 3),
    ['mtn', 10.65, 51.78, 220], ...stampLine('forest', [[10.3, 51.8], [11.0, 51.7]], 230, 2),              // the Harz
    ...stampLine('hill', [[6.2, 50.3], [6.8, 50.1]], 240, 2), ...stampLine('forest', [[5.2, 50.1], [6.4, 50.2]], 240, 3),
    ...stampLine('forest', [[13.2, 53.0], [14.2, 52.9], [15.4, 53.1]], 260, 3), ...stampLine('forest', [[16.8, 53.4], [18.0, 53.6]], 260, 3),
    ...stampLine('mtn', [[13.0, 50.4], [14.6, 50.7], [16.0, 50.6]], 260, 3), ...stampLine('hill', [[16.5, 50.3], [18.4, 49.8]], 280, 3),
    ...stampLine('forest', [[19.8, 53.6], [21.8, 53.8]], 260, 3), ['water', 21.7, 53.95, 90], ['water', 21.4, 53.75, 70],   // the Masurian Lakes
    ...stampLine('forest', [[23.4, 52.9], [23.8, 52.6]], 260, 2), ['water', 12.7, 53.45, 90],
    ...stampLine('cliff', [[13.45, 54.5], [13.62, 54.42]], 130, 2), ['cliff', 14.85, 55.28, 150],          // the chalk cliffs of Rugen, Bornholm
    ...stampLine('beach', [[14.9, 54.02], [16.0, 54.25]], 170, 4)
  ],
  sectors: ['Hamburg', 'Lübeck', 'Rostock', 'Szczecin', 'Koszalin', 'Gdańsk', 'Kaliningrad'],
  pointNames: [['Fulda Gap', 'Hamburg', 'Kiel Bight'], ['Erfurt', 'Lübeck', 'Fehmarn Belt'], ['Leipzig', 'Rostock', 'Gedser Strait'], ['Berlin', 'Szczecin', 'Rügen Waters'],
    ['Poznań', 'Koszalin', 'Bornholm Waters'], ['Łódź', 'Gdańsk', 'Bay of Gdańsk'], ['Modlin', 'Kaliningrad', 'Baltiysk Roads']],
  lanes: [
    [[7.8, 50.6], [9.6, 50.7], [11.0, 51.0], [12.4, 51.35], [13.4, 52.5], [16.9, 52.4], [19.4, 51.8], [20.7, 52.4], [21.9, 52.2]],
    [[7.4, 51.5], [9.95, 53.5], [10.8, 53.8], [12.2, 53.85], [14.5, 53.4], [16.2, 53.95], [18.4, 54.15], [20.6, 54.55], [21.9, 52.9]],
    [[10.3, 55.0], [10.6, 54.75], [11.5, 54.6], [12.3, 54.75], [13.6, 54.95], [15.9, 55.0], [18.9, 54.95], [19.4, 55.3], [20.2, 55.8]]
  ],
  homeland: { name: 'West Germany', names: ['Cologne', 'Kassel', 'Hanover'], nodes: [[7.0, 51.1], [7.1, 51.2], [9.2, 51.6], [9.7, 52.4], [9.95, 53.5]] },
  invade: { col: 0, lane: 1, fromSea: false, byLand: true },
  seasons: EU_SEASONS, grid: [2, 1],
  sides: { adj: ['NATO', 'Pact'], pl: ['NATO allies', 'Warsaw Pact'] },
  labels: [['WEST GERMANY', 8.0, 52.4, 12], ['EAST GERMANY', 12.4, 52.0, 11], ['POLAND', 18.2, 53.0, 15], ['DENMARK', 9.2, 55.6, 10], ['CZECHOSLOVAKIA', 15.2, 49.9, 10], ['SWEDEN', 14.6, 55.95, 10],
    ['Baltic Sea', 17.2, 55.55, 13, 1], ['North Sea', 6.2, 54.6, 12, 1]],
  hqLabels: ['NATO HQ', 'Warsaw Pact HQ'],
  str: { goal: 'It is 1983 and the Cold War has turned hot: Warsaw Pact tanks have reached Hanover and only Hamburg, the Fulda Gap and Kiel still hold in the north. Push east along the Baltic, sector by sector, until the Pact headquarters outside Warsaw falls. (This war never happened. The real Cold War ended in 1989 to 1991 without the two sides fighting each other.) Click a sector on the map, then choose a vehicle.',
    advance: 'The front moves east', retreat: 'The Warsaw Pact pushes the front west' },
  help: '<b>The Cold War.</b> From 1947 to 1991 the United States and its NATO allies faced the Soviet Union and the Warsaw Pact across a divided Germany. Both sides built enormous armies and thousands of nuclear weapons, and both were careful never to fight each other directly. This campaign is a "what if": seven sectors run along the Baltic from Hamburg to Kaliningrad, with F-4 Phantoms and F-15s against MiGs. A headquarters can only be attacked once its side has lost every other point on the map.<br>',
  names: Object.assign({}, MOD_THEATRE.names, {
    c47: 'C-130 Hercules', spitfire: 'F-5 Tiger', mustang: 'F-4 Phantom II', avenger: 'P-3 Orion', r4: 'AH-1 Cobra', p38: 'F-15 Eagle', b25: 'A-10 Warthog', b17: 'FB-111 Aardvark', b24: 'B-1B Lancer', b52: 'B-52G Stratofortress', c54: 'C-5 Galaxy',
    truck: 'M35 Truck', troops: 'NATO Rifle Squad', jeep: 'M151 Jeep', halftrack: 'M163 Vulcan', sherman: 'M60 Patton', priest: 'M109 Howitzer', pershing: 'M1 Abrams', liberty: 'Container Ship', lst: 'Newport Landing Ship',
    ward: 'Spruance Destroyer', pt: 'Pegasus Hydrofoil', gato: 'Los Angeles-class Sub', atlanta: 'Ticonderoga Cruiser', essex: 'USS Nimitz', iowa: 'USS New Jersey', arizona: 'Arsenal Ship',
    bf109: 'MiG-21 Fishbed', fw190: 'MiG-23 Flogger', bf110: 'MiG-29 Fulcrum', fi167: 'Il-38 May', fa223: 'Mi-24 Hind', ju88: 'Su-25 Frogfoot', he111: 'Tu-22M Backfire', me264: 'Tu-95 Bear', ju52: 'An-12 Cub', me323: 'An-124 Ruslan',
    grenadier: 'Motor Rifle Squad', kubel: 'UAZ-469', flakwagen: 'ZSU-23 Shilka', panzer4: 'T-62 Tank', wespe: '2S3 Akatsiya', tiger: 'T-80 Tank', opel: 'Ural-375 Truck',
    z23: 'Sovremenny Destroyer', sboot: 'Osa Missile Boat', uboat: 'Victor-class Sub', hipper: 'Slava Cruiser', bismarck: 'Kirov Battlecruiser', zeppelin: 'Kiev Carrier', tirpitz: 'Pyotr Velikiy', freighter: 'Soviet Freighter', mfp: 'Ropucha Landing Ship',
    corsair: 'AV-8A Harrier', ta152: 'Yak-38 Forger', p47: 'F-111 Aardvark', me262: 'Su-24 Fencer', catalina: 'S-3 Viking', bv138: 'Be-12 Chaika', kami: 'Firebee Drone', kamiax: 'La-17 Drone', h5: 'OH-6 Cayuse', fl282: 'Mi-2 Hoplite', gunheli: 'UH-60 Black Hawk', fa284: 'Mi-8 Hip',
    stuart: 'M551 Sheridan', panzer2: 'BMP-1', hellcat: 'Leopard 2', stug: 'T-72 Tank', calliope: 'M270 MLRS', panzerwerfer: 'BM-21 Grad', prisonvan: 'MP Truck', gefvan: 'Militsiya Truck', pbr: 'PBR River Boat', rboot: 'Shershen Boat',
    fletcher: 'Oliver Hazard Perry Frigate', narvik: 'Krivak Frigate', casablanca: 'USS Tarawa', aquila: 'Moskva Helicopter Carrier', baltimore: 'USS Long Beach', prinz: 'Kara Cruiser', balao: 'Sturgeon-class Sub', typexxi: 'Alfa-class Sub',
    enterprise: 'USS Enterprise CVN-65', shokaku: 'Ulyanovsk Carrier' }),
  looks: Object.assign({}, MOD_THEATRE.looks, {
    p38: { model: 'jet', twinTail: 1, big: 1.15, speed: 172, alt: AAM(140) }, bf110: { model: 'jet', twinTail: 1, big: 1.1, speed: 172, alt: AAM(140) },
    bf109: { model: 'jet', speed: 145, alt: AAM(85) }, b24: { model: 'jetbomber', engines: 4, big: 1.1, speed: 145 }, me264: { model: 'b52', speed: 140 },
    ju88: { model: 'a10', big: 0.95, speed: 115 }, fi167: { model: 'jetliner', engines: 4, big: 0.75, speed: 120 },
    troops: { uni: 0x56603c, helm: 0x47502f, legs: 0x4a5234 }, grenadier: { uni: 0x6d6a45, helm: 0x3f4a2c, legs: 0x5d5a3c },
    jeep: {}, kubel: {}, iowa: {}, bismarck: { modern: 1, turrets: [1, 1], vls: 5 }
  }),
  alts: { troops: 'TOW missile', b24: 'Nuclear bomb', b25: 'Bombs' },
  descs: Object.assign({}, MOD_THEATRE.descs, { pershing: 'Main battle tank. 105mm cannon.', p38: 'Air-superiority fighter. Hard-hitting cannon, deadliest missiles.', b17: 'Swing-wing bomber with a full rack of bombs.', b24: 'Supersonic bomber carrying a nuclear bomb. One drop obliterates everything beneath it.', iowa: 'Battleship brought back from the 1940s. 16-inch guns.' }),
  tweaks: MOD_THEATRE.tweaks,
  extras: [
    MOD_THEATRE.extras.find(x => x.id === 'f14') && { id: 'f14', base: 'mustang', shop: 'Air', after: 'mustang', o: MOD_THEATRE.extras.find(x => x.id === 'f14').o, cn: { id: 'mig31', name: 'MiG-31 Foxhound', o: { model: 'jet', twinTail: 1 } } },
    { id: 'f15c', base: 'mustang', shop: 'Air', after: 'p38', o: { tier: 4, name: 'F-16 Falcon', model: 'jet', twinTail: 0, big: 1.05, cost: 1500, aiCost: 820, hp: 300, speed: 176, turn: 1.8, radius: 8, desc: 'Brand new in the 1980s: small, quick and very hard to out-turn.',
      gun: { kind: 'bullet', dmg: 13, rate: 0.065, range: 620, vel: 760, spread: 0.008 }, alt: Object.assign(AAM(125), { cd: 3.8 }) }, cn: { id: 'su27', name: 'Su-27 Flanker', o: { twinTail: 1, big: 1.2 } } },
    { id: 'hawk', base: 'halftrack', shop: 'Land', after: 'halftrack', o: { tier: 4, name: 'Hawk SAM Battery', model: 'launcher', kind: 'patriot', cost: 1300, aiCost: 760, hp: 340, speed: 18, turn: 1.0, crew: 4, desc: 'Surface-to-air missiles that reach far across the sky.',
      alt: { kind: 'aam', dmg: 180, splash: 18, cd: 6.5, vel: 290, range: 1900, turn: 2.0, label: 'Hawk Missiles' } }, cn: { id: 'sa6', name: 'SA-6 Gainful' } }
  ]
});

// ---------------------------------------------------------------- Medieval: the Hundred Years' War
// Everything is new here: no engines, no gunpowder until the bombard, and the "aircraft" are griffins and dragons.
const M_ARROW = (dmg, rate, range) => ({ kind: 'bullet', dmg, rate, range, vel: 210, spread: 0.022, look: 'arrow' });
const M_BOLT = (dmg, rate, range) => ({ kind: 'bullet', dmg, rate, range, vel: 260, spread: 0.01, ap: 1, look: 'bolt' });
const M_STONE = (dmg, splash, rate, range, vel) => ({ kind: 'shell', dmg, splash, rate, range, vel, look: 'stone' });
const M_MELEE = (dmg, rate, range) => ({ kind: 'bullet', dmg, rate, range, vel: 200, spread: 0.02, ap: 1, look: 'none' });
const mUnit = (id, base, shop, after, o, cid, cname, co) => ({ id, base, shop, after, o, cn: { id: cid, name: cname, o: co } });
const MED_THEATRE = Object.assign({}, EU_THEATRE, {
  id: 'med', medieval: true, title: 'Medieval', place: 'France', blurb: "The Hundred Years' War, with dragons: England vs France", game: 'Frontline: Medieval', kinds: { air: 'Flying beast', land: 'Men at arms', sea: 'Sailing ship' }, chalk: [-1e5, 1e5, -900],
  box: { lon0: -6, lon1: 7.35, lat0: 46.9, lat1: 51.4 },
  base: [[-2.7, 50.95], [3.0, 48.75]], airport: [[-3.7, 50.85], [4.1, 48.55]],
  home: [
    { depot: [-1.9, 51.05], airDepot: [-4.6, 51.1], dockFrom: [-2.7, 50.95], dockDir: [0, 1], dockYaw: 0, seaFar: [-5.0, 49.6] },
    { depot: [3.6, 49.3], airDepot: [5.6, 48.0], dockFrom: [2.9, 50.9], dockDir: [0, -1], dockYaw: Math.PI, seaFar: [3.3, 51.36] }
  ],
  terrain: [
    ...stampLine('cliff', [[1.17, 51.19], [0.92, 51.03]], 260, 3), ...stampLine('cliff', [[0.45, 50.83], [0.0, 50.75]], 240, 3), ...stampLine('cliff', [[0.12, 49.52], [0.62, 49.82]], 260, 3),
    ...stampLine('cliff', [[-5.6, 50.1], [-4.7, 50.24]], 240, 3), ...stampLine('cliff', [[-4.3, 48.64], [-3.4, 48.72]], 240, 3),
    ...stampLine('beach', [[-1.05, 49.34], [-0.4, 49.3]], 230, 4), ['beach', -2.3, 48.6, 220],
    ...stampLine('hill', [[-3.9, 48.35], [-3.3, 48.3]], 240, 2), ...stampLine('forest', [[-2.5, 48.05], [-1.9, 47.95]], 330, 2),
    ...stampLine('hill', [[-0.9, 48.75], [-0.1, 48.6]], 300, 2), ...stampLine('forest', [[-0.9, 48.75], [-0.1, 48.6]], 280, 3),
    ...stampLine('forest', [[1.9, 47.95], [2.7, 48.35]], 320, 3), ...stampLine('hill', [[3.8, 47.4], [4.2, 46.95]], 380, 2), ...stampLine('forest', [[3.9, 49.8], [5.4, 49.9], [6.4, 50.3]], 420, 3),
    ...stampLine('hill', [[4.6, 49.85], [6.4, 50.35]], 420, 3), ...stampLine('mtn', [[6.95, 47.85], [7.2, 48.85]], 380, 3), ...stampLine('forest', [[1.2, 49.85], [1.5, 49.7]], 220, 2), ...stampLine('forest', [[-0.6, 51.0], [0.2, 51.05]], 230, 2)
  ],
  sectors: ['Brest', 'Saint-Malo', 'Cherbourg', 'Caen', 'Harfleur', 'Crécy', 'Calais'],
  pointNames: [['Quimper', 'Brest', 'Ushant Waters'], ['Rennes', 'Saint-Malo', 'Channel Islands'], ['Mont Saint-Michel', 'Cherbourg', 'Cherbourg Roads'], ['Alençon', 'Caen', 'Bay of the Seine'],
    ['Chartres', 'Harfleur', 'Harfleur Roads'], ['Beauvais', 'Crécy', 'Bay of the Somme'], ['Agincourt', 'Calais', 'Sluys']],
  lanes: [
    [[-4.1, 48.2], [-3.9, 47.95 + 0.2], [-1.7, 48.1], [-1.35, 48.6], [0.1, 48.4], [1.5, 48.45], [2.1, 49.4], [2.35, 50.3], [2.9, 49.2]],
    [[-4.45, 48.4], [-4.1, 48.45], [-2.3, 48.45], [-1.5, 49.35], [-0.37, 49.1], [0.75, 49.55], [1.8, 50.2], [2.1, 50.75], [2.8, 49.3]],
    [[-4.4, 49.9], [-5.3, 48.75], [-2.9, 49.2], [-1.6, 50.1], [-0.4, 49.75], [0.2, 50.15], [1.0, 50.35], [2.1, 51.25], [2.8, 51.32]]
  ],
  homeland: { name: 'England', names: ['Winchester', 'Guildford', 'Dover'], nodes: [[-2.3, 50.95], [-1.4, 51.05], [-0.4, 51.12], [0.75, 51.1], [2.1, 50.75]] },
  invade: { col: 6, lane: 1, fromSea: false },
  grid: [1, 1], sides: { adj: ['English', 'French'], pl: ['English', 'French'] },
  labels: [['ENGLAND', -1.6, 51.28, 13], ['FRANCE', 1.6, 47.6, 17], ['BRITTANY', -3.1, 47.95, 11], ['NORMANDY', -0.3, 48.85, 11], ['FLANDERS', 3.7, 50.85, 11], ['English Channel', -2.3, 50.15, 13, 1]],
  hqLabels: ['English Castle', 'French Castle'],
  str: { goal: "It is 1415. King Henry V of England claims the throne of France, but only Brittany is left in English hands and the French have landed at Dover. March along the coast, castle by castle, until the French king's castle near Paris falls. Click a sector on the map, then choose who to lead.",
    advance: 'The banners move forward', retreat: 'The French push us back' },
  help: "<b>The Hundred Years' War.</b> England and France fought over who should be king of France from 1337 to 1453. English longbowmen won famous battles at Crécy (1346) and Agincourt (1415), Joan of Arc turned the war around in 1429, and by the end only Calais was still English. The dragons and griffins are made up. Destroy a point's watchtower, then hold the ground with your army (or the water with your ships) to take it. A castle can only be attacked once its side has lost every other point on the map.<br>",
  names: { c47: 'Pack Griffin', truck: 'Supply Wagon', ju52: 'Pack Griffin', opel: 'Supply Wagon', liberty: 'Trading Cog', freighter: 'Trading Cog', lst: 'Landing Cog', mfp: 'Landing Cog', house: 'Cottage', factory: 'Blacksmith', aagun: 'Ballista Tower' },
  alts: {}, descs: { truck: 'Horse-drawn wagon. Hauls supplies by road and pays on every delivery.', liberty: 'Merchant ship. Pays for every delivery of wool and wine.', lst: 'Carries knights and foot soldiers to an enemy beach.', c47: 'A griffin loaded with supplies. Pays on every return.' },
  tweaks: { c47: { model: 'griffin', big: 1.1, cargoLook: 1, speed: 70, crew: 1 }, ju52: { model: 'griffin', big: 1.1, cargoLook: 1, speed: 70, crew: 1 }, truck: { model: 'wagon', speed: 20 }, opel: { model: 'wagon', speed: 20 },
    liberty: { model: 'medship', mast: 1, len: 34, beam: 9, crew: 20 }, freighter: { model: 'medship', mast: 1, len: 34, beam: 9, crew: 20 }, lst: { model: 'medship', mast: 1, len: 38, beam: 10, crew: 30, cargo: ['menatarms', 'longbow', 'knights'] }, mfp: { model: 'medship', mast: 1, len: 38, beam: 10, crew: 30, cargo: ['sergeants', 'crossbow', 'chevaliers'] } },
  bldNames: { hq: 'Castle', house: 'Cottage', factory: 'Blacksmith', aagun: 'Ballista Tower', outpost: 'Watchtower', seafort: 'Sea Tower', dock: 'Harbour', airport: 'Dragon Roost' },
  only: { Air: ['c47', 'griffin', 'wyvern', 'dragon', 'elderdragon'], Land: ['truck', 'menatarms', 'longbow', 'scouts', 'knights', 'ballista', 'catapult', 'trebuchet', 'bombard'], Sea: ['liberty', 'lst', 'longship', 'cog', 'galley', 'carrack', 'greatship'] },
  basic: { air: 'griffin', land: 'menatarms', sea: 'longship' }, wing: ['griffin'],
  force: ['griffin', 'griffin', 'wyvern', 'c47', 'menatarms', 'menatarms', 'longbow', 'longbow', 'knights', 'scouts', 'catapult', 'ballista', 'truck', 'truck', 'longship', 'longship', 'cog', 'galley', 'liberty', 'liberty'],
  noChutes: true, noBlast: true, noPrison: true, noRunway: true,
  extras: [
    mUnit('griffin', 'spitfire', 'Air', 'c47', { tier: 1, name: 'Griffin Rider', model: 'griffin', big: 1, hp: 130, speed: 80, turn: 1.9, crew: 1, desc: 'An archer on a griffin. Quick and nimble, and drops a boulder.', gunLabel: 'Bow', gun: M_ARROW(12, 0.35, 330),
      alt: { kind: 'bomb', dmg: 130, splash: 16, count: 1, cd: 6, label: 'Boulder', look: 'stone' } }, 'hippogriff', 'Hippogriff Rider'),
    mUnit('wyvern', 'mustang', 'Air', 'griffin', { tier: 2, name: 'Wyvern', model: 'dragon', big: 0.72, hide: 0x3f7d3a, hp: 230, speed: 95, turn: 1.6, crew: 1, desc: 'A small, fast dragon that spits fire.', gunLabel: 'Fire breath', gun: { kind: 'bullet', dmg: 9, rate: 0.07, range: 210, vel: 190, spread: 0.05, look: 'flame', ap: 1 },
      alt: { kind: 'shell', dmg: 110, splash: 16, cd: 4, vel: 200, range: 420, label: 'Fireball', look: 'fireball' } }, 'frwyvern', 'Azure Wyvern', { hide: 0x3a5a9a }),
    mUnit('dragon', 'p47', 'Air', 'wyvern', { tier: 3, name: 'Red Dragon', model: 'dragon', big: 1.15, cost: 1400, aiCost: 800, hp: 620, speed: 88, turn: 1.15, radius: 11, crew: 1, camDist: 48, camH: 12, desc: 'Breathes a long stream of fire that burns ships, siege engines and soldiers alike.', gunLabel: 'Fire breath',
      gun: { kind: 'bullet', dmg: 16, rate: 0.06, range: 260, vel: 200, spread: 0.06, look: 'flame', ap: 1 }, alt: { kind: 'shell', dmg: 220, splash: 24, cd: 5, vel: 210, range: 520, label: 'Fireball', look: 'fireball' } }, 'bluedragon', 'Blue Dragon', { hide: 0x2c4f9e }),
    mUnit('elderdragon', 'p47', 'Air', 'dragon', { tier: 5, name: 'Elder Dragon', model: 'dragon', big: 2, hide: 0x3a3a3a, cost: 5000, aiCost: 3000, max: 1, hp: 2200, speed: 82, turn: 0.8, radius: 18, crew: 1, camDist: 84, camH: 20, desc: 'As old as the hills and as big as a ship. Three fireballs at once.', gunLabel: 'Fire breath',
      gun: { kind: 'bullet', dmg: 28, rate: 0.05, range: 320, vel: 220, spread: 0.07, look: 'flame', ap: 1 }, alt: { kind: 'shell', dmg: 260, splash: 30, cd: 5, vel: 220, range: 640, salvo: 3, label: 'Fireballs', look: 'fireball' } }, 'whitedragon', 'White Dragon', { hide: 0xd8dce4 }),
    mUnit('menatarms', 'troops', 'Land', 'truck', { tier: 1, name: 'Men-at-Arms', arms: 'sword', hp: 260, speed: 14, crew: 8, desc: 'Eight armoured soldiers with swords and shields. Tough, but they have to get close. They throw axes too.', gunLabel: 'Swords', gun: M_MELEE(16, 0.28, 60),
      alt: { kind: 'shell', dmg: 70, splash: 6, cd: 5, vel: 120, range: 150, label: 'Throwing axes', look: 'bolt' } }, 'sergeants', 'French Sergeants'),
    mUnit('longbow', 'troops', 'Land', 'menatarms', { tier: 1, name: 'Longbowmen', arms: 'bow', hp: 140, speed: 15, crew: 8, desc: 'Eight archers with longbows as tall as they are. Space looses a whole volley.', gunLabel: 'Longbows', gun: M_ARROW(8, 0.16, 360),
      alt: { kind: 'shell', dmg: 26, splash: 5, cd: 6, vel: 200, range: 420, salvo: 10, label: 'Arrow volley', look: 'arrow' } }, 'crossbow', 'Crossbowmen', { gunLabel: 'Crossbows' }),
    mUnit('scouts', 'jeep', 'Land', 'longbow', { tier: 2, name: 'Mounted Archers', model: 'horse', arms: 'bow', hp: 170, speed: 34, turn: 2.2, crew: 3, armor: 0, desc: 'Fast riders who shoot from the saddle.', gunLabel: 'Bows', gun: M_ARROW(10, 0.22, 300) }, 'coureurs', 'Coureurs'),
    mUnit('knights', 'jeep', 'Land', 'scouts', { tier: 2, name: 'Knights', model: 'horse', arms: 'lance', cost: 600, aiCost: 360, hp: 380, speed: 30, turn: 1.9, crew: 4, armor: 0, desc: 'Armoured knights on warhorses. Ride them right into the enemy. Space: charge!', gunLabel: 'Lances', gun: M_MELEE(34, 0.4, 62),
      alt: { kind: 'boost', cd: 9, label: 'Charge!' } }, 'chevaliers', 'French Chevaliers'),
    mUnit('ballista', 'halftrack', 'Land', 'knights', { tier: 3, name: 'Ballista', model: 'siege', kind: 'ballista', armor: 0, hp: 230, speed: 16, crew: 4, desc: 'A giant crossbow on wheels. Its bolts can bring down a dragon.', gunLabel: 'Bolts', gun: M_BOLT(70, 1.5, 480) }, 'frballista', 'Espringal'),
    mUnit('catapult', 'sherman', 'Land', 'ballista', { tier: 3, name: 'Catapult', model: 'siege', kind: 'catapult', armor: 0, hp: 300, speed: 14, crew: 6, desc: 'Hurls rocks at castles, towers and anything else in the way.', gunLabel: 'Rocks', gun: M_STONE(110, 15, 2.8, 430, 170) }, 'mangonel', 'Mangonel'),
    mUnit('trebuchet', 'priest', 'Land', 'catapult', { tier: 4, name: 'Trebuchet', model: 'siege', kind: 'trebuchet', big: 1, armor: 0, hp: 420, speed: 9, crew: 12, desc: 'The biggest siege engine of the Middle Ages. Very long range, very slow to load.', gunLabel: 'Boulders', gun: M_STONE(280, 24, 5.5, 820, 190) }, 'warwolf', 'Grand Trébuchet'),
    mUnit('bombard', 'pershing', 'Land', 'trebuchet', { tier: 5, name: 'Bombard Cannon', model: 'siege', kind: 'bombard', big: 1, armor: 0, hp: 480, speed: 10, crew: 8, desc: 'One of the first cannons, new in the 1400s. Knocks castle walls flat.', gunLabel: 'Cannon', gun: { kind: 'shell', dmg: 330, splash: 22, rate: 5, range: 620, vel: 280, look: 'stone' } }, 'frbombard', 'Bombarde'),
    mUnit('longship', 'pt', 'Sea', 'liberty', { tier: 1, name: 'Longship', model: 'medship', mast: 1, oars: 1, low: 1, asw: 0, armor: 0, hp: 300, speed: 30, turn: 1.0, len: 30, beam: 6, crew: 40, desc: 'Fast, low and full of archers, with oars and a sail.', gunLabel: 'Archers', gun: M_ARROW(9, 0.14, 330),
      alt: { kind: 'shell', dmg: 60, splash: 10, cd: 5, vel: 180, range: 320, label: 'Fire arrows', look: 'fireball' } }, 'frlongship', 'Barge'),
    mUnit('cog', 'ward', 'Sea', 'longship', { tier: 2, name: 'War Cog', model: 'medship', mast: 1, castle: 1, asw: 0, armor: 0, hp: 620, speed: 20, turn: 0.6, len: 36, beam: 11, crew: 60, aa: null, desc: 'A tall, tough ship with wooden castles for archers and a catapult on deck.', gunLabel: 'Catapult', gun: M_STONE(75, 13, 1.8, 420, 180),
      alt: { kind: 'shell', dmg: 24, splash: 5, cd: 6, vel: 200, range: 380, salvo: 12, label: 'Arrow volley', look: 'arrow' } }, 'frcog', 'Nef'),
    mUnit('galley', 'atlanta', 'Sea', 'cog', { tier: 3, name: 'War Galley', model: 'medship', mast: 2, oars: 1, low: 1, asw: 0, armor: 0, cost: 1500, aiCost: 900, hp: 1100, speed: 27, turn: 0.6, len: 56, beam: 9, crew: 180, aa: null, desc: 'Rowed by a hundred oarsmen. Bolt throwers in the bow and Greek fire for close work.', gunLabel: 'Bolt throwers', gun: M_BOLT(75, 0.9, 480),
      alt: { kind: 'shell', dmg: 220, splash: 18, cd: 7, vel: 130, range: 200, label: 'Greek fire', look: 'fireball' } }, 'frgalley', 'Genoese Galley'),
    mUnit('carrack', 'baltimore', 'Sea', 'galley', { tier: 4, name: 'Carrack', model: 'medship', mast: 3, castle: 1, armor: 0, cost: 2600, aiCost: 1600, hp: 2000, speed: 20, turn: 0.42, len: 62, beam: 15, crew: 260, aa: M_BOLT(16, 0.5, 340), desc: 'Three masts, high castles and small cannons along her sides.', gunLabel: 'Cannons', gun: { kind: 'shell', dmg: 120, splash: 13, rate: 1.1, range: 600, vel: 300, look: 'stone' } }, 'frcarrack', 'Caraque'),
    mUnit('greatship', 'iowa', 'Sea', 'carrack', { tier: 5, name: 'Grace Dieu', model: 'medship', mast: 3, castle: 2, armor: 0, cost: 5000, aiCost: 3400, hp: 3800, speed: 17, turn: 0.32, len: 84, beam: 19, crew: 500, aa: M_BOLT(20, 0.35, 380), desc: "King Henry V's giant flagship of 1418, one of the biggest wooden ships ever built.", gunLabel: 'Cannons', gun: { kind: 'shell', dmg: 200, splash: 18, rate: 1.4, range: 740, vel: 320, look: 'stone' } }, 'frgreatship', 'Grande Nef')
  ]
});

// ---------------------------------------------------------------- single battles
// Laid out in battlefield units (x -7000..7000 west to east, z -3750..3750 north to south) and stored as lon / lat like
// everything else: xzLL turns one into the other for the box XZ_BOX.
const XZ_LAT = 20 * 3750 / 7000, XZ_BOX = { lon0: 0, lon1: 20, lat0: 0, lat1: XZ_LAT };
const xzLL = (x, z) => [+((x / 7000 + 1) * 10).toFixed(4), +(XZ_LAT * (0.5 - z / 7500)).toFixed(4)];
const xzLine = pts => pts.map(p => xzLL(p[0], p[1]));
// fill in what every battle needs. o.at = LL maker for its box (xzLL unless given)
function battleTheatre(o) {
  const at = o.at || xzLL, b = o.base, sg = b[1][0] >= b[0][0] ? 1 : -1;
  return Object.assign({
    place: 'Battles', war: { n: 2, skirmish: true, len: 600 }, box: XZ_BOX, face: [sg, -sg], land: NONE, terrain: NONE, sectors: NONE, laneTags: ['', '', ''], lanes: [[], [], []],
    homeland: { name: 'Home', names: [], nodes: [] }, invade: { col: 0, lane: 1, fromSea: false }, islands: false, start: () => -1, homeStart: [], seasons: DAY(), grid: [2, 2], labels: [],
    airport: b, home: b.map(q => ({ depot: q, airDepot: q, dockFrom: q, dockDir: [0, 1], dockYaw: 0, seaFar: q })), names: {}, hqLabels: ['Allied HQ', 'Axis HQ'], help: ''
  }, o);
}
// ---- the Open Ocean: fleets only, not one island on the map
const SEA_THEATRE = battleTheatre({
  id: 'sea', title: 'Open Ocean', blurb: 'No land at all: a battle between fleets', game: 'Open Ocean',
  base: [xzLL(-3840, 200), xzLL(3840, -200)], seaHome: [1, 1], income: 90,
  home: [0, 1].map(t => { const s = t ? 1 : -1; return { depot: xzLL(s * 3840, 0), airDepot: xzLL(s * 4420, 980), dockFrom: xzLL(s * 3700, 0), dockDir: [-s, 0], dockYaw: -s * Math.PI / 2, seaFar: xzLL(s * 4220, t ? -2900 : 1880) }; }),
  points: [
    { name: 'West Station', p: xzLL(-2730, 100), sea: true, home: 0, from: [2, 3] }, { name: 'East Station', p: xzLL(2730, -100), sea: true, home: 1, from: [5, 6] },
    { name: 'Northwest Shoal', p: xzLL(-1500, -1500), sea: true, from: [0, 4] }, { name: 'Southwest Shoal', p: xzLL(-1500, 1500), sea: true, from: [0, 4] },
    { name: 'Midocean Rig', p: xzLL(0, 0), sea: true, cit: true, from: [2, 3, 5, 6] },
    { name: 'Northeast Shoal', p: xzLL(1500, -1500), sea: true, from: [1, 4] }, { name: 'Southeast Shoal', p: xzLL(1500, 1500), sea: true, from: [1, 4] }
  ],
  seasons: [Object.assign({}, EU_SEASONS[0], { name: 'Fair winds', icon: '⛵', desc: 'A steady swell and a clear horizon', water: 0, tk: 0, wave: 1.0, wx: '' }),
    Object.assign({}, EU_SEASONS[1], { name: 'Sea fog', icon: '🌫', desc: 'Fog on the water: hard to see anything', tk: 0 }),
    Object.assign({}, EU_SEASONS[3], { name: 'Storm', icon: '🌊', desc: 'Huge waves and driving rain', water: 0, wave: 2.7, fog: 0.0012 }),
    Object.assign({}, EU_SEASONS[2], { name: 'Ice', icon: '❄', desc: 'Icebergs drift across the battle' })],
  only: { Air: ['spitfire', 'mustang', 'corsair', 'avenger', 'catalina', 'kami', 'h5'], Land: [], Sea: ['liberty', 'ward', 'fletcher', 'pt', 'pbr', 'gato', 'balao', 'atlanta', 'baltimore', 'casablanca', 'essex', 'enterprise', 'iowa', 'arizona'], Buildings: [] },
  basic: { air: 'spitfire', land: 'ward', sea: 'ward' },
  force: ['ward', 'ward', 'pt', 'fletcher', 'atlanta', 'gato', 'casablanca', 'liberty', 'ward', 'baltimore', 'pbr', 'essex', 'liberty', 'spitfire', 'avenger', 'iowa', 'fletcher', 'balao', 'liberty'],
  labels: [['Open Ocean', 10, 9.6, 26, 1]], hqLabels: ['Allied Fleet Base', 'Axis Fleet Base'],
  str: { goal: 'Nothing but water in every direction. Two fleets fight for seven stations at sea: destroy a station, then keep a warship beside it to raise your flag. Every station you hold scores, and the Midocean Rig scores five times as fast. Sink the enemy\'s floating base (once they hold no stations) to win outright, or have the higher score when the clock runs out. Pick a ship.',
    advance: 'Another station is ours', retreat: 'The enemy has taken a station' },
  help: '<b>Open Ocean.</b> There is no land on this map: only warships, submarines and the planes that fly from carriers. The waves get much bigger when a storm blows in.<br>'
});
// ---- Space: capital ships and star fighters among the asteroids
const LASER = (dmg, rate, range, spread) => ({ kind: 'bullet', dmg, rate, range, vel: 760, spread: spread || 0.008, look: 'laser' });
const PLASMA = (dmg, splash, rate, range) => ({ kind: 'shell', dmg, splash, rate, range, vel: 420, look: 'plasma' });
const SPM = (dmg, cd, range) => ({ kind: 'aam', dmg, splash: 14, cd, vel: 300, range: range || 1500, turn: 2.6, label: 'Homing missiles' });
const SPACE_SKY = { water: -250, sky: 0x03040c, fog: 0.00001, tint: [0, 0, 0], tk: 0, light: 1.05, tree: 0, vis: 1, reload: 1, wx: '' };
const SPACE_THEATRE = battleTheatre({
  id: 'space', space: true, title: 'Space Battle', blurb: 'Starships and star fighters among the asteroids', game: 'Frontline: Space', kinds: { air: 'Star fighter', sea: 'Starship', bld: 'Station' },
  base: [xzLL(-5900, 400), xzLL(5900, -400)], seaHome: [1, 1], income: 90, noChutes: true, noBlast: true, noRafts: true,
  home: [0, 1].map(t => { const s = t ? 1 : -1; return { depot: xzLL(s * 5900, 0), airDepot: xzLL(s * 6800, 1500), dockFrom: xzLL(s * 5700, 0), dockDir: [-s, 0], dockYaw: -s * Math.PI / 2, seaFar: xzLL(s * 6400, t ? -2700 : 2700) }; }),
  points: [
    { name: 'Dawn Station', p: xzLL(-4100, 200), sea: true, home: 0, from: [2, 3] }, { name: 'Dusk Station', p: xzLL(4100, -200), sea: true, home: 1, from: [5, 6] },
    { name: 'Ice Mine', p: xzLL(-2100, -2300), sea: true, from: [0, 4] }, { name: 'Red Relay', p: xzLL(-2100, 2300), sea: true, from: [0, 4] },
    { name: 'The Gate', p: xzLL(0, 0), sea: true, cit: true, from: [2, 3, 5, 6] },
    { name: 'Comet Yard', p: xzLL(2100, -2300), sea: true, from: [1, 4] }, { name: 'Iron Reef', p: xzLL(2100, 2300), sea: true, from: [1, 4] }
  ],
  seasons: [Object.assign({ name: 'Deep space', icon: '✦', desc: 'Clear view of the stars' }, SPACE_SKY), Object.assign({ name: 'Solar storm', icon: '☄', desc: 'The sun flares: sensors are weaker and guns reload slower' }, SPACE_SKY, { sky: 0x1a0a06, vis: 0.7, reload: 1.2 }),
    Object.assign({ name: 'Nebula drift', icon: '🌌', desc: 'Glowing gas drifts across the battle' }, SPACE_SKY, { sky: 0x0d0620, vis: 0.85 })],
  sides: { adj: ['Terran', 'Zorvan'], pl: ['Terrans', 'Zorvans'] }, hqLabels: ['Terran Starbase', 'Zorvan Starbase'], labels: [['The Asteroid Sea', 10, 9.6, 24, 1]],
  only: { Air: ['starhawk', 'comet', 'nova', 'hammer'], Land: [], Sea: ['orehauler', 'spcorvette', 'spfrigate', 'spcruiser', 'spcarrier', 'spdread'], Buildings: [] },
  basic: { air: 'starhawk', land: 'spcorvette', sea: 'spcorvette' }, wing: ['nova', 'comet', 'starhawk'],
  force: ['spcorvette', 'starhawk', 'starhawk', 'spcorvette', 'spfrigate', 'comet', 'orehauler', 'spcruiser', 'nova', 'spfrigate', 'hammer', 'orehauler', 'spcarrier', 'spcorvette', 'starhawk', 'comet', 'spdread', 'spcruiser', 'orehauler'],
  bldNames: { hq: 'Starbase', seafort: 'Space Station' },
  extras: [
    mUnit('starhawk', 'spitfire', 'Air', 'x', { tier: 1, name: 'Starhawk', model: 'starfighter', wings: 2, hp: 130, speed: 150, turn: 1.9, desc: 'Quick little fighter with twin lasers and homing missiles.', gunLabel: 'Lasers', gun: LASER(9, 0.11, 620), alt: SPM(80, 6) }, 'zdart', 'Zorvan Dart'),
    mUnit('comet', 'mustang', 'Air', 'starhawk', { tier: 2, name: 'Comet Interceptor', model: 'starfighter', wings: 4, big: 1.1, hp: 190, speed: 185, turn: 1.9, desc: 'Four lasers on spread wings. The fastest thing out here.', gunLabel: 'Quad lasers', gun: LASER(8, 0.07, 640), alt: SPM(95, 5) }, 'zfang', 'Zorvan Fang'),
    mUnit('nova', 'p38', 'Air', 'comet', { tier: 3, name: 'Nova Heavy Fighter', model: 'starfighter', wings: 3, big: 1.35, hp: 340, speed: 160, turn: 1.45, desc: 'Armoured fighter with heavy lasers and strong missiles.', gunLabel: 'Heavy lasers', gun: LASER(17, 0.09, 700), alt: SPM(150, 5.5, 1800) }, 'ztalon', 'Zorvan Talon'),
    mUnit('hammer', 'p47', 'Air', 'nova', { tier: 4, name: 'Hammer Gunboat', model: 'starfighter', wings: 5, big: 1.9, hp: 700, speed: 120, turn: 1.0, radius: 12, crew: 4, camDist: 54, camH: 13, desc: 'Slow and heavy. Fires a fan of plasma that cracks warships open.', gunLabel: 'Lasers', gun: LASER(15, 0.08, 620), alt: { kind: 'shell', dmg: 190, splash: 24, cd: 5, vel: 380, range: 900, salvo: 4, label: 'Plasma salvo', look: 'plasma' }, aa: { dmg: 5, rate: 0.2, range: 340 } }, 'zmaul', 'Zorvan Maul'),
    mUnit('orehauler', 'liberty', 'Sea', 'x', { tier: 1, name: 'Ore Hauler', model: 'starship', cls: 'hauler', len: 60, beam: 14, crew: 12, speed: 20, desc: 'Carries ore from the asteroids and pays on every delivery.' }, 'zhauler', 'Zorvan Hauler'),
    mUnit('spcorvette', 'ward', 'Sea', 'orehauler', { tier: 1, name: 'Corvette', model: 'starship', cls: 'corvette', turrets: [1, 1], asw: 0, hp: 760, speed: 38, turn: 0.7, len: 54, beam: 13, crew: 60, desc: 'Small, quick warship. Plasma cannons, missiles and point-defence lasers.', gunLabel: 'Plasma cannons', gun: PLASMA(58, 11, 1.0, 640), alt: SPM(150, 7), aa: { dmg: 5, rate: 0.18, range: 360 } }, 'zcorvette', 'Zorvan Raider'),
    mUnit('spfrigate', 'fletcher', 'Sea', 'spcorvette', { tier: 2, name: 'Frigate', model: 'starship', cls: 'frigate', turrets: [2, 1], asw: 0, hp: 1200, speed: 32, turn: 0.55, len: 78, beam: 17, crew: 180, desc: 'Bigger guns and quicker missiles than a corvette.', gunLabel: 'Plasma cannons', gun: PLASMA(75, 13, 0.85, 720), alt: SPM(170, 5.5), aa: { dmg: 6, rate: 0.14, range: 400 } }, 'zfrigate', 'Zorvan Marauder'),
    mUnit('spcruiser', 'baltimore', 'Sea', 'spfrigate', { tier: 3, name: 'Star Cruiser', model: 'starship', cls: 'cruiser', turrets: [2, 2], hp: 2600, speed: 26, turn: 0.4, len: 112, beam: 24, crew: 700, desc: 'Backbone of the fleet. Four heavy turrets.', gunLabel: 'Heavy plasma', gun: PLASMA(140, 18, 1.1, 860), alt: SPM(220, 6, 1900), aa: { dmg: 8, rate: 0.1, range: 440 } }, 'zcruiser', 'Zorvan Warship'),
    mUnit('spcarrier', 'essex', 'Sea', 'spcruiser', { tier: 4, name: 'Star Carrier', model: 'starship', cls: 'carrier', turrets: [1, 1], hp: 3600, speed: 22, turn: 0.32, len: 150, beam: 36, crew: 2400, desc: 'Launches fighter squadrons from her bays (Space).', gunLabel: 'Plasma cannons', gun: PLASMA(70, 12, 0.9, 700), alt: { kind: 'launch', cd: 24, label: 'Launch fighters' }, aa: { dmg: 9, rate: 0.08, range: 500 } }, 'zcarrier', 'Zorvan Hive'),
    mUnit('spdread', 'arizona', 'Sea', 'spcarrier', { tier: 5, name: 'Dreadnought', model: 'starship', cls: 'dread', turrets: [3, 2], max: 1, cost: 6500, aiCost: 4600, hp: 6500, speed: 19, turn: 0.26, len: 190, beam: 40, crew: 5000, camDist: 210, camH: 62, desc: 'THE biggest ship in the fleet. Five turrets that can break a starbase.', gunLabel: 'Siege plasma', gun: PLASMA(330, 30, 1.8, 1100), alt: SPM(320, 6, 2200), aa: { dmg: 11, rate: 0.07, range: 520 } }, 'zdread', 'Zorvan Overlord')
  ],
  str: { goal: 'Far from Earth, the Terran Fleet and the Zorvan Armada fight over a belt of asteroids. Knock out a space station, then hold a warship beside it to claim it. Every station scores, and The Gate in the middle scores five times as fast. Destroy the enemy starbase (once they hold no stations) to win outright. Pick a ship.',
    advance: 'Another station is ours', retreat: 'The Zorvans have taken a station' },
  help: '<b>Space Battle.</b> Fighters fly in every direction, above and below the big ships. Warships steer on the level of the stations. Star fighters\' missiles need a lock: aim near an enemy fighter and press Space.<br>'
});
// ---- D-Day: the Normandy landings, 6 June 1944
const DDAY_THEATRE = battleTheatre({
  id: 'dday', title: 'D-Day', blurb: '6 June 1944: storm the beaches of Normandy', game: 'D-Day', war: { n: 2, skirmish: true, len: 720 },
  box: { lon0: -1.95, lon1: 0.35, lat0: 49.0, lat1: 49.775 },
  base: [[-0.62, 49.68], [-1.09, 49.115]], face: [1, -1], seaHome: [1, 0], income: 120, airport: [[-0.62, 49.68], [-0.62, 49.06]],
  home: [
    { depot: [-0.62, 49.68], airDepot: [-0.1, 49.74], dockFrom: [-0.62, 49.66], dockDir: [0, 1], dockYaw: 0, seaFar: [-0.25, 49.74] },
    { depot: [-0.8, 49.08], airDepot: [0.1, 49.05], dockFrom: [0.22, 49.44], dockDir: [-1, 0.25], dockYaw: -1.3, seaFar: [-0.02, 49.62] }
  ],
  land: [
    [[-1.86, 49.73], [-1.6, 49.655], [-1.26, 49.7], [-1.25, 49.6], [-1.3, 49.53], [-1.18, 49.42], [-1.165, 49.37], [-1.19, 49.345], [-1.12, 49.35], [-1.05, 49.392], [-0.985, 49.4], [-0.9, 49.378], [-0.8, 49.355], [-0.75, 49.352], [-0.62, 49.343], [-0.53, 49.346], [-0.45, 49.337], [-0.36, 49.317], [-0.26, 49.292], [-0.2, 49.295], [-0.05, 49.335], [0.07, 49.37], [0.22, 49.425], [0.32, 49.45], [0.2, 49.475], [0.07, 49.5], [0.1, 49.57], [0.2, 49.71], [0.4, 49.8], [0.6, 49.8], [0.6, 48.9], [-1.6, 48.9], [-1.6, 49.2], [-1.79, 49.37], [-1.86, 49.55], [-1.95, 49.66]]
  ],
  terrain: [
    ...stampLine('beach', [[-1.22, 49.46], [-1.18, 49.42]], 330, 2), ...stampLine('beach', [[-0.88, 49.372], [-0.82, 49.36]], 330, 2), ...stampLine('beach', [[-0.6, 49.342], [-0.4, 49.327], [-0.28, 49.298]], 330, 5),
    ...stampLine('cliff', [[-1.04, 49.392], [-0.965, 49.396]], 210, 3), ...stampLine('cliff', [[-0.745, 49.351], [-0.69, 49.347]], 170, 2), ...stampLine('cliff', [[0.09, 49.55], [0.2, 49.71]], 260, 3), ...stampLine('cliff', [[-1.7, 49.68], [-1.4, 49.68]], 220, 3), ...stampLine('cliff', [[-1.84, 49.6], [-1.8, 49.4]], 240, 3),
    ...stampLine('hill', [[-0.98, 49.31], [-0.72, 49.28]], 300, 3), ...stampLine('hill', [[-0.6, 48.99], [-0.2, 49.03]], 420, 3), ...stampLine('forest', [[-0.95, 49.21], [-0.8, 49.18]], 320, 2), ...stampLine('forest', [[-1.4, 49.55], [-1.5, 49.45]], 320, 2),
    ...stampLine('forest', [[-0.14, 49.2], [0.06, 49.27]], 380, 3), ...stampLine('forest', [[-1.45, 49.25], [-1.35, 49.15]], 300, 2), ...stampLine('water', [[-0.262, 49.285], [-0.27, 49.25], [-0.3, 49.225]], 45, 4)
  ],
  trees: 5200, cliffH: 1,
  points: [
    { name: 'Utah Beach', p: [-1.215, 49.425], home: 1, open: [0], beach: 1, from: [6, 7] }, { name: 'Pointe du Hoc', p: [-1.0, 49.378], home: 1, open: [0], from: [2, 7] },
    { name: 'Omaha Beach', p: [-0.86, 49.348], home: 1, open: [0], beach: 1, from: [1, 8] }, { name: 'Gold Beach', p: [-0.575, 49.322], home: 1, open: [0], beach: 1, from: [4, 8] },
    { name: 'Juno Beach', p: [-0.45, 49.316], home: 1, open: [0], beach: 1, from: [3, 5, 9] }, { name: 'Sword Beach', p: [-0.33, 49.292], home: 1, open: [0], beach: 1, from: [4, 9, 10] },
    { name: 'Sainte-Mère-Église', p: [-1.33, 49.405], home: 1, open: [0], from: [0, 7] }, { name: 'Carentan', p: [-1.24, 49.3], home: 1, from: [0, 1, 6] },
    { name: 'Bayeux', p: [-0.7, 49.275], home: 1, from: [2, 3, 9] }, { name: 'Caen', p: [-0.37, 49.185], home: 1, from: [4, 5, 8, 10] }, { name: 'Pegasus Bridge', p: [-0.225, 49.245], home: 1, open: [0], from: [5, 9] },
    { name: 'Western Task Force', p: [-0.93, 49.53], sea: true, home: 0, open: [1], from: [12] }, { name: 'Eastern Task Force', p: [-0.32, 49.5], sea: true, home: 0, open: [1], from: [11] }
  ],
  // concrete and guns: what the landing craft run into. The gun batteries fire far out to sea.
  structures: [
    ['bunker', 1, -1.196, 49.437], ['bunker', 1, -1.2, 49.413], ['bunker', 1, -0.892, 49.364], ['bunker', 1, -0.862, 49.358], ['bunker', 1, -0.832, 49.351], ['bunker', 1, -0.808, 49.347], ['bunker', 1, -0.595, 49.331], ['bunker', 1, -0.555, 49.331], ['bunker', 1, -0.468, 49.325], ['bunker', 1, -0.43, 49.319], ['bunker', 1, -0.35, 49.302], ['bunker', 1, -0.31, 49.294],
    ['battery', 1, -0.985, 49.384], ['battery', 1, -0.685, 49.33], ['battery', 1, -1.29, 49.49], ['battery', 1, -0.2, 49.272], ['battery', 1, 0.12, 49.5], ['aagun', 1, -0.4, 49.2], ['aagun', 1, -1.26, 49.31], ['aagun', 1, -0.72, 49.26]
  ],
  props: { hedgehogs: [[-1.205, 49.452, -1.172, 49.408], [-0.9, 49.38, -0.8, 49.357], [-0.6, 49.345, -0.53, 49.348], [-0.48, 49.342, -0.42, 49.331], [-0.36, 49.319, -0.29, 49.302]] },
  landing: { team: 0, boat: 'higgins', heavy: 'lst', every: 34 },
  judge: owner => [0, 2, 3, 4, 5].every(i => owner[i] === 0) ? 0 : 1, goalLine: owner => `Beaches taken: ${[0, 2, 3, 4, 5].filter(i => owner[i] === 0).length} of 5`,
  seasons: [Object.assign({}, EU_SEASONS[0], { name: 'Grey dawn', icon: '🌅', desc: '6 June 1944: cloud, a stiff wind and a rough sea', sky: 0x9fb0bd, fog: 0.0004, water: 0, wx: '', light: 0.9, tk: 0.08, wave: 1.5 })],
  only: { Air: ['spitfire', 'mustang', 'p47', 'p38', 'b25', 'b17', 'h5'], Land: ['truck', 'troops', 'jeep', 'halftrack', 'stuart', 'sherman', 'hellcat', 'priest', 'calliope', 'pershing'], Sea: ['liberty', 'higgins', 'lst', 'ward', 'fletcher', 'pt', 'atlanta', 'baltimore', 'iowa', 'arizona', 'essex', 'enterprise', 'casablanca'], Buildings: [] },
  basic: { air: 'spitfire', land: 'troops', sea: 'ward' },
  force: [['ward', 'ward', 'spitfire', 'mustang', 'atlanta', 'pt', 'spitfire', 'liberty', 'fletcher', 'b25', 'iowa', 'spitfire', 'ward', 'liberty'], ['troops', 'troops', 'troops', 'sherman', 'troops', 'halftrack', 'spitfire', 'truck', 'troops', 'sherman', 'troops', 'pt', 'priest', 'jeep', 'troops', 'truck', 'pt', 'spitfire']],
  names: { troops: 'Allied Infantry', enterprise: 'USS Enterprise', bf109: 'Bf 109', atlanta: 'HMS Belfast', iowa: 'USS Texas', ward: 'USS Corry' }, grid: [0.5, 0.25],
  labels: [['NORMANDY', -0.72, 49.17, 18], ['COTENTIN', -1.55, 49.52, 11], ['English Channel', -0.9, 49.72, 14, 1], ['Bay of the Seine', -0.55, 49.44, 12, 1]], hqLabels: ['Invasion Fleet', 'German HQ · Saint-Lô'],
  str: { goal: '6 June 1944. The biggest invasion fleet in history lies off Normandy. Ride a landing craft in to Utah, Omaha, Gold, Juno or Sword Beach, knock out the bunkers and take the beach. You win by holding all five beaches when the clock runs out, or by driving inland and destroying the German headquarters. Land forces start in a Higgins boat: steer it onto the sand and the ramp drops.',
    advance: 'We have a foothold in France', retreat: 'The Germans have thrown us back' },
  help: '<b>D-Day.</b> On 6 June 1944 about 156,000 Allied soldiers from the United States, Britain, Canada and other countries landed in Normandy by sea and air. It was the start of the liberation of France, and it cost thousands of lives on both sides. The five beaches had code names: Utah and Omaha (American), Gold (British), Juno (Canadian) and Sword (British). At Pointe du Hoc, US Rangers climbed the cliffs on ropes. Infantry can climb cliffs here too; vehicles need a beach.<br>'
});
Object.assign(THEATRES, { cold: COLD_THEATRE, med: MED_THEATRE });
const BATTLES = { dday: DDAY_THEATRE, sea: SEA_THEATRE, space: SPACE_THEATRE };
