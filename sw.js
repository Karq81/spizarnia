/* Service worker Spizarni.

   Zasada: NAJPIERW SIEC, cache tylko jako zapasowe wyjscie. Odwrotnie
   byloby wygodniej, ale telefon potrafilby tygodniami pokazywac stara
   wersje aplikacji, a tu co chwile cos sie zmienia.

   Dzieki temu aplikacja da sie zainstalowac na pulpicie i otwiera sie
   bez paska przegladarki, a gdy w sklepie padnie zasieg - pokaze
   ostatnia wersje zamiast bledu. */

const CACHE = 'spizarnia-v1';
const PODSTAWA = [
  './', './index.html', './app.js', './config.js',
  './przepisy.json', './sklep.json', './trwalosc.json',
  './manifest.json', './ikony/ikona-192.png', './ikony/ikona-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PODSTAWA)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  // Do Supabase nie mieszamy sie w ogole - dane maja isc na zywo.
  if (!req.url.startsWith(self.location.origin)) return;

  e.respondWith(
    fetch(req)
      .then(odp => {
        if (odp && odp.ok){
          const kopia = odp.clone();
          caches.open(CACHE).then(c => c.put(req, kopia));
        }
        return odp;
      })
      .catch(() => caches.match(req).then(x => x || caches.match('./index.html')))
  );
});
