/* Trénink svalů: poloha, úpony, funkce, pohyb a hledání na těle. Co nejde, vrací se častěji. */
import { POHLED } from './mapa.js';
const TYPY = { poloha: 'Poloha', upony: 'Úpony', funkce: 'Funkce', pohyb: 'Poznej pohyb', klepni: 'Najdi na těle' }, KOL = 10;
const michej = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const volba = { typy: new Set(['poloha', 'upony', 'funkce', 'pohyb', 'klepni']), g: '' };
export function trenink({ $, D, P, tvar, jeviste, str, SEKCE, jmenoSkupiny, obrazek }) {
  const vse = D.KATALOG.filter((l) => l.sekce === 'svaly'), moje = vse.filter((l) => D.maPristup(l.id)), B = $('bok'); let kolo = null;
  uvod();
  function uvod() {
    P.zastav(); str.hidden = false; $('cv').hidden = true; const G = D.ucet.clen ? SEKCE.svaly.skupiny : [], N = moje.filter((l) => !volba.g || l.skupina === volba.g).length; if (!D.ucet.clen) volba.g = '';
    str.innerHTML = `<div class="hero"><div class="wrap" style="grid-template-columns:1fr;min-height:0"><div class="tx" style="padding:16px 0 36px"><a class="zpet" href="#/svaly">‹ Svaly</a><h1>Trénink svalů</h1><p>Deset otázek. Co ti nejde, vrátí se častěji. Jo, je to schválně.</p></div></div></div><div class="wrap" style="padding-bottom:40px"><section class="sek"><h2>Z čeho tě mám zkoušet?</h2><div class="filtr" role="group" aria-label="Typ otázek">${Object.entries(TYPY).map(([k, n]) => `<button data-typ="${k}" aria-pressed="${volba.typy.has(k)}">${n}</button>`).join('')}</div></section>${G.length ? `<section class="sek"><h2>A která část těla?</h2><div class="filtr" role="group" aria-label="Část těla"><button data-g="" aria-pressed="${!volba.g}">Celé tělo</button>${G.map((g) => `<button data-g="${g}" aria-pressed="${volba.g === g}">${jmenoSkupiny('svaly', g)}</button>`).join('')}</div></section>` : `<p class="sek">Zdarma jsou v tréninku ${tvar(N, 'sval', 'svaly', 'svalů')}. Všech ${vse.length} je pro členy.</p>`}<div style="padding-top:22px"><button class="cta" id="zacni">Začít</button></div></div>`;
    str.querySelectorAll('[data-typ]').forEach((b) => { b.onclick = () => { const k = b.dataset.typ; if (volba.typy.has(k) && volba.typy.size > 1) volba.typy.delete(k); else volba.typy.add(k); str.querySelectorAll('[data-typ]').forEach((x) => x.setAttribute('aria-pressed', volba.typy.has(x.dataset.typ))); }; });
    str.querySelectorAll('[data-g]').forEach((b) => { b.onclick = () => { volba.g = b.dataset.g; str.querySelectorAll('[data-g]').forEach((x) => x.setAttribute('aria-pressed', x === b)); }; }); $('zacni').onclick = zacni;
  }
  async function zacni() {
    const b = $('zacni'); b.disabled = true; b.textContent = 'Chystám otázky…'; const L = await D.obsah(moje.map((l) => l.id)).catch(() => null); if (!location.hash.startsWith('#/trenink')) return; if (!L || L.some((x) => !x)) { b.disabled = false; b.textContent = 'Zkusit znovu'; return; }
    kolo = { vse: L, zdroj: L.filter((l) => !volba.g || l.skupina === volba.g), n: 0, ok: 0, spatne: [], posl: '' }; otazka();
  }
  const vaha = (l) => { const k = D.pokrok().kviz[l.id] || [0, 0]; return Math.max(.4, 1.5 + k[1] * 1.6 - k[0] * .5); };
  function vyber() { const Z = kolo.zdroj.filter((l) => l.id !== kolo.posl); let s = Z.reduce((a, l) => a + vaha(l), 0) * Math.random(); for (const l of Z) { s -= vaha(l); if (s <= 0) return l; } return Z[0]; }
  function otazka() {
    P.klep.fn = null; if (kolo.n >= KOL) return konec(); kolo.n++; const o = vyber(), T = [...volba.typy], T1 = o.id === 's-chodidlo' ? T.filter((x) => x !== 'klepni') : T, typ = T1[Math.floor(Math.random() * T1.length)] || 'poloha'; /* na chodidlo se zepředu ani zezadu nedá klepnout */ kolo.posl = o.id;
    /* špatné odpovědi hlavně ze stejné části těla, ať to není zadarmo */
    const pribuzne = typ === 'pohyb' ? P.pohybSvalu(o.id)?.r || [] : [], jine = michej(kolo.vse.filter((l) => l.id !== o.id && !pribuzne.includes(l.id))).sort((a, b) => (b.skupina === o.skupina) - (a.skupina === o.skupina)).slice(0, 3), M = michej([o, ...jine]);
    const text = { poloha: 'Jak se jmenuje sval na modelu?', upony: `Odkud kam vede ${o.cz.toLowerCase()}?`, funkce: `Co dělá ${o.cz.toLowerCase()}?`, pohyb: 'Který sval tohle dělá?', klepni: `Klepni na ${o.cz.toLowerCase()}` }[typ];
    const odp = (l) => typ === 'poloha' || typ === 'pohyb' ? `${l.cz}<small lang="la">${l.lat}</small>` : typ === 'upony' ? `${l.z} → ${l.u}` : l.f;
    jeviste('sval', `Otázka ${kolo.n} z ${KOL}`, ['#/svaly', 'Ukončit'], ['reset']); P.sval(o.kresba, { id: o.id, znacky: false, jede: typ === 'pohyb', skryt: typ === 'pohyb' || typ === 'klepni', v: typ === 'klepni' ? siroko(o) : null });
    if (typ === 'klepni') return najdi(o, text);
    B.innerHTML = `<h2>${mn(o) && typ !== 'pohyb' ? text.replace('vede', 'vedou').replace('Co dělá ', 'Co dělají ') : text}</h2>${typ === 'poloha' || typ === 'pohyb' ? '' : `<p class="lat zdr" lang="la">${o.lat}</p>`}<div class="odp">${M.map((l, i) => `<button data-i="${i}">${odp(l)}</button>`).join('')}</div><div id="ohlas" aria-live="polite"></div>`;
    B.querySelectorAll('.odp button').forEach((b) => { b.onclick = () => {
      const l = M[+b.dataset.i], ok = l === o; D.zapisKviz(o.id, ok); if (ok) kolo.ok++; else kolo.spatne.push(o); zvuk(ok); if (typ === 'pohyb') P.odkryj(); else if (typ === 'funkce') { P.odkryj(); P.pohyb(true); } else P.znacky(true);
      B.querySelectorAll('.odp button').forEach((x) => { x.disabled = true; if (M[+x.dataset.i] === o) x.classList.add('ano'); else if (x === b) x.classList.add('ne'); });
      ohlas(o, ok, typ, ok || typ !== 'poloha' ? '' : ` Ty máš na mysli: ${l.cz.toLowerCase()}. ${l.kde}`);
    }; });
    if (matchMedia('(max-width:860px)').matches) scrollTo({ top: 0 });
  }
  const zvuk = (ok) => P.cink(ok ? 880 : 330, .09, ok ? .5 : .35);
  function ohlas(o, ok, typ, navic = '') { $('ohlas').innerHTML = `<h3>${ok ? 'Přesně tak.' : 'Těsně vedle.'}</h3><p style="margin:4px 0 14px"><b>${o.cz}</b>, <i lang="la">${o.lat}</i>. ${typ === 'funkce' ? o.kde : o.f}${navic}</p><button class="cta" id="dal">${kolo.n < KOL ? 'Další' : 'Vyhodnotit'}</button>`; $('dal').onclick = otazka; $('dal').focus({ preventScroll: true }); $('dal').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  /* hledání na těle: záběr celé části, ať poloha kamery neprozradí odpověď */
  const siroko = (o) => { if (o.kresba.kde === 'hlava') return POHLED.hlava; const v = [...POHLED[o.skupina]], y = o.kresba.v[0]; v[0] = Math.abs(y) < 1.4 ? .3 : Math.PI - .3; return v; };
  function najdi(o, text) {
    B.innerHTML = `<h2>${text}</h2><p class="lat zdr" lang="la">${o.lat}</p><p>Klepni prstem přímo na model. Tažením ho otočíš.</p><div class="dva"><button class="tich" id="nevim">Nevím, ukaž</button></div><div id="ohlas" aria-live="polite"></div>`;
    const hotovo = (ok, navic) => { P.klep.fn = null; $('nevim').hidden = true; D.zapisKviz(o.id, ok); if (ok) kolo.ok++; else kolo.spatne.push(o); zvuk(ok); P.odkryj(); P.pohledSval(true); ohlas(o, ok, 'klepni', navic); };
    $('nevim').onclick = () => hotovo(false, ` ${o.kde}`);
    P.klep.fn = (x, y, a) => { const trefa = a.najdi(x, y, [{ id: o.id, l: o.kresba.l }], o.kresba.kde === 'hlava' ? .6 : 1.2); if (!trefa) return; if (trefa.length) return hotovo(true, ''); const m = a.najdi(x, y, kolo.vse.filter((l) => l.kresba.kde === o.kresba.kde).map((l) => ({ id: l.id, l: l.kresba.l }))), k = m[0] && kolo.vse.find((l) => l.id === m[0].id); hotovo(false, ` ${o.kde}${k ? ` Tam, kam míří tvůj prst, leží ${k.cz.toLowerCase()}.` : ''}`); };
    if (matchMedia('(max-width:860px)').matches) scrollTo({ top: 0 });
  }
  const mn = (o) => /^(Musculi)/.test(o.lat) || o.id === 's-zadni_stehno';
  function konec() {
    str.hidden = false; $('cv').hidden = true; const U = [...new Set(kolo.spatne)], k = kolo.ok; str.innerHTML = `<div class="hero"><div class="wrap" style="grid-template-columns:1fr"><div class="tx"><p class="skore">${k} z ${KOL}</p><h1>${k === KOL ? 'Kdo tohle dal, ať masíruje mě' : k > 6 ? 'Pěkný. Skoro anatom.' : k > 3 ? 'Půlka dobrá, půlka nová' : 'Nevadí, svaly počkají'}</h1><div class="dva"><button class="cta" id="znovu">Dalších deset</button><button class="tich" id="jinak">Změnit výběr</button></div></div></div></div><div class="wrap">${U.length ? `<section class="sek"><h2>Na tyhle se ještě koukni</h2><ul>${U.map((o) => `<li class="rad"><a href="#/sval/${o.id}">${obrazek(o)}<b>${o.cz}</b><small lang="la">${o.lat}</small></a></li>`).join('')}</ul></section>` : ''}</div>`;
    $('znovu').onclick = () => { Object.assign(kolo, { n: 0, ok: 0, spatne: [] }); otazka(); }; $('jinak').onclick = uvod; scrollTo(0, 0); D.zapis(0);
  }
  return true;
}
