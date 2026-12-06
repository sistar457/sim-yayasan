/* =====================================================================
 * hal-umum.js — Login, Verifikasi dokumen publik, Notifikasi, Profil
 * ===================================================================== */
(function () {
  var Hal = window.Hal = window.Hal || {}, $ = UI.$, $$ = UI.$$, esc = UI.esc, ikon = UI.ikon, fld = UI.fld;

  function brand() { try { return JSON.parse(localStorage.getItem('yth_brand') || 'null'); } catch (e) { return null; } }
  function muatBrand(cb) {
    var b = brand(); if (b) cb(b);
    API.panggil('app.info', {}).then(function (r) { localStorage.setItem('yth_brand', JSON.stringify(r.data)); if (!b || JSON.stringify(b) !== JSON.stringify(r.data)) cb(r.data); }, function () { });
  }

  /* =========================== LOGIN =========================== */
  var AKUN_DEMO = [['admin@contoh.id', 'Super Admin'], ['ketua@contoh.id', 'Ketua'], ['bendahara@contoh.id', 'Bendahara Yayasan'], ['kepsek.paud@contoh.id', 'Kepsek PAUD'], ['bendahara.smp@contoh.id', 'Bendahara SMP'], ['guru1@contoh.id', 'Guru']];
  Hal.login = {
    render: function (ctx) {
      document.title = 'Masuk · Sistem Manajemen Yayasan';
      API.hangatkan('login');
      ctx.el.innerHTML = '<div class="auth"><div class="auth-box"><div class="auth-card"><div class="auth-head"><img src="img/logo.png" alt="Logo Yayasan" data-logo>' +
        '<small>Sistem Manajemen Yayasan</small><h1 data-nama>Yayasan Tarbiyatul Huda Al Muttaqien</h1><p class="mut sm" data-alamat>Pamijahan, Kabupaten Bogor</p></div>' +
        '<div class="auth-sambut"><h2>Selamat Datang</h2><p class="mut sm">Masuk untuk mengelola lembaga, surat tugas, absensi, dan keuangan.</p></div>' +
        '<form id="fLogin" class="col" novalidate>' +
        fld('Email', '<div class="in-ic">' + ikon('mail') + '<input name="email" type="email" autocomplete="username" placeholder="nama@yayasan.sch.id" required></div>', { wajib: true }) +
        fld('Kata Sandi', '<div class="in-ic">' + ikon('lock') + '<input name="sandi" type="password" autocomplete="current-password" placeholder="Masukkan kata sandi" required><button type="button" class="eye" aria-label="Tampilkan sandi">' + ikon('visibility') + '</button></div>', { wajib: true }) +
        '<button class="btn lg blk mt-s" type="submit"><span>Masuk</span>' + ikon('arrow_forward') + '</button></form>' +
        '<div class="demo-box"' + (API.DEMO ? '' : ' hidden') + ' data-demobox><b>' + ikon('science') + ' Mode demo</b> — ' + (API.DEMO ? 'data contoh tersimpan di peramban ini' : 'aplikasi berisi data contoh untuk uji coba') + '. Pilih akun (sandi <b>Contoh123</b>):<div class="chips">' +
          AKUN_DEMO.filter(function (a) { return API.DEMO || a[0] !== 'admin@contoh.id'; }).map(function (a) { return '<button type="button" class="chip" data-demo="' + a[0] + '">' + esc(a[1]) + '</button>'; }).join('') + '</div></div>' +
        '<div class="auth-foot"><span class="mut">Lupa sandi? Hubungi Sekretaris Yayasan</span><a href="#/verifikasi">' + ikon('verified_user') + ' Verifikasi Keaslian SK &amp; Surat Mengajar</a></div></div>' +
        '<p class="c mut xs mt">Mengelola PAUD, MI 1, MI 2, SMP Islam, dan MDT Tarbiyatul Huda</p></div></div>';
      muatBrand(function (b) {
        if (b.logo_url) $$('[data-logo]', ctx.el).forEach(function (i) { i.src = b.logo_url; });
        if (b.nama) $('[data-nama]', ctx.el).textContent = b.nama; if (b.alamat) $('[data-alamat]', ctx.el).textContent = b.alamat;
        var kotak = $('[data-demobox]', ctx.el); if (kotak && !API.DEMO) kotak.hidden = !b.demo;   // mode demo server (diatur Super Admin)
      });
      var f = $('#fLogin', ctx.el);
      $('.eye', f).onclick = function () { var i = $('[name=sandi]', f); i.type = i.type === 'password' ? 'text' : 'password'; this.innerHTML = ikon(i.type === 'password' ? 'visibility' : 'visibility_off'); };
      $$('[data-demo]', ctx.el).forEach(function (b) { b.onclick = function () { $('[name=email]', f).value = b.getAttribute('data-demo'); $('[name=sandi]', f).value = 'Contoh123'; f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event('submit')); }; });
      var email = localStorage.getItem('yth_email'); if (email) $('[name=email]', f).value = email;
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var d = UI.nilaiForm(f), btn = $('button[type=submit]', f);
        if (!d.email || !d.sandi) return UI.tampilGalat(f, { message: 'Email dan kata sandi wajib diisi.', fields: d.email ? { sandi: 'Wajib diisi.' } : { email: 'Wajib diisi.' } });
        UI.bersihGalat(f); UI.sibuk(btn, true);
        API.Data.tulis('auth.login', { email: d.email, sandi: d.sandi }, [['auth.boot', {}], ['dash.data', {}]]).then(function (r) {
          localStorage.setItem('yth_email', d.email.toLowerCase());
          var boot = r.sesudah && r.sesudah[0] && r.sesudah[0].ok ? r.sesudah[0].data : null;
          if (boot) return App.masuk(r.data.token, r.data.me, boot);
          API.Sesi.simpan(r.data.token, r.data.me);
          return API.Data.ambil('auth.boot', {}, { paksa: true }).then(function (b) { App.masuk(r.data.token, r.data.me, b); });
        }).catch(function (e) { UI.sibuk(btn, false); UI.tampilGalat(f, e); });
      });
    }
  };

  /* =========================== VERIFIKASI PUBLIK =========================== */
  Hal.verifikasi = {
    render: function (ctx) {
      document.title = 'Verifikasi Dokumen';
      ctx.el.innerHTML = '<div class="auth"><div class="auth-box"><div class="auth-card"><div class="auth-head"><img src="img/logo.png" alt="" data-logo style="width:64px;height:64px"><small>Verifikasi Dokumen</small>' +
        '<h1 data-nama style="font-size:17px">Yayasan Tarbiyatul Huda Al Muttaqien</h1></div><p class="mut sm c" style="margin-top:-8px">Periksa keaslian SK Pengangkatan dan Surat Keterangan Mengajar dengan kode verifikasi atau nomor surat (tertera di bawah QR).</p>' +
        '<form id="fVer" class="row mt">' + '<input class="in" name="k" placeholder="Kode verifikasi / nomor surat" value="' + esc(ctx.q.k || '') + '" style="flex:1"><button class="btn">' + ikon('search') + '</button></form><div id="hasil" class="mt"></div>' +
        '<div class="auth-foot"><a href="#/login">' + ikon('arrow_back') + ' Kembali ke halaman masuk</a></div></div></div></div>';
      muatBrand(function (b) { if (b.logo_url) $('[data-logo]', ctx.el).src = b.logo_url; if (b.nama) $('[data-nama]', ctx.el).textContent = b.nama; });
      var f = $('#fVer', ctx.el), h = $('#hasil', ctx.el);
      var cek = function () {
        var k = $('[name=k]', f).value.trim(); if (!k) return;
        h.innerHTML = '<div class="sk" style="height:160px"></div>';
        API.panggil('verif.cek', { k: k }).then(function (r) {
          var d = r.data;
          if (!d.ditemukan) { h.innerHTML = '<div class="verif-bad">' + ikon('gpp_bad', 'fill') + '<h3>Dokumen tidak ditemukan</h3><p class="sm">Kode tidak terdaftar di sistem yayasan. Pastikan kode diketik dengan benar.</p></div>'; return; }
          var sah = d.status === 'SAH';
          h.innerHTML = '<div class="' + (sah ? 'verif-ok' : 'verif-bad') + '">' + ikon(sah ? 'verified' : 'gpp_maybe', 'fill') + '<h3>' + (sah ? 'Dokumen SAH' : 'Dokumen ' + esc(d.status)) + '</h3><p class="sm" style="margin:4px 0 0">' + esc(d.jenis) + ' diterbitkan oleh ' + esc(d.penerbit) + '</p>' +
            (d.catatan ? '<p class="sm"><b>' + esc(d.catatan) + '</b></p>' : '') + '</div><dl class="kv mt">' +
            [['Nomor', d.no_surat], ['Nama', d.nama_guru], ['NIY', d.niy], ['NIP/NUPTK', d.nip], ['Jabatan', d.jabatan], ['Lembaga', d.lembaga], ['Tahun Ajaran', d.tahun_ajaran], ['Mata Pelajaran', d.mapel], ['Berlaku', d.tgl_berlaku + (d.tgl_berakhir ? ' s/d ' + d.tgl_berakhir : '')], ['Terbit', d.terbit]]
              .filter(function (x) { return x[1]; }).map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd>'; }).join('') + '</dl><p class="xs mut mt">Tanda tangan dilakukan manual pada dokumen cetak. Data di atas adalah catatan resmi sistem.</p>';
        }).catch(function (e) { h.innerHTML = '<div class="note err">' + esc(e.message) + '</div>'; });
      };
      f.addEventListener('submit', function (e) { e.preventDefault(); history.replaceState(null, '', '#/verifikasi?k=' + encodeURIComponent($('[name=k]', f).value.trim())); cek(); });
      if (ctx.q.k) cek();
    }
  };

  /* =========================== NOTIFIKASI =========================== */
  var IKON_NOTIF = { keuangan: ['receipt_long', ''], perbaikan: ['report', 'red'], mutasi: ['swap_horiz', 'blu'], surat: ['description', 'pur'], absensi: ['event_busy', 'ora'], info: ['notifications', ''] };
  Hal.notifikasi = {
    judul: 'Notifikasi', sub: 'Pemberitahuan untuk akun Anda',
    pre: function () { return [['notif.list', {}]]; },
    render: function (ctx) {
      ctx.el.innerHTML = UI.skeleton();
      ctx.lihat('notif.list', {}, function (d) {
        ctx.el.innerHTML = '<div class="card"><div class="card-h"><h3>Semua Notifikasi</h3><span class="st st-info">' + d.belum + ' belum dibaca</span><span class="sp"></span>' +
          (d.belum ? '<button class="btn sm soft" data-semua>' + ikon('done_all') + 'Tandai semua dibaca</button>' : '') + '</div>' +
          (d.rows.length ? d.rows.map(function (n) {
            var ic = IKON_NOTIF[n.tipe] || IKON_NOTIF.info;
            return '<div class="list-i" style="cursor:pointer' + (n.dibaca ? ';opacity:.65' : '') + '" data-id="' + esc(n.id) + '" data-link="' + esc(n.link) + '"><span class="tile sm ' + ic[1] + '">' + ikon(ic[0]) + '</span><div class="t"><b>' + esc(n.judul) + '</b><small>' + esc(n.pesan) + '</small></div><small class="mut nowrap">' + UI.relatif(n.waktu) + '</small>' + (n.dibaca ? '' : '<span class="dot green"></span>') + '</div>';
          }).join('') : '<div class="empty">' + ikon('notifications_off') + 'Belum ada notifikasi.</div>') + '</div>';
        var semua = $('[data-semua]', ctx.el);
        if (semua) semua.onclick = function () { ctx.tulis('notif.baca', { semua: true }, [['notif.list', {}]], true).then(function () { App.ulang(); }).catch(UI.galat); };
        $$('[data-id]', ctx.el).forEach(function (el) {
          el.onclick = function () {
            ctx.tulis('notif.baca', { ids: [el.getAttribute('data-id')] }, [['notif.list', {}]], true).catch(function () { });
            var l = el.getAttribute('data-link'); if (l) App.go(l);
          };
        });
      });
    }
  };

  /* =========================== PROFIL =========================== */
  Hal.profil = {
    judul: 'Profil & Keamanan', sub: 'Akun, kata sandi, dan perangkat',
    render: function (ctx) {
      var me = App.boot.me;
      ctx.el.innerHTML = '<div class="grid g2"><div class="card"><div class="row" style="gap:14px"><span class="ava" style="width:64px;height:64px;font-size:22px;border-radius:18px">' + esc(UI.inisial(me.nama)) + '</span><div><h3>' + esc(me.nama) + '</h3><span class="st st-ok">' + esc(me.labelPeran) + '</span> <span class="mut sm">' + esc(me.nama_lembaga) + '</span></div></div>' +
        '<form id="fProf" class="col mt">' + fld('Nama lengkap', '<input name="nama" value="' + esc(me.nama) + '">', { wajib: true }) + fld('NIY (Nomor Induk Yayasan)', '<input value="' + esc(me.niy || 'Belum ada') + '" readonly>', { hint: 'Diberikan yayasan, diubah oleh Super Admin.' }) + fld('Email (untuk masuk)', '<input value="' + esc(me.email) + '" readonly>', { hint: 'Email diubah oleh Super Admin.' }) +
        fld('Nomor WhatsApp', '<input name="wa" inputmode="tel" value="' + esc(me.wa || '') + '" placeholder="08xxxxxxxxxx">', { hint: 'Untuk notifikasi WhatsApp.' }) + '<button class="btn" type="submit">' + ikon('save') + 'Simpan Profil</button></form></div>' +
        '<div class="col"><div class="card"><div class="card-h"><span class="tile sm">' + ikon('lock') + '</span><h3>Keamanan</h3></div><div class="col"><button class="btn ghost" data-sandi>' + ikon('password') + 'Ganti Kata Sandi</button>' +
        '<button class="btn ghost" data-semua>' + ikon('devices') + 'Keluar dari Semua Perangkat</button><button class="btn danger" data-keluar>' + ikon('logout') + 'Keluar</button></div></div>' +
        '<div class="card"><div class="card-h"><span class="tile sm blu">' + ikon('palette') + '</span><h3>Tampilan</h3></div><label class="row"><span class="sp">Tema gelap</span><span class="sw"><input type="checkbox" data-tema' + (document.documentElement.getAttribute('data-tema') === 'gelap' ? ' checked' : '') + '><i></i></span></label>' +
        (App.pasang ? '<button class="btn soft mt blk" data-pasang>' + ikon('install_mobile') + 'Pasang Aplikasi di Perangkat</button>' : '<p class="xs mut mt">Pasang aplikasi: buka menu peramban → "Tambahkan ke layar utama".</p>') + '</div>' +
        '<p class="xs mut c">Sistem Manajemen Yayasan · ' + (API.DEMO ? 'Mode demo (data di peramban)' : 'Terhubung ke server') + '</p></div></div>';
      var f = $('#fProf', ctx.el);
      f.addEventListener('submit', function (e) {
        e.preventDefault(); var btn = $('button', f); UI.sibuk(btn, true);
        ctx.tulis('profil.simpan', UI.nilaiForm(f)).then(function (r) { UI.sibuk(btn, false); API.Sesi.perbaruiMe(r.data); App.segarkanBoot(true); }, function (er) { UI.sibuk(btn, false); UI.tampilGalat(f, er); });
      });
      $('[data-sandi]', ctx.el).onclick = function () { Hal.profil.gantiSandi(false); };
      $('[data-keluar]', ctx.el).onclick = App.keluar;
      $('[data-tema]', ctx.el).onchange = function () { App.tema(this.checked ? 'gelap' : 'terang'); };
      var ps = $('[data-pasang]', ctx.el); if (ps) ps.onclick = function () { App.pasang.prompt(); App.pasang = null; ps.remove(); };
      $('[data-semua]', ctx.el).onclick = function () {
        UI.konfirmasi({ judul: 'Keluar dari semua perangkat?', pesan: 'Semua sesi aktif (termasuk perangkat ini) akan diakhiri.', ok: 'Ya, keluarkan', bahaya: true }).then(function (y) {
          if (y) ctx.tulis('auth.keluarSemua', {}).then(App.keluar, UI.galat);
        });
      };
    },
    gantiSandi: function (wajib) {
      UI.modal({ judul: wajib ? 'Ganti Kata Sandi Awal' : 'Ganti Kata Sandi', ikon: 'password', ukuran: 'kecil', wajib: wajib,
        isi: (wajib ? '<div class="note warn mb">Demi keamanan, ganti kata sandi awal sebelum melanjutkan.</div>' : '') + '<form class="col">' +
          fld('Kata sandi lama', '<input type="password" name="lama" autocomplete="current-password">', { wajib: true }) +
          fld('Kata sandi baru', '<input type="password" name="baru" autocomplete="new-password">', { wajib: true, hint: 'Minimal 8 karakter, berisi huruf dan angka.' }) +
          fld('Ulangi kata sandi baru', '<input type="password" name="ulang" autocomplete="new-password">', { wajib: true }) + '</form>',
        saatBuka: function (m) { if (wajib) $('.mdl-x', m.el).remove(); },
        tombol: (wajib ? [] : [{ label: 'Batal' }]).concat([{ label: 'Simpan Sandi', ikon: 'check', aksi: function (m) {
          var f = $('form', m.isi), d = UI.nilaiForm(f);
          if (d.baru !== d.ulang) return Promise.reject({ message: 'Konfirmasi sandi tidak sama.', fields: { ulang: 'Tidak sama.' } });
          return API.Data.tulis('auth.gantiSandi', { lama: d.lama, baru: d.baru }).then(function (r) { UI.toast(r.message); if (App.boot) App.boot.cfg.wajibGanti = false; API.Sesi.simpanBoot(App.boot); return true; });
        } }])
      });
    }
  };
})();
