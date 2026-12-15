-- ======================================================================
--  Spizarnia - alejki sklepowe
--  Wklej w Supabase: SQL Editor -> New query -> Run
--
--  alejka = gdzie tego szukac W SKLEPIE (to co innego niz "kategoria",
--  ktora mowi, gdzie rzecz lezy W DOMU).
--  Puste pole = aplikacja zgaduje po nazwie.
--
--  Kolejnosc alejek (sciezka po sklepie) siedzi w tabeli ustawienia
--  pod kluczem "sciezka", wiec jest wspolna dla obu telefonow.
--
--  Mozna puszczac wielokrotnie.
-- ======================================================================

alter table public.produkty add column if not exists alejka text;

select 'Gotowe. Produkty moga miec przypisana alejke.' as wynik;
