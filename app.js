'use strict';

/* ======================================================================
   Spiżarnia — dane trzymane na razie w pamięci telefonu (localStorage).
   Następny krok: wspólna baza dla dwóch telefonów. Cała wymiana danych
   przechodzi przez wczytaj() i zapisz(), więc podmiana to jedno miejsce.
   ====================================================================== */

const KLUCZ = 'spizarnia.v1';

const KATEGORIE = {
  lodowka:    'Lodówka',
  zamrazarka: 'Zamrażarka',
  szafka:     'Szafka / spiżarnia',
  warzywa:    'Warzywa i owoce',
  chemia:     'Chemia i dom',
  inne:       'Inne'
};
const KOLEJNOSC = ['lodowka','warzywa','zamrazarka','szafka','chemia','inne'];

const ZASADY_STARTOWE =
`Dieta lekkostrawna (ogólne zasady — DO POTWIERDZENIA U LEKARZA):

• Mało tłuszczu. Bez smażenia — gotowanie w wodzie, na parze, duszenie bez obsmażania, pieczenie w folii.
• 5 małych posiłków dziennie, o stałych porach. Nigdy do przejedzenia.
• Pić dużo wody, małymi łykami, między posiłkami.
• Jeść powoli i dokładnie gryźć.

Zwykle dobrze tolerowane:
chude mięso drobiowe bez skóry, chude ryby, ryż, kasza manna i jęczmienna drobna,
makaron, ziemniaki, marchew, dynia, cukinia, pietruszka, jabłka pieczone,
banany, chudy twaróg, jogurt naturalny, czerstwe pieczywo pszenne, sucharki.

Zwykle źle tolerowane:
potrawy smażone, tłuste mięsa, boczek, smalec, śmietana, majonez, sery żółte i pleśniowe,
rośliny strączkowe (fasola, groch, soczewica), kapusta, brokuł, kalafior,
cebula, czosnek, por, ogórki, papryka, grzyby, ostre przyprawy, mocna kawa,
napoje gazowane, alkohol, świeże pieczywo i wypieki drożdżowe, czekolada, orzechy.

TU WPISZCIE TO, CO POWIEDZIAŁ WASZ LEKARZ:
`;

/* ---------------- dane ---------------- */

function wczytaj(){
  try{
    const d = JSON.parse(localStorage.getItem(KLUCZ));
    if (d && Array.isArray(d.produkty)) return d;
  }catch(e){ /* nic — pierwsze uruchomienie albo popsute dane */ }
  return { produkty: [], dopiski: [], zasady: ZASADY_STARTOWE };
}

function zapisz(){
  try{ localStorage.setItem(KLUCZ, JSON.stringify(dane)); }
  catch(e){ alert('Nie udało się zapisać — pamięć przeglądarki jest pełna albo zablokowana.'); }
}

let dane = wczytaj();
if (!dane.dopiski) dane.dopiski = [];
if (!dane.zasady)  dane.zasady  = ZASADY_STARTOWE;

const nowyId = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2,6);

/* ---------------- narzędzia ---------------- */

const $  = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

function bezpieczny(t){
  return String(t).replace(/[&<>"']/g, z => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[z]));
}
function ladnaIlosc(n){
  const l = Math.round(Number(n) * 100) / 100;
  return Number.isInteger(l) ? String(l) : String(l).replace('.', ',');
}
function konczySie(p){
  return Number(p.ilosc) <= Number(p.minimum || 0);
}

/* ---------------- zakładki ---------------- */

function pokaz(nazwa){
  $$('.widok').forEach(w => w.classList.toggle('akt', w.id === 'w-' + nazwa));
  $$('.pasek button').forEach(b => b.classList.toggle('akt', b.dataset.widok === nazwa));
  window.scrollTo(0, 0);
  if (nazwa === 'zakupy') rysujZakupy();
  if (nazwa === 'spizarnia') rysujSpizarnie();
}
$$('.pasek button').forEach(b => b.onclick = () => pokaz(b.dataset.widok));

/* ---------------- spiżarnia ---------------- */

function rysujSpizarnie(){
  const szukane = ($('#szukajka').value || '').trim().toLowerCase();
  const wybrane = dane.produkty.filter(p => !szukane || p.nazwa.toLowerCase().includes(szukane));
  const cel = $('#spizarnia-lista');

  if (!dane.produkty.length){
    cel.innerHTML = '<div class="pusto">Pusto. Zacznij od <b>szybkiego wpisywania</b> — wklej albo wpisz, co macie w domu, po jednym w linii.</div>';
    odswiezLicznik();
    return;
  }
  if (!wybrane.length){
    cel.innerHTML = '<div class="pusto">Nic takiego tu nie ma.</div>';
    return;
  }

  let html = '';
  for (const kat of KOLEJNOSC){
    const grupa = wybrane.filter(p => p.kategoria === kat)
                         .sort((a,b) => a.nazwa.localeCompare(b.nazwa,'pl'));
    if (!grupa.length) continue;

    html += '<div class="sekcja"><h2>' + KATEGORIE[kat] + '</h2><div class="lista">';
    for (const p of grupa){
      const brak = konczySie(p);
      const znaczniki =
        (p.dieta ? '<span class="zn ' + p.dieta + '">' + p.dieta.toUpperCase() + '</span>' : '') +
        (brak ? '<span class="zn konczy">KUPIĆ</span>' : '');
      html +=
        '<div class="poz' + (brak ? ' brak' : '') + '">' +
          '<div class="opis" data-edytuj="' + p.id + '">' +
            '<div class="nazwa">' + bezpieczny(p.nazwa) + znaczniki + '</div>' +
            '<div class="pod">zostało ' + ladnaIlosc(p.ilosc) + ' ' + bezpieczny(p.jednostka) +
              (p.minimum > 0 ? ' · kupić przy ' + ladnaIlosc(p.minimum) : '') +
            '</div>' +
          '</div>' +
          '<div class="ilosc">' +
            '<button data-mniej="' + p.id + '" aria-label="mniej">−</button>' +
            '<span class="ile">' + ladnaIlosc(p.ilosc) + '</span>' +
            '<button data-wiecej="' + p.id + '" aria-label="więcej">+</button>' +
          '</div>' +
        '</div>';
    }
    html += '</div></div>';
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
  przycisk.querySelector('.kropka')?.remove();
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
  if (mniej)  return zmien(mniej.dataset.mniej, -1);
  if (wiecej) return zmien(wiecej.dataset.wiecej, +1);
  if (edyt)   return otworzProdukt(edyt.dataset.edytuj);
};

function zmien(id, o){
  const p = dane.produkty.find(x => x.id === id);
  if (!p) return;
  p.ilosc = Math.max(0, Math.round((Number(p.ilosc) + o) * 100) / 100);
  zapisz();
  rysujSpizarnie();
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
    dieta:   $('#p-dieta').value || null
  };
  if (edytowany) Object.assign(edytowany, pola);
  else dane.produkty.push({ id: nowyId(), ...pola });
  zapisz(); zamknijProdukt(); rysujSpizarnie();
};

$('#p-usun').onclick = () => {
  if (!edytowany) return;
  if (!confirm('Usunąć „' + edytowany.nazwa + '” ze spiżarni?')) return;
  dane.produkty = dane.produkty.filter(p => p.id !== edytowany.id);
  zapisz(); zamknijProdukt(); rysujSpizarnie();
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

    // ostatnie słowo może być kategorią
    const ostatnie = slowa[slowa.length - 1].toLowerCase()
      .replace('ó','o').replace('ż','z').replace('ź','z').replace('ł','l');
    if (KATEGORIE[ostatnie]){ kategoria = ostatnie; slowa.pop(); }

    // teraz ostatnie słowo może być liczbą
    const liczba = Number(String(slowa[slowa.length - 1]).replace(',', '.'));
    if (slowa.length > 1 && !Number.isNaN(liczba)){ ilosc = Math.max(0, liczba); slowa.pop(); }

    const nazwa = slowa.join(' ').trim();
    if (!nazwa) continue;

    const juz = dane.produkty.find(p => p.nazwa.toLowerCase() === nazwa.toLowerCase());
    if (juz){ juz.ilosc = ilosc; juz.kategoria = kategoria; }
    else dane.produkty.push({
      id: nowyId(), nazwa, kategoria, jednostka: 'szt.',
      ilosc, minimum: 1, dieta: null
    });
    dodane++;
  }

  zapisz();
  $('#szybko-tekst').value = '';
  $('#okno-szybko').classList.remove('akt');
  rysujSpizarnie();
  if (dodane) alert('Dodane: ' + dodane + '. Przejrzyj i poustawiaj „kupić gdy spadnie do”, to lista zakupów zrobi się sama.');
};

/* ---------------- zakupy ---------------- */

function doKupienia(){
  return dane.produkty.filter(konczySie)
    .sort((a,b) => (a.kategoria + a.nazwa).localeCompare(b.kategoria + b.nazwa, 'pl'));
}

function rysujZakupy(){
  const braki = doKupienia();
  const cel = $('#zakupy-lista');

  if (!braki.length && !dane.dopiski.length){
    cel.innerHTML = '<div class="pusto">Nic nie trzeba kupować. 🎉<br><br>' +
      'Lista robi się sama: gdy ilość produktu spadnie do ustawionego progu, pojawi się tutaj.</div>';
    odswiezLicznik();
    return;
  }

  let html = '';

  if (braki.length){
    html += '<div class="sekcja"><h2>Kończy się w domu</h2><div class="lista">';
    for (const p of braki){
      const uwaga = p.dieta === 'unikac'
        ? '<span class="zn unikac">UNIKAĆ</span>'
        : (p.dieta === 'ostroznie' ? '<span class="zn ostroznie">OSTROŻNIE</span>' : '');
      html +=
        '<div class="zak' + (p.kupione ? ' kupione' : '') + '" data-ptak="' + p.id + '">' +
          '<div class="ptak">✓</div>' +
          '<div class="tytul">' + bezpieczny(p.nazwa) + ' ' + uwaga +
            '<div class="pod" style="font-size:13px;color:var(--szary);font-weight:400">' +
              KATEGORIE[p.kategoria] + ' · zostało ' + ladnaIlosc(p.ilosc) + ' ' + bezpieczny(p.jednostka) +
            '</div>' +
          '</div>' +
        '</div>';
    }
    html += '</div></div>';
  }

  if (dane.dopiski.length){
    html += '<div class="sekcja"><h2>Dopisane ręcznie</h2><div class="lista">';
    for (const d of dane.dopiski){
      html +=
        '<div class="zak' + (d.kupione ? ' kupione' : '') + '" data-dopisek="' + d.id + '">' +
          '<div class="ptak">✓</div>' +
          '<div class="tytul">' + bezpieczny(d.nazwa) + '</div>' +
        '</div>';
    }
    html += '</div></div>';
  }

  cel.innerHTML = html;
  odswiezLicznik();
}

$('#zakupy-lista').onclick = (e) => {
  const a = e.target.closest('[data-ptak]');
  const b = e.target.closest('[data-dopisek]');
  if (a){
    const p = dane.produkty.find(x => x.id === a.dataset.ptak);
    if (p) p.kupione = !p.kupione;
  } else if (b){
    const d = dane.dopiski.find(x => x.id === b.dataset.dopisek);
    if (d) d.kupione = !d.kupione;
  } else return;
  zapisz(); rysujZakupy();
};

function dopisz(){
  const nazwa = $('#dopisek').value.trim();
  if (!nazwa) return;
  dane.dopiski.push({ id: nowyId(), nazwa, kupione: false });
  $('#dopisek').value = '';
  zapisz(); rysujZakupy();
}
$('#btn-dopisz').onclick = dopisz;
$('#dopisek').onkeydown = (e) => { if (e.key === 'Enter') dopisz(); };

$('#btn-kupione').onclick = () => {
  const kupioneProdukty = dane.produkty.filter(p => p.kupione);
  const kupioneDopiski  = dane.dopiski.filter(d => d.kupione);
  if (!kupioneProdukty.length && !kupioneDopiski.length)
    return alert('Najpierw odhacz to, co kupiliście.');

  for (const p of kupioneProdukty){
    const ile = prompt('„' + p.nazwa + '” — ile sztuk przybyło?\n(zostanie dodane do stanu)', '1');
    if (ile === null) continue;
    p.ilosc = Math.max(0, Math.round((Number(p.ilosc) + (Number(String(ile).replace(',','.')) || 0)) * 100) / 100);
    p.kupione = false;
  }
  dane.dopiski = dane.dopiski.filter(d => !d.kupione);
  zapisz(); rysujZakupy(); rysujSpizarnie();
};

$('#btn-wyslij').onclick = async () => {
  const lista = [...doKupienia().map(p => p.nazwa), ...dane.dopiski.filter(d => !d.kupione).map(d => d.nazwa)];
  if (!lista.length) return alert('Lista jest pusta.');
  const tekst = 'Lista zakupów:\n' + lista.map(n => '• ' + n).join('\n');
  if (navigator.share){
    try{ await navigator.share({ text: tekst }); return; }catch(e){ /* zamknięte przez użytkownika */ }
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
  return t.trim();
}

function zbudujPytanie(naTydzien){
  const unikac = dane.produkty.filter(p => p.dieta === 'unikac').map(p => p.nazwa);
  return (naTydzien
      ? 'Ułóż nam plan posiłków na tydzień (śniadanie, obiad, kolacja + 2 przekąski dziennie).\n'
      : 'Podpowiedz, co dziś ugotować z tego, co mamy w domu.\n') +
    '\nJemy dietę lekkostrawną, łagodną dla woreczka żółciowego. Oto nasze zasady:\n\n' +
    dane.zasady.trim() +
    '\n\n--- CO MAMY W DOMU ---\n' + spisDomu() +
    (unikac.length ? '\n\nTego mamy, ale mamy unikać: ' + unikac.join(', ') : '') +
    (naTydzien
      ? '\n\nNa koniec dopisz listę zakupów: czego brakuje, żeby zrobić ten plan.'
      : '\n\nZaproponuj 3 pomysły i napisz krótko, jak je przygotować. Bez smażenia.');
}

async function doSchowka(tekst, komunikat){
  try{
    await navigator.clipboard.writeText(tekst);
    if (komunikat) alert(komunikat);
    return true;
  }catch(e){
    return false;
  }
}

function pokazPytanie(naTydzien){
  $('#pytanie-tekst').value = zbudujPytanie(naTydzien);
  $('#okno-pytanie').classList.add('akt');
}
$('#btn-pytanie').onclick         = () => pokazPytanie(false);
$('#btn-pytanie-tydzien').onclick = () => pokazPytanie(true);
$('#pytanie-zamknij').onclick     = () => $('#okno-pytanie').classList.remove('akt');

$('#pytanie-kopiuj').onclick = async () => {
  const pole = $('#pytanie-tekst');
  const ok = await doSchowka(pole.value, null);
  if (!ok){ pole.select(); alert('Zaznaczyłem tekst — skopiuj go ręcznie (przytrzymaj → Kopiuj).'); return; }
  window.open('https://claude.ai/new', '_blank', 'noopener');
};

/* ---------------- dieta ---------------- */

$('#zasady').value = dane.zasady;
$('#btn-zasady').onclick = () => {
  dane.zasady = $('#zasady').value;
  zapisz();
  alert('Zasady zapisane. Będą dołączane do każdego pytania o posiłek.');
};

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
      const wczytane = JSON.parse(czytnik.result);
      if (!Array.isArray(wczytane.produkty)) throw new Error('zły plik');
      if (!confirm('Zastąpić obecne dane tymi z pliku?')) return;
      dane = { dopiski: [], zasady: ZASADY_STARTOWE, ...wczytane };
      zapisz();
      $('#zasady').value = dane.zasady;
      rysujSpizarnie(); rysujZakupy();
      alert('Wczytane: ' + dane.produkty.length + ' produktów.');
    }catch(err){
      alert('To nie wygląda na kopię ze Spiżarni.');
    }
  };
  czytnik.readAsText(f);
  e.target.value = '';
};

/* ---------------- zamykanie okien tłem ---------------- */

$$('.okno').forEach(o => o.onclick = (e) => { if (e.target === o) o.classList.remove('akt'); });

/* ---------------- start ---------------- */

history.scrollRestoration = 'manual';
rysujSpizarnie();
