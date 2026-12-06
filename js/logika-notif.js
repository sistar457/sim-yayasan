/* SALINAN OTOMATIS dari backend/Logika_Notif.gs oleh build.ps1 - JANGAN DIUBAH DI SINI. */
/* =====================================================================
 * Logika_Notif.gs — LOGIKA MURNI Notifikasi WA (Fonnte) + Email + CRM Kontak
 * Identik dengan frontend/js/logika-notif.js. Pengiriman nyata lewat
 * CC.env.notif.waBanyak / email / fonnte (adaptor server), tidak di sini.
 * Prinsip: aksi hanya MENULIS ANTREAN; pengiriman oleh pemicu 1 menit
 * atau panggilan 'notif.kuras' diam-diam dari klien.
 * ===================================================================== */

function logikaNotif_(CC) {
  var R = CC.R, U = CC.u;
  function db() { return CC.env.db; }

  /* ---------------- Registry kejadian ---------------- */
  CC.NOTIF_EVENTS = {
    AKUN_DIBUAT: { label: 'Akun pengguna dibuat (kirim sandi awal)', wa: true, email: true, subjek: 'Akun {institusi} Anda',
      pesan: 'Assalamu\'alaikum {nama},\nAkun aplikasi *{institusi}* telah dibuat.\nPeran: *{peran}*\nEmail: *{email}*\nSandi awal: *{sandi}*\nMasuk: {link}\nSegera ganti sandi setelah masuk.' },
    RESET_SANDI: { label: 'Sandi direset oleh Super Admin', wa: true, email: true, subjek: 'Kata Sandi Baru',
      pesan: 'Assalamu\'alaikum {nama},\nKata sandi akun Anda direset.\nEmail: *{email}*\nSandi baru: *{sandi}*\nMasuk: {link}' },
    SURAT_TERBIT: { label: 'SK / Surat Mengajar terbit (ke guru)', wa: true, email: true, subjek: '{jenis} Telah Terbit',
      pesan: 'Assalamu\'alaikum {nama},\n*{jenis}* Anda telah terbit dengan nomor *{nomor}*.\nUnduh di menu SK & Surat: {link}\n— {institusi}' },
    KEUANGAN_PERBAIKAN: { label: 'Bukti transaksi perlu diperbaiki (ke pengunggah)', wa: true, email: true, subjek: 'Transaksi Perlu Diperbaiki',
      pesan: 'Assalamu\'alaikum {nama},\nTransaksi *{keterangan}* ({nominal}, {tanggal}) di {lembaga} perlu diperbaiki.\nCatatan auditor: _{catatan}_\nPerbaiki di: {link}\n— {institusi}' },
    SETORAN_DIKONFIRMASI: { label: 'Setoran ke yayasan dikonfirmasi/ditolak', wa: true, email: false, subjek: 'Status Setoran',
      pesan: 'Assalamu\'alaikum {nama},\nSetoran {nominal} ke yayasan *{status}*.\n{catatan}\n— {institusi}' },
    PENCAIRAN_DANA: { label: 'Dana yayasan dicairkan ke lembaga', wa: true, email: false, subjek: 'Pencairan Dana Yayasan',
      pesan: 'Assalamu\'alaikum {nama},\nDana yayasan sebesar *{nominal}* telah dicairkan ke {lembaga}.\nKeperluan: {keperluan}\n— {institusi}' }
  };

  function waAktif() { return U.set('NOTIF_WA_AKTIF') === 'YA' && !!CC.env.prop('FONNTE_TOKEN'); }
  function emailAktif() { return U.set('NOTIF_EMAIL_AKTIF') === 'YA'; }
  CC.matriksNotif = function () {
    var simpan = U.json(U.set('NOTIF_MATRIKS'), {}) || {}, out = {};
    Object.keys(CC.NOTIF_EVENTS).forEach(function (k) {
      var d = CC.NOTIF_EVENTS[k], s = simpan[k] || {};
      out[k] = { kode: k, label: d.label, wa: s.wa !== undefined ? !!s.wa : d.wa, email: s.email !== undefined ? !!s.email : d.email,
        subjek: s.subjek || d.subjek, pesan: s.pesan || d.pesan, subjekDefault: d.subjek, pesanDefault: d.pesan };
    });
    return out;
  };
  function baris(kanal, tujuan, nama, subjek, pesan, event, refId, blastId) {
    return { id: '', kanal: kanal, tujuan: tujuan, nama_penerima: nama || '', subjek: subjek || '', pesan: pesan, event: event || '', ref_id: refId || '',
      blast_id: blastId || '', status: 'Antri', percobaan: 0, respon: '', dibuat: U.wib().iso, dikirim: '' };
  }
  function tulisAntrian(rows) {
    rows.forEach(function (r, i) { r.id = U.id('ANT') + i; });
    db().insert('AntrianNotif', rows);
    if (CC.env.antreBaru) CC.env.antreBaru(rows.length);
  }

  /** Satu-satunya pintu notifikasi otomatis. Tidak pernah melempar galat ke pemanggil. */
  CC.kirimNotif = function (event, penerima, vars, refId) { return CC.kirimNotifBatch(event, [{ penerima: penerima, vars: vars, refId: refId }]); };
  CC.kirimNotifBatch = function (event, daftar) {
    try {
      var waOn = waAktif(), emOn = emailAktif();
      if (!waOn && !emOn) return 0;
      var m = CC.matriksNotif()[event];
      if (!m || (!m.wa && !m.email)) return 0;
      var dasar = { institusi: U.set('nama_yayasan'), link: U.set('app_url') }, rows = [];
      daftar.forEach(function (d) {
        var p = d.penerima || {}, v = Object.assign({}, dasar, { nama: p.nama || 'Bapak/Ibu' }, d.vars || {});
        if (waOn && m.wa && U.hpValid(p.hp)) rows.push(baris('WA', U.hp62(p.hp), p.nama, '', U.isiTemplate(m.pesan, v), event, d.refId, ''));
        if (emOn && m.email && U.emailValid(p.email)) rows.push(baris('EMAIL', String(p.email).trim(), p.nama, U.isiTemplate(m.subjek, v), U.isiTemplate(m.pesan, v), event, d.refId, ''));
      });
      if (rows.length) tulisAntrian(rows);
      return rows.length;
    } catch (e) { return 0; }
  };

  /* ---------------- Prosesor antrean (murni; pengiriman via adaptor) ---------------- */
  /** 3 fase: (kunci) ambil & tandai 'Kirim' → (tanpa kunci) kirim → (kunci) catat hasil. Tidak ada UrlFetch di dalam kunci. */
  CC.prosesAntrian = function (opsi) {
    opsi = opsi || {};
    var env = CC.env, hasil = { wa: 0, email: 0, gagal: 0 };
    var ambil = env.lock(function () {
      var batasMacet = U.wib(env.now().getTime() - 10 * 60e3).iso, blastAktif = {}, waEvent = [], email = [], perBlast = {};
      db().all('BlastWA').forEach(function (b) { if (b.status === 'Berjalan') blastAktif[b.id] = b; });
      var kuota = env.notif.kuotaEmail ? env.notif.kuotaEmail() : 50, maksEmail = Math.max(0, Math.min(40, kuota));
      db().all('AntrianNotif').forEach(function (r) {
        var siap = r.status === 'Antri' || (r.status === 'Kirim' && r.dikirim && r.dikirim < batasMacet);   // pulihkan yang macet
        if (!siap) return;
        if (r.blast_id) {
          if (!blastAktif[r.blast_id] || (opsi.blastId && r.blast_id !== opsi.blastId)) return;
          var b = perBlast[r.blast_id] = perBlast[r.blast_id] || [];
          if (b.length < (Number(blastAktif[r.blast_id].ukuran_batch) || 20)) b.push(r);
        } else if (!opsi.hanyaBlast) {
          if (r.kanal === 'WA' && waEvent.length < 30 && env.prop('FONNTE_TOKEN')) waEvent.push(r);
          if (r.kanal === 'EMAIL' && email.length < maksEmail) email.push(r);
        }
      });
      var semua = waEvent.concat(email); Object.keys(perBlast).forEach(function (k) { semua = semua.concat(perBlast[k]); });
      var w = U.wib().iso;
      semua.forEach(function (r) { db().update('AntrianNotif', r.id, { status: 'Kirim', dikirim: w }); });
      return { waEvent: waEvent, email: email, perBlast: perBlast, jeda: Object.keys(blastAktif).reduce(function (o, k) { o[k] = blastAktif[k].jeda; return o; }, {}) };
    });
    var catat = [], terkirimKe = [];
    var kirimWA = function (list, jeda) {
      if (!list.length) return;
      var res; try { res = env.notif.waBanyak(list.map(function (r) { return { target: r.tujuan, message: r.pesan }; }), jeda); } catch (e) { res = []; }
      list.forEach(function (r, i) { var x = res[i] || { ok: false, respon: 'Tidak ada respons' }; catat.push([r, x.ok, x.respon]); if (x.ok) { hasil.wa++; terkirimKe.push(r.tujuan); } });
    };
    kirimWA(ambil.waEvent, '2');
    Object.keys(ambil.perBlast).forEach(function (bid) { kirimWA(ambil.perBlast[bid], ambil.jeda[bid] || U.set('WA_JEDA_DETIK')); });
    ambil.email.forEach(function (r) {
      try { env.notif.email(r.tujuan, r.subjek, r.pesan, U.set('EMAIL_NAMA_PENGIRIM')); catat.push([r, true, 'OK']); hasil.email++; terkirimKe.push(r.tujuan); }
      catch (e) { catat.push([r, false, e.message]); }
    });
    if (!catat.length) return hasil;
    env.lock(function () {
      var w = U.wib().iso;
      catat.forEach(function (c) {
        var r = c[0], perc = (Number(r.percobaan) || 0) + 1;
        db().update('AntrianNotif', r.id, c[1] ? { status: 'Terkirim', respon: U.str(c[2], 120), dikirim: w, percobaan: perc }
          : { status: perc >= 3 ? 'Gagal' : 'Antri', respon: U.str(c[2], 120), percobaan: perc, dikirim: '' });
        if (!c[1]) hasil.gagal++;
      });
      Object.keys(ambil.perBlast).forEach(function (bid) {
        var rows = db().all('AntrianNotif').filter(function (r) { return r.blast_id === bid; });
        var t = 0, g = 0, sisa = 0;
        rows.forEach(function (r) { if (r.status === 'Terkirim') t++; else if (r.status === 'Gagal') g++; else if (r.status === 'Antri' || r.status === 'Kirim') sisa++; });
        db().update('BlastWA', bid, { terkirim: t, gagal: g, status: sisa ? 'Berjalan' : 'Selesai', selesai: sisa ? '' : w });
      });
      if (terkirimKe.length) CC.crmCatatKirim(terkirimKe);
    });
    return hasil;
  };

  /* ---------------- Konfigurasi ---------------- */
  CC.aksi('notif.config', { roles: [R.SA] }, function () {
    var m = CC.matriksNotif(), tok = CC.env.prop('FONNTE_TOKEN');
    return { waAktif: U.set('NOTIF_WA_AKTIF') === 'YA', emailAktif: emailAktif(), token: { ada: !!tok, samar: U.samarkan(tok) },
      batch: Number(U.set('WA_BATCH_DEFAULT')) || 20, jeda: U.set('WA_JEDA_DETIK'), deteksi: U.set('WA_DETEKSI_OTOMATIS') === 'YA',
      namaPengirim: U.set('EMAIL_NAMA_PENGIRIM'), appUrl: U.set('app_url'), kuotaEmail: CC.env.notif.kuotaEmail ? CC.env.notif.kuotaEmail() : null,
      matriks: Object.keys(m).map(function (k) { return m[k]; }), info: CC.env.info ? CC.env.info() : {} };
  });
  CC.aksi('notif.configSave', { roles: [R.SA], tulis: true, kunciSendiri: true }, function (ctx, p) {
    if (p.token === '__HAPUS__') CC.env.setProp('FONNTE_TOKEN', '');
    else if (p.token) CC.env.setProp('FONNTE_TOKEN', U.str(p.token, 200));
    if (p.waAktif && !CC.env.prop('FONNTE_TOKEN')) throw CC.galat('VALIDATION', 'Isi token Fonnte sebelum mengaktifkan WhatsApp.', { token: 'Token wajib.' });
    if ([10, 20, 50].indexOf(Number(p.batchDefault)) < 0) throw CC.galat('VALIDATION', 'Ukuran batch harus 10, 20, atau 50.');
    if (!/^\d{1,3}(-\d{1,3})?$/.test(String(p.jeda || ''))) throw CC.galat('VALIDATION', 'Jeda contoh: 5 atau 3-8.', { jeda: 'Format salah.' });
    CC.env.lock(function () {
      U.setSimpan('NOTIF_WA_AKTIF', p.waAktif ? 'YA' : 'TIDAK');
      U.setSimpan('NOTIF_EMAIL_AKTIF', p.emailAktif ? 'YA' : 'TIDAK');
      U.setSimpan('WA_BATCH_DEFAULT', String(p.batchDefault));
      U.setSimpan('WA_JEDA_DETIK', String(p.jeda));
      U.setSimpan('WA_DETEKSI_OTOMATIS', p.deteksiOtomatis ? 'YA' : 'TIDAK');
      U.setSimpan('EMAIL_NAMA_PENGIRIM', U.str(p.namaPengirim, 80) || U.set('nama_pendek'));
      if (p.appUrl) U.setSimpan('app_url', U.str(p.appUrl, 300));
      if (p.matriks) {
        var simpan = {};
        Object.keys(p.matriks).forEach(function (k) {
          var d = CC.NOTIF_EVENTS[k], s = p.matriks[k]; if (!d) return;
          var o = {};
          if (!!s.wa !== d.wa) o.wa = !!s.wa;
          if (!!s.email !== d.email) o.email = !!s.email;
          if (s.pesan && s.pesan !== d.pesan) o.pesan = U.str(s.pesan, 2000);
          if (s.subjek && s.subjek !== d.subjek) o.subjek = U.str(s.subjek, 150);
          if (Object.keys(o).length) simpan[k] = o;
        });
        U.setSimpan('NOTIF_MATRIKS', JSON.stringify(simpan));
      }
      U.log(ctx, 'UBAH_KONFIG_NOTIF', 'Notifikasi', 'WA ' + (p.waAktif ? 'aktif' : 'mati') + ', Email ' + (p.emailAktif ? 'aktif' : 'mati'));
    });
    if (CC.env.pasangTrigger) CC.env.pasangTrigger();
    ctx.pesan = 'Konfigurasi notifikasi tersimpan.';
    return CC.A['notif.config'].fn(ctx, {});
  });

  /* ---------------- Antrean ---------------- */
  CC.aksi('notif.queue', { roles: [R.SA] }, function (ctx, p) {
    var semua = db().all('AntrianNotif'), ring = { Antri: 0, Terkirim: 0, Gagal: 0, Batal: 0 };
    semua.forEach(function (r) { ring[r.status] = (ring[r.status] || 0) + 1; });
    var rows = semua.filter(function (r) { return (!p.status || r.status === p.status) && (!p.kanal || r.kanal === p.kanal) && (!p.blastId || r.blast_id === p.blastId); })
      .slice(-300).reverse().map(function (r) { return Object.assign({}, r, { pesan: U.str(r.pesan, 140) }); });
    return { rows: rows, ringkas: ring };
  });
  CC.aksi('notif.processNow', { roles: [R.SA], tulis: true, kunciSendiri: true }, function (ctx) { var h = CC.prosesAntrian({ paksa: true }); ctx.pesan = 'Diproses: ' + h.wa + ' WA, ' + h.email + ' email, ' + h.gagal + ' gagal.'; return h; });
  CC.aksi('notif.kuras', { tulis: true, kunciSendiri: true }, function () { return CC.prosesAntrian({}); });
  CC.aksi('notif.retry', { roles: [R.SA], tulis: true }, function (ctx, p) {
    var ids = p.ids ? [].concat(p.ids) : null, n = 0;
    db().all('AntrianNotif').forEach(function (r) { if (r.status === 'Gagal' && (!ids || ids.indexOf(r.id) >= 0)) { db().update('AntrianNotif', r.id, { status: 'Antri', percobaan: 0 }); n++; } });
    if (n && CC.env.antreBaru) CC.env.antreBaru(n);
    ctx.pesan = n + ' pesan dijadwalkan ulang.';
    return n;
  });

  /* ---------------- Uji & perangkat ---------------- */
  CC.aksi('wa.device', { roles: [R.SA] }, function () {
    var r = CC.env.notif.fonnte('/device', {});
    if (r && r.status === false) throw CC.galat('FONNTE', r.reason || 'Gagal membaca perangkat.');
    return r;
  });
  CC.aksi('wa.test', { roles: [R.SA] }, function (ctx, p) {
    if (!U.hpValid(p.nomor)) throw CC.galat('VALIDATION', 'Nomor WA tidak valid (contoh 0812xxxx).');
    var r = CC.env.notif.waBanyak([{ target: U.hp62(p.nomor), message: 'Tes notifikasi dari aplikasi ' + U.set('nama_yayasan') + ' ✅' }], '1')[0];
    if (!r.ok) throw CC.galat('FONNTE', 'Gagal: ' + r.respon);
    ctx.pesan = 'Pesan tes terkirim ke ' + U.hp08(p.nomor) + '.';
    return true;
  });
  CC.aksi('email.test', { roles: [R.SA] }, function (ctx, p) {
    if (!U.emailValid(p.email)) throw CC.galat('VALIDATION', 'Email tidak valid.');
    CC.env.notif.email(p.email, 'Tes Notifikasi ' + U.set('nama_pendek'), 'Email tes dari aplikasi *' + U.set('nama_yayasan') + '* berhasil ✅', U.set('EMAIL_NAMA_PENGIRIM'));
    ctx.pesan = 'Email tes terkirim ke ' + p.email + '.';
    return true;
  });
  CC.aksi('wa.validate', { roles: [R.SA], tulis: true, kunciSendiri: true }, function (ctx, p) {
    var nomor = []; [].concat(p.nomor || []).forEach(function (n) { var h = U.hp08(n); if (U.hpValid(h) && nomor.indexOf(h) < 0) nomor.push(h); });
    nomor = nomor.slice(0, 50);
    if (!nomor.length) return { hasil: {} };
    var r = CC.env.notif.fonnte('/validate', { target: nomor.map(U.hp62).join(','), countryCode: '62' });
    if (!r || r.status === false) throw CC.galat('FONNTE', (r && r.reason) || 'Fitur cek nomor tidak tersedia di paket Fonnte Anda.');
    var reg = [].concat(r.registered || []).map(U.hp08), hasil = {};
    nomor.forEach(function (n) { hasil[n] = reg.indexOf(n) >= 0 ? 'Terdaftar' : 'Tidak Terdaftar'; });
    CC.env.lock(function () {
      var w = U.wib().iso;
      db().all('CRM_Kontak').forEach(function (k) { var h = hasil[U.hp08(k.wa)]; if (h) db().update('CRM_Kontak', k.id, { status_wa: h, cek_wa: w }); });
    });
    return { hasil: hasil };
  });

  /* ---------------- Blast per batch ---------------- */
  CC.aksi('wa.audience', { roles: [R.SA] }, function (ctx, p) {
    if (!db().all('CRM_Kontak').length) CC.env.lock(function () { CC.crmSync(); });
    var rows = [], lihat = {}, ring = { total: 0, valid: 0, tidakValid: 0, ganda: 0, terdaftarWA: 0, tidakTerdaftarWA: 0, optOut: 0 };
    var tambah = function (o) {
      ring.total++;
      var h = U.hp08(o.hp); o.hp = h; o.valid = U.hpValid(h); o.ganda = !!(o.valid && lihat[h]);
      if (!o.valid) ring.tidakValid++; else if (o.ganda) ring.ganda++;
      if (o.optOut) ring.optOut++;
      if (o.statusWA === 'Terdaftar') ring.terdaftarWA++; else if (o.statusWA === 'Tidak Terdaftar') ring.tidakTerdaftarWA++;
      if (o.valid && !o.ganda && !o.optOut) ring.valid++;
      if (o.valid) lihat[h] = 1;
      rows.push(o);
    };
    if (p.sumber === 'manual') {
      String(p.manual || '').split(/\n+/).forEach(function (ln) { var x = ln.split('|'); if (x[0].trim()) tambah({ id: '', nama: U.str(x[1]) || 'Bapak/Ibu', hp: x[0].trim(), statusWA: '', optOut: false, vars: {} }); });
    } else {
      db().all('CRM_Kontak').filter(function (k) {
        return !k.tag_gabung && (!p.segmen || k.segmen === p.segmen) && (!p.id_lembaga || k.id_lembaga === p.id_lembaga) && (!p.tag || (',' + k.tag + ',').indexOf(',' + p.tag + ',') >= 0);
      }).forEach(function (k) { tambah({ id: k.id, nama: k.nama, hp: k.wa, statusWA: k.status_wa, optOut: k.opt_out === 'YA', vars: { lembaga: U.singkatLembaga(k.id_lembaga), segmen: k.segmen } }); });
    }
    return { rows: rows, ringkas: ring };
  });
  CC.aksi('wa.blastCreate', { roles: [R.SA], tulis: true }, function (ctx, p) {
    U.wajib(p, ['judul:Judul', 'pesan:Isi pesan']);
    var uk = Number(p.ukuranBatch);
    if ([10, 20, 50].indexOf(uk) < 0) throw CC.galat('VALIDATION', 'Ukuran batch harus 10, 20, atau 50.');
    if (!/^\d{1,3}(-\d{1,3})?$/.test(String(p.jeda || ''))) throw CC.galat('VALIDATION', 'Jeda contoh: 5 atau 3-8.');
    if (!CC.env.prop('FONNTE_TOKEN')) throw CC.galat('VALIDATION', 'Token Fonnte belum diisi (menu Konfigurasi).');
    var optOut = {}; db().all('CRM_Kontak').forEach(function (k) { if (k.opt_out === 'YA') optOut[U.hp08(k.wa)] = 1; });
    var lihat = {}, dibuang = 0, rowsQ = [], idB = U.id('BLW'), dasar = { institusi: U.set('nama_yayasan'), link: U.set('app_url') };
    [].concat(p.penerima || []).slice(0, 5000).forEach(function (x) {
      var h = U.hp08(x.hp);
      if (!U.hpValid(h) || lihat[h] || optOut[h]) { dibuang++; return; }
      lihat[h] = 1;
      rowsQ.push(baris('WA', U.hp62(h), x.nama, '', U.isiTemplate(p.pesan, Object.assign({}, dasar, x.vars || {}, { nama: x.nama || 'Bapak/Ibu' })), 'BLAST', '', idB));
    });
    if (!rowsQ.length) throw CC.galat('VALIDATION', 'Tidak ada penerima valid.');
    tulisAntrian(rowsQ);
    db().insert('BlastWA', [{ id: idB, judul: U.str(p.judul, 120), pesan: U.str(p.pesan, 2000), sasaran: U.str(p.sasaran, 120), total: rowsQ.length, terkirim: 0, gagal: 0,
      ukuran_batch: uk, jeda: String(p.jeda), status: 'Berjalan', dibuat_oleh: ctx.u.nama, tanggal: U.wib().iso, selesai: '' }]);
    U.log(ctx, 'BUAT_BLAST', 'Blast:' + idB, rowsQ.length + ' penerima · batch ' + uk);
    ctx.pesan = 'Blast dimulai: ' + rowsQ.length + ' penerima' + (dibuang ? ' (' + dibuang + ' dibuang: tidak valid/ganda/opt-out)' : '') + '.';
    return { id: idB, total: rowsQ.length, dibuang: dibuang };
  });
  CC.aksi('wa.blastList', { roles: [R.SA] }, function () {
    return db().all('BlastWA').slice(-100).reverse().map(function (b) {
      var sel = (Number(b.terkirim) || 0) + (Number(b.gagal) || 0);
      return Object.assign({}, b, { persen: b.total ? Math.round(sel / b.total * 100) : 0, sisa: Math.max(0, (Number(b.total) || 0) - sel) });
    });
  });
  CC.aksi('wa.blastProcess', { roles: [R.SA], tulis: true, kunciSendiri: true }, function (ctx, p) {
    var b = db().get('BlastWA', p.blastId);
    if (!b) throw CC.galat('NOT_FOUND', 'Blast tidak ditemukan.');
    if (b.status === 'Berjalan') CC.prosesAntrian({ paksa: true, blastId: b.id, hanyaBlast: true });
    return CC.A['wa.blastList'].fn(ctx, {}).filter(function (x) { return x.id === b.id; })[0];
  });
  CC.aksi('wa.blastStop', { roles: [R.SA], tulis: true }, function (ctx, p) {
    var b = db().get('BlastWA', p.blastId);
    if (!b) throw CC.galat('NOT_FOUND', 'Blast tidak ditemukan.');
    db().all('AntrianNotif').forEach(function (r) { if (r.blast_id === b.id && r.status === 'Antri') db().update('AntrianNotif', r.id, { status: 'Batal' }); });
    db().update('BlastWA', b.id, { status: 'Dihentikan', selesai: U.wib().iso });
    U.log(ctx, 'STOP_BLAST', 'Blast:' + b.id, b.judul);
    ctx.pesan = 'Blast dihentikan.';
    return true;
  });

  /* =========================== CRM KONTAK =========================== */
  CC.SUMBER_KONTAK = {
    guru: { tabel: 'Guru', segmen: function () { return 'Guru'; }, filter: function (r) { return r.status === 'Aktif'; } },
    pengguna: { tabel: 'Pengguna', segmen: function (r) { return r.peran === R.KS ? 'Kepala Sekolah' : r.peran === R.BL ? 'Bendahara Lembaga' : 'Pengurus Yayasan'; },
      filter: function (r) { return r.status === 'Aktif' && r.peran !== R.GR; } },
    lembaga: { tabel: 'Lembaga', segmen: function () { return 'Lembaga'; }, filter: function (r) { return r.aktif !== 'TIDAK'; }, hp: 'telepon' }
  };
  CC.crmSync = function () {
    var lama = db().all('CRM_Kontak'), idx = {}, baru = [], ubah = 0, w = U.wib().iso;
    lama.forEach(function (k) { idx[k.sumber + ':' + k.ref_id] = k; });
    Object.keys(CC.SUMBER_KONTAK).forEach(function (kode) {
      var s = CC.SUMBER_KONTAK[kode];
      db().all(s.tabel).filter(s.filter).forEach(function (r) {
        var hp = U.hp08(r[s.hp || 'wa']), email = String(r.email || '').trim().toLowerCase();
        if (!r.nama && !hp && !email) return;
        var idL = kode === 'lembaga' ? r.id : (r.id_lembaga || '');
        var info = JSON.stringify({ jabatan: r.jabatan || CC.LABEL_PERAN[r.peran] || r.jenjang || '' });
        var d = { nama: r.nama, email: email, wa: hp, segmen: s.segmen(r), id_lembaga: idL, email_valid: email ? (U.emailValid(email) ? 'YA' : 'TIDAK') : '', info: info, diperbarui: w };
        var ada = idx[kode + ':' + r.id];
        if (!ada) baru.push(Object.assign({ id: U.id('KTK') + baru.length, sumber: kode, ref_id: r.id, tag: '', tag_gabung: '', status_wa: '', cek_wa: '', opt_out: 'TIDAK', catatan: '', jumlah_pesan: 0, terakhir_dihubungi: '', dibuat: w }, d));
        else if (['nama', 'email', 'wa', 'segmen', 'id_lembaga', 'info'].some(function (f) { return String(ada[f]) !== String(d[f]); })) {
          if (U.hp08(ada.wa) !== hp) { d.status_wa = ''; d.cek_wa = ''; }
          db().update('CRM_Kontak', ada.id, d); ubah++;
        }
      });
    });
    if (baru.length) db().insert('CRM_Kontak', baru);
    U.setSimpan('CRM_SYNC_TERAKHIR', String(CC.env.now().getTime()));
    return { ditambah: baru.length, diperbarui: ubah, total: lama.length + baru.length };
  };
  CC.crmCatatKirim = function (tujuan) {
    var set = {}; tujuan.forEach(function (t) { var k = String(t).indexOf('@') > 0 ? String(t).toLowerCase() : U.hp08(t); set[k] = (set[k] || 0) + 1; });
    var w = U.wib().iso;
    db().all('CRM_Kontak').forEach(function (k) {
      var n = (set[U.hp08(k.wa)] || 0) + (set[String(k.email).toLowerCase()] || 0);
      if (n) db().update('CRM_Kontak', k.id, { jumlah_pesan: (Number(k.jumlah_pesan) || 0) + n, terakhir_dihubungi: w });
    });
  };
  function tandaiDuplikat(rows) {
    var hp = {}, em = {};
    rows.forEach(function (k) { if (k.wa) hp[k.wa] = (hp[k.wa] || 0) + 1; if (k.email) em[k.email] = (em[k.email] || 0) + 1; });
    rows.forEach(function (k) { k.duplikat = (k.wa && hp[k.wa] > 1) || (k.email && em[k.email] > 1); });
    return rows;
  }
  CC.aksi('crm.list', { roles: [R.SA, R.KY] }, function (ctx, p) {
    if (!db().all('CRM_Kontak').length) CC.env.lock(function () { CC.crmSync(); });
    var semua = tandaiDuplikat(db().all('CRM_Kontak').filter(function (k) { return !k.tag_gabung; }).map(function (k) { return Object.assign({}, k); }));
    var facet = { segmen: {}, status_wa: {} };
    semua.forEach(function (k) { facet.segmen[k.segmen] = (facet.segmen[k.segmen] || 0) + 1; var s = k.status_wa || 'Belum dicek'; facet.status_wa[s] = (facet.status_wa[s] || 0) + 1; });
    var q = String(p.cari || '').toLowerCase();
    var rows = semua.filter(function (k) {
      if (p.segmen && k.segmen !== p.segmen) return false;
      if (p.id_lembaga && k.id_lembaga !== p.id_lembaga) return false;
      if (p.statusWA === 'belum' ? k.status_wa : (p.statusWA && k.status_wa !== p.statusWA)) return false;
      if (p.emailValid && k.email_valid !== p.emailValid) return false;
      if (p.optOut && k.opt_out !== p.optOut) return false;
      if (p.tag && (',' + k.tag + ',').indexOf(',' + p.tag + ',') < 0) return false;
      if (p.duplikat && !k.duplikat) return false;
      if (p.masalah && !( !U.hpValid(k.wa) || k.email_valid === 'TIDAK' || k.duplikat)) return false;
      return !q || (k.nama + ' ' + k.email + ' ' + k.wa).toLowerCase().indexOf(q) >= 0;
    }).sort(function (a, b) { return a.nama < b.nama ? -1 : 1; });
    var per = Math.min(Number(p.per) || 50, 200), hal = Math.max(1, Number(p.halaman) || 1);
    return { rows: rows.slice((hal - 1) * per, hal * per).map(function (k) { k.nama_lembaga = k.id_lembaga ? U.singkatLembaga(k.id_lembaga) : ''; return k; }),
      total: rows.length, halaman: hal, per: per, facet: facet, sinkron: U.set('CRM_SYNC_TERAKHIR', '') };
  });
  CC.aksi('crm.stats', { roles: [R.SA, R.KY] }, function () {
    if (!db().all('CRM_Kontak').length) CC.env.lock(function () { CC.crmSync(); });
    var k = tandaiDuplikat(db().all('CRM_Kontak').filter(function (x) { return !x.tag_gabung; }).map(function (x) { return Object.assign({}, x); })), tujuh = U.wib(CC.env.now().getTime() - 7 * 86400e3).iso, tiga = U.wib(CC.env.now().getTime() - 30 * 86400e3).iso;
    return { total: k.length, wa_valid: k.filter(function (x) { return U.hpValid(x.wa); }).length, terdaftar: k.filter(function (x) { return x.status_wa === 'Terdaftar'; }).length,
      email_valid: k.filter(function (x) { return x.email_valid === 'YA'; }).length, belum_cek: k.filter(function (x) { return U.hpValid(x.wa) && !x.status_wa; }).length,
      opt_out: k.filter(function (x) { return x.opt_out === 'YA'; }).length, duplikat: k.filter(function (x) { return x.duplikat; }).length,
      tak_terhubung: k.filter(function (x) { return !U.hpValid(x.wa) && x.email_valid !== 'YA'; }).length,
      baru7: k.filter(function (x) { return x.dibuat >= tujuh; }).length, dihubungi30: k.filter(function (x) { return x.terakhir_dihubungi >= tiga; }).length };
  });
  CC.aksi('crm.sync', { roles: [R.SA], tulis: true }, function (ctx) {
    var h = CC.crmSync(); ctx.pesan = 'Sinkron CRM: +' + h.ditambah + ' baru, ' + h.diperbarui + ' diperbarui.'; return h;
  });
  CC.aksi('crm.detail', { roles: [R.SA, R.KY] }, function (ctx, p) {
    var k = db().get('CRM_Kontak', p.id);
    if (!k) throw CC.galat('NOT_FOUND', 'Kontak tidak ditemukan.');
    var hp = U.hp62(k.wa), em = String(k.email || '').toLowerCase();
    var pesan = db().all('AntrianNotif').filter(function (r) { return (hp && r.tujuan === hp) || (em && String(r.tujuan).toLowerCase() === em); }).slice(-50).reverse()
      .map(function (r) { return { tanggal: r.dikirim || r.dibuat, kanal: r.kanal, ringkasan: U.str(r.subjek || r.pesan, 120), status: r.status, event: r.event }; });
    var inter = db().all('CRM_Interaksi').filter(function (i) { return i.id_kontak === k.id; }).map(function (i) { return { tanggal: i.tanggal, kanal: i.kanal, ringkasan: i.ringkasan, status: 'Catatan', oleh: i.oleh }; });
    return { kontak: Object.assign({}, k, { nama_lembaga: U.singkatLembaga(k.id_lembaga) }), timeline: inter.concat(pesan).sort(function (a, b) { return a.tanggal < b.tanggal ? 1 : -1; }) };
  });
  CC.aksi('crm.save', { roles: [R.SA], tulis: true }, function (ctx, p) {
    var k = db().get('CRM_Kontak', p.id);
    if (!k) throw CC.galat('NOT_FOUND', 'Kontak tidak ditemukan.');
    var d = { tag: U.str(p.tag, 200).split(',').map(function (x) { return x.trim(); }).filter(String).join(','), catatan: U.str(p.catatan, 500), opt_out: p.optOut ? 'YA' : 'TIDAK' };
    if (p.wa !== undefined) { d.wa = U.hp08(p.wa); if (d.wa !== U.hp08(k.wa)) { d.status_wa = ''; d.cek_wa = ''; } }
    if (p.email !== undefined) { d.email = U.str(p.email).toLowerCase(); d.email_valid = d.email ? (U.emailValid(d.email) ? 'YA' : 'TIDAK') : ''; }
    if (p.nama) d.nama = U.str(p.nama, 100);
    db().update('CRM_Kontak', k.id, d);
    var src = CC.SUMBER_KONTAK[k.sumber];                       // tulis balik ke tabel sumber (satu sumber kebenaran)
    if (src && db().get(src.tabel, k.ref_id)) {
      var balik = {}; if (d.nama) balik.nama = k.sumber === 'lembaga' ? d.nama.toUpperCase() : d.nama;
      if (d.wa !== undefined) balik[src.hp || 'wa'] = d.wa;
      if (d.email !== undefined) balik.email = d.email;
      if (Object.keys(balik).length) db().update(src.tabel, k.ref_id, balik);
    }
    U.log(ctx, 'UBAH_KONTAK', 'Kontak:' + k.id, k.nama);
    ctx.pesan = 'Kontak tersimpan.';
    return true;
  });
  CC.aksi('crm.bulk', { roles: [R.SA], tulis: true }, function (ctx, p) {
    var ids = [].concat(p.ids || []), n = 0, nilai = U.str(p.nilai, 60);
    ids.forEach(function (id) {
      var k = db().get('CRM_Kontak', id); if (!k) return;
      var tags = String(k.tag || '').split(',').filter(String), d = null;
      if (p.aksi === 'tag' && nilai && tags.indexOf(nilai) < 0) d = { tag: tags.concat([nilai]).join(',') };
      else if (p.aksi === 'untag') d = { tag: tags.filter(function (t) { return t !== nilai; }).join(',') };
      else if (p.aksi === 'optout') d = { opt_out: 'YA' };
      else if (p.aksi === 'optin') d = { opt_out: 'TIDAK' };
      else if (p.aksi === 'hapusManual' && k.sumber === 'manual') { db().remove('CRM_Kontak', k.id); n++; return; }
      if (d) { db().update('CRM_Kontak', k.id, d); n++; }
    });
    U.log(ctx, 'CRM_MASSAL', 'Kontak', p.aksi + ' ' + n + ' kontak');
    ctx.pesan = n + ' kontak diperbarui.';
    return n;
  });
  CC.aksi('crm.interaksi', { roles: [R.SA], tulis: true }, function (ctx, p) {
    U.wajib(p, ['id:Kontak', 'ringkasan:Ringkasan']);
    if (!db().get('CRM_Kontak', p.id)) throw CC.galat('NOT_FOUND', 'Kontak tidak ditemukan.');
    db().insert('CRM_Interaksi', [{ id: U.id('INT'), id_kontak: p.id, kanal: ['Telepon', 'WA Manual', 'Kunjungan', 'Catatan'].indexOf(p.kanal) >= 0 ? p.kanal : 'Catatan', arah: 'Keluar', ringkasan: U.str(p.ringkasan, 500), ref_id: '', oleh: ctx.u.nama, tanggal: U.wib().iso }]);
    db().update('CRM_Kontak', p.id, { terakhir_dihubungi: U.wib().iso });
    ctx.pesan = 'Interaksi dicatat.';
    return true;
  });
  CC.aksi('crm.import', { roles: [R.SA], tulis: true }, function (ctx, p) {
    var ada = {}, baru = [], lewat = 0, w = U.wib().iso;
    db().all('CRM_Kontak').forEach(function (k) { if (k.wa) ada[U.hp08(k.wa)] = 1; });
    [].concat(p.rows || []).slice(0, 3000).forEach(function (r, i) {
      var hp = U.hp08(r.wa || r.hp), email = U.str(r.email).toLowerCase();
      if ((!hp && !email) || (hp && ada[hp])) { lewat++; return; }
      if (hp) ada[hp] = 1;
      baru.push({ id: U.id('KTK') + i, nama: U.str(r.nama, 100) || 'Tanpa Nama', email: email, wa: hp, segmen: U.str(r.segmen, 40) || 'Kontak Luar', sumber: 'manual', ref_id: hp || email,
        id_lembaga: '', tag: U.str(r.tag, 100), tag_gabung: '', status_wa: '', cek_wa: '', email_valid: email ? (U.emailValid(email) ? 'YA' : 'TIDAK') : '', opt_out: 'TIDAK', catatan: '',
        jumlah_pesan: 0, terakhir_dihubungi: '', info: '{}', dibuat: w, diperbarui: w });
    });
    if (baru.length) db().insert('CRM_Kontak', baru);
    U.log(ctx, 'IMPOR_KONTAK', 'Kontak', baru.length + ' kontak');
    ctx.pesan = baru.length + ' kontak diimpor, ' + lewat + ' dilewati (kosong/ganda).';
    return { ditambah: baru.length, dilewati: lewat };
  });
}
