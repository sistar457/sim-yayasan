/* =====================================================================
 * hal-pengaturan.js — Pengaturan Sistem (Super Admin)
 * Identitas & logo · Akademik & absensi · Template surat (Doc Engine)
 * Hak unduh & kategori · Impor data dari app lama · Log aktivitas
 * ===================================================================== */
(function () {
  var Hal = window.Hal = window.Hal || {}, $ = UI.$, $$ = UI.$$, esc = UI.esc, ikon = UI.ikon, fld = UI.fld, opsi = UI.opsi;
  var TAB = [['identitas', 'Identitas', 'badge'], ['akademik', 'Akademik & Absensi', 'event'], ['surat', 'Template Surat', 'description'], ['akses', 'Hak Unduh & Kategori', 'admin_panel_settings'], ['impor', 'Impor Data', 'move_to_inbox'], ['demo', 'Mode Demo', 'science'], ['log', 'Log Aktivitas', 'history']];
  var PERAN = [['superadmin', 'Super Admin'], ['ketua', 'Ketua Yayasan'], ['bendahara_yayasan', 'Bendahara Yayasan'], ['kepsek', 'Kepala Sekolah'], ['bendahara_lembaga', 'Bendahara Lembaga'], ['guru', 'Guru']];
  var SISTEM = ['NOMOR', 'NAMA_GURU', 'NIY', 'NIP', 'JABATAN', 'PENDIDIKAN', 'ALAMAT_GURU', 'LEMBAGA', 'JENJANG', 'ALAMAT_LEMBAGA', 'KEPALA_SEKOLAH', 'TGL_MULAI', 'TGL_BERLAKU', 'TGL_BERAKHIR', 'TAHUN_AJARAN',
    'MAPEL', 'KELAS', 'JAM_PER_MINGGU', 'TANGGAL', 'TAHUN', 'BULAN_ROMAWI', 'KOTA', 'NAMA_YAYASAN', 'ALAMAT_YAYASAN', 'KETUA_YAYASAN', 'SEKRETARIS_YAYASAN', 'KODE_VERIFIKASI', 'URL_VERIFIKASI', 'LOGO', 'QR'];

  Hal.pengaturan = {
    judul: 'Pengaturan', sub: 'Identitas aplikasi, akademik, template surat, hak akses, dan impor data',
    pre: function (q) { q = q || {}; var t = q.tab || 'identitas'; return t === 'surat' ? [['set.get', {}], ['tpl.info', {}]] : t === 'impor' ? [['impor.info', {}]] : t === 'demo' ? [['demo.info', {}]] : t === 'log' ? [['log.list', {}]] : [['set.get', {}]]; },
    render: function (ctx) {
      var tab = ctx.q.tab || 'identitas';
      ctx.el.innerHTML = '<div class="tabs">' + TAB.map(function (x) { return '<button class="tab' + (tab === x[0] ? ' on' : '') + '" data-tab="' + x[0] + '">' + ikon(x[2]) + x[1] + '</button>'; }).join('') + '</div><div id="isi">' + UI.skeleton() + '</div>';
      $$('[data-tab]', ctx.el).forEach(function (b) {
        b.onclick = function () { ctx.q = { tab: b.getAttribute('data-tab') }; App.setQ(ctx.q); Hal.pengaturan.render(ctx); };
        b.addEventListener('mouseenter', function () { API.Data.prefetch(Hal.pengaturan.pre({ tab: b.getAttribute('data-tab') })); });
      });
      var isi = $('#isi', ctx.el);
      if (tab === 'impor') return tabImpor(ctx, isi);
      if (tab === 'log') return tabLog(ctx, isi);
      if (tab === 'demo') return tabDemo(ctx, isi);
      ctx.lihat('set.get', {}, function (s) { ({ identitas: tabIdentitas, akademik: tabAkademik, surat: tabSurat, akses: tabAkses })[tab](ctx, isi, s); });
    }
  };

  /** Simpan sebagian nilai pengaturan; boot ikut disegarkan agar sidebar/kop berubah seketika. */
  function simpan(ctx, frm, nilai, btn) {
    UI.bersihGalat(frm); UI.sibuk(btn, true);
    return ctx.tulis('set.simpan', { nilai: nilai }, [['set.get', {}], ['auth.boot', {}]]).then(function () { UI.sibuk(btn, false); App.segarkanBoot(true); },
      function (e) { UI.sibuk(btn, false); UI.tampilGalat(frm, e); });
  }
  function inp(n, v, o) { o = o || {}; return '<input class="in" name="' + n + '" value="' + esc(v) + '"' + (o.type ? ' type="' + o.type + '"' : '') + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + (o.extra || '') + '>'; }

  /* ---------------- Identitas ---------------- */
  function tabIdentitas(ctx, isi, s) {
    var n = s.nilai, inf = s.info || {}, logo = n.logo_url || 'img/logo.png';
    isi.innerHTML = '<div class="grid g21"><div class="card"><div class="card-h"><h3>' + ikon('apartment') + ' Identitas Yayasan</h3></div><form class="frm" data-f>' +
      fld('Nama yayasan', inp('nama_yayasan', n.nama_yayasan), { wajib: true, full: true }) + fld('Nama pendek (sidebar & judul)', inp('nama_pendek', n.nama_pendek), { wajib: true }) + fld('Kota (tempat surat)', inp('kota', n.kota)) +
      fld('Alamat', '<textarea class="in" name="alamat_yayasan" rows="2">' + esc(n.alamat_yayasan) + '</textarea>', { full: true }) + fld('Telepon', inp('telepon_yayasan', n.telepon_yayasan, { type: 'tel' })) + fld('Email', inp('email_yayasan', n.email_yayasan, { type: 'email' })) +
      fld('Ketua yayasan', inp('ketua_yayasan', n.ketua_yayasan), { hint: 'Tampil di blok tanda tangan SK' }) + fld('Sekretaris yayasan', inp('sekretaris_yayasan', n.sekretaris_yayasan)) +
      fld('URL aplikasi', inp('app_url', n.app_url, { ph: 'https://nama.github.io/yayasan/' }), { full: true, hint: 'Dipakai untuk tautan di WA/email. Terisi otomatis saat Super Admin masuk.' }) +
      fld('URL halaman verifikasi QR', inp('url_verifikasi', n.url_verifikasi), { full: true, hint: 'Biasanya sama dengan URL aplikasi. QR surat mengarah ke …#/verifikasi?k=KODE' }) +
      '<div class="full row"><span class="sp"></span><button class="btn" data-s>' + ikon('save') + 'Simpan Identitas</button></div></form></div>' +
      '<div class="col"><div class="card"><div class="card-h"><h3>' + ikon('image') + ' Logo</h3></div><div class="row"><img src="' + esc(logo) + '" alt="Logo" style="width:72px;height:72px;object-fit:contain;border-radius:14px;background:var(--soft);padding:6px" data-pv><small class="mut">Tampil di halaman login, sidebar, header, kop surat, dan laporan PDF.</small></div>' +
      '<div class="mt" data-lg>' + UI.kotakUnggah('Ganti logo', { nama: 'logo', accept: 'image/png,image/jpeg', ikon: 'add_photo_alternate', teks: 'Pilih logo PNG/JPG', sub: 'Persegi, latar transparan disarankan · maks 1 MB' }) + '</div><button class="btn soft blk mt-s" data-up>' + ikon('upload') + 'Unggah Logo</button></div>' +
      '<div class="card"><div class="card-h"><h3>' + ikon('dns') + ' Server</h3></div><dl class="kv" style="grid-template-columns:100px 1fr"><dt>Versi</dt><dd>' + esc(inf.versi || '-') + (inf.demo ? ' <span class="st st-info">Demo</span>' : '') + '</dd><dt>Pemicu 1 menit</dt><dd>' + UI.st(inf.trigger ? 'Aktif' : 'Nonaktif') + '</dd>' +
      (inf.spreadsheet ? '<dt>Database</dt><dd><a href="' + esc(inf.spreadsheet) + '" target="_blank" rel="noopener">Buka Spreadsheet ' + ikon('open_in_new') + '</a></dd>' : '') + (inf.folder ? '<dt>Berkas</dt><dd><a href="' + esc(inf.folder) + '" target="_blank" rel="noopener">Buka Folder Drive ' + ikon('open_in_new') + '</a></dd>' : '') + '</dl>' +
      '<p class="xs mut mt-s">Token & kunci rahasia tersimpan di Script Properties dan tidak pernah dikirim ke browser.</p></div></div></div>';
    var f = $('[data-f]', isi); f.onsubmit = function (e) { e.preventDefault(); };
    $('[data-s]', isi).onclick = function () { simpan(ctx, f, UI.nilaiForm(f), this); };
    var ambil = UI.pasangUnggah($('[data-unggah]', isi), { png: true, maksPx: 512, maksMB: 1 });
    $('[data-up]', isi).onclick = function () {
      var b = this, berkas = ambil(); if (!berkas) return UI.toast('Pilih berkas logo terlebih dahulu.', 'warn');
      UI.sibuk(b, true);
      ctx.tulis('set.logo', { data: berkas.data, mime: berkas.mime }, [['auth.boot', {}]]).then(function (r) {
        UI.sibuk(b, false); $('[data-pv]', isi).src = r.data.logo_url; App.segarkanBoot(true);
        try { var br = JSON.parse(localStorage.getItem('yth_brand') || '{}'); br.logo_url = r.data.logo_url; localStorage.setItem('yth_brand', JSON.stringify(br)); } catch (e) { }
      }, function (e) { UI.sibuk(b, false); UI.galat(e); });
    };
  }

  /* ---------------- Akademik & absensi ---------------- */
  function tabAkademik(ctx, isi, s) {
    var n = s.nilai, hari = String(n.hari_kerja || '').split(',');
    isi.innerHTML = '<div class="card"><form class="frm" data-f>' +
      fld('Tahun ajaran aktif', inp('tahun_ajaran', n.tahun_ajaran, { ph: '2026/2027' }), { wajib: true, hint: 'Dipakai di SK, Surat Mengajar & filter' }) + fld('Akurasi GPS maksimal (meter)', inp('akurasi_maks_m', n.akurasi_maks_m, { type: 'number', extra: ' min="10" max="1000"' }), { hint: 'Absen ditolak bila akurasi GPS lebih buruk' }) +
      fld('Jam masuk', inp('jam_masuk', n.jam_masuk, { type: 'time' })) + fld('Batas terlambat', inp('batas_terlambat', n.batas_terlambat, { type: 'time' }), { hint: 'Lewat jam ini dicatat Terlambat' }) + fld('Jam pulang', inp('jam_pulang', n.jam_pulang, { type: 'time' })) +
      '<div class="fld"><span>Wajib swafoto saat absen</span><label class="row" style="height:44px"><span class="sw"><input type="checkbox" data-foto' + (n.wajib_foto_absen === 'YA' ? ' checked' : '') + '><i></i></span><small class="mut">Foto dikompres otomatis</small></label></div>' +
      '<div class="fld full" id="f-hari"><span>Hari kerja</span><div class="chips" style="flex-wrap:wrap">' + UI.HARI.map(function (h, i) { return '<label class="cek chip"><input type="checkbox" data-hari value="' + i + '"' + (hari.indexOf(String(i)) >= 0 ? ' checked' : '') + '> ' + h + '</label>'; }).join('') + '</div><small class="msg"></small></div>' +
      '<div class="full row"><span class="sp"></span><button class="btn" data-s>' + ikon('save') + 'Simpan</button></div></form></div>' +
      '<div class="note mt">' + ikon('info') + ' Titik lokasi & radius absensi tiap lembaga diatur di menu <a href="#/lembaga?tab=lokasi"><b>Lembaga & Guru → Lokasi Absen</b></a>.</div>';
    var f = $('[data-f]', isi); f.onsubmit = function (e) { e.preventDefault(); };
    $$('.sw i', isi).forEach(function (i) { i.onclick = function (e) { e.preventDefault(); i.previousElementSibling.checked = !i.previousElementSibling.checked; }; });
    $('[data-s]', isi).onclick = function () {
      var d = UI.nilaiForm(f);
      d.wajib_foto_absen = $('[data-foto]', isi).checked ? 'YA' : 'TIDAK';
      d.hari_kerja = $$('[data-hari]', isi).filter(function (c) { return c.checked; }).map(function (c) { return c.value; }).join(',');
      d.akurasi_maks_m = String(d.akurasi_maks_m || 150);
      simpan(ctx, f, d, this);
    };
  }

  /* ---------------- Template surat (Doc Engine) ---------------- */
  function tabSurat(ctx, isi, s) {
    var n = s.nilai;
    ctx.lihat('tpl.info', {}, function (tpl) {
      isi.innerHTML = '<div class="grid g2">' + tpl.map(function (t) {
        return '<div class="card" data-j="' + t.jenis + '"><div class="card-h"><span class="tile ' + (t.jenis === 'SK' ? 'pur' : 'blu') + '">' + ikon(t.jenis === 'SK' ? 'workspace_premium' : 'history_edu') + '</span><h3>' + esc(t.label) + '</h3><span class="sp"></span>' + UI.st(t.id ? 'Aktif' : 'Belum ada') + '</div>' +
          (t.id ? '<a class="btn soft blk" href="' + esc(t.url) + '" target="_blank" rel="noopener">' + ikon('edit_document') + 'Sunting template di Google Docs</a>' : '<div class="note warn">Template belum dibuat. Klik "Buat Template Bawaan" untuk membuat dokumen contoh lengkap dengan kop & placeholder.</div>') +
          '<div class="row wrap mt-s"><button class="btn sm" data-baru>' + ikon('note_add') + (t.id ? 'Buat ulang bawaan' : 'Buat Template Bawaan') + '</button><button class="btn sm ghost" data-ganti>' + ikon('link') + 'Pakai URL Docs lain</button>' + (t.id ? '<button class="btn sm soft" data-pindai>' + ikon('document_scanner') + 'Pindai Placeholder</button>' : '') + '</div>' +
          '<div class="mt"><b class="sm">Isian tambahan di formulir (' + t.bidang.length + ')</b><div data-bd class="mt-s">' + tabelBidang(t.bidang) + '</div>' + (t.bidang.length ? '<button class="btn sm ghost mt-s" data-sb>' + ikon('save') + 'Simpan isian</button>' : '') + '</div></div>';
      }).join('') + '</div>' +
        '<div class="card mt"><div class="card-h"><h3>' + ikon('tag') + ' Penomoran & QR</h3></div><form class="frm" data-f>' +
        fld('Format nomor SK', inp('format_no_sk', n.format_no_sk), { hint: 'Penanda: {URUT} {BULAN} (romawi) {TAHUN} {LEMBAGA}' }) + fld('Format nomor Surat Mengajar', inp('format_no_sm', n.format_no_sm), { hint: 'Nomor urut otomatis per tahun, tanpa bentrok' }) +
        '<div class="fld"><span>QR verifikasi di surat</span><label class="row" style="height:44px"><span class="sw"><input type="checkbox" data-qr' + (n.qr_aktif === 'YA' ? ' checked' : '') + '><i></i></span><small class="mut">QR menuju halaman verifikasi publik</small></label></div>' +
        fld('Layanan gambar QR', inp('qr_service', n.qr_service)) +
        fld('Format NIY (Nomor Induk Yayasan)', inp('format_niy', n.format_niy), { hint: '{TAHUN} {BULAN} = mulai bertugas, {URUT} = nomor urut yayasan. Hanya berlaku untuk NIY baru.' }) +
        '<div class="full row wrap"><button class="btn ghost" type="button" data-niy>' + ikon('badge') + 'Lengkapi NIY yang kosong</button><span class="sp"></span><button class="btn" data-s>' + ikon('save') + 'Simpan</button></div></form></div>' +
        '<div class="card mt"><div class="card-h"><h3>' + ikon('data_object') + ' Placeholder otomatis</h3><span class="sp"></span><small class="mut">Klik untuk menyalin</small></div><p class="sm mut" style="margin-top:0">Tulis di template Google Docs dengan format <code>{{NAMA}}</code>. Placeholder di bawah diisi sistem; placeholder lain otomatis menjadi isian formulir setelah dipindai. Tanda tangan dibubuhkan manual setelah dicetak.</p><div class="chips" style="flex-wrap:wrap">' +
        SISTEM.map(function (k) { return '<button class="chip" data-salin="{{' + k + '}}">{{' + k + '}}</button>'; }).join('') + '</div></div>';
      $$('[data-salin]', isi).forEach(function (b) { b.onclick = function () { UI.salin(b.getAttribute('data-salin')); }; });
      $$('.sw i', isi).forEach(function (i) { i.onclick = function (e) { e.preventDefault(); i.previousElementSibling.checked = !i.previousElementSibling.checked; }; });
      var f = $('[data-f]', isi); f.onsubmit = function (e) { e.preventDefault(); };
      $('[data-s]', isi).onclick = function () { var d = UI.nilaiForm(f); d.qr_aktif = $('[data-qr]', isi).checked ? 'YA' : 'TIDAK'; simpan(ctx, f, d, this); };
      $('[data-niy]', isi).onclick = function () {
        var b = this; UI.sibuk(b, true);
        ctx.tulis('niy.lengkapi', {}, [['guru.list', {}], ['pengguna.list', {}]]).then(function () { UI.sibuk(b, false); App.segarkanBoot(true); }, function (er) { UI.sibuk(b, false); UI.galat(er); });
      };
      $$('[data-j]', isi).forEach(function (kartu) {
        var j = kartu.getAttribute('data-j'), sesudah = [['tpl.info', {}]];
        var sel = function (a) { return $('[data-' + a + ']', kartu); };
        sel('baru').onclick = function () {
          var b = this;
          UI.konfirmasi({ judul: 'Buat template bawaan?', pesan: 'Dokumen Google Docs baru dibuat di folder Template. Template lama tidak dihapus, hanya tidak dipakai lagi.', ok: 'Buat' }).then(function (y) {
            if (!y) return; UI.sibuk(b, true);
            ctx.tulis('tpl.baru', { jenis: j }, sesudah).then(function () { return API.Data.tulis('tpl.pindai', { jenis: j }, sesudah); }).then(function () { App.ulang(); }, function (e) { UI.sibuk(b, false); UI.galat(e); });
          });
        };
        sel('ganti').onclick = function () {
          UI.konfirmasi({ judul: 'Pakai template dari URL', ikon: 'link', pesan: 'Tempel URL Google Docs. Dokumen harus milik/dibagikan ke akun pemilik script.', ok: 'Pakai', input: { label: 'URL Google Docs', wajib: true, ph: 'https://docs.google.com/document/d/…/edit' } }).then(function (url) {
            if (url && url !== true) ctx.tulis('tpl.setId', { jenis: j, url: url }, sesudah).then(function () { return API.Data.tulis('tpl.pindai', { jenis: j }, sesudah); }).then(function () { App.ulang(); }, UI.galat);
          });
        };
        var pd = sel('pindai'); if (pd) pd.onclick = function () {
          UI.sibuk(pd, true);
          ctx.tulis('tpl.pindai', { jenis: j }, sesudah).then(function (r) {
            if (r.data.hilang && r.data.hilang.length) UI.toast('Isian tidak lagi ada di template: ' + r.data.hilang.join(', '), 'warn', 6000);
            App.ulang();
          }, function (e) { UI.sibuk(pd, false); UI.galat(e); });
        };
        var sb = sel('sb'); if (sb) sb.onclick = function () {
          var bidang = $$('tr[data-k]', kartu).map(function (tr) { return { kunci: tr.getAttribute('data-k'), label: $('[data-l]', tr).value.trim(), tipe: $('[data-t]', tr).value, wajib: $('[data-w]', tr).checked }; });
          UI.sibuk(sb, true); ctx.tulis('tpl.simpanBidang', { jenis: j, bidang: bidang }, sesudah).then(function () { UI.sibuk(sb, false); }, function (e) { UI.sibuk(sb, false); UI.galat(e); });
        };
      });
    });
  }
  function tabelBidang(b) {
    if (!b.length) return '<small class="mut">Tidak ada isian tambahan — semua placeholder diisi otomatis oleh sistem.</small>';
    return '<div class="tbl-w"><table class="tbl"><thead><tr><th>Placeholder</th><th>Label di formulir</th><th>Tipe</th><th class="c">Wajib</th></tr></thead><tbody>' + b.map(function (x) {
      return '<tr data-k="' + esc(x.kunci) + '"><td><code style="font-size:11.5px">{{' + esc(x.kunci) + '}}</code></td><td><input class="in" data-l value="' + esc(x.label) + '" style="min-width:120px"></td><td><select class="in" data-t>' + opsi([{ v: 'teks', l: 'Teks' }, { v: 'area', l: 'Paragraf' }, { v: 'tanggal', l: 'Tanggal' }, { v: 'angka', l: 'Angka' }], x.tipe) + '</select></td>' +
        '<td class="c"><input type="checkbox" data-w' + (x.wajib ? ' checked' : '') + ' style="width:18px;height:18px;accent-color:var(--primary-mid)"></td></tr>';
    }).join('') + '</tbody></table></div>';
  }

  /* ---------------- Hak unduh & kategori ---------------- */
  function tabAkses(ctx, isi, s) {
    var n = s.nilai, ex = parse(n.unduh_excel), pdf = parse(n.unduh_pdf);
    function parse(v) { try { return JSON.parse(v) || []; } catch (e) { return []; } }
    var kat = [['kategori_masuk', 'Pemasukan lembaga'], ['kategori_keluar', 'Pengeluaran lembaga'], ['kategori_kas_masuk', 'Pemasukan kas yayasan'], ['kategori_kas_keluar', 'Pengeluaran kas yayasan']];
    isi.innerHTML = '<div class="grid g2"><div class="card"><div class="card-h"><h3>' + ikon('download') + ' Hak Unduh Laporan</h3></div><p class="sm mut" style="margin-top:0">Peran yang boleh mengunduh laporan. Data tetap dibatasi sesuai lingkup peran (mis. Kepala Sekolah hanya lembaganya).</p>' +
      '<div class="tbl-w"><table class="tbl"><thead><tr><th>Peran</th><th class="c">Excel</th><th class="c">PDF</th></tr></thead><tbody>' + PERAN.filter(function (p) { return p[0] !== 'guru'; }).map(function (p) {
        return '<tr><td>' + esc(p[1]) + '</td><td class="c"><span class="sw"><input type="checkbox" data-ex="' + p[0] + '"' + (ex.indexOf(p[0]) >= 0 ? ' checked' : '') + '><i></i></span></td><td class="c"><span class="sw"><input type="checkbox" data-pdf="' + p[0] + '"' + (pdf.indexOf(p[0]) >= 0 ? ' checked' : '') + '><i></i></span></td></tr>';
      }).join('') + '</tbody></table></div></div>' +
      '<div class="card"><div class="card-h"><h3>' + ikon('category') + ' Kategori Transaksi</h3></div><form class="frm" data-f>' + kat.map(function (k) {
        return fld(k[1], '<textarea class="in" name="' + k[0] + '" rows="5">' + esc(String(n[k[0]] || '').split(',').join('\n')) + '</textarea>', { hint: 'Satu kategori per baris' });
      }).join('') + '</form><p class="xs mut">Kategori "Setoran ke Yayasan", "Pencairan Yayasan", "Setoran Lembaga", dan "Pencairan ke Lembaga" dipakai otomatis oleh fitur Mutasi Dana.</p></div></div>' +
      '<div class="row mt"><span class="sp"></span><button class="btn" data-s>' + ikon('save') + 'Simpan Hak Akses & Kategori</button></div>';
    $$('.sw i', isi).forEach(function (i) { i.onclick = function (e) { e.preventDefault(); i.previousElementSibling.checked = !i.previousElementSibling.checked; }; });
    var f = $('[data-f]', isi); f.onsubmit = function (e) { e.preventDefault(); };
    $('[data-s]', isi).onclick = function () {
      var d = {};
      kat.forEach(function (k) { d[k[0]] = $('[name=' + k[0] + ']', f).value.split(/\n|,/).map(function (x) { return x.trim(); }).filter(String).join(','); });
      d.unduh_excel = JSON.stringify($$('[data-ex]', isi).filter(function (c) { return c.checked; }).map(function (c) { return c.getAttribute('data-ex'); }));
      d.unduh_pdf = JSON.stringify($$('[data-pdf]', isi).filter(function (c) { return c.checked; }).map(function (c) { return c.getAttribute('data-pdf'); }));
      simpan(ctx, f, d, this);
    };
  }

  /* ---------------- Impor data (aman diulang + dry-run) ---------------- */
  function tabImpor(ctx, isi) {
    ctx.lihat('impor.info', {}, function (info) {
      var daftar = Object.keys(info);
      isi.innerHTML = '<div class="grid g21"><div class="card"><div class="card-h"><h3>' + ikon('move_to_inbox') + ' Impor Data</h3></div>' +
        '<div class="tabs" style="box-shadow:none;background:var(--muted-bg)"><button class="tab on" data-m="ss">' + ikon('table') + 'Dari Spreadsheet Lama</button><button class="tab" data-m="tempel">' + ikon('content_paste') + 'Tempel dari Excel</button></div>' +
        '<form data-f><div data-ss>' + fld('URL / ID spreadsheet lama', '<input class="in" name="sumber" placeholder="https://docs.google.com/spreadsheets/d/…">', { hint: 'Hanya DIBACA, tidak pernah diubah. Nama sheet & judul kolom harus sama dengan skema aplikasi ini.' }) +
        '<div class="fld"><span>Data yang diimpor</span><div class="chips" style="flex-wrap:wrap">' + daftar.map(function (s) { return '<label class="cek chip"><input type="checkbox" data-sh value="' + s + '"' + (s === 'Absensi' ? '' : ' checked') + '> ' + s.replace(/_/g, ' ') + '</label>'; }).join('') + '</div></div></div>' +
        '<div data-tp class="hide">' + fld('Jenis data', '<select class="in" name="sheet">' + opsi(daftar, 'Guru') + '</select>') + '<div class="mt-s"><small class="mut">Kolom: <span data-kol></span></small></div>' +
        fld('Data (baris pertama = judul kolom)', '<textarea class="in" name="tempel" rows="8" placeholder="nama\tnip\tid_lembaga\t…"></textarea>', { hint: 'Kolom id_lembaga boleh diisi nama/singkatan lembaga (mis. MI 1).' }) + '</div>' +
        '<label class="cek mt"><input type="checkbox" name="timpa"> Perbarui data yang sudah ada (default: hanya menambah yang baru)</label>' +
        '<div class="row mt"><span class="sp"></span><button class="btn soft" data-dry>' + ikon('search') + 'Pindai (Dry-run)</button><button class="btn" data-run>' + ikon('play_arrow') + 'Jalankan Impor</button></div></form><div data-hasil class="mt"></div></div>' +
        '<div class="card"><div class="card-h"><h3>' + ikon('checklist') + ' Langkah Aman</h3></div><ol class="sm" style="padding-left:18px;margin:0;line-height:1.8"><li>Klik <b>Pindai</b> — hitung data baru/diperbarui tanpa menulis apa pun.</li><li>Periksa peringatan (lembaga tak dikenal, baris ganda).</li><li>Klik <b>Jalankan Impor</b>. Aman diulang: data yang sama tidak menjadi ganda.</li><li>Sebelum pindah penuh, jalankan sekali lagi untuk menangkap data terbaru (delta).</li></ol>' +
        '<div class="note mt">' + ikon('info') + ' Urutan otomatis: Lembaga → Guru → Lokasi → Keuangan → Mutasi → Absensi → Surat.</div></div></div>';
      var f = $('[data-f]', isi), mode = 'ss';
      f.onsubmit = function (e) { e.preventDefault(); };
      var kol = function () { $('[data-kol]', isi).textContent = (info[$('[name=sheet]', f).value] || []).join(', '); }; kol();
      $('[name=sheet]', f).onchange = kol;
      $$('[data-m]', isi).forEach(function (b) { b.onclick = function () { mode = b.getAttribute('data-m'); $$('[data-m]', isi).forEach(function (x) { x.classList.toggle('on', x === b); }); $('[data-ss]', isi).classList.toggle('hide', mode !== 'ss'); $('[data-tp]', isi).classList.toggle('hide', mode === 'ss'); }; });
      var jalan = function (dry, btn) {
        var d = UI.nilaiForm(f), p = { dryRun: dry, timpa: !!d.timpa };
        if (mode === 'ss') { p.sumber = d.sumber; p.sheets = $$('[data-sh]', isi).filter(function (c) { return c.checked; }).map(function (c) { return c.value; }); if (!p.sumber) return UI.toast('Isi URL spreadsheet lama.', 'warn'); }
        else { p.sheets = [d.sheet]; p.baris = urai(d.tempel); if (!p.baris.length) return UI.toast('Tempel data dengan baris judul kolom.', 'warn'); }
        UI.sibuk(btn, true);
        (dry ? API.panggil('impor.jalankan', p, true) : API.Data.tulis('impor.jalankan', p)).then(function (r) {
          UI.sibuk(btn, false); var h = r.data;
          if (!dry) { API.Data.reset(); App.segarkanBoot(true); UI.toast('Impor selesai.'); }
          $('[data-hasil]', isi).innerHTML = '<div class="note ' + (dry ? '' : 'ok') + ' mb">' + ikon(dry ? 'search' : 'task_alt') + ' ' + (dry ? 'Hasil pindai — belum ada data yang ditulis.' : 'Impor selesai.') + ' Sumber: <b>' + esc(h.sumber) + '</b></div>' +
            UI.tabel([{ l: 'Data', judul: true, f: function (x) { return '<b>' + esc(x.s.replace(/_/g, ' ')) + '</b>'; } }, { l: 'Di sumber', kelas: 'r', k: 'sumber' }, { l: 'Ditambah', kelas: 'r', f: function (x) { return '<b class="up">' + x.ditambah + '</b>'; } }, { l: 'Diperbarui', kelas: 'r', k: 'diperbarui' }, { l: 'Dilewati', kelas: 'r', k: 'dilewati' }],
              Object.keys(h.laporan).map(function (s) { return Object.assign({ s: s }, h.laporan[s]); }), { kosong: 'Tidak ada data.' }) +
            (h.peringatan.length ? '<div class="note warn mt"><b>Peringatan</b><ul class="sm" style="margin:6px 0 0;padding-left:18px">' + h.peringatan.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '');
        }, function (e) { UI.sibuk(btn, false); UI.galat(e); });
      };
      $('[data-dry]', isi).onclick = function () { jalan(true, this); };
      $('[data-run]', isi).onclick = function () { var b = this; UI.konfirmasi({ judul: 'Jalankan impor?', pesan: 'Data baru akan ditulis ke database. Proses aman diulang.', ok: 'Jalankan' }).then(function (y) { if (y) jalan(false, b); }); };
    });
    function urai(t) {
      var b = String(t || '').split(/\r?\n/).filter(function (x) { return x.trim(); }); if (b.length < 2) return [];
      var sep = b[0].indexOf('\t') >= 0 ? '\t' : b[0].indexOf(';') >= 0 ? ';' : ',', h = b[0].split(sep).map(function (x) { return x.trim(); });
      return b.slice(1).map(function (r) { var v = r.split(sep), o = {}; h.forEach(function (k, i) { o[k] = (v[i] || '').trim(); }); return o; });
    }
  }

  /* ---------------- Log aktivitas ---------------- */
  /* ---------------- Mode Demo (uji coba dengan data contoh) ---------------- */
  var NAMA_TABEL = { Absensi: 'Absensi', Keuangan_Lembaga: 'Transaksi lembaga', Keuangan_Yayasan: 'Kas yayasan', Mutasi_Dana: 'Mutasi dana', SK_Pengangkatan: 'SK pengangkatan',
    Surat_Mengajar: 'Surat mengajar', Notifikasi: 'Notifikasi', Log_Aktivitas: 'Log aktivitas', Lokasi_Lembaga: 'Titik lokasi absen', AntrianNotif: 'Antrean notifikasi',
    CRM_Kontak: 'Kontak CRM', CRM_Interaksi: 'Interaksi CRM', Guru: 'Guru', Pengguna: 'Akun pengguna' };
  function tabDemo(ctx, isi) {
    ctx.lihat('demo.info', {}, function (d) {
      var rinci = Object.keys(d.per_tabel || {}).map(function (t) { return '<dt>' + esc(NAMA_TABEL[t] || t) + '</dt><dd>' + UI.ribuan(d.per_tabel[t]) + ' baris</dd>'; }).join('');
      isi.innerHTML = '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));align-items:start">' +
        '<div class="card"><div class="card-h"><span class="tile sm">' + ikon('science') + '</span><h3>Mode Demo</h3><span class="sp"></span>' +
          '<span class="st ' + (d.aktif ? 'st-wait' : 'st-mut') + '">' + (d.aktif ? 'AKTIF' : 'NONAKTIF') + '</span></div>' +
          (d.aktif
            ? '<p class="sm" style="margin:0 0 10px">Aplikasi berisi <b>data contoh</b> untuk uji coba: guru, akun tiap peran, transaksi 6 bulan, mutasi dana, dan absensi. Semua pengguna melihat label <b>MODE DEMO</b>, dan halaman masuk menampilkan tombol akun contoh.</p>' +
              '<div class="note warn mb">' + ikon('warning') + ' Saat dinonaktifkan, semua data contoh <b>dan semua yang dibuat oleh/untuk akun &amp; guru contoh</b> selama uji coba (absen, transaksi, SK, surat) dihapus permanen. Data yang Anda buat dengan akun asli tetap aman.</div>' +
              '<button class="btn danger blk" data-mati>' + ikon('delete_sweep') + 'Nonaktifkan &amp; Hapus Data Contoh</button>'
            : '<p class="sm" style="margin:0 0 10px">Nyalakan untuk mencoba semua fitur dengan <b>data contoh</b> sebelum memasukkan data asli. Data contoh diberi penanda khusus sehingga bisa dihapus bersih kapan saja tanpa menyentuh data asli.</p>' +
              '<ul class="sm" style="margin:0 0 12px;padding-left:18px;line-height:1.7"><li>20 guru dan akun per peran (Ketua, Bendahara, Kepala Sekolah, Bendahara Lembaga, Guru) bersandi <b>Contoh123</b></li><li>Transaksi keuangan &amp; kas 6 bulan terakhir, mutasi dana, dan absensi ±1 bulan</li><li>Titik lokasi absen untuk lembaga yang belum punya</li></ul>' +
              '<button class="btn blk" data-nyala>' + ikon('play_arrow') + 'Aktifkan Mode Demo</button>') + '</div>' +
        '<div class="card"><div class="card-h"><span class="tile sm">' + ikon('dataset') + '</span><h3>Data Contoh Saat Ini</h3></div>' +
          (d.total ? '<dl class="kv">' + rinci + '<dt><b>Total</b></dt><dd><b>' + UI.ribuan(d.total) + ' baris</b></dd></dl>' : '<div class="empty">' + ikon('dataset') + 'Tidak ada data contoh.</div>') +
          (d.akun && d.akun.length ? '<h4 class="mt" style="margin-bottom:6px">Akun contoh (sandi <code>' + esc(d.sandi) + '</code>)</h4><div class="col" style="gap:4px">' +
            d.akun.map(function (a) { return '<div class="row sm"><span class="ell"><b>' + esc(a.peran) + '</b> · ' + esc(a.nama) + '</span><span class="sp"></span><code class="xs">' + esc(a.email) + '</code></div>'; }).join('') + '</div>' : '') +
        '</div></div>';
      function jalankan(aksi, btn) {
        UI.sibuk(btn, true);
        return ctx.tulis(aksi, {}, [['demo.info', {}], ['auth.boot', {}]]).then(function () {
          API.Data.reset(); App.segarkanBoot(true); tabDemo(ctx, isi);       // data berubah besar-besaran → kosongkan cache
        }, function (e) { UI.sibuk(btn, false); UI.toast(e.message, 'err'); });
      }
      var n = $('[data-nyala]', isi), m = $('[data-mati]', isi);
      if (n) n.onclick = function () {
        UI.konfirmasi({ judul: 'Aktifkan mode demo?', ikon: 'science', pesan: 'Data contoh (guru, akun, transaksi, absensi) akan ditambahkan. Proses ±10–30 detik.', ok: 'Aktifkan' })
          .then(function (y) { if (y) jalankan('demo.aktifkan', n); });
      };
      if (m) m.onclick = function () {
        UI.konfirmasi({ judul: 'Hapus semua data contoh?', bahaya: true, pesan: UI.ribuan(d.total) + ' baris data contoh beserta data yang dibuat akun contoh akan dihapus permanen dan tidak bisa dikembalikan. Mode demo dimatikan.', ok: 'Ya, Hapus & Nonaktifkan' })
          .then(function (y) { if (y) jalankan('demo.nonaktifkan', m); });
      };
    });
  }

  function tabLog(ctx, isi) {
    var cari = ctx.q.cari || '';
    ctx.lihat('log.list', cari ? { cari: cari } : {}, function (rows) {
      isi.innerHTML = '<div class="card"><div class="toolbar"><label class="cari">' + ikon('search') + '<input data-cari placeholder="Cari nama, aksi, detail…" value="' + esc(cari) + '"></label><span class="sp"></span><small class="mut">' + rows.length + ' entri terbaru</small></div><div id="tbl"></div></div>';
      $('#tbl', isi).innerHTML = UI.tabel([
        { l: 'Waktu', f: function (l) { return '<small>' + esc(UI.tgl(l.waktu, true)) + ' ' + esc(String(l.waktu).slice(11, 16)) + '</small>'; } },
        { l: 'Pengguna', judul: true, f: function (l) { return '<b>' + esc(l.nama) + '</b><br><small class="mut">' + esc(l.peran || '') + '</small>'; } },
        { l: 'Aksi', f: function (l) { return '<span class="chip" style="padding:2px 8px;font-size:11px">' + esc(l.aksi) + '</span>'; } },
        { l: 'Detail', sembunyiHP: true, f: function (l) { return '<small>' + esc(l.entitas) + (l.detail ? ' · ' + esc(l.detail) : '') + '</small>'; } }
      ], rows, { kosong: 'Belum ada aktivitas.', ikonKosong: 'history' });
      var c = $('[data-cari]', isi); c.addEventListener('input', UI.debounce(function () { ctx.q.cari = c.value.trim(); App.setQ(ctx.q, true); tabLog(ctx, isi); }, 350));
      if (cari) { c.focus(); c.setSelectionRange(cari.length, cari.length); }
    });
  }
})();
