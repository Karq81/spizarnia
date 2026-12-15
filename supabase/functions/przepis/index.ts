// ======================================================================
//  przepis - czyta skladniki z podanej strony z przepisem
//
//  Po co: przegladarka nie moze sama pobrac cudzej strony (blokada CORS),
//  wiec robi to ta funkcja po stronie serwera i oddaje gotowa liste.
//
//  Wywolanie:  POST { "url": "https://..." }
//  Odpowiedz:  { tytul, zrodlo, skladniki: [...] }
//
//  Dane bierzemy z tego, co strona sama publikuje dla wyszukiwarek:
//  schema.org Recipe - albo jako JSON-LD, albo jako mikrodane w HTML.
// ======================================================================

import { DOMParser } from "https://deno.land/x/deno_dom@v0.1.45/deno-dom-wasm.ts";

const NAGLOWKI = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};

const odpowiedz = (dane: unknown, kod = 200) =>
  new Response(JSON.stringify(dane), { status: kod, headers: NAGLOWKI });

/* Nie pozwalamy siegac do sieci domowej ani do samego serwera. */
function adresBezpieczny(u: URL): boolean {
  if (u.protocol !== "https:" && u.protocol !== "http:") return false;
  const h = u.hostname.toLowerCase();
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local")) return false;
  if (h === "0.0.0.0" || h === "::1" || h === "[::1]") return false;
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h)) return false;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return false;
  if (/^169\.254\./.test(h)) return false;           // adresy autokonfiguracji
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h) === false && !h.includes(".")) return false;
  return true;
}

/* Z JSON-LD: szukamy w glab obiektu typu Recipe. */
function zJsonLd(dok: any): any {
  const bloki = dok.querySelectorAll('script[type="application/ld+json"]');
  let znaleziony: any = null;
  const szukaj = (o: any) => {
    if (!o || typeof o !== "object" || znaleziony) return;
    if (Array.isArray(o)) { o.forEach(szukaj); return; }
    const t = o["@type"];
    if (t === "Recipe" || (Array.isArray(t) && t.includes("Recipe"))) { znaleziony = o; return; }
    Object.values(o).forEach(szukaj);
  };
  for (const b of bloki) {
    try { szukaj(JSON.parse((b as any).textContent ?? "")); } catch { /* blok nie jest poprawnym JSON-em */ }
  }
  return znaleziony;
}

const sprzataj = (s: string) => s.replace(/\s+/g, " ").trim();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: NAGLOWKI });

  let adres = "";
  try { adres = (await req.json())?.url ?? ""; } catch { /* puste cialo */ }
  if (!adres) return odpowiedz({ blad: "Nie podano adresu strony." }, 400);

  let u: URL;
  try { u = new URL(adres); } catch { return odpowiedz({ blad: "To nie wyglada na adres strony." }, 400); }
  if (!adresBezpieczny(u)) return odpowiedz({ blad: "Tego adresu nie otworze." }, 400);

  let html = "";
  try {
    const czas = AbortSignal.timeout(12000);
    const r = await fetch(u.toString(), {
      signal: czas,
      redirect: "follow",
      headers: { "User-Agent": "Mozilla/5.0 (compatible; SpizarniaBot/1.0)", "Accept": "text/html" },
    });
    if (!r.ok) return odpowiedz({ blad: "Strona nie odpowiedziala (" + r.status + ")." }, 502);
    const typ = r.headers.get("content-type") ?? "";
    if (!typ.includes("html")) return odpowiedz({ blad: "Pod tym adresem nie ma strony z przepisem." }, 415);
    html = (await r.text()).slice(0, 3_000_000);
  } catch {
    return odpowiedz({ blad: "Nie udalo sie otworzyc tej strony." }, 502);
  }

  const dok = new DOMParser().parseFromString(html, "text/html");
  if (!dok) return odpowiedz({ blad: "Nie udalo sie odczytac strony." }, 502);

  let tytul = "";
  let skladniki: string[] = [];

  // 1) JSON-LD
  const p = zJsonLd(dok);
  if (p) {
    tytul = sprzataj(String(p.name ?? ""));
    const sk = p.recipeIngredient ?? p.ingredients ?? [];
    skladniki = (Array.isArray(sk) ? sk : [sk])
      .map((x: any) => sprzataj(typeof x === "string" ? x : (x?.name ?? "")))
      .filter(Boolean);
  }

  // 2) mikrodane w HTML - tak robi np. Ania Gotuje
  if (!skladniki.length) {
    skladniki = [...dok.querySelectorAll('[itemprop="recipeIngredient"], [itemprop="ingredients"]')]
      .map((e: any) => sprzataj(e.textContent ?? ""))
      .filter(Boolean);
  }

  // 3) zwykly HTML - pojemnik, ktorego klasa mowi o skladnikach,
  //    np. Kwestia Smaku: <div class="field-name-field-skladniki"><ul><li>...
  if (!skladniki.length) {
    const kandydaci = [...dok.querySelectorAll(
      '[class*="skladnik"],[class*="skladnik" i],[id*="skladnik"],' +
      '[class*="ingredient"],[class*="ingredient" i],[id*="ingredient"],' +
      '[class*="sk\u0142adnik"],[id*="sk\u0142adnik"]'
    )];
    let najlepszy: any = null, ile = 0;
    for (const k of kandydaci) {
      const li = (k as any).querySelectorAll("li");
      if (li.length > ile) { ile = li.length; najlepszy = k; }
    }
    if (najlepszy && ile >= 2) {
      skladniki = [...(najlepszy as any).querySelectorAll("li")]
        .map((e: any) => sprzataj(e.textContent ?? ""))
        .filter(Boolean);
    }
  }

  if (!tytul) tytul = sprzataj(dok.querySelector("h1")?.textContent ?? "") ||
                      sprzataj(dok.querySelector("title")?.textContent ?? "");

  // bez powtorzen, rozsadna dlugosc
  skladniki = [...new Set(skladniki)].filter((s) => s.length <= 200).slice(0, 60);

  if (!skladniki.length)
    return odpowiedz({ blad: "Ta strona nie podaje skladnikow w sposob, ktory umiem odczytac.", tytul, zrodlo: u.hostname }, 404);

  return odpowiedz({ tytul, zrodlo: u.hostname, adres: u.toString(), skladniki });
});
