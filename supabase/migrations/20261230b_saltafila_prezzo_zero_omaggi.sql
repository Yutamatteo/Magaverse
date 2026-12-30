-- 30/12: il saltafila può costare 0 euro (omaggi). Prima il vincolo voleva un prezzo sopra lo zero.
alter table public.saltafila drop constraint saltafila_prezzo_check,
  add constraint saltafila_prezzo_check check (prezzo is null or prezzo >= 0);
