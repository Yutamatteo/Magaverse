-- Applicata il 12/12/2026 (Supabase, migrazione gala_limiti_e_alloggi_via_funzione).
-- Richieste alloggi solo tramite gala_richiesta_alloggi (controllo dati, max 3 al giorno per
-- email/telefono, 20 al minuto in totale): tolto l'insert pubblico diretto su gala_richieste.
-- gala_verifica_community: il limite di 5 tentativi l'ora vale per telefono O email.
drop policy if exists "pubblico chiede info alloggi gala" on public.gala_richieste;
revoke insert on public.gala_richieste from anon, authenticated;
create index if not exists gala_richieste_email_idx on public.gala_richieste (lower(email), created_at);
-- Testo completo delle due funzioni: cronologia migrazioni del progetto Supabase
-- (gala_richiesta_alloggi nuova; gala_verifica_community con il limite per email).
