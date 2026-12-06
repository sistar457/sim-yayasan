/* =====================================================================
 * hal-surat.js — SK Pengangkatan & Surat Keterangan Mengajar
 *  • Nomor otomatis & tidak pernah bolong (server), PDF dari template Docs
 *  • Surat Mengajar massal: antrean + proses bertahap dengan progres
 *  • Guru: hanya melihat & mengunduh surat miliknya yang sudah terbit
 * ===================================================================== */
(function () {
  var Hal = window.Hal = window.Hal || {}, $ = UI.$, $$ = UI.$$, esc = UI.esc, ikon = UI.ikon, fld = UI.fld, opsi = UI.opsi;
  function p(q, jenis) { var o = {}; if (q.l) o.id_lembaga = q.l; if (q.status) o.status = q.status; if (jenis === 'SM' && q.ta) o.tahun_ajaran = q.ta; return o; }
  function bisaBuat(jenis) { var r = App.peran(); return jenis === 'SK' ? r === 'superadmin' : (r === 'superadmin' || r === 'kepsek'); }

  Hal.surat = {
    judul: 'SK & Surat', sub: 'SK Pengangkatan dan Surat Keterangan Mengajar',
    pre: function (q) { q = q || {}; return App.peran() === 'guru' ? [['sk.list', {}], ['sm.list', {}]] : [[(q.tab || 'sk') === 'sm' ? 'sm.list' : 'sk.list', p(q, (q.tab || 'sk').toUpperCase())]]; },
    render: function (ctx) {
      if (App.peran() === 'guru') return suratSaya(ctx);
      var tab = ctx.q.tab || 'sk', jenis = tab === 'sm' ? 'SM' : 'SK';
      ctx.el.innerHTML = '<div class="tabs"><button class="tab' + (tab === 'sk' ? ' on' : '') + '" data-tab="sk">' + ikon('workspace_premium') + 'SK Pengangkatan</button><button class="tab' + (tab === 'sm' ? ' on' : '') + '" data-tab="sm">' + ikon('history_edu') + 'Surat Mengajar</button></div><div id="isi">' + UI.skeleton() + '</div>';
      $$('[data-tab]', ctx.el).forEach(function (b) { b.onclick = function () { ctx.q = { tab: b.getAttribute('data-tab') }; App.setQ(ctx.q); Hal.surat.render(ctx); }; });
      var isi = $('#isi', ctx.el), S = { cari: '' };
      ctx.lihat(jenis === 'SK' ? 'sk.list' : 'sm.list', p(ctx.q, jenis), function (rows) {
        S.rows = rows;
        if (!$('[data-cari]', isi)) {
          var ta = UI.wib().tahun, daftarTA = [(ta - 1) + '/' + ta, ta + '/' + (ta + 1), (ta + 1) + '/' + (ta + 2)];
          isi.innerHTML = '<div class="card"><div class="toolbar"><label class="cari">' + ikon('search') + '<input placeholder="Cari nomor, nama, jabatan…" data-cari></label>' +
            (App.yayasan() ? '<select class="in" data-fl>' + App.opsiLembaga(ctx.q.l) + '</select>' : '') +
            (jenis === 'SM' ? '<select class="in" data-ta>' + opsi(daftarTA, ctx.q.ta, 'Semua tahun ajaran') + '</select>' : '') +
            '<select class="in" data-fs>' + opsi(['Terbit', 'Antri', 'Proses', 'Gagal', 'Ditarik'], ctx.q.status, 'Semua status') + '</select><span class="sp"></span>' +
            (jenis === 'SM' && bisaBuat('SM') ? '<button class="btn ghost" data-proses title="Lanjutkan antrean">' + ikon('autorenew') + '<span>Proses Antrean</span></button>' : '') +
            (bisaBuat(jenis) ? '<button class="btn" data-baru>' + ikon('add') + (jenis === 'SK' ? 'Buat SK' : 'Buat Surat Mengajar') + '</button>' : '') + '</div><div id="ring" class="chips mb"></div><div id="tbl"></div></div>';
          $('[data-cari]', isi).addEventListener('input', UI.debounce(function (e) { S.cari = e.target.value.trim().toLowerCase(); gambar(); }, 120));
          var ubahQ = function (k, v) { ctx.q[k] = v; App.setQ(ctx.q); Hal.surat.render(ctx); };
          if ($('[data-fl]', isi)) $('[data-fl]', isi).onchange = function () { ubahQ('l', this.value); };
          if ($('[data-ta]', isi)) $('[data-ta]', isi).onchange = function () { ubahQ('ta', this.value); };
          $('[data-fs]', isi).onchange = function () { ubahQ('status', this.value); };
          var bb = $('[data-baru]', isi); if (bb) bb.onclick = function () { (jenis === 'SK' ? formSK : formSM)(ctx); };
          var bp = $('[data-proses]', isi); if (bp) bp.onclick = function () { prosesAntrean(ctx); };
        }
        gambar();
        if (ctx.q.baru && bisaBuat(jenis)) { delete ctx.q.baru; App.setQ(ctx.q); (jenis === 'SK' ? formSK : formSM)(ctx); }
      });
      function gambar() {
        var rows = S.rows.filter(function (r) { return !S.cari || (r.no_surat + ' ' + r.nama_guru + ' ' + r.jabatan + ' ' + (r.mapel || '')).toLowerCase().indexOf(S.cari) >= 0; });
        var hit = {}; S.rows.forEach(function (r) { hit[r.status] = (hit[r.status] || 0) + 1; });
        $('#ring', isi).innerHTML = ['Terbit', 'Antri', 'Gagal', 'Ditarik'].filter(function (s) { return hit[s]; }).map(function (s) { return UI.st(s).replace('</span>', ' · ' + hit[s] + '</span>'); }).join('');
        $('#tbl', isi).innerHTML = UI.tabel([
          { l: 'Nomor', judul: true, f: function (r) { return r.no_surat ? '<b>' + esc(r.no_surat) + '</b>' : '<span class="mut">(menunggu nomor)</span>'; } },
          { l: 'Guru', f: function (r) { return '<b>' + esc(r.nama_guru) + '</b><div class="xs mut">' + esc([r.niy ? 'NIY ' + r.niy : '', r.nip].filter(Boolean).join(' · ')) + '</div>'; } }, { l: 'Lembaga', k: 'nama_lembaga' },
          jenis === 'SK' ? { l: 'Jabatan', k: 'jabatan' } : { l: 'Mapel / Kelas', f: function (r) { return esc(r.mapel || '-') + (r.kelas ? '<div class="xs mut">Kelas ' + esc(r.kelas) + (r.jam_per_minggu ? ' · ' + esc(r.jam_per_minggu) + ' JP' : '') + '</div>' : ''); } },
          { l: jenis === 'SK' ? 'Berlaku' : 'Tahun Ajaran', f: function (r) { return jenis === 'SK' ? UI.tgl(r.tgl_berlaku, true) + (r.tgl_berakhir ? ' – ' + UI.tgl(r.tgl_berakhir, true) : '') : esc(r.tahun_ajaran); } },
          { l: 'Status', f: function (r) { return UI.st(r.status) + (r.status === 'Gagal' && r.catatan ? '<div class="xs" style="color:var(--danger);max-width:220px">' + esc(r.catatan) + '</div>' : ''); } },
          { l: '', kelas: 'aksi', f: function (r) { return (r.ada_pdf ? '<button class="btn sm soft" data-pdf="' + esc(r.id) + '">' + ikon('picture_as_pdf') + 'PDF</button>' : '') + '<button class="btn sm ghost" data-menu="' + esc(r.id) + '">' + ikon('more_horiz') + '</button>'; } }
        ], rows, { kosong: 'Belum ada surat.', ikonKosong: 'description' });
        $$('[data-pdf]', isi).forEach(function (b) { b.onclick = function () { UI.bukaBerkas(jenis.toLowerCase(), b.getAttribute('data-pdf')); }; });
        $$('[data-menu]', isi).forEach(function (b) {
          b.onclick = function () {
            var r = S.rows.filter(function (x) { return x.id === b.getAttribute('data-menu'); })[0], kelola = bisaBuat(jenis);
            UI.menuPop(b, [
              r.no_surat ? { ikon: 'qr_code_2', label: 'Salin link verifikasi', aksi: function () { UI.salin(location.href.split('#')[0] + '#/verifikasi?k=' + r.kode_verifikasi); } } : null,
              r.no_surat ? { ikon: 'verified', label: 'Buka halaman verifikasi', aksi: function () { window.open('#/verifikasi?k=' + r.kode_verifikasi, '_blank'); } } : null,
              kelola && ['Gagal', 'Antri'].indexOf(r.status) >= 0 ? { ikon: 'refresh', label: 'Proses / ulangi sekarang', aksi: function () {
                UI.toast('Memproses surat…', 'info', 1500);
                ctx.tulis('surat.ulang', { jenis: jenis, id: r.id }, [[jenis === 'SK' ? 'sk.list' : 'sm.list', p(ctx.q, jenis)]]).then(function () { App.ulang(); }, UI.galat);
              } } : null,
              kelola && r.status === 'Terbit' ? { ikon: 'block', label: 'Tarik surat', bahaya: true, aksi: function () {
                UI.konfirmasi({ judul: 'Tarik surat ' + r.no_surat + '?', pesan: 'Halaman verifikasi akan menampilkan status DITARIK. Nomor tidak dipakai ulang.', bahaya: true, ok: 'Tarik', input: { label: 'Alasan penarikan', wajib: true, min: 5 } }).then(function (alasan) {
                  if (alasan) ctx.tulis('surat.tarik', { jenis: jenis, id: r.id, alasan: alasan }, [[jenis === 'SK' ? 'sk.list' : 'sm.list', p(ctx.q, jenis)]]).then(function () { App.ulang(); }, UI.galat);
                });
              } } : null
            ]);
          };
        });
      }
    }
  };

  /* ---------------- Guru: surat saya ---------------- */
  function suratSaya(ctx) {
    ctx.el.innerHTML = UI.skeleton();
    var hasil = {}, gambar = function () {
      if (!hasil.SK || !hasil.SM) return;
      var semua = hasil.SK.map(function (s) { s.jenis = 'SK'; return s; }).concat(hasil.SM.map(function (s) { s.jenis = 'SM'; return s; }));
      ctx.el.innerHTML = '<div class="card"><div class="card-h"><h3>Surat Saya</h3><span class="sp"></span><span class="mut sm">' + semua.length + ' dokumen terbit</span></div>' + (semua.length ? semua.map(function (s) {
        return '<div class="list-i"><span class="tile ' + (s.jenis === 'SK' ? 'pur' : 'blu') + '">' + ikon(s.jenis === 'SK' ? 'workspace_premium' : 'history_edu') + '</span><div class="t"><b>' + (s.jenis === 'SK' ? 'SK Pengangkatan — ' + esc(s.jabatan) : 'Surat Mengajar ' + esc(s.tahun_ajaran)) + '</b><small>' + esc(s.no_surat) + ' · terbit ' + UI.tgl(s.terbit, true) + '</small></div>' +
          '<button class="btn sm soft" data-pdf="' + s.jenis.toLowerCase() + '|' + esc(s.id) + '">' + ikon('download') + '<span>PDF</span></button></div>';
      }).join('') : '<div class="empty">' + ikon('description') + 'Belum ada surat yang terbit untuk Anda.</div>') + '<p class="xs mut mt">Surat dicetak lalu ditandatangani manual oleh pejabat berwenang. Keaslian dapat dicek melalui QR pada surat.</p></div>';
      $$('[data-pdf]', ctx.el).forEach(function (b) { b.onclick = function () { var x = b.getAttribute('data-pdf').split('|'); UI.bukaBerkas(x[0], x[1]); }; });
    };
    ctx.lihat('sk.list', {}, function (d) { hasil.SK = d; gambar(); });
    ctx.lihat('sm.list', {}, function (d) { hasil.SM = d; gambar(); });
  }

  /* ---------------- Isian kustom template ---------------- */
  function htmlIsian(bidang) {
    if (!bidang || !bidang.length) return '';
    return '<div class="full"><div class="note mb">Isian tambahan dari template surat</div></div>' + bidang.map(function (b) {
      var nm = 'isian_' + b.kunci, inp = b.tipe === 'area' ? '<textarea name="' + nm + '" rows="2"></textarea>' : '<input name="' + nm + '" type="' + (b.tipe === 'tanggal' ? 'date' : b.tipe === 'angka' ? 'number' : 'text') + '">';
      return fld(b.label, inp, { wajib: b.wajib, full: b.tipe === 'area' });
    }).join('');
  }
  function ambilIsian(d) { var o = {}; Object.keys(d).forEach(function (k) { if (k.indexOf('isian_') === 0) { o[k.slice(6)] = d[k]; delete d[k]; } }); return o; }

  /* ---------------- Form SK ---------------- */
  function formSK(ctx) {
    var m = UI.modal({ judul: 'Buat SK Pengangkatan', ikon: 'workspace_premium', ukuran: 'lebar', isi: '<div class="sk" style="height:220px"></div>',
      tombol: [{ label: 'Batal' }, { label: 'Terbitkan SK', ikon: 'task', aksi: function (mm) {
        var f = $('form', mm.isi), d = UI.nilaiForm(f); d.isian = ambilIsian(d);
        return ctx.tulis('sk.buat', d, [['sk.list', p(ctx.q, 'SK')]]).then(function (r) {
          if (r.data.hasil.terbit) UI.konfirmasi({ judul: 'SK terbit', pesan: 'PDF SK tersimpan di Google Drive. Buka sekarang?', ok: 'Buka PDF', ikon: 'task_alt' }).then(function (y) { if (y) UI.bukaBerkas('sk', r.data.id); });
          App.ulang();
        });
      } }] });
    Promise.all([API.Data.ambil('guru.list', {}), API.Data.ambil('tpl.bidang', { jenis: 'SK' }).catch(function () { return []; })]).then(function (x) {
      var guru = x[0].filter(function (g) { return g.status === 'Aktif'; });
      m.isi.innerHTML = '<form class="frm">' + fld('Guru', '<select name="id_guru">' + opsi(guru.map(function (g) { return { v: g.id, l: g.nama + ' — ' + g.nama_lembaga + ' (' + g.jabatan + ')' }; }), '', 'Pilih guru') + '</select>', { wajib: true, full: true }) +
        fld('Jabatan yang diangkat', '<input name="jabatan" list="dlJab2"><datalist id="dlJab2"><option>Guru Tetap Yayasan</option><option>Guru Mapel</option><option>Wali Kelas</option><option>Kepala Sekolah</option><option>Wakil Kepala Sekolah</option><option>Bendahara Lembaga</option><option>Operator Sekolah</option></datalist>', { wajib: true }) +
        fld('Tanggal berlaku', '<input name="tgl_berlaku" type="date" value="' + UI.wib().tgl + '">', { wajib: true }) +
        fld('Tanggal berakhir (opsional)', '<input name="tgl_berakhir" type="date">', { hint: 'Kosongkan bila berlaku sampai selesai masa tugas.' }) +
        '<label class="cek"><input type="checkbox" name="perbarui_jabatan" checked> Perbarui jabatan di data guru</label>' + htmlIsian(x[1]) +
        '<div class="full note">Nomor surat dibuat otomatis oleh server (format diatur di Pengaturan). PDF dibuat dari template Google Docs, tanda tangan dilakukan manual setelah dicetak.</div></form>';
      var sel = $('[name=id_guru]', m.isi);
      sel.onchange = function () { var g = guru.filter(function (y) { return y.id === sel.value; })[0]; if (g && !$('[name=jabatan]', m.isi).value) $('[name=jabatan]', m.isi).value = g.jabatan; };
    }, function (e) { m.isi.innerHTML = '<div class="note err">' + esc(e.message) + '</div>'; });
  }

  /* ---------------- Form Surat Mengajar (massal) ---------------- */
  function formSM(ctx) {
    var ta = UI.wib(), taDef = (App.boot.cfg && App.boot.cfg.tahun_ajaran) || (ta.tahun + '/' + (ta.tahun + 1));
    var m = UI.modal({ judul: 'Buat Surat Keterangan Mengajar', ikon: 'history_edu', ukuran: 'lebar', isi: '<div class="sk" style="height:260px"></div>',
      tombol: [{ label: 'Batal' }, { label: 'Buat Surat', ikon: 'task', aksi: function (mm) {
        var f = $('form', mm.isi), d = UI.nilaiForm(f), items = [];
        $$('tr[data-g]', f).forEach(function (tr) { if ($('input[type=checkbox]', tr).checked) items.push({ id_guru: tr.getAttribute('data-g'), mapel: $('[data-k=mapel]', tr).value, kelas: $('[data-k=kelas]', tr).value, jam: $('[data-k=jam]', tr).value }); });
        if (!items.length) return Promise.reject({ message: 'Centang minimal satu guru.' });
        var isian = ambilIsian(d);
        return ctx.tulis('sm.buat', { tahun_ajaran: d.tahun_ajaran, tgl_berlaku: d.tgl_berlaku, tgl_berakhir: d.tgl_berakhir, isian: isian, items: items }, null, true).then(function (r) {
          var h = r.data;
          UI.toast(r.message + (h.terbit ? ' ' + h.terbit + ' langsung terbit.' : ''));
          if (h.dilewati.length) UI.toast('Dilewati: ' + h.dilewati.slice(0, 3).join('; ') + (h.dilewati.length > 3 ? ' …' : ''), 'warn', 6000);
          if (h.sisa > 0) setTimeout(function () { prosesAntrean(ctx, h.dibuat); }, 200); else App.ulang();
        });
      } }] });
    var idL = App.yayasan() || App.peran() === 'superadmin' ? (ctx.q.l || '') : '';
    Promise.all([API.Data.ambil('guru.list', idL ? { id_lembaga: idL } : {}), API.Data.ambil('tpl.bidang', { jenis: 'SM' }).catch(function () { return []; })]).then(function (x) {
      var guru = x[0].filter(function (g) { return g.status === 'Aktif'; });
      m.isi.innerHTML = '<form><div class="frm">' + fld('Tahun ajaran', '<input name="tahun_ajaran" value="' + esc(taDef) + '" placeholder="2026/2027">', { wajib: true }) +
        fld('Tanggal berlaku', '<input name="tgl_berlaku" type="date" value="' + UI.wib().tgl + '">') + fld('Tanggal berakhir', '<input name="tgl_berakhir" type="date">') + htmlIsian(x[1]) + '</div>' +
        '<div class="toolbar mt"><label class="cek"><input type="checkbox" data-semua> Pilih semua (' + guru.length + ' guru)</label><span class="sp"></span><label class="cari" style="max-width:260px">' + ikon('search') + '<input placeholder="Saring guru…" data-saring></label></div>' +
        '<div class="tbl-w" style="max-height:46vh;overflow:auto"><table class="tbl"><thead><tr><th></th><th>Guru</th><th>Mata pelajaran / tugas</th><th>Kelas</th><th>JP/minggu</th></tr></thead><tbody>' +
        guru.map(function (g) { return '<tr data-g="' + esc(g.id) + '" data-n="' + esc((g.nama + ' ' + g.nama_lembaga).toLowerCase()) + '"><td><input type="checkbox" style="width:18px;height:18px;accent-color:var(--primary-mid)"></td><td><b>' + esc(g.nama) + '</b><div class="xs mut">' + esc(g.nama_lembaga) + ' · ' + esc(g.jabatan) + '</div></td>' +
          '<td><input class="in" data-k="mapel" value="' + esc(g.mapel || '') + '" style="height:36px;min-width:150px"></td><td><input class="in" data-k="kelas" style="height:36px;width:90px" placeholder="7A"></td><td><input class="in" data-k="jam" type="number" min="0" style="height:36px;width:80px"></td></tr>'; }).join('') +
        '</tbody></table></div><p class="xs mut mt">Guru yang sudah memiliki surat pada tahun ajaran yang sama otomatis dilewati. Surat diproses bertahap (antrean) agar tidak terkena batas waktu server.</p></form>';
      $('[data-semua]', m.isi).onchange = function () { var c = this.checked; $$('tr[data-g]', m.isi).forEach(function (tr) { if (tr.style.display !== 'none') $('input[type=checkbox]', tr).checked = c; }); };
      $('[data-saring]', m.isi).addEventListener('input', function () { var q = this.value.toLowerCase(); $$('tr[data-g]', m.isi).forEach(function (tr) { tr.style.display = tr.getAttribute('data-n').indexOf(q) >= 0 ? '' : 'none'; }); });
    }, function (e) { m.isi.innerHTML = '<div class="note err">' + esc(e.message) + '</div>'; });
  }

  /** Proses antrean Surat Mengajar bertahap dengan progres (tiap panggilan ≤3 surat). */
  function prosesAntrean(ctx, total) {
    var berhenti = false, sel = 0, gagal = 0;
    var m = UI.modal({ judul: 'Memproses Surat Mengajar', ikon: 'autorenew', ukuran: 'kecil', wajib: true,
      isi: '<p class="sm" data-t>Menyiapkan…</p><div class="bar" style="height:12px"><i data-b style="width:3%"></i></div><p class="xs mut mt">Tetap di halaman ini. Bila ditutup, sisa antrean dilanjutkan otomatis oleh server tiap menit.</p>',
      saatTutup: function () { berhenti = true; App.ulang(); }, tombol: [{ label: 'Tutup', kelas: 'ghost' }] });
    var langkah = function () {
      if (berhenti) return;
      API.Data.tulis('sm.proses', {}).then(function (r) {
        var h = r.data; sel += h.terbit; gagal += h.gagal;
        var tot = total || (sel + gagal + h.sisa), pr = tot ? Math.round((sel + gagal) / tot * 100) : 100;
        $('[data-b]', m.el).style.width = Math.max(3, pr) + '%';
        $('[data-t]', m.el).textContent = 'Terbit ' + sel + (gagal ? ' · gagal ' + gagal : '') + ' · sisa ' + h.sisa;
        if (h.sisa > 0 && (h.terbit + h.gagal) > 0) setTimeout(langkah, 150);
        else { $('[data-t]', m.el).textContent = 'Selesai: ' + sel + ' terbit' + (gagal ? ', ' + gagal + ' gagal (gunakan menu ⋯ → Ulangi)' : '') + (h.sisa ? ', ' + h.sisa + ' masih antre' : '') + '.'; $('[data-b]', m.el).style.width = '100%'; }
      }, function (e) { $('[data-t]', m.el).textContent = e.message; });
    };
    langkah();
  }
})();
