# Wspólna lista dla dwóch telefonów — instrukcja (ok. 10 minut)

Robi się to **raz**. Potem Ty i żona widzicie tę samą listę, a zmiany
pojawiają się u drugiej osoby **na żywo**, bez odświeżania.

Konto na Supabase już masz — to samo, na którym stoją bębny.
Darmowy pakiet pozwala na **2 aktywne projekty**, więc ten będzie drugi i nic nie kosztuje.

---

## 1. Nowy projekt

1. Wejdź na **https://supabase.com/dashboard** i zaloguj się.
2. **New project**:
   - Name: `spizarnia`
   - Database Password: kliknij **Generate** i **zapisz w menedżerze haseł**.
     Do aplikacji nie będzie potrzebne — ale bez niego nie wejdziesz później do bazy.
   - Region: **Central EU (Frankfurt)**
3. Poczekaj ok. 2 minut, aż projekt wstanie.

## 2. Tabele

1. Menu po lewej → **SQL Editor** → **New query**.
2. Wklej **całą** zawartość pliku `supabase/setup.sql` i kliknij **Run**.
3. Na dole ma się pokazać `Baza gotowa. Tabele: produkty, dopiski, ustawienia.`

## 3. Zamknij drzwi przed obcymi

**Authentication** → **Sign In / Providers** → **Email**:
- wyłącz **Allow new users to sign up**.

Bez tego ktoś przypadkowy mógłby założyć sobie konto i grzebać Wam w liście zakupów.

## 4. Konto dla domu

**Authentication** → **Users** → **Add user** → **Create new user**:

- Email: `dom@spizarnia.dom`
- Password: wymyśl hasło, **min. 8 znaków**, i zapisz w menedżerze haseł
- zaznacz **Auto Confirm User**

To jedno konto dla Was obojga — logujecie się tym samym. Jeśli kiedyś będziecie chcieli
widzieć, kto co zmienił, założymy drugie konto i dopiszę to w aplikacji.

Hasło zmienia się tu samo: **Users** → przy użytkowniku **⋯** → **Reset password**.

## 5. Klucze

**Project Settings** → **API Keys** (albo **Data API**). Skopiuj dwie rzeczy:

- **Project URL** — wygląda jak `https://cosdlugiego.supabase.co`
- klucz **anon** / **publishable** — długi napis zaczynający się od `sb_publishable_…`
  albo od `eyJ…`

**Wklej mi oba w czacie.** Są jawne z założenia, więc można je wkleić — chroni je
logowanie z punktu 4.

**NIE wklejaj:** klucza `service_role` / `secret` ani hasła do bazy z punktu 1.
Te dwie rzeczy zostają u Ciebie.

---

## Co dalej

Gdy dostanę klucze, wpiszę je do `config.js`, wyślę stronę na serwer i dostaniesz
jeden adres. Otwieracie go oboje na telefonach, logujecie się raz kontem z punktu 4
i gotowe — jedna lista dla całego domu.

## Dobrze wiedzieć

- **Darmowy projekt usypia po tygodniu bez ruchu.** Każde wejście na stronę to ruch,
  więc przy codziennym używaniu nie zaśnie. Gdyby zasnął, przyjdzie e-mail,
  a obudzenie to jedno kliknięcie.
- **Limit:** 500 MB bazy. Lista zakupów zajmuje ułamek procenta tego.
- **W sklepie bez zasięgu** aplikacja dalej działa: pokazuje ostatnią listę i zapamiętuje,
  co odhaczyłaś. Wyśle to do bazy, gdy wróci zasięg.
