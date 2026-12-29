create table public.nastavby (
  uzivatel uuid not null references auth.users(id) on delete cascade,
  nastavba text not null check (nastavba in ('svaly')),
  plati_do timestamptz,
  zdroj text not null default 'kod',
  zmeneno timestamptz not null default now(),
  primary key (uzivatel, nastavba)
);
alter table public.nastavby enable row level security;
revoke all on public.nastavby from anon, authenticated;
grant select on public.nastavby to authenticated;
create policy "vlastni nastavby cist" on public.nastavby for select to authenticated using (uzivatel = (select auth.uid()));

alter table private.kody add column nastavba text check (nastavba in ('svaly'));
comment on column private.kody.nastavba is 'null = kód odemyká členství, jinak jen uvedenou nástavbu';

create function private.ma_nastavbu(p text) returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.nastavby n where n.uzivatel = (select auth.uid()) and n.nastavba = p and (n.plati_do is null or n.plati_do > now()))
$$;
revoke all on function private.ma_nastavbu(text) from public;
grant execute on function private.ma_nastavbu(text) to anon, authenticated;
