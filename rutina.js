/* Rutina na míru: podle místa, času a pomůcky poskládá lekce do jedné fronty. */
export const MISTA = {
  celo: ['Čelo, hodně se mračím', ['čelo']], oci: ['Oči, spaní nic moc', ['okolí očí']], tvare: ['Tváře', ['tváře', 'stěna tváře']],
  usta: ['Pusa a brada', ['ústa', 'brada']], celist: ['Čelist, zatínám zuby', ['čelist', 'stěna tváře']], krk: ['Krk a podbradek', ['krk', 'bok krku', 'brada']],
};
export const CASY = [3, 7, 12, 20];
export const CIM = { ruce: 'Jen ruce', guasha: 'Gua sha', banky: 'Baňky' };
const TEJP = { celo: ['d-tmracitka', 'd-tcelo', 'd-tnapric'], oci: ['d-tkoutky'], tvare: ['d-tryha', 'd-tvejir'], usta: ['d-ttvar'], celist: [], krk: ['d-tpodbradek', 'd-tkrk'] };
const GUA = { celo: ['goboci', 'gcelo'], oci: ['gpodoci'], tvare: ['glice'], usta: ['gcelist'], celist: ['gcelist'], krk: ['n-gbrada'] };
const BANKY = { celo: 'd-ccelo', oci: 'd-coci', tvare: 'd-ctvare', usta: 'd-cbrada', celist: 'd-ccelist', krk: 'd-ccelist' };
const PRED = ['muzu', 'nastroj', 'serum', 'uhel'], RADI = ['lymfa', 'rano', 'ocima', 'joga', 'celist', 'kurz'];
/* stejné zadání a stejné číslo dá vždycky stejnou rutinu */
const nahoda = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export function poskladej({ mista, cas, cim, tejp }, seed, D) {
  const sm = (i) => D.lekce(i) && D.maPristup(i), dl = (i) => D.lekce(i).delka, M = mista.length ? mista : ['tvare'], cil = cas * 60, r = nahoda(seed); let zbyva = cil;
  const konec = [], nastroj = [], beru = (i, kam) => { if (!sm(i) || kam.includes(i)) return; kam.push(i); zbyva -= dl(i); };
  if (tejp) { const T = M.flatMap((m) => TEJP[m]).filter(sm); if (T.length) beru(T[Math.floor(r() * T.length)], konec); }
  if (cim === 'guasha' && PRED.every(sm) && sm('gkrk')) { for (const i of [...PRED, 'gkrk']) beru(i, nastroj); zbyva -= dl('zaver'); const T = ['gcelist', 'n-gbrada', 'glice', 'gpodoci', 'goboci', 'gcelo'].filter((x) => M.some((m) => GUA[m].includes(x))); T.forEach((i, n) => { if (!n || zbyva > 30) beru(i, nastroj); }); nastroj.push('zaver'); }
  if (cim === 'banky') for (const i of new Set(M.map((m) => BANKY[m]))) if (!nastroj.length || zbyva > dl(i) * .8) beru(i, nastroj);
  /* zbytek času vyplní cviky a masáže rukama, místa se střídají */
  const klid = sm('klid') && (cil > 200 || zbyva > 100); if (klid) zbyva -= dl('klid');
  const vyber = (M) => D.KATALOG.filter((l) => RADI.includes(l.skupina) && l.id !== 'klid' && sm(l.id)).map((l) => { const z = l.podtitul.split(', '), body = {}; for (const m of M) { const i = z.findIndex((x) => MISTA[m][1].includes(x)); if (i >= 0) body[m] = 3 - i + r() * 2.4; } return { l, body }; });
  const ruce = []; let okoli = false;
  const dopln = (M) => { const K = vyber(M), pocet = Object.fromEntries(M.map((m) => [m, 0])); for (let kol = 0; kol < 20 && zbyva > 20; kol++) {
    const m = [...M].sort((a, b) => pocet[a] - pocet[b]).find((x) => K.some((k) => k.body[x] && k.l.delka <= zbyva + 25 && !ruce.includes(k.l.id))); if (!m) break;
    const V = K.filter((k) => k.body[m] && k.l.delka <= zbyva + 25 && !ruce.includes(k.l.id)).sort((a, b) => b.body[m] - a.body[m])[0].l; ruce.push(V.id); zbyva -= V.delka; for (const z of M) if (MISTA[z][1].some((x) => V.podtitul.includes(x))) pocet[z]++;
  } };
  dopln(M); if (zbyva > 90 && M.length < 6) { const n = ruce.length; dopln(Object.keys(MISTA).filter((m) => !M.includes(m))); okoli = ruce.length > n; }
  ruce.sort((a, b) => RADI.indexOf(D.lekce(a).skupina) - RADI.indexOf(D.lekce(b).skupina));
  const ids = [...ruce, ...nastroj, ...(klid ? ['klid'] : []), ...konec]; return { ids, okoli, sek: ids.reduce((a, i) => a + dl(i), 0) };
}
export const jmeno = (mista, sek) => { const J = { celo: 'čelo', oci: 'oči', tvare: 'tváře', usta: 'pusa', celist: 'čelist', krk: 'krk' }, L = mista.map((m) => J[m]), s = L.length > 1 ? L.slice(0, -1).join(', ') + ' a ' + L.at(-1) : L[0] || 'tváře'; return s[0].toUpperCase() + s.slice(1) + ', ' + Math.max(1, Math.round(sek / 60)) + ' min'; };
