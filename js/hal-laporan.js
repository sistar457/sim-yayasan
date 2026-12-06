/* =====================================================================
 * hal-laporan.js — Laporan & Ekspor
 * Pratinjau lewat lap.data; unduh lewat lap.ekspor (izin per peran dicek
 * server + tercatat di log) lalu dibuat di peramban: Excel (.xls
 * SpreadsheetML) atau PDF (jendela cetak ber-kop logo yayasan).
 * ===================================================================== */
(function () {
  var Hal = window.Hal = window.Hal || {}, $ = UI.$, $$ = UI.$$, esc = UI.esc, ikon = UI.ikon, opsi = UI.opsi;
  var JENIS = [
    { id: 'keuangan', l: 'Keuangan Lembaga', ikon: 'receipt_long', roles: ['superadmin', 'ketua', 'bendahara_yayasan', 'kepsek', 'bendahara_lembaga'] },
    { id: 'kas', l: 'Kas Yayasan', ikon: 'savings', roles: ['superadmin', 'ketua', 'bendahara_yayasan'] },
    { id: 'mutasi', l: 'Mutasi Dana', ikon: 'swap_horiz', roles: ['superadmin', 'ketua', 'bendahara_yayasan', 'kepsek', 'bendahara_lembaga'] },
    { id: 'absensi', l: 'Kehadiran Guru', ikon: 'location_on', roles: ['superadmin', 'ketua', 'kepsek'] },
    { id: 'surat', l: 'SK & Surat', ikon: 'description', roles: ['superadmin', 'ketua', 'kepsek'] }
  ];
  function tersedia() { return JENIS.filter(function (j) { return j.roles.indexOf(App.peran()) >= 0; }); }
  function awalBulan() { return UI.wib().bulan + '-01'; }
  function filterDari(q) {
    var j = q.jenis || 'keuangan', f = {};
    if (q.l) f.id_lembaga = q.l;
    if (j === 'absensi') f.bulan = q.bulan || UI.wib().bulan;
    else if (j !== 'surat') { f.dari = q.dari || awalBulan(); f.sampai = q.sampai || UI.wib().tgl; }
    if (q.status) f.status = q.status; if (q.tipe) f.jenis = q.tipe;
    return f;
  }
  Hal.laporan = {
    judul: 'Laporan', sub: 'Filter, pratinjau, dan unduh laporan Excel / PDF',
    pre: function (q) { q = q || {}; var j = q.jenis || (tersedia()[0] || {}).id; return j ? [['lap.data', { jenis: j, filter: filterDari(q) }]] : []; },
    render: function (ctx) {
      var daftar = tersedia(), j = ctx.q.jenis && daftar.some(function (x) { return x.id === ctx.q.jenis; }) ? ctx.q.jenis : daftar[0].id, q = ctx.q, f = filterDari(Object.assign({}, q, { jenis: j }));
      var un = App.boot.cfg.unduh || {}, st = j === 'keuangan' ? ['Menunggu', 'Terverifikasi', 'Perlu Perbaikan'] : j === 'mutasi' ? ['Menunggu', 'Diterima', 'Ditolak'] : j === 'surat' ? ['Terbit', 'Antri', 'Gagal', 'Ditarik'] : [];
      ctx.el.innerHTML = '<div class="qa mb" style="grid-template-columns:repeat(' + daftar.length + ',minmax(0,1fr))">' + daftar.map(function (x) {
        return '<button data-j="' + x.id + '" style="' + (x.id === j ? 'outline:2px solid var(--primary-mid);background:var(--soft)' : '') + '"><span class="tile">' + ikon(x.ikon) + '</span>' + esc(x.l) + '</button>'; }).join('') + '</div>' +
        '<div class="card"><div class="toolbar">' +
        (j === 'absensi' ? '<input type="month" class="in" data-f="bulan" value="' + esc(f.bulan) + '">' : j !== 'surat' ? '<input type="date" class="in" data-f="dari" value="' + esc(f.dari) + '"><span class="mut">s/d</span><input type="date" class="in" data-f="sampai" value="' + esc(f.sampai) + '">' : '') +
        (App.yayasan() && j !== 'kas' ? '<select class="in" data-f="l">' + App.opsiLembaga(q.l) + '</select>' : '') +
        (st.length ? '<select class="in" data-f="status">' + opsi(st, q.status, 'Semua status') + '</select>' : '') +
        (j === 'keuangan' || j === 'kas' ? '<select class="in" data-f="tipe">' + opsi([{ v: 'masuk', l: 'Pemasukan' }, { v: 'keluar', l: 'Pengeluaran' }], q.tipe, 'Masuk & keluar') + '</select>' : '') +
        '<span class="sp"></span>' + (un.excel ? '<button class="btn soft" data-x="excel">' + ikon('table_view') + 'Excel</button>' : '') + (un.pdf ? '<button class="btn" data-x="pdf">' + ikon('picture_as_pdf') + 'PDF</button>' : '') +
        (!un.excel && !un.pdf ? '<span class="st st-mut">' + ikon('lock') + ' Unduh tidak diizinkan untuk peran Anda</span>' : '') + '</div><div id="ring"></div><div id="tbl">' + UI.skeleton() + '</div></div>';
      $$('[data-j]', ctx.el).forEach(function (b) {
        b.onclick = function () { ctx.q = { jenis: b.getAttribute('data-j'), l: q.l }; App.setQ(ctx.q); Hal.laporan.render(ctx); };
        b.addEventListener('mouseenter', function () { API.Data.prefetch(Hal.laporan.pre({ jenis: b.getAttribute('data-j'), l: q.l })); });
      });
      $$('[data-f]', ctx.el).forEach(function (i) { i.onchange = function () { ctx.q[i.getAttribute('data-f')] = i.value; ctx.q.jenis = j; App.setQ(ctx.q); Hal.laporan.render(ctx); }; });
      $$('[data-x]', ctx.el).forEach(function (b) {
        b.onclick = function () {
          var fmt = b.getAttribute('data-x'); UI.sibuk(b, true);
          API.panggil('lap.ekspor', { jenis: j, format: fmt, filter: f }).then(function (r) {
            UI.sibuk(b, false);
            if (!r.data.rows.length) return UI.toast('Tidak ada data untuk diunduh.', 'warn');
            if (fmt === 'pdf') UI.cetakPdf(r.data, App.boot.branding); else UI.eksporXls(r.data, r.data.judul + ' ' + (f.bulan || (f.dari ? f.dari + ' sd ' + f.sampai : '')));
          }, function (e) { UI.sibuk(b, false); UI.galat(e); });
        };
      });
      ctx.lihat('lap.data', { jenis: j, filter: f }, function (d) {
        var r = d.ringkas, ring = '';
        if (r && r.masuk !== undefined) ring = '<div class="grid g3 mb" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="note ok"><small>Pemasukan</small><br><b>' + UI.rp(r.masuk) + '</b></div><div class="note warn"><small>Pengeluaran</small><br><b>' + UI.rp(r.keluar) + '</b></div><div class="note"><small>Selisih</small><br><b>' + UI.rp(r.masuk - r.keluar) + '</b></div></div>';
        else if (r && r.setor !== undefined) ring = '<div class="grid g3 mb" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="note ok"><small>Setoran</small><br><b>' + UI.rp(r.setor) + '</b></div><div class="note"><small>Pencairan</small><br><b>' + UI.rp(r.cair) + '</b></div><div class="note warn"><small>Menunggu</small><br><b>' + r.menunggu + '</b></div></div>';
        else if (r && r.persen !== undefined) ring = '<div class="note ok mb">Rata-rata kehadiran ' + esc(UI.bulanIndo(r.bulan)) + ': <b>' + r.persen + '%</b></div>';
        $('#ring', ctx.el).innerHTML = '<div class="row mb"><b>' + esc(d.judul) + '</b><span class="mut sm">· ' + esc(d.lingkup) + ' · ' + d.rows.length + ' baris</span></div>' + ring;
        $('#tbl', ctx.el).innerHTML = UI.tabel(d.kolom.map(function (c, i) {
          return { l: c.label, judul: i === 0, kelas: c.tipe === 'uang' || c.tipe === 'angka' ? 'r' : '', f: function (x) {
            var v = x[c.k]; if (c.tipe === 'uang') return '<span class="nom">' + UI.rp(v) + '</span>'; if (c.tipe === 'tgl') return UI.tgl(v, true); if (c.tipe === 'persen') return (v || 0) + '%';
            if (c.k === 'status') return UI.st(v); if (c.k === 'jenis' && (v === 'masuk' || v === 'keluar')) return v === 'masuk' ? '<span class="up">Pemasukan</span>' : '<span class="down">Pengeluaran</span>'; return esc(v);
          } };
        }), d.rows.slice(0, 300), { kosong: 'Tidak ada data pada filter ini.', ikonKosong: 'bar_chart' }) + (d.rows.length > 300 ? '<p class="xs mut mt">Pratinjau menampilkan 300 baris pertama. Unduhan memuat semua baris.</p>' : '');
      });
    }
  };
})();
