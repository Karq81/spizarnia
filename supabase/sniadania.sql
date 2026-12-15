-- ======================================================================
--  Sniadania do pracy - produkty w gramach i dwa gotowe zestawy
--
--  Michal podal doklandne gramatury. Zeby dalo sie je odejmowac, rzeczy
--  musza byc liczone w gramach, a nie "w sztukach" i "w opakowaniach".
--
--  STANY SA PRZYJETE "NA OKO" - typowe opakowania. Michal ma je poprawic
--  w aplikacji; gramatury porcji sa jego i tych nie ruszamy.
-- ======================================================================

-- 1. To, co juz bylo, dostaje prawdziwa nazwe i gramy -----------------

update public.produkty
   set nazwa = 'Grießpudding High Protein Zimt',
       jednostka = 'g', ilosc = 200, minimum = 170, dieta = 'ok',
       trwalosc = 14, kategoria = 'lodowka'
 where nazwa = 'Pudding z kaszy manny';

update public.produkty
   set nazwa = 'Skyr Milbona Natur Fettarm',
       jednostka = 'g', ilosc = 900, minimum = 120, dieta = 'ok',
       trwalosc = 14, kategoria = 'lodowka'
 where nazwa = 'Skyr';

update public.produkty
   set jednostka = 'g', ilosc = 1000, minimum = 120, trwalosc = 5
 where nazwa = 'Banany';

-- 2. Czego w spisie nie bylo, bo spis byl ze zdjec lodowki ------------

insert into public.produkty (nazwa, kategoria, jednostka, ilosc, minimum, dieta, trwalosc, wstawiono)
select * from (values
  ('Płatki owsiane',    'spizarnia', 'g', 500::numeric,  55::numeric, 'ok',        365, current_date),
  ('Jabłka',            'warzywa',   'g', 1000::numeric, 100::numeric,'ok',         21, current_date),
  ('Orzechy nerkowca',  'spizarnia', 'g', 200::numeric,  30::numeric, 'ostroznie', 180, current_date)
) as t(nazwa, kategoria, jednostka, ilosc, minimum, dieta, trwalosc, wstawiono)
where not exists (select 1 from public.produkty p where lower(p.nazwa) = lower(t.nazwa));

-- 3. Dwa zestawy, zbudowane na ID-kach, nie na nazwach ----------------

with id_dla as (
  select lower(nazwa) as klucz, id from public.produkty
),
michal as (
  select jsonb_agg(jsonb_build_object('id', i.id, 'nazwa', s.nazwa, 'ilosc', s.ilosc)
                   order by s.kolejnosc) as poz
    from (values
      (1,'Grießpudding High Protein Zimt',150),
      (2,'Płatki owsiane',30),
      (3,'Banany',60),
      (4,'Jabłka',50),
      (5,'Orzechy nerkowca',15)
    ) as s(kolejnosc, nazwa, ilosc)
    join id_dla i on i.klucz = lower(s.nazwa)
),
zona as (
  select jsonb_agg(jsonb_build_object('id', i.id, 'nazwa', s.nazwa, 'ilosc', s.ilosc)
                   order by s.kolejnosc) as poz
    from (values
      (1,'Skyr Milbona Natur Fettarm',120),
      (2,'Grießpudding High Protein Zimt',20),
      (3,'Płatki owsiane',25),
      (4,'Banany',55),
      (5,'Jabłka',50),
      (6,'Orzechy nerkowca',15)
    ) as s(kolejnosc, nazwa, ilosc)
    join id_dla i on i.klucz = lower(s.nazwa)
)
insert into public.ustawienia (klucz, wartosc)
select 'zestawy',
       jsonb_build_array(
         jsonb_build_object('nazwa', 'Śniadanie — Michał', 'pozycje', (select poz from michal)),
         jsonb_build_object('nazwa', 'Śniadanie — Żona',   'pozycje', (select poz from zona))
       )::text
on conflict (klucz) do update set wartosc = excluded.wartosc;

select wartosc from public.ustawienia where klucz = 'zestawy';
