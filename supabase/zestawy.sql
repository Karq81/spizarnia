-- ======================================================================
--  Spizarnia - osiem sprawdzonych zestawow, prosto z szablonow domownikow
--
--  Kazdy niesie SWOJE makro, policzone przez nich z opakowan. Aplikacja
--  bierze je jak stoi i nie przelicza po swojemu.
--
--  WAZNE: makaron robi sie na BIALKACH jaj, nie na calych jajkach.
--  Liczenie z produktu "Jajka" dalo by o ok. 9 g tluszczu za duzo -
--  przy limicie 12 g na posilek to nie drobiazg. Ze spizarni schodza
--  cale jajka, bo tyle trzeba rozbic, ale makro jest z samych bialek.
--
--  Warianty z wisniami: kcal podali domownicy (370 i 355), pozostale
--  wartosci to ich baza plus 30 g wisni (ok. 15 kcal, 0,3 g B, 3,5 g W).
--
--  Wisni jeszcze nie ma w zamrazarce - dopoki ich nie bedzie, zestaw je
--  pominie i napisze o tym. Potem dopasuje sam, po nazwie.
--
--  Mozna puszczac wielokrotnie.
-- ======================================================================

insert into public.ustawienia (klucz, wartosc) values ('zestawy', $j$[{"nazwa": "Kanapka — Michał", "kcal": 274, "bialko": 25.2, "tluszcz": 4.1, "wegle": 25.4, "pozycje": [{"nazwa": "Chleb pełnoziarnisty Grafschafter", "ilosc": 60}, {"nazwa": "Serek wiejski Milbona 0,4%", "ilosc": 135}, {"nazwa": "Szynka gotowana Dulano", "ilosc": 35}, {"nazwa": "Szczypiorek", "ilosc": 5}, {"nazwa": "Mleko 1,5%", "ilosc": 0.05}]}, {"nazwa": "Kanapka — Żona", "kcal": 225, "bialko": 19, "tluszcz": 3.1, "wegle": 23, "pozycje": [{"nazwa": "Chleb pełnoziarnisty Grafschafter", "ilosc": 60}, {"nazwa": "Serek wiejski Milbona 0,4%", "ilosc": 100}, {"nazwa": "Szynka gotowana Dulano", "ilosc": 35}, {"nazwa": "Szczypiorek", "ilosc": 5}]}, {"nazwa": "Owsianka — Michał", "kcal": 352, "bialko": 16, "tluszcz": 10.2, "wegle": 51.5, "pozycje": [{"nazwa": "Grießpudding High Protein Zimt", "ilosc": 150}, {"nazwa": "Płatki owsiane", "ilosc": 30}, {"nazwa": "Banany", "ilosc": 60}, {"nazwa": "Jabłka", "ilosc": 50}, {"nazwa": "Orzechy nerkowca", "ilosc": 15}]}, {"nazwa": "Owsianka z wiśniami — Michał", "kcal": 370, "bialko": 16.3, "tluszcz": 10.3, "wegle": 55, "pozycje": [{"nazwa": "Grießpudding High Protein Zimt", "ilosc": 150}, {"nazwa": "Płatki owsiane", "ilosc": 30}, {"nazwa": "Banany", "ilosc": 60}, {"nazwa": "Jabłka", "ilosc": 50}, {"nazwa": "Orzechy nerkowca", "ilosc": 15}, {"nazwa": "Wiśnie mrożone", "ilosc": 30}]}, {"nazwa": "Owsianka — Żona", "kcal": 340, "bialko": 21.5, "tluszcz": 9, "wegle": 45.7, "pozycje": [{"nazwa": "Skyr Milbona Natur Fettarm", "ilosc": 120}, {"nazwa": "Grießpudding High Protein Zimt", "ilosc": 20}, {"nazwa": "Płatki owsiane", "ilosc": 25}, {"nazwa": "Banany", "ilosc": 55}, {"nazwa": "Jabłka", "ilosc": 50}, {"nazwa": "Orzechy nerkowca", "ilosc": 15}]}, {"nazwa": "Owsianka z wiśniami — Żona", "kcal": 355, "bialko": 21.8, "tluszcz": 9.1, "wegle": 49.2, "pozycje": [{"nazwa": "Skyr Milbona Natur Fettarm", "ilosc": 120}, {"nazwa": "Grießpudding High Protein Zimt", "ilosc": 20}, {"nazwa": "Płatki owsiane", "ilosc": 25}, {"nazwa": "Banany", "ilosc": 55}, {"nazwa": "Jabłka", "ilosc": 50}, {"nazwa": "Orzechy nerkowca", "ilosc": 15}, {"nazwa": "Wiśnie mrożone", "ilosc": 30}]}, {"nazwa": "Obiad makaron (białka jaj) — Michał", "kcal": 445, "bialko": 23.5, "tluszcz": 4, "wegle": 64, "pozycje": [{"nazwa": "Makaron", "ilosc": 96}, {"nazwa": "Szynka gotowana Dulano", "ilosc": 40}, {"nazwa": "Jajka", "ilosc": 2}, {"nazwa": "Serek wiejski Milbona 0,4%", "ilosc": 35}]}, {"nazwa": "Obiad makaron (białka jaj) — Żona", "kcal": 380, "bialko": 20, "tluszcz": 3.5, "wegle": 55, "pozycje": [{"nazwa": "Makaron", "ilosc": 82}, {"nazwa": "Szynka gotowana Dulano", "ilosc": 33}, {"nazwa": "Jajka", "ilosc": 1.5}, {"nazwa": "Serek wiejski Milbona 0,4%", "ilosc": 30}]}]$j$)
on conflict (klucz) do update set wartosc = excluded.wartosc;

select jsonb_array_length(wartosc::jsonb) as zestawow,
       (select count(*) from jsonb_array_elements(wartosc::jsonb) e
         where e ? 'kcal') as z_wlasnym_makro
  from public.ustawienia where klucz = 'zestawy';
