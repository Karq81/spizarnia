-- ======================================================================
--  Zakupy zrobione 15.12.2026 (przed uruchomieniem aplikacji)
--
--  Czego juz mamy - dokladamy do stanu i odswiezamy date swiezosci.
--  Czego nie ma - zakladamy nowy produkt.
--  Mozna puszczac wielokrotnie, ale KAZDE puszczenie dolicza sztuki,
--  wiec nie powtarzaj bez potrzeby.
-- ======================================================================

do $$
declare r record;
begin
  for r in
    select * from (values
      ('Mortadela',   2::numeric, 'szt.',   'lodowka',  4::int,  'unikac'),
      ('Twarożek',    1::numeric, 'szt.',   'lodowka',  7::int,  'ok'),
      ('Banany',      1::numeric, 'kiść',   'warzywa',  5::int,  'ok'),
      ('Rzodkiewki',  2::numeric, 'pęczek', 'lodowka',  7::int,  'ostroznie'),
      ('Kabanosy',    2::numeric, 'opak.',  'lodowka', 21::int,  'unikac')
    ) as t(nazwa, ilosc, jednostka, kategoria, trwalosc, dieta)
  loop
    if exists (select 1 from public.produkty p where lower(p.nazwa) = lower(r.nazwa)) then
      update public.produkty p
         set ilosc      = p.ilosc + r.ilosc,
             wstawiono  = current_date,
             trwalosc   = coalesce(p.trwalosc, r.trwalosc),
             kupione    = false,
             chce_kupic = false
       where lower(p.nazwa) = lower(r.nazwa);
    else
      insert into public.produkty
        (nazwa, kategoria, jednostka, ilosc, minimum, dieta, kupione, chce_kupic, trwalosc, wstawiono)
      values
        (r.nazwa, r.kategoria, r.jednostka, r.ilosc, 1, r.dieta, false, false, r.trwalosc, current_date);
    end if;
  end loop;
end $$;

select nazwa, ilosc, jednostka, kategoria, trwalosc, wstawiono, dieta
  from public.produkty
 where lower(nazwa) in ('mortadela','twarożek','banany','rzodkiewki','kabanosy')
 order by nazwa;
