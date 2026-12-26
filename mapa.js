/* Mapa svalů: klepneš na tělo a aplikace řekne, co pod prstem leží. */
export const POHLED = { hlava: [.55, .02, 1.05, -1.4], krk: [Math.PI - .4, .06, 138, 62, 0], zada: [Math.PI, .04, 114, 98, 0], hrudnik: [.25, .04, 112, 84, 0], paze: [.7, .05, 112, 82, 12], panev: [Math.PI - .5, .04, 84, 80, 0], noha: [Math.PI - .45, .03, 44, 112, 0] };
const BARVY = ['#e58a92', '#8fb8e8', '#e9b65f', '#8ccfa4', '#b79be6', '#e79ac6', '#7fcdd0', '#c9b07a', '#a3a8e0', '#d98f6a', '#9fc46c', '#cf7fa0', '#6fa3c7'];
const ridsi = (s) => { const f = (_, i) => i % 2 === 0 || i === s.p.length - 1; return s.n ? { ...s, p: s.p.filter(f), n: s.n.filter(f) } : s; };
export function mapa({ $, D, P, jeviste, SEKCE, jmenoSkupiny, tvar, obrazek }, g0) {
  const B = $('bok'), moje = D.KATALOG.filter((l) => l.sekce === 'svaly' && D.maPristup(l.id)), G = SEKCE.svaly.skupiny.filter((g) => moje.some((l) => l.skupina === g)); let vse = [], g = G.includes(g0) ? g0 : G.includes('zada') ? 'zada' : G[0], nalez = null, zije = true;
  jeviste('sval', 'Klepni na sval', ['#/svaly', 'Svaly'], ['reset']); B.innerHTML = '<p>Kreslím svaly…</p>';
  D.obsah(moje.map((l) => l.id)).then((L) => { if (!zije) return; vse = L.filter(Boolean); ukaz(); }).catch(() => { B.innerHTML = '<p>Svaly se nepodařilo načíst. Zkontroluj připojení.</p>'; });
  const kde = () => (g === 'hlava' ? 'hlava' : 'telo'), sada = () => (g === 'hlava' ? vse.filter((l) => l.kresba.kde === 'hlava') : vse.filter((l) => l.skupina === g && l.kresba.kde === 'telo'));
  function kresli(vyber, pohled) { const S = sada(), l = S.flatMap((o, i) => o.kresba.l.map((s) => ({ ...ridsi(s), c: !vyber ? BARVY[i % BARVY.length] : o.id === vyber ? '#dd4f66' : '#efd3d8' }))); P.sval({ kde: kde(), l, hrube: 1, v: pohled || POHLED[g] }, { znacky: false, drz: !pohled }); }
  function ukaz() { nalez = null; if (!G.includes(g)) return; kresli(null, POHLED[g]); panel(); }
  function panel() {
    const S = sada(), N = nalez && nalez.map((r) => vse.find((l) => l.id === r.id));
    B.innerHTML = `<div class="filtr" role="group" aria-label="Část těla" style="margin:0">${G.map((x) => `<button data-g="${x}" aria-pressed="${x === g}">${jmenoSkupiny('svaly', x)}</button>`).join('')}</div>
    <div aria-live="polite">${!N ? '<h2>Klepni na model</h2><p style="margin-top:6px">Řeknu ti, co pod prstem leží a co je schované pod tím. Otáčej tažením, přibliž dvěma prsty.</p>' : N.length ? `<h2>${N[0].cz}</h2><p class="lat zdr" lang="la">${N[0].lat}</p><p style="margin-top:8px">${N[0].f}</p><a class="cta" style="margin-top:14px" href="#/sval/${N[0].id}">Otevřít kartu</a>${N.length > 1 ? `<h3 style="margin:20px 0 6px">A taky tu leží</h3><ul>${N.slice(1).map((l) => `<li class="rad"><a href="#/sval/${l.id}">${obrazek(l)}<b>${l.cz}</b><small lang="la">${l.lat}</small></a></li>`).join('')}</ul>` : ''}` : '<h2>Tady nic nemám</h2><p style="margin-top:6px">Kousek vedle to bude lepší. Nebo otoč model.</p>'}</div>
    <div class="dva"><button class="tich" id="otoc">Otočit dozadu a zpátky</button>${N ? '<button class="tich" id="vse">Ukázat všechny</button>' : ''}</div>
    ${N ? '' : `<ul class="leg">${S.map((o, i) => `<li><a href="#/sval/${o.id}"><i style="background:${BARVY[i % BARVY.length]}"></i>${o.cz}</a></li>`).join('')}</ul>`}${D.ucet.svaly ? '' : `<p class="pozn">V ukázce ${tvar(moje.length, 'sval', 'svaly', 'svalů')}, zbytek odemkne nástavba.</p>`}<p class="pozn">Kresba ukazuje polohu zjednodušeně, není to anatomický atlas.</p>`;
    B.querySelectorAll('[data-g]').forEach((b) => { b.onclick = () => { g = b.dataset.g; ukaz(); }; }); $('otoc').onclick = P.otocit; if ($('vse')) $('vse').onclick = () => { nalez = null; kresli(null); panel(); };
  }
  P.klep.fn = (x, y, a) => { const r = a.najdi(x, y, vse.filter((l) => l.kresba.kde === kde()).map((l) => ({ id: l.id, l: l.kresba.l }))); if (!r) return; nalez = r; if (r[0]) { const l = vse.find((o) => o.id === r[0].id); if (l.kresba.kde === 'telo' && l.skupina !== g) g = l.skupina; } kresli(r[0]?.id); panel(); P.cink(r.length ? 740 : 330, .06, .3); };
  return () => { zije = false; };
}
