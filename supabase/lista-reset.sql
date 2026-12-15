-- ======================================================================
--  Spizarnia - czyszczenie listy zakupow + znak "zdjete z listy"
--
--  Lista robila sie sama z progow (minimum), ktore wpisalem na oko przy
--  czytaniu zdjec lodowki. Domownicy ich nie ustawiali i nie dalo sie
--  tych pozycji zdjac. Dlatego:
--
--  1. nowa kolumna nie_kupuj - znak "zdjete z listy na teraz".
--     Gasnie sam, gdy produkt wroci do domu i stan podskoczy ponad prog.
--  2. minimum na 0 wszedzie - zeby lista przestala sie robic z MOICH
--     zgadywanek. Domownicy ustawia wlasne progi tam, gdzie zechca.
--  3. zdjecie z listy wszystkiego, co na niej teraz jest.
--  4. skasowanie recznych dopiskow.
--
--  Nic nie znika ze spizarni - produkty zostaja, zmienia sie tylko to,
--  co trafia na liste zakupow.
--
--  Mozna puszczac wielokrotnie.
-- ======================================================================

alter table public.produkty add column if not exists nie_kupuj boolean not null default false;

-- ile bylo na liscie przed czyszczeniem
select count(*) as bylo_na_liscie
  from public.produkty
 where chce_kupic is true or ilosc <= coalesce(minimum, 0);

update public.produkty
   set minimum    = 0,
       chce_kupic = false,
       kupione    = false,
       nie_kupuj  = false;

delete from public.dopiski;

select count(*) as produktow_w_spizarni,
       count(*) filter (where ilosc <= coalesce(minimum,0) and not nie_kupuj) as zostalo_na_liscie
  from public.produkty;
