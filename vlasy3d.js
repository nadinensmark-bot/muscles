/* Vlasy: vyčesaný objem s povrchem z fotky, přes něj prameny a drdol. Stejné pro obličej i celou postavu. */
const NOISE = `float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 bumpN(vec3 n,vec3 vp,float h){vec3 dx=dFdx(vp),dy=dFdy(vp),r1=cross(dy,n),r2=cross(n,dx);float d=dot(dx,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2)/max(abs(d),1e-9);float l=length(g);g*=min(1.,.6/max(l,1e-6));return normalize(n-g);}`;
/* sed: funkce, která posadí vrcholy na jinou lebku; střed objemu a drdolu se přepočítá s nimi */
export function makeVlasy(THREE, tex, barva, sed) {
  const skup = new THREE.Group();
    const V = window.VLASY, raw = Uint8Array.from(atob(V.b64), (c) => c.charCodeAt(0)).buffer; let o = 0;
    const q = new Int16Array(raw, o, V.nq * 3); o += V.nq * 6; const u = new Uint16Array(raw, o, V.n * 2); o += V.n * 4; const u2 = new Uint16Array(raw, o, V.n * 2); o += V.n * 4; const c = new Uint8Array(raw, o, V.n); o += V.nc;
    const pos = new Float32Array(V.n * 3), nrm = new Float32Array(V.n * 3), sh = new Float32Array(V.n); for (let i = 0; i < V.n * 3; i++) pos[i] = q[i] / 1500; for (let i = 0; i < V.n; i++) sh[i] = c[i] / 255;
    const stred = new Float32Array([0, 15.7, -6.2, 0, 4, -1]); let rd = 4.3; if (sed) { rd *= sed(pos); sed(stred); }
    const bc = new THREE.Vector3().fromArray(stred, 0), hc = new THREE.Vector3().fromArray(stred, 3), v = new THREE.Vector3(), w = new THREE.Vector3();
    for (let i = 0; i < V.n; i++) { v.fromArray(pos, 3 * i); w.copy(v).sub(hc); const b = v.clone().sub(bc); (b.length() < rd ? b : w).normalize().toArray(nrm, 3 * i); }
    const P = new THREE.BufferAttribute(pos, 3), N = new THREE.BufferAttribute(nrm, 3), T = new THREE.BufferAttribute(u, 2, true), H = new THREE.BufferAttribute(sh, 1), T2 = new THREE.BufferAttribute(u2, 2, true);
    const kde = ['c', 'd', 'p'].map((x) => { const t = tex('obr/vlasy-' + x + '.webp'); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.flipY = false; return t; });
    V.g.forEach((n, i) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', P); g.setAttribute('normal', N); g.setAttribute('uv', T); g.setAttribute('sh', H); g.setAttribute('u2', T2); g.setIndex(new THREE.BufferAttribute(new Uint16Array(raw, o, n), 1)); o += n * 2;
      const m = new THREE.MeshPhysicalMaterial({ map: kde[i], color: barva, roughness: .7, specularIntensity: .12, side: THREE.DoubleSide, alphaToCoverage: i === 2, transparent: i !== 1, forceSinglePass: true });
      m.customProgramCacheKey = () => 'vlasy' + i;
      m.onBeforeCompile = (S) => {
        S.uniforms.uC = { value: kde[0] }; S.vertexShader = S.vertexShader.replace('#include <common>', '#include <common>\nattribute float sh;attribute vec2 u2;varying float vS;varying vec3 vR;varying vec2 vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=sh;vR=position;vU=u2;');
        S.fragmentShader = S.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vS;varying vec3 vR;varying vec2 vU;uniform sampler2D uC;${NOISE}`)
          .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
          .replace('#include <map_fragment>', '#include <map_fragment>\n' + (i === 0 ? `vec2 pq=vMapUv*2.-1.;float an=atan(pq.y,pq.x),vo=vS*1.05-.05+.05*smoothstep(.05,.4,-sin(an))-.01*max(0.,sin(an)),cv=0.,wn=n3(vec3(cos(an)*7.,sin(an)*7.,2.))-.5;
            if(vo<.30){for(int L=0;L<4;L++){float fL=float(L),F=95.+fL*43.,c=an*F+vo*F*(wn*1.5+(n3(vec3(cos(an)*26.,sin(an)*26.,fL*3.))-.5)*1.3)+fL*3.7,id=floor(c),r1=fract(sin(id*12.99+fL*7.1)*437.58),r2=fract(sin(id*39.3+fL*3.3)*917.3),k=vo-.004-r1*r1*.085,w=.72*smoothstep(0.,.085,k)+.05*step(0.,k),d=abs(fract(c)-.5+(r2-.5)*.3)*2.,q=max(fwidth(c)*1.4,.12);cv=1.-(1.-cv)*(1.-clamp((w-d)/q+.5,0.,1.)*step(0.,k)*mix(.55,.95,r2));}
            cv=mix(cv,1.,smoothstep(.08,.2,vo));}else cv=1.;diffuseColor.a=cv;if(diffuseColor.a<.05)discard;` : i === 1 ? '' : `diffuseColor.a=smoothstep(.12,.62,diffuseColor.a);if(diffuseColor.a<.06)discard;diffuseColor.rgb=diffuse*mix(texture2D(uC,vU).rgb,texture2D(map,vMapUv).rgb,.4)*mix(.7,1.1,vS);`));
      };
      const M = new THREE.Mesh(g, m); M.frustumCulled = false; M.castShadow = i < 2; M.receiveShadow = true; M.name = 'vlasy' + i; skup.add(M);
    });
  return skup;
}
