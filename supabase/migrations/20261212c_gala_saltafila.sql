-- Applicate il 12/12/2026: migrazioni "gala_saltafila" e "gala_saltafila_valida_fix".
-- Saltafila del Maga Gala: 20 € in prevendita (30 € durante la serata).
-- Modulo pubblico -> richiedi_saltafila (dati controllati, 18+, max 3 al giorno per email/telefono,
-- 20 al minuto in totale) -> riga in public.saltafila (stato in_attesa) -> trigger "invia-email-saltafila"
-- (stesso webhook e segreto dei contanti) -> email col QR Magaverse non attivo.
-- Lo staff admin/superadmin attiva dal pannello (stato attivo, prezzo). Al bar valida_saltafila conta gli usi;
-- all'ingresso si chiama con p_registra = false e il QR non vale come biglietto.
create table public.saltafila (
  id uuid primary key default gen_random_uuid(),
  serata text not null check (serata in ('maga-gala-2026')),
  nome text not null check (char_length(nome) between 1 and 80),
  cognome text not null check (char_length(cognome) between 1 and 80),
  email text not null check (char_length(email) between 5 and 160),
  telefono text not null check (char_length(telefono) between 6 and 30),
  data_nascita date not null,
  instagram text check (instagram is null or char_length(instagram) <= 60),
  qr_token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  stato text not null default 'in_attesa' check (stato in ('in_attesa','attivo','annullato')),
  prezzo numeric check (prezzo is null or prezzo > 0),
  attivato_il timestamptz,
  usi int not null default 0,
  ultimo_uso timestamptz,
  termini_accettati boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.saltafila enable row level security;
create index saltafila_email_idx on public.saltafila (lower(email), created_at);
create index saltafila_serata_idx on public.saltafila (serata, created_at desc);
create policy "staff legge saltafila" on public.saltafila for select to authenticated
  using (ruolo_utente() = any (array['ingresso','admin','superadmin']));
create policy "admin aggiorna saltafila" on public.saltafila for update to authenticated
  using (ruolo_utente() = any (array['admin','superadmin']))
  with check (ruolo_utente() = any (array['admin','superadmin']));
revoke all on public.saltafila from anon;
grant select, update on public.saltafila to authenticated;

create or replace function public.richiedi_saltafila(
  p_nome text, p_cognome text, p_email text, p_telefono text,
  p_nascita date, p_instagram text, p_termini boolean
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_tel text := mv_norm_tel(p_telefono);
  v_email text := lower(trim(coalesce(p_email,'')));
begin
  if coalesce(p_termini,false) is not true then return jsonb_build_object('errore','termini'); end if;
  if char_length(trim(coalesce(p_nome,''))) = 0 or char_length(trim(coalesce(p_cognome,''))) = 0
     or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_tel) < 9 or p_nascita is null then
    return jsonb_build_object('errore','dati');
  end if;
  if p_nascita > date '2008-12-31' then return jsonb_build_object('errore','eta'); end if;
  if (select count(*) from saltafila where (lower(email) = v_email or mv_norm_tel(telefono) = v_tel)
        and created_at > now() - interval '1 day') >= 3
     or (select count(*) from saltafila where created_at > now() - interval '1 minute') >= 20 then
    return jsonb_build_object('errore','troppi');
  end if;
  insert into saltafila(serata, nome, cognome, email, telefono, data_nascita, instagram, termini_accettati)
  values ('maga-gala-2026', left(trim(p_nome),80), left(trim(p_cognome),80), left(v_email,160), left(trim(p_telefono),30),
          p_nascita, nullif(left(trim(coalesce(p_instagram,'')),60),''), true);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.richiedi_saltafila(text,text,text,text,date,text,boolean) from public;
grant execute on function public.richiedi_saltafila(text,text,text,text,date,text,boolean) to anon, authenticated;

create or replace function public.valida_saltafila(p_qr_token text, p_registra boolean default true)
returns table(esito text, nome text, cognome text, usi int)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  r saltafila%rowtype;
  v_usi int;
begin
  if coalesce(ruolo_utente(),'') not in ('bar','ingresso','admin','superadmin') then
    return query select 'non_autorizzato'::text, null::text, null::text, null::int; return;
  end if;
  select * into r from saltafila s where s.qr_token = p_qr_token;
  if r.id is null then
    return query select 'non_trovato'::text, null::text, null::text, null::int; return;
  end if;
  if r.stato = 'in_attesa' then
    return query select 'non_pagato'::text, r.nome, r.cognome, r.usi; return;
  end if;
  if r.stato = 'annullato' then
    return query select 'annullato'::text, r.nome, r.cognome, r.usi; return;
  end if;
  v_usi := r.usi;
  if p_registra then
    update saltafila s set usi = s.usi + 1, ultimo_uso = now() where s.id = r.id returning s.usi into v_usi;
  end if;
  return query select 'ok'::text, r.nome, r.cognome, v_usi;
end $$;
revoke all on function public.valida_saltafila(text, boolean) from public, anon;
grant execute on function public.valida_saltafila(text, boolean) to authenticated;

-- trigger dell'email: copiato da quello dei contanti, così il segreto non passa dal repository
do $$
declare d text;
begin
  select pg_get_triggerdef(t.oid) into d from pg_trigger t
   where t.tgrelid = 'public.pagamenti_contanti'::regclass and t.tgname = 'invia-email-pagamento-contanti';
  d := replace(d, '"invia-email-pagamento-contanti" AFTER INSERT ON public.pagamenti_contanti', '"invia-email-saltafila" AFTER INSERT ON public.saltafila');
  d := replace(d, '/functions/v1/invia-email-pagamento-contanti', '/functions/v1/invia-email-saltafila');
  if position('saltafila' in d) = 0 then raise exception 'trigger non preparato'; end if;
  execute d;
end $$;
