-- ======================================================================
--  Spizarnia - kalorie i podzial na osoby
--
--  Wartosci przy produkcie sa NA 100 g (albo 100 ml), gdy produkt liczy
--  sie w gramach, a NA 1 SZTUKE, gdy liczy sie w sztukach. Puste pole
--  znaczy "nie wiem" - wtedy aplikacja mowi wprost, ze czegos nie
--  doliczyla, zamiast zmyslac liczbe.
--
--  WARTOSCI PONIZEJ SA Z OGOLNYCH TABEL, NIE Z OPAKOWAN. Do poprawienia
--  z etykiet - w aplikacji, przy produkcie.
--
--  Mozna puszczac wielokrotnie.
-- ======================================================================

alter table public.produkty add column if not exists kcal    numeric;
alter table public.produkty add column if not exists bialko  numeric;
alter table public.produkty add column if not exists tluszcz numeric;
alter table public.produkty add column if not exists wegle   numeric;

alter table public.na_jutro add column if not exists osoba text;

-- Sniadaniowe skladniki - wartosci orientacyjne, na 100 g -------------

update public.produkty set kcal=370, bialko=13.0, tluszcz=7.0,  wegle=60.0
 where nazwa = 'Płatki owsiane';
update public.produkty set kcal=89,  bialko=1.1,  tluszcz=0.3,  wegle=23.0
 where nazwa = 'Banany';
update public.produkty set kcal=52,  bialko=0.3,  tluszcz=0.2,  wegle=14.0
 where nazwa = 'Jabłka';
update public.produkty set kcal=553, bialko=18.0, tluszcz=44.0, wegle=30.0
 where nazwa = 'Orzechy nerkowca';
update public.produkty set kcal=63,  bialko=11.0, tluszcz=0.2,  wegle=4.0
 where nazwa = 'Skyr Milbona Natur Fettarm';
update public.produkty set kcal=80,  bialko=8.0,  tluszcz=1.5,  wegle=8.0
 where nazwa = 'Grießpudding High Protein Zimt';

-- Kto je w domu --------------------------------------------------------

insert into public.ustawienia (klucz, wartosc)
values ('osoby', '["Michał","Żona"]')
on conflict (klucz) do update set wartosc = excluded.wartosc;

select nazwa, jednostka, kcal, bialko, tluszcz, wegle
  from public.produkty
 where kcal is not null
 order by nazwa;
