create function public.srv_kod_plati(p_kod text, p_kdo text) returns text language plpgsql security definer set search_path = '' as $$
declare o text := encode(extensions.digest(upper(regexp_replace(p_kod, '[^A-Za-z0-9]', '', 'g')), 'sha256'), 'hex');
begin
  delete from private.pokusy where kdy < now() - interval '1 day';
  if (select count(*) from private.pokusy p where p.kdo = p_kdo and p.kdy > now() - interval '1 hour') >= 10 then return 'moc_pokusu'; end if;
  if exists (select 1 from private.kody k where k.otisk = o and k.zbyva > 0 and (k.plati_do is null or k.plati_do > now())) then return 'ok'; end if;
  insert into private.pokusy(kdo) values (p_kdo); return 'neplatny_kod';
end $$;
create function public.srv_uplatni(p_uzivatel uuid, p_kod text) returns timestamptz language sql security definer set search_path = '' as $$ select private.uplatni(p_uzivatel, p_kod) $$;
revoke all on function public.srv_kod_plati(text, text), public.srv_uplatni(uuid, text) from public, anon, authenticated;
grant execute on function public.srv_kod_plati(text, text), public.srv_uplatni(uuid, text) to service_role;
