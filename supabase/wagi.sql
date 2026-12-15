-- ======================================================================
--  Spizarnia - historia wagi
--
--  Jeden wiersz na osobe i dzien. Przy zapisie profilu waga laduje tu
--  sama, wiec nie trzeba o niej pamietac osobno.
--
--  Mozna puszczac wielokrotnie.
-- ======================================================================

insert into public.ustawienia (klucz, wartosc)
values ('wagi', '[]')
on conflict (klucz) do nothing;

select klucz, left(wartosc, 40) as wartosc from public.ustawienia where klucz = 'wagi';
