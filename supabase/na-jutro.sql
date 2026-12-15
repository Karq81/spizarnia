-- ======================================================================
--  Spizarnia - jedzenie na nastepny dzien
--
--  Lista tego, co szykujecie na jutro. Czysci sie sama, ale NIE o
--  polnocy: jedzenie robi sie wieczorem, wiec o polnocy lista bylaby
--  juz w polowie zrobiona i znikalaby w srodku roboty.
--
--  Zamiast kasowac, kazdy wpis pamieta, ktorego "dnia szykowania"
--  dotyczy. Pokazujemy tylko biezacy, reszta sama schodzi z oczu i nic
--  nie ginie.
--
--  Mozna puszczac wielokrotnie.
-- ======================================================================

create table if not exists public.na_jutro (
  id         uuid primary key default gen_random_uuid(),
  nazwa      text        not null,
  zestaw     text,                                 -- nazwa zestawu, jesli z gotowca
  zrobione   boolean     not null default false,
  dzien      date        not null default current_date,
  zmieniony  timestamptz not null default now()
);

create index if not exists na_jutro_dzien_idx on public.na_jutro (dzien);

alter table public.na_jutro enable row level security;

drop policy if exists "domownicy" on public.na_jutro;
create policy "domownicy" on public.na_jutro
  for all to authenticated using (true) with check (true);

grant select, insert, update, delete on public.na_jutro to authenticated;

drop trigger if exists na_jutro_zmieniony on public.na_jutro;
create trigger na_jutro_zmieniony
  before update on public.na_jutro
  for each row execute function public.odswiez_zmieniony();

alter publication supabase_realtime add table public.na_jutro;

select 'Gotowe. Jedzenie na nastepny dzien ma gdzie sie zapisywac.' as wynik;
