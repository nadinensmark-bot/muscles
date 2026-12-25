/* Celá postava: figurína, na které se ukazují svaly a tejpy. */
import * as THREE from 'three';
import { makePasy, patchPasy, makeBody2, lin } from './pasy.js';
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
export function createBody(canvas) {
  const D = window.POSTAVA, bin = Uint8Array.from(atob(D.b64), (c) => c.charCodeAt(0)), qi = new Int16Array(bin.buffer, 0, D.nv * 3), P0 = Float32Array.from(qi, (v) => v * D.s), [P, T] = loop(P0, new Uint16Array(bin.buffer, D.o, D.nt * 3));
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!window.__stop }); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.02; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 20, 900);
  scene.add(new THREE.HemisphereLight(0xfff6f8, 0xe2cfd8, 1.55)); const key = new THREE.DirectionalLight(0xfff1ea, 1.9), rim = new THREE.DirectionalLight(0xe6dcff, 1.1); scene.add(key, rim, key.target); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -70, right: 70, top: 100, bottom: -100, near: 50, far: 500 }); key.shadow.bias = -.0012; key.shadow.normalBias = .6; key.shadow.radius = 6;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(T, 1)); g.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .62, sheen: .5, sheenRoughness: .5, sheenColor: new THREE.Color(0xffd9e2) }), PS = makePasy(THREE);
  /* figurína s malovaným topem, šortkami a vlasy */
  patchPasy(mat, PS.U, `vec3 bp=vPp;float ax=abs(bp.x);vec3 sk=vec3(.80,.56,.47),wr=vec3(.60,.50,.66),hr=vec3(.20,.115,.10);
    float neckl=bp.z>1.5?121.5+max(0.,ax-3.)*1.25:125.5+max(0.,ax-3.)*.8;
    float top=smoothstep(106.6,106.9,bp.y)*step(bp.y,133.)*(1.-smoothstep(neckl-.12,neckl+.12,bp.y))*(1.-smoothstep(12.3,12.55,ax-max(0.,121.-bp.y)*.8));
    float sh=smoothstep(69.5,69.9,bp.y)*(1.-smoothstep(94.,94.4,bp.y))*step(ax,20.5);
    float hair=smoothstep(-.35,.35,(bp.y-150.)+(4.2-bp.z)*1.15-max(0.,bp.z-6.)*.9)*step(142.,bp.y+max(0.,4.-bp.z)*.8);
    diffuseColor.rgb=mix(sk,wr,clamp(top+sh,0.,1.));diffuseColor.rgb=mix(diffuseColor.rgb,hr,hair);`);
  const mesh = new THREE.Mesh(g, mat); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
  const bun = new THREE.Mesh(new THREE.SphereGeometry(4.3, 32, 24), new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.20, .115, .10), roughness: .55 })); bun.scale.set(1.05, .92, .95); bun.position.set(0, 161.5, -5.2); bun.castShadow = true; scene.add(bun);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 48), new THREE.ShadowMaterial({ opacity: .16 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const mz = makeBody2(THREE, 'Z', '#3f8f82'), mu = makeBody2(THREE, 'Ú', '#7a62b8'), marks = [];
  const c = { yaw: new Spring(0, 3), pitch: new Spring(.04, 3), y: new Spring(82, 3), h: new Spring(182, 3), x: new Spring(0, 3) }; let heat = new Spring(0, 4), t = 0, strips = [], ratio = Math.min(devicePixelRatio || 1, 2), slow = 0, fr = 0;
  const tmp = new THREE.Vector3(), nn = new THREE.Vector3();
  const api = {
    cam: c, reduced: false,
    resize() { const r = canvas.getBoundingClientRect(); if (!r.width) return; R.setPixelRatio(ratio); R.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; },
    /* co se ukazuje: { m: 'sval' | 'tejp', l: pruhy, mir, v: [yaw, pitch, střed y, výška záběru, střed x] } */
    set(s, snap) {
      strips = (s?.l || []).map((l) => ({ ...l, c: typeof l.c === 'string' ? lin(l.c) : l.c })); PS.U.pMode.value = s?.m === 'tejp' ? 0 : 1; PS.U.pMir.value = s?.mir ? 1 : 0; heat.x = 0; heat.v = 0; heat.t = 1; PS.set(strips);
      for (const m of marks) scene.remove(m); marks.length = 0; if (s?.m !== 'tejp' && s?.znacky !== false) for (const l of strips) for (const [i, M, on] of [[0, mz, l.z], [l.p.length - 1, mu, l.u]]) { if (on === 0) continue; const sp = new THREE.Sprite(M); sp.position.fromArray(l.p[i]); sp.userData.n = l.n[i]; sp.userData.p = l.p[i]; marks.push(sp); scene.add(sp); }
      if (s?.v !== null) api.pohled(s?.v); if (snap) { for (const k in c) { c[k].x = c[k].t; c[k].v = 0; } heat.x = 1; }
    },
    pohled(v = [0, .04, 82, 182, 0]) { const o = c.yaw.x, y = v[0] + Math.round((o - v[0]) / (2 * Math.PI)) * 2 * Math.PI; [c.yaw.t, c.pitch.t, c.y.t, c.h.t, c.x.t] = [y, v[1], v[2], v[3], v[4] || 0]; },
    /* kolik kterého tejpu už je nalepeno (pole 0–1) */
    lepit(K) { strips.forEach((s, i) => { s.k = K[i] ?? 0; }); PS.set(strips); },
    frame(dt) {
      t += dt; heat.step(dt); PS.U.pHeat.value = Math.min(1, heat.x) * (api.reduced ? .96 : .93 + .05 * Math.sin(t * 2.4)); PS.U.pTime.value = t; for (const k in c) c[k].step(dt);
      const need = Math.max(c.h.x, c.h.x * .55 / cam.aspect), d = need / (2 * Math.tan(cam.fov * Math.PI / 360)), y = c.yaw.x, p = c.pitch.x, cx = c.x.x;
      cam.position.set(cx + Math.sin(y) * Math.cos(p) * d, c.y.x + Math.sin(p) * d, Math.cos(y) * Math.cos(p) * d); cam.lookAt(cx, c.y.x, 0); cam.near = Math.max(5, d - 90); cam.far = d + 120; cam.updateProjectionMatrix();
      key.position.set(cx + Math.sin(y - .75) * 170, c.y.x + 130, Math.cos(y - .75) * 170); key.target.position.set(cx, c.y.x, 0); rim.position.set(Math.sin(y + 2.6) * 150, 160, Math.cos(y + 2.6) * 150);
      for (const m of marks) { nn.fromArray(m.userData.n); tmp.fromArray(m.userData.p); const f = tmp.clone().sub(cam.position).normalize().dot(nn) < .1; m.visible = heat.x > .4 && f; m.position.copy(tmp).addScaledVector(nn, .4); m.scale.setScalar(need * .034); }
      floor.visible = p > -.02; R.render(scene, cam);
      if (dt > .001 && dt < .24 && !window.__stop) { fr++; if (dt > .036) slow++; if (fr > 90) { if (slow > 45 && ratio > 1) { ratio = Math.max(1, ratio - .5); api.resize(); } fr = slow = 0; } }
    },
  };
  return api;
}
