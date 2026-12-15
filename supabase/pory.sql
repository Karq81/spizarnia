-- ======================================================================
--  Spizarnia - pora dnia przy kazdym zestawie
--
--  Dzien ma czytac sie z gory na dol, tak jak sie go przezylo. Zeby to
--  dzialalo, kazdy zestaw musi wiedziec, kiedy sie go je. Bez tego
--  aplikacja zgaduje z nazwy, a zgadywanie to ostatnia deska ratunku.
--
--  Kanapka to start dnia o 6:15, owsianke jedza w pracy pozniej.
--
--  Mozna puszczac wielokrotnie.
-- ======================================================================

update public.ustawienia
   set wartosc = (
     select jsonb_agg(
       z || jsonb_build_object('pora',
         case
           when z->>'nazwa' like 'Kanapka%'  then 'Śniadanie'
           when z->>'nazwa' like 'Owsianka%' then 'Drugie śniadanie'
           when z->>'nazwa' like 'Obiad%'    then 'Obiad'
           else 'Obiad'
         end)
       order by ord)
     from jsonb_array_elements(wartosc::jsonb) with ordinality as e(z, ord)
   )::text
 where klucz = 'zestawy';

select jsonb_path_query_array(wartosc::jsonb, '$[*].pora') as pory
  from public.ustawienia where klucz = 'zestawy';
