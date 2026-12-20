-- Numele e unic și e și ID-ul (20.12.2026). Din „Cătălin" iese ID-ul „catalin": fără
-- diacritice, litere mici, fără spații. Doi jucători nu pot avea același ID, deci nici
-- același nume. Căutarea de prieteni merge după nume (începutul ID-ului), iar prieteniile
-- nu mai cer garaj salvat pe mail (aproape toți jucătorii sunt fără mail).
--   * numele ales explicit (Profil, „Cum te cheamă?"): `seteaza_nume`, care spune dacă e luat
--     și propune altul (Catalin -> Catalin2);
--   * numele venite pe alte drumuri (primul joc online, aplicații vechi): declanșatorul
--     `jucatori_nume_unic` pune singur cifra la coadă, ca regula să țină peste tot;
--   * numele de început („Jucător ABCD") n-au ID;
--   * ID-ul vine mereu din nume: cine avea un ID ales separat (@catalinzzz) îl primește pe cel
--     din nume (@catalin), iar aplicațiile vechi care încă trimit un ID ales nu-l mai pot despărți.

-- „Cătălin Pop" -> „catalinpop" (cel mult 16, fără . sau _ la margini)
create or replace function public.nume_id(p text)
returns text
language sql immutable set search_path = ''
as $$
  select left(btrim(regexp_replace(lower(translate(coalesce(p, ''),
    'ăâîșşțţĂÂÎȘŞȚŢáàäãåéèëêíìïóòöôõúùüûçñýÿÁÀÄÃÅÉÈËÊÍÌÏÓÒÖÔÕÚÙÜÛÇÑÝőűŐŰčćšžđČĆŠŽĐęąłńśźżĘĄŁŃŚŹŻ',
    'aaissttAAISSTTaaaaaeeeeiiiooooouuuucnyyAAAAAEEEEIIIOOOOOUUUUCNYouOUccszdCCSZDealnszzEALNSZZ')), '[^a-z0-9_.]', '', 'g'), '._'), 16)
$$;

create or replace function public.nume_rezervat(v text)
returns boolean
language sql immutable set search_path = ''
as $$ select v ~ '^(frq|admin|administrator|moderator|mod|support|suport|staff|echipa|oficial|official|root|system|sistem|null|undefined)' $$;

create or replace function public.e_nume_implicit(n text)
returns boolean
language sql immutable set search_path = ''
as $$ select coalesce(n, '') ~ '^Jucător [0-9A-F]{4}$' $$;

-- Primul ID liber pornind de la `v` (v, v2, v3...) și cifra folosită (1 = fără cifră).
create or replace function public.id_liber(v text, p_jucator uuid)
returns table (id_public text, n int)
language plpgsql stable security definer set search_path = ''
as $$
declare c text := v; k int := 1;
begin
  while exists (select 1 from public.jucatori j where j.id_public = c and j.id <> p_jucator) loop
    k := k + 1;
    if k > 9999 then return query select null::text, k; return; end if;
    c := left(v, 16 - char_length(k::text)) || k;
  end loop;
  return query select c, k;
end $$;

-- Declanșatorul: după `jucatori_nume_permis` (ordinea alfabetică), deci pe numele deja
-- curățat de cuvintele interzise.
create or replace function public.jucatori_nume_unic()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v text; l record;
begin
  if public.e_nume_implicit(new.nume) then
    -- un nume ascuns (raportat) sau șters: fără ID, ca să nu mai poată fi găsit
    if tg_op = 'UPDATE' and not public.e_nume_implicit(old.nume) then new.id_public := null; end if;
    return new;
  end if;
  -- nimic schimbat: rămâne cum e. Un ID pus altfel decât din nume se reface din nume.
  if tg_op = 'UPDATE' and new.nume is not distinct from old.nume and new.id_public is not distinct from old.id_public
     and new.id_public is not null then return new; end if;
  v := public.nume_id(new.nume);
  if char_length(v) < 3 or public.nume_rezervat(v) then
    if tg_op = 'UPDATE' and new.nume is distinct from old.nume then new.id_public := null; end if;
    return new;
  end if;
  select * into l from public.id_liber(v, new.id);
  if l.id_public is null then return new; end if;
  if l.n > 1 then new.nume := left(new.nume, 16 - char_length(l.n::text)) || l.n; end if;
  new.id_public := l.id_public;
  return new;
end $$;

drop trigger if exists jucatori_nume_unic on public.jucatori;
create trigger jucatori_nume_unic before insert or update of nume, id_public on public.jucatori
  for each row execute function public.jucatori_nume_unic();

-- Numele ales de om: liber, luat (cu o propunere) sau nepermis. Nu schimbă nimic.
create or replace function public.nume_liber(p_jucator uuid, p_nume text)
returns json
language plpgsql stable security definer set search_path = ''
as $$
declare v text := public.nume_id(p_nume); l record; n text := btrim(coalesce(p_nume, ''));
begin
  if char_length(v) < 3 then return json_build_object('liber', false, 'eroare', 'scurt'); end if;
  if public.nume_rezervat(v) then return json_build_object('liber', false, 'eroare', 'rezervat'); end if;
  if exists (select 1 from public.nume_interzise where nume = lower(n)) then return json_build_object('liber', false, 'eroare', 'nume'); end if;
  select * into l from public.id_liber(v, p_jucator);
  if l.n = 1 then return json_build_object('liber', true, 'id_public', l.id_public); end if;
  return json_build_object('liber', false, 'eroare', 'ocupat',
    'sugestie', case when l.id_public is null then null else left(n, 16 - char_length(l.n::text)) || l.n end);
end $$;

create or replace function public.seteaza_nume(p_jucator uuid, p_nume text)
returns json
language plpgsql security definer set search_path = ''
as $$
declare r json; j record;
begin
  r := public.nume_liber(p_jucator, p_nume);
  if not (r->>'liber')::boolean then return r; end if;
  insert into public.jucatori (id, nume) values (p_jucator, public.nume_implicit(p_jucator)) on conflict (id) do nothing;
  update public.jucatori set nume = btrim(p_nume), actualizat = now() where id = p_jucator returning nume, id_public into j;
  -- cuvânt interzis: declanșatorul l-a întors la numele de început
  if public.e_nume_implicit(j.nume) then return json_build_object('liber', false, 'eroare', 'nume'); end if;
  return json_build_object('ok', true, 'nume', j.nume, 'id_public', j.id_public);
exception when unique_violation then
  return json_build_object('liber', false, 'eroare', 'ocupat');
end $$;

-- Căutarea: după începutul numelui (al ID-ului), cel mult 5, cu câte mașini are fiecare.
create or replace function public.cauta_jucatori(p_jucator uuid, p_q text)
returns json
language sql stable security definer set search_path = ''
as $$
  select coalesce(json_agg(x), '[]'::json) from (
    select j.nume, j.id_public, (select count(*) from public.garaje g where g.jucator = j.id) as masini
    from public.jucatori j
    where char_length(public.nume_id(p_q)) >= 3
      and j.id_public like replace(replace(public.nume_id(p_q), '_', '\_'), '%', '\%') || '%'
      and j.id <> p_jucator
    order by (j.id_public = public.nume_id(p_q)) desc, j.activ_la desc nulls last, j.id_public
    limit 5
  ) x
$$;

-- Prieteniile, fără garaj salvat pe mail (înainte: doar între conturi legate).
create or replace function public.prieten_cere(p_jucator uuid, p_cod text, p_max int)
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  v_el uuid;
  r public.prieteni;
begin
  select jucator into v_el from public.invitatii_coduri where cod = upper(trim(p_cod));
  if not found then
    select id into v_el from public.jucatori where id_public = lower(trim(both '@ ' from p_cod));
    if not found then return json_build_object('eroare', 'cod'); end if;
  end if;
  if v_el = p_jucator then return json_build_object('eroare', 'propriu'); end if;
  select * into r from public.prieteni where (de = p_jucator and catre = v_el) or (de = v_el and catre = p_jucator) for update;
  if found then
    if r.stare = 'prieteni' then return json_build_object('eroare', 'deja'); end if;
    if r.de = p_jucator then return json_build_object('eroare', 'trimisa'); end if;
    update public.prieteni set stare = 'prieteni' where de = r.de and catre = r.catre;
    return json_build_object('prieteni', true, 'id', v_el, 'nume', (select nume from public.jucatori where id = v_el));
  end if;
  if (select count(*) from public.prieteni where de = p_jucator or catre = p_jucator) >= p_max then
    return json_build_object('eroare', 'prea multi');
  end if;
  if (select count(*) from public.prieteni where de = p_jucator and stare = 'cerere' and creat > now() - interval '1 hour') >= 20 then
    return json_build_object('eroare', 'prea multe');
  end if;
  insert into public.prieteni (de, catre) values (p_jucator, v_el);
  return json_build_object('cerere', true, 'id', v_el, 'nume', (select nume from public.jucatori where id = v_el));
end;
$$;

create or replace function public.prieten_din_link(p_jucator uuid, p_cod text, p_max int)
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  v_el uuid;
  v_nume text;
  r public.prieteni;
begin
  v_el := public.jucator_din_link(p_cod);
  if v_el is null then return json_build_object('eroare', 'cod'); end if;
  if v_el = p_jucator then return json_build_object('eroare', 'propriu'); end if;
  select nume into v_nume from public.jucatori where id = v_el;
  select * into r from public.prieteni where (de = p_jucator and catre = v_el) or (de = v_el and catre = p_jucator) for update;
  if found then
    if r.stare = 'prieteni' then return json_build_object('eroare', 'deja', 'nume', v_nume); end if;
    update public.prieteni set stare = 'prieteni' where de = r.de and catre = r.catre;
    return json_build_object('prieteni', true, 'id', v_el, 'nume', v_nume);
  end if;
  if (select count(*) from public.prieteni where de = p_jucator or catre = p_jucator) >= p_max
     or (select count(*) from public.prieteni where de = v_el or catre = v_el) >= p_max then
    return json_build_object('eroare', 'prea multi', 'nume', v_nume);
  end if;
  insert into public.prieteni (de, catre, stare) values (v_el, p_jucator, 'prieteni');
  return json_build_object('prieteni', true, 'id', v_el, 'nume', v_nume);
end;
$$;

create or replace function public.prieteni_din_invitatii(p_jucator uuid)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.prieteni (de, catre, stare)
  select i.de, i.invitat, 'prieteni' from public.invitatii i
  where (i.de = p_jucator or i.invitat = p_jucator)
    and not exists (select 1 from public.prieteni p where (p.de = i.de and p.catre = i.invitat) or (p.de = i.invitat and p.catre = i.de))
  on conflict do nothing
$$;

revoke all on function public.nume_id(text), public.nume_rezervat(text), public.e_nume_implicit(text), public.id_liber(text, uuid),
  public.nume_liber(uuid, text), public.seteaza_nume(uuid, text), public.cauta_jucatori(uuid, text) from public, anon, authenticated;
grant execute on function public.nume_liber(uuid, text), public.seteaza_nume(uuid, text), public.cauta_jucatori(uuid, text) to service_role;

-- Aplicațiile vechi (formularul cu ID separat) cheamă încă `seteaza_id_public`: acum ID-ul
-- vine din nume, deci schimbă numele (dacă l-au trimis) și întoarce ID-ul adevărat.
create or replace function public.seteaza_id_public(p_jucator uuid, p_id text, p_nume text)
returns json
language plpgsql security definer set search_path = ''
as $$
declare r json;
begin
  if nullif(btrim(coalesce(p_nume, '')), '') is not null then
    r := public.seteaza_nume(p_jucator, p_nume);
    if r->>'ok' is null then return json_build_object('eroare', coalesce(r->>'eroare', 'ocupat')); end if;
    return r;
  end if;
  return json_build_object('ok', true, 'id_public', (select id_public from public.jucatori where id = p_jucator));
end $$;
revoke all on function public.seteaza_id_public(uuid, text, text) from public, anon, authenticated;
grant execute on function public.seteaza_id_public(uuid, text, text) to service_role;

-- Numele care există: fiecare nume ales primește ID-ul din nume, în ordinea conturilor (cel mai
-- vechi păstrează numele; următorii primesc o cifră: Andrei, Andrei2...). Un ID ales înainte,
-- diferit de nume (@catalinzzz), devine cel din nume (@catalin).
-- Întâi se eliberează toate ID-urile care nu vin din nume, fără declanșator, ca două conturi
-- cu ID-urile inversate (Ion cu @vasile, Vasile cu @ion) să nu primească o cifră degeaba.
alter table public.jucatori disable trigger jucatori_nume_unic;
update public.jucatori set id_public = null
  where id_public is not null and not public.e_nume_implicit(nume) and id_public <> public.nume_id(nume);
alter table public.jucatori enable trigger jucatori_nume_unic;
do $$
declare j record;
begin
  for j in select id from public.jucatori
           where not public.e_nume_implicit(nume) and id_public is null
           order by creat, id loop
    update public.jucatori set nume = nume where id = j.id;
  end loop;
end $$;
