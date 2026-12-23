-- Applicata l'11/12/2026 (Supabase, migrazione contanti_per_serata_maga_gala_2026).
-- Biglietti in contanti divisi per serata: le richieste di Halloween restano
-- di Halloween, quelle nuove sono del Maga Gala (Capodanno 2026).
-- Per la prossima serata: cambiare serata_contanti_attiva() e il vincolo.

create or replace function public.serata_contanti_attiva()
returns text language sql immutable set search_path = public
as $$ select 'maga-gala-2026'::text $$;

alter table public.pagamenti_contanti add column serata text;
update public.pagamenti_contanti set serata = 'halloween-2026' where serata is null;
alter table public.pagamenti_contanti alter column serata set not null;
alter table public.pagamenti_contanti
  add constraint pagamenti_contanti_serata_check check (serata in ('halloween-2026', 'maga-gala-2026'));
create index if not exists pagamenti_contanti_serata_idx on public.pagamenti_contanti (serata, created_at desc);

-- Il pubblico crea richieste solo per la serata attiva (nessun valore predefinito:
-- il vecchio modulo di Halloween, che non manda la serata, non inserisce più righe).
drop policy if exists "pubblico crea richiesta contanti" on public.pagamenti_contanti;
create policy "pubblico crea richiesta contanti" on public.pagamenti_contanti
  for insert to anon, authenticated
  with check (stato = 'in_attesa' and prezzo is null and used_at is null
              and termini_accettati = true and serata = public.serata_contanti_attiva());

-- valida_ingresso_contanti(p_qr_token) e checkin_manuale_contanti(p_id):
-- stesse funzioni di prima, con in più "and serata = serata_contanti_attiva()"
-- nella ricerca della riga (un QR di un'altra serata risulta non_trovato).
