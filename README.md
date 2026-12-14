# Spiżarnia

Domowa aplikacja dla dwóch osób: co mamy w domu, co się kończy, co kupić,
i co z tego ugotować przy diecie lekkostrawnej.

**Otwórz:** https://karq81.github.io/spizarnia/

## Stan na dziś

- Dane siedzą **w pamięci telefonu** (localStorage) — każdy telefon ma swoją listę.
- Wspólna lista dla dwóch telefonów to następny krok (baza po stronie internetu).
- Zakładka Kuchnia składa gotowe pytanie z zawartości domu i zasad diety,
  kopiuje do schowka i otwiera Claude. Bez kont i bez kosztów.

## Pliki

- `index.html` — wygląd i układ zakładek
- `app.js` — cała logika; wymiana danych przechodzi przez `wczytaj()` i `zapisz()`,
  więc podmiana pamięci telefonu na wspólną bazę to jedno miejsce w kodzie

## Zasady diety

Wpisane w aplikacji zasady to **ogólne wskazówki, nie zalecenie lekarskie**.
Zakładka Dieta jest edytowalna — należy wpisać tam to, co powiedział lekarz.
