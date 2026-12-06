/* =====================================================================
 * app.js — Shell aplikasi, router hash, boot instan, navigasi per peran
 *  • Boot tunggal: sesi + data boot tersimpan lokal → F5 langsung tampil,
 *    lalu diperbarui di latar (SWR).
 *  • Router dengan nomor urut: render halaman lama yang terlambat diabaikan.
 *  • Prefetch: saat idle + saat kursor/jari menyentuh menu (niat).
 * ===================================================================== */
(function () {
  var $ = UI.$, $$ = UI.$$, esc = UI.esc, ikon = UI.ikon;
  var Hal = window.Hal = window.Hal || {};
  var PUBLIK = { login: 1, verifikasi: 1 };
  var App = window.App = { boot: null, seq: 0, rute: null, q: {} };

  /* ---------------- Utilitas rute ---------------- */
  function urai() {
    var h = (location.hash || '').replace(/^#\/?/, ''), i = h.indexOf('?'), id = (i >= 0 ? h.slice(0, i) : h) || 'dashboard', q = {};
    if (i >= 0) h.slice(i + 1).split('&').forEach(function (kv) { if (!kv) return; var p = kv.split('='); q[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || '').replace(/\+/g, ' ')); });
    return { id: id, q: q };
  }
  App.go = function (h) { if (location.hash === h) ruteUlang(); else location.hash = h; };
  App.setQ = function (q, ganti) {
    var s = Object.keys(q).filter(function (k) { return q[k] !== '' && q[k] != null; }).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(q[k]); }).join('&');
    var h = '#/' + App.rute + (s ? '?' + s : '');
    if (ganti !== false) history.replaceState(null, '', h); App.q = q;
  };
  App.peran = function () { var m = API.Sesi.me(); return m ? m.peran : ''; };
  App.yayasan = function () { return ['superadmin', 'ketua', 'bendahara_yayasan'].indexOf(App.peran()) >= 0; };
  App.punya = function (id) { return !!(App.boot && App.boot.menu.some(function (m) { return m.id === id; })); };
  App.lembaga = function () { return (App.boot && App.boot.lembaga) || []; };
  App.namaL = function (id) { var l = App.lembaga().filter(function (x) { return x.id === id; })[0]; return l ? (l.singkatan || l.nama) : '-'; };
  App.opsiLembaga = function (pilih, semua) { return UI.opsi(App.lembaga().map(function (l) { return { v: l.id, l: l.nama }; }), pilih, semua === false ? undefined : (semua || 'Semua lembaga')); };

  /* ---------------- Progres global ---------------- */
  var nJalan = 0, prog = null;
  App.mulai = function () { nJalan++; prog = prog || $('.prog'); if (prog) { prog.classList.add('on'); prog.style.width = '35%'; setTimeout(function () { if (nJalan && prog) prog.style.width = '75%'; }, 300); } };
  App.selesai = function () { nJalan = Math.max(0, nJalan - 1); if (!nJalan && prog) { prog.style.width = '100%'; setTimeout(function () { if (!nJalan) { prog.classList.remove('on'); prog.style.width = '0'; } }, 220); } };

  /* ---------------- Konteks halaman ---------------- */
  function buatCtx(el, q, seq) {
    var ctx = {
      el: el, q: q, seq: seq,
      basi: function () { return seq !== App.seq; },
      /** SWR: cb(data, basi) dipanggil dari cache (instan) lalu data segar. */
      lihat: function (a, p, cb, opsi) {
        var adaCache = false; App.mulai();
        API.Data.lihat(a, p, function (d, stale, sama) {
          if (ctx.basi()) return;
          if (stale === false || sama) App.selesai();
          adaCache = true; if (!sama) cb(d, stale);
        }, function (e, sudah) {
          App.selesai(); if (ctx.basi()) return;
          if (!sudah && !adaCache) { if (opsi && opsi.gagal) opsi.gagal(e); else el.innerHTML = kartuGagal(e); UI.$('[data-ulang]', el) && (UI.$('[data-ulang]', el).onclick = function () { ruteUlang(); }); }
          else UI.toast('Gagal memperbarui: ' + e.message, 'warn');
        });
      },
      /** Tulis + baca ulang. Tampilkan pesan server. Kembalikan respons. */
      tulis: function (a, p, sesudah, diam) {
        App.mulai();
        return API.Data.tulis(a, p, sesudah).then(function (r) { App.selesai(); if (r.message && !diam) UI.toast(r.message); App.segarkanBoot(); return r; },
          function (e) { App.selesai(); throw e; });
      }
    };
    return ctx;
  }
  function kartuGagal(e) {
    return '<div class="card empty">' + ikon(e.code === 'FORBIDDEN' ? 'lock' : e.code === 'NETWORK' ? 'wifi_off' : 'error') + '<b>' + esc(e.message) + '</b><br><button class="btn soft mt" data-ulang>' + ikon('refresh') + 'Coba lagi</button></div>';
  }

  /* ---------------- Router ---------------- */
  function ruteUlang() {
    var r = urai(), sesi = API.Sesi.me();
    if (!sesi && !PUBLIK[r.id]) { if (r.id !== 'login') { history.replaceState(null, '', '#/login'); r = { id: 'login', q: {} }; } }
    if (sesi && r.id === 'login') { history.replaceState(null, '', '#/dashboard'); r = { id: 'dashboard', q: {} }; }
    App.seq++; App.rute = r.id; App.q = r.q;
    var hal = Hal[r.id];
    if (PUBLIK[r.id] || !sesi) { document.body.classList.remove('punya-shell'); var root = $('#app'); root.innerHTML = '<div id="page"></div>'; hal.render(buatCtx($('#page'), r.q, App.seq)); return; }
    if (!App.boot) return;                                                  // menunggu boot pertama
    if (!$('.shell')) gambarShell();
    if (!hal || (r.id !== 'notifikasi' && r.id !== 'profil' && !App.punya(r.id))) { hal = Hal['404']; }
    $$('.nav-i, .bnav [data-r]').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-r') === r.id); });
    $('#judul').textContent = hal.judul || ''; $('#sub').textContent = typeof hal.sub === 'function' ? hal.sub() : (hal.sub || '');
    document.title = (hal.judul ? hal.judul + ' · ' : '') + ((App.boot.branding && App.boot.branding.nama_pendek) || 'Yayasan');
    var page = $('#page'); page.innerHTML = ''; page.className = 'page page-enter'; void page.offsetWidth;
    window.scrollTo(0, 0);
    try { hal.render(buatCtx(page, r.q, App.seq)); } catch (e) { console.error(e); page.innerHTML = kartuGagal(e); }
  }
  App.ulang = ruteUlang;
  window.addEventListener('hashchange', ruteUlang);

  /* ---------------- Shell ---------------- */
  var BNAV = {
    superadmin: ['dashboard', 'lembaga', 'surat'], ketua: ['dashboard', 'keuangan', 'laporan'], bendahara_yayasan: ['dashboard', 'keuangan', 'mutasi'],
    kepsek: ['dashboard', 'keuangan', 'absensi'], bendahara_lembaga: ['dashboard', 'keuangan', 'mutasi'], guru: ['dashboard', 'absensi', 'surat']
  };
  var LABEL_PENDEK = { dashboard: 'Beranda', lembaga: 'Lembaga', surat: 'Surat', absensi: 'Absensi', keuangan: 'Keuangan', mutasi: 'Mutasi', laporan: 'Laporan', wa: 'WhatsApp', crm: 'CRM', pengaturan: 'Atur' };
  function gambarShell() {
    var b = App.boot, me = b.me, br = b.branding || {}, logo = br.logo_url || 'img/logo.png';
    document.body.classList.add('punya-shell');
    var bn = (BNAV[me.peran] || ['dashboard']).filter(App.punya);
    $('#app').innerHTML =
      '<div class="prog"></div><div class="shell"><aside class="side"><a class="brand" href="#/dashboard"><img src="' + esc(logo) + '" alt="Logo" data-logo><div><b data-nama>' + esc(br.nama_pendek || 'Tarbiyatul Huda') + '</b><small>Sistem Manajemen Yayasan</small></div></a>' +
      b.menu.map(function (m) { return '<a class="nav-i" href="#/' + m.id + '" data-r="' + m.id + '">' + ikon(m.ikon) + '<span class="lbl">' + esc(m.label) + '</span><span class="bdg hide" data-bdg="' + m.id + '"></span></a>'; }).join('') +
      '<div class="side-cta"><b>Transparansi Dana, Amanah untuk Umat</b><p>Setiap rupiah tercatat, terverifikasi, dan dapat dipertanggungjawabkan.</p></div></aside>' +
      '<div class="main"><header class="top"><img class="top-logo" src="' + esc(logo) + '" alt="" data-logo><div class="ell"><h1 id="judul" class="ell"></h1><div class="sub" id="sub"></div></div><span class="sp"></span>' +
      (API.DEMO ? '<span class="st st-wait" title="Data contoh di peramban ini">MODE DEMO</span>'
        : b.cfg && b.cfg.demo ? (me.peran === 'superadmin'
          ? '<a class="st st-wait" href="#/pengaturan?tab=demo" title="Data contoh untuk uji coba aktif. Klik untuk mengatur/menonaktifkan.">MODE DEMO</a>'
          : '<span class="st st-wait" title="Aplikasi sedang dalam mode uji coba dengan data contoh">MODE DEMO</span>') : '') +
      '<button class="ibtn" id="btnNotif" aria-label="Notifikasi">' + ikon('notifications') + '<span class="bdg hide" data-bdg="notif"></span></button>' +
      '<div class="me-box" id="btnMe"><span class="ava">' + esc(UI.inisial(me.nama)) + '</span><div><b>' + esc(me.nama) + '</b><small>' + esc(me.labelPeran) + (me.id_lembaga ? ' · ' + esc(App.namaL(me.id_lembaga)) : '') + '</small></div></div></header>' +
      '<main class="page" id="page"></main></div>' +
      '<nav class="bnav">' + [bn[0], bn[1], null, bn[2], 'lainnya'].map(function (id) {
        if (id === null) return '<span class="slot-fab"></span>';
        if (id === 'lainnya') return '<button data-lainnya>' + ikon('menu') + '<span>Lainnya</span></button>';
        if (!id) return '<span></span>';
        var m = b.menu.filter(function (x) { return x.id === id; })[0];
        return '<a href="#/' + id + '" data-r="' + id + '">' + ikon(m.ikon) + '<span>' + LABEL_PENDEK[id] + '</span><span class="bdg hide" data-bdg="' + id + '"></span></a>';
      }).join('') + '</nav><button class="fab" aria-label="Aksi cepat">' + ikon('add') + '</button></div><div class="offline">' + ikon('wifi_off') + ' Anda sedang offline</div>';
    $('#btnNotif').onclick = function () { App.go('#/notifikasi'); };
    $('#btnMe').onclick = function (e) { menuSaya(e.currentTarget); };
    $('.fab').onclick = function () { lembarAksi(); };
    $('[data-lainnya]').onclick = function () { lembarLainnya(); };
    $$('.nav-i, .bnav a').forEach(function (a) {
      var pf = function () { var h = Hal[a.getAttribute('data-r')]; if (h && h.pre) API.Data.prefetch(h.pre({})); };
      a.addEventListener('mouseenter', pf); a.addEventListener('touchstart', pf, { passive: true });
    });
    pasangBadge();
  }
  function pasangBadge() {
    var bd = (App.boot && App.boot.badge) || {};
    $$('[data-bdg]').forEach(function (el) { var n = bd[el.getAttribute('data-bdg')] || 0; el.textContent = n > 99 ? '99+' : n; el.classList.toggle('hide', !n); });
  }
  function terapkanBoot(b) {
    var lama = App.boot; App.boot = b; API.Sesi.simpanBoot(b);
    if (b.me) API.Sesi.perbaruiMe(b.me);
    if (!$('.shell')) return;
    var gantiMenu = !lama || JSON.stringify(lama.menu) !== JSON.stringify(b.menu) || JSON.stringify(lama.branding) !== JSON.stringify(b.branding) || lama.me.nama !== b.me.nama;
    if (gantiMenu) { gambarShell(); ruteUlang(); } else pasangBadge();
  }
  var tBoot = null;
  App.segarkanBoot = function (segera) {
    clearTimeout(tBoot);
    tBoot = setTimeout(function () { API.Data.ambil('auth.boot', {}, { paksa: true }).then(terapkanBoot, function () { }); }, segera ? 0 : 1200);
  };

  /* ---------------- Aksi cepat (FAB / dashboard) ---------------- */
  App.aksiCepat = function () {
    var p = App.peran(), A = [];
    var t = function (ikn, label, href, warna) { A.push({ ikon: ikn, label: label, href: href, warna: warna || '' }); };
    if (p === 'guru') { t('fingerprint', 'Absen Sekarang', '#/absensi'); t('sick', 'Ajukan Izin/Sakit', '#/absensi?izin=1', 'blu'); t('description', 'Surat Saya', '#/surat', 'pur'); t('person', 'Profil', '#/profil', 'ora'); }
    if (p === 'superadmin') { t('person_add', 'Tambah Guru', '#/lembaga?tab=guru&baru=1'); t('workspace_premium', 'Buat SK', '#/surat?tab=sk&baru=1', 'pur'); t('history_edu', 'Surat Mengajar', '#/surat?tab=sm&baru=1', 'blu'); t('manage_accounts', 'Tambah Pengguna', '#/lembaga?tab=pengguna&baru=1', 'ora'); t('campaign', 'Blast WA', '#/wa?baru=1', 'blu'); }
    if (p === 'ketua') { t('fact_check', 'Pantau Audit', '#/keuangan?status=Menunggu', 'ora'); t('bar_chart', 'Laporan', '#/laporan'); t('swap_horiz', 'Mutasi Dana', '#/mutasi', 'blu'); t('location_on', 'Kehadiran', '#/absensi', 'pur'); t('contacts', 'CRM Kontak', '#/crm'); }
    if (p === 'bendahara_yayasan') { t('fact_check', 'Audit Transaksi', '#/keuangan?status=Menunggu', 'ora'); t('rp', 'Catat Kas', '#/mutasi?tab=kas&baru=1'); t('outbox', 'Cairkan Dana', '#/mutasi?tab=cair&baru=1', 'blu'); t('move_to_inbox', 'Konfirmasi Setoran', '#/mutasi?tab=setor', 'pur'); t('bar_chart', 'Laporan', '#/laporan'); }
    if (p === 'kepsek' || p === 'bendahara_lembaga') { t('add_card', 'Catat Pemasukan', '#/keuangan?baru=masuk'); t('payments', 'Catat Pengeluaran', '#/keuangan?baru=keluar', 'ora'); t('outbox', 'Setor ke Yayasan', '#/mutasi?baru=1', 'blu'); if (p === 'kepsek') t('history_edu', 'Surat Mengajar', '#/surat?tab=sm&baru=1', 'pur'); t('bar_chart', 'Laporan', '#/laporan', 'pur'); }
    return A;
  };
  function lembarAksi() {
    var A = App.aksiCepat();
    var m = UI.modal({ judul: 'Aksi Cepat', ikon: 'bolt', isi: '<div class="qa" style="grid-template-columns:repeat(3,1fr)">' + A.map(function (a) { return '<a href="' + a.href + '" data-tutup><span class="tile ' + a.warna + '">' + ikon(a.ikon) + '</span>' + esc(a.label) + '</a>'; }).join('') + '</div>' });
    $$('[data-tutup]', m.el).forEach(function (a) { a.addEventListener('click', function () { m.tutup(); }); });
  }
  function lembarLainnya() {
    var b = App.boot;
    var m = UI.modal({ judul: 'Menu', ikon: 'apps', isi: '<div class="col">' + b.menu.map(function (x) { return '<a class="nav-i' + (App.rute === x.id ? ' on' : '') + '" href="#/' + x.id + '" data-tutup>' + ikon(x.ikon) + '<span>' + esc(x.label) + '</span><span class="bdg hide" data-bdg="' + x.id + '"></span></a>'; }).join('') +
      '<a class="nav-i" href="#/notifikasi" data-tutup>' + ikon('notifications') + '<span>Notifikasi</span></a><a class="nav-i" href="#/profil" data-tutup>' + ikon('account_circle') + '<span>Profil & Keamanan</span></a>' +
      '<button class="nav-i" style="border:0;background:none;cursor:pointer;width:100%" data-keluar>' + ikon('logout') + '<span>Keluar</span></button></div>' });
    $$('[data-tutup]', m.el).forEach(function (a) { a.addEventListener('click', function () { m.tutup(); }); });
    $('[data-keluar]', m.el).onclick = function () { m.tutup(); App.keluar(); };
    pasangBadge();
  }
  function menuSaya(anchor) {
    var gelap = document.documentElement.getAttribute('data-tema') === 'gelap';
    UI.menuPop(anchor, [
      { ikon: 'account_circle', label: 'Profil & Keamanan', aksi: function () { App.go('#/profil'); } },
      { ikon: gelap ? 'light_mode' : 'dark_mode', label: gelap ? 'Tema terang' : 'Tema gelap', aksi: function () { App.tema(gelap ? 'terang' : 'gelap'); } },
      App.pasang ? { ikon: 'install_mobile', label: 'Pasang aplikasi', aksi: function () { App.pasang.prompt(); App.pasang = null; } } : null,
      { ikon: 'logout', label: 'Keluar', bahaya: true, aksi: App.keluar }
    ]);
  }
  App.tema = function (t) { if (t === 'gelap') document.documentElement.setAttribute('data-tema', 'gelap'); else document.documentElement.removeAttribute('data-tema'); localStorage.setItem('yth_tema', t); };
  App.keluar = function () { API.Sesi.hapus(); App.boot = null; location.hash = '#/login'; ruteUlang(); };

  /* ---------------- Masuk & boot ---------------- */
  /** Dipanggil halaman login setelah sukses: boot & dashboard sudah ikut terbaca (_sesudah). */
  App.masuk = function (token, me, boot) {
    API.Sesi.simpan(token, me);
    App.boot = boot; API.Sesi.simpanBoot(boot);
    history.replaceState(null, '', '#/dashboard');
    $('#app').innerHTML = ''; ruteUlang();
    setTimeout(prefetchIdle, 600);
    if (boot.cfg && boot.cfg.wajibGanti) setTimeout(function () { Hal.profil.gantiSandi(true); }, 300);
    if (me.peran === 'superadmin') API.panggil('set.appUrl', { url: location.href.split('#')[0] }, true).catch(function () { });
  };
  function prefetchIdle() {
    if (!App.boot) return;
    var jalan = function () {
      var daftar = [];
      App.boot.menu.forEach(function (m) { var h = Hal[m.id]; if (h && h.pre && m.id !== App.rute) daftar = daftar.concat(h.pre({})); });
      API.Data.prefetch(daftar.slice(0, 10));
    };
    (window.requestIdleCallback || function (f) { setTimeout(f, 300); })(jalan);
  }
  function mulai() {
    API.onAuthHabis(function (msg) { if (!API.Sesi.me()) return; API.Sesi.hapus(); App.boot = null; UI.toast(msg || 'Sesi berakhir. Silakan masuk kembali.', 'warn'); location.hash = '#/login'; ruteUlang(); });
    API.onSibuk(function () { UI.toast('Server sibuk, mencoba ulang…', 'info', 1500); });
    if (localStorage.getItem('yth_tema') === 'gelap') App.tema('gelap');
    var sesi = API.Sesi.muat(), r = urai();
    if (sesi && !PUBLIK[r.id]) {
      var b = API.Sesi.boot();
      if (b) { App.boot = b; ruteUlang(); API.Data.ambil('auth.boot', {}, { paksa: true }).then(terapkanBoot, function () { }); setTimeout(prefetchIdle, 1200); }
      else {
        $('#app').innerHTML = '<div class="auth"><div class="col" style="align-items:center"><img src="img/logo.png" width="72" alt=""><span class="spin" style="width:22px;height:22px;border:3px solid var(--primary-mid);border-right-color:transparent;border-radius:50%;animation:putar .7s linear infinite"></span></div></div>';
        API.Data.ambil('auth.boot', {}).then(function (bb) { App.boot = bb; API.Sesi.simpanBoot(bb); $('#app').innerHTML = ''; ruteUlang(); setTimeout(prefetchIdle, 800); },
          function (e) { if (e.code === 'AUTH_REQUIRED') { API.Sesi.hapus(); App.boot = null; $('#app').innerHTML = ''; location.hash = '#/login'; ruteUlang(); return; } $('#app').innerHTML = '<div class="auth"><div class="card empty">' + ikon('wifi_off') + '<b>' + esc(e.message) + '</b><br><button class="btn mt" onclick="location.reload()">Muat ulang</button></div></div>'; });
      }
    } else ruteUlang();
    window.addEventListener('online', function () { var o = $('.offline'); if (o) o.classList.remove('on'); });
    window.addEventListener('offline', function () { var o = $('.offline'); if (o) o.classList.add('on'); });
    // segarkan badge saat tab kembali aktif
    document.addEventListener('visibilitychange', function () { if (!document.hidden && App.boot) App.segarkanBoot(true); });
  }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); App.pasang = e; });

  /* ---------------- Halaman kecil bawaan ---------------- */
  Hal['404'] = { judul: 'Tidak tersedia', render: function (ctx) { ctx.el.innerHTML = '<div class="card empty">' + ikon('lock') + '<b>Halaman tidak tersedia untuk peran Anda.</b><br><a class="btn soft mt" href="#/dashboard">Kembali ke Dashboard</a></div>'; } };

  /* ---------------- Start (muat modul demo bila perlu) ---------------- */
  function muatSkrip(daftar, selesai) {
    if (!daftar.length) return selesai();
    var s = document.createElement('script'); s.src = daftar[0]; s.onload = function () { muatSkrip(daftar.slice(1), selesai); };
    s.onerror = function () { document.body.innerHTML = '<p style="padding:20px">Gagal memuat ' + daftar[0] + '</p>'; };
    document.head.appendChild(s);
  }
  function siap() {
    if (API.DEMO) muatSkrip(['js/skema.js', 'js/logika-inti.js', 'js/logika-modul.js', 'js/logika-notif.js', 'js/data-contoh.js', 'js/demo.js'], mulai);
    else { API.hangatkan('app'); mulai(); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', siap); else siap();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') window.addEventListener('load', function () { navigator.serviceWorker.register('./sw.js').catch(function () { }); });
})();
