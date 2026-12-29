/* Co která metoda umí, za jak dlouho a kdy ji vynechat. Tohle je zdarma pro všechny. */
const PRE = ['Přehled 2025, cvičení a masáž obličeje', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12658320/'];
const ALAM = ['Alam 2018, cvičení obličeje', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5885810/'];
const CHART = ['ABMP, kontraindikace masáže obličeje', 'https://massagebyyuki.abmp.com/files/Contraindications_Chart.pdf'];
export const SEKCE = {
  oblicej: { name: 'Obličej', popis: 'Jóga, masáže a gua sha', skupiny: ['joga', 'celist', 'lymfa', 'rano', 'ocima', 'priprava', 'guasha', 'kurz', 'bukalni', 'banky'] },
  tejpovani: { name: 'Tejpování', popis: 'Obličej i zbytek těla', skupiny: ['oblicej', 'telo'] },
  svaly: { name: 'Svaly', popis: 'Nástavba pro maséry', skupiny: ['hlava', 'krk', 'zada', 'hrudnik', 'paze', 'panev', 'noha'] },
};
/* Do kterého plánu skupina patří, se rozhoduje jen tady: podle toho se zamyká aplikace i databáze (nastroje/export). */
export const PLANY = {
  zaklad: { name: 'Základ', popis: 'Rukama a kamenem', skupiny: ['joga', 'celist', 'lymfa', 'rano', 'ocima', 'priprava', 'guasha'] },
  plus: { name: 'Plus', popis: 'Odpor, pomůcky, tejpy a programy', skupiny: ['kurz', 'bukalni', 'banky', 'oblicej', 'telo'] },
};
export const planSkupiny = (sekce, g) => sekce === 'svaly' ? 'svaly' : PLANY.zaklad.skupiny.includes(g) ? 'zaklad' : 'plus';
export const METODY = {
  joga: { name: 'Základní jóga', popis: 'Šestnáct cviků, žádné pomůcky. Začni tady.',
    efekt: 'Cvičením obličejové svaly nejspíš zesílí a tváře můžou vypadat plnější. Vrásky to nesmaže a na oči, hormony ani orgány to žádný ověřený vliv nemá.',
    kdy: 'V nejznámější studii se cvičilo 30 minut denně 8 týdnů a pak obden do 20. týdne. Cvičily to ale jen desítky lidí a nebylo je s kým porovnat.',
    ne: ['bolest nebo lupání v čelisti', 'čerstvý zákrok, operace nebo úraz obličeje', 'čerstvý botox nebo výplně, termín ti řekne ten, kdo je píchal', 'ochrnutí lícního nervu, tam patří fyzioterapeut'], src: [ALAM, PRE] },
  kurz: { name: 'Jóga s odporem', popis: 'Dvacet sedm silnějších cviků. Ruce tlačí, sval nepovolí.',
    efekt: 'Totéž co základ, jen sval pracuje proti ruce, takže ho cítíš víc. Že je to účinnější než cviky bez odporu, studii nemám.',
    kdy: 'Počítej spíš s měsíci než s dny. Studie cvičení obličeje trvaly 3 až 24 týdnů a výsledky mají různé.',
    ne: ['bolest nebo lupání v čelisti', 'podrážděná pleť, ekzém, růžovka nebo opar tam, kde tlačíš', 'čerstvý botox, výplně, nitě nebo operace', 'nemoc nebo operace očí u cviků kolem očí, zeptej se lékaře', 'úraz krku, závratě nebo brnění v ruce u cviků na krk'], src: [['Kurz Face Yoga, Vessto', ''], PRE, ALAM] },
  celist: { name: 'Čelist a krk', popis: 'Šest cviků pro ty, co zatínají zuby a hrbí se u počítače.',
    efekt: 'Čelist se učí otevírat rovně a bez zatínání, krk se protáhne. Cviky jsou většinou z nemocničních letáků, ne z beauty blogu. Obličej to neomladí, o to tu nejde.',
    kdy: 'Leták k čelisti počítá se 3 až 4 týdny pravidelného cvičení. Protažení krku ucítíš hned, jak dlouho vydrží, na to číslo nemám.',
    ne: ['čelist, která nejde otevřít nebo zavřít, silná bolest: k zubaři nebo lékaři', 'čerstvý úraz nebo operace čelisti, krku nebo hlavy', 'závratě při otáčení hlavy', 'brnění, necitlivost nebo slabost v ruce, to patří k lékaři', 'bolest, která cvičením roste'], src: [['Nemocnice UHNM (NHS)', 'https://www.uhnm.nhs.uk/media/ndcomodo/tmj-leaflet-aug-2025-new-template.pdf'], ['Nemocnice UHB (NHS)', 'https://www.uhb.nhs.uk/media/vl4f0hxn/exercises-to-improve-the-function-of-the-jaw-joints-and-reduce-pain-dental-surgery-pi.pdf'], ['MyHealth Alberta', 'https://myhealth.alberta.ca/Health/aftercareinformation/pages/conditions.aspx?hwid=ad1500']] },
  lymfa: { name: 'Lymfa', popis: 'Jemné hlazení, které pustí ranní otok.',
    efekt: 'Jemná masáž může na chvíli zmenšit otok a pleť se prokrví. Tělo tím „nedetoxikuješ“, to dělají játra a ledviny.',
    kdy: 'Prokrvení hned: po 5 minutách s masážním válečkem trvalo ve studii přes 10 minut. Otok povolí jen dočasně.',
    ne: ['horečka, infekce nebo zvětšené bolavé uzliny', 'nádorové onemocnění nebo odstraněné uzliny, nejdřív lékař', 'trombóza, nemoc srdce nebo ledvin', 'potíže se štítnou žlázou, krk vynech', 'zanícená pleť, rána nebo opar'], src: [['Tokijský technologický institut', 'https://www.titech.ac.jp/english/news/2018/042900'], PRE, CHART, ['Cleveland Clinic', 'https://health.clevelandclinic.org/lymphatic-drainage-self-massage'], ['Nemocnice West Suffolk (NHS)', 'https://www.wsh.nhs.uk/CMS-Documents/Patient-leaflets/Lymphoedema/6660-1-How-to-do-self-lymphatic-massage-on-your-head-and-neck.pdf']] },
  rano: { name: 'Ranní rozcvička', popis: 'Hlava, čelist a krk, než dojde voda na kafe.',
    efekt: 'Povolí ztuhlou čelist a krk a trochu tě probudí. U bolesti krku se masáž ve srovnání s masáží naoko lišila málo nebo vůbec.',
    kdy: 'Uvolnění hned, na jak dlouho, to je člověk od člověka. Číslo k tomu nemám.',
    ne: ['čerstvý úraz krku nebo hlavy', 'závratě při záklonu', 'brnění nebo slabost v ruce, to patří k lékaři', 'zánět nebo rána na kůži hlavy'], src: [['Cochrane, masáž u bolesti krku', 'https://www.cochrane.org/evidence/CD004871'], ['Nemocnice Cambridge (NHS)', 'https://www.cuh.nhs.uk/patient-information/neck-exercises-and-advice/']] },
  ocima: { name: 'Oteklé oči', popis: 'Pár minut prsty, když se probudíš jako panda.',
    efekt: 'Může dočasně zmenšit ranní otok. Tmavé kruhy, které máš v genech, neodmasíruješ.',
    kdy: 'Zkus to ráno a uvidíš hned. Za jak dlouho otok povolí, na to číslo ani studii nemám.',
    ne: ['zánět oka nebo víčka, ječné zrno', 'čerstvá operace očí nebo víček', 'náhlý otok jednoho oka, bolest nebo horší vidění, to hned k lékaři', 'botox nebo výplně kolem očí v posledních týdnech'], src: [CHART, ['mindbodygreen, masáž kolem očí', 'https://www.mindbodygreen.com/articles/quick-facial-massage-to-tighten-and-lift-eye-area']] },
  priprava: { name: 'Příprava na gua sha', popis: 'Čtyři kroky, než vezmeš kámen do ruky.', stejne: 'guasha' },
  guasha: { name: 'Gua sha', popis: 'Devět tahů kamenem od krku po čelo.',
    efekt: 'Ve studii s 34 ženami se po gua sha zmenšily obvody kontur obličeje asi o 2 mm a sval měl nižší napětí. Skupina bez masáže tam ale chyběla.',
    kdy: 'Zrůžovění hned. Ty 2 mm byly po 8 týdnech, 5× týdně 10 minut.',
    ne: ['akné, ekzém, růžovka v akci, spálená nebo poraněná pleť', 'léky na ředění krve, snadné modřiny', 'cukrovka, potíže s oběhem nebo chemoterapie, nejdřív lékař', 'těhotenství, zeptej se lékaře', 'botox, výplně, nitě: zdroje uvádějí týden až měsíc, u nití až půl roku. Zeptej se, kdo ti to dělal.'], src: [['Studie gua sha a válečku 2025', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12121324/'], ['Henry Ford Health', 'https://www.henryford.com/blog/2026/01/the-benefits-of-facial-gua-sha'], ['Cleveland Clinic', 'https://health.clevelandclinic.org/why-gua-sha-might-be-good-for-you/amp/'], CHART] },
  bukalni: { name: 'Bukální masáž', popis: 'Masáž tváří zevnitř. Zní to divně, čelist bude ráda.',
    efekt: 'Uvolňuje žvýkací svaly. Ve studii měli lidé s bolavou čelistí po masáži zevnitř asi o bod menší bolest než ti, co dostali jen poučení. Dělal ji ale terapeut. Že vyhladí obličej, studii nemám.',
    kdy: 'Ve studii 2× týdně 5 týdnů, rozdíl byl vidět v 6. týdnu. Kosmetička, od které je část postupu, radí čtvrt hodiny třikrát týdně.',
    ne: ['opar, afty, zánět nebo rána v puse', 'čerstvý zákrok u zubaře', 'vysoký tlak, poruchy srážení, léky na ředění krve', 'nádorové onemocnění, nemoc štítné žlázy', 'těhotenství', 'růžovka, ekzém, akné v akci', 'rýma, horečka nebo když ti prostě není dobře', 'botox, výplně nebo nitě, zeptej se, kdo ti je dělal'], src: [['Studie, masáž čelisti zevnitř', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3706243/'], CHART, ['Britta Plug pro Who What Wear', 'https://www.whowhatwear.com/buccal-fat-massage']] },
  banky: { name: 'Baňky na obličej', popis: 'Malé měkké baňky a hodně oleje.',
    efekt: 'Kůže se prokrví a zrůžoví. Na vyhlazení vrásek studii nemám.',
    kdy: 'Zrůžovění hned a zase zmizí. Zdroje se neshodnou, od jednou do třikrát týdně. Začni jednou.',
    ne: ['popraskané žilky, sklon k modřinám nebo hodně tenká kůže', 'léky na ředění krve, nemoc krve, chudokrevnost nebo prodělaná trombóza: nejdřív lékař', 'akné v akci, ekzém, růžovka, lupénka, vyrážka nebo rána', 'horečka nebo infekce', 'přes žíly na krku baňku nedávej', 'botox, výplně nebo nitě: zeptej se, kdo ti je dělal'], src: [['Healthline', 'https://www.healthline.com/health/facial-cupping'], ['Marie Claire', 'https://www.marieclaire.co.uk/beauty/skincare/facial-cupping'], ['mindbodygreen', 'https://www.mindbodygreen.com/articles/facial-cupping-tutorialhow-to-do-facial-cupping'], CHART] },
  oblicej: { name: 'Tejpy na obličej', popis: 'Na noc nebo na pár hodin doma.',
    efekt: 'Tejp vrásku na chvíli podrží napnutou a připomene ti, že se mračíš. Po sundání se to vrátí. Lékaři na něj jako na metodu proti vráskám nesázejí.',
    kdy: 'Hned, ale jen dočasně. Jedna malá studie bez srovnání (10 žen, 3× týdně 20 minut) našla po 4 týdnech o něco pružnější pleť.',
    jak: ['Nejdřív kousek na předloktí na celý den. Svědí? Nelep.', 'Po krému počkej čtvrt hodiny, pleť musí být suchá.', 'Vyhlaď kůži, ne tejp. Natažený tejp dělá puchýře.', 'Ven z víček, řas a červeně rtů.', 'Začni na dvě až tři hodiny večer, dvakrát až třikrát týdně.', 'Dolů s olejem: minutu počkej a pomalu odlepuj podél kůže.', 'Jen tejp určený na kůži. Izolepa zůstává v šuplíku.'],
    ne: ['alergie na náplast nebo lepidlo', 'ekzém, vyrážka, akné v akci, spálená nebo tenká citlivá pleť', 'růžovka nebo lupénka, nejdřív kožní', 'rána nebo spálení od slunce', 'botox, výplně nebo nitě: zeptej se, kdo ti je dělal'], src: [['Cleveland Clinic', 'https://health.clevelandclinic.org/face-tape'], ['Ohio State University', 'https://health.osu.edu/health/skin-and-body/face-taping-wrinkles'], ['Yuk a Lim 2025', 'https://mail.mattioli1885journals.com/index.php/aestheticmedicine/article/download/16352/12454/135656'], ['Yon-Ka, návod k lepení', 'https://uk.yonka.com/blogs/anti-ageing-tips/how-to-put-on-face-tape-for-wrinkles-a-safe-guide']] },
  telo: { name: 'Tejpy na tělo', popis: 'Od krku po chodidlo, jedenáct míst.',
    efekt: 'Někomu na pár dní uleví, protože místo cítí a šetří ho. Důkazy jsou slabé: u ramene malý nebo žádný rozdíl proti lepení naoko, u zad a kolen to vychází různě.',
    kdy: 'Když to pomůže, poznáš to hned až do druhého dne. Tejp drží 3 až 5 dní. Když po týdnu není líp, nech to ukázat.',
    jak: ['Kůže čistá, suchá, bez krému. Dlouhé chlupy zastřihni.', 'Lep na kůži, ne na oblečení. Figurína je oblečená jen kvůli slušnosti.', 'První a poslední 3 cm vždycky bez napětí.', '25 % je skoro nic: tejp jen lehce povytáhneš. 75 % je už pořádný tah.', 'Rohy zakulať a tejp zahřej dlaní.', 'Dolů po směru chlupů, s olejem nebo ve sprše.'],
    ne: ['rána, vyrážka, infekce nebo křehká kůže v místě', 'alergie na náplast', 'trombóza nebo podezření na ni', 'nádorové onemocnění v místě', 'cukrovka, srdeční selhání, nemoc ledvin, transplantace: nejdřív lékař', 'těhotenství: nejdřív lékař', 'čerstvý úraz, velký otok nebo necitlivost'], src: [['Cochrane, tejp na rameno', 'https://www.cochrane.org/CD012720'], ['Souhrn studií, záda a kolena', 'https://pubmed.ncbi.nlm.nih.gov/31076093/'], ['Physiopedia', 'https://physio-pedia.com/Kinesiology_Taping'], ['NHS, leták k tejpům', 'https://leaflets.ekhuft.nhs.uk/kinesio-taping/html']] },
  svaly: { name: 'Svaly pro masáže', popis: 'Čtyřicet čtyři svalů na 3D těle a trénink.',
    efekt: 'Karta ti ukáže polohu, začátek, úpon, funkci a proč bývá sval přetížený. Trénink tě z toho vyzkouší.', kdy: 'Záleží na tobě. Trénink vrací častěji to, co ti nejde.',
    ne: ['horečka, infekce, čerstvý úraz nebo zánět', 'trombóza nebo podezření na ni: jedna noha oteklá, horká a bolavá', 'nádorové onemocnění bez souhlasu lékaře', 'rány, vyrážka, křečové žíly přímo v místě', 'léky na ředění krve a osteoporóza: jen jemně a po domluvě s lékařem', 'na přední stranu krku a hrtan netlač'], nenadpis: 'Kdy klienta nemasírovat',
    src: [['Anatomické tabulky TTUHSC', 'https://anatomy.ttuhscep.edu/anatomytables/muscles_alpha.html'], ['Kenhub', 'https://www.kenhub.com/en/library/anatomy/the-facial-muscles'], CHART] },
};
export const metoda = (g, sekce) => { if (sekce === 'svaly') return METODY.svaly; const m = METODY[g]; return m?.stejne ? { ...METODY[m.stejne], name: m.name, popis: m.popis } : m; };
export const OBLASTI = { hlava: 'Hlava a obličej', krk: 'Krk a šíje', zada: 'Záda a lopatka', hrudnik: 'Hrudník a břicho', paze: 'Paže', panev: 'Pánev a hýždě', noha: 'Nohy' };
export const jmenoSkupiny = (s, g) => s === 'svaly' ? OBLASTI[g] : METODY[g]?.name || g;
