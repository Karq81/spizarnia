-- ======================================================================
--  Spizarnia - pamiec wypraw do sklepu
--  Wklej w Supabase: SQL Editor -> New query -> Run
--
--  Po co: aplikacja zapisuje, W JAKIEJ KOLEJNOSCI rzeczy ladowaly w
--  wozku. Nic z tym sama nie robi i niczego sama nie przestawia - to
--  tylko notatka do pokazania, zeby dalo sie poprawic kolejnosc alejek
--  pod konkretny sklep.
--
--  Zapisujemy tylko to, co i tak jest w aplikacji: nazwe rzeczy, alejke
--  i godzine. Zadnej lokalizacji, zadnych cen, zadnego sledzenia w tle.
--
--  Mozna puszczac wielokrotnie.
-- ======================================================================

create table if not exists public.wyprawy (
  id         text primary key,
  sklep      text,
  kiedy      timestamptz not null default now(),
  pozycje    jsonb       not null default '[]'::jsonb,
  zmieniony  timestamptz not null default now()
);

alter table public.wyprawy enable row level security;

drop policy if exists "domownicy" on public.wyprawy;
create policy "domownicy" on public.wyprawy
  for all to authenticated using (true) with check (true);

grant select, insert, update, delete on public.wyprawy to authenticated;

drop trigger if exists wyprawy_zmieniony on public.wyprawy;
create trigger wyprawy_zmieniony
  before update on public.wyprawy
  for each row execute function public.odswiez_zmieniony();

select 'Gotowe. Wyprawy do sklepu maja gdzie sie zapisywac.' as wynik;
