'use strict';
// ---------- the World War: a map of the whole world, every country for itself ----------
// Plays by the Warlords rules (everyone against everyone, most score wins) on the biggest battlefield in the game: 1.6 times
// as wide and as deep as the others. Sixteen countries field armies: the one you choose and fifteen more. Every other country is a
// place to conquer. Bases, airfields and harbours are worked out from the coastlines, so any country can be played.
const COUNTRY_KEY = 'frontline1944.country', WORLD_K = 1.6;
const WORLD_BOX = { lon0: -170, lon1: 190, lat0: -58, lat1: 78 };
// id, name, adjective, longitude, latitude, vehicles (0 Allied, 1 Axis)
const COUNTRIES = [
  ['us', 'United States', 'American', -92, 38.5, 0], ['ca', 'Canada', 'Canadian', -104, 54, 0], ['mx', 'Mexico', 'Mexican', -102.5, 23.5, 0], ['gt', 'Guatemala', 'Guatemalan', -89.5, 15.6, 0], ['cu', 'Cuba', 'Cuban', -79, 21.6, 1], ['pa', 'Panama', 'Panamanian', -82, 8.6, 0],
  ['co', 'Colombia', 'Colombian', -73, 5, 0], ['ve', 'Venezuela', 'Venezuelan', -65, 7.5, 1], ['pe', 'Peru', 'Peruvian', -74.5, -10.5, 1], ['bo', 'Bolivia', 'Bolivian', -65, -17, 0], ['br', 'Brazil', 'Brazilian', -47, -14, 0], ['cl', 'Chile', 'Chilean', -71, -35, 1], ['ar', 'Argentina', 'Argentine', -64, -35, 1],
  ['is', 'Iceland', 'Icelandic', -18.8, 65, 0], ['gb', 'United Kingdom', 'British', -1.8, 53, 0], ['ie', 'Ireland', 'Irish', -8, 53.2, 0], ['no', 'Norway', 'Norwegian', 9.5, 61.5, 0], ['se', 'Sweden', 'Swedish', 16, 64, 0], ['fi', 'Finland', 'Finnish', 27, 63.5, 1],
  ['fr', 'France', 'French', 2.5, 47, 0], ['es', 'Spain', 'Spanish', -4, 40, 1], ['de', 'Germany', 'German', 10.5, 51, 1], ['it', 'Italy', 'Italian', 12, 43.4, 1], ['pl', 'Poland', 'Polish', 20, 52, 0], ['ua', 'Ukraine', 'Ukrainian', 31, 49.5, 0], ['ro', 'Romania', 'Romanian', 24, 45.8, 1], ['gr', 'Greece', 'Greek', 22.3, 39.5, 0], ['tr', 'Turkey', 'Turkish', 33.5, 39, 1],
  ['ru', 'Russia', 'Russian', 46, 56, 0], ['kz', 'Kazakhstan', 'Kazakh', 68, 48.5, 1], ['uz', 'Uzbekistan', 'Uzbek', 63, 41, 1], ['mn', 'Mongolia', 'Mongolian', 103, 46.5, 0], ['cn', 'China', 'Chinese', 110, 33, 1], ['kr', 'South Korea', 'Korean', 128, 36.4, 0], ['jp', 'Japan', 'Japanese', 138, 36, 1],
  ['ma', 'Morocco', 'Moroccan', -6.5, 32, 0], ['dz', 'Algeria', 'Algerian', 3, 30, 1], ['ly', 'Libya', 'Libyan', 17.5, 27, 1], ['eg', 'Egypt', 'Egyptian', 29.5, 27, 0], ['ml', 'Mali', 'Malian', -4, 17, 0], ['ng', 'Nigeria', 'Nigerian', 8, 9.5, 0], ['td', 'Chad', 'Chadian', 18.5, 15, 0], ['sd', 'Sudan', 'Sudanese', 30, 15, 1], ['et', 'Ethiopia', 'Ethiopian', 39.5, 8.5, 0], ['so', 'Somalia', 'Somali', 45.5, 5, 1],
  ['ke', 'Kenya', 'Kenyan', 37.5, 0.5, 0], ['cd', 'Congo', 'Congolese', 23, -3, 0], ['ao', 'Angola', 'Angolan', 17.5, -12, 1], ['tz', 'Tanzania', 'Tanzanian', 34.5, -6.5, 0], ['mz', 'Mozambique', 'Mozambican', 36.5, -15.5, 1], ['za', 'South Africa', 'South African', 24, -30.5, 0], ['mg', 'Madagascar', 'Malagasy', 46.8, -19.5, 1],
  ['sa', 'Saudi Arabia', 'Saudi', 45, 24, 1], ['ye', 'Yemen', 'Yemeni', 48, 15.8, 1], ['iq', 'Iraq', 'Iraqi', 43, 33, 1], ['ir', 'Iran', 'Iranian', 55, 32.5, 1], ['af', 'Afghanistan', 'Afghan', 66, 34.2, 1], ['pk', 'Pakistan', 'Pakistani', 69, 28.5, 0], ['in', 'India', 'Indian', 78, 20.5, 0], ['lk', 'Sri Lanka', 'Sri Lankan', 80.7, 7.6, 0],
  ['mm', 'Myanmar', 'Burmese', 96, 21.5, 0], ['th', 'Thailand', 'Thai', 101.5, 16.3, 1], ['vn', 'Vietnam', 'Vietnamese', 107.3, 14, 1], ['my', 'Malaysia', 'Malaysian', 113.5, 2.3, 0], ['id', 'Indonesia', 'Indonesian', 102.5, -1.5, 1], ['ph', 'Philippines', 'Filipino', 121.3, 15.8, 0], ['pg', 'Papua New Guinea', 'Papuan', 143, -6.2, 0],
  ['au', 'Australia', 'Australian', 145, -27, 0], ['nz', 'New Zealand', 'New Zealander', 175.5, -38.6, 0]
];
// big countries have more than one place to take
const PROVINCES = [['California', -117.5, 37.5], ['New York', -77.5, 42], ['Alaska', -152, 65], ['Quebec', -72, 52], ['Greenland', -42, 69], ['Amazon', -60, -5], ['Patagonia', -69.5, -46], ['Urals', 60, 60], ['Siberia', 88, 62], ['Yakutia', 122, 63], ['Kamchatka', 168, 65.5], ['Tibet', 90, 32.5], ['Manchuria', 125, 46], ['Western Australia', 121, -26], ['Borneo', 114, -1]];
const OCEANS = [['North Atlantic', -38, 48], ['Sargasso Sea', -56, 31], ['Caribbean Sea', -74, 15], ['Mid Atlantic', -30, 8], ['South Atlantic', -14, -22], ['Southern Ocean', 5, -48], ['Norwegian Sea', -1, 68], ['Arabian Sea', 63, 15], ['Indian Ocean', 75, -18], ['Bay of Bengal', 88, 13], ['South China Sea', 114, 14], ['Coral Sea', 158, -18], ['Philippine Sea', 136, 20], ['North Pacific', 168, 42], ['Bering Sea', 177, 57], ['Gulf of Alaska', -144, 50], ['Hawaii', -156, 20], ['South Pacific', -125, -18], ['Cape Horn', -88, -48], ['Tasman Sea', 163, -38]];
// the countries that field the other armies, the most important first (any too close to one already in the war stays out of it)
const POWERS = ['us', 'ru', 'cn', 'br', 'in', 'gb', 'au', 'za', 'jp', 'eg', 'de', 'ca', 'ar', 'ng', 'mx', 'sa', 'id', 'kz', 'es', 'ir', 'tr', 'fr', 'pe', 'et', 'th', 'dz', 'se', 'cd', 'mn', 'nz', 've', 'ao', 'ph', 'is', 'pg', 'mg'];
const WORLD_LAND = [
  [[-168, 66], [-162, 70], [-156, 71.3], [-141, 69.7], [-128, 70], [-115, 68], [-108, 68], [-95, 68], [-94, 72], [-88, 70], [-82, 69.5], [-81, 67.5], [-87, 66], [-94, 61], [-94.5, 58.7], [-88, 56.5], [-82.3, 55], [-82, 52.5], [-79.5, 51.3], [-79, 54.5], [-77, 57], [-78, 62.3], [-73, 62], [-69.5, 59], [-65, 60], [-61.5, 56.5], [-56, 52.5], [-60, 50.2], [-66.5, 50.2], [-70, 47.5], [-65, 49], [-64.5, 46.5], [-61, 46], [-65.5, 43.6], [-67, 44.8], [-70.5, 43.3], [-70, 41.7], [-74, 40.5], [-75.8, 37], [-76, 35], [-81, 31.5], [-80.2, 26], [-81.2, 25.2], [-82.7, 28], [-84.2, 30], [-89.5, 29.5], [-94.5, 29.5], [-97.3, 27.5], [-97.7, 22.5], [-95.5, 18.5], [-91, 18.6], [-90.3, 21], [-87, 21.4], [-88, 18], [-88.5, 15.8], [-83.3, 15], [-83.7, 11], [-81.5, 9], [-79.5, 9.6], [-77.3, 8.5], [-78, 7.2], [-80.5, 7.3], [-83, 8.3], [-85.7, 10.2], [-87.5, 13], [-92, 14.5], [-96, 15.8], [-101, 17.5], [-105.5, 20], [-106.5, 23.5], [-109.5, 26.5], [-112.5, 30], [-114.7, 31.6], [-113, 28], [-110, 23.5], [-112, 25], [-115, 28.5], [-117.2, 32.7], [-120.6, 34.6], [-122.5, 37.7], [-124.3, 40.5], [-124, 46], [-123, 49], [-128, 51], [-130.5, 55], [-135, 58.5], [-140, 59.8], [-148, 60.5], [-152, 59.2], [-156, 57.5], [-163, 54.8], [-158, 58.5], [-162, 59], [-165, 62], [-161, 64.5]],
  [[-73, 78], [-67, 76], [-58, 75.5], [-54, 71], [-53, 67], [-49, 61.5], [-44, 60], [-40, 65], [-25, 69.5], [-20, 74], [-20, 78]], [[-80, 73.5], [-72, 71], [-62, 66.5], [-66, 62.5], [-73, 64.5], [-73, 68], [-88, 71], [-88, 73.5]], [[-117, 73], [-105, 73], [-102, 69.5], [-115, 69.5]], [[-90, 78], [-78, 78], [-80, 76], [-95, 75.5]],
  [[-59, 47.6], [-53, 46.7], [-53, 49.5], [-56, 51.5]], [[-85, 22], [-80, 23.2], [-74.5, 20.2], [-78, 20]], [[-74.3, 18.4], [-72, 20], [-68.5, 18.7], [-71, 17.8]],
  [[-77.3, 8.5], [-75.5, 10.8], [-71.5, 12.2], [-68, 11], [-62, 10.7], [-57, 6], [-51.5, 4.5], [-50, 0.5], [-44.5, -2.5], [-39, -3], [-35.2, -5.5], [-35, -9], [-39, -13.5], [-39.5, -19], [-41.5, -22.5], [-46.5, -24], [-48.7, -27.5], [-52, -32.5], [-55, -35], [-58, -34.2], [-57, -37.5], [-62, -39], [-65, -41.5], [-64.5, -43.5], [-67.5, -46.5], [-66, -48], [-69, -51.5], [-67, -54.8], [-71.5, -54], [-75, -50], [-74, -43], [-73.5, -37], [-71.5, -30], [-70.2, -18.5], [-76, -14], [-79.5, -8], [-81.2, -5], [-80, -2.5], [-80, 1], [-77.5, 4], [-77.5, 7.2]],
  [[-6, 35.2], [-2, 34.7], [3, 36.6], [10.5, 37], [11, 33.5], [15.5, 31.8], [20, 31.5], [23, 32.3], [29, 30.7], [32.5, 31], [34.5, 31.2], [34.8, 29.5], [33.8, 27.8], [32.6, 29.5], [34.5, 26], [37, 21], [38.5, 18], [43, 12.5], [43.5, 11.4], [51, 11.8], [48, 5], [41.5, -2], [39, -6], [40.6, -12], [40.5, -15.5], [35, -20.5], [35.4, -24], [32.7, -27], [30.5, -31], [26, -34], [19, -34.6], [18, -32], [15, -26.5], [12, -17.5], [13.8, -11], [12, -5], [9, -1], [9.7, 3.8], [5.5, 4.5], [3, 6.4], [-3, 5], [-7.7, 4.5], [-13, 8.5], [-17, 14], [-16.5, 20], [-17, 21.5], [-13, 27.8], [-9.8, 30.5], [-9, 33]],
  [[49.3, -12.3], [50.3, -15.8], [47, -25], [44, -25], [43.5, -22], [44.5, -16.5]],
  [[-9, 37], [-9.3, 39], [-8.7, 43.2], [-1.8, 43.4], [-1.2, 45.5], [-4.7, 48], [-1.5, 48.7], [-1.3, 49.7], [2, 51], [4.5, 52.5], [8.5, 53.8], [8.2, 57], [10.5, 57.7], [10.8, 54.3], [14, 54], [18.5, 54.8], [21, 55.5], [21.5, 57.5], [24.3, 57.5], [23.6, 59.3], [30, 59.8], [28, 60.6], [22.5, 60], [21.5, 61.5], [25.3, 65], [22, 65.7], [17.5, 61.5], [18.5, 60], [16.5, 57], [14.3, 55.5], [12.7, 56], [11, 59], [8, 58.1], [5.3, 59], [5, 62], [12, 66], [18, 69.5], [25.7, 71], [31, 70], [41, 67.5], [40, 66.3], [33, 66.7], [37, 64], [40.5, 64.7], [44, 66], [46, 68], [54, 68.5], [60, 69], [68, 68.5], [67, 72.5], [73, 71.5], [73, 67.5], [80, 72.5], [95, 76], [104, 77.5], [113, 74], [128, 72.5], [140, 72.5], [160, 69.8], [171, 69.5], [180, 68.8], [189.5, 66], [180, 64.5], [178, 62.3], [170.5, 60], [164, 59.8], [162.5, 56], [157, 51], [156, 57], [163, 61.5], [155, 59.3], [143, 59.3], [135.5, 54.6], [141, 53], [140.3, 48.5], [135, 43.5], [130.7, 42.3], [127.7, 39.5], [129.4, 36.8], [129, 35.2], [126.5, 34.4], [126.5, 37.5], [125, 39.5], [121.5, 39], [121.5, 40.8], [117.8, 39], [122.3, 37.2], [119.3, 35], [121.8, 31.5], [121.5, 28.5], [118, 24.5], [113.5, 22.3], [110, 21], [108, 21.6], [105.8, 19], [109.2, 13], [107, 10.4], [104.9, 8.7], [104.8, 10.4], [102.5, 12], [100.7, 13.4], [99.3, 10.5], [100.5, 7], [103.3, 4], [104.2, 1.4], [101.3, 2.8], [100.3, 6], [98.3, 8], [98.6, 12], [97.5, 16.5], [94.3, 16], [94.3, 18.5], [91.8, 22.4], [88, 21.7], [86.7, 20], [82.3, 16.6], [80.2, 15], [79.8, 10.5], [77.6, 8], [76, 11], [73, 17.5], [72.7, 21], [70, 20.8], [69, 22.5], [66.8, 25], [61.5, 25.1], [57, 26.8], [51.5, 27.9], [50, 30], [48, 29.8], [50.2, 26.5], [51.5, 24.5], [54, 24.2], [56.3, 26], [56.8, 24.2], [59.8, 22.4], [55, 17], [52, 15.5], [45, 12.7], [43.2, 13], [42.5, 16.5], [39, 21.3], [37, 25], [34.9, 29], [34.3, 31.3], [35.8, 35.5], [36, 36.8], [32.5, 36.1], [30.5, 36.6], [27.5, 37], [26.5, 39.5], [30, 40.9], [26, 40.7], [23.5, 40.3], [24, 38], [22.5, 36.6], [21, 38.8], [19.4, 41.5], [15.5, 43.6], [13.7, 45.5], [12.4, 44.8], [13.6, 43.5], [16, 41.7], [18.4, 40], [16.6, 39.5], [16, 38], [15.5, 40], [12.3, 41.8], [10.3, 43], [8.8, 44.3], [6, 43.1], [3.2, 43.2], [3, 41.8], [0, 39.5], [-0.5, 38], [-2.2, 36.8], [-5.5, 36.1], [-7, 37.1]],
  [[-5.5, 50], [0.5, 50.8], [1.7, 52.6], [0, 53.5], [-2, 56], [-1.8, 57.6], [-5, 58.6], [-6, 56.5], [-3, 54.5], [-4.8, 53.2], [-3, 51.5]], [[-10, 51.7], [-6.3, 52.2], [-6, 54.5], [-8.5, 55.2], [-10, 54]], [[-24, 65.5], [-22.5, 64], [-18.5, 63.4], [-13.7, 65], [-16, 66.5]], [[12, 78], [12, 77], [17, 76.7], [20, 78]], [[52, 71], [56, 70.7], [60, 74], [68, 76.8], [62, 76.3]],
  [[131, 34], [135.5, 33.6], [140.5, 35.4], [142, 39.5], [141, 41.4], [140, 40], [137, 37], [133, 35.6]], [[140, 42], [143.3, 42], [145.5, 43.3], [142, 45.4]], [[129.8, 33], [130.7, 31], [132, 33], [131, 34]], [[142, 46], [143.5, 49.5], [143, 54.2], [142, 53]], [[120.2, 23], [121, 22], [121.9, 25]],
  [[120.3, 16], [122.2, 18.5], [124, 13], [120.8, 13.8]], [[122, 7], [126.3, 6], [125.8, 9.8]], [[95.3, 5.6], [98.3, 4], [104, -2], [105.8, -5.8], [102, -4], [98.8, 1.5]], [[105.2, -6.8], [108.5, -6.5], [114.4, -7.8], [114.3, -8.7], [108, -7.9]], [[109, 1.5], [111.5, 2.5], [116.5, 7], [119, 5], [117.8, 1], [116, -4], [111, -3], [109.5, -0.5]], [[119.5, -5.5], [120, 0.5], [125, 1.5], [121, -1], [122.5, -4.5]],
  [[131, -1], [135, -3.3], [138, -1.7], [145, -4.2], [150.8, -10.5], [146.5, -8.8], [143, -9.2], [138, -8.3], [135, -4.5], [132, -4]], [[79.8, 8], [80.5, 6], [81.9, 7.3], [80.2, 9.7]],
  [[114, -22], [122, -18], [126, -14], [130, -12], [132.5, -11.5], [136.8, -12.2], [135.5, -15], [140, -17.6], [142.5, -10.8], [145.5, -15], [149, -20.5], [153, -25.5], [153, -31], [150, -37.3], [146.3, -39], [140.5, -38], [138, -35], [135.5, -34.7], [131, -31.5], [124, -33.3], [118, -35], [115, -34.3], [115.5, -31], [113.5, -26]], [[144.7, -40.8], [148.3, -41], [147, -43.6]], [[172.7, -34.5], [178.5, -37.7], [175.3, -41.5], [174, -39]], [[173, -40.7], [174, -42], [170.5, -46], [166.5, -46], [170, -43]]
];
function countryPick() { try { const k = localStorage.getItem(COUNTRY_KEY); return COUNTRIES.some(c => c[0] === k) ? k : 'us'; } catch (e) { return 'us'; } }
function worldTheatre(pick) {
  const B = WORLD_BOX, HX = 7000 * WORLD_K, HZ = 3750 * WORLD_K, N = 16, XZ = (lon, lat) => [((lon - B.lon0) / 360 * 2 - 1) * HX, ((B.lat1 - lat) / 136 * 2 - 1) * HZ];
  const Q = (x, z) => [+((x / HX + 1) * 180 + B.lon0).toFixed(3), +(B.lat1 - (z / HZ + 1) * 68).toFixed(3)], hyp = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const polys = WORLD_LAND.map(p => p.map(q => XZ(q[0], q[1])));
  const lakes = [[31, 43.6, 170], [34, 43, 190], [37.5, 43, 170], [51, 43.8, 170], [51, 40, 150], [51, 37.8, 110], [-88, 47.6, 120], [-87, 43.5, 100], [-82, 44.7, 110], [33, -1, 90]].map(l => ['water', ...l]);
  // the narrows are drawn wider than they are, so ships can get through: Gibraltar, Hudson Strait, the Baltic, Hormuz, the Red Sea, the Channel
  const narrows = [].concat(stampLine('water', [[-9.5, 35.4], [-2, 35.8]], 150, 4), stampLine('water', [[-81, 63.2], [-72, 63.2], [-63, 61.2]], 165, 4), stampLine('water', [[7.5, 58], [10.8, 57.2], [12.3, 55.3], [15.5, 55.3], [19, 57]], 120, 4), stampLine('water', [[51, 27.5], [56.3, 26.3], [58.5, 25]], 120, 4), stampLine('water', [[35, 27.5], [38.2, 21], [41.3, 15], [43.6, 12.2], [47, 12]], 130, 4), stampLine('water', [[-5, 49.3], [-1, 50.2], [2, 51.3], [3, 53]], 105, 4));
  const wet = lakes.concat(narrows).map(w => [...XZ(w[1], w[2]), w[3]]);
  const land = (x, z) => { for (const w of wet) if (Math.hypot(w[0] - x, w[1] - z) < w[2]) return false; for (const p of polys) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; if (c) return true; } return false; };
  const dry = (x, z, r) => { let n = land(x, z) ? 1 : 0; for (let k = 0; k < 8; k++) if (land(x + Math.cos(k * 0.785) * r, z + Math.sin(k * 0.785) * r)) n++; return n / 9; };
  const edge = (x, z, m) => Math.abs(x) < HX - m && Math.abs(z) < HZ - m;
  // who is in the war
  const by = id => COUNTRIES.find(c => c[0] === id), city = c => XZ(c[3], c[4]), armies = [by(pick) || by('us')];
  for (const gap of [800, 620, 450]) for (const id of POWERS) { const c = by(id); if (armies.length < N && !armies.includes(c) && armies.every(a => hyp(city(a), city(c)) > gap)) armies.push(c); }
  const spots = COUNTRIES.map(city).concat(PROVINCES.map(p => XZ(p[1], p[2]))), used = [], T = [...Array(N).keys()], bases = [], base = [], airport = [], home = [], waters = [], stamps = [];
  const crowd = (x, z, r, skip) => { let s = 0; for (const p of spots) if (p !== skip) s += Math.max(0, r - Math.hypot(p[0] - x, p[1] - z)); for (const p of used) s += Math.max(0, r * 1.5 - Math.hypot(p[0] - x, p[1] - z)) * 1.5; return s / r; };
  const best = (list, f) => { let b = null, bs = Infinity; for (const q of list) { const s = f(q); if (s < bs) { bs = s; b = q; } } return b; };
  const ring = (c, rs, n) => { const o = []; for (const r of rs) for (let k = 0; k < n; k++) o.push([c[0] + Math.cos(k / n * 6.2832) * r, c[1] + Math.sin(k / n * 6.2832) * r]); return o; };
  const over = (p, q) => { let n = 0; for (let k = 1; k < 10; k++) if (!land(p[0] + (q[0] - p[0]) * k / 10, p[1] + (q[1] - p[1]) * k / 10)) n++; return n / 9; };      // how much of the way is water
  const ground = (p, r) => stamps.push(['land', ...Q(p[0], p[1]), r + 40]);
  for (const t of T) {
    const c = city(armies[t]), me = spots[COUNTRIES.indexOf(armies[t])];
    const b = best(ring(c, [330, 420, 500, 620], 24), q => edge(q[0], q[1], 500) ? (1 - dry(q[0], q[1], 240)) * 2 + over(c, q) * 5 + crowd(q[0], q[1], 430, me) : 99); used.push(b);
    const a = best(ring(b, [390, 440, 520], 24), q => edge(q[0], q[1], 420) ? (1 - dry(q[0], q[1], 230)) * 2.5 + over(b, q) * 3 + crowd(q[0], q[1], 400, me) + Math.max(0, 480 - hyp(q, c)) / 200 : 99); used.push(a);
    const d = best(ring(b, [330], 16), q => (1 - dry(q[0], q[1], 90)) * 3 + Math.max(0, 420 - hyp(q, a)) / 100 + Math.max(0, 260 - hyp(q, c)) / 100);
    ground(b, 270); ground(a, 270); ground(d, 110);
    bases.push(b); base.push(Q(...b)); airport.push(Q(...a));
    home.push({ depot: Q(...d), airDepot: Q(Math.max(200 - HX, Math.min(HX - 200, a[0] + (a[0] > b[0] ? 900 : -900))), a[1]) });
  }
  for (const p of spots) if (dry(p[0], p[1], 190) < 1) stamps.push(['land', ...Q(p[0], p[1]), 215]);
  // the sea as ships see it, now that the bases are on the map: squares well clear of land that join up with the open ocean
  const GW = 448, GH = 240, GC = HX * 2 / GW, grid = rasterLand(GW, GH, WORLD_LAND, lakes.concat(narrows, stamps), (lon, lat) => { const q = XZ(lon, lat); return [(q[0] + HX) / GC, (q[1] + HZ) / GC]; }, 1 / GC), clear = new Uint8Array(GW * GH), open = new Uint8Array(GW * GH);
  for (let j = 3; j < GH - 3; j++) for (let i = 3; i < GW - 3; i++) { let ok = 1; for (let y = -2; y <= 2 && ok; y++) for (let x = -2; x <= 2; x++) if (grid[(j + y) * GW + i + x]) { ok = 0; break; } clear[j * GW + i] = ok; }
  const cell = (x, z) => Math.max(0, Math.min(GH - 1, Math.floor((z + HZ) / GC))) * GW + Math.max(0, Math.min(GW - 1, Math.floor((x + HX) / GC))), st = [cell(...XZ(-25, -30))]; open[st[0]] = 1;
  while (st.length) { const c = st.pop(); for (const n of [c - 1, c + 1, c - GW, c + GW]) if (clear[n] && !open[n]) { open[n] = 1; st.push(n); } }
  for (const t of T) {                      // each harbour: the nearest coast with open sea in front of it
    const b = bases[t], dirs = []; for (let k = 0; k < 32; k++) {
      const q = [Math.cos(k * Math.PI / 16), Math.sin(k * Math.PI / 16)], X = r => b[0] + q[0] * r, Z = r => b[1] + q[1] * r; let r = 250, sea = 0;
      while (r < 6000 && grid[cell(X(r), Z(r))]) r += 20;
      while (sea < 800 && !grid[cell(X(r + sea), Z(r + sea))] && edge(X(r + sea), Z(r + sea), 150)) sea += 40;
      const at = [X(r), Z(r)], reach = open[cell(X(r + 280), Z(r + 280))]; dirs.push({ q, r, sea, s: r + (800 - sea) + (reach ? 0 : 20000) + used.reduce((n, p) => n + (p !== b && hyp(p, at) < 420 ? 900 : 0), 0) });
    }
    const h = best(dirs, o => o.s), at = r => [b[0] + h.q[0] * r, b[1] + h.q[1] * r]; let far = Math.max(280, h.sea - 120); while (far > 280 && !open[cell(...at(h.r + far))]) far -= 40;
    Object.assign(home[t], { dockFrom: Q(...at(Math.max(230, h.r - 120))), dockDir: h.q, dockYaw: Math.atan2(h.q[0], h.q[1]), seaFar: Q(...at(h.r + far)) });
    waters.push(at(h.r + Math.min(far, 560)));
  }
  // places to take: every country, its provinces, a stretch of sea off each army's harbour, and the oceans
  const pts = [], add = (name, xz, o) => { pts.push(Object.assign({ name, xz, p: Q(...xz), from: [] }, o)); };
  for (const c of COUNTRIES) { const t = armies.indexOf(c); add(c[1], city(c), t >= 0 ? { home: t } : {}); }
  for (const p of PROVINCES) add(p[0], XZ(p[1], p[2]));
  for (const t of T) add(armies[t][2] + ' Waters', waters[t], { sea: true, home: t });
  for (const o of OCEANS) add(o[0], XZ(o[1], o[2]), { sea: true });
  const link = (a, b) => { if (a !== b && !pts[a].from.includes(b)) { pts[a].from.push(b); pts[b].from.push(a); } };
  for (const sea of [false, true]) {
    const l = pts.map((p, i) => i).filter(i => !!pts[i].sea === sea), dd = (i, j) => hyp(pts[i].xz, pts[j].xz);
    for (const i of l) l.filter(j => j !== i).sort((p, q) => dd(i, p) - dd(i, q)).slice(0, 3).forEach(j => link(i, j));
    const seen = new Set([l[0]]); for (;;) {                        // and nobody is cut off: join the nearest places until it is all one web
      const st = [...seen]; while (st.length) for (const j of pts[st.pop()].from) if (!seen.has(j)) { seen.add(j); st.push(j); }
      if (seen.size >= l.length) break; let b = null, bd = Infinity; for (const i of seen) for (const j of l) if (!seen.has(j) && dd(i, j) < bd) { bd = dd(i, j); b = [i, j]; }
      link(b[0], b[1]); seen.add(b[1]);
    }
  }
  for (const p of pts) delete p.xz;
  const terrain = lakes.concat(narrows, stamps,
    stampLine('mtn', [[-147, 63.5], [-128, 58], [-116, 50], [-110, 42], [-106, 36]], 190, 6), stampLine('mtn', [[-76.5, 1], [-77, -9], [-68, -19], [-69.5, -33], [-72, -45]], 130, 7), stampLine('mtn', [[72, 36.5], [80, 31], [90, 28.3], [97, 28.5]], 210, 5), stampLine('mtn', [[6.8, 45.6], [14, 47]], 110, 4),
    stampLine('mtn', [[58, 53], [60, 66]], 120, 5), stampLine('mtn', [[-5, 31.5], [6, 34.8]], 100, 4), stampLine('mtn', [[38, 12], [38, 5]], 150, 2), stampLine('mtn', [[148, -34], [147, -23]], 100, 4), stampLine('mtn', [[43, 42.6], [47, 41.5]], 90, 2), stampLine('mtn', [[85, 48], [98, 51], [112, 55], [130, 60], [148, 64]], 170, 3), stampLine('mtn', [[7, 61], [16, 67.5]], 120, 4), stampLine('mtn', [[137, -4.5], [145, -6.3]], 90, 3),
    stampLine('forest', [[-70, -3], [-62, -7], [-52, -3], [-56, -11]], 420, 2), stampLine('forest', [[13, 1], [20, 2], [27, 0]], 380, 2), stampLine('forest', [[35, 59], [60, 62], [90, 59], [120, 60]], 330, 3), stampLine('forest', [[-125, 55], [-95, 51], [-76, 49]], 300, 3), stampLine('forest', [[98, 20], [106, 17]], 200, 3), stampLine('forest', [[101, 0], [114, 2]], 200, 2), stampLine('forest', [[9, 49], [24, 52.5]], 150, 3), stampLine('forest', [[-84, 35], [-77, 41]], 190, 2), stampLine('hill', [[-10, 24], [25, 22]], 260, 3));
  const cols = WAR_CSS.slice(0, N);
  return {
    id: 'world', title: 'World War', place: 'The whole world', game: 'World War', blurb: 'Every country for itself: be any country', world: true, war: { n: N, len: 1200 }, size: { x: HX, z: HZ }, kits: armies.map(c => c[5]),
    countries: armies.map(c => c[1]), country: armies[0][0], box: B, face: T.map(t => XZ(...base[t])[0] > 0 ? -1 : 1), base, airport, home, land: WORLD_LAND, terrain, points: pts,
    sectors: [], laneTags: ['', '', ''], lanes: [[], [], []], homeland: { name: 'Home', names: [], nodes: [] }, invade: { col: 0, lane: 1, fromSea: false }, islands: false,
    start: () => -1, homeStart: [], seasons: EU_SEASONS, grid: [30, 30], labels: [], hqLabels: armies.map(c => c[1]), sides: { adj: armies.map(c => c[2]), pl: armies.map(c => c[2] + ' army') }, colours: cols,
    str: { goal: `The whole world at war: ${N} armies, and ${COUNTRIES.length} countries to take. You lead ${/^(United|Phil)/.test(armies[0][1]) ? 'the ' : ''}${armies[0][1]}. Capture the countries and seas next to the ones you hold. Whoever has the most points when the clock runs out rules the world.`,
      advance: 'Your flag flies over another country', retreat: 'You have lost a country' },
    help: `<b>World War.</b> You lead one country against fifteen others on a map of the whole world. Capture a country next to one you hold (the lines on the map), then the next, and take the oceans with your ships. Every place you hold scores. Armies reach countries across the sea by parachute. Most score when the clock runs out wins.<br>`, names: {}
  };
}
// made when asked for, and only once: it takes a moment to work out
if (typeof BATTLES !== 'undefined') { let made = null; Object.defineProperty(BATTLES, 'world', { enumerable: true, get() { return made || (made = worldTheatre(countryPick())); } }); }
