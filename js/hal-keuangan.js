/* =====================================================================
 * hal-keuangan.js — Keuangan Lembaga (input + audit) & Mutasi Dana
 *  • Kepsek/Bendahara Lembaga: catat transaksi + bukti wajib (≤5 MB)
 *  • Bendahara Yayasan/SA: audit massal (Terverifikasi / Perlu Perbaikan)
 *  • Mutasi dua sisi otomatis: Setor (lembaga→yayasan), Cair (yayasan→lembaga)
 *  • Kas Yayasan: pemasukan/pengeluaran yayasan
 * ===================================================================== */
(function () {
  var Hal = window.Hal = window.Hal || {}, $ = UI.$, $$ = UI.$$, esc = UI.esc, ikon = UI.ikon, fld = UI.fld, opsi = UI.opsi;
  var SISTEM = ['Setoran ke Yayasan', 'Pencairan Yayasan', 'Setoran Lembaga', 'Pencairan ke Lembaga'];
  function peran() { return App.peran(); }
  function inputLembaga() { return ['kepsek', 'bendahara_lembaga'].indexOf(peran()) >= 0; }
  function auditor() { return ['bendahara_yayasan', 'superadmin'].indexOf(peran()) >= 0; }
  function kat(jenis, kas) { var k = (App.boot.cfg.kategori || {})[(kas ? 'kas_' : '') + jenis] || []; return k.filter(function (x) { return SISTEM.indexOf(x) < 0; }); }
  function bukti(r, jenis) { return r.link_bukti ? '<button class="btn sm ghost" data-bukti="' + jenis + '|' + esc(r.id) + '" title="Lihat bukti">' + ikon('receipt') + '</button>' : ''; }
  function pasangBukti(el) { $$('[data-bukti]', el).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); var x = b.getAttribute('data-bukti').split('|'); UI.bukaBerkas(x[0], x[1]); }; }); }
  function nominal(r) { return '<span class="nom ' + (r.jenis === 'masuk' ? 'up' : 'down') + '">' + (r.jenis === 'masuk' ? '+' : '-') + UI.rp(r.nominal) + '</span>'; }
  function pKeu(q) {
    var o = {}; if (q.l) o.id_lembaga = q.l; if (q.status) o.status = q.status; if (q.jenis) o.jenis = q.jenis;
    var b = q.bulan === undefined ? (q.status ? '' : UI.wib().bulan) : q.bulan; if (b) o.bulan = b; return o;
  }
  function kpi(items) { return '<div class="grid g4 m2">' + items.map(function (x) { return '<div class="card"><div class="kpi"><span class="tile ' + (x[3] || '') + '">' + ikon(x[2]) + '</span><div class="ell"><b class="ell">' + x[1] + '</b><small>' + x[0] + '</small></div></div></div>'; }).join('') + '</div>'; }

  /* =========================== KEUANGAN =========================== */
  Hal.keuangan = {
    judul: 'Keuangan', sub: function () { return auditor() ? 'Audit transaksi seluruh lembaga' : App.yayasan() ? 'Keuangan seluruh lembaga' : 'Kas ' + (App.boot.me.nama_lembaga || 'lembaga'); },
    pre: function (q) { return [['keu.list', pKeu(q || {})]]; },
    render: function (ctx) {
      ctx.el.innerHTML = UI.skeleton();
      var S = { pilih: {}, cari: '' }, q = ctx.q, pl = pKeu(q);
      ctx.lihat('keu.list', pl, function (d) {
        S.d = d; S.pilih = {};
        var r = d.ringkas, bulanVal = pl.bulan || '';
        ctx.el.innerHTML = kpi([['Pemasukan' + (bulanVal ? ' ' + UI.BLN[+bulanVal.slice(5) - 1] : ''), UI.rp(r.masuk), 'south_west', ''], ['Pengeluaran' + (bulanVal ? ' ' + UI.BLN[+bulanVal.slice(5) - 1] : ''), UI.rp(r.keluar), 'north_east', 'ora'],
          ['Saldo kas ' + (q.l ? App.namaL(q.l) : App.yayasan() ? 'semua lembaga' : 'lembaga'), UI.rp(r.saldo_total), 'account_balance_wallet', 'blu'], [r.menunggu + ' menunggu · ' + r.perbaikan + ' perbaikan', 'Status Audit', 'fact_check', r.perbaikan ? 'red' : 'pur']]) +
          '<div class="card mt"><div class="toolbar"><label class="cari">' + ikon('search') + '<input placeholder="Cari keterangan / kategori…" data-cari></label>' +
          '<input type="month" class="in" data-bln value="' + esc(bulanVal) + '" title="Kosongkan untuk semua periode">' + (App.yayasan() ? '<select class="in" data-fl>' + App.opsiLembaga(q.l) + '</select>' : '') +
          '<select class="in" data-fj>' + opsi([{ v: 'masuk', l: 'Pemasukan' }, { v: 'keluar', l: 'Pengeluaran' }], q.jenis, 'Semua jenis') + '</select><span class="sp"></span>' +
          (inputLembaga() ? '<button class="btn" data-baru>' + ikon('add') + 'Catat Transaksi</button>' : '') + '</div>' +
          '<div class="chips mb">' + ['', 'Menunggu', 'Perlu Perbaikan', 'Terverifikasi'].map(function (s) { return '<button class="chip' + ((q.status || '') === s ? ' on' : '') + '" data-st="' + s + '">' + (s || 'Semua status') + '</button>'; }).join('') + '</div>' +
          (auditor() ? '<div class="note hide mb" data-aksi-massal><div class="row wrap"><b data-n></b><span class="sp"></span><button class="btn sm" data-ver>' + ikon('verified') + 'Verifikasi</button><button class="btn sm danger" data-per>' + ikon('report') + 'Perlu Perbaikan</button></div></div>' : '') +
          '<div id="tbl"></div></div>';
        var ubahQ = function (k, v) { ctx.q[k] = v; App.setQ(ctx.q); Hal.keuangan.render(ctx); };
        $('[data-bln]', ctx.el).onchange = function () { ubahQ('bulan', this.value); };
        var fl = $('[data-fl]', ctx.el); if (fl) fl.onchange = function () { ubahQ('l', fl.value); };
        $('[data-fj]', ctx.el).onchange = function () { ubahQ('jenis', this.value); };
        $$('[data-st]', ctx.el).forEach(function (b) { b.onclick = function () { ubahQ('status', b.getAttribute('data-st')); }; });
        $('[data-cari]', ctx.el).addEventListener('input', UI.debounce(function (e) { S.cari = e.target.value.trim().toLowerCase(); gambar(); }, 120));
        var bb = $('[data-baru]', ctx.el); if (bb) bb.onclick = function () { formTrx(ctx, null, 'masuk'); };
        if (auditor()) {
          $('[data-ver]', ctx.el).onclick = function () { audit(ctx, Object.keys(S.pilih), 'Terverifikasi'); };
          $('[data-per]', ctx.el).onclick = function () { audit(ctx, Object.keys(S.pilih), 'Perlu Perbaikan'); };
        }
        gambar();
        if (q.baru && inputLembaga()) { var j = q.baru; delete ctx.q.baru; App.setQ(ctx.q); formTrx(ctx, null, j === 'keluar' ? 'keluar' : 'masuk'); }
      });
      function gambar() {
        var rows = S.d.rows.filter(function (x) { return !S.cari || (x.keterangan + ' ' + x.kategori + ' ' + x.nama_lembaga).toLowerCase().indexOf(S.cari) >= 0; });
        var bisaAudit = function (x) { return auditor() && !x.ref_mutasi && x.status !== 'Terverifikasi'; };
        $('#tbl', ctx.el).innerHTML = UI.tabel([
          auditor() ? { l: '', f: function (x) { return bisaAudit(x) ? '<input type="checkbox" data-pilih="' + esc(x.id) + '" style="width:18px;height:18px;accent-color:var(--primary-mid)">' : ''; } } : null,
          { l: 'Transaksi', judul: true, f: function (x) { return '<div class="row"><span class="tile sm ' + (x.jenis === 'masuk' ? '' : 'ora') + '">' + ikon(x.jenis === 'masuk' ? 'south_west' : 'north_east') + '</span><div style="min-width:0"><b>' + esc(x.keterangan) + '</b><div class="xs mut">' + esc(x.kategori) + (x.ref_mutasi ? ' · otomatis dari mutasi' : '') + '</div></div></div>'; } },
          App.yayasan() ? { l: 'Lembaga', k: 'nama_lembaga' } : null, { l: 'Tanggal', f: function (x) { return UI.tgl(x.tanggal, true); } },
          { l: 'Nominal', kelas: 'r', f: nominal },
          { l: 'Status', f: function (x) { return UI.st(x.status) + (x.catatan_audit && x.status === 'Perlu Perbaikan' ? '<div class="xs" style="color:var(--danger);max-width:240px">' + esc(x.catatan_audit) + '</div>' : ''); } },
          { l: '', kelas: 'aksi', f: function (x) {
            var ubah = inputLembaga() && !x.ref_mutasi && ['Menunggu', 'Perlu Perbaikan'].indexOf(x.status) >= 0;
            return bukti(x, 'keu') + (ubah ? '<button class="btn sm ' + (x.status === 'Perlu Perbaikan' ? 'warn' : 'ghost') + '" data-ubah="' + esc(x.id) + '">' + ikon('edit') + (x.status === 'Perlu Perbaikan' ? 'Perbaiki' : '') + '</button><button class="btn sm ghost" data-batal="' + esc(x.id) + '" title="Batalkan">' + ikon('delete') + '</button>' : '') +
              (bisaAudit(x) ? '<button class="btn sm soft" data-cek="' + esc(x.id) + '" title="Verifikasi">' + ikon('check') + '</button>' : '');
          } }
        ].filter(Boolean), rows, { kosong: 'Tidak ada transaksi pada filter ini.', ikonKosong: 'receipt_long' });
        pasangBukti(ctx.el);
        var cari = function (id) { return S.d.rows.filter(function (x) { return x.id === id; })[0]; };
        $$('[data-ubah]', ctx.el).forEach(function (b) { b.onclick = function () { var x = cari(b.getAttribute('data-ubah')); formTrx(ctx, x, x.jenis); }; });
        $$('[data-batal]', ctx.el).forEach(function (b) {
          b.onclick = function () { var x = cari(b.getAttribute('data-batal')); UI.konfirmasi({ judul: 'Batalkan transaksi?', pesan: x.keterangan + ' (' + UI.rp(x.nominal) + ')', bahaya: true, ok: 'Batalkan' }).then(function (y) { if (y) ctx.tulis('keu.hapus', { id: x.id }, [['keu.list', pKeu(ctx.q)]]).then(function () { App.ulang(); }, UI.galat); }); };
        });
        $$('[data-cek]', ctx.el).forEach(function (b) { b.onclick = function () { audit(ctx, [b.getAttribute('data-cek')], 'Terverifikasi'); }; });
        $$('[data-pilih]', ctx.el).forEach(function (c) {
          c.onchange = function () {
            if (c.checked) S.pilih[c.getAttribute('data-pilih')] = 1; else delete S.pilih[c.getAttribute('data-pilih')];
            c.closest('tr').classList.toggle('pilih', c.checked);
            var n = Object.keys(S.pilih).length, box = $('[data-aksi-massal]', ctx.el); box.classList.toggle('hide', !n); $('[data-n]', box).textContent = n + ' transaksi dipilih';
          };
        });
      }
    }
  };
  function audit(ctx, ids, status) {
    if (!ids.length) return UI.toast('Pilih transaksi terlebih dahulu.', 'warn');
    var kirim = function (cat) { return ctx.tulis('keu.audit', { ids: ids, status: status, catatan: cat || '' }, [['keu.list', pKeu(ctx.q)]]).then(function () { App.ulang(); }, UI.galat); };
    if (status === 'Terverifikasi') return UI.konfirmasi({ judul: 'Verifikasi ' + ids.length + ' transaksi?', pesan: 'Transaksi terverifikasi tidak dapat diubah lagi oleh lembaga.', ok: 'Verifikasi', ikon: 'verified' }).then(function (y) { if (y) kirim(''); });
    UI.konfirmasi({ judul: 'Tandai perlu perbaikan', pesan: ids.length + ' transaksi akan dikembalikan ke lembaga beserta catatan.', ok: 'Kirim catatan', bahaya: true, input: { label: 'Catatan untuk lembaga', wajib: true, min: 5, ph: 'Contoh: foto nota buram, nominal tidak sesuai' } }).then(function (c) { if (c) kirim(c); });
  }
  function formTrx(ctx, x, jenis) {
    x = x || {};
    var m = UI.modal({ judul: x.id ? (x.status === 'Perlu Perbaikan' ? 'Perbaiki Transaksi' : 'Ubah Transaksi') : 'Catat Transaksi', ikon: 'receipt_long', isi: '<form class="frm">' +
      (x.status === 'Perlu Perbaikan' ? '<div class="full note err">' + ikon('report') + ' Catatan auditor: ' + esc(x.catatan_audit) + '</div>' : '') +
      '<div class="full chips"><button type="button" class="chip" data-j="masuk">' + ikon('south_west') + 'Pemasukan</button><button type="button" class="chip" data-j="keluar">' + ikon('north_east') + 'Pengeluaran</button></div><input type="hidden" name="jenis" value="' + jenis + '">' +
      fld('Kategori', '<select name="kategori"></select>', { wajib: true }) + fld('Tanggal', '<input type="date" name="tanggal" value="' + esc(x.tanggal || UI.wib().tgl) + '" max="' + UI.wib().tgl + '">', { wajib: true }) +
      fld('Nominal (Rp)', '<input name="nominal" inputmode="numeric" data-angka value="' + esc(x.nominal || '') + '" placeholder="0">', { wajib: true, full: true }) +
      fld('Keterangan', '<textarea name="keterangan" rows="2" placeholder="Contoh: Pembelian ATK semester ganjil">' + esc(x.keterangan || '') + '</textarea>', { wajib: true, full: true }) +
      UI.kotakUnggah(x.id ? 'Bukti baru (opsional bila tidak diganti)' : 'Bukti transaksi', { wajib: !x.id, full: true, kamera: 'environment' }) + '</form>',
      tombol: [{ label: 'Batal' }, { label: x.id ? 'Simpan & Kirim Ulang' : 'Simpan', ikon: 'save', aksi: function (mm) {
        var d = UI.nilaiForm($('form', mm.isi)), b = ambil(); d.id = x.id || '';
        if (b) d.bukti = { nama: b.nama, mime: b.mime, data: b.data };
        else if (!x.id) return Promise.reject({ message: 'Bukti transaksi wajib diunggah.', fields: { bukti: 'Unggah foto/PDF bukti.' } });
        return ctx.tulis('keu.simpan', d, [['keu.list', pKeu(ctx.q)]]).then(function () { App.ulang(); });
      } }] });
    var ambil = UI.pasangUnggah($('[data-unggah]', m.isi));
    UI.pasangNominal(m.isi);
    var setJ = function (j) {
      $('[name=jenis]', m.isi).value = j; $$('[data-j]', m.isi).forEach(function (c) { c.classList.toggle('on', c.getAttribute('data-j') === j); });
      $('[name=kategori]', m.isi).innerHTML = opsi(kat(j), x.kategori, 'Pilih kategori');
    };
    $$('[data-j]', m.isi).forEach(function (c) { c.onclick = function () { setJ(c.getAttribute('data-j')); }; });
    setJ(jenis);
  }

  /* =========================== MUTASI DANA =========================== */
  function pMut(q, arah) { var o = { arah: arah }; if (q.l) o.id_lembaga = q.l; return o; }
  function pKas(q) { return { bulan: q.bulan === undefined ? UI.wib().bulan : q.bulan }; }
  Hal.mutasi = {
    judul: 'Mutasi Dana', sub: 'Setoran lembaga ke yayasan, pencairan dana, dan kas yayasan',
    pre: function (q) { q = q || {}; var t = q.tab || 'setor'; return t === 'kas' ? [['kas.list', pKas(q)]] : [['mutasi.list', pMut(q, t === 'cair' ? 'CAIR' : 'SETOR')]]; },
    render: function (ctx) {
      var t = ctx.q.tab || 'setor', bisaKas = ['superadmin', 'ketua', 'bendahara_yayasan'].indexOf(peran()) >= 0;
      ctx.el.innerHTML = '<div class="tabs"><button class="tab' + (t === 'setor' ? ' on' : '') + '" data-tab="setor">' + ikon('move_to_inbox') + 'Setoran ke Yayasan</button><button class="tab' + (t === 'cair' ? ' on' : '') + '" data-tab="cair">' + ikon('outbox') + 'Pencairan ke Lembaga</button>' +
        (bisaKas ? '<button class="tab' + (t === 'kas' ? ' on' : '') + '" data-tab="kas">' + ikon('savings') + 'Kas Yayasan</button>' : '') + '</div><div id="isi">' + UI.skeleton() + '</div>';
      $$('[data-tab]', ctx.el).forEach(function (b) {
        b.onclick = function () { ctx.q = { tab: b.getAttribute('data-tab') }; App.setQ(ctx.q); Hal.mutasi.render(ctx); };
        b.addEventListener('mouseenter', function () { API.Data.prefetch(Hal.mutasi.pre({ tab: b.getAttribute('data-tab') })); });
      });
      var isi = $('#isi', ctx.el);
      if (t === 'kas' && bisaKas) return tabKas(ctx, isi);
      tabMutasi(ctx, isi, t === 'cair' ? 'CAIR' : 'SETOR');
    }
  };
  function tabMutasi(ctx, isi, arah) {
    var pl = pMut(ctx.q, arah);
    ctx.lihat('mutasi.list', pl, function (d) {
      var r = d.ringkas, setor = arah === 'SETOR';
      var tombol = setor ? (inputLembaga() ? '<button class="btn" data-baru>' + ikon('outbox') + 'Setor ke Yayasan</button>' : '') : (auditor() ? '<button class="btn" data-baru>' + ikon('payments') + 'Cairkan Dana</button>' : '');
      isi.innerHTML = kpi([[setor ? 'Total setoran' : 'Total pencairan', UI.rp(setor ? r.setor : r.cair), setor ? 'move_to_inbox' : 'outbox', ''], ['Menunggu konfirmasi', r.menunggu + ' (' + UI.rpPendek(r.menunggu_nominal) + ')', 'pending_actions', 'ora'],
        r.saldo_kas !== undefined ? ['Saldo kas yayasan', UI.rp(r.saldo_kas), 'account_balance', 'blu'] : ['Jumlah mutasi', d.rows.length + ' transaksi', 'swap_horiz', 'blu'], ['Alur', setor ? 'Lembaga → Yayasan' : 'Yayasan → Lembaga', 'sync_alt', 'pur']]) +
        '<div class="card mt"><div class="toolbar">' + (App.yayasan() ? '<select class="in" data-fl>' + App.opsiLembaga(ctx.q.l) + '</select>' : '') + '<span class="mut sm">' + (setor ? 'Setoran otomatis tercatat di kas lembaga (keluar) dan kas yayasan (masuk) setelah dikonfirmasi.' : 'Pencairan otomatis tercatat di kas yayasan (keluar) dan kas lembaga (masuk).') + '</span><span class="sp"></span>' + tombol + '</div>' +
        UI.tabel([
          { l: 'Keperluan', judul: true, f: function (x) { return '<b>' + esc(x.keperluan) + '</b><div class="xs mut">' + esc(x.nama_pencatat) + '</div>'; } }, { l: 'Lembaga', k: 'singkatan' },
          { l: 'Tanggal', f: function (x) { return UI.tgl(x.tanggal, true); } }, { l: 'Nominal', kelas: 'r', f: function (x) { return '<span class="nom">' + UI.rp(x.nominal) + '</span>'; } },
          { l: 'Status', f: function (x) { return UI.st(x.status) + (x.catatan ? '<div class="xs mut" style="max-width:220px">' + esc(x.catatan) + '</div>' : ''); } },
          { l: '', kelas: 'aksi', f: function (x) { return bukti(x, 'mutasi') + (setor && auditor() && x.status === 'Menunggu' ? '<button class="btn sm" data-terima="' + esc(x.id) + '">' + ikon('check') + 'Terima</button><button class="btn sm ghost" data-tolak="' + esc(x.id) + '">' + ikon('close') + '</button>' : ''); } }
        ], d.rows, { kosong: 'Belum ada ' + (setor ? 'setoran' : 'pencairan') + '.', ikonKosong: 'swap_horiz' }) + '</div>';
      pasangBukti(isi);
      var fl = $('[data-fl]', isi); if (fl) fl.onchange = function () { ctx.q.l = fl.value; App.setQ(ctx.q); Hal.mutasi.render(ctx); };
      var bb = $('[data-baru]', isi); if (bb) bb.onclick = function () { formMutasi(ctx, arah, r.saldo_kas); };
      var cari = function (id) { return d.rows.filter(function (x) { return x.id === id; })[0]; };
      $$('[data-terima]', isi).forEach(function (b) {
        b.onclick = function () { var x = cari(b.getAttribute('data-terima')); UI.konfirmasi({ judul: 'Terima setoran?', pesan: x.nama_lembaga + ' · ' + UI.rp(x.nominal) + '. Dana masuk kas yayasan.', ok: 'Terima', ikon: 'move_to_inbox' }).then(function (y) { if (y) ctx.tulis('mutasi.konfirmasi', { id: x.id, terima: true }, [['mutasi.list', pl]]).then(function () { App.ulang(); }, UI.galat); }); };
      });
      $$('[data-tolak]', isi).forEach(function (b) {
        b.onclick = function () { var x = cari(b.getAttribute('data-tolak')); UI.konfirmasi({ judul: 'Tolak setoran?', pesan: x.nama_lembaga + ' · ' + UI.rp(x.nominal), bahaya: true, ok: 'Tolak', input: { label: 'Alasan penolakan', wajib: true, min: 5 } }).then(function (c) { if (c) ctx.tulis('mutasi.konfirmasi', { id: x.id, terima: false, catatan: c }, [['mutasi.list', pl]]).then(function () { App.ulang(); }, UI.galat); }); };
      });
      if (ctx.q.baru && bb) { delete ctx.q.baru; App.setQ(ctx.q); formMutasi(ctx, arah, r.saldo_kas); }
    });
  }
  function formMutasi(ctx, arah, saldo) {
    var setor = arah === 'SETOR';
    var m = UI.modal({ judul: setor ? 'Setor Dana ke Yayasan' : 'Cairkan Dana ke Lembaga', ikon: setor ? 'outbox' : 'payments', isi: '<form class="frm">' +
      (!setor ? '<div class="full note">Saldo kas yayasan saat ini: <b>' + UI.rp(saldo || 0) + '</b></div>' + fld('Lembaga tujuan', '<select name="id_lembaga">' + App.opsiLembaga('', 'Pilih lembaga') + '</select>', { wajib: true, full: true }) : '') +
      fld('Tanggal', '<input type="date" name="tanggal" value="' + UI.wib().tgl + '" max="' + UI.wib().tgl + '">', { wajib: true }) + fld('Nominal (Rp)', '<input name="nominal" inputmode="numeric" data-angka placeholder="0">', { wajib: true }) +
      fld('Keperluan', '<textarea name="keperluan" rows="2" placeholder="' + (setor ? 'Contoh: Setoran infaq pengembangan bulan ini' : 'Contoh: Bantuan perbaikan atap kelas') + '"></textarea>', { wajib: true, full: true }) +
      UI.kotakUnggah('Bukti transfer / serah terima', { wajib: true, full: true, kamera: 'environment' }) + '</form>',
      tombol: [{ label: 'Batal' }, { label: setor ? 'Kirim Setoran' : 'Cairkan', ikon: 'send', aksi: function (mm) {
        var d = UI.nilaiForm($('form', mm.isi)), b = ambil();
        if (!b) return Promise.reject({ message: 'Bukti wajib diunggah.', fields: { bukti: 'Unggah bukti.' } });
        d.bukti = { nama: b.nama, mime: b.mime, data: b.data };
        return ctx.tulis(setor ? 'mutasi.setor' : 'mutasi.cair', d, [['mutasi.list', pMut(ctx.q, arah)]]).then(function () { App.ulang(); });
      } }] });
    var ambil = UI.pasangUnggah($('[data-unggah]', m.isi)); UI.pasangNominal(m.isi);
  }

  /* ---------------- Kas yayasan ---------------- */
  function tabKas(ctx, isi) {
    var pl = pKas(ctx.q), bisa = auditor();
    ctx.lihat('kas.list', pl, function (d) {
      var r = d.ringkas;
      isi.innerHTML = kpi([['Saldo kas yayasan', UI.rp(r.saldo_total), 'account_balance', ''], ['Pemasukan periode', UI.rp(r.masuk), 'south_west', 'blu'], ['Pengeluaran periode', UI.rp(r.keluar), 'north_east', 'ora'], ['Setoran menunggu', UI.rp(r.menunggu), 'pending_actions', 'pur']]) +
        '<div class="card mt"><div class="toolbar"><input type="month" class="in" data-bln value="' + esc(pl.bulan) + '"><span class="mut sm">Setoran lembaga ' + UI.rpPendek(r.setoran) + ' · Pencairan ' + UI.rpPendek(r.pencairan) + '</span><span class="sp"></span>' + (bisa ? '<button class="btn" data-baru>' + ikon('add') + 'Catat Kas</button>' : '') + '</div>' +
        UI.tabel([{ l: 'Transaksi', judul: true, f: function (x) { return '<b>' + esc(x.keterangan) + '</b><div class="xs mut">' + esc(x.kategori) + (x.nama_lembaga ? ' · ' + esc(x.nama_lembaga) : '') + '</div>'; } },
          { l: 'Tanggal', f: function (x) { return UI.tgl(x.tanggal, true); } }, { l: 'Nominal', kelas: 'r', f: nominal }, { l: 'Status', f: function (x) { return UI.st(x.status); } },
          { l: '', kelas: 'aksi', f: function (x) { return bukti(x, 'kas') + (bisa && !x.ref_mutasi ? '<button class="btn sm ghost" data-batal="' + esc(x.id) + '">' + ikon('delete') + '</button>' : ''); } }], d.rows, { kosong: 'Belum ada transaksi kas pada periode ini.', ikonKosong: 'savings' }) + '</div>';
      pasangBukti(isi);
      $('[data-bln]', isi).onchange = function () { ctx.q.bulan = this.value; App.setQ(ctx.q); Hal.mutasi.render(ctx); };
      var bb = $('[data-baru]', isi); if (bb) bb.onclick = function () { formKas(ctx, pl); };
      $$('[data-batal]', isi).forEach(function (b) { b.onclick = function () { var x = d.rows.filter(function (y) { return y.id === b.getAttribute('data-batal'); })[0]; UI.konfirmasi({ judul: 'Batalkan transaksi kas?', pesan: x.keterangan + ' (' + UI.rp(x.nominal) + ')', bahaya: true, ok: 'Batalkan' }).then(function (y) { if (y) ctx.tulis('kas.hapus', { id: x.id }, [['kas.list', pl]]).then(function () { App.ulang(); }, UI.galat); }); }; });
      if (ctx.q.baru && bb) { delete ctx.q.baru; App.setQ(ctx.q); formKas(ctx, pl); }
    });
  }
  function formKas(ctx, pl) {
    var m = UI.modal({ judul: 'Catat Kas Yayasan', ikon: 'savings', isi: '<form class="frm"><div class="full chips"><button type="button" class="chip on" data-j="masuk">Pemasukan</button><button type="button" class="chip" data-j="keluar">Pengeluaran</button></div><input type="hidden" name="jenis" value="masuk">' +
      fld('Kategori', '<select name="kategori"></select>', { wajib: true }) + fld('Tanggal', '<input type="date" name="tanggal" value="' + UI.wib().tgl + '" max="' + UI.wib().tgl + '">', { wajib: true }) +
      fld('Nominal (Rp)', '<input name="nominal" inputmode="numeric" data-angka>', { wajib: true, full: true }) + fld('Keterangan', '<textarea name="keterangan" rows="2"></textarea>', { wajib: true, full: true }) +
      UI.kotakUnggah('Bukti (opsional)', { full: true }) + '</form>',
      tombol: [{ label: 'Batal' }, { label: 'Simpan', ikon: 'save', aksi: function (mm) {
        var d = UI.nilaiForm($('form', mm.isi)), b = ambil(); if (b) d.bukti = { nama: b.nama, mime: b.mime, data: b.data };
        return ctx.tulis('kas.simpan', d, [['kas.list', pl]]).then(function () { App.ulang(); });
      } }] });
    var ambil = UI.pasangUnggah($('[data-unggah]', m.isi)); UI.pasangNominal(m.isi);
    var setJ = function (j) { $('[name=jenis]', m.isi).value = j; $$('[data-j]', m.isi).forEach(function (c) { c.classList.toggle('on', c.getAttribute('data-j') === j); }); $('[name=kategori]', m.isi).innerHTML = opsi(kat(j, true), '', 'Pilih kategori'); };
    $$('[data-j]', m.isi).forEach(function (c) { c.onclick = function () { setJ(c.getAttribute('data-j')); }; }); setJ('masuk');
  }
})();
