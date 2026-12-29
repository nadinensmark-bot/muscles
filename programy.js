/* Programy na víc týdnů. První je v Základu, ostatní v Plusu. Skladbu dní navrhl Claude, odborník ji zatím nekontroloval. */
const PRED = ['muzu', 'nastroj', 'serum', 'uhel'], GUA = [...PRED, 'gkrk', 'gcelist', 'glice', 'gpodoci', 'goboci', 'gcelo'];
const G1 = ['Gua sha', [...GUA, 'zaver']], G2 = ['Gua sha i na nos', [...GUA, 'n-gnos', 'zaver']], G3 = ['Gua sha i na bradu', [...GUA.slice(0, 5), 'n-gbrada', ...GUA.slice(6), 'zaver']];
/* den = [název, lekce]; týdny jdou za sebou a každý má sedm dní */
export const PROGRAMY = [
  { id: 'start', nazev: '28 dní od začátku', popis: 'Každý den něco jinýho: cviky, lymfa, gua sha. Bez pomůcek, stačí ruce a kámen.', uvod: 'První týden poznáváš, další tři přidáváš.', obr: 'lymfa', uroven: 'zaklad', tydny: [
    [['Čelo a oči', ['celo', 'oci', 'klid']], ['Tváře', ['tvare', 'usmev', 'klid']], G1, ['Ústa a čelist', ['strany', 'rty', 'celist']], ['Krk a lymfa', ['labut', 'd-klicni', 'd-oducho']], G1, ['Lehký den', ['d-kuze', 'd-trikrat', 'klid']]],
    [['Čelo a mrkání', ['celo', 'n-mrkani', 'klid']], ['Tváře a rybička', ['tvare', 'n-rybicka', 'n-spanky']], G2, ['Ústa a čelist', ['n-vzduch', 'rty', 'n-zlata']], ['Krk', ['labut', 'n-zasun', 'n-krk']], G1, ['Lehký den', ['d-kuze', 'n-uklon', 'n-dlane']]],
    [['Oči', ['oci', 'd-odtok', 'n-kolem', 'n-dlane']], ['Tváře', ['usmev', 'n-rybicka', 'n-dutiny']], G3, ['Ústa a jazyk', ['strany', 'n-kachna', 'n-patro']], ['Krk a brada', ['n-ptacek', 'n-polibky', 'n-brada']], G2, ['Lehký den', ['n-poklep', 'd-bokkrku', 'klid']]],
    [['Čelo a oči', ['celo', 'oci', 'd-obloukoci']], ['Tváře', ['tvare', 'usmev', 'n-vzduch']], G3, ['Čelist a výdech', ['celist', 'n-lev', 'n-zlata']], ['Krk a lymfa', ['n-hrudnik', 'n-sikmo', 'd-klicni', 'd-oducho']], G2, ['Lehký den', ['d-trikrat', 'n-ramena', 'n-dlane']]],
  ] },
  { id: 'odpor', nazev: '28 dní s odporem', popis: 'Totéž pro pokročilejší ksichty. Od třetího týdne ruce tlačí a sval nepovolí.', uvod: 'První dva týdny základ, další dva přidáváš odpor.', obr: 'kurz', uroven: 'plus', tydny: (() => {
    const A = [['Čelo a oči', ['celo', 'oci', 'klid']], ['Tváře', ['tvare', 'usmev', 'klid']], G1, ['Ústa a čelist', ['strany', 'rty', 'celist']], ['Krk a lymfa', ['labut', 'd-klicni', 'd-oducho']], G1, ['Lehký den', ['d-kuze', 'd-trikrat', 'klid']]];
    const B = [['Čelo a oči s odporem', ['k-celo', 'k-oci', 'klid']], ['Tváře s odporem', ['k-licni', 'k-usmev', 'klid']], G1, ['Ústa a brada', ['k-rty', 'k-brada', 'd-zvykac']], ['Dlouhý krk', ['k-podbradek', 'k-krk', 'd-klicni']], G1, ['Lehký den', ['d-kuze', 'd-trikrat', 'klid']]];
    const C = [['Víčka a čelo', ['n-vickaodpor', 'k-celo', 'n-dlane']], ['Křeček a boxer', ['n-krecek', 'k-boxer', 'klid']], G2, ['Čelist', ['n-odpor', 'n-pest', 'd-zvykac']], ['Pevný krk', ['n-izo1', 'n-izo3', 'd-klicni']], G3, ['Lehký den', ['n-poklep', 'n-uklon', 'klid']]];
    return [A, A, B, C]; })() },
  { id: 'celist', nazev: 'Čelist v klidu', popis: 'Pro ty, co v noci drtí zuby a ráno se diví.', uvod: 'Čtrnáct dní jemně. Bolí tě čelist, zadrhává nebo nejde otevřít? Nejdřív zubař nebo lékař.', obr: 'bukalni', uroven: 'plus', tydny: [
    [['Povolit', ['klid', 'n-patro', 'd-zvykac']], ['Zlatá rybka', ['n-zlata', 'n-uklon', 'klid']], ['Povolit na noc', ['d-zvykac', 'n-dlane', 'klid']], ['Odpor zlehka', ['n-patro', 'n-odpor', 'klid']], ['Krk k tomu', ['n-zasun', 'n-sikmo', 'klid']], ['Masáž zevnitř', ['d-bzvenku', 'd-bzvykac', 'klid']], ['Volno pro zuby', ['n-ramena', 'n-dlane', 'klid']]],
    [['Povolit', ['klid', 'n-patro', 'd-zvykac']], ['Zlatá rybka a odpor', ['n-zlata', 'n-odpor', 'klid']], ['Povolit na noc', ['d-zvykac', 'n-uklon', 'klid']], ['Pěst', ['n-pest', 'd-zvykac', 'klid']], ['Krk k tomu', ['n-zasun', 'd-trikrat', 'n-ramena']], ['Paprsky', ['d-bzvenku', 'd-bpaprsky', 'klid']], ['Výdech', ['n-lev', 'n-dlane', 'klid']]],
  ] },
  { id: 'krk', nazev: 'Krk a podbradek', popis: 'Čtyři týdny pro krk, co celý den kouká do mobilu.', uvod: 'Podbradek může být i kost, kůže nebo tuk a s tím cvičení nehne. Ostrou čelist ti neslíbím.', obr: 'kurz', uroven: 'plus', tydny: (() => {
    const L = ['Lymfa krku', ['n-hrudnik', 'd-klicni', 'n-krk', 'n-brada']], P = ['Protáhnout', ['n-uklon', 'n-sikmo', 'n-ramena']], T = ['Brada a tejp', ['n-jowl', 'n-polibky', 'd-tpodbradek']], B = ['Baňky na čelist', ['d-klicni', 'd-ccelist', 'd-tkrk']];
    return [[['Začátek', ['labut', 'n-zasun', 'klid']], ['Ptáček', ['n-ptacek', 'celist', 'n-brada']], L, ['Podbradek', ['k-podbradek', 'n-uklon', 'klid']], T, P, ['Volno', ['d-trikrat', 'n-dlane']]],
      [['Zásun a labuť', ['n-zasun', 'labut', 'n-krk']], ['Podbradek', ['k-podbradek', 'k-podbradek2', 'klid']], L, ['Pevný krk', ['n-izo1', 'n-zasun', 'n-uklon']], T, P, ['Volno', ['d-trikrat', 'n-dlane']]],
      [['Dlouhý krk', ['k-krk', 'n-ptacek', 'n-brada']], ['Pevný krk', ['n-izo1', 'n-izo3', 'n-sikmo']], B, ['Podbradek', ['k-podbradek2', 'n-jowl', 'klid']], T, P, ['Volno', ['d-bokkrku', 'n-dlane']]],
      [['Dlouhý krk', ['k-krk', 'n-polibky', 'n-krk']], ['Do stran', ['n-izo2', 'n-uklon', 'klid']], B, ['Šíje', ['n-sije', 'n-jowl', 'klid']], T, P, ['Volno', ['d-bokkrku', 'n-ramena', 'n-dlane']]]]; })() },
  { id: 'rano', nazev: 'Ráno bez pandy', popis: 'Čtrnáct rán pro oteklé oči a rozespalý obličej.', uvod: 'Otok to zmenší na chvíli, ne navždy. Oteče ti jedno oko náhle nebo bolí? K lékaři.', obr: 'ocima', uroven: 'plus', tydny: [
    [['Lymfa a oči', ['d-klicni', 'd-obloukoci']], ['Hlava', ['d-kuze', 'n-poklep', 'n-kolem']], ['Až na krk', ['d-klicni', 'd-odtok']], ['Kámen pod oči', [...PRED, 'gkrk', 'gpodoci', 'goboci', 'zaver']], ['Celý obličej', ['n-hrudnik', 'd-oducho', 'n-spanky']], ['Baňky na oči', ['d-klicni', 'd-coci']], ['Volno', ['n-dlane', 'n-ramena']]],
    [['Lymfa a oblouky', ['d-podpazi', 'd-obloukoci']], ['Tváře a nos', ['d-oblouk', 'n-dutiny', 'n-kolem']], ['Podpaží a oči', ['d-podpazi', 'd-odtok']], ['Kámen pod oči', [...PRED, 'gkrk', 'gpodoci', 'n-gnos', 'zaver']], ['Celý obličej', ['n-krk', 'n-spanky', 'd-oducho']], ['Baňky na tváře', ['d-klicni', 'd-ctvare']], ['Volno', ['d-bokkrku', 'n-dlane']]],
  ] },
  { id: 'tvare', nazev: 'Tváře do formy', popis: 'Čtyři týdny nahoru. Cviky obden, mezi tím masáž.', uvod: 'Ve studii cvičily 20 týdnů, tohle je jen první kus cesty. Co z toho uvidíš, slíbit neumím.', obr: 'joga', uroven: 'plus', tydny: (() => {
    const V = ['Masáž', ['d-klicni', 'd-oducho', 'klid']], G = ['Kámen na tváře', [...PRED, 'gkrk', 'glice', 'n-gnos', 'zaver']], W = ['Volno', ['n-dlane', 'n-poklep']], B = ['Baňky', ['d-klicni', 'd-ctvare']];
    return [[['Základ', ['tvare', 'usmev', 'n-rybicka']], V, ['Vzduch', ['n-vzduch', 'strany', 'tvare']], G, ['Úsměv', ['usmev', 'n-rybicka', 'klid']], V, W],
      [['Přidat ruce', ['k-licni', 'tvare', 'klid']], V, ['Křeček', ['n-krecek', 'usmev', 'klid']], G, ['Úsměv proti prstům', ['k-usmev', 'n-vzduch', 'klid']], B, W],
      [['Tváře nahoru', ['k-tvare', 'n-rybicka', 'klid']], V, ['Boxer', ['k-boxer', 'k-balonek', 'klid']], G, ['Horní část', ['k-horni', 'usmev', 'klid']], B, W],
      [['Celý obličej', ['k-cely', 'tvare', 'klid']], ['Masáž zevnitř', ['d-bzvenku', 'd-bzvykac', 'd-bpulkruh']], ['Boxer a křeček', ['k-boxer', 'n-krecek', 'klid']], G, ['Lícní kosti', ['k-licni', 'k-usmev', 'klid']], B, W]]; })() },
  { id: 'celo', nazev: 'Čelo v klidu', popis: 'Pro profesionální mračení. Čtrnáct dní.', uvod: 'Po cestě si všímej, kdy se mračíš. Vrásky, které už tam jsou, to nesmaže.', obr: 'oblicej', uroven: 'plus', tydny: [
    [['Vyhladit', ['celo', 'n-dlane', 'klid']], ['Tejp na mračitka', ['celo', 'd-tmracitka']], ['Kámen na čelo', [...PRED, 'gkrk', 'goboci', 'gcelo', 'zaver']], ['Povolit hlavu', ['d-kuze', 'd-trikrat', 'n-uklon']], ['Zdvih čela', ['k-celo', 'celo', 'klid']], ['Tejp na čelo', ['d-obloukoci', 'd-tcelo']], ['Volno', ['n-ramena', 'n-dlane']]],
    [['Víčka a čelo', ['n-vickaodpor', 'celo', 'n-dlane']], ['Tejp na mračitka', ['n-kolem', 'd-tmracitka']], ['Malá baňka', ['d-klicni', 'd-ccelo']], ['Povolit hlavu', ['d-kuze', 'd-trikrat', 'n-dlane']], ['Zdvih čela', ['k-celo', 'k-oci', 'klid']], ['Tejp napříč', ['celo', 'd-tnapric']], ['Volno', ['n-poklep', 'n-dlane']]],
  ] },
].map((p) => ({ ...p, dny: p.tydny.flat().map(([nazev, ids], n) => ({ n, nazev, ids })) }));
export const program = (id) => PROGRAMY.find((p) => p.id === id);
