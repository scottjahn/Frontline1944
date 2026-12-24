'use strict';
// ---------- Story of the War: the screens (chapter list, briefing, radio, goal, what really happened) ----------
// The missions themselves, and the rules that run them, are in missions.js.
const Story = {
  KEY: 'frontline1944.story', data: { done: [], back: 'eu' }, sayT: 0, showing: false, tries: 0,
  load() { try { const d = JSON.parse(localStorage.getItem(this.KEY)); if (d) this.data = { done: Array.isArray(d.done) ? d.done : [], back: typeof d.back === 'string' ? d.back : 'eu' }; } catch (e) { } },
  save() { try { localStorage.setItem(this.KEY, JSON.stringify(this.data)); } catch (e) { } },
  progress() { this.load(); const n = this.data.done.length; return n >= MISSIONS.length ? 'All eleven missions done' : n ? `${n} of ${MISSIONS.length} missions done` : 'The real events of World War II, 1940–1945'; },
  next() { for (let i = 1; i <= MISSIONS.length; i++) if (!this.data.done.includes(i)) return i; return 0; },
  init() {
    this.load();
    const s = document.createElement('div'); s.className = 'screen'; s.id = 'story'; document.body.append(s);
    if (!TH.story) return;
    document.body.classList.add('story');
    const g = document.createElement('div'); g.id = 'goal'; g.innerHTML = '<div class="lbl"></div><b></b><div class="bar"><i></i></div><span></span>'; $('tl').prepend(g);
    const r = document.createElement('div'); r.id = 'radio'; r.className = 'hud panel'; $('hud').append(r);
    if (Online.code) return;
    let go = false; try { go = sessionStorage.getItem('frontline1944.again') === TH.id; sessionStorage.removeItem('frontline1944.again'); } catch (e) { }
    if (go) this.begin(); else this.brief();
  },
  // ---- screens
  open() { const s = $('story'); s.innerHTML = '<div class="box"></div>'; s.classList.add('on'); s.scrollTop = 0; $('menu').classList.remove('on'); if (document.exitPointerLock) document.exitPointerLock(); return s.firstChild; },
  close() { this.quiet(); $('story').classList.remove('on'); },
  el(tag, cls, box, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; box.append(e); return e; },
  buttons(box, list) { const r = this.el('div', 'row', box); for (const [t, fn, alt] of list) { const b = this.el('button', 'btn' + (alt ? ' alt' : ''), r, t); b.onclick = fn; } return r; },
  list() {
    this.load(); const b = this.open(), next = this.next();
    this.el('h1', '', b, 'Story of the War');
    this.el('div', 'sub', b, 'World War II was the biggest war in history. These eleven missions follow the real events, from the beaches of Dunkirk to the fall of Berlin. After each one, read what really happened. Play them in order, or pick any chapter.');
    const c = this.el('div', 'cards', b);
    MISSIONS.forEach((m, i) => {
      const n = i + 1, done = this.data.done.includes(n), k = this.el('button', 'card' + (n === next ? ' def' : ''), c);
      this.el('div', 'k', k, `Chapter ${n}` + (done ? ' · ✓ done' : n === next ? ' · next' : '')); this.el('div', 't', k, m.title); this.el('div', 'd', k, m.place); this.el('div', 's', k, m.date);
      k.onclick = () => this.play(n);
    });
    this.buttons(b, [[next ? (this.data.done.length ? `Continue: ${MISSIONS[next - 1].title}` : 'Start at the beginning') : 'Play again from the beginning', () => this.play(next || 1)], ['Back', () => this.leave(), 1]]);
  },
  play(n) { this.load(); if (!TH.story) { this.data.back = CUSTOM_MAP ? 'map-' + CUSTOM_MAP.id : TH.id; this.save(); } switchTheatre('story-' + n); },
  leave() { if (!TH.story) { this.close(); $('menu').classList.add('on'); return; } this.load(); switchTheatre(theatreOf(this.data.back) || this.data.back.startsWith('map-') && loadMaps().some(m => 'map-' + m.id === this.data.back) ? this.data.back : 'eu'); },
  head(b, m) { this.el('div', 'chap', b, `Chapter ${TH.story} of ${MISSIONS.length}`); this.el('h1', '', b, m.title); this.el('div', 'when', b, `${m.date} · ${m.place}`); },
  brief() {
    const m = MISSIONS[TH.story - 1], b = this.open(); b.classList.add('page'); this.head(b, m);
    for (const p of m.brief) this.el('p', '', b, p);
    const g = this.el('ol', 'goals', b); for (const s of m.stages) this.el('li', '', g, s.goal.replace(' (Space)', ''));
    this.buttons(b, [['Begin', () => this.begin()], ['All chapters', () => this.list(), 1]]); this.reader(b, m.brief);
    this.el('div', 'note', b, 'The battles, dates and numbers are real. The radio voices and the size of each fight have been made up for the game.');
  },
  reader(b, text) {
    if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return;
    const k = document.createElement('button'); k.className = 'btn alt'; k.textContent = '🔊 Read it to me'; b.querySelector('.row').append(k);
    k.onclick = () => { if (this.reading) { this.quiet(); return; } this.reading = k; k.textContent = '■ Stop reading'; text.forEach((t, i) => { const u = new SpeechSynthesisUtterance(t); u.lang = 'en-US'; u.rate = 0.95; if (i === text.length - 1) u.onend = () => { if (this.reading === k) this.quiet(); }; speechSynthesis.speak(u); }); };
  },
  quiet() { if (!this.reading) return; this.reading.textContent = '🔊 Read it to me'; this.reading = null; speechSynthesis.cancel(); },
  begin() {
    this.close(); Mission.begin(me); state = 'playing'; $('hud').style.display = 'block';
    showBanner(TH.title, MISSIONS[TH.story - 1].date); lockPointer(); this.sayT = 2.2;
  },
  // M or Map: a pause. After a loss it puts the player straight into the next vehicle instead.
  pause() {
    if (state === 'dead') { Mission.deaths++; Mission.ride(); state = 'playing'; showMsg('Back into the fight: ' + me.unit.def.name, 'good'); return; }
    input.fire = false; input.zoom = false; const m = MISSIONS[TH.story - 1], b = this.open(); b.classList.add('page'); this.head(b, m);
    const g = this.el('ol', 'goals', b); m.stages.forEach((s, i) => this.el('li', i < Mission.S.stage ? 'done' : i === Mission.S.stage ? 'now' : '', g, s.goal));
    this.buttons(b, [['Back to the mission', () => this.resume()], ['Start the mission again', () => this.again(), 1], ['Leave the mission', () => this.leave(), 1]]);
    this.el('div', 'note', b, 'The mission is paused.');
  },
  resume() { this.close(); if (state === 'map') { state = 'playing'; lockPointer(); } },
  again() { try { sessionStorage.setItem('frontline1944.again', TH.id); } catch (e) { } location.reload(); },
  over() {
    const o = Mission.over || { won: false, why: '' }, n = TH.story, m = MISSIONS[n - 1]; if (state === 'over') return; state = 'over'; input.fire = false; $('menu').classList.remove('on');
    const first = o.won && !this.data.done.includes(n); if (first) { this.data.done.push(n); this.save(); }
    const pay = o.won ? (first ? 1000 : 300) : 100, st = me.stats; Account.reward({ credits: pay + st.killCr, kills: st.kills, win: o.won, campaignWon: false, owners: null });
    showBanner(o.won ? 'Mission complete' : 'Mission failed', o.won ? '' : o.why); if (o.won && Mission.S.data.flag) this.raiseFlag();
    setTimeout(() => {
      if (document.exitPointerLock) document.exitPointerLock(); const b = this.open(); b.classList.add('page'); this.head(b, m);
      if (o.won) { this.el('h2', '', b, 'What really happened'); for (const p of m.after) this.el('p', '', b, p); }
      else { this.el('h2', '', b, 'Mission failed'); this.el('p', '', b, o.why + ' It was a close-run thing in the real war too. Have another go.'); }
      const more = n < MISSIONS.length;
      this.buttons(b, o.won ? [[more ? `Next: ${MISSIONS[n].title}` : 'Back to all chapters', () => more ? this.play(n + 1) : this.list()], ['Play it again', () => this.again(), 1], ['Leave', () => this.leave(), 1]] : [['Try again', () => this.again()], ['All chapters', () => this.list(), 1]]);
      if (o.won) this.reader(b, m.after); this.el('div', 'note', b, `+${(pay + st.killCr).toLocaleString()} credits` + (o.won && !more ? ' · You have finished the Story of the War.' : ''));
    }, o.won ? (Mission.S.data.flag ? 7500 : 4500) : 2500);
  },
  // the Stars and Stripes on Mount Suribachi
  raiseFlag() {
    const t = Mission.S.data.top, y = terrainH(t.x, t.z), g = new THREE.Group(), cv = document.createElement('canvas'); cv.width = 190; cv.height = 100; const c = cv.getContext('2d');
    for (let i = 0; i < 13; i++) { c.fillStyle = i % 2 ? '#f4f1ea' : '#b22234'; c.fillRect(0, i * 100 / 13, 190, 100 / 13 + 1); } c.fillStyle = '#3c3b6e'; c.fillRect(0, 0, 76, 54); c.fillStyle = '#fff'; for (let r = 0; r < 6; r++) for (let k = 0; k < 8; k++) c.fillRect(6 + k * 8.6, 6 + r * 8, 3, 3);     // 48 stars in 1945
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 26, 6), new THREE.MeshLambertMaterial({ color: 0x9a958a })); pole.position.y = 13;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(15, 8, 8, 1), new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(cv), side: THREE.DoubleSide })), p = fl.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) + 7.5) * 0.7) * 0.7); fl.geometry.computeVertexNormals(); fl.position.set(7.6, 21.5, 0);
    g.add(pole, fl); g.position.set(t.x, y, t.z); g.rotation.y = 0.5; scene.add(g); this.view = [t.x + 30, y + 17, t.z + 52, t.x + 4, y + 14, t.z];
  },
  // ---- during the mission
  hud() {
    if (!Mission.S) return; const s = Mission.cur, p = Mission.progress(), g = $('goal'), q = g.children;
    q[0].textContent = `${TH.title} · ${Mission.S.stage + 1} of ${Mission.m.stages.length}`; q[1].textContent = s.goal; q[2].style.display = p ? '' : 'none';
    if (p) q[2].firstChild.style.width = Math.max(0, Math.min(100, p[0] / p[1] * 100)) + '%';
    q[3].textContent = !p ? (s.reach ? 'Go to the marker' : '') : p[2] === 's' ? `${Math.max(0, Math.ceil(p[1] - p[0]))} seconds to go` : p[2] === '%' ? `${Math.max(0, p[0])}%` : `${p[0]} of ${p[1]}`;
  },
  frame(dt) {                              // the radio: one line at a time, long enough to read
    if (!Mission.S || (state !== 'playing' && state !== 'dead' && state !== 'over')) return; this.sayT -= dt; const r = $('radio');
    if (this.sayT > 0) return;
    if (Mission.lines.length) { const l = Mission.lines.shift(); r.innerHTML = '<div class="lbl"></div><div></div>'; r.firstChild.textContent = l[0]; r.lastChild.textContent = l[1]; r.classList.add('on'); this.sayT = 2.2 + l[1].length * 0.055; }
    else { r.classList.remove('on'); this.sayT = 0.3; }
  },
  // the amber marker on the goal: over it when it is on screen, an arrow at the edge when it isn't
  draw(c, w, h) {
    if (!Mission.S || !me.unit) return; const m = Mission.mark(); if (!m) return; const pos = m.pos || m, y = m.pos ? m.pos.y + (m.def.len ? m.def.beam * 1.8 : m.def.radius) + 6 : terrainH(m.x, m.z) + 30;
    T1.set(pos.x, y, pos.z); const d = Math.hypot(pos.x - me.unit.pos.x, pos.z - me.unit.pos.z); T1.applyMatrix4(camera.matrixWorldInverse); const back = T1.z > 0; T1.applyMatrix4(camera.projectionMatrix);
    let x = T1.x, v = T1.y; if (back) { x = -x; v = -1; } const off = back || Math.abs(x) > 0.92 || Math.abs(v) > 0.82; if (off) { const k = Math.max(Math.abs(x) / 0.92, Math.abs(v) / 0.72, 0.001); x /= k; v /= k; }
    const sx = (x + 1) / 2 * w, sy = (1 - v) / 2 * h; c.save(); c.translate(sx, sy); c.fillStyle = '#f2c14e'; c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 2; c.save(); if (off) c.rotate(Math.atan2(-v * h, x * w) - Math.PI / 2);
    c.beginPath(); c.moveTo(0, off ? 14 : 0); c.lineTo(-10, off ? -4 : -16); c.lineTo(0, off ? 0 : -12); c.lineTo(10, off ? -4 : -16); c.closePath(); c.stroke(); c.fill(); c.restore();
    c.font = '700 12px "Trebuchet MS",sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; const t = d * 3 > 2640 ? (d * 3 / 5280).toFixed(1) + ' mi' : Math.round(d * 3 / 10) * 10 + ' ft'; c.strokeText(t, 0, -22); c.fillText(t, 0, -22); c.restore();
  }
};
