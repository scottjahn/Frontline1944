'use strict';
// ---------- which theatre is being played: TH (loaded after every theatre is defined) ----------
let THEATRE_ID = 'eu', CUSTOM_MAP = null;
// a custom map someone else is hosting an online battle on (handed over by the game server, kept for this tab only)
function netMap(id) {
  try { if (!/[?&]join=/.test(location.search)) return null; const m = JSON.parse(sessionStorage.getItem('frontline1944.netmap')); return m && 'map-' + m.id === id && THEATRES[m.base] ? m : null; } catch (e) { return null; }
}
// Without a browser (the game server) the theatre is set before this file loads: FRONTLINE_FRONT = 'eu' / 'pac' /
// 'mod', or FRONTLINE_MAP = a custom map record from the map builder.
if (typeof FRONTLINE_MAP !== 'undefined' && FRONTLINE_MAP && THEATRES[FRONTLINE_MAP.base]) { CUSTOM_MAP = FRONTLINE_MAP; THEATRE_ID = CUSTOM_MAP.base; }
else if (typeof FRONTLINE_FRONT !== 'undefined' && theatreOf(FRONTLINE_FRONT)) THEATRE_ID = FRONTLINE_FRONT;
else try {
  const q = new URLSearchParams(location.search).get('front'), s = q || localStorage.getItem(FRONT_KEY);
  if (s && s.startsWith('map-')) CUSTOM_MAP = loadMaps().find(m => 'map-' + m.id === s) || netMap(s);
  if (CUSTOM_MAP) THEATRE_ID = CUSTOM_MAP.base;
  else if (s && theatreOf(s)) THEATRE_ID = s;
  if (q && (theatreOf(q) || CUSTOM_MAP)) localStorage.setItem(FRONT_KEY, q);
} catch (e) { }
const TH = CUSTOM_MAP ? customTheatre(CUSTOM_MAP) : theatreOf(THEATRE_ID);
function switchTheatre(id) {
  if (!theatreOf(id) && !(id.startsWith('map-') && loadMaps().some(m => 'map-' + m.id === id))) return;
  try { localStorage.setItem(FRONT_KEY, id); } catch (e) { }
  const q = new URLSearchParams(location.search); q.delete('front'); q.set('front', id);
  location.replace(location.pathname + '?' + q.toString());
}
