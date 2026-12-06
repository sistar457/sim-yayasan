/* SALINAN OTOMATIS dari backend/Logika_Modul.gs oleh build.ps1 - JANGAN DIUBAH DI SINI. */
/* =====================================================================
 * Logika_Modul.gs — LOGIKA BISNIS MURNI (absensi, keuangan, mutasi, kas,
 * surat, dashboard, laporan, pengaturan, impor). Identik dengan
 * frontend/js/logika-modul.js. Hanya memakai CC.env.
 * ===================================================================== */

function logikaModul_(CC) {
  var R = CC.R, U = CC.u;
  var KEU_ROLES = [R.SA, R.KY, R.BY, R.KS, R.BL];
  var MIME_BUKTI = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

  function db() { return CC.env.db; }
  function dalamRentang(t, dari, sampai) { t = String(t || '').slice(0, 10); return (!dari || t >= dari) && (!sampai || t <= sampai); }
  function urutTanggal(a, b) { return (a.tanggal + (a.dibuat || '')) < (b.tanggal + (b.dibuat || '')) ? 1 : -1; }
  function cocokCari(r, kolom, q) {
    if (!q) return true; q = String(q).toLowerCase();
    return kolom.some(function (k) { return String(r[k] || '').toLowerCase().indexOf(q) >= 0; });
  }
  function petaPengguna() { var m = {}; db().all('Pengguna').forEach(function (u) { m[u.id] = u.nama; }); return m; }
  function cekBukti(b, wajib) {
    if (!b || !b.data) { if (wajib) throw CC.galat('VALIDATION', 'Bukti transaksi wajib diunggah.', { bukti: 'Unggah foto/PDF bukti.' }); return null; }
    if (MIME_BUKTI.indexOf(b.mime) < 0) throw CC.galat('VALIDATION', 'Format bukti harus JPG, PNG, WEBP, atau PDF.', { bukti: 'Format tidak didukung.' });
    if (String(b.data).length * 0.75 > 5 * 1024 * 1024) throw CC.galat('VALIDATION', 'Ukuran bukti maksimal 5 MB.', { bukti: 'Maksimal 5 MB.' });
    return b;
  }
  function simpanBukti(b, jenis, idL, label) {
    if (!b) return '';
    return CC.env.berkas.simpan({ nama: label + '_' + U.wib().tgl + '.' + (b.mime === 'application/pdf' ? 'pdf' : (b.mime.split('/')[1] || 'jpg')), mime: b.mime, data: b.data }, jenis, idL).url;
  }
  function cekTanggal(t, f) {
    if (!U.tglValid(t)) throw CC.galat('VALIDATION', 'Tanggal tidak valid.', f ? (function () { var o = {}; o[f] = 'Tanggal tidak valid.'; return o; })() : null);
    var besok = U.wib(CC.env.now().getTime() + 86400e3).tgl;
    if (t > besok) throw CC.galat('VALIDATION', 'Tanggal tidak boleh di masa depan.');
  }
  function cekNominal(n) {
    n = U.angka(n);
    if (!(n > 0) || n > 1e13) throw CC.galat('VALIDATION', 'Nominal harus lebih dari 0.', { nominal: 'Isi nominal yang benar.' });
    return Math.round(n);
  }

  /* =========================== ABSENSI =========================== */
  function hariKerjaSet() { var s = {}; U.daftarSet('hari_kerja').forEach(function (h) { s[h] = 1; }); return s; }
  /** Daftar tanggal hari kerja dalam bulan (yyyy-MM) yang sudah lewat (alpa dihitung), sampai hari ini. */
  function tanggalKerja(bulan) {
    var hk = hariKerjaSet(), now = U.wib(), m = bulan.split('-'), th = +m[0], bl = +m[1];
    var akhir = new Date(Date.UTC(th, bl, 0)).getUTCDate(), out = [];
    for (var d = 1; d <= akhir; d++) {
      var tgl = bulan + '-' + (d < 10 ? '0' : '') + d;
      if (tgl > now.tgl) break;
      var dow = new Date(Date.UTC(th, bl - 1, d)).getUTCDay();
      if (hk[dow]) out.push(tgl);
    }
    return out;
  }
  function absenHariIni(idGuru, tgl) {
    return db().all('Absensi').filter(function (a) { return a.id_guru === idGuru && a.tanggal === tgl; })[0] || null;
  }
  function guruSaya(ctx) {
    var g = ctx.idGuru && db().get('Guru', ctx.idGuru);
    if (!g) throw CC.galat('FORBIDDEN', 'Akun Anda belum terhubung ke data guru. Hubungi Super Admin.');
    return g;
  }
  function titikTerdekat(idL, lat, lng) {
    var titik = db().all('Lokasi_Lembaga').filter(function (t) { return t.id_lembaga === idL && t.aktif !== 'TIDAK'; });
    if (!titik.length) throw CC.galat('VALIDATION', 'Titik lokasi absen lembaga belum diatur. Hubungi Super Admin.');
    var best = null;
    titik.forEach(function (t) { var j = U.jarakM(lat, lng, Number(t.latitude), Number(t.longitude)); if (!best || j - t.radius_m < best.jarak - best.radius) best = { titik: t, jarak: j, radius: Number(t.radius_m) }; });
    return best;
  }
  function cekKoordinat(p) {
    var lat = Number(p.lat), lng = Number(p.lng), ak = Number(p.akurasi || 0);
    if (isNaN(lat) || isNaN(lng) || (lat === 0 && lng === 0)) throw CC.galat('VALIDATION', 'Lokasi GPS tidak terbaca. Aktifkan GPS lalu coba lagi.');
    var maks = Number(U.set('akurasi_maks_m')) || 150;
    if (ak > maks) throw CC.galat('GPS_LEMAH', 'Akurasi GPS ±' + Math.round(ak) + ' m terlalu rendah (maks ' + maks + ' m). Pindah ke area terbuka lalu coba lagi.');
    return { lat: lat, lng: lng, akurasi: Math.round(ak) };
  }
  function rekapGuru(g, bulan, absensi) {
    var tk = tanggalKerja(bulan), now = U.wib(), map = {};
    absensi.forEach(function (a) { if (a.id_guru === g.id && a.tanggal.slice(0, 7) === bulan) map[a.tanggal] = a; });
    var r = { hadir: 0, terlambat: 0, izin: 0, sakit: 0, alpa: 0, hari_kerja: 0 };
    tk.forEach(function (t) {
      if (g.tgl_mulai && t < g.tgl_mulai) return;
      var a = map[t];
      if (t === now.tgl && !a && now.jam < U.set('jam_pulang')) return;      // hari ini belum lewat jam pulang: belum dihitung alpa
      r.hari_kerja++;
      if (!a || a.status === 'Alpa') r.alpa++;
      else if (a.status === 'Izin') r.izin++;
      else if (a.status === 'Sakit') r.sakit++;
      else { r.hadir++; if (a.terlambat === 'YA') r.terlambat++; }
    });
    r.persen = r.hari_kerja ? Math.round(r.hadir / r.hari_kerja * 100) : 0;
    return r;
  }
  CC.rekapGuru = rekapGuru;

  CC.aksi('absen.status', { roles: [R.GR] }, function (ctx) {
    var g = guruSaya(ctx), now = U.wib();
    var titik = db().all('Lokasi_Lembaga').filter(function (t) { return t.id_lembaga === g.id_lembaga && t.aktif !== 'TIDAK'; })
      .map(function (t) { return { nama: t.nama_titik, lat: Number(t.latitude), lng: Number(t.longitude), radius: Number(t.radius_m) }; });
    var riwayat = db().all('Absensi').filter(function (a) { return a.id_guru === g.id; }).sort(urutTanggal).slice(0, 10);
    return { guru: { id: g.id, nama: g.nama, jabatan: g.jabatan, lembaga: U.namaLembaga(g.id_lembaga) }, hari_ini: absenHariIni(g.id, now.tgl),
      titik: titik, jam: { masuk: U.set('jam_masuk'), batas: U.set('batas_terlambat'), pulang: U.set('jam_pulang') },
      wajib_foto: U.set('wajib_foto_absen') === 'YA', server: now, hari_kerja: !!hariKerjaSet()[now.hari],
      rekap: rekapGuru(g, now.bulan, db().all('Absensi')), riwayat: riwayat };
  });

  CC.aksi('absen.masuk', { roles: [R.GR], tulis: true, kunciSendiri: true }, function (ctx, p) {
    var g = guruSaya(ctx), k = cekKoordinat(p), now = U.wib(), t = titikTerdekat(g.id_lembaga, k.lat, k.lng);
    if (t.jarak > t.radius) throw CC.galat('DI_LUAR_RADIUS', 'Anda berada ' + t.jarak + ' m dari ' + t.titik.nama_titik + ' (radius ' + t.radius + ' m). Absen hanya sah di dalam radius.', { jarak: t.jarak, radius: t.radius });
    if (absenHariIni(g.id, now.tgl)) throw CC.galat('VALIDATION', 'Anda sudah tercatat absen hari ini.');
    if (U.set('wajib_foto_absen') === 'YA' && !(p.foto && p.foto.data)) throw CC.galat('VALIDATION', 'Foto swafoto wajib untuk absen.');
    var foto = p.foto && p.foto.data ? simpanBukti(cekBukti(p.foto), 'absen', g.id_lembaga, 'Absen_' + g.nama) : '';
    return CC.env.lock(function () {
      if (absenHariIni(g.id, now.tgl)) throw CC.galat('VALIDATION', 'Anda sudah tercatat absen hari ini.');
      var r = { id: U.id('ABS'), id_guru: g.id, id_lembaga: g.id_lembaga, tanggal: now.tgl, jam_masuk: now.jam, jam_pulang: '', status: 'Hadir',
        terlambat: now.jam > U.set('batas_terlambat') ? 'YA' : '', keterangan: '', lat: k.lat, lng: k.lng, jarak: t.jarak, akurasi: k.akurasi,
        lat_pulang: '', lng_pulang: '', jarak_pulang: '', foto: foto, dicatat_oleh: ctx.u.id, dibuat: now.iso };
      db().insert('Absensi', [r]);
      U.log(ctx, 'ABSEN_MASUK', 'Absensi:' + r.id, g.nama + ' masuk ' + now.jam + ' · ' + t.jarak + ' m', g.id_lembaga);
      ctx.pesan = 'Absen masuk tercatat pukul ' + now.jam + (r.terlambat ? ' (terlambat)' : '') + '.';
      return r;
    });
  });

  CC.aksi('absen.pulang', { roles: [R.GR], tulis: true }, function (ctx, p) {
    var g = guruSaya(ctx), k = cekKoordinat(p), now = U.wib(), t = titikTerdekat(g.id_lembaga, k.lat, k.lng);
    var a = absenHariIni(g.id, now.tgl);
    if (!a || !a.jam_masuk) throw CC.galat('VALIDATION', 'Anda belum absen masuk hari ini.');
    if (a.jam_pulang) throw CC.galat('VALIDATION', 'Absen pulang sudah tercatat pukul ' + a.jam_pulang + '.');
    if (t.jarak > t.radius) throw CC.galat('DI_LUAR_RADIUS', 'Anda berada ' + t.jarak + ' m dari titik absen (radius ' + t.radius + ' m).', { jarak: t.jarak, radius: t.radius });
    var patch = { jam_pulang: now.jam, lat_pulang: k.lat, lng_pulang: k.lng, jarak_pulang: t.jarak };
    if (now.jam < U.set('jam_pulang')) patch.keterangan = (a.keterangan ? a.keterangan + '; ' : '') + 'Pulang lebih awal';
    db().update('Absensi', a.id, patch);
    U.log(ctx, 'ABSEN_PULANG', 'Absensi:' + a.id, g.nama + ' pulang ' + now.jam, g.id_lembaga);
    ctx.pesan = 'Absen pulang tercatat pukul ' + now.jam + '.';
    return Object.assign({}, a, patch);
  });

  CC.aksi('absen.izin', { roles: [R.GR], tulis: true, kunciSendiri: true }, function (ctx, p) {
    var g = guruSaya(ctx), now = U.wib(), tgl = p.tanggal || now.tgl;
    if (['Izin', 'Sakit'].indexOf(p.status) < 0) throw CC.galat('VALIDATION', 'Pilih Izin atau Sakit.');
    if (!U.tglValid(tgl) || tgl < now.tgl || tgl > U.wib(now.ms + 14 * 86400e3).tgl) throw CC.galat('VALIDATION', 'Tanggal izin: hari ini s/d 14 hari ke depan.', { tanggal: 'Tanggal tidak valid.' });
    U.wajib(p, ['keterangan:Keterangan']);
    var bukti = p.bukti && p.bukti.data ? simpanBukti(cekBukti(p.bukti), 'absen', g.id_lembaga, p.status + '_' + g.nama) : '';
    return CC.env.lock(function () {
      var a = absenHariIni(g.id, tgl);
      if (a && a.jam_masuk) throw CC.galat('VALIDATION', 'Anda sudah absen masuk pada tanggal tersebut.');
      var d = { status: p.status, keterangan: U.str(p.keterangan, 300), terlambat: '', foto: bukti || (a ? a.foto : ''), dicatat_oleh: ctx.u.id };
      if (a) db().update('Absensi', a.id, d);
      else db().insert('Absensi', [Object.assign({ id: U.id('ABS'), id_guru: g.id, id_lembaga: g.id_lembaga, tanggal: tgl, jam_masuk: '', jam_pulang: '', lat: '', lng: '', jarak: '', akurasi: '', lat_pulang: '', lng_pulang: '', jarak_pulang: '', dibuat: now.iso }, d)]);
      var ks = U.penggunaPeran(R.KS, g.id_lembaga).map(function (u) { return u.id; });
      U.notif(ks, g.nama + ' mengajukan ' + p.status.toLowerCase(), U.tglIndo(tgl) + ' — ' + d.keterangan, '#/absensi', 'absensi');
      U.log(ctx, 'ABSEN_' + p.status.toUpperCase(), 'Guru:' + g.id, g.nama + ' ' + tgl + ': ' + d.keterangan, g.id_lembaga);
      ctx.pesan = p.status + ' untuk ' + U.tglIndo(tgl) + ' tercatat.';
      return true;
    });
  });

  CC.aksi('absen.koreksi', { roles: [R.SA, R.KS], tulis: true }, function (ctx, p) {
    U.wajib(p, ['id_guru:Guru', 'tanggal:Tanggal', 'status:Status']);
    var g = db().get('Guru', p.id_guru);
    if (!g) throw CC.galat('NOT_FOUND', 'Guru tidak ditemukan.');
    U.cekLembaga(ctx, g.id_lembaga);
    if (['Hadir', 'Izin', 'Sakit', 'Alpa'].indexOf(p.status) < 0) throw CC.galat('VALIDATION', 'Status tidak valid.');
    if (!U.tglValid(p.tanggal) || p.tanggal > U.wib().tgl) throw CC.galat('VALIDATION', 'Tanggal tidak valid.');
    var a = absenHariIni(g.id, p.tanggal), ket = 'Koreksi oleh ' + ctx.u.nama + (p.keterangan ? ': ' + U.str(p.keterangan, 200) : '');
    var d = { status: p.status, keterangan: ket, dicatat_oleh: ctx.u.id };
    if (p.status === 'Hadir') { d.jam_masuk = (a && a.jam_masuk) || U.str(p.jam_masuk) || U.set('jam_masuk'); d.terlambat = d.jam_masuk > U.set('batas_terlambat') ? 'YA' : ''; }
    else { d.terlambat = ''; }
    if (a) db().update('Absensi', a.id, d);
    else db().insert('Absensi', [Object.assign({ id: U.id('ABS'), id_guru: g.id, id_lembaga: g.id_lembaga, tanggal: p.tanggal, jam_masuk: '', jam_pulang: '', lat: '', lng: '', jarak: '', akurasi: '', lat_pulang: '', lng_pulang: '', jarak_pulang: '', foto: '', dibuat: U.wib().iso }, d)]);
    U.log(ctx, 'KOREKSI_ABSEN', 'Guru:' + g.id, g.nama + ' ' + p.tanggal + ' → ' + p.status, g.id_lembaga);
    ctx.pesan = 'Absensi dikoreksi.';
    return true;
  });

  CC.aksi('absen.harian', { roles: [R.SA, R.KY, R.KS] }, function (ctx, p) {
    var idL = U.lingkup(ctx, p.id_lembaga), tgl = U.tglValid(p.tanggal) ? p.tanggal : U.wib().tgl, now = U.wib();
    var abs = {}; db().all('Absensi').forEach(function (a) { if (a.tanggal === tgl) abs[a.id_guru] = a; });
    var rows = db().all('Guru').filter(function (g) { return g.status === 'Aktif' && (!idL || g.id_lembaga === idL); }).map(function (g) {
      var a = abs[g.id], st = a ? (a.status === 'Hadir' && a.terlambat === 'YA' ? 'Terlambat' : a.status) : (tgl < now.tgl || (tgl === now.tgl && now.jam >= U.set('jam_pulang')) ? 'Alpa' : 'Belum Absen');
      return { id_guru: g.id, nama: g.nama, jabatan: g.jabatan, id_lembaga: g.id_lembaga, nama_lembaga: U.singkatLembaga(g.id_lembaga), status: st,
        id_absen: a ? a.id : '', jam_masuk: a ? a.jam_masuk : '', jam_pulang: a ? a.jam_pulang : '', jarak: a ? a.jarak : '', keterangan: a ? a.keterangan : '', ada_foto: !!(a && a.foto) };
    }).sort(function (a, b) { return a.nama < b.nama ? -1 : 1; });
    var ring = { total: rows.length };
    ['Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpa', 'Belum Absen'].forEach(function (s) { ring[s] = rows.filter(function (r) { return r.status === s; }).length; });
    ring.persen = rows.length ? Math.round((ring.Hadir + ring.Terlambat) / rows.length * 100) : 0;
    return { tanggal: tgl, rows: rows, ringkas: ring };
  });

  CC.aksi('absen.rekap', { roles: [R.SA, R.KY, R.KS, R.GR] }, function (ctx, p) {
    var bulan = /^\d{4}-\d{2}$/.test(p.bulan || '') ? p.bulan : U.wib().bulan, semua = db().all('Absensi');
    if (ctx.peran === R.GR) {
      var g = guruSaya(ctx);
      var harian = semua.filter(function (a) { return a.id_guru === g.id && a.tanggal.slice(0, 7) === bulan; }).sort(urutTanggal);
      return { bulan: bulan, rekap: rekapGuru(g, bulan, semua), harian: harian };
    }
    var idL = U.lingkup(ctx, p.id_lembaga);
    var rows = db().all('Guru').filter(function (g) { return g.status === 'Aktif' && (!idL || g.id_lembaga === idL); }).map(function (g) {
      return Object.assign({ id_guru: g.id, nama: g.nama, nama_lembaga: U.singkatLembaga(g.id_lembaga), id_lembaga: g.id_lembaga }, rekapGuru(g, bulan, semua));
    }).sort(function (a, b) { return a.nama < b.nama ? -1 : 1; });
    var tot = rows.reduce(function (s, r) { s.hadir += r.hadir; s.hk += r.hari_kerja; return s; }, { hadir: 0, hk: 0 });
    return { bulan: bulan, rows: rows, persen: tot.hk ? Math.round(tot.hadir / tot.hk * 100) : 0 };
  });

  /* =========================== KEUANGAN LEMBAGA =========================== */
  CC.aksi('keu.list', { roles: KEU_ROLES }, function (ctx, p) {
    var idL = U.lingkup(ctx, p.id_lembaga), nama = petaPengguna();
    var semua = db().all('Keuangan_Lembaga').filter(function (k) { return k.status !== 'Batal' && (!idL || k.id_lembaga === idL); });
    var dari = p.bulan ? p.bulan + '-01' : p.dari, sampai = p.bulan ? p.bulan + '-31' : p.sampai;
    var rows = semua.filter(function (k) {
      return dalamRentang(k.tanggal, dari, sampai) && (!p.jenis || k.jenis === p.jenis) && (!p.status || k.status === p.status) &&
        (!p.kategori || k.kategori === p.kategori) && cocokCari(k, ['keterangan', 'kategori', 'id'], p.cari);
    }).sort(urutTanggal).map(function (k) { return Object.assign({}, k, { nama_lembaga: U.singkatLembaga(k.id_lembaga), nama_pembuat: nama[k.dibuat_oleh] || '' }); });
    var r = { masuk: 0, keluar: 0, menunggu: 0, perbaikan: 0, saldo_total: 0 };
    rows.forEach(function (k) { r[k.jenis] += Number(k.nominal) || 0; if (k.status === 'Menunggu') r.menunggu++; if (k.status === 'Perlu Perbaikan') r.perbaikan++; });
    semua.forEach(function (k) { r.saldo_total += (k.jenis === 'masuk' ? 1 : -1) * (Number(k.nominal) || 0); });
    r.saldo = r.masuk - r.keluar;
    return { rows: rows, ringkas: r };
  });

  CC.aksi('keu.simpan', { roles: [R.KS, R.BL], tulis: true, kunciSendiri: true }, function (ctx, p) {
    U.wajib(p, ['tanggal:Tanggal', 'jenis:Jenis', 'kategori:Kategori', 'nominal:Nominal', 'keterangan:Keterangan']);
    var idL = U.lingkup(ctx), lama = p.id ? db().get('Keuangan_Lembaga', p.id) : null;
    if (['masuk', 'keluar'].indexOf(p.jenis) < 0) throw CC.galat('VALIDATION', 'Jenis transaksi tidak valid.');
    var kat = U.daftarSet(p.jenis === 'masuk' ? 'kategori_masuk' : 'kategori_keluar').filter(function (k) { return k !== 'Setoran ke Yayasan' && k !== 'Pencairan Yayasan'; });
    if (kat.indexOf(p.kategori) < 0) throw CC.galat('VALIDATION', 'Kategori tidak valid.', { kategori: 'Pilih kategori.' });
    cekTanggal(p.tanggal, 'tanggal');
    var nominal = cekNominal(p.nominal);
    if (lama) {
      if (lama.id_lembaga !== idL) throw CC.galat('FORBIDDEN', 'Transaksi lembaga lain.');
      if (lama.ref_mutasi) throw CC.galat('VALIDATION', 'Transaksi mutasi dana diubah lewat menu Mutasi Dana.');
      if (['Menunggu', 'Perlu Perbaikan'].indexOf(lama.status) < 0) throw CC.galat('VALIDATION', 'Transaksi yang sudah terverifikasi tidak dapat diubah.');
    } else if (p.id) throw CC.galat('NOT_FOUND', 'Transaksi tidak ditemukan.');
    var bukti = cekBukti(p.bukti, !lama);
    var url = bukti ? simpanBukti(bukti, 'bukti', idL, 'Bukti_' + p.kategori.replace(/\W+/g, '')) : '';
    return CC.env.lock(function () {
      var d = { tanggal: p.tanggal, jenis: p.jenis, kategori: p.kategori, nominal: nominal, keterangan: U.str(p.keterangan, 300) };
      if (url) d.link_bukti = url;
      var id;
      if (lama) {
        var kini = db().get('Keuangan_Lembaga', lama.id);
        if (['Menunggu', 'Perlu Perbaikan'].indexOf(kini.status) < 0) throw CC.galat('VALIDATION', 'Transaksi sudah diverifikasi.');
        if (kini.status === 'Perlu Perbaikan') {
          d.status = 'Menunggu';
          U.notif(U.penggunaPeran(R.BY).map(function (u) { return u.id; }), 'Transaksi diperbaiki', U.namaLembaga(idL) + ': ' + d.keterangan + ' (' + U.rupiah(nominal) + ')', '#/keuangan', 'keuangan');
        }
        db().update('Keuangan_Lembaga', lama.id, d); id = lama.id;
      } else {
        id = d.id = U.id('TRX');
        Object.assign(d, { id_lembaga: idL, status: 'Menunggu', catatan_audit: '', ref_mutasi: '', dibuat_oleh: ctx.u.id, diaudit_oleh: '', diaudit: '', dibuat: U.wib().iso });
        db().insert('Keuangan_Lembaga', [d]);
      }
      U.log(ctx, lama ? 'UBAH_TRANSAKSI' : 'INPUT_TRANSAKSI', 'Keuangan:' + id, (p.jenis === 'masuk' ? '+' : '-') + U.rupiah(nominal) + ' ' + p.kategori, idL);
      ctx.pesan = lama ? 'Transaksi diperbarui dan dikirim ulang untuk audit.' : 'Transaksi tersimpan, menunggu audit yayasan.';
      return id;
    });
  });

  CC.aksi('keu.hapus', { roles: [R.KS, R.BL], tulis: true }, function (ctx, p) {
    var k = db().get('Keuangan_Lembaga', p.id);
    if (!k || k.status === 'Batal') throw CC.galat('NOT_FOUND', 'Transaksi tidak ditemukan.');
    U.cekLembaga(ctx, k.id_lembaga);
    if (k.ref_mutasi) throw CC.galat('VALIDATION', 'Transaksi mutasi tidak dapat dihapus di sini.');
    if (k.status === 'Terverifikasi') throw CC.galat('VALIDATION', 'Transaksi terverifikasi tidak dapat dihapus.');
    db().update('Keuangan_Lembaga', k.id, { status: 'Batal', catatan_audit: 'Dibatalkan oleh ' + ctx.u.nama });
    U.log(ctx, 'BATAL_TRANSAKSI', 'Keuangan:' + k.id, U.rupiah(k.nominal) + ' ' + k.kategori, k.id_lembaga);
    ctx.pesan = 'Transaksi dibatalkan.';
    return true;
  });

  CC.aksi('keu.audit', { roles: [R.BY, R.SA], tulis: true }, function (ctx, p) {
    var ids = [].concat(p.ids || []), st = p.status, cat = U.str(p.catatan, 300);
    if (!ids.length) throw CC.galat('VALIDATION', 'Pilih transaksi yang diaudit.');
    if (['Terverifikasi', 'Perlu Perbaikan'].indexOf(st) < 0) throw CC.galat('VALIDATION', 'Status audit tidak valid.');
    if (st === 'Perlu Perbaikan' && cat.length < 5) throw CC.galat('VALIDATION', 'Catatan perbaikan wajib diisi (min. 5 karakter).', { catatan: 'Jelaskan yang perlu diperbaiki.' });
    var n = 0, w = U.wib().iso;
    ids.forEach(function (id) {
      var k = db().get('Keuangan_Lembaga', id);
      if (!k || k.ref_mutasi || ['Menunggu', 'Perlu Perbaikan', 'Terverifikasi'].indexOf(k.status) < 0) return;
      db().update('Keuangan_Lembaga', id, { status: st, catatan_audit: cat, diaudit_oleh: ctx.u.id, diaudit: w });
      n++;
      if (st === 'Perlu Perbaikan') {
        var pembuat = db().get('Pengguna', k.dibuat_oleh);
        U.notif(k.dibuat_oleh, 'Bukti transaksi perlu diperbaiki', k.keterangan + ' (' + U.rupiah(k.nominal) + '): ' + cat, '#/keuangan?status=Perlu%20Perbaikan', 'perbaikan');
        if (pembuat && CC.kirimNotif) CC.kirimNotif('KEUANGAN_PERBAIKAN', { nama: pembuat.nama, hp: pembuat.wa, email: pembuat.email },
          { keterangan: k.keterangan, nominal: U.rupiah(k.nominal), tanggal: U.tglIndo(k.tanggal), catatan: cat, lembaga: U.namaLembaga(k.id_lembaga) }, k.id);
      }
      U.log(ctx, 'AUDIT_' + (st === 'Terverifikasi' ? 'VERIFIKASI' : 'PERBAIKAN'), 'Keuangan:' + id, U.rupiah(k.nominal) + ' ' + k.kategori + (cat ? ' — ' + cat : ''), k.id_lembaga);
    });
    ctx.pesan = n + ' transaksi ditandai ' + st + '.';
    return { jumlah: n };
  });

  /* =========================== KAS YAYASAN =========================== */
  CC.saldoKas = function () {
    return db().all('Keuangan_Yayasan').reduce(function (s, k) { return k.status === 'Aktif' ? s + (k.jenis === 'masuk' ? 1 : -1) * (Number(k.nominal) || 0) : s; }, 0);
  };
  CC.aksi('kas.list', { roles: [R.SA, R.KY, R.BY] }, function (ctx, p) {
    var nama = petaPengguna(), dari = p.bulan ? p.bulan + '-01' : p.dari, sampai = p.bulan ? p.bulan + '-31' : p.sampai;
    var semua = db().all('Keuangan_Yayasan').filter(function (k) { return k.status !== 'Batal'; });
    var rows = semua.filter(function (k) {
      return dalamRentang(k.tanggal, dari, sampai) && (!p.jenis || k.jenis === p.jenis) && (!p.kategori || k.kategori === p.kategori) && cocokCari(k, ['keterangan', 'kategori'], p.cari);
    }).sort(urutTanggal).map(function (k) { return Object.assign({}, k, { nama_lembaga: k.asal_lembaga ? U.singkatLembaga(k.asal_lembaga) : '', nama_pembuat: nama[k.dibuat_oleh] || '' }); });
    var r = { masuk: 0, keluar: 0, setoran: 0, pencairan: 0, menunggu: 0, saldo_total: CC.saldoKas() };
    rows.forEach(function (k) {
      if (k.status === 'Menunggu') { r.menunggu += Number(k.nominal) || 0; return; }
      r[k.jenis] += Number(k.nominal) || 0;
      if (k.kategori === 'Setoran Lembaga') r.setoran += Number(k.nominal) || 0;
      if (k.kategori === 'Pencairan ke Lembaga') r.pencairan += Number(k.nominal) || 0;
    });
    return { rows: rows, ringkas: r };
  });
  CC.aksi('kas.simpan', { roles: [R.BY, R.SA], tulis: true, kunciSendiri: true }, function (ctx, p) {
    U.wajib(p, ['tanggal:Tanggal', 'jenis:Jenis', 'kategori:Kategori', 'nominal:Nominal', 'keterangan:Keterangan']);
    if (['masuk', 'keluar'].indexOf(p.jenis) < 0) throw CC.galat('VALIDATION', 'Jenis tidak valid.');
    var kat = U.daftarSet(p.jenis === 'masuk' ? 'kategori_kas_masuk' : 'kategori_kas_keluar').filter(function (k) { return k !== 'Setoran Lembaga' && k !== 'Pencairan ke Lembaga'; });
    if (kat.indexOf(p.kategori) < 0) throw CC.galat('VALIDATION', 'Kategori tidak valid.', { kategori: 'Pilih kategori.' });
    cekTanggal(p.tanggal, 'tanggal');
    var nominal = cekNominal(p.nominal), lama = p.id ? db().get('Keuangan_Yayasan', p.id) : null;
    if (p.id && !lama) throw CC.galat('NOT_FOUND', 'Transaksi tidak ditemukan.');
    if (lama && lama.ref_mutasi) throw CC.galat('VALIDATION', 'Transaksi mutasi diubah lewat menu Mutasi Dana.');
    var url = simpanBukti(cekBukti(p.bukti, false), 'kas', '', 'Kas_' + p.kategori.replace(/\W+/g, ''));
    return CC.env.lock(function () {
      var d = { tanggal: p.tanggal, jenis: p.jenis, kategori: p.kategori, nominal: nominal, keterangan: U.str(p.keterangan, 300) };
      if (url) d.link_bukti = url;
      if (lama) db().update('Keuangan_Yayasan', lama.id, d);
      else { d.id = U.id('KAS'); Object.assign(d, { asal_lembaga: '', ref_mutasi: '', status: 'Aktif', dibuat_oleh: ctx.u.id, dibuat: U.wib().iso, link_bukti: url }); db().insert('Keuangan_Yayasan', [d]); }
      U.log(ctx, lama ? 'UBAH_KAS' : 'INPUT_KAS', 'Kas:' + (lama ? lama.id : d.id), (p.jenis === 'masuk' ? '+' : '-') + U.rupiah(nominal) + ' ' + p.kategori, '');
      ctx.pesan = 'Transaksi kas yayasan tersimpan.';
      return lama ? lama.id : d.id;
    });
  });
  CC.aksi('kas.hapus', { roles: [R.BY, R.SA], tulis: true }, function (ctx, p) {
    var k = db().get('Keuangan_Yayasan', p.id);
    if (!k || k.status === 'Batal') throw CC.galat('NOT_FOUND', 'Transaksi tidak ditemukan.');
    if (k.ref_mutasi) throw CC.galat('VALIDATION', 'Transaksi mutasi tidak dapat dihapus di sini.');
    db().update('Keuangan_Yayasan', k.id, { status: 'Batal' });
    U.log(ctx, 'BATAL_KAS', 'Kas:' + k.id, U.rupiah(k.nominal) + ' ' + k.kategori, '');
    ctx.pesan = 'Transaksi kas dibatalkan.';
    return true;
  });

  /* =========================== MUTASI DANA (dua sisi otomatis) =========================== */
  CC.aksi('mutasi.list', { roles: KEU_ROLES }, function (ctx, p) {
    var idL = U.lingkup(ctx, p.id_lembaga), nama = petaPengguna();
    var rows = db().all('Mutasi_Dana').filter(function (m) {
      return (!idL || m.id_lembaga === idL) && (!p.arah || m.arah === p.arah) && (!p.status || m.status === p.status) && dalamRentang(m.tanggal, p.dari, p.sampai) && cocokCari(m, ['keperluan', 'id'], p.cari);
    }).sort(urutTanggal).map(function (m) { return Object.assign({}, m, { nama_lembaga: U.namaLembaga(m.id_lembaga), singkatan: U.singkatLembaga(m.id_lembaga), nama_pencatat: nama[m.dicatat_oleh] || '' }); });
    var r = { setor: 0, cair: 0, menunggu: 0, menunggu_nominal: 0 };
    rows.forEach(function (m) {
      if (m.status === 'Menunggu') { r.menunggu++; r.menunggu_nominal += Number(m.nominal) || 0; }
      if (m.status !== 'Ditolak') r[m.arah === 'SETOR' ? 'setor' : 'cair'] += Number(m.nominal) || 0;
    });
    if (U.yayasan(ctx)) r.saldo_kas = CC.saldoKas();
    return { rows: rows, ringkas: r };
  });

  CC.aksi('mutasi.setor', { roles: [R.KS, R.BL], tulis: true, kunciSendiri: true }, function (ctx, p) {
    U.wajib(p, ['tanggal:Tanggal', 'nominal:Nominal', 'keperluan:Keperluan']);
    var idL = U.lingkup(ctx); cekTanggal(p.tanggal, 'tanggal');
    var nominal = cekNominal(p.nominal), url = simpanBukti(cekBukti(p.bukti, true), 'bukti', idL, 'Setoran');
    return CC.env.lock(function () {
      var w = U.wib().iso, idM = U.id('MUT'), ket = U.str(p.keperluan, 300);
      db().insert('Mutasi_Dana', [{ id: idM, tanggal: p.tanggal, arah: 'SETOR', id_lembaga: idL, nominal: nominal, keperluan: ket, link_bukti: url, dicatat_oleh: ctx.u.id, status: 'Menunggu', catatan: '', dibuat: w }]);
      db().insert('Keuangan_Lembaga', [{ id: U.id('TRX'), id_lembaga: idL, tanggal: p.tanggal, jenis: 'keluar', kategori: 'Setoran ke Yayasan', nominal: nominal, keterangan: 'Setoran ke yayasan: ' + ket,
        link_bukti: url, status: 'Menunggu', catatan_audit: '', ref_mutasi: idM, dibuat_oleh: ctx.u.id, diaudit_oleh: '', diaudit: '', dibuat: w }]);
      db().insert('Keuangan_Yayasan', [{ id: U.id('KAS'), tanggal: p.tanggal, jenis: 'masuk', kategori: 'Setoran Lembaga', nominal: nominal, keterangan: 'Setoran ' + U.namaLembaga(idL) + ': ' + ket,
        link_bukti: url, asal_lembaga: idL, ref_mutasi: idM, status: 'Menunggu', dibuat_oleh: ctx.u.id, dibuat: w }]);
      U.notif(U.penggunaPeran(R.BY).map(function (u) { return u.id; }), 'Setoran baru menunggu konfirmasi', U.namaLembaga(idL) + ' menyetor ' + U.rupiah(nominal), '#/mutasi?tab=setor', 'mutasi');
      U.log(ctx, 'SETOR_DANA', 'Mutasi:' + idM, U.namaLembaga(idL) + ' setor ' + U.rupiah(nominal), idL);
      ctx.pesan = 'Setoran tercatat dan menunggu konfirmasi Bendahara Yayasan.';
      return idM;
    });
  });

  CC.aksi('mutasi.cair', { roles: [R.BY, R.SA], tulis: true, kunciSendiri: true }, function (ctx, p) {
    U.wajib(p, ['id_lembaga:Lembaga tujuan', 'tanggal:Tanggal', 'nominal:Nominal', 'keperluan:Keperluan']);
    if (!U.lembaga(p.id_lembaga)) throw CC.galat('VALIDATION', 'Lembaga tidak valid.', { id_lembaga: 'Pilih lembaga.' });
    cekTanggal(p.tanggal, 'tanggal');
    var nominal = cekNominal(p.nominal), url = simpanBukti(cekBukti(p.bukti, true), 'kas', '', 'Pencairan');
    return CC.env.lock(function () {
      var saldo = CC.saldoKas();
      if (nominal > saldo) throw CC.galat('VALIDATION', 'Saldo kas yayasan tidak cukup (' + U.rupiah(saldo) + ').', { nominal: 'Melebihi saldo kas.' });
      var w = U.wib().iso, idM = U.id('MUT'), ket = U.str(p.keperluan, 300), idL = p.id_lembaga;
      db().insert('Mutasi_Dana', [{ id: idM, tanggal: p.tanggal, arah: 'CAIR', id_lembaga: idL, nominal: nominal, keperluan: ket, link_bukti: url, dicatat_oleh: ctx.u.id, status: 'Diterima', catatan: '', dibuat: w }]);
      db().insert('Keuangan_Yayasan', [{ id: U.id('KAS'), tanggal: p.tanggal, jenis: 'keluar', kategori: 'Pencairan ke Lembaga', nominal: nominal, keterangan: 'Pencairan ke ' + U.namaLembaga(idL) + ': ' + ket,
        link_bukti: url, asal_lembaga: idL, ref_mutasi: idM, status: 'Aktif', dibuat_oleh: ctx.u.id, dibuat: w }]);
      db().insert('Keuangan_Lembaga', [{ id: U.id('TRX'), id_lembaga: idL, tanggal: p.tanggal, jenis: 'masuk', kategori: 'Pencairan Yayasan', nominal: nominal, keterangan: 'Pencairan dana yayasan: ' + ket,
        link_bukti: url, status: 'Terverifikasi', catatan_audit: 'Otomatis dari pencairan yayasan', ref_mutasi: idM, dibuat_oleh: ctx.u.id, diaudit_oleh: ctx.u.id, diaudit: w, dibuat: w }]);
      var penerima = U.penggunaPeran([R.KS, R.BL], idL);
      U.notif(penerima.map(function (u) { return u.id; }), 'Dana yayasan dicairkan', U.rupiah(nominal) + ' — ' + ket, '#/mutasi?tab=cair', 'mutasi');
      if (CC.kirimNotif) CC.kirimNotifBatch('PENCAIRAN_DANA', penerima.map(function (u) { return { penerima: { nama: u.nama, hp: u.wa, email: u.email }, vars: { nominal: U.rupiah(nominal), keperluan: ket, lembaga: U.namaLembaga(idL) }, refId: idM }; }));
      U.log(ctx, 'CAIR_DANA', 'Mutasi:' + idM, 'Cair ' + U.rupiah(nominal) + ' ke ' + U.namaLembaga(idL), idL);
      ctx.pesan = 'Pencairan tercatat di kas yayasan dan kas lembaga.';
      return idM;
    });
  });

  CC.aksi('mutasi.konfirmasi', { roles: [R.BY, R.SA], tulis: true }, function (ctx, p) {
    var m = db().get('Mutasi_Dana', p.id);
    if (!m) throw CC.galat('NOT_FOUND', 'Mutasi tidak ditemukan.');
    if (m.status !== 'Menunggu') throw CC.galat('VALIDATION', 'Mutasi sudah ' + m.status.toLowerCase() + '.');
    var cat = U.str(p.catatan, 300), terima = !!p.terima, w = U.wib().iso;
    if (!terima && cat.length < 5) throw CC.galat('VALIDATION', 'Alasan penolakan wajib diisi.', { catatan: 'Isi alasan.' });
    db().update('Mutasi_Dana', m.id, { status: terima ? 'Diterima' : 'Ditolak', catatan: cat });
    db().all('Keuangan_Lembaga').forEach(function (k) { if (k.ref_mutasi === m.id) db().update('Keuangan_Lembaga', k.id, terima ? { status: 'Terverifikasi', catatan_audit: cat || 'Setoran dikonfirmasi', diaudit_oleh: ctx.u.id, diaudit: w } : { status: 'Batal', catatan_audit: 'Setoran ditolak: ' + cat }); });
    db().all('Keuangan_Yayasan').forEach(function (k) { if (k.ref_mutasi === m.id) db().update('Keuangan_Yayasan', k.id, { status: terima ? 'Aktif' : 'Batal' }); });
    U.notif(m.dicatat_oleh, terima ? 'Setoran dikonfirmasi' : 'Setoran ditolak', U.rupiah(m.nominal) + ' — ' + (cat || m.keperluan), '#/mutasi?tab=setor', 'mutasi');
    var pc = db().get('Pengguna', m.dicatat_oleh);
    if (pc && CC.kirimNotif) CC.kirimNotif('SETORAN_DIKONFIRMASI', { nama: pc.nama, hp: pc.wa, email: pc.email }, { nominal: U.rupiah(m.nominal), status: terima ? 'DITERIMA' : 'DITOLAK', catatan: cat }, m.id);
    U.log(ctx, terima ? 'TERIMA_SETORAN' : 'TOLAK_SETORAN', 'Mutasi:' + m.id, U.namaLembaga(m.id_lembaga) + ' ' + U.rupiah(m.nominal), m.id_lembaga);
    ctx.pesan = terima ? 'Setoran diterima dan masuk kas yayasan.' : 'Setoran ditolak.';
    return true;
  });

  /* =========================== SURAT: SK PENGANGKATAN & SURAT MENGAJAR =========================== */
  var TABEL_SURAT = { SK: 'SK_Pengangkatan', SM: 'Surat_Mengajar' };
  CC.KUNCI_SISTEM_SURAT = ['NOMOR', 'KODE_VERIFIKASI', 'URL_VERIFIKASI', 'NAMA_GURU', 'NIP', 'NIY', 'JENIS_KELAMIN', 'JABATAN', 'PENDIDIKAN', 'ALAMAT_GURU', 'LEMBAGA', 'JENJANG',
    'ALAMAT_LEMBAGA', 'KEPALA_SEKOLAH', 'TGL_MULAI', 'TGL_BERLAKU', 'TGL_BERAKHIR', 'TAHUN_AJARAN', 'MAPEL', 'KELAS', 'JAM_PER_MINGGU', 'TANGGAL', 'TAHUN',
    'BULAN_ROMAWI', 'KOTA', 'NAMA_YAYASAN', 'ALAMAT_YAYASAN', 'KETUA_YAYASAN', 'SEKRETARIS_YAYASAN', 'LOGO', 'QR'];

  function ambilNomor(jenis, idL) {
    var key = jenis === 'SK' ? 'SK' : 'SM-' + idL, r = db().get('Nomor_Surat', key), now = U.wib();
    var urut = (r && Number(r.tahun) === now.tahun ? Number(r.urut) : 0) + 1;
    if (r) db().update('Nomor_Surat', key, { tahun: now.tahun, urut: urut });
    else db().insert('Nomor_Surat', [{ id: key, tahun: now.tahun, urut: urut }]);
    var l = U.lembaga(idL);
    return U.set(jenis === 'SK' ? 'format_no_sk' : 'format_no_sm').replace('{URUT}', ('00' + urut).slice(-3)).replace('{KODE}', jenis)
      .replace('{LEMBAGA}', l ? (l.singkatan || l.jenjang || '').replace(/\s+/g, '') : 'YYS').replace('{BULAN}', U.ROMAWI[now.bln]).replace('{TAHUN}', now.tahun);
  }
  CC.urlVerifikasi = function (kode) {
    var base = U.set('url_verifikasi') || U.set('app_url');
    return base ? base.replace(/#.*$/, '').replace(/\/?$/, '/') + '#/verifikasi?k=' + kode : 'Kode: ' + kode;
  };
  /** Data placeholder lengkap (dibekukan di data_isian saat diproses). */
  function dataSurat(jenis, r) {
    var g = db().get('Guru', r.id_guru) || {}, l = U.lembaga(r.id_lembaga) || {}, now = U.wib(), isian = U.json(r.isian, {});
    var d = {
      NOMOR: r.no_surat, KODE_VERIFIKASI: r.kode_verifikasi, URL_VERIFIKASI: CC.urlVerifikasi(r.kode_verifikasi),
      NAMA_GURU: g.nama || '', NIP: g.nip || '-', NIY: g.niy || '-', JENIS_KELAMIN: g.jk === 'P' ? 'Perempuan' : 'Laki-laki', JABATAN: r.jabatan || g.jabatan || '',
      PENDIDIKAN: g.pendidikan || '-', ALAMAT_GURU: g.alamat || '-', LEMBAGA: l.nama || '', JENJANG: l.jenjang || '', ALAMAT_LEMBAGA: l.alamat || '',
      KEPALA_SEKOLAH: l.kepala || '', TGL_MULAI: U.tglIndo(g.tgl_mulai) || '-', TGL_BERLAKU: U.tglIndo(r.tgl_berlaku), TGL_BERAKHIR: r.tgl_berakhir ? U.tglIndo(r.tgl_berakhir) : 'selesai masa tugas',
      TAHUN_AJARAN: r.tahun_ajaran || U.set('tahun_ajaran'), MAPEL: r.mapel || g.mapel || '', KELAS: r.kelas || '', JAM_PER_MINGGU: r.jam_per_minggu || '',
      TANGGAL: U.tglIndo(now.tgl), TAHUN: String(now.tahun), BULAN_ROMAWI: U.ROMAWI[now.bln], KOTA: U.set('kota'),
      NAMA_YAYASAN: U.set('nama_yayasan'), ALAMAT_YAYASAN: U.set('alamat_yayasan'), KETUA_YAYASAN: U.set('ketua_yayasan'), SEKRETARIS_YAYASAN: U.set('sekretaris_yayasan')
    };
    Object.keys(isian).forEach(function (k) { if (CC.KUNCI_SISTEM_SURAT.indexOf(k.toUpperCase()) < 0) d[k.toUpperCase()] = isian[k]; });
    return d;
  }

  /** Proses antrean surat: kunci pendek (nomor) → render di luar kunci → kunci pendek (status). Nomor tidak pernah bolong. */
  CC.prosesSurat = function (jenis, ids, maks) {
    var t = TABEL_SURAT[jenis], hasil = { terbit: 0, gagal: 0, pesan: [] };
    var kerja = CC.env.lock(function () {
      var out = [];
      ids.slice(0, maks || 3).forEach(function (id) {
        var r = db().get(t, id);
        if (!r || ['Antri', 'Gagal'].indexOf(r.status) < 0) return;
        var patch = { status: 'Proses' };
        if (!r.no_surat) patch.no_surat = ambilNomor(jenis, r.id_lembaga);
        db().update(t, id, patch);
        var r2 = Object.assign({}, r, patch), data = dataSurat(jenis, r2);
        db().update(t, id, { data_isian: JSON.stringify(data) });
        out.push({ id: id, row: r2, data: data });
      });
      return out;
    });
    var selesai = kerja.map(function (k) {
      try {
        var f = CC.env.surat.render(jenis, k.data, (jenis === 'SK' ? 'SK_' : 'SM_') + k.data.NAMA_GURU.replace(/\W+/g, '_') + '_' + k.row.no_surat.replace(/\W+/g, '-'), k.row.id_lembaga);
        return { k: k, ok: true, url: f.url };
      } catch (e) { return { k: k, ok: false, pesan: e.message }; }
    });
    if (!selesai.length) return hasil;
    CC.env.lock(function () {
      var w = U.wib().iso;
      selesai.forEach(function (s) {
        if (s.ok) {
          db().update(t, s.k.id, { status: 'Terbit', link_pdf: s.url, terbit: w, catatan: '' });
          hasil.terbit++;
          var g = db().get('Guru', s.k.row.id_guru) || {}, akun = db().all('Pengguna').filter(function (u) { return u.id_guru === g.id && u.status === 'Aktif'; })[0];
          var label = jenis === 'SK' ? 'SK Pengangkatan' : 'Surat Mengajar ' + (s.k.row.tahun_ajaran || '');
          if (akun) U.notif(akun.id, label + ' terbit', 'Nomor ' + s.k.row.no_surat + '. Unduh di menu SK & Surat.', '#/surat', 'surat');
          if (CC.kirimNotif) CC.kirimNotif('SURAT_TERBIT', { nama: g.nama, hp: (akun && akun.wa) || g.wa, email: (akun && akun.email) || g.email }, { jenis: label, nomor: s.k.row.no_surat }, s.k.id);
        } else {
          var r = db().get(t, s.k.id);
          db().update(t, s.k.id, { status: 'Gagal', catatan: U.str(s.pesan, 250), percobaan: (Number(r.percobaan) || 0) + 1 });
          hasil.gagal++; hasil.pesan.push(s.pesan);
        }
      });
    });
    return hasil;
  };

  function listSurat(ctx, jenis, p) {
    var t = TABEL_SURAT[jenis], nama = {}, idL = ctx.peran === R.GR ? '' : U.lingkup(ctx, p.id_lembaga);
    db().all('Guru').forEach(function (g) { nama[g.id] = g; });
    return db().all(t).filter(function (r) {
      if (ctx.peran === R.GR) return r.id_guru === ctx.idGuru && r.status === 'Terbit';
      return (!idL || r.id_lembaga === idL) && (!p.status || r.status === p.status) && (!p.tahun_ajaran || r.tahun_ajaran === p.tahun_ajaran);
    }).map(function (r) {
      var g = nama[r.id_guru] || {};
      return { id: r.id, no_surat: r.no_surat, id_guru: r.id_guru, nama_guru: g.nama || '-', nip: g.nip || '', niy: g.niy || '', id_lembaga: r.id_lembaga, nama_lembaga: U.singkatLembaga(r.id_lembaga),
        jabatan: r.jabatan || g.jabatan, tgl_berlaku: r.tgl_berlaku, tgl_berakhir: r.tgl_berakhir, tahun_ajaran: r.tahun_ajaran, mapel: r.mapel, kelas: r.kelas,
        jam_per_minggu: r.jam_per_minggu, status: r.status, catatan: r.catatan, ada_pdf: !!r.link_pdf, terbit: r.terbit, dibuat: r.dibuat, kode_verifikasi: r.kode_verifikasi };
    }).filter(function (r) { return cocokCari(r, ['no_surat', 'nama_guru', 'nip', 'niy', 'jabatan', 'mapel'], p.cari); })
      .sort(function (a, b) { return (a.dibuat || '') < (b.dibuat || '') ? 1 : -1; });
  }
  function kodeVerif() { return (CC.env.uuid() + CC.env.uuid()).replace(/-/g, '').slice(0, 20).toUpperCase(); }

  CC.aksi('sk.list', { roles: [R.SA, R.KY, R.KS, R.GR] }, function (ctx, p) { return listSurat(ctx, 'SK', p); });
  CC.aksi('sm.list', { roles: [R.SA, R.KY, R.KS, R.GR] }, function (ctx, p) { return listSurat(ctx, 'SM', p); });

  CC.aksi('sk.buat', { roles: [R.SA], tulis: true, kunciSendiri: true }, function (ctx, p) {
    U.wajib(p, ['id_guru:Guru', 'jabatan:Jabatan', 'tgl_berlaku:Tanggal berlaku']);
    var g = db().get('Guru', p.id_guru);
    if (!g || g.status !== 'Aktif') throw CC.galat('VALIDATION', 'Guru tidak ditemukan atau tidak aktif.', { id_guru: 'Pilih guru aktif.' });
    if (!U.tglValid(p.tgl_berlaku)) throw CC.galat('VALIDATION', 'Tanggal berlaku tidak valid.');
    if (p.tgl_berakhir && (!U.tglValid(p.tgl_berakhir) || p.tgl_berakhir <= p.tgl_berlaku)) throw CC.galat('VALIDATION', 'Tanggal berakhir harus setelah tanggal berlaku.', { tgl_berakhir: 'Tidak valid.' });
    CC.cekIsianWajib('SK', p.isian);
    var id = CC.env.lock(function () {
      var r = { id: U.id('SK'), no_surat: '', kode_verifikasi: kodeVerif(), id_guru: g.id, id_lembaga: g.id_lembaga, jabatan: U.str(p.jabatan, 80), tgl_berlaku: p.tgl_berlaku,
        tgl_berakhir: p.tgl_berakhir || '', status: 'Antri', link_pdf: '', isian: JSON.stringify(p.isian || {}), data_isian: '', catatan: '', percobaan: 0, dibuat_oleh: ctx.u.id, dibuat: U.wib().iso, terbit: '' };
      db().insert('SK_Pengangkatan', [r]);
      if (p.perbarui_jabatan) db().update('Guru', g.id, { jabatan: r.jabatan });
      U.log(ctx, 'BUAT_SK', 'SK:' + r.id, g.nama + ' — ' + r.jabatan, g.id_lembaga);
      return r.id;
    });
    var h = CC.prosesSurat('SK', [id], 1);
    ctx.pesan = h.terbit ? 'SK terbit dan PDF tersimpan di Drive.' : 'SK tersimpan, tetapi PDF gagal dibuat: ' + (h.pesan[0] || '') + '. Gunakan tombol Ulangi.';
    return { id: id, hasil: h };
  });
  CC.aksi('surat.ulang', { roles: [R.SA, R.KS], tulis: true, kunciSendiri: true }, function (ctx, p) {
    var jenis = p.jenis === 'SM' ? 'SM' : 'SK', r = db().get(TABEL_SURAT[jenis], p.id);
    if (!r) throw CC.galat('NOT_FOUND', 'Surat tidak ditemukan.');
    if (jenis === 'SK' && ctx.peran !== R.SA) throw CC.galat('FORBIDDEN', 'SK hanya dikelola Super Admin.');
    U.cekLembaga(ctx, r.id_lembaga);
    var h = CC.prosesSurat(jenis, [r.id], 1);
    ctx.pesan = h.terbit ? 'Surat berhasil diterbitkan.' : 'Masih gagal: ' + (h.pesan[0] || 'tidak diketahui');
    return h;
  });
  CC.aksi('surat.tarik', { roles: [R.SA, R.KS], tulis: true }, function (ctx, p) {
    var jenis = p.jenis === 'SM' ? 'SM' : 'SK', r = db().get(TABEL_SURAT[jenis], p.id), alasan = U.str(p.alasan, 300);
    if (!r) throw CC.galat('NOT_FOUND', 'Surat tidak ditemukan.');
    if (jenis === 'SK' && ctx.peran !== R.SA) throw CC.galat('FORBIDDEN', 'SK hanya dikelola Super Admin.');
    U.cekLembaga(ctx, r.id_lembaga);
    if (alasan.length < 5) throw CC.galat('VALIDATION', 'Alasan penarikan wajib diisi.', { alasan: 'Isi alasan.' });
    db().update(TABEL_SURAT[jenis], r.id, { status: 'Ditarik', catatan: 'Ditarik: ' + alasan });
    U.log(ctx, 'TARIK_' + jenis, jenis + ':' + r.id, (r.no_surat || '') + ' — ' + alasan, r.id_lembaga);
    ctx.pesan = 'Surat ditarik. Halaman verifikasi kini menampilkan status DITARIK.';
    return true;
  });

  CC.aksi('sm.buat', { roles: [R.SA, R.KS], tulis: true, kunciSendiri: true }, function (ctx, p) {
    var items = [].concat(p.items || []), ta = U.str(p.tahun_ajaran) || U.set('tahun_ajaran');
    if (!items.length) throw CC.galat('VALIDATION', 'Pilih minimal satu guru.');
    if (items.length > 200) throw CC.galat('VALIDATION', 'Maksimal 200 surat per pengajuan.');
    if (!/^\d{4}\/\d{4}$/.test(ta)) throw CC.galat('VALIDATION', 'Format tahun ajaran: 2026/2027.', { tahun_ajaran: 'Contoh 2026/2027' });
    if (p.tgl_berakhir && !U.tglValid(p.tgl_berakhir)) throw CC.galat('VALIDATION', 'Tanggal berakhir tidak valid.');
    CC.cekIsianWajib('SM', p.isian);
    var tgl = U.tglValid(p.tgl_berlaku) ? p.tgl_berlaku : U.wib().tgl;
    var info = CC.env.lock(function () {
      var ada = {}, baru = [], lewat = [];
      db().all('Surat_Mengajar').forEach(function (s) { if (s.tahun_ajaran === ta && s.status !== 'Ditarik') ada[s.id_guru] = 1; });
      items.forEach(function (it) {
        var g = db().get('Guru', it.id_guru);
        if (!g || g.status !== 'Aktif') { lewat.push((g && g.nama) || it.id_guru + ' (tidak aktif)'); return; }
        if (!U.yayasan(ctx) && g.id_lembaga !== ctx.idL) { lewat.push(g.nama + ' (lembaga lain)'); return; }
        if (ada[g.id]) { lewat.push(g.nama + ' (sudah ada surat ' + ta + ')'); return; }
        ada[g.id] = 1;
        baru.push({ id: U.id('SM'), no_surat: '', kode_verifikasi: kodeVerif(), id_guru: g.id, id_lembaga: g.id_lembaga, tahun_ajaran: ta, jabatan: g.jabatan,
          mapel: U.str(it.mapel || g.mapel, 150), kelas: U.str(it.kelas, 80), jam_per_minggu: U.str(it.jam, 10), tgl_berlaku: tgl, tgl_berakhir: p.tgl_berakhir || '',
          status: 'Antri', link_pdf: '', isian: JSON.stringify(p.isian || {}), data_isian: '', catatan: '', percobaan: 0, dibuat_oleh: ctx.u.id, dibuat: U.wib().iso, terbit: '' });
      });
      if (baru.length) db().insert('Surat_Mengajar', baru);
      U.log(ctx, 'BUAT_SURAT_MENGAJAR', 'SM', baru.length + ' surat ' + ta, ctx.idL);
      return { ids: baru.map(function (b) { return b.id; }), lewat: lewat };
    });
    var h = CC.prosesSurat('SM', info.ids, 2);
    ctx.pesan = info.ids.length + ' surat masuk antrean' + (info.lewat.length ? ', ' + info.lewat.length + ' dilewati' : '') + '.';
    return { dibuat: info.ids.length, dilewati: info.lewat, terbit: h.terbit, gagal: h.gagal, sisa: Math.max(0, info.ids.length - h.terbit - h.gagal) };
  });
  CC.aksi('sm.proses', { roles: [R.SA, R.KS], tulis: true, kunciSendiri: true }, function (ctx, p) {
    var idL = U.yayasan(ctx) ? '' : ctx.idL;
    var antri = db().all('Surat_Mengajar').filter(function (s) { return s.status === 'Antri' && (!idL || s.id_lembaga === idL); }).map(function (s) { return s.id; });
    var h = CC.prosesSurat('SM', antri, 3);
    return { terbit: h.terbit, gagal: h.gagal, sisa: Math.max(0, antri.length - h.terbit - h.gagal), pesan: h.pesan };
  });
  /** Dipanggil pemicu tiap menit (server): lanjutkan antrean surat semua lembaga. */
  CC.prosesAntreanSurat = function (maks) {
    var antri = db().all('Surat_Mengajar').filter(function (s) { return s.status === 'Antri'; }).map(function (s) { return s.id; });
    return antri.length ? CC.prosesSurat('SM', antri, maks || 4) : null;
  };

  /** Validasi isian kustom wajib dari skema template */
  CC.cekIsianWajib = function (jenis, isian) {
    var bidang = U.json(U.set(jenis === 'SK' ? 'tpl_sk_bidang' : 'tpl_sm_bidang'), []), f = {};
    isian = isian || {};
    bidang.forEach(function (b) { if (b.wajib && !String(isian[b.kunci] || '').trim()) f['isian_' + b.kunci] = b.label + ' wajib diisi.'; });
    if (Object.keys(f).length) throw CC.galat('VALIDATION', 'Lengkapi isian surat.', f);
  };

  /* Verifikasi publik */
  CC.aksi('verif.cek', { publik: true }, function (ctx, p) {
    var k = U.str(p.k, 80).toUpperCase(), env = CC.env;
    if (k.length < 6) throw CC.galat('VALIDATION', 'Masukkan kode verifikasi atau nomor surat.');
    var gagal = Number(env.cache.get('verif_gagal') || 0);
    if (gagal > 300) throw CC.galat('LOCKED', 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.');
    var temu = null, jenis = '';
    ['SK', 'SM'].some(function (j) {
      temu = db().all(TABEL_SURAT[j]).filter(function (r) { return String(r.kode_verifikasi).toUpperCase() === k || String(r.no_surat).toUpperCase() === k; })[0];
      jenis = j; return !!temu;
    });
    if (!temu || !temu.no_surat) { env.cache.put('verif_gagal', String(gagal + 1), 600); return { ditemukan: false }; }
    var g = db().get('Guru', temu.id_guru) || {};
    return { ditemukan: true, jenis: jenis === 'SK' ? 'SK Pengangkatan' : 'Surat Keterangan Mengajar', no_surat: temu.no_surat,
      status: temu.status === 'Terbit' ? 'SAH' : temu.status === 'Ditarik' ? 'DITARIK' : 'BELUM TERBIT', catatan: temu.status === 'Ditarik' ? temu.catatan : '',
      nama_guru: g.nama || '-', nip: g.nip ? String(g.nip).replace(/^(.{4}).*(.{3})$/, '$1••••••$2') : '-', niy: g.niy || '-', jabatan: temu.jabatan || g.jabatan, lembaga: U.namaLembaga(temu.id_lembaga),
      tahun_ajaran: temu.tahun_ajaran || '', mapel: temu.mapel || '', tgl_berlaku: U.tglIndo(temu.tgl_berlaku), tgl_berakhir: temu.tgl_berakhir ? U.tglIndo(temu.tgl_berakhir) : '',
      terbit: temu.terbit ? U.tglIndo(temu.terbit) : '', penerbit: U.set('nama_yayasan') };
  });

  /* =========================== DASHBOARD =========================== */
  function bulanIni() { return U.wib().bulan; }
  function saldoSampai(rows, batas, kolomJenis) { return rows.reduce(function (s, k) { return k.tanggal <= batas ? s + (k[kolomJenis || 'jenis'] === 'masuk' ? 1 : -1) * (Number(k.nominal) || 0) : s; }, 0); }

  CC.aksi('dash.data', {}, function (ctx, p) {
    if (ctx.peran === R.GR) return dashGuru(ctx);
    var idL = U.lingkup(ctx, p.id_lembaga), now = U.wib(), tahun = Number(p.tahun) || now.tahun, bln = bulanIni();
    var semuaYys = U.yayasan(ctx) && !idL;
    var keu = db().all('Keuangan_Lembaga').filter(function (k) { return k.status !== 'Batal' && (!idL || k.id_lembaga === idL); });
    var kas = semuaYys ? db().all('Keuangan_Yayasan').filter(function (k) { return k.status === 'Aktif'; }) : [];
    var sumber = semuaYys ? kas : keu;
    var akhirLalu = U.wib(Date.UTC(now.tahun, now.bln, 1) - 7 * 3600e3 - 1000).tgl;
    var saldo = saldoSampai(sumber, '9999-12-31'), saldoLalu = saldoSampai(sumber, akhirLalu);
    var saldoLembaga = saldoSampai(keu, '9999-12-31');
    // tren 12 bulan (gabungan kas lembaga)
    var tren = []; for (var m = 1; m <= 12; m++) tren.push({ bulan: tahun + '-' + (m < 10 ? '0' : '') + m, masuk: 0, keluar: 0 });
    keu.forEach(function (k) { if (String(k.tanggal).slice(0, 4) === String(tahun)) { var i = +k.tanggal.slice(5, 7) - 1; if (tren[i]) tren[i][k.jenis] += Number(k.nominal) || 0; } });
    function perKategori(jenis, saring) {
      var map = {}; keu.forEach(function (k) { if (k.jenis === jenis && saring(k)) map[k.kategori] = (map[k.kategori] || 0) + (Number(k.nominal) || 0); });
      var arr = Object.keys(map).map(function (x) { return { kategori: x, nominal: map[x] }; }).sort(function (a, b) { return b.nominal - a.nominal; });
      var tot = arr.reduce(function (s, a) { return s + a.nominal; }, 0);
      arr.forEach(function (a) { a.persen = tot ? Math.round(a.nominal / tot * 100) : 0; });
      return { rows: arr, total: tot };
    }
    var kelBulan = perKategori('keluar', function (k) { return k.tanggal.slice(0, 7) === bln; });
    var kelTahun = perKategori('keluar', function (k) { return k.tanggal.slice(0, 4) === String(tahun); });
    var masTahun = perKategori('masuk', function (k) { return k.tanggal.slice(0, 4) === String(tahun); });
    // kehadiran bulan ini per lembaga
    var abs = db().all('Absensi'), guru = db().all('Guru').filter(function (g) { return g.status === 'Aktif' && (!idL || g.id_lembaga === idL); });
    var perL = {}, totH = 0, totK = 0, hadirHariIni = 0;
    guru.forEach(function (g) {
      var r = rekapGuru(g, bln, abs), x = perL[g.id_lembaga] = perL[g.id_lembaga] || { hadir: 0, hk: 0 };
      x.hadir += r.hadir; x.hk += r.hari_kerja; totH += r.hadir; totK += r.hari_kerja;
    });
    abs.forEach(function (a) { if (a.tanggal === now.tgl && a.status === 'Hadir' && (!idL || a.id_lembaga === idL)) hadirHariIni++; });
    var kehadiran = { persen: totK ? Math.round(totH / totK * 100) : 0, hari_ini: hadirHariIni, jml_guru: guru.length,
      per_lembaga: Object.keys(perL).map(function (k) { return { id: k, nama: U.singkatLembaga(k), persen: perL[k].hk ? Math.round(perL[k].hadir / perL[k].hk * 100) : 0 }; }) };
    // audit
    var thnIni = keu.filter(function (k) { return k.tanggal.slice(0, 4) === String(tahun); });
    var audit = { total: thnIni.length, terverifikasi: thnIni.filter(function (k) { return k.status === 'Terverifikasi'; }).length,
      menunggu: keu.filter(function (k) { return k.status === 'Menunggu'; }).length, perbaikan: keu.filter(function (k) { return k.status === 'Perlu Perbaikan'; }).length };
    audit.persen = audit.total ? Math.round(audit.terverifikasi / audit.total * 100) : 0;
    // terbaru
    var terbaru = keu.slice().sort(urutTanggal).slice(0, 6).map(function (k) { return { id: k.id, tanggal: k.tanggal, keterangan: k.keterangan, kategori: k.kategori, jenis: k.jenis, nominal: k.nominal, status: k.status, lembaga: U.singkatLembaga(k.id_lembaga) }; });
    var AKT = { ABSEN_MASUK: 'absen', SETOR_DANA: 'mutasi', CAIR_DANA: 'mutasi', TERIMA_SETORAN: 'mutasi', BUAT_SK: 'surat', BUAT_SURAT_MENGAJAR: 'surat', INPUT_TRANSAKSI: 'keuangan', AUDIT_VERIFIKASI: 'audit', AUDIT_PERBAIKAN: 'audit', ABSEN_IZIN: 'absen', ABSEN_SAKIT: 'absen' };
    var aktivitas = db().all('Log_Aktivitas').filter(function (l) { return AKT[l.aksi] && (!idL || l.id_lembaga === idL); })
      .sort(function (a, b) { return a.waktu < b.waktu ? 1 : -1; }).slice(0, 7).map(function (l) { return { tipe: AKT[l.aksi], nama: l.nama, detail: l.detail, waktu: l.waktu, aksi: l.aksi }; });
    // perlu perhatian
    var perhatian = [];
    if (audit.menunggu) perhatian.push({ warna: 'amber', judul: audit.menunggu + ' transaksi menunggu audit', sub: namaLembagaDari(keu.filter(function (k) { return k.status === 'Menunggu'; })), link: '#/keuangan?status=Menunggu' });
    if (audit.perbaikan) perhatian.push({ warna: 'red', judul: audit.perbaikan + ' transaksi perlu perbaikan', sub: namaLembagaDari(keu.filter(function (k) { return k.status === 'Perlu Perbaikan'; })), link: '#/keuangan?status=Perlu%20Perbaikan' });
    var setorTunggu = db().all('Mutasi_Dana').filter(function (m) { return m.status === 'Menunggu' && (!idL || m.id_lembaga === idL); });
    if (setorTunggu.length) perhatian.push({ warna: 'amber', judul: setorTunggu.length + ' setoran menunggu konfirmasi', sub: U.rupiah(setorTunggu.reduce(function (s, m) { return s + Number(m.nominal); }, 0)), link: '#/mutasi?tab=setor' });
    var batas30 = U.wib(now.ms + 30 * 86400e3).tgl;
    var habis = db().all('Surat_Mengajar').concat(db().all('SK_Pengangkatan')).filter(function (s) { return s.status === 'Terbit' && s.tgl_berakhir && s.tgl_berakhir >= now.tgl && s.tgl_berakhir <= batas30 && (!idL || s.id_lembaga === idL); });
    if (habis.length) perhatian.push({ warna: 'amber', judul: habis.length + ' surat akan berakhir', sub: 'Dalam 30 hari ke depan', link: '#/surat' });
    var gagalSurat = db().all('Surat_Mengajar').concat(db().all('SK_Pengangkatan')).filter(function (s) { return s.status === 'Gagal' && (!idL || s.id_lembaga === idL); }).length;
    if (gagalSurat) perhatian.push({ warna: 'red', judul: gagalSurat + ' surat gagal dibuat', sub: 'Buka menu SK & Surat lalu Ulangi', link: '#/surat' });
    if (hariKerjaSet()[now.hari] && now.jam >= U.set('batas_terlambat')) {
      var sudah = {}; abs.forEach(function (a) { if (a.tanggal === now.tgl) sudah[a.id_guru] = 1; });
      var belum = guru.filter(function (g) { return !sudah[g.id]; }).length;
      if (belum) perhatian.push({ warna: 'blue', judul: belum + ' guru belum absen hari ini', sub: 'Pantau di menu Absensi', link: '#/absensi' });
    }
    return {
      lingkup: idL ? U.namaLembaga(idL) : 'Seluruh Lembaga', semua_yayasan: semuaYys, tahun: tahun, bulan: bln,
      hero: { label: semuaYys ? 'Saldo Kas Yayasan' : 'Saldo Kas ' + (idL ? U.singkatLembaga(idL) : 'Lembaga'), saldo: saldo, saldo_lalu: saldoLalu,
        perubahan: saldoLalu ? Math.round((saldo - saldoLalu) / Math.abs(saldoLalu) * 1000) / 10 : null, saldo_lembaga: saldoLembaga,
        masuk_bulan: tren[now.bln] && tahun === now.tahun ? tren[now.bln].masuk : 0, keluar_bulan: tren[now.bln] && tahun === now.tahun ? tren[now.bln].keluar : 0 },
      tren: tren, kategori_keluar: { bulan: kelBulan, tahun: kelTahun }, kategori_masuk: masTahun, kehadiran: kehadiran, audit: audit,
      terbaru: terbaru, aktivitas: aktivitas, perhatian: perhatian
    };
  });
  function namaLembagaDari(rows) {
    var s = {}; rows.forEach(function (r) { s[U.singkatLembaga(r.id_lembaga)] = 1; });
    var n = Object.keys(s); return n.slice(0, 3).join(', ') + (n.length > 3 ? ' +' + (n.length - 3) : '');
  }
  function dashGuru(ctx) {
    var g = guruSaya(ctx), now = U.wib(), abs = db().all('Absensi');
    var surat = listSurat(ctx, 'SK', {}).map(function (s) { s.jenis = 'SK'; return s; }).concat(listSurat(ctx, 'SM', {}).map(function (s) { s.jenis = 'SM'; return s; }))
      .sort(function (a, b) { return (a.terbit || '') < (b.terbit || '') ? 1 : -1; }).slice(0, 5);
    return { guru: true, nama: g.nama, jabatan: g.jabatan, lembaga: U.namaLembaga(g.id_lembaga), hari_ini: absenHariIni(g.id, now.tgl),
      rekap: rekapGuru(g, now.bulan, abs), surat: surat, jam: { masuk: U.set('jam_masuk'), pulang: U.set('jam_pulang') },
      riwayat: abs.filter(function (a) { return a.id_guru === g.id; }).sort(urutTanggal).slice(0, 5) };
  }

  /* =========================== LAPORAN & EKSPOR =========================== */
  var LAP_KOLOM = {
    keuangan: [['tanggal', 'Tanggal', 'tgl'], ['nama_lembaga', 'Lembaga'], ['jenis', 'Jenis'], ['kategori', 'Kategori'], ['keterangan', 'Keterangan'], ['nominal', 'Nominal', 'uang'], ['status', 'Status'], ['catatan_audit', 'Catatan Audit']],
    kas: [['tanggal', 'Tanggal', 'tgl'], ['jenis', 'Jenis'], ['kategori', 'Kategori'], ['keterangan', 'Keterangan'], ['nama_lembaga', 'Asal/Tujuan'], ['nominal', 'Nominal', 'uang'], ['status', 'Status']],
    mutasi: [['tanggal', 'Tanggal', 'tgl'], ['arah', 'Arah'], ['nama_lembaga', 'Lembaga'], ['keperluan', 'Keperluan'], ['nominal', 'Nominal', 'uang'], ['status', 'Status'], ['nama_pencatat', 'Dicatat Oleh']],
    absensi: [['nama', 'Nama Guru'], ['nama_lembaga', 'Lembaga'], ['hari_kerja', 'Hari Kerja', 'angka'], ['hadir', 'Hadir', 'angka'], ['terlambat', 'Terlambat', 'angka'], ['izin', 'Izin', 'angka'], ['sakit', 'Sakit', 'angka'], ['alpa', 'Alpa', 'angka'], ['persen', '% Hadir', 'persen']],
    surat: [['jenis', 'Jenis'], ['no_surat', 'Nomor Surat'], ['nama_guru', 'Nama Guru'], ['nama_lembaga', 'Lembaga'], ['jabatan', 'Jabatan'], ['tahun_ajaran', 'Tahun Ajaran'], ['tgl_berlaku', 'Berlaku', 'tgl'], ['status', 'Status']]
  };
  var LAP_ROLES = { keuangan: KEU_ROLES, kas: [R.SA, R.KY, R.BY], mutasi: KEU_ROLES, absensi: [R.SA, R.KY, R.KS], surat: [R.SA, R.KY, R.KS] };
  function dataLaporan(ctx, p) {
    var j = p.jenis, f = p.filter || {};
    if (!LAP_KOLOM[j]) throw CC.galat('VALIDATION', 'Jenis laporan tidak dikenal.');
    if (LAP_ROLES[j].indexOf(ctx.peran) < 0) throw CC.galat('FORBIDDEN', 'Laporan ini tidak tersedia untuk peran Anda.');
    var call = function (a, q) { return CC.A[a].fn(ctx, q); }, rows, ringkas = null, judul;
    if (j === 'keuangan') { var k = call('keu.list', f); rows = k.rows; ringkas = k.ringkas; judul = 'Laporan Keuangan Lembaga'; }
    else if (j === 'kas') { var c = call('kas.list', f); rows = c.rows; ringkas = c.ringkas; judul = 'Laporan Kas Yayasan'; }
    else if (j === 'mutasi') { var mm = call('mutasi.list', f); rows = mm.rows.map(function (r) { return Object.assign({}, r, { arah: r.arah === 'SETOR' ? 'Lembaga → Yayasan' : 'Yayasan → Lembaga' }); }); ringkas = mm.ringkas; judul = 'Laporan Mutasi Dana'; }
    else if (j === 'absensi') { var ab = call('absen.rekap', { bulan: f.bulan, id_lembaga: f.id_lembaga }); rows = ab.rows; ringkas = { persen: ab.persen, bulan: ab.bulan }; judul = 'Rekap Kehadiran Guru ' + U.bulanIndo(ab.bulan); }
    else {
      rows = listSurat(ctx, 'SK', f).map(function (s) { s.jenis = 'SK Pengangkatan'; return s; }).concat(listSurat(ctx, 'SM', f).map(function (s) { s.jenis = 'Surat Mengajar'; return s; }));
      judul = 'Rekap SK & Surat Mengajar';
    }
    if (f.cari && j === 'absensi') rows = rows.filter(function (r) { return cocokCari(r, ['nama', 'nama_lembaga'], f.cari); });
    return { judul: judul, lingkup: f.id_lembaga ? U.namaLembaga(f.id_lembaga) : (U.yayasan(ctx) ? 'Seluruh Lembaga' : U.namaLembaga(ctx.idL)),
      kolom: LAP_KOLOM[j].map(function (c) { return { k: c[0], label: c[1], tipe: c[2] || 'teks' }; }), rows: rows, ringkas: ringkas, dibuat: U.wib().iso, yayasan: U.set('nama_yayasan') };
  }
  CC.aksi('lap.data', { roles: KEU_ROLES }, function (ctx, p) { var d = dataLaporan(ctx, p); d.rows = d.rows.slice(0, 2000); return d; });
  CC.aksi('lap.ekspor', { roles: KEU_ROLES }, function (ctx, p) {
    var izin = U.json(U.set(p.format === 'pdf' ? 'unduh_pdf' : 'unduh_excel'), []);
    if (izin.indexOf(ctx.peran) < 0) throw CC.galat('FORBIDDEN', 'Unduh ' + (p.format === 'pdf' ? 'PDF' : 'Excel') + ' tidak diizinkan untuk peran Anda. Hubungi Super Admin.');
    var d = dataLaporan(ctx, p);
    U.log(ctx, 'EKSPOR_LAPORAN', 'Laporan:' + p.jenis, (p.format || 'excel') + ' · ' + d.rows.length + ' baris');
    return d;
  });

  /* =========================== PENGATURAN =========================== */
  var POLA_JAM = /^([01]\d|2[0-3]):[0-5]\d$/;
  CC.aksi('set.get', { roles: [R.SA] }, function () {
    var out = {};
    Object.keys(CC.SETTING_BAWAAN).forEach(function (k) { out[k] = U.set(k); });
    var tok = CC.env.prop('FONNTE_TOKEN');
    return { nilai: out, rahasia: { FONNTE_TOKEN: { ada: !!tok, samar: samarkan(tok) } }, peran: CC.LABEL_PERAN, info: CC.env.info ? CC.env.info() : {} };
  });
  function samarkan(v) { v = String(v || ''); return !v ? '' : v.length <= 8 ? '••••••' : v.slice(0, 4) + '••••••' + v.slice(-3); }
  CC.u.samarkan = samarkan;
  CC.aksi('set.simpan', { roles: [R.SA], tulis: true }, function (ctx, p) {
    var n = p.nilai || {}, ubah = [], f = {};
    Object.keys(n).forEach(function (k) {
      if (CC.SETTING_DIUBAH_SA.indexOf(k) < 0) return;
      var v = U.str(n[k], 2000);
      if (['jam_masuk', 'batas_terlambat', 'jam_pulang'].indexOf(k) >= 0 && !POLA_JAM.test(v)) f[k] = 'Format jam HH:MM';
      if ((k === 'unduh_excel' || k === 'unduh_pdf') && !Array.isArray(U.json(v, null))) f[k] = 'Format tidak valid';
      if (k === 'hari_kerja' && !/^[0-6](,[0-6])*$/.test(v)) f[k] = 'Pilih minimal satu hari';
      if ((k === 'format_no_sk' || k === 'format_no_sm' || k === 'format_niy') && v.indexOf('{URUT}') < 0) f[k] = 'Harus memuat {URUT}';
      if (k === 'tahun_ajaran' && !/^\d{4}\/\d{4}$/.test(v)) f[k] = 'Contoh 2026/2027';
      if (/^kategori_/.test(k) && !v) f[k] = 'Minimal satu kategori';
      ubah.push([k, v]);
    });
    if (Object.keys(f).length) throw CC.galat('VALIDATION', 'Periksa kembali isian pengaturan.', f);
    ubah.forEach(function (x) { U.setSimpan(x[0], x[1]); });
    U.log(ctx, 'UBAH_PENGATURAN', 'Pengaturan', ubah.map(function (x) { return x[0]; }).join(', '));
    ctx.pesan = 'Pengaturan tersimpan.';
    return true;
  });
  CC.aksi('set.appUrl', { roles: [R.SA], tulis: true }, function (ctx, p) {
    var url = U.str(p.url, 300);
    if (!/^https?:\/\//.test(url)) throw CC.galat('VALIDATION', 'URL tidak valid.');
    if (!U.set('app_url')) U.setSimpan('app_url', url);
    if (!U.set('url_verifikasi')) U.setSimpan('url_verifikasi', url);
    return true;
  });
  CC.aksi('set.logo', { roles: [R.SA], tulis: true, kunciSendiri: true }, function (ctx, p) {
    if (!p.data || ['image/png', 'image/jpeg'].indexOf(p.mime) < 0) throw CC.galat('VALIDATION', 'Logo harus PNG atau JPG.');
    if (String(p.data).length * 0.75 > 1024 * 1024) throw CC.galat('VALIDATION', 'Ukuran logo maksimal 1 MB.');
    var f = CC.env.berkas.simpanLogo({ nama: 'logo_yayasan.' + (p.mime === 'image/png' ? 'png' : 'jpg'), mime: p.mime, data: p.data });
    CC.env.lock(function () { U.setSimpan('logo_file_id', f.id); U.setSimpan('logo_url', f.url); U.log(ctx, 'GANTI_LOGO', 'Pengaturan', 'Logo diganti'); });
    ctx.pesan = 'Logo tersimpan. Tampil di login, sidebar, header, dan kop surat.';
    return { logo_url: f.url };
  });
  CC.aksi('set.rahasia', { roles: [R.SA], tulis: true }, function (ctx, p) {
    var IZIN = { FONNTE_TOKEN: 200 }, k = String(p.kunci || '');
    if (!IZIN[k]) throw CC.galat('VALIDATION', 'Kunci tidak diizinkan.');
    if (p.nilai === '__HAPUS__') CC.env.setProp(k, '');
    else { var v = U.str(p.nilai, IZIN[k]); if (!v) throw CC.galat('VALIDATION', 'Nilai kosong — tidak ada yang diubah.'); CC.env.setProp(k, v); }
    U.log(ctx, 'UBAH_RAHASIA', 'Rahasia:' + k, p.nilai === '__HAPUS__' ? 'dihapus' : 'diperbarui');
    ctx.pesan = 'Tersimpan di Script Properties.';
    return { kunci: k, ada: !!CC.env.prop(k), samar: samarkan(CC.env.prop(k)) };
  });

  /* =========================== MODE DEMO ===========================
   * Aktifkan  → isi data contoh (id berawalan DEMO) + akun contoh bersandi Contoh123.
   * Nonaktifkan → hapus SEMUA baris berawalan DEMO, plus baris yang dibuat oleh/untuk
   *               akun & guru demo selama uji coba. Data asli tidak tersentuh.            */
  var TABEL_DEMO = ['Absensi', 'Keuangan_Lembaga', 'Keuangan_Yayasan', 'Mutasi_Dana', 'SK_Pengangkatan', 'Surat_Mengajar', 'Notifikasi',
    'Log_Aktivitas', 'Lokasi_Lembaga', 'AntrianNotif', 'CRM_Kontak', 'CRM_Interaksi', 'Guru', 'Pengguna'];
  var KOLOM_REF_DEMO = ['id_guru', 'id_pengguna', 'dibuat_oleh', 'dicatat_oleh', 'ref_mutasi', 'ref_id', 'id_kontak'];
  function hitungDemo() {
    var db = CC.env.db, out = {}, total = 0;
    TABEL_DEMO.forEach(function (t) { var n = db.all(t).filter(function (r) { return CC.adalahDemo(r.id); }).length; if (n) { out[t] = n; total += n; } });
    return { per_tabel: out, total: total };
  }
  CC.hapusDataDemo = function () {
    var db = CC.env.db, hapus = {}, namaKS = {}, hasil = {}, total = 0;
    // 1) kumpulkan semua id demo dulu (agar baris yang merujuk ke sana ikut terhapus)
    TABEL_DEMO.forEach(function (t) { db.all(t).forEach(function (r) { if (CC.adalahDemo(r.id)) hapus[r.id] = 1; }); });
    db.all('Pengguna').forEach(function (u) { if (hapus[u.id] && u.peran === 'kepsek') namaKS[u.nama] = 1; });
    // 2) rujukan bertingkat (mis. kontak CRM → interaksinya) — ulang sampai stabil
    var berubah = true;
    while (berubah) {
      berubah = false;
      TABEL_DEMO.forEach(function (t) {
        db.all(t).forEach(function (r) {
          if (hapus[r.id]) return;
          if (KOLOM_REF_DEMO.some(function (k) { return r[k] && hapus[r[k]]; })) { hapus[r.id] = 1; berubah = true; }
        });
      });
    }
    // 3) hapus
    TABEL_DEMO.forEach(function (t) {
      var ids = db.all(t).filter(function (r) { return hapus[r.id]; }).map(function (r) { return r.id; });
      ids.forEach(function (id) { db.remove(t, id); });
      if (ids.length) { hasil[t] = ids.length; total += ids.length; }
    });
    // 4) kepala sekolah contoh di data lembaga → kosongkan
    db.all('Lembaga').forEach(function (l) { if (namaKS[l.kepala]) db.update('Lembaga', l.id, { kepala: '' }); });
    // 5) nomor surat: bila tak ada lagi surat bernomor untuk penghitung itu, mulai lagi dari 001
    db.all('Nomor_Surat').forEach(function (n) {
      var sisa = String(n.id) === 'SK'
        ? db.all('SK_Pengangkatan').some(function (s) { return s.no_surat; })
        : db.all('Surat_Mengajar').some(function (s) { return s.no_surat && 'SM-' + s.id_lembaga === String(n.id); });
      if (!sisa) db.remove('Nomor_Surat', n.id);
    });
    return { per_tabel: hasil, total: total };
  };
  CC.aksi('demo.info', { roles: [R.SA] }, function () {
    var h = hitungDemo();
    return { aktif: U.set('mode_demo') === 'YA', per_tabel: h.per_tabel, total: h.total, sandi: 'Contoh123',
      akun: CC.env.db.all('Pengguna').filter(function (u) { return CC.adalahDemo(u.id); }).map(function (u) { return { email: u.email, nama: u.nama, peran: CC.LABEL_PERAN[u.peran] || u.peran }; }) };
  });
  CC.aksi('demo.aktifkan', { roles: [R.SA], tulis: true }, function (ctx) {
    if (!CC.env.db.all('Lembaga').length) throw CC.galat('VALIDATION', 'Belum ada lembaga. Jalankan setup terlebih dahulu.');
    var h = isiDataContoh_(CC);
    U.setSimpan('mode_demo', 'YA');
    U.log(ctx, 'MODE_DEMO_AKTIF', 'Pengaturan', 'Data contoh: ' + JSON.stringify(h));
    ctx.pesan = h.info ? 'Mode demo aktif (data contoh sudah ada).' : 'Mode demo aktif. Data contoh ditambahkan.';
    return h;
  });
  CC.aksi('demo.nonaktifkan', { roles: [R.SA], tulis: true }, function (ctx) {
    var h = CC.hapusDataDemo();
    U.setSimpan('mode_demo', 'TIDAK');
    U.log(ctx, 'MODE_DEMO_NONAKTIF', 'Pengaturan', h.total + ' baris data contoh dihapus');
    ctx.pesan = 'Mode demo dinonaktifkan. ' + h.total + ' baris data contoh dihapus.';
    return h;
  });

  /* Template surat (Doc Engine) */
  CC.aksi('tpl.info', { roles: [R.SA] }, function () {
    return ['SK', 'SM'].map(function (j) {
      var id = U.set(j === 'SK' ? 'tpl_sk_id' : 'tpl_sm_id');
      return { jenis: j, label: j === 'SK' ? 'SK Pengangkatan' : 'Surat Mengajar', id: id, url: id ? 'https://docs.google.com/document/d/' + id + '/edit' : '',
        bidang: U.json(U.set(j === 'SK' ? 'tpl_sk_bidang' : 'tpl_sm_bidang'), []) };
    });
  });
  CC.aksi('tpl.bidang', { roles: [R.SA, R.KS] }, function (ctx, p) { return U.json(U.set(p.jenis === 'SM' ? 'tpl_sm_bidang' : 'tpl_sk_bidang'), []); });
  CC.aksi('tpl.pindai', { roles: [R.SA], tulis: true, kunciSendiri: true }, function (ctx, p) {
    var j = p.jenis === 'SM' ? 'SM' : 'SK', id = U.set(j === 'SK' ? 'tpl_sk_id' : 'tpl_sm_id');
    if (!id) throw CC.galat('VALIDATION', 'Template belum ada. Klik "Buat Template Bawaan".');
    var penanda = CC.env.surat.pindai(id);
    if (!penanda.length) throw CC.galat('VALIDATION', 'Tidak ada placeholder {{...}} di template.');
    var kunciBidang = j === 'SK' ? 'tpl_sk_bidang' : 'tpl_sm_bidang', lama = U.json(U.set(kunciBidang), []), petaLama = {};
    lama.forEach(function (b) { petaLama[b.kunci] = b; });
    var lihat = {}, bidang = [], sistem = [];
    penanda.forEach(function (x) {
      var k = x.kunci.toUpperCase();
      if (lihat[k]) return; lihat[k] = 1;
      if (CC.KUNCI_SISTEM_SURAT.indexOf(k) >= 0) { sistem.push(k); return; }
      bidang.push(petaLama[k] || { kunci: k, label: k.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, function (h) { return h.toUpperCase(); }),
        tipe: /^(TGL|TANGGAL)_/.test(k) ? 'tanggal' : /(JUMLAH|NOMINAL|GAJI|HONOR)/.test(k) ? 'angka' : /(ALAMAT|KETERANGAN|CATATAN|TUGAS)/.test(k) ? 'area' : 'teks', wajib: false });
    });
    var hilang = lama.filter(function (b) { return !lihat[b.kunci]; }).map(function (b) { return b.kunci; });
    CC.env.lock(function () { U.setSimpan(kunciBidang, JSON.stringify(bidang)); U.log(ctx, 'PINDAI_TEMPLATE', 'Template:' + j, penanda.length + ' penanda'); });
    ctx.pesan = 'Ditemukan ' + sistem.length + ' penanda sistem dan ' + bidang.length + ' isian kustom.';
    return { sistem: sistem, bidang: bidang, hilang: hilang };
  });
  CC.aksi('tpl.simpanBidang', { roles: [R.SA], tulis: true }, function (ctx, p) {
    var j = p.jenis === 'SM' ? 'SM' : 'SK';
    var bidang = [].concat(p.bidang || []).map(function (b) { return { kunci: U.str(b.kunci, 40).toUpperCase(), label: U.str(b.label, 80), tipe: ['teks', 'area', 'tanggal', 'angka'].indexOf(b.tipe) >= 0 ? b.tipe : 'teks', wajib: !!b.wajib }; })
      .filter(function (b) { return /^[A-Z][A-Z0-9_]*$/.test(b.kunci); });
    U.setSimpan(j === 'SK' ? 'tpl_sk_bidang' : 'tpl_sm_bidang', JSON.stringify(bidang));
    ctx.pesan = 'Pengaturan isian template tersimpan.';
    return bidang;
  });
  CC.aksi('tpl.baru', { roles: [R.SA], tulis: true, kunciSendiri: true }, function (ctx, p) {
    var j = p.jenis === 'SM' ? 'SM' : 'SK', id = CC.env.surat.buatTemplate(j);
    CC.env.lock(function () { U.setSimpan(j === 'SK' ? 'tpl_sk_id' : 'tpl_sm_id', id); U.log(ctx, 'TEMPLATE_BARU', 'Template:' + j, id); });
    ctx.pesan = 'Template bawaan dibuat di Google Drive. Silakan sunting sesuai kebutuhan.';
    return { id: id, url: 'https://docs.google.com/document/d/' + id + '/edit' };
  });
  CC.aksi('tpl.setId', { roles: [R.SA], tulis: true, kunciSendiri: true }, function (ctx, p) {
    var j = p.jenis === 'SM' ? 'SM' : 'SK', id = U.fileId(p.url);
    if (!id) throw CC.galat('VALIDATION', 'URL Google Docs tidak valid.');
    CC.env.surat.cekTemplate(id);
    CC.env.lock(function () { U.setSimpan(j === 'SK' ? 'tpl_sk_id' : 'tpl_sm_id', id); U.log(ctx, 'GANTI_TEMPLATE', 'Template:' + j, id); });
    ctx.pesan = 'Template diganti. Klik "Pindai Placeholder" untuk memperbarui isian.';
    return { id: id };
  });

  CC.aksi('log.list', { roles: [R.SA] }, function (ctx, p) {
    return db().all('Log_Aktivitas').filter(function (l) { return cocokCari(l, ['nama', 'aksi', 'detail', 'entitas'], p.cari); })
      .sort(function (a, b) { return a.waktu < b.waktu ? 1 : -1; }).slice(0, 500);
  });

  /* =========================== IMPOR DATA (aman diulang, dry-run) =========================== */
  var PETA_IMPOR = {
    Lembaga: { kunci: function (r) { return String(r.nama || '').trim().toUpperCase(); }, ubah: ['singkatan', 'jenjang', 'kepala', 'alamat', 'telepon', 'email'] },
    Guru: { kunci: function (r) { return r.nip ? 'N:' + String(r.nip).trim() : 'X:' + String(r.nama || '').trim().toLowerCase() + '|' + r.id_lembaga; }, ubah: ['jabatan', 'mapel', 'email', 'wa', 'alamat', 'pendidikan', 'tgl_mulai'], butuhL: true },
    Lokasi_Lembaga: { kunci: function (r) { return r.id_lembaga + '|' + String(r.nama_titik || '').trim().toLowerCase(); }, ubah: ['latitude', 'longitude', 'radius_m'], butuhL: true },
    Keuangan_Lembaga: { kunci: function (r) { return String(r.id || ''); }, ubah: [], butuhL: true },
    Keuangan_Yayasan: { kunci: function (r) { return String(r.id || ''); }, ubah: [] },
    Mutasi_Dana: { kunci: function (r) { return String(r.id || ''); }, ubah: [], butuhL: true },
    Absensi: { kunci: function (r) { return r.id_guru + '|' + r.tanggal; }, ubah: [] },
    SK_Pengangkatan: { kunci: function (r) { return String(r.no_surat || r.id || ''); }, ubah: [] },
    Surat_Mengajar: { kunci: function (r) { return String(r.no_surat || r.id || ''); }, ubah: [] }
  };
  CC.aksi('impor.info', { roles: [R.SA] }, function () {
    var out = {}; Object.keys(PETA_IMPOR).forEach(function (s) { out[s] = CC.env.kolom(s); }); return out;
  });
  CC.aksi('impor.jalankan', { roles: [R.SA], tulis: true, kunciSendiri: true }, function (ctx, p) {
    var dry = p.dryRun !== false, sheets = [].concat(p.sheets || []).filter(function (s) { return PETA_IMPOR[s]; }), sumber = null;
    if (!sheets.length) throw CC.galat('VALIDATION', 'Pilih minimal satu data untuk diimpor.');
    if (p.baris) { if (sheets.length !== 1) throw CC.galat('VALIDATION', 'Impor tempel hanya untuk satu jenis data.'); }
    else sumber = CC.env.impor.buka(p.sumber);                        // spreadsheet lama: hanya DIBACA
    var urutan = Object.keys(PETA_IMPOR).filter(function (s) { return sheets.indexOf(s) >= 0; });  // master dulu
    var kerja = function () {
      var laporan = {}, peringatan = [];
      var niyT = CC.niyTerpakai();
      var petaNamaL = {}; db().all('Lembaga').forEach(function (l) { petaNamaL[String(l.nama).toUpperCase()] = l.id; if (l.singkatan) petaNamaL[String(l.singkatan).toUpperCase()] = l.id; });
      urutan.forEach(function (s) {
        var cfg = PETA_IMPOR[s], kolom = CC.env.kolom(s), sumberRows = p.baris ? [].concat(p.baris) : sumber.baca(s);
        if (sumberRows === null) { peringatan.push('Sheet ' + s + ' tidak ada di sumber.'); return; }
        var res = laporan[s] = { sumber: sumberRows.length, ditambah: 0, diperbarui: 0, dilewati: 0 };
        var idx = {}; db().all(s).forEach(function (r) { var k = cfg.kunci(r); if (k) idx[k] = r; });
        var lihat = {}, baru = [];
        sumberRows.forEach(function (src) {
          var o = {}; Object.keys(src).forEach(function (h) { o[String(h).trim().toLowerCase().replace(/\s+/g, '_')] = src[h]; });
          if (cfg.butuhL && !U.lembaga(o.id_lembaga)) {
            var nm = String(o.nama_lembaga || o.lembaga || o.id_lembaga || '').toUpperCase().trim();
            if (petaNamaL[nm]) o.id_lembaga = petaNamaL[nm]; else { res.dilewati++; if (peringatan.length < 30) peringatan.push(s + ': lembaga "' + nm + '" tidak dikenal.'); return; }
          }
          if (o.wa) o.wa = U.hp08(o.wa);
          if (o.nama && s === 'Lembaga') o.nama = String(o.nama).toUpperCase().trim();
          var k = cfg.kunci(o);
          if (!k || k === 'X:|undefined' || lihat[k]) { res.dilewati++; return; }
          lihat[k] = 1;
          var ada = idx[k];
          if (ada) {
            var patch = {}, ubah = false;
            if (p.timpa) cfg.ubah.forEach(function (f) { if (o[f] !== undefined && o[f] !== '' && String(ada[f]) !== String(o[f])) { patch[f] = o[f]; ubah = true; } });
            if (ubah) { res.diperbarui++; if (!dry) db().update(s, ada.id, patch); } else res.dilewati++;
            return;
          }
          var row = {}; kolom.forEach(function (c) { row[c] = o[c] !== undefined ? o[c] : ''; });
          if (!row.id) row.id = U.id(s.slice(0, 3).toUpperCase());
          if (s === 'Guru' && !row.status) row.status = 'Aktif';
          if (s === 'Guru' && row.niy) {             // NIY dari data lama dipakai bila belum bentrok
            var kn = String(row.niy).toUpperCase().trim();
            if (niyT[kn]) { if (peringatan.length < 30) peringatan.push('Guru ' + row.nama + ': NIY ' + row.niy + ' sudah dipakai, dibuatkan NIY baru.'); row.niy = ''; } else niyT[kn] = 'impor';
          }
          if (s === 'Lembaga' && !row.aktif) row.aktif = 'YA';
          if (s === 'Lokasi_Lembaga' && !row.aktif) row.aktif = 'YA';
          if ((s === 'Keuangan_Lembaga') && !row.status) row.status = 'Terverifikasi';
          if ((s === 'Keuangan_Yayasan') && !row.status) row.status = 'Aktif';
          if (row.dibuat === '' && kolom.indexOf('dibuat') >= 0) row.dibuat = U.wib().iso;
          baru.push(row); res.ditambah++;
          if (s === 'Lembaga') petaNamaL[row.nama] = row.id;
        });
        if (!dry && baru.length) db().insert(s, baru);
      });
      if (!dry && laporan.Guru && laporan.Guru.ditambah) CC.lengkapiNiy();   // guru impor tanpa NIY → dibuatkan
      if (!dry) U.log(ctx, 'IMPOR_DATA', 'Impor', JSON.stringify(laporan).slice(0, 280));
      return { dryRun: dry, laporan: laporan, peringatan: peringatan, sumber: sumber ? sumber.nama : 'Tempel data' };
    };
    var h = dry ? kerja() : CC.env.lock(kerja);
    ctx.pesan = dry ? 'Pindai selesai (belum ada yang ditulis).' : 'Impor selesai.';
    return h;
  });
}
