-- ======================================================================
--  Spizarnia - reczne wrzucanie do koszyka
--  Wklej w Supabase: SQL Editor -> New query -> Run
--
--  chce_kupic = ktos dotknal koszyka przy produkcie, wiec ma byc
--  na liscie zakupow, nawet jesli zapas jeszcze jest.
--
--  Mozna puszczac wielokrotnie.
-- ======================================================================

alter table public.produkty
  add column if not exists chce_kupic boolean not null default false;

select 'Gotowe. Przycisk koszyka ma gdzie zapisywac.' as wynik;
