/* SALINAN OTOMATIS dari backend/Logika_Inti.gs oleh build.ps1 - JANGAN DIUBAH DI SINI. */
/* =====================================================================
 * Logika_Inti.gs — LOGIKA BISNIS MURNI (inti: utilitas, RBAC, auth, master)
 * ---------------------------------------------------------------------
 * Berkas ini IDENTIK dengan frontend/js/logika-inti.js (disalin build.ps1).
 * Hanya memakai CC.env (db, now, uuid, hashPass, token, cache, berkas, ...),
 * sehingga aturan yang sama berjalan di server GAS dan di mode demo peramban.
 * Jangan memanggil SpreadsheetApp / DriveApp / document / window di sini.
 * ===================================================================== */

function logikaInti_(CC) {
  var R = CC.R = { SA: 'superadmin', KY: 'ketua', BY: 'bendahara_yayasan', KS: 'kepsek', BL: 'bendahara_lembaga', GR: 'guru' };
  CC.LABEL_PERAN = {
    superadmin: 'Super Admin (Sekretaris)', ketua: 'Ketua Yayasan', bendahara_yayasan: 'Bendahara Yayasan',
    kepsek: 'Kepala Sekolah', bendahara_lembaga: 'Bendahara Lembaga', guru: 'Guru'
  };
  CC.YAYASAN = [R.SA, R.KY, R.BY];
  CC.SEMUA = [R.SA, R.KY, R.BY, R.KS, R.BL, R.GR];
  CC.SESI_JAM = 12;

  /* ---------------- Menu (difilter per peran di auth.boot) ---------------- */
  CC.MENU = [
    { id: 'dashboard', label: 'Dashboard', ikon: 'dashboard', roles: CC.SEMUA },
    { id: 'lembaga', label: 'Lembaga & Guru', ikon: 'school', roles: [R.SA, R.KY, R.KS] },
    { id: 'surat', label: 'SK & Surat', ikon: 'description', roles: CC.SEMUA.filter(function (r) { return r !== R.BY && r !== R.BL; }) },
    { id: 'absensi', label: 'Absensi', ikon: 'location_on', roles: [R.SA, R.KY, R.KS, R.GR] },
    { id: 'keuangan', label: 'Keuangan', ikon: 'account_balance_wallet', roles: [R.SA, R.KY, R.BY, R.KS, R.BL] },
    { id: 'mutasi', label: 'Mutasi Dana', ikon: 'swap_horiz', roles: [R.SA, R.KY, R.BY, R.KS, R.BL] },
    { id: 'laporan', label: 'Laporan', ikon: 'bar_chart', roles: [R.SA, R.KY, R.BY, R.KS, R.BL] },
    { id: 'wa', label: 'WhatsApp & Notifikasi', ikon: 'campaign', roles: [R.SA] },
    { id: 'crm', label: 'CRM Kontak', ikon: 'contacts', roles: [R.SA, R.KY] },
    { id: 'pengaturan', label: 'Pengaturan', ikon: 'settings', roles: [R.SA] }
  ];

  /* ---------------- Nilai bawaan Pengaturan ---------------- */
  CC.SETTING_BAWAAN = {
    nama_yayasan: 'Yayasan Tarbiyatul Huda Al Muttaqien',
    nama_pendek: 'Tarbiyatul Huda',
    alamat_yayasan: 'Pamijahan, Kabupaten Bogor, Jawa Barat',
    kota: 'Bogor', telepon_yayasan: '', email_yayasan: '',
    ketua_yayasan: '', sekretaris_yayasan: '',
    logo_file_id: '', logo_url: '',
    tahun_ajaran: '2026/2027',
    jam_masuk: '07:00', batas_terlambat: '07:15', jam_pulang: '13:00',
    hari_kerja: '1,2,3,4,5,6', wajib_foto_absen: 'TIDAK', akurasi_maks_m: '150',
    tpl_sk_id: '', tpl_sm_id: '', tpl_sk_bidang: '[]', tpl_sm_bidang: '[]',
    format_no_sk: '{URUT}/SK/YTHM/{BULAN}/{TAHUN}',
    format_no_sm: '{URUT}/SM/{LEMBAGA}/{BULAN}/{TAHUN}',
    format_niy: '{TAHUN}.{BULAN}.{URUT}',
    qr_aktif: 'YA', qr_service: 'https://quickchart.io/qr?size=240&margin=1&text=',
    url_verifikasi: '', app_url: '',
    unduh_excel: '["superadmin","ketua","bendahara_yayasan","kepsek","bendahara_lembaga"]',
    unduh_pdf: '["superadmin","ketua","bendahara_yayasan","kepsek","bendahara_lembaga"]',
    kategori_masuk: 'Dana BOS,Iuran Siswa,Infaq & Donasi,Pencairan Yayasan,Lainnya',
    kategori_keluar: 'Gaji Guru,Operasional,Sarana & Prasarana,Kegiatan Siswa,ATK,Setoran ke Yayasan,Lainnya',
    kategori_kas_masuk: 'Setoran Lembaga,Donasi,Wakaf,Usaha Yayasan,Lainnya',
    kategori_kas_keluar: 'Pencairan ke Lembaga,Operasional Yayasan,Pembangunan,Honor Pengurus,Lainnya',
    NOTIF_WA_AKTIF: 'TIDAK', NOTIF_EMAIL_AKTIF: 'TIDAK', NOTIF_MATRIKS: '',
    WA_BATCH_DEFAULT: '20', WA_JEDA_DETIK: '5', WA_DETEKSI_OTOMATIS: 'YA',
    EMAIL_NAMA_PENGIRIM: 'Yayasan Tarbiyatul Huda', CRM_SYNC_MENIT: '30',
    mode_demo: 'TIDAK'
  };
  /* Penanda data contoh: semua id data demo diawali DEMO_PFX → bisa dihapus bersih. */
  CC.DEMO_PFX = 'DEMO';
  CC.adalahDemo = function (id) { return String(id || '').indexOf(CC.DEMO_PFX) === 0; };
  CC.SETTING_DIUBAH_SA = Object.keys(CC.SETTING_BAWAAN).filter(function (k) {
    return ['logo_file_id', 'logo_url', 'NOTIF_MATRIKS', 'tpl_sk_bidang', 'tpl_sm_bidang', 'mode_demo'].indexOf(k) < 0;   // mode_demo hanya lewat demo.aktifkan/nonaktifkan
  });

  /* =========================== UTILITAS =========================== */
  var U = CC.u = {};
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  U.BULAN = BULAN; U.ROMAWI = ROMAWI;
  function d2(n) { return (n < 10 ? '0' : '') + n; }

  /** Waktu WIB tanpa bergantung zona waktu runtime. */
  U.wib = function (dt) {
    var t = dt ? (dt instanceof Date ? dt.getTime() : new Date(dt).getTime()) : CC.env.now().getTime();
    var w = new Date(t + 7 * 3600e3);
    var tgl = w.getUTCFullYear() + '-' + d2(w.getUTCMonth() + 1) + '-' + d2(w.getUTCDate());
    var jam = d2(w.getUTCHours()) + ':' + d2(w.getUTCMinutes());
    return { tgl: tgl, jam: jam, iso: tgl + ' ' + jam + ':' + d2(w.getUTCSeconds()), hari: w.getUTCDay(),
      bulan: tgl.slice(0, 7), tahun: w.getUTCFullYear(), bln: w.getUTCMonth(), ms: t };
  };
  U.tglIndo = function (s) {
    s = String(s || ''); var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? (+m[3]) + ' ' + BULAN[+m[2] - 1] + ' ' + m[1] : s;
  };
  U.bulanIndo = function (ym) { var m = String(ym || '').match(/^(\d{4})-(\d{2})/); return m ? BULAN[+m[2] - 1] + ' ' + m[1] : ym; };
  U.ribuan = function (n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  U.rupiah = function (n) { n = Number(n) || 0; return (n < 0 ? '-' : '') + 'Rp ' + U.ribuan(Math.abs(n)); };
  U.angka = function (v) { var n = Number(String(v == null ? '' : v).replace(/[^\d.-]/g, '')); return isNaN(n) ? 0 : n; };
  U.str = function (v, maks) { v = v == null ? '' : String(v).trim(); return maks ? v.slice(0, maks) : v; };
  U.id = function (pfx) {
    return pfx + CC.env.now().getTime().toString(36).toUpperCase() + CC.env.uuid().replace(/-/g, '').slice(0, 4).toUpperCase();
  };
  U.emailValid = function (e) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(e || '').trim()); };
  U.hp08 = function (v) {
    var s = String(v == null ? '' : v).trim().replace(/\.0+$/, '').replace(/[^0-9+]/g, '').replace(/^\+/, '');
    if (!s) return '';
    if (s.indexOf('62') === 0) s = '0' + s.substring(2); else if (s.indexOf('8') === 0) s = '0' + s;
    return s;
  };
  U.hp62 = function (v) { var s = U.hp08(v); return s ? (s[0] === '0' ? '62' + s.substring(1) : s) : ''; };
  U.hpValid = function (v) { return /^08\d{8,12}$/.test(U.hp08(v)); };
  U.isiTemplate = function (tpl, v) { return String(tpl || '').replace(/\{(\w+)\}/g, function (m, k) { return v[k] == null ? '' : String(v[k]); }); };
  U.jarakM = function (la1, lo1, la2, lo2) {
    var r = 6371000, rad = Math.PI / 180, dLa = (la2 - la1) * rad, dLo = (lo2 - lo1) * rad;
    var a = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(la1 * rad) * Math.cos(la2 * rad) * Math.sin(dLo / 2) * Math.sin(dLo / 2);
    return Math.round(r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  };
  U.tglValid = function (s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')); };
  U.json = function (s, def) { try { var v = typeof s === 'string' ? JSON.parse(s || 'null') : s; return v == null ? def : v; } catch (e) { return def; } };
  U.fileId = function (url) { var m = String(url || '').match(/[-\w]{25,}/); return m ? m[0] : ''; };
  U.acakAngka = function (n) { var s = ''; while (s.length < n) s += CC.env.uuid().replace(/\D/g, ''); return s.slice(0, n); };

  /** Galat terstruktur: {code, message, fields} */
  CC.galat = function (code, message, fields) { var e = new Error(message); e.code = code; e.fields = fields || null; return e; };
  U.wajib = function (p, daftar) {
    var f = {};
    daftar.forEach(function (k) { var lbl = k.split(':'); var v = p[lbl[0]]; if (v === undefined || v === null || String(v).trim() === '') f[lbl[0]] = (lbl[1] || lbl[0]) + ' wajib diisi.'; });
    if (Object.keys(f).length) throw CC.galat('VALIDATION', 'Lengkapi data yang wajib diisi.', f);
  };

  /* ---------------- Pengaturan ---------------- */
  U.set = function (k, def) {
    var r = CC.env.db.get('Pengaturan', k);
    if (r && r.nilai !== '' && r.nilai != null) return String(r.nilai);
    if (def !== undefined) return def;
    return CC.SETTING_BAWAAN[k] != null ? CC.SETTING_BAWAAN[k] : '';
  };
  U.setSimpan = function (k, v, ket) {
    var db = CC.env.db, ada = db.get('Pengaturan', k);
    if (ada) db.update('Pengaturan', k, { nilai: String(v) });
    else db.insert('Pengaturan', [{ id: k, nilai: String(v), keterangan: ket || '' }]);
  };
  U.daftarSet = function (k) { return U.set(k).split(',').map(function (x) { return x.trim(); }).filter(String); };

  /* ---------------- Lingkup data per peran ---------------- */
  U.yayasan = function (ctx) { return CC.YAYASAN.indexOf(ctx.peran) >= 0; };
  /** Kembalikan id_lembaga yang boleh dibuka: peran yayasan = pilihan (''=semua), peran lembaga = dipaksa miliknya. */
  U.lingkup = function (ctx, idL) {
    if (U.yayasan(ctx)) return U.str(idL);
    if (!ctx.idL) throw CC.galat('FORBIDDEN', 'Akun Anda belum terhubung ke lembaga. Hubungi Super Admin.');
    return ctx.idL;
  };
  U.cekLembaga = function (ctx, idL) {
    if (U.yayasan(ctx)) return true;
    if (String(idL) !== String(ctx.idL)) throw CC.galat('FORBIDDEN', 'Data lembaga lain tidak dapat dibuka.');
    return true;
  };
  U.lembaga = function (id) { return CC.env.db.get('Lembaga', id); };
  U.namaLembaga = function (id) { var l = U.lembaga(id); return l ? l.nama : (id ? '(lembaga terhapus)' : 'Yayasan'); };
  U.singkatLembaga = function (id) { var l = U.lembaga(id); return l ? (l.singkatan || l.nama) : '-'; };

  /* ---------------- Log aktivitas & notifikasi in-app ---------------- */
  U.log = function (ctx, aksi, entitas, detail, idL) {
    CC.env.db.insert('Log_Aktivitas', [{ id: U.id('LOG'), waktu: U.wib().iso, id_pengguna: ctx.u ? ctx.u.id : '', nama: ctx.u ? ctx.u.nama : 'Sistem',
      peran: ctx.peran || '', aksi: aksi, entitas: entitas || '', detail: U.str(detail, 300), id_lembaga: idL || (ctx.idL || '') }]);
  };
  U.notif = function (idPengguna, judul, pesan, link, tipe) {
    var ids = [].concat(idPengguna || []).filter(String);
    if (!ids.length) return;
    var w = U.wib().iso;
    CC.env.db.insert('Notifikasi', ids.map(function (id) {
      return { id: U.id('NTF'), id_pengguna: id, judul: U.str(judul, 120), pesan: U.str(pesan, 400), tipe: tipe || 'info', link: link || '', dibaca: '', waktu: w };
    }));
  };
  /** id pengguna aktif dengan peran tertentu (opsional: lembaga tertentu) */
  U.penggunaPeran = function (peran, idL) {
    var pr = [].concat(peran);
    return CC.env.db.all('Pengguna').filter(function (u) {
      return u.status === 'Aktif' && pr.indexOf(u.peran) >= 0 && (!idL || String(u.id_lembaga) === String(idL));
    });
  };

  /* ---------------- Registrasi aksi ---------------- */
  /** opsi: { roles, tulis, publik, kunciSendiri } */
  CC.aksi = function (nama, opsi, fn) { opsi.fn = fn; CC.A[nama] = opsi; };

  /* ---------------- Dispatcher + RBAC (server & demo) ---------------- */
  CC.handle = function (req) {
    var env = CC.env, a = CC.A[req.action];
    try {
      if (!a) throw CC.galat('NOT_FOUND', 'Aksi tidak dikenal: ' + req.action);
      var p = req.payload || {}, ctx = { p: p, aksi: req.action, tokenBaru: null, pesan: '' };
      if (!a.publik) {
        var s = env.verifyToken(req.token);
        if (!s) throw CC.galat('AUTH_REQUIRED', 'Sesi Anda telah berakhir. Silakan masuk kembali.');
        var u = env.db.get('Pengguna', s.id);
        if (!u || u.status !== 'Aktif') throw CC.galat('AUTH_REQUIRED', 'Akun tidak aktif. Hubungi Super Admin.');
        if (u.peran !== s.r) throw CC.galat('AUTH_REQUIRED', 'Peran akun berubah. Silakan masuk kembali.');
        if (Number(u.sesi_mulai || 0) > s.i) throw CC.galat('AUTH_REQUIRED', 'Sesi dicabut. Silakan masuk kembali.');
        ctx.u = u; ctx.peran = u.peran; ctx.idL = String(u.id_lembaga || ''); ctx.idGuru = String(u.id_guru || '');
        if (env.now().getTime() - s.i > CC.SESI_JAM * 1800e3) ctx.tokenBaru = CC.buatToken(u);
        if (a.roles && a.roles.indexOf(u.peran) < 0) throw CC.galat('FORBIDDEN', 'Anda tidak memiliki akses untuk tindakan ini.');
      }
      var data = (a.tulis && !a.kunciSendiri) ? env.lock(function () { return a.fn(ctx, p); }) : a.fn(ctx, p);
      var res = { ok: true, data: data === undefined ? null : data };
      if (ctx.pesan) res.message = ctx.pesan;
      if (ctx.tokenBaru) res.tokenBaru = ctx.tokenBaru;
      return res;
    } catch (e) {
      var code = e.code || 'SERVER';
      if (code === 'SERVER' && env.logError) env.logError(req.action, e);
      return { ok: false, error: { code: code, message: e.message || String(e), fields: e.fields || null } };
    }
  };
  CC.buatToken = function (u) {
    var now = CC.env.now().getTime();
    return CC.env.signToken({ id: u.id, r: u.peran, i: now, x: now + CC.SESI_JAM * 3600e3 });
  };

  /* =========================== AUTH =========================== */
  CC.aksi('app.info', { publik: true }, function () {
    return { nama: U.set('nama_yayasan'), nama_pendek: U.set('nama_pendek'), logo_url: U.set('logo_url'), alamat: U.set('alamat_yayasan'), demo: U.set('mode_demo') === 'YA' };
  });

  CC.aksi('auth.login', { publik: true, tulis: true }, function (ctx, p) {
    var env = CC.env, email = U.str(p.email).toLowerCase(), sandi = String(p.sandi || '');
    if (!email || !sandi) throw CC.galat('VALIDATION', 'Email dan kata sandi wajib diisi.');
    var kunci = 'gagal_' + email, n = Number(env.cache.get(kunci) || 0);
    if (n >= 5) throw CC.galat('LOCKED', 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.');
    var u = env.db.all('Pengguna').filter(function (x) { return String(x.email).toLowerCase() === email; })[0];
    if (!u || !u.pass_hash || env.hashPass(sandi, u.pass_salt) !== u.pass_hash) {
      env.cache.put(kunci, String(n + 1), 900);
      throw CC.galat('AUTH_FAILED', 'Email atau kata sandi salah.' + (n >= 2 ? ' Sisa percobaan: ' + Math.max(0, 4 - n) + '.' : ''));
    }
    if (u.status !== 'Aktif') throw CC.galat('AUTH_FAILED', 'Akun Anda dinonaktifkan. Hubungi Super Admin.');
    env.cache.remove(kunci);
    env.db.update('Pengguna', u.id, { login_terakhir: U.wib().iso });
    ctx.u = u; ctx.peran = u.peran; ctx.idL = u.id_lembaga;
    return { token: CC.buatToken(u), me: CC.me(u), wajibGanti: u.wajib_ganti === 'YA' };
  });

  CC.me = function (u) {
    return { id: u.id, nama: u.nama, email: u.email, wa: u.wa, peran: u.peran, labelPeran: CC.LABEL_PERAN[u.peran] || u.peran,
      id_lembaga: u.id_lembaga || '', nama_lembaga: u.id_lembaga ? U.namaLembaga(u.id_lembaga) : 'Yayasan', id_guru: u.id_guru || '', foto: u.foto || '', niy: CC.niyPengguna(u) };
  };

  CC.aksi('auth.boot', {}, function (ctx) {
    var db = CC.env.db, u = ctx.u, peran = ctx.peran;
    var menu = CC.MENU.filter(function (m) { return m.roles.indexOf(peran) >= 0; }).map(function (m) { return { id: m.id, label: m.label, ikon: m.ikon }; });
    var unduhX = U.json(U.set('unduh_excel'), []), unduhP = U.json(U.set('unduh_pdf'), []);
    var badge = { notif: db.all('Notifikasi').filter(function (n) { return n.id_pengguna === u.id && !n.dibaca; }).length };
    if (peran === R.BY || peran === R.SA) {
      badge.keuangan = db.all('Keuangan_Lembaga').filter(function (k) { return k.status === 'Menunggu'; }).length;
      badge.mutasi = db.all('Mutasi_Dana').filter(function (m) { return m.status === 'Menunggu'; }).length;
    } else if (peran === R.KS || peran === R.BL) {
      badge.keuangan = db.all('Keuangan_Lembaga').filter(function (k) { return k.id_lembaga === ctx.idL && k.status === 'Perlu Perbaikan'; }).length;
    }
    return {
      me: CC.me(u), menu: menu, badge: badge,
      branding: { nama: U.set('nama_yayasan'), nama_pendek: U.set('nama_pendek'), logo_url: U.set('logo_url'), alamat: U.set('alamat_yayasan') },
      cfg: {
        tahun_ajaran: U.set('tahun_ajaran'), jam_masuk: U.set('jam_masuk'), batas_terlambat: U.set('batas_terlambat'), jam_pulang: U.set('jam_pulang'),
        hari_kerja: U.set('hari_kerja'), wajib_foto: U.set('wajib_foto_absen') === 'YA',
        kategori: { masuk: U.daftarSet('kategori_masuk'), keluar: U.daftarSet('kategori_keluar'), kas_masuk: U.daftarSet('kategori_kas_masuk'), kas_keluar: U.daftarSet('kategori_kas_keluar') },
        unduh: { excel: unduhX.indexOf(peran) >= 0, pdf: unduhP.indexOf(peran) >= 0 },
        wajibGanti: u.wajib_ganti === 'YA',
        demo: U.set('mode_demo') === 'YA'
      },
      lembaga: db.all('Lembaga').filter(function (l) { return l.aktif !== 'TIDAK'; }).map(function (l) { return { id: l.id, nama: l.nama, singkatan: l.singkatan, jenjang: l.jenjang }; })
    };
  });

  CC.aksi('auth.gantiSandi', { tulis: true }, function (ctx, p) {
    var env = CC.env, u = ctx.u;
    if (env.hashPass(String(p.lama || ''), u.pass_salt) !== u.pass_hash) throw CC.galat('VALIDATION', 'Kata sandi lama salah.', { lama: 'Kata sandi lama salah.' });
    U.cekSandiKuat(p.baru);
    var salt = env.uuid();
    env.db.update('Pengguna', u.id, { pass_salt: salt, pass_hash: env.hashPass(String(p.baru), salt), wajib_ganti: '' });
    U.log(ctx, 'GANTI_SANDI', 'Pengguna:' + u.id, 'Mengganti kata sandi');
    ctx.pesan = 'Kata sandi berhasil diganti.';
    return true;
  });
  U.cekSandiKuat = function (s) {
    s = String(s || '');
    if (s.length < 8 || !/\d/.test(s) || !/[A-Za-z]/.test(s)) throw CC.galat('VALIDATION', 'Kata sandi minimal 8 karakter, berisi huruf dan angka.', { baru: 'Minimal 8 karakter, huruf + angka.' });
  };
  U.sandiAcak = function () {
    var h = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz', s = '', raw = CC.env.uuid().replace(/-/g, '') + CC.env.uuid().replace(/-/g, '');
    for (var i = 0; i < 6; i++) s += h[parseInt(raw.substr(i * 2, 2), 16) % h.length];
    return s + U.acakAngka(3);
  };

  CC.aksi('profil.simpan', { tulis: true }, function (ctx, p) {
    U.wajib(p, ['nama:Nama']);
    var patch = { nama: U.str(p.nama, 100), wa: U.hp08(p.wa) };
    CC.env.db.update('Pengguna', ctx.u.id, patch);
    ctx.pesan = 'Profil tersimpan.';
    return CC.me(Object.assign({}, ctx.u, patch));
  });

  CC.aksi('auth.keluarSemua', { tulis: true }, function (ctx) {
    CC.env.db.update('Pengguna', ctx.u.id, { sesi_mulai: String(CC.env.now().getTime()) });
    return true;
  });

  /* =========================== NOTIFIKASI IN-APP =========================== */
  CC.aksi('notif.list', {}, function (ctx) {
    var rows = CC.env.db.all('Notifikasi').filter(function (n) { return n.id_pengguna === ctx.u.id; });
    rows.sort(function (a, b) { return a.waktu < b.waktu ? 1 : -1; });
    return { rows: rows.slice(0, 60), belum: rows.filter(function (n) { return !n.dibaca; }).length };
  });
  CC.aksi('notif.baca', { tulis: true }, function (ctx, p) {
    var db = CC.env.db, ids = p.semua ? null : [].concat(p.ids || []), w = U.wib().iso;
    db.all('Notifikasi').forEach(function (n) {
      if (n.id_pengguna === ctx.u.id && !n.dibaca && (!ids || ids.indexOf(n.id) >= 0)) db.update('Notifikasi', n.id, { dibaca: w });
    });
    return true;
  });

  /* =========================== LEMBAGA =========================== */
  CC.aksi('lembaga.list', {}, function (ctx) {
    var db = CC.env.db, guru = db.all('Guru'), lok = db.all('Lokasi_Lembaga');
    return db.all('Lembaga').filter(function (l) { return U.yayasan(ctx) || l.id === ctx.idL; }).map(function (l) {
      return Object.assign({}, l, {
        jml_guru: guru.filter(function (g) { return g.id_lembaga === l.id && g.status === 'Aktif'; }).length,
        jml_titik: lok.filter(function (t) { return t.id_lembaga === l.id && t.aktif !== 'TIDAK'; }).length
      });
    });
  });
  CC.aksi('lembaga.simpan', { roles: [R.SA], tulis: true }, function (ctx, p) {
    U.wajib(p, ['nama:Nama lembaga', 'jenjang:Jenjang']);
    var db = CC.env.db, d = { nama: U.str(p.nama, 120).toUpperCase(), singkatan: U.str(p.singkatan, 20).toUpperCase(), jenjang: U.str(p.jenjang, 30),
      kepala: U.str(p.kepala, 100), alamat: U.str(p.alamat, 300), telepon: U.hp08(p.telepon) || U.str(p.telepon, 20), email: U.str(p.email, 100), aktif: p.aktif === 'TIDAK' ? 'TIDAK' : 'YA' };
    var dup = db.all('Lembaga').filter(function (l) { return l.nama === d.nama && l.id !== p.id; })[0];
    if (dup) throw CC.galat('VALIDATION', 'Nama lembaga sudah ada.', { nama: 'Sudah dipakai.' });
    if (p.id) { if (!db.get('Lembaga', p.id)) throw CC.galat('NOT_FOUND', 'Lembaga tidak ditemukan.'); db.update('Lembaga', p.id, d); }
    else { d.id = U.id('LBG'); d.folder_id = ''; d.dibuat = U.wib().iso; db.insert('Lembaga', [d]); }
    U.log(ctx, p.id ? 'UBAH_LEMBAGA' : 'TAMBAH_LEMBAGA', 'Lembaga:' + (p.id || d.id), d.nama, p.id || d.id);
    ctx.pesan = 'Data lembaga tersimpan.';
    return p.id || d.id;
  });
  CC.aksi('lembaga.hapus', { roles: [R.SA], tulis: true }, function (ctx, p) {
    var db = CC.env.db, l = db.get('Lembaga', p.id);
    if (!l) throw CC.galat('NOT_FOUND', 'Lembaga tidak ditemukan.');
    var dipakai = db.all('Guru').some(function (g) { return g.id_lembaga === l.id; }) || db.all('Keuangan_Lembaga').some(function (k) { return k.id_lembaga === l.id; });
    if (dipakai) { db.update('Lembaga', l.id, { aktif: 'TIDAK' }); ctx.pesan = 'Lembaga memiliki data, sehingga hanya dinonaktifkan.'; }
    else { db.remove('Lembaga', l.id); ctx.pesan = 'Lembaga dihapus.'; }
    U.log(ctx, 'HAPUS_LEMBAGA', 'Lembaga:' + l.id, l.nama, l.id);
    return true;
  });

  /* =========================== GURU =========================== */
  CC.aksi('guru.list', { roles: [R.SA, R.KY, R.KS] }, function (ctx, p) {
    var idL = U.lingkup(ctx, p.id_lembaga), db = CC.env.db, akun = {};
    db.all('Pengguna').forEach(function (u) { if (u.id_guru) akun[u.id_guru] = u; });
    return db.all('Guru').filter(function (g) { return !idL || g.id_lembaga === idL; }).map(function (g) {
      var a = akun[g.id];
      return Object.assign({}, g, { nama_lembaga: U.singkatLembaga(g.id_lembaga), punya_akun: !!a, status_akun: a ? a.status : '' });
    }).sort(function (a, b) { return a.nama < b.nama ? -1 : 1; });
  });
  CC.aksi('guru.simpan', { roles: [R.SA], tulis: true }, function (ctx, p) {
    U.wajib(p, ['nama:Nama guru', 'id_lembaga:Lembaga', 'jabatan:Jabatan']);
    var db = CC.env.db;
    if (!U.lembaga(p.id_lembaga)) throw CC.galat('VALIDATION', 'Lembaga tidak valid.', { id_lembaga: 'Pilih lembaga.' });
    var email = U.str(p.email, 100).toLowerCase();
    if (email && !U.emailValid(email)) throw CC.galat('VALIDATION', 'Format email tidak valid.', { email: 'Format email tidak valid.' });
    var d = { nip: U.str(p.nip, 30), nama: U.str(p.nama, 100), jk: p.jk === 'P' ? 'P' : 'L', id_lembaga: p.id_lembaga, jabatan: U.str(p.jabatan, 80),
      mapel: U.str(p.mapel, 120), tgl_mulai: U.tglValid(p.tgl_mulai) ? p.tgl_mulai : '', status: p.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif',
      email: email, wa: U.hp08(p.wa), alamat: U.str(p.alamat, 300), pendidikan: U.str(p.pendidikan, 60) };
    if (d.nip && db.all('Guru').some(function (g) { return g.nip === d.nip && g.id !== p.id; })) throw CC.galat('VALIDATION', 'NIP/NUPTK sudah terdaftar.', { nip: 'Sudah terdaftar.' });
    var id = p.id, lamaG = id ? db.get('Guru', id) : null;
    if (id && !lamaG) throw CC.galat('NOT_FOUND', 'Guru tidak ditemukan.');
    d.niy = U.niyDipakai(p.niy, 'G:' + (id || ''), lamaG ? lamaG.niy : '', d.tgl_mulai);
    if (id) db.update('Guru', id, d);
    else { id = d.id = U.id('GR'); d.dibuat = U.wib().iso; d.foto = ''; db.insert('Guru', [d]); }
    var info = null;
    // sinkronkan akun pengguna guru (bila ada) atau buat akun baru
    var akun = db.all('Pengguna').filter(function (u) { return u.id_guru === id; })[0];
    if (akun) db.update('Pengguna', akun.id, { nama: d.nama, id_lembaga: d.id_lembaga, wa: d.wa || akun.wa, status: d.status === 'Aktif' ? akun.status : 'Nonaktif' });
    else if (p.buat_akun && email) info = CC.buatAkun_(ctx, { nama: d.nama, email: email, wa: d.wa, peran: R.GR, id_lembaga: d.id_lembaga, id_guru: id });
    U.log(ctx, p.id ? 'UBAH_GURU' : 'TAMBAH_GURU', 'Guru:' + id, d.nama, d.id_lembaga);
    ctx.pesan = 'Data guru tersimpan (NIY ' + d.niy + ').' + (info ? ' Akun dibuat.' : '');
    return { id: id, akun: info, niy: d.niy };
  });
  CC.aksi('guru.hapus', { roles: [R.SA], tulis: true }, function (ctx, p) {
    var db = CC.env.db, g = db.get('Guru', p.id);
    if (!g) throw CC.galat('NOT_FOUND', 'Guru tidak ditemukan.');
    db.update('Guru', g.id, { status: 'Nonaktif' });
    db.all('Pengguna').forEach(function (u) { if (u.id_guru === g.id) db.update('Pengguna', u.id, { status: 'Nonaktif' }); });
    U.log(ctx, 'NONAKTIF_GURU', 'Guru:' + g.id, g.nama, g.id_lembaga);
    ctx.pesan = 'Guru dinonaktifkan (riwayat absensi & surat tetap tersimpan).';
    return true;
  });

  /* =========================== NIY (Nomor Induk Yayasan) ===========================
     Dimiliki setiap guru (tabel Guru) dan setiap pengurus/staf yayasan (akun Pengguna yang tidak terhubung ke data guru).
     Akun guru memakai NIY dari data gurunya. Format diatur di Pengaturan → Penomoran (format_niy):
     {TAHUN} {BULAN} = tahun & bulan mulai bertugas, {URUT} = nomor urut yayasan (3 digit, terus naik, tidak dipakai ulang). */
  var POLA_NIY = /^[A-Za-z0-9][A-Za-z0-9.\/\-]{0,39}$/;
  /** Peta NIY terpakai (huruf besar) → pemilik 'G:idGuru' / 'U:idPengguna'. */
  CC.niyTerpakai = function () {
    var m = {}, db = CC.env.db;
    db.all('Guru').forEach(function (g) { if (g.niy) m[String(g.niy).toUpperCase()] = 'G:' + g.id; });
    db.all('Pengguna').forEach(function (u) { if (u.niy && !u.id_guru) m[String(u.niy).toUpperCase()] = 'U:' + u.id; });
    return m;
  };
  /** NIY baru berikutnya. `terpakai` (opsional) dipakai & diperbarui saat membuat banyak NIY sekaligus. */
  U.niyBaru = function (tglMulai, terpakai) {
    terpakai = terpakai || CC.niyTerpakai();
    var fmt = U.set('format_niy') || CC.SETTING_BAWAAN.format_niy, tgl = U.tglValid(tglMulai) ? tglMulai : U.wib().tgl, rx = '', maks = 0;
    if (fmt.indexOf('{URUT}') < 0) fmt += '.{URUT}';
    fmt.split(/(\{TAHUN\}|\{BULAN\}|\{URUT\})/).forEach(function (b) {
      rx += b === '{URUT}' ? '(\\d+)' : b === '{TAHUN}' ? '\\d{4}' : b === '{BULAN}' ? '\\d{2}' : b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    });
    var re = new RegExp('^' + rx + '$', 'i');
    Object.keys(terpakai).forEach(function (k) { var m = re.exec(k); if (m && Number(m[1]) > maks) maks = Number(m[1]); });
    var urut = maks, niy;
    do {
      urut++;
      niy = fmt.replace('{TAHUN}', tgl.slice(0, 4)).replace('{BULAN}', tgl.slice(5, 7)).replace('{URUT}', urut < 1000 ? ('00' + urut).slice(-3) : String(urut));
    } while (terpakai[niy.toUpperCase()]);
    terpakai[niy.toUpperCase()] = 'baru';
    return niy;
  };
  /** NIY final saat menyimpan: isian manual (dicek unik) → NIY lama → dibuat otomatis. */
  U.niyDipakai = function (isian, pemilik, lama, tglMulai) {
    var niy = U.str(isian, 40).replace(/\s+/g, '');
    if (!niy) return lama || U.niyBaru(tglMulai);
    if (!POLA_NIY.test(niy)) throw CC.galat('VALIDATION', 'NIY hanya boleh berisi huruf, angka, titik, garis miring, atau tanda hubung.', { niy: 'Format tidak valid.' });
    var milik = CC.niyTerpakai()[niy.toUpperCase()];
    if (milik && milik !== pemilik) throw CC.galat('VALIDATION', 'NIY ' + niy + ' sudah dipakai orang lain.', { niy: 'Sudah dipakai.' });
    return niy;
  };
  /** NIY yang berlaku untuk sebuah akun (akun guru → NIY data gurunya). */
  CC.niyPengguna = function (u) {
    if (u.id_guru) { var g = CC.env.db.get('Guru', u.id_guru); return g ? g.niy || '' : ''; }
    return u.niy || '';
  };
  /** Isi NIY yang masih kosong (urut senioritas: tanggal mulai tugas / tanggal dibuat). Aman diulang. */
  CC.lengkapiNiy = function () {
    var db = CC.env.db, t = CC.niyTerpakai(), n = { guru: 0, pengurus: 0 };
    var tglDari = function (r) { return String(r.tgl_mulai || r.dibuat || '').slice(0, 10); };
    var urut = function (a, b) { return tglDari(a) < tglDari(b) ? -1 : tglDari(a) > tglDari(b) ? 1 : 0; };
    db.all('Guru').filter(function (g) { return g.id && !g.niy; }).sort(urut)
      .forEach(function (g) { db.update('Guru', g.id, { niy: U.niyBaru(tglDari(g), t) }); n.guru++; });
    db.all('Pengguna').filter(function (u) { return u.id && !u.niy && !u.id_guru; }).sort(urut)
      .forEach(function (u) { db.update('Pengguna', u.id, { niy: U.niyBaru(tglDari(u), t) }); n.pengurus++; });
    return n;
  };
  CC.aksi('niy.lengkapi', { roles: [R.SA], tulis: true }, function (ctx) {
    var n = CC.lengkapiNiy();
    U.log(ctx, 'LENGKAPI_NIY', 'NIY', n.guru + ' guru, ' + n.pengurus + ' pengurus');
    ctx.pesan = n.guru + n.pengurus ? 'NIY dibuat untuk ' + n.guru + ' guru dan ' + n.pengurus + ' pengurus.' : 'Semua guru & pengurus sudah memiliki NIY.';
    return n;
  });

  /* =========================== PENGGUNA =========================== */
  CC.buatAkun_ = function (ctx, d) {
    var db = CC.env.db, env = CC.env;
    if (!U.emailValid(d.email)) throw CC.galat('VALIDATION', 'Format email tidak valid.', { email: 'Format email tidak valid.' });
    if (db.all('Pengguna').some(function (u) { return String(u.email).toLowerCase() === d.email; })) throw CC.galat('VALIDATION', 'Email sudah dipakai akun lain.', { email: 'Sudah dipakai.' });
    var sandi = d.sandi || U.sandiAcak(), salt = env.uuid();
    var row = { id: U.id('USR'), nama: d.nama, email: d.email, wa: U.hp08(d.wa), peran: d.peran, id_lembaga: d.id_lembaga || '', id_guru: d.id_guru || '',
      status: 'Aktif', pass_hash: env.hashPass(sandi, salt), pass_salt: salt, wajib_ganti: 'YA', foto: '', login_terakhir: '', sesi_mulai: '', dibuat: U.wib().iso,
      niy: d.id_guru ? '' : (d.niy || U.niyBaru()) };
    db.insert('Pengguna', [row]);
    CC.kirimNotif && CC.kirimNotif('AKUN_DIBUAT', { nama: row.nama, hp: row.wa, email: row.email },
      { email: row.email, sandi: sandi, peran: CC.LABEL_PERAN[row.peran] }, row.id);
    return { id: row.id, email: row.email, sandi: sandi };
  };
  CC.aksi('pengguna.list', { roles: [R.SA] }, function () {
    var niyGuru = {};
    CC.env.db.all('Guru').forEach(function (g) { niyGuru[g.id] = g.niy || ''; });
    return CC.env.db.all('Pengguna').map(function (u) {
      return { id: u.id, niy: u.id_guru ? niyGuru[u.id_guru] || '' : u.niy || '', nama: u.nama, email: u.email, wa: u.wa, peran: u.peran, labelPeran: CC.LABEL_PERAN[u.peran], id_lembaga: u.id_lembaga,
        nama_lembaga: u.id_lembaga ? U.singkatLembaga(u.id_lembaga) : 'Yayasan', id_guru: u.id_guru, status: u.status, login_terakhir: u.login_terakhir };
    }).sort(function (a, b) { return a.nama < b.nama ? -1 : 1; });
  });
  CC.aksi('pengguna.simpan', { roles: [R.SA], tulis: true }, function (ctx, p) {
    U.wajib(p, ['nama:Nama', 'email:Email', 'peran:Peran']);
    var db = CC.env.db, email = U.str(p.email).toLowerCase();
    if (!CC.LABEL_PERAN[p.peran]) throw CC.galat('VALIDATION', 'Peran tidak valid.', { peran: 'Pilih peran.' });
    var butuhL = [R.KS, R.BL, R.GR].indexOf(p.peran) >= 0;
    if (butuhL && !U.lembaga(p.id_lembaga)) throw CC.galat('VALIDATION', 'Peran ini wajib memilih lembaga.', { id_lembaga: 'Pilih lembaga.' });
    if (p.peran === R.GR && p.id_guru && !db.get('Guru', p.id_guru)) throw CC.galat('VALIDATION', 'Data guru tidak ditemukan.');
    var d = { nama: U.str(p.nama, 100), email: email, wa: U.hp08(p.wa), peran: p.peran, id_lembaga: butuhL ? p.id_lembaga : '', id_guru: p.peran === R.GR ? U.str(p.id_guru) : '', status: p.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif' };
    if (p.id) {
      var lama = db.get('Pengguna', p.id);
      if (!lama) throw CC.galat('NOT_FOUND', 'Pengguna tidak ditemukan.');
      if (lama.id === ctx.u.id && (d.peran !== R.SA || d.status !== 'Aktif')) throw CC.galat('VALIDATION', 'Anda tidak dapat menurunkan peran atau menonaktifkan akun sendiri.');
      if (!U.emailValid(email)) throw CC.galat('VALIDATION', 'Format email tidak valid.', { email: 'Format email tidak valid.' });
      if (db.all('Pengguna').some(function (u) { return u.email.toLowerCase() === email && u.id !== p.id; })) throw CC.galat('VALIDATION', 'Email sudah dipakai akun lain.', { email: 'Sudah dipakai.' });
      d.niy = d.id_guru ? '' : U.niyDipakai(p.niy, 'U:' + p.id, lama.id_guru ? '' : lama.niy, '');   // akun guru memakai NIY data gurunya
      db.update('Pengguna', p.id, d);
      if (d.peran === R.KS && d.id_lembaga) db.update('Lembaga', d.id_lembaga, { kepala: d.nama });
      U.log(ctx, 'UBAH_PENGGUNA', 'Pengguna:' + p.id, d.nama + ' (' + d.peran + ')');
      ctx.pesan = 'Pengguna tersimpan.';
      return { id: p.id };
    }
    d.sandi = p.sandi ? String(p.sandi) : '';
    if (d.sandi) U.cekSandiKuat(d.sandi);
    if (!d.id_guru) d.niy = U.niyDipakai(p.niy, 'U:', '', '');
    var info = CC.buatAkun_(ctx, d);
    if (d.peran === R.KS && d.id_lembaga) db.update('Lembaga', d.id_lembaga, { kepala: d.nama });
    U.log(ctx, 'TAMBAH_PENGGUNA', 'Pengguna:' + info.id, d.nama + ' (' + d.peran + ')');
    ctx.pesan = 'Akun dibuat. Catat kata sandi awal: ' + info.sandi;
    return info;
  });
  CC.aksi('pengguna.reset', { roles: [R.SA], tulis: true }, function (ctx, p) {
    var db = CC.env.db, u = db.get('Pengguna', p.id);
    if (!u) throw CC.galat('NOT_FOUND', 'Pengguna tidak ditemukan.');
    var sandi = U.sandiAcak(), salt = CC.env.uuid();
    db.update('Pengguna', u.id, { pass_salt: salt, pass_hash: CC.env.hashPass(sandi, salt), wajib_ganti: 'YA', sesi_mulai: String(CC.env.now().getTime()) });
    CC.kirimNotif && CC.kirimNotif('RESET_SANDI', { nama: u.nama, hp: u.wa, email: u.email }, { email: u.email, sandi: sandi }, u.id);
    U.log(ctx, 'RESET_SANDI', 'Pengguna:' + u.id, u.nama);
    ctx.pesan = 'Kata sandi direset.';
    return { sandi: sandi };
  });
  CC.aksi('pengguna.hapus', { roles: [R.SA], tulis: true }, function (ctx, p) {
    var db = CC.env.db, u = db.get('Pengguna', p.id);
    if (!u) throw CC.galat('NOT_FOUND', 'Pengguna tidak ditemukan.');
    if (u.id === ctx.u.id) throw CC.galat('VALIDATION', 'Tidak dapat menghapus akun sendiri.');
    db.update('Pengguna', u.id, { status: 'Nonaktif', sesi_mulai: String(CC.env.now().getTime()) });
    U.log(ctx, 'NONAKTIF_PENGGUNA', 'Pengguna:' + u.id, u.nama);
    ctx.pesan = 'Akun dinonaktifkan.';
    return true;
  });

  /* =========================== LOKASI ABSEN =========================== */
  CC.aksi('lokasi.list', { roles: [R.SA, R.KY, R.KS] }, function (ctx, p) {
    var idL = U.lingkup(ctx, p.id_lembaga);
    return CC.env.db.all('Lokasi_Lembaga').filter(function (t) { return !idL || t.id_lembaga === idL; })
      .map(function (t) { return Object.assign({}, t, { nama_lembaga: U.singkatLembaga(t.id_lembaga) }); });
  });
  CC.aksi('lokasi.simpan', { roles: [R.SA], tulis: true }, function (ctx, p) {
    U.wajib(p, ['id_lembaga:Lembaga', 'nama_titik:Nama titik', 'latitude:Latitude', 'longitude:Longitude', 'radius_m:Radius']);
    var la = Number(p.latitude), lo = Number(p.longitude), rd = Math.round(Number(p.radius_m));
    if (isNaN(la) || la < -90 || la > 90) throw CC.galat('VALIDATION', 'Latitude tidak valid.', { latitude: '-90 s/d 90' });
    if (isNaN(lo) || lo < -180 || lo > 180) throw CC.galat('VALIDATION', 'Longitude tidak valid.', { longitude: '-180 s/d 180' });
    if (!(rd >= 10 && rd <= 2000)) throw CC.galat('VALIDATION', 'Radius 10–2000 meter.', { radius_m: '10–2000 meter' });
    if (!U.lembaga(p.id_lembaga)) throw CC.galat('VALIDATION', 'Lembaga tidak valid.');
    var db = CC.env.db, d = { id_lembaga: p.id_lembaga, nama_titik: U.str(p.nama_titik, 80), latitude: la, longitude: lo, radius_m: rd, aktif: p.aktif === 'TIDAK' ? 'TIDAK' : 'YA' };
    if (p.id) db.update('Lokasi_Lembaga', p.id, d); else { d.id = U.id('LOK'); db.insert('Lokasi_Lembaga', [d]); }
    U.log(ctx, 'SIMPAN_LOKASI', 'Lokasi:' + (p.id || d.id), d.nama_titik + ' r=' + rd + 'm', d.id_lembaga);
    ctx.pesan = 'Titik lokasi tersimpan.';
    return p.id || d.id;
  });
  CC.aksi('lokasi.hapus', { roles: [R.SA], tulis: true }, function (ctx, p) {
    var t = CC.env.db.get('Lokasi_Lembaga', p.id);
    if (!t) throw CC.galat('NOT_FOUND', 'Titik tidak ditemukan.');
    CC.env.db.remove('Lokasi_Lembaga', t.id);
    U.log(ctx, 'HAPUS_LOKASI', 'Lokasi:' + t.id, t.nama_titik, t.id_lembaga);
    ctx.pesan = 'Titik lokasi dihapus.';
    return true;
  });

  /* =========================== BERKAS (bukti, foto, PDF) — akses via RBAC =========================== */
  var PETA_BERKAS = {
    keu: { t: 'Keuangan_Lembaga', f: 'link_bukti', l: 'id_lembaga' },
    kas: { t: 'Keuangan_Yayasan', f: 'link_bukti', yayasan: true },
    mutasi: { t: 'Mutasi_Dana', f: 'link_bukti', l: 'id_lembaga' },
    absen: { t: 'Absensi', f: 'foto', l: 'id_lembaga', guru: 'id_guru' },
    sk: { t: 'SK_Pengangkatan', f: 'link_pdf', l: 'id_lembaga', guru: 'id_guru' },
    sm: { t: 'Surat_Mengajar', f: 'link_pdf', l: 'id_lembaga', guru: 'id_guru' }
  };
  CC.aksi('berkas.lihat', {}, function (ctx, p) {
    var m = PETA_BERKAS[p.jenis];
    if (!m) throw CC.galat('VALIDATION', 'Jenis berkas tidak dikenal.');
    var r = CC.env.db.get(m.t, p.id);
    if (!r || !r[m.f]) throw CC.galat('NOT_FOUND', 'Berkas tidak ditemukan.');
    if (m.yayasan && !U.yayasan(ctx)) throw CC.galat('FORBIDDEN', 'Berkas kas yayasan hanya untuk pengurus yayasan.');
    if (ctx.peran === R.GR) {
      if (!m.guru || r[m.guru] !== ctx.idGuru) throw CC.galat('FORBIDDEN', 'Berkas ini bukan milik Anda.');
    } else if (m.l) U.cekLembaga(ctx, r[m.l]);
    return CC.env.berkas.ambil(U.fileId(r[m.f]));
  });
}
