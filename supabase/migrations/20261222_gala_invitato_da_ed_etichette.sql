-- Maga Gala, 22/12/2026 (richiesta di Matteo):
-- 1) modulo contanti: nuovo campo obbligatorio "Chi ti ha invitato?" (invitato_da). L'obbligo lo
--    controlla il modulo; il server accetta righe senza, così chi ha ancora la pagina vecchia aperta
--    non resta bloccato. Lunghezza massima 120 caratteri.
-- 2) etichetta: nota interna dello staff (es. "amico di Marco") su contanti, saltafila e richieste
--    del Gala. Solo lo staff la scrive (admin/superadmin, con le regole di aggiornamento già esistenti):
--    chi compila il modulo pubblico non può impostarla.
alter table public.pagamenti_contanti add column if not exists invitato_da text;
alter table public.pagamenti_contanti add column if not exists etichetta text;
alter table public.saltafila add column if not exists etichetta text;
alter table public.gala_richieste add column if not exists etichetta text;

alter table public.pagamenti_contanti drop constraint if exists pagamenti_contanti_invitato_da_lunghezza;
alter table public.pagamenti_contanti add constraint pagamenti_contanti_invitato_da_lunghezza check (invitato_da is null or char_length(invitato_da) <= 120);
alter table public.pagamenti_contanti drop constraint if exists pagamenti_contanti_etichetta_lunghezza;
alter table public.pagamenti_contanti add constraint pagamenti_contanti_etichetta_lunghezza check (etichetta is null or char_length(etichetta) <= 200);
alter table public.saltafila drop constraint if exists saltafila_etichetta_lunghezza;
alter table public.saltafila add constraint saltafila_etichetta_lunghezza check (etichetta is null or char_length(etichetta) <= 200);
alter table public.gala_richieste drop constraint if exists gala_richieste_etichetta_lunghezza;
alter table public.gala_richieste add constraint gala_richieste_etichetta_lunghezza check (etichetta is null or char_length(etichetta) <= 200);

drop policy if exists "pubblico crea richiesta contanti" on public.pagamenti_contanti;
create policy "pubblico crea richiesta contanti" on public.pagamenti_contanti
  for insert to anon, authenticated
  with check (stato = 'in_attesa' and prezzo is null and used_at is null and termini_accettati = true
              and serata = serata_contanti_attiva() and etichetta is null);
