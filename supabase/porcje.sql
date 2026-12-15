-- ======================================================================
--  Spizarnia - porcje
--
--  Po co: sa rzeczy, ktorych nie liczy sie na sztuki. Z kubka jogurtu
--  schodzi 130 g na jedno sniadanie, a nie "jeden jogurt". Kolumna
--  "porcja" mowi, ile schodzi za jednym dotknieciem minusa.
--
--  Puste pole = produkt liczy sie po staremu, po jednej sztuce.
--  Mozna puszczac wielokrotnie.
-- ======================================================================

alter table public.produkty add column if not exists porcja numeric;

select 'Gotowe. Produkty moga miec porcje.' as wynik;
