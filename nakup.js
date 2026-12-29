/* Nákup, zrušení, odstoupení a heslo. Platí se na stránce Stripe, číslo karty aplikace nikdy neuvidí. Ceny zná jen server. */
import { PLANY } from './metody.js';
import * as D from './data.js';
export const kc = (n) => n.toLocaleString('cs-CZ') + ' Kč';
const $ = (i) => document.getElementById(i), datum = (d) => new Date(d).toLocaleDateString('cs-CZ'), h = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CHYBY = { uz_mas: 'Tohle už máš koupené.', neprodava_se: 'Teď se tu nedá nakupovat.', nic_nebezi: 'Žádné předplatné ti neběží.', moc_pokusu: 'Moc pokusů za sebou. Zkus to za hodinu.', prihlaseni: 'Přihlas se prosím znovu.', souhlas: 'Bez zaškrtnutí to nejde.', data: 'Něco ve formuláři chybí.', konci: 'Předplatné máš zrušené a dobíhá. Nejdřív ho na stránce Já nech pokračovat, pak půjde změnit.' };
const hlas = (x) => CHYBY[x.chyba] || 'Nepovedlo se to. Zkus to za chvíli znovu.';
export const kdoProdava = () => D.provozovatel ? `<p class="pozn">Provozovatel: ${h(D.provozovatel)}</p>` : '';
/* přesměrovat jen na Stripe, nikam jinam */
const naStripe = (u) => { try { const x = new URL(u); if (x.protocol === 'https:' && /^(checkout|billing)\.stripe\.com$/.test(x.hostname)) { location.assign(x.href); return true; } } catch { /* špatná adresa */ } return false; };

/* ---- objednávka ---- */
export function koupit(str, jdi, plan, obdobi) {
  const C = D.prodej?.ceny, sv = plan === 'svaly', r = obdobi === 'rok'; if (!C || !(sv || Object.hasOwn(PLANY, plan ?? ''))) return jdi('#/plany');
  const castka = sv ? C.svaly : C[plan][r ? 1 : 0], U = D.ucet, jmeno = sv ? 'Svaly pro masáže' : 'Plán ' + PLANY[plan].name, s = U.stripe, menim = !sv && s;
  const uz = sv ? U.svaly : s && s.uroven === plan && s.obdobi === (r ? 'rok' : 'mesic');
  const obnova = `Předplatné se samo obnoví každý ${r ? 'rok' : 'měsíc'} za ${kc(castka)}, dokud ho nezrušíš.`;
  const souhlas = `Chci ${sv ? 'nástavbu' : 'plán'} hned, ještě než uplyne 14 dnů na odstoupení od smlouvy.`, podm = D.prodej.podminky;
  str.innerHTML = `<div class="wrap" style="padding-top:28px;padding-bottom:40px"><a class="zpet" href="#/${sv ? 'svaly' : 'plany'}">‹ Zpět</a><h1 style="margin:8px 0 20px">Objednávka</h1><div class="obj"><div class="plk ${plan === 'plus' ? 'plus' : ''}"><h2>${jmeno}</h2><p class="cena"><b>${kc(castka)}</b> ${sv ? 'jednou' : r ? 'za rok' : 'za měsíc'}</p>
  <ul>${sv ? '<li>Platíš jednou, nic se neobnovuje.</li>' : `<li>${obnova}</li><li>Zrušíš ho jedním klepnutím na stránce Já. Zaplacený čas ti doběhne.</li>`}<li>Do 14 dnů můžeš od smlouvy odstoupit bez vysvětlování a peníze ti vrátím.</li>${menim ? '<li>Jedno předplatné už ti běží, takže zaplatíš jen rozdíl. Stripe ti ho ukáže, než to potvrdíš.</li>' : ''}</ul></div>
  ${uz ? '<p><b>Tohle už máš.</b></p><a class="cta" href="#/ja">Na stránku Já</a>' : !U.user ? '<p>Nejdřív potřebuješ účet, ať vím, komu to odemknout.</p><div class="dva"><a class="cta" href="#/registrace">Založit účet</a><a class="tich" href="#/prihlaseni">Přihlásit se</a></div>' : `<form id="f-koupit"><label class="zas"><input type="checkbox" name="souhlas" required><span>${souhlas}${podm ? ` Souhlasím s <a href="${h(podm)}" target="_blank" rel="noopener">obchodními podmínkami</a>.` : ''}</span></label><p class="chyba" role="alert"></p><button class="cta">Objednat a zaplatit ${kc(castka)}</button><p class="pozn">Kartu zadáš až na stránce Stripe. Číslo karty nevidím ani neukládám.${D.prodej.zkouska ? ' Platby teď běží jen na zkoušku, z karty se nic nestrhne.' : ''}</p></form>`}${kdoProdava()}</div></div>`;
  D.pamet('koupit', !U.user ? location.hash : 0);
  if ($('f-koupit')) $('f-koupit').onsubmit = async (e) => {
    e.preventDefault(); const b = e.target.querySelector('.cta'), c = e.target.querySelector('.chyba'); c.textContent = ''; b.disabled = true;
    const x = await D.platby('koupit', { plan, obdobi: sv ? null : r ? 'rok' : 'mesic', souhlas: true, zneni: `${jmeno}, ${kc(castka)}. ${sv ? '' : obnova + ' '}${souhlas}${podm ? ' Souhlasím s obchodními podmínkami: ' + podm : ''} Tlačítko: Objednat a zaplatit ${kc(castka)}` });
    if (x.url && naStripe(x.url)) return; b.disabled = false; c.textContent = x.url ? hlas({}) : hlas(x);
  };
}
/* návrat ze Stripe: počkat, až platba dorazí */
export async function zaplaceno(str) {
  const tady = () => location.hash === '#/zaplaceno', kresli = (a, b, c) => { str.innerHTML = `<div class="wrap" style="padding-top:36px;padding-bottom:40px"><h1>${a}</h1><p style="margin:14px 0 20px">${b}</p>${c}</div>`; };
  kresli('Moment', 'Ptám se, jestli platba dorazila.', ''); const zpet = '<div class="dva"><a class="cta" href="#/oblicej">Jdu cvičit</a><a class="tich" href="#/ja">Moje předplatné</a></div>';
  for (let i = 0; i < 5; i++) { if (i) await new Promise((r) => setTimeout(r, 1500 * i)); const x = await D.platby('stav'); if (!x.chyba) await D.obnov().catch(() => {}); if (!tady()) return; const U = D.ucet; if (U.stripe || U.svalyStripe) return kresli('Máš to', `${U.stripe ? `Plán ${PLANY[U.stripe.uroven].name} je odemčený.` : ''}${U.svalyStripe ? ' Svaly najdeš dole v liště.' : ''}`, zpet); }
  kresli('Platba ještě nedorazila', 'Někdy to chvilku trvá. Zkontroluj to za pár minut na stránce Já. Znovu zatím neplať.', '<a class="cta" href="#/ja">Na stránku Já</a>');
}
/* ---- běžící předplatné na stránce Já ---- */
export const predplatne = () => {
  const s = D.ucet.stripe; if (!s) return ''; const konec = datum(s.konci ? s.plati_do : new Date(s.plati_do) - 1728e5);
  return `<div class="clen" id="predpl" style="margin-top:18px"><h3>Předplatné ${PLANY[s.uroven].name}, ${s.obdobi === 'rok' ? 'na rok' : 'po měsíci'}</h3><p>${s.konci ? `Zrušené, doběhne ${konec}. Pak už se nic nestrhne.` : `Samo se obnoví ${konec}.`}</p><div class="dva">${s.konci ? '<button class="cta" data-platby="obnovit">Přece jen pokračovat</button>' : '<button class="tich" data-platby="zrusit">Zrušit předplatné</button>'}<button class="tich" data-platby="spravovat">Karta a faktury</button></div><p class="chyba" role="alert"></p></div>`;
};
export const odkazOdstoupit = () => D.prodej || D.ucet.stripe || D.ucet.svalyStripe ? '<p><a href="#/odstoupeni">Odstoupit od smlouvy</a></p>' : '';
export async function tlacitko(b, prekresli) {
  const c = b.closest('.clen').querySelector('.chyba'); c.textContent = ''; b.disabled = true; const x = await D.platby(b.dataset.platby);
  if (x.url && naStripe(x.url)) return; b.disabled = false; if (x.chyba) { c.textContent = hlas(x); return; } await D.obnov().catch(() => {}); prekresli();
}
/* ---- odstoupení od smlouvy: jde i bez přihlášení, nejdřív vyplnit, pak potvrdit ---- */
export function odstoupeni(str) {
  const U = D.ucet, vyb = U.svalyStripe && !U.stripe ? 'svaly' : 'predplatne', V = { predplatne: 'Předplatné aplikace', svaly: 'Nástavba Svaly pro masáže' }, o = (k) => `<option value="${k}" ${k === vyb ? 'selected' : ''}>${V[k]}</option>`;
  str.innerHTML = `<div class="wrap" style="padding-top:28px;padding-bottom:40px"><a class="zpet" href="#/ja">‹ Zpět</a><h1 style="margin:8px 0 12px">Odstoupit od smlouvy</h1><p style="margin-bottom:20px;max-width:560px">Do 14 dnů od nákupu bez vysvětlování. ${U.user ? 'Přístup skončí hned a peníze pošlu zpátky na kartu.' : 'Když se <a href="#/prihlaseni">přihlásíš</a>, vyřídí se to samo hned. Bez přihlášení to projdu ručně.'} Jestli chceš jen přestat platit dál, stačí předplatné zrušit na stránce Já.</p>
  <form id="f-ods"><label>Od čeho<select name="co">${o('predplatne')}${o('svaly')}</select></label><label>Jméno a příjmení<input name="jmeno" required maxlength="200" autocomplete="name"></label><label>E-mail, kam přijde potvrzení<input name="email" type="email" required maxlength="254" autocomplete="email" value="${h(U.user?.email)}"></label><label>Datum nebo číslo objednávky<input name="smlouva" required maxlength="300" value="${U.stripe ? 'objednávka z ' + datum(U.stripe.od) : ''}"></label><p class="chyba" role="alert"></p><button class="cta">Pokračovat</button></form><div style="margin-top:22px">${kdoProdava()}</div></div>`;
  $('f-ods').onsubmit = (e) => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)), F = e.target; F.hidden = true; const d = document.createElement('div'); d.className = 'clen';
    d.innerHTML = `<h2>Zkontroluj to</h2><p>${h(f.jmeno)}, ${h(f.email)}</p><p>Odstupuji od smlouvy: ${V[f.co].toLowerCase()}, ${h(f.smlouva)}.</p><div class="dva"><button class="cta">Potvrdit odstoupení od smlouvy</button><button class="tich">Upravit</button></div><p class="chyba" role="alert"></p>`; F.after(d); const [a, z] = d.querySelectorAll('button'); a.focus(); z.onclick = () => { d.remove(); F.hidden = false; };
    a.onclick = async () => { a.disabled = z.disabled = true; const x = await D.platby('odstoupit', { ...f, smlouva: `${V[f.co]}, ${f.smlouva}`, potvrzeno: true }); if (x.chyba) { a.disabled = z.disabled = false; d.querySelector('.chyba').textContent = hlas(x); return; }
      d.innerHTML = `<h2>Přijato</h2><p>${x.stav === 'vraceno' ? `Vracím ti ${kc(x.vraceno)}. Na kartě to bude podle banky za pár dní.` : 'Projdu to ručně a ozvu se na tvůj e-mail.'} ${x.mail ? 'Potvrzení máš v e-mailu.' : 'Potvrzení si hned ulož, e-mail se odeslat nepodařilo.'}</p><pre class="potvrz">${h(x.text)}</pre><a class="tich" download="odstoupeni.txt" id="ods-ul">Uložit potvrzení</a>`; $('ods-ul').href = URL.createObjectURL(new Blob([x.text], { type: 'text/plain;charset=utf-8' })); if (U.user) await D.obnov().catch(() => {}); };
  };
}
/* ---- zapomenuté heslo ---- */
export function heslo(str, odesli, nove) {
  str.innerHTML = `<div class="wrap" style="padding-top:28px;padding-bottom:40px"><a class="zpet" href="#/prihlaseni">‹ Zpět</a><h1 style="margin:8px 0 20px">${nove ? 'Nové heslo' : 'Zapomenuté heslo'}</h1><form id="f-heslo">${nove ? '<label>Nové heslo<input name="heslo" type="password" required minlength="10" autocomplete="new-password"><span class="pozn">Aspoň 10 znaků.</span></label>' : '<label>E-mail<input name="email" type="email" required autocomplete="email"></label>'}<p class="chyba" role="alert"></p><button class="cta">${nove ? 'Uložit heslo' : 'Poslat odkaz'}</button></form></div>`;
  $('f-heslo').onsubmit = (e) => odesli(e, async (f) => { if (nove) return D.noveHeslo(f.heslo); const x = await D.posliHeslo(f.email.trim()); return x || 'Jestli tenhle e-mail znám, za chvíli ti na něj přijde odkaz.'; });
}
