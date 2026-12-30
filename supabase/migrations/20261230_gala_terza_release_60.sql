-- 30/12: 2a release (55 euro) esaurita, aperta la 3a release a 60 euro. Stesso link di Posto Riservato.
update public.gala_config set valore = '60' where chiave = 'prezzo_release_3';
update public.gala_config set valore = '3' where chiave = 'release_attiva';
