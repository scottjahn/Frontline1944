'use strict';
// ---------- waves on the water and grass on the ground (screen only) ----------
// The rules treat the sea as flat at World.water. The swell is drawn on top of that, and ships are only *drawn* riding
// it (Waves.ride, used by game.js), so every machine in an online battle still agrees where everything is.
const Waves = {
  // each train of waves: length, height, heading (radians), speed. The shader and height() below share this list.
  TRAINS: [[118, 0.62, 0.5, 15], [71, 0.42, 1.25, 12], [43, 0.26, -0.2, 9.5], [27, 0.14, 2.0, 7.5]],
  amp: 0.8, t: 0, mesh: null,
  // how rough the sea is in a season: calm in ice and fog, heavy in rain and storms
  rough(s) { return s.wave !== undefined ? s.wave : s.wx === 'rain' ? (s.name === 'Typhoon' ? 2.5 : 1.7) : s.wx === 'snow' ? 0.6 : s.wx === 'fog' ? 0.5 : 0.8; },
  damp(d) { return clamp(-d / 150, 0.12, 1); },
  // storm swell: two long, tall waves that only rise where there is a storm (Wild.k.rough is its level over the camera)
  SWELL: [[430, 0.62, 0.7, 34], [265, 0.38, 1.5, 27]], big: 0,
  height(x, z) {
    if (this.big > 0.05) { let b = 0; for (const w of this.SWELL) b += w[1] * Math.sin((x * Math.cos(w[2]) + z * Math.sin(w[2]) - this.t * w[3]) * 6.2832 / w[0]); return this.small(x, z) + b * this.big * this.damp(sdf(x, z) - World.water / 0.07); }
    return this.small(x, z);
  },
  small(x, z) {
    let h = 0; for (const w of this.TRAINS) h += w[1] * Math.sin((x * Math.cos(w[2]) + z * Math.sin(w[2]) - this.t * w[3]) * 6.2832 / w[0]);
    return h * this.amp * this.damp(sdf(x, z) - World.water / 0.07);
  },
  // the swell under a ship: how far it lifts her, and how much she pitches and rolls (long hulls bridge the waves)
  ride(u, out) {
    const L = (u.def.len || 6) * 0.36, B = Math.max(2, (u.def.beam || 3) * 0.5), s = Math.sin(u.yaw), c = Math.cos(u.yaw), x = u.pos.x, z = u.pos.z;
    const f = this.height(x + s * L, z + c * L), a = this.height(x - s * L, z - c * L), l = this.height(x + c * B, z - s * B), r = this.height(x - c * B, z + s * B);
    out.y = (f + a + l + r) / 4; out.pitch = Math.atan2(f - a, 2 * L) * 0.85; out.roll = Math.atan2(l - r, 2 * B) * clamp(9 / (u.def.beam || 4), 0.35, 1) * 0.7;
    return out;
  },
  init(scene, small) {
    // a square sheet that follows the camera: fine squares near by, huge ones out at the horizon
    const N = small ? 100 : 170, n = N + 1, pos = new Float32Array(n * n * 3), idx = [], R = 13500, near = N * 3.1;
    const at = i => { const u = i / N * 2 - 1, a = Math.abs(u); return Math.sign(u) * (near * a + (R - near) * Math.pow(a, 6)); };
    this.cell = near * 2 / N;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 3; pos[k] = at(i); pos[k + 2] = at(j); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * n + i, b = a + n; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
    // how far each spot is from the shore, as a picture the shader can look up
    const tw = 700, th = 376, sd = new Uint8Array(tw * th);
    for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) sd[j * tw + i] = clamp(sdf(((i + 0.5) / tw * 2 - 1) * MAP.x, ((j + 0.5) / th * 2 - 1) * MAP.z) * 0.6 + 170, 0, 255);
    const st = new THREE.DataTexture(sd, tw, th, THREE.LuminanceFormat); st.minFilter = st.magFilter = THREE.LinearFilter; st.needsUpdate = true;
    // a tile of soft noise for the foam
    const M = 128, nd = new Uint8Array(M * M), wrap = (x, z, q) => {      // value noise that repeats every q bumps
      const i = Math.floor(x), k = Math.floor(z), fx = x - i, fz = z - k, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz), H = (a, b) => vhash(((a % q) + q) % q + q * 97, ((b % q) + q) % q);
      return (H(i, k) * (1 - u) + H(i + 1, k) * u) * (1 - v) + (H(i, k + 1) * (1 - u) + H(i + 1, k + 1) * u) * v;
    };
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) nd[j * M + i] = 255 * (wrap(i / 8, j / 8, 16) * 0.5 + wrap(i / 4, j / 4, 32) * 0.3 + wrap(i / 2, j / 2, 64) * 0.2);
    const nt = new THREE.DataTexture(nd, M, M, THREE.LuminanceFormat); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.minFilter = nt.magFilter = THREE.LinearFilter; nt.needsUpdate = true;
    const f = v => { const s = String(+v.toFixed(5)); return /[.e]/.test(s) ? s : s + '.0'; };
    const wave = (w, amp) => { const k = 6.2832 / w[0]; return `p=dot(x,vec2(${f(Math.cos(w[2]))},${f(Math.sin(w[2]))}))*${f(k)}-uT*${f(w[3] * k)}; h+=${f(w[1])}*sin(p)*${amp}; g+=vec2(${f(Math.cos(w[2]) * k * w[1])},${f(Math.sin(w[2]) * k * w[1])})*cos(p)*${amp};`; };
    const RIP = [[13, 0.1, 0.9, 6], [7.3, 0.055, -0.7, 4.6], [4.1, 0.03, 2.4, 3.4]];
    this.u = { uT: { value: 0 }, uAmp: { value: 0.8 }, uBig: { value: 0 }, uShift: { value: 0 }, uSdf: { value: st }, uNoise: { value: nt }, uMap: { value: new THREE.Vector2(MAP.x, MAP.z) },
      uSky: { value: new THREE.Color() }, uFog: { value: 0.0003 }, uLight: { value: 1 }, uDeep: { value: new THREE.Color(TH.sea || 0x174f78) }, uShal: { value: new THREE.Color(TH.shallows || 0x2f8d9c) }, uSun: { value: new THREE.Vector3(-0.5, 1, 0.35).normalize() } };
    const common = `uniform float uT,uAmp,uShift,uBig; uniform sampler2D uSdf; uniform vec2 uMap;
      float shore(vec2 x){ return (texture2D(uSdf,(x/uMap+1.0)*0.5).r*255.0-170.0)/0.6-uShift; }`;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, uniforms: this.u,
      vertexShader: `precision highp float; ${common} varying vec3 vP; varying float vD;
        void main(){ vec3 w=(modelMatrix*vec4(position,1.0)).xyz; vec2 x=w.xz; float h=0.0,p; vec2 g=vec2(0.0);
          ${this.TRAINS.map(w => wave(w, '1.0')).join('\n')}
          float d=clamp(-shore(x)/150.0,0.12,1.0), far=1.0-smoothstep(500.0,1500.0,distance(w.xz,cameraPosition.xz));
          float sm=h; h=0.0; ${this.SWELL.map(w => wave(w, '1.0')).join('\n')}
          w.y+=(sm*uAmp+h*uBig)*d*(1.0-smoothstep(900.0,2600.0,distance(w.xz,cameraPosition.xz))*(1.0-far))*mix(far,1.0,step(0.01,uBig)); h=sm; vP=w; vD=h; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.0); }`,
      fragmentShader: `precision highp float; ${common} uniform sampler2D uNoise; uniform vec3 uSky,uDeep,uShal,uSun; uniform float uFog,uLight; varying vec3 vP; varying float vD;
        void main(){ vec2 x=vP.xz; float h=0.0,p; vec2 g=vec2(0.0); vec3 V=cameraPosition-vP; float dist=length(V); V/=dist;
          float s=shore(x), da=clamp(-s/150.0,0.12,1.0), a1=1.0/(1.0+dist*dist*0.0000002), a2=1.0/(1.0+dist*dist*0.00002);
          ${this.TRAINS.map(w => wave(w, 'a1')).join('\n')}
          float hh=h; ${RIP.map(w => wave(w, 'a2')).join('\n')}
          float n1=texture2D(uNoise,x*0.011+uT*vec2(0.006,0.004)).r, n2=texture2D(uNoise,x*0.047-uT*vec2(0.011,0.007)).r, n3=texture2D(uNoise,x*0.0011).r;
          vec2 gs=g; float hs=h; h=0.0; g=vec2(0.0); ${this.SWELL.map(w => wave(w, 'a1')).join('\n')} vec2 gb=g*uBig*da; float hB=h*uBig; g=gs; h=hs;
          vec3 N=normalize(vec3(-gb.x-(g.x+(n1-0.5)*0.12*a1)*uAmp*(0.4+0.6*da),1.0,-gb.y-(g.y+(n2-0.5)*0.12*a1)*uAmp*(0.4+0.6*da)));
          float shal=smoothstep(-190.0,-8.0,s); vec3 base=mix(uDeep*(0.86+0.28*n3),uShal,shal*0.8);
          float nl=max(dot(N,uSun),0.0); vec3 c=base*(0.45+0.68*nl)*uLight; c+=uShal*max(hh,0.0)*0.09*a1*uAmp*uLight;
          float fr=pow(1.0-max(dot(N,V),0.0),4.0); c=mix(c,uSky,min(0.75,0.03+fr*0.8));
          float sp=pow(max(dot(reflect(-uSun,N),V),0.0),90.0); c+=vec3(1.0,0.95,0.8)*sp*0.55*uLight*uLight;
          float crest=smoothstep(0.75,1.35,hh*(0.55+0.45*uAmp))*smoothstep(0.5,0.72,n2*0.55+n1*0.45)*smoothstep(0.45,1.6,uAmp+0.2)*a1*da; crest=max(crest,smoothstep(0.45,1.0,hB/max(uBig,0.1))*smoothstep(1.5,9.0,uBig)*smoothstep(0.42,0.62,n2*0.6+n1*0.4)*da);
          float band=sin(s*0.21-uT*0.9+n1*5.0)*0.5+0.5;
          float surf=smoothstep(-46.0,-3.0,s)*smoothstep(0.35,0.95,band*0.7+n2*0.55)+smoothstep(-9.0,-1.0,s)*0.55;
          float foam=clamp(crest+surf*(0.35+0.65*a1),0.0,1.0)*0.85;
          c=mix(c,vec3(0.93,0.96,0.97)*(0.35+0.65*uLight),foam);
          float al=mix(0.93,0.6,smoothstep(-70.0,-4.0,s)); al=max(al,foam); al=mix(al,1.0,smoothstep(400.0,1500.0,dist));
          float fog=1.0-exp(-uFog*uFog*dist*dist); gl_FragColor=vec4(mix(c,uSky,fog),al); }` }));
    this.mesh.frustumCulled = false; scene.add(this.mesh);
  },
  render(dt, cam, sky, fog, light) {
    this.t += dt; this.amp += (Math.max(this.rough(World.info), Math.min(3, 1 + Wild.k.rough * 0.45) * (Wild.k.rough > 0.2 ? 1 : 0)) - this.amp) * Math.min(1, dt * 0.5);
    this.big = Math.pow(Wild.k.rough, 1.75) * 0.5;                            // level 1 about half a unit, 5 about 8, 10 about 28 (170 feet from trough to crest)
    const u = this.u, c = this.cell; if (!u) return;
    this.mesh.position.set(Math.round(cam.position.x / c) * c, World.water, Math.round(cam.position.z / c) * c);
    u.uT.value = this.t; u.uAmp.value = this.amp; u.uBig.value = this.big; u.uShift.value = World.water / 0.07; u.uSky.value.copy(sky); u.uFog.value = fog; u.uLight.value = Math.min(1.1, light);
  }
};

// Grass: a patch of tufts that travels with the camera. Each tuft has a fixed place in a repeating tile, and moves to the
// far side as the camera leaves it behind, so the grass stays put on the ground while only a few tufts move each frame.
const Grass = {
  S: 210, mesh: null, on: true,
  init(scene, small) {
    if (TH.noGrass) return;
    const N = this.N = small ? 3600 : 10000, blades = 8, pos = [], col = [];
    const R = rng32(77);
    for (let b = 0; b < blades; b++) {               // one tuft: a few leaning blades, dark at the root and light at the tip
      const a = b / blades * 6.283 + R() * 0.8, r = R() * 0.75, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.65 + R() * 0.55, w = 0.07 + R() * 0.04, t = a + 1.57 + R() * 0.6, lx = Math.cos(a) * h * 0.38, lz = Math.sin(a) * h * 0.38;
      pos.push(x - Math.cos(t) * w, -0.1, z - Math.sin(t) * w, x + Math.cos(t) * w, -0.1, z + Math.sin(t) * w, x + lx, h, z + lz);
      for (const k of [0.78, 0.78, 1.18]) col.push(k, k, k * 0.92);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const m = this.mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), un = this.un = { uGT: { value: 0 }, uGC: { value: new THREE.Vector3() }, uGW: { value: 1 } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, un);
      s.vertexShader = 'uniform float uGT,uGW; uniform vec3 uGC;\n' + s.vertexShader.replace('#include <project_vertex>', `
        vec4 gp = instanceMatrix * vec4(transformed, 1.0); vec3 root = instanceMatrix[3].xyz;
        float gd = distance(root.xz, uGC.xz), gk = 1.0 - smoothstep(${(this.S * 0.32).toFixed(1)}, ${(this.S * 0.49).toFixed(1)}, gd);
        float bend = max(position.y, 0.0) * (sin(uGT * 1.7 + root.x * 0.11 + root.z * 0.07) * 0.16 + sin(uGT * 3.9 + root.x * 0.6) * 0.05 + 0.08) * uGW;
        gp.xyz = root + (gp.xyz - root) * gk; gp.x += bend * gk; gp.z += bend * 0.5 * gk;
        vec4 mvPosition = modelViewMatrix * gp; gl_Position = projectionMatrix * mvPosition;`);
    };
    this.mesh = new THREE.InstancedMesh(g, m, N); this.mesh.frustumCulled = false; this.mesh.visible = false;
    this.bx = new Float32Array(N); this.bz = new Float32Array(N); this.cx = new Int32Array(N).fill(1e8); this.cz = new Int32Array(N); this.rnd = new Float32Array(N);
    const side = Math.ceil(Math.sqrt(N)), cell = this.S / side, c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      this.bx[i] = ((i % side) + Math.random()) * cell; this.bz[i] = (((i / side) | 0) + Math.random()) * cell; this.rnd[i] = Math.random();
      const v = 0.82 + Math.random() * 0.36; c.setRGB(v * (0.92 + Math.random() * 0.25), v, v * 0.9); this.mesh.setColorAt(i, c);
    }
    scene.add(this.mesh);
  },
  grows(x, z, r) {
    const d = sdf(x, z); if (d < 26) return 0;
    if (fsamp(FEAT.m, x, z) > 0.35 || (fsamp(FEAT.b, x, z) > 0.3 && d < 120) || cliffFace(x, z)) return 0;
    for (const a of AIRPORT) if (Math.abs(x - a.x) < 235 && Math.abs(z - a.z) < 105) return 0;
    for (const t of TOWNS) if (Math.abs(x - t.x) < t.r && Math.abs(z - t.z) < t.r) for (const h of t.houses) if (Math.abs(x - h.x) < 7 && Math.abs(z - h.z) < 7) return 0;
    for (const p of POINTS) if (!p.sea && Math.abs(x - p.x) < 15 && Math.abs(z - p.z) < 15) return 0;
    return 0.75 + r * 0.7 + 0.5 * vnoise(x / 40, z / 40) - (forestAt(x, z) > 0.5 ? 0.35 : 0);
  },
  render(dt, cam, c) {
    const me = this.mesh; if (!me) return;
    const x = cam.position.x, z = cam.position.z, S = this.S, over = cam.position.y - terrainH(x, z);
    me.visible = this.on && over < 75 && sdf(x, z) > -S * 0.6; if (!me.visible) return;
    this.un.uGT.value += dt; this.un.uGC.value.copy(cam.position); this.un.uGW.value = World.info.rain ? 2.4 : 1;
    const k = c.tk; const L = c.light * 1.32; this.mat.color.setRGB(lerp(0.35, c.tint[0], k) * L, lerp(0.54, c.tint[1], k) * L, lerp(0.24, c.tint[2], k) * L);
    const A = me.instanceMatrix.array; let ch = false;
    for (let i = 0; i < this.N; i++) {
      const gx = Math.round((x - this.bx[i]) / S), gz = Math.round((z - this.bz[i]) / S); if (gx === this.cx[i] && gz === this.cz[i]) continue;
      this.cx[i] = gx; this.cz[i] = gz; ch = true;
      const px = gx * S + this.bx[i], pz = gz * S + this.bz[i], q = this.rnd[i], s = this.grows(px, pz, q), a = q * 40, o = i * 16, cs = Math.cos(a) * s, sn = Math.sin(a) * s;
      A[o] = cs; A[o + 1] = 0; A[o + 2] = -sn; A[o + 4] = 0; A[o + 5] = s * (0.8 + q * 0.5); A[o + 6] = 0; A[o + 8] = sn; A[o + 9] = 0; A[o + 10] = cs;
      A[o + 12] = px; A[o + 13] = s ? Scenery.meshH(px, pz) : -99; A[o + 14] = pz; A[o + 15] = 1;
    }
    if (ch) me.instanceMatrix.needsUpdate = true;
  }
};
