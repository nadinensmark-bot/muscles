/* Funkce pro server plateb. Volat je smí jen tajný klíč serveru, z prohlížeče nejdou. */
create or replace function public.srv_pokus(p_kdo text, p_max integer) returns boolean language plpgsql security definer set search_path to '' as $f$
begin
  delete from private.pokusy where kdy < now() - interval '1 day';
  if (select count(*) from private.pokusy p where p.kdo = p_kdo and p.kdy > now() - interval '1 hour') >= p_max then return false; end if;
  insert into private.pokusy(kdo) values (p_kdo); return true;
end $f$;
create or replace function public.srv_zakaznik(p_uzivatel uuid, p_zakaznik text) returns text language plpgsql security definer set search_path to '' as $f$
begin
  if p_zakaznik is not null then insert into private.zakaznici(uzivatel, zakaznik) values (p_uzivatel, p_zakaznik) on conflict (uzivatel) do nothing; end if;
  return (select z.zakaznik from private.zakaznici z where z.uzivatel = p_uzivatel);
end $f$;
create or replace function public.srv_ci_zakaznik(p_zakaznik text) returns uuid language sql stable security definer set search_path to '' as $f$ select z.uzivatel from private.zakaznici z where z.zakaznik = p_zakaznik $f$;
create or replace function public.srv_objednavka(p_uzivatel uuid, p_email text, p_co text, p_obdobi text, p_castka integer, p_zneni text, p_relace text) returns void language sql security definer set search_path to '' as $f$
  insert into private.objednavky(uzivatel, email, co, obdobi, castka, zneni, relace) values (p_uzivatel, p_email, p_co, p_obdobi, p_castka, p_zneni, p_relace) $f$;
/* vrátí objednávku jen poprvé, ať potvrzení nechodí dvakrát; p_ano = false ho uvolní pro další pokus */
create or replace function public.srv_potvrdit(p_relace text, p_ano boolean) returns jsonb language plpgsql security definer set search_path to '' as $f$
declare o private.objednavky;
begin
  update private.objednavky set stav = case when stav = 'zalozena' then 'zaplacena' else stav end, potvrzeno = p_ano where relace = p_relace and potvrzeno = not p_ano returning * into o;
  if not found or not p_ano then return null; end if;
  return jsonb_build_object('email', o.email, 'co', o.co, 'obdobi', o.obdobi, 'castka', o.castka, 'zneni', o.zneni, 'kdy', o.kdy);
end $f$;
/* zapíše stav přečtený ze Stripe; členství na kód nechává být */
create or replace function public.srv_zapis_stripe(p_uzivatel uuid, p_uroven text, p_obdobi text, p_plati_do timestamptz, p_konci boolean, p_od timestamptz, p_svaly boolean, p_svaly_od timestamptz) returns void language plpgsql security definer set search_path to '' as $f$
begin
  if p_uroven is null then delete from public.clenstvi where id = p_uzivatel and zdroj = 'stripe';
  elsif p_plati_do is null then raise exception 'chybi_konec';
  else insert into public.clenstvi(id, zdroj, uroven, obdobi, plati_do, konci, od, zmeneno) values (p_uzivatel, 'stripe', p_uroven, p_obdobi, p_plati_do, p_konci, coalesce(p_od, now()), now())
    on conflict (id, zdroj) do update set uroven = excluded.uroven, obdobi = excluded.obdobi, plati_do = excluded.plati_do, konci = excluded.konci, od = excluded.od, zmeneno = now(); end if;
  if p_svaly then insert into public.nastavby(uzivatel, nastavba, zdroj, plati_do, od, zmeneno) values (p_uzivatel, 'svaly', 'stripe', null, coalesce(p_svaly_od, now()), now()) on conflict (uzivatel, nastavba, zdroj) do nothing;
  else delete from public.nastavby where uzivatel = p_uzivatel and nastavba = 'svaly' and zdroj = 'stripe'; end if;
end $f$;
create or replace function public.srv_odstoupeni(p_uzivatel uuid, p_co text, p_jmeno text, p_email text, p_smlouva text) returns bigint language sql security definer set search_path to '' as $f$
  insert into private.odstoupeni(uzivatel, co, jmeno, email, smlouva, stav) values (p_uzivatel, p_co, p_jmeno, p_email, p_smlouva, 'rucne') returning id $f$;
create or replace function public.srv_odstoupeno(p_id bigint, p_vraceno integer) returns void language sql security definer set search_path to '' as $f$ update private.odstoupeni set stav = 'vraceno', vraceno = p_vraceno where id = p_id $f$;
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'srv\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f); execute format('grant execute on function %s to service_role', f); end loop; end $$;
