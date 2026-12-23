-- Applicata il 14/12/2026 (migrazione "gala_richieste_prima_release").
-- Finché non arriva il link di Posto Riservato, chi vuole la 1ª release (50 €) lascia i dati:
-- gala_richieste accetta tipo 'release'; funzione pubblica gala_richiesta_release (dati controllati,
-- 18+, max 3 al giorno per email/telefono, 20 al minuto). Lo staff le vede nella scheda "Richieste Gala".
alter table public.gala_richieste drop constraint if exists gala_richieste_tipo_check;
alter table public.gala_richieste add constraint gala_richieste_tipo_check check (tipo in ('community','alloggi','release'));
-- Testo completo della funzione: cronologia migrazioni del progetto Supabase.
