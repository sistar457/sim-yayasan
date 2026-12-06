/* =====================================================================
 * hal-absensi.js — Absensi GPS
 *  Guru: absen masuk/pulang dalam radius titik lembaga (dicek ulang di
 *  server), izin/sakit, rekap & kalender bulan ini.
 *  SA/Ketua/Kepsek: monitoring harian, koreksi (SA/Kepsek), rekap bulanan.
 * ===================================================================== */
(function () {
  var Hal = window.Hal = window.Hal || {}, $ = UI.$, $$ = UI.$$, esc = UI.esc, ikon = UI.ikon, fld = UI.fld, opsi = UI.opsi;
  function jarakM(la1, lo1, la2, lo2) {
    var r = 6371000, rad = Math.PI / 180, dLa = (la2 - la1) * rad, dLo = (lo2 - lo1) * rad;
    var a = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(la1 * rad) * Math.cos(la2 * rad) * Math.sin(dLo / 2) * Math.sin(dLo / 2);
    return Math.round(r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }
  var watchId = null, jamTimer = null;
  function hentikan() { if (watchId !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchId); watchId = null; clearInterval(jamTimer); }
  window.addEventListener('hashchange', hentikan);

  Hal.absensi = {
    judul: 'Absensi', sub: function () { return App.peran() === 'guru' ? 'Absen masuk & pulang berbasis lokasi GPS' : 'Monitoring kehadiran guru'; },
    pre: function (q) { q = q || {}; if (App.peran() === 'guru') return [['absen.status', {}]]; var o = {}; if (q.l) o.id_lembaga = q.l; return [['absen.harian', o]]; },
    render: function (ctx) { hentikan(); if (App.peran() === 'guru') return halGuru(ctx); halMonitor(ctx); }
  };

  /* =========================== GURU =========================== */
  function halGuru(ctx) {
    ctx.el.innerHTML = UI.skeleton();
    var G = { pos: null, d: null, foto: null };
    ctx.lihat('absen.status', {}, function (d) {
      G.d = d;
      var a = d.hari_ini, sudahMasuk = a && a.jam_masuk, sudahPulang = a && a.jam_pulang, izin = a && !a.jam_masuk && (a.status === 'Izin' || a.status === 'Sakit');
      var mode = !d.hari_kerja ? 'libur' : izin ? 'izin' : !sudahMasuk ? 'masuk' : !sudahPulang ? 'pulang' : 'selesai';
      ctx.el.innerHTML = '<div class="grid g21"><div class="card" style="text-align:center"><div class="row"><span class="tile">' + ikon('schedule') + '</span><div style="text-align:left"><b>' + esc(d.guru.nama) + '</b><div class="xs mut">' + esc(d.guru.lembaga) + '</div></div><span class="sp"></span>' +
        '<span class="st st-info">Masuk ' + esc(d.jam.masuk) + ' · Pulang ' + esc(d.jam.pulang) + '</span></div>' +
        '<div class="clock mt" data-jam>--:--:--</div><div class="mut sm">' + UI.tglHari(d.server.tgl) + ' · WIB</div>' +
        '<div class="gps-ring" data-ring style="--p:0%"><div class="in"><b data-jarak>—</b><small data-ket>Membaca lokasi…</small></div></div>' +
        '<div class="sm mut" data-akurasi></div>' +
        (mode === 'masuk' || mode === 'pulang' ? (d.wajib_foto && mode === 'masuk' ? '<div class="mt" style="text-align:left">' + UI.kotakUnggah('Swafoto (wajib)', { nama: 'foto', accept: 'image/*', kamera: 'user', ikon: 'photo_camera', teks: 'Ambil swafoto', sub: 'Foto dikompres otomatis', wajib: true }) + '</div>' : '') +
          '<button class="btn btn-absen mt" data-absen disabled>' + ikon(mode === 'masuk' ? 'login' : 'logout') + '<span>' + (mode === 'masuk' ? 'Absen Masuk' : 'Absen Pulang') + '</span></button>' : '') +
        (mode === 'selesai' ? '<div class="note ok mt">' + ikon('task_alt') + ' Absensi hari ini lengkap: masuk ' + esc(a.jam_masuk) + ', pulang ' + esc(a.jam_pulang) + '.</div>' : '') +
        (mode === 'izin' ? '<div class="note mt">' + ikon('event_busy') + ' Hari ini tercatat <b>' + esc(a.status) + '</b>: ' + esc(a.keterangan) + '</div>' : '') +
        (mode === 'libur' ? '<div class="note mt">' + ikon('beach_access') + ' Hari ini bukan hari kerja.</div>' : '') +
        (sudahMasuk ? '<div class="row mt" style="justify-content:center;gap:18px"><div><small class="mut">Masuk</small><br><b>' + esc(a.jam_masuk) + '</b> ' + (a.terlambat === 'YA' ? UI.st('Terlambat') : '') + '</div><div><small class="mut">Pulang</small><br><b>' + esc(a.jam_pulang || '—') + '</b></div><div><small class="mut">Jarak</small><br><b>' + esc(a.jarak) + ' m</b></div></div>' : '') +
        '<div class="row mt" style="justify-content:center"><button class="btn ghost sm" data-izin>' + ikon('sick') + 'Ajukan Izin / Sakit</button>' + (API.DEMO ? '<button class="btn ghost sm" data-simulasi>' + ikon('my_location') + 'Simulasikan di sekolah</button>' : '') + '</div></div>' +
        '<div class="col"><div class="card"><div class="card-h"><h3>Rekap ' + UI.bulanIndo(d.server.bulan) + '</h3><span class="sp"></span><b class="up">' + d.rekap.persen + '%</b></div><div class="bar"><i style="width:' + d.rekap.persen + '%"></i></div>' +
        '<div class="grid g3 mt" style="gap:8px;grid-template-columns:repeat(3,1fr)">' + [['Hadir', d.rekap.hadir, 'ok'], ['Terlambat', d.rekap.terlambat, 'wait'], ['Izin', d.rekap.izin, 'info'], ['Sakit', d.rekap.sakit, 'info'], ['Alpa', d.rekap.alpa, 'err'], ['Hari kerja', d.rekap.hari_kerja, 'mut']].map(function (x) {
          return '<div class="c"><div class="st st-' + x[2] + '" style="font-size:14px">' + x[1] + '</div><div class="xs mut">' + x[0] + '</div></div>'; }).join('') + '</div><div id="kal" class="mt"></div></div>' +
        '<div class="card"><div class="card-h"><h3>Titik Absensi</h3></div>' + (d.titik.length ? d.titik.map(function (t) { return '<div class="list-i"><span class="tile sm">' + ikon('pin_drop') + '</span><div class="t"><b>' + esc(t.nama) + '</b><small>Radius ' + t.radius + ' m</small></div><a class="btn sm ghost" target="_blank" rel="noopener" href="https://maps.google.com/?q=' + t.lat + ',' + t.lng + '">' + ikon('map') + '</a></div>'; }).join('') : '<div class="note warn">Titik lokasi lembaga belum diatur. Hubungi Super Admin.</div>') + '</div></div></div>';

      // jam berjalan (sinkron waktu server)
      var selisih = 0;                                        // jam lokal (waktu sah tetap ditentukan server)
      var tick = function () { var w = new Date(Date.now() + selisih + 7 * 3600e3), f = function (x) { return (x < 10 ? '0' : '') + x; }; var el = $('[data-jam]', ctx.el); if (el) el.textContent = f(w.getUTCHours()) + ':' + f(w.getUTCMinutes()) + ':' + f(w.getUTCSeconds()); };
      clearInterval(jamTimer); tick(); jamTimer = setInterval(tick, 1000);
      var ambilFoto = d.wajib_foto && mode === 'masuk' ? UI.pasangUnggah($('[data-unggah]', ctx.el), { maksPx: 900, maksMB: 1 }) : function () { return null; };
      perbaruiGPS(); mulaiGPS();
      $('[data-izin]', ctx.el).onclick = function () { formIzin(ctx); };
      var sim = $('[data-simulasi]', ctx.el);
      if (sim) sim.onclick = function () { var t = d.titik[0]; if (!t) return UI.toast('Belum ada titik lokasi.', 'warn'); hentikan(); jamTimer = setInterval(tick, 1000); G.pos = { lat: t.lat + 0.0002, lng: t.lng + 0.0001, akurasi: 12 }; perbaruiGPS(); UI.toast('Lokasi disimulasikan di ' + t.nama + '.', 'info'); };
      var btn = $('[data-absen]', ctx.el);
      if (btn) btn.onclick = function () {
        if (!G.pos) return UI.toast('Lokasi GPS belum terbaca.', 'warn');
        var payload = { lat: G.pos.lat, lng: G.pos.lng, akurasi: G.pos.akurasi };
        if (mode === 'masuk') { var f = ambilFoto(); if (d.wajib_foto && !f) return UI.toast('Ambil swafoto terlebih dahulu.', 'warn'); if (f) payload.foto = { nama: f.nama, mime: f.mime, data: f.data }; }
        UI.sibuk(btn, true);
        ctx.tulis(mode === 'masuk' ? 'absen.masuk' : 'absen.pulang', payload, [['absen.status', {}]]).then(function () { if (navigator.vibrate) navigator.vibrate(60); App.ulang(); },
          function (e) { UI.sibuk(btn, false); UI.galat(e); });
      };
      if (ctx.q.izin) { delete ctx.q.izin; App.setQ(ctx.q); formIzin(ctx); }
      ctx.lihat('absen.rekap', { bulan: d.server.bulan }, function (r) { kalender($('#kal', ctx.el), r.bulan, r.harian, d.server.tgl); }, { gagal: function () { } });

      function mulaiGPS() {
        if (!(mode === 'masuk' || mode === 'pulang')) return;
        if (!navigator.geolocation) { $('[data-ket]', ctx.el).textContent = 'Peramban tidak mendukung GPS'; return; }
        watchId = navigator.geolocation.watchPosition(function (p) {
          if (ctx.basi()) return hentikan();
          G.pos = { lat: p.coords.latitude, lng: p.coords.longitude, akurasi: Math.round(p.coords.accuracy) }; perbaruiGPS();
        }, function (e) { var k = $('[data-ket]', ctx.el); if (k) k.textContent = e.code === 1 ? 'Izin lokasi ditolak' : 'GPS tidak tersedia'; var ak = $('[data-akurasi]', ctx.el); if (ak && e.code === 1) ak.innerHTML = '<span style="color:var(--danger)">Aktifkan izin lokasi untuk situs ini di pengaturan peramban.</span>'; },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
      }
      function perbaruiGPS() {
        var ring = $('[data-ring]', ctx.el); if (!ring) return;
        if (!(mode === 'masuk' || mode === 'pulang')) { ring.style.display = 'none'; return; }
        if (!G.pos) return;
        var best = null;
        d.titik.forEach(function (t) { var j = jarakM(G.pos.lat, G.pos.lng, t.lat, t.lng); if (!best || j - t.radius < best.j - best.t.radius) best = { t: t, j: j }; });
        var ak = $('[data-akurasi]', ctx.el); ak.textContent = 'Akurasi GPS ±' + G.pos.akurasi + ' m';
        if (!best) { $('[data-ket]', ctx.el).textContent = 'Titik belum diatur'; return; }
        var dalam = best.j <= best.t.radius, pr = Math.max(4, Math.min(100, Math.round((1 - Math.min(best.j, best.t.radius * 3) / (best.t.radius * 3)) * 100)));
        ring.style.setProperty('--p', pr + '%'); ring.classList.toggle('luar', !dalam);
        $('[data-jarak]', ctx.el).textContent = best.j >= 1000 ? (best.j / 1000).toFixed(1) + ' km' : best.j + ' m';
        $('[data-ket]', ctx.el).textContent = dalam ? 'Di dalam radius ' + best.t.nama : 'Di luar radius (' + best.t.radius + ' m)';
        var b = $('[data-absen]', ctx.el); if (b && !b.classList.contains('busy')) b.disabled = !dalam;
      }
    });
  }
  function kalender(el, bulan, harian, hariIni) {
    if (!el) return;
    var p = bulan.split('-'), th = +p[0], bl = +p[1], awal = new Date(Date.UTC(th, bl - 1, 1)).getUTCDay(), akhir = new Date(Date.UTC(th, bl, 0)).getUTCDate(), map = {};
    harian.forEach(function (a) { map[a.tanggal] = a.status === 'Hadir' && a.terlambat === 'YA' ? 'Terlambat' : a.status; });
    var s = '<div class="cal">' + ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map(function (h) { return '<div class="h">' + h + '</div>'; }).join('');
    for (var i = 0; i < awal; i++) s += '<div></div>';
    for (var dd = 1; dd <= akhir; dd++) { var t = bulan + '-' + (dd < 10 ? '0' : '') + dd; s += '<div class="' + (map[t] || '') + '"' + (t === hariIni ? ' style="outline:2px solid var(--primary-mid)"' : '') + ' title="' + (map[t] || '') + '">' + dd + '</div>'; }
    el.innerHTML = s + '</div><div class="legend mt-s"><span><i style="background:var(--ok-bg)"></i>Hadir</span><span><i style="background:var(--wait-bg)"></i>Terlambat</span><span><i style="background:var(--info-bg)"></i>Izin/Sakit</span></div>';
  }
  function formIzin(ctx) {
    var m = UI.modal({ judul: 'Ajukan Izin / Sakit', ikon: 'sick', isi: '<form class="frm">' +
      fld('Jenis', '<select name="status"><option>Izin</option><option>Sakit</option></select>', { wajib: true }) + fld('Tanggal', '<input type="date" name="tanggal" value="' + UI.wib().tgl + '" min="' + UI.wib().tgl + '">', { wajib: true }) +
      fld('Keterangan', '<textarea name="keterangan" rows="2" placeholder="Contoh: demam, keperluan keluarga"></textarea>', { wajib: true, full: true }) +
      UI.kotakUnggah('Bukti (opsional)', { full: true, teks: 'Unggah surat dokter / bukti', sub: 'JPG, PNG, PDF · maks. 5 MB' }) + '</form>',
      tombol: [{ label: 'Batal' }, { label: 'Kirim', ikon: 'send', aksi: function (mm) {
        var d = UI.nilaiForm($('form', mm.isi)), b = ambil(); if (b) d.bukti = { nama: b.nama, mime: b.mime, data: b.data };
        return ctx.tulis('absen.izin', d, [['absen.status', {}]]).then(function () { App.ulang(); });
      } }] });
    var ambil = UI.pasangUnggah($('[data-unggah]', m.isi));
  }

  /* =========================== MONITORING =========================== */
  function halMonitor(ctx) {
    var tab = ctx.q.tab || 'harian';
    ctx.el.innerHTML = '<div class="tabs"><button class="tab' + (tab === 'harian' ? ' on' : '') + '" data-tab="harian">' + ikon('today') + 'Harian</button><button class="tab' + (tab === 'rekap' ? ' on' : '') + '" data-tab="rekap">' + ikon('calendar_month') + 'Rekap Bulanan</button></div><div id="isi">' + UI.skeleton() + '</div>';
    $$('[data-tab]', ctx.el).forEach(function (b) { b.onclick = function () { ctx.q = { tab: b.getAttribute('data-tab'), l: ctx.q.l }; App.setQ(ctx.q); Hal.absensi.render(ctx); }; });
    (tab === 'harian' ? harian : rekap)(ctx, $('#isi', ctx.el));
  }
  function filterL(ctx) { return App.yayasan() ? '<select class="in" data-fl>' + App.opsiLembaga(ctx.q.l) + '</select>' : ''; }
  function pasangFilterL(ctx, isi) { var fl = $('[data-fl]', isi); if (fl) fl.onchange = function () { ctx.q.l = fl.value; App.setQ(ctx.q); Hal.absensi.render(ctx); }; }
  function harian(ctx, isi) {
    var tgl = ctx.q.tgl || UI.wib().tgl, pl = { tanggal: tgl }; if (ctx.q.l) pl.id_lembaga = ctx.q.l;
    var bolehKoreksi = ['superadmin', 'kepsek'].indexOf(App.peran()) >= 0, S = { st: '' };
    ctx.lihat('absen.harian', ctx.q.tgl ? pl : (ctx.q.l ? { id_lembaga: ctx.q.l } : {}), function (d) {
      var r = d.ringkas;
      isi.innerHTML = '<div class="grid g4 m2">' + [['Hadir', r.Hadir, 'how_to_reg', ''], ['Terlambat', r.Terlambat, 'timer', 'ora'], ['Izin / Sakit', r.Izin + r.Sakit, 'sick', 'blu'], ['Alpa / Belum', r.Alpa + r['Belum Absen'], 'person_off', 'red']].map(function (x) {
        return '<div class="card"><div class="kpi"><span class="tile ' + x[3] + '">' + ikon(x[2]) + '</span><div><b>' + x[1] + '</b><small>' + x[0] + '</small></div></div></div>'; }).join('') + '</div>' +
        '<div class="card mt"><div class="toolbar"><input type="date" class="in" data-tgl value="' + esc(d.tanggal) + '" max="' + UI.wib().tgl + '">' + filterL(ctx) +
        '<div class="chips">' + ['', 'Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpa', 'Belum Absen'].map(function (s) { return '<button class="chip' + (S.st === s ? ' on' : '') + '" data-st="' + s + '">' + (s || 'Semua') + '</button>'; }).join('') + '</div>' +
        '<span class="sp"></span><b class="up">' + r.persen + '% hadir</b></div><div id="tbl"></div></div>';
      var gambar = function () {
        $('#tbl', isi).innerHTML = UI.tabel([
          { l: 'Guru', judul: true, f: function (x) { return '<b>' + esc(x.nama) + '</b><div class="xs mut">' + esc(x.jabatan) + '</div>'; } }, { l: 'Lembaga', k: 'nama_lembaga' },
          { l: 'Masuk', f: function (x) { return esc(x.jam_masuk || '-'); } }, { l: 'Pulang', f: function (x) { return esc(x.jam_pulang || '-'); } }, { l: 'Jarak', f: function (x) { return x.jarak !== '' ? esc(x.jarak) + ' m' : '-'; }, sembunyiHP: true },
          { l: 'Status', f: function (x) { return UI.st(x.status) + (x.keterangan ? '<div class="xs mut" style="max-width:220px">' + esc(x.keterangan) + '</div>' : ''); } },
          { l: '', kelas: 'aksi', f: function (x) { return (x.ada_foto ? '<button class="btn sm ghost" data-foto="' + esc(x.id_absen) + '" title="Foto/bukti">' + ikon('image') + '</button>' : '') + (bolehKoreksi ? '<button class="btn sm ghost" data-kor="' + esc(x.id_guru) + '" title="Koreksi">' + ikon('edit_calendar') + '</button>' : ''); } }
        ], d.rows.filter(function (x) { return !S.st || x.status === S.st; }), { kosong: 'Tidak ada data.' });
        $$('[data-foto]', isi).forEach(function (b) { b.onclick = function () { UI.bukaBerkas('absen', b.getAttribute('data-foto')); }; });
        $$('[data-kor]', isi).forEach(function (b) { b.onclick = function () { koreksi(ctx, d.rows.filter(function (x) { return x.id_guru === b.getAttribute('data-kor'); })[0], d.tanggal); }; });
      };
      $$('[data-st]', isi).forEach(function (b) { b.onclick = function () { S.st = b.getAttribute('data-st'); $$('[data-st]', isi).forEach(function (c) { c.classList.toggle('on', c === b); }); gambar(); }; });
      $('[data-tgl]', isi).onchange = function () { ctx.q.tgl = this.value; App.setQ(ctx.q); Hal.absensi.render(ctx); };
      pasangFilterL(ctx, isi); gambar();
    });
  }
  function koreksi(ctx, x, tgl) {
    UI.modal({ judul: 'Koreksi Absensi', ikon: 'edit_calendar', ukuran: 'kecil', isi: '<p class="sm"><b>' + esc(x.nama) + '</b> · ' + UI.tglHari(tgl) + '</p><form class="col">' +
      fld('Status', '<select name="status">' + opsi(['Hadir', 'Izin', 'Sakit', 'Alpa'], x.status === 'Terlambat' ? 'Hadir' : x.status) + '</select>', { wajib: true }) +
      fld('Jam masuk (bila Hadir)', '<input type="time" name="jam_masuk" value="' + esc(x.jam_masuk || '') + '">') + fld('Alasan koreksi', '<textarea name="keterangan" rows="2"></textarea>') + '</form>',
      tombol: [{ label: 'Batal' }, { label: 'Simpan', ikon: 'save', aksi: function (m) {
        var d = UI.nilaiForm($('form', m.isi)); d.id_guru = x.id_guru; d.tanggal = tgl;
        return ctx.tulis('absen.koreksi', d).then(function () { App.ulang(); });
      } }] });
  }
  function rekap(ctx, isi) {
    var bulan = ctx.q.bulan || UI.wib().bulan, pl = { bulan: bulan }; if (ctx.q.l) pl.id_lembaga = ctx.q.l;
    ctx.lihat('absen.rekap', pl, function (d) {
      isi.innerHTML = '<div class="card"><div class="toolbar"><input type="month" class="in" data-bln value="' + esc(d.bulan) + '" max="' + UI.wib().bulan + '">' + filterL(ctx) + '<span class="sp"></span><span class="mut sm">Rata-rata kehadiran</span><b class="up">' + d.persen + '%</b>' +
        (App.punya('laporan') ? '<a class="btn ghost sm" href="#/laporan?jenis=absensi&bulan=' + d.bulan + '">' + ikon('download') + 'Unduh</a>' : '') + '</div>' +
        UI.tabel([{ l: 'Guru', judul: true, f: function (r) { return '<b>' + esc(r.nama) + '</b>'; } }, { l: 'Lembaga', k: 'nama_lembaga' }, { l: 'Hari kerja', k: 'hari_kerja', kelas: 'c' },
          { l: 'Hadir', kelas: 'c', f: function (r) { return '<span class="st st-ok">' + r.hadir + '</span>'; } }, { l: 'Terlambat', kelas: 'c', f: function (r) { return r.terlambat ? '<span class="st st-wait">' + r.terlambat + '</span>' : '0'; } },
          { l: 'Izin', k: 'izin', kelas: 'c' }, { l: 'Sakit', k: 'sakit', kelas: 'c' }, { l: 'Alpa', kelas: 'c', f: function (r) { return r.alpa ? '<span class="st st-err">' + r.alpa + '</span>' : '0'; } },
          { l: '% Hadir', f: function (r) { return '<div class="row" style="min-width:120px"><div class="bar" style="flex:1"><i style="width:' + r.persen + '%"></i></div><b class="sm">' + r.persen + '%</b></div>'; } }], d.rows, { kosong: 'Belum ada data guru.' }) + '</div>';
      $('[data-bln]', isi).onchange = function () { ctx.q.bulan = this.value; App.setQ(ctx.q); Hal.absensi.render(ctx); };
      pasangFilterL(ctx, isi);
    });
  }
})();
