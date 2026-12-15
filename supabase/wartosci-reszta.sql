-- ======================================================================
--  Spizarnia - wartosci dla osmiu produktow, ktore zostaly bez liczb
--
--  To produkty markowe z Waszych sniadan. Liczby sa typowe dla tego
--  rodzaju wyrobu; przy tych czterech, ktore jecie codziennie, warto
--  kiedys przepisac je z opakowania - wlasne zawsze wygrywaja.
-- ======================================================================

with t(nazwa, kcal, b, tl, w) as (values
  ('Chleb pełnoziarnisty Grafschafter', 230,  8.0,  1.5, 40.0),
  ('Grießpudding High Protein Zimt',     90,  7.0,  1.5, 11.0),
  ('Mleko 1,5%',                         47,  3.4,  1.5,  4.8),
  ('Orzechy nerkowca',                  553, 18.0, 44.0, 30.0),
  ('Serek wiejski Milbona 0,4%',         72, 12.0,  0.4,  3.5),
  ('Skyr Milbona Natur Fettarm',         63, 11.0,  0.2,  4.0),
  ('Szczypiorek',                        30,  3.3,  0.7,  4.4),
  ('Szynka gotowana Dulano',            110, 20.0,  3.0,  1.0)
)
update public.produkty p
   set kcal100 = t.kcal, bialko100 = t.b,
       tluszcz100 = t.tl, wegle100 = t.w
  from t
 where lower(p.nazwa) = lower(t.nazwa);

-- Mleko stoi w litrach, wiec "na 100 g" czytamy jako "na 100 ml".
update public.produkty
   set kcal = kcal100, bialko = bialko100,
       tluszcz = tluszcz100, wegle = wegle100
 where kcal is null and kcal100 is not null and jednostka in ('g','ml');

select count(*) filter (where kcal100 is null) as bez_wartosci,
       count(*) as wszystkie
  from public.produkty;
