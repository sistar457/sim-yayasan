/* SALINAN OTOMATIS dari backend/DataContoh.gs oleh build.ps1 - JANGAN DIUBAH DI SINI. */
/* =====================================================================
 * DataContoh.gs — Data contoh untuk uji coba (identik dengan
 * frontend/js/data-contoh.js). Dipakai mode demo peramban dan fungsi
 * isiDataContoh() di server. Semua akun contoh bersandi: Contoh123
 * ===================================================================== */

function isiDataContoh_(CC) {
  var db = CC.env.db, U = CC.u, env = CC.env, seed = 7;
  function acak() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
  function pilih(a) { return a[Math.floor(acak() * a.length)]; }
  var now = U.wib(), hasil = { pengguna: 0, guru: 0, transaksi: 0, absensi: 0 };
  // SEMUA id data contoh diawali "DEMO" → bisa dihapus bersih (CC.hapusDataDemo) tanpa menyentuh data asli.
  function nid(pfx) { return CC.DEMO_PFX + U.id(pfx); }
  var lembaga = db.all('Lembaga');
  if (!lembaga.length) return hasil;
  if (db.all('Guru').some(function (g) { return CC.adalahDemo(g.id); })) return { info: 'Data contoh sudah ada.' };
  var guruBaru = [];

  // Titik lokasi absen (sekitar Pamijahan, Bogor)
  var KOOR = [[-6.6312, 106.6512], [-6.6325, 106.6530], [-6.6340, 106.6498], [-6.6301, 106.6555], [-6.6330, 106.6520]];
  lembaga.forEach(function (l, i) {
    if (!db.all('Lokasi_Lembaga').some(function (t) { return t.id_lembaga === l.id; }))
      db.insert('Lokasi_Lembaga', [{ id: nid('LOK') + i, id_lembaga: l.id, nama_titik: 'Gerbang ' + (l.singkatan || l.nama), latitude: KOOR[i % 5][0], longitude: KOOR[i % 5][1], radius_m: 150, aktif: 'YA' }]);
  });

  // Akun per peran
  function akun(nama, email, peran, idL, idGuru, wa) {
    if (db.all('Pengguna').some(function (u) { return u.email === email; })) return null;
    var salt = env.uuid(), u = { id: nid('USR') + hasil.pengguna, nama: nama, email: email, wa: wa || '', peran: peran, id_lembaga: idL || '', id_guru: idGuru || '', status: 'Aktif',
      pass_hash: env.hashPass('Contoh123', salt), pass_salt: salt, wajib_ganti: '', foto: '', login_terakhir: '', sesi_mulai: '', dibuat: now.iso };
    db.insert('Pengguna', [u]); hasil.pengguna++; return u;
  }
  akun('KH. Ahmad Fauzi', 'ketua@contoh.id', 'ketua', '', '', '081234500001');
  akun('Hj. Siti Rahmah', 'bendahara@contoh.id', 'bendahara_yayasan', '', '', '081234500002');
  var NAMA_KS = ['Ibu Nur Aini, S.Pd', 'Bpk. Hasan Basri, S.Pd.I', 'Ibu Laila Fitri, S.Pd', 'Bpk. Drs. Mahmud', 'Ust. Abdul Karim'];
  var NAMA_G = ['Siti Aminah', 'Rina Marlina', 'Dedi Kurniawan', 'Ahmad Zaki', 'Nurhayati', 'Fajar Ramadhan', 'Yuli Astuti', 'Muhammad Iqbal', 'Dewi Sartika', 'Ujang Saepudin',
    'Lilis Suryani', 'Asep Saepul', 'Euis Komariah', 'Hendra Gunawan', 'Neneng Hasanah', 'Ridwan Kamil', 'Tati Rohayati', 'Agus Salim', 'Mila Karmila', 'Yusuf Mansur'];
  var MAPEL = { PAUD: ['Kelompok A', 'Kelompok B'], MI: ['Matematika', 'Bahasa Indonesia', 'IPA', 'Akidah Akhlak', 'Al-Qur\'an Hadis'], SMP: ['Matematika', 'Bahasa Inggris', 'IPA', 'PAI', 'IPS'], 'Madrasah Diniyah': ['Fiqih', 'Tauhid', 'Bahasa Arab', 'Tajwid'] };
  var gi = 0;
  lembaga.forEach(function (l, li) {
    var ks = akun(NAMA_KS[li % 5], 'kepsek.' + (l.singkatan || 'l' + li).toLowerCase().replace(/\s+/g, '') + '@contoh.id', 'kepsek', l.id, '', '08123450010' + li);
    if (ks && !l.kepala) db.update('Lembaga', l.id, { kepala: ks.nama });   // jangan timpa kepala sekolah asli
    akun('Bendahara ' + (l.singkatan || l.nama), 'bendahara.' + (l.singkatan || 'l' + li).toLowerCase().replace(/\s+/g, '') + '@contoh.id', 'bendahara_lembaga', l.id, '', '08123450020' + li);
    for (var k = 0; k < 4; k++) {
      var nama = NAMA_G[gi % NAMA_G.length], id = nid('GR') + gi;
      var gRow = { id: id, nip: '19' + (80 + (gi % 15)) + '0' + (1 + (gi % 9)) + '12' + (2000 + gi), nama: nama, jk: /Siti|Rina|Nur|Yuli|Dewi|Lilis|Euis|Neneng|Tati|Mila/.test(nama) ? 'P' : 'L',
        id_lembaga: l.id, jabatan: k === 0 ? 'Wali Kelas' : 'Guru Mapel', mapel: pilih(MAPEL[l.jenjang] || MAPEL.MI), tgl_mulai: (2015 + (gi % 9)) + '-07-15', status: 'Aktif',
        email: 'guru' + (gi + 1) + '@contoh.id', wa: '0813' + (10000000 + gi * 7919), alamat: 'Pamijahan, Bogor', pendidikan: k % 2 ? 'S1 Pendidikan' : 'S1 PAI', foto: '', dibuat: now.iso };
      db.insert('Guru', [gRow]); guruBaru.push(gRow);
      if (k < 2) akun(nama, 'guru' + (gi + 1) + '@contoh.id', 'guru', l.id, id, '0813' + (10000000 + gi * 7919));
      gi++; hasil.guru++;
    }
  });

  // Keuangan 6 bulan terakhir
  var pengguna = db.all('Pengguna');
  function idPeran(peran, idL) { var u = pengguna.filter(function (x) { return x.peran === peran && (!idL || x.id_lembaga === idL); })[0]; return u ? u.id : ''; }
  var by = idPeran('bendahara_yayasan');
  for (var m = 5; m >= 0; m--) {
    var dt = new Date(Date.UTC(now.tahun, now.bln - m, 1)), ym = dt.getUTCFullYear() + '-' + ('0' + (dt.getUTCMonth() + 1)).slice(-2);
    lembaga.forEach(function (l) {
      var bl = idPeran('bendahara_lembaga', l.id), skala = l.jenjang === 'SMP' ? 1.6 : l.jenjang === 'PAUD' ? 0.6 : 1;
      if (m === 5) {                                              // saldo awal agar kas lembaga realistis
        db.insert('Keuangan_Lembaga', [{ id: nid('TRX') + 'a' + l.id, id_lembaga: l.id, tanggal: ym + '-01', jenis: 'masuk', kategori: 'Lainnya', nominal: Math.round(30e6 * skala), keterangan: 'Saldo awal kas lembaga',
          link_bukti: '', status: 'Terverifikasi', catatan_audit: 'Saldo pindahan pembukuan lama', ref_mutasi: '', dibuat_oleh: bl, diaudit_oleh: by, diaudit: ym + '-01 08:00:00', dibuat: ym + '-01 07:00:00' }]);
        hasil.transaksi++;
      }
      var tx = [['masuk', 'Iuran Siswa', 'Iuran SPP bulanan', 14e6], ['masuk', 'Dana BOS', 'Penerimaan Dana BOS', 18e6], ['keluar', 'Gaji Guru', 'Honor guru bulanan', 12e6],
        ['keluar', 'Operasional', 'Listrik, air, internet', 2.2e6], ['keluar', 'ATK', 'Pembelian ATK & kertas', 0.9e6], ['keluar', 'Sarana & Prasarana', 'Perbaikan sarana kelas', 2.5e6]];
      tx.forEach(function (t, ti) {
        if (t[1] === 'Dana BOS' && [0, 3].indexOf((dt.getUTCMonth()) % 6) < 0) return;
        var hari = ('0' + (3 + ti * 4)).slice(-2), tgl = ym + '-' + hari;
        if (tgl > now.tgl) return;
        var st = m === 0 ? pilih(['Menunggu', 'Terverifikasi', 'Menunggu', 'Perlu Perbaikan']) : 'Terverifikasi';
        db.insert('Keuangan_Lembaga', [{ id: nid('TRX') + hasil.transaksi, id_lembaga: l.id, tanggal: tgl, jenis: t[0], kategori: t[1], nominal: Math.round(t[3] * skala * (0.85 + acak() * 0.3) / 1000) * 1000,
          keterangan: t[2] + ' ' + U.bulanIndo(ym), link_bukti: '', status: st, catatan_audit: st === 'Perlu Perbaikan' ? 'Foto bukti buram, mohon unggah ulang.' : '', ref_mutasi: '', dibuat_oleh: bl,
          diaudit_oleh: st === 'Terverifikasi' ? by : '', diaudit: st === 'Terverifikasi' ? tgl + ' 10:00:00' : '', dibuat: tgl + ' 08:' + ('0' + ti).slice(-2) + ':00' }]);
        hasil.transaksi++;
      });
      // setoran bulanan ke yayasan
      var tglS = ym + '-25';
      if (tglS <= now.tgl) {
        var nom = Math.round(1.5e6 * skala / 1000) * 1000, idM = nid('MUT') + hasil.transaksi, stM = m === 0 ? 'Menunggu' : 'Diterima';
        db.insert('Mutasi_Dana', [{ id: idM, tanggal: tglS, arah: 'SETOR', id_lembaga: l.id, nominal: nom, keperluan: 'Setoran infaq pengembangan ' + U.bulanIndo(ym), link_bukti: '', dicatat_oleh: bl, status: stM, catatan: '', dibuat: tglS + ' 09:00:00' }]);
        db.insert('Keuangan_Lembaga', [{ id: nid('TRX') + 's' + hasil.transaksi, id_lembaga: l.id, tanggal: tglS, jenis: 'keluar', kategori: 'Setoran ke Yayasan', nominal: nom, keterangan: 'Setoran ke yayasan: infaq pengembangan',
          link_bukti: '', status: stM === 'Diterima' ? 'Terverifikasi' : 'Menunggu', catatan_audit: '', ref_mutasi: idM, dibuat_oleh: bl, diaudit_oleh: '', diaudit: '', dibuat: tglS + ' 09:00:00' }]);
        db.insert('Keuangan_Yayasan', [{ id: nid('KAS') + hasil.transaksi, tanggal: tglS, jenis: 'masuk', kategori: 'Setoran Lembaga', nominal: nom, keterangan: 'Setoran ' + l.nama, link_bukti: '', asal_lembaga: l.id,
          ref_mutasi: idM, status: stM === 'Diterima' ? 'Aktif' : 'Menunggu', dibuat_oleh: bl, dibuat: tglS + ' 09:00:00' }]);
        hasil.transaksi++;
      }
    });
    var tglK = ym + '-10';
    if (tglK <= now.tgl) {
      db.insert('Keuangan_Yayasan', [{ id: nid('KAS') + 'd' + m, tanggal: tglK, jenis: 'masuk', kategori: 'Donasi', nominal: Math.round((6 + acak() * 6) * 1e6 / 1000) * 1000, keterangan: 'Donasi jamaah & wali santri', link_bukti: '', asal_lembaga: '', ref_mutasi: '', status: 'Aktif', dibuat_oleh: by, dibuat: tglK + ' 10:00:00' }]);
      db.insert('Keuangan_Yayasan', [{ id: nid('KAS') + 'o' + m, tanggal: ym + '-15' > now.tgl ? tglK : ym + '-15', jenis: 'keluar', kategori: 'Operasional Yayasan', nominal: Math.round((1.5 + acak()) * 1e6 / 1000) * 1000, keterangan: 'Operasional kantor yayasan', link_bukti: '', asal_lembaga: '', ref_mutasi: '', status: 'Aktif', dibuat_oleh: by, dibuat: tglK + ' 11:00:00' }]);
    }
    if (m === 2) {
      var tujuan = lembaga[1], idC = nid('MUT') + 'c';
      db.insert('Mutasi_Dana', [{ id: idC, tanggal: ym + '-12', arah: 'CAIR', id_lembaga: tujuan.id, nominal: 5e6, keperluan: 'Bantuan perbaikan atap kelas', link_bukti: '', dicatat_oleh: by, status: 'Diterima', catatan: '', dibuat: ym + '-12 10:00:00' }]);
      db.insert('Keuangan_Yayasan', [{ id: nid('KAS') + 'c', tanggal: ym + '-12', jenis: 'keluar', kategori: 'Pencairan ke Lembaga', nominal: 5e6, keterangan: 'Pencairan ke ' + tujuan.nama + ': perbaikan atap', link_bukti: '', asal_lembaga: tujuan.id, ref_mutasi: idC, status: 'Aktif', dibuat_oleh: by, dibuat: ym + '-12 10:00:00' }]);
      db.insert('Keuangan_Lembaga', [{ id: nid('TRX') + 'c', id_lembaga: tujuan.id, tanggal: ym + '-12', jenis: 'masuk', kategori: 'Pencairan Yayasan', nominal: 5e6, keterangan: 'Pencairan dana yayasan: perbaikan atap', link_bukti: '', status: 'Terverifikasi', catatan_audit: 'Otomatis dari pencairan yayasan', ref_mutasi: idC, dibuat_oleh: by, diaudit_oleh: by, diaudit: ym + '-12 10:00:00', dibuat: ym + '-12 10:00:00' }]);
    }
  }

  // Absensi 25 hari kerja terakhir
  var hk = {}; U.daftarSet('hari_kerja').forEach(function (h) { hk[h] = 1; });
  var guru = guruBaru;                                             // hanya guru contoh (jangan buat absensi palsu untuk guru asli)
  for (var d = 30; d >= 0; d--) {
    var w = U.wib(env.now().getTime() - d * 86400e3);
    if (!hk[w.hari]) continue;
    if (d === 0 && w.jam < '07:30') continue;
    var baris = [];
    guru.forEach(function (g, i) {
      var x = acak();
      if (d === 0 && x < 0.3) return;                            // sebagian belum absen hari ini
      var st = x < 0.04 ? 'Sakit' : x < 0.08 ? 'Izin' : x < 0.11 ? null : 'Hadir';
      if (!st) return;                                            // alpa
      var jm = st === 'Hadir' ? '06:' + (40 + Math.floor(acak() * 19)) : '';
      if (st === 'Hadir' && acak() < 0.12) jm = '07:' + (16 + Math.floor(acak() * 20));
      baris.push({ id: nid('ABS') + d + 'g' + i, id_guru: g.id, id_lembaga: g.id_lembaga, tanggal: w.tgl, jam_masuk: jm, jam_pulang: st === 'Hadir' && d > 0 ? '13:' + (10 + Math.floor(acak() * 40)) : '',
        status: st, terlambat: jm > '07:15' ? 'YA' : '', keterangan: st === 'Sakit' ? 'Demam' : st === 'Izin' ? 'Keperluan keluarga' : '', lat: st === 'Hadir' ? -6.6313 : '', lng: st === 'Hadir' ? 106.6514 : '',
        jarak: st === 'Hadir' ? Math.floor(10 + acak() * 90) : '', akurasi: st === 'Hadir' ? 12 : '', lat_pulang: '', lng_pulang: '', jarak_pulang: '', foto: '', dicatat_oleh: '', dibuat: w.tgl + ' ' + (jm || '07:00') + ':00' });
    });
    if (baris.length) { db.insert('Absensi', baris); hasil.absensi += baris.length; }
  }
  // Log aktivitas ringkas
  db.insert('Log_Aktivitas', [
    { id: nid('LOG') + 'a', waktu: now.tgl + ' 07:14:00', id_pengguna: '', nama: guru[0] ? guru[0].nama : 'Guru', peran: 'guru', aksi: 'ABSEN_MASUK', entitas: '', detail: (guru[0] ? guru[0].nama : '') + ' masuk 07:14 · 28 m', id_lembaga: guru[0] ? guru[0].id_lembaga : '' },
    { id: nid('LOG') + 'b', waktu: U.wib(env.now().getTime() - 86400e3).iso, id_pengguna: '', nama: 'Bendahara SMP', peran: 'bendahara_lembaga', aksi: 'SETOR_DANA', entitas: '', detail: 'SMP ISLAM TARBIYATUL HUDA setor Rp 2.400.000', id_lembaga: lembaga[3] ? lembaga[3].id : '' }
  ]);
  // NIY untuk guru & akun contoh (dan data asli yang belum punya)
  var nNiy = CC.lengkapiNiy(); hasil.niy = nNiy.guru + nNiy.pengurus;
  return hasil;
}
