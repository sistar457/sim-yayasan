/* =====================================================================
 * hal-lembaga.js — Lembaga & Guru: tab Lembaga | Guru | Pengguna | Lokasi
 * CRUD hanya Super Admin (dicek ulang di server). Ketua & Kepsek: lihat.
 * ===================================================================== */
(function () {
  var Hal = window.Hal = window.Hal || {}, $ = UI.$, $$ = UI.$$, esc = UI.esc, ikon = UI.ikon, fld = UI.fld, opsi = UI.opsi;
  var JENJANG = ['PAUD', 'MI', 'SMP', 'Madrasah Diniyah', 'MA', 'Lainnya'];
  var PERAN = [{ v: 'superadmin', l: 'Super Admin (Sekretaris)' }, { v: 'ketua', l: 'Ketua Yayasan' }, { v: 'bendahara_yayasan', l: 'Bendahara Yayasan' }, { v: 'kepsek', l: 'Kepala Sekolah' }, { v: 'bendahara_lembaga', l: 'Bendahara Lembaga' }, { v: 'guru', l: 'Guru' }];
  function sa() { return App.peran() === 'superadmin'; }
  function tabs(ctx) {
    var t = [['lembaga', 'Lembaga', 'apartment'], ['guru', 'Guru', 'badge']];
    if (sa()) t.push(['pengguna', 'Pengguna', 'manage_accounts']);
    t.push(['lokasi', 'Lokasi Absen', 'pin_drop']);
    return '<div class="tabs">' + t.map(function (x) { return '<button class="tab' + ((ctx.q.tab || 'lembaga') === x[0] ? ' on' : '') + '" data-tab="' + x[0] + '">' + ikon(x[2]) + x[1] + '</button>'; }).join('') + '</div><div id="isi"></div>';
  }
  function pGuru(q) { var p = {}; if (q.l) p.id_lembaga = q.l; return p; }
  Hal.lembaga = {
    judul: 'Lembaga & Guru', sub: 'Data lembaga, guru, akun pengguna, dan titik absensi',
    pre: function (q) { q = q || {}; return [['lembaga.list', {}], ['guru.list', pGuru(q)]]; },
    render: function (ctx) {
      ctx.el.innerHTML = tabs(ctx);
      $$('[data-tab]', ctx.el).forEach(function (b) {
        b.onclick = function () { ctx.q = { tab: b.getAttribute('data-tab') }; App.setQ(ctx.q); Hal.lembaga.render(ctx); };
        b.addEventListener('mouseenter', function () { var t = b.getAttribute('data-tab'); API.Data.prefetch([[t === 'lembaga' ? 'lembaga.list' : t === 'guru' ? 'guru.list' : t === 'pengguna' ? 'pengguna.list' : 'lokasi.list', {}]]); });
      });
      var isi = $('#isi', ctx.el), tab = ctx.q.tab || 'lembaga';
      isi.innerHTML = UI.skeleton();
      ({ lembaga: tabLembaga, guru: tabGuru, pengguna: tabPengguna, lokasi: tabLokasi })[tab](ctx, isi);
    }
  };

  /* ---------------- Lembaga ---------------- */
  function tabLembaga(ctx, isi) {
    ctx.lihat('lembaga.list', {}, function (rows) {
      isi.innerHTML = '<div class="toolbar"><span class="mut sm">' + rows.length + ' lembaga</span><span class="sp"></span>' + (sa() ? '<button class="btn" data-baru>' + ikon('add') + 'Tambah Lembaga</button>' : '') + '</div><div class="grid g3">' +
        rows.map(function (l) {
          return '<div class="card"><div class="row"><span class="tile">' + ikon(l.jenjang === 'PAUD' ? 'child_care' : l.jenjang === 'Madrasah Diniyah' ? 'menu_book' : 'school') + '</span><div class="ell"><b class="ell" style="display:block">' + esc(l.nama) + '</b><small class="mut">' + esc(l.singkatan) + ' · ' + esc(l.jenjang) + '</small></div><span class="sp"></span>' + UI.st(l.aktif === 'TIDAK' ? 'Nonaktif' : 'Aktif') + '</div>' +
            '<dl class="kv mt" style="grid-template-columns:110px 1fr"><dt>Kepala</dt><dd>' + esc(l.kepala || '-') + '</dd><dt>Guru aktif</dt><dd>' + l.jml_guru + ' orang</dd><dt>Titik absen</dt><dd>' + l.jml_titik + ' titik</dd><dt>Kontak</dt><dd>' + esc(l.telepon || l.email || '-') + '</dd></dl>' +
            '<div class="row mt"><a class="btn sm soft" href="#/lembaga?tab=guru&l=' + esc(l.id) + '">' + ikon('badge') + 'Guru</a>' + (sa() ? '<span class="sp"></span><button class="btn sm ghost" data-ubah="' + esc(l.id) + '">' + ikon('edit') + '</button><button class="btn sm ghost" data-hapus="' + esc(l.id) + '">' + ikon('delete') + '</button>' : '') + '</div></div>';
        }).join('') + '</div>';
      var cari = function (id) { return rows.filter(function (r) { return r.id === id; })[0]; };
      var b = $('[data-baru]', isi); if (b) b.onclick = function () { formLembaga(ctx, null); };
      $$('[data-ubah]', isi).forEach(function (x) { x.onclick = function () { formLembaga(ctx, cari(x.getAttribute('data-ubah'))); }; });
      $$('[data-hapus]', isi).forEach(function (x) {
        x.onclick = function () {
          var l = cari(x.getAttribute('data-hapus'));
          UI.konfirmasi({ judul: 'Hapus lembaga?', pesan: l.nama + ' — bila sudah memiliki data guru/keuangan, lembaga hanya dinonaktifkan.', bahaya: true, ok: 'Hapus' }).then(function (y) {
            if (y) ctx.tulis('lembaga.hapus', { id: l.id }, [['lembaga.list', {}]]).then(function () { App.ulang(); }, UI.galat);
          });
        };
      });
    });
  }
  function formLembaga(ctx, l) {
    l = l || {};
    UI.modal({ judul: l.id ? 'Ubah Lembaga' : 'Tambah Lembaga', ikon: 'apartment', isi: '<form class="frm">' +
      fld('Nama lembaga', '<input name="nama" value="' + esc(l.nama || '') + '" placeholder="MI TARBIYATUL HUDA">', { wajib: true, full: true }) +
      fld('Singkatan', '<input name="singkatan" value="' + esc(l.singkatan || '') + '" placeholder="MI 1">', { hint: 'Dipakai di nomor surat {LEMBAGA}.' }) +
      fld('Jenjang', '<select name="jenjang">' + opsi(JENJANG, l.jenjang, 'Pilih jenjang') + '</select>', { wajib: true }) +
      fld('Kepala sekolah', '<input name="kepala" value="' + esc(l.kepala || '') + '">', { hint: 'Otomatis terisi saat akun Kepala Sekolah dibuat.' }) +
      fld('Telepon', '<input name="telepon" value="' + esc(l.telepon || '') + '">') + fld('Email', '<input name="email" type="email" value="' + esc(l.email || '') + '">') +
      fld('Status', '<select name="aktif">' + opsi([{ v: 'YA', l: 'Aktif' }, { v: 'TIDAK', l: 'Nonaktif' }], l.aktif || 'YA') + '</select>') +
      fld('Alamat', '<textarea name="alamat" rows="2">' + esc(l.alamat || '') + '</textarea>', { full: true }) + '</form>',
      tombol: [{ label: 'Batal' }, { label: 'Simpan', ikon: 'save', aksi: function (m) {
        var d = UI.nilaiForm($('form', m.isi)); d.id = l.id || '';
        return ctx.tulis('lembaga.simpan', d, [['lembaga.list', {}], ['auth.boot', {}]]).then(function () { App.segarkanBoot(true); App.ulang(); });
      } }] });
  }

  /* ---------------- Guru ---------------- */
  function tabGuru(ctx, isi) {
    var q = ctx.q, filter = { cari: q.cari || '', status: q.status || 'Aktif' }, S = {};
    ctx.lihat('guru.list', pGuru(q), function (semua0) {
      S.semua = semua0;
      var gambar = function () {
        var semua = S.semua;
        var cq = filter.cari.toLowerCase();
        var rows = semua.filter(function (g) { return (!filter.status || g.status === filter.status) && (!cq || (g.nama + ' ' + g.nip + ' ' + (g.niy || '') + ' ' + g.mapel + ' ' + g.jabatan).toLowerCase().indexOf(cq) >= 0); });
        $('#tblGuru', isi).innerHTML = UI.tabel([
          { l: 'Nama', judul: true, f: function (g) { return '<div class="row"><span class="ava sm">' + esc(UI.inisial(g.nama)) + '</span><div class="ell"><b>' + esc(g.nama) + '</b><div class="xs mut">NIY ' + esc(g.niy || '-') + (g.nip ? ' · ' + esc(g.nip) : '') + '</div></div></div>'; } },
          { l: 'Lembaga', k: 'nama_lembaga' }, { l: 'Jabatan', k: 'jabatan' }, { l: 'Mapel', k: 'mapel', sembunyiHP: true }, { l: 'WhatsApp', k: 'wa', sembunyiHP: true },
          { l: 'Akun', f: function (g) { return g.punya_akun ? UI.st(g.status_akun === 'Aktif' ? 'Aktif' : 'Nonaktif') : '<span class="st st-mut">Belum ada</span>'; } },
          { l: 'Status', f: function (g) { return UI.st(g.status); } },
          { l: '', kelas: 'aksi', f: function (g) { return sa() ? '<button class="btn sm ghost" data-ubah="' + esc(g.id) + '">' + ikon('edit') + '</button>' + (g.status === 'Aktif' ? '<button class="btn sm ghost" data-hapus="' + esc(g.id) + '" title="Nonaktifkan">' + ikon('person_off') + '</button>' : '') : ''; } }
        ], rows, { kosong: 'Tidak ada guru sesuai filter.', ikonKosong: 'badge' });
        $('#jml', isi).textContent = rows.length + ' guru';
        var cari = function (id) { return semua.filter(function (r) { return r.id === id; })[0]; };
        $$('[data-ubah]', isi).forEach(function (x) { x.onclick = function () { formGuru(ctx, cari(x.getAttribute('data-ubah'))); }; });
        $$('[data-hapus]', isi).forEach(function (x) {
          x.onclick = function () {
            var g = cari(x.getAttribute('data-hapus'));
            UI.konfirmasi({ judul: 'Nonaktifkan guru?', pesan: g.nama + ' dan akunnya akan dinonaktifkan. Riwayat absensi & surat tetap tersimpan.', bahaya: true, ok: 'Nonaktifkan' }).then(function (y) {
              if (y) ctx.tulis('guru.hapus', { id: g.id }, [['guru.list', pGuru(q)]]).then(function () { App.ulang(); }, UI.galat);
            });
          };
        });
      };
      if (!$('#tblGuru', isi)) {
        isi.innerHTML = '<div class="card"><div class="toolbar"><label class="cari">' + ikon('search') + '<input placeholder="Cari nama, NIY, NIP, mapel…" data-cari value="' + esc(filter.cari) + '"></label>' +
          (App.yayasan() ? '<select class="in" data-fl>' + App.opsiLembaga(q.l) + '</select>' : '') + '<select class="in" data-fs>' + opsi([{ v: 'Aktif', l: 'Aktif' }, { v: 'Nonaktif', l: 'Nonaktif' }, { v: '', l: 'Semua status' }], filter.status) + '</select>' +
          '<span class="mut sm" id="jml"></span><span class="sp"></span>' + (sa() ? '<button class="btn" data-baru>' + ikon('person_add') + 'Tambah Guru</button>' : '') + '</div><div id="tblGuru"></div></div>';
        $('[data-cari]', isi).addEventListener('input', UI.debounce(function (e) { filter.cari = e.target.value.trim(); gambar(); }, 120));
        $('[data-fs]', isi).onchange = function () { filter.status = this.value; gambar(); };
        var fl = $('[data-fl]', isi); if (fl) fl.onchange = function () { ctx.q = { tab: 'guru', l: fl.value }; App.setQ(ctx.q); Hal.lembaga.render(ctx); };
        var b = $('[data-baru]', isi); if (b) b.onclick = function () { formGuru(ctx, null); };
      }
      gambar();
      if (q.baru && sa()) { delete q.baru; App.setQ(q); formGuru(ctx, null); }
    });
  }
  function formGuru(ctx, g) {
    g = g || {};
    UI.modal({ judul: g.id ? 'Ubah Data Guru' : 'Tambah Guru', ikon: 'badge', ukuran: 'lebar', isi: '<form class="frm">' +
      fld('Nama lengkap', '<input name="nama" value="' + esc(g.nama || '') + '">', { wajib: true }) + fld('NIP / NUPTK', '<input name="nip" inputmode="numeric" value="' + esc(g.nip || '') + '">') +
      fld('NIY (Nomor Induk Yayasan)', '<input name="niy" value="' + esc(g.niy || '') + '" placeholder="Otomatis">', { hint: g.id ? 'Ubah hanya bila perlu; harus unik.' : 'Kosongkan = dibuat otomatis dari tanggal mulai tugas.' }) +
      fld('Lembaga', '<select name="id_lembaga">' + App.opsiLembaga(g.id_lembaga || ctx.q.l, 'Pilih lembaga') + '</select>', { wajib: true }) +
      fld('Jenis kelamin', '<select name="jk">' + opsi([{ v: 'L', l: 'Laki-laki' }, { v: 'P', l: 'Perempuan' }], g.jk || 'L') + '</select>') +
      fld('Jabatan', '<input name="jabatan" list="dlJab" value="' + esc(g.jabatan || 'Guru Mapel') + '"><datalist id="dlJab"><option>Guru Mapel</option><option>Wali Kelas</option><option>Guru Kelas</option><option>Wakil Kepala Sekolah</option><option>Operator</option><option>Tenaga Kependidikan</option></datalist>', { wajib: true }) +
      fld('Mata pelajaran / tugas', '<input name="mapel" value="' + esc(g.mapel || '') + '">') + fld('Tanggal mulai tugas', '<input name="tgl_mulai" type="date" value="' + esc(g.tgl_mulai || '') + '">') +
      fld('Pendidikan terakhir', '<input name="pendidikan" value="' + esc(g.pendidikan || '') + '" placeholder="S1 PAI">') +
      fld('Email', '<input name="email" type="email" value="' + esc(g.email || '') + '">', { hint: 'Dipakai sebagai email login guru.' }) + fld('WhatsApp', '<input name="wa" inputmode="tel" value="' + esc(g.wa || '') + '" placeholder="08xxxxxxxxxx">') +
      fld('Status', '<select name="status">' + opsi(['Aktif', 'Nonaktif'], g.status || 'Aktif') + '</select>') +
      fld('Alamat', '<textarea name="alamat" rows="2">' + esc(g.alamat || '') + '</textarea>', { full: true }) +
      (!g.punya_akun ? '<label class="cek full"><input type="checkbox" name="buat_akun"' + (g.id ? '' : ' checked') + '> Buatkan akun login guru (sandi awal dikirim via WA/Email bila notifikasi aktif)</label>' : '') + '</form>',
      tombol: [{ label: 'Batal' }, { label: 'Simpan', ikon: 'save', aksi: function (m) {
        var d = UI.nilaiForm($('form', m.isi)); d.id = g.id || '';
        return ctx.tulis('guru.simpan', d, [['guru.list', pGuru(ctx.q)]]).then(function (r) { if (r.data.akun) infoSandi(r.data.akun.email, r.data.akun.sandi); App.ulang(); });
      } }] });
  }
  function infoSandi(email, sandi) {
    UI.modal({ judul: 'Akun Dibuat', ikon: 'key', ukuran: 'kecil', isi: '<p>Berikan kredensial ini kepada pemilik akun. Sandi wajib diganti saat masuk pertama.</p><dl class="kv"><dt>Email</dt><dd>' + esc(email) + '</dd><dt>Sandi awal</dt><dd><code style="font-size:16px">' + esc(sandi) + '</code></dd></dl><p class="xs mut mt">Sandi ini hanya ditampilkan sekali.</p>',
      tombol: [{ label: 'Salin', ikon: 'content_copy', kelas: 'ghost', aksi: function () { UI.salin('Email: ' + email + '\nSandi awal: ' + sandi); return false; } }, { label: 'Selesai' }] });
  }

  /* ---------------- Pengguna ---------------- */
  function tabPengguna(ctx, isi) {
    ctx.lihat('pengguna.list', {}, function (semua) {
      var f = { cari: '', peran: '' };
      isi.innerHTML = '<div class="card"><div class="toolbar"><label class="cari">' + ikon('search') + '<input placeholder="Cari nama, email, NIY…" data-cari></label><select class="in" data-fp>' + opsi(PERAN, '', 'Semua peran') + '</select><span class="sp"></span>' +
        '<button class="btn" data-baru>' + ikon('person_add') + 'Tambah Pengguna</button></div><div id="tbl"></div></div>';
      var gambar = function () {
        var cq = f.cari.toLowerCase(), rows = semua.filter(function (u) { return (!f.peran || u.peran === f.peran) && (!cq || (u.nama + ' ' + u.email + ' ' + (u.niy || '')).toLowerCase().indexOf(cq) >= 0); });
        $('#tbl', isi).innerHTML = UI.tabel([
          { l: 'Nama', judul: true, f: function (u) { return '<div class="row"><span class="ava sm">' + esc(UI.inisial(u.nama)) + '</span><div class="ell"><b>' + esc(u.nama) + '</b><div class="xs mut">' + esc(u.email) + (u.niy ? ' · NIY ' + esc(u.niy) : '') + '</div></div></div>'; } },
          { l: 'Peran', f: function (u) { return '<span class="st st-info">' + esc(u.labelPeran) + '</span>'; } }, { l: 'Lembaga', k: 'nama_lembaga' }, { l: 'WhatsApp', k: 'wa', sembunyiHP: true },
          { l: 'Login terakhir', f: function (u) { return u.login_terakhir ? UI.relatif(u.login_terakhir) : '<span class="mut">Belum pernah</span>'; } }, { l: 'Status', f: function (u) { return UI.st(u.status); } },
          { l: '', kelas: 'aksi', f: function (u) { return '<button class="btn sm ghost" data-menu="' + esc(u.id) + '">' + ikon('more_horiz') + '</button>'; } }
        ], rows, { kosong: 'Tidak ada pengguna.' });
        $$('[data-menu]', isi).forEach(function (b) {
          b.onclick = function () {
            var u = semua.filter(function (x) { return x.id === b.getAttribute('data-menu'); })[0];
            UI.menuPop(b, [
              { ikon: 'edit', label: 'Ubah', aksi: function () { formPengguna(ctx, u); } },
              { ikon: 'lock_reset', label: 'Reset kata sandi', aksi: function () {
                UI.konfirmasi({ judul: 'Reset sandi ' + u.nama + '?', pesan: 'Sandi baru dibuat acak, sesi lama dicabut, dan wajib diganti saat masuk.', ok: 'Reset' }).then(function (y) {
                  if (y) ctx.tulis('pengguna.reset', { id: u.id }).then(function (r) { infoSandi(u.email, r.data.sandi); }, UI.galat);
                });
              } },
              u.status === 'Aktif' && u.id !== App.boot.me.id ? { ikon: 'person_off', label: 'Nonaktifkan', bahaya: true, aksi: function () {
                UI.konfirmasi({ judul: 'Nonaktifkan akun?', pesan: u.nama + ' tidak dapat masuk lagi.', bahaya: true, ok: 'Nonaktifkan' }).then(function (y) {
                  if (y) ctx.tulis('pengguna.hapus', { id: u.id }, [['pengguna.list', {}]]).then(function () { App.ulang(); }, UI.galat);
                });
              } } : null
            ]);
          };
        });
      };
      $('[data-cari]', isi).addEventListener('input', UI.debounce(function (e) { f.cari = e.target.value.trim(); gambar(); }, 120));
      $('[data-fp]', isi).onchange = function () { f.peran = this.value; gambar(); };
      $('[data-baru]', isi).onclick = function () { formPengguna(ctx, null); };
      gambar();
      if (ctx.q.baru) { delete ctx.q.baru; App.setQ(ctx.q); formPengguna(ctx, null); }
    });
  }
  function formPengguna(ctx, u) {
    u = u || {};
    var m = UI.modal({ judul: u.id ? 'Ubah Pengguna' : 'Tambah Pengguna', ikon: 'manage_accounts', isi: '<form class="frm">' +
      fld('Nama', '<input name="nama" value="' + esc(u.nama || '') + '">', { wajib: true, full: true }) + fld('Email (login)', '<input name="email" type="email" value="' + esc(u.email || '') + '">', { wajib: true }) +
      fld('WhatsApp', '<input name="wa" inputmode="tel" value="' + esc(u.wa || '') + '">') + fld('Peran', '<select name="peran">' + opsi(PERAN, u.peran, 'Pilih peran') + '</select>', { wajib: true }) +
      fld('Lembaga', '<select name="id_lembaga">' + App.opsiLembaga(u.id_lembaga, 'Pilih lembaga') + '</select>', { id: 'wL' }) +
      fld('Data guru', '<select name="id_guru"><option value="">Memuat…</option></select>', { id: 'wG', full: true, hint: 'Hubungkan akun ke data guru agar bisa absen & menerima surat.' }) +
      fld('NIY (Nomor Induk Yayasan)', '<input name="niy" value="' + esc(u.id_guru ? '' : u.niy || '') + '" placeholder="Otomatis">', { id: 'wN', hint: 'Untuk pengurus/staf yayasan. Kosongkan = otomatis. Akun guru memakai NIY data gurunya.' }) +
      fld('Status', '<select name="status">' + opsi(['Aktif', 'Nonaktif'], u.status || 'Aktif') + '</select>') +
      (u.id ? '' : fld('Sandi awal (opsional)', '<input name="sandi" type="text" autocomplete="off" placeholder="Kosongkan = dibuat acak">')) + '</form>',
      tombol: [{ label: 'Batal' }, { label: 'Simpan', ikon: 'save', aksi: function (mm) {
        var d = UI.nilaiForm($('form', mm.isi)); d.id = u.id || '';
        return ctx.tulis('pengguna.simpan', d, [['pengguna.list', {}]]).then(function (r) { if (!u.id && r.data && r.data.sandi) infoSandi(r.data.email, r.data.sandi); App.ulang(); });
      } }] });
    var f = $('form', m.isi), selP = $('[name=peran]', f), selL = $('[name=id_lembaga]', f), selG = $('[name=id_guru]', f);
    var atur = function () {
      var p = selP.value, butuhL = ['kepsek', 'bendahara_lembaga', 'guru'].indexOf(p) >= 0;
      $('#wL', f).classList.toggle('hide', !butuhL); $('#wG', f).classList.toggle('hide', p !== 'guru'); $('#wN', f).classList.toggle('hide', p === 'guru');
      if (p === 'guru') API.Data.ambil('guru.list', selL.value ? { id_lembaga: selL.value } : {}).then(function (gs) {
        selG.innerHTML = opsi(gs.filter(function (g) { return g.status === 'Aktif' && (!g.punya_akun || g.id === u.id_guru); }).map(function (g) { return { v: g.id, l: g.nama + ' — ' + g.nama_lembaga }; }), u.id_guru, 'Pilih guru');
      });
    };
    selP.onchange = atur; selL.onchange = atur; atur();
  }

  /* ---------------- Lokasi absen ---------------- */
  function tabLokasi(ctx, isi) {
    ctx.lihat('lokasi.list', {}, function (rows) {
      isi.innerHTML = '<div class="card"><div class="toolbar"><div><b>Titik Lokasi Absensi GPS</b><div class="xs mut">Guru hanya dapat absen di dalam radius titik lembaganya.</div></div><span class="sp"></span>' + (sa() ? '<button class="btn" data-baru>' + ikon('add_location_alt') + 'Tambah Titik</button>' : '') + '</div>' +
        UI.tabel([{ l: 'Nama titik', judul: true, f: function (t) { return '<b>' + esc(t.nama_titik) + '</b>'; } }, { l: 'Lembaga', k: 'nama_lembaga' },
          { l: 'Koordinat', f: function (t) { return '<a href="https://maps.google.com/?q=' + t.latitude + ',' + t.longitude + '" target="_blank" rel="noopener">' + Number(t.latitude).toFixed(5) + ', ' + Number(t.longitude).toFixed(5) + '</a>'; } },
          { l: 'Radius', f: function (t) { return t.radius_m + ' m'; } }, { l: 'Status', f: function (t) { return UI.st(t.aktif === 'TIDAK' ? 'Nonaktif' : 'Aktif'); } },
          { l: '', kelas: 'aksi', f: function (t) { return sa() ? '<button class="btn sm ghost" data-ubah="' + esc(t.id) + '">' + ikon('edit') + '</button><button class="btn sm ghost" data-hapus="' + esc(t.id) + '">' + ikon('delete') + '</button>' : ''; } }], rows, { kosong: 'Belum ada titik lokasi. Tambahkan agar guru bisa absen.', ikonKosong: 'location_off' }) + '</div>';
      var cari = function (id) { return rows.filter(function (r) { return r.id === id; })[0]; };
      var b = $('[data-baru]', isi); if (b) b.onclick = function () { formLokasi(ctx, null); };
      $$('[data-ubah]', isi).forEach(function (x) { x.onclick = function () { formLokasi(ctx, cari(x.getAttribute('data-ubah'))); }; });
      $$('[data-hapus]', isi).forEach(function (x) { x.onclick = function () { var t = cari(x.getAttribute('data-hapus')); UI.konfirmasi({ judul: 'Hapus titik?', pesan: t.nama_titik, bahaya: true, ok: 'Hapus' }).then(function (y) { if (y) ctx.tulis('lokasi.hapus', { id: t.id }, [['lokasi.list', {}]]).then(function () { App.ulang(); }, UI.galat); }); }; });
    });
  }
  function formLokasi(ctx, t) {
    t = t || { radius_m: 100 };
    var m = UI.modal({ judul: t.id ? 'Ubah Titik Lokasi' : 'Tambah Titik Lokasi', ikon: 'pin_drop', isi: '<form class="frm">' +
      fld('Lembaga', '<select name="id_lembaga">' + App.opsiLembaga(t.id_lembaga, 'Pilih lembaga') + '</select>', { wajib: true }) + fld('Nama titik', '<input name="nama_titik" value="' + esc(t.nama_titik || '') + '" placeholder="Gerbang utama">', { wajib: true }) +
      fld('Latitude', '<input name="latitude" inputmode="decimal" value="' + esc(t.latitude || '') + '">', { wajib: true }) + fld('Longitude', '<input name="longitude" inputmode="decimal" value="' + esc(t.longitude || '') + '">', { wajib: true }) +
      fld('Radius (meter)', '<input name="radius_m" type="number" min="10" max="2000" value="' + esc(t.radius_m) + '">', { wajib: true, hint: 'Disarankan 50–150 m.' }) +
      fld('Status', '<select name="aktif">' + opsi([{ v: 'YA', l: 'Aktif' }, { v: 'TIDAK', l: 'Nonaktif' }], t.aktif || 'YA') + '</select>') +
      '<div class="full row"><button type="button" class="btn soft" data-gps>' + ikon('my_location') + 'Pakai lokasi saya saat ini</button><span class="xs mut" data-info></span></div></form>',
      tombol: [{ label: 'Batal' }, { label: 'Simpan', ikon: 'save', aksi: function (mm) {
        var d = UI.nilaiForm($('form', mm.isi)); d.id = t.id || '';
        return ctx.tulis('lokasi.simpan', d, [['lokasi.list', {}]]).then(function () { App.ulang(); });
      } }] });
    $('[data-gps]', m.isi).onclick = function () {
      var info = $('[data-info]', m.isi); info.textContent = 'Membaca GPS…';
      if (!navigator.geolocation) { info.textContent = 'Peramban tidak mendukung GPS.'; return; }
      navigator.geolocation.getCurrentPosition(function (p) {
        $('[name=latitude]', m.isi).value = p.coords.latitude.toFixed(6); $('[name=longitude]', m.isi).value = p.coords.longitude.toFixed(6);
        info.textContent = 'Akurasi ±' + Math.round(p.coords.accuracy) + ' m';
      }, function (e) { info.textContent = 'Gagal: ' + e.message; }, { enableHighAccuracy: true, timeout: 15000 });
    };
  }
  Hal.lembaga.infoSandi = infoSandi;
})();
