/* Úvodní animace, stejná pro víc aplikací: skleněné kousky se složí do znaku, věta s měnícími se slovy, prstenec karet, koule odkryje postavu, na konci jméno.
   uvod({ znak, veta, slova, karty, velke, snimky, druha, jmeno, pod, cta, preskoc, hotovo }) přidá se do stránky a po klepnutí zmizí. Vzhled určují proměnné --u-… */
const lim = (x) => Math.min(1, Math.max(0, x)), u = (t, a, b) => lim((t - a) / (b - a));
const ven = (x) => 1 - (1 - x) ** 4, dov = (x) => x * x * x, oba = (x) => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2, pruz = (x) => x === 0 || x === 1 ? x : 1 + 2 ** (-9 * x) * Math.sin((x * 8 - .75) * 2.094);
export const DELKA = 10.6;
export function uvod(o) {
  const w = document.createElement('div'); w.className = 'uvod'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', 'Úvod: ' + o.jmeno);
  const kus = (k) => `<i class="usklo" style="width:${k.w}em;height:${k.h}em;border-radius:${k.r};margin:${-k.h / 2}em 0 0 ${-k.w / 2}em"></i>`, karta = (k) => `<b class="ukarta" style="${k}"></b>`;
  w.innerHTML = `<div class="ubg u1"></div><div class="ubg u2"></div><div class="uznak">${o.znak.map(kus).join('')}</div>
  <div class="uvet"><p><span>${o.veta}</span> <span class="urol"><span class="upas">${o.slova.map((s) => `<em>${s}</em>`).join('')}</span></span></p><div class="upole usklo"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500 21 21"/></svg><span></span><b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg></b></div></div>
  <div class="ubg u3"></div><div class="uprst">${o.karty.map(karta).join('')}</div><p class="uvelke">${o.velke.split(' ').map((s) => `<span>${s}</span>`).join(' ')}</p>
  <div class="uposl"><div class="ubg u4"></div><p>${o.druha}</p><div class="ufig"></div></div><i class="ukoule usklo"></i>
  <div class="ukonec"><div class="uznak2">${o.znak.map(kus).join('')}</div><h2>${o.jmeno}</h2><p>${o.pod}</p><button type="button">${o.cta}</button></div><button type="button" class="upres">Přeskočit</button>`;
  { const tw = document.createTreeWalker(w, NodeFilter.SHOW_TEXT); while (tw.nextNode()) tw.currentNode.data = tw.currentNode.data.replace(/(^|\s)([kvszouaiKVSZOUAI]) (?=\S)/g, '$1$2\u00a0'); }
  document.body.append(w); document.documentElement.classList.add('uvod-bezi');
  const q = (s) => w.querySelector(s), Q = (s) => [...w.querySelectorAll(s)], zn = q('.uznak'), ks = Q('.uznak i'), zn2 = q('.uznak2'), ks2 = Q('.uznak2 i'), vet = q('.uvet'), pas = q('.upas'), ems = Q('.upas em'), rol = q('.urol'), pole = q('.upole'), pis = q('.upole span'), sip = q('.upole b'), b2 = q('.u2'), b3 = q('.u3'), prst = q('.uprst'), kar = Q('.ukarta'), vel = q('.uvelke'), sl = Q('.uvelke span'), posl = q('.uposl'), druh = q('.uposl p'), fig = q('.ufig'), kou = q('.ukoule'), kon = q('.ukonec'), pres = q('.upres'), konT = q('.ukonec h2'), konP = q('.ukonec p'), konB = q('.ukonec button');
  const F = o.snimky; Object.assign(fig.style, { backgroundImage: `url(${F.src})`, backgroundSize: `${F.sl * 100}% ${F.r * 100}%`, aspectRatio: F.pomer });
  const S = (e, op, tr) => { e.style.opacity = op; e.style.visibility = op > .004 ? 'visible' : 'hidden'; if (tr !== undefined) e.style.transform = tr; }, vybr = o.slova.length - 1; let sir = null;
  const kresli = (t) => {
    const W = w.clientWidth, H = w.clientHeight, m = Math.min(W, H * .8), em = m / 100, e = m / 16; w.style.fontSize = e + 'px';
    if (!sir || sir.e !== e) { sir = { e, w: ems.map((x) => x.offsetWidth), h: ems[0].offsetHeight }; }
    /* 1: kousky se slétnou do znaku */
    const pryc = dov(u(t, 2.05, 2.5)); ks.forEach((k, i) => { const z = o.znak[i], a = pruz(u(t, .12 + i * .17, 1.35 + i * .17)), l = 1 - a; k.style.transform = `translate(${z.x + z.od[0] * l}em,${z.y + z.od[1] * l}em) rotate(${z.rot + z.od[2] * l}deg)`; k.style.opacity = lim(a * 3); });
    S(zn, 1 - pryc, `translate(-50%,-50%) rotate(${-10 + 10 * oba(u(t, .4, 1.9)) + pryc * 40}deg) scale(${.96 + .06 * u(t, 1.3, 2.05) + pryc * 1.6})`);
    /* 2: věta, slova se točí, zbylé se napíše do pole a klepne se na šipku */
    const pr = oba(u(t, 2.15, 2.6)); S(b2, pr); let p = 0; for (let i = 0; i < vybr; i++) p += oba(u(t, 2.75 + i * .4, 3.08 + i * .4)); const j = Math.min(vybr, Math.floor(p)), f = p - j;
    pas.style.transform = `translateY(${-p * sir.h}px)`; rol.style.width = (sir.w[j] + ((sir.w[j + 1] ?? sir.w[j]) - sir.w[j]) * f) + 'px'; ems.forEach((x, i) => { const d = Math.abs(i - p); x.style.opacity = d < .5 ? 1 : Math.max(0, .42 - (d - .5) * .34); x.style.filter = d < .4 ? '' : `blur(${Math.min(5, d * 2.2)}px)`; });
    const psani = u(t, 3.95, 4.6), cil = o.slova[vybr], n = Math.round(psani * cil.length); pis.textContent = cil.slice(0, n); pis.classList.toggle('kurz', t < 4.8 && Math.floor(t * 3) % 2 === 0);
    const kl = u(t, 4.72, 4.9), klik = kl < 1 ? 1 - .16 * Math.sin(kl * Math.PI) : 1; S(sip, u(t, 4.2, 4.45), `scale(${pruz(u(t, 4.2, 4.6)) * klik})`); S(pole, u(t, 2.55, 2.9), `translateY(${(1 - ven(u(t, 2.5, 3.1))) * 3}em)`);
    const jizda = oba(u(t, 3.5, 4.85)), nos = dov(u(t, 4.86, 5.3)); S(vet, pr * (1 - u(t, 5.12, 5.3)), `translate(-50%,-50%) perspective(60em) rotateX(${8 * jizda}deg) rotateY(${-13 * jizda}deg) rotate(${2.5 * jizda}deg) scale(${.94 + .1 * jizda + nos * 1.2}) translateX(${-1.2 * jizda - nos * 5}em)`);
    /* 3: z tlačítka se rozlije barva a kolem věty krouží karty */
    const roz = oba(u(t, 4.88, 5.42)); b3.style.clipPath = `circle(${roz * 150}% at ${64 - 14 * roz}% 57%)`; S(b3, t > 4.86 ? 1 : 0);
    const vs = ven(u(t, 5.1, 6.1)), od = dov(u(t, 7, 7.55)), R = (6.4 + 1.1 * u(t, 5.2, 7.4)) * vs * (1 + od * 1.7), ot = t * .62; S(prst, vs * (1 - u(t, 7.3, 7.6)));
    kar.forEach((k, i) => { const a = i / kar.length * 2 * Math.PI + ot, x = Math.cos(a) * R * (W > H ? 1.55 : 1.02), y = Math.sin(a) * R * (W > H ? .72 : 1.12), hl = .5 + .5 * Math.sin(a - .6); k.style.transform = `translate(-50%,-50%) translate(${x}em,${y}em) rotate(${Math.cos(a) * 9}deg) scale(${(.72 + .42 * hl) * lim(vs * 1.2)})`; k.style.filter = hl < .3 ? `blur(${(.3 - hl) * 7}px)` : ''; k.style.zIndex = Math.round(hl * 10); });
    sl.forEach((s, i) => { const a = ven(u(t, 5.45 + i * .2, 6 + i * .2)); s.style.opacity = a; s.style.filter = a < .98 ? `blur(${(1 - a) * 9}px)` : ''; s.style.transform = `translateY(${(1 - a) * .5}em)`; }); S(vel, t > 5.4 ? 1 - u(t, 7.05, 7.35) : 0, `translate(-50%,-50%) scale(${.96 + .07 * u(t, 5.4, 7.2) + od * .5})`);
    /* 4: skleněná koule přejede a odkryje postavu */
    const kr = oba(u(t, 7.1, 8.05)), kx = -20 + kr * 140; S(posl, t > 7.08 ? 1 - u(t, 9.35, 9.65) : 0); posl.style.clipPath = kr < 1 ? `inset(0 ${100 - kx}% 0 0)` : ''; S(kou, t > 7.05 && kr < 1 ? 1 : 0, `translate(-50%,-50%) translate(${(kx - 50) / 100 * W}px,${Math.sin(kr * 3.1) * -.6}em) rotate(${kr * 200}deg)`);
    const i4 = F.poradi ? F.poradi[Math.floor(Math.max(0, t - 7.2) * F.fps) % F.poradi.length] : Math.floor(Math.max(0, t - 7.2) * F.fps) % F.n; fig.style.backgroundPosition = `${F.sl > 1 ? (i4 % F.sl) / (F.sl - 1) * 100 : 0}% ${F.r > 1 ? Math.floor(i4 / F.sl) / (F.r - 1) * 100 : 0}%`; fig.style.transform = `translateX(-50%) scale(${1 + .07 * u(t, 7.4, 9.5)})`;
    const d4 = ven(u(t, 7.75, 8.35)); S(druh, d4, `translate(-50%,${(1 - d4) * 1}em)`);
    /* 5: kousky se vrátí, znak a jméno */
    const k5 = u(t, 9.3, 9.7); S(kon, k5); ks2.forEach((k, i) => { const z = o.znak[i], a = pruz(u(t, 9.3 + i * .08, 10.1 + i * .08)), l = 1 - a; k.style.transform = `translate(${z.x - z.od[0] * l}em,${z.y - z.od[1] * l}em) rotate(${z.rot - z.od[2] * l}deg)`; }); zn2.style.transform = `translateY(${Math.sin(Math.max(0, t - 10) * 1.6) * .12}em)`;
    [[konT, 9.65], [konP, 9.85], [konB, 10.05]].forEach(([x, z]) => { const a = ven(u(t, z, z + .5)); S(x, a, `translateY(${(1 - a) * .7}em)`); }); S(pres, t < 9.4 ? u(t, .5, .9) : 0);
  };
  const klid = matchMedia('(prefers-reduced-motion:reduce)').matches; let t0 = null, bezi = true, cas = klid ? DELKA : 0, hot = false;
  const krok = (n) => { if (!bezi) return; if (t0 === null) t0 = n; const d = Math.min(.05, (n - t0) / 1000); t0 = n; cas += d; if (cas > 9.4 && !hot) { hot = true; konB.focus({ preventScroll: true }); o.pripraveno?.(); } kresli(cas); if (!klid) requestAnimationFrame(krok); };
  const zavri = () => { if (!bezi) return; bezi = false; w.classList.add('pryc'); document.documentElement.classList.remove('uvod-bezi'); if (!hot) o.pripraveno?.(); o.hotovo?.(); setTimeout(() => w.remove(), 480); };
  konB.onclick = zavri; pres.onclick = zavri; w.addEventListener('keydown', (e) => { if (e.key === 'Escape') zavri(); });
  if (window.__uvod) { bezi = false; window.__kresli = kresli; kresli(0); } else (document.fonts?.ready || Promise.resolve()).then(() => requestAnimationFrame(krok));
  return { zavri, kresli };
}
