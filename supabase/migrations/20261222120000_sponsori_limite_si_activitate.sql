-- 1. Ora ultimei activități (activ_la) nu mai e publică. Clasamentele citesc cu
-- drepturile jucătorului doar id și nume; restul coloanelor rămân la server.
revoke select on public.jucatori from public, anon, authenticated;
grant select (id, nume) on public.jucatori to anon, authenticated;

-- 2. Cifrele sponsorilor nu mai pot fi umflate de cineva care trimite cereri singur.
-- Adună p_cat la contorul cheii și spune cât din el încape sub prag (0 = nimic).
-- Atomic, ca cerere_permisa; o folosesc doar funcțiile de pe server.
create function public.limita_ramasa(p_cheie text, p_cat int, p_max int, p_secunde int)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_n int;
begin
  if p_cat <= 0 then return 0; end if;
  insert into public.limite_cereri as l (cheie, inceput, n) values (p_cheie, now(), p_cat)
  on conflict (cheie) do update set
    n = case when l.inceput < now() - make_interval(secs => p_secunde) then p_cat else least(l.n::bigint + p_cat, 1000000000)::int end,
    inceput = case when l.inceput < now() - make_interval(secs => p_secunde) then now() else l.inceput end
  returning l.n into v_n;
  return greatest(0, least(p_cat, p_max - (v_n - p_cat)));
end;
$$;
revoke all on function public.limita_ramasa(text, int, int, int) from public, anon, authenticated;
grant execute on function public.limita_ramasa(text, int, int, int) to service_role;

-- Aceeași cerere ca înainte: [{ s, l, a, c }], fără cont. Pragurile sunt pe adresă și
-- largi, pentru că mai mulți oameni pot avea aceeași adresă (Wi-Fi la eveniment, 4G):
--   300 de cereri în 10 minute; 2000 de afișări și 100 de atingeri pe zi la un sponsor.
-- Un loc apare o singură dată într-o cerere. Peste prag nu dă eroare, doar nu numără.
create or replace function public.noteaza_sponsori(p_cifre jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  x record;
  v_zi date := (now() at time zone 'Europe/Bucharest')::date;
  v_h json := nullif(current_setting('request.headers', true), '')::json;
  v_adresa text;
  v_a int;
  v_c int;
begin
  if p_cifre is null or jsonb_typeof(p_cifre) <> 'array' then return; end if;
  -- cf-connecting-ip o pune Cloudflare; începutul lui x-forwarded-for îl poate scrie oricine
  v_adresa := coalesce(nullif(trim(v_h ->> 'cf-connecting-ip'), ''), nullif(trim(split_part(v_h ->> 'x-forwarded-for', ',', 1)), ''), 'necunoscuta');
  -- în tabel ajunge amprenta adresei, nu adresa
  v_adresa := md5(v_adresa || ':' || v_zi::text);
  if public.limita_ramasa('sponsori:' || v_adresa, 1, 300, 600) = 0 then return; end if;
  -- contoarele nu stau mai mult de o zi
  if random() < 0.02 then delete from public.limite_cereri where inceput < now() - interval '1 day'; end if;

  for x in
    select e ->> 's' as s, e ->> 'l' as l,
      max(case when jsonb_typeof(e -> 'a') = 'number' then least(greatest((e ->> 'a')::numeric, 0), 50) else 0 end)::int as a,
      max(case when jsonb_typeof(e -> 'c') = 'number' then least(greatest((e ->> 'c')::numeric, 0), 10) else 0 end)::int as c
    from (select e from jsonb_array_elements(p_cifre) as t(e) limit 40) as q
    where e ->> 'l' ~ '^[a-z-]{2,20}$' and exists (select 1 from public.sponsori sp where sp.id = e ->> 's')
    group by 1, 2 order by 1, 2
  loop
    v_a := public.limita_ramasa('sponsori-a:' || x.s || ':' || v_adresa, x.a, 2000, 86400);
    v_c := public.limita_ramasa('sponsori-c:' || x.s || ':' || v_adresa, x.c, 100, 86400);
    if v_a + v_c = 0 then continue; end if;
    insert into public.sponsori_cifre (sponsor, loc, zi, afisari, clicuri) values (x.s, x.l, v_zi, v_a, v_c)
    on conflict (sponsor, loc, zi) do update set afisari = public.sponsori_cifre.afisari + excluded.afisari, clicuri = public.sponsori_cifre.clicuri + excluded.clicuri;
  end loop;
end;
$$;
revoke all on function public.noteaza_sponsori(jsonb) from public;
grant execute on function public.noteaza_sponsori(jsonb) to anon, authenticated;
