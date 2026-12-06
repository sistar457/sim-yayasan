/* =====================================================================
 * sw.js — Service Worker PWA
 * • Aset aplikasi: stale-while-revalidate (buka instan, diperbarui di latar)
 * • API Google Apps Script: TIDAK PERNAH di-cache (selalu ke jaringan)
 * • Font Google: cache-first
 * Versi dinaikkan otomatis oleh build.ps1.
 * ===================================================================== */
var VERSI = 'yth-202612062326';
var ASET = ['./', './index.html', './manifest.json', './css/app.css', './js/config.js', './js/api.js', './js/ui.js', './js/app.js',
  './js/hal-umum.js', './js/hal-dashboard.js', './js/hal-lembaga.js', './js/hal-surat.js', './js/hal-absensi.js', './js/hal-keuangan.js',
  './js/hal-laporan.js', './js/hal-wa.js', './js/hal-pengaturan.js', './img/logo.png', './img/icon-192.png', './img/icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSI).then(function (c) { return c.addAll(ASET); }).catch(function () { }));
  self.skipWaiting();
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x !== VERSI; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (/script\.google(usercontent)?\.com$/.test(url.hostname)) return;          // API: langsung jaringan
  if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.open(VERSI + '-font').then(function (c) { return c.match(req).then(function (r) { return r || fetch(req).then(function (n) { c.put(req, n.clone()); return n; }); }); }));
    return;
  }
  if (url.origin !== location.origin) return;
  e.respondWith(caches.open(VERSI).then(function (c) {
    return c.match(req, { ignoreSearch: true }).then(function (lama) {
      var baru = fetch(req).then(function (n) { if (n && n.ok) c.put(req, n.clone()); return n; }).catch(function () { return lama || (req.mode === 'navigate' ? c.match('./index.html') : undefined); });
      return lama || baru;
    });
  }));
});
