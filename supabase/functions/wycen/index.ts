// ======================================================================
//  wycen - liczy kalorie ze zdjecia talerza
//
//  Po co: aplikacja to zwykla strona i nie ma czym "popatrzec" na
//  zdjecie. Ta funkcja bierze fotografie z prywatnego kubelka, pyta
//  model Gemini, co na niej jest, i zapisuje wartosci przy posilku.
//
//  Klucz do Gemini siedzi w sekretach projektu (GEMINI_KEY). Telefon
//  go nie widzi i nie ma go w repozytorium.
//
//  Wywolanie:  POST { "id": "<id wpisu z na_jutro>" }
//  Odpowiedz:  { kcal, bialko, tluszcz, wegle, opis, pewnosc }
// ======================================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const NAGLOWKI = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};
const odpowiedz = (d: unknown, kod = 200) =>
  new Response(JSON.stringify(d), { status: kod, headers: NAGLOWKI });

/* Kilka nazw, bo Google wylacza starsze modele bez uprzedzenia. Bierzemy
   pierwszy, ktory odpowie. "Myslenie" wylaczamy - przy liczeniu kalorii
   nic nie wnosi, a potrafi ciagnac odpowiedz ponad minute. */
const MODELE = ["gemini-flash-latest", "gemini-3.8-flash", "gemini-2.5-flash"];
const CZAS_NA_ODPOWIEDZ = 25000;

const POLECENIE_ZDJECIE = `Jesteś dietetykiem. Na zdjęciu jest talerz z jedzeniem.

Oszacuj, co na nim leży i ile tego jest w gramach, a potem policz wartości
dla CAŁEJ widocznej porcji.

Odpowiedz WYŁĄCZNIE obiektem JSON, bez komentarza i bez bloku kodu:
{"opis":"krótko po polsku, co widzisz, z gramaturą",
 "kcal":liczba,"bialko":liczba,"tluszcz":liczba,"wegle":liczba,
 "pewnosc":"wysoka"|"srednia"|"niska"}

Zasady:
- gramatura to oszacowanie wielkości porcji na zdjęciu, nie wielkość opakowania;
- jeśli nie widać, czy coś jest smażone czy gotowane, przyjmij gotowane
  i napisz o tym w opisie;
- jeśli zdjęcie jest nieczytelne albo nie ma na nim jedzenia, odpowiedz
  {"blad":"nie widzę jedzenia"};
- tłuszcz oszacuj ostrożnie - zaniżenie jest gorsze niż zawyżenie.`;

const POLECENIE_OPIS = `Jesteś dietetykiem. Ktoś opisał słowami, co zjadł.

Policz wartości odżywcze dla CAŁEJ opisanej porcji. Opis bywa pisany
szybko, z literówkami i skrótami - domyśl się, co autor miał na myśli
("guraczki" to ogórki, "grobo tarte" to grubo tarte, "indyk na wodzie
robiony" to pierś z indyka gotowana).

Odpowiedz WYŁĄCZNIE obiektem JSON, bez komentarza i bez bloku kodu:
{"opis":"to, co zrozumiałeś, po polsku, z gramaturą",
 "kcal":liczba,"bialko":liczba,"tluszcz":liczba,"wegle":liczba,
 "pewnosc":"wysoka"|"srednia"|"niska"}

Zasady:
- gdy gramatura jest podana, trzymaj się jej dokładnie;
- gdy jej nie ma, przyjmij typową porcję dla dorosłego i napisz w opisie,
  ile założyłeś;
- gdy nie wiadomo, czy coś smażone czy gotowane, przyjmij gotowane;
- liczby podaj dla potrawy GOTOWEJ, nie dla surowych składników;
- tłuszcz oszacuj ostrożnie - zaniżenie jest gorsze niż zawyżenie;
- nigdy nie odmawiaj z powodu literówki. Policz najlepiej, jak umiesz,
  i zaznacz niższą pewność.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: NAGLOWKI });
  if (req.method !== "POST") return odpowiedz({ blad: "tylko POST" }, 405);

  const klucz = Deno.env.get("GEMINI_KEY");
  if (!klucz) return odpowiedz({ blad: "brak klucza GEMINI_KEY w sekretach projektu" }, 500);

  // Tozsamosc pytajacego sprawdza sam Supabase po naglowku Authorization.
  // Bez niego nikt obcy nie siegnie do zdjec.
  const autoryzacja = req.headers.get("Authorization") || "";
  if (!autoryzacja) return odpowiedz({ blad: "trzeba być zalogowanym" }, 401);

  let id = "";
  try { id = String((await req.json())?.id || ""); }
  catch { return odpowiedz({ blad: "zle zapytanie" }, 400); }
  if (!id) return odpowiedz({ blad: "brakuje id posiłku" }, 400);

  const db = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: autoryzacja } } },
  );

  const { data: wpis, error: bladWpisu } = await db
    .from("na_jutro").select("id, nazwa, zdjecie, opis").eq("id", id).single();
  if (bladWpisu || !wpis) return odpowiedz({ blad: "nie ma takiego posiłku" }, 404);
  if (!wpis.zdjecie && !wpis.opis)
    return odpowiedz({ blad: "ten posiłek nie ma ani zdjęcia, ani opisu" }, 400);

  // Zdjecie jest opcjonalne. Sam opis wystarczy, zeby policzyc posilek -
  // i tak jest taniej oraz dokladniej, bo gramatura jest podana wprost.
  let base64: string | null = null;
  if (wpis.zdjecie){
    const { data: plik } = await db.storage.from("posilki").download(wpis.zdjecie);
    if (plik){
      const bajty = new Uint8Array(await plik.arrayBuffer());
      let binarne = "";
      for (let i = 0; i < bajty.length; i += 8192)
        binarne += String.fromCharCode(...bajty.subarray(i, i + 8192));
      base64 = btoa(binarne);
    }
  }

  const opisPosilku = [wpis.nazwa, wpis.opis].filter(Boolean).join(" - ");
  const podpowiedz = base64
    ? (wpis.opis ? POLECENIE_ZDJECIE + `\n\nOsoba dopisała: "${wpis.opis}". Potraktuj to jako wskazówkę.`
                 : POLECENIE_ZDJECIE)
    : POLECENIE_OPIS + `\n\nPosiłek: "${opisPosilku}"`;

  const cialo = {
    contents: [{ parts: base64
      ? [{ text: podpowiedz }, { inline_data: { mime_type: "image/jpeg", data: base64 } }]
      : [{ text: podpowiedz }] }],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: "application/json",
      maxOutputTokens: 600,
      thinkingConfig: { thinkingBudget: 0 },
    },
  };

  let dane: any = null, ostatniBlad = "";
  for (const model of MODELE){
    const stoper = AbortSignal.timeout(CZAS_NA_ODPOWIEDZ);
    let odp: Response;
    try {
      odp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        { method: "POST", signal: stoper,
          headers: { "Content-Type": "application/json", "x-goog-api-key": klucz },
          body: JSON.stringify(cialo) });
    } catch (e) {
      ostatniBlad = `model ${model} nie odpowiedział w ${CZAS_NA_ODPOWIEDZ / 1000} s`;
      continue;
    }

    if (odp.ok){ dane = await odp.json(); break; }

    const tresc = await odp.text();
    if (odp.status === 429)
      return odpowiedz({ blad: "darmowy limit Gemini na dziś wyczerpany, spróbuj jutro" }, 429);
    // 404 to wylaczony model - probujemy nastepnego. Inne bledy tez,
    // bo nie ma po co przerywac, skoro zostaly jeszcze nazwy.
    ostatniBlad = `${model}: ${tresc.slice(0, 200)}`;
  }

  if (!dane) return odpowiedz({ blad: "Gemini nie odpowiedział — " + ostatniBlad }, 502);

  const dane = await odp.json();
  const tekst = dane?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  let wynik: any = null;
  try { wynik = JSON.parse(tekst); }
  catch {
    const m = tekst.match(/\{[\s\S]*\}/);
    if (m) { try { wynik = JSON.parse(m[0]); } catch { /* nic */ } }
  }
  if (!wynik)       return odpowiedz({ blad: "nie zrozumiałem odpowiedzi modelu" }, 502);
  if (wynik.blad)   return odpowiedz({ blad: String(wynik.blad) }, 422);

  const liczba = (x: unknown) => {
    const n = Number(x);
    return Number.isFinite(n) && n >= 0 && n < 10000 ? Math.round(n * 10) / 10 : null;
  };
  const kcal = liczba(wynik.kcal);
  if (kcal === null) return odpowiedz({ blad: "model nie podał kalorii" }, 502);

  const zapis = {
    kcal,
    bialko:  liczba(wynik.bialko)  ?? 0,
    tluszcz: liczba(wynik.tluszcz) ?? 0,
    wegle:   liczba(wynik.wegle)   ?? 0,
    // Opis zostaje widoczny, zeby bylo wiadomo, z czego wzielo sie te
    // kalorie - i zeby dalo sie poprawic, gdy model sie pomylil.
    opis: (wpis.opis || String(wynik.opis || "").slice(0, 300)) +
          (wynik.pewnosc === "niska" ? " (oszacowanie niepewne)" : ""),
  };

  const { error: bladZapisu } = await db.from("na_jutro").update(zapis).eq("id", id);
  if (bladZapisu) return odpowiedz({ blad: "nie udało się zapisać: " + bladZapisu.message }, 500);

  return odpowiedz({ ...zapis, pewnosc: wynik.pewnosc || "srednia" });
});
