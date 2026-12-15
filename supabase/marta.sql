-- ======================================================================
--  Spizarnia - zona nazywa sie Marta
--
--  Podmiana wszedzie: lista domownikow, cele dzienne, nazwy zestawow
--  i wpisane posilki. Mozna puszczac wielokrotnie.
-- ======================================================================

update public.ustawienia
   set wartosc = '["Michał","Marta"]'
 where klucz = 'osoby';

update public.ustawienia
   set wartosc = replace(wartosc, '"Żona"', '"Marta"')
 where klucz = 'profile';

update public.ustawienia
   set wartosc = replace(wartosc, '— Żona', '— Marta')
 where klucz = 'zestawy';

update public.na_jutro set osoba  = 'Marta'          where osoba  = 'Żona';
update public.na_jutro set zestaw = replace(zestaw, '— Żona', '— Marta')
 where zestaw like '%Żona%';

select 'osoby'    as co, wartosc from public.ustawienia where klucz = 'osoby'
union all
select 'profile',  wartosc from public.ustawienia where klucz = 'profile'
union all
select 'posilki Marty', count(*)::text from public.na_jutro where osoba = 'Marta'
union all
select 'zostalo Żona', count(*)::text from public.na_jutro where osoba = 'Żona';
