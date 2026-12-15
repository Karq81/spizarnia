-- ======================================================================
--  Spizarnia - zdjecia posilkow
--
--  Zdjecie talerza ladu je w prywatnym koszu "posilki". Czyta i pisze
--  tylko zalogowany domownik - nikt z ulicy nie zobaczy, co jedli.
--
--  Posilek ze zdjeciem i bez kalorii = "czeka na wycene". Dopiero gdy
--  ktos wpisze kcal, liczy sie do dnia. Zero zgadywania w tle.
--
--  Mozna puszczac wielokrotnie.
-- ======================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('posilki', 'posilki', false, 6291456,
        array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
   set public = false,
       file_size_limit = excluded.file_size_limit,
       allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "domownik czyta zdjecia"  on storage.objects;
drop policy if exists "domownik dodaje zdjecia" on storage.objects;
drop policy if exists "domownik kasuje zdjecia" on storage.objects;

create policy "domownik czyta zdjecia" on storage.objects
  for select to authenticated using (bucket_id = 'posilki');

create policy "domownik dodaje zdjecia" on storage.objects
  for insert to authenticated with check (bucket_id = 'posilki');

create policy "domownik kasuje zdjecia" on storage.objects
  for delete to authenticated using (bucket_id = 'posilki');

alter table public.na_jutro add column if not exists zdjecie text;
alter table public.na_jutro add column if not exists opis   text;

select (select count(*) from storage.buckets where id = 'posilki') as kosz,
       (select count(*) from pg_policies
         where tablename = 'objects' and policyname like 'domownik%') as regul;
