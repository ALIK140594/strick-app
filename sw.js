/*
 * sw.js - Offline-Datei (Service Worker) der Strick-App.
 * Legt beim ersten Laden alle Dateien der App auf dem Geraet ab, damit sie
 * ohne Internet startet. Bei jeder neuen Fassung FASSUNG erhoehen (gleich
 * wie in app.js) und neue Dateien in DATEIEN eintragen; das Testskript
 * prueft beides.
 */
var FASSUNG = '1.1';
var ABLAGE = 'strick-app-' + FASSUNG;
var DATEIEN = [
  './',
  'index.html',
  'stil.css',
  'rechnen.js',
  'tabellen.js',
  'speicher.js',
  'app.js',
  'manifest.webmanifest',
  'symbole/symbol-180.png',
  'symbole/symbol-192.png',
  'symbole/symbol-512.png'
];

self.addEventListener('install', function (ereignis) {
  ereignis.waitUntil(
    caches.open(ABLAGE).then(function (ablage) {
      // cache: 'reload' holt frische Dateien am Zwischenspeicher des Browsers vorbei
      return ablage.addAll(DATEIEN.map(function (d) {
        return new Request(d, { cache: 'reload' });
      }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (ereignis) {
  ereignis.waitUntil(
    caches.keys().then(function (namen) {
      return Promise.all(namen.filter(function (n) {
        return n.indexOf('strick-app-') === 0 && n !== ABLAGE;
      }).map(function (n) {
        return caches.delete(n);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (ereignis) {
  if (ereignis.request.method !== 'GET') return;
  ereignis.respondWith(
    caches.open(ABLAGE).then(function (ablage) {
      return ablage.match(ereignis.request, { ignoreSearch: true }).then(function (treffer) {
        return treffer || fetch(ereignis.request);
      });
    })
  );
});
