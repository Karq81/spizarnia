-- ======================================================================
--  Spizarnia - poczekalnia na zdjecia polek
--
--  Spis tego, co juz stoi w domu, jest zmudny do wklepania. Latwiej
--  pstryknac polke, a produkty dopisac pozniej z tego zdjecia.
--
--  Zdjecie NIE dopisuje niczego samo - lezy tu, widoczne dla obojga,
--  dopoki ktos go nie przepisze. Zgadywanie z fotografii, ile czego
--  stoi na polce, konczyloby sie spisem, ktoremu nie mozna ufac.
--
--  Mozna puszczac wielokrotnie.
-- ======================================================================

insert into public.ustawienia (klucz, wartosc)
values ('polki', '[]')
on conflict (klucz) do nothing;

select klucz, left(wartosc, 40) as wartosc from public.ustawienia where klucz = 'polki';
