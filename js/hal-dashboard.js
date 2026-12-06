/* =====================================================================
 * hal-dashboard.js — Dashboard per peran
 *  Yayasan (SA/Ketua/Bendahara Yayasan): saldo kas yayasan + semua lembaga,
 *  bisa difilter per lembaga. Kepala Sekolah/Bendahara Lembaga: hanya
 *  lembaganya (dipaksa server). Guru: absensi & surat miliknya.
 * ===================================================================== */
(function () {
  var Hal = window.Hal = window.Hal || {}, $ = UI.$, $$ = UI.$$, esc = UI.esc, ikon = UI.ikon;
  var IKON_AKT = { absen: ['fingerprint', ''], mutasi: ['swap_horiz', 'blu'], surat: ['description', 'pur'], keuangan: ['receipt_long', 'ora'], audit: ['fact_check', ''] };

  function payload(q) { var p = {}; if (q.id_lembaga) p.id_lembaga = q.id_lembaga; if (q.tahun) p.tahun = Number(q.tahun); return p; }
  Hal.dashboard = {
    judul: 'Dashboard',
    sub: function () { var b = App.boot; return b ? UI.tglHari(UI.wib().tgl) + ' · ' + (b.me.nama_lembaga || 'Yayasan') : ''; },
    pre: function (q) { return [['dash.data', payload(q || {})]]; },
    render: function (ctx) {
      ctx.el.innerHTML = UI.skeleton('dash');
      var pilihKat = 'bulan';
      ctx.lihat('dash.data', payload(ctx.q), function (d) {
        if (d.guru) return gambarGuru(ctx, d);
        gambar(ctx, d, pilihKat);
      });
    }
  };

  function gambar(ctx, d, modeKat) {
    var me = App.boot.me, h = d.hero, yys = App.yayasan(), naik = h.perubahan;
    var filter = yys ? '<div class="chips mb">' + [{ id: '', n: 'Semua Lembaga' }].concat(App.lembaga().map(function (l) { return { id: l.id, n: l.singkatan || l.nama }; }))
      .map(function (l) { return '<button class="chip' + ((ctx.q.id_lembaga || '') === l.id ? ' on' : '') + '" data-l="' + l.id + '">' + esc(l.n) + '</button>'; }).join('') + '</div>' : '';
    var nowBln = UI.wib().bulan, tren = d.tren.map(function (t, i) { return { label: UI.BLN[i], masuk: t.masuk, keluar: t.keluar }; });
    var pilihIdx = d.tahun === UI.wib().tahun ? Number(nowBln.slice(5)) - 1 : -1;
    var kat = d.kategori_keluar[modeKat];
    var aksi = App.aksiCepat();
    ctx.el.innerHTML = filter +
      '<div class="grid g21"><div class="hero"><div class="row"><div><div class="lbl">' + esc(UI.sapaan()) + ', <b>' + esc(me.nama.split(',')[0]) + '</b> 👋</div>' +
      '<div class="lbl" style="margin-top:10px">' + esc(h.label) + ' · ' + esc(d.lingkup) + '</div></div><span class="sp"></span><span class="tile" style="background:rgba(255,255,255,.16);color:#fff">' + ikon('account_balance_wallet') + '</span></div>' +
      '<div class="big">' + UI.rp(h.saldo) + '</div>' + (naik !== null ? '<span class="pill">' + ikon(naik >= 0 ? 'trending_up' : 'trending_down') + (naik >= 0 ? '+' : '') + String(naik).replace('.', ',') + '% dari akhir bulan lalu</span>' : '') +
      '<div class="hero-stats"><div><small>Pemasukan ' + UI.BLN[Number(nowBln.slice(5)) - 1] + '</small><b>' + UI.rpPendek(h.masuk_bulan) + '</b></div><div><small>Pengeluaran ' + UI.BLN[Number(nowBln.slice(5)) - 1] + '</small><b>' + UI.rpPendek(h.keluar_bulan) + '</b></div>' +
      (d.semua_yayasan ? '<div><small>Total Kas 5 Lembaga</small><b>' + UI.rpPendek(h.saldo_lembaga) + '</b></div>' : '') + '</div></div>' +
      '<div class="card"><div class="card-h"><h3>Kepatuhan Audit ' + d.tahun + '</h3></div><div class="kpi"><span class="tile">' + ikon('verified') + '</span><div><b>' + d.audit.persen + '%</b><small>' + d.audit.terverifikasi + ' dari ' + d.audit.total + ' transaksi terverifikasi</small></div></div>' +
      '<div class="bar mt-s"><i style="width:' + d.audit.persen + '%"></i></div><div class="grid g2 mt" style="gap:10px"><a class="att" href="#/keuangan?status=Menunggu" style="margin:0"><span class="dot"></span><div><b>' + d.audit.menunggu + '</b><div class="xs mut">Menunggu</div></div></a>' +
      '<a class="att" href="#/keuangan?status=Perlu%20Perbaikan" style="margin:0"><span class="dot red"></span><div><b>' + d.audit.perbaikan + '</b><div class="xs mut">Perlu perbaikan</div></div></a></div>' +
      '<div class="kpi mt"><span class="tile blu">' + ikon('how_to_reg') + '</span><div><b>' + d.kehadiran.hari_ini + ' / ' + d.kehadiran.jml_guru + '</b><small>Guru hadir hari ini</small></div></div></div></div>' +
      '<div class="qa mt">' + aksi.slice(0, 5).map(function (a) { return '<a href="' + a.href + '"><span class="tile ' + a.warna + '">' + ikon(a.ikon) + '</span>' + esc(a.label) + '</a>'; }).join('') + '</div>' +
      '<div class="grid g21 mt"><div class="card"><div class="card-h"><h3>Arus Kas Lembaga</h3><span class="sp"></span><div class="legend"><span><i style="background:var(--primary-mid)"></i>Pemasukan</span><span><i style="background:var(--lime)"></i>Pengeluaran</span></div>' +
      '<select class="in" data-tahun style="width:auto;height:36px">' + UI.opsi([UI.wib().tahun, UI.wib().tahun - 1, UI.wib().tahun - 2], d.tahun) + '</select></div>' + UI.grafikBatang(tren, { pilih: pilihIdx }) + '</div>' +
      '<div class="card"><div class="card-h"><h3>Pengeluaran per Kategori</h3><span class="sp"></span><div class="chips"><button class="chip' + (modeKat === 'bulan' ? ' on' : '') + '" data-kat="bulan">Bulan ini</button><button class="chip' + (modeKat === 'tahun' ? ' on' : '') + '" data-kat="tahun">' + d.tahun + '</button></div></div>' +
      UI.donut(kat.rows.slice(0, 6).map(function (r) { return { label: r.kategori, nilai: r.nominal, ket: r.persen + '%' }; }), { tengah: UI.rpPendek(kat.total).replace('Rp ', ''), bawah: 'Total keluar', fmt: UI.rp }) + '</div></div>' +
      '<div class="grid g3 mt"><div class="card"><div class="card-h"><h3>Kehadiran Guru</h3><span class="sp"></span><a class="sm" href="#/absensi">Detail</a></div>' +
      UI.donut(d.kehadiran.per_lembaga.map(function (l) { return { label: l.nama, nilai: Math.max(l.persen, 0.0001), ket: l.persen + '%' }; }), { tengah: d.kehadiran.persen + '%', bawah: 'Bulan ini' }) + '</div>' +
      '<div class="card"><div class="card-h"><h3>Perlu Perhatian</h3></div>' + (d.perhatian.length ? d.perhatian.map(function (p) { return '<a class="att" href="' + esc(p.link) + '"><span class="dot ' + p.warna + '"></span><div class="ell"><b class="sm">' + esc(p.judul) + '</b><div class="xs mut ell">' + esc(p.sub) + '</div></div><span class="sp"></span>' + ikon('chevron_right') + '</a>'; }).join('') : '<div class="empty">' + ikon('task_alt') + 'Semua beres. Tidak ada yang perlu ditindaklanjuti.</div>') + '</div>' +
      '<div class="card"><div class="card-h"><h3>Kategori Pemasukan</h3></div>' + (d.kategori_masuk.rows.length ? d.kategori_masuk.rows.slice(0, 5).map(function (r, i) {
        return '<div class="mt-s"><div class="row sm"><span class="ell">' + esc(r.kategori) + '</span><span class="sp"></span><b class="nom">' + UI.rpPendek(r.nominal) + '</b></div><div class="bar mt-s"><i style="width:' + r.persen + '%;background:' + UI.WARNA[i % 8] + '"></i></div></div>';
      }).join('') : '<div class="empty">' + ikon('savings') + 'Belum ada pemasukan.</div>') + '</div></div>' +
      '<div class="grid g21 mt"><div class="card"><div class="card-h"><h3>Transaksi Terbaru</h3><span class="sp"></span><a class="sm" href="#/keuangan">Lihat semua</a></div>' +
      UI.tabel([
        { l: 'Keterangan', judul: true, f: function (r) { return '<div class="row"><span class="tile sm ' + (r.jenis === 'masuk' ? '' : 'ora') + '">' + ikon(r.jenis === 'masuk' ? 'south_west' : 'north_east') + '</span><div class="ell"><b class="ell" style="display:block">' + esc(r.keterangan) + '</b><small class="mut">' + esc(r.kategori) + '</small></div></div>'; } },
        { l: 'Lembaga', k: 'lembaga' }, { l: 'Tanggal', f: function (r) { return UI.tgl(r.tanggal, true); } },
        { l: 'Nominal', kelas: 'r', f: function (r) { return '<span class="nom ' + (r.jenis === 'masuk' ? 'up' : 'down') + '">' + (r.jenis === 'masuk' ? '+' : '-') + UI.rp(r.nominal) + '</span>'; } },
        { l: 'Status', f: function (r) { return UI.st(r.status); } }], d.terbaru, { kosong: 'Belum ada transaksi.' }) + '</div>' +
      '<div class="card"><div class="card-h"><h3>Aktivitas Terbaru</h3></div>' + (d.aktivitas.length ? d.aktivitas.map(function (a) {
        var ic = IKON_AKT[a.tipe] || ['bolt', '']; return '<div class="list-i"><span class="tile sm ' + ic[1] + '">' + ikon(ic[0]) + '</span><div class="t"><b class="ell">' + esc(a.detail) + '</b><small>' + esc(a.nama) + ' · ' + UI.relatif(a.waktu) + '</small></div></div>';
      }).join('') : '<div class="empty">' + ikon('history') + 'Belum ada aktivitas.</div>') + '</div></div>';

    $$('[data-l]', ctx.el).forEach(function (b) { b.onclick = function () { var q = Object.assign({}, ctx.q, { id_lembaga: b.getAttribute('data-l') }); App.setQ(q); ctx.q = q; Hal.dashboard.render(ctx); }; });
    var th = $('[data-tahun]', ctx.el); if (th) th.onchange = function () { var q = Object.assign({}, ctx.q, { tahun: th.value }); App.setQ(q); ctx.q = q; Hal.dashboard.render(ctx); };
    $$('[data-kat]', ctx.el).forEach(function (b) { b.onclick = function () { gambar(ctx, d, b.getAttribute('data-kat')); }; });
    // prefetch data lembaga lain saat chip disentuh
    $$('[data-l]', ctx.el).forEach(function (b) { b.addEventListener('mouseenter', function () { API.Data.prefetch([['dash.data', payload({ id_lembaga: b.getAttribute('data-l'), tahun: ctx.q.tahun })]]); }); });
  }

  function gambarGuru(ctx, d) {
    var a = d.hari_ini, r = d.rekap;
    var stHari = !a ? '<span class="pill">' + ikon('schedule') + 'Belum absen hari ini</span>' : a.status !== 'Hadir' ? '<span class="pill">' + ikon('event_busy') + esc(a.status) + '</span>' :
      '<span class="pill">' + ikon('check_circle') + 'Masuk ' + esc(a.jam_masuk) + (a.jam_pulang ? ' · Pulang ' + esc(a.jam_pulang) : '') + '</span>';
    ctx.el.innerHTML = '<div class="grid g21"><div class="hero"><div class="lbl">' + esc(UI.sapaan()) + ',</div><h2 style="font-size:22px;margin:4px 0 2px">' + esc(d.nama) + '</h2><div class="lbl">' + esc(d.jabatan) + ' · ' + esc(d.lembaga) + '</div>' +
      '<div class="mt">' + stHari + '</div><div class="row mt wrap"><a class="btn" style="background:#fff;color:var(--primary)" href="#/absensi">' + ikon('fingerprint') + (a && a.jam_masuk && !a.jam_pulang ? 'Absen Pulang' : 'Absen Sekarang') + '</a>' +
      '<a class="btn" style="background:rgba(255,255,255,.16)" href="#/absensi?izin=1">' + ikon('sick') + 'Izin / Sakit</a></div></div>' +
      '<div class="card"><div class="card-h"><h3>Kehadiran ' + UI.bulanIndo(UI.wib().bulan) + '</h3></div><div class="kpi"><span class="tile">' + ikon('verified') + '</span><div><b>' + r.persen + '%</b><small>' + r.hadir + ' hadir dari ' + r.hari_kerja + ' hari kerja</small></div></div>' +
      '<div class="bar mt-s"><i style="width:' + r.persen + '%"></i></div><div class="grid g2 mt" style="gap:8px">' + [['Terlambat', r.terlambat, 'wait'], ['Izin', r.izin, 'info'], ['Sakit', r.sakit, 'info'], ['Alpa', r.alpa, 'err']].map(function (x) {
        return '<div class="att" style="margin:0;cursor:default"><span class="st st-' + x[2] + '">' + x[1] + '</span><span class="sm">' + x[0] + '</span></div>'; }).join('') + '</div></div></div>' +
      '<div class="qa mt">' + App.aksiCepat().map(function (x) { return '<a href="' + x.href + '"><span class="tile ' + x.warna + '">' + ikon(x.ikon) + '</span>' + esc(x.label) + '</a>'; }).join('') + '</div>' +
      '<div class="grid g2 mt"><div class="card"><div class="card-h"><h3>Surat Saya</h3><span class="sp"></span><a class="sm" href="#/surat">Semua</a></div>' + (d.surat.length ? d.surat.map(function (s) {
        return '<div class="list-i"><span class="tile sm ' + (s.jenis === 'SK' ? 'pur' : 'blu') + '">' + ikon(s.jenis === 'SK' ? 'workspace_premium' : 'history_edu') + '</span><div class="t"><b>' + (s.jenis === 'SK' ? 'SK Pengangkatan' : 'Surat Mengajar ' + esc(s.tahun_ajaran || '')) + '</b><small>' + esc(s.no_surat) + '</small></div>' +
          (s.ada_pdf ? '<button class="btn sm soft" data-pdf="' + s.jenis.toLowerCase() + '|' + esc(s.id) + '">' + ikon('download') + 'PDF</button>' : '') + '</div>';
      }).join('') : '<div class="empty">' + ikon('description') + 'Belum ada surat terbit.</div>') + '</div>' +
      '<div class="card"><div class="card-h"><h3>Riwayat Absensi</h3><span class="sp"></span><span class="mut sm">Jam masuk ' + esc(d.jam.masuk) + '</span></div>' + (d.riwayat.length ? d.riwayat.map(function (x) {
        var s = x.status === 'Hadir' && x.terlambat === 'YA' ? 'Terlambat' : x.status;
        return '<div class="list-i"><div class="t"><b>' + UI.tglHari(x.tanggal) + '</b><small>' + (x.jam_masuk ? 'Masuk ' + esc(x.jam_masuk) + (x.jam_pulang ? ' · Pulang ' + esc(x.jam_pulang) : '') : esc(x.keterangan || '')) + '</small></div>' + UI.st(s) + '</div>';
      }).join('') : '<div class="empty">' + ikon('event') + 'Belum ada riwayat.</div>') + '</div></div>';
    $$('[data-pdf]', ctx.el).forEach(function (b) { b.onclick = function () { var x = b.getAttribute('data-pdf').split('|'); UI.bukaBerkas(x[0], x[1]); }; });
  }
})();
