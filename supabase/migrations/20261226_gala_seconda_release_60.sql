-- 26/12: 1a release (50 euro) esaurita, aperta la 2a release a 60 euro con lo stesso link di Posto Riservato.
-- Ogni richiesta ricorda con quale release è arrivata, così il pannello distingue 50 e 60 euro.
alter table public.gala_richieste add column if not exists release smallint;
update public.gala_richieste set release = 1 where tipo = 'release' and release is null;

update public.gala_config set valore = '60' where chiave = 'prezzo_release_2';
update public.gala_config set valore = '2'  where chiave = 'release_attiva';

create or replace function public.gala_richiesta_release(p_nome text, p_cognome text, p_email text, p_telefono text, p_nascita date, p_instagram text, p_termini boolean)
returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_tel text := mv_norm_tel(p_telefono);
  v_email text := lower(trim(coalesce(p_email,'')));
  v_rel text := (select valore from gala_config where chiave='release_attiva');
  v_link text := (select valore from gala_config where chiave='link_release');
  v_prezzo int := (select valore from gala_config where chiave='prezzo_release_'||v_rel)::int;
begin
  if coalesce(p_termini,false) is not true then return jsonb_build_object('errore','termini'); end if;
  if char_length(trim(coalesce(p_nome,''))) = 0 or char_length(trim(coalesce(p_cognome,''))) = 0
     or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_tel) < 9 or p_nascita is null then
    return jsonb_build_object('errore','dati');
  end if;
  if p_nascita > date '2008-12-31' then return jsonb_build_object('errore','eta'); end if;
  if (select count(*) from gala_richieste where tipo='release'
        and created_at > now() - interval '1 minute') >= 20 then
    return jsonb_build_object('errore','troppi');
  end if;
  if (select count(*) from gala_richieste where tipo='release'
        and (mv_norm_tel(telefono)=v_tel or lower(email)=v_email)
        and created_at > now() - interval '1 day') < 3 then
    insert into gala_richieste(tipo, nome, cognome, email, telefono, data_nascita, instagram, termini_accettati, release)
    values ('release', left(trim(p_nome),80), left(trim(p_cognome),80), left(v_email,160), left(trim(p_telefono),30),
            p_nascita, nullif(left(trim(coalesce(p_instagram,'')),60),''), true, v_rel::smallint);
  end if;
  return jsonb_build_object('ok', true, 'release', v_rel::int, 'prezzo', v_prezzo, 'link', v_link);
end $function$;
