/* Celá postava: figurína, na které se ukazují svaly a tejpy. */
import * as THREE from 'three';
import { makeVlasy } from './vlasy3d.js';
import { makePasy, patchPasy, makeBody2, lin, podPrstem } from './pasy.js';
class Spring { constructor(x, w) { this.x = this.t = x; this.v = 0; this.w = w; } step(dt) { const n = Math.max(1, Math.ceil(dt / .016)), h = dt / n; for (let i = 0; i < n; i++) { this.v += (this.w * this.w * (this.t - this.x) - 2 * this.w * this.v) * h; this.x += this.v * h; } } }
/* jedno Loopovo dělení, ať je figurína hladká */
function loop(P, F) {
  const n = P.length / 3, key = new Map(), E = [], mid = (a, b, c) => { const k = a < b ? a * n + b : b * n + a; let e = key.get(k); if (e === undefined) { e = E.length; key.set(k, e); E.push([a, b, c, -1]); } else E[e][3] = c; return e; };
  const T = new Uint32Array(F.length * 4); for (let i = 0, o = 0; i < F.length; i += 3) { const a = F[i], b = F[i + 1], c = F[i + 2], x = n + mid(a, b, c), y = n + mid(b, c, a), z = n + mid(c, a, b); T.set([a, x, z, b, y, x, c, z, y, x, y, z], o); o += 12; }
  const Q = new Float32Array((n + E.length) * 3), S = new Float32Array(n * 3), K = new Uint8Array(n), bd = new Uint8Array(n);
  E.forEach(([a, b, c, d], i) => { for (let k = 0; k < 3; k++) { const m = P[3 * a + k] + P[3 * b + k]; Q[3 * (n + i) + k] = d < 0 ? m * .5 : m * .375 + (P[3 * c + k] + P[3 * d + k]) * .125; S[3 * a + k] += P[3 * b + k]; S[3 * b + k] += P[3 * a + k]; } K[a]++; K[b]++; if (d < 0) bd[a] = bd[b] = 1; });
  for (let i = 0; i < n; i++) { const b = bd[i] ? 0 : K[i] === 3 ? 3 / 16 : 3 / (8 * Math.max(1, K[i])); for (let k = 0; k < 3; k++) Q[3 * i + k] = P[3 * i + k] * (1 - K[i] * b) + S[3 * i + k] * b; }
  return [Q, T];
}
/* váhy kostí pro zjemněnou síť: nový bod na hraně bere půl z každého konce (stejné pořadí jako loop) */
function vahy(b, n, F) {
  const I = [], W = [], o = n * 4, key = new Set(); for (let i = 0; i < o; i++) { I.push(b[i]); W.push(b[o + i] / 255); }
  const mid = (a, c) => { const k = a < c ? a * n + c : c * n + a; if (key.has(k)) return; key.add(k); const m = new Map(); for (const v of [a, c]) for (let j = 0; j < 4; j++) { const w = b[o + v * 4 + j] / 510; if (w) m.set(b[v * 4 + j], (m.get(b[v * 4 + j]) || 0) + w); } const e = [...m].sort((p, q) => q[1] - p[1]).slice(0, 4), s = e.reduce((p, q) => p + q[1], 0); for (let j = 0; j < 4; j++) { I.push(e[j]?.[0] || 0); W.push((e[j]?.[1] || 0) / s); } };
  for (let i = 0; i < F.length; i += 3) { const a = F[i], c = F[i + 1], d = F[i + 2]; mid(a, c); mid(c, d); mid(d, a); }
  return [new Uint8Array(I), new Float32Array(W)];
}
/* Polohy těla: otočení kloubů ve stupních (osy x vpravo od diváka, y nahoru, z dopředu). Bez polohy figurína stojí. */
export const KLID = { pos: [0, 0, 0], k: {} };
export function createBody(canvas) {
  const D = window.POSTAVA, bin = Uint8Array.from(atob(D.b64), (c) => c.charCodeAt(0)), qi = new Int16Array(bin.buffer, 0, D.nv * 3), P0 = Float32Array.from(qi, (v) => v * D.s), F0 = new Uint16Array(bin.buffer, D.o, D.nt * 3), [P, T] = loop(P0, F0), KO = window.KOSTRA, [si, sw] = vahy(Uint8Array.from(atob(KO.b64), (c) => c.charCodeAt(0)), D.nv, F0);
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!window.__stop }); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.02; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 20, 900);
  scene.add(new THREE.HemisphereLight(0xfff6f8, 0xe2cfd8, 1.55)); const key = new THREE.DirectionalLight(0xfff1ea, 1.9), rim = new THREE.DirectionalLight(0xe6dcff, 1.1); scene.add(key, rim, key.target); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -70, right: 70, top: 100, bottom: -100, near: 50, far: 500 }); key.shadow.bias = -.0012; key.shadow.normalBias = .6; key.shadow.radius = 6;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(T, 1)); g.computeVertexNormals();
  /* povrch z fotek (vymyšlená osoba z AI): předek a záda promítnuté z klidové polohy, na obličeji ostřejší výřez */
  const tx = (u) => { const t = new THREE.TextureLoader().load(u); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, KUZE = { uT: { value: tx('obr/telo.webp') }, uH: { value: tx('obr/telo-h.webp') }, uB: { value: tx('obr/telo-b.webp') } };
  const mat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(1.3, 1.36, 1.42), roughness: .58, specularIntensity: .55 }), PS = makePasy(THREE); Object.assign(PS.U, KUZE);
  mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uT,uH,uB;'); };
  patchPasy(mat, PS.U, `vec3 bp=vPp,bn=normalize(vPn);float ax=abs(bp.x),fr=smoothstep(-.22,.22,bn.z),bi=2.6*(1.-smoothstep(.12,.42,abs(bn.z)));
    vec2 bu=vec2(clamp(ax/60.,.001,.999)*.5,(bp.y+1.)/170.);vec3 ko=mix(texture2D(uT,bu+vec2(.5,0.),bi).rgb,texture2D(uT,bu,bi).rgb,fr);
    float hl=smoothstep(137.,141.,bp.y)*fr;ko=mix(ko,texture2D(uH,vec2((bp.x+11.5)/23.,(bp.y-133.)/31.),bi*.8).rgb,hl);
    float usi=smoothstep(7.,7.4,ax)*smoothstep(7.2,6.2,bp.z)*smoothstep(143.5,144.5,bp.y),bok=max(smoothstep(.34,.72,abs(bn.x))*smoothstep(7.5,4.5,bp.z-smoothstep(.8,1.,abs(bn.x))*3.),usi)*smoothstep(133.,138.,bp.y);
    ko=mix(ko,texture2D(uB,vec2((17.2-bp.z)/31.2,(bp.y-126.)/38.1),1.2*(1.-smoothstep(.2,.5,abs(bn.x)))).rgb,bok);
    float hair=smoothstep(-.4,2.4,(bp.y-152.4)+(4.2-bp.z)*1.15-max(0.,bp.z-6.)*.9)*step(142.,bp.y+max(0.,4.-bp.z)*.8);
    ko=mix(ko,vec3(.075,.036,.020),hair*.9);diffuseColor.rgb*=ko;`);
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  const kosti = KO.k.map(([n, p, x, y, z]) => { const b = new THREE.Bone(); b.name = n; const q = p < 0 ? null : KO.k[p]; b.position.set(x - (q ? q[2] : 0), y - (q ? q[3] : 0), z - (q ? q[4] : 0)); return b; }), K = {}; KO.k.forEach(([n, p], i) => { K[n] = kosti[i]; if (p >= 0) kosti[p].add(kosti[i]); });
  const mesh = new THREE.SkinnedMesh(g, mat); mesh.frustumCulled = false; mesh.add(kosti[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(kosti)); const koren = kosti[0].position.clone(); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
  /* vlasy z hlavy přenesené na lebku postavy: posun, sklon, měřítko a poměr poloměrů po směrech */
  { const VT = {"m":[0.9288,147.7677,3.38,0.1227],"c":[0.0,151.569,2.913],"r":[0.973,0.969,0.969,0.971,0.971,0.97,0.973,0.966,0.965,0.968,0.966,0.962,0.963,0.962,0.965,0.963,0.958,0.963,0.965,0.962,0.963,0.962,0.966,0.968,0.965,0.966,0.973,0.97,0.971,0.971,0.969,0.969,0.983,0.988,0.982,0.979,0.977,0.982,0.977,0.971,0.969,0.969,0.968,0.97,0.974,0.979,0.982,0.981,0.977,0.981,0.982,0.979,0.974,0.97,0.968,0.969,0.969,0.971,0.977,0.982,0.977,0.979,0.982,0.988,0.997,0.996,0.997,0.996,0.989,0.99,0.987,0.978,0.974,0.98,0.985,0.995,0.99,0.996,1.0,1.004,1.006,1.004,1.0,0.996,0.99,0.995,0.985,0.98,0.974,0.978,0.987,0.99,0.989,0.996,0.997,0.996,1.015,1.014,1.013,1.016,1.008,1.003,0.994,0.988,0.975,0.984,0.991,1.007,1.016,1.036,1.036,1.035,1.037,1.035,1.036,1.036,1.016,1.007,0.991,0.984,0.975,0.988,0.994,1.003,1.008,1.016,1.013,1.014,1.011,1.013,1.017,1.017,1.017,0.997,0.97,0.963,0.977,0.985,0.997,1.031,1.051,1.067,1.067,1.063,1.072,1.063,1.067,1.067,1.051,1.031,0.997,0.985,0.977,0.963,0.97,0.997,1.017,1.017,1.017,1.013,1.005,1.005,1.012,1.009,0.983,0.964,0.962,0.973,0.981,0.984,1.013,1.027,1.068,1.092,1.094,1.104,1.108,1.104,1.094,1.092,1.068,1.027,1.013,0.984,0.981,0.973,0.962,0.964,0.983,1.009,1.012,1.005,1.007,0.998,0.991,0.98,0.972,0.961,0.962,0.971,0.978,0.995,1.025,1.046,1.078,1.103,1.12,1.12,1.12,1.12,1.12,1.103,1.078,1.046,1.025,0.995,0.978,0.971,0.962,0.961,0.972,0.98,0.991,0.998,1.026,1.02,1.007,0.99,0.97,0.964,0.978,0.992,1.001,1.012,1.039,1.075,1.101,1.12,1.12,1.12,1.12,1.12,1.12,1.12,1.101,1.075,1.039,1.012,1.001,0.992,0.978,0.964,0.97,0.99,1.007,1.02,1.024,0.9,0.935,1.009,0.988,0.973,0.997,0.982,1.012,1.036,1.056,1.1,1.119,1.12,1.12,1.12,1.12,1.12,1.12,1.12,1.119,1.1,1.056,1.036,1.012,0.982,0.997,0.973,0.988,1.009,0.935,0.9,1.12,0.9,0.9,1.024,0.998,0.993,1.034,1.1,1.008,1.059,1.081,1.117,1.12,1.12,1.12,1.12,1.12,1.12,1.12,1.12,1.12,1.117,1.081,1.059,1.008,1.1,1.034,0.993,0.998,1.024,0.9,0.9,1.074,0.9,0.951,1.03,1.001,1.011,1.059,1.078,1.037,1.075,1.094,1.12,1.12,1.12,1.12,1.12,1.12,1.12,1.12,1.12,1.12,1.12,1.094,1.075,1.037,1.078,1.059,1.011,1.001,1.03,0.951,0.9,1.12,1.003,0.945,0.9,0.997,1.027,1.088,1.12,1.071,1.041,1.058,1.084,1.1,1.096,1.086,1.098,1.108,1.098,1.086,1.096,1.1,1.084,1.058,1.041,1.071,1.12,1.088,1.027,0.997,0.9,0.945,1.003,1.12,1.12,1.108,1.018,0.936,1.036,1.016,1.027,1.001,0.983,0.9,1.028,1.031,1.01,1.001,0.984,0.997,0.984,1.001,1.01,1.031,1.028,0.9,0.983,1.001,1.027,1.016,1.036,0.936,1.018,1.108,1.12,0.9,1.055,1.12,1.12,1.12,0.918,0.97,1.008,0.9,0.9,0.9,0.9,0.9,0.9,0.9,0.9,0.9,0.9,0.9,0.9,0.9,0.9,0.9,0.9,0.9,1.008,0.97,0.918,1.12,1.12,1.12,1.055,0.9,0.9,0.9,0.96,0.9,0.9,0.9,0.9,0.9,0.9,0.9,0.9,0.928,0.929,0.9,0.9,0.9,0.9,0.9,0.929,0.928,0.9,0.9,0.9,0.9,0.9,0.9,0.9,0.9,0.96,0.9,0.9,1.12,1.12,1.12,1.108,1.12,0.931,0.9,0.9,0.9,0.9,0.9,0.9,0.9,0.9,1.032,1.04,1.12,1.04,1.032,0.9,0.9,0.9,0.9,0.9,0.9,0.9,0.9,0.931,1.12,1.108,1.12,1.12]}, hk = KO.k[7], co = Math.cos(VT.m[3]), si_ = Math.sin(VT.m[3]), [cx, cy, cz] = VT.c, NA = 32, NB = 16;
    const sed = (a) => { for (let i = 0; i < a.length; i += 3) { const x = a[i] * VT.m[0], y0 = a[i + 1] * VT.m[0], z0 = a[i + 2] * VT.m[0], y = y0 * co - z0 * si_ + VT.m[1], z = y0 * si_ + z0 * co + VT.m[2], dx = x - cx, dy = y - cy, dz = z - cz, r = Math.hypot(dx, dy, dz) || 1;
      const v = Math.min(NB - 1.001, Math.max(0, Math.acos(dy / r) / Math.PI * NB - .5)), u = ((Math.atan2(dx, dz) / 2 / Math.PI * NA) + NA) % NA, i0 = Math.floor(v), j0 = Math.floor(u), f = v - i0, h = u - j0, q = (m, n) => VT.r[m * NA + n % NA], k = (q(i0, j0) * (1 - h) + q(i0, j0 + 1) * h) * (1 - f) + (q(i0 + 1, j0) * (1 - h) + q(i0 + 1, j0 + 1) * h) * f;
      a[i] = cx + dx * k - hk[2]; a[i + 1] = cy + dy * k - hk[3]; a[i + 2] = cz + dz * k - hk[4]; } return VT.m[0]; };
    K.hlava.add(makeVlasy(THREE, tx, new THREE.Color(1.25, 1.3, 1.4), sed)); }
  const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 48), new THREE.ShadowMaterial({ opacity: .16 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.position.y = -.25; scene.add(floor);
  /* nábytek k polohám: taburet a stůl, objeví se s polohou */
  const latka = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#e3b9c6'), roughness: .85, sheen: .6, sheenColor: new THREE.Color('#fff0f3') }), drevo = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#d9bfa6'), roughness: .6 }), REK = {};
  const valec = (r, h, m, o = 2.5) => { const q = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; q.push(new THREE.Vector2(r - o + Math.sin(a) * o, h / 2 - o + Math.cos(a) * o)); } const e = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, h / 2), ...q, ...q.slice().reverse().map((v) => new THREE.Vector2(v.x, -v.y)), new THREE.Vector2(0, -h / 2)].reverse(), 48), m); e.castShadow = e.receiveShadow = true; return e; };
  { const s = new THREE.Group(), a = valec(21, 14, latka, 4), b = valec(19, 26, drevo, 1); a.position.y = 31; b.position.y = 13; s.add(a, b); s.position.set(0, 0, -46); REK.stolicka = s;
    const u = new THREE.Group(), d = valec(38, 3.4, drevo, 1.5), n = valec(4, 72, drevo, .5), p = valec(20, 3, drevo, 1.4); d.scale.z = .62; d.position.y = 74.3; n.position.y = 37; p.position.y = 1.5; u.add(d, n, p); u.position.set(0, 0, 64); REK.stul = u; for (const k in REK) { REK[k].visible = false; REK[k].scale.setScalar(.001); scene.add(REK[k]); } }
  const mz = makeBody2(THREE, 'Z', '#3f8f82'), mu = makeBody2(THREE, 'Ú', '#7a62b8'), marks = [];
  const c = { yaw: new Spring(0, 3), pitch: new Spring(.04, 3), y: new Spring(82, 3), h: new Spring(182, 3), x: new Spring(0, 3), z: new Spring(0, 3) }; let heat = new Spring(0, 4), prace = new Spring(0, 4), obe = 0, t = 0, strips = [], ratio = Math.min(devicePixelRatio || 1, 2), slow = 0, fr = 0;
  /* přechod mezi polohami: každý kloub se plynule přetočí */
  const po = { t: 1, T: 1, a: null, b: null, kot: null, kot0: null, id: null, dal: null }, qa = kosti.map(() => new THREE.Quaternion()), qb = kosti.map(() => new THREE.Quaternion()), osa = new THREE.Vector3();
  /* chodidla: pata a špička obou nohou, podle nich figurína vždycky stojí na zemi a nohy po ní nekloužou */
  const sp = ['L', 'R'].flatMap((q) => { const m = q === 'L' ? 1 : -1, j = (n) => KO.k.find((x) => x[0] === n + q), v = (n, x, y, z) => { const k = j(n); return [K[n + q], new THREE.Vector3(x * m - k[2], y - k[3], z - k[4])]; }; return [v('noha', 18.4, 0, -1), v('prstce', 16.8, 0, 20.1), v('prstce', 21.6, 0, 13)]; }), bz = { L: KO.k.find((x) => x[0] === 'nohaL')[4], R: KO.k.find((x) => x[0] === 'nohaR')[4] }, pv = new THREE.Vector3();
  const poloz = (e) => {
    for (const k in REK) { const q = REK[k], w = (q.userData.do || 0) * e + (q.userData.z || 0) * (1 - e); q.visible = w > .01; q.scale.setScalar(Math.max(.001, w)); }
    kosti.forEach((b, i) => b.quaternion.slerpQuaternions(qa[i], qb[i], e)); kosti[0].position.copy(koren); mesh.updateMatrixWorld(true);
    let lo = 1e9; for (const [b, v] of sp) lo = Math.min(lo, pv.copy(v).applyMatrix4(b.matrixWorld).y);
    const n = po.kot || 'R'; pv.setFromMatrixPosition(K['noha' + n].matrixWorld); kosti[0].position.y -= lo; kosti[0].position.z += bz[n] - pv.z;
  };
  const prejdi = (p, snap, T) => {
    for (const k in REK) { REK[k].userData.z = REK[k].visible ? REK[k].scale.x : 0; REK[k].userData.do = p.r === k ? 1 : 0; }
    kosti.forEach((b, i) => { qa[i].copy(b.quaternion); const r = p.k[b.name] || [0, 0, 0], a = Math.hypot(...r); if (a) qb[i].setFromAxisAngle(osa.set(...r).divideScalar(a), a * Math.PI / 180); else qb[i].identity(); });
    po.kot = p.kotva || po.kot0; po.kot0 = p.kotva; po.T = T || (po.dal ? 1.1 : 1.7); po.t = 0; if (snap || api.reduced) { po.t = po.T; poloz(1); }
  };
  const tmp = new THREE.Vector3(), nn = new THREE.Vector3(), paprsek = new THREE.Raycaster(), mys = new THREE.Vector2(); mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 85, 0), 400);
  const nejbliz = (p) => { let b = 0, m = 1e9; for (let i = 0; i < P.length; i += 3) { const d = (P[i] - p[0]) ** 2 + (P[i + 1] - p[1]) ** 2 + (P[i + 2] - p[2]) ** 2; if (d < m) { m = d; b = i / 3; } } return b; };
  const api = {
    cam: c, reduced: false,
    resize() { const r = canvas.getBoundingClientRect(); if (!r.width) return; R.setPixelRatio(ratio); R.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; },
    /* co se ukazuje: { m: 'sval' | 'tejp', l: pruhy, mir, v: [yaw, pitch, střed y, výška záběru, střed x] } */
    set(s, snap) {
      strips = (s?.l || []).map((l) => ({ ...l, c: typeof l.c === 'string' ? lin(l.c) : l.c })); PS.U.pMode.value = s?.m === 'tejp' ? 0 : 1; PS.U.pMir.value = s?.mir ? 1 : 0; heat.x = 0; heat.v = 0; heat.t = 1; PS.set(strips);
      for (const m of marks) scene.remove(m); marks.length = 0; if (s?.m !== 'tejp' && s?.znacky !== false) for (const l of strips) for (const [i, M, on] of [[0, mz, l.z], [l.p.length - 1, mu, l.u]]) { if (on === 0) continue; const sp = new THREE.Sprite(M); sp.position.fromArray(l.p[i]); sp.userData.n = l.n[i]; sp.userData.p = l.p[i]; sp.userData.i = nejbliz(l.p[i]); marks.push(sp); scene.add(sp); }
      if (s?.v !== null) api.pohled(s?.v); if (snap) { for (const k in c) { c[k].x = c[k].t; c[k].v = 0; } heat.x = 1; }
    },
    pohled(v = [0, .04, 82, 182, 0]) { const o = c.yaw.x, y = v[0] + Math.round((o - v[0]) / (2 * Math.PI)) * 2 * Math.PI; [c.yaw.t, c.pitch.t, c.y.t, c.h.t, c.x.t, c.z.t] = [y, v[1], v[2], v[3], v[4] || 0, v[5] || 0]; },
    /* zaujmout polohu { pos, k: { kloub: [x, y, z] }, T: vteřiny } */
    poza(p, snap, T) {
      p = p || KLID; if (po.id === p && !snap) return; const pres = !snap && (p.pres || po.id?.pres); po.id = p; po.dal = pres && pres !== p ? p : null; prejdi(po.dal ? pres : p, snap, T);
    },
    /* jak moc sval zrovna pracuje, 0–1; obě strany, nebo jen levá */
    prace(x, o) { prace.t = x; obe = o; },
    /* kolik kterého tejpu už je nalepeno (pole 0–1) */
    lepit(K) { strips.forEach((s, i) => { s.k = K[i] ?? 0; }); PS.set(strips); },
    /* bod pod prstem v klidové poloze a svaly, které tam leží */
    najdi(x, y, K, vule) {
      const r = canvas.getBoundingClientRect(); mys.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); paprsek.setFromCamera(mys, cam); const h = paprsek.intersectObject(mesh, false)[0]; if (!h) return null;
      const f = h.face, b = THREE.Triangle.getBarycoord(h.point, ...[f.a, f.b, f.c].map((i) => mesh.getVertexPosition(i, new THREE.Vector3())), new THREE.Vector3()), N = g.attributes.normal.array, p = [0, 0, 0], n = [0, 0, 0];
      [[f.a, b.x], [f.b, b.y], [f.c, b.z]].forEach(([i, w]) => { for (let k = 0; k < 3; k++) { p[k] += P[3 * i + k] * w; n[k] += N[3 * i + k] * w; } }); if (p[0] < 0) { p[0] = -p[0]; n[0] = -n[0]; } return podPrstem(p, n, K, vule);
    },
    priblizit(k) { c.h.t = Math.min(190, Math.max(26, c.h.t / k)); },
    otocit() { c.yaw.t += Math.PI; },
    frame(dt) {
      t += dt; if (po.t < po.T) { po.t = Math.min(po.T, po.t + dt); const u = po.t / po.T; poloz(u * u * u * (u * (u * 6 - 15) + 10)); if (u >= 1 && po.dal) { const p = po.dal; po.dal = null; prejdi(p); } } heat.step(dt); prace.step(dt); PS.U.pW.value.set(prace.x, obe ? prace.x : 0); PS.U.pHeat.value = Math.min(1, heat.x) * (api.reduced ? .96 : .93 + .05 * Math.sin(t * 2.4)); PS.U.pTime.value = t; for (const k in c) c[k].step(dt);
      const need = Math.max(c.h.x, c.h.x * .55 / cam.aspect), d = need / (2 * Math.tan(cam.fov * Math.PI / 360)), y = c.yaw.x, p = c.pitch.x, cx = c.x.x, cz = c.z.x;
      cam.position.set(cx + Math.sin(y) * Math.cos(p) * d, c.y.x + Math.sin(p) * d, cz + Math.cos(y) * Math.cos(p) * d); cam.lookAt(cx, c.y.x, cz); cam.near = Math.max(5, d - 110); cam.far = d + 160; cam.updateProjectionMatrix();
      key.position.set(cx + Math.sin(y - .75) * 170, c.y.x + 130, cz + Math.cos(y - .75) * 170); key.target.position.set(cx, c.y.x, cz); rim.position.set(Math.sin(y + 2.6) * 150, 160, Math.cos(y + 2.6) * 150);
      for (const m of marks) { tmp.fromArray(m.userData.p); nn.fromArray(m.userData.n).add(tmp); mesh.applyBoneTransform(m.userData.i, tmp); mesh.applyBoneTransform(m.userData.i, nn); nn.sub(tmp).normalize(); const f = tmp.clone().sub(cam.position).normalize().dot(nn) < .1; m.visible = heat.x > .4 && f; m.position.copy(tmp).addScaledVector(nn, .4); m.scale.setScalar(need * .034); }
      floor.visible = p > -.02; R.render(scene, cam);
      if (dt > .001 && dt < .24 && !window.__stop) { fr++; if (dt > .036) slow++; if (fr > 90) { if (slow > 45 && ratio > 1) { ratio = Math.max(1, ratio - .5); api.resize(); } fr = slow = 0; } }
    },
  };
  return api;
}
