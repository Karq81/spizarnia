-- ======================================================================
--  Spizarnia - brakujaca kolumna "pora" w tabeli posilkow
--
--  Zapis posilku wysylal pole "pora", ktorego tabela nie miala. Baza
--  odrzucala caly wiersz, wiec posilek zostawal tylko w telefonie,
--  ktory go dodal - i na zawsze wisial jako "czeka na wycene kalorii",
--  bo nigdzie indziej go nie bylo.
-- ======================================================================

alter table public.na_jutro add column if not exists pora text;
