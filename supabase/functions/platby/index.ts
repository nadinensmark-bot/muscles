// Platby Šklebárny. Jedna adresa pro aplikaci i pro Stripe (webhook pozná podle podpisu).
// Přístup se nikdy neodemyká podle toho, co tvrdí prohlížeč: funkce se vždycky zeptá Stripe a stav zapíše do databáze.
// Dokud nejsou vyplněná všechna tajemství níž, neprodává se a nic se neúčtuje. Přihlášení ověřuje sama (verify_jwt = false).
import Stripe from 'npm:stripe@22.6.2';
import { createClient } from 'npm:@supabase/supabase-js@2';

const env = (k: string) => (Deno.env.get(k) ?? '').trim();
const KLIC = env('STRIPE_SECRET_KEY'), WEBHOOK = env('STRIPE_WEBHOOK_SECRET'), RESEND = env('RESEND_API_KEY'), MAIL_OD = env('MAIL_OD'), MAIL_KOMU = env('MAIL_KOMU'), TELEFON = env('TELEFON'), WEB = env('WEB').replace(/\/+$/, '');
const PRODAVA = /^(sk|rk)_(test|live)_/.test(KLIC) && !!WEBHOOK && !!RESEND && !!MAIL_OD && !!MAIL_KOMU && /^https:\/\//.test(WEB);
const ZKOUSKA = /_test_/.test(KLIC), PODMINKY = WEB + '/podminky.html';
const PROVOZOVATEL = `Naďa Sokolová, IČO 10787771, Kochánky 129, 294 74 Kochánky${MAIL_KOMU ? ', ' + MAIL_KOMU : ''}${TELEFON ? ', tel. ' + TELEFON : ''}`;

// Ceny v Kč. Rozhoduje se jen tady, aplikace si je odsud čte.
const CENY = { zaklad: { mesic: 249, rok: 1690 }, plus: { mesic: 399, rok: 2690 }, svaly: 990 } as const;
const NAZVY: Record<string, string> = { zaklad: 'Šklebárna Základ', plus: 'Šklebárna Plus', svaly: 'Šklebárna: Svaly pro masáže' };
type Plan = 'zaklad' | 'plus'; type Obdobi = 'mesic' | 'rok';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
const out = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const chyba = (status: number, co: string) => out(status, { chyba: co });
const tajny = () => { try { const k = JSON.parse(env('SUPABASE_SECRET_KEYS'))?.default; if (k) return k as string; } catch { /* starší projekt */ } return env('SUPABASE_SERVICE_ROLE_KEY'); };
const db = createClient(env('SUPABASE_URL'), tajny(), { auth: { persistSession: false, autoRefreshToken: false } });
const stripe = KLIC ? new Stripe(KLIC, { httpClient: Stripe.createFetchHttpClient(), maxNetworkRetries: 2, timeout: 20000 }) : null;
const S = () => { if (!stripe) throw new Error('chybí STRIPE_SECRET_KEY'); return stripe; };
const krypto = Stripe.createSubtleCryptoProvider();
const DEN = 86400;

async function rpc<T>(jmeno: string, p: Record<string, unknown>): Promise<T> { const { data, error } = await db.rpc(jmeno, p); if (error) throw new Error(`${jmeno}: ${error.message}`); return data as T; }
const iso = (s: number | null | undefined) => s ? new Date(s * 1000).toISOString() : null;
const kdy = (d = new Date()) => d.toLocaleString('cs-CZ', { timeZone: 'Europe/Prague' });
const text = (v: unknown, n: number) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n);
const jeMail = (e: string) => /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(e) && e.length <= 254;

async function kdo(req: Request) {
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, ''); if (!jwt || jwt.startsWith('sb_')) return null;
  const { data, error } = await db.auth.getUser(jwt); return error || !data.user?.email ? null : { id: data.user.id, email: data.user.email };
}
async function otiskIp(req: Request) {
  const ip = (req.headers.get('x-forwarded-for') ?? 'neznama').split(',')[0].trim(), h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('fj:' + ip));
  return [...new Uint8Array(h)].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
}
async function mail(to: string, subject: string, telo: string, replyTo = MAIL_KOMU) {
  if (!RESEND || !MAIL_OD) return false;
  try { const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + RESEND, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: MAIL_OD, to: [to], reply_to: replyTo || undefined, subject, text: telo }) }); if (!r.ok) console.error('mail', r.status, await r.text()); return r.ok; } catch (e) { console.error('mail', (e as Error).message); return false; }
}

// ---- Stripe: zákazník a ceník ----
async function zakaznik(u: { id: string; email: string }) {
  const mam = await rpc<string | null>('srv_zakaznik', { p_uzivatel: u.id, p_zakaznik: null }); if (mam) return mam;
  const c = await S().customers.create({ email: u.email, preferred_locales: ['cs'], metadata: { uzivatel: u.id } }, { idempotencyKey: 'zakaznik-' + u.id });
  return await rpc<string>('srv_zakaznik', { p_uzivatel: u.id, p_zakaznik: c.id });
}
const POLOZKY: { co: string; obdobi: Obdobi | null; castka: number }[] = [
  ...(['zaklad', 'plus'] as Plan[]).flatMap((p) => (['mesic', 'rok'] as Obdobi[]).map((o) => ({ co: p as string, obdobi: o as Obdobi | null, castka: CENY[p][o] as number }))),
  { co: 'svaly', obdobi: null, castka: CENY.svaly },
];
const znacka = (co: string, o: string | null, k: number) => `sklebarna_${co}_${o ?? 'jednou'}_${k}`;
let cenik: Map<string, Stripe.Price> | null = null;
async function ceny() { // chybějící produkty a ceny si založí samo, ručně se ve Stripe nic nenastavuje
  if (cenik) return cenik;
  const klice = POLOZKY.map((x) => znacka(x.co, x.obdobi, x.castka)), M = new Map<string, Stripe.Price>();
  for (const p of (await S().prices.list({ lookup_keys: klice, active: true, limit: 100 })).data) if (p.lookup_key) M.set(p.lookup_key, p);
  for (const x of POLOZKY) {
    const k = znacka(x.co, x.obdobi, x.castka); if (M.has(k)) continue;
    const id = 'sklebarna_' + x.co;
    try { await S().products.create({ id, name: NAZVY[x.co], metadata: { sklebarna: x.co } }); } catch (e) { if ((e as { code?: string }).code !== 'resource_already_exists') throw e; }
    M.set(k, await S().prices.create({ product: id, currency: 'czk', unit_amount: x.castka * 100, tax_behavior: 'inclusive', lookup_key: k, metadata: { co: x.co, obdobi: x.obdobi ?? '' }, ...(x.obdobi ? { recurring: { interval: x.obdobi === 'rok' ? 'year' as const : 'month' as const } } : {}) }, { idempotencyKey: 'cena-' + k }));
  }
  return cenik = M;
}
const produkt = (p: Stripe.Price) => typeof p.product === 'string' ? p.product : p.product.id;
const portaly = new Map<string, string>();
async function portal(zmena: boolean) { // nastavení stránky Stripe pro kartu, faktury a změnu plánu
  const C = await ceny(), P = new Map<string, string[]>();
  for (const x of POLOZKY) if (x.obdobi) { const c = C.get(znacka(x.co, x.obdobi, x.castka))!; P.set(produkt(c), [...(P.get(produkt(c)) ?? []), c.id]); }
  const podpis = `${zmena ? 'zmena' : 'sprava'}-v1-${[...P.values()].flat().sort().join('-')}`.slice(0, 500); if (portaly.has(podpis)) return portaly.get(podpis)!;
  let k = (await S().billingPortal.configurations.list({ active: true, limit: 100 })).data.find((x) => x.metadata?.sklebarna === podpis);
  k ??= await S().billingPortal.configurations.create({
    metadata: { sklebarna: podpis }, business_profile: { headline: 'Šklebárna', privacy_policy_url: PODMINKY + '#osobni-udaje', terms_of_service_url: PODMINKY },
    features: { customer_update: { enabled: true, allowed_updates: ['name', 'address', 'tax_id'] }, invoice_history: { enabled: true }, payment_method_update: { enabled: true }, subscription_cancel: { enabled: true, mode: 'at_period_end' }, ...(zmena ? { subscription_update: { enabled: true, default_allowed_updates: ['price' as const], proration_behavior: 'always_invoice' as const, products: [...P].map(([product, prices]) => ({ product, prices })) } } : {}) },
  });
  portaly.set(podpis, k.id); return k.id;
}

// ---- jediné místo, které rozhoduje o přístupu ----
type Stav = { sub: Stripe.Subscription | null; plan: Plan | null; obdobi: Obdobi | null; konec: number | null; svaly: Stripe.Checkout.Session | null };
const uvazky = (s: Stripe.Subscription) => { const p = s.items.data[0]?.price; return { plan: p?.metadata?.co as Plan, obdobi: p?.metadata?.obdobi as Obdobi }; };
async function srovnej(uzivatel: string, zak: string): Promise<Stav> {
  const [subs, nakupy] = await Promise.all([S().subscriptions.list({ customer: zak, status: 'all', limit: 100 }), S().checkout.sessions.list({ customer: zak, status: 'complete', limit: 100, expand: ['data.payment_intent.latest_charge'] })]);
  const bezi = subs.data.filter((s) => ['active', 'trialing', 'past_due'].includes(s.status) && ['zaklad', 'plus'].includes(uvazky(s).plan)).sort((a, b) => Number(uvazky(b).plan === 'plus') - Number(uvazky(a).plan === 'plus') || b.created - a.created);
  const sub = bezi[0] ?? null, it = sub?.items.data[0], { plan, obdobi } = sub ? uvazky(sub) : { plan: null, obdobi: null };
  const konec = sub ? sub.cancel_at ?? (sub.cancel_at_period_end ? it!.current_period_end : null) : null;
  // dva dny navíc, než banka obnovu strhne; po nezaplacené obnově týden na opravu karty
  const plati = !sub ? null : konec ?? (sub.status === 'past_due' ? it!.current_period_start + 7 * DEN : it!.current_period_end + 2 * DEN);
  const svaly = nakupy.data.find((n) => { const pi = n.payment_intent as Stripe.PaymentIntent | null, ch = pi?.latest_charge as Stripe.Charge | null | undefined; return n.metadata?.co === 'svaly' && n.payment_status === 'paid' && !!ch && !ch.refunded && !ch.disputed; }) ?? null;
  await rpc('srv_zapis_stripe', { p_uzivatel: uzivatel, p_uroven: plan, p_obdobi: obdobi, p_plati_do: iso(plati), p_konci: !!konec, p_od: iso(sub?.start_date), p_svaly: !!svaly, p_svaly_od: iso(svaly?.created) });
  return { sub, plan, obdobi, konec, svaly };
}

// ---- akce z aplikace ----
async function koupit(u: { id: string; email: string }, b: Record<string, unknown>) {
  const co = String(b.plan ?? ''), sv = co === 'svaly', o = sv ? null : String(b.obdobi ?? '') as Obdobi;
  if (!(sv || (['zaklad', 'plus'].includes(co) && ['mesic', 'rok'].includes(o ?? '')))) return chyba(400, 'data');
  const zneni = text(b.zneni, 2000); if (b.souhlas !== true || !zneni) return chyba(400, 'souhlas');
  if (!await rpc<boolean>('srv_pokus', { p_kdo: 'koupit:' + u.id, p_max: 20 })) return chyba(429, 'moc_pokusu');
  const castka = sv ? CENY.svaly : CENY[co as Plan][o!], zak = await zakaznik(u), st = await srovnej(u.id, zak), cena = (await ceny()).get(znacka(co, o, castka))!;
  if (sv ? st.svaly : st.sub && st.plan === co && st.obdobi === o) return chyba(409, 'uz_mas');
  const zapis = (relace: string | null) => rpc('srv_objednavka', { p_uzivatel: u.id, p_email: u.email, p_co: co, p_obdobi: o, p_castka: castka, p_zneni: zneni, p_relace: relace });
  if (!sv && st.sub) { // jedno předplatné už běží: nezakládat druhé, změnit tohle
    if (st.konec) return chyba(409, 'konci');
    const p = await S().billingPortal.sessions.create({ customer: zak, configuration: await portal(true), locale: 'cs', return_url: WEB + '/#/ja', flow_data: { type: 'subscription_update_confirm', subscription_update_confirm: { subscription: st.sub.id, items: [{ id: st.sub.items.data[0].id, price: cena.id, quantity: 1 }] }, after_completion: { type: 'redirect', redirect: { return_url: WEB + '/#/zaplaceno' } } } });
    await zapis(null); return out(200, { url: p.url });
  }
  // rozdělané platby zavřít, ať nejde zaplatit dvakrát ze dvou oken
  for (const x of (await S().checkout.sessions.list({ customer: zak, status: 'open', limit: 20 })).data) await S().checkout.sessions.expire(x.id).catch(() => {});
  const m = { uzivatel: u.id, co, obdobi: o ?? '' };
  const r = await S().checkout.sessions.create({ customer: zak, client_reference_id: u.id, line_items: [{ price: cena.id, quantity: 1 }], locale: 'cs', payment_method_types: ['card'], metadata: m, success_url: WEB + '/#/zaplaceno', cancel_url: `${WEB}/#/koupit/${co}${o ? '/' + o : ''}`, ...(sv ? { mode: 'payment' as const, payment_intent_data: { metadata: m }, invoice_creation: { enabled: true } } : { mode: 'subscription' as const, subscription_data: { metadata: m } }) });
  await zapis(r.id); return out(200, { url: r.url });
}

async function odstoupit(req: Request, u: { id: string; email: string } | null, b: Record<string, unknown>) {
  const co = String(b.co ?? ''), jmeno = text(b.jmeno, 200), email = text(b.email, 254).toLowerCase(), smlouva = text(b.smlouva, 400);
  if (!['predplatne', 'svaly'].includes(co) || !jmeno || !smlouva || !jeMail(email) || b.potvrzeno !== true) return chyba(400, 'data');
  if (!await rpc<boolean>('srv_pokus', { p_kdo: 'odstoupit:' + (u?.id ?? await otiskIp(req)), p_max: 5 }) || (!u && !await rpc<boolean>('srv_pokus', { p_kdo: 'odstoupit:vsichni', p_max: 40 }))) return chyba(429, 'moc_pokusu');
  const prijato = kdy(), cislo = await rpc<number>('srv_odstoupeni', { p_uzivatel: u?.id ?? null, p_co: co, p_jmeno: jmeno, p_email: email, p_smlouva: smlouva });
  let vraceno = 0, hotovo = false; // nejdřív zapsat, pak teprve vracet: když cokoli spadne, žádost nezmizí
  if (u && stripe) try {
    const zak = await rpc<string | null>('srv_zakaznik', { p_uzivatel: u.id, p_zakaznik: null });
    if (zak) {
      const st = await srovnej(u.id, zak), od = co === 'svaly' ? st.svaly?.created : st.sub?.start_date;
      if (od && Date.now() / 1000 < od + 15 * DEN) { // 14 dnů a den navíc, ať se nehádáme o hodiny
        if (co === 'predplatne') await S().subscriptions.cancel(st.sub!.id, { prorate: false, invoice_now: false });
        const P = co === 'svaly' ? [st.svaly!.payment_intent as Stripe.PaymentIntent] : (await S().paymentIntents.list({ customer: zak, created: { gte: od - 3600 }, limit: 100, expand: ['data.latest_charge'] })).data.filter((p) => p.status === 'succeeded' && p.metadata?.co !== 'svaly');
        for (const p of P) { const c = p.latest_charge as Stripe.Charge | null, z = c ? c.amount_captured - c.amount_refunded : 0; if (z > 0) { await S().refunds.create({ payment_intent: p.id, amount: z, reason: 'requested_by_customer' }, { idempotencyKey: `vratka-${p.id}-${z}` }); vraceno += z; } }
        if (!vraceno) throw new Error('nebylo co vrátit'); await rpc('srv_odstoupeno', { p_id: cislo, p_vraceno: Math.round(vraceno / 100) }); hotovo = true; await srovnej(u.id, zak);
      }
    }
  } catch (e) { console.error('odstoupení', cislo, (e as Error).message); }
  const kc = Math.round(vraceno / 100), t = ['Potvrzení o přijetí odstoupení od smlouvy', '', `Číslo: ${cislo}`, `Přijato: ${prijato}`, `Jméno: ${jmeno}`, `E-mail: ${email}`, `Odstupuje od smlouvy: ${smlouva}`, '', hotovo ? `Přístup skončil. Na kartu vracíme ${kc} Kč.` : 'Žádost projdeme ručně a ozveme se na tenhle e-mail.', '', `Provozovatel: ${PROVOZOVATEL}`].join('\n');
  const poslano = await mail(email, 'Šklebárna: potvrzení odstoupení od smlouvy', t);
  if (MAIL_KOMU) await mail(MAIL_KOMU, `${hotovo ? 'Vráceno automaticky' : 'K VYŘÍZENÍ'}: odstoupení č. ${cislo}`, `${t}\n\n${vraceno && !hotovo ? 'Pozor: část peněz už odešla (' + kc + ' Kč), zkontroluj to ve Stripe.' : ''}\nÚčet: ${u ? u.email : 'nepřihlášený člověk, ověř si, že smlouva je jeho'}`, email);
  return out(200, { stav: hotovo ? 'vraceno' : 'rucne', vraceno: kc, mail: poslano, text: t });
}

// ---- zprávy ze Stripe ----
type Objednavka = { email: string; co: string; obdobi: string | null; castka: number; zneni: string; kdy: string };
async function zprava(req: Request, podpis: string) {
  const telo = await req.text(); let e: Stripe.Event; if (!WEBHOOK || !stripe) return out(503, { chyba: 'nenastaveno' });
  try { e = await stripe.webhooks.constructEventAsync(telo, podpis, WEBHOOK, undefined, krypto); } catch { return chyba(400, 'podpis'); }
  const x = e.data.object as { id: string; customer?: string | { id: string } | null; object: string }, zak = typeof x.customer === 'string' ? x.customer : x.customer?.id;
  if (!zak) return out(200, { ok: true });
  const u = await rpc<string | null>('srv_ci_zakaznik', { p_zakaznik: zak }); if (!u) return out(200, { ok: true });
  await srovnej(u, zak); // na pořadí ani opakování zpráv nezáleží, vždycky se čte aktuální stav
  if (e.type === 'checkout.session.completed' && (e.data.object as Stripe.Checkout.Session).payment_status === 'paid') {
    const o = await rpc<Objednavka | null>('srv_potvrdit', { p_relace: x.id, p_ano: true });
    if (o) {
      const ok = await mail(o.email, 'Šklebárna: potvrzení objednávky', ['Díky, máš to. Tohle je potvrzení smlouvy, nech si ho.', '', `Co: ${NAZVY[o.co]}${o.obdobi ? (o.obdobi === 'rok' ? ', na rok' : ', po měsíci') : ', jednou'}`, `Cena: ${o.castka} Kč`, `Objednáno: ${kdy(new Date(o.kdy))}`, '', 'Při objednávce jsi potvrdil/a:', o.zneni, '', `Obchodní podmínky: ${PODMINKY}`, `Do 14 dnů můžeš od smlouvy odstoupit tady: ${WEB}/#/odstoupeni`, ...(o.obdobi ? [`Předplatné zrušíš na stránce Já: ${WEB}/#/ja`] : []), '', `Provozovatel: ${PROVOZOVATEL}`].join('\n'));
      if (!ok) { await rpc('srv_potvrdit', { p_relace: x.id, p_ano: false }); return chyba(500, 'mail'); } // Stripe zprávu zopakuje a e-mail se zkusí znovu
    }
  }
  return out(200, { ok: true });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const podpis = req.headers.get('stripe-signature'); if (req.method === 'POST' && podpis) return await zprava(req, podpis);
    if (req.method === 'GET') return out(200, { prodej: PRODAVA ? { ceny: { zaklad: [CENY.zaklad.mesic, CENY.zaklad.rok], plus: [CENY.plus.mesic, CENY.plus.rok], svaly: CENY.svaly }, podminky: PODMINKY, zkouska: ZKOUSKA } : null, provozovatel: PROVOZOVATEL });
    if (req.method !== 'POST') return chyba(405, 'metoda');
    let b: Record<string, unknown>; try { b = await req.json(); } catch { return chyba(400, 'data'); } if (!b || typeof b !== 'object') return chyba(400, 'data');
    const u = await kdo(req), a = b.akce;
    if (a === 'odstoupit') return await odstoupit(req, u, b);
    if (!u) return chyba(401, 'prihlaseni');
    if (a === 'koupit') return PRODAVA ? await koupit(u, b) : chyba(503, 'neprodava_se');
    if (!stripe) return chyba(503, 'neprodava_se');
    if (!await rpc<boolean>('srv_pokus', { p_kdo: 'platby:' + u.id, p_max: 60 })) return chyba(429, 'moc_pokusu');
    const zak = await rpc<string | null>('srv_zakaznik', { p_uzivatel: u.id, p_zakaznik: null }); if (!zak) return a === 'stav' ? out(200, { ok: true }) : chyba(404, 'nic_nebezi');
    if (a === 'stav') { await srovnej(u.id, zak); return out(200, { ok: true }); }
    if (a === 'spravovat') return out(200, { url: (await S().billingPortal.sessions.create({ customer: zak, configuration: await portal(false), locale: 'cs', return_url: WEB + '/#/ja' })).url });
    if (a === 'zrusit' || a === 'obnovit') {
      const { sub } = await srovnej(u.id, zak); if (!sub) return chyba(404, 'nic_nebezi');
      await S().subscriptions.update(sub.id, a === 'zrusit' || sub.cancel_at_period_end || !sub.cancel_at ? { cancel_at_period_end: a === 'zrusit' } : { cancel_at: '' });
      await srovnej(u.id, zak); return out(200, { ok: true });
    }
    return chyba(400, 'data');
  } catch (e) { console.error((e as Error).message); return chyba(500, 'server'); }
});
