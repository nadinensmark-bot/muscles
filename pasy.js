/* Pruhy na povrchu 3D modelu: tejp nebo sval. Kreslí se přímo v pokožce, takže přesně kopírují tvar.
   Pruh: { p: [[x,y,z]…], n: [[normála]…], w: poloviční šířka v cm, c: [r,g,b], k: 0–1 kolik je nalepeno, hl: hluboký sval, cp: zúžené konce } */
export const MAXP = 192;
export const PASY_GLSL = `
uniform highp sampler2D pT;uniform int pN;uniform float pMode,pMir,pHeat,pTime;uniform vec2 pW;
vec4 pasy(vec3 p,vec3 n){
  if(pN==0)return vec4(0.);float wk=p.x<0.?pW.y:pW.x;if(pMir>.5&&p.x<0.){p.x=-p.x;n.x=-n.x;}
  vec4 o=vec4(0.);float best=1e9;
  for(int i=0;i<pN;i++){
    vec4 a=texelFetch(pT,ivec2(i,0),0),b=texelFetch(pT,ivec2(i,1),0),m=texelFetch(pT,ivec2(i,2),0),c=texelFetch(pT,ivec2(i,3),0),e=texelFetch(pT,ivec2(i,4),0);
    if(e.y<=0.)continue;
    vec3 d=b.xyz-a.xyz;float l=max(length(d),1e-4);d/=l;float t=dot(p-a.xyz,d)/l;
    float hw=m.w,L=e.x;bool f=a.w<.001,g=b.w>L-.001;if((t<-.3&&!f)||(t>1.3&&!g))continue;
    vec3 q=p-(a.xyz+d*l*t);float h=dot(q,m.xyz);if(abs(h)>hw*.8+1.2||dot(n,m.xyz)<.05)continue;
    float s=mix(a.w,b.w,t),lat=dot(q,normalize(cross(d,m.xyz)));
    if(pMode<.5){
      float Lr=L*e.y,r=min(.7,hw*.5);vec2 k=vec2(abs(s-Lr*.5)-Lr*.5+r,abs(lat)-hw+r);float sd=length(max(k,0.))+min(max(k.x,k.y),0.)-r;
      float aa=fwidth(sd)+.02;
      if(sd<aa){float wv=.5+.5*sin(lat*9.+sin(s*2.2)*1.3);vec3 col=c.rgb*(.95+.05*wv);col*=1.-.16*smoothstep(-.22,0.,sd);o=vec4(mix(o.rgb,col,1.),max(o.a,(1.-smoothstep(-aa,aa,sd))*.97));}
      else if(o.a<.5)o=vec4(c.rgb*.35,max(o.a,.28*(1.-smoothstep(0.,.55,sd))));
    }else{
      float u=clamp(s/L,0.,1.),wd=hw*(e.w>.5?mix(.34,1.,pow(sin(3.14159*u),.55)):1.);float over=max(max(-s,s-L),0.);
      float r=length(vec2(lat,over*1.3))/wd;if(r<best){best=r;
        float fb=.5+.5*sin(lat*7.5/max(.35,wd/hw)+sin(s*.7)*.6),al=1.-smoothstep(.86,1.04,r);vec3 col=mix(c.rgb*.80,c.rgb*1.06,fb);col*=1.-.20*smoothstep(.62,1.,r);
        col=mix(col,col*vec3(1.02,.52,.58),wk*.8);if(e.z>.5){al*=.50+.42*step(.5,fract((s+lat)*.55))+.0;}
        o=vec4(col,al*pHeat);}
    }
  }
  return o;
}`;
const V = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export function makePasy(THREE) {
  const data = new Float32Array(MAXP * 5 * 4), tex = new THREE.DataTexture(data, MAXP, 5, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  const U = { pT: { value: tex }, pN: { value: 0 }, pMode: { value: 0 }, pMir: { value: 0 }, pHeat: { value: 1 }, pTime: { value: 0 }, pW: { value: new THREE.Vector2() } };
  return { U, set(list) {
    let i = 0; for (const s of list) {
      let L = 0; const D = [0]; for (let j = 1; j < s.p.length; j++) { const d = V(s.p[j], s.p[j - 1]); L += Math.hypot(...d); D.push(L); }
      for (let j = 0; j < s.p.length - 1 && i < MAXP; j++, i++) {
        const n0 = s.n[j], n1 = s.n[j + 1], n = [n0[0] + n1[0], n0[1] + n1[1], n0[2] + n1[2]], ln = Math.hypot(...n) || 1;
        data.set([...s.p[j], D[j]], i * 4); data.set([...s.p[j + 1], D[j + 1]], (MAXP + i) * 4); data.set([n[0] / ln, n[1] / ln, n[2] / ln, s.w], (2 * MAXP + i) * 4); data.set([...s.c, 1], (3 * MAXP + i) * 4); data.set([L, s.k ?? 1, s.hl ? 1 : 0, s.cp === false ? 0 : s.cp || 1], (4 * MAXP + i) * 4);
      }
    } U.pN.value = i; tex.needsUpdate = true;
  } };
}
export function patchPasy(mat, U, before) {
  const old = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    old?.call(mat, sh, r); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPp,vPn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPp=position;vPn=normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPp,vPn;' + PASY_GLSL).replace('#include <map_fragment>', '#include <map_fragment>\n' + (before || '') + 'vec4 ps=pasy(vPp,normalize(vPn));diffuseColor.rgb=mix(diffuseColor.rgb,ps.rgb,ps.a);');
  };
}
/* Značky Z (začátek) a Ú (úpon) */
export function makeBody2(THREE, text, bg) {
  const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); g.beginPath(); g.arc(48, 48, 42, 0, 7); g.fillStyle = bg; g.fill(); g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.font = '700 50px Figtree,Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 48, 52);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, toneMapped: false });
}
export const lin = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
/* Které svaly leží pod bodem p s normálou n. K: [{ id, l: pruhy }], vrací nejdřív ty na povrchu, pak ty v hloubce. */
export function podPrstem(p, n, K, vule = .6) {
  const out = [];
  for (const { id, l } of K) {
    let best = 9, hl = 0;
    for (const s of l) for (let i = 0; i < s.p.length - 1; i++) {
      const a = s.p[i], d = V(s.p[i + 1], a), q = V(p, a), L2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-6, t = Math.min(1, Math.max(0, (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / L2)), m = s.n[i];
      if (m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < .05) continue; const r = Math.hypot(q[0] - d[0] * t, q[1] - d[1] * t, q[2] - d[2] * t) / (s.w + vule); if (r < best) { best = r; hl = s.hl ? 1 : 0; }
    }
    if (best <= 1) out.push({ id, r: best, hl });
  }
  return out.sort((a, b) => a.hl - b.hl || a.r - b.r);
}
