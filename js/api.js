/* =====================================================================
 * api.js — Klien REST API GAS (pola gas-scale-turbo2)
 *  • POST text/plain (tanpa preflight CORS) · token di BODY, bukan URL
 *  • Batcher: baca dalam 10 ms digabung jadi 1 panggilan 'batch' (≤10)
 *  • Data: cache SWR (segar 30 dtk, basi tetap ditampilkan sambil
 *    memuat ulang), dedupe permintaan, epoch invalidasi setelah tulis
 *  • _sesudah: tulis + baca ulang dalam 1 perjalanan server
 *  • nq: server punya antrean notifikasi → kuras diam-diam
 *  • Sesi + boot disimpan lokal → F5 langsung tampil tanpa menunggu
 * ===================================================================== */
(function () {
  var CFG = window.APP_CONFIG || {};
  var URL_API = String(CFG.GAS_API_URL || '');
  var DEMO = CFG.DEMO === true || (CFG.DEMO !== false && (!URL_API || /GANTI|XXXX/.test(URL_API)));
  var KUNCI_SESI = 'yth_sesi', KUNCI_BOOT = 'yth_boot_', KUNCI_CACHE = 'yth_c_';

  function ApiError(code, message, fields) { var e = new Error(message || 'Terjadi kesalahan.'); e.code = code || 'SERVER'; e.fields = fields || null; return e; }

  /* ---------------- Sesi ---------------- */
  var Sesi = {
    data: null,
    muat: function () { try { this.data = JSON.parse(localStorage.getItem(KUNCI_SESI) || 'null'); } catch (e) { this.data = null; } if (this.data && this.data.exp && this.data.exp < Date.now()) this.hapus(); return this.data; },
    simpan: function (token, me) { this.data = { token: token, me: me, exp: Date.now() + 12 * 3600e3 }; localStorage.setItem(KUNCI_SESI, JSON.stringify(this.data)); },
    token: function () { return this.data ? this.data.token : ''; },
    me: function () { return this.data ? this.data.me : null; },
    perbaruiToken: function (t) { if (this.data && t) { this.data.token = t; this.data.exp = Date.now() + 12 * 3600e3; localStorage.setItem(KUNCI_SESI, JSON.stringify(this.data)); } },
    perbaruiMe: function (me) { if (this.data) { this.data.me = me; localStorage.setItem(KUNCI_SESI, JSON.stringify(this.data)); } },
    hapus: function () { var id = this.data && this.data.me && this.data.me.id; this.data = null; localStorage.removeItem(KUNCI_SESI); if (id) localStorage.removeItem(KUNCI_BOOT + id); Data.reset(); },
    boot: function () { var me = this.me(); if (!me) return null; try { return JSON.parse(localStorage.getItem(KUNCI_BOOT + me.id) || 'null'); } catch (e) { return null; } },
    simpanBoot: function (b) { var me = this.me(); if (me && b) try { localStorage.setItem(KUNCI_BOOT + me.id, JSON.stringify(b)); } catch (e) { } }
  };

  /* ---------------- Transport ---------------- */
  var onAuthHabis = function () { }, onSibuk = function () { };
  function kirimMentah(body) {
    if (DEMO) return window.DemoServer.post(body);
    var ctrl = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ctrl) ctrl.abort(); }, 45000);
    return fetch(URL_API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { clearTimeout(t); if (!r.ok) throw ApiError('NETWORK', 'Server merespons ' + r.status + '.'); return r.json(); })
      .catch(function (e) { clearTimeout(t); if (e.code) throw e; throw ApiError('NETWORK', navigator.onLine === false ? 'Anda sedang offline.' : 'Gagal terhubung ke server. Periksa koneksi.'); });
  }
  var _kuras = null;
  function olahMeta(res) {
    if (res && res.tokenBaru) Sesi.perbaruiToken(res.tokenBaru);
    if (res && res.nq && Sesi.token() && !_kuras) {                 // ada antrean notifikasi → kuras di latar
      _kuras = setTimeout(function () { _kuras = null; kirimMentah({ action: 'notif.kuras', token: Sesi.token(), payload: {} }).catch(function () { }); }, 400);
    }
  }
  function cekGalat(res) {
    if (res && res.ok) return res;
    var er = (res && res.error) || {};
    if (er.code === 'AUTH_REQUIRED') { onAuthHabis(er.message); }
    throw ApiError(er.code, er.message, er.fields);
  }
  /** Kirim satu aksi, coba ulang otomatis bila SERVER_BUSY / jaringan (hanya baca, atau tulis bila sibuk). */
  function kirim(action, payload, tulis, coba) {
    coba = coba || 0;
    return kirimMentah({ action: action, token: Sesi.token(), payload: payload || {} }).then(function (res) {
      olahMeta(res);
      if (res && !res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 3) { onSibuk(); return tunda(600 * (coba + 1)).then(function () { return kirim(action, payload, tulis, coba + 1); }); }
      return cekGalat(res);
    }, function (e) {
      if (!tulis && e.code === 'NETWORK' && coba < 2 && navigator.onLine !== false) return tunda(800 * (coba + 1)).then(function () { return kirim(action, payload, tulis, coba + 1); });
      throw e;
    });
  }
  function tunda(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* ---------------- Batcher baca ---------------- */
  var antre = [], timer = null;
  function baca(action, payload) {
    return new Promise(function (ok, gagal) {
      antre.push({ action: action, payload: payload || {}, ok: ok, gagal: gagal });
      if (!timer) timer = setTimeout(kosongkan, 10);
    });
  }
  function kosongkan() {
    timer = null;
    var kelompok = antre.splice(0, antre.length);
    while (kelompok.length) {
      var potong = kelompok.splice(0, 10);
      if (potong.length === 1) { (function (c) { kirim(c.action, c.payload).then(function (r) { c.ok(r); }, c.gagal); })(potong[0]); continue; }
      (function (calls) {
        kirimMentah({ action: 'batch', token: Sesi.token(), payload: { calls: calls.map(function (c) { return { action: c.action, payload: c.payload }; }) } }).then(function (res) {
          olahMeta(res);
          if (!res || !res.ok) { calls.forEach(function (c) { kirim(c.action, c.payload).then(c.ok, c.gagal); }); return; }
          res.data.forEach(function (r, i) {
            var c = calls[i]; olahMeta(r);
            if (r && !r.ok && r.error && r.error.code === 'SERVER_BUSY') { kirim(c.action, c.payload).then(c.ok, c.gagal); return; }
            try { c.ok(cekGalat(r)); } catch (e) { c.gagal(e); }
          });
        }, function (e) { calls.forEach(function (c) { c.gagal(e); }); });
      })(potong);
    }
  }

  /* ---------------- Data: cache SWR + dedupe + epoch ---------------- */
  var SEGAR_MS = 30000;
  var Data = {
    mem: {}, jalan: {}, epoch: 0, pendengar: {},
    kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
    reset: function () { this.mem = {}; this.jalan = {}; this.epoch++; try { Object.keys(sessionStorage).forEach(function (k) { if (k.indexOf(KUNCI_CACHE) === 0) sessionStorage.removeItem(k); }); } catch (e) { } },
    baca: function (k) {
      var m = this.mem[k];
      if (!m) { try { m = JSON.parse(sessionStorage.getItem(KUNCI_CACHE + k) || 'null'); if (m) { m.ep = -1; this.mem[k] = m; } } catch (e) { m = null; } }
      return m;
    },
    taruh: function (k, data, ep) {
      var m = this.mem[k] = { d: data, t: Date.now(), ep: ep === undefined ? this.epoch : ep };
      try { var s = JSON.stringify(m); if (s.length < 400000) sessionStorage.setItem(KUNCI_CACHE + k, s); } catch (e) { }
      (this.pendengar[k] || []).forEach(function (fn) { try { fn(data); } catch (e) { } });
    },
    segar: function (m) { return m && m.ep === this.epoch && Date.now() - m.t < SEGAR_MS; },
    /** Ambil (Promise). Bila ada cache segar → langsung. */
    ambil: function (a, p, opsi) {
      opsi = opsi || {};
      var k = this.kunci(a, p), m = this.baca(k), self = this;
      if (!opsi.paksa && this.segar(m)) return Promise.resolve(m.d);
      if (this.jalan[k]) return this.jalan[k];
      var ep = this.epoch;
      var pr = this.jalan[k] = baca(a, p).then(function (r) { delete self.jalan[k]; if (ep === self.epoch || !self.mem[k] || self.mem[k].ep !== self.epoch) self.taruh(k, r.data, ep); return r.data; },
        function (e) { delete self.jalan[k]; throw e; });
      return pr;
    },
    /** SWR: panggil cb(data, basi) segera dari cache bila ada, lalu cb lagi saat data baru tiba. */
    lihat: function (a, p, cb, gagal) {
      var k = this.kunci(a, p), m = this.baca(k), self = this, sudah = false;
      if (m) { sudah = true; cb(m.d, !this.segar(m)); if (this.segar(m)) return; }
      this.ambil(a, p, { paksa: !!m }).then(function (d) { if (!m || JSON.stringify(m.d) !== JSON.stringify(d)) cb(d, false); else if (sudah) cb(d, false, true); },
        function (e) { if (gagal) gagal(e, sudah); });
    },
    /** Prefetch diam-diam (diabaikan bila sudah segar) */
    prefetch: function (daftar) {
      var self = this;
      (daftar || []).forEach(function (x) { var k = self.kunci(x[0], x[1]); if (!self.segar(self.baca(k)) && !self.jalan[k]) self.ambil(x[0], x[1]).catch(function () { }); });
    },
    /** Tulis + (opsional) baca ulang dalam 1 perjalanan. Semua cache lain jadi basi. */
    tulis: function (a, p, sesudah) {
      var self = this, body = Object.assign({}, p || {});
      if (sesudah && sesudah.length) body._sesudah = sesudah;
      return kirim(a, body, true).then(function (res) {
        self.epoch++;
        if (sesudah && res.sesudah) res.sesudah.forEach(function (r, i) { if (r && r.ok) { olahMeta(r); self.taruh(self.kunci(sesudah[i][0], sesudah[i][1]), r.data); } });
        return res;
      });
    },
    dengar: function (a, p, fn) { var k = this.kunci(a, p); (this.pendengar[k] = this.pendengar[k] || []).push(fn); var self = this; return function () { self.pendengar[k] = (self.pendengar[k] || []).filter(function (f) { return f !== fn; }); }; }
  };

  /** Hangatkan server (GET ringan, tanpa token) — memicu muat tabel ke cache sebelum login. */
  function hangatkan(lingkup) {
    if (DEMO || !URL_API) return;
    try { fetch(URL_API + '?w=' + encodeURIComponent(lingkup || 'app'), { method: 'GET', mode: 'no-cors', cache: 'no-store' }).catch(function () { }); } catch (e) { }
  }

  window.API = {
    DEMO: DEMO, URL: URL_API, Error: ApiError, Sesi: Sesi, Data: Data, hangatkan: hangatkan,
    /** panggil langsung (tanpa cache). Mengembalikan objek respons {ok,data,message,...} */
    panggil: function (a, p, tulis) { return kirim(a, p, tulis); },
    onAuthHabis: function (fn) { onAuthHabis = fn; }, onSibuk: function (fn) { onSibuk = fn; }
  };
})();
