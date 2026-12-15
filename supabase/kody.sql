-- ======================================================================
--  Spizarnia - kody kreskowe
--  Wklej w Supabase: SQL Editor -> New query -> Run
--
--  kod = kod kreskowy z opakowania. Raz zeskanowany i opisany, jest
--  pamietany na zawsze - nastepnym razem rozpoznaje sie natychmiast,
--  nawet bez internetu.
--
--  Mozna puszczac wielokrotnie.
-- ======================================================================

alter table public.produkty add column if not exists kod text;

create index if not exists produkty_kod_idx
  on public.produkty (kod) where kod is not null;

select 'Gotowe. Skaner ma gdzie zapisywac kody.' as wynik;
