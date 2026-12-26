-- 26/12: il prezzo giusto della 2a release è 55 euro, non 60.
update public.gala_config set valore = '55' where chiave = 'prezzo_release_2';
