/* Obrazovky a cesty: #/oblicej, #/tejpovani, #/svaly, #/skupina/…, #/lekce/…, #/sval/…, #/trenink, #/ja */
import { SEKCE, METODY, metoda, jmenoSkupiny } from './metody.js';
import * as D from './data.js';
import * as P from './prehravac.js';
import { trenink } from './trenink.js';
const $ = (i) => document.getElementById(i), str = $('str');
export const h = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const tvar = (n, a, b, c) => n + ' ' + (n === 1 ? a : n > 1 && n < 5 ? b : c);
const ZAMEK = '<svg viewBox="0 0 24 24" role="img" aria-label="pro členy"><rect x="5" y="10" width="14" height="10" rx="2.500"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';
const min = (s) => s ? (s < 90 ? '1 min' : Math.round(s / 60) + ' min') : '';
const zdroje = (src) => src?.length ? `<p class="zdr">Podle: ${src.map(([n, u]) => u ? `<a href="${u}" rel="noopener" target="_blank">${n}</a>` : n).join(', ')}</p>` : '';
const radek = (l) => `<li class="rad"><a href="#/${l.sekce === 'svaly' ? 'sval' : 'lekce'}/${l.id}"><b>${l.nazev}</b><small>${l.podtitul || ''}</small><span class="k">${l.delka ? min(l.delka) : l.sekce === 'svaly' ? '' : 'vlastním tempem'}${D.maPristup(l.id) ? '' : ZAMEK}</span></a></li>`;
const barva = (s) => { document.body.dataset.sekce = s; };
let fronta = null, kviz = null;

/* ---- úvodní obrazovky sekcí ---- */
function sekce(s) {
  const S = SEKCE[s]; let hero, telo;
  if (s === 'oblicej') {
    const d = D.den(), dnes = D.pokrok().dny[D.dnes()]?.p, sec = d.ids.reduce((a, i) => a + D.lekce(i).delka, 0);
    hero = `<p>${D.ucet.clen ? `Den ${d.n + 1} z ${D.DELKA}` : 'Dneska'}</p><h1>${dnes ? 'Hotovo, dneska máš volno' : d.nazev}</h1><p>${dnes ? `Další v plánu: ${d.nazev.toLowerCase()}. Obličej ti neuteče.` : `${tvar(d.ids.length, 'krok', 'kroky', 'kroků')}, asi ${Math.max(1, Math.round(sec / 60))} min. Hlava ti každý pohyb předvede, ty jen děláš divný ksichty.`}</p><button class="cta" data-akce="plan">${dnes ? 'Cvičit dál' : 'Jdu na to'}</button>`;
  } else if (s === 'tejpovani') hero = '<h1>Tejpy od čela až po patu</h1><p>Model ti nalepí tejp před očima, kousek po kousku. Ty ho pak jen zopakuješ na sobě.</p><a class="cta" href="#/lekce/t-mracitka">Ukázat první tejp</a>';
  else hero = '<h1>Který sval to je?</h1><p>Poloha, úpony, funkce a proč zrovna tenhle bývá v háji. Latinsky i lidsky.</p><a class="cta" href="#/trenink">Trénovat</a>';
  if (s === 'svaly') telo = `<section class="sek"><h2>Všechny svaly</h2><p>${tvar(D.KATALOG.filter((l) => l.sekce === s).length, 'karta', 'karty', 'karet')}. Hledej česky, latinsky nebo podle místa.</p><input class="hled" id="hled" type="search" placeholder="Třeba trapéz" aria-label="Hledat sval"></section><div id="seznam"></div><section class="sek"><h2>${METODY.svaly.nenadpis}</h2></section>${blokNe(METODY.svaly)}`;
  else telo = `<section class="sek"><h2>${s === 'oblicej' ? 'Vyber si, na co máš náladu' : 'Kam to bude?'}</h2><p>U každé skupiny je napsáno, co to umí, za jak dlouho a kdy to vynechat.</p><div class="met">${S.skupiny.map((g) => { const m = METODY[g], L = D.skupina(s, g); return `<a href="#/skupina/${s}/${g}"><h3>${m.name}</h3><p>${m.popis}</p><small>${tvar(L.length, 'lekce', 'lekce', 'lekcí')}${D.ucet.clen ? '' : L.every((l) => l.zdarma) ? ', zdarma' : L.some((l) => l.zdarma) ? ', první zdarma' : ', pro členy'}</small></a>`; }).join('')}</div></section>`;
  str.innerHTML = `<div class="hero"><div class="wrap"><div class="tx">${hero}</div><img src="obr/${s}.webp" alt="" width="860" height="860"></div></div><div class="wrap">${telo}<p class="pozn" style="padding:28px 0">Aplikace nenahrazuje lékaře ani fyzioterapeuta. Když něco bolí, přestaň.</p></div>`;
  if (s === 'svaly') { const f = () => { const q = ($('hled').value || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, ''); const n = (x) => x.toLowerCase().normalize('NFD').replace(/\p{M}/gu, ''); const H = S.skupiny.map((g) => { const L = D.skupina(s, g).filter((l) => !q || n(l.nazev + ' ' + l.podtitul + ' ' + jmenoSkupiny(s, g)).includes(q)); return L.length ? `<section class="sek"><h2>${jmenoSkupiny(s, g)}</h2><ul>${L.map(radek).join('')}</ul></section>` : ''; }).join(''); $('seznam').innerHTML = H || '<p class="sek">Takový sval tu nemám. Zkus jiné slovo.</p>'; }; $('hled').oninput = f; f(); }
}
const blokNe = (m) => `<div class="fakt" style="grid-template-columns:1fr"><div><ul>${m.ne.map((x) => `<li>${x}</li>`).join('')}</ul></div></div>${zdroje(m.src)}`;
const fakta = (m) => `<div class="fakt"><div><h3>Co to umí</h3><p>${m.efekt}</p></div><div><h3>Za jak dlouho</h3><p>${m.kdy}</p></div><div><h3>Kdy to vynechat</h3><ul>${m.ne.map((x) => `<li>${x}</li>`).join('')}</ul></div></div>`;

function skupina(s, g) {
  const m = metoda(g, s), L = D.skupina(s, g), moje = L.filter((l) => D.maPristup(l.id));
  str.innerHTML = `<div class="hero"><div class="wrap" style="grid-template-columns:1fr;min-height:0"><div class="tx" style="padding:16px 0 36px"><a class="zpet" href="#/${s}">‹ ${SEKCE[s].name}</a><h1>${m.name}</h1><p>${m.popis}</p>${moje.length > 1 && g !== 'oblicej' && g !== 'telo' ? `<button class="cta" data-akce="skupina" data-s="${s}" data-g="${g}">Přehrát ${moje.length === L.length ? 'všechno' : 'ukázku zdarma'}</button>` : ''}</div></div></div>
  <div class="wrap">${fakta(m)}${m.jak ? `<section class="sek"><h2>Jak na to</h2><ol class="jak">${m.jak.map((x) => `<li>${x}</li>`).join('')}</ol></section>` : ''}<section class="sek"><h2>Lekce</h2><ul>${L.map(radek).join('')}</ul></section><div style="padding:18px 0 32px">${zdroje(m.src)}</div></div>`;
}

/* ---- jeviště ---- */
function jeviste(rezim, nadpis, zpet) { str.hidden = true; $('cv').hidden = false; $('stage').className = rezim; $('nadpis').textContent = nadpis; $('zpet').href = zpet[0]; $('zpet').textContent = '‹ ' + zpet[1]; $('o-znacky').hidden = rezim !== 'sval'; $('o-svaly').hidden = rezim === 'sval'; $('o-zvuk').hidden = rezim === 'sval'; $('warn').hidden = true; if (rezim === 'sval') { $('chips').textContent = ''; $('o-hlas').hidden = true; } else P.ovladaniHlasu(); prepinace(); }
const zamceno = (l) => { str.hidden = false; $('cv').hidden = true; str.innerHTML = `<div class="wrap" style="padding-top:28px;padding-bottom:40px"><a class="zpet" href="#/${l.sekce === 'svaly' ? 'svaly' : `skupina/${l.sekce}/${l.skupina}`}">‹ Zpět</a><h1 style="margin:8px 0 18px">${l.nazev}</h1>${clenstvi('Tahle lekce je pro členy')}</div>`; };
async function lekce(id) {
  const l = D.lekce(id); if (!l) return jdi('#/oblicej'); barva(l.sekce); if (!D.maPristup(id)) return zamceno(l);
  if (!fronta || !fronta.ids.includes(id)) fronta = { ids: D.skupina(l.sekce, l.skupina).filter((x) => D.maPristup(x.id)).map((x) => x.id), hotovo: {}, zpet: [`#/skupina/${l.sekce}/${l.skupina}`, METODY[l.skupina].name] };
  jeviste('', l.nazev, fronta.zpet); $('bok').innerHTML = '';
  const [o] = await D.obsah([id]).catch(() => [null]); if (location.hash !== '#/lekce/' + id) return; if (!o) { $('say').textContent = 'Lekci se nepodařilo načíst. Zkontroluj připojení a zkus to znovu.'; return; }
  const hned = fronta.jede; fronta.jede = false; $('o-svaly').hidden = !o.zones?.length; P.spust(o, { hned, konec: () => konecLekce(id) }); bok(o);
}
function bok(o) {
  const m = metoda(o.skupina, o.sekce), F = fronta;
  $('bok').innerHTML = `<div><h2>${o.nazev}</h2><p style="margin-top:8px">${o.list ? o.side : o.tip}</p>${o.sval ? `<p style="margin-top:8px"><b>Pracuje:</b> ${o.sval}</p>` : ''}${o.efekt ? `<p style="margin-top:8px"><b>Účinek:</b> ${o.efekt}</p>` : ''}</div>
  ${o.series ? `<div class="dva"><button class="tich" id="serie" aria-pressed="false">Dát všechny ${o.series} série</button></div>` : ''}
  <div><h3 style="margin-bottom:8px">${F.nazev || 'Pokračování'}</h3><ol class="fronta">${F.ids.map((i) => { const l = D.lekce(i); return `<li class="${i === o.id ? 'on' : F.hotovo[i] ? 'ok' : ''}"><button data-jdi="#/lekce/${i}" ${i === o.id ? 'aria-current="step"' : ''}><i></i><span>${l.nazev}</span><time>${l.delka ? P.mmss(l.delka) : 'tempo'}</time></button></li>`; }).join('')}</ol></div>
  <details><summary style="min-height:44px;font-weight:600;cursor:pointer">Kdy to vynechat</summary><ul class="jak" style="list-style:disc">${m.ne.map((x) => `<li>${x}</li>`).join('')}</ul></details>
  ${zdroje(o.src)}<p class="pozn">${o.kresba?.kde === 'telo' ? 'Tejp lep na kůži, figurína je oblečená jen kvůli slušnosti.' : 'Hlava je tvoje zrcadlo: tvoje pravá strana je na obrazovce vpravo.'} Aplikace tě nesnímá a techniku nekontroluje.</p>`;
  if ($('serie')) $('serie').onclick = (e) => { const on = !P.st.serie; P.serie(on); e.target.setAttribute('aria-pressed', on); e.target.textContent = on ? 'Stačí jedna série' : `Dát všechny ${o.series} série`; };
}
function konecLekce(id) {
  const F = fronta; F.hotovo[id] = 1; const n = F.ids[F.ids.indexOf(id) + 1]; if (n) { F.jede = true; return jdi('#/lekce/' + n); }
  P.cink(990, .12, 1.4); if (F.plan) D.zapis(0, 1); const zpet = F.zpet[0], s = document.body.dataset.sekce; fronta = null; hotovo(zpet, s);
}
function hotovo(zpet) { P.zastav(); history.replaceState(null, '', '#/hotovo'); str.hidden = false; $('cv').hidden = true; const r = D.pokrok().dny[D.dnes()] || { s: 0 }; str.innerHTML = `<div class="hero"><div class="wrap" style="grid-template-columns:1fr"><div class="tx"><h1>Hotovo. Obličej má volno.</h1><p>Dneska máš za sebou ${tvar(Math.max(1, Math.round(r.s / 60)), 'minutu', 'minuty', 'minut')}.</p><div class="dva"><a class="cta" href="${zpet}">Zpátky</a><a class="tich" href="#/ja">Můj pokrok</a></div></div></div></div>`; scrollTo(0, 0); }
async function pustFrontu(ids, zpet, nazev, plan) { const L = ids.filter(D.maPristup); if (!L.length) return; fronta = { ids: L, hotovo: {}, zpet, nazev, plan, jede: false }; jdi('#/lekce/' + L[0]); }

/* ---- karta svalu ---- */
async function sval(id) {
  const l = D.lekce(id); if (!l) return jdi('#/svaly'); barva('svaly'); if (!D.maPristup(id)) return zamceno(l); P.zastav(); jeviste('sval', l.nazev, ['#/svaly', 'Svaly']);
  const [o] = await D.obsah([id]).catch(() => [null]); if (location.hash !== '#/sval/' + id) return; if (!o) { $('bok').innerHTML = '<p>Kartu se nepodařilo načíst. Zkontroluj připojení.</p>'; return; }
  zn = true; prepinace(); P.sval(o.kresba, { znacky: true }); const L = D.skupina('svaly', o.skupina).filter((x) => D.maPristup(x.id)), i = L.findIndex((x) => x.id === id), n = L[(i + 1) % L.length], k = D.pokrok().kviz[id];
  $('bok').innerHTML = `<div class="karta"><div><h2>${o.cz}</h2><p class="lat" lang="la">${o.lat}</p></div><dl><dt>Poloha</dt><dd>${o.kde}</dd><dt><span class="zn z">Z</span>Začátek</dt><dd>${o.z}</dd><dt><span class="zn u">Ú</span>Úpon</dt><dd>${o.u}</dd><dt>Funkce</dt><dd>${o.f}</dd></dl><div class="proc"><h3>Proč bývá přetížený</h3><p>${o.proc}</p>${o.praxe ? '<p class="pozn" style="margin-top:6px">Běžná zkušenost z praxe, přímou studii k tomu nemám.</p>' : ''}</div>${k ? `<p>V tréninku máš u tohohle svalu ${k[0]}× správně a ${k[1]}× vedle.</p>` : ''}<div class="dva"><a class="cta" href="#/sval/${n.id}">Další: ${n.nazev.toLowerCase()}</a><a class="tich" href="#/trenink">Trénovat</a></div>${o.kresba.l.some((x) => x.hl) ? '<p class="pozn">Pruhovaně jsou svaly, které leží v hloubce.</p>' : ''}<p class="pozn">Kresba ukazuje polohu a směr vláken zjednodušeně, není to anatomický atlas.</p>${zdroje(o.zdroje)}</div>`;
}
let zn = true;

/* ---- já: účet, členství, pokrok ---- */
const clenstvi = (n) => `<section class="clen"><h2>${n}</h2><ul><li>všech ${D.KATALOG.filter((l) => l.sekce === 'oblicej').length} lekcí na obličej a plán na 28 dní</li><li>tejpování obličeje i těla, ${D.KATALOG.filter((l) => l.sekce === 'tejpovani').length} míst</li><li>${D.KATALOG.filter((l) => l.sekce === 'svaly').length} svalů a trénink ze všech</li></ul>${D.ucet.user ? `<p>Máš pozvánkový kód? Sem s ním.</p><form id="f-kod"><label>Kód<input name="kod" required autocomplete="off" autocapitalize="characters"></label><p class="chyba" role="alert"></p><button class="cta">Odemknout</button></form>` : '<p>Zatím jen na pozvánku. Platit se tu ještě nedá.</p><div class="dva"><a class="cta" href="#/registrace">Mám kód</a><a class="tich" href="#/prihlaseni">Přihlásit se</a></div>'}</section>`;
function ja() {
  const s = D.pokrok(), U = D.ucet, R = Object.values(s.dny), m = Math.round(R.reduce((a, r) => a + r.s, 0) / 60); let rada = 0; { const x = new Date(); if (!s.dny[D.dnes(x)]) x.setDate(x.getDate() - 1); while (s.dny[D.dnes(x)]) { rada++; x.setDate(x.getDate() - 1); } }
  const kal = Array.from({ length: 28 }, (_, i) => { const x = new Date(); x.setDate(x.getDate() - 27 + i); return [x.getDate(), s.dny[D.dnes(x)], i === 27]; }), kv = Object.values(s.kviz).reduce((a, k) => [a[0] + k[0], a[1] + k[1]], [0, 0]), c = (n, a, b, d) => `<div><b>${n}</b>${tvar(n, a, b, d).replace(/^\d+ /, '')}</div>`;
  str.innerHTML = `<div class="wrap" style="padding-top:36px;padding-bottom:40px"><h1>${R.length ? 'Tvůj pokrok' : 'Zatím čistý list'}</h1><div class="cisla" style="margin:22px 0">${c(rada, 'den v řadě', 'dny v řadě', 'dní v řadě')}${c(m, 'minuta', 'minuty', 'minut')}${kv[0] + kv[1] ? `<div><b>${Math.round(100 * kv[0] / (kv[0] + kv[1]))} %</b>správně ve svalech</div>` : ''}</div>
  <h2 style="margin-bottom:10px">Posledních 28 dní</h2><div class="kal">${kal.map(([t, y, n]) => `<i class="${y ? 'y' : ''} ${n ? 't' : ''}">${t}</i>`).join('')}</div>
  <section class="sek">${U.user ? `<h2>Účet</h2><p>${h(U.user.email)}</p>${U.clen ? `<p style="color:inherit"><b>Členství máš${U.do ? ' do ' + new Date(U.do).toLocaleDateString('cs-CZ') : ' bez omezení'}.</b></p>` : clenstvi('Co odemkne členství')}<div class="dva" style="margin-top:18px"><button class="tich" data-akce="odhlasit">Odhlásit</button><button class="tich" data-akce="smazat">Smazat účet</button></div><p class="chyba" id="smaz-info" role="alert" style="margin-top:14px;max-width:460px"></p>` : clenstvi('Co odemkne členství')}</section>
  <section class="sek"><h2>Co si o tobě ukládám</h2><p>${U.user ? 'E-mail, zašifrované heslo, dny a minuty cvičení a výsledky tréninku svalů. Leží to v databázi v EU. Smazáním účtu to zmizí všechno.' : 'Bez účtu nic. Pokrok zůstává jen v tomhle prohlížeči.'}</p></section>
  <p class="pozn">Plán na 28 dní je můj návrh, odborník ho zatím nekontroloval. 3D hlava: ICT-FaceKit (USC ICT, licence MIT). Tělo a ruce: MakeHuman / MPFB (CC0).</p></div>`;
}
function formular(reg) {
  if (D.ucet.user) return jdi('#/ja');
  str.innerHTML = `<div class="wrap" style="padding-top:28px;padding-bottom:40px"><a class="zpet" href="#/ja">‹ Zpět</a><h1 style="margin:8px 0 20px">${reg ? 'Založit účet' : 'Přihlásit se'}</h1><form id="f-ucet"><label>E-mail<input name="email" type="email" required autocomplete="email"></label><label>Heslo<input name="heslo" type="password" required minlength="8" autocomplete="${reg ? 'new-password' : 'current-password'}">${reg ? '<span class="pozn">Aspoň 8 znaků.</span>' : ''}</label>${reg ? '<label>Pozvánkový kód<input name="kod" required autocomplete="off" autocapitalize="characters"></label>' : ''}<p class="chyba" role="alert"></p><button class="cta">${reg ? 'Založit účet' : 'Přihlásit se'}</button></form><p style="margin-top:22px">${reg ? 'Účet už máš? <a href="#/prihlaseni">Přihlas se</a>.' : 'Účet nemáš? <a href="#/registrace">Založ si ho s kódem</a>.'}</p>${reg ? '' : '<p class="pozn" style="margin-top:10px">Heslo zapomenuté? Napiš tomu, od koho máš kód.</p>'}</div>`;
  $('f-ucet').onsubmit = (e) => odesli(e, (f) => reg ? D.registruj(f.email.trim(), f.heslo, f.kod) : D.prihlas(f.email.trim(), f.heslo));
}
async function odesli(e, fn) { e.preventDefault(); const f = e.target, b = f.querySelector('.cta'), c = f.querySelector('.chyba'); c.textContent = ''; b.disabled = true; let x; try { x = await fn(Object.fromEntries(new FormData(f))); } catch { x = 'Server neodpovídá. Zkus to za chvíli znovu.'; } b.disabled = false; if (x) { c.textContent = x; return; } location.hash === '#/ja' ? ukaz() : jdi('#/ja'); }

/* ---- cesty ---- */
export const jdi = (x) => { location.hash === x ? ukaz() : (location.hash = x); };
export function ukaz() {
  const [, a = 'oblicej', b, c] = location.hash.split('/'); if (a !== 'lekce') { P.zastav(); if (a !== 'skupina') fronta = a === 'hotovo' ? fronta : null; } if (kviz && a !== 'trenink') { kviz = null; }
  if (!['lekce', 'sval', 'trenink'].includes(a)) { str.hidden = false; $('cv').hidden = true; }
  if (a === 'lekce') lekce(b); else if (a === 'sval') sval(b); else if (a === 'skupina' && METODY[c] && SEKCE[b]) { barva(b); skupina(b, c); }
  else if (a === 'trenink') { barva('svaly'); kviz = trenink({ $, D, P, h, tvar, jeviste, str, SEKCE, jmenoSkupiny }); } else if (a === 'ja') { barva('oblicej'); ja(); } else if (a === 'prihlaseni' || a === 'registrace') { barva('oblicej'); formular(a === 'registrace'); }
  else { const s = SEKCE[a] ? a : 'oblicej'; barva(s); sekce(s); }
  const kde = ['ja', 'prihlaseni', 'registrace'].includes(a) ? 'ja' : document.body.dataset.sekce; document.querySelectorAll('nav a').forEach((x) => x.hash === '#/' + kde ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current')); scrollTo(0, 0);
}
addEventListener('hashchange', ukaz);
let smaz = 0;
document.addEventListener('submit', (e) => { if (e.target.id === 'f-kod') odesli(e, (f) => D.uplatni(f.kod)); });
document.addEventListener('click', async (e) => {
  const j = e.target.closest('[data-jdi]'); if (j) return jdi(j.dataset.jdi); const b = e.target.closest('[data-akce]'); if (!b) return; const a = b.dataset.akce;
  if (a === 'plan') { const d = D.den(); pustFrontu(d.ids, ['#/oblicej', 'Obličej'], d.nazev, true); }
  if (a === 'skupina') pustFrontu(D.skupina(b.dataset.s, b.dataset.g).map((l) => l.id), [`#/skupina/${b.dataset.s}/${b.dataset.g}`, METODY[b.dataset.g].name]);
  if (a === 'odhlasit') { await D.odhlas(); ukaz(); }
  if (a === 'smazat') { if (Date.now() - smaz > 8000) { smaz = Date.now(); b.textContent = 'Opravdu smazat navždy'; $('smaz-info').textContent = 'Zmizí účet, členství i celý pokrok a vrátit to nejde. Potvrď druhým klepnutím.'; } else { smaz = 0; b.disabled = true; if (await D.smazUcet()) ukaz(); else { b.disabled = false; $('smaz-info').textContent = 'Smazání se nepovedlo. Zkus to za chvíli znovu.'; } } }
});
function prepinace() { for (const k of ['svaly', 'zvuk', 'hlas']) $('o-' + k).setAttribute('aria-pressed', P.volby[k]); $('o-znacky').setAttribute('aria-pressed', zn); }
for (const k of ['svaly', 'zvuk', 'hlas']) $('o-' + k).onclick = () => { P.volba(k); prepinace(); };
$('o-znacky').onclick = () => { zn = !zn; prepinace(); if (P.st.sv) P.znacky(P.st.sv, zn); };
$('o-reset').onclick = () => { if (P.st.l) P.znovuPohled(); else P.pohledSval(); };
$('go').onclick = P.hlavni; $('prev').onclick = () => { if (!P.st.k && P.st.t <= 2 && fronta) { const i = fronta.ids.indexOf(P.st.l?.id); if (i > 0) return jdi('#/lekce/' + fronta.ids[i - 1]); } P.krok(-1); }; $('next').onclick = () => { if (P.st.k >= P.st.ph.length - 1 && fronta) { const n = fronta.ids[fronta.ids.indexOf(P.st.l?.id) + 1]; if (n) return jdi('#/lekce/' + n); } P.krok(1); };
addEventListener('keydown', (e) => { if ($('cv').hidden || $('stage').className || e.target.closest?.('input')) return; if (e.key === ' ') { if (e.target.closest?.('button,a,summary')) return; e.preventDefault(); P.hlavni(); } else if (e.key === 'ArrowRight') $('next').click(); else if (e.key === 'ArrowLeft') $('prev').click(); });
P.ovladani(); await Promise.race([D.start(), new Promise((r) => setTimeout(r, 2500))]).then(() => {}); ukaz();
let posl = 0, chyb = 0; function smycka(t) { if (chyb < 20) requestAnimationFrame(smycka); const dt = Math.min(.25, (t - posl) / 1000 || 0); posl = t; if (window.__stop || $('cv').hidden) return; try { P.tik(dt); } catch (e) { chyb++; console.error(e); } } requestAnimationFrame(smycka);
window.aplikace = { D, P };
