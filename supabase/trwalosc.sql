-- ======================================================================
--  Spizarnia - czas do spozycia
--  Wklej w Supabase: SQL Editor -> New query -> Run
--
--  trwalosc  = ile dni produkt zwykle wytrzymuje (SREDNIA, nie data z opakowania)
--  wstawiono = kiedy trafil do lodowki; od tego dnia leci licznik
--
--  Data na opakowaniu zawsze wygrywa. To jest przypominajka, nie gwarancja.
--  Mozna puszczac wielokrotnie.
-- ======================================================================

alter table public.produkty add column if not exists trwalosc  integer;
alter table public.produkty add column if not exists wstawiono date not null default current_date;

-- Spis z lodowki wszedl dzis, wiec licznik rusza od dzis.
-- Co lezy tam dluzej - poprawcie date w aplikacji przy produkcie.
update public.produkty set wstawiono = current_date where wstawiono is null;

update public.produkty set trwalosc = 28 where nazwa = 'Jajka';
update public.produkty set trwalosc = 14 where nazwa = 'Jogurt pitny BiActiv';
update public.produkty set trwalosc = 10 where nazwa = 'Ayran';
update public.produkty set trwalosc = 10 where nazwa = 'Skyr';
update public.produkty set trwalosc = 14 where nazwa = 'Pudding z kaszy manny';
update public.produkty set trwalosc = 14 where nazwa = 'Ryż na mleku';
update public.produkty set trwalosc = 14 where nazwa = 'Jogurt owocowy';
update public.produkty set trwalosc = 14 where nazwa = 'Jogurt Smarties';
update public.produkty set trwalosc = 10 where nazwa = 'Serek ziołowy crefee';
update public.produkty set trwalosc = 10 where nazwa = 'Serek śmietankowy';
update public.produkty set trwalosc = 10 where nazwa = 'Śmietana kremówka';
update public.produkty set trwalosc = 30 where nazwa = 'Masło Sodergarden';
update public.produkty set trwalosc = 30 where nazwa = 'Margaryna do smarowania';
update public.produkty set trwalosc = 30 where nazwa = 'Sos holenderski Thomy';
update public.produkty set trwalosc = 30 where nazwa = 'Dżem';
update public.produkty set trwalosc = 180 where nazwa = 'Ogórki konserwowe';
update public.produkty set trwalosc = 730 where nazwa = 'Tuńczyk w puszce';
update public.produkty set trwalosc = 730 where nazwa = 'Konserwa rybna';
update public.produkty set trwalosc = 3 where nazwa = 'Łosoś wędzony';
update public.produkty set trwalosc = 2 where nazwa = 'Sałatka w pojemniku';
update public.produkty set trwalosc = 4 where nazwa = 'Mortadela';
update public.produkty set trwalosc = 7 where nazwa = 'Salami w plastrach';
update public.produkty set trwalosc = 7 where nazwa = 'Boczek w plastrach';
update public.produkty set trwalosc = 5 where nazwa = 'Kiełbaski białe';
update public.produkty set trwalosc = 7 where nazwa = 'Parówki drobiowe';
update public.produkty set trwalosc = 2 where nazwa = 'Mięso mielone';
update public.produkty set trwalosc = 14 where nazwa = 'Ser żółty Bergader';
update public.produkty set trwalosc = 14 where nazwa = 'Ser w plastrach Fol Epi';
update public.produkty set trwalosc = 14 where nazwa = 'Ser w plastrach';
update public.produkty set trwalosc = 7 where nazwa = 'Bagietka czosnkowa';
update public.produkty set trwalosc = 21 where nazwa = 'Cytryna';
update public.produkty set trwalosc = 7 where nazwa = 'Mleko 1,5%';
update public.produkty set trwalosc = 7 where nazwa = 'Napój w kartonie';
update public.produkty set trwalosc = 60 where nazwa = 'Majonez Heinz';
update public.produkty set trwalosc = 60 where nazwa = 'Majonez';
update public.produkty set trwalosc = 180 where nazwa = 'Ketchup';
update public.produkty set trwalosc = 180 where nazwa = 'Musztarda';
update public.produkty set trwalosc = 60 where nazwa = 'Dressing ziołowy';
update public.produkty set trwalosc = 180 where nazwa = 'Sos Kimchi Ketjap';
update public.produkty set trwalosc = 365 where nazwa = 'Sos Sriracha';
update public.produkty set trwalosc = 365 where nazwa = 'Sos Bulgogi';
update public.produkty set trwalosc = 365 where nazwa = 'Sos chili';
update public.produkty set trwalosc = 365 where nazwa = 'Sos sojowy';
update public.produkty set trwalosc = 60 where nazwa = 'Czosnek';
update public.produkty set trwalosc = 5 where nazwa = 'Pak choi';
update public.produkty set trwalosc = 10 where nazwa = 'Seler naciowy';
update public.produkty set trwalosc = 7 where nazwa = 'Bakłażan';
update public.produkty set trwalosc = 10 where nazwa = 'Papryka czerwona';
update public.produkty set trwalosc = 7 where nazwa = 'Dymka';
update public.produkty set trwalosc = 5 where nazwa = 'Koper';
update public.produkty set trwalosc = 21 where nazwa = 'Ziemniaki młode';

select count(*) || ' produktow ma ustawiony czas do spozycia' as wynik
from public.produkty where trwalosc is not null;
