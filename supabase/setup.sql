-- ======================================================================
--  Spiżarnia — baza wspólna dla domowników
--  Wklej całość w Supabase: SQL Editor -> New query -> Run
--  Można puszczać wielokrotnie, nic nie zepsuje.
-- ======================================================================

-- ------------------------- tabele -------------------------

create table if not exists public.produkty (
  id         uuid primary key default gen_random_uuid(),
  nazwa      text        not null,
  kategoria  text        not null default 'szafka',
  jednostka  text        not null default 'szt.',
  ilosc      numeric     not null default 0,
  minimum    numeric     not null default 0,
  dieta      text,                                   -- ok | ostroznie | unikac | NULL
  kupione    boolean     not null default false,     -- odhaczone w sklepie
  zmieniony  timestamptz not null default now()
);

create table if not exists public.dopiski (
  id       uuid primary key default gen_random_uuid(),
  nazwa    text        not null,
  kupione  boolean     not null default false,
  dodany   timestamptz not null default now()
);

create table if not exists public.ustawienia (
  klucz    text primary key,
  wartosc  text not null default ''
);

alter table public.produkty add column if not exists kupione boolean not null default false;

-- „ok | ostroznie | unikac | nic” — pilnujemy, żeby nie wpadło nic innego
do $$
begin
  alter table public.produkty
    add constraint produkty_dieta_ok check (dieta in ('ok','ostroznie','unikac'));
exception when duplicate_object then null;
end $$;

create index if not exists produkty_kategoria_idx on public.produkty (kategoria);

-- ------------------------- kto ma dostęp -------------------------
-- Tylko zalogowani domownicy. Konta zakłada właściciel w panelu Supabase,
-- rejestracja z ulicy jest wyłączona (punkt 3 instrukcji).

alter table public.produkty   enable row level security;
alter table public.dopiski    enable row level security;
alter table public.ustawienia enable row level security;

drop policy if exists "domownicy" on public.produkty;
create policy "domownicy" on public.produkty
  for all to authenticated using (true) with check (true);

drop policy if exists "domownicy" on public.dopiski;
create policy "domownicy" on public.dopiski
  for all to authenticated using (true) with check (true);

drop policy if exists "domownicy" on public.ustawienia;
create policy "domownicy" on public.ustawienia
  for all to authenticated using (true) with check (true);

-- ------------------------- uprawnienia dla aplikacji -------------------------
-- Same reguły (policies) nie wystarczą: role API muszą jeszcze mieć GRANT.
-- Przy nowym projekcie Supabase zwykle nadaje je sam, ale wpisujemy to wprost,
-- żeby plik działał niezależnie od ustawień projektu.

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.produkty   to authenticated;
grant select, insert, update, delete on public.dopiski    to authenticated;
grant select, insert, update, delete on public.ustawienia to authenticated;

-- ------------------------- zmiany na żywo -------------------------
-- Dzięki temu telefon żony w sklepie sam się odświeża, gdy mąż
-- coś zmieni w domu — i odwrotnie.

do $$
begin
  alter publication supabase_realtime add table public.produkty;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.dopiski;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.ustawienia;
exception when duplicate_object then null;
end $$;

-- ------------------------- znacznik zmiany -------------------------

create or replace function public.odswiez_zmieniony()
returns trigger language plpgsql as $$
begin
  new.zmieniony := now();
  return new;
end $$;

drop trigger if exists produkty_zmieniony on public.produkty;
create trigger produkty_zmieniony
  before update on public.produkty
  for each row execute function public.odswiez_zmieniony();

-- ------------------------- zasady diety -------------------------
-- Wstawiamy tylko raz. Jeśli domownicy już coś wpisali, nie ruszamy.

insert into public.ustawienia (klucz, wartosc)
values ('zasady', 'Dieta lekkostrawna — wpiszcie tutaj zalecenia od swojego lekarza.')
on conflict (klucz) do nothing;

-- ------------------------- gotowe -------------------------
select 'Baza gotowa. Tabele: produkty, dopiski, ustawienia.' as wynik;
