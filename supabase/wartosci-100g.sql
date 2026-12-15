-- ======================================================================
--  Spizarnia - wartosci odzywcze na 100 g dla wszystkich produktow
--
--  Po co osobne kolumny: pole "kcal" znaczy co innego zaleznie od
--  jednostki produktu. Przy jajkach liczonych na sztuki to kalorie
--  jednego jajka, przy miesie na wage - kalorie ze 100 g. Gdy posilek
--  podaje gramature ("150 g ziemniakow"), a produkt stoi w spizarni
--  w opakowaniach, nie bylo z czego liczyc.
--
--  Te kolumny trzymaja zawsze to samo: wartosci na 100 g produktu.
--
--  Liczby sa typowe dla danego rodzaju jedzenia, nie odczytane z
--  Waszych opakowan. Jesli etykieta mowi co innego, wpiszcie swoje -
--  wlasne liczby zawsze maja pierwszenstwo.
-- ======================================================================

alter table public.produkty add column if not exists kcal100    numeric;
alter table public.produkty add column if not exists bialko100  numeric;
alter table public.produkty add column if not exists tluszcz100 numeric;
alter table public.produkty add column if not exists wegle100   numeric;

with t(nazwa, kcal, b, tl, w) as (values
  ('Ayran',                     40,  1.7,  1.5,  4.5),
  ('Bagietka czosnkowa',       300,  7.0, 12.0, 40.0),
  ('Bakłażan',                  25,  1.0,  0.2,  6.0),
  ('Boczek w plastrach',       540,  9.0, 55.0,  0.5),
  ('Cytryna',                   29,  1.1,  0.3,  9.0),
  ('Czosnek',                  149,  6.4,  0.5, 33.0),
  ('Dressing ziołowy',         300,  1.0, 30.0,  5.0),
  ('Dymka',                     32,  1.8,  0.2,  7.0),
  ('Dżem',                     250,  0.4,  0.1, 62.0),
  ('Indyk',                    110, 24.0,  1.2,  0.0),
  ('Jogurt owocowy',            90,  3.5,  2.5, 13.0),
  ('Jogurt pitny BiActiv',      70,  3.0,  1.5, 11.0),
  ('Jogurt Smarties',          110,  3.0,  3.0, 17.0),
  ('Kabanosy',                 450, 25.0, 38.0,  1.0),
  ('Ketchup',                  100,  1.5,  0.2, 23.0),
  ('Kiełbaski białe',          280, 13.0, 25.0,  1.0),
  ('Konserwa rybna',           180, 17.0, 12.0,  0.5),
  ('Koper',                     43,  3.5,  1.1,  7.0),
  ('Łosoś wędzony',            180, 22.0, 10.0,  0.5),
  ('Majonez',                  680,  1.0, 75.0,  1.5),
  ('Majonez Heinz',            680,  1.0, 75.0,  1.5),
  ('Margaryna do smarowania',  540,  0.2, 60.0,  0.4),
  ('Masło Sodergarden',        740,  0.6, 82.0,  0.6),
  ('Mięso mielone',            220, 18.0, 16.0,  0.0),
  ('Mortadela',                310, 12.0, 28.0,  2.0),
  ('Musztarda',                100,  5.0,  5.0,  8.0),
  ('Napój w kartonie',          45,  0.2,  0.1, 11.0),
  ('Ogórki konserwowe',         15,  0.6,  0.2,  2.5),
  ('Pak choi',                  13,  1.5,  0.2,  2.2),
  ('Papryka czerwona',          31,  1.0,  0.3,  6.0),
  ('Parówki drobiowe',         230, 12.0, 19.0,  2.0),
  ('Ryż na mleku',             100,  3.5,  2.5, 16.0),
  ('Rzodkiewki',                16,  0.7,  0.1,  2.0),
  ('Salami w plastrach',       420, 21.0, 37.0,  1.0),
  ('Sałatka w pojemniku',       20,  1.5,  0.3,  2.5),
  ('Seler naciowy',             16,  0.7,  0.2,  3.0),
  ('Ser w plastrach',          350, 25.0, 27.0,  1.0),
  ('Ser w plastrach Fol Epi',  360, 26.0, 28.0,  0.5),
  ('Ser żółty Bergader',       350, 21.0, 29.0,  0.5),
  ('Serek śmietankowy',        250,  6.0, 24.0,  3.0),
  ('Serek ziołowy crefee',     250,  6.0, 24.0,  3.0),
  ('Śmietana kremówka',        290,  2.0, 30.0,  3.0),
  ('Sos Bulgogi',              150,  3.0,  1.0, 32.0),
  ('Sos chili',                110,  1.0,  0.5, 25.0),
  ('Sos holenderski Thomy',    300,  2.0, 30.0,  5.0),
  ('Sos Kimchi Ketjap',        120,  2.0,  1.0, 26.0),
  ('Sos sojowy',                55,  6.0,  0.0,  6.0),
  ('Sos Sriracha',             120,  2.0,  1.0, 26.0),
  ('Tuńczyk w puszce',         110, 25.0,  1.0,  0.0),
  ('Twarożek',                 100, 12.0,  4.0,  3.0),
  ('Ziemniaki młode',           77,  2.0,  0.1, 17.0),
  -- produkty, ktore mialy juz kalorie: dopisujemy im te sama miare
  ('Ziemniaki',                 77,  2.0,  0.1, 17.0),
  ('Jajka',                    143, 12.6,  9.5,  0.7),
  ('Buraczki',                  43,  1.6,  0.2, 10.0),
  ('Ogórki',                    15,  0.7,  0.1,  3.0),
  ('Pomidory',                  18,  0.9,  0.2,  3.9),
  ('Marchewka',                 41,  0.9,  0.2,  9.6),
  ('Cebula',                    40,  1.1,  0.1,  9.3),
  ('Cukinia',                   17,  1.2,  0.3,  3.1),
  ('Makaron',                  350, 12.0,  1.5, 72.0),
  ('Ryż',                      350,  7.0,  0.6, 78.0),
  ('Płatki owsiane',           370, 13.0,  7.0, 60.0),
  ('Banany',                    89,  1.1,  0.3, 23.0),
  ('Jabłka',                    52,  0.3,  0.2, 14.0),
  ('Szynka',                   110, 20.0,  3.0,  1.0),
  ('Skyr',                      63, 11.0,  0.2,  4.0)
)
update public.produkty p
   set kcal100    = t.kcal,
       bialko100  = t.b,
       tluszcz100 = t.tl,
       wegle100   = t.w
  from t
 where lower(p.nazwa) = lower(t.nazwa);

-- Produkt liczony na wage ma te same liczby w zwyklym polu kcal,
-- bo tam "kcal" tez znaczy "na 100 g".
update public.produkty
   set kcal = kcal100, bialko = bialko100,
       tluszcz = tluszcz100, wegle = wegle100
 where kcal is null
   and kcal100 is not null
   and jednostka in ('g', 'ml');

select count(*) filter (where kcal100 is not null) as z_wartosciami,
       count(*) as wszystkie
  from public.produkty;
