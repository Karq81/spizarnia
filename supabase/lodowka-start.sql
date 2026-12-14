-- ======================================================================
--  Spizarnia - spis odczytany ze zdjec lodowki
--  Wklej w Supabase: SQL Editor -> New query -> Run, PO setup.sql
--
--  Liczby to tyle, ile bylo widac na zdjeciu. Do sprawdzenia w domu.
--  Oznaczenia diety ida za zasadami wpisanymi w zakladce Dieta
--  (ogolne wskazowki diety lekkostrawnej), a nie za niczyja porada lekarska.
--
--  Puszczenie tego drugi raz doda wszystko jeszcze raz - uruchom tylko raz.
-- ======================================================================

insert into public.produkty (nazwa, kategoria, jednostka, ilosc, minimum, dieta) values
  ('Jajka', 'lodowka', 'szt.', 10, 4, 'ok'),
  ('Jogurt pitny BiActiv', 'lodowka', 'szt.', 2, 1, 'ok'),
  ('Ayran', 'lodowka', 'szt.', 1, 0, 'ok'),
  ('Skyr', 'lodowka', 'opak.', 2, 1, 'ok'),
  ('Pudding z kaszy manny', 'lodowka', 'szt.', 1, 0, 'ok'),
  ('Ryż na mleku', 'lodowka', 'szt.', 1, 0, 'ok'),
  ('Jogurt owocowy', 'lodowka', 'szt.', 2, 1, 'ok'),
  ('Jogurt Smarties', 'lodowka', 'szt.', 4, 0, 'ostroznie'),
  ('Serek ziołowy crefee', 'lodowka', 'opak.', 1, 0, 'ostroznie'),
  ('Serek śmietankowy', 'lodowka', 'opak.', 1, 0, 'ostroznie'),
  ('Śmietana kremówka', 'lodowka', 'opak.', 1, 0, 'unikac'),
  ('Masło Sodergarden', 'lodowka', 'opak.', 3, 1, 'ostroznie'),
  ('Margaryna do smarowania', 'lodowka', 'opak.', 1, 1, 'ostroznie'),
  ('Sos holenderski Thomy', 'lodowka', 'opak.', 1, 0, 'unikac'),
  ('Dżem', 'lodowka', 'opak.', 1, 0, 'ok'),
  ('Ogórki konserwowe', 'lodowka', 'opak.', 1, 0, 'ostroznie'),
  ('Tuńczyk w puszce', 'lodowka', 'puszka', 1, 1, 'ok'),
  ('Konserwa rybna', 'lodowka', 'puszka', 1, 0, 'ostroznie'),
  ('Łosoś wędzony', 'lodowka', 'opak.', 1, 0, 'ostroznie'),
  ('Sałatka w pojemniku', 'lodowka', 'opak.', 2, 0, 'ostroznie'),
  ('Mortadela', 'lodowka', 'opak.', 1, 0, 'unikac'),
  ('Salami w plastrach', 'lodowka', 'opak.', 1, 0, 'unikac'),
  ('Boczek w plastrach', 'lodowka', 'opak.', 1, 0, 'unikac'),
  ('Kiełbaski białe', 'lodowka', 'opak.', 1, 0, 'unikac'),
  ('Parówki drobiowe', 'lodowka', 'opak.', 1, 0, 'ostroznie'),
  ('Mięso mielone', 'lodowka', 'opak.', 1, 0, 'ostroznie'),
  ('Ser żółty Bergader', 'lodowka', 'opak.', 1, 0, 'unikac'),
  ('Ser w plastrach Fol Epi', 'lodowka', 'opak.', 1, 0, 'ostroznie'),
  ('Ser w plastrach', 'lodowka', 'opak.', 2, 1, 'ostroznie'),
  ('Bagietka czosnkowa', 'lodowka', 'opak.', 1, 0, 'unikac'),
  ('Cytryna', 'lodowka', 'szt.', 1, 1, 'ok'),
  ('Mleko 1,5%', 'drzwi', 'l', 2, 1, 'ok'),
  ('Napój w kartonie', 'drzwi', 'opak.', 1, 0, null),
  ('Majonez Heinz', 'drzwi', 'opak.', 1, 0, 'unikac'),
  ('Majonez', 'drzwi', 'opak.', 1, 0, 'unikac'),
  ('Ketchup', 'drzwi', 'opak.', 1, 0, 'ostroznie'),
  ('Musztarda', 'drzwi', 'opak.', 1, 0, 'ostroznie'),
  ('Dressing ziołowy', 'drzwi', 'opak.', 1, 0, 'ostroznie'),
  ('Sos Kimchi Ketjap', 'drzwi', 'szt.', 1, 0, 'unikac'),
  ('Sos Sriracha', 'drzwi', 'szt.', 1, 0, 'unikac'),
  ('Sos Bulgogi', 'drzwi', 'szt.', 1, 0, 'unikac'),
  ('Sos chili', 'drzwi', 'szt.', 1, 0, 'unikac'),
  ('Sos sojowy', 'drzwi', 'szt.', 2, 0, 'ostroznie'),
  ('Czosnek', 'drzwi', 'szt.', 8, 2, 'unikac'),
  ('Pak choi', 'warzywa', 'szt.', 1, 0, 'ostroznie'),
  ('Seler naciowy', 'warzywa', 'opak.', 1, 0, 'ostroznie'),
  ('Bakłażan', 'warzywa', 'szt.', 2, 0, 'ostroznie'),
  ('Papryka czerwona', 'warzywa', 'szt.', 1, 0, 'unikac'),
  ('Dymka', 'warzywa', 'pęczek', 2, 0, 'unikac'),
  ('Koper', 'warzywa', 'pęczek', 1, 0, 'ok'),
  ('Ziemniaki młode', 'warzywa', 'opak.', 2, 1, 'ok');

select count(*) || ' pozycji w spizarni' as wynik from public.produkty;
