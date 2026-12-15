-- ======================================================================
--  Posilki do pracy, 15.12.2026 - Michal i Zona
--
--  Makro posilkow jest WASZE, policzone z opakowan. Aplikacja je bierze
--  jak stoi i nie przelicza po swojemu - wasze liczby sa dokladniejsze
--  niz moje ogolne tabele.
--
--  Stany NOWYCH produktow sa przyjete "na oko" (typowe opakowania) i sa
--  do poprawienia w aplikacji. Zuzycie odjete dokladnie wedlug listy.
--
--  Mozna puszczac wielokrotnie - posilki dnia sa najpierw kasowane.
-- ======================================================================

alter table public.na_jutro add column if not exists kcal    numeric;
alter table public.na_jutro add column if not exists bialko  numeric;
alter table public.na_jutro add column if not exists tluszcz numeric;
alter table public.na_jutro add column if not exists wegle   numeric;

-- ---------- 1. produkty, ktorych jeszcze nie bylo -------------------

insert into public.produkty (nazwa, kategoria, jednostka, ilosc, minimum, dieta,
                             trwalosc, wstawiono, kcal, bialko, tluszcz, wegle)
select * from (values
  ('Chleb pełnoziarnisty Grafschafter', 'szafka',   'g', 500, 0, 'ok',   5, current_date, 220, 7.0,  1.2, 38.0),
  ('Serek wiejski Milbona 0,4%',        'lodowka',  'g', 300, 0, 'ok',   7, current_date,  73, 13.0, 0.4,  3.5),
  ('Szynka gotowana Dulano',            'lodowka',  'g', 200, 0, 'ok',   5, current_date, 110, 19.0, 3.0,  1.0),
  ('Szczypiorek',                       'warzywa',  'g',  50, 0, 'ok',   7, current_date,  30, 3.0,  0.7,  4.0),
  ('Makaron',                           'spizarnia','g', 500, 0, 'ok', 365, current_date, 350, 12.0, 1.5, 70.0)
) as n(nazwa, kategoria, jednostka, ilosc, minimum, dieta, trwalosc, wstawiono, kcal, bialko, tluszcz, wegle)
where not exists (select 1 from public.produkty p where p.nazwa = n.nazwa);

-- jajka nie mialy wartosci - 1 sztuka
update public.produkty set kcal = 72, bialko = 6.3, tluszcz = 4.8, wegle = 0.4
 where nazwa = 'Jajka' and kcal is null;
update public.produkty set kcal = 47, bialko = 3.4, tluszcz = 1.6, wegle = 4.8
 where nazwa = 'Mleko 1,5%' and kcal is null;

-- ---------- 2. gotowce: szesc posilkow ze skladnikami ---------------

with p as (select nazwa, id from public.produkty),
zestaw as (
  select jsonb_agg(z order by z->>'nazwa') as lista from (
    select jsonb_build_object('nazwa', n.nazwa, 'pozycje', n.poz) as z from (values
      ('Kanapka — Michał', jsonb_build_array(
         jsonb_build_object('id',(select id from p where nazwa='Chleb pełnoziarnisty Grafschafter'),'nazwa','Chleb pełnoziarnisty Grafschafter','ilosc',60),
         jsonb_build_object('id',(select id from p where nazwa='Serek wiejski Milbona 0,4%'),'nazwa','Serek wiejski Milbona 0,4%','ilosc',135),
         jsonb_build_object('id',(select id from p where nazwa='Szynka gotowana Dulano'),'nazwa','Szynka gotowana Dulano','ilosc',35),
         jsonb_build_object('id',(select id from p where nazwa='Szczypiorek'),'nazwa','Szczypiorek','ilosc',5),
         jsonb_build_object('id',(select id from p where nazwa='Mleko 1,5%'),'nazwa','Mleko 1,5%','ilosc',0.05))),
      ('Owsianka — Michał', jsonb_build_array(
         jsonb_build_object('id',(select id from p where nazwa='Grießpudding High Protein Zimt'),'nazwa','Grießpudding High Protein Zimt','ilosc',150),
         jsonb_build_object('id',(select id from p where nazwa='Płatki owsiane'),'nazwa','Płatki owsiane','ilosc',30),
         jsonb_build_object('id',(select id from p where nazwa='Banany'),'nazwa','Banany','ilosc',60),
         jsonb_build_object('id',(select id from p where nazwa='Jabłka'),'nazwa','Jabłka','ilosc',50),
         jsonb_build_object('id',(select id from p where nazwa='Orzechy nerkowca'),'nazwa','Orzechy nerkowca','ilosc',15))),
      ('Obiad makaron — Michał', jsonb_build_array(
         jsonb_build_object('id',(select id from p where nazwa='Makaron'),'nazwa','Makaron','ilosc',96),
         jsonb_build_object('id',(select id from p where nazwa='Szynka gotowana Dulano'),'nazwa','Szynka gotowana Dulano','ilosc',38),
         jsonb_build_object('id',(select id from p where nazwa='Jajka'),'nazwa','Jajka','ilosc',2),
         jsonb_build_object('id',(select id from p where nazwa='Serek wiejski Milbona 0,4%'),'nazwa','Serek wiejski Milbona 0,4%','ilosc',30))),
      ('Owsianka — Żona', jsonb_build_array(
         jsonb_build_object('id',(select id from p where nazwa='Skyr Milbona Natur Fettarm'),'nazwa','Skyr Milbona Natur Fettarm','ilosc',120),
         jsonb_build_object('id',(select id from p where nazwa='Grießpudding High Protein Zimt'),'nazwa','Grießpudding High Protein Zimt','ilosc',20),
         jsonb_build_object('id',(select id from p where nazwa='Płatki owsiane'),'nazwa','Płatki owsiane','ilosc',25),
         jsonb_build_object('id',(select id from p where nazwa='Banany'),'nazwa','Banany','ilosc',55),
         jsonb_build_object('id',(select id from p where nazwa='Jabłka'),'nazwa','Jabłka','ilosc',50),
         jsonb_build_object('id',(select id from p where nazwa='Orzechy nerkowca'),'nazwa','Orzechy nerkowca','ilosc',15))),
      ('Kanapka — Żona', jsonb_build_array(
         jsonb_build_object('id',(select id from p where nazwa='Chleb pełnoziarnisty Grafschafter'),'nazwa','Chleb pełnoziarnisty Grafschafter','ilosc',60),
         jsonb_build_object('id',(select id from p where nazwa='Serek wiejski Milbona 0,4%'),'nazwa','Serek wiejski Milbona 0,4%','ilosc',100),
         jsonb_build_object('id',(select id from p where nazwa='Szynka gotowana Dulano'),'nazwa','Szynka gotowana Dulano','ilosc',35),
         jsonb_build_object('id',(select id from p where nazwa='Szczypiorek'),'nazwa','Szczypiorek','ilosc',5))),
      ('Obiad makaron — Żona', jsonb_build_array(
         jsonb_build_object('id',(select id from p where nazwa='Makaron'),'nazwa','Makaron','ilosc',82),
         jsonb_build_object('id',(select id from p where nazwa='Szynka gotowana Dulano'),'nazwa','Szynka gotowana Dulano','ilosc',32),
         jsonb_build_object('id',(select id from p where nazwa='Jajka'),'nazwa','Jajka','ilosc',2),
         jsonb_build_object('id',(select id from p where nazwa='Serek wiejski Milbona 0,4%'),'nazwa','Serek wiejski Milbona 0,4%','ilosc',30)))
    ) as n(nazwa, poz)
  ) q
)
insert into public.ustawienia (klucz, wartosc)
select 'zestawy', lista::text from zestaw
on conflict (klucz) do update set wartosc = excluded.wartosc;

-- ---------- 3. posilki dnia, z waszym makro -------------------------

delete from public.na_jutro where dzien = date '2026-12-15';

insert into public.na_jutro (nazwa, zestaw, osoba, zrobione, dzien, kcal, bialko, tluszcz, wegle) values
  ('Kanapka z serkiem i szynką (6:15)',  'Kanapka — Michał',       'Michał', true, '2026-12-15', 274, 25.2,  4.1, 25.4),
  ('Owsianka białkowa (9:30)',           'Owsianka — Michał',      'Michał', true, '2026-12-15', 352, 16.0, 10.2, 51.5),
  ('Makaron z szynką i białkami (12:30)','Obiad makaron — Michał', 'Michał', true, '2026-12-15', 445, 23.5,  4.0, 64.0),
  ('Owsianka ze Skyrem (8:00)',          'Owsianka — Żona',        'Żona',   true, '2026-12-15', 340, 21.5,  9.0, 45.7),
  ('Kanapka z serkiem i szynką (11:00)', 'Kanapka — Żona',         'Żona',   true, '2026-12-15', 225, 19.0,  3.1, 23.0),
  ('Makaron z szynką i białkami (13:30)','Obiad makaron — Żona',   'Żona',   true, '2026-12-15', 380, 20.0,  3.5, 55.0);

-- ---------- 4. zuzycie ze spizarni ----------------------------------

update public.produkty p
   set ilosc = greatest(0, p.ilosc - z.ile)
  from (values
    ('Chleb pełnoziarnisty Grafschafter', 120.0),
    ('Serek wiejski Milbona 0,4%',        295.0),
    ('Szynka gotowana Dulano',            140.0),
    ('Grießpudding High Protein Zimt',    170.0),
    ('Skyr Milbona Natur Fettarm',        120.0),
    ('Jajka',                               4.0),
    ('Makaron',                           178.0),
    ('Płatki owsiane',                     55.0),
    ('Banany',                            115.0),
    ('Jabłka',                            100.0),
    ('Orzechy nerkowca',                   30.0),
    ('Szczypiorek',                        10.0),
    ('Mleko 1,5%',                          0.05)
  ) as z(nazwa, ile)
 where p.nazwa = z.nazwa;

-- ---------- co z tego wyszlo ----------------------------------------

select osoba,
       count(*)      as posilkow,
       sum(kcal)     as kcal,
       sum(bialko)   as bialko,
       sum(tluszcz)  as tluszcz,
       sum(wegle)    as wegle
  from public.na_jutro
 where dzien = date '2026-12-15'
 group by osoba
 order by osoba;
