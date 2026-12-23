-- Maga Gala: verifica community per il biglietto a 45 € e richieste info alloggi.
-- Applicata il 12/12/2026 come migrazione "gala_community_e_alloggi".
-- gala_config: link di Posto Riservato (community e release) e prezzi delle release,
--   non leggibile da anon: li restituisce solo gala_verifica_community.
-- gala_richieste: tipo 'community' (scritta solo dalla funzione) o 'alloggi' (insert pubblico).
-- gala_verifica_community: controlla email/telefono tra clienti_magaparty (n_feste >= 1)
--   e gli ingressi usati (pagamenti_contanti, marea, battigia, tardeo, ultima_onda);
--   massimo 5 tentativi l'ora per telefono e 40 al minuto in totale.
-- Per cambiare release, prezzi o link (fuori dal repository):
--   update gala_config set valore = '2' where chiave = 'release_attiva';
--   update gala_config set valore = 'https://...' where chiave in ('link_community','link_release');

create table public.gala_config (
  chiave text primary key,
  valore text
);
alter table public.gala_config enable row level security;
revoke all on public.gala_config from anon, authenticated;
insert into public.gala_config(chiave, valore) values
  ('link_community', null),
  ('release_attiva', '1'),
  ('prezzo_release_1', null),  -- i prezzi si impostano a mano, fuori dal repository (è pubblico)
  ('prezzo_release_2', null),
  ('prezzo_release_3', null),
  ('link_release', null);

create table public.gala_richieste (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('community','alloggi')),
  nome text not null check (char_length(nome) between 1 and 80),
  cognome text not null check (char_length(cognome) between 1 and 80),
  email text not null check (char_length(email) between 5 and 160),
  telefono text not null check (char_length(telefono) between 6 and 30),
  data_nascita date,
  instagram text check (instagram is null or char_length(instagram) <= 60),
  numero_persone int check (numero_persone is null or numero_persone between 1 and 20),
  note text check (note is null or char_length(note) <= 600),
  community boolean,
  termini_accettati boolean not null default false,
  stato text not null default 'nuova',
  created_at timestamptz not null default now()
);
alter table public.gala_richieste enable row level security;
create index gala_richieste_tel_idx on public.gala_richieste (telefono, created_at);

create policy "pubblico chiede info alloggi gala" on public.gala_richieste
  for insert to anon, authenticated
  with check (tipo = 'alloggi' and community is null and stato = 'nuova' and termini_accettati = true);
create policy "staff legge richieste gala" on public.gala_richieste
  for select to authenticated
  using (ruolo_utente() = any (array['ingresso','admin','superadmin']));
create policy "staff aggiorna richieste gala" on public.gala_richieste
  for update to authenticated
  using (ruolo_utente() = any (array['admin','superadmin']))
  with check (ruolo_utente() = any (array['admin','superadmin']));
grant insert on public.gala_richieste to anon, authenticated;
grant select, update on public.gala_richieste to authenticated;

create or replace function public.mv_norm_tel(t text) returns text
language sql immutable set search_path = public as $$
  select right(regexp_replace(coalesce(t,''), '\D', '', 'g'), 10)
$$;

create or replace function public.gala_verifica_community(
  p_nome text, p_cognome text, p_email text, p_telefono text,
  p_nascita date, p_instagram text, p_termini boolean
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_tel text := mv_norm_tel(p_telefono);
  v_email text := lower(trim(coalesce(p_email,'')));
  v_ok boolean;
  v_rel text;
begin
  if coalesce(p_termini,false) is not true then
    return jsonb_build_object('errore','termini');
  end if;
  if char_length(trim(coalesce(p_nome,''))) = 0 or char_length(trim(coalesce(p_cognome,''))) = 0
     or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_tel) < 9 or p_nascita is null then
    return jsonb_build_object('errore','dati');
  end if;
  if p_nascita > date '2008-12-31' then
    return jsonb_build_object('errore','eta');
  end if;
  if (select count(*) from gala_richieste where tipo='community' and mv_norm_tel(telefono)=v_tel
        and created_at > now() - interval '1 hour') >= 5
     or (select count(*) from gala_richieste where tipo='community'
        and created_at > now() - interval '1 minute') >= 40 then
    return jsonb_build_object('errore','troppi');
  end if;

  v_ok := exists (select 1 from clienti_magaparty where coalesce(n_feste,0) >= 1
                    and ((telefono is not null and mv_norm_tel(telefono) = v_tel)
                      or (email is not null and lower(trim(email)) = v_email)))
       or exists (select 1 from pagamenti_contanti where stato='usato'
                    and (mv_norm_tel(telefono) = v_tel or lower(trim(email)) = v_email))
       or exists (select 1 from marea_prenotazioni where stato='usato'
                    and (mv_norm_tel(telefono) = v_tel or lower(trim(email)) = v_email))
       or exists (select 1 from battigia_prenotazioni where stato='usato'
                    and (mv_norm_tel(telefono) = v_tel or lower(trim(email)) = v_email))
       or exists (select 1 from tardeo_prenotazioni where stato='usato'
                    and (mv_norm_tel(telefono) = v_tel or lower(trim(email)) = v_email))
       or exists (select 1 from ultima_onda_prenotazioni where stato='usato'
                    and (mv_norm_tel(telefono) = v_tel or lower(trim(email)) = v_email));

  insert into gala_richieste(tipo, nome, cognome, email, telefono, data_nascita, instagram, community, termini_accettati)
  values ('community', left(trim(p_nome),80), left(trim(p_cognome),80), left(v_email,160), left(trim(p_telefono),30),
          p_nascita, nullif(left(trim(coalesce(p_instagram,'')),60),''), v_ok, true);

  if v_ok then
    return jsonb_build_object('community', true,
      'link', (select valore from gala_config where chiave='link_community'));
  end if;
  v_rel := (select valore from gala_config where chiave='release_attiva');
  return jsonb_build_object('community', false,
    'release', v_rel::int,
    'prezzo', (select valore from gala_config where chiave='prezzo_release_'||v_rel)::int,
    'link', (select valore from gala_config where chiave='link_release'));
end $$;

revoke all on function public.gala_verifica_community(text,text,text,text,date,text,boolean) from public;
grant execute on function public.gala_verifica_community(text,text,text,text,date,text,boolean) to anon, authenticated;
revoke all on function public.mv_norm_tel(text) from public, anon;
