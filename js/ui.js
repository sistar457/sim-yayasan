/* =====================================================================
 * ui.js — Komponen UI ringan tanpa framework
 * format · status · toast · modal · konfirmasi · form · tabel → kartu
 * grafik SVG · kompres gambar · ekspor Excel (SpreadsheetML) & cetak PDF
 * ===================================================================== */
(function () {
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ribuan(n) { return String(Math.round(Math.abs(Number(n) || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function rp(n) { n = Number(n) || 0; return (n < 0 ? '-' : '') + 'Rp ' + ribuan(n); }
  function rpPendek(n) {
    n = Number(n) || 0; var a = Math.abs(n), s = n < 0 ? '-' : '';
    if (a >= 1e9) return s + 'Rp ' + (a / 1e9).toFixed(a >= 1e10 ? 0 : 1).replace('.', ',') + ' M';
    if (a >= 1e6) return s + 'Rp ' + (a / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace('.', ',') + ' jt';
    if (a >= 1e3) return s + 'Rp ' + Math.round(a / 1e3) + ' rb';
    return rp(n);
  }
  function wib() {
    var w = new Date(Date.now() + 7 * 3600e3), d2 = function (x) { return (x < 10 ? '0' : '') + x; };
    var tgl = w.getUTCFullYear() + '-' + d2(w.getUTCMonth() + 1) + '-' + d2(w.getUTCDate());
    return { tgl: tgl, bulan: tgl.slice(0, 7), tahun: w.getUTCFullYear(), jam: d2(w.getUTCHours()) + ':' + d2(w.getUTCMinutes()), detik: d2(w.getUTCSeconds()), hari: w.getUTCDay(), h: w.getUTCHours() };
  }
  function tgl(s, pendek) {
    var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return s || '-';
    return (+m[3]) + ' ' + (pendek ? BLN : BULAN)[+m[2] - 1] + ' ' + m[1];
  }
  function tglHari(s) { var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return s; var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return HARI[d.getUTCDay()] + ', ' + tgl(s); }
  function bulanIndo(ym) { var m = String(ym || '').match(/^(\d{4})-(\d{2})/); return m ? BULAN[+m[2] - 1] + ' ' + m[1] : ym; }
  function relatif(iso) {
    if (!iso) return '-';
    var m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})[ T]?(\d{2})?:?(\d{2})?/); if (!m) return iso;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) - 7 * 3600e3, d = (Date.now() - t) / 1000;
    if (d < 60) return 'baru saja'; if (d < 3600) return Math.floor(d / 60) + ' mnt lalu'; if (d < 86400) return Math.floor(d / 3600) + ' jam lalu';
    if (d < 7 * 86400) return Math.floor(d / 86400) + ' hari lalu'; return tgl(iso, true);
  }
  function inisial(n) { return String(n || '?').replace(/^(KH|Hj|H|Ust|Ustz|Bpk|Ibu|Drs|Dr)\.?\s+/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map(function (x) { return x[0]; }).join('').toUpperCase() || '?'; }
  function sapaan() { var h = wib().h; return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'; }
  var KELAS_ST = { 'Terverifikasi': 'ok', 'Diterima': 'ok', 'Terbit': 'ok', 'Aktif': 'ok', 'Hadir': 'ok', 'Terkirim': 'ok', 'Selesai': 'ok', 'SAH': 'ok', 'Terdaftar': 'ok', 'YA': 'ok',
    'Menunggu': 'wait', 'Antri': 'wait', 'Proses': 'info', 'Kirim': 'info', 'Terlambat': 'wait', 'Berjalan': 'info', 'Belum Absen': 'mut', 'Izin': 'info', 'Sakit': 'info',
    'Perlu Perbaikan': 'err', 'Ditolak': 'err', 'Gagal': 'err', 'Alpa': 'err', 'Ditarik': 'err', 'Nonaktif': 'mut', 'Batal': 'mut', 'Dihentikan': 'mut', 'Tidak Terdaftar': 'err', 'TIDAK': 'mut' };
  function st(s) { return s ? '<span class="st st-' + (KELAS_ST[s] || 'mut') + '">' + esc(s) + '</span>' : ''; }
  function ikon(n, k) {
    if (n === 'rp') return '<span class="ms ms-rp' + (k ? ' ' + k : '') + '" aria-hidden="true"><b>Rp</b></span>';   // ikon Rupiah (tidak ada di Material Symbols)
    return '<span class="ms' + (k ? ' ' + k : '') + '">' + n + '</span>';
  }

  /* ---------------- Toast ---------------- */
  function toast(pesan, tipe, ms) {
    var w = $('.toasts') || document.body.appendChild(Object.assign(document.createElement('div'), { className: 'toasts' }));
    var el = document.createElement('div'); el.className = 'toast ' + (tipe || 'ok');
    el.innerHTML = ikon(tipe === 'err' ? 'error' : tipe === 'warn' ? 'warning' : tipe === 'info' ? 'info' : 'check_circle', 'fill') + '<div>' + esc(pesan) + '</div>';
    w.appendChild(el);
    setTimeout(function () { el.style.transition = 'opacity .25s'; el.style.opacity = 0; setTimeout(function () { el.remove(); }, 260); }, ms || (tipe === 'err' ? 5200 : 3000));
  }
  function galat(e) { toast((e && e.message) || 'Terjadi kesalahan.', 'err'); }

  /* ---------------- Modal ---------------- */
  var tumpukan = [];
  function modal(o) {
    var ov = document.createElement('div'); ov.className = 'ovl';
    ov.innerHTML = '<div class="mdl ' + (o.ukuran || '') + '" role="dialog" aria-modal="true"><div class="mdl-h">' + (o.ikon ? '<div class="tile sm">' + ikon(o.ikon) + '</div>' : '') +
      '<h3>' + esc(o.judul || '') + '</h3><button class="mdl-x" data-x aria-label="Tutup">' + ikon('close') + '</button></div><div class="mdl-b"></div>' +
      (o.tombol && o.tombol.length ? '<div class="mdl-f"></div>' : '') + '</div>';
    var b = $('.mdl-b', ov); if (typeof o.isi === 'string') b.innerHTML = o.isi; else if (o.isi) b.appendChild(o.isi);
    var api = { el: ov, isi: b, tutup: function (v) { if (!ov.parentNode) return; ov.remove(); tumpukan = tumpukan.filter(function (x) { return x !== api; }); if (o.saatTutup) o.saatTutup(v); },
      tombol: function (i) { return $$('.mdl-f .btn', ov)[i]; } };
    (o.tombol || []).forEach(function (t, i) {
      var bt = document.createElement('button'); bt.className = 'btn ' + (t.kelas || (i === o.tombol.length - 1 ? '' : 'ghost')); bt.type = 'button';
      bt.innerHTML = (t.ikon ? ikon(t.ikon) : '') + '<span>' + esc(t.label) + '</span>';
      bt.onclick = function () { if (t.aksi) { var r = t.aksi(api, bt); if (r && r.then) { sibuk(bt, true); r.then(function (x) { sibuk(bt, false); if (x !== false) api.tutup(x); }, function (e) { sibuk(bt, false); if (e) tampilGalat(b, e); }); } else if (r !== false) api.tutup(r); } else api.tutup(); };
      $('.mdl-f', ov).appendChild(bt);
    });
    ov.addEventListener('mousedown', function (e) { if (e.target === ov && !o.wajib) api.tutup(); });
    $('[data-x]', ov).onclick = function () { api.tutup(); };
    document.body.appendChild(ov); tumpukan.push(api);
    var f = $('input:not([type=hidden]):not([readonly]),select,textarea', b); if (f && window.innerWidth > 767) setTimeout(function () { f.focus(); }, 30);
    if (o.saatBuka) o.saatBuka(api);
    return api;
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && tumpukan.length) tumpukan[tumpukan.length - 1].tutup(); });
  function konfirmasi(o) {
    return new Promise(function (ok) {
      var isi = '<p style="margin:0 0 6px">' + esc(o.pesan || '') + '</p>' + (o.input ? '<label class="fld mt"><span>' + esc(o.input.label) + (o.input.wajib ? ' <i>*</i>' : '') + '</span><textarea name="v" rows="3" placeholder="' + esc(o.input.ph || '') + '"></textarea><small class="msg"></small></label>' : '');
      modal({ judul: o.judul || 'Konfirmasi', ikon: o.ikon || (o.bahaya ? 'warning' : 'help'), ukuran: 'kecil', isi: isi, saatTutup: function (v) { ok(v === undefined ? false : v); },
        tombol: [{ label: o.batal || 'Batal', aksi: function () { return false; } },
          { label: o.ok || 'Ya, lanjutkan', kelas: o.bahaya ? 'danger' : '', aksi: function (m) {
            if (!o.input) return true;
            var v = $('textarea', m.isi).value.trim();
            if (o.input.wajib && v.length < (o.input.min || 1)) { $('.msg', m.isi).textContent = 'Wajib diisi' + (o.input.min ? ' (min. ' + o.input.min + ' karakter)' : '') + '.'; return false; }
            return v || true;
          } }] });
    });
  }

  /* ---------------- Form ---------------- */
  function sibuk(btn, on) {
    if (!btn) return;
    if (on) { btn._html = btn.innerHTML; btn.classList.add('busy'); btn.innerHTML = '<span class="spin"></span><span>Memproses…</span>'; }
    else { btn.classList.remove('busy'); if (btn._html) btn.innerHTML = btn._html; }
  }
  function nilaiForm(el) {
    var o = {};
    $$('[name]', el).forEach(function (f) {
      if (f.type === 'checkbox') { if (f.dataset.multi) { o[f.name] = o[f.name] || []; if (f.checked) o[f.name].push(f.value); } else o[f.name] = f.checked; }
      else if (f.type === 'radio') { if (f.checked) o[f.name] = f.value; }
      else if (f.type !== 'file') o[f.name] = f.dataset.angka ? angkaDari(f.value) : f.value.trim();
    });
    return o;
  }
  function angkaDari(v) { return Number(String(v || '').replace(/[^\d]/g, '')) || 0; }
  function bersihGalat(el) { $$('.fld.err', el).forEach(function (f) { f.classList.remove('err'); var m = $('.msg', f); if (m) m.textContent = ''; }); var n = $('.form-galat', el); if (n) n.remove(); }
  function tampilGalat(el, e) {
    bersihGalat(el);
    var pertama = null;
    if (e && e.fields) Object.keys(e.fields).forEach(function (k) {
      var f = $('[name="' + k + '"]', el), w = f && f.closest('.fld');
      if (w) { w.classList.add('err'); var m = $('.msg', w) || w.appendChild(Object.assign(document.createElement('small'), { className: 'msg' })); m.textContent = e.fields[k]; if (!pertama) pertama = f; }
    });
    var n = document.createElement('div'); n.className = 'note err form-galat mt-s'; n.textContent = (e && e.message) || 'Terjadi kesalahan.';
    el.insertBefore(n, el.firstChild);
    if (pertama) pertama.focus(); else n.scrollIntoView({ block: 'nearest' });
  }
  /** Input nominal: format ribuan saat mengetik */
  function pasangNominal(el) {
    $$('input[data-angka]', el).forEach(function (f) {
      var fmt = function () { var n = angkaDari(f.value); f.value = n ? ribuan(n) : ''; };
      f.addEventListener('input', fmt); fmt();
    });
  }
  function fld(label, input, o) {
    o = o || {};
    return '<label class="fld' + (o.full ? ' full' : '') + '"' + (o.id ? ' id="' + o.id + '"' : '') + '><span>' + esc(label) + (o.wajib ? ' <i>*</i>' : '') + '</span>' + input + (o.hint ? '<small class="hint">' + esc(o.hint) + '</small>' : '') + '<small class="msg"></small></label>';
  }
  function opsi(list, pilih, kosong) {
    return (kosong !== undefined ? '<option value="">' + esc(kosong) + '</option>' : '') + list.map(function (x) {
      var v = typeof x === 'object' ? x.v : x, l = typeof x === 'object' ? x.l : x;
      return '<option value="' + esc(v) + '"' + (String(v) === String(pilih == null ? '' : pilih) ? ' selected' : '') + '>' + esc(l) + '</option>';
    }).join('');
  }

  /* ---------------- Tabel (otomatis jadi kartu di HP) ---------------- */
  /** kolom: [{k, l, f(row), kelas, judul:true (judul kartu HP), sembunyiHP}] */
  function tabel(kolom, rows, o) {
    o = o || {};
    if (!rows.length) return '<div class="empty">' + ikon(o.ikonKosong || 'inbox') + (o.kosong || 'Belum ada data.') + '</div>';
    return '<div class="tbl-w"><table class="tbl m-card"><thead><tr>' + kolom.map(function (c) { return '<th class="' + (c.kelas || '') + '">' + esc(c.l) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r, i) {
        return '<tr' + (o.klik ? ' class="klik" data-i="' + i + '"' : ' data-i="' + i + '"') + (r.id ? ' data-id="' + esc(r.id) + '"' : '') + '>' + kolom.map(function (c) {
          var v = c.f ? c.f(r, i) : esc(r[c.k]);
          return '<td data-l="' + esc(c.l) + '" class="' + (c.kelas || '') + (c.judul ? ' m-judul' : '') + (c.sembunyiHP ? ' m-hide' : '') + '">' + (v === '' || v == null ? '<span class="mut">-</span>' : v) + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  function skeleton(jenis) {
    if (jenis === 'dash') return '<div class="sk-wrap"><div class="grid g3"><div class="sk" style="height:180px;grid-column:span 2"></div><div class="sk" style="height:180px"></div></div><div class="sk mt" style="height:84px"></div><div class="grid g2 mt"><div class="sk" style="height:260px"></div><div class="sk" style="height:260px"></div></div></div>';
    return '<div class="sk-wrap card"><div class="sk" style="height:18px;width:40%"></div>' + [1, 2, 3, 4, 5].map(function () { return '<div class="sk mt" style="height:42px"></div>'; }).join('') + '</div>';
  }

  /* ---------------- Grafik SVG ---------------- */
  var WARNA = ['#0F5C3A', '#8BD450', '#F5A623', '#1F8A57', '#0369A1', '#7E22CE', '#C92A32', '#94A3B8'];
  function grafikBatang(data, o) {
    o = o || {};
    var W = 640, H = 230, pl = 46, pb = 26, pt = 10, n = data.length, maks = 1;
    data.forEach(function (d) { maks = Math.max(maks, d.masuk || 0, d.keluar || 0); });
    var p = Math.pow(10, Math.floor(Math.log10(maks))), skala = Math.ceil(maks / p) * p, lebar = (W - pl - 6) / n, bw = Math.min(14, lebar * 0.3);
    var s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Grafik pemasukan dan pengeluaran">';
    for (var g = 0; g <= 4; g++) { var y = pt + (H - pt - pb) * g / 4; s += '<line class="grid-l" x1="' + pl + '" x2="' + W + '" y1="' + y + '" y2="' + y + '"/><text x="' + (pl - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + esc(rpPendek(skala * (1 - g / 4)).replace('Rp ', '')) + '</text>'; }
    data.forEach(function (d, i) {
      var x = pl + lebar * i + lebar / 2, hIn = (H - pt - pb) * (d.masuk || 0) / skala, hOut = (H - pt - pb) * (d.keluar || 0) / skala, sel = o.pilih === i;
      s += '<rect class="' + (sel ? 'b-sel' : 'b-in') + '" x="' + (x - bw - 1) + '" y="' + (H - pb - hIn) + '" width="' + bw + '" height="' + Math.max(hIn, 0) + '" rx="4" data-tip="' + esc(d.label + ' · Masuk ' + rp(d.masuk)) + '"/>';
      s += '<rect class="b-out" x="' + (x + 1) + '" y="' + (H - pb - hOut) + '" width="' + bw + '" height="' + Math.max(hOut, 0) + '" rx="4" data-tip="' + esc(d.label + ' · Keluar ' + rp(d.keluar)) + '"/>';
      s += '<text x="' + x + '" y="' + (H - 8) + '" text-anchor="middle"' + (sel ? ' style="fill:var(--primary);font-weight:700"' : '') + '>' + esc(d.label) + '</text>';
    });
    return s + '</svg>';
  }
  function donut(rows, o) {
    o = o || {};
    var tot = rows.reduce(function (s, r) { return s + (r.nilai || 0); }, 0), R = 52, C = 2 * Math.PI * R, off = 0;
    var s = '<svg viewBox="0 0 140 140"><circle cx="70" cy="70" r="' + R + '" fill="none" stroke="var(--muted-bg)" stroke-width="18"/>';
    if (tot) rows.forEach(function (r, i) {
      var len = C * r.nilai / tot;
      s += '<circle cx="70" cy="70" r="' + R + '" fill="none" stroke="' + (r.warna || WARNA[i % WARNA.length]) + '" stroke-width="18" stroke-dasharray="' + len + ' ' + (C - len) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 70 70)" data-tip="' + esc(r.label + ': ' + (o.fmt ? o.fmt(r.nilai) : r.nilai)) + '"/>';
      off += len;
    });
    s += '<text x="70" y="66" text-anchor="middle" style="font:700 17px var(--f-head);fill:var(--text)">' + esc(o.tengah || '') + '</text><text x="70" y="84" text-anchor="middle" style="font:500 10.5px var(--f-body);fill:var(--muted)">' + esc(o.bawah || '') + '</text></svg>';
    var lg = rows.length ? rows.map(function (r, i) { return '<div><i style="width:10px;height:10px;border-radius:3px;background:' + (r.warna || WARNA[i % WARNA.length]) + '"></i><span class="ell">' + esc(r.label) + '</span><b>' + esc(r.ket != null ? r.ket : (tot ? Math.round(r.nilai / tot * 100) + '%' : '')) + '</b></div>'; }).join('') : '<div class="mut">Belum ada data</div>';
    return '<div class="donut-w">' + s + '<div class="lg">' + lg + '</div></div>';
  }
  // tooltip global untuk elemen [data-tip]
  var tip = null;
  document.addEventListener('mouseover', function (e) {
    var t = e.target.closest && e.target.closest('[data-tip]'); if (!t) { if (tip) tip.classList.remove('on'); return; }
    tip = tip || document.body.appendChild(Object.assign(document.createElement('div'), { className: 'tip' }));
    tip.textContent = t.getAttribute('data-tip'); tip.classList.add('on');
    var r = t.getBoundingClientRect(); tip.style.left = Math.min(window.innerWidth - tip.offsetWidth - 8, Math.max(8, r.left + r.width / 2 - tip.offsetWidth / 2)) + 'px'; tip.style.top = Math.max(8, r.top - 34) + 'px';
  });

  /* ---------------- Berkas: kompres foto di klien ---------------- */
  function bacaBerkas(file, o) {
    o = o || {};
    return new Promise(function (ok, gagal) {
      if (!file) return ok(null);
      var mime = file.type || '', maksMB = o.maksMB || 5;
      if (/^image\/(jpeg|png|webp)$/.test(mime) || /^image\/hei[cf]$/.test(mime)) {
        var img = new Image(), url = URL.createObjectURL(file);
        img.onload = function () {
          var maks = o.maksPx || 1600, sk = Math.min(1, maks / Math.max(img.width, img.height)), c = document.createElement('canvas');
          c.width = Math.round(img.width * sk); c.height = Math.round(img.height * sk);
          var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
          URL.revokeObjectURL(url);
          var keluarMime = o.png && mime === 'image/png' ? 'image/png' : 'image/jpeg', q = 0.82, du = c.toDataURL(keluarMime, q);
          while (du.length * 0.75 > maksMB * 1048576 && q > 0.4) { q -= 0.12; du = c.toDataURL('image/jpeg', q); keluarMime = 'image/jpeg'; }
          ok({ nama: file.name.replace(/\.\w+$/, '') + (keluarMime === 'image/png' ? '.png' : '.jpg'), mime: keluarMime, data: du.split(',')[1], pratinjau: du, ukuran: Math.round(du.length * 0.75) });
        };
        img.onerror = function () { URL.revokeObjectURL(url); gagal(new Error('Gambar tidak dapat dibaca. Gunakan JPG/PNG.')); };
        img.src = url;
      } else if (mime === 'application/pdf') {
        if (file.size > maksMB * 1048576) return gagal(new Error('Ukuran PDF maksimal ' + maksMB + ' MB.'));
        var fr = new FileReader(); fr.onload = function () { ok({ nama: file.name, mime: mime, data: String(fr.result).split(',')[1], pratinjau: '', ukuran: file.size }); }; fr.onerror = function () { gagal(new Error('Berkas gagal dibaca.')); }; fr.readAsDataURL(file);
      } else gagal(new Error('Format berkas harus JPG, PNG, WEBP, atau PDF.'));
    });
  }
  /** Kotak unggah dengan pratinjau. Kembalikan fungsi ambil() → {nama,mime,data}|null */
  function pasangUnggah(el, o) {
    o = o || {};
    var hasil = null, inp = $('input[type=file]', el), lbl = $('.drop-l', el);
    inp.addEventListener('change', function () {
      var f = inp.files[0]; if (!f) return;
      lbl.innerHTML = '<span class="spin" style="display:inline-block;width:16px;height:16px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:putar .7s linear infinite"></span> Memproses…';
      bacaBerkas(f, o).then(function (b) {
        hasil = b;
        lbl.innerHTML = (b.pratinjau ? '<img src="' + b.pratinjau + '" alt="">' : ikon('picture_as_pdf') + '<br>') + '<b>' + esc(b.nama) + '</b><br><small>' + (b.ukuran / 1024 < 1024 ? Math.round(b.ukuran / 1024) + ' KB' : (b.ukuran / 1048576).toFixed(1) + ' MB') + ' · ketuk untuk ganti</small>';
        el.classList.add('on'); var w = el.closest('.fld'); if (w) { w.classList.remove('err'); var m = $('.msg', w); if (m) m.textContent = ''; }
      }, function (e) { hasil = null; inp.value = ''; lbl.innerHTML = ikon('error') + '<br>' + esc(e.message); toast(e.message, 'err'); });
    });
    return function () { return hasil; };
  }
  function kotakUnggah(label, o) {
    o = o || {};
    return '<div class="fld' + (o.full ? ' full' : '') + '"><span>' + esc(label) + (o.wajib ? ' <i>*</i>' : '') + '</span><div class="drop" data-unggah><input type="file" name="' + (o.nama || 'bukti') + '" accept="' + (o.accept || 'image/*,application/pdf') + '"' + (o.kamera ? ' capture="' + o.kamera + '"' : '') + '><div class="drop-l">' + ikon(o.ikon || 'cloud_upload') + '<br><b>' + esc(o.teks || 'Ketuk untuk unggah foto/PDF bukti') + '</b><br><small>' + esc(o.sub || 'JPG, PNG, PDF · maks. 5 MB · foto dikompres otomatis') + '</small></div></div><small class="msg"></small></div>';
  }

  /* ---------------- Buka berkas privat (lewat API ber-RBAC) ---------------- */
  function bukaBerkas(jenis, id) {
    var w = null;
    toast('Membuka berkas…', 'info', 1500);
    return API.panggil('berkas.lihat', { jenis: jenis, id: id }).then(function (r) {
      var b = r.data;
      if (b.besar && b.url) { window.open(b.url, '_blank'); return; }
      var bin = atob(b.data), arr = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      var url = URL.createObjectURL(new Blob([arr], { type: b.mime }));
      if (/^image\//.test(b.mime)) modal({ judul: b.nama, ukuran: 'lebar', isi: '<img src="' + url + '" style="width:100%;border-radius:14px" alt="">', tombol: [{ label: 'Unduh', ikon: 'download', aksi: function () { unduhUrl(url, b.nama); return false; } }] });
      else { w = window.open(url, '_blank'); if (!w) unduhUrl(url, b.nama); }
    }).catch(galat);
  }
  function unduhUrl(url, nama) { var a = document.createElement('a'); a.href = url; a.download = nama || 'berkas'; document.body.appendChild(a); a.click(); a.remove(); }
  function unduhTeks(isi, nama, mime) { unduhUrl(URL.createObjectURL(new Blob([isi], { type: mime || 'text/plain' })), nama); }

  /* ---------------- Ekspor laporan ---------------- */
  function nilaiSel(c, r) {
    var v = r[c.k];
    if (c.tipe === 'tgl') return tgl(v);
    if (c.tipe === 'persen') return (v || 0) + '%';
    if (c.k === 'jenis' && (v === 'masuk' || v === 'keluar')) return v === 'masuk' ? 'Pemasukan' : 'Pengeluaran';
    return v == null ? '' : String(v);
  }
  function eksporXls(lap, namaBerkas) {
    var x = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var head = '<Row ss:StyleID="j"><Cell><Data ss:Type="String">' + x(lap.yayasan) + '</Data></Cell></Row><Row ss:StyleID="j"><Cell><Data ss:Type="String">' + x(lap.judul) + '</Data></Cell></Row>' +
      '<Row><Cell><Data ss:Type="String">Lingkup: ' + x(lap.lingkup) + ' · Dibuat: ' + x(lap.dibuat) + ' WIB</Data></Cell></Row><Row/>' +
      '<Row>' + lap.kolom.map(function (c) { return '<Cell ss:StyleID="h"><Data ss:Type="String">' + x(c.label) + '</Data></Cell>'; }).join('') + '</Row>';
    var body = lap.rows.map(function (r) {
      return '<Row>' + lap.kolom.map(function (c) {
        var angka = c.tipe === 'uang' || c.tipe === 'angka';
        return angka ? '<Cell' + (c.tipe === 'uang' ? ' ss:StyleID="u"' : '') + '><Data ss:Type="Number">' + (Number(r[c.k]) || 0) + '</Data></Cell>' : '<Cell><Data ss:Type="String">' + x(nilaiSel(c, r)) + '</Data></Cell>';
      }).join('') + '</Row>';
    }).join('');
    var xml = '<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">' +
      '<Styles><Style ss:ID="j"><Font ss:Bold="1" ss:Size="13" ss:Color="#0F5C3A"/></Style><Style ss:ID="h"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#0F5C3A" ss:Pattern="Solid"/></Style><Style ss:ID="u"><NumberFormat ss:Format="#,##0"/></Style></Styles>' +
      '<Worksheet ss:Name="Laporan"><Table>' + lap.kolom.map(function (c) { return '<Column ss:Width="' + (c.tipe === 'uang' ? 110 : c.k === 'keterangan' || c.k === 'keperluan' ? 240 : 120) + '"/>'; }).join('') + head + body + '</Table></Worksheet></Workbook>';
    unduhTeks(xml, (namaBerkas || lap.judul).replace(/[^\w\- ]+/g, '').replace(/\s+/g, '_') + '.xls', 'application/vnd.ms-excel');
  }
  function cetakPdf(lap, brand) {
    var w = window.open('', '_blank');
    if (!w) { toast('Izinkan jendela pop-up untuk mencetak PDF.', 'warn'); return; }
    var logo = (brand && brand.logo_url) || new URL('img/logo.png', location.href).href;
    var tot = '';
    if (lap.ringkas && lap.ringkas.masuk !== undefined) tot = '<p class="tot">Total masuk: <b>' + rp(lap.ringkas.masuk) + '</b> · Total keluar: <b>' + rp(lap.ringkas.keluar) + '</b>' + (lap.ringkas.saldo !== undefined ? ' · Selisih: <b>' + rp(lap.ringkas.saldo) + '</b>' : '') + '</p>';
    var html = '<!doctype html><html lang="id"><head><meta charset="utf-8"><title>' + esc(lap.judul) + '</title><style>' +
      '@page{size:A4 ' + (lap.kolom.length > 6 ? 'landscape' : 'portrait') + ';margin:14mm}body{font:11px/1.45 Arial,sans-serif;color:#111}.kop{display:flex;gap:14px;align-items:center;border-bottom:3px double #0F5C3A;padding-bottom:10px;margin-bottom:12px}' +
      '.kop img{width:64px;height:64px;object-fit:contain}.kop h1{font-size:17px;margin:0;color:#0F5C3A}.kop p{margin:2px 0 0;color:#555}h2{font-size:14px;margin:0 0 2px;text-align:center}.sub{text-align:center;color:#555;margin:0 0 10px}' +
      'table{width:100%;border-collapse:collapse}th{background:#0F5C3A;color:#fff;text-align:left;padding:6px;font-size:10.5px}td{padding:5px 6px;border-bottom:1px solid #ddd;vertical-align:top}tr:nth-child(even) td{background:#f6faf8}.n{text-align:right;white-space:nowrap}.tot{margin-top:10px}' +
      '.ttd{margin-top:28px;display:flex;justify-content:flex-end}.ttd div{text-align:center;width:220px}.ttd .g{height:60px}.ft{margin-top:16px;color:#777;font-size:9.5px}</style></head><body>' +
      '<div class="kop"><img src="' + esc(logo) + '"><div><h1>' + esc(lap.yayasan) + '</h1><p>' + esc((brand && brand.alamat) || '') + '</p></div></div>' +
      '<h2>' + esc(lap.judul) + '</h2><p class="sub">Lingkup: ' + esc(lap.lingkup) + '</p><table><thead><tr><th>No</th>' + lap.kolom.map(function (c) { return '<th>' + esc(c.label) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      lap.rows.map(function (r, i) { return '<tr><td>' + (i + 1) + '</td>' + lap.kolom.map(function (c) { return '<td' + (c.tipe === 'uang' || c.tipe === 'angka' ? ' class="n"' : '') + '>' + esc(c.tipe === 'uang' ? rp(r[c.k]) : nilaiSel(c, r)) + '</td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table>' + tot + '<div class="ttd"><div>' + esc(tgl(wib().tgl)) + '<br>Mengetahui,<div class="g"></div>( ................................ )</div></div>' +
      '<p class="ft">Dicetak dari Sistem Manajemen Yayasan · ' + esc(lap.dibuat) + ' WIB · ' + lap.rows.length + ' baris</p><script>window.onload=function(){setTimeout(function(){window.print()},350)}<\/script></body></html>';
    w.document.open(); w.document.write(html); w.document.close();
  }

  /* ---------------- Menu pop ---------------- */
  function menuPop(anchor, item) {
    $$('.menu-pop').forEach(function (m) { m.remove(); });
    var m = document.createElement('div'); m.className = 'menu-pop';
    item.forEach(function (it) {
      if (!it) return;
      var b = document.createElement('button'); b.innerHTML = ikon(it.ikon || 'chevron_right') + '<span>' + esc(it.label) + '</span>'; if (it.bahaya) b.style.color = 'var(--danger)';
      b.onclick = function () { m.remove(); it.aksi(); }; m.appendChild(b);
    });
    document.body.appendChild(m);
    var r = anchor.getBoundingClientRect();
    m.style.top = Math.min(window.innerHeight - m.offsetHeight - 8, r.bottom + 6) + 'px';
    m.style.left = Math.max(8, Math.min(window.innerWidth - m.offsetWidth - 8, r.right - m.offsetWidth)) + 'px';
    setTimeout(function () { document.addEventListener('click', function tutup(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('click', tutup); } }); }, 0);
  }
  function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms || 250); }; }
  function salin(teks) {
    (navigator.clipboard ? navigator.clipboard.writeText(teks) : Promise.reject()).then(function () { toast('Disalin.'); }, function () {
      var t = document.createElement('textarea'); t.value = teks; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); toast('Disalin.'); } catch (e) { } t.remove();
    });
  }

  /* ---------------- Tombol mata (tampilkan/sembunyikan sandi) ----------------
   * Otomatis untuk SEMUA input[type=password] (sekarang & yang dibuat kemudian, mis. di modal).
   * Kolom yang sudah punya tombol .eye sendiri (halaman masuk) dilewati. */
  function mataSandi(root) {
    $$('input[type="password"]:not([data-mata])', root || document).forEach(function (i) {
      i.setAttribute('data-mata', '1');
      if (i.parentNode.querySelector(':scope > .eye')) return;
      var w = document.createElement('span'); w.className = 'sandi-wrap';
      i.parentNode.insertBefore(w, i); w.appendChild(i);
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'eye'; b.setAttribute('aria-label', 'Tampilkan sandi'); b.title = 'Tampilkan sandi'; b.innerHTML = ikon('visibility');
      w.appendChild(b);
    });
  }
  document.addEventListener('mousedown', function (e) { if (e.target.closest('.sandi-wrap .eye')) e.preventDefault(); });   // fokus tetap di kolom
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.sandi-wrap .eye'); if (!b) return;
    var i = b.parentNode.querySelector('input'), lihat = i.type === 'password';
    i.type = lihat ? 'text' : 'password';
    b.innerHTML = ikon(lihat ? 'visibility_off' : 'visibility');
    b.setAttribute('aria-label', lihat ? 'Sembunyikan sandi' : 'Tampilkan sandi'); b.title = b.getAttribute('aria-label');
  });
  if (window.MutationObserver) {
    var _mo = new MutationObserver(function (ms) { for (var k = 0; k < ms.length; k++) if (ms[k].addedNodes.length) { mataSandi(); return; } });
    _mo.observe(document.documentElement, { childList: true, subtree: true });
  }

  window.UI = { $: $, $$: $$, esc: esc, rp: rp, rpPendek: rpPendek, ribuan: ribuan, tgl: tgl, tglHari: tglHari, bulanIndo: bulanIndo, relatif: relatif, wib: wib, inisial: inisial, sapaan: sapaan,
    BULAN: BULAN, BLN: BLN, HARI: HARI, st: st, ikon: ikon, toast: toast, galat: galat, modal: modal, konfirmasi: konfirmasi, sibuk: sibuk, nilaiForm: nilaiForm, angkaDari: angkaDari,
    tampilGalat: tampilGalat, bersihGalat: bersihGalat, pasangNominal: pasangNominal, fld: fld, opsi: opsi, tabel: tabel, skeleton: skeleton, grafikBatang: grafikBatang, donut: donut, WARNA: WARNA,
    bacaBerkas: bacaBerkas, pasangUnggah: pasangUnggah, kotakUnggah: kotakUnggah, bukaBerkas: bukaBerkas, unduhTeks: unduhTeks, unduhUrl: unduhUrl, eksporXls: eksporXls, cetakPdf: cetakPdf,
    menuPop: menuPop, debounce: debounce, salin: salin };
})();
