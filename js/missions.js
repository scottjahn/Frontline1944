'use strict';
// ---------- Story of the War: eleven missions through the real events of World War II ----------
// Each mission is a small battlefield of its own (a "story" theatre: no points, no headquarters, no commanders) and a list
// of stages. A stage says what to do, who comes at you and when it is done. Mission (at the bottom) runs them; it is called
// from the battle's step through Rules.script, and knows nothing about the screen (story.js does that).
// All places are battlefield coordinates (x east, z south). The maps are sketches of the real places, not surveys.
const SX = (x, z) => xzLL(x, z), SLAND = l => l.map(q => SX(q[0], q[1]));
const SLINE = (kind, pts, r, n) => stampLine(kind, pts.map(q => SX(q[0], q[1])), r, n);
const SKY = o => DAY(Object.assign({ name: 'Clear sky', icon: '☀', desc: '', water: 0, tk: 0.05 }, o));
const SNOW = o => [Object.assign({}, EU_SEASONS[2], { name: 'Winter', icon: '❄', desc: 'Bitter cold', water: 0, wx: 'snow', tint: [0.76, 0.8, 0.87] }, o)];
const RED = { adj: ['Soviet', 'German'], pl: ['Soviets', 'Germans'] }, US_JP = { adj: ['American', 'Japanese'], pl: ['Americans', 'Japanese'] }, UK_DE = { adj: ['British', 'German'], pl: ['British', 'Germans'] }, US_DE = { adj: ['American', 'German'], pl: ['Americans', 'Germans'] };
const FIGHTER = hp => ({ hp, tough: 1 });

const MISSIONS = [
  { // ------------------------------------------------------------------------------------------------ Dunkirk
    title: 'Miracle at Dunkirk', date: '26 May – 4 June 1940', place: 'Dunkirk, France', sides: UK_DE, seasons: SKY({ name: 'Smoke over the port', sky: 0xa9c4d6, fog: 0.00035 }),
    land: [SLAND([[-7600, 1500], [-3000, 1150], [0, 900], [3000, 700], [7600, 200], [7600, 5000], [-7600, 5000]]), SLAND([[-7600, -5000], [-7600, -1500], [-6200, -1900], [-5200, -2600], [-4600, -5000]])],
    terrain: () => [...SLINE('beach', [[-2600, 1130], [2600, 730]], 300, 9), ...SLINE('cliff', [[-7000, -1620], [-5100, -2700]], 300, 5)],
    brief: ['Germany invaded Poland in September 1939, and the Second World War began. In May 1940 German tanks raced through Belgium and France and trapped the British army, with many French and Belgian soldiers, against the sea at Dunkirk.',
      'Navy ships and hundreds of little boats, many of them fishing boats and pleasure boats from England, are crossing the Channel to bring the soldiers home. Dive bombers are trying to stop them. You fly a Spitfire. Keep the bombers off the boats.'],
    after: ['Between 26 May and 4 June 1940, 338,226 soldiers were rescued from Dunkirk: about 198,000 British, and about 140,000 French and other Allies. Around 850 vessels took part, and more than 200 were sunk.',
      'It was still a defeat. Nearly all the army\'s tanks and guns were left behind, and France gave up the fight on 22 June. But Britain still had an army, and went on fighting.'],
    ride: ['spitfire', { hp: 300 }], at: [-200, -500, Math.PI * 0.05],
    setup(S) {
      S.town([-700, 1500], 7, 0); S.build('aagun', 0, -500, 1180); S.build('aagun', 0, 500, 1130); S.data.saved = 0; S.data.lost = 0;
      S.add('spitfire', 0, -500, -300, { tag: 'friends' }); S.add('spitfire', 0, 200, -700, { tag: 'friends', as: { name: 'Hurricane' } });
      S.add('ward', 0, -300, 150, { as: { name: 'HMS Keith', hp: 1500 }, order: { x: -300, z: 100, stop: 120 } });
    },
    tick(S) {                                  // boats leave the beach one after another and sail for home
      for (const u of S.units('boats')) if (Math.hypot(u.pos.x - u.order.x, u.pos.z - u.order.z) < 170) { S.data.saved++; S.remove(u); }
      S.data.lost = S.dead('boats');
    },
    boat(S, i) { S.add('higgins', 0, -900 + (i * 377) % 1900, 590 - ((i * 377) % 1900 - 900) * 0.06, { tag: 'boats', yaw: Math.PI, as: { name: ['Little Ship', 'Fishing Boat', 'Pleasure Steamer', 'Lifeboat'][i % 4], role: 'merchant', hp: 420, speed: 17, gun: null }, order: { x: -400 + (i % 5) * 160, z: -1500 } }); },
    lose: S => S.data.lost > 8 ? 'Too many of the little ships were sunk.' : null,
    stages: [
      { goal: 'Shoot down the dive bombers', say: [['Squadron Leader', 'There are the beaches. Look at them all, thousands of men. Here come the Stukas. Get stuck in!']], count: S => [S.dead('w1'), 6],
        start(S) { for (let i = 0; i < 6; i++) S.add('ju88', 1, 1500 + i * 90, 1500 + (i % 3) * 160, { tag: 'w1', alt: 190, as: { name: 'Ju 87 Stuka', model: 'fighter', big: 1.15, hp: 90, speed: 88, crew: 2, alt: { kind: 'bomb', dmg: 150, splash: 15, count: 1, cd: 9, label: 'Bomb' } } }); for (let i = 0; i < 3; i++) S.add('bf109', 1, 1900, 1200 + i * 120, { tag: 'w1x' }); for (let i = 0; i < 3; i++) S.m.boat(S, i); },
        mark: S => S.near('w1') },
      { goal: 'Protect the little ships until 8 of them get away', say: [['Beach Master', 'They\'re wading out up to their necks to reach the boats. Give us time!'], ['Squadron Leader', 'Second wave coming in from the east.']], count: S => [S.data.saved, 8],
        start(S) { let n = 3; for (let k = 0; k < 11; k++) S.after(k * 11, () => S.m.boat(S, n++)); for (let w = 0; w < 6; w++) S.after(4 + w * 28, () => { for (let i = 0; i < 2 + (w % 2); i++) S.add('ju88', 1, 2300, 1300 + i * 150, { tag: 'w2', alt: 190, as: { name: 'Ju 87 Stuka', model: 'fighter', big: 1.15, hp: 90, speed: 88, crew: 2, alt: { kind: 'bomb', dmg: 150, splash: 15, count: 1, cd: 9, label: 'Bomb' } } }); S.add('bf109', 1, 2400, 1000, { tag: 'w2' }); }); },
        tick(S) { if (S.t > 150 && !S.units('boats').length) { S.m.boat(S, 3 + (S.t | 0)); } }, mark: S => S.near('w2') || S.near('boats') },
      { goal: 'Stop the last raid on the harbour', say: [['Squadron Leader', 'Heinkels, heading for the port. One more push and the rest of them can get away tonight.']], count: S => [S.dead('w3'), 5],
        start(S) { for (let i = 0; i < 5; i++) S.add('he111', 1, 2700 + i * 130, 1700 + (i % 2) * 200, { tag: 'w3', alt: 210, as: { hp: 240, speed: 80 } }); for (let i = 0; i < 3; i++) S.add('bf109', 1, 2500, 1500 + i * 120, {}); for (let i = 0; i < 4; i++) S.m.boat(S, 40 + i); }, mark: S => S.near('w3') }
    ]
  },
  { // ------------------------------------------------------------------------------------------------ Battle of Britain
    title: 'The Battle of Britain', date: '15 September 1940', place: 'London and Kent, England', sides: UK_DE, seasons: SKY({ name: 'Late summer', sky: 0x8fc4ea }), chalk: [-1e5, 1e5, 1e5],
    land: [SLAND([[-7600, -5000], [4500, -5000], [4200, -3300], [2600, -2500], [600, -1800], [2600, -1450], [4300, -1400], [4700, -700], [4100, 300], [3300, 900], [1500, 1500], [-1000, 2100], [-3500, 2300], [-7600, 2600]]), SLAND([[7600, 1300], [6700, 1900], [6200, 3000], [6000, 5000], [7600, 5000]])],
    terrain: () => [...SLINE('cliff', [[4700, -500], [3900, 500]], 330, 3), ...SLINE('hill', [[-3500, 600], [1500, 500]], 360, 6), ...SLINE('forest', [[-2600, 1300], [600, 1200]], 330, 5), ...SLINE('water', [[600, -1800], [-700, -1750], [-1500, -1650]], 45, 8)],
    brief: ['France has fallen and Britain fights on. Before the German army can cross the Channel, its air force, the Luftwaffe, has to beat the Royal Air Force.',
      'Radar stations on the coast can see the bombers coming, and about 3,000 pilots from Britain, Poland, Canada, New Zealand, Czechoslovakia and many other countries go up to meet them. Today is the biggest attack yet: hundreds of aircraft, all heading for London.'],
    after: ['On 15 September 1940 the RAF broke up two huge attacks on London and shot down about 60 aircraft. Two days later Hitler put off the invasion of Britain. It never came. The day is still remembered every year as Battle of Britain Day.',
      'The bombing of cities, called the Blitz, went on until May 1941 and killed about 43,000 people. Prime Minister Winston Churchill said of the pilots: "Never in the field of human conflict was so much owed by so many to so few."'],
    ride: ['spitfire', { hp: 320 }], at: [900, -300, Math.PI * 0.42],
    setup(S) {
      S.town([-1500, -1150], 13, 0, 'city'); for (const q of [[-2100, -1100], [-900, -1100], [-1500, -700]]) S.build('aagun', 0, q[0], q[1]); S.build('factory', 0, -1050, -1350, 'city'); S.build('factory', 0, -2000, -1350, 'city');
      S.build('outpost', 0, 4050, -250, 'radar', { name: 'Radar Station', hp: 2600 }); S.data.city = S.units('city').length;
      for (let i = 0; i < 4; i++) S.add('spitfire', 0, 600 - i * 120, -100 + i * 110, { tag: 'friends', as: { name: i % 2 ? 'Spitfire' : 'Hurricane', hp: 170 } });
    },
    lose: S => S.units('city').length < S.data.city * 0.5 ? 'Too much of London has been destroyed.' : null,
    stages: [
      { goal: 'Fly to the coast', say: [['Controller', 'Hello Red Leader. Fifty plus bandits building up over Calais. Patrol the coast by the radar station.']], reach: { x: 3800, z: -100, r: 650 }, start() { } },
      { goal: 'Defend the radar station', say: [['Red Leader', 'Tally ho! Bandits below us, coming in over the cliffs.']], count: S => [S.dead('w1'), 6], lose: S => S.units('radar').length ? null : 'The radar station was destroyed. We are blind.',
        start(S) { for (let i = 0; i < 3; i++) S.add('ju88', 1, 6000, 900 + i * 170, { tag: 'w1', alt: 200, as: { hp: 200 } }); for (let i = 0; i < 3; i++) S.add('bf109', 1, 5800, 700 + i * 200, { tag: 'w1' }); }, mark: S => S.near('w1') },
      { goal: 'Stop the bombers before they wreck London', say: [['Controller', 'All squadrons. All squadrons. Large formation heading for London. What reserves have we? None. Everyone is up.'], ['Red Leader', 'Head-on, chaps. Break them up!']], count: S => [S.dead('w2'), 9],
        start(S) { for (let i = 0; i < 9; i++) S.add('he111', 1, 2700 + (i % 3) * 170, 500 + i * 75, { tag: 'w2', alt: 215, as: { hp: 230, speed: 74 } }); for (let i = 0; i < 4; i++) S.add('bf109', 1, 2500, 300 + i * 220, {}); S.after(35, () => { for (let i = 0; i < 3; i++) S.add('spitfire', 0, -2600, -900 + i * 150, { as: { name: 'Polish Hurricane', hp: 180 } }); S.say('Controller', '303 Squadron, the Poles, are joining you now.'); }); }, mark: S => S.near('w2') }
    ]
  },
  { // ------------------------------------------------------------------------------------------------ Bismarck
    title: 'Sink the Bismarck!', date: '24 – 27 May 1941', place: 'North Atlantic', sides: UK_DE, land: [], terrain: () => [], seasons: SKY({ name: 'North Atlantic', icon: '🌊', sky: 0x93a5b2, fog: 0.00045, wave: 2.1, light: 0.85 }),
    brief: ['Britain depends on ships full of food and fuel crossing the Atlantic. Germany\'s newest and most powerful battleship, the Bismarck, has broken out to hunt them.',
      'Two British ships have caught her near Iceland: the famous old battlecruiser HMS Hood, and the brand-new HMS Prince of Wales, with builders still aboard finishing her guns. You command the Prince of Wales.'],
    after: ['HMS Hood blew up and sank on 24 May 1941. Of the 1,418 men aboard, only 3 lived. The Prince of Wales hit the Bismarck and made her leak oil, so she had to turn for France.',
      'On 26 May old Swordfish biplanes from the carrier Ark Royal jammed her rudder with a torpedo. She could only steam in circles, and next morning the British battleships sank her. More than 2,000 German sailors died and about 115 were rescued.'],
    ride: ['iowa', { name: 'HMS Prince of Wales', hp: 7500 }], at: [-800, 500, 1.2],
    setup(S) {
      S.add('baltimore', 0, -560, 200, { tag: 'hood', as: { name: 'HMS Hood', hp: 5200, len: 135, beam: 17 }, yaw: 1.2, order: { x: 900, z: -300 } });
      S.add('tirpitz', 1, 560, -620, { tag: 'bis', as: { name: 'Bismarck', hp: 9000 }, yaw: 0.6, order: { x: 1500, z: 1500 } }); S.add('prinz', 1, 330, -900, { tag: 'prinz', as: { hp: 6000 }, yaw: 0.6, order: { x: 1400, z: 1300 } });
      S.data.hits = 0;
    },
    tick(S) { const b = S.one('bis'); if (b && S.stage < 2) b.hp = Math.max(b.hp, b.maxHp * (S.stage ? 0.5 : 0.72)); },
    stages: [
      { goal: 'Hit the Bismarck with your main guns', min: 32, say: [['HMS Hood', 'Enemy in sight. Open fire!'], ['Gunnery Officer', 'Aim a little ahead of her, sir. Steer with A and D, and hold the trigger down.']], count: S => { const b = S.one('bis'); return [b ? Math.min(100, Math.round((1 - b.hp / b.maxHp) / 0.26 * 100)) : 100, 100, '%']; },
        start(S) { S.after(24, () => { const h = S.one('hood'); if (h) { S.blast(h.pos.x, h.pos.z, 60, 6); S.destroy(h); S.say('Lookout', 'The Hood! She\'s blown up. She\'s just... gone.'); } }); }, mark: S => S.one('bis'),
        end(S) { S.say('Navigator', 'She\'s trailing oil, sir! She\'s hurt, and she\'s running for France.'); } },
      { goal: 'Hit the Bismarck with a torpedo (Space)', ride: ['avenger', { name: 'Fairey Swordfish', hp: 420, speed: 78 }], at: [-1700, 1500, 1.2], alt: 90, say: [['Ark Royal', 'Two days later. The Bismarck is almost home, and only the Swordfish can catch her. Fly low, point at her side and drop your torpedo close in.']], count: S => [Math.min(2, S.data.hits), 2],
        start(S) {
          S.clear('prinz'); const b = S.one('bis'); if (b) { b.pos.set(300, b.pos.y, 900); b.yaw = 1.5; b.order = { x: 6000, z: 1100 }; b.def = Object.assign({}, b.def, { aa: { dmg: 3, rate: 0.3, range: 330 }, speed: 13 }); b.hp = b.maxHp * 0.72; }
          S.add('casablanca', 0, -2300, 1700, { tag: 'ark', as: { name: 'HMS Ark Royal' }, order: { x: -2300, z: 1700, stop: 200 } }); for (let i = 0; i < 4; i++) S.add('avenger', 0, -1900, 1350 + i * 130, { as: { name: 'Fairey Swordfish', hp: 260, speed: 74 }, alt: 90 }); S.data.hp = b ? b.hp : 0;
        },
        tick(S) { const b = S.one('bis'); if (!b) return; if (b.hp < S.data.hp - 120) { S.data.hits++; if (S.data.hits === 1) S.say('Observer', 'A hit! Right amidships.'); } S.data.hp = b.hp; if (S.t > 40 && !S.units('sw2').length && S.data.hits < 2) for (let i = 0; i < 3; i++) S.add('avenger', 0, -1900, 1350 + i * 130, { tag: 'sw2', as: { name: 'Fairey Swordfish', hp: 260, speed: 74 }, alt: 90 }); }, mark: S => S.one('bis'),
        end(S) { S.say('Observer', 'Her rudder\'s jammed! She\'s going round in circles!'); } },
      { goal: 'Sink the Bismarck', ride: ['arizona', { name: 'HMS Rodney', hp: 9000 }], at: [-1000, 1500, 1.0], say: [['Captain, HMS Rodney', '27 May, first light. There she is, and she can\'t get away. The King George V is with us. Close the range.']], count: S => { const b = S.one('bis'); return [b ? Math.round((1 - b.hp / b.maxHp) * 100) : 100, 100, '%']; }, done: S => !S.one('bis'),
        start(S) { const b = S.one('bis'); if (b) { b.pos.set(0, b.pos.y, 1100); b.def = Object.assign({}, b.def, { speed: 6 }); b.hp = Math.min(b.hp, b.maxHp * 0.6); b.order = { x: 0, z: 1100, stop: 10 }; } S.add('iowa', 0, -900, 900, { as: { name: 'HMS King George V' }, yaw: 1.4, order: { x: -250, z: 700, stop: 100 } }); }, mark: S => S.one('bis') }
    ]
  },
  { // ------------------------------------------------------------------------------------------------ Pearl Harbor
    title: 'Pearl Harbor', date: '7 December 1941', place: 'Oahu, Hawaii', baseId: 'pac', sides: US_JP, seasons: SKY({ name: 'Sunday morning', sky: 0x86c8f2, wave: 0.7 }), sea: 0x0d5a86, shallows: 0x2fa8a8,
    land: [SLAND([[-5600, -1800], [-3800, -3300], [-500, -3400], [2500, -2700], [5200, 600], [5600, 1500], [4200, 1900], [2600, 1500], [1100, 1500], [-700, 1700], [-2700, 1600], [-4200, 900], [-5600, -400]])],
    terrain: () => [...SLINE('water', [[0, 1700], [0, 900]], 190, 5), ...SLINE('water', [[-450, 420], [500, 420]], 420, 4), ...SLINE('water', [[-200, 0], [300, 0]], 330, 3), ...SLINE('land', [[-60, 260], [110, 260]], 90, 3), ...SLINE('mtn', [[-4300, -1500], [-3300, -200]], 420, 4), ...SLINE('mtn', [[0, -2600], [3000, -1300], [4300, 400]], 430, 7)],
    brief: ['Japan is at war in Asia and wants to stop the United States Navy from getting in its way. Without declaring war, six Japanese aircraft carriers have crossed the Pacific in secret.',
      'It is a quiet Sunday morning in Hawaii. At 7:48 the first of 353 aircraft arrive over the American fleet. Most US planes are smashed on the ground, but a few pilots drive to a small airfield, jump into their P-40 fighters and take off. You are one of them.'],
    after: ['The attack lasted less than two hours. It killed 2,403 Americans, 1,177 of them on the battleship USS Arizona, which still lies at the bottom of the harbor as a memorial. 129 Japanese airmen and submariners died.',
      'Lieutenants George Welch and Ken Taylor really did take off in P-40s and shoot down at least six aircraft between them. The Nevada was hit again and again, and ran herself aground so that she would not block the harbor. The American aircraft carriers were away at sea and escaped. The next day the United States entered the war. President Roosevelt called 7 December "a date which will live in infamy."'],
    ride: ['mustang', { name: 'P-40 Warhawk', hp: 340, speed: 124 }], at: [-1500, -900, 0.9],
    setup(S) {
      const moor = { speed: 0.001, turn: 0.0001 };
      const row = [['USS Nevada', 'nev'], ['USS Arizona', 'ari'], ['USS Tennessee', 'bb'], ['USS Maryland', 'bb'], ['USS West Virginia', 'bb']];
      row.forEach(([name, tag], i) => S.add(i === 1 ? 'arizona' : 'iowa', 0, 420 - i * 215, i % 2 ? 560 : 520, { tag: tag === 'bb' ? 'bb' : tag, yaw: Math.PI / 2, still: 1, as: Object.assign({ name, hp: tag === 'nev' ? 7000 : 5200, aa: { dmg: 3, rate: 0.35, range: 330 }, len: 105, beam: 14 }, moor) }));
      S.build('aagun', 0, 900, 700); S.build('aagun', 0, -1050, 500); S.town([1500, 500], 6, 0); S.build('factory', 0, 1150, 150);
    },
    lose: S => !S.units('nev').length ? 'The Nevada was sunk in the harbor.' : null,
    stages: [
      { goal: 'Shoot down the attackers over Battleship Row', min: 40, say: [['Radio', 'Air raid, Pearl Harbor. This is no drill!'], ['Taylor', 'They\'re all over the harbor. Let\'s go, George!']], count: S => [S.dead('w1'), 8],
        start(S) {
          S.after(16, () => { for (let i = 0; i < 4; i++) S.add(i < 2 ? 'bf109' : 'fi167', 1, 1700 + i * 80, 1500 - i * 160, { tag: 'w1', alt: i < 2 ? 200 : 80, as: i < 2 ? {} : { hp: 120, speed: 84 } }); });
          for (let i = 0; i < 4; i++) S.add('fi167', 1, 900 + i * 130, 1900 + i * 120, { tag: 'w1', as: { hp: 120, speed: 84 }, alt: 80 }); for (let i = 0; i < 3; i++) S.add('ju88', 1, 1800, 400 + i * 150, { tag: 'w1', alt: 190, as: { name: 'D3A "Val" Dive Bomber', model: 'fighter', big: 1.1, hp: 100, speed: 90, crew: 2, alt: { kind: 'bomb', dmg: 160, splash: 16, count: 1, cd: 9, label: 'Bomb' } } }); for (let i = 0; i < 2; i++) S.add('bf109', 1, 1300, -200 + i * 150, { tag: 'w1' });
          S.after(32, () => { const a = S.one('ari'); if (a) { S.blast(a.pos.x, a.pos.z, 60, 7); S.destroy(a); S.say('Radio', 'The Arizona! A bomb hit her magazine. The whole ship has blown up.'); } });
        }, mark: S => S.near('w1') },
      { goal: 'Protect the Nevada from the second wave', say: [['Radio', 'The Nevada is getting up steam. She\'s the only battleship moving! The second wave is going for her.']], count: S => [S.dead('w2'), 11],
        start(S) { for (let k = 0; k < 4; k++) S.after(k * 18, () => { for (let i = 0; i < 3; i++) S.add('ju88', 1, 2300, 1700 + i * 170, { tag: 'w2', alt: 190, as: { name: 'D3A "Val" Dive Bomber', model: 'fighter', big: 1.1, hp: 100, speed: 90, crew: 2, alt: { kind: 'bomb', dmg: 170, splash: 16, count: 1, cd: 9, label: 'Bomb' } } }); S.add('bf109', 1, 2200, 1500, { tag: 'w2' }); }); }, mark: S => S.near('w2') || S.one('nev') }
    ]
  },
  { // ------------------------------------------------------------------------------------------------ Midway
    title: 'Midway: the USS Enterprise strikes', date: '4 June 1942', place: 'North of Midway, Pacific', baseId: 'pac', sides: US_JP, land: [], terrain: () => [], seasons: SKY({ name: 'Broken cloud', sky: 0x8ccbf0, wave: 1.0 }), sea: 0x0d5a86,
    brief: ['For six months Japan has won battle after battle. Now four of the carriers that attacked Pearl Harbor are on their way to capture Midway Island. American codebreakers have read the secret messages, and three US carriers are waiting: Enterprise, Hornet and Yorktown.',
      'You fly an SBD Dauntless dive bomber from the USS Enterprise. Lieutenant Commander Wade McClusky has led you across an empty ocean, nearly out of fuel. Then, far below, you see them. Dive on a carrier and drop your bomb (Space) when she fills your sight.'],
    after: ['In about five minutes on the morning of 4 June 1942, dive bombers from the Enterprise and the Yorktown set three Japanese carriers on fire: the Akagi, the Kaga and the Soryu. The Hiryu hit back and crippled the Yorktown, and that afternoon the Enterprise\'s planes found and wrecked the Hiryu too.',
      'About 3,000 Japanese and more than 300 Americans died. Japan never recovered from losing the four carriers, and Midway was the turning point of the war in the Pacific. The Enterprise fought in more battles than any other American ship of the war and earned 20 battle stars.'],
    ride: ['corsair', { name: 'SBD Dauntless', hp: 420, speed: 108, crew: 2, desc: '', alt: { kind: 'bomb', dmg: 620, splash: 26, count: 1, cd: 5, label: '1,000 lb bomb' } }], at: [-900, 200, Math.PI / 2], alt: 330,
    setup(S) {
      const cv = (name, x, z) => S.add('shokaku', 1, x, z, { tag: name === 'Hiryu' ? 'hiryu' : 'kb', as: { name, hp: 1250, aa: { dmg: 3, rate: 0.35, range: 330 }, alt: null, role: 'warship', speed: 12 }, yaw: Math.PI, order: { x, z: z - 2500 } });
      cv('Akagi', 900, 500); cv('Kaga', 1200, 0); cv('Soryu', 1600, 700); cv('Hiryu', 4200, -1900); for (const q of [[700, 100], [1500, 250], [1300, 900]]) S.add('z23', 1, q[0], q[1], { as: { aa: { dmg: 2, rate: 0.4, range: 300 } }, order: { x: q[0], z: q[1] - 2500 } });
      S.add('enterprise', 0, -4300, 600, { tag: 'big-e', yaw: 1.2, as: { hp: 9000, alt: null }, order: { x: -4300, z: 600, stop: 260 } }); S.add('essex', 0, -3500, 1500, { tag: 'york', yaw: 1.2, as: { name: 'USS Yorktown', hp: 7000, alt: null }, order: { x: -3500, z: 1500, stop: 260 } }); for (const q of [[-4100, 200], [-3300, 1250], [-3900, 1200]]) S.add('fletcher', 0, q[0], q[1], { order: { x: q[0], z: q[1], stop: 150 } });
      S.squad(5, -1100, 200);
    },
    tick(S) { const h = S.one('hiryu'); if (h && S.stage < 2) h.hp = h.maxHp; },      // she gets away until the afternoon
    lose: S => !S.units('big-e').length ? 'The Enterprise has been sunk.' : null,
    stages: [
      { goal: 'Sink the Akagi, the Kaga and the Soryu', say: [['Flight Leader', 'There they are! Their decks are packed with planes and fuel hoses. Tally ho. Follow me down!']], count: S => [S.dead('kb'), 3], start(S) { for (let i = 0; i < 3; i++) S.add('bf109', 1, 1300, 200 + i * 200, { alt: 80 }); S.after(50, () => S.squad(4, -1300, 300)); S.after(100, () => S.squad(4, -1300, 300)); }, mark: S => S.near('kb'),
        end(S) { S.say('Flight Leader', 'Three carriers burning from end to end. I\'ve never seen anything like it.'); } },
      { goal: 'Defend the Yorktown and the Enterprise', ride: ['mustang', { name: 'F4F Wildcat', hp: 420, speed: 122 }], deck: 'big-e', say: [['Enterprise', 'The Hiryu got away and her planes are heading for the Yorktown. All fighters, launch!']], count: S => [S.dead('w2'), 8],
        start(S) { for (let i = 0; i < 5; i++) S.add('ju88', 1, -1500 + i * 60, 700 + i * 150, { tag: 'w2', alt: 190, as: { name: 'D3A "Val" Dive Bomber', model: 'fighter', big: 1.1, hp: 110, speed: 88, crew: 2, alt: { kind: 'bomb', dmg: 220, splash: 16, count: 1, cd: 9, label: 'Bomb' } } }); S.after(25, () => { for (let i = 0; i < 4; i++) S.add('fi167', 1, -1300, 400 + i * 180, { tag: 'w2', alt: 80, as: { hp: 130, speed: 84 } }); }); for (let i = 0; i < 2; i++) S.add('bf109', 1, -1500, 1000 + i * 150, {}); for (let i = 0; i < 2; i++) S.add('mustang', 0, -3700, 800 + i * 160, { as: { name: 'F4F Wildcat' } }); }, mark: S => S.near('w2') },
      { goal: 'Find and sink the Hiryu', at: [1700, -1100, 1.9], say: [['Enterprise', 'Scouts have found the last carrier. Every Dauntless that can still fly is on its way.']], count: S => [S.dead('hiryu'), 1], start(S) { const h = S.one('hiryu'); if (h) { h.pos.set(3700, h.pos.y, -1500); h.order = { x: 3700, z: -3300 }; } for (let i = 0; i < 2; i++) S.add('bf109', 1, 3600, -1300 + i * 150, { alt: 90 }); S.squad(4, 1500, -1100); }, mark: S => S.one('hiryu') }
    ]
  },
  { // ------------------------------------------------------------------------------------------------ El Alamein
    title: 'The Desert: El Alamein', date: '23 October – 4 November 1942', place: 'El Alamein, Egypt', sides: UK_DE, ground: 'sand', noGrass: true, trees: 90, seasons: SKY({ name: 'Desert dawn', sky: 0xe6d2a4, fog: 0.0004, tint: [0.6, 0.48, 0.32], tk: 0.8, wave: 0.6 }), sea: 0x12688c, shallows: 0x38b0a8,
    land: [SLAND([[-7600, -2300], [-3500, -2500], [0, -2900], [3500, -2700], [7600, -2200], [7600, 5000], [-7600, 5000]])],
    terrain: () => [...SLINE('hill', [[-1500, -400], [-1200, 900]], 320, 4), ...SLINE('hill', [[-3600, 200], [-3200, 1200]], 380, 3), ...SLINE('mtn', [[-3000, 3300], [2500, 3500]], 420, 6)],
    brief: ['In North Africa, General Erwin Rommel\'s German and Italian army is only a day\'s drive from the Suez Canal. The British Eighth Army, with soldiers from Australia, New Zealand, India, South Africa and Greece, has dug in at a tiny railway stop called El Alamein.',
      'General Montgomery has gathered nearly 200,000 men and a thousand tanks. Tonight almost 900 guns will open fire at once. Then you go forward in a new American-built Sherman tank, along the lanes cleared through the minefields.'],
    after: ['After twelve days of hard fighting Rommel\'s army broke and ran, and it did not stop for 1,500 miles. It was Britain\'s first great victory over the German army. About 13,500 Allied soldiers were killed, wounded or missing, and Germany and Italy lost many thousands more.',
      'Church bells had been silent in Britain since 1940, saved to warn of invasion. Now they were rung to celebrate. Churchill said: "Now this is not the end. It is not even the beginning of the end. But it is, perhaps, the end of the beginning."'],
    ride: ['sherman', { hp: 1300, speed: 26 }], at: [1500, 300, -Math.PI / 2],
    setup(S) {
      for (const q of [[-250, -250], [-380, 150], [-300, 560], [-520, 900]]) S.build('bunker', 1, q[0], q[1], 'guns', { name: '88 mm Gun', hp: 520 }, Math.PI / 2);
      for (let i = 0; i < 4; i++) S.add('sherman', 0, 1650 + (i % 2) * 50, 120 + i * 130, { tag: 'friends', as: { hp: 620 }, order: { x: -200, z: 0 + i * 260, stop: 30 } }); for (let i = 0; i < 3; i++) S.add('troops', 0, 1450, 150 + i * 170, { as: { name: 'Eighth Army Infantry', hp: 260 }, order: { x: -200, z: 60 + i * 260, stop: 30 } });
    },
    stages: [
      { goal: 'Knock out the anti-tank guns', say: [['Headquarters', 'This is it, Eighth Army. No more going back. Good luck to you all.'], ['Radio', 'There go the guns. All of them! Move up behind the barrage.']], count: S => [S.dead('guns'), 4],
        start(S) { for (let k = 0; k < 40; k++) S.after(1 + k * 0.45, () => S.blast(-300 + rnd(-350, 350), 300 + rnd(-900, 900), 12, 1, k % 4 === 0)); for (let i = 0; i < 4; i++) S.add('grenadier', 1, -350, -100 + i * 280, { as: { name: 'Afrika Korps Infantry' }, order: { x: -200, z: -100 + i * 280, stop: 30 } }); }, mark: S => S.near('guns') },
      { goal: 'Beat back Rommel\'s tanks', say: [['Radio', 'Rommel is throwing in his panzers. Get your tanks on the ridge and hold them!']], count: S => [S.dead('pz'), 7],
        start(S) { for (let k = 0; k < 3; k++) S.after(k * 30, () => { for (let i = 0; i < 3; i++) S.add(k === 2 && i === 1 ? 'tiger' : 'panzer4', 1, -1650, -200 + i * 420, { tag: 'pz', as: k === 2 && i === 1 ? { name: 'Panzer IV F2', model: 'tank', big: 1, hp: 620 } : { hp: 330 }, order: { x: 0, z: 100 + i * 200, stop: 40 } }); }); S.after(20, () => { for (let i = 0; i < 3; i++) S.add('sherman', 0, 1200, i * 200, { as: { hp: 500 }, order: { x: -350, z: i * 260, stop: 40 } }); }); S.after(45, () => { for (let i = 0; i < 2; i++) S.add('p47', 0, 1800, i * 200, { as: { name: 'Hurricane "Tankbuster"' } }); }); }, mark: S => S.near('pz') },
      { goal: 'Chase the retreating supply trucks', say: [['Radio', 'They\'re pulling out! Rommel is short of petrol. Catch those trucks on the coast road.']], count: S => [S.dead('tr'), 5], ride: ['stuart', { name: 'Crusader Tank', hp: 1100, speed: 36 }], at: [-900, -900, -Math.PI / 2],
        start(S) { for (let i = 0; i < 6; i++) S.add('opel', 1, -1600 - i * 130, -1300 + (i % 2) * 80, { tag: 'tr', as: { speed: 15 }, order: { x: -6500, z: -1500 } }); for (let i = 0; i < 2; i++) S.add('panzer2', 1, -1900, -1100 + i * 200, { order: { x: -1600, z: -1100 + i * 200, stop: 60 } }); },
        tick(S) { if (S.t > 20 && S.units('tr').length + S.dead('tr') < 9 && S.units('tr').length < 2) S.add('opel', 1, S.pl.unit ? S.pl.unit.pos.x - 650 : -2500, -1300, { tag: 'tr', as: { speed: 13 }, order: { x: -6500, z: -1500 } }); }, mark: S => S.near('tr') }
    ]
  },
  { // ------------------------------------------------------------------------------------------------ Stalingrad
    title: 'Stalingrad', date: '23 August 1942 – 2 February 1943', place: 'Stalingrad, Soviet Union', sides: RED, redAlly: true, mapLand: '#a9b3b8', noGrass: true, trees: 700, props: { ruins: [[690, -720, 1290, 720]], clear: [[1000, 100, 215], [640, 60, 60]], avenue: -330 }, seasons: SNOW({ fog: 0.0006, light: 0.85 }), sea: 0x40586a, shallows: 0x7f97a5,
    land: [SLAND([[-7600, -5000], [1900, -5000], [1500, -2500], [1650, -600], [1350, 900], [1700, 2500], [1500, 5000], [-7600, 5000]]), SLAND([[3000, -5000], [2700, -2300], [2850, 0], [2600, 1700], [2900, 5000], [7600, 5000], [7600, -5000]])],
    terrain: () => [...SLINE('hill', [[-600, -300], [-450, 200]], 330, 2), ...SLINE('hill', [[-4500, -1500], [-4200, 800]], 380, 4), ...SLINE('forest', [[4000, -1200], [4600, 900]], 420, 4)],
    brief: ['In June 1941 Germany broke its promise and invaded the Soviet Union with three million men, the largest invasion in history. A year later the German Sixth Army has reached the Volga River and a city named after the Soviet leader, Stalin.',
      'Bombing has turned Stalingrad into ruins, and the two armies fight for single streets, floors and rooms. You lead a rifle squad in an apartment block that has become a fortress. Hold it.'],
    after: ['One squad under Sergeant Yakov Pavlov really did hold an apartment block for about two months. On 19 November 1942 the Red Army attacked from both sides at once and surrounded the whole German Sixth Army. About 91,000 starving soldiers surrendered on 2 February 1943. Only around 5,000 ever got home.',
      'Stalingrad was one of the deadliest battles in history: well over a million soldiers and civilians on both sides were killed or wounded. From then on the German army in the east was slowly pushed back. The Soviet Union lost about 27 million people in the war, more than any other country.'],
    ride: ['troops', { name: 'Soviet Rifle Squad', hp: 650, uni: 0x6f6a4a, helm: 0x5b6040, speed: 17, gun: { kind: 'bullet', dmg: 9, rate: 0.13, range: 330, vel: 520, spread: 0.02 } }], at: [600, -45, -Math.PI / 2],
    setup(S) {
      S.build('house', 0, 640, 60, 'pav', { name: 'Pavlov\'s House', hp: 3400 }); S.town([1000, 100], 9, 0); S.build('factory', 0, 900, -900, 'f', { name: 'Tractor Factory' }); S.build('factory', 0, 950, 800, 'f', { name: 'Red October Steelworks' });
      for (let i = 0; i < 3; i++) S.add('troops', 0, 560, -140 + i * 200, { tag: 'friends', as: { name: 'Soviet Rifle Squad', hp: 330, uni: 0x6f6a4a, helm: 0x5b6040 }, order: { x: 540, z: -140 + i * 190, stop: 30 } }); S.add('sherman', 0, 620, 250, { as: { name: 'T-34', hp: 700 }, order: { x: 600, z: 250, stop: 40 } });
    },
    stages: [
      { goal: 'Hold Pavlov\'s House', time: 110, say: [['Sergeant', 'There is no land for us beyond the Volga. Not one step back!'], ['Sergeant', 'Use the anti-tank rifle (Space) on their armour.']], lose: S => S.units('pav').length ? null : 'Pavlov\'s House has fallen.',
        start(S) { for (let k = 0; k < 6; k++) S.after(1 + k * 18, () => { for (let i = 0; i < 3; i++) S.add('grenadier', 1, -100 + rnd(-60, 60), -260 + i * 260, { tag: 'w1', as: { hp: 110 }, order: { x: 560, z: -100 + i * 130, stop: 30 } }); if (k % 2) S.add('panzer4', 1, -180, 60 + k * 30, { tag: 'w1', as: { hp: 260 }, order: { x: 500, z: 60, stop: 60 } }); }); }, mark: S => S.near('w1') },
      { goal: 'Break through the enemy lines', ride: ['sherman', { name: 'T-34', hp: 1500, speed: 29 }], at: [-2600, -2300, Math.PI * 1.1], say: [['Headquarters', '19 November. Operation Uranus begins. A million men are striking north and south of the city. Close the ring!']], count: S => [S.dead('w2'), 9],
        start(S) { S.clear('w1'); for (let i = 0; i < 6; i++) S.add('sherman', 0, -2900 + i * 110, -2500, { tag: 't34', as: { name: 'T-34', hp: 620, speed: 24 }, order: { x: -3400 + i * 110, z: -900, stop: 40 } }); for (const q of [[-3300, -1250], [-3000, -1150], [-2650, -1300]]) S.build('bunker', 1, q[0], q[1], 'w2', { name: 'Gun Nest', hp: 480 }, Math.PI); for (let i = 0; i < 3; i++) { S.add('grenadier', 1, -3300 + i * 320, -1050, { tag: 'w2', order: { x: -3300 + i * 320, z: -1150, stop: 30 } }); S.add('panzer4', 1, -3200 + i * 300, -800, { tag: 'w2', as: { hp: 330 }, order: { x: -3200 + i * 300, z: -1000, stop: 40 } }); } }, mark: S => S.near('w2') },
      { goal: 'Meet the southern army at the Don', ride: ['sherman', { name: 'T-34', hp: 1500, speed: 29 }], at: [-3000, -1300, 0], keep: true, say: [['Radio', 'The tanks from the south are close. When we meet, the Sixth Army is trapped.']], reach: { x: -3100, z: 900, r: 200 }, count: S => [S.dead('w3'), 4], start(S) { for (let i = 0; i < 4; i++) S.add(i === 2 ? 'stug' : 'panzer4', 1, -3500 + i * 230, 350, { tag: 'w3', as: { hp: 330 }, order: { x: -3400 + i * 200, z: 100, stop: 40 } }); for (let i = 0; i < 5; i++) S.add('sherman', 0, -3300 + i * 120, 1700, { as: { name: 'T-34', hp: 620 }, order: { x: -3300 + i * 110, z: 900, stop: 40 } }); }, mark: S => S.near('w3') }
    ]
  },
  { // ------------------------------------------------------------------------------------------------ D-Day
    title: 'D-Day: Omaha Beach', date: '6 June 1944', place: 'Normandy, France', from: () => DDAY_THEATRE, sides: US_DE,
    brief: ['For two years the Allies have been getting ready to free Western Europe. General Eisenhower has waited for a gap in the storm. Now nearly 7,000 ships and landing craft are off the coast of Normandy, and about 156,000 soldiers from the United States, Britain, Canada and other countries will land today.',
      'You are in a Higgins boat with the first wave, heading for a beach with the code name Omaha. The bombers missed the bunkers. Hold W to steer in. When the ramp drops, get off the sand.'],
    after: ['By the evening of 6 June 1944 the Allies had landed on all five beaches: Utah, Omaha, Gold, Juno and Sword. Omaha was the worst. About 2,400 Americans were killed, wounded or missing there. In all, 4,414 Allied soldiers are known to have died on D-Day.',
      'It worked. Within a month a million men had landed, and on 25 August 1944 Paris was free.'],
    ride: ['troops', { name: 'Big Red One', hp: 620, speed: 18, gun: { kind: 'bullet', dmg: 9, rate: 0.13, range: 330, vel: 520, spread: 0.02 } }], at: null,
    setup(S) {
      const b = LL(-0.86, 49.348); S.data.b = b; S.data.sh = beachNear(b.x, b.z);
      for (const s of [[-0.892, 49.364], [-0.862, 49.358], [-0.832, 49.351], [-0.808, 49.347]]) S.shore('bunker', 1, s, 'bk', { hp: 620 });
      for (let i = 0; i < 4; i++) S.add('grenadier', 1, b.x - 260 + i * 170, b.z - 10, { tag: 'def', as: { hp: 90 }, order: { x: b.x - 260 + i * 170, z: b.z - 40, stop: 20 } }); const o = S.data.sh, off = (k, t) => [o.x - o.n[0] * k - o.n[1] * t, o.z - o.n[1] * k + o.n[0] * t];
      let q = off(1100, -300); S.add('arizona', 0, q[0], q[1], { still: 1, as: { name: 'USS Texas', speed: 0.001, turn: 0.0001 } }); q = off(850, 420); S.add('ward', 0, q[0], q[1], { still: 1, as: { name: 'USS Frankford', speed: 0.001, turn: 0.0001, gun: { kind: 'shell', dmg: 40, splash: 10, rate: 2.4, range: 560, vel: 300 } } });
    },
    wave(S, n) { const b = S.data.b; for (let i = 0; i < n; i++) { const u = sealift(ALLY, ['troops', 'troops'], { x: b.x + rnd(-300, 300), z: b.z }, null, { boat: 'higgins', dist: 520 + i * 60 }); S.tag(u, 'lc'); } },
    stages: [
      { goal: 'Get ashore on Omaha Beach', say: [['Coxswain', 'Thirty seconds! Keep your heads down. Straight in at the sand, don\'t stop!']], boat: true, done: S => S.pl.unit && S.pl.unit.def.domain === 'land', start(S) { S.m.wave(S, 3); }, mark: S => S.data.b },
      { goal: 'Knock out the bunkers', say: [['Officer', 'If we stay on this beach we\'re finished. Follow me, we\'re going inland!'], ['Sergeant', 'Bazooka (Space) at the bunkers!']], count: S => [S.dead('bk'), 4], beach: true, start(S) { for (let k = 0; k < 8; k++) S.after(6 + k * 22, () => S.m.wave(S, 2)); S.after(30, () => S.say('Navy', 'Destroyers moving in close to help you. They\'re nearly scraping the bottom.')); }, mark: S => S.near('bk') },
      { goal: 'Take the top of the bluff', say: [['Sergeant', 'We\'re off the beach! Push up to the village before they can hit back.']], beach: true, count: S => [S.dead('w3'), 7], start(S) { const b = S.data.b; S.clear('def'); S.m.wave(S, 2); for (let i = 0; i < 5; i++) S.add('grenadier', 1, b.x - 300 + i * 150, b.z + 520, { tag: 'w3', order: { x: b.x - 200 + i * 100, z: b.z + 60, stop: 30 } }); for (let i = 0; i < 2; i++) S.add('panzer4', 1, b.x - 100 + i * 250, b.z + 640, { tag: 'w3', as: { hp: 260 }, order: { x: b.x + i * 120, z: b.z + 100, stop: 40 } }); S.after(12, () => { const u = sealift(ALLY, ['sherman'], { x: b.x, z: b.z }, null, { boat: 'lst', dist: 520 }); S.tag(u, 'lc'); }); }, mark: S => S.near('w3') }
    ]
  },
  { // ------------------------------------------------------------------------------------------------ Bastogne
    title: 'The Battle of the Bulge', date: '16 December 1944 – 25 January 1945', place: 'Bastogne, Belgium', sides: US_DE, mapLand: '#a9b3b8', noGrass: true, trees: 3200, seasons: SNOW({ fog: 0.0009, sky: 0xb8c4cc, light: 0.85 }), land: [SLAND([[-7700, -5000], [7700, -5000], [7700, 5000], [-7700, 5000]])],
    terrain: () => [...SLINE('forest', [[1700, -1500], [1900, 0], [1600, 1500]], 480, 7), ...SLINE('forest', [[-1700, -1500], [-1900, 900]], 480, 6), ...SLINE('hill', [[-1500, -2600], [1500, -2600]], 420, 5), ...SLINE('hill', [[2900, -700], [3000, 900]], 420, 3)],
    brief: ['By December 1944 the Allies are at the borders of Germany and many soldiers hope to be home for Christmas. Then, in snow and thick fog, a quarter of a million German soldiers burst out of the Ardennes forest.',
      'Every road in this forest meets at the little town of Bastogne. The 101st Airborne Division and the tanks of the 10th Armored are inside, with not enough food, bullets or winter coats, and the enemy is on every side.'],
    after: ['On 22 December the Germans told the Americans in Bastogne to surrender. General Anthony McAuliffe\'s whole answer was one word: "NUTS!" The next day the sky cleared and planes dropped supplies. On 26 December General Patton\'s Third Army broke through to the town.',
      'It was the biggest battle the US Army fought in the war. About 19,000 Americans were killed and tens of thousands of soldiers on both sides were wounded or captured. Germany had used up its last reserves.'],
    ride: ['hellcat', { hp: 1300 }], at: [160, 40, Math.PI / 2],
    setup(S) { S.town([0, 0], 13, 0, 'town'); for (const h of S.units('town')) { h.def = Object.assign({}, h.def, { hp: h.def.hp * 2.5 }); h.hp = h.maxHp = h.def.hp; } S.data.n = S.units('town').length; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; S.add('troops', 0, Math.sin(a) * 300, Math.cos(a) * 300, { tag: 'friends', as: { name: '101st Airborne', hp: 300 }, order: { x: Math.sin(a) * 320, z: Math.cos(a) * 320, stop: 25 } }); } S.add('sherman', 0, -100, 200, { as: { hp: 650 }, order: { x: -150, z: 260, stop: 40 } }); S.add('priest', 0, 0, 90, { order: { x: 0, z: 90, stop: 40 } }); },
    lose: S => S.stage < 2 && S.units('town').length < S.data.n * 0.35 ? 'Bastogne has been overrun.' : null,
    stages: [
      { goal: 'Stop the attack from the east', say: [['Paratrooper', 'Tanks in the trees! Right side!'], ['Paratrooper', 'So they\'ve got us surrounded. The poor devils.']], count: S => [S.dead('w1'), 8], start(S) { for (let i = 0; i < 4; i++) S.add('grenadier', 1, 1000, -330 + i * 220, { tag: 'w1', order: { x: 250, z: -200 + i * 130, stop: 30 } }); S.after(10, () => { for (let i = 0; i < 4; i++) S.add(i === 3 ? 'stug' : 'panzer4', 1, 1150, -300 + i * 210, { tag: 'w1', as: { hp: 330 }, order: { x: 260, z: -150 + i * 110, stop: 60 } }); }); }, mark: S => S.near('w1') },
      { goal: 'They come from every side. Hold the town', say: [['German messenger', 'There is only one way to save your troops: honorable surrender.'], ['McAuliffe', 'NUTS!']], time: 120, start(S) { for (let k = 0; k < 6; k++) S.after(4 + k * 18, () => { const a = [1.6, 3.4, 5.0, 0.3, 2.4, 4.2][k]; for (let i = 0; i < 3; i++) S.add(i === 1 ? (k === 3 ? 'tiger' : 'panzer4') : 'grenadier', 1, Math.sin(a) * 1000 + i * 70 - 70, Math.cos(a) * 1000 + i * 50, { tag: 'w2', as: { hp: i === 1 ? (k === 3 ? 620 : 300) : 110 }, order: { x: Math.sin(a) * 200, z: Math.cos(a) * 200, stop: 40 } }); });
          S.after(62, () => { S.say('Radio', 'The fog is lifting! Look up. Thunderbolts, and transports with supplies!'); for (let i = 0; i < 3; i++) S.add('p47', 0, -1500, -300 + i * 250, {}); for (let i = 0; i < 3; i++) S.add('c54', 0, -2200 - i * 200, -120 + i * 130, { alt: 200, as: { name: 'C-47 Skytrain', role: 'fighter', gun: null, alt: null } }); }); }, mark: S => S.near('w2') },
      { goal: 'Break out and meet Patton\'s tanks', say: [['Patton\'s Third Army', 'Third Army calling Bastogne. We\'re coming up the road from the south. Clear the way!']], reach: { x: -150, z: 1500, r: 220 }, count: S => [S.dead('w3'), 5], start(S) { for (let i = 0; i < 5; i++) S.add(i % 2 ? 'panzer4' : 'grenadier', 1, -450 + i * 190, 1000 + (i % 2) * 120, { tag: 'w3', as: { hp: i % 2 ? 330 : 130 }, order: { x: -400 + i * 170, z: 860, stop: 40 } }); for (let i = 0; i < 5; i++) S.add('sherman', 0, -400 + i * 120, 2300, { tag: 'patton', as: { hp: 650, speed: 24, name: i === 2 ? 'Cobra King' : 'M4 Sherman' }, order: { x: -300 + i * 90, z: 1450, stop: 40 } }); }, mark: S => S.near('w3') }
    ]
  },
  { // ------------------------------------------------------------------------------------------------ Iwo Jima
    title: 'Iwo Jima', date: '19 February – 26 March 1945', place: 'Iwo Jima, Japan', baseId: 'pac', sides: US_JP, ground: 'sand', ash: true, mapLand: '#5b5750', noGrass: true, trees: 160, seasons: SKY({ name: 'Volcanic island', sky: 0xa8bcc8, fog: 0.0004, tint: [0.3, 0.29, 0.27], tk: 0.72, wave: 1.3 }), sea: 0x12506f,
    land: [SLAND([[-3000, 1450], [-2350, 900], [-1200, 500], [300, -600], [2000, -1900], [3600, -1500], [3800, -200], [2600, 900], [700, 1300], [-800, 1500], [-2000, 1850], [-2800, 2000]])],
    terrain: () => [['mtn', ...SX(-2520, 1480), 420], ['mtn', ...SX(-2500, 1470), 280], ...SLINE('beach', [[-1500, 1700], [900, 1260]], 260, 7), ...SLINE('hill', [[1900, -900], [2700, -500]], 420, 3)],
    brief: ['The Allies are fighting their way across the Pacific, island by island. Iwo Jima is a small island of black volcanic sand, halfway to Japan. American bombers need its airfields.',
      '21,000 Japanese soldiers under General Kuribayashi are waiting in miles of tunnels dug through the rock, and most know they will never go home. You land with the Marines below Mount Suribachi, the dead volcano at the end of the island.'],
    after: ['Marines raised the American flag on top of Mount Suribachi on 23 February 1945. Joe Rosenthal\'s photograph of it became one of the most famous pictures in the world. Three of the six men in it were killed on the island in the days that followed.',
      'The fight went on for another month. Nearly 7,000 Americans and about 18,000 Japanese died. Afterwards more than 2,000 damaged bombers were able to land there.'],
    ride: ['troops', { name: '28th Marines', hp: 680, speed: 20, gun: { kind: 'bullet', dmg: 9, rate: 0.13, range: 330, vel: 520, spread: 0.02 } }], at: null,
    setup(S) {
      S.data.b = { x: -1350, z: 1500 }; S.data.sh = beachNear(-1350, 1500); S.data.top = { x: -2510, z: 1475, r: 190 };
      for (const q of [[-1700, 1330], [-1450, 1150], [-1100, 1250], [-1950, 1550]]) S.build('bunker', 1, q[0], q[1], 'bk', { name: 'Pillbox', hp: 560 }, 0.3); const o = S.data.sh, off = (k, t) => [o.x - o.n[0] * k - o.n[1] * t, o.z - o.n[1] * k + o.n[0] * t];
      for (const [k, t, id, name] of [[1050, 300, 'arizona', 'USS Tennessee'], [900, -350, 'baltimore', 'USS Pensacola']]) { const q = off(k, t); S.add(id, 0, q[0], q[1], { still: 1, as: { name, speed: 0.001, turn: 0.0001 } }); }
      for (let i = 0; i < 4; i++) S.add('grenadier', 1, -1800 + i * 240, 1080, { tag: 'def', as: { hp: 100 }, order: { x: -1750 + i * 220, z: 1200, stop: 20 } });
    },
    wave(S, n) { const b = S.data.b; for (let i = 0; i < n; i++) S.tag(sealift(ALLY, ['troops', 'troops'], { x: b.x + rnd(-250, 300), z: b.z }, null, { boat: 'higgins', dist: 520 + i * 60 }), 'lc'); },
    stages: [
      { goal: 'Land on the black sand', say: [['Coxswain', 'It\'s quiet. Too quiet. They\'re letting us come in.']], boat: true, done: S => S.pl.unit && S.pl.unit.def.domain === 'land', start(S) { S.m.wave(S, 3); }, mark: S => S.data.b },
      { goal: 'Destroy the pillboxes', beach: true, say: [['Sergeant', 'It\'s like walking in coffee grounds! Keep moving, get to that rise.']], count: S => [S.dead('bk'), 4], start(S) { for (let k = 0; k < 8; k++) S.after(6 + k * 22, () => S.m.wave(S, 2)); }, mark: S => S.near('bk') },
      { goal: 'Climb Mount Suribachi', beach: true, say: [['Colonel Johnson', 'Take this flag. If you get to the top, put it up.']], reach: { x: -2510, z: 1475, r: 190 }, start(S) { const t = S.data.top; for (let i = 0; i < 4; i++) { const a = i / 4 * 6.28 + 1; S.add('grenadier', 1, t.x + Math.sin(a) * 230, t.z + Math.cos(a) * 230, { tag: 'w3', as: { hp: 100 }, order: { x: t.x + Math.sin(a) * 210, z: t.z + Math.cos(a) * 210, stop: 20 } }); } for (let i = 0; i < 3; i++) S.add('troops', 0, -1900, 1500 + i * 60, { as: { name: '28th Marines', hp: 260 }, order: { x: t.x + 60 * i, z: t.z, stop: 40 } }); }, end(S) { S.data.flag = 1; S.say('Marine', 'There goes the flag! Listen, every ship out there is blowing its horn!'); } }
    ]
  },
  { // ------------------------------------------------------------------------------------------------ Berlin
    title: 'Berlin: the end in Europe', date: '16 April – 8 May 1945', place: 'Berlin, Germany', sides: RED, redAlly: true, mapLand: '#6b6a58', noGrass: true, trees: 700, props: { ruins: [[-1100, -720, 620, 720]], clear: [[-500, 0, 125]], avenue: 0 }, seasons: SKY({ tint: [0.4, 0.39, 0.32], tk: 0.65, name: 'Smoke over the city', sky: 0xa8a49a, fog: 0.0008, light: 0.85 }), land: [SLAND([[-7700, -5000], [7700, -5000], [7700, 5000], [-7700, 5000]])],
    terrain: () => [...SLINE('hill', [[2300, -1300], [2300, 1300]], 330, 6), ...SLINE('water', [[-1500, -2200], [-700, -900], [-500, -420], [-900, -250]], 50, 26), ...SLINE('forest', [[-3200, -800], [-2800, 500]], 420, 4)],
    brief: ['It is spring 1945. American, British and French armies are coming from the west and the Soviet Red Army from the east. Two and a half million Soviet soldiers are closing in on Berlin, where Hitler is hiding in a bunker deep under the city.',
      'Most of the soldiers left to defend the city are old men and boys. First you have to break through the guns on the Seelow Heights. Then there is only the city.'],
    after: ['Hitler killed himself on 30 April 1945. Berlin surrendered on 2 May and Germany surrendered on 8 May, Victory in Europe Day. As the Allied armies advanced they found the concentration camps. The Nazis had murdered six million Jews, in what we now call the Holocaust, and millions of others, including Roma, disabled people, Poles and Soviet prisoners.',
      'The war with Japan went on. On 6 and 9 August 1945 the United States dropped atomic bombs on Hiroshima and Nagasaki, killing more than 100,000 people, most of them civilians. Japan announced its surrender on 15 August and signed it on 2 September 1945 aboard the battleship USS Missouri.',
      'Between 70 and 85 million people had died, most of them civilians. That same year fifty-one countries founded the United Nations, to try to make sure it never happens again.'],
    ride: ['sherman', { name: 'T-34/85', hp: 1700, speed: 27, big: 1.05 }], at: [3300, 100, -Math.PI / 2],
    setup(S) {
      for (const z of [-520, -200, 120, 440]) S.build('bunker', 1, 2350, z, 'guns', { name: '88 mm Gun', hp: 520 }, Math.PI / 2);
      for (let i = 0; i < 5; i++) S.add('sherman', 0, 3450, -420 + i * 220, { tag: 'friends', as: { name: 'T-34/85', hp: 700 }, order: { x: 2300, z: -420 + i * 220, stop: 40 } }); S.add('calliope', 0, 3550, 0, { as: { name: 'Katyusha Tank' }, order: { x: 2800, z: 0, stop: 40 } });
      S.build('hq', 1, -500, 0, 'reich', { name: 'The Reichstag', hp: 2000, people: 0 }, Math.PI / 2);
    },
    stages: [
      { goal: 'Break through the Seelow Heights', say: [['Headquarters', 'Nine thousand guns have opened fire. Forward, to Berlin!']], count: S => [S.dead('guns'), 4], start(S) { for (let k = 0; k < 30; k++) S.after(1 + k * 0.4, () => S.blast(2250 + rnd(-250, 200), rnd(-700, 700), 12, 1, k % 4 === 0)); for (let i = 0; i < 3; i++) S.add('grenadier', 1, 2250, -400 + i * 380, { order: { x: 2380, z: -400 + i * 380, stop: 20 } }); }, mark: S => S.near('guns') },
      { goal: 'Fight your way into the city', say: [['Radio', 'White flags are hanging from the windows. But there are still tanks at the crossroads.']], count: S => [S.dead('w2'), 8], at: [1500, 50, -Math.PI / 2], keep: true, start(S) { for (let k = 0; k < 2; k++) S.after(k * 25, () => { for (let i = 0; i < 4; i++) S.add(i % 2 ? (k && i === 3 ? 'tiger' : 'panzer4') : 'grenadier', 1, 350 - k * 100, -330 + i * 220, { tag: 'w2', as: { hp: i % 2 ? (k && i === 3 ? 620 : 330) : 110 }, order: { x: 900, z: -250 + i * 170, stop: 40 } }); }); for (let i = 0; i < 4; i++) S.add('sherman', 0, 2000, -300 + i * 200, { as: { name: 'T-34/85', hp: 650 }, order: { x: 300, z: -300 + i * 200, stop: 40 } }); }, mark: S => S.near('w2') },
      { goal: 'Take the Reichstag', say: [['Radio', 'That\'s it, the big stone building. The Reichstag. When it falls, it\'s over.']], count: S => { const r = S.one('reich'); return [r ? Math.round((1 - r.hp / r.maxHp) * 100) : 100, 100, '%']; }, done: S => !S.one('reich'), start(S) { for (let i = 0; i < 4; i++) S.add('grenadier', 1, -380, -160 + i * 105, { order: { x: -350, z: -160 + i * 105, stop: 15 } }); for (let i = 0; i < 3; i++) S.add('sherman', 0, 700, -200 + i * 200, { as: { name: 'T-34/85', hp: 650 }, order: { x: -200, z: -200 + i * 200, stop: 40 } }); }, mark: S => S.one('reich'), end(S) { S.say('Radio', 'Our flag is on the roof. The guns are stopping. Listen to that. It\'s quiet.'); } }
    ]
  }
];
// the theatre a mission is played on ('story-1' ... ): asked for by theatreOf in theatres.js
function storyTheatre(id) {
  const n = /^story-(\d+)$/.exec(id || ''), m = n && MISSIONS[n[1] - 1]; if (!m) return null;
  const T = m.from ? Object.assign({}, m.from()) : battleTheatre({ base: [SX(-6500, 0), SX(6500, 0)], land: m.land, terrain: m.terrain() });
  delete T.landing; delete T.judge; delete T.goalLine;
  for (const k of ['ground', 'ash', 'mapLand', 'props', 'noGrass', 'trees', 'sea', 'shallows', 'chalk', 'redAlly', 'seasons', 'sides', 'baseId']) if (m[k] !== undefined) T[k] = m[k];
  return Object.assign(T, { id, story: +n[1], title: m.title, game: m.title, blurb: m.date, war: { n: 2, skirmish: true, len: 3600 }, seaHome: [1, 1], points: [], force: [], structures: [], income: 0, extras: [],
    only: undefined, names: {}, labels: [], noChutes: true, noRafts: true, noPrison: true, help: '', str: { goal: m.date, advance: '', retreat: '' } });
}

// ---------------------------------------------------------------- running a mission (after sim.js has loaded)
const Mission = {
  m: null, S: null, over: null, lines: [], deaths: 0,
  begin(pl) {
    const m = this.m = MISSIONS[TH.story - 1], tags = {}, timers = [], self = this;
    const def = (id, as) => as ? Object.assign({}, DEFS[id], as) : DEFS[id];
    const S = this.S = {
      m, pl, t: 0, stage: 0, data: {},
      tag(u, t) { (tags[t] = tags[t] || []).push(u); return u; },
      units: t => (tags[t] || []).filter(u => !u.dead), one: t => (tags[t] || []).find(u => !u.dead), dead: t => (tags[t] || []).filter(u => u.dead && !u.gone).length,
      near(t) { const p = pl.unit ? pl.unit.pos : null; let b = null, bd = 1e12; for (const u of S.units(t)) { const d = p ? u.pos.distanceToSquared(p) : 0; if (d < bd) { bd = d; b = u; } } return b; },
      // a unit: o.as changes its name, health and so on; o.order is where it goes when it has nothing to shoot at
      add(id, team, x, z, o) {
        o = o || {}; const d = def(id, o.as); if (d.domain === 'land' && !o.exact) { const q = sdf(x, z) > 30 ? [x, z] : landSpot(x, z, 0, 200); x = q[0]; z = q[1]; }
        const u = spawn(id, team, x, z, { alt: o.alt || 170 + rnd(0, 40), yaw: o.yaw !== undefined ? o.yaw : undefined });
        u.def = d; u.hp = u.maxHp = d.hp; if (d.alt !== DEFS[id].alt) u.altW = null; if (o.order) u.order = o.order; else if (d.domain !== 'air') u.order = { x, z, stop: 40 };
        if (o.still) u.still = 1; if (o.tag) S.tag(u, o.tag); return u;
      },
      build(id, team, x, z, tag, as, yaw) { const u = spawn(id, team, x, z, { yaw: yaw || 0 }); if (as) { u.def = def(id, as); u.hp = u.maxHp = u.def.hp; } if (tag) S.tag(u, tag); return u; },
      shore(id, team, ll, tag, as) { const p = LL(ll[0], ll[1]), q = { x: p.x, z: p.z }; const g = sdGrad(q.x, q.z), d = sdf(q.x, q.z); q.x += g[0] * (55 - d); q.z += g[1] * (55 - d); return S.build(id, team, q.x, q.z, tag, as, Math.atan2(-g[0], -g[1])); },
      town(c, n, team, tag) { for (let i = 0; i < n; i++) { const a = i * 2.4, r = 34 + Math.sqrt(i) * 62; S.build('house', team, c[0] + Math.sin(a) * r, c[1] + Math.cos(a) * r * 0.8, tag, null, a); } },
      squad(n, x, z) { for (let i = 0; i < n; i++) S.add('b25', 0, x - (i % 2) * 90, z - n * 60 + i * 120, { alt: 260, yaw: Math.PI / 2, as: { name: 'SBD Dauntless', model: 'fighter', big: 1.1, hp: 190, speed: 100, crew: 2, alt: { kind: 'bomb', dmg: 260, splash: 20, count: 1, cd: 9, label: 'Bomb' } } }); },
      remove(u) { u.gone = 1; despawn(u); }, clear(t) { for (const u of S.units(t)) S.remove(u); }, destroy(u) { kill(u, null, null); },
      blast(x, z, r, n, hurt) { for (let i = 0; i < n; i++) { TA.set(x + rnd(-r, r) * 0.6, Math.max(World.water, terrainH(x, z)) + rnd(0, r * 0.4), z + rnd(-r, r) * 0.6); explode(TA, r * rnd(0.7, 1.1)); } if (hurt) for (const u of units) if (u.team === AXIS && Math.hypot(u.pos.x - x, u.pos.z - z) < r * 2.4) damage(u, 45, null, null); },
      after(s, fn) { timers.push([S.t + s, fn, S.stage]); }, say(who, text) { self.lines.push([who, text]); }
    };
    this.over = null; this.lines = []; this.deaths = 0; this.timers = timers;
    m.setup(S); this.enter(0); Rules.script = dt => this.tick(dt);
  },
  get cur() { return this.m.stages[this.S.stage]; },
  enter(i) {
    const S = this.S, prev = S.stage; S.stage = i; S.t = 0; this.timers.length = 0; const s = this.cur; for (const l of s.say || []) S.say(l[0], l[1]); s.start(S);
    if (i === 0 || !S.pl.unit) return this.ride(); if (s.keep) return;
    if (s.ride || s.at || this.m.stages[prev].ride) this.ride();
  },
  // give the player the stage's vehicle: at the start of a stage, and again each time they lose it
  ride() {
    const S = this.S, s = this.cur, m = this.m, r = s.ride || m.ride, at = s.at || m.at, pl = S.pl, old = pl.unit; let u = null;
    if (s.boat) { const b = S.data.b; u = sealift(pl.team, ['troops'], { x: b.x, z: b.z }, null, { boat: 'higgins', dist: 430 }); u.hp = u.maxHp = 1200; u.def = Object.assign({}, u.def, { hp: 1200 }); }
    else if (s.deck && S.one(s.deck)) { u = deckLaunch(r[0], S.one(s.deck), 0); u.def = Object.assign({}, DEFS[r[0]], r[1]); }
    else {
      let x, z, yaw;
      if (s.beach || !at) { const o = S.data.sh; x = o.x + o.n[0] * 45 + rnd(-40, 40); z = o.z + o.n[1] * 45; yaw = Math.atan2(o.n[0], o.n[1]); if (this.deaths > 3 && S.near('friends')) { x = S.near('friends').pos.x; z = S.near('friends').pos.z; } }
      else [x, z, yaw] = at;
      const d = DEFS[r[0]]; u = spawn(r[0], pl.team, x, z, { alt: s.alt || m.alt || 210, yaw }); u.def = Object.assign({}, d, r[1]);
    }
    if (!s.boat) u.hp = u.maxHp = u.def.hp; u.mine = true; u.order = null; setControl(pl, u); u.safe = time + 3; if (old && !old.dead) { old.gone = 1; despawn(old); }
    return u;
  },
  // after the ramp drops the squad on the sand is the player's own, tougher one
  toughen() { const u = this.S.pl.unit, r = this.m.ride; if (u && u.def.id === r[0] && u.def === DEFS[r[0]]) { u.def = Object.assign({}, DEFS[r[0]], r[1]); u.hp = u.maxHp = u.def.hp; Out.control(this.S.pl, u); } },
  // [how far along, out of, unit] for the screen
  progress() { const S = this.S, s = this.cur; if (s.time) return [Math.min(s.time, S.t), s.time, 's']; const c = s.count ? s.count(S) : null; if (c && c[0] < c[1]) return c; return s.reach ? null : c; },
  mark() { const S = this.S, s = this.cur, c = s.count ? s.count(S) : null; if (s.reach && (!c || c[0] >= c[1])) return s.reach; return s.mark ? s.mark(S) : null; },
  tick(dt) {
    if (this.over || battleOver) return; const S = this.S, s = this.cur, pl = S.pl; S.t += dt;
    for (let i = this.timers.length - 1; i >= 0; i--) { const q = this.timers[i]; if (S.t >= q[0]) { this.timers.splice(i, 1); q[1](); if (this.over) return; } }
    if (this.m.tick) this.m.tick(S); if (s.tick) s.tick(S); if (s.boat || s.beach) this.toughen();
    if (S.t > 60 && pl.unit && pl.unit.def.domain === 'land' && (this.huntT = (this.huntT || 0) - dt) < 0) {     // stragglers come looking for you, so a stage can't get stuck on one lost tank
      this.huntT = 2; for (const u of units) if (u.team === AXIS && u.order && u.def.domain === 'land' && u.def.role !== 'cargo') u.order = { x: pl.unit.pos.x, z: pl.unit.pos.z, stop: 60 };
    }
    const bad = (s.lose && s.lose(S)) || (this.m.lose && this.m.lose(S)); if (bad) return this.end(false, bad);
    const c = s.count ? s.count(S) : null; let ok = s.done ? !!s.done(S) : c ? c[0] >= c[1] : true;
    if (s.time) ok = S.t >= s.time; if (s.min && S.t < s.min) ok = false;
    const u0 = pl.unit; if (u0 && !u0.dead) {        // a breather patches you up: there is no repair base out here
      if (u0 !== this.hu || u0.hp < this.hp0 - 0.01) { this.hu = u0; this.hurtT = 0; } else if ((this.hurtT += dt) > 5) u0.hp = Math.min(u0.maxHp, u0.hp + u0.maxHp * 0.03 * dt);
      this.hp0 = u0.hp;
    }
    if (ok && s.reach) { const u = pl.unit; ok = !!u && Math.hypot(u.pos.x - s.reach.x, u.pos.z - s.reach.z) < s.reach.r; }
    if (!ok) return;
    if (s.end) s.end(S);
    if (S.stage + 1 < this.m.stages.length) { Out.banner(-1, 'Well done', this.m.stages[S.stage + 1].goal); this.enter(S.stage + 1); } else this.end(true, '');
  },
  end(won, why) { this.over = { won, why }; endBattle(won ? 0 : 1); }
};
