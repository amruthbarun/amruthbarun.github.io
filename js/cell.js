/* The living cell. Everything is drawn in code with one "painted" shader: flat colour, a soft shadow side and an inked edge,
   fading into the cytoplasm. The same shader has a second look, fluorescence, where only the edges glow.
   Cell.load(canvas, hooks) builds it. */
window.Cell = (() => {
  const RC = 100, NAME = "AMRUTHARUNBELAWADI", ROWS = [6, 4, 8];
  const small = matchMedia("(pointer:coarse)").matches || innerWidth < 700, still = matchMedia("(prefers-reduced-motion:reduce)").matches;
  let T, scene, cam, ren, hooks, G, H, F, camP, crowd = [], tubes = [], anim = [], ready = false;
  const U = {}, st = { mode: "intro", t: 0, speed: 0, blend: 0, fold: 1, auto: null, near: -1, paused: false, on: true, atp: 1, dash: false, stain: 0, stainTo: 0, stuck: 0, pr: 1 };
  const input = { x: 0, y: 0, go: false };
  const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (r, dt) => 1 - Math.exp(-r * dt);
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);
  const onS = () => { const y = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - y * y); return v3(Math.cos(a) * r, y, Math.sin(a) * r); };
  const beads = [], P = [], Q = [], bonds = [], solids = [], atps = [], ldopa = [], parts = [], fibres = [], walkers = [];
  const quest = { bind: 0, built: 0, cut: 0 }; let ring, receptor, vesicle, junction, golgi, synth;

  /* ---------- the paint ---------- */
  const VS = `varying vec3 vN,vW;varying vec3 vC;uniform float uT,wob,drift;
  void main(){vec4 p=vec4(position,1.);vec3 n=normal;vC=vec3(1.);
  #ifdef USE_INSTANCING
    p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
    #ifdef USE_INSTANCING_COLOR
      vC=instanceColor;
    #endif
    vec3 ph=instanceMatrix[3].xyz;p.xyz+=drift*vec3(sin(uT*.5+ph.y*1.3),sin(uT*.43+ph.z*1.1),sin(uT*.47+ph.x*1.7));
  #endif
  vec4 w=modelMatrix*p;vN=normalize(mat3(modelMatrix)*n);w.xyz+=vN*wob*sin(uT*1.6+dot(w.xyz,vec3(.45,.6,.38)));vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
  const FS = `precision highp float;varying vec3 vN,vW,vC;uniform vec3 col,glow,fog;uniform float uS,alpha,far,lipid,flash;
  vec3 h3(vec3 p){p=fract(p*vec3(.1031,.103,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
  void main(){vec3 V=cameraPosition-vW;float d=length(V);V/=d;vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;float nv=dot(N,V);
  float f=1.-exp(-pow(d/far,2.));vec3 c=col*vC,g=glow*vC;float edge=smoothstep(.16,.42,nv);
  if(lipid>0.&&f<.97){vec3 q=normalize(vW)*lipid;vec3 b=floor(q);float m=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 o=vec3(x,y,z),r=b+o+.25+h3(b+o)*.5-q;m=min(m,dot(r,r));}
    m=sqrt(m);edge=1.;c=mix(c,c*.42,smoothstep(.42,.62,m));c=mix(c*1.12,c,smoothstep(.0,.3,m));g*=1.-smoothstep(.2,.6,m)*.85;}
  float l=smoothstep(-.12,.14,dot(N,normalize(vec3(.35,.9,.3))));
  vec3 day=mix(c*vec3(.62,.58,.8),c,l);day=mix(c*vec3(.3,.22,.42),day,edge);day=mix(day,vec3(1.),flash*.7);day=mix(day,fog,f);
  float rim=lipid>0.?.5:pow(1.-nv,1.6)*1.25+.1;vec3 night=(g*(rim+flash))*(1.-f)+vec3(.012,.01,.035);
  gl_FragColor=vec4(mix(day,night,uS),alpha*mix(1.,.8,uS));
  #include <colorspace_fragment>
  }`;
  const cache = {};
  function M(col, glow, o = {}) {
    const k = col + glow + JSON.stringify(o); if (cache[k] && !o.own) return cache[k];
    const m = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: o.two ? T.DoubleSide : o.back ? T.BackSide : T.FrontSide, transparent: !!o.alpha, depthWrite: !o.alpha,
      uniforms: { uT: U.t, uS: U.s, fog: U.fog, far: o.far ? { value: o.far } : U.far, col: { value: new T.Color(col) }, glow: { value: new T.Color(glow || col) }, wob: { value: still ? 0 : o.wob || 0 }, drift: { value: still ? 0 : o.drift || 0 }, alpha: { value: o.alpha || 1 }, lipid: { value: o.lipid || 0 }, flash: { value: 0 } } });
    return cache[k] = m;
  }
  const add = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); G.add(o); return o; };
  const ball = (r, m, x, y, z, s = 20) => add(new T.SphereGeometry(r, s, Math.ceil(s * .7)), m, x, y, z);
  const cap = (r, h, m, x, y, z, rx, ry, rz) => add(new T.CapsuleGeometry(r, h, 5, 12), m, x, y, z, rx, ry, rz);
  const tube = (pts, r, m, n = 80, closed = false) => add(new T.TubeGeometry(new T.CatmullRomCurve3(pts, closed), n, r, 8, closed), m);
  // a lumpy protein: a few spheres stuck together
  function lump(n, r, spread) { const gs = []; for (let i = 0; i < n; i++) { const g = new T.IcosahedronGeometry(r * rr(.7, 1.1), small ? 1 : 2), d = onS().multiplyScalar(i ? spread : 0); g.translate(d.x, d.y, d.z); gs.push(g); } return merge(gs); }
  function merge(gs) { const ps = [], ns = []; for (let g of gs) { if (g.index) g = g.toNonIndexed(); ps.push(g.attributes.position.array); ns.push(g.attributes.normal.array); } const cat = l => { const f = new Float32Array(l.reduce((s, a) => s + a.length, 0)); let k = 0; for (const a of l) { f.set(a, k); k += a.length; } return new T.BufferAttribute(f, 3); }; const g = new T.BufferGeometry(); g.setAttribute("position", cat(ps)); g.setAttribute("normal", cat(ns)); return g; }
  function many(geo, mat, list, colors) { const m = new T.InstancedMesh(geo, mat, list.length), o = new T.Object3D(), c = new T.Color(); list.forEach((e, i) => { o.position.copy(e.p); if (e.q) o.quaternion.copy(e.q); else o.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); o.scale.setScalar(e.s || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (colors) m.setColorAt(i, c.set(colors[i % colors.length])); }); m.frustumCulled = false; (G || scene).add(m); return m; }
  const group = (p, inward) => { G = new T.Group(); G.position.copy(p); if (inward) G.quaternion.setFromUnitVectors(v3(0, 1, 0), p.clone().negate().normalize()); scene.add(G); return G; };
  const wall = (x, y, z) => v3(x, y, z).normalize().multiplyScalar(RC - 1);

  /* ---------- where each chapter lives: [position, how close to stop, label height] ---------- */
  let SPOT;
  function build() {
    const purple = M("#8a4fd3", "#7a5cff", { wob: .25, two: 1 }), dna = ["#ffcf3f", "#ff7a3d", "#ff5fa2", "#59d8c9"], cream = M("#fff0c9", "#caa94a"), blue = M("#2b7fd9", "#2f8bff"), pink = M("#ff6fae", "#ff3d9a"), orange = M("#f0562b", "#ff4a1c", { wob: .1 }), green = M("#8fd13f", "#6dff3d"), red = M("#d63d2f", "#ff3a2a"), yel = M("#ffc928", "#ffd21f"), teal = M("#13a39a", "#12e0cf"), mag = M("#c23fa0", "#ff3fd0", { wob: .12, two: 1 });
    // membrane
    G = scene; const mem = ball(RC, M("#3fae6a", "#1fd37a", { back: 1, lipid: 62 }), 0, 0, 0, 64); mem.renderOrder = -1;

    // nucleus: an open shell with chromatin inside
    group(v3()); const NG = G, nuc = new T.Group(); nuc.rotation.y = -3.44; G.add(nuc); G = nuc; const shell = add(new T.SphereGeometry(26, 60, 40, 0, Math.PI * 1.55), purple); const inner = add(new T.SphereGeometry(24.8, 50, 34, 0, Math.PI * 1.55), M("#c79bff", "#4a2bd0", { two: 1, wob: .25 }));
    const pores = []; for (let i = 0; i < 90; i++) { const y = 1 - (i + .5) / 45, a = i * 2.39996, r = Math.sqrt(1 - y * y), d = v3(Math.cos(a) * r, y, Math.sin(a) * r), phi = (Math.atan2(d.z, -d.x) + 6.283) % 6.283; if (phi < Math.PI * 1.55 - .15 && phi > .15) pores.push({ p: d.clone().multiplyScalar(26.2), q: new T.Quaternion().setFromUnitVectors(v3(0, 0, 1), d) }); } many(new T.TorusGeometry(1.25, .5, 8, 14), M("#5b2aa0", "#ff9a3d"), pores); G = NG;
    dna.forEach((c, i) => { const ps = []; let p = onS().multiplyScalar(9); for (let k = 0; k < 26; k++) { ps.push(p.clone()); p = p.clone().add(onS().multiplyScalar(7.5)); if (p.length() > 20) p.multiplyScalar(17 / p.length()); } tube(ps, .75, M(c, c), 260); }); ball(6, M("#5b2aa0", "#ff5fa2", { wob: .3 }), -6, 2, -6); solids.push({ p: v3(), r: 27, open: true });

    // endoplasmic reticulum: sheets wrapped round the nucleus, dotted with ribosomes
    group(v3()); const er = M("#ffbf2e", "#ffb300", { two: 1, wob: .35 }), dots = []; [31, 34.6, 38.2].forEach((r, i) => { const a = 1.5 - i * .22, h = 1.25 - i * .16; add(new T.SphereGeometry(r, 50, 26, -a / 2, a, Math.PI / 2 - h / 2, h), er); add(new T.SphereGeometry(r + 1.5, 50, 26, -a / 2, a, Math.PI / 2 - h / 2, h), er); const edge = []; for (let k = 0; k <= 60; k++) { const u = k / 60 * 4, s = Math.floor(u) % 4, f = u - Math.floor(u), px = [f - .5, .5, .5 - f, -.5][s] * a, th = Math.PI / 2 + [-.5, f - .5, .5, .5 - f][s] * h, R = r + .75; edge.push(v3(-R * Math.cos(px) * Math.sin(th), R * Math.cos(th), R * Math.sin(px) * Math.sin(th))); } tube(edge, .78, er, 200, true); for (let k = 0; k < 90; k++) { const px = rr(-.48, .48) * a, th = Math.PI / 2 + rr(-.48, .48) * h; dots.push({ p: v3(-Math.cos(px) * Math.sin(th), Math.cos(th), Math.sin(px) * Math.sin(th)).multiplyScalar(r + 2), s: .6 }); } }); many(lump(3, .8, .7), blue, dots); solids.push({ p: v3(-24, 0, 0), r: 17 });

    // ribosomes: a strand of mRNA being read by a row of them, each trailing a growing chain
    group(v3(-50, -12, -34)); const mr = []; for (let i = 0; i <= 20; i++) mr.push(v3((i - 10) * 2.2, Math.sin(i * .6) * 2, Math.cos(i * .45) * 2.4)); tube(mr, .32, red, 160); const curve = new T.CatmullRomCurve3(mr); for (let i = 0; i < 6; i++) { const p = curve.getPoint(.08 + i * .165), k = G, g = new T.Group(); g.position.copy(p); k.add(g); G = g; add(lump(7, 1.7, 1.5), blue, 0, 1.5, 0); add(lump(5, 1.2, 1.2), M("#7cc0ff", "#55c8ff"), 0, -1.6, 0); for (let j = 0; j < 2 + i * 2; j++) ball(.5, [yel, pink, teal][j % 3], Math.sin(j * .9) * 1.1, 4 + j * .8, Math.cos(j * .9) * 1.1, 10); g.userData.k = i; anim.push(t => { g.position.y = p.y + Math.sin(t * 1.2 + i) * .3; }); G = k; } solids.push({ p: v3(-50, -12, -34), r: 5 });

    // gap junctions: bundles of six-part channels through the membrane
    junction = group(wall(-.84, .14, .5), true); for (let i = 0; i < 7; i++) { const a = i * 1.047, r = i ? 5.4 : 0, x = Math.cos(a) * r, z = Math.sin(a) * r; for (let k = 0; k < 6; k++) { const b = k * 1.047; cap(.85, 6, i % 2 ? pink : M("#e0457b", "#ff2d78"), x + Math.cos(b) * 1.55, 2, z + Math.sin(b) * 1.55); } } junction.userData.msg = []; for (let i = 0; i < 16; i++) { const m = ball(.42, [yel, teal, green][i % 3], 0, 0, 0, 10); m.userData = { a: (i % 7) * 1.047, r: i % 7 ? 5.4 : 0, o: rnd() }; junction.userData.msg.push(m); } anim.push(t => junction.userData.msg.forEach((m, i) => { const u = (t * .22 + m.userData.o) % 1, r = m.userData.r * (1 + Math.max(0, u - .35) * 1.2); m.position.set(Math.cos(m.userData.a) * r, u * 22 - 4, Math.sin(m.userData.a) * r); m.scale.setScalar(Math.sin(u * Math.PI) + .01); }));

    // plasmid: a double ring with four empty slots
    ring = group(v3(-12, 6, 64)); const c1 = [], c2 = [], rungs = []; for (let i = 0; i < 120; i++) { const a = i / 120 * 6.2832, b = a * 14, q = s => v3(Math.cos(a) * (9 + Math.cos(b) * s), Math.sin(a) * (9 + Math.cos(b) * s), Math.sin(b) * s); c1.push(q(.95)); c2.push(q(-.95)); if (i % 2) rungs.push([q(.8), q(-.8), i]); } tube(c1, .34, M("#19a46f", "#1fff9a"), 500, true); tube(c2, .34, cream, 500, true); for (const [a, b, i] of rungs) { const m = cap(.16, a.distanceTo(b) - .3, [yel, pink, teal, orange][i % 4 | 0]); m.position.copy(a).lerp(b, .5); m.quaternion.setFromUnitVectors(v3(0, 1, 0), b.clone().sub(a).normalize()); }
    const slotG = () => new T.TorusGeometry(9, 1.35, 12, 24, .95); ring.userData.slots = [["Promoter", "#ff4b3e"], ["RBS", "#ffc928"], ["Gene", "#46d13a"], ["Terminator", "#3f7bff"]].map(([n, c], i) => { const m = add(slotG(), M(c, c, { own: i + 1 }), 0, 0, 0, 0, 0, i * 1.5708 + .3); m.visible = false; return m; }); anim.push((t, dt) => { ring.rotation.y = .5 + Math.sin(t * .2) * .35; ring.rotation.z += dt * (.08 + quest.built * .12); });

    // PD-L1 on the membrane, with an aptamer closing in
    const pd = group(wall(.36, .24, .9), true); for (let i = 0; i < 5; i++) { const a = i * 1.257, r = i ? 5 : 0, x = Math.cos(a) * r, z = Math.sin(a) * r; cap(.45, 5, cream, x, 2, z); add(lump(5, 1.15, 1), red, x, 6, z); add(lump(5, 1.05, .95), M("#ff8a6b", "#ff7a4d"), x + .6, 8.8, z); } const ap = new T.Group(); G.add(ap); G = ap; const l1 = []; for (let i = 0; i <= 40; i++) { const u = i / 40, a = u * 13; l1.push(v3(Math.cos(a) * 1.3 * (1 + Math.sin(u * 3.14)), u * 7, Math.sin(a) * 1.3 * (1 + Math.sin(u * 3.14)))); } tube(l1, .42, teal, 180); anim.push(t => { ap.position.set(1, 10.8 + Math.sin(t * .9) * 1.1, 0); ap.rotation.y = t * .5; });

    // the receptor: seven helices, a pocket, and a gate that opens
    receptor = group(wall(.9, -.06, .43), true); const hel = []; for (let i = 0; i < 7; i++) { const a = i * .8976, m = cap(1.15, 10, i % 2 ? M("#e8641b", "#ff7a1f", { own: "r" + i }) : M("#ffa04d", "#ffb04d", { own: "r" + i }), Math.cos(a) * 3.1, 4, Math.sin(a) * 3.1, Math.sin(a) * .12, 0, -Math.cos(a) * .12); hel.push([m, a]); } add(new T.TorusGeometry(3.6, .5, 8, 26), cream, 0, 10.6, 0, Math.PI / 2); receptor.userData = { hel, open: 0 }; anim.push((t, dt) => { const u = receptor.userData; u.open *= Math.exp(-.9 * dt); for (const [m, a] of u.hel) { const r = 3.1 + u.open * 1.8; m.position.x = Math.cos(a) * r; m.position.z = Math.sin(a) * r; m.material.uniforms.flash.value = u.open * .7; } });
    const hex = []; for (let i = 0; i < 6; i++) { const g = new T.IcosahedronGeometry(.46, 2); g.translate(Math.cos(i * 1.047) * .85, Math.sin(i * 1.047) * .85, 0); hex.push(g); } for (const [x, y, z, r] of [[1.65, .5, 0, .42], [1.65, -.5, 0, .42], [-1.6, 0, .2, .42], [-2.3, .4, .3, .5], [-2.9, -.2, .2, .42]]) { const g = new T.IcosahedronGeometry(r, 2); g.translate(x, y, z); hex.push(g); } const ld = merge(hex); G = scene; for (let i = 0; i < 7; i++) { const m = add(ld, M("#ff5fb0", "#ff4fc0")); const TS = SPOT[STOPS.findIndex(s => s.id === 'tucan')]; let o; do o = TS.p.clone().lerp(TS.at, .7).add(onS().multiplyScalar(rr(9, 19))); while (o.length() > 88 || o.distanceTo(TS.at) < 10 || o.distanceTo(TS.p.clone().lerp(TS.at, .5)) < 7); m.scale.setScalar(.8); m.position.copy(o); ldopa.push({ m, o, held: false, k: i }); }

    // lysosome: a see-through sac of enzymes, wrapped in textile fibres
    const ly = group(v3(60, 8, -16)); const sac = ball(9, M("#a6d84f", "#7dff2f", { alpha: .38, wob: .3 }), 0, 0, 0, 36); sac.renderOrder = 2; const enz = []; for (let i = 0; i < 26; i++) enz.push({ p: onS().multiplyScalar(rr(1, 7)), s: rr(.7, 1.1) }); many(lump(4, .85, .75), M("#5b9c1f", "#c6ff3d", { drift: .5 }), enz); solids.push({ p: ly.position, r: 8 });
    { const cols = ["#ff4b3e", "#3f7bff", "#ffc928", "#ff5fb0", "#13a39a", "#ffffff"], N = small ? 18 : 24, list = []; for (let f = 0; f < 7; f++) { const c = v3(60, 8, -16).add(onS().multiplyScalar(rr(14, 19))), d = onS(), e = onS().cross(d).normalize(); if (f < 3) c.set(60 + [-15, -13, -10][f], 8 + [-3, 4, 9][f], -16 + [9, 13, 6][f]); const fb = { cut: false, b: [] }; for (let i = 0; i < N; i++) { const u = i - N / 2, p = c.clone().addScaledVector(d, u * .82).addScaledVector(e, Math.sin(u * .5) * 1.4); fb.b.push({ p, v: v3(), i: list.length }); list.push({ p, s: 1 }); } fibres.push(fb); fb.c = cols[f % 6]; } G = scene; const im = many(new T.IcosahedronGeometry(.56, 2), M("#ffffff", "#ffffff"), list), co = new T.Color(); fibres.forEach(f => f.b.forEach(b => im.setColorAt(b.i, co.set(f.c)))); im.instanceMatrix.setUsage(T.DynamicDrawUsage); fibres.im = im; }

    // peroxisome: a sac with a crystal core of enzyme. Phenol drifts in and leaves as small harmless pieces
    { const c0 = v3(42, -34, 24); group(c0); const sac = ball(8.4, M("#3ccfc0", "#19ffe0", { alpha: .36, wob: .3 }), 0, 0, 0, 36); sac.renderOrder = 2; const core = new T.Group(), k = G; G.add(core); G = core; const cm = M("#0f9a8f", "#5bffe9"); for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) cap(.62, 4.6, (x + y) % 2 ? cm : yel, x * 1.55, 0, y * 1.55); G = k; const enz = []; for (let i = 0; i < 16; i++) enz.push({ p: onS().multiplyScalar(rr(4.8, 6.8)), s: rr(.55, .85) }); many(lump(4, .85, .75), M("#ffd35a", "#fff03d", { drift: .4 }), enz);
      const ps = []; for (let i = 0; i < 6; i++) { const g = new T.Group(); k.add(g); G = g; for (let j = 0; j < 6; j++) ball(.6, orange, Math.cos(j * 1.047) * 1.05, Math.sin(j * 1.047) * 1.05, 0, 12); ball(.55, red, 1.95, 0, 0, 12); ps.push([g, onS(), i / 6]); } G = k; const bits = []; for (let i = 0; i < 12; i++) bits.push([ball(.42, cream, 0, 0, 0, 10), onS(), i / 12]);
      anim.push((t, dt) => { core.rotation.y += dt * .5; core.rotation.x = .4; ps.forEach(([g, d, o]) => { const u = (t * .06 + o) % 1; g.position.copy(d).multiplyScalar(17 - u * 13.5); g.rotation.set(t * .7 + o * 6, t * .5, 0); g.scale.setScalar(Math.max(.01, Math.min(1, u * 8, (1 - u) * 5))); }); bits.forEach(([m, d, o]) => { const u = (t * .1 + o) % 1; m.position.copy(d).multiplyScalar(3 + u * 12); m.scale.setScalar(Math.max(.01, Math.sin(u * 3.14))); }); }); solids.push({ p: c0, r: 7.6 }); }

    // Golgi: stacked, curved sacs, with vesicles leaving
    golgi = group(v3(42, -10, -56)); golgi.quaternion.setFromUnitVectors(v3(0, 1, 0), v3(.12, 1, -.05).normalize()); for (let i = 0; i < 6; i++) { const r = 11 - Math.abs(i - 2) * 1, g = new T.SphereGeometry(r, 40, 10, 0, 6.2832, 0, .95); g.scale(1, .62, .74); const m = M(["#8f2c86", "#a835a0", "#c23fa0", "#dd55ad", "#f07abb", "#ff9fc8"][i], ["#a01fff", "#c22fff", "#ff3fd0", "#ff5fc0", "#ff7fb0", "#ff9fa0"][i], { two: 1, wob: .15 }); add(g, m, 0, i * 1.9 - 10, 0); const e = [], c = Math.cos(.95), s = Math.sin(.95); for (let k = 0; k < 40; k++) { const a = k / 40 * 6.2832; e.push(v3(Math.cos(a) * r * s, r * c * .62 + i * 1.9 - 10, Math.sin(a) * r * s * .74)); } tube(e, .62, m, 120, true); } const ves = []; for (let i = 0; i < 12; i++) { const m = ball(rr(.8, 1.4), i % 2 ? mag : yel, 0, 0, 0, 14); ves.push([m, rnd() * 6.28, rnd()]); } anim.push(t => ves.forEach(([m, a, o]) => { const u = (t * .07 + o) % 1; m.position.set(Math.cos(a) * (6 + u * 13), 2 + u * 9, Math.sin(a) * (5 + u * 10)); m.scale.setScalar(Math.min(1, Math.sin(u * 3.14) * 2) + .01); })); solids.push({ p: golgi.position, r: 9 });

    // mitochondria: one cut open, others whole
    const cut = (p, s, open) => { const g = group(p); g.scale.setScalar(s); const pts = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * Math.PI - Math.PI / 2; pts.push(new T.Vector2(Math.cos(a) * 6 + .001, Math.sin(a) * 6 + (i < 13 ? -7 : 7))); } add(new T.LatheGeometry(pts, 40, 0, open ? 4.4 : 6.2832), M("#f0562b", "#ff4a1c", { wob: .1, two: 1 })); if (open) { add(new T.LatheGeometry(pts.map(q => new T.Vector2(q.x * .88, q.y * .93)), 40, 0, 4.4), M("#ffa07a", "#ff8a1f", { two: 1, wob: .1 })); for (let i = 0; i < 8; i++) { const m = add(new T.CapsuleGeometry(4.3, .7, 6, 20), M("#ffc79c", "#ffb03d"), i % 2 ? .5 : -.5, (i - 3.5) * 2.25, 0); m.scale.set(1, .2, 1); } } return g; };
    const mt = cut(v3(-6, 16, -66), 1.15, true); { const o = v3(Math.sin(5.34), 0, Math.cos(5.34)), Y = v3(0, 1, 0), z = v3(21, 4, 15).normalize(), y = v3().crossVectors(z, v3(.25, 1, 0)).normalize(), m = (a, b) => new T.Matrix4().makeBasis(v3().crossVectors(b, a), b, a); mt.quaternion.setFromRotationMatrix(m(z, y).multiply(m(o, Y).invert())); } solids.push({ p: mt.position, r: 9 }); for (const [x, y, z, a, b] of [[30, 34, 40, .5, 1], [-52, 36, 20, 1.2, .3], [20, -46, 30, 2, 1.4], [-30, -48, -20, .4, 2.2], [66, 38, 10, 1.7, .2], [-20, 50, -44, .9, 1.9]]) { const m = cut(v3(x, y, z), .75, false); m.rotation.set(a, b, a * 2); solids.push({ p: m.position, r: 6 }); }
    synth = []; group(v3(-6, 16, -66)); for (let i = 0; i < 5; i++) { const g = new T.Group(), a = i * 1.257; g.position.set(Math.cos(a) * 12.5, Math.sin(a) * 8, Math.sin(a * 2) * 5); G.add(g); const k = G; G = g; for (let j = 0; j < 6; j++) ball(.7, j % 2 ? yel : teal, Math.cos(j * 1.047) * .85, 1.6, Math.sin(j * 1.047) * .85, 12); cap(.25, 1.6, cream, 0, 0, 0); add(new T.CylinderGeometry(1, 1, .8, 14), pink, 0, -1.2, 0); G = k; synth.push(g); } anim.push((t, dt) => synth.forEach(g => g.rotation.y += dt * 3));

    // exocytosis: a vesicle opening through the membrane
    vesicle = group(wall(-.45, .1, -.89), true); add(new T.SphereGeometry(8.5, 40, 26, 0, 6.2832, 0, 2.35), M("#4cc7e0", "#2fd8ff", { alpha: .5, wob: .3, two: 1 }), 0, 6, 0).renderOrder = 2; add(new T.CylinderGeometry(5.8, 5.8, .8, 40), M("#fffbe8", "#fff7c0"), 0, 0, 0); add(new T.TorusGeometry(6.1, .9, 10, 40), M("#3fae6a", "#1fd37a"), 0, .5, 0, Math.PI / 2); const out = []; for (let i = 0; i < 24; i++) { const m = ball(rr(.35, .8), [yel, pink, teal, orange][i % 4], 0, 0, 0, 12); out.push([m, rnd() * 6.28, rnd()]); } anim.push(t => out.forEach(([m, a, o]) => { const u = (t * .12 + o) % 1; const r = (1 - u) * 5 + .6; m.position.set(Math.cos(a + t * .3) * r, 12 - u * 12, Math.sin(a + t * .3) * r); }));

    // microtubules with kinesins walking cargo along them
    G = scene; [[[-70, -34, 50], [-10, -34, 6], [62, -30, -46]], [[-60, 38, -46], [4, 36, -8], [58, 44, 40]], [[84, 14, -34], [40, 26, -24], [-34, 34, -62]], [[-30, -60, 60], [-46, -16, 14], [-60, 30, -34]]].forEach((l, i) => { const c = new T.CatmullRomCurve3(l.map(p => v3(...p))), n = Math.round(c.getLength() / 2.1), list = []; for (let k = 0; k < n; k++) { const p = c.getPointAt(k / n), q = new T.Quaternion().setFromUnitVectors(v3(0, 0, 1), c.getTangentAt(k / n)); list.push({ p, q }); } const rg = []; for (let k = 0; k < 9; k++) { const g = new T.IcosahedronGeometry(.62, 1); g.translate(Math.cos(k * .698) * 1.35, Math.sin(k * .698) * 1.35, k * .23 - 1); rg.push(g); } many(merge(rg), M("#5fb8a6", "#17c9a8"), list, ["#ffffff", "#d8f3e6"]);
      const w = new T.Group(); scene.add(w); G = w; const feet = [0, 1].map(k => add(lump(3, .6, .5), M("#5b2aa0", "#b06bff"))); const legs = [0, 1].map(() => cap(.18, 2.6, M("#5b2aa0", "#b06bff"))); cap(.28, 3.4, M("#5b2aa0", "#b06bff"), 0, 6, 0); ball(3.4, [M("#ff6fae", "#ff3d9a", { wob: .2 }), M("#ffc928", "#ffd21f", { wob: .2 }), M("#59d8c9", "#2fffe0", { wob: .2 }), M("#8fd13f", "#6dff3d", { wob: .2 })][i], 0, 11, 0, 24); walkers.push({ w, c, feet, legs, u: rnd(), L: c.getLength() }); G = scene; });

    // the crowd: a cell is packed, not empty
    const free = (n, a = 30, b = 94) => { const l = []; let k = 0; while (l.length < n && k++ < n * 20) { const p = onS().multiplyScalar(Math.cbrt(rr(a ** 3, b ** 3))); if (solids.some(s => s.p.distanceTo(p) < s.r + 5) || SPOT.some(s => s.p.distanceTo(p) < 14 || s.p.clone().lerp(s.at, .5).distanceTo(p) < 8) || SPOT.some(s => s.at.distanceTo(p) < 11) || p.distanceTo(ring.position) < 15 || p.distanceTo(hero.p.clone().addScaledVector(hero.f, 15)) < 21) continue; l.push({ p, s: rr(.6, 1.25) }); } return l; }, k = small ? .45 : 1, dr = { drift: 1.1 };
    many(lump(4, .75, .7), M("#ffffff", "#ffffff", dr), free(620 * k), ["#ff9ec4", "#ffb27a", "#a78bfa", "#ffe07a", "#7fd0ff"]); many(lump(6, 1.1, 1.05), M("#4c93df", "#1c5fd0", dr), free(260 * k)); many(new T.IcosahedronGeometry(.32, 1), M("#fff4d6", "#5b6cff", { drift: 1.8 }), free(900 * k)); many(new T.TorusKnotGeometry(1.1, .36, 50, 7, 2, 3), M("#ff7f6b", "#ff5a3d", dr), free(90 * k));
    { const g = []; [0, 1.05, 2.1].forEach((x, i) => { const s = new T.IcosahedronGeometry(i ? .5 : .75, 2); s.translate(x + (i ? .35 : 0), 0, 0); g.push(s); }); const geo = merge(g), near = free(small ? 22 : 34, 32, 88); for (let i = 0; i < 9; i++) near.push({ p: v3(-6, 16, -66).add(onS().multiplyScalar(rr(14, 19))) }); for (const e of near) { const m = add(geo, M("#ffd21f", "#fff03d"), e.p.x, e.p.y, e.p.z); m.scale.setScalar(1.15); atps.push({ m, o: e.p.clone(), back: 0 }); } }
    // gene parts, close to the plasmid
    [["Promoter", "#ff4b3e", -30, 12, 58], ["RBS", "#ffc928", -20, -8, 50], ["Gene", "#46d13a", 6, 16, 60], ["Terminator", "#3f7bff", 4, -8, 66]].forEach(([n, c, x, y, z], i) => { const m = add(new T.TorusGeometry(4, 1.1, 10, 20, .95), M(c, c), x, y, z); m.geometry.translate(-3.6, -1.7, 0); parts.push({ m, o: v3(x, y, z), n, i, held: false, done: false }); });
  }

  /* ---------- the peptide you steer ---------- */
  function peptide() {
    G = scene; [...NAME].forEach((c, i) => { const col = KIND[AA[c][2]], m = add(new T.SphereGeometry(1, 26, 18), M(col, col, { own: "b" + i, far: 150 }));
      const cv = document.createElement("canvas"); cv.width = cv.height = 128; const x = cv.getContext("2d"); x.font = "800 104px 'Baloo Tamma 2', Arial Rounded MT Bold, sans-serif"; x.textAlign = "center"; x.textBaseline = "alphabetic"; x.fillStyle = "#1d1435"; const b = x.measureText(c); x.fillText(c, 64, 64 + (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; const s = new T.Mesh(new T.PlaneGeometry(1.5, 1.5), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); s.renderOrder = 4; scene.add(s); beads.push({ m, s, c, r: 1, v: v3(), hot: 0 }); P.push(v3()); Q.push(v3()); });
    const g = new T.CylinderGeometry(.34, .34, 1, 10); for (let i = 0; i < 17; i++) bonds.push(add(g, M("#fff0c9", "#ffffff")));
  }
  function heroSpot(i, out) { // the name written large, in front of the intro camera
    let r = 0, k = i; while (k >= ROWS[r]) k -= ROWS[r++]; const tall = cam.aspect < .85, h = Math.tan(cam.fov * Math.PI / 360) * 30, w = h * cam.aspect, gap = tall ? w * 2 * .92 / 8 : Math.min(w * 2 * .92 / 8, h * .47); const x0 = -gap * 3.5, y0 = tall ? h * .72 : h * .72;
    out.copy(cam.position).addScaledVector(hero.r, x0 + k * gap).addScaledVector(hero.u, y0 - r * gap * 1.02 + (still ? 0 : Math.sin(st.t * 1.3 + i * .55) * gap * .06)).addScaledVector(hero.f, 30); return gap * .49;
  }
  const hero = {};

  /* ---------- sound ---------- */
  const snd = { on: false }; function tone(f, d, v = .06, to, type = "sine") { if (!snd.on) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = snd.c = snd.c || new A(); c.resume(); const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, c.currentTime); if (to) o.frequency.exponentialRampToValueAtTime(to, c.currentTime + d); g.gain.setValueAtTime(v, c.currentTime); g.gain.exponentialRampToValueAtTime(.0001, c.currentTime + d); o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + d); }
  const blip = () => tone(320, .14, .07, 760), chord = () => [0, 4, 7, 12].forEach((k, i) => setTimeout(() => tone(330 * 2 ** (k / 12), .5, .06), i * 90));

  /* ---------- moving ---------- */
  function steer(dt) {
    const drive = st.mode === "swim" && !st.paused; let want = null, pace = 0;
    if (drive && st.auto != null) {
      if (input.go || input.x || input.y) st.auto = null; else {
        const s = SPOT[st.auto], d = s.at.clone().sub(H), L = d.length(), face = s.p.clone().sub(H).normalize();
        if (L < 2.5 || st.there) { st.there = true; want = face; pace = 0; if (F.dot(face) > .985) { st.auto = null; st.there = false; } }
        else { want = d.normalize(); pace = clamp(L * 1.5, 5, L > 50 ? 40 : 28); // go round the nucleus instead of through it
          const b = -H.dot(want), n = H.clone().addScaledVector(want, clamp(b, 0, L)); if (b > 0 && b < L && n.length() < 43) { const o = n.lengthSq() > 1 ? n.normalize() : v3(0, 1, 0); want = o.multiplyScalar(52).addScaledVector(H.clone().normalize(), 6).sub(H).normalize(); pace = 34; }
          st.stuck += st.speed < 2 ? dt : -st.stuck; if (L < (st.best ?? 1e9) - .5) { st.best = L; st.late = 0; } else st.late = (st.late || 0) + dt; if (st.stuck > 3 || st.late > 7) { H.copy(s.at); for (const p of P) p.copy(H); st.stuck = st.late = 0; } }
      }
    }
    if (drive && st.auto == null && (input.go || input.x || input.y)) {
      const r = v3().crossVectors(F, cam.up).normalize(), u = v3().crossVectors(r, F); want = F.clone().addScaledVector(r, input.x * 1.15).addScaledVector(u, input.y * .95).normalize(); pace = 17;
    }
    const fast = st.dash && st.atp > .02 && want; if (fast) { pace *= 2.1; st.atp -= dt * .3; } else st.atp = Math.min(1, st.atp + dt * .03);
    if (want) { const k = ease(st.auto != null ? 3 : 2.3, dt); F.lerp(want, k); const y = clamp(F.y / F.length(), -.88, .88); F.y = 0; F.normalize().multiplyScalar(Math.sqrt(1 - y * y)); F.y = y; F.normalize(); }
    st.speed += (pace - st.speed) * ease(pace > st.speed ? 3.4 : 2, dt); H.addScaledVector(F, st.speed * dt);
    if (H.length() > RC - 5) H.setLength(RC - 5);
    for (const s of solids) { const d = H.distanceTo(s.p); if (d < s.r + 1.6) { if (s.open) { const a = Math.atan2(H.z, H.x); if (d < 23 || a > .4 && a < 1.6) continue; } const n = H.clone().sub(s.p); if (n.lengthSq() < .01) n.set(0, 1, 0); n.normalize(); H.copy(s.p).addScaledVector(n, s.r + 1.6); if (F.dot(n) < -.92) H.addScaledVector(v3().crossVectors(n, v3(0, 1, 0)), dt * 9); } }
  }
  function chain(dt) {
    const swim = clamp(st.speed / 5, 0, 1); st.fold += ((1 - swim) - st.fold) * ease(2, dt); const r = v3().crossVectors(F, v3(0, 1, 0)).normalize(), u = v3().crossVectors(r, F), e = st.blend;
    P[0].copy(H); const t = v3();
    for (let i = 1; i < 18; i++) { const p = P[i], q = P[i - 1], _ = 0;

      p.addScaledVector(r, Math.sin(st.t * 7 - i * .7) * swim * dt * 2.2); const d = p.clone().sub(q), L = d.length() || 1; if (L > 1.3) p.copy(q).addScaledVector(d, 1.3 / L); else if (L < 1.1) p.addScaledVector(d, (1.1 / L - 1) * ease(9, dt)); }
    const cr = v3(1).applyQuaternion(cam.quaternion), cu = v3(0, 1).applyQuaternion(cam.quaternion), fo = st.fold * st.fold * (3 - 2 * st.fold); // at rest the chain folds into the name, in three rows
    for (let i = 0; i < 18; i++) { let w = 0, k = i; while (k >= ROWS[w]) k -= ROWS[w++]; t.copy(H).addScaledVector(cr, (k - 3.5) * 1.28).addScaledVector(cu, .4 - w * 1.32 + (still ? 0 : Math.sin(st.t * 1.6 + i * .6) * .08)); Q[i].copy(P[i]).lerp(t, fo); }
    const h = v3(); beads.forEach((b, i) => { const hr = heroSpot(i, h), k = clamp(e * 1.9 - i * .05, 0, 1), s = k * k * (3 - 2 * k), rad = hr + ((i ? .64 : .82 - fo * .18) - hr) * s; b.m.position.copy(h).addScaledVector(b.v, 1).lerp(Q[i], s); b.hot += ((b.near ? 1 : 0) - b.hot) * ease(9, dt); b.rad = rad; b.m.scale.setScalar(rad * (1 + b.hot * .16)); b.m.material.uniforms.flash.value = b.hot * .5; const c = cam.position.clone().sub(b.m.position).normalize(); b.s.position.copy(b.m.position).addScaledVector(c, rad * (1.03 + b.hot * .16)); b.s.up.copy(cam.up); b.s.lookAt(cam.position); b.s.scale.setScalar(rad); });
    bonds.forEach((m, i) => { const a = beads[i].m.position, b = beads[i + 1].m.position, d = b.clone().sub(a), L = d.length(); m.visible = ![5, 9].includes(i) || e > .75 && fo < .3; m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(v3(0, 1, 0), d.multiplyScalar(1 / L)); const w = beads[i + 1].rad * .95; m.scale.set(w, L, w); });
  }
  function world(dt) {
    const t = st.t, tail = P[6], q = new T.Quaternion(), one = v3(1, 1, 1), mx = new T.Matrix4(), play = st.mode === "swim" && !st.paused;
    for (const w of walkers) { w.u = (w.u + dt * 2.6 / w.L) % 1; const p = w.c.getPointAt(w.u), d = w.c.getTangentAt(w.u); w.w.position.copy(p); w.w.quaternion.setFromUnitVectors(v3(1, 0, 0), d); const ph = t * 3.2; [0, 1].forEach(k => { const a = ph + k * Math.PI, x = Math.cos(a) * 1.5, y = 2 + Math.max(0, Math.sin(a)) * 1.2; w.feet[k].position.set(x, y, k ? .5 : -.5); const m = w.legs[k], hip = v3(0, 4.6, 0), f = v3(x, y, k ? .5 : -.5), dd = hip.clone().sub(f); m.position.copy(f).addScaledVector(dd, .5); m.quaternion.setFromUnitVectors(v3(0, 1, 0), dd.normalize()); }); }
    for (const a of atps) { if (a.back > 0) { a.back -= dt; if (a.back <= 0) a.m.visible = true; continue; } a.m.rotation.y += dt * 1.2; a.m.position.y = a.o.y + Math.sin(t + a.o.x) * .6; if (play && a.m.position.distanceTo(H) < 3) { a.m.visible = false; a.back = 25; st.atp = Math.min(1, st.atp + .34); blip(); } }
    for (const l of ldopa) { if (l.held) { l.m.position.lerp(tail.clone().add(v3(0, 2, 0)), ease(7, dt)); const mouth = receptor.localToWorld(v3(0, 13, 0)); if (l.m.position.distanceTo(mouth) < 7.5 || H.distanceTo(mouth) < 6) { l.held = false; l.gone = 5; l.m.visible = false; quest.bind++; receptor.userData.open = 1; chord(); hooks.bind(quest.bind); } } else if (l.gone > 0) { l.gone -= dt; if (l.gone <= 0) { l.m.visible = true; l.m.position.copy(l.o); } } else { l.m.position.set(l.o.x + Math.sin(t * .4 + l.k) * 2, l.o.y + Math.cos(t * .5 + l.k * 2) * 2, l.o.z + Math.sin(t * .3 + l.k * 3) * 2); if (play && !ldopa.some(x => x.held) && l.m.position.distanceTo(H) < 3.6) { l.held = true; blip(); hooks.grab("levodopa"); } } l.m.rotation.x += dt * .5; l.m.rotation.y += dt * .7; }
    for (const p of parts) { if (p.done) continue; if (p.held) { p.m.position.lerp(tail.clone().add(v3(0, 2.4, 0)), ease(7, dt)); if (H.distanceTo(ring.position) < 12) { p.done = true; p.held = false; p.m.visible = false; ring.userData.slots[p.i].visible = true; quest.built++; chord(); hooks.part(p.n, quest.built); } } else { p.m.position.y = p.o.y + Math.sin(t * .8 + p.i) * 1; if (play && p.m.position.distanceTo(H) < 5) { if (p.i === quest.built && !parts.some(x => x.held)) { p.held = true; blip(); hooks.grab(p.n); } else if (p.i !== quest.built && t - (p.said || -9) > 5) { p.said = t; hooks.wrong(parts[quest.built].n); } } } p.m.rotation.z += dt * .4; }
    let moved = false; const sac = v3(60, 8, -16); for (const f of fibres) { if (!f.cut) { if (play && f.b.some(b => b.p.distanceTo(H) < 2.7)) { f.cut = true; quest.cut++; for (const b of f.b) b.v.copy(onS()).multiplyScalar(rr(3, 9)).addScaledVector(F, 6); tone(900, .2, .05, 220, "triangle"); hooks.cut(quest.cut, fibres.length); } continue; } if (f.rest) continue; moved = true; let live = false; for (const b of f.b) { const d = sac.clone().sub(b.p); const L = d.length(); if (L > 6) { b.v.addScaledVector(d, dt * 5 / L); live = true; } b.v.multiplyScalar(Math.exp(-(L > 6 ? .7 : 3) * dt)); b.p.addScaledVector(b.v, dt); fibres.im.setMatrixAt(b.i, mx.compose(b.p, q, one)); } if (!live) f.rest = true; } if (moved) fibres.im.instanceMatrix.needsUpdate = true;
    if (play) { let n = -1; let m = 1; SPOT.forEach((s, i) => { const q = Math.min(H.distanceTo(s.at) / 10, H.distanceTo(s.p) / s.d); if (q < m) { m = q; n = i; } }); if (n >= 0 && st.auto != null && n !== st.auto) n = -1; if (n !== st.near) { st.near = n; if (n >= 0) tone(520, .3, .05); hooks.near(n); } }
  }
  function look(dt) {
    const e = st.blend * st.blend * (3 - 2 * st.blend), tall = cam.aspect < .85, up = v3(0, 1, 0), sp = clamp(st.speed / 36, 0, 1);
    const want = H.clone().addScaledVector(F, -(tall ? 21 : 16) - sp * 4).addScaledVector(up, tall ? 6.5 : 6.6); if (want.length() > RC - 3) want.setLength(RC - 3); for (const s of solids) { if (s.open && want.length() < 24) continue; const d = want.distanceTo(s.p); if (d < s.r + 1.2) want.sub(s.p).setLength(s.r + 1.2).add(s.p); } if (!camP) camP = want.clone(); camP.lerp(want, ease(3.6, dt));
    cam.position.copy(hero.p).lerp(camP, e); const a = hero.p.clone().addScaledVector(hero.f, 30), b = H.clone().addScaledVector(F, 9).addScaledVector(up, (tall ? 1.5 : 2.6) * (1 - sp)); cam.up.set(0, 1, 0); cam.lookAt(a.lerp(b, e)); cam.fov = 50 + e * (tall ? 16 : 8) + sp * 9; cam.setViewOffset(innerWidth, innerHeight, tall ? 0 : -innerWidth * .1 * e * st.fold, tall ? -innerHeight * .08 * e : 0, innerWidth, innerHeight);
    st.blend = clamp(st.blend + (st.mode === "swim" ? 1 : -1) * dt / (still ? .01 : 2.4), 0, 1);
  }
  const proj = (p, out) => { out.copy(p).project(cam); return [(out.x + 1) / 2 * innerWidth, (1 - out.y) / 2 * innerHeight, out.z < 1]; };
  let last = 0, slow = 0, n = 0;
  function tick(dt) { st.t += dt; U.t.value = st.t; const s = st.stainTo - st.stain; st.stain = Math.abs(s) < .01 ? st.stainTo : st.stain + s * ease(4, dt); U.s.value = st.stain; if (!still) for (const f of anim) f(st.t, dt); steer(dt); world(dt); look(dt); chain(dt); if (!st.sim) ren.render(scene, cam); }
  function loop(now) { requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (!st.on || document.hidden) return; tick(clamp(raw, 0, .05)); hooks.tick(st, proj); if (raw < .2) { slow += raw; if (++n === 50) { if (slow / 50 > .026 && st.pr > .8) { st.pr = Math.max(.75, st.pr * .8); size(); } slow = n = 0; } } }
  function size() { if (!innerWidth || !innerHeight) return; ren.setPixelRatio(st.pr); ren.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
  async function load(canvas, h) {
    hooks = h; T = await import("three"); try { await Promise.race([document.fonts.load("800 40px 'Baloo Tamma 2'"), new Promise(r => setTimeout(r, 2500))]); } catch (e) { }
    Object.assign(U, { t: { value: 0 }, s: { value: 0 }, fog: { value: new T.Color("#8fded3") }, far: { value: 80 } }); ren = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); st.pr = Math.min(devicePixelRatio || 1, small ? 1.5 : 2); ren.setClearColor("#8fded3"); scene = new T.Scene(); cam = new T.PerspectiveCamera(50, 1, .5, 400);
    const at = (p, a, y, r) => ({ p, at: a, y, d: r || p.distanceTo(a) * .8 }), wl = (x, y, z, y2, sd = 9) => { const p = v3(x, y, z).setLength(90), side = v3().crossVectors(p, v3(0, 1, 0)).normalize().multiplyScalar(sd); return at(p, p.clone().multiplyScalar(.79).add(side).add(v3(0, 5, 0)), y2); };
    SPOT = { home: at(v3(), v3(23, 9, 38), 30, 30), jss: at(v3(-34, 2, 0), v3(-57, 10, 15), 16, 24), hack: at(v3(42, -34, 24), v3(27, -26, 45), 12), labs: at(v3(-50, -12, -34), v3(-52, -4, -58), 9), cell: wl(-.84, .14, .5, 9), tuda: at(v3(-12, 6, 64), v3(-25, 9, 44), 13), immuno: wl(.36, .24, .9, 9), tucan: wl(.9, -.06, .43, 11), futury: at(v3(60, 8, -16), v3(47, 14, 9), 13), l2m: at(v3(42, -10, -56), v3(24, 0, -42), 12), gym: at(v3(-6, 16, -66), v3(15, 20, -51), 13), next: wl(-.45, .1, -.89, 14, -11) }; SPOT = STOPS.map(s => SPOT[s.id]);
    H = v3(32, 9, 40); F = v3(-.62, -.1, -.78).normalize(); hero.p = v3(30, 14, 62); hero.f = (innerWidth > innerHeight ? v3(-.7, -.15, -.7) : v3(-.42, -.14, -.9)).normalize(); hero.r = v3().crossVectors(hero.f, v3(0, 1, 0)).normalize(); hero.u = v3().crossVectors(hero.r, hero.f); cam.position.copy(hero.p);
    build(); peptide(); for (const p of P) p.copy(H); size(); addEventListener("resize", size); for (const f of anim) f(0, 0); tick(.016); last = performance.now(); ready = true; requestAnimationFrame(loop);
  }
  return { load, st, input, quest, goTo(i) { st.auto = i; st.near = -2; st.stuck = st.late = 0; st.best = 1e9; st.there = false; }, swim() { st.mode = "swim"; }, rest() { st.mode = "intro"; st.auto = null; }, stain(v) { st.stainTo = v ? 1 : 0; }, sound(v) { snd.on = v; blip(); }, spots: () => SPOT, beads, info: () => ({ H: H.toArray().map(x => +x.toFixed(1)), speed: +st.speed.toFixed(1), near: st.near, auto: st.auto, atp: +st.atp.toFixed(2), calls: ren.info.render.calls, tris: ren.info.render.triangles, pr: st.pr }), _dbg: () => ({ H, F, P, tick, parts, ldopa, fibres, ring, receptor, solids }) };
})();
