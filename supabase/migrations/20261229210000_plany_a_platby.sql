/* Plány Základ a Plus, platby přes Stripe. Kód a placené předplatné můžou běžet vedle sebe. */
alter table public.clenstvi
  add column uroven text not null default 'plus' check (uroven in ('zaklad','plus')),
  add column obdobi text check (obdobi in ('mesic','rok')),
  add column konci boolean not null default false,
  add column od timestamptz not null default now(),
  add constraint clenstvi_zdroj_check check (zdroj in ('kod','stripe')),
  drop constraint clenstvi_pkey,
  add primary key (id, zdroj);
alter table public.nastavby
  add column od timestamptz not null default now(),
  add constraint nastavby_zdroj_check check (zdroj in ('kod','stripe')),
  drop constraint nastavby_pkey,
  add primary key (uzivatel, nastavba, zdroj);
alter table private.kody add column uroven text not null default 'plus' check (uroven in ('zaklad','plus'));
alter table public.profily add column programy jsonb not null default '{}'::jsonb check (jsonb_typeof(programy) = 'object' and length(programy::text) < 2000);
grant update (programy) on public.profily to authenticated;

/* co je v kterém plánu; skupina "oblicej" je tejpování na obličej */
alter table public.lekce add column plan text;
update public.lekce set plan = case when sekce = 'svaly' then 'svaly' when skupina in ('joga','celist','lymfa','rano','ocima','priprava','guasha') then 'zaklad' else 'plus' end;
alter table public.lekce alter column plan set not null, add constraint lekce_plan_check check (plan in ('zaklad','plus','svaly'));

create or replace function private.ma_plan(p text) returns boolean language sql stable security definer set search_path to '' as $f$
  select exists (select 1 from public.clenstvi c where c.id = (select auth.uid()) and (c.plati_do is null or c.plati_do > now()) and (c.uroven = 'plus' or c.uroven = p))
$f$;
revoke all on function private.ma_plan(text) from public;
grant execute on function private.ma_plan(text) to anon, authenticated;

drop policy "obsah zdarma nebo pro cleny" on public.lekce_obsah;
create policy "obsah zdarma nebo podle planu" on public.lekce_obsah for select to anon, authenticated using (
  exists (select 1 from public.lekce l where l.id = lekce_obsah.id and (l.zdarma or case l.plan
    when 'svaly' then (select private.ma_nastavbu('svaly'))
    when 'zaklad' then (select private.ma_plan('zaklad'))
    when 'plus' then (select private.ma_plan('plus'))
    else false end)));
drop function private.je_clen();

create or replace function private.uplatni(p_uzivatel uuid, p_kod text) returns timestamptz language plpgsql security definer set search_path to '' as $f$
declare k private.kody; o text := encode(extensions.digest(upper(regexp_replace(p_kod, '[^A-Za-z0-9]', '', 'g')), 'sha256'), 'hex'); d timestamptz; c public.clenstvi; n public.nastavby; mam boolean;
begin
  select * into k from private.kody where otisk = o for update;
  if not found or (k.plati_do is not null and k.plati_do < now()) then raise exception 'neplatny_kod' using errcode = 'P0001'; end if;
  if exists (select 1 from private.uplatneno u where u.otisk = o and u.uzivatel = p_uzivatel) then
    if k.nastavba is null then select plati_do into d from public.clenstvi where id = p_uzivatel and zdroj = 'kod';
    else select plati_do into d from public.nastavby where uzivatel = p_uzivatel and nastavba = k.nastavba and zdroj = 'kod'; end if;
    return d; end if;
  if k.zbyva < 1 then raise exception 'neplatny_kod' using errcode = 'P0001'; end if;
  update private.kody set zbyva = zbyva - 1 where otisk = o;
  insert into private.uplatneno(otisk, uzivatel) values (o, p_uzivatel);
  if k.nastavba is not null then
    select * into n from public.nastavby where uzivatel = p_uzivatel and nastavba = k.nastavba and zdroj = 'kod';
    if found and n.plati_do is null then return null; end if;
    d := case when k.dny is null then null else greatest(coalesce(n.plati_do, now()), now()) + make_interval(days => k.dny) end;
    insert into public.nastavby(uzivatel, nastavba, plati_do, zdroj, zmeneno) values (p_uzivatel, k.nastavba, d, 'kod', now())
      on conflict (uzivatel, nastavba, zdroj) do update set plati_do = excluded.plati_do, zmeneno = now();
    return d;
  end if;
  select * into c from public.clenstvi where id = p_uzivatel and zdroj = 'kod'; mam := found;
  if mam and c.plati_do is null and (c.uroven = 'plus' or k.uroven = 'zaklad') then return null; end if;
  d := case when k.dny is null then null else greatest(coalesce(c.plati_do, now()), now()) + make_interval(days => k.dny) end;
  insert into public.clenstvi(id, uroven, plati_do, zdroj, zmeneno) values (p_uzivatel, k.uroven, d, 'kod', now())
    on conflict (id, zdroj) do update set plati_do = excluded.plati_do, uroven = case when public.clenstvi.uroven = 'plus' and public.clenstvi.plati_do > now() then 'plus' else excluded.uroven end, zmeneno = now();
  return d;
end $f$;

/* platby: vidí je jen server */
create table private.zakaznici (uzivatel uuid primary key references auth.users(id) on delete cascade, zakaznik text not null unique, kdy timestamptz not null default now());
create table private.objednavky (id bigint generated always as identity primary key, uzivatel uuid references auth.users(id) on delete set null, email text not null, co text not null check (co in ('zaklad','plus','svaly')), obdobi text check (obdobi in ('mesic','rok')), castka integer not null, zneni text not null, relace text unique, stav text not null default 'zalozena' check (stav in ('zalozena','zaplacena','vracena')), potvrzeno boolean not null default false, kdy timestamptz not null default now());
create index objednavky_uzivatel on private.objednavky(uzivatel);
create table private.odstoupeni (id bigint generated always as identity primary key, uzivatel uuid references auth.users(id) on delete set null, co text not null check (co in ('predplatne','svaly')), jmeno text not null, email text not null, smlouva text not null, stav text not null check (stav in ('vraceno','rucne')), vraceno integer not null default 0, kdy timestamptz not null default now());
create index odstoupeni_uzivatel on private.odstoupeni(uzivatel);
alter table private.zakaznici enable row level security;
alter table private.objednavky enable row level security;
alter table private.odstoupeni enable row level security;
revoke all on private.zakaznici, private.objednavky, private.odstoupeni from anon, authenticated, public;
