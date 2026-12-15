-- ======================================================================
--  Spizarnia - kawa z mlekiem jako stala pozycja kazdego dnia
--
--  Pija jedna filizanke dziennie, bez cukru, z mlekiem 1,5%.
--  Zamiast dopisywac taki sam wiersz do bazy co dobe, stoi raz tutaj
--  i dolicza sie do kazdego dnia. Zmiana w jednym miejscu poprawia
--  cala historie, a baza nie puchnie od powtorek.
--
--  Liczby: czarna kawa ok. 2 kcal + 50 ml mleka 1,5% (24 kcal,
--  1,7 g bialka, 0,8 g tluszczu, 2,4 g wegli). Ile dokladnie mleka
--  leja - nie wiem, przyjalem 50 ml. Do poprawienia, gdy zmierza.
--
--  Mozna puszczac wielokrotnie.
-- ======================================================================

insert into public.ustawienia (klucz, wartosc) values
 ('stale', '[{"nazwa":"Kawa z mlekiem","osoba":"Michał","kcal":26,"bialko":1.8,"tluszcz":0.8,"wegle":2.4},{"nazwa":"Kawa z mlekiem","osoba":"Marta","kcal":26,"bialko":1.8,"tluszcz":0.8,"wegle":2.4}]')
on conflict (klucz) do update set wartosc = excluded.wartosc;

-- Mleko do kawy bylo doliczone do kanapki Michala. Teraz kawa stoi
-- osobno, wiec z zestawu znika - inaczej liczyloby sie dwa razy.
update public.ustawienia
   set wartosc = replace(wartosc,
     ', {"nazwa": "Mleko 1,5%", "ilosc": 0.05}', '')
 where klucz = 'zestawy';

select klucz, length(wartosc) as znakow,
       (wartosc like '%Mleko%') as ma_mleko
  from public.ustawienia where klucz in ('stale','zestawy') order by klucz;
