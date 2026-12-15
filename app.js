'use strict';

/* ======================================================================
   Spiżarnia — wspólna lista domu.

   Dane leżą w bazie Supabase, więc oba telefony widzą to samo.
   Każda zmiana idzie najpierw na ekran, potem do bazy. Gdy nie ma zasięgu,
   zmiany czekają w kolejce i wyjdą same, kiedy zasięg wróci — to jest
   ważne, bo odhaczanie listy dzieje się w sklepie.
   ====================================================================== */

/* Numer wersji plikow z danymi. Bez niego telefon trzyma w pamieci
   stary katalog i stare przepisy, nawet po aktualizacji aplikacji.
   Podnies go po kazdej zmianie sklep.json / przepisy.json / trwalosc.json. */
const WERSJA_DANYCH = 27;

const KLUCZ_CACHE   = 'spizarnia.cache';
const KLUCZ_KOLEJKA = 'spizarnia.kolejka';
const KLUCZ_STARY   = 'spizarnia.v1';      // wersja sprzed wspólnej bazy
const KLUCZ_MAIL    = 'spizarnia.mail';
const KLUCZ_JA      = 'spizarnia.ja';      // kim jest wlasciciel TEGO telefonu

const KATEGORIE = {
  lodowka:    'Lodówka',
  drzwi:      'Drzwi lodówki',
  zamrazarka: 'Zamrażarka',
  szafka:     'Szafka w kuchni',
  spizarnia:  'Spiżarnia (półki)',
  warzywa:    'Warzywa i owoce',
  chemia:     'Chemia i dom',
  inne:       'Inne'
};
const KOLEJNOSC = ['lodowka','drzwi','warzywa','zamrazarka','szafka','spizarnia','chemia','inne'];
/* Sklepy i sciezki po nich.

   Kolejnosc alejek rozni sie miedzy sieciami, a nawet miedzy sklepami tej
   samej sieci. To, co tu jest, to punkt wyjscia - po pierwszych zakupach
   wystarczy poprzestawiac strzalkami i zostanie juz na zawsze.

   O Lidlu udalo sie znalezc dwie rzeczy: alejki biegna wzdluz sklepu, a
   lady chlodnicze stoja na jego koncu; pieczywo wiekszosc marketow stawia
   dzis przy wyjsciu. Dlatego u Lidla nabial i miesa sa daleko, a pieczywo
   na samym koncu. O Penny i Aldi nic pewnego nie znalazlem - tam kolejnosc
   jest po prostu rozsadna i czeka na poprawienie. */

const SKLEPY = [
  { id:'lidl',  nazwa:'Lidl'  },
  { id:'penny', nazwa:'Penny' },
  { id:'aldi',  nazwa:'Aldi'  }
];

const SCIEZKI_DOMYSLNE = {
  lidl:  ['warzywa','sypkie','konserwy','slodycze','chemia','napoje',
          'nabial','mieso','ryby','mrozonki','pieczywo','inne'],
  penny: ['warzywa','pieczywo','nabial','mieso','ryby','mrozonki',
          'sypkie','konserwy','slodycze','napoje','chemia','inne'],
  aldi:  ['warzywa','pieczywo','sypkie','konserwy','slodycze','chemia',
          'napoje','nabial','mieso','ryby','mrozonki','inne']
};

let SCIEZKI  = JSON.parse(JSON.stringify(SCIEZKI_DOMYSLNE));
let sklepAkt = 'lidl';

const sciezka = () => SCIEZKI[sklepAkt] || SCIEZKI_DOMYSLNE.lidl;

const NAZWY_ALEJEK = {
  warzywa:'Warzywa i owoce', pieczywo:'Pieczywo', nabial:'Nabiał',
  mieso:'Mięso i wędliny', ryby:'Ryby', mrozonki:'Mrożonki',
  sypkie:'Sypkie i makarony', konserwy:'Konserwy i sosy',
  slodycze:'Słodycze i przekąski', napoje:'Napoje', chemia:'Chemia i dom',
  inne:'Reszta'
};

/* Gdy produktu nie ma w katalogu, bierzemy to, gdzie lezy w domu. */
const DOM_NA_ALEJKE = {
  lodowka:'nabial', drzwi:'konserwy', zamrazarka:'mrozonki',
  warzywa:'warzywa', szafka:'sypkie', spizarnia:'sypkie', chemia:'chemia', inne:'inne'
};

const ETYKIETY  = { ok:'OK', ostroznie:'OSTROŻNIE', unikac:'UNIKAĆ' };
const SKROTY    = { lodowka:'Lodówka', drzwi:'Drzwi', warzywa:'Warzywa',
                    zamrazarka:'Zamrażarka', szafka:'Szafka', spizarnia:'Spiżarnia',
                    chemia:'Chemia', inne:'Inne' };

/* ---------------- ile czego wytrzymuje ---------------- */

let TRWALOSC = { domyslnie: 14, dni: {} };

fetch('trwalosc.json?v=' + WERSJA_DANYCH).then(r => r.json()).then(d => { TRWALOSC = d; })
  .catch(() => { /* trudno, nowe produkty dostaną wartość domyślną */ });

/* Ile dni zostało do zjedzenia. null, gdy nie wiadomo. */
function zostaloDni(p){
  if (!p.trwalosc || !p.wstawiono) return null;
  const start = new Date(String(p.wstawiono).slice(0,10) + 'T00:00:00');
  if (isNaN(start)) return null;
  const dzis = new Date(); dzis.setHours(0,0,0,0);
  const minelo = Math.round((dzis - start) / 86400000);
  return p.trwalosc - minelo;
}

/* Orientacyjna trwałość dla nowego produktu, po nazwie i po miejscu.

   W zamrażarce wszystko trzyma się miesiącami, a nie dniami — mięso mielone
   w lodówce dwa dni, zamrożone cztery miesiące. Dlatego dla zamrażarki
   bierzemy osobną tabelę; bez tego aplikacja kazałaby wyrzucać dobre jedzenie. */
function zgadnijTrwalosc(nazwa, kategoria){
  const mrozone = kategoria === 'zamrazarka';
  const tabela  = mrozone ? (TRWALOSC.mrozone || {}) : TRWALOSC.dni;
  const domyslna = mrozone ? (TRWALOSC.mrozone_domyslnie || 180) : TRWALOSC.domyslnie;

  const n = bezOgonkow(nazwa);
  for (const [k, v] of Object.entries(tabela))
    if (k.includes(' ') && n.includes(bezOgonkow(k))) return v;

  let naj = null, ocena = 0;
  for (const [k, v] of Object.entries(tabela)){
    if (k.includes(' ')) continue;
    for (const s of naSlowa(n)){
      if (s.length < 3) continue;
      const w = wspolnyPoczatek(bezOgonkow(k), s);
      const o = w / Math.max(k.length, s.length);
      if (w >= 4 && o >= 0.6 && o > ocena){ ocena = o; naj = v; }
    }
  }
  return naj || domyslna;
}

const dzisiaj = () => new Date().toISOString().slice(0,10);

/* ---------------- stan ---------------- */

let db        = null;      // klient Supabase
let dane      = { produkty: [], dopiski: [], zasady: '', nawyki: '', wyprawy: [], zestawy: [], naJutro: [] };
let kolejka   = [];        // zmiany czekające na wysłanie
let polaczony = false;
let ladowanie = false;

const $  = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

const nowyId = () =>
  (crypto.randomUUID ? crypto.randomUUID()
   : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
       const r = Math.random() * 16 | 0;
       return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
     }));

function bezpieczny(t){
  return String(t).replace(/[&<>"']/g, z => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[z]));
}
function ladnaIlosc(n){
  const l = Math.round(Number(n) * 100) / 100;
  return Number.isInteger(l) ? String(l) : String(l).replace('.', ',');
}
function konczySie(p){
  if (p.nie_kupuj === true) return false;          // zdjete z listy recznie
  return p.chce_kupic === true || Number(p.ilosc) <= Number(p.minimum || 0);
}

/* Zdjecie z listy ma dzialac "na teraz", nie na zawsze. Kiedy produkt
   wroci do domu i stan podskoczy ponad prog, znak gasnie sam - inaczej
   rzecz zniknelaby z listy na dobre i nikt by o tym nie pamietal. */
function odswiezZdjeteZListy(){
  for (const p of dane.produkty){
    if (p.nie_kupuj && !p.chce_kupic && Number(p.ilosc) > Number(p.minimum || 0)){
      p.nie_kupuj = false;
      dopiszDoKolejki('zapisz', 'produkty', p);
    }
  }
}

/* ---------------- pamięć telefonu (kopia na czas bez zasięgu) ---------------- */

function zapiszCache(){
  try{
    localStorage.setItem(KLUCZ_CACHE, JSON.stringify(dane));
    localStorage.setItem(KLUCZ_KOLEJKA, JSON.stringify(kolejka));
  }catch(e){ /* pamięć pełna — trudno, baza i tak jest źródłem prawdy */ }
}
function wczytajCache(){
  try{
    const d = JSON.parse(localStorage.getItem(KLUCZ_CACHE));
    if (d && Array.isArray(d.produkty)) dane = { dopiski: [], zasady: '', nawyki: '', wyprawy: [], zestawy: [], naJutro: [], ...d };
  }catch(e){}
  try{
    const k = JSON.parse(localStorage.getItem(KLUCZ_KOLEJKA));
    if (Array.isArray(k)) kolejka = k;
  }catch(e){}
}

/* ---------------- pasek stanu ---------------- */

function stan(tekst, zly){
  const el = $('#stan');
  el.textContent = tekst || '';
  el.classList.toggle('widac', !!tekst);
  el.classList.toggle('blad', !!zly);
}

function odswiezStan(){
  if (!navigator.onLine)   return stan('Brak internetu — zmiany zapiszą się, gdy wróci zasięg.');
  if (kolejka.length)      return stan('Wysyłam ' + kolejka.length + ' zmian…');
  if (!polaczony)          return stan('Brak połączenia z bazą — pracujesz na kopii z telefonu.', true);
  stan('');
}

/* ---------------- kolejka zmian ---------------- */

function dopiszDoKolejki(akcja, tabela, wiersz){
  // nowsza zmiana tego samego wiersza zastępuje starszą
  kolejka = kolejka.filter(o => !(o.tabela === tabela && o.wiersz.id === wiersz.id && o.akcja === akcja));
  kolejka.push({ akcja, tabela, wiersz });
  zapiszCache();
  wyslijKolejke();
}

let wysylanie = false;
async function wyslijKolejke(){
  if (wysylanie || !db || !kolejka.length) return;
  if (!(await zalogowany())) return;
  wysylanie = true;
  odswiezStan();

  while (kolejka.length){
    const o = kolejka[0];
    try{
      const odp = o.akcja === 'skasuj'
        ? await db.from(o.tabela).delete().eq('id', o.wiersz.id)
        : await db.from(o.tabela).upsert(o.wiersz);
      if (odp.error) throw odp.error;
      kolejka.shift();
      polaczony = true;
    }catch(e){
      polaczony = false;
      break;                       // spróbujemy znowu przy następnej okazji
    }
  }

  wysylanie = false;
  zapiszCache();
  odswiezStan();
}

window.addEventListener('online',  () => { odswiezStan(); wyslijKolejke(); });
window.addEventListener('offline', odswiezStan);
setInterval(() => { if (kolejka.length) wyslijKolejke(); }, 20000);

/* ---------------- logowanie ---------------- */

/* Po zmianie osoby wszystko, co od niej zalezy, ma sie przerysowac. */
function rysujWszystko(){
  rysujProfil();
  rysujPolki();
  rysujSpizarnie();
  rysujZakupy();
  rysujPosilki();
  if (typeof PRZEPISY !== 'undefined' && PRZEPISY.length) rysujPrzepisy();
}

function pokazKtoJa(){
  const el = $('#ja');
  $('#ja-guziki').innerHTML = osoby()
    .map(o => '<button data-ja="' + bezpieczny(o) + '">' + bezpieczny(o) + '</button>').join('');
  el.classList.add('widac');
}

document.addEventListener('click', (e) => {
  if (e.target && e.target.id === 'zmien-ja') pokazKtoJa();
});

$('#ja-guziki').onclick = (e) => {
  const b = e.target.closest('[data-ja]');
  if (!b) return;
  ustawJa(b.dataset.ja);
  osobaAkt = b.dataset.ja;
  $('#ja').classList.remove('widac');
  rysujWszystko();
};

async function zalogowany(){
  if (!db) return false;
  const { data } = await db.auth.getSession();
  return !!(data && data.session);
}

function pokazBrame(komunikat){
  $('#brama').classList.add('widac');
  $('#l-mail').value = localStorage.getItem(KLUCZ_MAIL) || '';
  if (komunikat){ $('#l-blad').textContent = komunikat; $('#l-blad').classList.add('widac'); }
  setTimeout(() => ($('#l-mail').value ? $('#l-haslo') : $('#l-mail')).focus(), 60);
}
function schowajBrame(){
  $('#brama').classList.remove('widac');
  $('#l-blad').classList.remove('widac');
  $('#l-haslo').value = '';
}

async function wejdz(){
  const mail  = $('#l-mail').value.trim();
  const haslo = $('#l-haslo').value;
  if (!mail || !haslo) return;

  $('#l-wejdz').disabled = true;
  $('#l-wejdz').textContent = 'Loguję…';
  const { error } = await db.auth.signInWithPassword({ email: mail, password: haslo });
  $('#l-wejdz').disabled = false;
  $('#l-wejdz').textContent = 'Wejdź';

  if (error){
    $('#l-blad').textContent = /Invalid login/i.test(error.message)
      ? 'Nie pasuje konto albo hasło.'
      : 'Nie udało się zalogować: ' + error.message;
    $('#l-blad').classList.add('widac');
    return;
  }
  localStorage.setItem(KLUCZ_MAIL, mail);
  schowajBrame();
  await pobierzWszystko();
  nasluchuj();
}

$('#l-wejdz').onclick = wejdz;
$('#l-haslo').onkeydown = (e) => { if (e.key === 'Enter') wejdz(); };
$('#l-mail').onkeydown  = (e) => { if (e.key === 'Enter') $('#l-haslo').focus(); };

$('#btn-wyloguj').onclick = async () => {
  if (kolejka.length && !confirm('Zostało ' + kolejka.length + ' niewysłanych zmian. Wylogować mimo to?')) return;
  await db.auth.signOut();
  localStorage.removeItem(KLUCZ_CACHE);
  localStorage.removeItem(KLUCZ_KOLEJKA);
  location.reload();
};

/* ---------------- pobieranie z bazy ---------------- */

async function pobierzWszystko(){
  if (!db || ladowanie) return;
  if (kolejka.length){ wyslijKolejke(); return; }   // najpierw wyślij swoje
  ladowanie = true;
  try{
    const [p, d, u, w, j] = await Promise.all([
      db.from('produkty').select('*'),
      db.from('dopiski').select('*'),
      db.from('ustawienia').select('*'),
      db.from('wyprawy').select('*').order('kiedy', { ascending: false }).limit(12),
      db.from('na_jutro').select('*').order('dzien', { ascending: false }).limit(60)
    ]);
    if (p.error) throw p.error;
    if (d.error) throw d.error;

    dane.produkty = p.data || [];
    dane.dopiski  = d.data || [];
    dane.wyprawy  = (w && !w.error && w.data) || dane.wyprawy || [];
    dane.naJutro  = (j && !j.error && j.data) || dane.naJutro || [];
    const ust = {};
    for (const w of (u && u.data) || []) ust[w.klucz] = w.wartosc;
    dane.zasady = ust.zasady || dane.zasady || '';
    dane.nawyki = ust.nawyki ?? dane.nawyki ?? '';
    dane.ostatnieZuzycie = ust.ostatnie_zuzycie ?? dane.ostatnieZuzycie ?? '';
    if (ust.godzina_resetu) dane.godzinaResetu = Number(ust.godzina_resetu) || 16;
    if (ust.ile_osob) ileOsob = Math.min(6, Math.max(1, Number(ust.ile_osob) || 2));
    if (ust.wariant_przepisow && WARIANTY.some(w => w.id === ust.wariant_przepisow))
      wariant = ust.wariant_przepisow;
    if (ust.polki){
      try { const w = JSON.parse(ust.polki); if (Array.isArray(w)) dane.polki = w; }
      catch(e){ /* zepsuty zapis - poczekalnia startuje pusta */ }
    }
    if (ust.wagi){
      try { const w = JSON.parse(ust.wagi); if (Array.isArray(w)) dane.wagi = w; }
      catch(e){ /* zepsuty zapis - bez historii wagi */ }
    }
    if (ust.ile_stalych){
      try { const o = JSON.parse(ust.ile_stalych); if (o && typeof o === 'object') dane.ileStalych = o; }
      catch(e){ /* zepsuty zapis - wszedzie po jednej */ }
    }
    if (ust.stale){
      try { const s = JSON.parse(ust.stale); if (Array.isArray(s)) dane.stale = s; }
      catch(e){ /* zepsuty zapis - bez stalych pozycji */ }
    }
    if (ust.profile){
      try { const p = JSON.parse(ust.profile); if (p && typeof p === 'object') dane.profile = p; }
      catch(e){ /* zepsuty zapis - bez celow */ }
    }
    if (ust.osoby){
      try { const o = JSON.parse(ust.osoby); if (Array.isArray(o) && o.length) dane.osoby = o; }
      catch(e){ /* zepsuty zapis - zostaja domyslne */ }
    }
    if (ust.zestawy){
      try { const z = JSON.parse(ust.zestawy); if (Array.isArray(z)) dane.zestawy = z; }
      catch(e){ /* zepsuty zapis - zostaja te z pamieci telefonu */ }
    }
    if (ust.sciezki){
      try {
        const s = JSON.parse(ust.sciezki);
        for (const sk of SKLEPY)
          if (Array.isArray(s[sk.id]) && s[sk.id].length) SCIEZKI[sk.id] = s[sk.id];
      } catch(e){ /* zepsuty zapis - zostaja domyslne kolejnosci */ }
    }
    if (ust.sklep && SKLEPY.some(s => s.id === ust.sklep)) sklepAkt = ust.sklep;
    polaczony = true;
    zapiszCache();
    $('#zasady').value = dane.zasady;
    $('#nawyki').value = dane.nawyki || '';
    rysujSpizarnie(); rysujZakupy();
    // Posilki tez - inaczej wpis Marty albo kalorie policzone na serwerze
    // pojawialy sie dopiero po przelaczeniu zakladki.
    rysujPosilki();
    await mozeWgracStare();
  }catch(e){
    polaczony = false;
  }
  ladowanie = false;
  odswiezStan();
}

/* przeniesienie tego, co ktoś zdążył wpisać w wersji sprzed wspólnej bazy */
async function mozeWgracStare(){
  if (dane.produkty.length) return;
  let stare = null;
  try{ stare = JSON.parse(localStorage.getItem(KLUCZ_STARY)); }catch(e){ return; }
  if (!stare || !Array.isArray(stare.produkty) || !stare.produkty.length) return;

  if (!confirm('W tym telefonie została lista z ' + stare.produkty.length +
               ' produktami sprzed wspólnej bazy.\nPrzenieść ją do wspólnej listy domu?')) {
    localStorage.removeItem(KLUCZ_STARY);
    return;
  }
  for (const s of stare.produkty){
    const wiersz = {
      id: nowyId(), nazwa: s.nazwa, kategoria: s.kategoria || 'szafka',
      jednostka: s.jednostka || 'szt.', ilosc: Number(s.ilosc) || 0,
      minimum: Number(s.minimum) || 0, dieta: s.dieta || null, kupione: false
    };
    dane.produkty.push(wiersz);
    dopiszDoKolejki('zapisz', 'produkty', wiersz);
  }
  localStorage.removeItem(KLUCZ_STARY);
  rysujSpizarnie();
}

/* ---------------- ikona na pulpicie ---------------- */

/* Chrome na Androidzie sam zglasza, ze strone da sie zainstalowac.
   Przechwytujemy to zgloszenie i pokazujemy wlasny przycisk, zeby nie
   trzeba bylo szukac "Dodaj do ekranu glownego" w menu przegladarki. */
let zaproszenie = null;
const KLUCZ_INSTAL = 'spizarnia.bez-instalacji';

const juzZainstalowane = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  window.navigator.standalone === true;

function mozePokazacInstalacje(){
  if (!zaproszenie || juzZainstalowane()) return;
  if (localStorage.getItem(KLUCZ_INSTAL)) return;
  $('#instaluj').classList.add('widac');
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  zaproszenie = e;
  mozePokazacInstalacje();
});

window.addEventListener('appinstalled', () => {
  $('#instaluj').classList.remove('widac');
  zaproszenie = null;
});

$('#btn-instaluj').onclick = async () => {
  if (!zaproszenie) return;
  $('#instaluj').classList.remove('widac');
  zaproszenie.prompt();
  const { outcome } = await zaproszenie.userChoice;
  zaproszenie = null;
  /* Odmowa nie jest "nigdy wiecej" - pasek wroci przy nastepnym wejsciu,
     chyba ze ktos go sam schowa krzyzykiem. */
  if (outcome !== 'accepted') zaproszenie = null;
};

$('#btn-instaluj-nie').onclick = () => {
  localStorage.setItem(KLUCZ_INSTAL, '1');
  $('#instaluj').classList.remove('widac');
};

/* ---------------- profil i cele ----------------

   Zapotrzebowanie liczymy wzorem Mifflina-St Jeora - tego samego,
   ktorego uzywaja dietetycy. To nadal SZACUNEK: dwie osoby o tej samej
   wadze i wzroscie potrafia sie roznic o 200 kcal. Prawdziwa odpowiedz
   daje waga po dwoch tygodniach, nie wzor.

   Niczego nie nadpisujemy po cichu - wyliczenie wchodzi do celow
   dopiero po dotknieciu przycisku.                                   */

const AKTYWNOSCI = [
  { id:'siedzaca',  x:1.30, opis:'Praca siedząca, mało chodzenia (np. wózek widłowy)' },
  { id:'lekka',     x:1.45, opis:'Biuro + spacer, ok. 7–8 tys. kroków' },
  { id:'srednia',   x:1.60, opis:'Na nogach przez pół dnia albo 3 treningi w tygodniu' },
  { id:'duza',      x:1.75, opis:'Praca fizyczna albo codzienny trening' }
];

const CELE = [
  { id:'utrzymanie', ubytek:0,    opis:'Utrzymać wagę' },
  { id:'wolno',      ubytek:0.25, opis:'Chudnąć spokojnie — 0,25 kg na tydzień' },
  { id:'normalnie',  ubytek:0.5,  opis:'Chudnąć — 0,5 kg na tydzień' }
];

let profilKto = null;

const profilDomyslny = () => ({
  plec:'m', wiek:null, wzrost:null, waga:null,
  aktywnosc:'lekka', cel:'utrzymanie', wagaCel:null
});

function profilOsoby(kto){
  const p = (dane.profile || {})[kto] || {};
  return Object.assign(profilDomyslny(), p);
}

/* Mifflin-St Jeor: spoczynkowa przemiana materii. */
function przemianaSpoczynkowa(p){
  if (!p.waga || !p.wzrost || !p.wiek) return null;
  const baza = 10 * Number(p.waga) + 6.25 * Number(p.wzrost) - 5 * Number(p.wiek);
  return Math.round(baza + (p.plec === 'k' ? -161 : 5));
}

function wyliczCele(p){
  const spm = przemianaSpoczynkowa(p);
  if (!spm) return null;
  const akt = AKTYWNOSCI.find(a => a.id === p.aktywnosc) || AKTYWNOSCI[1];
  const utrzymanie = Math.round(spm * akt.x);
  const cel = CELE.find(c => c.id === p.cel) || CELE[0];
  /* 1 kg tluszczu to ok. 7700 kcal, czyli 0,5 kg/tydzien = 550 kcal/dzien. */
  const minus = Math.round(cel.ubytek * 7700 / 7);
  let kcal = utrzymanie - minus;

  /* Ponizej przemiany spoczynkowej nie schodzimy. Taki deficyt to juz
     nie odchudzanie, tylko glodzenie, i konczy sie efektem jojo. */
  const podloga = Math.max(spm, p.plec === 'k' ? 1200 : 1500);
  const przyciete = kcal < podloga;
  if (przyciete) kcal = podloga;

  const bialko  = Math.round(Number(p.waga) * (cel.ubytek > 0 ? 1.8 : 1.6));
  let tluszcz = Math.round(kcal * 0.28 / 9);

  /* Kto ma wpisany limit tluszczu na posilek, ten ma go z powodu
     zdrowotnego. Wzor nie ma prawa go podniesc. */
  const stary = (dane.profile || {})[profilKto] || {};
  const limitZdrowotny = !!stary.tluszczNaPosilek;
  if (limitZdrowotny && stary.tluszcz) tluszcz = stary.tluszcz;

  return { spm, utrzymanie, kcal, minus, bialko, tluszcz, przyciete,
           limitZdrowotny, akt, cel };
}

function rysujProfil(){
  if (!profilKto || !osoby().includes(profilKto)) profilKto = ktoJa() || osoby()[0];

  $('#profil-osoby').innerHTML = osoby().map(o =>
    '<button data-profil-kto="' + bezpieczny(o) + '"' +
    (o === profilKto ? ' class="akt"' : '') + '>' + bezpieczny(o) + '</button>').join('');

  $('#pr-aktywnosc').innerHTML = AKTYWNOSCI.map(a =>
    '<option value="' + a.id + '">' + a.opis + '</option>').join('');
  $('#pr-cel').innerHTML = CELE.map(c =>
    '<option value="' + c.id + '">' + c.opis + '</option>').join('');

  const p = profilOsoby(profilKto);
  $('#pr-plec').value      = p.plec || 'm';
  $('#pr-wiek').value      = p.wiek   || '';
  $('#pr-wzrost').value    = p.wzrost || '';
  $('#pr-waga').value      = p.waga   || '';
  $('#pr-aktywnosc').value = p.aktywnosc || 'lekka';
  $('#pr-cel').value       = p.cel || 'utrzymanie';
  $('#pr-waga-cel').value  = p.wagaCel || '';
  $('#pole-waga-cel').style.display = p.cel === 'utrzymanie' ? 'none' : '';

  rysujWyliczenie();
  rysujPostep();
  wykresPlanu();
}

function profilZPol(){
  const p = profilOsoby(profilKto);
  p.plec      = $('#pr-plec').value;
  p.wiek      = Number($('#pr-wiek').value) || null;
  p.wzrost    = Number($('#pr-wzrost').value) || null;
  p.waga      = Number(String($('#pr-waga').value).replace(',', '.')) || null;
  p.aktywnosc = $('#pr-aktywnosc').value;
  p.cel       = $('#pr-cel').value;
  p.wagaCel   = Number(String($('#pr-waga-cel').value).replace(',', '.')) || null;
  return p;
}

function rysujWyliczenie(){
  const p = profilZPol();
  const w = wyliczCele(p);
  if (!w){
    $('#profil-wynik').innerHTML =
      '<div class="wyliczenie"><div class="skad">Wpisz wiek, wzrost i wagę, ' +
      'a policzę, ile kalorii potrzebujesz.</div></div>';
    return;
  }

  const wiersz = (a, b, klasa) =>
    '<div class="wiersz"><span>' + a + '</span><b' +
    (klasa ? ' class="' + klasa + '"' : '') + '>' + b + '</b></div>';

  $('#profil-wynik').innerHTML =
    '<div class="wyliczenie">' +
      '<h4>Ile potrzebujesz</h4>' +
      wiersz('Sam organizm, w spoczynku', w.spm + ' kcal') +
      wiersz('Z Twoim dniem', w.utrzymanie + ' kcal') +
      (w.minus ? wiersz('Na chudnięcie', '− ' + w.minus + ' kcal') : '') +
      wiersz('<b>Twój cel na dzień</b>', w.kcal + ' kcal', 'duzy') +
      wiersz('Białko', w.bialko + ' g') +
      wiersz('Tłuszcz', w.tluszcz + ' g' + (w.limitZdrowotny ? ' — Twój limit' : '')) +
      '<div class="skad">' +
        (w.limitZdrowotny
          ? '<b>Twój limit tłuszczu zostaje bez zmian.</b> Wynika z Twojego ' +
            'zdrowia, a nie z wyliczenia — wzór go nie rusza. '
          : '') +
        (w.przyciete
          ? '<b>Podniosłem cel do ' + w.kcal + ' kcal.</b> Niżej to już nie ' +
            'odchudzanie, tylko głodzenie — organizm zwalnia i waga wraca. '
          : '') +
        'Liczone wzorem Mifflina-St Jeora, tego samego co u dietetyków. ' +
        'To nadal <b>szacunek</b>: dwie osoby o tej samej wadze potrafią się ' +
        'różnić o 200 kcal. Prawdziwą odpowiedź da waga po dwóch tygodniach.' +
      '</div>' +
    '</div>';
}

$$('#pr-plec, #pr-wiek, #pr-wzrost, #pr-waga, #pr-aktywnosc, #pr-cel, #pr-waga-cel')
  .forEach(el => el.oninput = el.onchange = () => {
    $('#pole-waga-cel').style.display = $('#pr-cel').value === 'utrzymanie' ? 'none' : '';
    rysujWyliczenie();
    wykresPlanu();
  });

$('#profil-osoby').onclick = (e) => {
  const b = e.target.closest('[data-profil-kto]');
  if (!b) return;
  profilKto = b.dataset.profilKto;
  rysujProfil();
};

$('#pr-zapisz').onclick = () => {
  const p = profilZPol();
  const w = wyliczCele(p);
  if (!w) return alert('Wpisz wiek, wzrost i wagę.');

  p.kcal   = w.kcal;
  p.bialko = w.bialko;

  /* Limit tluszczu Michala wynika z polipow pecherzyka i jest jego
     ustaleniem, a nie czyms, co ma wyliczac wzor. Zostaje jak byl. */
  const stary = (dane.profile || {})[profilKto] || {};
  p.tluszcz = stary.tluszczNaPosilek ? stary.tluszcz : w.tluszcz;
  if (stary.tluszczNaPosilek) p.tluszczNaPosilek = stary.tluszczNaPosilek;

  dane.profile = Object.assign({}, dane.profile, { [profilKto]: p });
  dopiszDoKolejki('zapisz', 'ustawienia',
                  { klucz:'profile', wartosc: JSON.stringify(dane.profile) });

  zapiszWage(profilKto, p.waga);
  zapiszCache();
  rysujProfil();
  rysujPosilki();
  alert('Zapisane. Cele na dzień: ' + w.kcal + ' kcal, ' + w.bialko + ' g białka.');
};

/* ---- waga w czasie: tu jest cala motywacja ---- */

function zapiszWage(kto, kg){
  if (!kg) return;
  const dzis = jakoData(new Date());
  const lista = (dane.wagi || []).filter(x => !(x.osoba === kto && x.data === dzis));
  dane.wagi = lista.concat([{ osoba: kto, data: dzis, kg: Number(kg) }])
                   .sort((a,b) => a.data < b.data ? -1 : 1);
  dopiszDoKolejki('zapisz', 'ustawienia',
                  { klucz:'wagi', wartosc: JSON.stringify(dane.wagi) });
}

/* ---------------- plan chudniecia ----------------

   Pokazuje, dokad prowadzi wybrane tempo: linia przewidywanej wagi
   tydzien po tygodniu, a na niej PRAWDZIWE zwazenia.

   Dwie linie na jednym wykresie sa tu najwazniejsza rzecza. Sam plan
   zawsze wyglada idealnie, bo to tylko odejmowanie. Dopiero zestawiony
   z tym, co pokazala waga, mowi czy cos dziala.

   1 kg tluszczu to ok. 7700 kcal - stad przeliczenie deficytu na
   kilogramy. To usrednienie, nie prawo fizyki: pierwszy tydzien zwykle
   pokazuje wiecej (woda), a po kilku tygodniach tempo zwalnia, bo
   lzejszy organizm potrzebuje mniej. Dlatego linia jest prosta, a
   rzeczywistosc falowana.                                              */

function wykresPlanu(){
  const cel = document.getElementById('profil-plan');
  if (!cel) return;

  const p = profilZPol();
  const w = wyliczCele(p);

  if (!w || !p.waga){ cel.innerHTML = ''; return; }

  const tempo = w.cel.ubytek;
  if (!tempo){
    cel.innerHTML = '<div class="postep"><div class="postep-stopka">' +
      'Przy <b>' + w.kcal + ' kcal</b> dziennie waga ma stać w miejscu. ' +
      'Wybierz chudni\u0119cie, a poka\u017c\u0119 tu, dok\u0105d to prowadzi.</div></div>';
    return;
  }

  const docelowa = p.wagaCel || Math.round((p.waga - tempo * 12) * 10) / 10;
  const doZrzucenia = p.waga - docelowa;

  if (doZrzucenia <= 0){
    cel.innerHTML = '<div class="postep"><div class="postep-stopka">' +
      'Waga docelowa jest wy\u017csza ni\u017c obecna \u2014 popraw j\u0105, a narysuj\u0119 plan.' +
      '</div></div>';
    return;
  }

  const TYG = Math.min(26, Math.max(4, Math.ceil(doZrzucenia / tempo)));
  const W = 340, H = 160, L = 36, P = 10, G = 16, D = 28;

  const plan = [];
  for (let i = 0; i <= TYG; i++)
    plan.push(Math.max(docelowa, Math.round((p.waga - tempo * i) * 10) / 10));

  /* Prawdziwe wazenia - tylko te od dzisiaj wstecz, ustawione na osi
     wedlug tego, ile tygodni temu padly. */
  const dzis = new Date();
  const moje = (dane.wagi || []).filter(x => x.osoba === profilKto);

  /* Dzisiaj to tydzien 0. Wczesniejsze wazenia maja ujemny tydzien i
     tez musza sie zmiescic - bez nich plan wisialby w prozni, a cala
     wartosc tego wykresu polega na tym, ze widac skad przyszli. */
  const tydzien = (d) => (zData(d) - zData(jakoData(dzis))) / (7 * 86400000);
  const najdawniej = moje.length ? Math.min(...moje.map(z => tydzien(z.data))) : 0;
  const OD = Math.max(-10, Math.floor(najdawniej));

  const wszystkie = plan.concat(moje.map(x => x.kg));
  const gora = Math.max(...wszystkie) + 1.5;
  const dol  = Math.min(...wszystkie, docelowa) - 1.5;

  const x = (tyg) => L + (W - L - P) * ((tyg - OD) / (TYG - OD));
  const y = (kg)  => G + (H - G - D) * (1 - (kg - dol) / (gora - dol));

  const sciezkaPlanu = plan.map((kg, i) =>
    (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(kg).toFixed(1)).join(' ');

  const realne = moje
    .map(z => ({ tyg: tydzien(z.data), kg: z.kg }))
    .filter(z => z.tyg >= OD && z.tyg <= TYG);

  const sciezkaRealna = realne.length > 1
    ? '<path d="' + realne.map((z, i) =>
        (i ? 'L' : 'M') + x(z.tyg).toFixed(1) + ' ' + y(z.kg).toFixed(1)
      ).join(' ') + '" class="linia-realna"/>' : '';

  const kropkiRealne = realne.map(z =>
    '<circle cx="' + x(z.tyg).toFixed(1) + '" cy="' + y(z.kg).toFixed(1) +
    '" r="3.4" class="kropka-realna"><title>zwa\u017cone: ' + z.kg + ' kg</title></circle>'
  ).join('');

  const liniaCelu =
    '<line x1="' + L + '" y1="' + y(docelowa).toFixed(1) + '" x2="' + (W - P) +
    '" y2="' + y(docelowa).toFixed(1) + '" class="linia-celu"/>' +
    '<text x="' + (W - P) + '" y="' + (y(docelowa) - 5).toFixed(1) +
    '" class="opis-celu" text-anchor="end">' + docelowa + ' kg</text>';

  const podpisyX = [];
  const rozpietosc = TYG - OD;
  const krok = rozpietosc > 16 ? 4 : (rozpietosc > 8 ? 2 : 1);
  for (let i = OD; i <= TYG; i += krok){
    const d = przesun(dzis, i * 7);
    podpisyX.push('<text x="' + x(i).toFixed(1) + '" y="' + (H - 9) +
      '" class="os-x">' + d.getDate() + '.' + (d.getMonth() + 1) + '</text>');
  }

  const osY = [dol + (gora - dol), dol + (gora - dol) / 2, dol].map(v =>
    '<text x="' + (L - 6) + '" y="' + (y(v) + 4).toFixed(1) + '" class="os-y">' +
    Math.round(v) + '</text>').join('');

  const meta = przesun(dzis, Math.ceil(doZrzucenia / tempo) * 7);

  return cel.innerHTML =
    '<div class="postep">' +
      '<h4>Plan \u2014 ' + bezpieczny(profilKto) + '</h4>' +
      '<div class="plan-zdanie">Jedz\u0105c <b>' + w.kcal + ' kcal</b> dziennie ' +
      'tracisz oko\u0142o <b>' + String(tempo).replace('.', ',') + ' kg</b> tygodniowo. ' +
      '<b>' + docelowa + ' kg</b> wypada oko\u0142o <b>' +
      meta.toLocaleDateString('pl-PL', { day:'numeric', month:'long', year:'numeric' }) +
      '</b>.</div>' +
      '<div class="wykres"><svg viewBox="0 0 ' + W + ' ' + H + '" ' +
        'preserveAspectRatio="none" role="img" aria-label="plan chudni\u0119cia">' +
        osY + liniaCelu +
        (OD < 0 ? '<line x1="' + x(0).toFixed(1) + '" y1="' + G + '" x2="' +
                  x(0).toFixed(1) + '" y2="' + (H - D) + '" class="linia-dzis"/>' +
                  '<text x="' + x(0).toFixed(1) + '" y="' + (G - 4) +
                  '" class="os-x">dziś</text>' : '') +
        '<path d="' + sciezkaPlanu + '" class="linia-plan"/>' +
        sciezkaRealna + kropkiRealne +
      '</svg></div>' +
      '<div class="wykres-pod">' +
        '<span><i class="pr\u00f3bka plan"></i> plan</span>' +
        '<span><i class="pr\u00f3bka realna"></i> zwa\u017cone</span>' +
      '</div>' +
      '<div class="postep-stopka">' +
        (realne.length
          ? 'Ciemniejsza linia to Wasze prawdziwe wa\u017cenia. Je\u015bli po dw\u00f3ch ' +
            'tygodniach idzie wy\u017cej ni\u017c plan, odejmijcie 150 kcal i poczekajcie ' +
            'kolejne dwa.'
          : 'Zapisuj wag\u0119 raz w tygodniu, a doryusj\u0119 tu drug\u0105 lini\u0119 \u2014 t\u0119 ' +
            'prawdziw\u0105. Dopiero ona powie, czy plan dzia\u0142a.') +
        ' Pierwszy tydzie\u0144 zwykle pokazuje wi\u0119cej, bo schodzi woda, a po ' +
        'kilku tygodniach tempo zwalnia \u2014 l\u017cejszy organizm potrzebuje mniej.' +
      '</div>' +
    '</div>';
}

function rysujPostep(){
  const p = profilOsoby(profilKto);
  const moje = (dane.wagi || []).filter(x => x.osoba === profilKto);
  const cel = document.getElementById('profil-postep');
  if (!cel) return;

  if (!moje.length || !p.waga){
    cel.innerHTML = '<div class="postep"><div class="postep-stopka">' +
      'Zapisz wagę, a od następnego razu pokażę, ile już ubyło.</div></div>';
    return;
  }

  const start = moje[0], teraz = moje[moje.length - 1];
  const zmiana = Math.round((teraz.kg - start.kg) * 10) / 10;

  let srodek, stopka = '';
  if (p.cel !== 'utrzymanie' && p.wagaCel){
    const doZrobienia = Math.round((start.kg - p.wagaCel) * 10) / 10;
    const zrobione    = Math.round((start.kg - teraz.kg) * 10) / 10;
    const zostalo     = Math.round((teraz.kg - p.wagaCel) * 10) / 10;
    const proc = doZrobienia > 0
      ? Math.max(0, Math.min(100, Math.round(zrobione / doZrobienia * 100))) : 0;

    srodek =
      '<div class="duza-liczba">' + (zostalo > 0 ? zostalo + ' kg' : 'Cel osiągnięty!') + '</div>' +
      '<div class="pod-liczba">' + (zostalo > 0 ? 'zostało do ' + p.wagaCel + ' kg' : 'brawo') + '</div>' +
      '<div class="postep-tor"><i style="width:' + proc + '%"></i></div>' +
      '<div class="postep-stopka"><b>' + proc + '%</b> drogi za Tobą' +
      (zrobione > 0 ? ' · zrzucone ' + zrobione + ' kg' : '') + '</div>';

    const tempo = CELE.find(c => c.id === p.cel);
    if (zostalo > 0 && tempo && tempo.ubytek){
      const tygodni = Math.ceil(zostalo / tempo.ubytek);
      const kiedy = przesun(new Date(), tygodni * 7);
      stopka = 'W tym tempie ' + p.wagaCel + ' kg wypada około <b>' +
        kiedy.toLocaleDateString('pl-PL', { day:'numeric', month:'long', year:'numeric' }) +
        '</b>. Spokojne tempo trzyma się dłużej niż szybkie.';
    }
  }else{
    srodek =
      '<div class="duza-liczba">' + teraz.kg + ' kg</div>' +
      '<div class="pod-liczba">' +
      (zmiana === 0 ? 'bez zmian' : (zmiana < 0 ? zmiana : '+' + zmiana) + ' kg od startu') +
      '</div>';
  }

  const ostatnie = moje.slice(-8).map(x =>
    '<span>' + zData(x.data).toLocaleDateString('pl-PL', { day:'numeric', month:'short' }) +
    ': <b>' + x.kg + ' kg</b></span>').join('');

  cel.innerHTML =
    '<div class="postep">' +
      '<h4>' + bezpieczny(profilKto) + ' — jak idzie</h4>' +
      srodek +
      (stopka ? '<div class="postep-stopka" style="margin-top:7px">' + stopka + '</div>' : '') +
      '<div class="wagi-lista">' + ostatnie + '</div>' +
    '</div>';
}

/* ---------------- zmiany na żywo ---------------- */

let kanal = null;
function nasluchuj(){
  if (!db || kanal) return;
  kanal = db.channel('dom')
    .on('postgres_changes', { event: '*', schema: 'public' }, () => {
      clearTimeout(nasluchuj.czas);
      nasluchuj.czas = setTimeout(pobierzWszystko, 400);   // zbierz serię zmian w jedno
    })
    .subscribe();
}

/* ---------------- zakładki ---------------- */

function pokaz(nazwa){
  $$('.widok').forEach(w => w.classList.toggle('akt', w.id === 'w-' + nazwa));
  $$('.pasek button').forEach(b => b.classList.toggle('akt', b.dataset.widok === nazwa));
  window.scrollTo(0, 0);
  if (nazwa === 'zakupy')    rysujZakupy();
  if (nazwa === 'spizarnia'){ rysujSpizarnie(); rysujPolki(); }
  if (nazwa === 'jutro')     rysujPosilki();
  if (nazwa === 'kuchnia'){ poraAkt = null; otwartyPrzepis = null;
                            wczytajPrzepisy().then(rysujPrzepisy); }
}
$$('.pasek button').forEach(b => b.onclick = () => pokaz(b.dataset.widok));

/* ---------------- spiżarnia ---------------- */

/* Trzy grupy zamiast osmiu miejsc.

   Osiem zakladek na gorze bylo nie do ogarniecia jednym kciukiem, a
   roznica miedzy "szafka" a "spizarnia" nikogo nie obchodzi, kiedy
   szuka maki. Wiec: lodowka, zamrazarka, polki - a chemia osobno na
   koncu, bo to nie jedzenie. */

const GRUPY = [
  { id:'lodowka',    nazwa:'Lodówka',     ikona:'❄️', zawsze:true,
    kategorie:['lodowka','drzwi'] },
  { id:'zamrazarka', nazwa:'Zamrażarka',  ikona:'🧊', zawsze:true,
    kategorie:['zamrazarka'], pusto:'Zamrażarka jeszcze pusta — wpiszcie, co w niej leży.' },
  { id:'polki',      nazwa:'Na półkach',  ikona:'🗄️', zawsze:true,
    kategorie:['szafka','spizarnia','warzywa','inne'] },
  { id:'chemia',     nazwa:'Chemia i dom',ikona:'🧴',
    kategorie:['chemia'] }
];

const grupaDla = (p) => (GRUPY.find(g => g.kategorie.includes(p.kategoria)) || GRUPY[2]).id;
const pilny    = (p) => { const z = zostaloDni(p); return z !== null && z <= 3; };

let miejsce = 'wszystko';     // która zakładka jest wybrana

function rysujMiejsca(){
  const cel = $('#miejsca');
  const ile = (g) => dane.produkty.filter(p => grupaDla(p) === g).length;
  const pilne = dane.produkty.filter(pilny).length;

  let html = '<button data-miejsce="wszystko"' + (miejsce === 'wszystko' ? ' class="akt"' : '') +
             '>Wszystko<span class="ile">' + dane.produkty.length + '</span></button>';
  if (pilne)
    html += '<button data-miejsce="termin"' + (miejsce === 'termin' ? ' class="akt pilne"' : ' class="pilne"') +
            '>⏰ Do zjedzenia<span class="ile">' + pilne + '</span></button>';
  for (const g of GRUPY){
    const n = ile(g.id);
    if (!n && !g.zawsze) continue;
    const klasy = (miejsce === g.id ? 'akt ' : '') + (n ? '' : 'puste');
    html += '<button data-miejsce="' + g.id + '"' + (klasy.trim() ? ' class="' + klasy.trim() + '"' : '') +
            '>' + g.ikona + ' ' + g.nazwa + '<span class="ile">' + n + '</span></button>';
  }
  cel.innerHTML = html;
}

$('#miejsca').onclick = (e) => {
  const b = e.target.closest('[data-miejsce]');
  if (!b) return;
  miejsce = b.dataset.miejsce;
  rysujSpizarnie();
};

/* "zostalo 500 g" nic nie mowi, kiedy na sniadanie idzie 130 g.
   "starczy na 3 sniadania" mowi wszystko. */
function opisPorcji(p){
  const por = Number(p.porcja);
  if (!(por > 0) || !(Number(p.ilosc) > 0)) return '';
  const ile = Math.floor(Number(p.ilosc) / por);
  if (ile < 1) return ' · mniej niż porcja';
  return ' · starczy na ' + ile + (ile === 1 ? ' raz' : ' razy');
}

/* Jeden wiersz produktu - ten sam wyglad wszedzie. */
function wierszProduktu(p, dopiszMiejsce){
  const brak = konczySie(p);
  const zostalo = zostaloDni(p);
  let termin = '';
  if (zostalo !== null && Number(p.ilosc) > 0){
    if (zostalo < 0)        termin = '<span class="zn termin">PO TERMINIE</span>';
    else if (zostalo === 0) termin = '<span class="zn termin">DZIŚ</span>';
    else if (zostalo <= 3)  termin = '<span class="zn wkrotce">ZA ' + zostalo + (zostalo === 1 ? ' DZIEŃ' : ' DNI') + '</span>';
  }
  const zn = termin +
    (p.dieta ? '<span class="zn ' + p.dieta + '">' + ETYKIETY[p.dieta] + '</span>' : '') +
    (brak ? '<span class="zn konczy">KUPIĆ</span>' : '');

  return '<div class="poz' + (brak ? ' brak' : '') + '">' +
      '<div class="opis" data-edytuj="' + p.id + '">' +
        '<div class="nazwa">' + bezpieczny(p.nazwa) + zn + '</div>' +
        '<div class="pod">' +
          (dopiszMiejsce ? '<b>' + bezpieczny(KATEGORIE[p.kategoria] || '') + '</b> · ' : '') +
          (Number(p.ilosc) > 0 ? 'zostało ' : 'skończyło się — ') +
          (Number(p.ilosc) > 0 ? ladnaIlosc(p.ilosc) + ' ' + bezpieczny(p.jednostka) : 'jest na liście zakupów') +
          opisPorcji(p) +
          (Number(p.ilosc) > 0 && zostalo !== null && zostalo > 3
             ? (zostalo > 60 ? ' · do ' + dataWaznosci(p) : ' · zjeść w ' + zostalo + ' dni')
             : '') +
          (Number(p.ilosc) > 0 && zostalo !== null && zostalo < 0
             ? ' · termin minął ' + (-zostalo) + (zostalo === -1 ? ' dzień' : ' dni') + ' temu' : '') +
        '</div>' +
      '</div>' +
      '<button class="koszyk' + (p.chce_kupic ? ' akt' : '') + '" data-koszyk="' + p.id + '"' +
        ' aria-label="' + (p.chce_kupic ? 'usuń z listy zakupów' : 'dodaj do listy zakupów') + '"' +
        ' title="' + (p.chce_kupic ? 'Jest na liście zakupów' : 'Dodaj do listy zakupów') + '">🛒</button>' +
      '<div class="ilosc">' +
        '<button data-mniej="' + p.id + '" aria-label="mniej">−</button>' +
        '<span class="ile">' + ladnaIlosc(p.ilosc) + '</span>' +
        '<button data-wiecej="' + p.id + '" aria-label="więcej">+</button>' +
      '</div>' +
    '</div>';
}

function rysujSpizarnie(){
  const szukane = ($('#szukajka').value || '').trim().toLowerCase();
  const wybrane = dane.produkty
    .filter(p => {
      if (miejsce === 'wszystko') return true;
      if (miejsce === 'termin')   return pilny(p);
      return grupaDla(p) === miejsce;
    })
    .filter(p => !szukane || p.nazwa.toLowerCase().includes(szukane));
  const cel = $('#spizarnia-lista');

  rysujMiejsca();

  if (!dane.produkty.length){
    cel.innerHTML =
      '<div class="pusto">Pusto. Powiedz, co macie, albo wpisz to z klawiatury.</div>' +
      '<button class="btn pelny" id="btn-start-lodowka">Wczytaj spis ze zdjęć lodówki</button>';
    $('#btn-start-lodowka').onclick = wczytajSpisZdjec;
    odswiezLicznik();
    return;
  }
  if (!wybrane.length){
    const g = GRUPY.find(x => x.id === miejsce);
    cel.innerHTML = '<div class="pusto">' +
      (g ? (g.pusto || 'W tym miejscu jeszcze nic nie ma.') : 'Nic takiego tu nie ma.') + '</div>';
    odswiezLicznik();
    return;
  }

  let html = '';

  /* Na gorze to, co trzeba zjesc najpierw - skadkolwiek, bo termin nie
     pyta, w ktorej szufladzie cos lezy. */
  if (miejsce === 'wszystko' && !szukane){
    const pilne = dane.produkty.filter(p => Number(p.ilosc) > 0 && pilny(p))
                    .sort((a,b) => zostaloDni(a) - zostaloDni(b));
    if (pilne.length)
      html += '<div class="sekcja pilna"><h2>⏰ Zjedzcie najpierw</h2><div class="lista">' +
              pilne.map(p => wierszProduktu(p, true)).join('') + '</div></div>';
  }

  if (miejsce === 'termin'){
    html += '<div class="sekcja pilna"><h2>⏰ Zjedzcie najpierw</h2><div class="lista">' +
            wybrane.filter(p => Number(p.ilosc) > 0)
                   .sort((a,b) => zostaloDni(a) - zostaloDni(b))
                   .map(p => wierszProduktu(p, true)).join('') + '</div></div>';
  } else {
    for (const g of GRUPY){
      const grupa = wybrane.filter(p => grupaDla(p) === g.id && Number(p.ilosc) > 0)
                           .sort((a,b) => a.nazwa.localeCompare(b.nazwa,'pl'));
      if (!grupa.length){
        if (miejsce === 'wszystko' && !szukane && g.zawsze)
          html += '<div class="sekcja"><h2>' + g.ikona + ' ' + g.nazwa + '</h2>' +
                  '<div class="lista"><div class="grupa-pusta">' +
                  (g.pusto || 'Jeszcze nic tu nie ma.') + '</div></div></div>';
        continue;
      }
      const kilkaMiejsc = new Set(grupa.map(p => p.kategoria)).size > 1;
      html += '<div class="sekcja"><h2>' + g.ikona + ' ' + g.nazwa +
              '<span class="licznik-grupy">' + grupa.length + '</span></h2><div class="lista">' +
              grupa.map(p => wierszProduktu(p, kilkaMiejsc)).join('') + '</div></div>';
    }
  }

  /* Co sie skonczylo, znika z miejsca w domu - bo go tam juz nie ma -
     ale nie z aplikacji: siedzi na dole i na liscie zakupow. Plus
     przywraca je na polke. */
  if (miejsce !== 'termin'){
    const puste = wybrane.filter(p => !(Number(p.ilosc) > 0))
                         .sort((a,b) => a.nazwa.localeCompare(b.nazwa,'pl'));
    if (puste.length)
      html += '<div class="sekcja skonczone"><h2>🛒 Skończyło się' +
              '<span class="licznik-grupy">' + puste.length + '</span></h2>' +
              '<div class="lista">' + puste.map(p => wierszProduktu(p, true)).join('') +
              '</div></div>';
  }

  cel.innerHTML = html;
  odswiezLicznik();
}

function odswiezLicznik(){
  const brakuje = dane.produkty.filter(konczySie).length + dane.dopiski.filter(d => !d.kupione).length;
  $('#licznik').textContent = dane.produkty.length
    ? dane.produkty.length + ' produktów' + (brakuje ? ' · ' + brakuje + ' do kupienia' : '')
    : '';
  const przycisk = $('.pasek button[data-widok="zakupy"]');
  const stara = przycisk.querySelector('.kropka');
  if (stara) stara.remove();
  if (brakuje){
    const k = document.createElement('span');
    k.className = 'kropka';
    k.textContent = brakuje;
    przycisk.append(k);
  }
}

$('#szukajka').oninput = rysujSpizarnie;

$('#spizarnia-lista').onclick = (e) => {
  const mniej  = e.target.closest('[data-mniej]');
  const wiecej = e.target.closest('[data-wiecej]');
  const edyt   = e.target.closest('[data-edytuj]');
  const kosz   = e.target.closest('[data-koszyk]');
  if (kosz)   return przelaczKoszyk(kosz.dataset.koszyk);
  if (mniej)  return zmien(mniej.dataset.mniej, -1);
  if (wiecej) return zmien(wiecej.dataset.wiecej, +1);
  if (edyt)   return otworzProdukt(edyt.dataset.edytuj);
};

/* Reczne wrzucenie do koszyka - niezaleznie od tego, ile jeszcze zostalo. */
function przelaczKoszyk(id){
  const p = dane.produkty.find(x => x.id === id);
  if (!p) return;
  p.chce_kupic = !p.chce_kupic;
  rysujSpizarnie(); rysujZakupy();
  dopiszDoKolejki('zapisz', 'produkty', p);
}

/* Minus zdejmuje porcje, a nie sztuke - z kubka jogurtu schodzi 130 g
   na sniadanie, nie "jeden jogurt". Bez porcji dziala po staremu. */
const porcjaDla = (p) => Number(p.porcja) > 0 ? Number(p.porcja) : 1;

function zmien(id, o){
  const p = dane.produkty.find(x => x.id === id);
  if (!p) return;
  p.ilosc = Math.max(0, Math.round((Number(p.ilosc) + o * porcjaDla(p)) * 100) / 100);
  rysujSpizarnie();
  dopiszDoKolejki('zapisz', 'produkty', p);
}

/* ---------------- okno produktu ---------------- */

let edytowany = null;

function otworzProdukt(id){
  edytowany = id ? dane.produkty.find(p => p.id === id) : null;
  $('#okno-tytul').textContent = edytowany ? 'Edytuj produkt' : 'Nowy produkt';
  $('#p-nazwa').value = edytowany ? edytowany.nazwa : '';
  $('#p-kat').value   = edytowany ? edytowany.kategoria : 'lodowka';
  $('#p-jedn').value  = edytowany ? edytowany.jednostka : 'szt.';
  $('#p-ilosc').value = edytowany ? edytowany.ilosc : 1;
  $('#p-min').value   = edytowany ? (edytowany.minimum ?? 0) : 0;
  $('#p-dieta').value = edytowany ? (edytowany.dieta || '') : '';
  $('#p-kod').value       = edytowany ? (edytowany.kod || '') : '';
  $('#p-porcja').value    = edytowany ? (edytowany.porcja ?? '') : '';
  $('#p-kcal').value      = edytowany ? (edytowany.kcal ?? '') : '';
  $('#p-bialko').value    = edytowany ? (edytowany.bialko ?? '') : '';
  $('#p-tluszcz').value   = edytowany ? (edytowany.tluszcz ?? '') : '';
  $('#p-wegle').value     = edytowany ? (edytowany.wegle ?? '') : '';
  $('#p-trwalosc').value  = edytowany ? (edytowany.trwalosc ?? '') : '';
  $('#p-wstawiono').value = edytowany ? String(edytowany.wstawiono || dzisiaj()).slice(0,10) : dzisiaj();
  odswiezPolaMiejsca();
  $('#p-usun').style.display = edytowany ? '' : 'none';
  $('#okno-produkt').classList.add('akt');
  if (!edytowany) setTimeout(() => $('#p-nazwa').focus(), 50);
}
function zamknijProdukt(){ $('#okno-produkt').classList.remove('akt'); edytowany = null; }

$('#btn-dodaj').onclick = () => otworzProdukt(null);
$('#p-anuluj').onclick  = zamknijProdukt;

$('#p-zapisz').onclick = () => {
  const nazwa = $('#p-nazwa').value.trim();
  if (!nazwa) return $('#p-nazwa').focus();
  const pola = {
    nazwa,
    kategoria: $('#p-kat').value,
    jednostka: $('#p-jedn').value,
    ilosc:   Math.max(0, Number($('#p-ilosc').value) || 0),
    minimum: Math.max(0, Number($('#p-min').value)   || 0),
    dieta:   $('#p-dieta').value || null,
    kod:       ($('#p-kod').value || '').trim() || null,
    porcja:    Number($('#p-porcja').value) > 0 ? Number($('#p-porcja').value) : null,
    kcal:      $('#p-kcal').value    === '' ? null : Number($('#p-kcal').value),
    bialko:    $('#p-bialko').value  === '' ? null : Number($('#p-bialko').value),
    tluszcz:   $('#p-tluszcz').value === '' ? null : Number($('#p-tluszcz').value),
    wegle:     $('#p-wegle').value   === '' ? null : Number($('#p-wegle').value),
    trwalosc:  Number($('#p-trwalosc').value) || zgadnijTrwalosc(nazwa, $('#p-kat').value),
    wstawiono: $('#p-wstawiono').value || dzisiaj()
  };
  let wiersz;
  if (edytowany){ Object.assign(edytowany, pola); wiersz = edytowany; }
  else { wiersz = { id: nowyId(), kupione: false, ...pola }; dane.produkty.push(wiersz); }
  zamknijProdukt(); rysujSpizarnie();
  dopiszDoKolejki('zapisz', 'produkty', wiersz);
};

$('#p-usun').onclick = () => {
  if (!edytowany) return;
  if (!confirm('Usunąć „' + edytowany.nazwa + '” ze spiżarni?')) return;
  const poszedl = edytowany;
  dane.produkty = dane.produkty.filter(p => p.id !== poszedl.id);
  zamknijProdukt(); rysujSpizarnie();
  dopiszDoKolejki('skasuj', 'produkty', poszedl);
};

/* ---------------- szybkie wpisywanie ---------------- */

$('#btn-szybko').onclick    = () => { $('#okno-szybko').classList.add('akt'); setTimeout(()=>$('#szybko-tekst').focus(),50); };
$('#szybko-anuluj').onclick = () => $('#okno-szybko').classList.remove('akt');

$('#szybko-zapisz').onclick = () => {
  const linie = $('#szybko-tekst').value.split('\n').map(l => l.trim()).filter(Boolean);
  let dodane = 0;

  for (const linia of linie){
    const slowa = linia.split(/\s+/);
    let kategoria = 'szafka', ilosc = 1;

    const ostatnie = slowa[slowa.length - 1].toLowerCase()
      .replace(/ó/g,'o').replace(/ż|ź/g,'z').replace(/ł/g,'l').replace(/ą/g,'a').replace(/ę/g,'e');
    if (KATEGORIE[ostatnie]){ kategoria = ostatnie; slowa.pop(); }

    const liczba = Number(String(slowa[slowa.length - 1]).replace(',', '.'));
    if (slowa.length > 1 && !Number.isNaN(liczba)){ ilosc = Math.max(0, liczba); slowa.pop(); }

    const nazwa = slowa.join(' ').trim();
    if (!nazwa) continue;

    const juz = dane.produkty.find(p => p.nazwa.toLowerCase() === nazwa.toLowerCase());
    let wiersz;
    if (juz){ juz.ilosc = ilosc; juz.kategoria = kategoria; wiersz = juz; }
    else {
      wiersz = { id: nowyId(), nazwa, kategoria, jednostka: 'szt.', ilosc, minimum: 1, dieta: null,
                 kupione: false, trwalosc: zgadnijTrwalosc(nazwa, kategoria), wstawiono: dzisiaj() };
      dane.produkty.push(wiersz);
    }
    dopiszDoKolejki('zapisz', 'produkty', wiersz);
    dodane++;
  }

  $('#szybko-tekst').value = '';
  $('#okno-szybko').classList.remove('akt');
  rysujSpizarnie();
  if (dodane) alert('Dodane: ' + dodane + '. Poustawiaj jeszcze „kupić gdy spadnie do”, to lista zakupów zrobi się sama.');
};

/* ---------------- zakupy ---------------- */

function doKupienia(){
  return dane.produkty.filter(konczySie)
    .sort((a,b) => (a.kategoria + a.nazwa).localeCompare(b.kategoria + b.nazwa, 'pl'));
}

function rysujZakupy(){
  odswiezZdjeteZListy();
  const braki = doKupienia();
  const cel = $('#zakupy-lista');

  if (!braki.length && !dane.dopiski.length){
    const zProgiem = dane.produkty.filter(p => Number(p.minimum) > 0).length;
    cel.innerHTML = '<div class="pusto">Nic nie trzeba kupować. 🎉<br><br>' +
      (zProgiem === 0
        ? 'Żaden produkt nie ma jeszcze ustawionego progu, więc lista nie zrobi się sama.<br>' +
          'Otwórz produkt w spiżarni i wpisz w polu <b>„Kupić, gdy spadnie do”</b>, przy jakiej ilości ' +
          'mam o nim przypomnieć. Zrób to przy rzeczach, które naprawdę muszą być w domu.'
        : zProgiem + ' ' + (zProgiem === 1 ? 'produkt ma' : 'produktów ma') + ' ustawiony próg — ' +
          'pojawią się tutaj same, gdy zaczną się kończyć.') +
      '<br><br>Możesz też dorzucić cokolwiek ręcznie — dotknij 🛒 przy produkcie w spiżarni.</div>';
    odswiezLicznik();
    return;
  }

  let html = '';

  if (braki.length){
    html += '<div class="sekcja"><h2>Kończy się w domu</h2><div class="lista">';
    for (const p of braki){
      const uwaga = p.dieta === 'unikac'    ? '<span class="zn unikac">UNIKAĆ</span>'
                  : p.dieta === 'ostroznie' ? '<span class="zn ostroznie">OSTROŻNIE</span>' : '';
      html +=
        '<div class="zak' + (p.kupione ? ' kupione' : '') + '">' +
          '<div class="ptak" data-ptak="' + p.id + '">✓</div>' +
          '<div class="tytul" data-ptak="' + p.id + '">' + bezpieczny(p.nazwa) + ' ' + uwaga +
            '<div style="font-size:13px;color:var(--szary);font-weight:400">' +
              KATEGORIE[p.kategoria] + ' · zostało ' + ladnaIlosc(p.ilosc) + ' ' + bezpieczny(p.jednostka) +
            '</div></div>' +
          '<button class="zdejmij" data-zdejmij="' + p.id + '" aria-label="zdejmij z listy">✕</button>' +
        '</div>';
    }
    html += '</div></div>';
  }

  if (dane.dopiski.length){
    html += '<div class="sekcja"><h2>Dopisane ręcznie</h2><div class="lista">';
    for (const d of dane.dopiski){
      html +=
        '<div class="zak' + (d.kupione ? ' kupione' : '') + '">' +
          '<div class="ptak" data-dopisek="' + d.id + '">✓</div>' +
          '<div class="tytul" data-dopisek="' + d.id + '">' + bezpieczny(d.nazwa) + '</div>' +
          '<button class="zdejmij" data-usun-dopisek="' + d.id + '" aria-label="usuń z listy">✕</button>' +
        '</div>';
    }
    html += '</div></div>';
  }

  cel.innerHTML = html;
  odswiezLicznik();
}

$('#zakupy-lista').onclick = (e) => {
  const zd = e.target.closest('[data-zdejmij]');
  const ud = e.target.closest('[data-usun-dopisek]');

  /* Krzyzyk przy produkcie NIE kasuje produktu ze spizarni - zdejmuje
     go tylko z listy zakupow. Kasowanie rzeczy, ktora lezy w lodowce,
     bo nie chce sie jej kupic, byloby czyms zupelnie innym. */
  if (zd){
    const p = dane.produkty.find(x => x.id === zd.dataset.zdejmij);
    if (!p) return;
    p.chce_kupic = false;
    p.nie_kupuj  = true;
    p.kupione    = false;
    rysujZakupy(); rysujSpizarnie();
    dopiszDoKolejki('zapisz', 'produkty', p);
    return;
  }

  if (ud){
    const d = dane.dopiski.find(x => x.id === ud.dataset.usunDopisek);
    if (!d) return;
    dane.dopiski = dane.dopiski.filter(x => x.id !== d.id);
    rysujZakupy();
    dopiszDoKolejki('skasuj', 'dopiski', d);
    return;
  }

  const a = e.target.closest('[data-ptak]');
  const b = e.target.closest('[data-dopisek]');
  if (a){
    const p = dane.produkty.find(x => x.id === a.dataset.ptak);
    if (!p) return;
    p.kupione = !p.kupione;
    rysujZakupy();
    dopiszDoKolejki('zapisz', 'produkty', p);
  } else if (b){
    const d = dane.dopiski.find(x => x.id === b.dataset.dopisek);
    if (!d) return;
    d.kupione = !d.kupione;
    rysujZakupy();
    dopiszDoKolejki('zapisz', 'dopiski', d);
  }
};

function dopisz(){
  const nazwa = $('#dopisek').value.trim();
  if (!nazwa) return;
  const wiersz = { id: nowyId(), nazwa, kupione: false };
  dane.dopiski.push(wiersz);
  $('#dopisek').value = '';
  rysujZakupy();
  dopiszDoKolejki('zapisz', 'dopiski', wiersz);
}
$('#btn-dopisz').onclick = dopisz;
$('#dopisek').onkeydown = (e) => { if (e.key === 'Enter') dopisz(); };

$('#btn-wyczysc-liste').onclick = () => {
  const braki = doKupienia();
  const ile = braki.length + dane.dopiski.length;
  if (!ile) return alert('Lista i tak jest pusta.');

  if (!confirm('Zdjąć z listy wszystko (' + ile + ')?\n\n' +
               'Produkty ZOSTAJĄ w spiżarni — znikają tylko z listy zakupów.\n' +
               'Wrócą tu same, gdy je dokupicie i znowu zaczną się kończyć.'))
    return;

  for (const p of braki){
    p.chce_kupic = false;
    p.nie_kupuj  = true;
    p.kupione    = false;
    dopiszDoKolejki('zapisz', 'produkty', p);
  }
  for (const d of [...dane.dopiski]) dopiszDoKolejki('skasuj', 'dopiski', d);
  dane.dopiski = [];

  zapiszCache();
  rysujZakupy(); rysujSpizarnie();
};

$('#btn-kupione').onclick = () => {
  const kupioneProdukty = dane.produkty.filter(p => p.kupione);
  const kupioneDopiski  = dane.dopiski.filter(d => d.kupione);
  if (!kupioneProdukty.length && !kupioneDopiski.length)
    return alert('Najpierw odhacz to, co kupiliście.');

  for (const p of kupioneProdukty){
    const ile = prompt('„' + p.nazwa + '” — ile przybyło?\n(zostanie dodane do stanu)', '1');
    if (ile === null) continue;
    p.ilosc = Math.max(0, Math.round((Number(p.ilosc) + (Number(String(ile).replace(',','.')) || 0)) * 100) / 100);
    p.kupione = false;
    p.chce_kupic = false;                    // zalatwione, schodzi z listy
    p.wstawiono = dzisiaj();                 // swiezy towar, licznik od nowa
    if (!p.trwalosc) p.trwalosc = zgadnijTrwalosc(p.nazwa, p.kategoria);
    dopiszDoKolejki('zapisz', 'produkty', p);
  }
  for (const d of kupioneDopiski) dopiszDoKolejki('skasuj', 'dopiski', d);
  dane.dopiski = dane.dopiski.filter(d => !d.kupione);

  rysujZakupy(); rysujSpizarnie();
};

$('#btn-wyslij').onclick = async () => {
  const lista = [...doKupienia().map(p => p.nazwa), ...dane.dopiski.filter(d => !d.kupione).map(d => d.nazwa)];
  if (!lista.length) return alert('Lista jest pusta.');
  const tekst = 'Lista zakupów:\n' + lista.map(n => '• ' + n).join('\n');
  if (navigator.share){
    try{ await navigator.share({ text: tekst }); return; }catch(e){}
  }
  await doSchowka(tekst, 'Lista skopiowana — wklej w SMS-ie albo na WhatsAppie.');
};

/* ---------------- kuchnia: gotowe pytanie ---------------- */

function spisDomu(){
  const mam = dane.produkty.filter(p => Number(p.ilosc) > 0);
  if (!mam.length) return '(spiżarnia jest jeszcze pusta)';
  let t = '';
  for (const kat of KOLEJNOSC){
    const g = mam.filter(p => p.kategoria === kat);
    if (!g.length) continue;
    t += '\n' + KATEGORIE[kat] + ': ' +
      g.map(p => p.nazwa + ' (' + ladnaIlosc(p.ilosc) + ' ' + p.jednostka + ')').join(', ');
  }
  if (mam.some(p => p.kategoria === 'zamrazarka'))
    t += '\n\n(To, co jest w zamrażarce, trzeba wcześniej rozmrozić — weź to pod uwagę ' +
         'przy pomysłach na dziś.)';
  return t.trim();
}

function zbudujPytanie(dni){
  const unikac    = dane.produkty.filter(p => p.dieta === 'unikac').map(p => p.nazwa);
  const ostroznie = dane.produkty.filter(p => p.dieta === 'ostroznie').map(p => p.nazwa);

  /* Co trzeba zjesc najpierw - to powinno wyladowac w pierwszych obiadach,
     a nie wyladowac w smieciach. */
  /* Rzeczy "do unikania" nie trafiaja na liste "zjedzcie najpierw" - inaczej
     pytanie samo sobie przeczy: raz kaze ich uzyc, raz ich zakazuje. */
  const pilne = dane.produkty.filter(p => Number(p.ilosc) > 0 && pilny(p) && p.dieta !== 'unikac')
                  .sort((a,b) => zostaloDni(a) - zostaloDni(b))
                  .map(p => p.nazwa + ' (' + Math.max(0, zostaloDni(p)) + ' dni)');

  let t = dni > 1
    ? 'Zaproponuj nam obiady na ' + dni + ' dni — na każdy dzień coś innego.\n'
    : 'Co ugotować dziś na obiad? Daj 3 pomysły.\n';

  t += '\nJemy lekkostrawnie i NISKOTŁUSZCZOWO. Oto nasze zasady:\n\n' +
       (dane.zasady || '(zasady jeszcze nie wpisane)').trim();

  if ((dane.nawyki || '').trim())
    t += '\n\n--- CO JEST U NAS STAŁE ---\n' + dane.nawyki.trim();

  t += '\n\n--- CO MAMY W DOMU ---\n' + spisDomu();

  if (pilne.length)
    t += '\n\nTo się kończy najszybciej, wykorzystajcie to w pierwszej kolejności: ' +
         pilne.join(', ') + '.';
  if (unikac.length)
    t += '\n\nTego mamy, ale mamy UNIKAĆ — nie używajcie: ' + unikac.join(', ') + '.';
  if (ostroznie.length)
    t += '\n\nTego używajcie oszczędnie: ' + ostroznie.join(', ') + '.';

  t += '\n\n--- JAK MA WYGLĄDAĆ ODPOWIEDŹ ---\n' +
       (dni > 1
         ? '1. Dla każdego dnia: nazwa obiadu, składniki i krótko jak zrobić.\n' +
           '2. Opieraj się przede wszystkim na tym, co już mamy.\n' +
           '3. Na końcu JEDNA lista zakupów — tylko to, czego nam brakuje, ' +
           'zebrane razem dla wszystkich ' + dni + ' dni.\n'
         : '1. Dla każdego pomysłu: składniki i krótko jak zrobić.\n' +
           '2. Opieraj się na tym, co już mamy.\n' +
           '3. Jeśli czegoś brakuje, wypisz to osobno na końcu.\n') +
       '4. Bez smażenia na głębokim tłuszczu. Gotowanie, duszenie, pieczenie.\n' +
       '5. Pisz prosto, po polsku, bez wstępów.';

  return t;
}

async function doSchowka(tekst, komunikat){
  try{
    await navigator.clipboard.writeText(tekst);
    if (komunikat) alert(komunikat);
    return true;
  }catch(e){ return false; }
}

function pokazPytanie(dni){
  $('#pytanie-tekst').value = zbudujPytanie(dni);
  $('#okno-pytanie').classList.add('akt');
}
$('#btn-pytanie').onclick     = () => pokazPytanie(1);
$('#btn-pytanie-dni').onclick = () => pokazPytanie(Number($('#ile-dni').value) || 5);
$('#pytanie-zamknij').onclick     = () => $('#okno-pytanie').classList.remove('akt');

$('#pytanie-kopiuj').onclick = async () => {
  const pole = $('#pytanie-tekst');
  if (!(await doSchowka(pole.value, null))){
    pole.select();
    alert('Zaznaczyłem tekst — skopiuj go ręcznie (przytrzymaj → Kopiuj).');
    return;
  }
  window.open('https://claude.ai/new', '_blank', 'noopener');
};

/* ---------------- dieta ---------------- */

$('#btn-nawyki').onclick = () => {
  dane.nawyki = $('#nawyki').value;
  zapiszCache();
  dopiszDoKolejki('zapisz', 'ustawienia', { klucz: 'nawyki', wartosc: dane.nawyki });
  alert('Zapisane. Od teraz propozycje nie będą powtarzać tego, co i tak macie ustalone.');
};

$('#btn-zasady').onclick = () => {
  dane.zasady = $('#zasady').value;
  zapiszCache();
  dopiszDoKolejki('zapisz', 'ustawienia', { klucz: 'zasady', wartosc: dane.zasady });
  alert('Zasady zapisane dla całego domu. Będą dołączane do każdego pytania o posiłek.');
};

/* ---------------- spis odczytany ze zdjęć lodówki ---------------- */

async function wczytajSpisZdjec(){
  let spis;
  try{
    const odp = await fetch('start-lodowka.json');
    spis = await odp.json();
  }catch(e){ return alert('Nie udało się wczytać spisu.'); }

  if (!confirm('Dopisać ' + spis.produkty.length + ' pozycji odczytanych ze zdjęć lodówki?\n\n' +
               'Liczby to tyle, ile widać na zdjęciu — przejrzyj je potem i popraw.')) return;

  for (const s of spis.produkty){
    const wiersz = { id: nowyId(), kupione: false, trwalosc: zgadnijTrwalosc(s.nazwa, s.kategoria),
                     wstawiono: dzisiaj(), ...s };
    dane.produkty.push(wiersz);
    dopiszDoKolejki('zapisz', 'produkty', wiersz);
  }
  zapiszCache();
  rysujSpizarnie();
}

/* ---------------- kopia zapasowa ---------------- */

$('#btn-eksport').onclick = () => {
  const plik = new Blob([JSON.stringify(dane, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(plik);
  a.download = 'spizarnia-' + new Date().toISOString().slice(0,10) + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};

$('#btn-import').onclick = () => $('#plik').click();
$('#plik').onchange = (e) => {
  const f = e.target.files[0];
  if (!f) return;
  const czytnik = new FileReader();
  czytnik.onload = () => {
    try{
      const w = JSON.parse(czytnik.result);
      if (!Array.isArray(w.produkty)) throw new Error('zły plik');
      if (!confirm('Dopisać ' + w.produkty.length + ' produktów z pliku do wspólnej listy?')) return;
      for (const s of w.produkty){
        const wiersz = {
          id: nowyId(), nazwa: s.nazwa, kategoria: s.kategoria || 'szafka',
          jednostka: s.jednostka || 'szt.', ilosc: Number(s.ilosc) || 0,
          minimum: Number(s.minimum) || 0, dieta: s.dieta || null, kupione: false
        };
        dane.produkty.push(wiersz);
        dopiszDoKolejki('zapisz', 'produkty', wiersz);
      }
      rysujSpizarnie();
    }catch(err){ alert('To nie wygląda na kopię ze Spiżarni.'); }
  };
  czytnik.readAsText(f);
  e.target.value = '';
};

/* ---------------- zamykanie okien tłem ---------------- */

$$('.okno').forEach(o => o.onclick = (e) => { if (e.target === o) o.classList.remove('akt'); });

/* ---------------- start ---------------- */

history.scrollRestoration = 'manual';
wczytajCache();
if (!dane.nawyki) dane.nawyki = "Śniadanie: jogurt — codziennie, to się nie zmienia. Nie proponujcie śniadań.\nObiad gotujemy w domu.\nBez smażenia na głębokim tłuszczu.";
$('#zasady').value = dane.zasady;
$('#nawyki').value = dane.nawyki;
$('#jutro-godzina').value = String(dane.godzinaResetu || 16);
rysujSpizarnie();

(async function start(){
  const k = window.SPIZARNIA_CONFIG || {};
  if (!k.supabaseUrl || !k.supabaseKey){
    stan('Wspólna baza nie jest jeszcze podłączona — patrz supabase/INSTRUKCJA.md', true);
    return;
  }
  db = window.supabase.createClient(k.supabaseUrl, k.supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true }
  });

  if (!(await zalogowany())){ pokazBrame(); return; }
  await pobierzWszystko();
  /* Imiona znamy dopiero po pobraniu ustawien, wiec pytamy teraz, a nie
     przed zalogowaniem. */
  if (!osoby().includes(ktoJa())) pokazKtoJa();
  else { osobaAkt = ktoJa(); rysujWszystko(); }
  mozePokazacInstalacje();
  nasluchuj();
})();

/* ======================================================================
   DYKTOWANIE

   Dwie warstwy, bo telefony różnie to obsługują:
   1. mikrofon wbudowany w stronę (Chrome na Androidzie) — jedno dotknięcie,
   2. zwykłe pole tekstowe — tam działa mikrofon z klawiatury telefonu,
      który jest wszędzie, iPhone'a też.
   Rozpoznawanie tekstu jest wspólne dla obu, więc nikt nie zostaje bez niczego.

   Nic nie zapisuje się po cichu: najpierw pokazujemy, co z tego wyszło.
   ====================================================================== */

const SMIECI = new Set([
  'mamy','mam','jest','sa','są','zostalo','zostało','zostaly','jeszcze','chyba',
  'tam','no','w','domu','lodowce','lodówce','szafce','takie','to','tego','tez','też',
  'dodaj','dopisz','kup','kupic','kupić','potrzeba','potrzebujemy','trzeba','oraz','i','a'
]);

const LICZBY = {
  zero:0, jeden:1, jedna:1, jedno:1, dwa:2, dwie:2, dwoje:2, trzy:3, cztery:4,
  piec:5, szesc:6, siedem:7, osiem:8, dziewiec:9, dziesiec:10,
  jedenascie:11, dwanascie:12, trzynascie:13, czternascie:14, pietnascie:15,
  szesnascie:16, siedemnascie:17, osiemnascie:18, dziewietnascie:19,
  dwadziescia:20, trzydziesci:30, czterdziesci:40, piecdziesiat:50,
  szescdziesiat:60, siedemdziesiat:70, osiemdziesiat:80, dziewiecdziesiat:90, sto:100,
  pol:0.5, pół:0.5, poltora:1.5, kilka:3, kilkanascie:15, pare:3, tuzin:12
};
const DZIESIATKI = new Set(['dwadziescia','trzydziesci','czterdziesci','piecdziesiat',
                            'szescdziesiat','siedemdziesiat','osiemdziesiat','dziewiecdziesiat']);

const JEDNOSTKI = {
  kilo:'kg', kilogram:'kg', kilogramy:'kg', kilogramow:'kg', kg:'kg',
  gram:'g', gramy:'g', gramow:'g', deko:'g', dekagramow:'g', g:'g',
  litr:'l', litry:'l', litrow:'l', litra:'l', l:'l',
  mililitrow:'ml', ml:'ml',
  opakowanie:'opak.', opakowania:'opak.', opakowan:'opak.', paczka:'opak.',
  paczki:'opak.', paczek:'opak.', karton:'opak.', kartony:'opak.', puszka:'opak.',
  puszki:'opak.', sloik:'opak.', sloiki:'opak.', butelka:'opak.', butelki:'opak.',
  sztuka:'szt.', sztuki:'szt.', sztuk:'szt.', szt:'szt.'
};

/* Najczęstsze odmiany, które mówi się inaczej niż pisze w spiżarni.
   Reszta łapie się na porównaniu początków słów. */
const ODMIANY = {
  jajek:'jajka', jaja:'jajka', jajko:'jajka', jajek:'jajka',
  marchewki:'marchew', marchewka:'marchew', marchewek:'marchew', marchewke:'marchew',
  jogurty:'jogurt', jogurtow:'jogurt', jogurtu:'jogurt',
  mleka:'mleko', masla:'maslo', chleba:'chleb', sera:'ser', serka:'serek',
  maki:'maka', ryzu:'ryz', makaronu:'makaron', cukru:'cukier', soli:'sol',
  jablek:'jablka', bananow:'banany', pomidorow:'pomidory', ogorkow:'ogorki',
  ziemniakow:'ziemniaki', cebuli:'cebula', kurczaka:'kurczak', dyni:'dynia',
  cukinii:'cukinia', kaszy:'kasza', twarogu:'twarog', olejow:'olej', oleju:'olej'
};

const bezOgonkow = (t) => String(t).toLowerCase()
  .replace(/ą/g,'a').replace(/ć/g,'c').replace(/ę/g,'e').replace(/ł/g,'l')
  .replace(/ń/g,'n').replace(/ó/g,'o').replace(/ś/g,'s').replace(/ż|ź/g,'z')
  .replace(/\s+/g,' ').trim();

/* Znaki interpunkcyjne na spacje — ale kropka w „2.5” zostaje. */
const naSlowa = (t) => bezOgonkow(t)
  .replace(/[!?:()„”"']/g,' ').replace(/\.(?!\d)/g,' ')
  .replace(/[,;](?!\d)/g,' ')
  .split(/\s+/).filter(Boolean);

function wspolnyPoczatek(a, b){
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

/* Szukamy produktu, który już jest w spiżarni. Przy wątpliwościach wolimy
   powiedzieć „nowy produkt” niż po cichu zmienić niewłaściwą rzecz. */
/* Slowa, ktore same z siebie nic nie znacza. "Piers z indyka" i
   "Piers z kurczaka" dziela slowo "piers" - i wystarczalo to, zeby
   aplikacja uznala, ze majacy kurczaka ma takze indyka. Spis, ktory
   pokazuje produkty, ktorych nie ma, jest gorszy niz zaden. */
const SLOWA_PUSTE = new Set([
  'piers','filet','mieso','udziec','udka','kawalek','porcja','porcje',
  'swiezy','swieza','mrozony','mrozona','naturalny','naturalna',
  'kostka','plastry','paczka','puszka','sloik','butelka',
  'pieczony','pieczona','gotowany','gotowana','wedzony','wedzona',
  'chudy','chuda','pelnoziarnisty','wlasnym','sosie'
]);

function dopasujProdukt(nazwa){
  const wszystkie = naSlowa(nazwa).map(s => ODMIANY[s] || s);
  const istotne = wszystkie.filter(s => !SLOWA_PUSTE.has(s));
  /* Gdy po odsianiu nic nie zostaje (np. sam "filet"), lepiej porownac
     cale nazwy, niz nie porownac nic. */
  const szukane = istotne.length ? istotne : wszystkie;
  let najlepszy = null, najlepsza = 0;

  for (const p of dane.produkty){
    const cale = naSlowa(p.nazwa);
    const waz = cale.filter(s => !SLOWA_PUSTE.has(s));
    const slowa = (istotne.length && waz.length) ? waz : cale;
    for (const a of slowa){
      for (const b of szukane){
        if (a.length < 3 || b.length < 3) continue;
        const wsp = wspolnyPoczatek(a, b);
        const ocena = wsp / Math.max(a.length, b.length);
        if (wsp >= 4 && ocena >= 0.6 && ocena > najlepsza){ najlepsza = ocena; najlepszy = p; }
      }
    }
  }
  return najlepszy;
}

function rozpoznajTekst(tekst){
  const kawalki = bezOgonkow(tekst)
    .replace(/(\d)[.,](\d)/g, '$1\u00b7$2')      // 2,5 kg nie może się rozpaść
    /* Pisane recznie jednostki klei sie do liczby: "15g ziemniaki".
       Bez odklejenia "15g" nie jest liczba ani jednostka i wpis
       dostawal domyslna 1, czyli jeden gram ziemniakow. */
    .replace(/(\d)\s*(g|ml|kg|l|dag|szt|sztuk\w*|opak\w*|plast\w*|kromk\w*)\b/gi, '$1 $2')
    .split(/[,;]| i | oraz | a | plus /)
    .map(k => k.trim()).filter(Boolean);

  const wynik = [];

  for (const kawalek of kawalki){
    // „mleko się skończyło”, „nie ma mleka”, „brak chleba”
    const pusty = /(skonczyl|skonczyi|brak|nie ma|wyszlo|zabraklo)/.test(kawalek);

    let slowa = naSlowa(kawalek.replace(/\u00b7/g, '.'))
      .filter(s => !SMIECI.has(s))
      .filter(s => !/^(sie|skonczyl\w*|brak|nie|ma|wyszlo|zabraklo)$/.test(s));

    let ilosc = null, jednostka = null;
    const reszta = [];

    for (let i = 0; i < slowa.length; i++){
      const s = slowa[i];

      // liczba cyframi
      const cyfra = Number(s.replace(',', '.'));
      if (!Number.isNaN(cyfra) && s !== ''){ ilosc = cyfra; continue; }

      // liczba słowami, także złożona: „dwadzieścia pięć”
      if (LICZBY[s] !== undefined){
        let l = LICZBY[s];
        if (DZIESIATKI.has(s) && LICZBY[slowa[i+1]] !== undefined && LICZBY[slowa[i+1]] < 10){
          l += LICZBY[slowa[i+1]]; i++;
        }
        ilosc = l; continue;
      }

      if (JEDNOSTKI[s]){ jednostka = JEDNOSTKI[s]; continue; }

      reszta.push(s);
    }

    if (!reszta.length) continue;

    const nazwaMowiona = reszta.map(s => ODMIANY[s] || s).join(' ');
    const stary = dopasujProdukt(nazwaMowiona);

    wynik.push({
      nazwa:    stary ? stary.nazwa : nazwaMowiona.replace(/\b\w/, z => z.toUpperCase()),
      mowione:  nazwaMowiona,
      produkt:  stary,
      ilosc:    pusty ? 0 : (ilosc === null ? 1 : ilosc),
      jednostka: jednostka || (stary ? stary.jednostka : 'szt.'),
      pusty
    });
  }
  return wynik;
}

/* ======================================================================
   ZESTAWY - stale posilki

   Sniadanie bywa co dzien takie samo, co do grama. Zestaw trzyma ID
   produktow, a nie ich nazwy: dzieki temu nie zalezy od tego, czy ktos
   wpisze "Griesspudding" czy "pudding z kaszy manny", i nie trzeba
   zgadywac, o co chodzilo.
   ====================================================================== */

function zestawDoZnalezionych(z){
  const out = [];
  for (const poz of z.pozycje || []){
    const p = dane.produkty.find(x => x.id === poz.id) ||
              dane.produkty.find(x => x.nazwa.toLowerCase() === String(poz.nazwa||'').toLowerCase());
    out.push({
      nazwa: p ? p.nazwa : (poz.nazwa || '?'),
      produkt: p || null,
      ilosc: Number(poz.ilosc) || 0,
      jednostka: p ? p.jednostka : (poz.jednostka || 'g'),
      pusty: false
    });
  }
  return out;
}

function rysujZestawy(){
  const cel = $('#dyk-zestawy');
  const lista = dane.zestawy || [];
  if (!lista.length){ cel.innerHTML = ''; return; }
  cel.innerHTML = '<div class="zestawy-opis">Gotowe zestawy — jedno dotknięcie:</div>' +
    lista.map((z, i) => '<button data-zestaw="' + i + '">' + bezpieczny(z.nazwa) + '</button>').join('');
}

$('#dyk-zestawy').onclick = (e) => {
  const b = e.target.closest('[data-zestaw]');
  if (!b) return;
  const z = (dane.zestawy || [])[Number(b.dataset.zestaw)];
  if (!z) return;
  $('#dyk-tekst').value = z.nazwa;
  znalezione = zestawDoZnalezionych(z);
  rysujPodglad();
};

$('#dyk-zapisz-zestaw').onclick = () => {
  if (!znalezione.length) return alert('Najpierw wpisz albo rozpoznaj, co poszło.');
  const nazwa = prompt('Jak nazwać ten zestaw?', 'Śniadanie');
  if (!nazwa) return;
  const pozycje = znalezione.filter(z => z.produkt)
    .map(z => ({ id: z.produkt.id, nazwa: z.produkt.nazwa, ilosc: z.ilosc }));
  if (!pozycje.length) return alert('Żadna z tych rzeczy nie jest w spiżarni — nie ma czego zapisać.');
  dane.zestawy = [...(dane.zestawy || []).filter(z => z.nazwa !== nazwa), { nazwa, pozycje }];
  dopiszDoKolejki('zapisz', 'ustawienia', { klucz: 'zestawy', wartosc: JSON.stringify(dane.zestawy) });
  zapiszCache();
  rysujZestawy();
  alert('Zapisane jako „' + nazwa + '". Od teraz wystarczy jedno dotknięcie.');
};

/* Odejmowanie tego, co poszlo na posilek. Niczego nie zakladamy: rzeczy,
   ktorych nie ma w spizarni, po prostu pomijamy - nie chcemy robic
   produktu "orzeszki" z ujemnym stanem. */
function odejmijZuzycie(){
  let zdjete = 0, pominiete = [], skonczone = [];
  for (const z of znalezione){
    if (!z.produkt){ pominiete.push(z.nazwa); continue; }
    const p = z.produkt;
    p.ilosc = Math.max(0, Math.round((Number(p.ilosc) - z.ilosc) * 100) / 100);
    dopiszDoKolejki('zapisz', 'produkty', p);
    zdjete++;
    if (p.ilosc === 0) skonczone.push(p.nazwa);
  }

  const tekst = $('#dyk-tekst').value.trim();
  if (tekst && zdjete){
    dane.ostatnieZuzycie = tekst;
    dopiszDoKolejki('zapisz', 'ustawienia', { klucz: 'ostatnie_zuzycie', wartosc: tekst });
  }

  stopMikrofon();
  $('#okno-dyktowanie').classList.remove('akt');
  zapiszCache();
  rysujSpizarnie();

  alert('Odjęte: ' + zdjete +
    (skonczone.length ? '\n\nSkończyło się: ' + skonczone.join(', ') +
                        ' — jest już na liście zakupów.' : '') +
    (pominiete.length ? '\n\nPominięte (nie ma tego w spiżarni): ' + pominiete.join(', ') : ''));
}

/* ---------------- ekran dyktowania ---------------- */

let znalezione = [];
let trybMowy   = 'dodaj';      // 'dodaj' = co mamy, 'zuzyj' = co zjedliśmy

function otworzDyktowanie(tryb){
  trybMowy = tryb === 'zuzyj' ? 'zuzyj' : 'dodaj';
  const zuz = trybMowy === 'zuzyj';
  znalezione = [];
  $('#dyk-tekst').value = '';
  $('#dyk-podglad').innerHTML = '';
  $('#dyk-zapisz').style.display = 'none';
  $('#dyk-tytul').textContent = zuz ? 'Co zużyliście' : 'Powiedz, co macie w domu';
  $('#dyk-zapisz').textContent = zuz ? 'Odejmij ze spiżarni' : 'Zapisz do spiżarni';
  $('#dyk-tekst').placeholder = zuz
    ? 'jogurt 130 g, orzeszki 12 g, banan 1'
    : 'mamy dwadzieścia jajek, trzy jogurty, marchewki, mleko się skończyło';
  $('#dyk-przyklad').innerHTML = zuz
    ? 'Wpisz albo powiedz, co poszło:<br>' +
      '<code>jogurt 130 g</code> <code>orzeszki 12 g</code> <code>banan 1</code>'
    : 'Mów normalnie, po przecinku:<br>' +
      '<code>mamy 20 jajek</code> <code>trzy jogurty</code> <code>kilo marchewki</code> ' +
      '<code>mleko się skończyło</code>';
  $('#dyk-powtorz').style.display = (zuz && dane.ostatnieZuzycie) ? '' : 'none';
  $('#dyk-zestawy').style.display = zuz ? '' : 'none';
  $('#dyk-zapisz-zestaw').style.display = zuz ? '' : 'none';
  if (zuz) rysujZestawy();
  $('#okno-dyktowanie').classList.add('akt');
  przygotujMikrofon();
}
$('#btn-dyktuj').onclick = () => otworzDyktowanie('dodaj');
$('#btn-zuzyte').onclick = () => otworzDyktowanie('zuzyj');

/* Śniadanie bywa codziennie takie samo - szkoda je wpisywać od nowa. */
$('#dyk-powtorz').onclick = () => {
  $('#dyk-tekst').value = dane.ostatnieZuzycie || '';
  $('#dyk-rozpoznaj').click();
};
$('#dyk-zamknij').onclick  = () => { stopMikrofon(); $('#okno-dyktowanie').classList.remove('akt'); };

$('#dyk-rozpoznaj').onclick = () => {
  const tekst = $('#dyk-tekst').value.trim();
  if (!tekst) return alert('Najpierw powiedz albo wpisz, co macie.');
  znalezione = rozpoznajTekst(tekst);
  rysujPodglad();
};

function rysujPodglad(){
  const cel = $('#dyk-podglad');
  if (!znalezione.length){
    cel.innerHTML = '<div class="pusto">Nic z tego nie wyłapałem. Spróbuj prościej, np. „dwadzieścia jajek, trzy jogurty”.</div>';
    $('#dyk-zapisz').style.display = 'none';
    return;
  }

  const zuz = trybMowy === 'zuzyj';
  let html = '<div class="sekcja"><h2>' + (zuz ? 'Odejmę to tak' : 'Zapiszę to tak') +
             '</h2><div class="lista">';
  znalezione.forEach((z, i) => {
    let opis;
    if (zuz){
      if (!z.produkt){
        opis = '<b>nie mam tego w spiżarni</b> — pominę';
      } else {
        const po = Math.max(0, Math.round((Number(z.produkt.ilosc) - z.ilosc) * 100) / 100);
        const inna = z.jednostka && z.produkt.jednostka &&
                     bezOgonkow(z.jednostka) !== bezOgonkow(z.produkt.jednostka);
        opis = 'było ' + ladnaIlosc(z.produkt.ilosc) + ' ' + z.produkt.jednostka +
               ' → <b>zostanie ' + ladnaIlosc(po) + ' ' + z.produkt.jednostka + '</b>' +
               (po === 0 ? ' · trafi na listę zakupów' : '') +
               (inna ? '<br><span class="uwaga">uwaga: mówisz w ' + bezpieczny(z.jednostka) +
                       ', a w spiżarni jest w ' + bezpieczny(z.produkt.jednostka) +
                       ' — popraw liczbę, jeśli to nie to</span>' : '');
      }
    } else {
      opis = z.pusty
        ? '<b>skończyło się</b> — wpiszę 0'
        : (z.produkt
            ? 'było ' + ladnaIlosc(z.produkt.ilosc) + ' ' + z.produkt.jednostka + ' → <b>będzie ' + ladnaIlosc(z.ilosc) + ' ' + z.jednostka + '</b>'
            : '<b>nowy produkt</b> · ' + ladnaIlosc(z.ilosc) + ' ' + z.jednostka);
    }
    html +=
      '<div class="poz">' +
        '<div class="opis">' +
          '<div class="nazwa">' + bezpieczny(z.nazwa) + '</div>' +
          '<div class="pod">' + opis + '</div>' +
        '</div>' +
        '<input type="number" min="0" step="0.5" inputmode="decimal" value="' + z.ilosc + '" data-ile="' + i + '">' +
        '<button class="wyrzuc" data-wyrzuc="' + i + '" aria-label="usuń">✕</button>' +
      '</div>';
  });
  html += '</div></div>';
  cel.innerHTML = html;
  $('#dyk-zapisz').style.display = '';
}

$('#dyk-podglad').oninput = (e) => {
  const pole = e.target.closest('[data-ile]');
  if (pole) znalezione[Number(pole.dataset.ile)].ilosc = Math.max(0, Number(pole.value) || 0);
};
$('#dyk-podglad').onclick = (e) => {
  const x = e.target.closest('[data-wyrzuc]');
  if (!x) return;
  znalezione.splice(Number(x.dataset.wyrzuc), 1);
  rysujPodglad();
};

$('#dyk-zapisz').onclick = () => {
  if (trybMowy === 'zuzyj') return odejmijZuzycie();
  let zmienione = 0, nowe = 0;
  for (const z of znalezione){
    if (z.produkt){
      if (z.ilosc > z.produkt.ilosc) z.produkt.wstawiono = dzisiaj();   // doszlo swieze
      z.produkt.ilosc = z.ilosc;
      dopiszDoKolejki('zapisz', 'produkty', z.produkt);
      zmienione++;
    } else {
      const wiersz = {
        id: nowyId(), nazwa: z.nazwa, kategoria: 'szafka',
        jednostka: z.jednostka, ilosc: z.ilosc, minimum: 1, dieta: null, kupione: false,
        trwalosc: zgadnijTrwalosc(z.nazwa, 'szafka'), wstawiono: dzisiaj()
      };
      dane.produkty.push(wiersz);
      dopiszDoKolejki('zapisz', 'produkty', wiersz);
      nowe++;
    }
  }
  stopMikrofon();
  $('#okno-dyktowanie').classList.remove('akt');
  rysujSpizarnie();
  alert('Zapisane. Poprawione: ' + zmienione + ', nowe: ' + nowe +
        (nowe ? '\n\nNowym produktom ustaw jeszcze, gdzie leżą i kiedy kupować.' : ''));
};

/* ---------------- mikrofon ---------------- */

const Sluchacz = window.SpeechRecognition || window.webkitSpeechRecognition;
let sluch = null, slucha = false, docelowePole = null;

function przygotujMikrofon(){
  if (Sluchacz) return;
  $('#mik').disabled = true;
  $('#mik-opis').innerHTML =
    'Ta przeglądarka nie ma własnego mikrofonu.<br>' +
    'Dotknij pola niżej i użyj <b>mikrofonu na klawiaturze telefonu</b> — wyjdzie na to samo.';
}

function stopMikrofon(){
  if (sluch){ try{ sluch.stop(); }catch(e){} }
  slucha = false;
  $('#mik').classList.remove('slucha');
}

function sluchaj(pole, przyciskMik, opis){
  if (!Sluchacz){
    if (pole) pole.focus();
    return;
  }
  if (slucha){ stopMikrofon(); return; }

  docelowePole = pole;
  sluch = new Sluchacz();
  sluch.lang = 'pl-PL';
  sluch.continuous = true;
  sluch.interimResults = true;

  let juz = pole.value ? pole.value.trim() + ', ' : '';

  sluch.onstart = () => {
    slucha = true;
    przyciskMik.classList.add('slucha');
    if (opis) opis.textContent = 'Słucham… dotknij jeszcze raz, żeby skończyć';
  };
  sluch.onresult = (e) => {
    let gotowe = '', wpada = '';
    for (let i = e.resultIndex; i < e.results.length; i++){
      const t = e.results[i][0].transcript;
      if (e.results[i].isFinal) gotowe += t + ', '; else wpada += t;
    }
    if (gotowe) juz += gotowe;
    pole.value = (juz + wpada).replace(/,\s*,/g, ',').replace(/^\s*,\s*/, '');
  };
  sluch.onerror = (e) => {
    stopMikrofon();
    if (opis) opis.textContent = e.error === 'not-allowed'
      ? 'Nie dostałem dostępu do mikrofonu. Możesz wpisać ręcznie niżej.'
      : 'Mikrofon się rozłączył. Dotknij, żeby spróbować znowu.';
  };
  sluch.onend = () => {
    slucha = false;
    przyciskMik.classList.remove('slucha');
    if (opis) opis.textContent = pole.value ? 'Gotowe — sprawdź tekst niżej' : 'Dotknij i mów';
  };

  try{ sluch.start(); }
  catch(e){ stopMikrofon(); }
}

$('#mik').onclick = () => sluchaj($('#dyk-tekst'), $('#mik'), $('#mik-opis'));

$('#btn-mik-zakupy').onclick = function(){
  if (!Sluchacz){ $('#dopisek').focus(); return; }
  sluchaj($('#dopisek'), this, null);
  this.textContent = slucha ? '⏹' : '🎤';
};

/* ======================================================================
   PRZEPIS

   Wklejamy link albo same skladniki, a aplikacja mowi, co z tego jest
   w domu, a czego brakuje. Braki jednym dotknieciem ida na liste zakupow.

   Linku nie da sie pobrac wprost z przegladarki (blokada CORS), wiec
   strone czyta funkcja "przepis" na Supabase i oddaje gotowa liste.
   ====================================================================== */

/* Slowa, ktore nic nie mowia o tym, CO to za produkt. */
const SMIECI_SKLADNIK = new Set([
  'np','ok','okolo','ewentualnie','opcjonalnie','mozna','wedlug','wg','smaku',
  'lub','albo','oraz','do','po','na','ze','za','bez','pod','przy','ale',
  'duzych','duze','duza','duzy','malych','male','mala','maly','sredniej','sredni','srednie',
  'wielkosci','sztuki','sztuk','kawalek','kawalki','plaster','plastry','plasterki',
  'prawdziwe','prawdziwy','ulubiony','ulubiona','ulubione','dowolny','dowolna',
  'swieze','swiezy','swieza','suszony','suszona','suszone','mrozony','mrozona','mrozone',
  'mielony','mielona','mielone','starty','starta','starte','posiekany','posiekana',
  'drobny','drobna','drobne','gruby','gruba','plynny','plynna','gesty','gesta',
  'kwasna','slodki','slodka','gorzka','naturalny','naturalna',
  'pol','polowa','polowki','cwierc','szczypta','garsc','czubate','plaskie','pelna',
  'lyzka','lyzki','lyzek','lyzeczka','lyzeczki','lyzeczek',
  'szklanka','szklanki','szklanek','kostka','kostki','zabek','zabki','zabkow',
  'woda','wody','temperaturze','pokojowej','ciepla','zimna'
]);

/* Z linii "400 g maki pszennej" zostaje "maki pszennej". */
function rdzenSkladnika(linia){
  return naSlowa(linia)
    .filter(s => !/^[\d]/.test(s))
    .filter(s => !JEDNOSTKI[s])
    .filter(s => !SMIECI_SKLADNIK.has(s))
    .filter(s => s.length >= 3)
    .join(' ');
}

const naWykonczeniu = (p) => Number(p.ilosc) <= Number(p.minimum || 0);

function ocenSkladnik(linia){
  const rdzen = rdzenSkladnika(linia);
  const p = rdzen ? dopasujProdukt(rdzen) : null;
  if (!p)                    return { linia, produkt: null, stan: 'brak' };
  if (Number(p.ilosc) <= 0)  return { linia, produkt: p,    stan: 'brak' };
  if (naWykonczeniu(p))      return { linia, produkt: p,    stan: 'malo' };
  return                            { linia, produkt: p,    stan: 'jest' };
}

let ostatniPrzepis = null;

function pokazPrzepis(tytul, zrodlo, linie){
  const cel = $('#wynik-przepisu');
  const oceny = linie.map(ocenSkladnik);
  ostatniPrzepis = { tytul, zrodlo, oceny };

  const brakuje = oceny.filter(o => o.stan !== 'jest').length;
  const IKONA = { jest: '✓', malo: '!', brak: '✗' };
  const OPIS  = {
    jest: (p) => 'macie: ' + ladnaIlosc(p.ilosc) + ' ' + p.jednostka,
    malo: (p) => 'zostało tylko ' + ladnaIlosc(p.ilosc) + ' ' + p.jednostka,
    brak: (p) => p ? 'skończyło się' : 'nie ma tego w spiżarni'
  };

  let html =
    '<div style="height:12px"></div>' +
    '<div class="sekcja"><h2>' + bezpieczny(tytul || 'Przepis') +
      (zrodlo ? ' <span style="font-weight:400;color:var(--szary)">· ' + bezpieczny(zrodlo) + '</span>' : '') +
    '</h2><div class="lista">';

  for (const o of oceny){
    html +=
      '<div class="skl ' + o.stan + '">' +
        '<div class="ikona">' + IKONA[o.stan] + '</div>' +
        '<div class="tresc">' +
          '<div class="co">' + bezpieczny(o.linia) + '</div>' +
          '<div class="skad">' + OPIS[o.stan](o.produkt) + '</div>' +
        '</div>' +
      '</div>';
  }
  html += '</div></div><div style="height:10px"></div>';

  html += brakuje
    ? '<button class="btn glowny pelny" id="btn-dorzuc">Dorzuć brakujące do zakupów (' + brakuje + ')</button>'
    : '<div class="notka">Macie wszystko. Można gotować. 🍲</div>';

  cel.innerHTML = html;
  const btn = $('#btn-dorzuc');
  if (btn) btn.onclick = dorzucBrakujace;
  cel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function dorzucBrakujace(){
  if (!ostatniPrzepis) return;
  let ile = 0;

  for (const o of ostatniPrzepis.oceny){
    if (o.stan === 'jest') continue;

    if (o.produkt){
      if (!o.produkt.chce_kupic){
        o.produkt.chce_kupic = true;
        dopiszDoKolejki('zapisz', 'produkty', o.produkt);
        ile++;
      }
    } else {
      const nazwa = o.linia.slice(0, 90);
      if (dane.dopiski.some(d => d.nazwa === nazwa)) continue;
      const w = { id: nowyId(), nazwa, kupione: false };
      dane.dopiski.push(w);
      dopiszDoKolejki('zapisz', 'dopiski', w);
      ile++;
    }
  }

  rysujSpizarnie(); rysujZakupy();
  alert(ile ? ('Dorzucone do zakupów: ' + ile + '.') : 'To już było na liście.');
}

/* --- wklejony link --- */

$('#btn-przepis').onclick = async function(){
  const adres = ($('#przepis-link').value || '').trim();
  if (!adres) return alert('Wklej najpierw link do przepisu.');
  if (!db)    return alert('Najpierw trzeba się zalogować.');

  const stary = this.textContent;
  this.disabled = true; this.textContent = 'Czytam stronę…';
  try {
    const { data, error } = await db.functions.invoke('przepis', { body: { url: adres } });
    if (error || !data || data.blad){
      const powod = (data && data.blad) || 'Nie udało się odczytać tej strony.';
      alert(powod + '\n\nMożesz wkleić same składniki — przycisk niżej.');
    } else {
      pokazPrzepis(data.tytul, data.zrodlo, data.skladniki);
    }
  } catch (e){
    alert('Nie udało się połączyć. Sprawdź zasięg i spróbuj jeszcze raz.');
  }
  this.disabled = false; this.textContent = stary;
};

/* --- wklejone skladniki --- */

$('#btn-przepis-recznie').onclick = () => {
  const b = $('#przepis-recznie');
  b.style.display = b.style.display === 'none' ? 'block' : 'none';
  if (b.style.display === 'block') $('#przepis-tekst').focus();
};

$('#btn-przepis-sprawdz').onclick = () => {
  const linie = ($('#przepis-tekst').value || '')
    .split('\n').map(s => s.replace(/^[\s•\-–—*]+/, '').trim()).filter(Boolean);
  if (!linie.length) return alert('Wklej składniki — każdy w nowej linii.');
  pokazPrzepis('Wklejony przepis', '', linie);
};

/* ======================================================================
   SKLEP

   Podreczny katalog ulozony jak alejki: dotykasz kafelka i rzecz ladunie
   na liscie zakupow. Zadnych marek i zadnych cudzych zdjec - same nazwy
   ogolne i znaczki, ktore widac z daleka przy wozku.
   ====================================================================== */

let SKLEP = [];
let dzialAkt = null;

fetch('sklep.json?v=' + WERSJA_DANYCH).then(r => r.json()).then(d => {
  SKLEP = d.dzialy || [];
  dzialAkt = SKLEP.length ? SKLEP[0].id : null;
  if ($('#tryb-sklep').style.display !== 'none'){ rysujDzialy(); rysujKafelki(); }
}).catch(() => { $('#kafelki').innerHTML = '<div class="pusto">Nie udało się wczytać katalogu.</div>'; });

/* Czy ta rzecz jest juz na liscie zakupow? */
function naLiscie(nazwa){
  const p = dopasujProdukt(nazwa);
  if (p && konczySie(p)) return true;
  return dane.dopiski.some(d => bezOgonkow(d.nazwa) === bezOgonkow(nazwa));
}

/* Ile tego mamy w domu - null, gdy w ogole tego nie trzymamy. */
function ileWDomu(nazwa){
  const p = dopasujProdukt(nazwa);
  return p ? p : null;
}

function rysujDzialy(){
  const szukane = bezOgonkow($('#szukaj-sklep').value || '');
  const cel = $('#dzialy');
  if (szukane){ cel.innerHTML = ''; return; }        // przy szukaniu dzialy nie sa potrzebne
  cel.innerHTML = SKLEP.map(d =>
    '<button data-dzial="' + d.id + '"' + (d.id === dzialAkt ? ' class="akt"' : '') + '>' +
      d.ikona + ' ' + bezpieczny(d.nazwa) +
    '</button>').join('');
}

function rysujKafelki(){
  const cel = $('#kafelki');
  const szukane = bezOgonkow($('#szukaj-sklep').value || '');

  let lista;
  if (szukane){
    lista = SKLEP.flatMap(d => d.produkty.map(p => ({ ...p, dzial: d.nazwa })))
                 .filter(p => bezOgonkow(p.n).includes(szukane));
  } else {
    const d = SKLEP.find(x => x.id === dzialAkt) || SKLEP[0];
    lista = d ? d.produkty : [];
  }

  if (!lista.length){ cel.innerHTML = '<div class="pusto">Nic takiego tu nie ma.</div>'; return; }

  cel.innerHTML = '<div class="kafelki">' + lista.map(p => {
    const jest = naLiscie(p.n);
    const wDomu = ileWDomu(p.n);
    return '<button class="kaf' + (jest ? ' akt' : '') + '" data-kafel="' + bezpieczny(p.n) + '">' +
      (jest ? '<span class="ptak">✓</span>' : '') +
      '<span class="emo">' + p.e + '</span>' +
      '<span class="nz">' + bezpieczny(p.n) + '</span>' +
      (wDomu && Number(wDomu.ilosc) > 0
        ? '<span class="w-domu">w domu: ' + ladnaIlosc(wDomu.ilosc) + '</span>' : '') +
    '</button>';
  }).join('') + '</div>';
}

function dotknijKafel(nazwa){
  const p = dopasujProdukt(nazwa);

  if (p){
    p.chce_kupic = !p.chce_kupic;
    dopiszDoKolejki('zapisz', 'produkty', p);
    rysujSpizarnie();
  } else {
    const byl = dane.dopiski.find(d => bezOgonkow(d.nazwa) === bezOgonkow(nazwa));
    if (byl){
      dane.dopiski = dane.dopiski.filter(d => d !== byl);
      dopiszDoKolejki('skasuj', 'dopiski', byl);
    } else {
      const w = { id: nowyId(), nazwa, kupione: false };
      dane.dopiski.push(w);
      dopiszDoKolejki('zapisz', 'dopiski', w);
    }
  }
  rysujKafelki(); rysujZakupy();
}

$('#kafelki').onclick = (e) => {
  const k = e.target.closest('[data-kafel]');
  if (k) dotknijKafel(k.dataset.kafel);
};

$('#dzialy').onclick = (e) => {
  const b = e.target.closest('[data-dzial]');
  if (!b) return;
  dzialAkt = b.dataset.dzial;
  rysujDzialy(); rysujKafelki();
};

$('#szukaj-sklep').oninput = () => { rysujDzialy(); rysujKafelki(); };

$('#przel-zakupy').onclick = (e) => {
  const b = e.target.closest('[data-tryb]');
  if (!b) return;
  const sklep = b.dataset.tryb === 'sklep';
  [...$('#przel-zakupy').children].forEach(x => x.classList.toggle('akt', x === b));
  $('#tryb-sklep').style.display = sklep ? 'block' : 'none';
  $('#tryb-lista').style.display = sklep ? 'none' : 'block';
  if (sklep){ rysujDzialy(); rysujKafelki(); }
};

/* ======================================================================
   SKANER KODOW KRESKOWYCH

   Zamysl: skanujesz w sklepie to, co wkladasz do wozka. Rzecz schodzi
   z listy zakupow i od razu ladunie w spizarni ze swiezym licznikiem dni.

   Kod nieznany? Pytamy raz, zapamietujemy na zawsze - nastepnym razem
   rozpoznaje sie natychmiast, nawet bez zasiegu. Z kazdym zakupem
   aplikacja zna Was coraz lepiej.

   Nazwe nieznanego kodu podpowiada otwarta baza Open Food Facts, ale to
   tylko podpowiedz: ostatnie slowo zawsze ma czlowiek.
   ====================================================================== */

let strumien = null;        // obraz z aparatu
let czytnikZX = null;       // zapasowy czytnik, gdyby telefon nie mial wbudowanego
let skanPauza = false;
let ostatniKod = '', ostatniCzas = 0;
let czekajacyKod = null;

const FORMATY = ['ean_13','ean_8','upc_a','upc_e','code_128','code_39','itf'];

function mowSkanerem(tekst, dobrze){
  const d = $('#skaner-info');
  d.innerHTML = tekst;
  d.classList.toggle('dobrze', !!dobrze);
}

function zadrgaj(ms){ try { navigator.vibrate && navigator.vibrate(ms); } catch(e){} }

async function otworzSkaner(){
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)
    return alert('Ta przeglądarka nie daje dostępu do aparatu.\n\nSpróbuj w Chrome.');

  try {
    strumien = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false
    });
  } catch (e){
    return alert('Nie dostałem dostępu do aparatu.\n\nPozwól stronie używać aparatu i spróbuj jeszcze raz.');
  }

  const v = $('#skaner-obraz');
  v.srcObject = strumien;
  try { await v.play(); } catch(e){}

  $('#skaner').classList.add('akt');
  skanPauza = false; ostatniKod = ''; czekajacyKod = null;
  wzieteTeraz = new Map();
  wyprawa = { id: nowyId(), sklep: sklepAkt, kiedy: new Date().toISOString(), pozycje: [] };
  $('#skaner-panel').style.display = 'none';
  rysujWyborSklepu();
  rysujListeSklepowa();
  mowSkanerem('Przyłóż kod kreskowy…');

  if ('BarcodeDetector' in window){
    let det;
    try { det = new window.BarcodeDetector({ formats: FORMATY }); }
    catch(e){ det = new window.BarcodeDetector(); }
    const petla = async () => {
      if (!strumien) return;
      if (!skanPauza){
        try {
          const kody = await det.detect(v);
          if (kody && kody.length) obsluzKod(String(kody[0].rawValue || '').trim());
        } catch(e){ /* klatka nie do odczytania - trudno */ }
      }
      setTimeout(() => requestAnimationFrame(petla), 120);
    };
    petla();
  } else {
    mowSkanerem('Przygotowuję czytnik…');
    try {
      await wczytajSkrypt('https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js');
      czytnikZX = new window.ZXing.BrowserMultiFormatReader();
      czytnikZX.decodeFromStream(strumien, v, (wynik) => {
        if (wynik && !skanPauza) obsluzKod(String(wynik.getText() || '').trim());
      });
      mowSkanerem('Przyłóż kod kreskowy…');
    } catch(e){
      mowSkanerem('Nie udało się uruchomić czytnika kodów.');
    }
  }
}

function wczytajSkrypt(adres){
  return new Promise((ok, zle) => {
    const s = document.createElement('script');
    s.src = adres; s.onload = ok; s.onerror = zle;
    document.head.appendChild(s);
  });
}

function zamknijSkaner(){
  zapiszWyprawe();
  skanPauza = true;
  try { czytnikZX && czytnikZX.reset(); } catch(e){}
  czytnikZX = null;
  if (strumien){ strumien.getTracks().forEach(t => t.stop()); strumien = null; }
  $('#skaner-obraz').srcObject = null;
  $('#skaner').classList.remove('akt');
  $('#skaner-panel').style.display = 'none';
  rysujSpizarnie(); rysujZakupy();
  if (typeof rysujKafelki === 'function' && $('#tryb-sklep').style.display !== 'none') rysujKafelki();
}

/* --- co robimy z odczytanym kodem --- */

function obsluzKod(kod){
  if (!kod || kod.length < 6) return;
  const teraz = Date.now();
  if (kod === ostatniKod && teraz - ostatniCzas < 2500) return;   // ten sam kod pod aparatem
  ostatniKod = kod; ostatniCzas = teraz;

  const p = dane.produkty.find(x => x.kod === kod);
  if (p) return przyjmijSztuke(p);

  skanPauza = true;
  czekajacyKod = kod;
  mowSkanerem('Nieznany kod. Sprawdzam…');
  zadrgaj(40);
  pokazPanelKodu(kod);
}

/* Rzecz wedruje do wozka: +1 w spizarni, znika z listy zakupow. */
function przyjmijSztuke(p){
  p.ilosc = Math.round((Number(p.ilosc) + 1) * 100) / 100;
  p.chce_kupic = false;
  p.kupione = false;
  p.wstawiono = dzisiaj();
  if (!p.trwalosc) p.trwalosc = zgadnijTrwalosc(p.nazwa, p.kategoria);
  dopiszDoKolejki('zapisz', 'produkty', p);

  // jesli ta sama rzecz byla dopisana recznie na liscie - sprzatamy dopisek
  const d = dane.dopiski.find(x => bezOgonkow(x.nazwa) === bezOgonkow(p.nazwa));
  if (d){ dane.dopiski = dane.dopiski.filter(x => x !== d); dopiszDoKolejki('skasuj', 'dopiski', d); }

  zadrgaj(70);
  mowSkanerem('✓ <b>' + bezpieczny(p.nazwa) + '</b> — macie teraz ' +
              ladnaIlosc(p.ilosc) + ' ' + bezpieczny(p.jednostka), true);
  wzieteTeraz.set(p.id, { typ:'produkt', id:p.id, nazwa:p.nazwa, alejka: alejkaDla(p) });
  zapiszWPrawieKrok(p.nazwa, alejkaDla(p));
  rysujListeSklepowa();
  odswiezLicznik();
}

/* --- panel dla nieznanego kodu --- */

async function pokazPanelKodu(kod){
  $('#panel-kod').textContent = 'kod ' + kod;
  $('#panel-nazwa').value = '';
  $('#panel-tytul').textContent = 'Nowa rzecz';

  $('#panel-dzial').innerHTML = KOLEJNOSC
    .map(k => '<option value="' + k + '">' + KATEGORIE[k] + '</option>').join('');
  $('#panel-dzial').value = 'szafka';

  $('#panel-istniejacy').innerHTML = '<option value="">— to jest coś nowego —</option>' +
    [...dane.produkty].sort((a,b) => a.nazwa.localeCompare(b.nazwa,'pl'))
      .map(p => '<option value="' + p.id + '">' + bezpieczny(p.nazwa) + '</option>').join('');
  $('#panel-istniejacy').value = '';

  $('#skaner-panel').style.display = 'block';

  // podpowiedz z otwartej bazy produktow
  try {
    const r = await fetch('https://world.openfoodfacts.org/api/v2/product/' + encodeURIComponent(kod) +
      '.json?fields=product_name,product_name_pl,brands,quantity', { headers: { 'Accept':'application/json' } });
    const d = await r.json();
    if (d && d.status === 1 && d.product){
      const nazwa = (d.product.product_name_pl || d.product.product_name || '').trim();
      const marka  = (d.product.brands || '').split(',')[0].trim();
      if (nazwa && !$('#panel-nazwa').value){
        $('#panel-nazwa').value = marka && !nazwa.toLowerCase().includes(marka.toLowerCase())
          ? nazwa + ' ' + marka : nazwa;
        mowSkanerem('Podpowiedź z otwartej bazy produktów — popraw, jeśli trzeba.');
      }
    } else {
      mowSkanerem('Tego kodu nie ma w otwartej bazie. Nazwij to po swojemu.');
    }
  } catch(e){
    mowSkanerem('Brak zasięgu — nazwij to po swojemu, zapamiętam.');
  }
}

$('#panel-istniejacy').onchange = function(){
  const wybrany = this.value;
  $('#panel-nazwa').disabled = !!wybrany;
  $('#panel-dzial').disabled = !!wybrany;
  $('#panel-zapisz').textContent = wybrany ? 'To właśnie to' : 'Dodaj do spiżarni';
};

$('#panel-zapisz').onclick = () => {
  const kod = czekajacyKod;
  if (!kod) return;

  const id = $('#panel-istniejacy').value;
  if (id){
    const p = dane.produkty.find(x => x.id === id);
    if (p){ p.kod = kod; przyjmijSztuke(p); }
  } else {
    const nazwa = ($('#panel-nazwa').value || '').trim();
    if (!nazwa) return alert('Napisz, co to jest — zapamiętam ten kod na zawsze.');
    const w = {
      id: nowyId(), nazwa, kod,
      kategoria: $('#panel-dzial').value || 'szafka',
      jednostka: 'szt.', ilosc: 1, minimum: 1, dieta: null,
      kupione: false, chce_kupic: false,
      trwalosc: zgadnijTrwalosc(nazwa, $('#panel-dzial').value || 'szafka'), wstawiono: dzisiaj()
    };
    dane.produkty.push(w);
    dopiszDoKolejki('zapisz', 'produkty', w);
    const d = dane.dopiski.find(x => bezOgonkow(x.nazwa) === bezOgonkow(nazwa));
    if (d){ dane.dopiski = dane.dopiski.filter(x => x !== d); dopiszDoKolejki('skasuj', 'dopiski', d); }
    zadrgaj(70);
    mowSkanerem('✓ <b>' + bezpieczny(nazwa) + '</b> — zapamiętane i w spiżarni', true);
    wzieteTeraz.set(w.id, { typ:'produkt', id:w.id, nazwa:w.nazwa, alejka: alejkaDla(w) });
    zapiszWPrawieKrok(w.nazwa, alejkaDla(w));
    rysujListeSklepowa();
    odswiezLicznik();
  }

  zamknijPanelKodu();
};

$('#panel-pomin').onclick = () => { mowSkanerem('Pominięte. Skanuj dalej…'); zamknijPanelKodu(); };

function zamknijPanelKodu(){
  $('#skaner-panel').style.display = 'none';
  $('#panel-nazwa').disabled = false;
  $('#panel-dzial').disabled = false;
  $('#panel-zapisz').textContent = 'Dodaj do spiżarni';
  czekajacyKod = null;
  ostatniCzas = Date.now();     // zeby ten sam kod nie wskoczyl od razu znowu
  skanPauza = false;
}

$('#btn-skanuj').onclick    = otworzSkaner;
$('#skaner-zamknij').onclick = zamknijSkaner;

/* ======================================================================
   LISTA W SKLEPIE

   Jeden ekran: aparat na gorze, lista pod spodem, ulozona w kolejnosci
   alejek - zeby isc przez sklep raz, bez wracania po zapomniane rzeczy.

   Dotkniecie pozycji znaczy to samo co zeskanowanie: wlozone do wozka.
   Rzecz zostaje widoczna, przekreslona - dotkniecie cofa.
   ====================================================================== */

let wzieteTeraz = new Map();

/* Gdzie tego szukac w sklepie. */
function zgadnijAlejke(nazwa){
  const n = bezOgonkow(nazwa);
  for (const d of SKLEP){
    for (const prod of d.produkty){
      const pn = bezOgonkow(prod.n);
      if (n === pn || n.includes(pn) || pn.includes(n)) return d.id;
    }
  }
  for (const d of SKLEP){
    for (const prod of d.produkty){
      for (const a of naSlowa(prod.n)){
        for (const b of naSlowa(nazwa)){
          if (a.length < 4 || b.length < 4) continue;
          const w = wspolnyPoczatek(a, b);
          if (w >= 4 && w / Math.max(a.length, b.length) >= 0.7) return d.id;
        }
      }
    }
  }
  return null;
}

function alejkaDla(p){
  if (p.alejka) return p.alejka;
  return zgadnijAlejke(p.nazwa) || DOM_NA_ALEJKE[p.kategoria] || 'inne';
}

const nazwaAlejki = (id) => {
  const d = SKLEP.find(x => x.id === id);
  return (d ? d.nazwa : NAZWY_ALEJEK[id]) || 'Reszta';
};

function rysujListeSklepowa(){
  const cel = $('#sk-lista');
  if (!cel) return;

  const pozycje = [
    ...doKupienia().map(p => ({ typ:'produkt', id:p.id, nazwa:p.nazwa, produkt:p,
                                alejka: alejkaDla(p),
                                opis: 'zostało ' + ladnaIlosc(p.ilosc) + ' ' + p.jednostka })),
    ...dane.dopiski.filter(d => !d.kupione).map(d => ({ typ:'dopisek', id:d.id, nazwa:d.nazwa,
                                dopisek:d, alejka: zgadnijAlejke(d.nazwa) || 'inne', opis:'' }))
  ];

  for (const [id, w] of wzieteTeraz)
    if (!pozycje.some(p => p.id === id))
      pozycje.push({ typ:w.typ, id, nazwa:w.nazwa, alejka: w.alejka || 'inne', opis:'', wziete:true });

  const zostalo = pozycje.filter(p => !wzieteTeraz.has(p.id)).length;
  $('#sk-licznik').textContent = pozycje.length
    ? (zostalo ? 'zostało ' + zostalo + ' z ' + pozycje.length : 'wszystko w wózku 🎉')
    : '';

  if (!pozycje.length){
    cel.innerHTML = '<div class="sk-pusto">Lista zakupów jest pusta.<br>' +
      'Skanuj, co bierzecie — i tak trafi do spiżarni.</div>';
    return;
  }

  const kolejnosc = [...sciezka(), 'inne'];
  let html = '';
  for (const al of kolejnosc.filter((v,i,t) => t.indexOf(v) === i)){
    const grupa = pozycje.filter(p => p.alejka === al);
    if (!grupa.length) continue;
    grupa.sort((a,b) => (wzieteTeraz.has(a.id) ? 1 : 0) - (wzieteTeraz.has(b.id) ? 1 : 0)
                     || a.nazwa.localeCompare(b.nazwa,'pl'));

    html += '<div class="sk-alejka">' + bezpieczny(nazwaAlejki(al)) + '</div>';
    for (const p of grupa){
      const wz = wzieteTeraz.has(p.id);
      html +=
        '<button class="sk-poz' + (wz ? ' wziete' : '') + '" data-sk="' + p.id + '">' +
          '<span class="kwadrat">' + (wz ? '✓' : '') + '</span>' +
          '<span class="co">' + bezpieczny(p.nazwa) +
            (p.opis && !wz ? ' <span class="ile">· ' + bezpieczny(p.opis) + '</span>' : '') +
          '</span>' +
        '</button>';
    }
  }
  cel.innerHTML = html;
}

/* Dotkniecie pozycji = wlozone do wozka (albo cofniecie). */
function dotknijPozycjeSklepowa(id){
  if (wzieteTeraz.has(id)) return cofnijWziecie(id);

  const p = dane.produkty.find(x => x.id === id);
  if (p){ przyjmijSztuke(p); return; }
  const d = dane.dopiski.find(x => x.id === id);
  if (d){
    wzieteTeraz.set(id, { typ:'dopisek', id, nazwa:d.nazwa, dopisek:d, alejka: zgadnijAlejke(d.nazwa) || 'inne' });
    dane.dopiski = dane.dopiski.filter(x => x !== d);
    dopiszDoKolejki('skasuj', 'dopiski', d);
    zadrgaj(60);
    zapiszWPrawieKrok(d.nazwa, zgadnijAlejke(d.nazwa) || 'inne');
    mowSkanerem('✓ <b>' + bezpieczny(d.nazwa) + '</b> — w wózku', true);
    rysujListeSklepowa(); rysujZakupy();
  }
}

function cofnijWziecie(id){
  const w = wzieteTeraz.get(id);
  if (!w) return;
  wzieteTeraz.delete(id);

  if (w.typ === 'produkt'){
    const p = dane.produkty.find(x => x.id === id);
    if (p){
      p.ilosc = Math.max(0, Math.round((Number(p.ilosc) - 1) * 100) / 100);
      p.chce_kupic = true;
      dopiszDoKolejki('zapisz', 'produkty', p);
    }
  } else if (w.dopisek){
    dane.dopiski.push(w.dopisek);
    dopiszDoKolejki('zapisz', 'dopiski', w.dopisek);
  }
  cofnijKrokWyprawy(w.nazwa);
  mowSkanerem('Cofnięte: ' + bezpieczny(w.nazwa));
  rysujListeSklepowa(); rysujZakupy(); rysujSpizarnie();
}

$('#sk-lista').onclick = (e) => {
  const b = e.target.closest('[data-sk]');
  if (b) dotknijPozycjeSklepowa(b.dataset.sk);
};

/* ---------------- kolejnosc alejek ---------------- */

function rysujSciezke(){
  $('#sciezka-lista').innerHTML = sciezka().map((al, i) =>
    '<div class="sciezka-poz">' +
      '<span class="nm">' + (i + 1) + '. ' + bezpieczny(nazwaAlejki(al)) + '</span>' +
      '<button data-gora="' + i + '"' + (i === 0 ? ' disabled' : '') + ' aria-label="wyżej">▲</button>' +
      '<button data-dol="'  + i + '"' + (i === sciezka().length - 1 ? ' disabled' : '') + ' aria-label="niżej">▼</button>' +
    '</div>').join('');
}

function przestawAlejke(i, o){
  const s = sciezka();
  const j = i + o;
  if (j < 0 || j >= s.length) return;
  [s[i], s[j]] = [s[j], s[i]];
  rysujSciezke();
  zapiszSciezki();
}

function zapiszSciezki(){
  dopiszDoKolejki('zapisz', 'ustawienia', { klucz: 'sciezki', wartosc: JSON.stringify(SCIEZKI) });
}

/* Wybor sklepu - ten sam pasek w sklepie i w edytorze kolejnosci. */
function rysujWyborSklepu(){
  const html = SKLEPY.map(s =>
    '<button data-sklep="' + s.id + '"' + (s.id === sklepAkt ? ' class="akt"' : '') + '>' +
      bezpieczny(s.nazwa) + '</button>').join('');
  const a = $('#sk-sklepy'), b = $('#sciezka-sklepy');
  if (a) a.innerHTML = html;
  if (b) b.innerHTML = html;
}

function wybierzSklep(id){
  if (!SKLEPY.some(s => s.id === id)) return;
  sklepAkt = id;
  dopiszDoKolejki('zapisz', 'ustawienia', { klucz: 'sklep', wartosc: id });
  rysujWyborSklepu();
  rysujListeSklepowa();
  if ($('#sciezka-edytor').style.display !== 'none') rysujSciezke();
}

$('#sk-sklepy').onclick = (e) => {
  const b = e.target.closest('[data-sklep]');
  if (b) wybierzSklep(b.dataset.sklep);
};
$('#sciezka-sklepy').onclick = (e) => {
  const b = e.target.closest('[data-sklep]');
  if (b) wybierzSklep(b.dataset.sklep);
};

$('#sciezka-lista').onclick = (e) => {
  const g = e.target.closest('[data-gora]');
  const d = e.target.closest('[data-dol]');
  if (g) przestawAlejke(Number(g.dataset.gora), -1);
  if (d) przestawAlejke(Number(d.dataset.dol),  +1);
};

$('#btn-sciezka').onclick = () => {
  const b = $('#sciezka-edytor');
  const widac = b.style.display !== 'none';
  b.style.display = widac ? 'none' : 'block';
  if (!widac){ rysujWyborSklepu(); rysujSciezke(); }
};

/* ======================================================================
   PAMIEC WYPRAW DO SKLEPU

   Aplikacja zapisuje, w jakiej kolejnosci rzeczy ladowaly w wozku.
   Sama z tego nic nie wnioskuje i niczego nie przestawia - to notatka
   do pokazania czlowiekowi, zeby dalo sie poprawic kolejnosc alejek.

   Zapisujemy tylko to, co i tak jest w aplikacji: nazwe, alejke i
   godzine. Zadnej lokalizacji, zadnych cen, zadnego sledzenia w tle.
   ====================================================================== */

let wyprawa = null;

function zapiszWPrawieKrok(nazwa, alejka){
  if (!wyprawa) return;
  wyprawa.pozycje.push({ nazwa, alejka, czas: new Date().toISOString().slice(11,16) });
}

function cofnijKrokWyprawy(nazwa){
  if (!wyprawa) return;
  for (let i = wyprawa.pozycje.length - 1; i >= 0; i--)
    if (wyprawa.pozycje[i].nazwa === nazwa){ wyprawa.pozycje.splice(i, 1); return; }
}

function zapiszWyprawe(){
  if (!wyprawa || !wyprawa.pozycje.length){ wyprawa = null; return; }
  dane.wyprawy = [wyprawa, ...(dane.wyprawy || [])].slice(0, 12);
  dopiszDoKolejki('zapisz', 'wyprawy', wyprawa);
  wyprawa = null;
}

/* Kolejnosc alejek tak, jak naprawde sie szlo - wedlug pierwszego trafienia. */
function alejkiZWyprawy(w){
  const widziane = [];
  for (const p of w.pozycje || [])
    if (p.alejka && !widziane.includes(p.alejka)) widziane.push(p.alejka);
  return widziane;
}

/* Przy mrozonkach "zjesc w 212 dni" nic nie mowi - data mowi wszystko. */
function dataWaznosci(p){
  const start = new Date(String(p.wstawiono).slice(0,10) + 'T00:00:00');
  if (isNaN(start) || !p.trwalosc) return '';
  start.setDate(start.getDate() + Number(p.trwalosc));
  return start.toLocaleDateString('pl-PL', { day:'2-digit', month:'2-digit', year:'numeric' });
}

/* Pola zalezne od miejsca.

   Data to "trafilo do zamrazarki", nie "do lodowki" - a trwalosc przy
   przeniesieniu do zamrazarki trzeba przeliczyc, bo z dwoch dni robi sie
   sto dwadziescia. Wpisanej recznie nie ruszamy. */
let podpowiedzianaTrwalosc = null;

function odswiezPolaMiejsca(){
  const jed = $('#p-jedn').value || '';
  const o = $('#p-wartosci-opis');
  if (o) o.textContent = /^(g|ml)/i.test(jed)
    ? 'Wartości odżywcze na 100 ' + jed + ' (zostaw puste, jeśli nie wiesz)'
    : 'Wartości odżywcze na 1 ' + (jed || 'sztukę') + ' (zostaw puste, jeśli nie wiesz)';
  const kat = $('#p-kat').value;
  const etykieta = { zamrazarka:'Trafiło do zamrażarki', lodowka:'Trafiło do lodówki',
                     drzwi:'Trafiło do lodówki' }[kat] || 'Trafiło do domu';
  const l = document.querySelector('label[for="p-wstawiono"]');
  if (l) l.textContent = etykieta;

  const pole = $('#p-trwalosc');
  const nowa = zgadnijTrwalosc($('#p-nazwa').value || '', kat);
  if (!pole.value || Number(pole.value) === podpowiedzianaTrwalosc){
    pole.value = nowa;
    podpowiedzianaTrwalosc = nowa;
  }
  pole.placeholder = String(nowa);
}

$('#p-kat').onchange  = odswiezPolaMiejsca;
$('#p-jedn').onchange = odswiezPolaMiejsca;

function opisWyprawy(w){
  const d = new Date(w.kiedy);
  const sklep = (SKLEPY.find(s => s.id === w.sklep) || {}).nazwa || w.sklep || 'sklep';
  const data = isNaN(d) ? '' : d.toLocaleDateString('pl-PL') + ' ' +
               d.toLocaleTimeString('pl-PL', { hour:'2-digit', minute:'2-digit' });

  let txt = sklep + ', ' + data + ' — ' + (w.pozycje || []).length + ' rzeczy\n';
  txt += 'Szliśmy tak: ' + alejkiZWyprawy(w).map(nazwaAlejki).join(' → ') + '\n';
  (w.pozycje || []).forEach((p, i) => {
    txt += (i + 1) + '. ' + p.nazwa + '  (' + nazwaAlejki(p.alejka) + ')\n';
  });
  return txt;
}

function pokazWyprawy(){
  const cel = $('#wyprawy-lista');
  const lista = (dane.wyprawy || []).slice(0, 3);
  if (!lista.length){
    cel.innerHTML = '<div class="notka">Jeszcze nie było zakupów z tym ekranem. ' +
      'Po pierwszym wyjściu pojawi się tu kolejność, w jakiej braliście rzeczy.</div>';
    return;
  }
  cel.innerHTML = lista.map(w =>
    '<pre class="wyprawa">' + bezpieczny(opisWyprawy(w)) + '</pre>').join('') +
    '<button class="btn pelny" id="btn-kopiuj-wyprawy">Skopiuj — wklej mi to w rozmowie</button>';

  $('#btn-kopiuj-wyprawy').onclick = async () => {
    const txt = 'Byliśmy na zakupach. Braliśmy rzeczy w takiej kolejności:\n\n' +
                lista.map(opisWyprawy).join('\n');
    try {
      await navigator.clipboard.writeText(txt);
      alert('Skopiowane. Wklej mi to w rozmowie, a poprawię kolejność alejek.');
    } catch(e){
      alert('Nie udało się skopiować. Zaznacz tekst palcem i skopiuj ręcznie.');
    }
  };
}

$('#btn-wyprawy').onclick = () => {
  const b = $('#wyprawy-edytor');
  const widac = b.style.display !== 'none';
  b.style.display = widac ? 'none' : 'block';
  if (!widac) pokazWyprawy();
};

/* ======================================================================
   POSILKI - caly tydzien, dzien po dniu

   Zamiast jednego "jutra" - pasek z siedmioma dniami. Dzien wybiera sie
   palcem, wiec nie trzeba zadnego automatycznego czyszczenia o
   wyznaczonej godzinie: wieczorem po prostu dotyka sie jutra.

   Zostala jedna rzecz z poprzedniej wersji: wieczorem (po ustawionej
   godzinie) zakladka otwiera sie od razu na jutrze, bo wtedy wlasnie
   szykuje sie jedzenie na nastepny dzien.
   ====================================================================== */

/* ---------------- wartosci odzywcze ----------------

   Wartosci przy produkcie sa NA 100 g, gdy produkt liczy sie w gramach
   albo mililitrach, a NA 1 SZTUKE w pozostalych przypadkach. Puste pole
   znaczy "nie wiem" - wtedy mowimy o tym wprost, zamiast podawac
   zanizona sume jako pewna.                                          */

const naWage = (p) => /^(g|ml|gram|mililitr)/i.test(String(p.jednostka || ''));

/* Pole "kcal" znaczy co innego zaleznie od jednostki produktu: przy
   jajkach na sztuki to jedno jajko, przy miesie na wage - 100 g.
   Gdy porcja jest podana w gramach, a produkt stoi w opakowaniach,
   siegamy po kcal100 - te sa zawsze na 100 g. */
function wartosciDla(p, ilosc, jednostkaPorcji){
  if (!p) return null;
  const wGramach = /^(g|ml)$/i.test(String(jednostkaPorcji || ''));
  if (wGramach && p.kcal100 !== null && p.kcal100 !== undefined && p.kcal100 !== ''){
    const m = Number(ilosc) / 100;
    const l = (x) => Math.round((Number(x || 0) * m) * 10) / 10;
    return { kcal: Math.round(Number(p.kcal100) * m), bialko: l(p.bialko100),
             tluszcz: l(p.tluszcz100), wegle: l(p.wegle100) };
  }
  if (p.kcal === null || p.kcal === undefined || p.kcal === '') return null;
  const mnoznik = naWage(p) ? Number(ilosc) / 100 : Number(ilosc);
  const licz = (x) => Math.round((Number(x || 0) * mnoznik) * 10) / 10;
  return {
    kcal:    Math.round(Number(p.kcal) * mnoznik),
    bialko:  licz(p.bialko),
    tluszcz: licz(p.tluszcz),
    wegle:   licz(p.wegle)
  };
}

/* Suma dla zestawu albo listy pozycji. Zwraca tez, ilu skladnikow nie
   dalo sie policzyc - zeby nie udawac, ze suma jest pelna. */
function sumaWartosci(pozycje){
  const s = { kcal:0, bialko:0, tluszcz:0, wegle:0, brakuje:[] };
  for (const poz of pozycje){
    const p = poz.produkt ||
              dane.produkty.find(x => x.id === poz.id) ||
              dane.produkty.find(x => x.nazwa === poz.nazwa);
    const w = wartosciDla(p, poz.ilosc, poz.jednostka);
    if (!w){ s.brakuje.push(p ? p.nazwa : (poz.nazwa || '?')); continue; }
    s.kcal += w.kcal; s.bialko += w.bialko; s.tluszcz += w.tluszcz; s.wegle += w.wegle;
  }
  const r = (x) => Math.round(x * 10) / 10;
  s.bialko = r(s.bialko); s.tluszcz = r(s.tluszcz); s.wegle = r(s.wegle);
  return s;
}

const opisWartosci = (s) =>
  s.kcal + ' kcal · białko ' + liczbaPl(s.bialko) + ' g · tłuszcz ' + liczbaPl(s.tluszcz) +
  ' g · węglowodany ' + liczbaPl(s.wegle) + ' g';
/* 2.3 -> "2,3", 32.14 -> "32,1" - po polsku i bez dlugich ogonow. */
function liczbaPl(n){
  const v = Math.round((Number(n) || 0) * 10) / 10;
  return String(v).replace('.', ',');
}

const osoby = () => (dane.osoby && dane.osoby.length) ? dane.osoby : ['Michał', 'Żona'];

/* Cele dzienne i limity - WASZE, wpisane przez Was, nie moje zalecenia.
   Aplikacja ma je tylko pilnowac i pokazywac, jak daleko do celu. */
const celDla = (kto) => (dane.profile || {})[kto] || null;

function paskiCelu(kto, s){
  const c = celDla(kto);
  if (!c) return '';
  /* Przekroczony tluszcz musi byc WIDAC. Pelny zielony pasek przy
     40 g na limicie 38 g wygladalby jak "wszystko gra". */
  const pasek = (etykieta, masz, cel, jedn, zleGdyPonad) => {
    if (!cel) return '';
    const ponad = zleGdyPonad && masz > cel;
    const proc = Math.min(100, Math.round(masz / cel * 100));
    return '<div class="cel-wiersz' + (ponad ? ' ponad' : '') + '">' +
      '<div class="cel-opis"><span>' + etykieta + '</span>' +
        '<b>' + masz + ' / ' + cel + ' ' + jedn +
        (ponad ? ' · ponad o ' + Math.round((masz - cel) * 10) / 10 : '') + '</b></div>' +
      '<div class="cel-tor"><i style="width:' + proc + '%"></i></div></div>';
  };
  return '<div class="cele">' +
    pasek('Kalorie', s.kcal, c.kcal, 'kcal') +
    pasek('Białko',  s.bialko, c.bialko, 'g') +
    pasek('Tłuszcz', s.tluszcz, c.tluszcz, 'g', true) +
  '</div>';
}

const godzinaResetu = () => {
  const g = Number(dane.godzinaResetu);
  return Number.isFinite(g) && g >= 0 && g <= 23 ? g : 16;
};

const jakoData = (d) => {
  const x = new Date(d);
  return x.getFullYear() + '-' + String(x.getMonth()+1).padStart(2,'0') +
         '-' + String(x.getDate()).padStart(2,'0');
};
const zData = (s) => { const d = new Date(s + 'T00:00:00'); d.setHours(0,0,0,0); return d; };
const przesun = (d, o) => { const x = new Date(d); x.setDate(x.getDate() + o); return x; };

/* Poniedzialek tygodnia, w ktorym lezy dana data. */
function poniedzialek(d){
  const x = new Date(d); x.setHours(0,0,0,0);
  const dzien = (x.getDay() + 6) % 7;        // 0 = poniedziałek
  x.setDate(x.getDate() - dzien);
  return x;
}

const DNI_SKROT = ['Pn','Wt','Śr','Cz','Pt','So','Nd'];

/* Ktory dzien pokazac po wejsciu: dzis, a wieczorem od razu jutro. */
function dzienNaStart(){
  const t = new Date();
  return jakoData(t.getHours() >= godzinaResetu() ? przesun(t, 1) : t);
}

let wybranyDzien = dzienNaStart();
/* Kim jestem na tym telefonie. Siedzi w pamieci przegladarki, a nie we
   wspolnej bazie - bo kazdy telefon ma inna odpowiedz, a dane i tak sa
   wspolne. Drugie konto byloby do tego niepotrzebne. */
const ktoJa    = () => localStorage.getItem(KLUCZ_JA) || null;
const ustawJa  = (kto) => localStorage.setItem(KLUCZ_JA, kto);

let osobaAkt = ktoJa() || 'Michał';

function posilkiDnia(data){
  return (dane.naJutro || []).filter(x => String(x.dzien).slice(0,10) === data);
}

/* Suma dla jednej osoby w danym dniu. Zwraca tez, czego nie dalo sie
   policzyc - zeby suma nigdy nie udawala pelnej. */
/* Posilek moze niesc WLASNE makro - wtedy wygrywa ono, a nie moje
   przeliczenie z tabel. Kto policzyl swoj posilek z opakowan, ma
   dokladniejsze liczby niz jakiekolwiek ogolne wartosci. */
const wlasneMakro = (x) =>
  (x.kcal !== null && x.kcal !== undefined && x.kcal !== '')
    ? { kcal: Number(x.kcal), bialko: Number(x.bialko || 0),
        tluszcz: Number(x.tluszcz || 0), wegle: Number(x.wegle || 0) }
    : null;

function makroPosilku(x){
  const w = wlasneMakro(x);
  if (w) return w;
  const z = x.zestaw && (dane.zestawy || []).find(y => y.nazwa === x.zestaw);
  if (!z) return null;
  /* Zestaw moze miec wlasne makro - np. makaron robi sie na BIALKACH
     jaj, a nie calych jajkach, wiec liczenie z produktu "Jajka" dalo by
     o 9 g tluszczu za duzo. Przy limicie 12 g na posilek to nie drobiazg. */
  const m = wlasneMakro(z);
  if (m) return m;
  const s = sumaWartosci(z.pozycje || []);
  return s.brakuje.length && !s.kcal ? null : s;
}

/* Limit tluszczu na JEDEN posilek - u Michala wynika z polipow
   pecherzyka i jest jego wlasnym ustaleniem, nie moja porada. */
function ostrzezenieTluszcz(kto, m){
  const c = celDla(kto);
  if (!c || !c.tluszczNaPosilek || !m) return '';
  if (Number(m.tluszcz) <= Number(c.tluszczNaPosilek)) return '';
  return '<div class="nad-limit">tłuszcz ' + m.tluszcz + ' g — ponad wasz limit ' +
         c.tluszczNaPosilek + ' g na posiłek</div>';
}

/* Rzeczy, ktore sa KAZDEGO dnia - u nich jedna kawa z mlekiem, bez
   cukru. Zamiast dopisywac taki sam wiersz do bazy co dobe, trzymamy go
   raz w ustawieniach i doliczamy do kazdego dnia. Zmiana w jednym
   miejscu poprawia cala historie, a baza nie puchnie od powtorek. */
const staleDla = (kto) => (dane.stale || []).filter(s => !s.osoba || s.osoba === kto);

/* Ile razy danego dnia - domyslnie raz (codzienna kawa), ale mozna
   dodac druga albo zejsc do zera, gdy kawy nie bylo. */
const kluczStalej = (data, kto, s2) => data + '|' + (kto || '') + '|' + s2.nazwa;
function ileStalej(data, kto, s2){
  const v = (dane.ileStalych || {})[kluczStalej(data, kto, s2)];
  return v == null ? 1 : Number(v) || 0;
}
function zmienIleStalej(data, kto, nazwa, o){
  const s2 = staleDla(kto).find(s => s.nazwa === nazwa);
  if (!s2) return;
  const n = Math.max(0, Math.min(9, ileStalej(data, kto, s2) + o));
  dane.ileStalych = Object.assign({}, dane.ileStalych, { [kluczStalej(data, kto, s2)]: n });
  zapiszCache();
  rysujPosilki();
  dopiszDoKolejki('zapisz', 'ustawienia',
                  { klucz: 'ile_stalych', wartosc: JSON.stringify(dane.ileStalych) });
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-stala]');
  if (!b) return;
  zmienIleStalej(wybranyDzien, b.dataset.kto || null, b.dataset.stala, Number(b.dataset.o));
});

function sumaOsoby(data, kto){
  const grupa = posilkiDnia(data).filter(x => (x.osoba || null) === kto);
  const s = { kcal:0, bialko:0, tluszcz:0, wegle:0 };
  const nieznane = [];
  let maCo = false;

  /* Stale pozycje licza sie do kazdego dnia, ale same nie czynia dnia
     "wypelnionym" - inaczej pusty dzien pokazywalby 25 kcal zamiast
     kreski i wygladalby, jakby ktos cos zjadl. */
  for (const s2 of staleDla(kto)){
    const n = ileStalej(data, kto, s2);
    s.kcal += n * Number(s2.kcal || 0);     s.bialko  += n * Number(s2.bialko  || 0);
    s.tluszcz += n * Number(s2.tluszcz || 0); s.wegle += n * Number(s2.wegle || 0);
  }

  for (const x of grupa){
    const m = makroPosilku(x);
    if (!m){ nieznane.push(x.nazwa); continue; }
    maCo = true;
    s.kcal += m.kcal; s.bialko += m.bialko; s.tluszcz += m.tluszcz; s.wegle += m.wegle;
    if (!wlasneMakro(x)){
      const z = (dane.zestawy || []).find(y => y.nazwa === x.zestaw);
      if (z) nieznane.push(...sumaWartosci(z.pozycje || []).brakuje);
    }
  }

  const r = (v) => Math.round(v * 10) / 10;
  s.kcal = Math.round(s.kcal); s.bialko = r(s.bialko);
  s.tluszcz = r(s.tluszcz); s.wegle = r(s.wegle);
  s.nieznane = [...new Set(nieznane)];
  s.grupa = grupa;
  s.maCo = maCo;
  return s;
}

function rysujPasekDni(){
  const pn = poniedzialek(zData(wybranyDzien));
  const dzis = jakoData(new Date());

  $('#tydzien-naglowek').textContent =
    pn.toLocaleDateString('pl-PL', { day:'numeric', month:'long' }) + ' – ' +
    przesun(pn, 6).toLocaleDateString('pl-PL', { day:'numeric', month:'long', year:'numeric' });

  $('#pasek-dni').innerHTML = DNI_SKROT.map((n, i) => {
    const d = przesun(pn, i);
    const k = jakoData(d);
    const ile = posilkiDnia(k).length;
    return '<button data-dzien="' + k + '"' +
      (k === wybranyDzien ? ' class="akt"' : (k === dzis ? ' class="dzis"' : '')) + '>' +
      '<span class="nazwa-dnia">' + n + '</span>' +
      '<span class="numer-dnia">' + d.getDate() + '</span>' +
      (ile ? '<span class="kropka-dnia">' + ile + '</span>' : '') +
      '</button>';
  }).join('');
}

/* Meal prep: pudelka robia sie w niedziele (6 szt. na pn-sr) i w srode
   (4 szt. na czw-pt), a owsianka w sloikach i kanapki - co wieczor.
   To ich wlasny rytm, wiec przypominamy w te dni, a nie codziennie. */
function przypomnienieMealPrep(){
  return '';   // przypomnienie o pudelkach wylaczone na prosbe Michala
}

/* ---------------- kolejnosc posilkow w dniu ----------------

   Dzien ma czytac sie z gory na dol, tak jak sie go przezylo: kawa z
   rana, potem kanapka o 6:15, owsianka w pracy, obiad.

   Pora bierze sie z pola "pora" zestawu albo wpisu, a gdy go nie ma -
   z nazwy. Zgadywanie z nazwy jest ostatnia deska ratunku, nie regula. */

const KOLEJNOSC_POR = {
  'Kawa':0, 'Śniadanie':1, 'Drugie śniadanie':2, 'Obiad':3,
  'Kolacja':5, 'Podwieczorek':6, 'Przekąska':6
};

function poraPosilku(x){
  if (x.pora && KOLEJNOSC_POR[x.pora] != null) return KOLEJNOSC_POR[x.pora];

  const z = x.zestaw && (dane.zestawy || []).find(y => y.nazwa === x.zestaw);
  if (z && z.pora && KOLEJNOSC_POR[z.pora] != null) return KOLEJNOSC_POR[z.pora];

  const n = bezOgonkow(String(x.nazwa || ''));
  if (/przekask|podwieczor/.test(n)) return 6;
  if (/kolacj/.test(n))            return 5;
  if (/obiad|makaron|zupa|kotlet/.test(n)) return 3;
  if (/drugie sniadanie|owsiank/.test(n))  return 2;
  if (/sniadani|kanapk|jajecznic/.test(n)) return 1;
  if (/kawa|herbat/.test(n))       return 0;
  return 3;
}

function rysujPosilki(){
  rysujPasekDni();

  const d = zData(wybranyDzien);
  const dzis = jakoData(new Date());
  const etykieta = wybranyDzien === dzis ? 'dziś'
    : wybranyDzien === jakoData(przesun(new Date(), 1)) ? 'jutro'
    : wybranyDzien === jakoData(przesun(new Date(), -1)) ? 'wczoraj'
    : d.toLocaleDateString('pl-PL', { weekday:'long' });

  $('#dzien-opis').innerHTML = '<b>' + bezpieczny(etykieta.charAt(0).toUpperCase() + etykieta.slice(1)) +
    '</b> · ' + d.toLocaleDateString('pl-PL', { weekday:'long', day:'numeric', month:'long' }) +
    przypomnienieMealPrep();

  $('#jutro-osoby').innerHTML = osoby().map(o =>
    '<button data-osoba="' + bezpieczny(o) + '"' +
      (o === osobaAkt ? ' class="akt"' : '') + '>' + bezpieczny(o) + '</button>').join('');

  const ja = ktoJa();
  if ($('#ten-telefon'))
    $('#ten-telefon').innerHTML = ja
      ? 'Ten telefon: <b>' + bezpieczny(ja) + '</b> · <button id="zmien-ja">zmień</button>'
      : '<button id="zmien-ja">Powiedz, kim jesteś</button>';

  /* Pokazujemy TYLKO zestawy wybranej osoby. Osiem guzikow, z czego
     polowa cudza, to nie wybor tylko szum. */
  const czyj = (z) => z.osoba || ((String(z.nazwa || '').match(/\u2014\s*(.+)$/) || [])[1] || '').trim() || null;
  const zest = (dane.zestawy || [])
    .map((z, i) => ({ z, i }))
    .filter(({z}) => { const k = czyj(z); return !k || k === osobaAkt; });

  const bezImienia = (n) => String(n || '').replace(/\s*\u2014\s*[^\u2014]+$/, '');

  $('#jutro-zestawy').innerHTML = zest.length
    ? '<div class="zestawy-opis">Dopisz posiłek dla: <b>' + bezpieczny(osobaAkt) + '</b></div>' +
      zest.map(({z,i}) => {
        /* Liczby zestawu sa ICH, policzone z opakowan. Przeliczanie ich
           po swojemu dawalo np. 550 kcal zamiast 445 przy makaronie,
           bo z produktu "Jajka" wychodza cale jajka, a nie bialka. */
        const m = wlasneMakro(z) || sumaWartosci(z.pozycje || []);
        return '<button data-jutro-zestaw="' + i + '">+ ' + bezpieczny(bezImienia(z.nazwa)) +
               '<span class="kcal-mala">' + Math.round(m.kcal) + ' kcal</span></button>';
      }).join('')
    : '<div class="zestawy-opis">Nie ma jeszcze zestawów dla: <b>' +
      bezpieczny(osobaAkt) + '</b></div>';

  const wszystkie = posilkiDnia(wybranyDzien);
  if (!wszystkie.length){
    $('#jutro-lista').innerHTML =
      '<div class="pusto">Nic tu jeszcze nie ma. Dopisz, co jecie tego dnia.</div>';
    rysujPodsumowanieTygodnia();
    return;
  }

  let html = '';
  /* Widok nalezy do jednej osoby. "Wspolne" zostaje, bo weekendowa
     kolacja z jednego talerza tez jest jej posilkiem - tylko nie
     wchodzi do celu. */
  for (const kto of [osobaAkt, null]){
    const s = sumaOsoby(wybranyDzien, kto);
    if (!s.grupa.length) continue;

    html += '<div class="sekcja"><h2>' + bezpieczny(kto || 'Wspólne') +
            '<span class="licznik-grupy">' + s.grupa.filter(x => x.zrobione).length +
            ' z ' + s.grupa.length + '</span></h2>';

    if (s.maCo)
      html += '<div class="suma-dnia"><b>' + s.kcal + ' kcal</b>' +
              '<span>białko ' + s.bialko + ' g · tłuszcz ' + s.tluszcz +
              ' g · węgle ' + s.wegle + ' g</span>' +
              (s.nieznane.length
                 ? '<span class="uwaga">bez: ' + bezpieczny(s.nieznane.join(', ')) +
                   ' — nie mam dla nich wartości</span>' : '') +
              paskiCelu(kto, s) +
              '</div>';

    /* Kawa idzie na gore: pija ja z rana, przed wszystkim innym. */
    html += '<div class="lista">' +
      staleDla(kto).map(s2 => {
        const n = ileStalej(wybranyDzien, kto, s2);
        const atr = ' data-stala="' + bezpieczny(s2.nazwa) + '" data-kto="' + bezpieczny(kto || '') + '"';
        return '<div class="poz jutro-poz stala' + (n ? '' : ' zero') + '">' +
          '<span class="ptaszek-stala">☕</span>' +
          '<div class="opis">' +
            '<div class="nazwa">' + bezpieczny(s2.nazwa) + (n > 1 ? ' ×' + n : '') +
              '<span class="zn-codziennie">codziennie</span></div>' +
            '<div class="pod">' + (n ? opisWartosci({
               kcal: Math.round(n * (s2.kcal || 0)), bialko: n * (s2.bialko || 0),
               tluszcz: n * (s2.tluszcz || 0), wegle: n * (s2.wegle || 0) })
               : 'dziś bez') + '</div>' +
          '</div>' +
          '<div class="ile-stalej">' +
            '<button' + atr + ' data-o="-1" aria-label="o jedną mniej">−</button>' +
            '<span>' + n + '</span>' +
            '<button' + atr + ' data-o="1" aria-label="o jedną więcej">+</button>' +
          '</div>' +
        '</div>';
            }).join('') +
      s.grupa
      .slice()
      .sort((a,b) => poraPosilku(a) - poraPosilku(b))
      .map(x => {
        const sw = makroPosilku(x);
        const wlasne = !!wlasneMakro(x);
        return '<div class="poz jutro-poz' + (x.zrobione ? ' zrobione' : '') + '">' +
            '<button class="ptaszek" data-jutro-ptaszek="' + x.id + '" aria-label="zjedzone">' +
              (x.zrobione ? '✓' : '') + '</button>' +
            '<div class="opis">' +
              '<div class="nazwa">' + bezpieczny(x.nazwa) + '</div>' +
              /* Co faktycznie bylo zjedzone - zawsze widoczne, nie tylko
                 dopoki nie ma liczb. */
              (x.opis && x.opis !== x.nazwa
                 ? '<div class="co-zjedzone">' + bezpieczny(x.opis) + '</div>' : '') +
              '<div class="pod">' +
                (sw ? opisWartosci(sw)  +
                      (x.zrobione ? '' : ' · po odhaczeniu zejdzie ze spiżarni')
                    : x.opis ? bezpieczny(x.opis)
                    : x.zdjecie ? 'zdjęcie talerza'
                    : x.pora ? 'z Kuchni'
                    : 'nie mam rozpisanych składników — nie doliczę') +
              '</div>' +
              ostrzezenieTluszcz(kto, sw) +
              ((x.zdjecie || x.opis || x.pora) && !sw
                 ? '<div class="czeka-wycena">' + powodBrakuWyceny(x) + '</div>' : '') +
              (x.zdjecie ? '<div class="posilek-foto" data-foto="' +
                           bezpieczny(x.zdjecie) + '"></div>' : '') +
            '</div>' +
            '<button class="wyrzuc" data-jutro-usun="' + x.id + '" aria-label="usuń">✕</button>' +
          '</div>';
      }).join('') +
      '</div></div>';
  }

  $('#jutro-lista').innerHTML = html;
  rysujPodsumowanieTygodnia();
  pokazMiniatury();
  docenPosilki();
}

/* ======================================================================
   DOLICZENIE WPISOW, KTORE CZEKAJA

   Posilki zapisane zanim wycena ruszyla - a takze te, ktorych opisu nie
   dalo sie rozczytac, dopoki do spizarni nie trafil brakujacy produkt -
   licza sie przy najblizszym otwarciu zakladki. Nikt nie musi ich
   dodawac drugi raz.

   Zdjecia nie ruszamy: bez modelu rozpoznajacego obraz nie ma z czego
   liczyc, a zmyslona liczba jest gorsza niz pusta.
   ====================================================================== */
/* Zamiast suchego "czeka na wycene" - powod. Czesto wystarczy poprawic
   jedno slowo albo dopisac produkt do spizarni, zeby posilek policzyl
   sie sam przy nastepnym wejsciu. */
function powodBrakuWyceny(x){
  if (x.bladWyceny) return bezpieczny(x.bladWyceny);
  if (x.opis || x.zdjecie) return x.zdjecie ? 'czytam zdjęcie…' : 'liczę…';
  return 'czeka na wycenę kalorii';
}


let liczenieWToku = false;
const zdjeciaWToku = new Set();     // wpisy wlasnie liczone przez serwer
function docenPosilki(){
  if (liczenieWToku) return;
  liczenieWToku = true;
  let zmian = 0;
  const doWyceny = [];

  for (const x of (dane.naJutro || [])){
    if (wlasneMakro(x)) continue;
    if (x.zestaw) continue;                 // zestaw ma wlasne liczby

    /* Opis slowami albo zdjecie -> zawsze serwer (Gemini). Lokalne
       dopasowanie do spizarni gubilo to, czego w niej nie bylo
       ("buraczki"), i dawalo za niskie liczby bez ostrzezenia. */
    if (x.opis || x.zdjecie){ doWyceny.push(x); continue; }

    // Samo danie wybrane z przepisow - liczymy u siebie z gramatury.
    if (!PRZEPISY.find(p => p.nazwa === x.nazwa)) continue;
    const w = wycenPosilek(x.nazwa, '', x.osoba);
    if (!w) continue;
    Object.assign(x, w.makro);
    dopiszDoKolejki('zapisz', 'na_jutro', x);
    zmian++;
  }

  liczenieWToku = false;
  if (zmian){ zapiszCache(); rysujPosilki(); }
  if (doWyceny.length) wycenNaSerwerze(doWyceny);
}
async function wycenNaSerwerze(lista){
  if (!db || !polaczony) return;
  for (const x of lista){
    if (zdjeciaWToku.has(x.id)) continue;
    zdjeciaWToku.add(x.id);
    try{
      // Serwer szuka wpisu w bazie - czekamy, az kolejka go tam wysle.
      for (let i = 0; i < 20 && kolejka.some(o => o.wiersz && o.wiersz.id === x.id); i++){
        await new Promise(r => setTimeout(r, 500));
        wyslijKolejke();
      }
      const { data, error } = await db.functions.invoke('wycen', { body: { id: x.id } });
      if (error || !data || data.blad){
        x.bladWyceny = (data && data.blad) || 'nie udało się policzyć — spróbuję przy następnym wejściu';
        rysujPosilki();
        continue;
      }
      /* Lista mogla zostac w miedzyczasie wczytana z bazy na nowo -
         wtedy "x" to juz stara kopia. Wynik wpisujemy w obie. */
      const wynik = { kcal: data.kcal, bialko: data.bialko,
                      tluszcz: data.tluszcz, wegle: data.wegle,
                      opis: data.opis || x.opis };
      Object.assign(x, wynik);
      delete x.bladWyceny;
      const biezacy = (dane.naJutro || []).find(v => v.id === x.id);
      if (biezacy && biezacy !== x){ Object.assign(biezacy, wynik); delete biezacy.bladWyceny; }
      zapiszCache();
      rysujPosilki();
    }catch(err){
      x.bladWyceny = String(err.message || err);
    }finally{
      zdjeciaWToku.delete(x.id);
    }
  }
}

/* Caly tydzien w jednej tabelce - zeby bylo widac, czy dzien odstaje. */
function rysujPodsumowanieTygodnia(){
  const pn = poniedzialek(zData(wybranyDzien));
  const ludzie = osoby();

  let wiersze = '', suma = {}, dni = {};
  for (const o of ludzie){ suma[o] = 0; dni[o] = 0; }

  for (let i = 0; i < 7; i++){
    const k = jakoData(przesun(pn, i));
    const komorki = ludzie.map(o => {
      const s = sumaOsoby(k, o);
      if (s.maCo){ suma[o] += s.kcal; dni[o]++; }
      return '<td>' + (s.maCo ? s.kcal : '—') + '</td>';
    }).join('');
    wiersze += '<tr' + (k === wybranyDzien ? ' class="akt"' : '') + '>' +
               '<th>' + DNI_SKROT[i] + '</th>' + komorki + '</tr>';
  }

  const srednie = ludzie.map(o =>
    '<td>' + (dni[o] ? Math.round(suma[o] / dni[o]) : '—') + '</td>').join('');

  $('#tydzien-podsumowanie').innerHTML =
    '<div class="sekcja"><h2>Kalorie w tym tygodniu</h2>' +
    '<table class="tabelka"><tr><th></th>' +
      ludzie.map(o => '<th>' + bezpieczny(o) + '</th>').join('') + '</tr>' +
      wiersze +
      '<tr class="srednia"><th>średnio</th>' + srednie + '</tr>' +
    '</table>' +
    '<div class="notka">Liczone tylko z posiłków, które mają rozpisane składniki. ' +
    'Dni bez takich posiłków mają kreskę, a nie zero.</div></div>' +
    wykresKalorii();
}

/* ---------------- historia kalorii ----------------

   Czternascie dni wstecz od wybranego dnia. Tydzien to za malo, zeby
   zobaczyc, czy cos sie uklada w linie; miesiac nie miesci sie na
   telefonie tak, zeby dalo sie go odczytac.

   Dzien bez wpisow zostaje DZIURA, nie zerem. Zero znaczyloby "nic nie
   jedli", a prawda jest taka, ze nie wiemy - i linia nie ma prawa z
   tego robic zjazdu w dol.                                            */

function wykresKalorii(){
  const DNI = 14, W = 340, H = 150;
  const L = 34, P = 8, G = 14, D = 26;      // marginesy

  const kto = osobaAkt;
  const cel = (celDla(kto) || {}).kcal || null;

  const punkty = [];
  for (let i = DNI - 1; i >= 0; i--){
    const d = jakoData(przesun(zData(wybranyDzien), -i));
    const s = sumaOsoby(d, kto);
    punkty.push({ data: d, kcal: s.maCo ? s.kcal : null });
  }

  const znane = punkty.filter(p => p.kcal != null);
  if (znane.length < 2)
    return '<div class="sekcja"><h2>Historia</h2><div class="notka">' +
      'Jak uzbiera się kilka dni z wpisanymi posiłkami, pokażę tu linię ' +
      'kalorii dzień po dniu.</div></div>';

  const maks = Math.max(cel || 0, ...znane.map(p => p.kcal)) * 1.12;
  const x = (i) => L + (W - L - P) * (i / (DNI - 1));
  const y = (v) => G + (H - G - D) * (1 - v / maks);

  /* Linia rwie sie na dziurach - laczenie przez brakujacy dzien
     rysowaloby jedzenie, ktorego nie bylo. */
  let sciezka = '', otwarte = false;
  punkty.forEach((p, i) => {
    if (p.kcal == null){ otwarte = false; return; }
    sciezka += (otwarte ? ' L' : ' M') + x(i).toFixed(1) + ' ' + y(p.kcal).toFixed(1);
    otwarte = true;
  });

  const kropki = punkty.map((p, i) => p.kcal == null ? '' :
    '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(p.kcal).toFixed(1) +
    '" r="3.2" class="kropka"><title>' +
    zData(p.data).toLocaleDateString('pl-PL', { day:'numeric', month:'long' }) +
    ': ' + p.kcal + ' kcal</title></circle>').join('');

  const podpisy = punkty.map((p, i) =>
    (i % 3 === 0 || i === DNI - 1)
      ? '<text x="' + x(i).toFixed(1) + '" y="' + (H - 8) +
        '" class="os-x">' + zData(p.data).getDate() + '</text>' : '').join('');

  const liniaCelu = cel && cel <= maks
    ? '<line x1="' + L + '" y1="' + y(cel).toFixed(1) + '" x2="' + (W - P) +
      '" y2="' + y(cel).toFixed(1) + '" class="linia-celu"/>' +
      '<text x="' + L + '" y="' + (y(cel) - 5).toFixed(1) + '" class="opis-celu">cel ' +
      cel + '</text>'
    : '';

  const osY = [0, Math.round(maks / 2), Math.round(maks)].map(v =>
    '<text x="' + (L - 6) + '" y="' + (y(v) + 4).toFixed(1) + '" class="os-y">' +
    v + '</text>').join('');

  const sr = Math.round(znane.reduce((a, p) => a + p.kcal, 0) / znane.length);
  const ostatni = znane[znane.length - 1].kcal;

  return '<div class="sekcja"><h2>Historia — ' + bezpieczny(kto) + '</h2>' +
    '<div class="wykres"><svg viewBox="0 0 ' + W + ' ' + H + '" ' +
      'preserveAspectRatio="none" role="img" aria-label="kalorie z ostatnich dni">' +
      osY + liniaCelu +
      '<path d="' + sciezka + '" class="linia"/>' + kropki + podpisy +
    '</svg></div>' +
    '<div class="wykres-pod"><span>Średnio <b>' + sr + ' kcal</b></span>' +
    '<span>ostatni dzień <b>' + ostatni + ' kcal</b></span></div>' +
    '<div class="notka">Czternaście dni wstecz. Strzałkami nad dniami ' +
    'cofniesz się dalej. Dni bez wpisów to przerwy w linii — nie wiemy, ' +
    'co wtedy jedliście, więc nic nie rysuję.</div></div>';
}

/* ---------------- zdjecie polki ----------------

   Spis tego, co juz stoi w domu, jest zmudny do wklepania. Latwiej
   pstryknac polke, a produkty dopisac pozniej z tego zdjecia.

   Zdjecie NIE dopisuje niczego samo. Lezy w poczekalni, widoczne dla
   obojga, dopoki ktos go nie przepisze. Zgadywanie z fotografii, ile
   czego stoi na polce, konczyloby sie spisem, ktoremu nie mozna ufac -
   a wtedy caly program traci sens.                                   */

function polkiCzekajace(){
  return (dane.polki || []).filter(x => !x.wpisane);
}

async function rysujPolki(){
  const cel = document.getElementById('polki-czekaja');
  if (!cel) return;

  const czekaja = polkiCzekajace();
  if (!czekaja.length){ cel.innerHTML = ''; return; }

  cel.innerHTML =
    '<div class="polki-karta"><b>' + czekaja.length + ' ' +
      (czekaja.length === 1 ? 'zdjęcie czeka' : 'zdjęcia czekają') + ' na wpisanie</b>' +
      '<div class="pod">Napisz mi „sprawdź zdjęcia półek”, a przepiszę z nich ' +
      'produkty do spiżarni. Same się nie dopiszą.</div>' +
      '<div class="polki-miniatury">' +
        czekaja.map(x => '<img data-polka="' + bezpieczny(x.sciezka) + '" alt="półka">').join('') +
      '</div>' +
    '</div>';

  if (!db) return;
  for (const x of czekaja){
    try{
      const { data } = await db.storage.from('posilki').createSignedUrl(x.sciezka, 3600);
      const img = cel.querySelector('[data-polka="' + x.sciezka + '"]');
      if (img && data && data.signedUrl) img.src = data.signedUrl;
    }catch(e){ /* miniatura to wygoda, nie warunek dzialania */ }
  }
}

const btnPolka = document.getElementById('btn-polka');
if (btnPolka) btnPolka.onclick = () => $('#plik-polka').click();

const polePolka = document.getElementById('plik-polka');
if (polePolka) polePolka.onchange = async function(e){
  const plik = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!plik) return;

  const stan = $('#polka-stan');
  stan.textContent = 'Przygotowuję zdjęcie…';
  try{
    if (!db || !polaczony)
      throw new Error('nie ma teraz połączenia, a zdjęcie musi polecieć od razu');

    const maly = await zmniejszZdjecie(plik, 1600);   // etykiety maja byc czytelne
    const sciezka = 'polki/' + jakoData(new Date()) + '/' + nowyId() + '.jpg';
    const wynik = await db.storage.from('posilki')
      .upload(sciezka, maly, { contentType: 'image/jpeg' });
    if (wynik.error) throw wynik.error;

    dane.polki = (dane.polki || []).concat([
      { sciezka, data: jakoData(new Date()), kto: ktoJa() || null, wpisane: false }
    ]);
    dopiszDoKolejki('zapisz', 'ustawienia',
                    { klucz:'polki', wartosc: JSON.stringify(dane.polki) });
    zapiszCache();
    stan.textContent = '✓ Zdjęcie zapisane';
    setTimeout(() => { stan.textContent = ''; }, 4000);
    rysujPolki();
  }catch(err){
    stan.textContent = 'Nie udało się: ' + (err.message || err);
  }
};

/* ---------------- zdjecie posilku ---------------- */

/* Telefon robi zdjecia po 4-6 MB. Zmniejszamy je w przegladarce, zanim
   cokolwiek poleci siecia - na kolacji czy w sklepie zasieg bywa slaby,
   a do rozpoznania talerza 1280 px wystarczy az nadto. */
function zmniejszZdjecie(plik, maxBok){
  maxBok = maxBok || 1280;
  return new Promise(function(ok, zle){
    var url = URL.createObjectURL(plik);
    var img = new Image();
    img.onload = function(){
      URL.revokeObjectURL(url);
      var skala = Math.min(1, maxBok / Math.max(img.width, img.height));
      var c = document.createElement('canvas');
      c.width  = Math.round(img.width  * skala);
      c.height = Math.round(img.height * skala);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(function(b){
        b ? ok(b) : zle(new Error('nie udalo sie przygotowac zdjecia'));
      }, 'image/jpeg', 0.82);
    };
    img.onerror = function(){ URL.revokeObjectURL(url); zle(new Error('to nie jest zdjecie')); };
    img.src = url;
  });
}

/* Kosz jest prywatny, wiec do pokazania miniatury trzeba podpisanego
   adresu. Trzymamy je w pamieci, zeby nie prosic o to samo co chwile. */
var podpisy = new Map();
async function pokazMiniatury(){
  if (!db) return;
  var pola = $$('[data-foto]');
  for (var i = 0; i < pola.length; i++){
    var el = pola[i];
    if (el.dataset.gotowe) continue;
    var sciezka = el.dataset.foto;
    var url = podpisy.get(sciezka);
    if (!url){
      var odp = await db.storage.from('posilki').createSignedUrl(sciezka, 3600);
      if (!odp.data) continue;
      url = odp.data.signedUrl;
      podpisy.set(sciezka, url);
    }
    el.innerHTML = '<img src="' + url + '" alt="zdjecie posilku" loading="lazy">';
    el.dataset.gotowe = '1';
  }
}

/* ---------------- "Co zjedlismy" ----------------

   Od poniedzialku do piatku jedza wedlug ustalonych zestawow. W weekend
   gotuja spontanicznie, wiec potrzebny jest zapis po fakcie: ktory
   posilek, czyj, co bylo na talerzu i ewentualnie zdjecie.

   Zdjecie moze byc CALEGO STOLU i wtedy nie nalezy do jednej osoby -
   stad wybor "Wspolne". Przypisanie wspolnej kolacji Michalowi
   zafalszowaloby mu dzien. */

const PORY_POSILKU = [
  { id:'Śniadanie',         ikona:'🌅' },
  { id:'Drugie śniadanie',  ikona:'🥪' },
  { id:'Obiad',             ikona:'🍲' },
  { id:'Kolacja',           ikona:'🌙' },
  { id:'Podwieczorek',      ikona:'🍎' }
];
let czPora = 'Śniadanie';
let czKto  = null;          // null = wspolne
let czPlik = null;          // zmniejszone zdjecie, zanim je zapiszemy
let czPrzepis = '';         // nazwa potrawy wybranej z Kuchni

function poraPoGodzinie(){
  const g = new Date().getHours();
  if (g < 9)  return 'Śniadanie';
  if (g < 12) return 'Drugie śniadanie';
  if (g < 17) return 'Obiad';
  if (g < 21) return 'Kolacja';
  return 'Podwieczorek';
}

/* Posilki z poprzednich dni - zeby to samo wpisac jednym stuknieciem.
   Bez powtorzen: ten sam opis pokazujemy raz, najnowszy. */
function wczesniejszePosilki(){
  const widziane = new Set();
  return (dane.naJutro || [])
    .filter(x => !x.zestaw && x.dzien && x.dzien < wybranyDzien
              && (czKto === null || !x.osoba || x.osoba === czKto)
              && (x.opis || x.nazwa))
    .filter(x => (x.pora || '') === czPora)
    .sort((a, b) => String(b.dzien).localeCompare(String(a.dzien)))
    .filter(x => {
      const k = bezOgonkow(String((x.opis || '') + '|' + x.nazwa)).toLowerCase();
      if (widziane.has(k)) return false;
      widziane.add(k); return true;
    })
    .slice(0, 15);
}
function rysujWczesniejsze(){
  const lista = wczesniejszePosilki();
  $('#cz-wczesniej-blok').style.display = lista.length ? '' : 'none';
  $('#cz-wczesniej-tytul').textContent =
    'Ostatnio na: ' + czPora.toLowerCase() + ' — stuknij, żeby wpisać to samo';
  $('#cz-wczesniej').innerHTML = lista.map(x => {
    const kiedy = zData(x.dzien).toLocaleDateString('pl-PL', { weekday:'short', day:'numeric', month:'numeric' });
    return '<button class="cz-wcz" data-cz-kopia="' + x.id + '">' +
      '<b>' + bezpieczny(x.pora || x.nazwa) + (x.opis && x.nazwa !== x.pora ? ' — ' + bezpieczny(x.nazwa) : '') + '</b>' +
      (x.opis ? bezpieczny(x.opis) + '<br>' : '') +
      '<small>' + kiedy + (x.osoba ? ' · ' + bezpieczny(x.osoba) : '') +
      (x.kcal != null ? ' · ' + x.kcal + ' kcal' : '') + '</small></button>';
  }).join('');
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-cz-kopia]');
  if (!b) return;
  const z = (dane.naJutro || []).find(x => x.id === b.dataset.czKopia);
  if (!z) return;
  // Kopia bez zdjecia (to bylo z tamtego dnia), z tymi samymi liczbami.
  const w = { id: nowyId(), nazwa: z.nazwa, pora: z.pora || czPora, zestaw: null,
              osoba: czKto !== null ? czKto : z.osoba, zrobione: true, dzien: wybranyDzien,
              zdjecie: null, opis: z.opis || null,
              kcal: z.kcal, bialko: z.bialko, tluszcz: z.tluszcz, wegle: z.wegle };
  dane.naJutro = (dane.naJutro || []).concat([w]);
  dopiszDoKolejki('zapisz', 'na_jutro', w);
  zapiszCache();
  zamknijCoZjedli();
  rysujPosilki();
  if (w.kcal == null && w.opis) wyslijKolejke().then(() => wycenNaSerwerze([w]));
});

function rysujCoZjedli(){
  $('#cz-pory').innerHTML = PORY_POSILKU.map(p =>
    '<button data-cz-pora="' + p.id + '"' + (p.id === czPora ? ' class="akt"' : '') +
    '>' + p.ikona + ' ' + p.id + '</button>').join('');

  /* Lista z Kuchni, zawezona do wybranej pory. Pelna lista 31 potraw
     przy sniadaniu to szukanie, a nie wybieranie. */
  const klucz = { 'Śniadanie':'sniadanie', 'Obiad':'obiad',
                  'Kolacja':'kolacja', 'Przekąska':'deser',
                  'Drugie śniadanie':'sniadanie', 'Podwieczorek':'deser' }[czPora];
  const pasuje = (pr) => !pr.pora || !pr.pora.length ||
    pr.pora.some(x => bezOgonkow(String(x)) === klucz);
  const zKuchni = (typeof PRZEPISY !== 'undefined' ? PRZEPISY : []).filter(pasuje);
  $('#cz-przepis').innerHTML =
    '<option value="">\u2014 nie wybieram, wpisz\u0119 sam \u2014</option>' +
    zKuchni.map(pr => '<option value="' + bezpieczny(pr.nazwa) + '">' +
                      bezpieczny(pr.nazwa) + '</option>').join('');
  $('#cz-przepis').value = czPrzepis || '';

  $('#cz-kto').innerHTML = osoby().map(o =>
    '<button data-cz-kto="' + bezpieczny(o) + '"' + (o === czKto ? ' class="akt"' : '') +
    '>' + bezpieczny(o) + '</button>').join('') +
    '<button data-cz-kto=""' + (czKto === null ? ' class="akt"' : '') +
    '>Wspólne</button>';

  rysujWczesniejsze();

  const d = zData(wybranyDzien);
  $('#cz-dzien').textContent = d.toLocaleDateString('pl-PL',
    { weekday:'long', day:'numeric', month:'long' });
}

function otworzCoZjedli(){
  if (!PRZEPISY.length) wczytajPrzepisy().then(rysujCoZjedli);
  czPora = poraPoGodzinie();
  czKto  = osoby().includes(osobaAkt) ? osobaAkt : null;
  czPlik = null;
  czPrzepis = '';
  $('#cz-opis').value = '';
  $('#cz-foto-stan').textContent = '';
  rysujCoZjedli();
  $('#cozjedli').classList.add('widac');
}

function zamknijCoZjedli(){
  stopMikrofon();
  $('#cozjedli').classList.remove('widac');
}

$('#btn-cozjedli').onclick = otworzCoZjedli;
$('#cz-anuluj').onclick = zamknijCoZjedli;

$('#cz-pory').onclick = (e) => {
  const b = e.target.closest('[data-cz-pora]');
  if (!b) return;
  czPora = b.dataset.czPora;
  czPrzepis = '';            // inna pora to inna lista
  rysujCoZjedli();
};

$('#cz-kto').onclick = (e) => {
  const b = e.target.closest('[data-cz-kto]');
  if (!b) return;
  czKto = b.dataset.czKto || null;
  rysujCoZjedli();
};

$('#cz-przepis').onchange = function(){
  czPrzepis = this.value;
  /* Nazwa potrawy ma trafic do opisu, zeby dalo sie ja jeszcze
     dopisac wlasnymi slowami ("bez smietany", "pol porcji"). */
  if (czPrzepis && !$('#cz-opis').value.trim()) $('#cz-opis').value = czPrzepis;
};

$('#cz-mik').onclick = () => sluchaj($('#cz-opis'), $('#cz-mik'), $('#cz-mik-opis'));

$('#cz-foto').onclick = () => $('#plik-zdjecie').click();

$('#plik-zdjecie').onchange = async (e) => {
  const plik = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!plik) return;
  $('#cz-foto-stan').textContent = 'Przygotowuję zdjęcie…';
  try{
    czPlik = await zmniejszZdjecie(plik);
    $('#cz-foto-stan').textContent = '✓ Zdjęcie gotowe (' +
      Math.round(czPlik.size / 1024) + ' kB)';
  }catch(err){
    czPlik = null;
    $('#cz-foto-stan').textContent = 'Nie udało się: ' + (err.message || err);
  }
};

/* ======================================================================
   WYCENA POSILKU BEZ PYTANIA NIKOGO

   Dwa zrodla, oba juz w aplikacji:
   1. przepis z Kuchni - znamy skladniki co do grama i wiemy, jaka czesc
      garnka trafia na czyj talerz;
   2. wpisany albo podyktowany opis - ten sam rozpoznawacz tekstu, co przy
      "powiedz, co mamy", plus tabela wartosci z produktow w spizarni.

   Zdjecie zostaje nieocenione. Zgadywanie kalorii z fotografii bylo by
   udawaniem wiedzy, ktorej aplikacja nie ma.
   ====================================================================== */
function wycenPosilek(nazwaPrzepisu, opis, kto){
  const pozycje = [];

  if (nazwaPrzepisu){
    const pr = (PRZEPISY || []).find(x => x.nazwa === nazwaPrzepisu);
    if (pr){
      const mnoznik = ileOsob / (pr.porcje || BAZA_PORCJI);
      const t = talerze().find(x => x.kto === kto);
      const udzial = t ? t.udzial : 1 / Math.max(1, ileOsob);

      for (const s of pr.skladniki){
        const txt = String(s.ile || '');
        /* Gramatura stoi na poczatku ("400 g") albo w nawiasie po mierze
           domowej ("1 szt. (55 g)"). */
        const m = txt.match(/^(\d+(?:[.,]\d+)?)\s*(g|ml)\b/i)
               || txt.match(/\((\d+(?:[.,]\d+)?)\s*(g|ml)\)/i);
        if (!m) continue;
        const gramy = Number(m[1].replace(',', '.')) * mnoznik * udzial;

        const p = dopasujProdukt(s.nazwa);
        if (!p){ pozycje.push({ nazwa: s.nazwa, ilosc: Math.round(gramy), jednostka: 'g' }); continue; }

        /* Produkt liczony na sztuki ("Jajka - 10 szt.") trzeba przeliczyc
           z gramow na sztuki, inaczej 30 g jajka liczy sie jak 30 jajek
           i obiad wychodzi na 2700 kcal. Waga jednej sztuki bierze sie
           z samego przepisu: "1 szt. (55 g)" to 55 g za sztuke. */
        let ilosc = Math.round(gramy);
        if (!naWage(p)){
          const szt = txt.match(/^(\d+(?:[.,]\d+)?)\s*(szt|kromk|zabek|ząbek|plaster|plastry|puszk)/i);
          const naSztuke = szt ? Number(m[1].replace(',', '.')) / Number(szt[1].replace(',', '.')) : null;
          if (!naSztuke) continue;
          ilosc = Math.round((gramy / naSztuke) * 100) / 100;
        }
        pozycje.push({ nazwa: p.nazwa, id: p.id, ilosc,
                       jednostka: naWage(p) || ilosc === Math.round(gramy) ? 'g' : p.jednostka });
      }
    }
  }

  if (!pozycje.length && opis){
    for (const z of rozpoznajTekst(opis)){
      if (!z.produkt || !z.ilosc) continue;
      pozycje.push({ nazwa: z.produkt.nazwa, id: z.produkt.id,
                     ilosc: z.ilosc, jednostka: z.jednostka });
    }
  }

  if (!pozycje.length) return null;
  const m = sumaWartosci(pozycje);
  if (!m.kcal) return null;
  return { pozycje, brakuje: m.brakuje,
           makro: { kcal: m.kcal, bialko: m.bialko,
                    tluszcz: m.tluszcz, wegle: m.wegle } };
}

$('#cz-zapisz').onclick = async () => {
  stopMikrofon();
  const opis = $('#cz-opis').value.trim();
  if (!opis && !czPlik && !czPrzepis)
    return alert('Wybierz coś z Kuchni, napisz co było na talerzu albo dodaj zdjęcie.');

  const b = $('#cz-zapisz');
  b.disabled = true; b.textContent = 'Zapisuję…';
  try{
    let sciezka = null;
    if (czPlik){
      if (!db || !polaczony) throw new Error('nie ma teraz połączenia, a zdjęcie musi polecieć od razu');
      sciezka = wybranyDzien + '/' + nowyId() + '.jpg';
      const wynik = await db.storage.from('posilki')
        .upload(sciezka, czPlik, { contentType: 'image/jpeg' });
      if (wynik.error) throw wynik.error;
    }

    /* Co da sie policzyc, liczymy od razu. Zgadujemy tylko tam, gdzie
       naprawde nie ma z czego - czyli przy samym zdjeciu. */
    const policzone = wycenPosilek(czPrzepis, opis, czKto);
    const w = { id: nowyId(), nazwa: czPrzepis || czPora, pora: czPora,
                zestaw: null, osoba: czKto, zrobione: true, dzien: wybranyDzien,
                zdjecie: sciezka, opis: (opis && opis !== czPrzepis) ? opis : null };
    /* Wartosci ida prosto na wpis, tymi samymi polami, co posilek wpisany
       recznie - dzieki temu licza sie do dnia, do wykresu i do historii
       bez zadnej osobnej sciezki. */
    const doGemini = !!(w.opis || w.zdjecie);
    if (policzone && !doGemini) Object.assign(w, policzone.makro);
    dane.naJutro = (dane.naJutro || []).concat([w]);
    dopiszDoKolejki('zapisz', 'na_jutro', w);
    zapiszCache();
    zamknijCoZjedli();
    rysujPosilki();
    /* Gdy nie dalo sie policzyc u siebie, pytamy serwer od razu -
       zeby kalorie pojawily sie przy wpisie, a nie przy nastepnym
       wejsciu w zakladke. */
    if (doGemini){
      // Najpierw wpis musi byc w bazie - dopiero wtedy serwer go znajdzie.
      await wyslijKolejke();
      wycenNaSerwerze([w]);
    }
  }catch(err){
    alert('Nie udało się zapisać: ' + (err.message || err));
  }finally{
    b.disabled = false; b.textContent = 'Zapisz';
  }
};

function dopiszNaJutro(nazwa, zestaw){
  const w = { id: nowyId(), nazwa, zestaw: zestaw || null, osoba: osobaAkt,
              zrobione: false, dzien: wybranyDzien };
  dane.naJutro = [...(dane.naJutro || []), w];
  dopiszDoKolejki('zapisz', 'na_jutro', w);
  zapiszCache();
  rysujPosilki();
}

$('#pasek-dni').onclick = (e) => {
  const b = e.target.closest('[data-dzien]');
  if (!b) return;
  wybranyDzien = b.dataset.dzien;
  rysujPosilki();
};
$('#tydzien-wstecz').onclick  = () => { wybranyDzien = jakoData(przesun(zData(wybranyDzien), -7)); rysujPosilki(); };
$('#tydzien-naprzod').onclick = () => { wybranyDzien = jakoData(przesun(zData(wybranyDzien),  7)); rysujPosilki(); };
$('#tydzien-dzis').onclick    = () => { wybranyDzien = jakoData(new Date()); rysujPosilki(); };


$('#jutro-osoby').onclick = (e) => {
  const b = e.target.closest('[data-osoba]');
  if (!b) return;
  osobaAkt = b.dataset.osoba;
  rysujPosilki();
};

$('#jutro-zestawy').onclick = (e) => {
  const b = e.target.closest('[data-jutro-zestaw]');
  if (!b) return;
  const z = (dane.zestawy || [])[Number(b.dataset.jutroZestaw)];
  if (z) dopiszNaJutro(z.nazwa, z.nazwa);
};

$('#jutro-lista').onclick = (e) => {
  const pt = e.target.closest('[data-jutro-ptaszek]');
  const us = e.target.closest('[data-jutro-usun]');

  if (us){
    const w = (dane.naJutro || []).find(x => x.id === us.dataset.jutroUsun);
    if (!w) return;
    dane.naJutro = dane.naJutro.filter(x => x.id !== w.id);
    dopiszDoKolejki('skasuj', 'na_jutro', w);
    zapiszCache();
    return rysujPosilki();
  }

  if (!pt) return;
  const w = (dane.naJutro || []).find(x => x.id === pt.dataset.jutroPtaszek);
  if (!w) return;

  const bylo = w.zrobione;
  w.zrobione = !w.zrobione;
  dopiszDoKolejki('zapisz', 'na_jutro', w);

  /* Odhaczony posilek schodzi ze spizarni - po to go szykowano.
     Cofniecie nie dodaje z powrotem: jedzenia nie da sie odjesc, a
     ciche dopisywanie zapasow byloby gorsze niz jedno klikniecie. */
  if (!bylo && w.zestaw){
    const z = (dane.zestawy || []).find(x => x.nazwa === w.zestaw);
    if (z){
      let zdjete = 0;
      for (const k of zestawDoZnalezionych(z)){
        if (!k.produkt) continue;
        k.produkt.ilosc = Math.max(0, Math.round((Number(k.produkt.ilosc) - k.ilosc) * 100) / 100);
        dopiszDoKolejki('zapisz', 'produkty', k.produkt);
        zdjete++;
      }
      if (zdjete) alert('Odhaczone. ' + zdjete + ' rzeczy zeszło ze spiżarni.');
    }
  }

  zapiszCache();
  rysujPosilki();
  rysujSpizarnie();
};

$('#jutro-zapisz-godzine').onclick = () => {
  dane.godzinaResetu = Number($('#jutro-godzina').value) || 16;
  dopiszDoKolejki('zapisz', 'ustawienia',
                  { klucz: 'godzina_resetu', wartosc: String(dane.godzinaResetu) });
  zapiszCache();
  alert('Zapisane. Po ' + dane.godzinaResetu + ':00 zakładka będzie się otwierać od razu na jutrze.');
};

/* Telefon lezal w kieszeni przez zmiane doby - po powrocie przeliczamy. */
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && $('#w-jutro').classList.contains('akt')) rysujPosilki();
});

/* ======================================================================
   PRZEPISY Z TEGO, CO MAMY

   Pokazujemy WSZYSTKIE przepisy, nie tylko wykonalne. Spizarnia dopiero
   sie zapelnia, wiec brak skladnika najczesciej znaczy "jeszcze nie
   wpisane", a nie "nie ma w domu" - i tak to jest nazwane. Ukrywanie
   przepisow przez niekompletny spis byloby mylace.
   ====================================================================== */

let PRZEPISY = [];
const PORY = [
  { id:'sniadanie', nazwa:'Śniadanie', ikona:'🌅', opis:'Lekko i szybko, zanim wyjdziecie' },
  { id:'obiad',     nazwa:'Obiad',     ikona:'🍲', opis:'Gotowane, duszone, pieczone — bez smażenia' },
  { id:'kolacja',   nazwa:'Kolacja',   ikona:'🌙', opis:'Coś lekkiego na wieczór' },
  { id:'deser',     nazwa:'Deser',     ikona:'🍎', opis:'Bez tłuszczu i bez cukru' }
];
/* null = ekran wyboru pory. Po wejsciu w Kuchnie nikt nie chce patrzec
   na dwadziescia przepisow naraz - najpierw mowi sie, co to za posilek. */
/* Lekkie = niskotluszczowe, wedlug zasad z zakladki Dieta. Zwykle =
   normalny posilek dla calej rodziny. Wybor jest wspolny dla obu
   telefonow i trzyma sie miedzy wejsciami. */
let wariant = 'lekkie';           // lekkie | zwykle | wszystkie
const WARIANTY = [
  { id:'lekkie',    nazwa:'🍃 Lekkie',    opis:'niskotłuszczowe' },
  { id:'zwykle',    nazwa:'🍽️ Zwykłe',    opis:'dla całej rodziny' },
  { id:'wszystkie', nazwa:'Wszystkie',   opis:'' }
];
const pasujeWariant = (pr) =>
  wariant === 'wszystkie' ? true :
  wariant === 'lekkie'    ? pr.lekki !== false : pr.lekki === false;

let poraAkt = null;
let tylkoWykonalne = false;
let otwartyPrzepis = null;

/* Na ile osob gotujemy. Przepisy sa rozpisane na 2 porcje - przy innej
   liczbie skalujemy ilosci. Wybor jest wspolny dla obu telefonow. */
const BAZA_PORCJI = 2;
let ileOsob = 2;

/* Liczba czytelna dla kogos, kto stoi nad garnkiem: gramy do pelnych
   dziesiatek albo piatek, sztuki do polowek. Nie "133.333 g". */
function ladnaMiara(n, jednostka){
  const waga = /^(g|ml)$/i.test(String(jednostka || '').trim());
  if (waga){
    if (n >= 200) return String(Math.round(n / 10) * 10);
    if (n >= 20)  return String(Math.round(n / 5) * 5);
    return String(Math.round(n));
  }
  const p = Math.round(n * 2) / 2;
  return String(p).replace('.', ',').replace(',5', ' i pół').replace('0 i pół', 'pół');
}

/* Skalowanie opisu ilosci. Gdy da sie odczytac liczbe - mnozymy ja.
   Gdy nie ("peczek", "kilka galazek") - dopisujemy mnoznik zamiast
   zmyslac gramature, ktorej w przepisie nie ma. */
/* Polska odmiana miar: 1 lyzka, 2-4 lyzki, 5+ lyzek.
   Bez tego porcja dla czterech osob pisze "6 lyzki", co wyglada na blad. */
const ODMIANA_MIAR = {
  'łyżka': ['łyżka','łyżki','łyżek'],   'łyżki': ['łyżka','łyżki','łyżek'],
  'łyżek': ['łyżka','łyżki','łyżek'],
  'łyżeczka': ['łyżeczka','łyżeczki','łyżeczek'],
  'łyżeczki': ['łyżeczka','łyżeczki','łyżeczek'],
  'kromka': ['kromka','kromki','kromek'], 'kromki': ['kromka','kromki','kromek'],
  'ząbek': ['ząbek','ząbki','ząbków'],    'ząbki': ['ząbek','ząbki','ząbków'],
  'plaster': ['plaster','plastry','plastrów'],
  'plastry': ['plaster','plastry','plastrów'],
  'główka': ['główka','główki','główek'], 'główki': ['główka','główki','główek'],
  'łodyga': ['łodyga','łodygi','łodyg'],  'łodygi': ['łodyga','łodygi','łodyg'],
  'pęczek': ['pęczek','pęczki','pęczków'],'pęczki': ['pęczek','pęczki','pęczków'],
  'garść': ['garść','garście','garści'],  'garście': ['garść','garście','garści'],
  'puszka': ['puszka','puszki','puszek'], 'puszki': ['puszka','puszki','puszek'],
  'gałązka': ['gałązka','gałązki','gałązek'],
  'gałązek': ['gałązka','gałązki','gałązek']
};
function odmien(n, slowo){
  const f = ODMIANA_MIAR[String(slowo).toLowerCase()];
  if (!f) return slowo;
  if (Math.abs(n - 1) < 0.01) return f[0];
  const c = Math.round(n), d = c % 10, s = c % 100;
  if (d >= 2 && d <= 4 && !(s >= 12 && s <= 14)) return f[1];
  return f[2];
}

function skalujIlosc(tekst, mnoznik){
  const t = String(tekst || '').trim();
  if (mnoznik === 1) return t;

  /* Waga w nawiasie jest tym, co naprawde sie wazy - musi urosnac
     razem z liczba sztuk, inaczej "2 szt. (55 g)" klamie. */
  let glowna = t, nawias = '';
  const mn = t.match(/^(.*?)\s*\((\d+(?:[.,]\d+)?)\s*(g|ml)\)\s*$/i);
  if (mn){
    glowna = mn[1].trim();
    nawias = ' (' + ladnaMiara(Number(mn[2].replace(',', '.')) * mnoznik, mn[3])
           + ' ' + mn[3].toLowerCase() + ')';
  }

  const m = glowna.match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/);
  if (m){
    const n = Number(m[1].replace(',', '.')) * mnoznik;
    const reszta = m[2].trim();
    const jed = (reszta.match(/^(g|ml)\b/i) || [])[1] || '';
    if (jed) return ladnaMiara(n, jed) + (reszta ? ' ' + reszta : '') + nawias;
    const pierwsze = (reszta.match(/^\S+/) || [''])[0];
    const odmienione = odmien(n, pierwsze);
    const ogon = odmienione === pierwsze ? reszta
               : (odmienione + reszta.slice(pierwsze.length));
    return ladnaMiara(n, '') + (ogon ? ' ' + ogon : '') + nawias;
  }

  if (/^pół/i.test(glowna)){
    const reszta = glowna.replace(/^pół\s*/i, '').trim();
    const jedn = reszta ? ' ' + reszta : ' szt.';
    return ladnaMiara(0.5 * mnoznik, '') + jedn + nawias;
  }

  /* "kilka galazek" nie da sie pomnozyc, ale waga obok juz tak. */
  if (nawias) return glowna + nawias;

  const krotnosc = Math.round(mnoznik * 2) / 2;
  return t + ' ×' + String(krotnosc).replace('.', ',');
}

/* Ile komu naklada sie na talerz. Michal je wiecej niz zona - ich
   wlasna proporcja to 60/40. Kazda dodatkowa osoba dostaje porcje
   posrednia, dzieki czemu talerz Michala wyglada tak samo niezaleznie
   od tego, ile osob siada do stolu. */
const WAGA_TALERZA = { 'Michał': 1.2, 'Marta': 0.8 };
const wagaOsoby = (kto) => WAGA_TALERZA[kto] || 1;

function talerze(){
  const lista = osoby().slice();
  const ilu = Math.max(1, ileOsob);
  while (lista.length < ilu) lista.push('Dziecko ' + (lista.length - osoby().length + 1));
  const biorace = lista.slice(0, ilu);
  const suma = biorace.reduce((s, k) => s + wagaOsoby(k), 0);
  return biorace.map(k => ({ kto: k, udzial: wagaOsoby(k) / suma }));
}

/* Co dzieje sie ze skladnikiem w garnku. Makaron i ryz chlona wode i
   wazą po ugotowaniu dwa-trzy razy tyle, mieso wode traci, sos odparowuje.
   Naklada sie GOTOWE jedzenie, wiec talerz musi byc liczony po ugotowaniu,
   nie z surowych gramatur.

   To sa typowe wartosci, nie pomiar - dlatego aplikacja pisze przy nich
   "w przyblizeniu" i podaje tez sposob dokladny: zwazyc cale danie. */
const PO_UGOTOWANIU = [
  [/makaron|spaghetti|penne|fusilli|nudle/i,        2.4],
  [/ry[żz]\b|basmati|d[łl]ugoziarnist/i,            2.8],
  [/kuskus|kasza|p[łl]atki owsiane/i,               2.8],
  [/mi[ęe]so|miel|kurczak|indyk|wo[łl]owin|schab|dorsz|mintaj|[łl]oso|ryba|szynka|boczek|kie[łl]bas|parówk/i, 0.75],
  [/ziemniak/i,                                     0.95],
  [/passata|pomidory z puszki|przecier/i,           0.8],
  [/cukini|bak[łl]a[żz]an|marchew|papryk|pak choi|seler|kapust|warzyw|pieczark/i, 0.8],
  [/jajk|jaj\b/i,                                   0.9],
];
const mnoznikGotowania = (nazwa) => {
  const n = String(nazwa || '');
  for (const [wzor, x] of PO_UGOTOWANIU) if (wzor.test(n)) return x;
  return 1;                       // ser, smietana, majonez, dzem - bez zmian
};

/* Rozklad na talerze liczy sie TYLKO z tego, co da sie zwazyc.
   "Peczek kopru" i "olej do smazenia" nie maja gramatury, wiec ida
   osobno jako "do smaku" - zmyslanie ich wagi byloby gorsze niz
   powiedzenie wprost, ze ich nie licze. */
function naTalerze(pr, mnoznik){
  const wazone = [], doSmaku = [];
  for (const s of pr.skladniki){
    /* Waga stoi albo na poczatku ("400 g"), albo w nawiasie po miarze
       domowej ("3 lyzki (30 g)"). Pominiecie nawiasu gubilo jajka
       i platki, wiec rozpiska na talerz wychodzila lzejsza niz obiad. */
    const txt = String(s.ile || '').trim();
    const m = txt.match(/^(\d+(?:[.,]\d+)?)\s*(g|ml)\b/i)
           || txt.match(/\((\d+(?:[.,]\d+)?)\s*(g|ml)\)\s*$/i);
    if (m){
      const surowe = Number(m[1].replace(',', '.')) * mnoznik;
      wazone.push({ nazwa: s.nazwa, surowe,
                    ile: surowe * mnoznikGotowania(s.nazwa),
                    jedn: m[2].toLowerCase() });
    }
    else doSmaku.push(s.nazwa + ' — ' + skalujIlosc(s.ile, mnoznik));
  }
  return { wazone, doSmaku };
}

const odmianaOsob = (n) =>
  n === 1 ? 'osobę' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) ? 'osoby' : 'osób';

async function wczytajPrzepisy(){
  if (PRZEPISY.length) return;
  try {
    const r = await fetch('przepisy.json?v=' + WERSJA_DANYCH);
    const d = await r.json();
    PRZEPISY = d.przepisy || [];
  } catch(e){ PRZEPISY = []; }
}

/* Czy skladnik jest juz wpisany w spizarni i cos go zostalo. */
function maSkladnik(nazwa){
  const p = dopasujProdukt(nazwa);
  return p && Number(p.ilosc) > 0 ? p : null;
}

function ocenPrzepis(pr){
  const brak = [];
  for (const s of pr.skladniki) if (!maSkladnik(s.nazwa)) brak.push(s.nazwa);
  return brak;
}

function rysujPrzepisy(){

  const paskiWariantu = '<div class="wariant">' +
    WARIANTY.map(w => '<button data-wariant="' + w.id + '"' +
      (w.id === wariant ? ' class="akt"' : '') + '>' + w.nazwa +
      (w.opis ? '<span>' + w.opis + '</span>' : '') + '</button>').join('') +
  '</div>';

  /* ---- ekran wyboru pory ---- */
  if (!poraAkt){
    $('#przepisy-wybor').style.display = '';
    $('#przepisy-widok').style.display = 'none';

    $('#przepisy-wybor').innerHTML = paskiWariantu + PORY.map(p => {
      const w = PRZEPISY.filter(x => (x.pora || []).includes(p.id) && pasujeWariant(x));
      const gotowe = w.filter(x => !ocenPrzepis(x).length).length;
      return '<button class="kafel-pory" data-pora="' + p.id + '">' +
        '<span class="kafel-ikona">' + p.ikona + '</span>' +
        '<span class="kafel-tresc">' +
          '<span class="kafel-nazwa">' + p.nazwa + '</span>' +
          '<span class="kafel-opis">' + bezpieczny(p.opis) + '</span>' +
          '<span class="kafel-ile">' + w.length + ' ' + odmianaPrzepis(w.length) +
            (gotowe ? ' · <b>' + gotowe + ' z tego, co macie</b>' : '') + '</span>' +
        '</span>' +
        '<span class="kafel-strzalka">›</span>' +
      '</button>';
    }).join('');
    return;
  }

  /* ---- lista przepisow wybranej pory ---- */
  $('#przepisy-wybor').style.display = 'none';
  $('#przepisy-widok').style.display = '';

  const pora = PORY.find(p => p.id === poraAkt) || { nazwa:'Przepisy', ikona:'' };
  const lista = PRZEPISY.filter(pr => (pr.pora || []).includes(poraAkt) && pasujeWariant(pr))
    .map(pr => ({ pr, brak: ocenPrzepis(pr) }))
    .sort((a,b) => a.brak.length - b.brak.length || a.pr.czas - b.pr.czas);

  const gotowe = lista.filter(x => !x.brak.length).length;
  const widoczne = tylkoWykonalne ? lista.filter(x => !x.brak.length) : lista;

  $('#przepisy-naglowek').innerHTML =
    '<button id="przepisy-wstecz">‹ Pory dnia</button>' +
    '<div>' + pora.ikona + ' ' + pora.nazwa + '</div>';

  $('#przepisy-filtry').innerHTML = paskiWariantu +
    '<button data-wykonalne="0"' + (!tylkoWykonalne ? ' class="akt"' : '') +
      '>Pokaż wszystkie <span>' + lista.length + '</span></button>' +
    '<button data-wykonalne="1"' + (tylkoWykonalne ? ' class="akt"' : '') +
      '>Mam wszystko <span>' + gotowe + '</span></button>';

  if (!widoczne.length){
    $('#przepisy-lista').innerHTML =
      '<div class="pusto">' +
      (lista.length
        ? 'Z tego, co macie wpisane, nic tu nie wychodzi.<br>' +
          'Przełącz na „Pokaż wszystkie” — brakujące składniki może i macie w domu, ' +
          'tylko nie ma ich jeszcze w spiżarni.'
        : 'Nie mam tu jeszcze nic w wariancie „' +
          (WARIANTY.find(w => w.id === wariant) || {}).nazwa + '”.<br>' +
          'Przełącz wariant na górze.') +
      '</div>';
    return;
  }

  $('#przepisy-lista').innerHTML = widoczne.map(({pr, brak}) => {
    const otwarty = otwartyPrzepis === pr.nazwa;
    const inne = (pr.pora || []).filter(x => x !== poraAkt);
    /* W "Wszystkie" musi byc widac, co jest czym - inaczej latwo wziac
       zapiekanke z boczkiem za lekki obiad. */
    const znaczki =
      (pr.lekki === false ? '<span class="zn-zwykly">zwykły</span>'
                          : '<span class="zn-lekki">lekki</span>') +
      (inne.length
        ? '<span class="pora-zn">też na: ' +
          inne.map(x => (PORY.find(p => p.id === x) || {nazwa:x}).nazwa.toLowerCase()).join(', ') +
          '</span>' : '');

    return '<div class="przepis' + (otwarty ? ' otwarty' : '') + '">' +
      '<button class="przepis-glowa" data-przepis="' + bezpieczny(pr.nazwa) + '">' +
        '<div class="przepis-nazwa">' + bezpieczny(pr.nazwa) + '</div>' +
        '<div class="przepis-pod">' + pr.czas + ' min · ' + bezpieczny(pr.czemu) + '</div>' +
        '<div class="pory-wiersz">' + znaczki + '</div>' +
        (brak.length
          ? '<div class="przepis-brak">Nie wpisane w spiżarni: ' + bezpieczny(brak.join(', ')) + '</div>'
          : '<div class="przepis-ok">✓ Macie wszystko</div>') +
      '</button>' +
      (otwarty ? rozwinPrzepis(pr, brak) : '') +
    '</div>';
  }).join('');
}

const odmianaPrzepis = (n) =>
  n === 1 ? 'przepis' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) ? 'przepisy' : 'przepisów';

function rozkladNaTalerze(pr, mnoznik){
  const { wazone, doSmaku } = naTalerze(pr, mnoznik);
  if (!wazone.length) return '';

  const kolumny = talerze().map(t => {
    const poz = wazone.map(s =>
      '<li><span>' + bezpieczny(s.nazwa) + '</span><b>' +
      ladnaMiara(s.ile * t.udzial, s.jedn) + ' ' + s.jedn + '</b></li>').join('');
    const razem = wazone.reduce((x, s) => x + s.ile * t.udzial, 0);
    return '<div class="talerz">' +
      '<div class="talerz-kto">' + bezpieczny(t.kto) +
        '<span>≈ ' + Math.round(razem) + ' g</span></div>' +
      '<ul>' + poz + '</ul></div>';
  }).join('');

  const calosc = wazone.reduce((x, s) => x + s.ile, 0);
  const udzialy = talerze()
    .map(t => bezpieczny(t.kto) + ' ' + Math.round(t.udzial * 100) + '%')
    .join(' · ');

  return '<h3>Ile nałożyć <span>waga po ugotowaniu</span></h3>' +
    '<div class="talerze">' + kolumny + '</div>' +
    '<div class="talerze-dokladnie"><b>Dokładniej:</b> zważ całe gotowe danie ' +
      '(bez garnka) i podziel — ' + udzialy + '. ' +
      'Wyjdzie z tego jakieś ' + Math.round(calosc / 10) * 10 + ' g.</div>' +
    '<div class="talerze-uwaga">Wagi po ugotowaniu są w przybliżeniu — makaron ' +
      'i ryż chłoną wodę, mięso ją traci, sos odparowuje.' +
      (doSmaku.length ? '<br>Nie liczę do wagi: ' + bezpieczny(doSmaku.join(' · ')) : '') +
    '</div>';
}

function rozwinPrzepis(pr, brak){
  const mnoznik = ileOsob / (pr.porcje || BAZA_PORCJI);

  const wybor = '<div class="ile-osob">' +
    '<span>Na ile osób?</span>' +
    '<div class="ile-osob-guziki">' +
      [1,2,3,4,5,6].map(n =>
        '<button data-osob="' + n + '"' + (n === ileOsob ? ' class="akt"' : '') + '>' + n + '</button>'
      ).join('') +
    '</div></div>';

  const skladniki = pr.skladniki.map(s => {
    const jest = maSkladnik(s.nazwa);
    return '<li class="' + (jest ? 'jest' : 'nie-ma') + '">' +
      '<span>' + (jest ? '✓' : '○') + '</span>' +
      bezpieczny(s.nazwa) + ' — <b>' + bezpieczny(skalujIlosc(s.ile, mnoznik)) + '</b></li>';
  }).join('');

  const kroki = pr.kroki.map(k => '<li>' + bezpieczny(k) + '</li>').join('');

  const guziki = brak.length
    ? '<div class="przepis-guziki">' +
        '<button class="btn maly" data-mam="' + bezpieczny(pr.nazwa) + '">Mamy to — dopisz do spiżarni</button>' +
        '<button class="btn maly" data-kup="' + bezpieczny(pr.nazwa) + '">Dorzuć do zakupów</button>' +
      '</div>'
    : '';

  return '<div class="przepis-srodek">' +
      wybor +
      '<h3>Składniki <span>na ' + ileOsob + ' ' + odmianaOsob(ileOsob) + '</span></h3>' +
      '<ul class="skladniki">' + skladniki + '</ul>' +
      guziki +
      '<h3>Jak zrobić</h3>' +
      '<ol class="kroki">' + kroki + '</ol>' +
      rozkladNaTalerze(pr, mnoznik) +
    '</div>';
}

$('#przepisy-wybor').addEventListener('click', klikWariant);

$('#przepisy-wybor').onclick = (e) => {
  const b = e.target.closest('[data-pora]');
  if (!b) return;
  poraAkt = b.dataset.pora;
  otwartyPrzepis = null;
  tylkoWykonalne = false;
  rysujPrzepisy();
  window.scrollTo(0, 0);
};

$('#przepisy-naglowek').onclick = (e) => {
  if (!e.target.closest('#przepisy-wstecz')) return;
  poraAkt = null;
  otwartyPrzepis = null;
  rysujPrzepisy();
  window.scrollTo(0, 0);
};

$('#przepisy-filtry').onclick = (e) => {
  const b = e.target.closest('[data-wykonalne]');
  if (!b) return;
  tylkoWykonalne = b.dataset.wykonalne === '1';
  rysujPrzepisy();
};

function klikWariant(e){
  const w = e.target.closest('[data-wariant]');
  if (!w) return false;
  wariant = w.dataset.wariant;
  otwartyPrzepis = null;
  dopiszDoKolejki('zapisz', 'ustawienia', { klucz:'wariant_przepisow', wartosc: wariant });
  rysujPrzepisy();
  return true;
}

$('#przepisy-filtry').addEventListener('click', klikWariant);

$('#przepisy-lista').onclick = (e) => {
  const os = e.target.closest('[data-osob]');
  if (os){
    ileOsob = Number(os.dataset.osob) || 2;
    dopiszDoKolejki('zapisz', 'ustawienia', { klucz:'ile_osob', wartosc:String(ileOsob) });
    rysujPrzepisy();
    return;
  }

  const glowa = e.target.closest('[data-przepis]');
  const mam   = e.target.closest('[data-mam]');
  const kup   = e.target.closest('[data-kup]');

  if (mam || kup){
    const pr = PRZEPISY.find(x => x.nazwa === (mam || kup).dataset[mam ? 'mam' : 'kup']);
    if (!pr) return;
    const brak = ocenPrzepis(pr);
    if (!brak.length) return;

    if (mam){
      /* Macie w domu, tylko nie bylo wpisane - zakladamy z iloscia 1,
         zeby dalo sie poprawic, a nie zeby udawac znany stan. */
      for (const nazwa of brak){
        const nowy = {
          id: nowyId(), nazwa, kategoria: zgadnijKategorie(nazwa), jednostka: 'szt.',
          ilosc: 1, minimum: 0, dieta: 'ok',
          trwalosc: zgadnijTrwalosc(nazwa, zgadnijKategorie(nazwa)),
          wstawiono: jakoData(new Date())
        };
        dane.produkty.push(nowy);
        dopiszDoKolejki('zapisz', 'produkty', nowy);
      }
      alert('Dopisane do spiżarni: ' + brak.join(', ') +
            '.\nIlości ustawione na 1 — popraw, ile naprawdę macie.');
      zapiszCache(); rysujSpizarnie(); rysujPrzepisy();
      return;
    }

    for (const nazwa of brak){
      if ((dane.dopiski || []).some(d => d.nazwa.toLowerCase() === nazwa.toLowerCase())) continue;
      const d = { id: nowyId(), nazwa, alejka: zgadnijAlejke(nazwa) || 'inne', kupione: false };
      dane.dopiski = [...(dane.dopiski || []), d];
      dopiszDoKolejki('zapisz', 'dopiski', d);
    }
    alert('Dorzucone do zakupów: ' + brak.join(', '));
    zapiszCache(); rysujZakupy(); rysujPrzepisy();
    return;
  }

  if (!glowa) return;
  const n = glowa.dataset.przepis;
  otwartyPrzepis = (otwartyPrzepis === n) ? null : n;
  rysujPrzepisy();
};

/* Kategoria dla nowo dopisanego skladnika - zgadywana z nazwy. */
function zgadnijKategorie(nazwa){
  const n = bezOgonkow(nazwa);
  if (/ziemniak|papryk|baklazan|seler|dymk|koper|cytryn|jablk|banan|rzodkiew|pak choi|czosnek/.test(n)) return 'warzywa';
  if (/mieso|lopat|kurcz|losos|tunczyk|jajk|mlek|ser|twarozek|skyr|jogurt|smietan|maslo/.test(n)) return 'lodowka';
  if (/platk|maka|ryz|makaron|kasz|cukier|sol|orzech/.test(n)) return 'spizarnia';
  return 'szafka';
}
