-- Maga Gala, verifica community (18/12/2026, decisione di Matteo: "Nome e cognome bastano").
-- Molti clienti storici dell'archivio (clienti_magaparty) sono stati caricati da liste con il solo nome:
-- senza telefono né email non potevano mai passare la verifica. Per queste sole schede basta che
-- nome e cognome scritti nel modulo coincidano con il nome in archivio (maiuscole, accenti, spazi e
-- apostrofi non contano). Le schede con telefono o email continuano a richiedere quei dati.
CREATE OR REPLACE FUNCTION public.gala_verifica_community(p_nome text, p_cognome text, p_email text, p_telefono text, p_nascita date, p_instagram text, p_termini boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_tel text := mv_norm_tel(p_telefono);
  v_email text := lower(trim(coalesce(p_email,'')));
  v_nome text := mv_norm_txt(split_part(trim(coalesce(p_nome,'')), ' ', 1));
  v_nome_tutto text := mv_norm_txt(p_nome);
  v_cognome text := mv_norm_txt(p_cognome);
  v_ig text := mv_norm_txt(p_instagram);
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
  if (select count(*) from gala_richieste where tipo='community'
        and (mv_norm_tel(telefono)=v_tel or lower(email)=v_email)
        and created_at > now() - interval '1 hour') >= 5
     or (select count(*) from gala_richieste where tipo='community'
        and created_at > now() - interval '1 minute') >= 40 then
    return jsonb_build_object('errore','troppi');
  end if;

  with schede as (
    select nullif(mv_norm_tel(telefono),'') tel, nullif(lower(trim(email)),'') em,
           mv_norm_txt(nome) nome_tutto, null::text cogn, mv_norm_txt(instagram) ig
      from clienti_magaparty where coalesce(n_feste,0) >= 1
    union all
    select nullif(mv_norm_tel(telefono),''), nullif(lower(trim(email)),''),
           mv_norm_txt(nome), mv_norm_txt(cognome), mv_norm_txt(instagram)
      from pagamenti_contanti where stato = 'usato'
    union all select nullif(mv_norm_tel(telefono),''), nullif(lower(trim(email)),''), null, null, mv_norm_txt(instagram) from marea_prenotazioni where stato='usato'
    union all select nullif(mv_norm_tel(telefono),''), nullif(lower(trim(email)),''), null, null, mv_norm_txt(instagram) from battigia_prenotazioni where stato='usato'
    union all select nullif(mv_norm_tel(telefono),''), nullif(lower(trim(email)),''), null, null, mv_norm_txt(instagram) from tardeo_prenotazioni where stato='usato'
    union all select nullif(mv_norm_tel(telefono),''), nullif(lower(trim(email)),''), null, null, mv_norm_txt(instagram) from ultima_onda_prenotazioni where stato='usato'
  )
  select exists (
    select 1 from schede s
     where
       -- 1) email e telefono in archivio: tutti e due uguali
       (s.tel is not null and s.em is not null and s.tel = v_tel and s.em = v_email)
       or
       -- 2) uno solo in archivio: quello uguale + prova del nove
       (((s.tel is not null and s.em is null and s.tel = v_tel)
          or (s.em is not null and s.tel is null and s.em = v_email))
        and (
          (v_ig <> '' and coalesce(s.ig,'') <> '' and s.ig = v_ig)
          or (s.cogn is not null and s.cogn = v_cognome and coalesce(s.nome_tutto,'') = v_nome)
          or (s.cogn is null and coalesce(s.nome_tutto,'') <> '' and length(v_cognome) >= 2
              and position(v_cognome in s.nome_tutto) > 0 and position(v_nome in s.nome_tutto) > 0)
        ))
       or
       -- 3) scheda senza telefono né email (vecchie liste): nome e cognome uguali
       (s.tel is null and s.em is null and length(v_cognome) >= 2 and length(v_nome) >= 2
        and s.nome_tutto in (v_nome_tutto || v_cognome, v_cognome || v_nome_tutto, v_nome || v_cognome, v_cognome || v_nome))
  ) into v_ok;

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
end $function$;
