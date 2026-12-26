/* 3D scéna: hlava, vlasy, tělo s rukama a kámen gua sha. Souřadnice jsou v centimetrech,
   +x je na obrazovce vpravo (postava se chová jako odraz v zrcadle), +y nahoru, +z k divákovi. */
import * as THREE from 'three';
import { makePasy, PASY_GLSL, makeBody2, lin, podPrstem } from './pasy.js';

const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const jerk = (t) => { t = clamp(t); return t * t * t * (10 + t * (6 * t - 15)); }; /* plynulý rozjezd i dojezd */
const mirror = (p) => p.map((q) => [-q[0], q[1], q[2]]);

function unpack(src) {
  const raw = atob(src.b64), bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  const T = { f4: Float32Array, u2: Uint16Array, i2: Int16Array, u1: Uint8Array }, out = {};
  for (const [k, [off, n, t]] of Object.entries(src.meta)) out[k] = new T[t](bytes.buffer, off, n);
  return out;
}

/* Partie obličeje: lomené čáry po povrchu a šířka v cm. */
const ring = (cx, cy, rx, ry, z, zk) => Array.from({ length: 17 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2, x = Math.cos(a) * rx;
  return [cx + x, cy + Math.sin(a) * ry, z - zk * Math.abs(cx + x)];
});
export const ZONES = {
  celo: { name: 'čelní sval', w: 1.35, both: 1, l: [[[1.5, 6.9, 10.6], [1.7, 11.4, 9]], [[3.9, 7.2, 9.5], [4, 11, 7.6]]] },
  oci: { name: 'kruhový sval oční', w: .75, both: 1, l: [ring(3.2, 3.5, 2.75, 2.05, 11, .55)] },
  lice: { name: 'lícní svaly', w: .72, both: 1, l: [[[2.8, -3.1, 10], [4.6, -.4, 8.9], [6.1, 1.9, 7]], [[2.1, -2.2, 10.6], [3.3, .3, 9.8], [3.9, 1.6, 9]]] },
  tvar: { name: 'svalovina tváře', w: 1.15, both: 1, l: [[[3.2, -3.4, 9.6], [6, -2.6, 6.4]]] },
  usta: { name: 'kruhový sval ústní', w: .72, l: [ring(0, -3.45, 2.75, 1.75, 11.8, .5)] },
  brada: { name: 'svaly brady', w: 1.0, l: [[[-1.1, -6, 10.6], [1.1, -6, 10.6]], [[-2.2, -8, 7], [0, -8.2, 7.5], [2.2, -8, 7]]] },
  krk: { name: 'podkožní sval krku', w: 1.25, both: 1, l: [[[1.6, -9, 5.5], [2.6, -16, 5]], [[4, -8, 4.5], [5, -15.5, 3.5]]] },
  kyvac: { name: 'kývač hlavy', w: .95, both: 1, l: [[[7.4, -2.6, -1.5], [5.4, -9.5, 1.4], [2, -17, 5]]] },
  zvykac: { name: 'žvýkací sval', w: 1.0, both: 1, l: [[[6.9, .2, 4.4], [6, -4.6, 5.2]]] },
};


/* Pružina bez překmitu: rozjede se i zastaví plynule a snese změnu cíle uprostřed pohybu. */
class Spring {
  constructor(x = 0, w = 5) { this.x = x; this.v = 0; this.t = x; this.w = w; }
  step(dt) {
    const d = this.x - this.t; if (Math.abs(d) < 1e-4 && Math.abs(this.v) < 1e-4) { this.x = this.t; this.v = 0; return false; }
    const w = this.w, e = Math.exp(-w * dt), j = (this.v + w * d) * dt; this.x = this.t + (d + j) * e; this.v = (this.v - w * j) * e; return true;
  }
}
const NOISE = `float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 bumpN(vec3 n,vec3 vp,float h){vec3 dx=dFdx(vp),dy=dFdy(vp),r1=cross(dy,n),r2=cross(n,dx);float d=dot(dx,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2)/max(abs(d),1e-9);float l=length(g);g*=min(1.,.6/max(l,1e-6));return normalize(n-g);}`;
/* Měkký přechod světla do stínu, jako když světlo prosvítá kůží. */
const SOFT = THREE.ShaderChunk.lights_physical_pars_fragment
  .replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = dotNL * directLight.color; float rNL = dot( geometryNormal, directLight.direction ); vec3 wr = vec3(.36,.18,.13); vec3 softIrr = pow(clamp((vec3(rNL)+wr)/(1.+wr),0.,1.),vec3(1.25)) * directLight.color;')
  .replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', 'reflectedLight.directDiffuse += softIrr * BRDF_Lambert( material.diffuseColor );');

export function createScene(canvas) {
  const S = window.HLAVA, D = unpack(S), nv = D.pos.length / 3, nr = D.map.length;
  const base = D.pos, cur = new Float32Array(base), nrm = new Float32Array(nv * 3);
  const small = Math.min(innerWidth, innerHeight) < 600;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, 20, 400);
  {
    const env = new THREE.Scene(); env.background = new THREE.Color(0xa3918f);
    const lamp = (w, h, p, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); env.add(m); };
    lamp(10, 10, [-7, 6, 8], 0xfff3e8, 3.4); lamp(5, 12, [11, 2, 1], 0xffffff, 2.2); lamp(14, 6, [0, 12, 0], 0xffffff, 1.6); lamp(16, 16, [0, -12, 2], 0xe7cfc4, .55);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, .04).texture; scene.environmentIntensity = .62;
  }
  const key = new THREE.DirectionalLight(0xfff7f0, 2.0); key.position.set(-30, 44, 62); key.castShadow = true; key.target.position.set(0, -2, 0); scene.add(key, key.target);
  Object.assign(key.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 20, far: 150 }); key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 7; key.shadow.normalBias = .12; key.shadow.bias = -.0008; key.shadow.intensity = .6;
  const rim = new THREE.DirectionalLight(0xffeef0, .7); rim.position.set(40, 22, -30); scene.add(rim);

  const U = { heat: { value: 0 }, oil: { value: 0 }, time: { value: 0 } }, PS = makePasy(THREE);

  /* ---- kresba na kůži ---- */
  const uvOf = (() => { const first = new Map(); for (let i = 0; i < nr; i++) if (!first.has(D.map[i])) first.set(D.map[i], i); return (v) => { const i = first.get(v); return [D.uv[2 * i], D.uv[2 * i + 1]]; }; })();
  const SKIN = '#eccabb';
  function paintSkin() {
    const N = 2048, c = document.createElement('canvas'); c.width = N; c.height = N;
    const g = c.getContext('2d'); g.fillStyle = SKIN; g.fillRect(0, 0, N, N);
    const px = (i) => { const [u, v] = uvOf(S.lm[i]); return [u * N, (1 - v) * N]; };
    const mid = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const blob = (x, y, r, col, sy = 1) => { g.save(); g.translate(x, y); g.scale(1, sy); const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, col); q.addColorStop(.5, col.replace(/[\d.]+\)$/, (m) => parseFloat(m) * .55 + ')')); q.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore(); };
    for (const [a, b] of [[41, 48], [46, 54]]) { const p = mid(px(a), px(b), .4); blob(p[0], p[1], 260, 'rgba(214,96,82,.34)'); }
    { const p = px(30); blob(p[0], p[1], 130, 'rgba(208,96,80,.30)'); const q = px(8); blob(q[0], q[1], 150, 'rgba(208,96,80,.16)'); }
    for (const [e, o] of [[[36, 37, 38, 39, 40, 41], -1], [[42, 43, 44, 45, 46, 47], 1]]) {
      let x = 0, y = 0; e.forEach((i) => { const p = px(i); x += p[0] / 6; y += p[1] / 6; });
      blob(x, y - 26, 165, 'rgba(150,84,70,.34)', .62); blob(x, y + 40, 130, 'rgba(170,96,88,.20)', .5);
      /* linka řas místo jednotlivých tlustých řas */
      const lid = (o < 0 ? [36, 37, 38, 39] : [45, 44, 43, 42]).map(px); g.save(); g.filter = 'blur(2.5px)'; g.strokeStyle = 'rgba(48,26,22,.8)'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(...lid[0]); g.bezierCurveTo(...lid[1], ...lid[2], ...lid[3]); g.stroke(); g.restore();
    }
    const lips = [48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59].map(px), inner = [60, 61, 62, 63, 64, 65, 66, 67].map(px);
    const curve = (P) => { g.beginPath(); P.forEach((p, i) => { const n = P[(i + 1) % P.length], m = mid(p, n, .5); i ? g.quadraticCurveTo(p[0], p[1], m[0], m[1]) : g.moveTo(m[0], m[1]); }); const m = mid(P[0], P[1], .5); g.quadraticCurveTo(P[0][0], P[0][1], m[0], m[1]); g.closePath(); };
    g.save(); g.filter = 'blur(14px)'; curve(lips); g.fillStyle = 'rgba(206,110,112,.32)'; g.fill(); g.filter = 'blur(7px)'; curve(lips); g.fillStyle = 'rgba(203,100,108,.74)'; g.fill(); g.filter = 'blur(6px)'; curve(inner); g.strokeStyle = 'rgba(150,62,70,.45)'; g.lineWidth = 10; g.stroke(); g.restore();
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const ids of [[17, 18, 19, 20, 21], [26, 25, 24, 23, 22]]) {
      const P = ids.map(px); g.lineCap = 'round'; g.lineJoin = 'round';
      const at = (t) => { t = clamp(t, 0, 3.9999); const i = Math.floor(t), p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(4, i + 2)], f = t - i; const cr = (k) => .5 * (2 * p1[k] + (p2[k] - p0[k]) * f + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f * f + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * f * f * f); return [cr(0), cr(1)]; };
      const th = (q) => 3 + 17 * Math.pow(Math.sin(Math.PI * clamp(.06 + q * .74)), .8);
      g.save(); g.filter = 'blur(8px)'; g.strokeStyle = 'rgba(88,56,46,.42)'; for (let k = 0; k < 40; k++) { const a = at(k / 10), b = at((k + 1) / 10); g.lineWidth = th(k / 40) * 1.5; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } g.restore();
      for (let k = 0; k < 900; k++) {
        const q = Math.sqrt(rnd()) * .98 + .01, p = at(q * 4), n = at(Math.min(3.999, q * 4 + .05)), dx = n[0] - p[0], dy = n[1] - p[1], L = Math.hypot(dx, dy) || 1, off = (rnd() + rnd() - 1) * th(q);
        const len = 16 + rnd() * 14, up = (.25 + q * .75) * (off > 0 ? 1 : .35), ux = -dx / L, uy = -dy / L, x = p[0], y = p[1] + off;
        g.strokeStyle = `rgba(${58 + rnd() * 24},${36 + rnd() * 14},30,${.22 + rnd() * .34})`; g.lineWidth = 1.2 + rnd() * 1.1; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + ux * len * .5, y + uy * len * .5 - up * len * .32, x + ux * len, y + uy * len - up * len * .38); g.stroke();
      }
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }

  /* ---- kůže: společný základ pro hlavu i ruce ---- */
  function skinMaterial(head) {
    const m = new THREE.MeshPhysicalMaterial({ color: head ? 0xffffff : SKIN, map: head ? paintSkin() : null, roughness: .5, specularIntensity: .7, clearcoat: 0, clearcoatRoughness: .34 });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uHeat: U.heat, uTime: U.time, uOil: U.oil }, head ? PS.U : {});
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 rest;varying vec3 vO;varying vec4 vX;${head ? 'attribute vec4 ex;varying vec3 vPp,vPn;' : 'attribute float nail;'}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvO=rest;vX=${head ? 'ex;vPp=position;vPn=normal' : 'vec4(0.,0.,1.,nail)'};`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO;varying vec4 vX;uniform float uHeat,uTime,uOil;float gN,gP;${NOISE}${head ? 'varying vec3 vPp,vPn;' + PASY_GLSL : ''}`)
        .replace('#include <lights_physical_pars_fragment>', SOFT)
        .replace('#include <map_fragment>', `#include <map_fragment>
          float mo=n3(vO*1.3)*.5+n3(vO*3.7)*.3+n3(vO*9.)*.2;diffuseColor.rgb*=mix(vec3(.93,.90,.885),vec3(1.05,1.06,1.06),mo);
          ${head ? `if(vO.y<-9.&&-(vO.y+13.5+.40*sqrt(pow(max(vO.z+3.,0.),2.)+.5)-.058*vO.x*vO.x-.3*pow(max(abs(vO.x)-7.,0.),2.))>1.25)discard;float sc=smoothstep(-.5,1.2,vX.w+(n3(vO*3.)-.5)*.8);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.032,.026),sc*.85);
          float hz=vX.x*uHeat*(.86+.14*sin(uTime*2.2-vX.y*2.));hz*=smoothstep(.10,.38,dot(diffuseColor.rgb,vec3(.33)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.30,.34),hz*.42);vec4 ps=pasy(vPp,normalize(vPn));gP=ps.a*(1.-pMode);diffuseColor.rgb=mix(diffuseColor.rgb,ps.rgb,ps.a);` : `gN=smoothstep(.35,.6,vX.w);diffuseColor.rgb*=mix(vec3(1.),vec3(1.02,.88,.85),smoothstep(-14.,-17.,0.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.42,.48),gN);`}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor+(n3(vO*5.)-.5)*.14,.36+.10*n3(vO*4.),uOil);${head ? 'roughnessFactor=mix(roughnessFactor,.85,gP);' : 'roughnessFactor=mix(roughnessFactor,.16,gN);'}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nfloat fd=1.-smoothstep(.02,.09,length(fwidth(vO)));if(fd>0.)normal=bumpN(normal,-vViewPosition,(n3(vO*13.)*.6+n3(vO*24.)*.4)*.011*fd${head ? '' : '*(1.-gN)'});`)
        .replace('#include <opaque_fragment>', `float ao=${head ? 'vX.z' : '1.'};outgoingLight*=mix(vec3(.10,.03,.025),vec3(1.),pow(vec3(clamp(ao*1.12,0.,1.)),vec3(.95,1.3,1.4)));\n#include <opaque_fragment>`);
    };
    return m;
  }

  /* ---- hlava ---- */
  const posAttr = new THREE.BufferAttribute(new Float32Array(nr * 3), 3).setUsage(THREE.DynamicDrawUsage), nrmAttr = new THREE.BufferAttribute(new Float32Array(nr * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const exA = new Float32Array(nr * 4), restA = new Float32Array(nr * 3), exAttr = new THREE.BufferAttribute(exA, 4);
  for (let i = 0; i < nr; i++) { const v = D.map[i]; exA[4 * i + 2] = D.ao[v] / 65535; exA[4 * i + 3] = D.hfl[v]; for (let k = 0; k < 3; k++) restA[3 * i + k] = base[3 * v + k]; }
  const uvA = new THREE.BufferAttribute(D.uv, 2), restAttr = new THREE.BufferAttribute(restA, 3);
  const headGroup = new THREE.Group(); scene.add(headGroup);
  const part = (tris, mat, cast = true) => {
    const g = new THREE.BufferGeometry(); for (const [n, a] of [['position', posAttr], ['normal', nrmAttr], ['uv', uvA], ['ex', exAttr], ['rest', restAttr]]) g.setAttribute(n, a);
    g.setIndex(new THREE.BufferAttribute(tris, 1)); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m;
  };
  const skin = skinMaterial(true), handSkin = skinMaterial(false);
  const kuze = [part(D.tri0, skin)], ray = new THREE.Raycaster(); { const m = skin.clone(); m.map = null; m.color.set(SKIN); m.onBeforeCompile = skin.onBeforeCompile; kuze.push(part(D.tri1, m)); part.back = m; for (const q of kuze) q.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 80); }
  const inside = (mat) => { mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ex;varying float vA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=ex.z;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vA;').replace('#include <opaque_fragment>', 'outgoingLight*=mix(vec3(.02,.004,.004),vec3(1.),pow(vec3(clamp(vA*1.35,0.,1.)),vec3(1.1,1.35,1.35)));\n#include <opaque_fragment>'); }; return mat; };
  part(D.tri2, inside(new THREE.MeshPhysicalMaterial({ color: 0xb4585a, roughness: .38 })), false);
  part(D.tri3, inside(new THREE.MeshPhysicalMaterial({ color: 0xeee4d6, roughness: .28 })), false);

  /* oči */
  const eyeC = [new THREE.Vector3(), new THREE.Vector3()], eyeV = [new Set(), new Set()];
  for (const T of [D.tri4, D.tri5]) for (const t of T) eyeV[base[3 * D.map[t]] > 0 ? 0 : 1].add(D.map[t]);
  const eyeP = new Float32Array(nr * 3), eR = [0, 0];
  eyeV.forEach((set, e) => { const b = new THREE.Box3(); set.forEach((v) => b.expandByPoint(new THREE.Vector3().fromArray(base, 3 * v))); b.getCenter(eyeC[e]); eR[e] = (b.max.y - b.min.y) / 2; });
  for (let i = 0; i < nr; i++) for (let e = 0; e < 2; e++) if (eyeV[e].has(D.map[i])) { const o = 3 * D.map[i]; eyeP.set([(base[o] - eyeC[e].x) / eR[e], (base[o + 1] - eyeC[e].y) / eR[e], (base[o + 2] - eyeC[e].z) / eR[e]], 3 * i); }
  const eyeMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .06, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: .6 });
  eyeMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 ep;attribute vec4 ex;varying vec3 vE;varying float vA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=ep;vA=ex.z;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vE;varying float vA;${NOISE}`)
      .replace('#include <map_fragment>', `float r=atan(length(vE.xy),vE.z),an=atan(vE.y,vE.x);
        float fi=n3(vec3(cos(an)*9.,sin(an)*9.,r*5.))*.6+n3(vec3(cos(an)*22.,sin(an)*22.,r*9.))*.4;
        vec3 ir=mix(vec3(.12,.05,.022),vec3(.24,.115,.05),fi)*mix(1.25,.55,smoothstep(.20,.46,r));ir=mix(ir,vec3(.03,.014,.01),smoothstep(.38,.47,r)*.9);
        vec3 wh=mix(vec3(.80,.755,.72),vec3(.70,.46,.40),smoothstep(.65,1.25,r)*.6);
        vec3 e=mix(ir,wh,smoothstep(.475,.535,r));e=mix(vec3(.003),e,smoothstep(.165,.205,r));diffuseColor.rgb=e;`)
      .replace('#include <opaque_fragment>', 'outgoingLight*=mix(vec3(.10,.05,.045),vec3(1.),pow(vec3(clamp(vA*1.9,0.,1.)),vec3(1.3)));\n#include <opaque_fragment>');
  };
  part(D.tri4, eyeMat, false).geometry.setAttribute('ep', new THREE.BufferAttribute(eyeP, 3));
  const lash = new THREE.MeshBasicMaterial({ color: 0x1c100d, side: THREE.DoubleSide, transparent: true, depthWrite: false }); lash.defines = { USE_UV: '' };
  lash.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `float lo=step(1.5,vUv.y),k=vUv.y-2.*lo,c=vUv.x*46.+k*.6,id=floor(c),rn=fract(sin(id*12.99)*437.5);float s=abs(fract(c)-.5)*2.,fw=max(.12,fwidth(c)*1.3);
    float wd=mix(.55,.05,k),ln=(1.-smoothstep(wd-fw,wd+fw,s))*(1.-smoothstep(.3+rn*.25,.55+rn*.3,k)),av=(1.-k)*(1.-k)*.55;diffuseColor.a*=mix(ln,av,smoothstep(.7,1.6,fw))*mix(.9,.10,lo);`); };
  part(D.tri6, lash, false).receiveShadow = false;

  /* ---- vlasy: hladce sčesané do drdolu ---- */
  const bunC = new THREE.Vector3(0, 14.2, -9.6), hC = new THREE.Vector3(0, 4, -1), hA = bunC.clone().sub(hC).normalize();
  const hairMat = new THREE.MeshPhysicalMaterial({ color: 0x2a1812, roughness: .62, specularIntensity: .16, side: THREE.DoubleSide, alphaToCoverage: true, transparent: true, forceSinglePass: true });
  hairMat.onBeforeCompile = (sh) => {
    sh.uniforms.uKey = { value: key.position.clone().normalize() };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 sid;attribute vec3 tng;varying vec3 vS,vT,vWP,vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=sid;vT=mat3(modelMatrix)*tng;vWN=mat3(modelMatrix)*normal;vWP=(modelMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vS,vT,vWP,vWN;uniform vec3 uKey;float hs;${NOISE}`)
      .replace('#include <map_fragment>', `float a1=n3(vec3(vS.x*30.,vS.y*.35,1.)),a2=n3(vec3(vS.x*95.,vS.y*.5,5.)),a3=n3(vec3(vS.x*240.,vS.y*.8,9.));hs=a1*.45+a2*.35+a3*.2;
        float al=smoothstep(-.1,1.5,vS.z+(a1-.5)*.7+(a2-.5)*.9+(a3-.5)*1.1);diffuseColor.a*=al;if(al<.04)discard;diffuseColor.rgb*=.45+1.25*hs;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nnormal=bumpN(normal,-vViewPosition,(a1*.05+a2*.02)*smoothstep(.5,3.,vS.z)*(1.-smoothstep(.05,.3,fwidth(vS.x*95.))));`)
      .replace('#include <opaque_fragment>', `{vec3 V=normalize(cameraPosition-vWP),Nn=normalize(vWN),T=normalize(vT+Nn*(hs-.5)*.55);float l=0.;
        for(int i=0;i<2;i++){vec3 L=i==0?uKey:normalize(vec3(.75,.42,-.45));vec3 Hh=normalize(L+V);float th=dot(T,Hh),sn=sqrt(max(0.,1.-th*th));float vis=smoothstep(-.1,.5,dot(Nn,L));l+=vis*(pow(sn,70.)*.17+pow(sn,14.)*.035);}
        outgoingLight+=l*vec3(1.,.82,.70)*(.25+hs)*smoothstep(.6,3.5,vS.z);outgoingLight*=mix(.6,1.,smoothstep(0.,1.6,vS.z));}\n#include <opaque_fragment>`);
  };
  {
    const n = D.hpos.length / 3, sid = new Float32Array(n * 3), tng = new Float32Array(n * 3), e1 = new THREE.Vector3(1, 0, 0), e2 = new THREE.Vector3().crossVectors(hA, e1), p = new THREE.Vector3(), q = new THREE.Vector3();
    for (let i = 0; i < n; i++) { p.fromArray(D.hpos, 3 * i).sub(hC); const ph = Math.atan2(Math.abs(p.dot(e1)), p.dot(e2)); sid.set([ph + (p.x > 0 ? .013 * p.y : 0), p.dot(hA), D.he[i]], 3 * i); q.fromArray(D.hnrm, 3 * i); p.copy(hA).addScaledVector(q, -hA.dot(q)).normalize().toArray(tng, 3 * i); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(D.hpos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(D.hnrm, 3)); g.setAttribute('sid', new THREE.BufferAttribute(sid, 3)); g.setAttribute('tng', new THREE.BufferAttribute(tng, 3)); g.setIndex(new THREE.BufferAttribute(D.htri, 1));
    const m = new THREE.Mesh(g, hairMat); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; headGroup.add(m);
    /* drdol: stočený pramen */
    const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3().crossVectors(hA, X).normalize();
    const curve = new (class extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { const a = t * Math.PI * 2 * 2.15, r = 2.35 * (1 - t * .78) + .1, up = .2 + t * 2.7; return o.copy(bunC).addScaledVector(X, Math.cos(a) * r).addScaledVector(Y, Math.sin(a) * r).addScaledVector(hA, up); } })();
    const T = new THREE.TubeGeometry(curve, 150, 1.55, 22, false), pa = T.attributes.position, uv = T.attributes.uv, c = new THREE.Vector3(), s2 = new Float32Array(pa.count * 3), t2 = new Float32Array(pa.count * 3);
    for (let i = 0; i < pa.count; i++) { const t = uv.getX(i); curve.getPointAt(t, c); p.fromBufferAttribute(pa, i).sub(c).multiplyScalar((1 - .35 * t) * (.92 + .12 * Math.sin(uv.getY(i) * 6.283 * 3 + t * 14))); pa.setXYZ(i, c.x + p.x, c.y + p.y, c.z + p.z); s2.set([Math.abs(uv.getY(i) - .5) * 2.4 + t * .9, t * 30, 5], 3 * i); curve.getTangentAt(t, q).toArray(t2, 3 * i); }
    T.setAttribute('sid', new THREE.BufferAttribute(s2, 3)); T.setAttribute('tng', new THREE.BufferAttribute(t2, 3)); T.computeVertexNormals();
    const b = new THREE.Mesh(T, hairMat); b.castShadow = b.receiveShadow = true; headGroup.add(b);
  }

  /* ---- výrazy a natočení hlavy ---- */
  const CALM = { eyeBlink: .10, mouthSmile: .24 };
  const morphs = Object.fromEntries(S.morphs.map((n, i) => { const s = new Spring(CALM[n] || 0, 5.2 + (i % 3) * .5); return [n, Object.assign(s, { i: D['mi_' + n], d: D['md_' + n] })]; }));
  const pose = { pitch: new Spring(0, 3.1), yaw: new Spring(0, 3.1), roll: new Spring(0, 3), ex: new Spring(0, 16), ey: new Spring(0, 16) };
  let blink = 0, uklon = 0; const look = [0, 0], sac = [0, 0];
  const neckW = new Float32Array(nv); for (let i = 0; i < nv; i++) neckW[i] = smooth(-16.5, -6.5, base[3 * i + 1] - .12 * base[3 * i + 2]);
  /* spodek krku lehce pod látku */
  const pivot = new THREE.Vector3(0, -7, -2.5), tris = [D.tri0, D.tri1, D.tri2, D.tri3, D.tri4, D.tri6], allTri = new Uint16Array(tris.reduce((s, t) => s + t.length, 0)); { let o = 0; for (const t of tris) for (const q of t) allTri[o++] = D.map[q]; }
  function rotate(o, w, a) {
    const s1 = Math.sin(pose.yaw.x * w), c1 = Math.cos(pose.yaw.x * w), s2 = Math.sin(-pose.pitch.x * w), c2 = Math.cos(-pose.pitch.x * w), s3 = Math.sin(pose.roll.x * w), c3 = Math.cos(pose.roll.x * w);
    let x = a[o] - pivot.x, y = a[o + 1] - pivot.y, z = a[o + 2] - pivot.z, t = y * c2 - z * s2; z = y * s2 + z * c2; y = t; t = x * c3 - y * s3; y = x * s3 + y * c3; x = t;
    a[o] = pivot.x + x * c1 + z * s1; a[o + 1] = pivot.y + y; a[o + 2] = pivot.z - x * s1 + z * c1;
  }
  function deform() {
    cur.set(base);
    for (const n in morphs) { const m = morphs[n], w = n === 'eyeBlink' ? Math.max(m.x, blink) : m.x; if (Math.abs(w) < .002) continue; const { i, d } = m, k = S.q * w; for (let a = 0, b = 0; a < i.length; a++) { const o = 3 * i[a]; cur[o] += d[b++] * k; cur[o + 1] += d[b++] * k; cur[o + 2] += d[b++] * k; } }
    const ax = pose.ex.x, ay = pose.ey.x, sx = Math.sin(ax), cx = Math.cos(ax), sy = Math.sin(-ay), cy = Math.cos(-ay);
    eyeV.forEach((set, e) => { const c = eyeC[e]; for (const v of set) { const x = base[3 * v] - c.x, y = base[3 * v + 1] - c.y, z = base[3 * v + 2] - c.z, y1 = y * cy - z * sy, z1 = y * sy + z * cy; cur[3 * v] = c.x + x * cx + z1 * sx; cur[3 * v + 1] = c.y + y1; cur[3 * v + 2] = c.z - x * sx + z1 * cx; } });
    for (let i = 0; i < nv; i++) if (neckW[i]) rotate(3 * i, neckW[i], cur);
    nrm.fill(0);
    for (let t = 0; t < allTri.length; t += 3) {
      const a = 3 * allTri[t], b = 3 * allTri[t + 1], c = 3 * allTri[t + 2], ux = cur[b] - cur[a], uy = cur[b + 1] - cur[a + 1], uz = cur[b + 2] - cur[a + 2], vx = cur[c] - cur[a], vy = cur[c + 1] - cur[a + 1], vz = cur[c + 2] - cur[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      nrm[a] += nx; nrm[a + 1] += ny; nrm[a + 2] += nz; nrm[b] += nx; nrm[b + 1] += ny; nrm[b + 2] += nz; nrm[c] += nx; nrm[c + 1] += ny; nrm[c + 2] += nz;
    }
    for (let o = 0; o < nrm.length; o += 3) { const l = Math.hypot(nrm[o], nrm[o + 1], nrm[o + 2]) || 1; nrm[o] /= l; nrm[o + 1] /= l; nrm[o + 2] /= l; }
    const pa = posAttr.array, na = nrmAttr.array; for (let i = 0; i < nr; i++) { const o = 3 * D.map[i], q = 3 * i; pa[q] = cur[o]; pa[q + 1] = cur[o + 1]; pa[q + 2] = cur[o + 2]; na[q] = nrm[o]; na[q + 1] = nrm[o + 1]; na[q + 2] = nrm[o + 2]; }
    posAttr.needsUpdate = nrmAttr.needsUpdate = true;
    headGroup.matrixAutoUpdate = false; headGroup.matrix.makeTranslation(pivot.x, pivot.y, pivot.z).multiply(new THREE.Matrix4().makeRotationY(pose.yaw.x)).multiply(new THREE.Matrix4().makeRotationZ(pose.roll.x)).multiply(new THREE.Matrix4().makeRotationX(-pose.pitch.x)).multiply(new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z)); headGroup.matrixWorldNeedsUpdate = true;
  }
  for (let i = 0; i < nv; i++) { const y = base[3 * i + 1]; if (y < -12.5 && i < S.eyeStart) { const k = 1 - .05 * smooth(-12.5, -16.5, y); base[3 * i] *= k; base[3 * i + 2] = (base[3 * i + 2] + 2) * k - 2; } }
  deform();

  /* ---- body na pokožce ---- */
  const skinIds = [...new Set([...D.tri0, ...D.tri1].map((i) => D.map[i]))].filter((v) => { const [x, y, z] = [base[3 * v], base[3 * v + 1], base[3 * v + 2]]; return nrm[3 * v + 2] > -.75 && D.ao[v] > 65535 * .3 && !(Math.abs(x) < 3 && z < 7 && y > -7); });
  function anchor(p) {
    let best = []; for (const v of skinIds) { const d = (base[3 * v] - p[0]) ** 2 + (base[3 * v + 1] - p[1]) ** 2 + (base[3 * v + 2] - p[2]) ** 2; if (best.length < 14 || d < best[13][0]) { best.push([d, v]); best.sort((a, b) => a[0] - b[0]); best.length = Math.min(best.length, 14); } }
    const d0 = Math.sqrt(best[0][0]) + .55; let s = 0; best = best.map(([d, v]) => { const w = Math.exp(-d / (d0 * d0)); s += w; return [w, v]; }); return best.map(([w, v]) => [w / s, v]);
  }
  const read = (A, p, n) => { p.set(0, 0, 0); n.set(0, 0, 0); for (const [w, v] of A) { p.x += w * cur[3 * v]; p.y += w * cur[3 * v + 1]; p.z += w * cur[3 * v + 2]; n.x += w * nrm[3 * v]; n.y += w * nrm[3 * v + 1]; n.z += w * nrm[3 * v + 2]; } n.normalize(); };
  const pathCache = new Map();
  function path(pts) {
    const k = JSON.stringify(pts); if (pathCache.has(k)) return pathCache.get(k);
    let out; if (pts.length === 1) out = [anchor(pts[0])]; else { const c = new THREE.CatmullRomCurve3(pts.map(V3), false, 'centripetal'); out = Array.from({ length: 33 }, (_, i) => { const q = c.getPointAt(i / 32); return anchor([q.x, q.y, q.z]); }); }
    pathCache.set(k, out); return out;
  }
  const p1 = new THREE.Vector3(), n1 = new THREE.Vector3(), p2 = new THREE.Vector3(), n2 = new THREE.Vector3();
  function sample(P, u, p, n) {
    if (P.length === 1) return read(P[0], p, n);
    /* průměr okolí: drobné zuby sítě se do pohybu ruky nepropíšou */
    const P0 = new THREE.Vector3(), N0 = new THREE.Vector3(); for (const [o, w] of TAPS) { tap(P, u + o, p, n); P0.addScaledVector(p, w); N0.addScaledVector(n, w); } p.copy(P0); n.copy(N0).normalize();
  }
  const TAPS = [[-.06, .15], [-.03, .22], [0, .26], [.03, .22], [.06, .15]];
  function tap(P, u, p, n) {
    const f = clamp(u) * (P.length - 1), i = Math.min(P.length - 2, Math.floor(f)), k = f - i; read(P[i], p, n); read(P[i + 1], p2, n2); p.lerp(p2, k); n.lerp(n2, k).normalize();
  }

  /* ---- zvýraznění partií ---- */
  const zoneCache = {};
  function zoneField(id) {
    if (zoneCache[id]) return zoneCache[id];
    const z = ZONES[id], out = new Float32Array(nv * 2), lines = z.both ? [...z.l, ...z.l.map(mirror)] : z.l;
    for (const v of skinIds) {
      const x = base[3 * v], y = base[3 * v + 1], zz = base[3 * v + 2]; let best = 1e9;
      for (const L of lines) for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (zz - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)), ex = x - a[0] - t * dx, ey = y - a[1] - t * dy, ez = (zz - a[2] - t * dz) * .45; best = Math.min(best, Math.sqrt(ex * ex + ey * ey + ez * ez)); }
      out[2 * v] = Math.exp(-((best / (z.w * 1.35)) ** 2)); out[2 * v + 1] = best;
    }
    return (zoneCache[id] = out);
  }
  let zoneKey = '', zoneNext = null; const heat = new Spring(0, 4); let heatGoal = 0;
  function setZones(ids) { const k = ids.join(); if (k !== zoneKey) { zoneKey = k; zoneNext = ids; } }
  function applyZones(ids) {
    for (let i = 0; i < nr; i++) exA[4 * i] = 0; const F = ids.map(zoneField);
    for (const f of F) for (let i = 0; i < nr; i++) { const v = D.map[i]; if (f[2 * v] > exA[4 * i]) { exA[4 * i] = f[2 * v]; exA[4 * i + 1] = f[2 * v + 1]; } } exAttr.needsUpdate = true;
  }

  /* ---- tělo a ruce: kostra, dvoukloubová paže, prsty ---- */
  const B = window.TELO, BD = unpack(B), J = B.joints.map(V3), bi = (n) => B.names.indexOf(n);
  const bones = B.names.map((n, i) => { const b = new THREE.Bone(); const p = B.parent[i]; b.position.copy(J[i]); if (p >= 0) b.position.sub(J[p]); return b; });
  bones.forEach((b, i) => { if (B.parent[i] >= 0) bones[B.parent[i]].add(b); });
  const skel = new THREE.Skeleton(bones, J.map((j) => new THREE.Matrix4().makeTranslation(-j.x, -j.y, -j.z))); scene.add(bones[0]);
  const skinned = (k, mat, extra) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(BD[k + 'pos'], 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(BD[k + 'j'], 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(BD[k + 'w'], 4, true)); g.setAttribute(extra, new THREE.BufferAttribute(BD[k + 'e'], 1)); g.setIndex(new THREE.BufferAttribute(BD[k + 'tri'], 1)); g.computeVertexNormals(); g.setAttribute('rest', g.attributes.position);
    const m = new THREE.SkinnedMesh(g, mat); m.bind(skel, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; scene.add(m); return m;
  };
  skinned('s', handSkin, 'nail');
  const cloth = new THREE.MeshPhysicalMaterial({ color: 0xe9e0f2, roughness: .92, sheen: .25, sheenRoughness: .6, sheenColor: 0xffffff, side: THREE.DoubleSide, alphaToCoverage: true, transparent: true, forceSinglePass: true });
  cloth.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest;attribute float hem;varying vec3 vO;varying float vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=rest;vH=hem;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO;varying float vH;${NOISE}`)
      .replace('#include <map_fragment>', 'float eH=min(vH,-(vO.y+13.5+.40*sqrt(pow(max(vO.z+3.,0.),2.)+.5)-.058*vO.x*vO.x-.3*pow(max(abs(vO.x)-7.,0.),2.)));{float w=max(fwidth(eH),.001);diffuseColor.a=clamp(eH/w+.5,0.,1.);if(diffuseColor.a<.02)discard;}float st=smoothstep(.0,.10,abs(eH-1.35));diffuseColor.rgb*=mix(.80,1.,st)*mix(.86,1.,smoothstep(0.,.25,eH));if(!gl_FrontFacing)diffuseColor.rgb*=1.15;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{float fd=1.-smoothstep(.02,.1,length(fwidth(vO)));float h=n3(vec3(vO.x*.55,vO.y*.28,vO.z*.5))*.42+n3(vO*vec3(.9,.35,.9))*.07+(sin(vO.x*34.)*sin(vO.y*34.)*.004)*fd+smoothstep(1.3,1.1,eH)*.06;normal=bumpN(normal,-vViewPosition,h);}');
  };
  skinned('c', cloth, 'hem');

  const arms = [1, -1].map((side) => {
    const s = side > 0 ? '.L' : '.R', id = (n) => bi(n + s), j = (n) => J[id(n)];
    const W0 = j('wrist'), f0 = j('finger3-1').clone().sub(W0).normalize(), sd = j('finger2-1').clone().sub(j('finger5-1'));
    const pal = new THREE.Vector3().crossVectors(f0, sd).normalize(); if (pal.x * side > 0) pal.negate(); pal.addScaledVector(f0, -pal.dot(f0)).normalize();
    const tip = B.tips[s].map(V3), fing = [1, 2, 3, 4, 5].map((k) => {
      const q = [1, 2, 3].map((m) => j(`finger${k}-${m}`)), d = q[1].clone().sub(q[0]).normalize(); let ax;
      if (k === 1) { const inn = pal.clone().multiplyScalar(.75).addScaledVector(sd.clone().normalize(), -.75); ax = new THREE.Vector3().crossVectors(d, inn).normalize(); } else ax = new THREE.Vector3().crossVectors(d, pal).normalize();
      return { ids: [1, 2, 3].map((m) => id(`finger${k}-${m}`)), q, ax, tip: tip[k - 1] };
    });
    const S0 = j('upperarm01'), E0 = j('lowerarm01'), du = E0.clone().sub(S0), df = W0.clone().sub(E0);
    return { side, id, W0, f0, pal, A: new THREE.Matrix4().makeBasis(f0, pal, new THREE.Vector3().crossVectors(f0, pal)), fing, S0, E0, a: du.length(), b: df.length(), du: du.normalize(), df: df.normalize(), n0: new THREE.Vector3().crossVectors(du, df).normalize(),
      st: null, from: null, t: 1, dur: 1, spec: null, key: '' };
  });
  const REL = [[0, 0, 0], [6, 8, 6], [10, 12, 8], [14, 16, 10], [18, 18, 10]];
  const POSES = { /* přídavný ohyb kloubů ve stupních: palec, ukazovák, prostředník, prsteník, malík */
    klid: REL, ukaz: [[14, 16, 12], [-6, 2, 4], [44, 52, 30], [52, 56, 32], [56, 54, 30]], dva: [[14, 18, 12], [-6, 2, 4], [-4, 4, 5], [46, 54, 32], [52, 54, 30]],
    dlan: [[2, 2, 2], [-10, -6, -2], [-10, -6, -2], [-9, -6, -2], [-7, -6, -2]], drzi: [[50, 30, 22], [2, 8, 8], [2, 10, 8], [10, 14, 8], [16, 18, 10]],
    pata: [[4, 4, 4], [2, 10, 8], [2, 10, 8], [3, 11, 8], [5, 12, 8]], pest: [[30, 34, 30], [70, 88, 50], [74, 90, 50], [76, 90, 50], [76, 88, 50]], palec: [[-6, 0, 0], [66, 84, 46], [70, 88, 48], [72, 88, 48], [74, 86, 48]], tri: [[8, 10, 8], [-4, 4, 4], [-4, 4, 4], [-4, 5, 4], [22, 26, 14]],
  };
  /* přitažení prstů k sobě (stupně) */
  const TOGETHER = { klid: [0, -3, 0, 3, 7], dlan: [-10, -13, 0, 12, 24], drzi: [0, -10, 1, 13, 26], pata: [-6, -5, 0, 6, 12], pest: [0, -6, 0, 6, 12], palec: [8, -6, 0, 6, 12], tri: [-4, -12, 0, 11, 20], ukaz: [0, 0, 0, 5, 9], dva: [0, 0, 0, 5, 9] };
  const rotQ = (ax, deg) => new THREE.Quaternion().setFromAxisAngle(ax, deg * Math.PI / 180);
  /* poloha bříška prstu vůči zápěstí při daném ohnutí */
  function pad(A, k, ang, spread) {
    const F = A.fing[k], q = new THREE.Quaternion(), p = F.q[0].clone(), w = []; if (spread) q.copy(rotQ(A.pal, spread));
    for (let m = 0; m < 3; m++) { q.multiply(rotQ(F.ax, ang[m])); w.push(q.clone()); const e = (m < 2 ? F.q[m + 1] : F.tip).clone().sub(F.q[m]); if (m === 2) e.multiplyScalar(.74); p.add(e.applyQuaternion(q)); }
    const d = F.tip.clone().sub(F.q[2]).normalize(), pn = A.pal.clone().addScaledVector(d, -A.pal.dot(d)).normalize().applyQuaternion(q); return p.addScaledVector(pn, .62).sub(A.W0);
  }
  const basis = (x, y) => { const X = x.clone().normalize(), Y = y.clone().addScaledVector(X, -y.dot(X)).normalize(); return new THREE.Matrix4().makeBasis(X, Y, new THREE.Vector3().crossVectors(X, Y)); };
  const restState = (A) => { const F = new THREE.Vector3(A.side * .1, -1, .25), P = new THREE.Vector3(-A.side, 0, 0); return { p: new THREE.Vector3(A.side * 25, -47, 7), q: new THREE.Quaternion().setFromRotationMatrix(basis(F, P).multiply(A.A.clone().transpose())), f: POSES.klid, s: TOGETHER.klid }; };
  function solveHand(A, spec, P1, N1, P2, lift) {
    const tog = TOGETHER[spec.pose], side = A.side, ang = POSES[spec.pose].map((x) => x.slice()), sgn = side; let spread = 0;
    const dir = V3(spec.d || [-.45, .9, 0]); dir.x *= side; const N = N1.clone(); dir.addScaledVector(N, -dir.dot(N)).normalize();
    const tl = (spec.tilt ?? 30) * Math.PI / 180, F = dir.clone().multiplyScalar(Math.cos(tl)).addScaledVector(N, -Math.sin(tl)), Q = N.clone().negate().multiplyScalar(Math.cos(tl)).addScaledVector(dir, -Math.sin(tl));
    let a = A.A, b = basis(F, Q), v = pad(A, 1, ang[1], tog[1] * sgn); const to = P1.clone();
    if (P2) {
      const line = P2.clone().sub(P1), want = line.length(), fw = spec.vee ? line.dot(F) : null; let lo, hi; const gap = (x) => pad(A, 1, ang[1], x * sgn).distanceTo(pad(A, 2, ang[2], -x * sgn * .55)); for (let n = 0; n < (fw === null ? 1 : 4); n++) {
        if (fw !== null) { lo = 0; hi = 62; for (let i = 0; i < 8; i++) { const c = (lo + hi) / 2; ang[1] = [-c * .42, c, c * .6]; pad(A, 2, ang[2], -spread * sgn * .55).sub(pad(A, 1, ang[1], spread * sgn)).dot(A.f0) < fw ? lo = c : hi = c; } }
        lo = -5; hi = 30; for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; gap(m) < want ? lo = m : hi = m; } spread = lo;
      }
      const i = pad(A, 1, ang[1], spread * sgn), m = pad(A, 2, ang[2], -spread * sgn * .55); a = basis(m.clone().sub(i), A.f0); b = basis(line, F); v = i.lerp(m, .5); to.lerp(P2, .5);
    } else if (spec.pose === 'pata') v = A.f0.clone().multiplyScalar(3.1).addScaledVector(A.pal, 2.1); else if (spec.pose === 'palec') v = pad(A, 0, ang[0], 0);
    else if (spec.pose === 'pest') { v = new THREE.Vector3(); for (const k of [1, 2, 3]) { const F = A.fing[k], q0 = rotQ(A.pal, tog[k] * sgn).multiply(rotQ(F.ax, ang[k][0])), e = F.q[1].clone().sub(F.q[0]); v.add(F.q[0]).add(e.clone().multiplyScalar(.62).applyQuaternion(q0)); const o = A.pal.clone().negate().addScaledVector(e.normalize(), A.pal.dot(e)).normalize().applyQuaternion(q0); v.addScaledVector(o, .8); } v.multiplyScalar(1 / 3).sub(A.W0); }
    else if (spec.pose === 'tri') v = pad(A, 2, ang[2], 0); else if (spec.pose === 'dlan') v = pad(A, 1, ang[1], tog[1] * sgn).lerp(pad(A, 3, ang[3], tog[3] * sgn), .5); else if (spec.pose === 'drzi') v = pad(A, 1, ang[1], tog[1] * sgn).lerp(pad(A, 2, ang[2], tog[2] * sgn), .5);
    const q = new THREE.Quaternion().setFromRotationMatrix(b.clone().multiply(a.clone().transpose()));
    to.addScaledVector(N, (spec.off || 0) + lift * 2.6); return { p: to.sub(v.applyQuaternion(q)), q, f: ang, s: P2 ? [0, spread, -spread * .55, tog[3], tog[4]] : tog };
  }
  function mixState(a, b, k, bulge, side) { const s = Math.sin(Math.PI * k) * bulge; return { p: a.p.clone().lerp(b.p, k).add(new THREE.Vector3(side * s * .55, 0, s)), q: a.q.clone().slerp(b.q, k), f: a.f.map((x, i) => x.map((y, j) => y + (b.f[i][j] - y) * k)), s: a.s.map((x, i) => x + (b.s[i] - x) * k) }; }
  function applyArm(A, st) {
    const S0 = A.S0, W = st.p.clone(), D0 = W.clone().sub(S0); let L = D0.length(); const mx = (A.a + A.b) * .992; if (L > mx) { D0.multiplyScalar(mx / L); L = mx; W.copy(S0).add(D0); } const dn = D0.clone().normalize();
    const pole = new THREE.Vector3(A.side * .62, -1, .12); pole.addScaledVector(dn, -pole.dot(dn)).normalize();
    const x = (A.a * A.a - A.b * A.b + L * L) / (2 * L), h = Math.sqrt(Math.max(0, A.a * A.a - x * x)), E = S0.clone().addScaledVector(dn, x).addScaledVector(pole, h);
    const du = E.clone().sub(S0).normalize(), df = W.clone().sub(E).normalize(); let n = new THREE.Vector3().crossVectors(du, df); if (n.lengthSq() < 1e-6) n.copy(A.n0); n.normalize();
    const qU = new THREE.Quaternion().setFromRotationMatrix(basis(du, n).multiply(basis(A.du, A.n0).transpose())), qF = new THREE.Quaternion().setFromRotationMatrix(basis(df, n).multiply(basis(A.df, A.n0).transpose()));
    const r = st.q.clone().multiply(qF.clone().invert()), d = r.x * df.x + r.y * df.y + r.z * df.z, tw = 2 * Math.atan2(d, r.w), t = ((tw + Math.PI * 3) % (Math.PI * 2)) - Math.PI, qF2 = new THREE.Quaternion().setFromAxisAngle(df, t * .6).multiply(qF);
    const setB = (nm, q, pq) => bones[A.id(nm)].quaternion.copy(pq.clone().invert().multiply(q)), I = new THREE.Quaternion();
    setB('upperarm01', I.clone().slerp(qU, .72), I); setB('upperarm02', qU, I.clone().slerp(qU, .72)); setB('lowerarm01', qF, qU); setB('lowerarm02', qF2, qF); setB('wrist', st.q, qF2);
    /* rameno jde přesně do cíle: dorovnání po rozdělení otočení */
    bones[0].updateMatrixWorld(true); const e = new THREE.Vector3().setFromMatrixPosition(bones[A.id('lowerarm01')].matrixWorld); bones[A.id('upperarm01')].position.add(E.sub(e));
    A.fing.forEach((F, k) => F.ids.forEach((b, m) => { const q = bones[b].quaternion; q.identity(); if (m === 0) q.copy(rotQ(A.pal, st.s[k] * A.side)); q.multiply(rotQ(F.ax, st.f[k][m])); }));
  }

  /* ---- kámen gua sha ---- */
  const sh0 = new THREE.Shape(); sh0.moveTo(-3.6, .55); sh0.bezierCurveTo(-2.4, -.15, 2.2, -.2, 3.5, .5); sh0.bezierCurveTo(4.5, 1.1, 4.4, 2.6, 3.4, 3.5); sh0.bezierCurveTo(2.6, 4.2, 1.5, 4.2, .9, 3.6); sh0.bezierCurveTo(.4, 3.1, -.1, 3.1, -.6, 3.7); sh0.bezierCurveTo(-1.5, 4.7, -3.3, 4.3, -4, 3); sh0.bezierCurveTo(-4.5, 2, -4.3, 1, -3.6, .55);
  const sg = new THREE.ExtrudeGeometry(sh0, { depth: .1, bevelEnabled: true, bevelThickness: .24, bevelSize: .26, bevelSegments: 10, curveSegments: 48 }); sg.translate(0, .2, -.05);
  const stoneMat = new THREE.MeshPhysicalMaterial({ color: 0xe6a9b4, roughness: .14, clearcoat: 1, clearcoatRoughness: .04 });
  stoneMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(normal+vec3(position.x*.12,(position.y-2.)*.18,0.)*abs(normal.z));');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO;${NOISE}`).replace('#include <map_fragment>', 'vec3 q=vO.yzx*.55+vO.zxy*.33+7.;vec3 w=vec3(n3(q*1.3),n3(q*1.3+17.),n3(q*1.3+31.));float ve=n3(q*1.1+w*2.4)*.6+n3(q.zxy*2.3+w.yzx*2.)*.4,vn=1.-smoothstep(0.,.07,abs(ve-.5));diffuseColor.rgb=mix(vec3(.62,.30,.36),vec3(.86,.58,.62),smoothstep(.25,.75,ve))+vn*.05;');
  };
  for (const A of arms) { const m = A.mesh = new THREE.Mesh(sg, stoneMat); m.visible = false; m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = true; scene.add(m); }
  const cup = new THREE.LatheGeometry([[.55, 3.9], [.9, 3.7], [1.05, 3.2], [.95, 2.7], [1.1, 2.3], [1.75, 1.7], [2.05, .9], [2.0, .1], [1.85, .02], [1.72, .1], [1.78, .9], [1.45, 1.5], [.8, 2.0], [0, 2.1]].map(([x, y]) => new THREE.Vector2(x, y)), 48), cupMat = new THREE.MeshPhysicalMaterial({ color: 0xc9b3ea, roughness: .22, clearcoat: .8, side: THREE.DoubleSide });
  function stoneFrame(spec, k, lift) {
    const P = path(spec.side < 0 ? mirror(spec.p) : spec.p); sample(P, k, p1, n1); const p = p1.clone(), n = n1.clone(); sample(P, clamp(k + .14), p1, n1); const a = p1.clone(); n.add(n1); sample(P, clamp(k - .14), p1, n1); n.add(n1).normalize(); const t = a.sub(p1); t.addScaledVector(n, -t.dot(n)).normalize();
    const e = new THREE.Vector3().crossVectors(t, n).normalize(), an = (spec.angle ?? 34) * Math.PI / 180, b = t.clone().multiplyScalar(Math.cos(an)).addScaledVector(n, Math.sin(an)), o = new THREE.Vector3().crossVectors(e, b);
    if (spec.shift) p.addScaledVector(e, (e.y > 0 ? -1 : 1) * spec.shift);
    return { p: p.addScaledVector(n, .12 + lift * 2.4), q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(e, b, o)), e, b, o, n, t, s: spec.scale ?? .68 };
  }

  /* ---- vodicí čára ---- */
  const TN = 33, guides = [0, 1].map(() => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TN * 6), 3)); const uv = new Float32Array(TN * 4); for (let i = 0; i < TN; i++) uv.set([i / (TN - 1), 0, i / (TN - 1), 1], 4 * i); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const ix = []; for (let i = 0; i < TN - 1; i++) { const a = 2 * i; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: U.time, a: { value: 0 }, L: { value: 10 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v;uniform float t,a,L;void main(){float hd=1.4/L,x=v.x,y=abs(v.y-.5)*2.;float body=(1.-smoothstep(.22,.32,y))*smoothstep(0.,.04,x)*(1.-smoothstep(1.-hd-.01,1.-hd,x));float w=(1.-x)/hd;float head=step(1.-hd,x)*(1.-smoothstep(w-.12,w+.02,y));
        float fl=.55+.45*smoothstep(.35,0.,abs(fract(x-t*.45)-.5));gl_FragColor=vec4(.52,.26,.44,max(body*fl,head)*a);}` })); m.frustumCulled = false; m.renderOrder = 3; scene.add(m); return { m, g, P: null, a: new Spring(0, 5) };
  });
  function drawGuide(G) {
    const a = G.g.attributes.position.array; let len = 0; const pts = [], ns = []; for (let i = 0; i < TN; i++) { read(G.P[i], p1, n1); pts.push(p1.clone()); ns.push(n1.clone()); if (i) len += pts[i].distanceTo(pts[i - 1]); }
    for (let k = 0; k < 6; k++) for (const X of [pts, ns]) { const c = X.map((q) => q.clone()); for (let i = 1; i < TN - 1; i++) X[i].copy(c[i]).multiplyScalar(2).add(c[i - 1]).add(c[i + 1]).multiplyScalar(.25); }
    for (let i = 0; i < TN; i++) { const s = pts[Math.min(TN - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).cross(ns[i]).normalize().multiplyScalar(.55); p1.copy(pts[i]).addScaledVector(ns[i], .26); a.set([p1.x + s.x, p1.y + s.y, p1.z + s.z, p1.x - s.x, p1.y - s.y, p1.z - s.z], 6 * i); } G.g.attributes.position.needsUpdate = true; G.m.material.uniforms.L.value = len;
  }

  /* ---- tejpy a svaly na obličeji ---- */
  const MZ = makeBody2(THREE, 'Z', '#3f8f82'), MU = makeBody2(THREE, 'Ú', '#7a62b8'), pHeat = new Spring(0, 4), prace = new Spring(0, 4); let strips = [], lay = -1, stripKey = '', marks = [];
  function setStrips(q) {
    lay = q?.lep ?? -1; const k = q ? q.m + JSON.stringify(q.l) : ''; if (k === stripKey) return; stripKey = k; for (const m of marks) scene.remove(m.s); marks = []; strips = [];
    if (!q) return; PS.U.pMode.value = q.m === 'tejp' ? 0 : 1; pHeat.x = pHeat.v = 0; pHeat.t = 1;
    q.l.forEach((s, i) => { for (const side of s.jen ? [s.jen] : s.both === 0 ? [1] : [1, -1]) {
      const A = path(side > 0 ? s.p : mirror(s.p)), n = Math.min(12, Math.max(q.hrube ? 2 : 4, Math.round(s.p.length * (q.hrube ? 1.4 : 3)))), a = Array.from({ length: n + 1 }, (_, j) => A[Math.round(j * 32 / n)]), S1 = { i, a, w: s.w, c: lin(s.c || '#e58a92'), hl: s.hl, cp: q.m === 'tejp' ? false : s.cp, k: 1, p: [], n: [] }; strips.push(S1);
      if (q.m === 'sval') for (const [j, M, on] of [[0, MZ, s.z], [n, MU, s.u]]) if (on !== 0 && side > 0) { const sp = new THREE.Sprite(M); sp.renderOrder = 5; scene.add(sp); marks.push({ s: sp, S: S1, j }); }
    } });
  }
  function drawStrips(u, need) {
    if (!strips.length) { PS.U.pN.value = 0; return; }
    for (const S1 of strips) { S1.p = []; S1.n = []; for (const a of S1.a) { read(a, p1, n1); S1.p.push([p1.x, p1.y, p1.z]); S1.n.push([n1.x, n1.y, n1.z]); } S1.k = lay < 0 || S1.i < lay ? 1 : S1.i === lay ? jerk(u) : 0; }
    prace.step(1 / 60); PS.U.pW.value.set(prace.x, prace.x * (api.obe ? 1 : 0)); PS.set(strips); PS.U.pHeat.value = pHeat.x * (api.reduced ? .92 : .88 + .06 * Math.sin(U.time.value * 2.4));
    for (const m of marks) { p1.fromArray(m.S.p[m.j]); n1.fromArray(m.S.n[m.j]); m.s.position.copy(p1).addScaledVector(n1, .5); p2.copy(p1).sub(camera.position).normalize(); m.s.visible = pHeat.x > .4 && api.znacky !== false && p2.dot(n1) < .15; m.s.scale.setScalar(need * .036); }
  }

  /* ---- kamera a smyčka ---- */
  const cam = { yaw: new Spring(-.32, 2.6), pitch: new Spring(.05, 2.6), zoom: new Spring(1, 2.6), y: new Spring(-1.6, 2.6), get tyaw() { return this.yaw.t; }, set tyaw(v) { this.yaw.t = v; }, get tpitch() { return this.pitch.t; }, set tpitch(v) { this.pitch.t = v; } };
  let nextBlink = 2.2, bt = -1, nextSac = 1, dirty = true, handSpec = null, stoneSpec = null, stoneShow = false, ratio = Math.min(devicePixelRatio || 1, 2), slow = 0, frames = 0;
  function resize() { const r = canvas.getBoundingClientRect(); if (!r.width) return; renderer.setPixelRatio(ratio); renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; }
  /* průběh opakovaného tahu: přiložit, táhnout, zvednout a vrátit se obloukem */
  const cycle = (u) => { const a = .08, b = .70; if (u < a) return [0, 1 - jerk(u / a)]; if (u < b) return [jerk((u - a) / (b - a)) * .85 + (u - a) / (b - a) * .15, 0]; const k = (u - b) / (1 - b); return [1 - jerk(k), Math.min(1, jerk(Math.min(1, k * 3)))]; };
  function armTarget(A, u) {
    if (stoneSpec) {
      if (A.side !== (stoneSpec.side || 1)) return null; { const g = stoneSpec.banka ? cup : sg; if (A.mesh.geometry !== g) { A.mesh.geometry = g; A.mesh.material = stoneSpec.banka ? cupMat : stoneMat; } } const [k, l] = stoneSpec.show ? [.5, 1.6] : stoneSpec.wait ? [0, 0] : cycle(u), f = stoneFrame(stoneSpec, k, l); A.stone = f;
      /* prsty leží na vnější ploše kamene, ruka jde před tahem */
      const at = (x, y) => f.p.clone().addScaledVector(f.e, x * f.s).addScaledVector(f.b, y * f.s).addScaledVector(f.o, (f.o.dot(f.n) > 0 ? 1 : -1) * .3 * f.s), nn = f.o.clone().multiplyScalar(f.o.dot(f.n) > 0 ? 1 : -1);
            const P1 = stoneSpec.banka ? f.p.clone().addScaledVector(f.b, 2.7 * f.s).addScaledVector(f.e, 1.0 * f.s * A.side) : at(0, 2.3); return solveHand(A, { pose: 'drzi', d: stoneSpec.d || [-.75, .62, 0], tilt: stoneSpec.banka ? 34 : 12 }, P1, stoneSpec.banka ? f.n : nn, null, 0);
    }
    const sp = handSpec?.[A.side]; if (!sp) return null; let k = u, l = 0; if (sp.tah ?? sp.pose === 'dlan') [k, l] = cycle(u); else k = sp.lin ? u : jerk(u);
    const flip = (A.side > 0) === !sp.kriz, P = path(flip ? sp.p : mirror(sp.p)); sample(P, k, p1, n1); const a = p1.clone(), n = n1.clone();
    if (sp.kruh) { const [r0, m] = sp.kruh, w = u * m * Math.PI * 2, X = new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y).normalize(), Y = new THREE.Vector3().crossVectors(n, X).multiplyScalar(A.side), r1 = r0 * (1 - l) * Math.min(1, u * 12, (1 - u) * 12); a.addScaledVector(X, Math.cos(w) * r1).addScaledVector(Y, Math.sin(w) * r1); }
    if (sp.tlak) a.addScaledVector(n, -sp.tlak * (.5 - .5 * Math.cos(u * Math.PI * 2))); let b = null; if (sp.p2) { sample(path(flip ? sp.p2 : mirror(sp.p2)), k, p1, n1); b = p1.clone(); n.add(n1).normalize(); } return solveHand(A, sp, a, n, b, l);
  }
  const keyOf = (A) => stoneSpec ? (A.side === (stoneSpec.side || 1) ? (stoneSpec.wait ? 'kw' : 'k') + JSON.stringify(stoneSpec.p) : '') : handSpec?.[A.side] ? handSpec[A.side].pose + JSON.stringify([handSpec[A.side].p[0], handSpec[A.side].d, handSpec[A.side].tilt]) : '';

  const api = {
    cam, U, arms, reduced: false, showMuscles: true, resize, skip: false, znacky: true,
    set(ph, step) {
      const m = ph.m || {}; for (const n in morphs) morphs[n].t = n in m ? m[n] : n === 'eyeBlink' && (m.eyeWide || m.eyeSquint) ? 0 : n === 'mouthSmile' && ph.m ? 0 : CALM[n] || 0;
      pose.pitch.t = (ph.head?.[0] || 0) * Math.PI / 180; pose.yaw.t = (ph.head?.[1] || 0) * Math.PI / 180; uklon = (ph.head?.[2] || 0) * Math.PI / 180; look[0] = (ph.look?.[0] || 0) * Math.PI / 180; look[1] = (ph.look?.[1] || 0) * Math.PI / 180;
      handSpec = ph.hands ? (ph.hands.L || ph.hands.R ? { 1: ph.hands.L, '-1': ph.hands.R } : { 1: ph.hands, '-1': ph.hands }) : null; stoneSpec = ph.stone || null; setZones(ph.zones || step.zones || []); setStrips(ph.pasy || step.pasy); heatGoal = ph.heat ?? 1;
      const gs = ph.stone && !ph.stone.show ? [ph.stone.side < 0 ? mirror(ph.stone.p) : ph.stone.p] : handSpec ? [1, -1].filter((k) => handSpec[k] && handSpec[k].p.length > 1 && (handSpec[k].tah ?? handSpec[k].pose === 'dlan') && !handSpec[k].hold).map((k) => (k > 0 ? handSpec[k].p : mirror(handSpec[k].p))) : []; guides.forEach((G, i) => { if (gs[i]) G.P = path(gs[i]); G.a.t = gs[i] ? 1 : 0; });
      for (const A of arms) { const k = keyOf(A); if (k !== A.key) { A.key = k; A.from = A.st; A.t = 0; A.dur = k ? 1.05 : .95; } }
      dirty = true;
    },
    /* jen mimika a hlava, kresba na kůži zůstane */
    vyraz(m, head) { m ||= {}; for (const n in morphs) morphs[n].t = n in m ? m[n] : CALM[n] || 0; pose.pitch.t = (head?.[0] || 0) * Math.PI / 180; pose.yaw.t = (head?.[1] || 0) * Math.PI / 180; uklon = (head?.[2] || 0) * Math.PI / 180; },
    /* svaly, které leží pod prstem */
    najdi(x, y, K, vule = .45) {
      const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), camera); const h = ray.intersectObjects(kuze, false)[0]; if (!h) return null;
      const s = h.point.x < 0 ? -1 : 1, body = (p) => { const A = path(s > 0 ? p : mirror(p)), o = { p: [], n: [] }; for (let j = 0; j <= 8; j++) { read(A[Math.round(j * (A.length - 1) / 8)], p1, n1); o.p.push(p1.toArray()); o.n.push(n1.toArray()); } return o; };
      return podPrstem(h.point.toArray(), h.face.normal.toArray(), K.map((k) => ({ id: k.id, l: k.l.map((q) => ({ ...body(q.p), w: q.w, hl: q.hl })) })), vule);
    },
    priblizit(k) { cam.zoom.t = Math.min(2.6, Math.max(.8, cam.zoom.t * k)); },
    otocit() { cam.yaw.t = cam.yaw.t > .1 ? -.85 : .85; },
    /* jak moc sval zrovna pracuje, 0–1 */
    prace(x, obe) { prace.t = x; api.obe = obe; },
    view(yaw, pitch, zoom = 1, y = -1.6) { cam.yaw.t = yaw; cam.pitch.t = pitch; cam.zoom.t = zoom; cam.y.t = y; },
    snap() { for (const s of [...Object.values(morphs), ...Object.values(pose), cam.yaw, cam.pitch, cam.zoom, cam.y]) { s.x = s.t; s.v = 0; } for (const A of arms) { A.t = A.dur; A.sm = null; } pHeat.x = 1; dirty = true; },
    frame(dt, u) {
      let move = dirty; dirty = false; U.time.value += api.reduced ? 0 : dt; const T = U.time.value;
      for (const n in morphs) move = morphs[n].step(dt) || move;
      /* drobný život: dech, mžikání, pohledy */
      if (!api.reduced) { nextSac -= dt; if (nextSac < 0) { nextSac = .9 + Math.random() * 2; sac[0] = (Math.random() - .5) * .07; sac[1] = (Math.random() - .5) * .035; } }
      pose.ex.t = look[0] + sac[0] - pose.yaw.x * .1; pose.ey.t = look[1] + sac[1]; const br = api.reduced ? 0 : Math.sin(T * 1.35) * .006, ro = api.reduced ? 0 : Math.sin(T * .55) * .008;
      const bp = pose.pitch.t; pose.pitch.t = bp + br; pose.roll.t = ro - uklon; for (const n in pose) move = pose[n].step(dt) || move; pose.pitch.t = bp;
      nextBlink -= dt; if (nextBlink < 0 && !api.reduced) { bt = 0; nextBlink = 2.6 + Math.random() * 3.4; } if (bt >= 0) { bt += dt; blink = bt < .09 ? smooth(0, .09, bt) : 1 - smooth(.12, .32, bt); if (bt > .32) { bt = -1; blink = 0; } move = true; }
      if (move) deform();
      if (zoneNext) { heat.t = 0; if (heat.x < .04) { applyZones(zoneNext); zoneNext = null; } } if (!zoneNext) heat.t = api.showMuscles ? heatGoal : 0; heat.step(dt); U.heat.value = heat.x;
      U.oil.value += ((api.oil || 0) - U.oil.value) * (1 - Math.exp(-dt * 1.4)); const o = U.oil.value; skin.clearcoat = part.back.clearcoat = .24 * o; handSkin.clearcoat = .14 * o;
      for (const A of arms) {
        A.t = Math.min(A.dur, A.t + dt); const goal = armTarget(A, u) || restState(A), k = jerk(A.t / A.dur); A.st = A.from && k < 1 ? mixState(A.from, goal, k, 5, A.side) : goal; bones[A.id('upperarm01')].position.copy(J[A.id('upperarm01')]).sub(J[B.parent[A.id('upperarm01')]]);
        /* poslední vyhlazení: ruka má setrvačnost, směr se nikdy nezlomí v jednom snímku */
        if (A.sm && !api.hard) { const c = 1 - Math.exp(-dt * 20); A.sm = { p: A.sm.p.lerp(A.st.p, c), q: A.sm.q.slerp(A.st.q, c), f: A.sm.f.map((x, i) => x.map((y, j) => y + (A.st.f[i][j] - y) * c)), s: A.sm.s.map((x, i) => x + (A.st.s[i] - x) * c) }; } else A.sm = { p: A.st.p.clone(), q: A.st.q.clone(), f: A.st.f, s: A.st.s };
        A.st = { p: A.sm.p.clone(), q: A.sm.q.clone(), f: A.sm.f, s: A.sm.s };
        applyArm(A, A.st); if (A.key[0] === 'k') { const f = A.stone, q = goal.q.clone().invert(); A.grip = { p: f.p.clone().sub(goal.p).applyQuaternion(q), q: q.multiply(f.q), s: f.s }; } else if (k >= .98) A.grip = null;
        /* kámen je pevně v ruce, i když ruka odchází */
        A.mesh.visible = !!A.grip; if (A.grip) { const g = A.grip; A.mesh.matrix.compose(g.p.clone().applyQuaternion(A.st.q).add(A.st.p), A.st.q.clone().multiply(g.q), new THREE.Vector3(g.s, g.s, g.s)); A.mesh.matrixWorldNeedsUpdate = true; }
      }
      for (const G of guides) { G.a.step(dt); G.m.material.uniforms.a.value = G.a.x; G.m.visible = !!G.P && G.a.x > .01; if (G.m.visible) drawGuide(G); }
      for (const n of ['yaw', 'pitch', 'zoom', 'y']) cam[n].step(dt);
      if (api.skip) return;
      const need = Math.max(39, 30 / camera.aspect) / cam.zoom.x, dist = need / (2 * Math.tan(camera.fov * Math.PI / 360)), cp = cam.pitch.x, cy = cam.yaw.x, y = cam.y.x;
      camera.position.set(Math.sin(cy) * Math.cos(cp) * dist, y + Math.sin(cp) * dist, Math.cos(cy) * Math.cos(cp) * dist); camera.lookAt(0, y, 0); camera.updateProjectionMatrix(); pHeat.step(dt); drawStrips(u, need); renderer.render(scene, camera);
      /* na slabším telefonu ubrat rozlišení, ať zůstane plynulý pohyb */
      if (dt > .001 && dt < .24 && !window.__stop) { frames++; if (dt > .036) slow++; if (frames > 90) { if (slow > 45 && ratio > 1) { ratio = Math.max(1, ratio - .5); resize(); } frames = slow = 0; } }
    },
  };
  return api;
}
