// Plays the story missions with no browser. A simple computer pilot stands in for the player.
// Usage: node tools/storytest.js 1 [idle]     ('idle': the player does nothing, to see how the mission looks after itself)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..');
globalThis.FRONTLINE_FRONT = 'story-' + (process.argv[2] || 1); globalThis.IDLE = process.argv[3] === 'idle';
for (const f of ['js/vendor/three.min.js', 'js/mapdraw.js', 'js/theatres.js', 'js/eras.js', 'js/worldmap.js', 'js/vehicles.js', 'js/missions.js', 'js/front.js', 'js/defs.js', 'js/arsenal.js', 'js/world.js', 'js/sim.js', 'js/hazards.js'])
  vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });
const r = vm.runInThisContext(`(() => {
  const log = []; let deaths = 0, shots = 0; Out.over = w => {}; Out.died = () => deaths++;
  Out.tell = (p, t) => { if (/lost|landed|Ramp/.test(t)) log.push(Math.round(time) + 's   ' + t); };
  setupTeams(); const base = units.length, pl = addPlayer(ALLY, { name: 'Bot' }); Mission.begin(pl);
  let st = -1, dead = 0; const dt = 1 / 30;
  const wet = units.filter(u => u.def.domain === 'land' && sdf(u.pos.x, u.pos.z) < 0).map(u => u.def.name), dry = units.filter(u => u.def.domain === 'sea' && sdf(u.pos.x, u.pos.z) > -20).map(u => u.def.name + ' ' + Math.round(sdf(u.pos.x, u.pos.z)));
  for (let i = 0; i < 30 * 900 && !battleOver; i++) {
    if (Mission.S.stage !== st) { st = Mission.S.stage; log.push(Math.round(time) + 's stage ' + (st + 1) + ' ' + Mission.cur.goal + ' | ' + (pl.unit ? pl.unit.def.name + ' at ' + Math.round(pl.unit.pos.x) + ',' + Math.round(pl.unit.pos.z) + ' ground ' + Math.round(sdf(pl.unit.pos.x, pl.unit.pos.z)) : 'no unit')); }
    const u = pl.unit, c = pl.ctl; c.w = c.a = c.d = c.fire = c.alt = false;
    if (!u || u.dead) { dead += dt; if (dead > 3) { dead = 0; Mission.deaths++; Mission.ride(); } }
    else if (!IDLE) {
      const m = Mission.mark(), p = m ? (m.pos || V().set(m.x, u.pos.y, m.z)) : null;
      if (p) {
        const d = u.pos.distanceTo(p), g = u.def.gun; c.aimPoint.copy(p); if (m.vel) c.aimPoint.addScaledVector(m.vel, d / ((g && g.vel) || 600)); c.aimDir.copy(c.aimPoint).sub(u.pos).normalize(); c.yaw = Math.atan2(c.aimDir.x, c.aimDir.z);
        if (u.def.domain === 'air') { const ag = u.pos.y - Math.max(0, terrainH(u.pos.x, u.pos.z)); if (ag < 45) c.aimDir.y = 0.35; c.w = true; if (m.def && m.def.domain !== 'air' && d < 420) c.alt = true; }
        else { const want = Math.atan2(p.x - u.pos.x, p.z - u.pos.z), e = Math.atan2(Math.sin(want - u.yaw), Math.cos(want - u.yaw)); c.a = e > 0.1; c.d = e < -0.1; c.w = Math.abs(e) < 1.2 && (!m.def || d > (g ? g.range * 0.55 : 60)); c.alt = m.def && d < 300; }
        c.fire = !!(g && m.def && d < g.range);
      }
    }
    step(dt);
    if (i % 900 === 0 && i) { const q = Mission.progress(); log.push(Math.round(time) + 's   progress ' + (q ? q.map(v => typeof v === 'number' ? Math.round(v) : v).join('/') : '-') + ' units ' + units.filter(u => u.team === 0).length + ' v ' + units.filter(u => u.team === 1).length + ' hp ' + (pl.unit ? Math.round(pl.unit.hp) : 0) + ' data ' + JSON.stringify(Mission.S.data).slice(0, 90)); }
  }
  return { title: TH.title, base, wet, dry, log, over: Mission.over, deaths, time: Math.round(time), nan: units.filter(u => !isFinite(u.pos.x + u.pos.y + u.pos.z)).length };
})()`);
console.log(`== ${FRONTLINE_FRONT} ${r.title}: ${JSON.stringify(r.over)} after ${r.time}s, ${r.deaths} deaths, base units ${r.base}, NaN ${r.nan}` + (r.wet.length ? '\n   IN WATER ' + r.wet : '') + (r.dry.length ? '\n   AGROUND ' + r.dry : '') + '\n' + r.log.join('\n'));
