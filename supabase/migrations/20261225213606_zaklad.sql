create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated, anon;

create table public.profily (
  id uuid primary key references auth.users(id) on delete cascade,
  vytvoreno timestamptz not null default now(),
  plan_den int not null default 0 check (plan_den between 0 and 100000)
);
create table public.clenstvi (
  id uuid primary key references auth.users(id) on delete cascade,
  plati_do timestamptz,
  zdroj text not null default 'kod',
  zmeneno timestamptz not null default now()
);
comment on column public.clenstvi.plati_do is 'null = bez omezení';

create table public.lekce (
  id text primary key,
  sekce text not null check (sekce in ('oblicej','tejpovani','svaly')),
  skupina text not null,
  poradi int not null,
  nazev text not null,
  podtitul text,
  zdarma boolean not null default false,
  delka int not null default 0
);
create table public.lekce_obsah (
  id text primary key references public.lekce(id) on delete cascade,
  data jsonb not null
);
create table public.pokrok (
  uzivatel uuid not null default auth.uid() references auth.users(id) on delete cascade,
  den date not null,
  sekundy int not null default 0 check (sekundy between 0 and 86400),
  kroky int not null default 0 check (kroky between 0 and 2000),
  plan int not null default 0 check (plan between 0 and 100),
  primary key (uzivatel, den)
);
create table public.kviz (
  uzivatel uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sval text not null references public.lekce(id) on delete cascade,
  spravne int not null default 0 check (spravne >= 0),
  spatne int not null default 0 check (spatne >= 0),
  naposled timestamptz not null default now(),
  primary key (uzivatel, sval)
);
create index kviz_sval on public.kviz(sval);

create table private.kody (
  otisk text primary key,
  popis text,
  dny int,
  zbyva int not null default 1 check (zbyva >= 0),
  plati_do timestamptz
);
create table private.uplatneno (
  otisk text not null references private.kody(otisk) on delete cascade,
  uzivatel uuid not null references auth.users(id) on delete cascade,
  kdy timestamptz not null default now(),
  primary key (otisk, uzivatel)
);
create index uplatneno_uzivatel on private.uplatneno(uzivatel);
create table private.pokusy (kdo text not null, kdy timestamptz not null default now());
create index pokusy_kdo on private.pokusy(kdo, kdy);

create function private.je_clen() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.clenstvi c where c.id = (select auth.uid()) and (c.plati_do is null or c.plati_do > now()))
$$;
revoke all on function private.je_clen() from public;
grant execute on function private.je_clen() to authenticated, anon;

create function private.novy_uzivatel() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into public.profily(id) values (new.id) on conflict do nothing; return new; end $$;
revoke all on function private.novy_uzivatel() from public, anon, authenticated;
create trigger novy_uzivatel after insert on auth.users for each row execute function private.novy_uzivatel();

/* uplatnění kódu: jediná cesta, jak si člověk může zapnout členství sám. Aktuální znění je v pozdější migraci. */
create function private.uplatni(p_uzivatel uuid, p_kod text) returns timestamptz language plpgsql security definer set search_path = '' as $$ begin return null; end $$;
revoke all on function private.uplatni(uuid, text) from public, anon, authenticated;

create function public.uplatnit_kod(kod text) returns timestamptz language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'neprihlaseny' using errcode = '42501'; end if;
  if (select count(*) from private.pokusy p where p.kdo = u::text and p.kdy > now() - interval '1 hour') >= 10 then raise exception 'moc_pokusu' using errcode = 'P0001'; end if;
  begin
    return private.uplatni(u, kod);
  exception when sqlstate 'P0001' then
    insert into private.pokusy(kdo) values (u::text);
    return 'epoch'::timestamptz; /* 1970 = kód neplatí; výjimka by zrušila i zápis pokusu */
  end;
end $$;
revoke all on function public.uplatnit_kod(text) from public, anon;
grant execute on function public.uplatnit_kod(text) to authenticated;

alter table public.profily enable row level security;
alter table public.clenstvi enable row level security;
alter table public.lekce enable row level security;
alter table public.lekce_obsah enable row level security;
alter table public.pokrok enable row level security;
alter table public.kviz enable row level security;
alter table private.kody enable row level security;
alter table private.uplatneno enable row level security;
alter table private.pokusy enable row level security;

revoke all on public.profily, public.clenstvi, public.lekce, public.lekce_obsah, public.pokrok, public.kviz from anon, authenticated;
grant select on public.lekce, public.lekce_obsah to anon, authenticated;
grant select on public.profily, public.clenstvi to authenticated;
grant update (plan_den) on public.profily to authenticated;
grant select, insert, update, delete on public.pokrok, public.kviz to authenticated;
grant all on public.profily, public.clenstvi, public.lekce, public.lekce_obsah, public.pokrok, public.kviz to service_role;

create policy "katalog vidi kazdy" on public.lekce for select to anon, authenticated using (true);
create policy "obsah zdarma nebo pro cleny" on public.lekce_obsah for select to anon, authenticated
  using (exists (select 1 from public.lekce l where l.id = lekce_obsah.id and l.zdarma) or (select private.je_clen()));
create policy "vlastni profil cist" on public.profily for select to authenticated using (id = (select auth.uid()));
create policy "vlastni profil menit" on public.profily for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "vlastni clenstvi cist" on public.clenstvi for select to authenticated using (id = (select auth.uid()));
create policy "vlastni pokrok" on public.pokrok for all to authenticated using (uzivatel = (select auth.uid())) with check (uzivatel = (select auth.uid()));
create policy "vlastni kviz" on public.kviz for all to authenticated using (uzivatel = (select auth.uid())) with check (uzivatel = (select auth.uid()));
