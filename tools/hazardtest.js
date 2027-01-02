// Checks storms, disasters, snakes, towns and the extra weapons in plain Node. Usage: node tools/hazardtest.js [front]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
globalThis.FRONTLINE_FRONT = process.argv[2] || 'eu';
for (const f of ['js/vendor/three.min.js', 'js/mapdraw.js', 'js/theatres.js', 'js/eras.js', 'js/worldmap.js', 'js/vehicles.js', 'js/missions.js', 'js/front.js', 'js/defs.js', 'js/arsenal.js', 'js/world.js', 'js/sim.js', 'js/hazards.js'])
  vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });
let bad = 0;
const check = (name, ok, more) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + name + (more !== undefined ? '  ' + more : '')); };
const run = code => vm.runInThisContext(code);
run(`setupTeams(); var go = s => { for (let i = 0; i < s * 30; i++) step(1 / 30); }; var quiet = () => { Rules.forces = { nature: { storms: 0, disasters: 0, animals: 0, day: 1 } }; }; quiet(); go(1);
  var sea = (d0) => { for (let i = 0; i < 5000; i++) { const x = rnd(-MAP.x * 0.8, MAP.x * 0.8), z = rnd(-MAP.z * 0.8, MAP.z * 0.8); if (sdf(x, z) < (d0 || -300)) return [x, z]; } };
  var land = () => { for (let i = 0; i < 5000; i++) { const x = rnd(-MAP.x * 0.8, MAP.x * 0.8), z = rnd(-MAP.z * 0.8, MAP.z * 0.8); if (sdf(x, z) > 150 && roughAt(x, z) < 0.3) return [x, z]; } };`);
// how often a storm of each level sinks each kind of ship
const table = run(`(() => { const ids = ['raft', 'pt', 'ward', 'baltimore', 'iowa'], r = []; for (let L = 1; L <= 10; L++) r.push([L].concat(ids.map(i => DEFS[i] ? sinkChance(DEFS[i], L) : '-'))); return r; })()`);
console.log('level raft patrol destroyer cruiser battleship'); for (const r of table) console.log(r.join('\t'));
check('level 2 sinks rafts, 3 one patrol boat in 10, 4 one destroyer in 10', table[0][1] === 0 && table[1][1] === 1 && table[2][2] === 0.1 && table[3][3] === 0.1);
check('level 10 sinks everything', table[9].slice(1).every(v => v === 1));
if (run('NATURE_ON')) {
  console.log(run(`'towns ' + TOWNS.length + ': ' + TOWNS.map(t => t.name + ' ' + t.houses.length).join(', ')`));
  const ten = run(`(() => { const [x, z] = sea(), s = Hazards.addStorm('hurricane', x, z, 10, { life: 200, k: 1 }); const ids = []; for (const id of ['iowa', 'ward', 'pt', 'spitfire']) { const u = spawn(id, 0, x + rnd(-200, 200), z + rnd(-200, 200)); ids.push(u.id); }
    let top = 0; for (let i = 0; i < 75 * 30; i++) { step(1 / 30); top = Math.max(top, s.fl); for (const u of units) if (ids.includes(u.id) && !u.dead && u.def.domain === 'air') { u.pos.x = s.x; u.pos.z = s.z; } }
    return { left: units.filter(u => ids.includes(u.id) && !u.dead).length, top, over: battleOver, hq: units.filter(u => u.def.model === 'hq').length }; })()`);
  check('a level 10 storm raises the sea 2640 and leaves nothing', ten.left === 0 && ten.top > 2600 && !ten.over, JSON.stringify(ten));
  run(`Hazards.storms.length = 0`);
  for (const k of ['hurricane', 'tornado', 'earthquake', 'tsunami', 'flood', 'wildfire']) check(k + ' runs', run(`(() => { Hazards.wave = Hazards.quake = null; Hazards.floodTo = 0; const ok = Hazards.summon('${k}', 7); go(40); return ok || (TH.id === 'sea' && '${k}' === 'wildfire'); })()`), run(`'units ' + units.length + ' fires ' + fires.length + ' water ' + World.water.toFixed(1)`));
  if (run(`SHOP.Land.length > 0`)) {
    const bites = run(`(() => { const r = {}; Hazards.storms.length = 0; Hazards.quake = Hazards.wave = Hazards.blaze = null; Hazards.floodTo = Hazards.flood = 0; fires.length = 0;
      for (const k of ['garter', 'rattler', 'cobra', 'boa', 'titanoboa', 'xsnake']) { const wet = k === 'titanoboa', [x, z] = wet ? sea(-400) : land(), u = spawn(wet ? 'iowa' : 'jeep', 0, x, z); u.maxHp = u.hp = 5000; u.def = Object.assign({}, u.def, { speed: 0, gun: null, alt: null, aa: null, domain: u.def.domain }); const pl = players[0] || addPlayer(0, { name: 'T' }); pl.unit = u;
        const a = Hazards.put(k, x + 12, z); if (!a) { r[k] = 'no spot'; continue; } a.t = 0; let n = 0, last = u.hp, t0 = 0, gap = 0; for (let i = 0; i < 300 && n < 2; i++) { Hazards.tickBeasts(1 / 30); if (u.hp < last) { n++; if (n === 1) { r[k] = Math.round(last - u.hp); t0 = i; } else gap = (i - t0) / 30; last = u.hp; } } r[k] += ' every ' + gap.toFixed(1) + 's'; Hazards.animals.length = 0; pl.unit = null; units.splice(units.indexOf(u), 1); }
      return r; })()`);
    console.log('snake bites', JSON.stringify(bites));
    check('snake bites take 10, 50, 100, 150, 500, 100', ['garter', 'rattler', 'cobra', 'boa', 'titanoboa', 'xsnake'].map(k => parseInt(bites[k])).join() === '10,50,100,150,500,100');
  }
}
// third and fourth weapons: every vehicle that has them can fire them
const w = run(`(() => { const r = { fired: 0, none: [], kinds: {} }; for (const id in DEFS) { const d = DEFS[id], W = moreWeapons(d); if (!W[0]) continue; const [x, z] = d.domain === 'land' && SHOP.Land.length ? land() : sea(), u = spawn(id, 0, x, z), aim = new THREE.Vector3(x + 200, 5, z);
  for (const n of [3, 4]) { u.cd3 = u.cd4 = 0; if (fireSlot(u, n, aim)) { r.fired++; r.kinds[W[n - 3].label] = (r.kinds[W[n - 3].label] || 0) + 1; } else r.none.push(id + n); } for (let i = 0; i < 2; i++) step(1 / 30); const k = units.indexOf(u); if (k >= 0) units.splice(k, 1); } go(8); return r; })()`);
check('extra weapons fire', w.none.length === 0, JSON.stringify(w));
const hit = run(`(() => { if (!SHOP.Land.length || !DEFS.sherman) return 'skipped'; const [x, z] = land(), a = spawn('sherman', 0, x, z), t = spawn(KIT[1] === 1 ? 'tiger' : 'pershing', 1, x + 300, z); if (!t) return 'skipped'; const hp = t.hp; a.cd3 = 0; fireSlot(a, 3, t.pos.clone(), t); for (let i = 0; i < 240 && !t.dead && t.hp === hp; i++) { t.pos.x = x + 300; step(1 / 30); } return t.hp < hp || t.dead; })()`);
check('a ground missile hits its target', hit === true || hit === 'skipped', hit);
check('no broken positions', run(`units.every(u => isFinite(u.pos.x + u.pos.y + u.pos.z + u.hp))`));
if (run('NATURE_ON')) check('snapshot survives the trip', run(`(() => { const j = JSON.stringify(Hazards.pack()); Hazards.unpack(JSON.parse(j)); return j.length; })()`) > 10);
console.log(bad ? bad + ' FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
