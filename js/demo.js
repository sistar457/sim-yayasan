/* =====================================================================
 * demo.js — SERVER TIRUAN di peramban (MODE DEMO)
 * Aktif otomatis bila GAS_API_URL di config.js belum diisi.
 * Menjalankan LOGIKA YANG SAMA dengan backend (logika-*.js disalin dari
 * .gs oleh build.ps1) di atas adaptor localStorage. Kontrak respons
 * identik dengan doPost: batch, _sesudah, tokenBaru, nq, ms, v.
 * Tidak ada data yang keluar dari peramban ini.
 * ===================================================================== */
(function () {
  var K_DB = 'yth_demo_db', K_PROP = 'yth_demo_prop', K_BERKAS = 'yth_demo_berkas_', VERSI = '1.0.0-demo';
  var CC = { A: {} };
  logikaInti_(CC); logikaModul_(CC); logikaNotif_(CC);

  /* ---------------- Basis data di memori + localStorage ---------------- */
  var T = {}, IDX = {}, jurnal = null, dalamKunci = 0, nq = 0, tSimpan = null;
  try { T = JSON.parse(localStorage.getItem(K_DB) || '{}') || {}; } catch (e) { T = {}; }
  Object.keys(SKEMA).forEach(function (t) { if (!Array.isArray(T[t])) T[t] = []; });
  function tab(t) { if (!T[t]) T[t] = []; return T[t]; }
  function idx(t) { if (!IDX[t]) { var m = {}; tab(t).forEach(function (r, i) { m[r.id] = i; }); IDX[t] = m; } return IDX[t]; }
  function simpanNanti() {
    clearTimeout(tSimpan);
    tSimpan = setTimeout(function () {
      try { localStorage.setItem(K_DB, JSON.stringify(T)); }
      catch (e) {   // kuota penuh → pangkas tabel log/antrean lama
        ['Log_Aktivitas', 'AntrianNotif', 'Notifikasi'].forEach(function (t) { T[t] = T[t].slice(-300); IDX[t] = null; });
        try { localStorage.setItem(K_DB, JSON.stringify(T)); } catch (x) { }
      }
    }, 250);
  }
  var db = {
    all: function (t) { return tab(t).slice(); },
    get: function (t, id) { if (id === '' || id == null) return null; var i = idx(t)[id]; return i === undefined ? null : tab(t)[i]; },
    insert: function (t, rows) {
      var kol = SKEMA[t] || [];
      rows.forEach(function (r) {
        kol.forEach(function (k) { if (r[k] === undefined || r[k] === null) r[k] = ''; });
        tab(t).push(r); IDX[t] = null; if (jurnal) jurnal.push(['ins', t, r]);
      });
    },
    update: function (t, id, patch) {
      var r = db.get(t, id); if (!r) throw new Error('Baris ' + id + ' tidak ada di ' + t + '.');
      if (jurnal) jurnal.push(['upd', t, r, Object.assign({}, r)]);
      Object.keys(patch).forEach(function (k) { r[k] = patch[k]; });
    },
    remove: function (t, id) {
      var i = idx(t)[id]; if (i === undefined) return;
      var r = tab(t)[i]; tab(t).splice(i, 1); IDX[t] = null; if (jurnal) jurnal.push(['del', t, r, i]);
    }
  };
  /** Kunci = transaksi: galat di tengah jalan → semua perubahan dibatalkan (setara rollback _PEND di server). */
  function kunci(fn) {
    if (dalamKunci) return fn();
    dalamKunci = 1; jurnal = [];
    try { var r = fn(); jurnal = null; simpanNanti(); return r; }
    catch (e) {
      jurnal.reverse().forEach(function (j) {
        if (j[0] === 'ins') { var a = tab(j[1]), i = a.indexOf(j[2]); if (i >= 0) a.splice(i, 1); }
        else if (j[0] === 'upd') { Object.keys(j[2]).forEach(function (k) { delete j[2][k]; }); Object.assign(j[2], j[3]); }
        else tab(j[1]).splice(j[3], 0, j[2]);
        IDX[j[1]] = null;
      });
      jurnal = null; throw e;
    } finally { dalamKunci = 0; }
  }

  /* ---------------- Properti & cache ---------------- */
  var P = {}; try { P = JSON.parse(localStorage.getItem(K_PROP) || '{}') || {}; } catch (e) { P = {}; }
  function setProp(k, v) { if (v) P[k] = String(v); else delete P[k]; try { localStorage.setItem(K_PROP, JSON.stringify(P)); } catch (e) { } }
  var C = {};
  var cache = {
    get: function (k) { var c = C[k]; return c && c.x > Date.now() ? c.v : null; },
    put: function (k, v, ttl) { C[k] = { v: String(v), x: Date.now() + (ttl || 600) * 1000 }; },
    remove: function (k) { delete C[k]; }
  };

  /* ---------------- Keamanan tiruan (cukup untuk demo lokal) ---------------- */
  function hash(s) { var h1 = 0x811c9dc5, h2 = 5381; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619) >>> 0; h2 = ((h2 << 5) + h2 + c) >>> 0; } return h1.toString(36) + h2.toString(36); }
  if (!P.SESSION_SECRET) setProp('SESSION_SECRET', uuid() + uuid());
  function b64(s) { return btoa(unescape(encodeURIComponent(s))).replace(/=+$/, ''); }
  function unb64(s) { return decodeURIComponent(escape(atob(s))); }
  function uuid() { return (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); })); }

  /* ---------------- Berkas (data URL di localStorage, cadangan di memori) ---------------- */
  var BERKAS = {};
  function simpanBerkas(b) {
    var id = 'DEMO' + uuid().replace(/-/g, ''), o = { nama: b.nama, mime: b.mime, data: String(b.data).replace(/^data:[^,]+,/, '') };
    BERKAS[id] = o; try { localStorage.setItem(K_BERKAS + id, JSON.stringify(o)); } catch (e) { }
    return { id: id, url: 'demo://berkas/' + id };
  }
  function ambilBerkas(id) {
    var o = BERKAS[id]; if (!o) try { o = JSON.parse(localStorage.getItem(K_BERKAS + id) || 'null'); } catch (e) { o = null; }
    if (o) return o;
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#F6FAF8"/><rect x="40" y="40" width="520" height="720" rx="24" fill="#fff" stroke="#D5E3DC"/>' +
      '<text x="300" y="130" font-family="Arial" font-size="30" font-weight="bold" fill="#0F5C3A" text-anchor="middle">BUKTI CONTOH</text><text x="300" y="175" font-family="Arial" font-size="18" fill="#5F706A" text-anchor="middle">Data contoh mode demo</text>' +
      [0, 1, 2, 3, 4, 5].map(function (i) { return '<rect x="90" y="' + (240 + i * 60) + '" width="' + (420 - i * 30) + '" height="18" rx="9" fill="#E8F1EC"/>'; }).join('') + '</svg>';
    return { nama: 'bukti-contoh.svg', mime: 'image/svg+xml', data: btoa(svg) };
  }

  /* ---------------- Surat (pratinjau HTML siap cetak, setara PDF Google Docs) ---------------- */
  function renderSurat(jenis, d, nama) {
    var e = CC.u.esc || function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var v = function (k) { return e(d[k] == null ? '' : d[k]); }, SK = jenis === 'SK', logo = CC.u.set('logo_url') || (location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '') + 'img/logo.png');
    var baris = function (rows) { return '<table class="isi">' + rows.map(function (r) { return '<tr><td style="width:150px">' + r[0] + '</td><td>: ' + r[1] + '</td></tr>'; }).join('') + '</table>'; };
    var kustom = Object.keys(d).filter(function (k) { return CC.KUNCI_SISTEM_SURAT.indexOf(k) < 0 && d[k] !== '' && typeof d[k] !== 'object'; });
    var html = '<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>' + e(nama) + '</title><style>body{font:11pt Arial,sans-serif;max-width:720px;margin:24px auto;padding:0 36px;color:#000}.kop{display:flex;gap:16px;align-items:center;border-bottom:3px double #0F5C3A;padding-bottom:10px}' +
      '.kop img{width:70px;height:70px;object-fit:contain}.kop div{flex:1;text-align:center}.kop b{display:block;font-size:15pt;color:#0F5C3A}.c{text-align:center}.j{text-align:justify}table.isi{margin:6px 0 6px 20px}table.isi td{padding:2px 6px;vertical-align:top}' +
      '.ttd{display:flex;justify-content:space-between;margin-top:24px}.ttd div{width:46%;text-align:center;white-space:pre-line}.ver{display:flex;gap:12px;margin-top:28px;font-size:8pt;color:#5F706A;border-top:1px solid #ddd;padding-top:10px}.qr{width:70px;height:70px;border:2px solid #0F5C3A;display:grid;place-items:center;font-weight:bold;color:#0F5C3A}' +
      '.demo{background:#FFF7E6;border:1px solid #F3C66B;padding:8px 12px;border-radius:8px;font-size:9pt;margin-bottom:14px}@media print{.demo{display:none}}</style></head><body>' +
      '<div class="demo">Pratinjau MODE DEMO — di server asli surat diterbitkan sebagai PDF dari template Google Docs. Tekan Ctrl+P untuk mencetak.</div>' +
      '<div class="kop"><img src="' + e(logo) + '" alt=""><div><b>' + v('NAMA_YAYASAN').toUpperCase() + '</b>' + (SK ? '' : '<strong style="font-size:13pt">' + v('LEMBAGA') + '</strong><br>') + '<small>' + v('ALAMAT_YAYASAN') + '</small></div></div>';
    if (SK) html += '<p class="c" style="margin-top:14px"><b style="font-size:13pt">SURAT KEPUTUSAN</b><br><b>KETUA ' + v('NAMA_YAYASAN').toUpperCase() + '</b><br>Nomor: ' + v('NOMOR') + '</p><p class="c"><b>TENTANG<br>PENGANGKATAN ' + v('JABATAN').toUpperCase() + ' PADA ' + v('LEMBAGA') + '</b></p>' +
      '<p class="j">Menimbang&nbsp; : bahwa untuk kelancaran kegiatan pendidikan pada ' + v('LEMBAGA') + ' dipandang perlu mengangkat tenaga pendidik/kependidikan yang memenuhi syarat;</p><p class="j">Mengingat&nbsp;&nbsp; : Anggaran Dasar dan Anggaran Rumah Tangga ' + v('NAMA_YAYASAN') + ' serta peraturan perundang-undangan yang berlaku;</p>' +
      '<p class="c"><b>MEMUTUSKAN</b></p><p>Menetapkan : Mengangkat Saudara/i:</p>' + baris([['Nama', v('NAMA_GURU')], ['NIP / NUPTK', v('NIP')], ['Jenis Kelamin', v('JENIS_KELAMIN')], ['Pendidikan', v('PENDIDIKAN')], ['Jabatan', v('JABATAN')], ['Unit Kerja', v('LEMBAGA')], ['Terhitung Mulai', v('TGL_BERLAKU')], ['Berlaku Sampai', v('TGL_BERAKHIR')]].concat(kustom.map(function (k) { return [e(k.replace(/_/g, ' ').toLowerCase()), v(k)]; }))) +
      '<p><b>Dengan ketentuan:</b></p><p class="j">1. Yang bersangkutan melaksanakan tugas dengan penuh tanggung jawab sesuai ketentuan yayasan dan lembaga.<br>2. Segala hak dan kewajiban diatur sesuai peraturan yang berlaku di ' + v('NAMA_YAYASAN') + '.<br>3. Keputusan ini berlaku sejak tanggal ditetapkan, dengan ketentuan akan ditinjau kembali apabila terdapat kekeliruan.</p>' +
      '<div class="ttd"><div></div><div>Ditetapkan di ' + v('KOTA') + '\nPada tanggal ' + v('TANGGAL') + '\nKetua Yayasan,\n\n\n\n<b>' + (v('KETUA_YAYASAN') || '(........................)') + '</b></div></div>';
    else html += '<p class="c" style="margin-top:14px"><b style="font-size:13pt;text-decoration:underline">SURAT KETERANGAN MENGAJAR</b><br>Nomor: ' + v('NOMOR') + '</p><p class="j">Yang bertanda tangan di bawah ini, Kepala ' + v('LEMBAGA') + ', menerangkan bahwa:</p>' +
      baris([['Nama', v('NAMA_GURU')], ['NIP / NUPTK', v('NIP')], ['Jabatan', v('JABATAN')], ['Mata Pelajaran', v('MAPEL')], ['Kelas', v('KELAS')], ['Beban Mengajar', v('JAM_PER_MINGGU') + ' jam per minggu'], ['Tahun Ajaran', v('TAHUN_AJARAN')]].concat(kustom.map(function (k) { return [e(k.replace(/_/g, ' ').toLowerCase()), v(k)]; }))) +
      '<p class="j">adalah benar guru yang bertugas mengajar di ' + v('LEMBAGA') + ' pada Tahun Ajaran ' + v('TAHUN_AJARAN') + '. Surat keterangan ini berlaku sampai ' + v('TGL_BERAKHIR') + '. Demikian surat keterangan ini dibuat untuk dipergunakan sebagaimana mestinya.</p>' +
      '<div class="ttd"><div>Mengetahui,\nKetua Yayasan\n\n\n\n<b>' + (v('KETUA_YAYASAN') || '(........................)') + '</b></div><div>' + v('KOTA') + ', ' + v('TANGGAL') + '\nKepala ' + v('LEMBAGA') + '\n\n\n\n<b>' + (v('KEPALA_SEKOLAH') || '(........................)') + '</b></div></div>';
    html += '<div class="ver"><div class="qr">QR</div><div>Dokumen ini diterbitkan melalui Sistem Manajemen ' + v('NAMA_YAYASAN') + '. Keaslian dapat dicek di halaman verifikasi dengan memindai QR atau membuka:<br>' + v('URL_VERIFIKASI') + '<br>Kode verifikasi: <b>' + v('KODE_VERIFIKASI') + '</b></div></div></body></html>';
    return simpanBerkas({ nama: nama + '.html', mime: 'text/html', data: btoa(unescape(encodeURIComponent(html))) });
  }

  /* ---------------- Notifikasi tiruan (tidak ada yang benar-benar terkirim) ---------------- */
  var notif = {
    waBanyak: function (list) { return list.map(function () { return { ok: true, respon: 'OK (simulasi demo)' }; }); },
    email: function () { return true; },
    kuotaEmail: function () { return 100; },
    fonnte: function (path, p) {
      if (!P.FONNTE_TOKEN) return { status: false, reason: 'Token Fonnte belum diisi.' };
      if (path === '/device') return { status: true, device: '62812xxxx (simulasi)', device_status: 'connect', package: 'Demo', quota: 'tak terbatas', expired: '-' };
      if (path === '/validate') { var t = String(p.target || '').split(','); return { status: true, registered: t.filter(function (n) { return Number(n.slice(-1)) % 5 !== 0; }), not_registered: t.filter(function (n) { return Number(n.slice(-1)) % 5 === 0; }) }; }
      return { status: true };
    }
  };

  CC.env = {
    db: db, now: function () { return new Date(); }, uuid: uuid,
    hashPass: function (p, s) { var h = String(p); for (var i = 0; i < 50; i++) h = hash(h + s); return h; },
    signToken: function (p) { var b = b64(JSON.stringify(p)); return b + '.' + hash(b + P.SESSION_SECRET); },
    verifyToken: function (t) {
      try { var x = String(t || '').split('.'); if (x.length !== 2 || hash(x[0] + P.SESSION_SECRET) !== x[1]) return null; var p = JSON.parse(unb64(x[0])); return p.x > Date.now() ? p : null; }
      catch (e) { return null; }
    },
    lock: kunci, cache: cache,
    prop: function (k) { return P[k] || ''; }, setProp: setProp,
    berkas: { simpan: function (b) { return simpanBerkas(b); }, ambil: ambilBerkas, simpanLogo: function (b) { return { id: 'DEMO_LOGO_' + uuid().replace(/-/g, ''), url: 'data:' + b.mime + ';base64,' + b.data }; } },
    surat: {
      render: renderSurat,
      pindai: function () { return CC.KUNCI_SISTEM_SURAT.map(function (k) { return { kunci: k }; }); },
      buatTemplate: function (j) { return 'DEMO_TPL_' + j + '_' + uuid().replace(/-/g, ''); },
      cekTemplate: function () { return true; }
    },
    notif: notif,
    impor: { buka: function () { var e = new Error('Mode demo tidak bisa membaca Google Spreadsheet. Gunakan tab "Tempel dari Excel".'); e.code = 'VALIDATION'; throw e; } },
    kolom: function (s) { return SKEMA[s] || []; },
    antreBaru: function (n) { nq += n; },
    pasangTrigger: function () { return true; },
    info: function () { return { versi: VERSI, trigger: true, demo: true }; },
    logError: function (a, e) { console.error('[demo] ' + a, e); }
  };

  /* ---------------- Data awal ---------------- */
  function seed() {
    kunci(function () {
      var U = CC.u, w = U.wib().iso, url = location.href.replace(/[#?].*$/, '');
      Object.keys(CC.SETTING_BAWAAN).forEach(function (k) { if (!db.get('Pengaturan', k)) db.insert('Pengaturan', [{ id: k, nilai: CC.SETTING_BAWAAN[k], keterangan: '' }]); });
      if (!U.set('app_url')) U.setSimpan('app_url', url);
      if (!U.set('url_verifikasi')) U.setSimpan('url_verifikasi', url);
      if (!U.set('ketua_yayasan')) U.setSimpan('ketua_yayasan', 'KH. Ahmad Fauzi');
      if (!U.set('tpl_sk_id')) U.setSimpan('tpl_sk_id', CC.env.surat.buatTemplate('SK'));
      if (!U.set('tpl_sm_id')) U.setSimpan('tpl_sm_id', CC.env.surat.buatTemplate('SM'));
      if (!db.all('Lembaga').length) {
        [['PAUD TARBIYATUL HUDA', 'PAUD', 'PAUD'], ['MI TARBIYATUL HUDA', 'MI 1', 'MI'], ['MI TARBIYATUL HUDA 2', 'MI 2', 'MI'], ['SMP ISLAM TARBIYATUL HUDA', 'SMP', 'SMP'], ['MDT TARBIYATUL HUDA', 'MDT', 'Madrasah Diniyah']]
          .forEach(function (x, i) { db.insert('Lembaga', [{ id: 'LBG0' + (i + 1), nama: x[0], singkatan: x[1], jenjang: x[2], kepala: '', alamat: 'Pamijahan, Bogor', telepon: '', email: '', folder_id: '', aktif: 'YA', dibuat: w }]); });
      }
      if (!db.all('Pengguna').some(function (u) { return u.peran === 'superadmin'; })) {
        var salt = uuid();
        db.insert('Pengguna', [{ id: 'USR0001', nama: 'Sekretaris Yayasan', email: 'admin@contoh.id', wa: '081234500000', peran: 'superadmin', id_lembaga: '', id_guru: '', status: 'Aktif',
          pass_hash: CC.env.hashPass('Contoh123', salt), pass_salt: salt, wajib_ganti: '', foto: '', login_terakhir: '', sesi_mulai: '', dibuat: w }]);
      }
      isiDataContoh_(CC);
      U.setSimpan('mode_demo', 'YA');
    });
    try { localStorage.setItem(K_DB, JSON.stringify(T)); } catch (e) { }
  }
  if (!db.all('Pengguna').length) seed();

  /* ---------------- Pintu masuk (setara doPost) ---------------- */
  function jalankan(req) { return CC.handle({ action: req.action, token: req.token, payload: JSON.parse(JSON.stringify(req.payload || {})) }); }
  function post(req) {
    var t0 = Date.now(), res;
    nq = 0;
    try {
      if (req.action === 'batch') {
        res = { ok: true, data: ((req.payload && req.payload.calls) || []).slice(0, 10).map(function (c) {
          var a = CC.A[c.action]; if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: 'Batch hanya untuk aksi baca.' } };
          return jalankan({ action: c.action, token: req.token, payload: c.payload });
        }) };
      } else {
        var p = Object.assign({}, req.payload || {}), sesudah = p._sesudah; delete p._sesudah;
        res = jalankan({ action: req.action, token: req.token, payload: p });
        if (res.ok && sesudah) {
          var tok = res.tokenBaru || (res.data && res.data.token) || req.token;
          res.sesudah = sesudah.slice(0, 6).map(function (c) { var a = CC.A[c[0]]; return !a || a.tulis ? { ok: false, error: { code: 'VALIDATION', message: '_sesudah hanya untuk aksi baca.' } } : jalankan({ action: c[0], token: tok, payload: c[1] }); });
        }
      }
    } catch (e) { res = { ok: false, error: { code: 'SERVER', message: 'Kesalahan demo: ' + e.message } }; }
    res = JSON.parse(JSON.stringify(res));                         // putus referensi ke "database"
    res.ms = Date.now() - t0; res.v = VERSI; if (nq) res.nq = nq;
    return new Promise(function (ok) { setTimeout(function () { ok(res); }, 25 + Math.random() * 35); });   // latensi kecil agar terasa nyata
  }

  window.DemoServer = {
    post: post,
    /** Hapus semua data demo dan mulai ulang dari data contoh. */
    reset: function () {
      Object.keys(localStorage).forEach(function (k) { if (k.indexOf('yth_') === 0) localStorage.removeItem(k); });
      try { sessionStorage.clear(); } catch (e) { }
      location.hash = '#/login'; location.reload();
    }
  };
})();
