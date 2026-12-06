/* =====================================================================
 * hal-wa.js — WhatsApp & Notifikasi (Fonnte + Email) dan CRM Kontak
 *  • Blast per batch 10/20/50 dengan jeda (anti-banned), progres langsung
 *  • Antrean notifikasi: pantau, proses sekarang, jadwalkan ulang yang gagal
 *  • Konfigurasi: saklar kanal, token tersamar (Script Properties), matriks event
 *  • CRM: Nama · Email · WhatsApp seluruh guru/pengurus/lembaga, cek nomor WA
 * ===================================================================== */
(function () {
  var Hal = window.Hal = window.Hal || {}, $ = UI.$, $$ = UI.$$, esc = UI.esc, ikon = UI.ikon, fld = UI.fld, opsi = UI.opsi;
  var SEGMEN = ['Guru', 'Kepala Sekolah', 'Bendahara Lembaga', 'Pengurus Yayasan', 'Lembaga', 'Kontak Luar'];
  function sa() { return App.peran() === 'superadmin'; }
  function bar(p) { return '<div class="bar"><i style="width:' + Math.max(0, Math.min(100, p)) + '%"></i></div>'; }
  function sw(nama, on, label, sub) {
    return '<label class="row" style="padding:10px 0;border-bottom:1px solid var(--border)"><div class="ell" style="flex:1"><b style="display:block;font-size:13.5px">' + esc(label) + '</b>' + (sub ? '<small class="mut">' + esc(sub) + '</small>' : '') + '</div><span class="sw"><input type="checkbox" name="' + nama + '"' + (on ? ' checked' : '') + '><i></i></span></label>';
  }

  /* =========================== WHATSAPP & NOTIFIKASI =========================== */
  Hal.wa = {
    judul: 'WhatsApp & Notifikasi', sub: 'Blast WA per batch, antrean pesan, dan pengaturan notifikasi otomatis',
    pre: function (q) { q = q || {}; var t = q.tab || 'blast'; return t === 'blast' ? [['wa.blastList', {}], ['notif.config', {}]] : t === 'antrean' ? [['notif.queue', {}]] : [['notif.config', {}]]; },
    render: function (ctx) {
      var tab = ctx.q.tab || 'blast';
      ctx.el.innerHTML = '<div class="tabs">' + [['blast', 'Blast WA', 'campaign'], ['antrean', 'Antrean', 'schedule_send'], ['konfig', 'Konfigurasi', 'tune']].map(function (x) {
        return '<button class="tab' + (tab === x[0] ? ' on' : '') + '" data-tab="' + x[0] + '">' + ikon(x[2]) + x[1] + '</button>'; }).join('') + '</div><div id="isi">' + UI.skeleton() + '</div>';
      $$('[data-tab]', ctx.el).forEach(function (b) {
        b.onclick = function () { ctx.q = { tab: b.getAttribute('data-tab') }; App.setQ(ctx.q); Hal.wa.render(ctx); };
        b.addEventListener('mouseenter', function () { API.Data.prefetch(Hal.wa.pre({ tab: b.getAttribute('data-tab') })); });
      });
      ({ blast: tabBlast, antrean: tabAntrean, konfig: tabKonfig })[tab](ctx, $('#isi', ctx.el));
    }
  };

  /* ---------------- Blast ---------------- */
  function tabBlast(ctx, isi) {
    ctx.lihat('wa.blastList', {}, function (rows) {
      var cfg = API.Data.baca('notif.config', {}) || {};
      isi.innerHTML = (cfg.token && !cfg.token.ada ? '<div class="note warn mb">' + ikon('key') + ' Token Fonnte belum diisi. Buka tab <a href="#/wa?tab=konfig"><b>Konfigurasi</b></a> untuk mengisinya.</div>' : '') +
        '<div class="toolbar"><span class="mut sm">' + rows.length + ' blast terakhir</span><span class="sp"></span><button class="btn" data-baru>' + ikon('add') + 'Blast Baru</button></div>' +
        (rows.length ? '<div class="grid g2">' + rows.map(function (b) {
          return '<div class="card"><div class="row"><span class="tile blu">' + ikon('campaign') + '</span><div class="ell" style="flex:1"><b class="ell" style="display:block">' + esc(b.judul) + '</b><small class="mut">' + esc(UI.tgl(b.tanggal, true)) + ' · ' + esc(b.dibuat_oleh || '') + ' · batch ' + b.ukuran_batch + ' · jeda ' + esc(b.jeda) + ' dtk</small></div>' + UI.st(b.status) + '</div>' +
            '<div class="mt-s">' + bar(b.persen) + '</div><div class="row mt-s sm"><span><b>' + b.terkirim + '</b> terkirim</span><span class="down">' + b.gagal + ' gagal</span><span class="mut">' + b.sisa + ' sisa dari ' + b.total + '</span><span class="sp"></span><b>' + b.persen + '%</b></div>' +
            '<p class="sm mut" style="margin:8px 0 0;white-space:pre-line;max-height:60px;overflow:hidden">' + esc(String(b.pesan || '').slice(0, 160)) + '</p>' +
            (b.status === 'Berjalan' ? '<div class="row mt"><button class="btn sm" data-jalan="' + esc(b.id) + '">' + ikon('send') + 'Kirim sekarang</button><button class="btn sm soft" data-satu="' + esc(b.id) + '">' + ikon('skip_next') + 'Batch berikutnya</button><span class="sp"></span><button class="btn sm ghost" data-stop="' + esc(b.id) + '">' + ikon('stop_circle') + 'Hentikan</button></div>' : '') + '</div>';
        }).join('') + '</div>' : '<div class="card empty">' + ikon('campaign') + 'Belum ada blast. Buat blast pertama untuk mengirim pengumuman ke guru & pengurus.</div>');
      $('[data-baru]', isi).onclick = function () { formBlast(ctx); };
      $$('[data-jalan]', isi).forEach(function (b) { b.onclick = function () { jalankanBlast(ctx, b.getAttribute('data-jalan')); }; });
      $$('[data-satu]', isi).forEach(function (b) {
        b.onclick = function () { UI.sibuk(b, true); ctx.tulis('wa.blastProcess', { blastId: b.getAttribute('data-satu') }, [['wa.blastList', {}]], true).then(function (r) { UI.toast('Batch terkirim · ' + r.data.persen + '%'); App.ulang(); }, function (e) { UI.sibuk(b, false); UI.galat(e); }); };
      });
      $$('[data-stop]', isi).forEach(function (b) {
        b.onclick = function () {
          UI.konfirmasi({ judul: 'Hentikan blast?', pesan: 'Pesan yang belum terkirim akan dibatalkan. Pesan yang sudah terkirim tidak terpengaruh.', ok: 'Hentikan', bahaya: true }).then(function (y) {
            if (y) ctx.tulis('wa.blastStop', { blastId: b.getAttribute('data-stop') }, [['wa.blastList', {}]]).then(function () { App.ulang(); }, UI.galat);
          });
        };
      });
      if (ctx.q.baru) { delete ctx.q.baru; App.setQ(ctx.q, true); formBlast(ctx); }
    });
  }

  /** Kirim semua batch berurutan dengan progres; bisa dijeda. Tetap berjalan via pemicu bila jendela ditutup. */
  function jalankanBlast(ctx, id) {
    var henti = false;
    var m = UI.modal({ judul: 'Mengirim blast', ikon: 'send', ukuran: 'kecil', isi: '<div data-p>' + bar(0) + '</div><p class="sm mt-s" data-t>Menyiapkan…</p><div class="note mt">' + ikon('info') + ' Jeda antarpesan diatur Fonnte agar nomor aman. Bila jendela ini ditutup, pengiriman tetap dilanjutkan otomatis oleh server setiap menit.</div>',
      tombol: [{ label: 'Jeda', aksi: function () { henti = true; } }], saatTutup: function () { henti = true; App.ulang(); } });
    (function putar() {
      if (henti) return;
      API.Data.tulis('wa.blastProcess', { blastId: id }).then(function (r) {
        var b = r.data || {};
        $('[data-p]', m.isi).innerHTML = bar(b.persen); $('[data-t]', m.isi).innerHTML = '<b>' + b.terkirim + '</b> terkirim · ' + b.gagal + ' gagal · ' + b.sisa + ' sisa (' + b.persen + '%)';
        if (b.status === 'Berjalan' && b.sisa > 0) setTimeout(putar, 400);
        else { $('[data-t]', m.isi).innerHTML += '<br><b class="up">Selesai.</b>'; UI.toast('Blast selesai: ' + b.terkirim + ' terkirim.'); }
      }, function (e) { $('[data-t]', m.isi).innerHTML = '<span class="down">' + esc(e.message) + '</span>'; });
    })();
  }

  function formBlast(ctx) {
    var cfg = API.Data.baca('notif.config', {}) || {}, S = { aud: null };
    var isi = '<div class="frm">' + fld('Judul blast', '<input class="in" name="judul" maxlength="120" placeholder="mis. Undangan Rapat Guru Desember">', { wajib: true, full: true }) +
      fld('Sasaran', '<select class="in" name="sumber">' + opsi([{ v: 'crm', l: 'Kontak CRM (guru, pengurus, lembaga)' }, { v: 'manual', l: 'Tempel nomor manual' }], 'crm') + '</select>', { full: true }) +
      '<div class="full grid g3" data-crm style="grid-template-columns:repeat(3,minmax(0,1fr))">' + fld('Segmen', '<select class="in" name="segmen">' + opsi(SEGMEN, '', 'Semua segmen') + '</select>') +
      fld('Lembaga', '<select class="in" name="id_lembaga">' + App.opsiLembaga('') + '</select>') + fld('Tag', '<input class="in" name="tag" placeholder="opsional">') + '</div>' +
      fld('Daftar nomor', '<textarea class="in" name="manual" rows="4" placeholder="08123456789|Nama\n08561234567|Nama lain"></textarea>', { full: true, id: 'f-manual', hint: 'Satu nomor per baris, format: nomor|nama' }) +
      '<div class="full row wrap"><button type="button" class="btn soft" data-muat>' + ikon('group') + 'Muat penerima</button><label class="cek"><input type="checkbox" name="hanyaWA"> Hanya nomor yang terdaftar WA</label></div>' +
      '<div class="full" data-ring></div>' +
      fld('Isi pesan', '<textarea class="in" name="pesan" rows="6" maxlength="2000" placeholder="Assalamu\'alaikum {nama}, ..."></textarea>', { wajib: true, full: true, hint: 'Variabel: {nama} {lembaga} {institusi} {link}. *tebal* _miring_' }) +
      fld('Ukuran batch', '<select class="in" name="ukuranBatch">' + opsi([10, 20, 50].map(function (n) { return { v: n, l: n + ' pesan / putaran' }; }), cfg.batch || 20) + '</select>') +
      fld('Jeda antarpesan (detik)', '<input class="in" name="jeda" value="' + esc(cfg.jeda || '5') + '" placeholder="5 atau 3-8">', { hint: 'Acak "3-8" lebih aman dari blokir' }) + '</div>';
    var m = UI.modal({ judul: 'Blast WhatsApp Baru', ikon: 'campaign', ukuran: 'lebar', isi: isi, tombol: [{ label: 'Batal' }, { label: 'Mulai Blast', ikon: 'send', aksi: function (m) {
      var d = UI.nilaiForm(m.isi); UI.bersihGalat(m.isi);
      if (!S.aud) return Promise.reject({ message: 'Klik "Muat penerima" terlebih dahulu.' });
      var pen = S.aud.rows.filter(function (r) { return r.valid && !r.ganda && !r.optOut && (!d.hanyaWA || r.statusWA === 'Terdaftar'); }).map(function (r) { return { nama: r.nama, hp: r.hp, vars: r.vars }; });
      if (!pen.length) return Promise.reject({ message: 'Tidak ada penerima valid.' });
      var sasaran = d.sumber === 'manual' ? 'Manual' : [d.segmen || 'Semua segmen', d.id_lembaga ? App.namaL(d.id_lembaga) : '', d.tag].filter(String).join(' · ');
      return ctx.tulis('wa.blastCreate', { judul: d.judul, pesan: d.pesan, ukuranBatch: Number(d.ukuranBatch), jeda: d.jeda, sasaran: sasaran, penerima: pen }, [['wa.blastList', {}]]).then(function (r) {
        setTimeout(function () { App.ulang(); jalankanBlast(ctx, r.data.id); }, 50);
      });
    } }] });
    var el = m.isi, sumber = $('[name=sumber]', el);
    var ganti = function () { var man = sumber.value === 'manual'; $('[data-crm]', el).classList.toggle('hide', man); $('#f-manual', el).classList.toggle('hide', !man); S.aud = null; $('[data-ring]', el).innerHTML = ''; };
    sumber.onchange = ganti; ganti();
    $$('[name=segmen],[name=id_lembaga],[name=tag],[name=manual]', el).forEach(function (i) { i.addEventListener('change', function () { S.aud = null; $('[data-ring]', el).innerHTML = '<small class="mut">Filter berubah — muat ulang penerima.</small>'; }); });
    $('[data-muat]', el).onclick = function () {
      var b = this, d = UI.nilaiForm(el); UI.sibuk(b, true);
      API.panggil('wa.audience', { sumber: d.sumber, segmen: d.segmen, id_lembaga: d.id_lembaga, tag: d.tag, manual: d.manual }).then(function (r) {
        UI.sibuk(b, false); S.aud = r.data; var g = r.data.ringkas;
        $('[data-ring]', el).innerHTML = '<div class="note ok"><b>' + g.valid + '</b> penerima siap dikirimi dari ' + g.total + ' kontak' +
          '<div class="chips mt-s" style="flex-wrap:wrap">' + [['Nomor tidak valid', g.tidakValid], ['Ganda', g.ganda], ['Opt-out', g.optOut], ['Terdaftar WA', g.terdaftarWA], ['Tidak terdaftar WA', g.tidakTerdaftarWA]].map(function (x) { return '<span class="chip">' + x[0] + ': <b>&nbsp;' + x[1] + '</b></span>'; }).join('') + '</div></div>';
      }, function (e) { UI.sibuk(b, false); UI.galat(e); });
    };
  }

  /* ---------------- Antrean ---------------- */
  function tabAntrean(ctx, isi) {
    var q = ctx.q, p = {}; if (q.status) p.status = q.status; if (q.kanal) p.kanal = q.kanal;
    ctx.lihat('notif.queue', p, function (d) {
      var g = d.ringkas;
      isi.innerHTML = '<div class="grid g4 m2 mb">' + [['Antri', g.Antri, 'schedule', 'ora'], ['Terkirim', g.Terkirim, 'done_all', ''], ['Gagal', g.Gagal, 'error', 'red'], ['Batal', g.Batal, 'block', 'pur']].map(function (x) {
        return '<div class="card"><div class="kpi"><span class="tile ' + x[3] + '">' + ikon(x[2]) + '</span><div><b>' + (x[1] || 0) + '</b><small>' + x[0] + '</small></div></div></div>'; }).join('') + '</div>' +
        '<div class="card"><div class="toolbar"><select class="in" data-f="status">' + opsi(['Antri', 'Kirim', 'Terkirim', 'Gagal', 'Batal'], q.status, 'Semua status') + '</select><select class="in" data-f="kanal">' + opsi([{ v: 'WA', l: 'WhatsApp' }, { v: 'EMAIL', l: 'Email' }], q.kanal, 'Semua kanal') + '</select><span class="sp"></span>' +
        (g.Gagal ? '<button class="btn soft" data-ulang>' + ikon('replay') + 'Jadwalkan ulang gagal</button>' : '') + '<button class="btn" data-proses>' + ikon('bolt') + 'Proses sekarang</button></div><div id="tbl"></div></div>';
      $('#tbl', isi).innerHTML = UI.tabel([
        { l: 'Penerima', judul: true, f: function (r) { return '<b>' + esc(r.nama_penerima || r.tujuan) + '</b><br><small class="mut">' + esc(r.tujuan) + '</small>'; } },
        { l: 'Kanal', f: function (r) { return r.kanal === 'WA' ? '<span class="chip">' + ikon('chat') + ' WA</span>' : '<span class="chip">' + ikon('mail') + ' Email</span>'; } },
        { l: 'Pesan', sembunyiHP: true, f: function (r) { return '<small>' + esc(r.event === 'BLAST' ? 'Blast' : r.event) + '</small><br><span class="sm mut">' + esc(r.subjek || r.pesan) + '</span>'; } },
        { l: 'Status', f: function (r) { return UI.st(r.status) + (r.respon && r.status !== 'Terkirim' ? '<br><small class="mut">' + esc(r.respon) + '</small>' : ''); } },
        { l: 'Waktu', f: function (r) { return '<small>' + esc(UI.relatif(r.dikirim || r.dibuat)) + '</small>'; } }
      ], d.rows, { kosong: 'Antrean kosong.', ikonKosong: 'schedule_send' });
      $$('[data-f]', isi).forEach(function (s) { s.onchange = function () { ctx.q[s.getAttribute('data-f')] = s.value; App.setQ(ctx.q); Hal.wa.render(ctx); }; });
      $('[data-proses]', isi).onclick = function () { var b = this; UI.sibuk(b, true); ctx.tulis('notif.processNow', {}, [['notif.queue', p]]).then(function () { App.ulang(); }, function (e) { UI.sibuk(b, false); UI.galat(e); }); };
      var u = $('[data-ulang]', isi); if (u) u.onclick = function () { UI.sibuk(u, true); ctx.tulis('notif.retry', {}, [['notif.queue', p]]).then(function () { App.ulang(); }, function (e) { UI.sibuk(u, false); UI.galat(e); }); };
    });
  }

  /* ---------------- Konfigurasi ---------------- */
  function tabKonfig(ctx, isi) {
    ctx.lihat('notif.config', {}, function (c) {
      var mat = {}; c.matriks.forEach(function (x) { mat[x.kode] = Object.assign({}, x); });
      isi.innerHTML = '<div class="grid g21"><div class="card"><div class="card-h"><h3>' + ikon('toggle_on') + ' Saklar & Pengiriman</h3></div><form data-frm>' +
        sw('waAktif', c.waAktif, 'WhatsApp (Fonnte) aktif', 'Saklar utama semua notifikasi WA') + sw('emailAktif', c.emailAktif, 'Email aktif', 'Dikirim dari akun Google pemilik script' + (c.kuotaEmail != null ? ' · sisa kuota hari ini ' + c.kuotaEmail : '')) +
        sw('deteksiOtomatis', c.deteksi, 'Cek otomatis nomor WA kontak baru', 'Maks 50 nomor tiap ±10 menit') +
        '<div class="frm mt">' + fld('Token Fonnte', '<input class="in" type="password" name="token" autocomplete="off" placeholder="' + esc(c.token.ada ? c.token.samar + ' (tersimpan)' : 'Tempel token dari md.fonnte.com') + '">', { full: true, hint: 'Disimpan di Script Properties, tidak pernah ditampilkan utuh. Kosongkan = tidak diubah.' }) +
        fld('Batch bawaan', '<select class="in" name="batchDefault">' + opsi([10, 20, 50], c.batch) + '</select>') + fld('Jeda antarpesan', '<input class="in" name="jeda" value="' + esc(c.jeda) + '">', { hint: 'Detik, mis. 5 atau 3-8' }) +
        fld('Nama pengirim email', '<input class="in" name="namaPengirim" value="' + esc(c.namaPengirim) + '">') + fld('URL aplikasi ({link})', '<input class="in" name="appUrl" value="' + esc(c.appUrl) + '" placeholder="https://…github.io/…">') + '</div>' +
        '<div class="row mt">' + (c.token.ada ? '<button type="button" class="btn ghost" data-hapus-tok>' + ikon('key_off') + 'Hapus token</button>' : '') + '<span class="sp"></span><button class="btn" data-simpan>' + ikon('save') + 'Simpan Konfigurasi</button></div></form></div>' +
        '<div class="card"><div class="card-h"><h3>' + ikon('science') + ' Uji Koneksi</h3></div><button class="btn soft blk" data-dev>' + ikon('smartphone') + 'Cek perangkat Fonnte</button><div data-devout class="mt-s"></div>' +
        '<div class="row mt"><input class="in" data-nowa placeholder="08xxxxxxxxxx" style="flex:1"><button class="btn sm" data-twa>' + ikon('chat') + 'Tes WA</button></div>' +
        '<div class="row mt-s"><input class="in" data-em placeholder="email@contoh.id" style="flex:1"><button class="btn sm" data-tem>' + ikon('mail') + 'Tes Email</button></div>' +
        (c.info && c.info.demo ? '<div class="note mt">' + ikon('info') + ' Mode demo: pengiriman disimulasikan.</div>' : '') + '</div></div>' +
        '<div class="card mt"><div class="card-h"><h3>' + ikon('grid_on') + ' Matriks Notifikasi Otomatis</h3></div><p class="sm mut" style="margin:0 0 8px">Pilih kejadian mana yang dikirim lewat WhatsApp dan/atau Email. Klik ikon pena untuk mengubah isi pesan.</p>' +
        '<div class="tbl-w"><table class="tbl"><thead><tr><th>Kejadian</th><th class="c">WA</th><th class="c">Email</th><th></th></tr></thead><tbody>' + c.matriks.map(function (x) {
          return '<tr><td><b style="font-size:13px">' + esc(x.label) + '</b><br><small class="mut">' + esc(x.kode) + (x.pesan !== x.pesanDefault ? ' · <i>pesan diubah</i>' : '') + '</small></td><td class="c"><span class="sw"><input type="checkbox" data-m="' + x.kode + '|wa"' + (x.wa ? ' checked' : '') + '><i></i></span></td>' +
            '<td class="c"><span class="sw"><input type="checkbox" data-m="' + x.kode + '|email"' + (x.email ? ' checked' : '') + '><i></i></span></td><td class="r"><button class="btn sm ghost" data-tpl="' + x.kode + '" title="Ubah pesan">' + ikon('edit') + '</button></td></tr>';
        }).join('') + '</tbody></table></div><p class="xs mut mt-s">Perubahan matriks ikut tersimpan saat menekan "Simpan Konfigurasi".</p></div>';
      $$('.sw i', isi).forEach(function (i) { i.onclick = function (e) { e.preventDefault(); var c = i.previousElementSibling; c.checked = !c.checked; c.dispatchEvent(new Event('change')); }; });
      $$('[data-m]', isi).forEach(function (cb) { cb.onchange = function () { var x = cb.getAttribute('data-m').split('|'); mat[x[0]][x[1]] = cb.checked; }; });
      $$('[data-tpl]', isi).forEach(function (b) {
        b.onclick = function () {
          var x = mat[b.getAttribute('data-tpl')];
          UI.modal({ judul: x.label, ikon: 'edit_note', isi: '<div class="frm">' + fld('Subjek email', '<input class="in" name="subjek" value="' + esc(x.subjek) + '">', { full: true }) + fld('Isi pesan', '<textarea class="in" name="pesan" rows="8">' + esc(x.pesan) + '</textarea>', { full: true, hint: 'Gunakan {nama} {institusi} {link} dan variabel kejadian seperti pada pesan bawaan.' }) + '</div>',
            tombol: [{ label: 'Kembalikan bawaan', aksi: function (m) { $('[name=subjek]', m.isi).value = x.subjekDefault; $('[name=pesan]', m.isi).value = x.pesanDefault; return false; } },
              { label: 'Terapkan', aksi: function (m) { var d = UI.nilaiForm(m.isi); x.subjek = d.subjek; x.pesan = d.pesan; UI.toast('Diterapkan — klik "Simpan Konfigurasi" untuk menyimpan.'); } }] });
        };
      });
      var frm = $('[data-frm]', isi);
      frm.onsubmit = function (e) { e.preventDefault(); };
      var simpan = function (btn, tokenOverride) {
        var d = UI.nilaiForm(frm); UI.bersihGalat(frm);
        d.token = tokenOverride !== undefined ? tokenOverride : d.token; d.batchDefault = Number(d.batchDefault); d.matriks = mat;
        UI.sibuk(btn, true);
        ctx.tulis('notif.configSave', d, [['notif.config', {}]]).then(function () { App.ulang(); }, function (e) { UI.sibuk(btn, false); UI.tampilGalat(frm, e); });
      };
      $('[data-simpan]', isi).onclick = function () { simpan(this); };
      var ht = $('[data-hapus-tok]', isi); if (ht) ht.onclick = function () { UI.konfirmasi({ judul: 'Hapus token Fonnte?', pesan: 'Notifikasi WA akan berhenti sampai token baru diisi.', bahaya: true, ok: 'Hapus' }).then(function (y) { if (y) { $('[name=waAktif]', frm).checked = false; simpan(ht, '__HAPUS__'); } }); };
      $('[data-dev]', isi).onclick = function () {
        var b = this; UI.sibuk(b, true);
        API.panggil('wa.device', {}).then(function (r) { UI.sibuk(b, false); var d = r.data || {};
          $('[data-devout]', isi).innerHTML = '<dl class="kv" style="grid-template-columns:90px 1fr"><dt>Perangkat</dt><dd>' + esc(d.device || '-') + '</dd><dt>Status</dt><dd>' + UI.st(d.device_status === 'connect' ? 'Terhubung' : (d.device_status || '-')) + '</dd><dt>Paket</dt><dd>' + esc(d.package || '-') + '</dd><dt>Kuota</dt><dd>' + esc(d.quota || '-') + '</dd><dt>Berlaku</dt><dd>' + esc(d.expired || '-') + '</dd></dl>';
        }, function (e) { UI.sibuk(b, false); UI.galat(e); });
      };
      $('[data-twa]', isi).onclick = function () { var b = this; UI.sibuk(b, true); API.panggil('wa.test', { nomor: $('[data-nowa]', isi).value }).then(function (r) { UI.sibuk(b, false); UI.toast(r.message || 'Terkirim.'); }, function (e) { UI.sibuk(b, false); UI.galat(e); }); };
      $('[data-tem]', isi).onclick = function () { var b = this; UI.sibuk(b, true); API.panggil('email.test', { email: $('[data-em]', isi).value }).then(function (r) { UI.sibuk(b, false); UI.toast(r.message || 'Terkirim.'); }, function (e) { UI.sibuk(b, false); UI.galat(e); }); };
    });
  }

  /* =========================== CRM KONTAK =========================== */
  function pCrm(q) {
    var p = { halaman: Number(q.hal) || 1, per: 50 };
    ['cari', 'segmen', 'statusWA', 'optOut', 'tag'].forEach(function (k) { if (q[k]) p[k] = q[k]; });
    if (q.l) p.id_lembaga = q.l; if (q.masalah) p.masalah = 1; if (q.duplikat) p.duplikat = 1;
    return p;
  }
  Hal.crm = {
    judul: 'CRM Kontak', sub: 'Nama · Email · WhatsApp guru, pengurus, dan lembaga',
    pre: function (q) { return [['crm.stats', {}], ['crm.list', pCrm(q || {})]]; },
    render: function (ctx) {
      var q = ctx.q, p = pCrm(q), S = { pilih: {} };
      ctx.el.innerHTML = '<div id="kpi"></div><div class="card mt" id="daftar">' + UI.skeleton() + '</div>';
      ctx.lihat('crm.stats', {}, function (s) {
        $('#kpi', ctx.el).innerHTML = '<div class="grid g4 m2">' + [['Total kontak', s.total, 'contacts', ''], ['Terdaftar WA', s.terdaftar + ' <small class="mut">/ ' + s.wa_valid + ' valid</small>', 'verified', 'blu'], ['Email valid', s.email_valid, 'mail', 'pur'], ['Perlu dicek', s.belum_cek + ' <small class="mut">· ' + s.duplikat + ' ganda</small>', 'rule', 'ora']].map(function (x) {
          return '<div class="card"><div class="kpi"><span class="tile ' + x[3] + '">' + ikon(x[2]) + '</span><div class="ell"><b>' + x[1] + '</b><small>' + x[0] + '</small></div></div></div>'; }).join('') + '</div>';
      });
      ctx.lihat('crm.list', p, function (d) {
        S.d = d; S.pilih = {};
        var ubah = function (k, v) { ctx.q[k] = v; if (k !== 'hal') delete ctx.q.hal; App.setQ(ctx.q); Hal.crm.render(ctx); };
        var maksHal = Math.max(1, Math.ceil(d.total / d.per));
        $('#daftar', ctx.el).innerHTML = '<div class="toolbar"><label class="cari">' + ikon('search') + '<input data-cari placeholder="Cari nama, email, nomor…" value="' + esc(q.cari || '') + '"></label>' +
          '<select class="in" data-f="segmen">' + opsi(Object.keys(d.facet.segmen).sort().map(function (k) { return { v: k, l: k + ' (' + d.facet.segmen[k] + ')' }; }), q.segmen, 'Semua segmen') + '</select>' +
          '<select class="in" data-f="statusWA">' + opsi([{ v: 'Terdaftar', l: 'Terdaftar WA' }, { v: 'Tidak Terdaftar', l: 'Tidak terdaftar WA' }, { v: 'belum', l: 'Belum dicek' }], q.statusWA, 'Status WA') + '</select>' +
          '<select class="in" data-f="l">' + App.opsiLembaga(q.l) + '</select><span class="sp"></span>' +
          (sa() ? '<button class="btn ghost" data-sync title="Tarik ulang dari data guru, pengguna & lembaga">' + ikon('sync') + 'Sinkron</button><button class="btn ghost" data-cek>' + ikon('how_to_reg') + 'Cek nomor WA</button><button class="btn soft" data-impor>' + ikon('upload') + 'Impor</button>' : '') + '</div>' +
          '<div class="chips mb">' + [['', 'Semua'], ['masalah', 'Bermasalah'], ['duplikat', 'Ganda'], ['optOut', 'Opt-out']].map(function (x) {
            var on = x[0] ? (x[0] === 'optOut' ? q.optOut === 'YA' : !!q[x[0]]) : !(q.masalah || q.duplikat || q.optOut);
            return '<button class="chip' + (on ? ' on' : '') + '" data-ch="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '<span class="sp"></span><small class="mut" style="align-self:center;white-space:nowrap">' + d.total + ' kontak' + (d.sinkron ? ' · sinkron ' + esc(UI.relatif(new Date(Number(d.sinkron) + 7 * 3600e3).toISOString().replace('T', ' ').slice(0, 19))) : '') + '</small></div>' +
          (sa() ? '<div class="note hide mb" data-massal><div class="row wrap"><b data-n></b><span class="sp"></span><button class="btn sm soft" data-b="tag">' + ikon('sell') + 'Beri tag</button><button class="btn sm ghost" data-b="untag">' + ikon('label_off') + 'Lepas tag</button><button class="btn sm ghost" data-b="optout">' + ikon('do_not_disturb_on') + 'Opt-out</button><button class="btn sm ghost" data-b="optin">' + ikon('notifications_active') + 'Opt-in</button></div></div>' : '') +
          '<div id="tbl"></div><div class="row mt"><small class="mut">Halaman ' + d.halaman + ' dari ' + maksHal + '</small><span class="sp"></span><button class="btn sm ghost" data-hal="' + (d.halaman - 1) + '"' + (d.halaman <= 1 ? ' disabled' : '') + '>' + ikon('chevron_left') + '</button><button class="btn sm ghost" data-hal="' + (d.halaman + 1) + '"' + (d.halaman >= maksHal ? ' disabled' : '') + '>' + ikon('chevron_right') + '</button></div>';
        var el = $('#daftar', ctx.el);
        $('#tbl', el).innerHTML = UI.tabel([
          sa() ? { l: '', f: function (k) { return '<input type="checkbox" data-pilih="' + esc(k.id) + '" style="width:18px;height:18px;accent-color:var(--primary-mid)">'; } } : null,
          { l: 'Nama', judul: true, f: function (k) { return '<div class="row" style="gap:10px"><span class="ava sm">' + esc(UI.inisial(k.nama)) + '</span><div class="ell"><b>' + esc(k.nama) + '</b>' + (k.duplikat ? ' <span class="st st-wait">Ganda</span>' : '') + '<br><small class="mut">' + esc(k.segmen) + (k.nama_lembaga ? ' · ' + esc(k.nama_lembaga) : '') + '</small></div></div>'; } },
          { l: 'WhatsApp', f: function (k) { return k.wa ? esc(k.wa) + '<br>' + (k.status_wa ? UI.st(k.status_wa) : '<small class="mut">belum dicek</small>') : '<span class="mut">-</span>'; } },
          { l: 'Email', sembunyiHP: true, f: function (k) { return k.email ? esc(k.email) + (k.email_valid === 'TIDAK' ? ' <span class="st st-err">Tidak valid</span>' : '') : ''; } },
          { l: 'Tag', sembunyiHP: true, f: function (k) { return (k.tag ? String(k.tag).split(',').map(function (t) { return '<span class="chip" style="padding:2px 8px;font-size:11px">' + esc(t) + '</span>'; }).join(' ') : '') + (k.opt_out === 'YA' ? ' <span class="st st-mut">Opt-out</span>' : ''); } },
          { l: 'Dihubungi', sembunyiHP: true, f: function (k) { return '<small>' + (k.terakhir_dihubungi ? esc(UI.relatif(k.terakhir_dihubungi)) : '-') + '<br><span class="mut">' + (Number(k.jumlah_pesan) || 0) + ' pesan</span></small>'; } }
        ].filter(Boolean), d.rows, { klik: true, kosong: 'Tidak ada kontak pada filter ini.', ikonKosong: 'contacts' });
        var cari = $('[data-cari]', el); cari.addEventListener('input', UI.debounce(function () { ubah('cari', cari.value.trim()); }, 350));
        $$('[data-f]', el).forEach(function (s) { s.onchange = function () { ubah(s.getAttribute('data-f'), s.value); }; });
        $$('[data-ch]', el).forEach(function (b) { b.onclick = function () { delete ctx.q.masalah; delete ctx.q.duplikat; delete ctx.q.optOut; var k = b.getAttribute('data-ch'); if (k) ctx.q[k] = k === 'optOut' ? 'YA' : 1; ubah('hal', ''); }; });
        $$('[data-hal]', el).forEach(function (b) { b.onclick = function () { ubah('hal', b.getAttribute('data-hal')); }; });
        $$('tr.klik', el).forEach(function (tr) { tr.onclick = function (e) { if (e.target.closest('input')) return; detail(ctx, tr.getAttribute('data-id')); }; });
        if (sa()) {
          var massal = $('[data-massal]', el), segar = function () { var n = Object.keys(S.pilih).length; massal.classList.toggle('hide', !n); $('[data-n]', massal).textContent = n + ' kontak dipilih'; };
          $$('[data-pilih]', el).forEach(function (c) { c.onchange = function () { if (c.checked) S.pilih[c.getAttribute('data-pilih')] = 1; else delete S.pilih[c.getAttribute('data-pilih')]; segar(); }; });
          $$('[data-b]', el).forEach(function (b) {
            b.onclick = function () {
              var aksi = b.getAttribute('data-b'), ids = Object.keys(S.pilih);
              var lanjut = function (nilai) { ctx.tulis('crm.bulk', { aksi: aksi, ids: ids, nilai: nilai || '' }, [['crm.list', p], ['crm.stats', {}]]).then(function () { App.ulang(); }, UI.galat); };
              if (aksi === 'tag' || aksi === 'untag') UI.konfirmasi({ judul: aksi === 'tag' ? 'Beri tag' : 'Lepas tag', ikon: 'sell', pesan: ids.length + ' kontak dipilih.', ok: 'Terapkan', input: { label: 'Nama tag', wajib: true, ph: 'mis. Rapat-Des' } }).then(function (v) { if (v && v !== true) lanjut(v); });
              else lanjut();
            };
          });
          $('[data-sync]', el).onclick = function () { var b = this; UI.sibuk(b, true); ctx.tulis('crm.sync', {}, [['crm.list', p], ['crm.stats', {}]]).then(function () { App.ulang(); }, function (e) { UI.sibuk(b, false); UI.galat(e); }); };
          $('[data-cek]', el).onclick = function () { cekNomor(ctx); };
          $('[data-impor]', el).onclick = function () { imporKontak(ctx); };
        }
      });
    }
  };

  /** Cek nomor WA per 50 (batas Fonnte) dengan progres. */
  function cekNomor(ctx) {
    UI.konfirmasi({ judul: 'Cek nomor WhatsApp', ikon: 'how_to_reg', pesan: 'Semua kontak yang belum dicek akan diperiksa ke Fonnte per 50 nomor. Lanjutkan?', ok: 'Mulai cek' }).then(function (y) {
      if (!y) return;
      API.Data.ambil('crm.list', { statusWA: 'belum', per: 200, halaman: 1 }, { paksa: true }).then(function (d) {
        var nomor = d.rows.map(function (k) { return k.wa; }).filter(function (h) { return /^08\d{8,12}$/.test(h); });
        if (!nomor.length) return UI.toast('Semua nomor sudah dicek.');
        var m = UI.modal({ judul: 'Mengecek nomor WA', ikon: 'how_to_reg', ukuran: 'kecil', isi: '<div data-p>' + bar(0) + '</div><p class="sm mt-s" data-t></p>' }), i = 0, terdaftar = 0;
        (function putar() {
          if (!m.el.parentNode) return;
          var batch = nomor.slice(i, i + 50);
          if (!batch.length) { $('[data-t]', m.isi).innerHTML = '<b class="up">Selesai.</b> ' + terdaftar + ' dari ' + nomor.length + ' nomor terdaftar WhatsApp.'; API.Data.reset(); App.ulang(); return; }
          $('[data-t]', m.isi).textContent = 'Mengecek ' + Math.min(i + 50, nomor.length) + '/' + nomor.length + '…';
          API.Data.tulis('wa.validate', { nomor: batch }).then(function (r) {
            Object.keys(r.data.hasil).forEach(function (k) { if (r.data.hasil[k] === 'Terdaftar') terdaftar++; });
            i += 50; $('[data-p]', m.isi).innerHTML = bar(i / nomor.length * 100); putar();
          }, function (e) { $('[data-t]', m.isi).innerHTML = '<span class="down">' + esc(e.message) + '</span>'; });
        })();
      }, UI.galat);
    });
  }

  function imporKontak(ctx) {
    UI.modal({ judul: 'Impor Kontak', ikon: 'upload', isi: '<p class="sm mut" style="margin-top:0">Tempel data dari Excel/Google Sheets (pisah koma, titik koma, atau tab). Baris pertama boleh judul kolom: <b>nama, wa, email, segmen, tag</b>. Nomor yang sudah ada dilewati.</p>' +
      '<textarea class="in" name="csv" rows="9" style="width:100%" placeholder="nama,wa,email,segmen,tag\nAhmad Fauzi,081234567890,ahmad@contoh.id,Wali Murid,Rapat"></textarea><div data-pr class="mt-s"></div>',
      ukuran: 'lebar', tombol: [{ label: 'Batal' }, { label: 'Impor', ikon: 'upload', aksi: function (m) {
        var rows = urai($('[name=csv]', m.isi).value);
        if (!rows.length) return Promise.reject({ message: 'Tidak ada baris yang bisa dibaca.' });
        return ctx.tulis('crm.import', { rows: rows }, [['crm.stats', {}]]).then(function () { API.Data.reset(); App.ulang(); });
      } }], saatBuka: function (m) { $('[name=csv]', m.isi).addEventListener('input', UI.debounce(function () { $('[data-pr]', m.isi).innerHTML = '<small class="mut">' + urai($('[name=csv]', m.isi).value).length + ' baris terbaca.</small>'; }, 200)); } });
    function urai(t) {
      var baris = String(t || '').split(/\r?\n/).filter(function (x) { return x.trim(); }); if (!baris.length) return [];
      var sep = baris[0].indexOf('\t') >= 0 ? '\t' : baris[0].indexOf(';') >= 0 ? ';' : ',';
      var kol = ['nama', 'wa', 'email', 'segmen', 'tag'], h = baris[0].toLowerCase().split(sep).map(function (x) { return x.trim(); });
      if (h.indexOf('nama') >= 0) { kol = h.map(function (x) { return x === 'hp' || x === 'whatsapp' || x === 'no_wa' ? 'wa' : x; }); baris.shift(); }
      return baris.map(function (b) { var v = b.split(sep), o = {}; kol.forEach(function (k, i) { o[k] = (v[i] || '').trim(); }); return o; }).filter(function (o) { return o.nama || o.wa || o.email; });
    }
  }

  function detail(ctx, id) {
    var m = UI.modal({ judul: 'Detail Kontak', ikon: 'person', ukuran: 'lebar', isi: UI.skeleton() });
    API.Data.ambil('crm.detail', { id: id }).then(function (d) {
      var k = d.kontak, info = {}; try { info = JSON.parse(k.info || '{}'); } catch (e) { }
      m.isi.innerHTML = '<div class="grid g12"><div><div class="row"><span class="ava">' + esc(UI.inisial(k.nama)) + '</span><div class="ell"><b style="display:block">' + esc(k.nama) + '</b><small class="mut">' + esc(k.segmen) + (info.jabatan ? ' · ' + esc(info.jabatan) : '') + (k.nama_lembaga ? ' · ' + esc(k.nama_lembaga) : '') + '</small></div></div>' +
        (sa() ? '<form class="frm mt" data-f>' + fld('Nama', '<input class="in" name="nama" value="' + esc(k.nama) + '">', { full: true }) + fld('WhatsApp', '<input class="in" name="wa" value="' + esc(k.wa) + '" inputmode="tel">') + fld('Email', '<input class="in" name="email" value="' + esc(k.email) + '" type="email">') +
          fld('Tag', '<input class="in" name="tag" value="' + esc(k.tag) + '" placeholder="pisahkan dengan koma">', { full: true }) + fld('Catatan', '<textarea class="in" name="catatan" rows="2">' + esc(k.catatan) + '</textarea>', { full: true }) +
          '<label class="cek full"><input type="checkbox" name="optOut"' + (k.opt_out === 'YA' ? ' checked' : '') + '> Opt-out (tidak menerima blast)</label><div class="full row"><small class="mut">Perubahan nama/WA/email ikut memperbarui data ' + esc(k.sumber) + '.</small><span class="sp"></span><button class="btn sm" data-s>' + ikon('save') + 'Simpan</button></div></form>'
          : '<dl class="kv mt"><dt>WhatsApp</dt><dd>' + esc(k.wa || '-') + ' ' + UI.st(k.status_wa) + '</dd><dt>Email</dt><dd>' + esc(k.email || '-') + '</dd><dt>Tag</dt><dd>' + esc(k.tag || '-') + '</dd><dt>Catatan</dt><dd>' + esc(k.catatan || '-') + '</dd></dl>') +
        '<div class="row mt">' + (k.wa ? '<a class="btn sm soft" target="_blank" rel="noopener" href="https://wa.me/' + esc(String(k.wa).replace(/^0/, '62')) + '">' + ikon('chat') + 'Buka WhatsApp</a>' : '') + (k.email ? '<a class="btn sm ghost" href="mailto:' + esc(k.email) + '">' + ikon('mail') + 'Email</a>' : '') + '</div></div>' +
        '<div><b class="sm">Riwayat (' + d.timeline.length + ')</b>' + (sa() ? '<div class="row mt-s"><select class="in" data-kn style="width:auto">' + opsi(['Telepon', 'WA Manual', 'Kunjungan', 'Catatan'], 'Catatan') + '</select><input class="in" data-rk placeholder="Catat interaksi…" style="flex:1"><button class="btn sm" data-ti>' + ikon('add') + '</button></div>' : '') +
        '<div style="max-height:360px;overflow:auto" class="mt-s">' + (d.timeline.length ? d.timeline.map(function (t) {
          return '<div class="list-i"><span class="tile sm ' + (t.status === 'Catatan' ? 'pur' : t.kanal === 'EMAIL' ? 'blu' : '') + '">' + ikon(t.status === 'Catatan' ? 'edit_note' : t.kanal === 'EMAIL' ? 'mail' : 'chat') + '</span><div class="t"><b>' + esc(t.ringkasan) + '</b><small>' + esc(t.kanal) + ' · ' + esc(UI.relatif(t.tanggal)) + (t.oleh ? ' · ' + esc(t.oleh) : '') + '</small></div>' + (t.status !== 'Catatan' ? UI.st(t.status) : '') + '</div>';
        }).join('') : '<div class="empty">' + ikon('history') + 'Belum ada riwayat.</div>') + '</div></div></div>';
      var f = $('[data-f]', m.isi);
      if (f) {
        f.onsubmit = function (e) { e.preventDefault(); };
        $('[data-s]', f).onclick = function () {
          var b = this, v = UI.nilaiForm(f); v.id = k.id; UI.sibuk(b, true);
          ctx.tulis('crm.save', v).then(function () { m.tutup(); App.ulang(); }, function (e) { UI.sibuk(b, false); UI.tampilGalat(f, e); });
        };
        $('[data-ti]', m.isi).onclick = function () {
          var b = this, r = $('[data-rk]', m.isi).value.trim(); if (!r) return;
          UI.sibuk(b, true); ctx.tulis('crm.interaksi', { id: k.id, kanal: $('[data-kn]', m.isi).value, ringkasan: r }).then(function () { m.tutup(); detail(ctx, id); }, function (e) { UI.sibuk(b, false); UI.galat(e); });
        };
      }
    }, function (e) { m.isi.innerHTML = '<div class="note err">' + esc(e.message) + '</div>'; });
  }
})();
