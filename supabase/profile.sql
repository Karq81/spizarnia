-- ======================================================================
--  Spizarnia - profile domownikow i oznaczenia diety
--
--  WSZYSTKO PONIZEJ POCHODZI OD DOMOWNIKOW. To ich wlasne ustalenia i
--  ich plan zywieniowy, spisany tak, zeby aplikacja mogla go pilnowac.
--  To nie sa moje zalecenia ani porada lekarska.
--
--  Michal: polipy pecherzyka zolciowego. Limit tluszczu ponizej 10-12 g
--  na JEDEN posilek, ok. 38 g na dzien. Oznaczenia produktow ida za
--  JEGO ograniczeniami - zona ich nie ma, ale gotuja wspolnie.
--
--  Mozna puszczac wielokrotnie.
-- ======================================================================

insert into public.ustawienia (klucz, wartosc) values
 ('profile', '{"Michał":{"kcal":2200,"bialko":145,"tluszcz":38,"tluszczNaPosilek":12},"Żona":{"kcal":1525,"bialko":110,"tluszcz":33}}')
on conflict (klucz) do update set wartosc = excluded.wartosc;

-- ---------- czego Michal ma unikac ----------------------------------
-- tluste wedliny i mieso, zwykly zolty ser, pelnotlusty nabiał,
-- ostre sosy, majonezy, smazone

update public.produkty set dieta = 'unikac'
 where nazwa in (
   'Salami w plastrach', 'Boczek w plastrach', 'Kiełbaski białe', 'Mortadela',
   'Kabanosy', 'Ser żółty Bergader', 'Ser w plastrach Fol Epi', 'Ser w plastrach',
   'Śmietana kremówka', 'Sos holenderski Thomy', 'Majonez Heinz', 'Majonez',
   'Sos Sriracha', 'Sos chili', 'Sos Kimchi Ketjap', 'Sos Bulgogi',
   'Bagietka czosnkowa', 'Rzodkiewki', 'Ogórki konserwowe'
 );

-- ---------- z umiarem ------------------------------------------------
update public.produkty set dieta = 'ostroznie'
 where nazwa in (
   'Masło Sodergarden', 'Margaryna do smarowania', 'Serek śmietankowy',
   'Serek ziołowy crefee', 'Parówki drobiowe', 'Konserwa rybna', 'Łosoś wędzony',
   'Czosnek', 'Szczypiorek', 'Papryka czerwona', 'Dymka', 'Musztarda',
   'Ketchup', 'Dressing ziołowy', 'Sos sojowy', 'Orzechy nerkowca',
   'Jogurt Smarties', 'Dżem', 'Mięso mielone'
 );

-- ---------- zalecane --------------------------------------------------
update public.produkty set dieta = 'ok'
 where nazwa in (
   'Tuńczyk w puszce', 'Skyr Milbona Natur Fettarm', 'Serek wiejski Milbona 0,4%',
   'Grießpudding High Protein Zimt', 'Płatki owsiane', 'Makaron', 'Ziemniaki młode',
   'Jajka', 'Mleko 1,5%', 'Jabłka', 'Banany', 'Koper', 'Pak choi', 'Bakłażan',
   'Seler naciowy', 'Cytryna', 'Twarożek', 'Chleb pełnoziarnisty Grafschafter',
   'Szynka gotowana Dulano', 'Jogurt pitny BiActiv', 'Ayran', 'Ryż na mleku',
   'Jogurt owocowy', 'Pudding z kaszy manny', 'Sałatka w pojemniku'
 );

select dieta, count(*) as ile
  from public.produkty
 group by dieta
 order by dieta;
