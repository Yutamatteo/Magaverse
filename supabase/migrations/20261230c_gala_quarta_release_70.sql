-- 30/12: 3a release sold out; la 4a (70 euro, stesso link) apre da sola a mezzanotte tra il 30 e il 31/12.
-- release_dal = quando apre la release attiva: prima di quell'ora il server non accetta richieste.
insert into public.gala_config(chiave, valore) values
  ('prezzo_release_4', '70'), ('release_attiva', '4'), ('release_dal', '2026-12-31T00:00:00+01:00')
on conflict (chiave) do update set valore = excluded.valore;

create or replace function public.gala_richiesta_release(p_nome text, p_cognome text, p_email text, p_telefono text, p_nascita date, p_instagram text, p_termini boolean)
returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare
  v_tel text := mv_norm_tel(p_telefono);
  v_email text := lower(trim(coalesce(p_email,'')));
  v_rel text := (select valore from gala_config where chiave='release_attiva');
  v_link text := (select valore from gala_config where chiave='link_release');
  v_prezzo int := (select valore from gala_config where chiave='prezzo_release_'||v_rel)::int;
begin
  if now() < (select valore from gala_config where chiave='release_dal')::timestamptz then
    return jsonb_build_object('errore','chiusa');
  end if;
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
