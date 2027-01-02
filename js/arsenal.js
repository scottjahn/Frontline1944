'use strict';
// ---------- third and fourth weapons, camouflage and the newer buildings (rules only; loaded right after defs.js) ----------

// ---- every fighting vehicle has two more weapons besides its guns and its Space weapon. R fires the third: a guided missile
// (air-to-ground from aircraft, ground-to-ground from everything else). F fires the fourth, which depends on the vehicle.
// They reload slowly. Worked out from the vehicle, so new and home-made ones get them too.
function moreWeapons(d) {
  if (d.more) return d.more;
  const none = d.domain === 'bld' || NONCOMBAT[d.role] || (!d.gun && !d.alt), t = d.tier || 1, big = d.domain === 'sea' ? Math.min(3.2, Math.max(1, d.hp / 900)) : 1, air = d.domain === 'air', foot = d.model === 'squad' || d.role === 'infantry';
  let a = null, b = null;
  if (none) return d.more = [null, null];
  if (TH.medieval) {
    a = { kind: 'shell', dmg: 50 + t * 12, splash: 12, cd: 12, vel: 200, range: 420, salvo: air ? 4 : 6, label: air ? 'Fire storm' : 'Fire arrows', look: air ? 'fireball' : 'arrow' };
    b = air ? { kind: 'fire', dmg: 90 + t * 20, splash: 24, count: 2, cd: 16, label: 'Burning oil' } : { kind: 'shell', dmg: 180 + t * 40, splash: 20, cd: 15, vel: 130, range: 260, label: 'Greek fire', look: 'fireball' };
  } else {
    a = { kind: air ? 'agm' : 'ggm', dmg: Math.round((170 + t * 60) * big), splash: 15 + t, cd: 12 + t, vel: air ? 250 : 220, range: air ? 1500 : foot ? 700 : 1300, turn: 2.1, look: SPACE ? 'plasma' : undefined,
      label: SPACE ? 'Homing plasma' : air ? 'Air-to-ground missile' : d.domain === 'sea' ? 'Ship missile' : 'Ground missile' };
    if (SPACE) b = { kind: 'shell', dmg: Math.round((60 + t * 16) * big), splash: 16, cd: 14, vel: 420, range: 900, salvo: 8, label: 'Plasma storm', look: 'plasma' };
    else if (d.heli) b = { kind: 'cluster', dmg: 40, splash: 13, count: 1, cd: 14, label: 'Cluster bomb' };
    else if (d.role === 'bomber' && t >= 4) b = { kind: 'bomb', dmg: 1700, splash: 95, count: 1, cd: 50, big: 1, label: 'Mega bomb' };
    else if (d.role === 'torpedo') b = { kind: 'depth', dmg: 260, splash: 28, count: 3, cd: 14, label: 'Depth charges' };
    else if (air) b = { kind: 'fire', dmg: 70 + t * 20, splash: 24, count: 2, cd: 16, label: 'Firebombs' };
    else if (foot) b = { kind: 'shell', dmg: 110, splash: 14, cd: 6, vel: 90, range: 130, label: 'Grenade' };
    else if (d.sub) b = { kind: 'torpedo', dmg: 800 + t * 60, splash: 18, cd: 24, label: 'Heavy torpedo' };
    else if (d.domain === 'sea') b = d.len < 48 ? { kind: 'torpedo', dmg: 420, splash: 12, cd: 16, label: 'Torpedo' } : { kind: 'shell', dmg: Math.round(70 * big), splash: 20, cd: 18, vel: 400, range: 1100, salvo: Math.round(4 + big * 2), label: 'Broadside' };
    else b = { kind: 'shell', dmg: 60 + t * 14, splash: 15, cd: 15, vel: 190, range: 520, salvo: 6, label: 'Rocket barrage' };
  }
  return d.more = [a, b];
}

// ---- camouflage, picked on the Deploy screen. Where the paint matches what is around it (fits), the enemy has to come much
// closer to spot the vehicle. cols: the base colour and two patches.
const CAMOS = {
  std: { label: 'Standard' },
  forest: { label: 'Forest', kind: 'camo', cols: [0x3f5a2c, 0x26391c, 0x6a7a3c], fits: ['green'] },
  desert: { label: 'Desert', kind: 'camo', cols: [0xc9ac74, 0xa5834f, 0xdcc797], fits: ['sand'] },
  snow: { label: 'Snow', kind: 'camo', cols: [0xf0f3f5, 0xc9d2d8, 0xffffff], fits: ['snow'] },
  ocean: { label: 'Ocean', kind: 'camo', cols: [0x4a7690, 0x2f566f, 0x7fa3b5], fits: ['sea'] },
  night: { label: 'Night', kind: 'camo', cols: [0x23262e, 0x15171d, 0x343945], fits: 'night' },
  dazzle: { label: 'Dazzle', kind: 'splinter', cols: [0xe8e8e4, 0x1e2226, 0x5d7f9a] },
  tiger: { label: 'Tiger', kind: 'splinter', cols: [0xe8912a, 0x1c1712, 0x2a211a] },
  digital: { label: 'Digital', kind: 'digital', cols: [0x6f7a68, 0x3c4539, 0x98a08c], fits: ['green'] },
  pink: { label: 'Pink', kind: 'camo', cols: [0xf08ac0, 0xd65a9e, 0xffb8dc] },
  gold: { label: 'Gold', kind: 'metal', cols: [0xe0b23a, 0, 0] }
};

// ---- buildings that do something (Hazards.tickBuildings): heals = mends friends this near, trains = sends out soldiers
def('bank', { name: 'Bank', domain: 'bld', model: 'bank', cost: 1200, hp: 900, radius: 11, centerY: 5, armor: 1, people: 10, job: 'bankers', perHead: 8, desc: 'Ten bankers make you a lot of money. Protect it.' });
def('flats', { name: 'Apartments', domain: 'bld', model: 'flats', cost: 700, hp: 800, radius: 11, centerY: 11, armor: 1, people: 30, job: 'residents', perHead: 1.5, desc: 'Thirty residents in one tall building, all paying rent.' });
def('hospital', { name: 'Hospital', domain: 'bld', model: 'hospital', cost: 800, hp: 700, radius: 12, centerY: 5, armor: 1, people: 8, job: 'medics', perHead: 0, heals: 420, desc: 'Mends every friendly vehicle and soldier near it.' });
def('barracks', { name: 'Barracks', domain: 'bld', model: 'barracks', cost: 900, hp: 850, radius: 12, centerY: 4, armor: 1, people: 12, job: 'gunners', perHead: 0, trains: 1, desc: 'Trains a new squad of soldiers every 45 seconds.' });
def('silo', { name: 'Missile Silo', domain: 'bld', model: 'silo', cost: 1800, hp: 1100, radius: 11, centerY: 3, armor: 1, people: 4, job: 'gunners', perHead: 0, desc: 'Launches a big ground-to-ground missile at the nearest enemy by itself.',
  alt: { kind: 'ggm', dmg: 420, splash: 26, cd: 24, vel: 260, range: 2600, turn: 1.7, label: 'Silo missile' } });
def('guntower', { name: 'Gun Tower', domain: 'bld', model: 'guntower', cost: 1100, hp: 1500, radius: 8, centerY: 9, armor: 1, people: 5, job: 'gunners', perHead: 0, desc: 'A concrete tower with a heavy gun that shoots at tanks and ships.',
  sg: { kind: 'shell', dmg: 95, splash: 12, rate: 4, range: 800, vel: 400, sea: 1 } });
if (TH.medieval) {
  Object.assign(DEFS.silo, { name: 'Great Trebuchet', desc: 'Throws a giant burning stone at the nearest enemy by itself.' }); DEFS.silo.alt.look = 'fireball'; DEFS.silo.alt.label = 'Burning stone';
  for (const [k, n] of [['bank', 'Counting House'], ['flats', 'Merchants\' Hall'], ['hospital', 'Infirmary'], ['guntower', 'Bombard Tower']]) DEFS[k].name = n;
}
if (SHOP.Buildings.length) SHOP.Buildings.push('flats', 'bank', 'hospital', 'barracks', 'guntower', 'silo');
const AI_BUILDS = ['house', 'factory', 'aagun', 'house', 'factory', 'aagun', 'flats', 'bank', 'hospital', 'barracks', 'guntower', 'silo'];
