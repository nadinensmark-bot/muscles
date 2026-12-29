// Registrace s pozvánkovým kódem: založí ověřený účet a rovnou zapne členství.
// Bez platného kódu účet nevznikne, proto funkce nevyžaduje přihlášení (verify_jwt = false).
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const out = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const tajny = () => { try { const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '')?.default; if (k) return k as string; } catch { /* starší projekt */ } return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!; };

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return out(405, { chyba: 'metoda' });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return out(400, { chyba: 'data' }); }
  const email = String(b.email ?? '').trim().toLowerCase(), heslo = String(b.heslo ?? ''), kod = String(b.kod ?? '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return out(400, { chyba: 'email' });
  if (heslo.length < 10 || heslo.length > 72) return out(400, { chyba: 'heslo' });
  if (!kod || kod.length > 64) return out(400, { chyba: 'neplatny_kod' });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, tajny(), { auth: { persistSession: false, autoRefreshToken: false } });
  const ip = (req.headers.get('x-forwarded-for') ?? 'neznama').split(',')[0].trim();
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('fj:' + ip));
  const kdo = 'ip:' + [...new Uint8Array(h)].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
  const { data: stav, error: e0 } = await db.rpc('srv_kod_plati', { p_kod: kod, p_kdo: kdo });
  if (e0) { console.error(e0.message); return out(500, { chyba: 'server' }); }
  if (stav !== 'ok') return out(stav === 'moc_pokusu' ? 429 : 400, { chyba: stav });
  const { data, error } = await db.auth.admin.createUser({ email, password: heslo, email_confirm: true });
  if (error || !data.user) {
    const c = (error as { code?: string } | null)?.code ?? '';
    if (c === 'email_exists' || c === 'user_already_exists') return out(409, { chyba: 'existuje' });
    if (c === 'weak_password') return out(400, { chyba: 'heslo' });
    console.error(c, error?.message); return out(500, { chyba: 'server' });
  }
  const { error: e2 } = await db.rpc('srv_uplatni', { p_uzivatel: data.user.id, p_kod: kod });
  if (e2) { await db.auth.admin.deleteUser(data.user.id); return out(400, { chyba: 'neplatny_kod' }); }
  return out(200, { ok: true });
});
