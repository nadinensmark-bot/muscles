/* Účet, obsah pro členy a pokrok. Bez přihlášení funguje obsah zdarma a pokrok zůstává v prohlížeči. */
import { KATALOG, ZDARMA } from './katalog.js';
import { PROGRAMY, program } from './programy.js';
import { planSkupiny } from './metody.js';
import * as S from './sklad.js';
export const NAHLED = false;
export { KATALOG };
export const URL_DB = 'https://slioaqgsqyizdobjridz.supabase.co';
const KLIC = 'sb_publishable_gF6HwVMtve0_FiCBISf4sA_N_YsVnzn'; /* veřejný klíč, práva hlídají pravidla v databázi */
/* jedinečný kód z e-mailu (nové heslo, potvrzení účtu) si knihovna z adresy sama vezme a smaže, proto si ho zapamatovat dřív */
const ODKAZ = location.hash;
export const sb = window.supabase.createClient(URL_DB, KLIC, { auth: { storageKey: 'vlastni-tvar', persistSession: true, autoRefreshToken: true } });
export const lekce = (id) => KATALOG.find((l) => l.id === id);
export const skupina = (s, g) => KATALOG.filter((l) => l.sekce === s && l.skupina === g);

/* ---- stav ---- */
export const ucet = { user: null, uroven: null, get clen() { return !!this.uroven; }, do: null, svaly: false, svalyDo: null, stripe: null, svalyStripe: false }; /* uroven = 'zaklad' | 'plus' | null; svaly = nástavba, kterou plány neobsahují */
const nove = () => ({ dny: {}, plan: 0, prog: {}, kviz: {} });
let stav = nove(), klic = '';
const nacti = (k) => { try { const d = JSON.parse(localStorage.getItem(k)); if (d && typeof d === 'object') return { dny: d.dny || {}, plan: d.plan | 0, prog: d.prog || {}, kviz: d.kviz || {} }; } catch { /* nic uloženo */ } return nove(); };
const uloz = () => { try { localStorage.setItem(klic, JSON.stringify(stav)); } catch { /* bez uložení */ } };
export const pokrok = () => stav;
export const dnes = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const plan = (id) => { const l = lekce(id); return l && planSkupiny(l.sekce, l.skupina); }; /* do čeho lekce patří, i když je zdarma */
export const maPlan = (p) => p === 'svaly' ? ucet.svaly : ucet.uroven === 'plus' || ucet.uroven === p;
export const maPristup = (id) => !!ZDARMA[id] || (!!lekce(id) && maPlan(plan(id)));

/* ---- obsah ---- */
const cache = new Map(Object.entries(ZDARMA));
export async function obsah(ids) {
  const chybi = ids.filter((i) => !cache.has(i));
  if (chybi.length && (ucet.clen || ucet.svaly)) { const { data, error } = !navigator.onLine ? { error: new Error('bez signálu') } : await sb.from('lekce_obsah').select('id,data').in('id', chybi); if (!error) for (const r of data) cache.set(r.id, r.data); else { const z = await S.cti('obsah'); if (z?.kdo === ucet.user?.id) for (const i of chybi) if (z.data[i]) cache.set(i, z.data[i]); if (chybi.some((i) => !cache.has(i))) throw error; } }
  return ids.map((i) => cache.has(i) ? { ...lekce(i), ...cache.get(i), id: i } : null);
}

/* odemčený obsah se členovi jednou denně uloží do telefonu, ať může cvičit i bez signálu */
async function uloz_obsah() { const kdo = ucet.user?.id; if (!kdo || !(ucet.clen || ucet.svaly) || !navigator.onLine) return; const z = await S.cti('obsah'); const mam = [ucet.uroven, ucet.svaly, KATALOG.length].join(); if (z?.kdo === kdo && z.mam === mam && Date.now() - z.kdy < 72e6) return; const { data, error } = await sb.from('lekce_obsah').select('id,data'); if (!error && ucet.user?.id === kdo) await S.pis('obsah', { kdo, mam, kdy: Date.now(), data: Object.fromEntries(data.map((r) => [r.id, r.data])) }); }

/* ---- oblíbené a vlastní rutiny (jen v tomhle prohlížeči) ---- */
const ctiJ = (k, v) => { try { return JSON.parse(localStorage.getItem(k)) || v; } catch { return v; } }, pisJ = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* bez uložení */ } };
export const oblibene = () => ctiJ('oblibene', []).filter((id) => lekce(id) && (lekce(id).sekce !== 'svaly' || maPristup(id)));
export const prepniOblibene = (id) => { const L = oblibene(), on = !L.includes(id); pisJ('oblibene', on ? [...L, id] : L.filter((x) => x !== id)); return on; };
export const rutiny = () => ctiJ('rutiny', []).map((r) => ({ ...r, ids: r.ids.filter(lekce) })).filter((r) => r.ids.length);
export const ulozRutinu = (r) => pisJ('rutiny', [r, ...rutiny()].slice(0, 12));
export const smazRutinu = (i) => pisJ('rutiny', rutiny().filter((_, j) => j !== i));
export const pamet = (k, v) => v === undefined ? ctiJ(k, null) : pisJ(k, v);

/* ---- přihlášení ---- */
const slouc = (a, b) => { for (const [d, r] of Object.entries(b.dny)) { const x = a.dny[d] ||= { s: 0, k: 0, p: 0 }; x.s = Math.max(x.s, r.s); x.k = Math.max(x.k, r.k); x.p = Math.max(x.p, r.p); } a.plan = Math.max(a.plan, b.plan); for (const [i, n] of Object.entries(b.prog || {})) a.prog[i] = Math.max(a.prog[i] || 0, n | 0); for (const [i, k] of Object.entries(b.kviz)) { const x = a.kviz[i] ||= [0, 0]; x[0] = Math.max(x[0], k[0]); x[1] = Math.max(x[1], k[1]); } return a; };
async function prihlaseno(user) {
  ucet.user = user; if (!user) { ucet.uroven = ucet.stripe = null; ucet.svaly = ucet.svalyStripe = false; ucet.do = ucet.svalyDo = null; for (const i of [...cache.keys()]) if (!ZDARMA[i]) cache.delete(i); klic = 'pokrok-host'; stav = nacti(klic); return; }
  klic = 'pokrok-' + user.id; stav = nacti(klic); const host = nacti('pokrok-host'); if (Object.keys(host.dny).length || Object.keys(host.kviz).length) { slouc(stav, { ...host, plan: 0 }); try { localStorage.removeItem('pokrok-host'); } catch { /* nic */ } }
  /* kód a placené předplatné můžou běžet vedle sebe, platí to lepší */
  const bezi = (R) => (Array.isArray(R) ? R : []).filter((r) => !r.plati_do || new Date(r.plati_do) > new Date()).sort((a, b) => (b.plati_do ? +new Date(b.plati_do) : Infinity) > (a.plati_do ? +new Date(a.plati_do) : Infinity) ? 1 : -1);
  const clenem = (R) => { const P = bezi(R), r = P.find((x) => x.uroven === 'plus') || P[0]; ucet.uroven = r?.uroven || null; ucet.do = r?.plati_do || null; ucet.stripe = P.find((x) => x.zdroj === 'stripe') || null; };
  const nastavbou = (R) => { const N = bezi(R); ucet.svaly = !!N.length; ucet.svalyDo = N[0]?.plati_do || null; ucet.svalyStripe = N.some((x) => x.zdroj === 'stripe'); };
  clenem(pamet('clen-' + user.id)); nastavbou(pamet('svaly-' + user.id)); if (!navigator.onLine) return; /* bez signálu platí poslední známý stav */
  const [c, p, d, k, n] = await Promise.all([sb.from('clenstvi').select('uroven,plati_do,zdroj,obdobi,konci,od'), sb.from('profily').select('plan_den,programy').maybeSingle(), sb.from('pokrok').select('den,sekundy,kroky,plan'), sb.from('kviz').select('sval,spravne,spatne'), sb.from('nastavby').select('plati_do,zdroj').eq('nastavba', 'svaly')]);
  if (!n.error) { pamet('svaly-' + user.id, n.data || null); nastavbou(n.data); }
  if (!c.error) { pamet('clen-' + user.id, c.data || null); clenem(c.data); if (!ucet.clen && !ucet.svaly) S.smaz('obsah'); } setTimeout(uloz_obsah, 4000);
  if (p.error || d.error || k.error) { uloz(); return; }
  slouc(stav, { dny: Object.fromEntries(d.data.map((r) => [r.den, { s: r.sekundy, k: r.kroky, p: r.plan }])), plan: p.data?.plan_den || 0, prog: p.data?.programy || {}, kviz: Object.fromEntries(k.data.map((r) => [r.sval, [r.spravne, r.spatne]])) }); uloz();
  const jiz = Object.fromEntries(d.data.map((r) => [r.den, r.sekundy])), posli = Object.keys(stav.dny).filter((x) => (jiz[x] || 0) < stav.dny[x].s); if (posli.length) sb.from('pokrok').upsert(posli.map(radek)).then(() => {});
}
const radek = (den) => { const r = stav.dny[den]; return { den, sekundy: Math.min(86400, Math.round(r.s)), kroky: Math.min(2000, r.k), plan: Math.min(100, r.p) }; };
/* bez signálu platí poslední přihlášení uložené v telefonu */
const ulozene = () => ctiJ('vlastni-tvar', null);
/* odkaz z e-mailu na nové heslo */
export let obnovaHesla = /[#&]type=recovery\b/.test(ODKAZ);
export const zpravaOdkazu = /[#&]error(_code)?=/.test(ODKAZ) ? 'Tenhle odkaz už neplatí. Nech si poslat nový.' : /[#&]type=signup\b/.test(ODKAZ) ? 'E-mail potvrzený, jsi uvnitř.' : '';
export async function start() {
  const o = nactiProdej(); let s = null; if (!navigator.onLine) s = ulozene(); else try { s = (await sb.auth.getSession()).data.session; } catch { /* bez účtu */ }
  try { await prihlaseno(s?.user || null); } catch (e) { console.warn('Účet se nepodařilo načíst.', e?.message); }
  await o;
}
export async function obnov() { await prihlaseno((await sb.auth.getSession()).data.session?.user || null); }
export async function prihlas(email, heslo) {
  const { data, error } = await sb.auth.signInWithPassword({ email, password: heslo });
  if (error) return error.status === 400 ? 'E-mail nebo heslo nesedí.' : 'Přihlášení se nepovedlo. Zkus to za chvíli znovu.';
  await prihlaseno(data.user); return '';
}
const HLASKY = { email: 'Tenhle e-mail nevypadá správně.', heslo: 'Heslo musí mít aspoň 10 znaků.', neplatny_kod: 'Tenhle kód neplatí. Zkontroluj ho písmeno po písmenu.', moc_pokusu: 'Moc pokusů za sebou. Zkus to za hodinu.', existuje: 'Účet s tímhle e-mailem už existuje. Zkus se přihlásit.' };
export async function registruj(email, heslo, kod) {
  let j; try { const r = await fetch(URL_DB + '/functions/v1/registrace', { method: 'POST', headers: { 'content-type': 'application/json', apikey: KLIC }, body: JSON.stringify({ email, heslo, kod }) }); j = await r.json(); } catch { return 'Server neodpovídá. Zkus to za chvíli znovu.'; }
  if (j.chyba) return HLASKY[j.chyba] || 'Registrace se nepovedla. Zkus to za chvíli znovu.'; return prihlas(email, heslo);
}
/* ---- prodej a platby: všechno rozhoduje server ---- */
const CENIK = URL_DB + '/functions/v1/platby';
export let prodej = null, provozovatel = '';
{ const x = pamet('cenik'); if (x) { prodej = x.prodej || null; provozovatel = x.provozovatel || ''; } }
async function nactiProdej() { if (!navigator.onLine) return; try { const r = await fetch(CENIK, { headers: { apikey: KLIC } }); if (!r.ok) return; const x = await r.json(); prodej = x.prodej || null; provozovatel = x.provozovatel || ''; pamet('cenik', x); } catch { /* platí poslední známý ceník */ } }
export async function platby(akce, data = {}) { try { const t = (await sb.auth.getSession()).data.session?.access_token; const r = await fetch(CENIK, { method: 'POST', headers: { 'content-type': 'application/json', apikey: KLIC, ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify({ akce, ...data }) }); return await r.json(); } catch { return { chyba: 'server' }; } }
const ADRESA = location.origin + location.pathname, POMALU = 'Moc e-mailů za sebou. Zkus to za hodinu.';
/* účet bez kódu, jen když se prodává; e-mail se musí potvrdit odkazem */
export async function zaloz(email, heslo) { const { error } = await sb.auth.signUp({ email, password: heslo, options: { emailRedirectTo: ADRESA } }); if (error) return error.status === 429 ? POMALU : /password/i.test(error.message) ? HLASKY.heslo : 'Registrace se nepovedla. Zkus to za chvíli znovu.'; return 'Skoro hotovo. V e-mailu tě čeká odkaz, klepni na něj a jsi uvnitř.'; }
export async function posliHeslo(email) { const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: ADRESA }); return error?.status === 429 ? POMALU : ''; }
export async function noveHeslo(heslo) { const { error } = await sb.auth.updateUser({ password: heslo }); if (error) return /different/i.test(error.message) ? 'Tohle heslo už máš. Vymysli jiné.' : 'Heslo se nepodařilo uložit. Nech si poslat nový odkaz.'; obnovaHesla = false; await sb.auth.signOut({ scope: 'others' }); await obnov(); return ''; }
export async function uplatni(kod) { const { data, error } = await sb.rpc('uplatnit_kod', { kod }); if (error) return /moc/i.test(error.message) ? HLASKY.moc_pokusu : 'Kód se nepodařilo ověřit.'; if (data && new Date(data) < new Date()) return HLASKY.neplatny_kod; await obnov(); return ''; }
export async function odhlas() { await S.smaz('obsah'); await sb.auth.signOut({ scope: 'local' }); await prihlaseno(null); }
export async function smazUcet() { const t = (await sb.auth.getSession()).data.session?.access_token; const r = await fetch(URL_DB + '/functions/v1/smazat-ucet', { method: 'POST', headers: { authorization: 'Bearer ' + t, apikey: KLIC } }).catch(() => null); if (!r?.ok) return false; try { localStorage.removeItem(klic); } catch { /* nic */ } await odhlas(); return true; }

/* ---- zápis pokroku ---- */
let cas = 0; const kvizZmeny = new Set();
function odesli() { clearTimeout(cas); if (!ucet.user) return; cas = setTimeout(async () => { const d = dnes(); if (stav.dny[d]) await sb.from('pokrok').upsert(radek(d)); await sb.from('profily').update({ plan_den: stav.plan, programy: stav.prog }).eq('id', ucet.user.id); if (kvizZmeny.size) { const L = [...kvizZmeny]; kvizZmeny.clear(); await sb.from('kviz').upsert(L.map((sval) => ({ sval, spravne: stav.kviz[sval][0], spatne: stav.kviz[sval][1], naposled: new Date().toISOString() }))); } }, 900); }
export function zapis(sek, plan = 0) { const r = stav.dny[dnes()] ||= { s: 0, k: 0, p: 0 }; r.s += sek; r.k += plan ? 0 : 1; r.p += plan; if (plan) { const i = aktivni().id; if (i === 'start') stav.plan++; else stav.prog[i] = (stav.prog[i] || 0) + 1; } uloz(); odesli(); }
export function zapisKviz(id, ok) { const k = stav.kviz[id] ||= [0, 0]; k[ok ? 0 : 1]++; kvizZmeny.add(id); uloz(); odesli(); }

/* ---- programy na víc týdnů ---- */
export { PROGRAMY, program };
export const hotovoDni = (id) => id === 'start' ? stav.plan : stav.prog[id] || 0;
/* rozjetý program; po přechodu na Plus zůstává ten ze Základu, dokud si člověk nevybere jiný */
export const aktivni = () => { const p = program(pamet('program-' + (ucet.user?.id || 'host'))); return p && maPlan(p.uroven) ? p : PROGRAMY[0]; };
export const vyberProgram = (id) => pamet('program-' + (ucet.user?.id || 'host'), id);
export const den = () => { if (!ucet.clen) return { n: 0, nazev: 'Čelo, rty a oči', ids: ['celo', 'rty', 'k-kocka'] }; const p = aktivni(); return p.dny[hotovoDni(p.id) % p.dny.length]; };
