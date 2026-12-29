/* Obrazovky a cesty: #/oblicej, #/tejpovani, #/svaly, #/skupina/…, #/lekce/…, #/sval/…, #/rutina, #/plan, #/program/…, #/plany, #/koupit/…, #/zaplaceno, #/odstoupeni, #/oblibene, #/mapa, #/trenink, #/ja, #/heslo */
import { SEKCE, METODY, PLANY, metoda, jmenoSkupiny, planSkupiny } from './metody.js';
import * as D from './data.js';
import * as P from './prehravac.js';
import { trenink } from './trenink.js';
import { mapa } from './mapa.js';
import * as R from './rutina.js';
import * as Z from './zrcadlo.js';
import * as N from './nakup.js';
/* v cizím rámu se aplikace nespustí, ať nejde nikoho nachytat na klepnutí */
if (window !== top && !D.NAHLED) { document.body.innerHTML = `<p style="padding:24px"><a href="${location.href.split('#')[0]}" target="_blank" rel="noopener">Otevřít Šklebárnu</a></p>`; throw new Error('rám'); }
const $ = (i) => document.getElementById(i), str = $('str');
export const h = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const tvar = (n, a, b, c) => n + ' ' + (n === 1 ? a : n > 1 && n < 5 ? b : c);
const ZAMEK = '<svg viewBox="0 0 24 24" role="img" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2.500"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';
const zamek = (l) => D.maPristup(l.id) ? '' : `<em class="zam">${ZAMEK}${l.sekce === 'svaly' ? 'nástavba' : PLANY[D.plan(l.id)].name}</em>`;
const min = (s) => s ? (s < 90 ? '1 min' : Math.round(s / 60) + ' min') : '';
const zdroje = (src) => src?.length ? `<p class="zdr">Podle: ${src.map(([n, u]) => u ? `<a href="${u}" rel="noopener" target="_blank">${n}</a>` : n).join(', ')}</p>` : '';
/* obrázek z listu své skupiny: 4 sloupce, pořadí podle katalogu */
const dlazdice = (list, i, n) => { const r = Math.ceil(n / 4), s = r === 1 ? n : 4; return `<i class="ob" style="background-image:url(obr/${list}.webp);background-size:${s * 100}% ${r * 100}%;background-position:${s > 1 ? (i % s) / (s - 1) * 100 : 0}% ${r > 1 ? Math.floor(i / s) / (r - 1) * 100 : 0}%"></i>`; };
const obrazek = (l) => { const L = D.skupina(l.sekce, l.skupina); return dlazdice('n-' + l.skupina, L.findIndex((x) => x.id === l.id), L.length); };
const KARTY = ['joga', 'celist', 'kurz', 'lymfa', 'rano', 'ocima', 'priprava', 'guasha', 'bukalni', 'banky', 'oblicej', 'telo'], kartaObr = (g) => dlazdice('karty', KARTY.indexOf(g), KARTY.length);
const cesta = (l) => `#/${l.sekce === 'svaly' ? 'sval' : 'lekce'}/${l.id}`;
const radek = (l) => `<li class="rad"><a href="${cesta(l)}">${obrazek(l)}<b>${l.nazev}</b><small>${l.podtitul || ''}</small><span class="k">${l.delka ? min(l.delka) : l.sekce === 'svaly' ? '' : 'vlastním tempem'}${zamek(l)}</span></a></li>`;
const dlazka = (l) => `<li><a href="${cesta(l)}">${obrazek(l)}<b>${l.nazev}</b><small lang="la">${l.podtitul}</small>${zamek(l)}</a></li>`;
const soucet = (ids) => ids.reduce((a, i) => a + D.lekce(i).delka, 0);
const barva = (s) => { document.body.dataset.sekce = s; };
let fronta = null, kviz = null, konecMapy = null;

/* ---- úvodní obrazovky sekcí ---- */
function sekce(s) {
  if (s === 'svaly' && !D.ucet.svaly) return nabidka();
  const S = SEKCE[s]; let hero, telo;
  if (s === 'oblicej') {
    const d = D.den(), dnes = D.pokrok().dny[D.dnes()]?.p, sec = d.ids.reduce((a, i) => a + D.lekce(i).delka, 0);
    hero = `<p>${D.ucet.clen ? `Den ${d.n + 1} z ${D.aktivni().dny.length}: ${D.aktivni().nazev.toLowerCase()}` : 'Dneska'}</p><h1>${dnes ? 'Hotovo, dneska máš volno' : d.nazev}</h1><p>${dnes ? `Další v plánu: ${d.nazev.toLowerCase()}. Obličej ti neuteče.` : `${tvar(d.ids.length, 'krok', 'kroky', 'kroků')}, asi ${Math.max(1, Math.round(sec / 60))} min. Hlava ti každý pohyb předvede, ty jen děláš divný ksichty.`}</p><button class="cta" data-akce="plan">${dnes ? 'Cvičit dál' : 'Jdu na to'}</button>`;
  } else if (s === 'tejpovani') hero = '<h1>Tejpy od čela až po patu</h1><p>Model ti nalepí tejp před očima, kousek po kousku. Ty ho pak jen zopakuješ na sobě.</p><a class="cta" href="#/lekce/d-tmracitka">Ukázat první tejp</a>';
  else hero = '<h1>Který sval to je?</h1><p>Poloha, úpony, funkce a proč zrovna tenhle bývá v háji. Latinsky i lidsky.</p><div class="dva"><a class="cta" href="#/trenink">Trénovat</a><a class="tich" href="#/mapa">Klepni na tělo</a></div>';
  if (s === 'svaly') telo = `<section class="sek"><h2>Všechny svaly</h2><p>${tvar(D.KATALOG.filter((l) => l.sekce === s).length, 'karta', 'karty', 'karet')}. Hledej česky, latinsky nebo podle místa.</p><input class="hled" id="hled" type="search" placeholder="Třeba trapéz" aria-label="Hledat sval"></section><div id="seznam"></div><section class="sek"><h2>${METODY.svaly.nenadpis}</h2></section>${blokNe(METODY.svaly)}`;
  else telo = `${s === 'oblicej' ? rychle() : ''}<section class="sek"><h2>${s === 'oblicej' ? 'Vyber si, na co máš náladu' : 'Kam to bude?'}</h2><p>U každé skupiny je napsáno, co to umí, za jak dlouho a kdy to vynechat.</p><div class="met">${S.skupiny.map((g) => { const m = METODY[g], L = D.skupina(s, g); return `<a href="#/skupina/${s}/${g}">${kartaObr(g)}<h3>${m.name}</h3><p>${m.popis}</p><small>${tvar(L.length, 'lekce', 'lekce', 'lekcí')}${D.maPlan(planSkupiny(s, g)) ? '' : L.every((l) => l.zdarma) ? ', zdarma' : ` v plánu ${PLANY[planSkupiny(s, g)].name}${L.some((l) => l.zdarma) ? ', kousek zdarma' : ''}`}</small></a>`; }).join('')}</div></section>`;
  str.innerHTML = `<div class="hero"><div class="wrap"><div class="tx"><p class="znacka">Šklebárna</p>${hero}</div><img src="obr/${s}.webp" alt="" width="860" height="860"></div></div><div class="wrap">${telo}<p class="pozn" style="padding:28px 0">Aplikace nenahrazuje lékaře ani fyzioterapeuta. Když něco bolí, přestaň.</p></div>`;
  if (s === 'svaly') { const f = () => { const q = ($('hled').value || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, ''); const n = (x) => x.toLowerCase().normalize('NFD').replace(/\p{M}/gu, ''); const H = S.skupiny.map((g) => { const L = D.skupina(s, g).filter((l) => !q || n(l.nazev + ' ' + l.podtitul + ' ' + jmenoSkupiny(s, g)).includes(q)); return L.length ? `<section class="sek"><h2>${jmenoSkupiny(s, g)}</h2><ul class="dl">${L.map(dlazka).join('')}</ul></section>` : ''; }).join(''); $('seznam').innerHTML = H || '<p class="sek">Takový sval tu nemám. Zkus jiné slovo.</p>'; }; $('hled').oninput = f; f(); }
}
/* svaly nejsou součást aplikace ani členství: bez nástavby jen řeknu, co v ní je, a ukážu karty zdarma */
function nabidka() {
  const V = D.KATALOG.filter((l) => l.sekce === 'svaly'), U = V.filter((l) => l.zdarma);
  str.innerHTML = `<div class="hero"><div class="wrap"><div class="tx"><a class="zpet" href="#/ja">‹ Já</a><h1>Svaly pro masáže</h1><p>Nástavba pro maséry. Není v aplikaci ani v plánech, odemyká se zvlášť.</p><a class="cta" href="#/sval/${U[0].id}">Mrknout na ukázku</a></div><img src="obr/svaly.webp" alt="" width="860" height="860"></div></div><div class="wrap">
  <section class="sek">${nastavba()}</section><section class="sek"><h2>Ukázka zdarma</h2><p>${tvar(U.length, 'karta', 'karty', 'karet')} z ${V.length}. Můžeš si z nich zkusit i <a href="#/trenink">trénink</a>.</p><ul class="dl">${U.map(dlazka).join('')}</ul></section><section class="sek"><h2>${METODY.svaly.nenadpis}</h2></section>${blokNe(METODY.svaly)}<p class="pozn" style="padding:28px 0">Aplikace nenahrazuje lékaře ani fyzioterapeuta.</p></div>`;
}
const nastavba = () => `<div class="clen"><h2>Co nástavba odemkne</h2><ul><li>${D.KATALOG.filter((l) => l.sekce === 'svaly').length} svalů na 3D těle, česky i latinsky</li><li>poloha, začátek, úpon, funkce a proč bývá přetížený</li><li>mapa, kde klepneš na tělo a řeknu ti, co tam leží</li><li>trénink ze všech svalů</li></ul>${D.prodej ? `<p class="cena"><b>${N.kc(D.prodej.ceny.svaly)}</b> jednou</p><a class="cta" href="#/koupit/svaly">Koupit nástavbu</a>` : ''}${D.ucet.user ? KOD('Máš kód na nástavbu? Sem s ním.') : D.prodej ? '' : '<p>Zatím jen na kód. Platit se tu ještě nedá.</p><div class="dva"><a class="cta" href="#/registrace">Mám kód</a><a class="tich" href="#/prihlaseni">Přihlásit se</a></div>'}</div>`;
/* tři zkratky na úvodu: rutina na míru, plán, oblíbené */
function rychle() {
  const d = D.den(), O = D.oblibene().map(D.lekce), n = D.rutiny().length;
  return `<div class="rych"><a href="#/rutina"><h3>Namíchej si to</h3><p>Řekni kde a kolik máš minut. Zbytek poskládám.</p><span class="kup">${['k-celo', 'gcelist', 'k-vejirky'].map((i) => obrazek(D.lekce(i))).join('')}</span></a>
  <a href="#/plan"><h3>Programy</h3><p>${D.ucet.clen ? `${D.aktivni().nazev}. Dneska: ${d.nazev.toLowerCase()}.` : `${D.PROGRAMY.length} programů na dva až čtyři týdny, pár minut denně.`}</p><span class="tecky">${Array.from({ length: D.aktivni().dny.length }, (_, i) => `<i class="${D.ucet.clen && i < d.n ? 'y' : D.ucet.clen && i === d.n ? 't' : ''}"></i>`).join('')}</span></a>
  <a href="#/oblibene"><h3>Moje oblíbené</h3><p>${O.length || n ? [O.length && tvar(O.length, 'lekce', 'lekce', 'lekcí'), n && tvar(n, 'rutina', 'rutiny', 'rutin')].filter(Boolean).join(' a ') + '.' : 'Klepni u lekce na srdíčko a najdeš ji tady.'}</p>${O.length ? `<span class="kup">${O.slice(0, 3).map(obrazek).join('')}</span>` : ''}</a></div>`;
}
const blokNe = (m) => `<div class="fakt" style="grid-template-columns:1fr"><div><ul>${m.ne.map((x) => `<li>${x}</li>`).join('')}</ul></div></div>${zdroje(m.src)}`;
const fakta = (m) => `<div class="fakt"><div><h3>Co to umí</h3><p>${m.efekt}</p></div><div><h3>Za jak dlouho</h3><p>${m.kdy}</p></div><div><h3>Kdy to vynechat</h3><ul>${m.ne.map((x) => `<li>${x}</li>`).join('')}</ul></div></div>`;

function skupina(s, g) {
  const m = metoda(g, s), L = D.skupina(s, g), moje = L.filter((l) => D.maPristup(l.id));
  str.innerHTML = `<div class="hero uz"><div class="wrap"><div class="tx"><a class="zpet" href="#/${s}">‹ ${SEKCE[s].name}</a><h1>${m.name}</h1><p>${m.popis}</p>${moje.length > 1 && g !== 'oblicej' && g !== 'telo' ? `<button class="cta" data-akce="skupina" data-s="${s}" data-g="${g}">Přehrát ${moje.length === L.length ? 'všechno' : 'ukázku zdarma'}</button>` : ''}</div>${kartaObr(g)}</div></div>
  <div class="wrap"><section class="sek"><h2>Lekce</h2><ul>${L.map(radek).join('')}</ul></section>${fakta(m)}${m.jak ? `<section class="sek"><h2>Jak na to</h2><ol class="jak">${m.jak.map((x) => `<li>${x}</li>`).join('')}</ol></section>` : ''}<div style="padding:18px 0 32px">${zdroje(m.src)}</div></div>`;
}

/* ---- jeviště ---- */
const TLACITKA = ['zrcadlo', 'svaly', 'pohyb', 'znacky', 'zvuk', 'hlas', 'reset', 'srdce'];
function jeviste(rezim, nadpis, zpet, tl = rezim === 'sval' ? ['pohyb', 'znacky', 'reset', 'srdce'] : ['zrcadlo', 'svaly', 'zvuk', 'hlas', 'reset', 'srdce']) {
  str.hidden = true; $('cv').hidden = false; $('stage').className = rezim; $('nadpis').textContent = nadpis; $('zpet').href = zpet[0]; $('zpet').textContent = '‹ ' + zpet[1]; for (const k of TLACITKA) $('o-' + k).hidden = !tl.includes(k); $('warn').hidden = true; hlaska('');
  if (rezim === 'sval') { $('chips').textContent = ''; zrcadlo(false); } else P.ovladaniHlasu(); prepinace();
}
let cas = 0; const hlaska = (x) => { clearTimeout(cas); $('hlaska').textContent = x; $('hlaska').hidden = !x; if (x) cas = setTimeout(() => hlaska(''), 6000); };
async function zrcadlo(on) { if (!on && !Z.bezi()) return; if (on) { const x = await Z.zapni(); if (x) return hlaska(x); if ($('cv').hidden || $('stage').className) return Z.vypni(); } else Z.vypni(); $('view').classList.toggle('zrc', on); $('kamera').hidden = !on; $('o-zrcadlo').setAttribute('aria-pressed', on); P.zmena(); }
const srdce = (id) => { $('o-srdce').dataset.id = id; $('o-srdce').setAttribute('aria-pressed', D.oblibene().includes(id)); };
/* zamčená lekce: co by odemkla a komu by neměla ublížit, to vidí každý */
const zamceno = (l) => {
  const sv = l.sekce === 'svaly', m = metoda(l.skupina, l.sekce); str.hidden = false; $('cv').hidden = true;
  str.innerHTML = `<div class="wrap" style="padding-top:28px;padding-bottom:40px"><a class="zpet" href="#/${sv ? 'svaly' : `skupina/${l.sekce}/${l.skupina}`}">‹ Zpět</a><h1 style="margin:8px 0 18px">${l.nazev}</h1>${sv ? '<p style="margin-bottom:18px">Tuhle kartu odemkne nástavba Svaly pro masáže. V plánech není.</p>' + nastavba() : `<p style="margin-bottom:18px">Tahle lekce je v plánu ${PLANY[D.plan(l.id)].name}.</p>` + plany(D.plan(l.id))}<section class="sek"><h2>${m.nenadpis || 'Kdy to vynechat'}</h2></section>${blokNe(m)}</div>`;
};
async function lekce(id) {
  const l = D.lekce(id); if (!l) return jdi('#/oblicej'); barva(l.sekce); if (!D.maPristup(id)) return zamceno(l);
  if (!fronta || !fronta.ids.includes(id)) fronta = { ids: D.skupina(l.sekce, l.skupina).filter((x) => D.maPristup(x.id)).map((x) => x.id), hotovo: {}, zpet: [`#/skupina/${l.sekce}/${l.skupina}`, METODY[l.skupina].name] };
  jeviste('', l.nazev, fronta.zpet); srdce(id); $('bok').innerHTML = '';
  const [o] = await D.obsah([id]).catch(() => [null]); if (location.hash !== '#/lekce/' + id) return; if (!o) { $('say').textContent = 'Lekci se nepodařilo načíst. Zkontroluj připojení a zkus to znovu.'; return; }
  const hned = fronta.jede; fronta.jede = false; $('o-svaly').hidden = !o.zones?.length; P.spust(o, { hned, konec: () => konecLekce(id) }); bok(o);
}
function bok(o) {
  const m = metoda(o.skupina, o.sekce), F = fronta;
  $('bok').innerHTML = `<div><h2>${o.nazev}</h2><p style="margin-top:8px">${o.list ? o.side : o.tip}</p>${o.sval ? `<p style="margin-top:8px"><b>Pracuje:</b> ${o.sval}</p>` : ''}${o.efekt ? `<p style="margin-top:8px"><b>Účinek:</b> ${o.efekt}</p>` : ''}</div>
  ${o.series ? `<div class="dva"><button class="tich" id="serie" aria-pressed="false">Dát všechny ${o.series} série</button></div>` : ''}
  <div><h3 style="margin-bottom:8px">${F.nazev || 'Pokračování'}</h3><ol class="fronta">${F.ids.map((i) => { const l = D.lekce(i); return `<li class="${i === o.id ? 'on' : F.hotovo[i] ? 'ok' : ''}"><button data-jdi="#/lekce/${i}" ${i === o.id ? 'aria-current="step"' : ''}>${obrazek(l)}<span>${l.nazev}</span><time>${l.delka ? P.mmss(l.delka) : 'tempo'}</time></button></li>`; }).join('')}</ol></div>
  <details><summary>Kdy to vynechat</summary><ul class="jak" style="list-style:disc">${m.ne.map((x) => `<li>${x}</li>`).join('')}</ul></details>
  ${zdroje(o.src)}<p class="pozn">${o.kresba?.kde === 'telo' ? 'Tejp lep na kůži, figurína je oblečená jen kvůli slušnosti.' : 'Hlava je tvoje zrcadlo: tvoje pravá strana je na obrazovce vpravo.'} Techniku ti nekontroluju. Zrcadlo ukazuje jen tobě tebe, obraz nikam neposílá ani neukládá.</p>`;
  if ($('serie')) $('serie').onclick = (e) => { const on = !P.st.serie; P.serie(on); e.target.setAttribute('aria-pressed', on); e.target.textContent = on ? 'Stačí jedna série' : `Dát všechny ${o.series} série`; };
}
function konecLekce(id) {
  const F = fronta; F.hotovo[id] = 1; const n = F.ids[F.ids.indexOf(id) + 1]; if (n) { F.jede = true; return jdi('#/lekce/' + n); }
  P.cink(990, .12, 1.4); if (F.plan) D.zapis(0, 1); fronta = null; hotovo(F.zpet[0], F.vlastni ? F.ids : [], F.nazev);
}
function hotovo(zpet, ids = [], nazev = '') { P.zastav(); history.replaceState(null, '', '#/hotovo'); str.hidden = false; $('cv').hidden = true; const r = D.pokrok().dny[D.dnes()] || { s: 0 }; str.innerHTML = `<div class="hero"><div class="wrap" style="grid-template-columns:1fr"><div class="tx"><h1>Hotovo. Obličej má volno.</h1><p>Dneska máš za sebou ${tvar(Math.max(1, Math.round(r.s / 60)), 'minutu', 'minuty', 'minut')}.</p><div class="dva"><a class="cta" href="${zpet}">Zpátky</a><a class="tich" href="#/ja">Můj pokrok</a></div>${ids.length > 1 ? '<button class="odk" id="uloz">Uložit tuhle rutinu do oblíbených</button>' : ''}</div></div></div>`; if ($('uloz')) $('uloz').onclick = (e) => { D.ulozRutinu({ n: nazev, ids }); e.target.replaceWith('Uloženo mezi oblíbené.'); }; scrollTo(0, 0); }
async function pustFrontu(ids, zpet, nazev, plan, vlastni) { const L = ids.filter(D.maPristup); if (!L.length) return; fronta = { ids: L, hotovo: {}, zpet, nazev, plan, vlastni, jede: false }; jdi('#/lekce/' + L[0]); }

/* ---- karta svalu ---- */
async function sval(id) {
  const l = D.lekce(id); if (!l) return jdi('#/svaly'); barva('svaly'); if (!D.maPristup(id)) return zamceno(l); P.zastav(); jeviste('sval', l.nazev, ['#/svaly', 'Svaly']);
  const [o] = await D.obsah([id]).catch(() => [null]); if (location.hash !== '#/sval/' + id) return; if (!o) { $('bok').innerHTML = '<p>Kartu se nepodařilo načíst. Zkontroluj připojení.</p>'; return; }
  zn = true; poh = !matchMedia('(prefers-reduced-motion:reduce)').matches; srdce(id); prepinace(); P.sval(o.kresba, { id, jede: poh }); const L = D.KATALOG.filter((x) => x.sekce === 'svaly' && (D.ucet.svaly ? x.skupina === l.skupina : x.zdarma)), i = L.findIndex((x) => x.id === id), n = L[(i + 1) % L.length], k = D.pokrok().kviz[id];
  $('bok').innerHTML = `<div class="karta"><div><h2>${o.cz}</h2><p class="lat" lang="la">${o.lat}</p></div><dl><dt>Poloha</dt><dd>${o.kde}</dd><dt><span class="zn z">Z</span>Začátek</dt><dd>${o.z}</dd><dt><span class="zn u">Ú</span>Úpon</dt><dd>${o.u}</dd><dt>Funkce</dt><dd>${o.f} <span class="pozn">Model ti to předvádí.</span></dd></dl><div class="proc"><h3>Proč bývá přetížený</h3><p>${o.proc}</p>${o.praxe ? '<p class="pozn" style="margin-top:6px">Běžná zkušenost z praxe, přímou studii k tomu nemám.</p>' : ''}</div>${k ? `<p>V tréninku máš u tohohle svalu ${k[0]}× správně a ${k[1]}× vedle.</p>` : ''}<div class="dva"><a class="cta" href="#/sval/${n.id}">Další: ${n.nazev.toLowerCase()}</a><a class="tich" href="#/trenink">Trénovat</a></div>${o.kresba.l.some((x) => x.hl) ? '<p class="pozn">Pruhovaně jsou svaly, které leží v hloubce.</p>' : ''}<p class="pozn">Kresba ukazuje polohu a směr vláken zjednodušeně, není to anatomický atlas.</p>${zdroje(o.zdroje)}</div>`;
}
let zn = true, poh = true;

/* ---- rutina na míru ---- */
const vol = Object.assign({ mista: ['celo'], cas: 7, cim: 'ruce', tejp: false }, D.pamet('rutina-volba')); let kolikata = 0;
function rutina() {
  const cip = (o, kde, on) => Object.entries(o).map(([k, n]) => `<button data-${kde}="${k}" aria-pressed="${on(k)}">${n}</button>`).join('');
  str.innerHTML = `<div class="hero uz"><div class="wrap"><div class="tx"><a class="zpet" href="#/oblicej">‹ Obličej</a><h1>Namíchej si to</h1><p>Ty řekneš kde a na jak dlouho, já poskládám pořadí. Pak už jen klepneš na start.</p></div>${kartaObr('kurz')}</div></div><div class="wrap mich"><div>
  <section class="sek"><h2>Kde to dneska potřebuje?</h2><div class="filtr" role="group" aria-label="Místo">${cip(Object.fromEntries(Object.entries(R.MISTA).map(([k, v]) => [k, v[0]])), 'misto', (k) => vol.mista.includes(k))}</div></section>
  <section class="sek"><h2>Kolik máš času?</h2><div class="filtr" role="group" aria-label="Čas">${R.CASY.map((c) => `<button data-cas="${c}" aria-pressed="${vol.cas === c}">${c} min</button>`).join('')}</div></section>
  <section class="sek"><h2>Co máš po ruce?</h2><div class="filtr" role="group" aria-label="Pomůcka">${cip(R.CIM, 'cim', (k) => vol.cim === k)}<button data-tejp aria-pressed="${vol.tejp}">Na závěr tejp</button></div></section></div><section id="mix" aria-live="polite"></section></div>`;
  const mix = () => {
    const { ids, sek, okoli } = R.poskladej(vol, new Date().getDate() * 31 + kolikata, D), G = [...new Set(ids.map((i) => D.lekce(i)).map((l) => METODY[l.skupina].stejne || l.skupina))], ne = [...new Set(G.flatMap((g) => METODY[g].ne))], n = R.jmeno(vol.mista, sek);
    $('mix').innerHTML = ids.length ? `<h2>${n}</h2><ul>${ids.map((i) => radek(D.lekce(i))).join('')}</ul><div class="dva"><button class="cta" id="mix-go">Jdu na to</button><button class="tich" id="mix-jinak">Zamíchat jinak</button></div>${okoli ? '<p class="pozn">Jen na tohle místo tolik cviků nemám, zbytek času jsem doplnil okolím.</p>' : ''}${D.ucet.clen ? '' : '<p class="pozn">Míchám jen z lekcí zdarma, proto je toho málo. S plánem sahám do všech, co v něm jsou.</p>'}<details><summary>Kdy to vynechat</summary><ul class="jak" style="list-style:disc">${ne.map((x) => `<li>${x}</li>`).join('')}</ul></details><p class="pozn">Skládám to podle místa a času. Není to léčebný plán.</p>${D.maPlan('plus') || !(vol.cim === 'banky' || vol.tejp) ? '' : '<p class="pozn">Baňky a tejpy jsou v plánu Plus, tak je tu vynechávám. <a href="#/plany">Co je v kterém plánu</a></p>'}` : '<h2>Do tohohle se nevejdu</h2><p>Přidej minuty nebo další místo.</p>';
    if ($('mix-go')) { $('mix-go').onclick = () => pustFrontu(ids, ['#/rutina', 'Míchání'], n, false, true); $('mix-jinak').onclick = () => { kolikata++; mix(); }; }
  };
  str.querySelectorAll('.filtr button').forEach((b) => { b.onclick = () => { const x = b.dataset; if (x.misto) { vol.mista = vol.mista.includes(x.misto) ? vol.mista.filter((m) => m !== x.misto) : [...vol.mista, x.misto]; if (!vol.mista.length) vol.mista = [x.misto]; } else if (x.cas) vol.cas = +x.cas; else if (x.cim) vol.cim = x.cim; else vol.tejp = !vol.tejp; D.pamet('rutina-volba', vol); str.querySelectorAll('.filtr button').forEach((q) => { const y = q.dataset; q.setAttribute('aria-pressed', y.misto ? vol.mista.includes(y.misto) : y.cas ? vol.cas === +y.cas : y.cim ? vol.cim === y.cim : vol.tejp); }); mix(); }; });
  mix();
}

/* ---- programy ---- */
const tydnu = (p) => tvar(p.dny.length / 7, 'týden', 'týdny', 'týdnů');
function programy() {
  const A = D.aktivni(), d = D.den(), C = D.ucet.clen;
  const karta = (p) => { const h = D.hotovoDni(p.id), on = C && p === A; return `<a href="#/program/${p.id}">${kartaObr(p.obr)}<h3>${p.nazev}</h3><p>${p.popis}</p><small>${tydnu(p)}${!D.maPlan(p.uroven) ? `, plán ${PLANY[p.uroven].name}` : on ? `, jedeš, den ${h % p.dny.length + 1}` : h ? `, ${tvar(h, 'den', 'dny', 'dní')} za tebou` : ''}</small></a>`; };
  str.innerHTML = `<div class="hero uz"><div class="wrap"><div class="tx"><a class="zpet" href="#/oblicej">‹ Obličej</a><h1>Programy</h1><p>${C ? `Teď jedeš ${A.nazev}, den ${d.n + 1}: ${d.nazev.toLowerCase()}.` : 'Každý den je poskládaný za tebe. Ty jen otevřeš telefon a děláš ksichty.'}</p>${C ? '<button class="cta" data-akce="plan">Jdu na to</button>' : ''}</div>${kartaObr(A.obr)}</div></div>
  <div class="wrap"><section class="sek"><h2>Vyber si</h2><p>Přepínat můžeš, kdy chceš. Kde skončíš, tam zase začneš.</p><div class="met">${D.PROGRAMY.map(karta).join('')}</div></section><p class="pozn" style="padding:24px 0">Programy jsou můj návrh, odborník je zatím nekontroloval.</p></div>`;
}
function program(id, b) {
  const p = D.program(id); if (!p) return jdi('#/plan'); const N = p.dny.length, smiP = D.maPlan(p.uroven), jede = D.ucet.clen && p === D.aktivni(), T = smiP ? D.hotovoDni(id) % N : 0, k = b === undefined || !(b >= 0 && b < N) ? T : +b, v = p.dny[k], L = v.ids.map(D.lekce), smi = v.ids.every(D.maPristup), rozj = smiP && D.hotovoDni(id) > 0;
  str.innerHTML = `<div class="hero uz"><div class="wrap"><div class="tx"><a class="zpet" href="#/plan">‹ Programy</a><h1>${p.nazev}</h1><p>${jede && rozj ? `Jsi u dne ${T + 1}. Vynechat den se smí, program na tebe počká.` : p.uvod}</p>${smiP && !jede ? `<button class="cta" data-akce="program" data-p="${id}">${rozj ? 'Pokračovat v tomhle' : 'Začít tenhle'}</button>` : ''}</div>${kartaObr(p.obr)}</div></div>
  <div class="wrap mich"><section class="sek"><ol class="pln">${p.dny.map((x, i) => `${i % 7 ? '' : `<li class="tyd">${i / 7 + 1}. týden</li>`}<li><a href="#/program/${id}/${i}" class="${i < T ? 'ok' : i === T ? 'dnes' : ''}" ${i === k ? 'aria-current="true"' : ''}>${obrazek(D.lekce(x.ids[x.ids.length > 5 ? 5 : 0]))}<b>${i + 1}</b><small>${x.nazev}</small></a></li>`).join('')}</ol></section>
  <section id="mix" class="pred"><p class="zdr">${k < T ? 'Hotovo' : k === T ? 'Na řadě' : 'Přijde'}</p><h2>Den ${k + 1}: ${v.nazev.toLowerCase()}</h2><ul>${L.map(radek).join('')}</ul>${smi ? `<div class="dva"><button class="cta" data-akce="${jede && k === T ? 'plan' : 'den'}" data-p="${id}" data-n="${k}">${jede && k === T ? 'Jdu na to' : 'Zacvičit si ho i tak'}</button></div>` : `<p class="pozn">Celý program je v plánu ${PLANY[p.uroven].name}. <a href="#/plany">Co je v kterém plánu</a></p>`}<p class="pozn">Asi ${Math.max(1, Math.round(soucet(v.ids) / 60))} min. Program je můj návrh, odborník ho zatím nekontroloval.</p></section></div>`;
}

/* ---- plány: co je v kterém ---- */
const pocet = (p) => D.KATALOG.filter((l) => D.plan(l.id) === p).length, prog = (p) => D.PROGRAMY.filter((x) => x.uroven === p);
const VPLANU = {
  zaklad: () => [`<b>${pocet('zaklad')} lekcí</b> rukama a kamenem`, 'jóga obličeje, čelist a krk, lymfa, ráno, oči, gua sha', `program ${prog('zaklad')[0].nazev}`, 'rutina na míru a cvičení bez signálu'],
  plus: () => [`všechno ze Základu a k tomu <b>${pocet('plus')} lekcí</b>`, 'jóga s odporem, bukální masáž a baňky', `tejpy na obličej i tělo, ${D.KATALOG.filter((l) => l.sekce === 'tejpovani').length} míst`, `${tvar(prog('plus').length, 'program', 'programy', 'programů')} navíc: ${prog('plus').map((x) => x.nazev.toLowerCase()).join(', ')}`],
};
/* ceny pošle server, jen když se prodává */
let rocne = true; const kc = N.kc;
const cena = (p) => { if (!D.prodej) return ''; const [m, r] = D.prodej.ceny[p], u = m * 12 - r; return `<p class="cena"><b>${kc(rocne ? r : m)}</b> ${rocne ? 'za rok' : 'za měsíc'}</p><p class="pozn">${rocne ? `Vychází na ${kc(Math.round(r / 12))} měsíčně, proti placení po měsíci ušetříš ${kc(u)}.` : `Na rok by to bylo ${kc(r)}, o ${kc(u)} míň.`}</p>`; };
const prepinac = () => D.prodej ? `<div class="filtr" role="group" aria-label="Jak platit"><button data-akce="rocne" aria-pressed="${rocne}">Na rok, výhodněji</button><button data-akce="mesicne" aria-pressed="${!rocne}">Po měsíci</button></div>` : '';
const mamho = (p) => { const s = D.ucet.stripe; return s ? s.uroven === p && s.obdobi === (rocne ? 'rok' : 'mesic') : D.ucet.uroven === p; };
const planKarta = (p, vyz) => `<div class="plk ${p} ${vyz === p ? 'vyz' : ''}"><h3>${PLANY[p].name}</h3><p>${PLANY[p].popis}</p>${cena(p)}<ul>${VPLANU[p]().map((x) => `<li>${x}</li>`).join('')}</ul>${mamho(p) ? '<p class="mas">Tenhle máš</p>' : D.prodej ? `<a class="${p === 'plus' ? 'cta' : 'tich'}" href="#/koupit/${p}/${rocne ? 'rok' : 'mesic'}">Vybrat ${PLANY[p].name}</a>` : ''}</div>`;
const vstup = () => D.ucet.user ? KOD('Máš kód? Sem s ním.') : D.NAHLED ? '' : `${D.prodej ? '' : '<p>Zatím jen na pozvánku. Platit se tu ještě nedá.</p>'}<div class="dva"><a class="${D.prodej ? 'tich' : 'cta'}" href="#/registrace">Mám kód</a><a class="tich" href="#/prihlaseni">Přihlásit se</a></div>`;
const plany = (vyz) => `<div class="plany">${prepinac()}<div class="plg">${['zaklad', 'plus'].map((p) => planKarta(p, vyz)).join('')}</div>${D.prodej ? '<p class="pozn">Předplatné se samo obnovuje a zrušíš ho jedním klepnutím. Do 14 dnů od nákupu ti vrátím peníze bez vysvětlování.</p>' : ''}<div class="vstup">${vstup()}</div></div>`;
function planyStr() {
  const Z = D.KATALOG.filter((l) => l.zdarma && l.sekce !== 'svaly'), sv = D.KATALOG.filter((l) => l.sekce === 'svaly').length;
  str.innerHTML = `<div class="hero uz"><div class="wrap"><div class="tx"><a class="zpet" href="#/ja">‹ Já</a><h1>Plány</h1><p>Základ jsou ruce a kámen. Plus přidá odpor, pomůcky, tejpy a programy.</p></div>${kartaObr('guasha')}</div></div><div class="wrap" style="padding-bottom:40px"><section class="sek">${plany()}</section>
  <section class="sek"><h2>Zdarma pro všechny</h2><p>${tvar(Z.length, 'lekce', 'lekce', 'lekcí')}, ať víš, do čeho jdeš. U každé skupiny si vždycky přečteš, kdy ji vynechat, i když ji nemáš.</p><ul>${Z.map(radek).join('')}</ul></section>
  <section class="sek"><h2>Svaly pro masáže</h2><p>Nástavba pro maséry, ${sv} svalů na 3D těle a trénink. Není v Základu ani v Plusu.${D.prodej ? ` Stojí ${kc(D.prodej.ceny.svaly)} jednou.` : ''}</p><a class="tich" href="#/svaly">Co v ní je</a></section>${N.odkazOdstoupit()}</div>`;
}

/* ---- oblíbené ---- */
function oblibene() {
  const O = D.oblibene().map(D.lekce), U = D.rutiny(), C = O.filter((l) => l.sekce !== 'svaly' && l.delka && D.maPristup(l.id));
  str.innerHTML = `<div class="hero uz"><div class="wrap"><div class="tx"><a class="zpet" href="#/oblicej">‹ Obličej</a><h1>Moje oblíbené</h1><p>${O.length || U.length ? 'Tvoje výběrovka. Leží jen v tomhle prohlížeči.' : 'Zatím prázdno. U každé lekce je nahoře srdíčko.'}</p>${C.length > 1 ? '<button class="cta" data-akce="obl">Přehrát všechny lekce</button>' : O.length || U.length ? '' : '<a class="cta" href="#/rutina">Namíchat rutinu</a>'}</div>${kartaObr('bukalni')}</div></div><div class="wrap" style="padding-bottom:40px">
  ${U.length ? `<section class="sek"><h2>Rutiny</h2><ul>${U.map((r, i) => `<li class="rad rut"><button data-rut="${i}">${obrazek(D.lekce(r.ids[0]))}<b>${h(r.n)}</b><small>${tvar(r.ids.length, 'lekce', 'lekce', 'lekcí')}</small></button><button class="odk" data-smaz="${i}" aria-label="Smazat rutinu ${h(r.n)}">Smazat</button></li>`).join('')}</ul></section>` : ''}
  ${O.length ? `<section class="sek"><h2>${O.some((l) => l.sekce === 'svaly') ? 'Lekce a svaly' : 'Lekce'}</h2><ul>${O.map(radek).join('')}</ul></section>` : ''}</div>`;
  str.querySelectorAll('[data-rut]').forEach((b) => { b.onclick = () => { const r = U[+b.dataset.rut]; pustFrontu(r.ids, ['#/oblibene', 'Oblíbené'], r.n); }; }); str.querySelectorAll('[data-smaz]').forEach((b) => { b.onclick = () => { D.smazRutinu(+b.dataset.smaz); oblibene(); }; });
}

/* ---- připomínka do kalendáře ---- */
const kalendar = (hm) => { const [H, M] = hm.split(':'), x = new Date(), z = (n) => String(n).padStart(2, '0'), den = `${x.getFullYear()}${z(x.getMonth() + 1)}${z(x.getDate())}`, k = +H * 60 + +M + 10, a = `${den}T${H}${M}00`, b = `${den}T${z(Math.floor(k / 60) % 24)}${z(k % 60)}00`; return { a, b: b > a ? b : a }; };
function pripominka(hm) {
  const { a, b } = kalendar(hm), adr = location.origin + location.pathname;
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sklebarna//CS', 'BEGIN:VEVENT', `UID:${Date.now()}@sklebarna`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${a}`, `DTEND:${b}`, 'RRULE:FREQ=DAILY;COUNT=28', 'SUMMARY:Šklebárna, čas na ksichty', `DESCRIPTION:${adr}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Šklebárna', 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  return { ics, google: `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent('Šklebárna, čas na ksichty')}&dates=${a}/${b}&recur=${encodeURIComponent('RRULE:FREQ=DAILY;COUNT=28')}` };
}

/* ---- já: účet, členství, pokrok ---- */
const KOD = (t) => `<p>${t}</p><form class="f-kod"><label>Kód<input name="kod" required autocomplete="off" autocapitalize="characters"></label><p class="chyba" role="alert"></p><button class="cta">Odemknout</button></form>`;
function ja() {
  const s = D.pokrok(), U = D.ucet, R = Object.values(s.dny), m = Math.round(R.reduce((a, r) => a + r.s, 0) / 60); let rada = 0; { const x = new Date(); if (!s.dny[D.dnes(x)]) x.setDate(x.getDate() - 1); while (s.dny[D.dnes(x)]) { rada++; x.setDate(x.getDate() - 1); } }
  const kal = Array.from({ length: 28 }, (_, i) => { const x = new Date(); x.setDate(x.getDate() - 27 + i); return [x.getDate(), s.dny[D.dnes(x)], i === 27]; }), kv = Object.values(s.kviz).reduce((a, k) => [a[0] + k[0], a[1] + k[1]], [0, 0]), c = (n, a, b, d) => `<div><b>${n}</b>${tvar(n, a, b, d).replace(/^\d+ /, '')}</div>`;
  str.innerHTML = `<div class="wrap" style="padding-top:36px;padding-bottom:40px"><h1>${R.length ? 'Tvůj pokrok' : 'Zatím čistý list'}</h1><div class="cisla" style="margin:22px 0">${c(rada, 'den v řadě', 'dny v řadě', 'dní v řadě')}${c(m, 'minuta', 'minuty', 'minut')}${kv[0] + kv[1] ? `<div><b>${Math.round(100 * kv[0] / (kv[0] + kv[1]))} %</b>správně ve svalech</div>` : ''}</div>
  <h2 style="margin-bottom:10px">Posledních 28 dní</h2><div class="kal">${kal.map(([t, y, n]) => `<i class="${y ? 'y' : ''} ${n ? 't' : ''}">${t}</i>`).join('')}</div>
  <section class="sek"><h2>Fotky před a po</h2><div id="foto"></div></section>
  <section class="sek"><h2>Připomínka</h2><p>Denně, 28 dní v kuse. Zvonit bude tvůj kalendář, ne já.</p><div class="dva" style="align-items:end"><label>V kolik<input type="time" id="kdy" value="${h(D.pamet('pripominka') || '07:30')}"></label><a class="cta" id="kal-g" target="_blank" rel="noopener">Google kalendář</a><button class="tich" id="kal-i">Apple a ostatní</button></div></section>
  ${U.user ? `<section class="sek"><h2>Účet</h2><p>${h(U.user.email)}</p>${U.clen ? `<p><b>Máš plán ${PLANY[U.uroven].name}${U.stripe ? '' : U.do ? ' do ' + new Date(U.do).toLocaleDateString('cs-CZ') : ' bez omezení'}.</b></p>` : ''}${U.svaly ? `<p><b>Nástavbu Svaly máš${U.svalyDo ? ' do ' + new Date(U.svalyDo).toLocaleDateString('cs-CZ') : ' napořád'}.</b></p>` : ''}${N.predplatne()}<div class="dva" style="margin-top:18px"><button class="tich" data-akce="odhlasit">Odhlásit</button><button class="tich" data-akce="smazat">Smazat účet</button></div><p class="chyba" id="smaz-info" role="alert" style="margin-top:14px;max-width:460px"></p></section>` : ''}<section class="sek"><h2>Plány</h2>${plany()}${N.odkazOdstoupit()}</section><section class="sek"><h2>Co si o tobě ukládám</h2><p>${U.user ? 'E-mail, zašifrované heslo, co máš předplacené, dny a minuty cvičení a výsledky tréninku svalů. Leží to v databázi v EU. Smazáním účtu to zmizí a předplatné skončí. Platby vede Stripe, doklady o nich zůstat musí.' : 'Bez účtu nic. Pokrok zůstává jen v tomhle prohlížeči.'} Fotky, oblíbené a rutiny leží jen v tomhle telefonu nebo počítači a obraz ze zrcadla se neukládá vůbec. Když smažeš data prohlížeče, zmizí i ony.</p></section>
  <p class="pozn">Programy jsou můj návrh, odborník je zatím nekontroloval. Pleť, vlasy a oblečení postavy jsou z obrázků od umělé inteligence, skutečný člověk to není. Tvar hlavy: ICT-FaceKit (USC ICT, licence MIT). Tělo a ruce: MakeHuman / MPFB (CC0).</p>${N.kdoProdava()}</div>`;
  Z.galerie($('foto'), U.user?.id || 'host'); const kd = $('kdy'), f = () => { if (!kd.value) return; D.pamet('pripominka', kd.value); $('kal-g').href = pripominka(kd.value).google; }; kd.onchange = f; f();
  if ($('kal-i')) $('kal-i').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([pripominka(kd.value || '07:30').ics], { type: 'text/calendar' })); a.download = 'sklebarna.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); };
}
function formular(reg) {
  if (D.ucet.user) return jdi('#/ja'); const P = !!D.prodej;
  str.innerHTML = `<div class="wrap" style="padding-top:28px;padding-bottom:40px"><a class="zpet" href="#/ja">‹ Zpět</a><p class="znacka">Šklebárna</p><h1 style="margin:8px 0 20px">${reg ? 'Založit účet' : 'Přihlásit se'}</h1><form id="f-ucet"><label>E-mail<input name="email" type="email" required autocomplete="email"></label><label>Heslo<input name="heslo" type="password" required ${reg ? 'minlength="10"' : ''} autocomplete="${reg ? 'new-password' : 'current-password'}">${reg ? '<span class="pozn">Aspoň 10 znaků.</span>' : ''}</label>${reg ? `<label>${P ? 'Kód, jestli nějaký máš' : 'Pozvánkový kód'}<input name="kod" ${P ? '' : 'required'} autocomplete="off" autocapitalize="characters"></label>` : ''}<p class="chyba" role="alert"></p><button class="cta">${reg ? 'Založit účet' : 'Přihlásit se'}</button></form><p style="margin-top:22px">${reg ? 'Účet už máš? <a href="#/prihlaseni">Přihlas se</a>.' : `Účet nemáš? <a href="#/registrace">Založ si ho${P ? '' : ' s kódem'}</a>.`}</p>${reg ? '' : P ? '<p style="margin-top:10px"><a href="#/heslo">Zapomenuté heslo</a></p>' : '<p class="pozn" style="margin-top:10px">Heslo zapomenuté? Napiš tomu, od koho máš kód.</p>'}</div>`;
  $('f-ucet').onsubmit = (e) => odesli(e, (f) => !reg ? D.prihlas(f.email.trim(), f.heslo) : f.kod.trim() || !P ? D.registruj(f.email.trim(), f.heslo, f.kod) : D.zaloz(f.email.trim(), f.heslo));
}
async function odesli(e, fn) { e.preventDefault(); const f = e.target, b = f.querySelector('.cta'), c = f.querySelector('.chyba'); c.textContent = ''; b.disabled = true; let x; try { x = await fn(Object.fromEntries(new FormData(f))); } catch { x = 'Server neodpovídá. Zkus to za chvíli znovu.'; } b.disabled = false; if (x) { c.textContent = x; return; } const kam = D.pamet('koupit') || '#/ja'; D.pamet('koupit', 0); location.hash === kam ? ukaz() : jdi(kam); }

/* ---- cesty ---- */
export const jdi = (x) => { location.hash === x ? ukaz() : (location.hash = x); };
export function ukaz() {
  const [, a = 'oblicej', b, c] = location.hash.split('/'); P.klep.fn = null; konecMapy?.(); konecMapy = null; if (a !== 'lekce') { zrcadlo(false); P.zastav(); if (a !== 'skupina') fronta = a === 'hotovo' ? fronta : null; } if (kviz && a !== 'trenink') { kviz = null; }
  if (!['lekce', 'sval', 'trenink', 'mapa'].includes(a)) { str.hidden = false; $('cv').hidden = true; }
  if (a === 'lekce') lekce(b); else if (a === 'sval') sval(b); else if (a === 'skupina' && METODY[c] && SEKCE[b]) { barva(b); skupina(b, c); }
  else if (a === 'rutina') { barva('oblicej'); rutina(); } else if (a === 'plan') { barva('oblicej'); programy(); } else if (a === 'program') { barva('oblicej'); program(b, c); } else if (a === 'plany') { barva('oblicej'); planyStr(); } else if (a === 'oblibene') { barva('oblicej'); oblibene(); }
  else if (a === 'mapa') { barva('svaly'); konecMapy = mapa({ $, D, P, jeviste, SEKCE, jmenoSkupiny, tvar, obrazek }, b); }
  else if (a === 'trenink') { barva('svaly'); kviz = trenink({ $, D, P, h, tvar, jeviste, str, SEKCE, jmenoSkupiny, obrazek }); } else if (a === 'ja') { barva('oblicej'); ja(); } else if (a === 'prihlaseni' || a === 'registrace') { barva('oblicej'); formular(a === 'registrace'); }
  else if (a === 'koupit') { barva('oblicej'); N.koupit(str, jdi, b, c); } else if (a === 'zaplaceno') { barva('oblicej'); N.zaplaceno(str); } else if (a === 'odstoupeni') { barva('oblicej'); N.odstoupeni(str); } else if (a === 'heslo' || a === 'noveheslo') { barva('oblicej'); N.heslo(str, odesli, a === 'noveheslo'); }
  else { const s = SEKCE[a] ? a : 'oblicej'; barva(s); sekce(s); }
  $('n-svaly').hidden = !D.ucet.svaly; const kde = ['ja', 'plany', 'koupit', 'zaplaceno', 'odstoupeni', 'heslo', 'noveheslo', 'prihlaseni', 'registrace'].includes(a) || (document.body.dataset.sekce === 'svaly' && !D.ucet.svaly) ? 'ja' : document.body.dataset.sekce; document.querySelectorAll('nav a').forEach((x) => x.hash === '#/' + kde ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current')); if (!(a === 'program' && c !== undefined && !str.hidden)) scrollTo(0, 0);
}
addEventListener('hashchange', ukaz);
let smaz = 0;
document.addEventListener('submit', (e) => { if (e.target.className === 'f-kod') odesli(e, (f) => D.uplatni(f.kod)); });
document.addEventListener('click', async (e) => {
  const j = e.target.closest('[data-jdi]'); if (j) return jdi(j.dataset.jdi); const pl = e.target.closest('[data-platby]'); if (pl) return N.tlacitko(pl, ukaz); const b = e.target.closest('[data-akce]'); if (!b) return; const a = b.dataset.akce;
  if (a === 'plan') { const d = D.den(); pustFrontu(d.ids, ['#/oblicej', 'Obličej'], d.nazev, true); }
  if (a === 'den') { const d = D.program(b.dataset.p).dny[+b.dataset.n]; pustFrontu(d.ids, [`#/program/${b.dataset.p}/${d.n}`, 'Program'], d.nazev); }
  if (a === 'program') { D.vyberProgram(b.dataset.p); ukaz(); }
  if (a === 'rocne' || a === 'mesicne') { rocne = a === 'rocne'; const y = scrollY; ukaz(); scrollTo(0, y); }
  if (a === 'obl') pustFrontu(D.oblibene().filter((i) => D.lekce(i).sekce !== 'svaly' && D.lekce(i).delka), ['#/oblibene', 'Oblíbené'], 'Oblíbené');
  if (a === 'skupina') pustFrontu(D.skupina(b.dataset.s, b.dataset.g).map((l) => l.id), [`#/skupina/${b.dataset.s}/${b.dataset.g}`, METODY[b.dataset.g].name]);
  if (a === 'odhlasit') { await D.odhlas(); ukaz(); }
  if (a === 'smazat') { if (Date.now() - smaz > 8000) { smaz = Date.now(); b.textContent = 'Opravdu smazat navždy'; $('smaz-info').textContent = 'Zmizí účet, plán i celý pokrok a vrátit to nejde. Potvrď druhým klepnutím.'; } else { smaz = 0; b.disabled = true; if (await D.smazUcet()) ukaz(); else { b.disabled = false; $('smaz-info').textContent = 'Smazání se nepovedlo. Zkus to za chvíli znovu.'; } } }
});
function prepinace() { for (const k of ['svaly', 'zvuk', 'hlas']) $('o-' + k).setAttribute('aria-pressed', P.volby[k]); $('o-znacky').setAttribute('aria-pressed', zn); $('o-pohyb').setAttribute('aria-pressed', poh); }
for (const k of ['svaly', 'zvuk', 'hlas']) $('o-' + k).onclick = () => { P.volba(k); prepinace(); };
$('o-znacky').onclick = () => { zn = !zn; prepinace(); P.znacky(zn); }; $('o-pohyb').onclick = () => { poh = !poh; prepinace(); P.pohyb(poh); };
$('o-zrcadlo').onclick = () => zrcadlo(!Z.bezi()); $('o-srdce').onclick = () => { const b = $('o-srdce'), on = D.prepniOblibene(b.dataset.id); b.setAttribute('aria-pressed', on); hlaska(on ? 'Mám. Najdeš to v oblíbených.' : 'Vyhozeno z oblíbených.'); };
$('o-reset').onclick = () => { if (P.st.l) P.znovuPohled(); else P.pohledSval(); };
$('go').onclick = P.hlavni; $('prev').onclick = () => { if (!P.st.k && P.st.t <= 2 && fronta) { const i = fronta.ids.indexOf(P.st.l?.id); if (i > 0) return jdi('#/lekce/' + fronta.ids[i - 1]); } P.krok(-1); }; $('next').onclick = () => { if (P.st.k >= P.st.ph.length - 1 && fronta) { const n = fronta.ids[fronta.ids.indexOf(P.st.l?.id) + 1]; if (n) return jdi('#/lekce/' + n); } P.krok(1); };
addEventListener('keydown', (e) => { if ($('cv').hidden || $('stage').className || e.target.closest?.('input')) return; if (e.key === ' ') { if (e.target.closest?.('button,a,summary')) return; e.preventDefault(); P.hlavni(); } else if (e.key === 'ArrowRight') $('next').click(); else if (e.key === 'ArrowLeft') $('prev').click(); });
P.ovladani(); { let vcas = true; const s = D.start().then(() => { if (!vcas && !str.hidden) ukaz(); }); await Promise.race([s, new Promise((r) => setTimeout(r, 2500))]); vcas = false; } if (D.obnovaHesla) history.replaceState(null, '', '#/noveheslo'); else if (D.zpravaOdkazu) history.replaceState(null, '', D.ucet.user ? D.pamet('koupit') || '#/ja' : '#/prihlaseni'); ukaz(); if (D.zpravaOdkazu && !D.ucet.user) { const c = str.querySelector('.chyba'); if (c) c.textContent = D.zpravaOdkazu; }
let posl = 0, chyb = 0; function smycka(t) { if (chyb < 20) requestAnimationFrame(smycka); const dt = Math.min(.25, (t - posl) / 1000 || 0); posl = t; if (window.__stop || $('cv').hidden) return; try { P.tik(dt); } catch (e) { chyb++; console.error(e); } } requestAnimationFrame(smycka);
window.aplikace = { D, P };
/* po prvním otevření se aplikace uloží do telefonu a jede i bez signálu */
if ('serviceWorker' in navigator && window === top && !window.__stop) navigator.serviceWorker.register('sw.js').catch(() => {});
