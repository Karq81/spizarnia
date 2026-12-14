# Projekt: Spiżarnia

Domowa aplikacja dla dwóch osób — autora i jego żony. Ma odpowiadać na trzy pytania:
**co mamy w domu**, **co się kończy i trzeba kupić**, **co z tego ugotować**.
Dieta w domu jest lekkostrawna, łagodna dla woreczka żółciowego.

## Dla kogo to jest

Dwoje dorosłych, nie programistów. Żona używa tego **w sklepie, jedną ręką, w pośpiechu**.
To znaczy: duże przyciski, żadnych ukrytych gestów, nic, co wymaga myślenia.

## Czego tu NIE ma i nie ma być

- kont, logowania, rejestracji
- reklam, ocen aplikacji, powiadomień marketingowych
- uprawnień, których aplikacja nie potrzebuje
- ekranów z dziesiątkami ustawień

## Struktura

```
index.html             <- układ czterech zakładek, ekran logowania, cały wygląd
app.js                 <- logika, kolejka zmian, nasłuch zmian na żywo
config.js              <- adres i jawny klucz bazy (klucz secret NIGDY tutaj)
supabase/setup.sql     <- tabele, reguły dostępu, realtime
supabase/INSTRUKCJA.md <- co właściciel musi wyklikać raz, ręcznie
robots.txt             <- strona ma nie trafić do Google
```

Zakładki: **Spiżarnia** (stan domu), **Zakupy** (co kupić), **Kuchnia** (gotowe pytanie
o posiłek), **Dieta** (zasady + kopia zapasowa).

## Jak działa lista zakupów

Każdy produkt ma `ilosc` i `minimum`. Gdy `ilosc <= minimum`, produkt **sam** pojawia się
na liście zakupów. Nic nie trzeba dopisywać ręcznie — to jest sedno aplikacji.
Dopiski ręczne (`dane.dopiski`) są tylko dodatkiem.

## Stan danych

Dane leżą w **Supabase** — wspólnej bazie dla obu telefonów. To jest sedno projektu:
mąż zmienia coś w domu, żonie w sklepie lista odświeża się sama (realtime).

Tabele: `produkty`, `dopiski`, `ustawienia` (tam zasady diety). Schemat i reguły
dostępu: `supabase/setup.sql`. Konto zakłada właściciel w panelu Supabase,
rejestracja z ulicy jest wyłączona.

**Bez zasięgu aplikacja dalej działa.** Zmiany idą najpierw na ekran, potem do kolejki
w `localStorage`, a stamtąd do bazy, gdy wróci internet. Funkcja `dopiszDoKolejki()`
i `wyslijKolejke()` w `app.js`. To nie jest ozdobnik — odhaczanie listy dzieje się
w sklepie, gdzie zasięgu często nie ma.

Reguła przy zmianach: **najpierw zmień `dane` i przerysuj ekran, potem dopisz do kolejki.**
Nigdy odwrotnie — użytkownik nie może czekać na sieć.

## Dieta — zasada, od której nie odstępujemy

Zasady wpisane w aplikacji to **ogólne, powszechnie znane wskazówki diety lekkostrawnej,
wyraźnie oznaczone jako NIE zalecenie lekarskie**. Pole w zakładce Dieta jest edytowalne
właśnie po to, żeby wpisali tam to, co dostali od swojego lekarza.

**Nigdy nie przedstawiaj własnych propozycji dietetycznych jako porady medycznej.**
Aplikacja ma trzymać ich zasady, nie nasze.

## Zakładka Kuchnia

Składa gotowe pytanie z zawartości domu + zasad diety, kopiuje do schowka i otwiera
Claude w przeglądarce. Bez kont, bez kluczy API, bez kosztów.

Wbudowany czat w aplikacji jest możliwy, ale wymaga klucza API (rozliczanego osobno od
abonamentu Claude) i małego pośrednika na serwerze, bo klucza nie wolno trzymać w stronie.
To osobna decyzja autora, nie robimy tego z własnej inicjatywy.

## Język

Wszystko po polsku — nazwy w kodzie też. `wczytaj`, `zapisz`, `rysujSpizarnie`, `dane.produkty`.
