-- ======================================================================
--  Spizarnia - zasady i staly rytm domu
--
--  WSZYSTKO SPISANE PRZEZ DOMOWNIKOW. To ich wlasne ustalenia, nie moje
--  zalecenia i nie porada lekarska. Aplikacja ma to trzymac i dolaczac
--  do pytania o obiady, zeby propozycje pasowaly do ich dnia.
--
--  Mozna puszczac wielokrotnie.
-- ======================================================================

insert into public.ustawienia (klucz, wartosc) values
  ('zasady', $z$NASZE ZASADY (spisane przez nas, nie porada lekarska)

Michał — polipy pęcherzyka żółciowego:
• Limit tłuszczu: poniżej 10–12 g na JEDEN posiłek, ok. 35–38 g dziennie.
• Nie jada: smażonego na głębokim tłuszczu, tłustych mięs czerwonych i kiełbas
  (kaszanka), zwykłego żółtego sera, pełnotłustego nabiału, ostrych przypraw,
  dużych ilości surowej cebuli i czosnku, surowych gruszek, surowej kapusty,
  strączków, rzodkiewki.
• Jada i lubi: chudy drób (kurczak, indyk), chuda ryba (dorsz, mintaj), tuńczyk
  w sosie własnym, chuda wołowina duszona na wodzie (130–150 g), białka jaj,
  serek wiejski 0,4%, Skyr Natur, budynie proteinowe, płatki owsiane, ryż,
  makaron, ziemniaki, warzywa gotowane lub duszone (marchewka, cukinia,
  obrany bakłażan, obrany ogórek, sparzony pomidor bez skórki), świeże zioła
  (koperek, natka, majeranek, oregano).
• Jabłka bez skórki, szczypiorek tylko szczypta.

Żona — bez ograniczeń pęcherzykowych, cel: redukcja ok. 0,5 kg/tydzień.
• Je te same potrawy (gotujemy wspólnie), ale toleruje więcej surowych warzyw —
  pomidora ze skórką, rzodkiewkę, czasem zwykły żółty ser, jeśli mieści się
  w kaloriach.

Jak gotujemy:
• Duszenie na wodzie pod przykryciem, gotowanie w wodzie lub na parze,
  pieczenie w rękawie albo w airfryerze. Bez głębokiego tłuszczu.
• Oliwa z oliwek najwyżej pół do jednej łyżeczki na porcję.
• Te same dania dla obojga, różnica tylko w wadze porcji: ok. 60% Michał,
  40% Żona.$z$),
  ('nawyki', $n$CO JEST U NAS STAŁE

Rytm dnia roboczego — Michał (praca od 6:00, wózek widłowy, mało kroków):
• 6:15  I śniadanie w pracy — kanapka na słono + kawa z mlekiem 1,5%
• 9:30  II śniadanie — nocna owsianka na budyniu proteinowym lub Skyrze
• 12:30 obiad z pudełka (meal prep)
• 16:30 wspólny świeży obiad w domu
• 19:30–20:00 lekka kolacja + herbatka ziołowa (rumianek, koper włoski, melisa)

Rytm dnia roboczego — Żona (biuro, ok. 7000 kroków):
• 8:00  nocna owsianka ze Skyrem
• 11:00 kanapka na chlebie pełnoziarnistym z serkiem i szynką
• 13:30 obiad z pudełka — mniejsza porcja tego samego co Michał
• 16:30 wspólny obiad w domu
• 19:30–20:00 bardzo lekka kolacja, ok. 190 kcal

Śniadania i II śniadania są ustalone i się nie zmieniają — NIE proponujcie ich.
Potrzebujemy pomysłów na OBIADY (do pudełek i domowe) oraz kolacje.

Meal prep:
• niedziela wieczór — 6 pudełek na poniedziałek, wtorek i środę
• środa wieczór — 4 pudełka na czwartek i piątek
• codziennie wieczorem 5 minut — owsianka w słoikach i kanapki na rano

W domu są jeszcze dzieci, które czasem jedzą obiad z nami.$n$)
on conflict (klucz) do update set wartosc = excluded.wartosc;

select klucz, length(wartosc) as znakow from public.ustawienia order by klucz;
