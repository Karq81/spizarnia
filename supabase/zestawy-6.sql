-- ======================================================================
--  Spizarnia - szesc zestawow zamiast osmiu
--
--  Warianty z wisniami tylko mnozyly guziki: dwie owsianki obok siebie
--  wygladaly jak pomylka, a wisni i tak nie ma w zamrazarce. Wracamy do
--  szesciu - trzech na osobe. Wisnie dolozy sie wtedy, gdy beda.
--
--  Kazdy zestaw ma teraz pole "osoba", wiec aplikacja pokazuje tylko
--  zestawy tej osoby, ktora jest wybrana.
--
--  Mozna puszczac wielokrotnie.
-- ======================================================================

update public.ustawienia set wartosc = $j$[
 {"nazwa":"Kanapka","osoba":"Michał","kcal":274,"bialko":25.2,"tluszcz":4.1,"wegle":25.4,
  "pozycje":[{"nazwa":"Chleb pełnoziarnisty Grafschafter","ilosc":60},
             {"nazwa":"Serek wiejski Milbona 0,4%","ilosc":135},
             {"nazwa":"Szynka gotowana Dulano","ilosc":35},
             {"nazwa":"Szczypiorek","ilosc":5}]},
 {"nazwa":"Owsianka","osoba":"Michał","kcal":352,"bialko":16,"tluszcz":10.2,"wegle":51.5,
  "pozycje":[{"nazwa":"Grießpudding High Protein Zimt","ilosc":150},
             {"nazwa":"Płatki owsiane","ilosc":30},
             {"nazwa":"Banany","ilosc":60},
             {"nazwa":"Jabłka","ilosc":50},
             {"nazwa":"Orzechy nerkowca","ilosc":15}]},
 {"nazwa":"Obiad makaron (białka jaj)","osoba":"Michał","kcal":445,"bialko":23.5,"tluszcz":4,"wegle":64,
  "pozycje":[{"nazwa":"Makaron","ilosc":96},
             {"nazwa":"Szynka gotowana Dulano","ilosc":40},
             {"nazwa":"Jajka","ilosc":2},
             {"nazwa":"Serek wiejski Milbona 0,4%","ilosc":35}]},
 {"nazwa":"Owsianka","osoba":"Marta","kcal":340,"bialko":21.5,"tluszcz":9,"wegle":45.7,
  "pozycje":[{"nazwa":"Skyr Milbona Natur Fettarm","ilosc":120},
             {"nazwa":"Grießpudding High Protein Zimt","ilosc":20},
             {"nazwa":"Płatki owsiane","ilosc":25},
             {"nazwa":"Banany","ilosc":55},
             {"nazwa":"Jabłka","ilosc":50},
             {"nazwa":"Orzechy nerkowca","ilosc":15}]},
 {"nazwa":"Kanapka","osoba":"Marta","kcal":225,"bialko":19,"tluszcz":3.1,"wegle":23,
  "pozycje":[{"nazwa":"Chleb pełnoziarnisty Grafschafter","ilosc":60},
             {"nazwa":"Serek wiejski Milbona 0,4%","ilosc":100},
             {"nazwa":"Szynka gotowana Dulano","ilosc":35},
             {"nazwa":"Szczypiorek","ilosc":5}]},
 {"nazwa":"Obiad makaron (białka jaj)","osoba":"Marta","kcal":380,"bialko":20,"tluszcz":3.5,"wegle":55,
  "pozycje":[{"nazwa":"Makaron","ilosc":82},
             {"nazwa":"Szynka gotowana Dulano","ilosc":33},
             {"nazwa":"Jajka","ilosc":1.5},
             {"nazwa":"Serek wiejski Milbona 0,4%","ilosc":30}]}
]$j$
 where klucz = 'zestawy';

-- wpisane posilki wskazuja na stare, dluzsze nazwy
update public.na_jutro
   set zestaw = regexp_replace(zestaw, '\s*—\s*(Michał|Marta)$', '')
 where zestaw like '%—%';

select jsonb_array_length(wartosc::jsonb) as zestawow from public.ustawienia where klucz='zestawy';
