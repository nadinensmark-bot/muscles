// Smaže účet přihlášeného člověka i všechna jeho data (kaskádou). Nejdřív ukončí předplatné, ať se z karty dál nic nestrhává.
// Token ověřuje sama funkce přes auth.getUser.
import Stripe from 'npm:stripe@22.6.2';
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const out = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const tajny = () => { try { const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '')?.default; if (k) return k as string; } catch { /* starší projekt */ } return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!; };

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return out(405, { chyba: 'metoda' });
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!jwt) return out(401, { chyba: 'prihlaseni' });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, tajny(), { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db.auth.getUser(jwt);
  if (error || !data.user) return out(401, { chyba: 'prihlaseni' });
  try {
    const { data: zak, error: e1 } = await db.rpc('srv_zakaznik', { p_uzivatel: data.user.id, p_zakaznik: null }); if (e1) throw new Error(e1.message);
    if (zak) {
      const klic = Deno.env.get('STRIPE_SECRET_KEY'); if (!klic) throw new Error('chybí STRIPE_SECRET_KEY, předplatné by běželo dál');
      const s = new Stripe(klic, { httpClient: Stripe.createFetchHttpClient(), maxNetworkRetries: 2 });
      for (const x of (await s.checkout.sessions.list({ customer: zak, status: 'open', limit: 20 })).data) await s.checkout.sessions.expire(x.id).catch(() => {});
      for (const x of (await s.subscriptions.list({ customer: zak, status: 'all', limit: 100 })).data) if (!['canceled', 'incomplete_expired'].includes(x.status)) await s.subscriptions.cancel(x.id, { prorate: false, invoice_now: false });
    }
    const { error: e2 } = await db.auth.admin.deleteUser(data.user.id); if (e2) throw new Error(e2.message);
  } catch (e) { console.error((e as Error).message); return out(500, { chyba: 'server' }); }
  return out(200, { ok: true });
});
