/* SALINAN OTOMATIS dari backend/Skema.gs oleh build.ps1 - JANGAN DIUBAH DI SINI. */
/* =====================================================================
 * Skema.gs — Skema database (satu sumber kebenaran). Identik dengan
 * frontend/js/skema.js (disalin build.ps1) untuk mode demo peramban.
 * Menambah kolom baru: tambahkan di AKHIR daftar, lalu jalankan migrasiSkema().
 * ===================================================================== */
/* ---------------- Skema database ---------------- */
var SKEMA = {
  Pengaturan: ['id', 'nilai', 'keterangan'],
  Lembaga: ['id', 'nama', 'singkatan', 'jenjang', 'kepala', 'alamat', 'telepon', 'email', 'folder_id', 'aktif', 'dibuat'],
  Pengguna: ['id', 'nama', 'email', 'wa', 'peran', 'id_lembaga', 'id_guru', 'status', 'pass_hash', 'pass_salt', 'wajib_ganti', 'foto', 'login_terakhir', 'sesi_mulai', 'dibuat', 'niy'],
  Guru: ['id', 'nip', 'nama', 'jk', 'id_lembaga', 'jabatan', 'mapel', 'tgl_mulai', 'status', 'email', 'wa', 'alamat', 'pendidikan', 'foto', 'dibuat', 'niy'],
  SK_Pengangkatan: ['id', 'no_surat', 'kode_verifikasi', 'id_guru', 'id_lembaga', 'jabatan', 'tgl_berlaku', 'tgl_berakhir', 'status', 'link_pdf', 'isian', 'data_isian', 'catatan', 'percobaan', 'dibuat_oleh', 'dibuat', 'terbit'],
  Surat_Mengajar: ['id', 'no_surat', 'kode_verifikasi', 'id_guru', 'id_lembaga', 'tahun_ajaran', 'jabatan', 'mapel', 'kelas', 'jam_per_minggu', 'tgl_berlaku', 'tgl_berakhir', 'status', 'link_pdf', 'isian', 'data_isian', 'catatan', 'percobaan', 'dibuat_oleh', 'dibuat', 'terbit'],
  Keuangan_Lembaga: ['id', 'id_lembaga', 'tanggal', 'jenis', 'kategori', 'nominal', 'keterangan', 'link_bukti', 'status', 'catatan_audit', 'ref_mutasi', 'dibuat_oleh', 'diaudit_oleh', 'diaudit', 'dibuat'],
  Keuangan_Yayasan: ['id', 'tanggal', 'jenis', 'kategori', 'nominal', 'keterangan', 'link_bukti', 'asal_lembaga', 'ref_mutasi', 'status', 'dibuat_oleh', 'dibuat'],
  Mutasi_Dana: ['id', 'tanggal', 'arah', 'id_lembaga', 'nominal', 'keperluan', 'link_bukti', 'dicatat_oleh', 'status', 'catatan', 'dibuat'],
  Absensi: ['id', 'id_guru', 'id_lembaga', 'tanggal', 'jam_masuk', 'jam_pulang', 'status', 'terlambat', 'keterangan', 'lat', 'lng', 'jarak', 'akurasi', 'lat_pulang', 'lng_pulang', 'jarak_pulang', 'foto', 'dicatat_oleh', 'dibuat'],
  Lokasi_Lembaga: ['id', 'id_lembaga', 'nama_titik', 'latitude', 'longitude', 'radius_m', 'aktif'],
  Nomor_Surat: ['id', 'tahun', 'urut'],
  Notifikasi: ['id', 'id_pengguna', 'judul', 'pesan', 'tipe', 'link', 'dibaca', 'waktu'],
  Log_Aktivitas: ['id', 'waktu', 'id_pengguna', 'nama', 'peran', 'aksi', 'entitas', 'detail', 'id_lembaga'],
  AntrianNotif: ['id', 'kanal', 'tujuan', 'nama_penerima', 'subjek', 'pesan', 'event', 'ref_id', 'blast_id', 'status', 'percobaan', 'respon', 'dibuat', 'dikirim'],
  BlastWA: ['id', 'judul', 'pesan', 'sasaran', 'total', 'terkirim', 'gagal', 'ukuran_batch', 'jeda', 'status', 'dibuat_oleh', 'tanggal', 'selesai'],
  CRM_Kontak: ['id', 'nama', 'email', 'wa', 'segmen', 'sumber', 'ref_id', 'id_lembaga', 'tag', 'tag_gabung', 'status_wa', 'cek_wa', 'email_valid', 'opt_out', 'catatan', 'jumlah_pesan', 'terakhir_dihubungi', 'info', 'dibuat', 'diperbarui'],
  CRM_Interaksi: ['id', 'id_kontak', 'kanal', 'arah', 'ringkasan', 'ref_id', 'oleh', 'tanggal']
};
var KOLOM_ANGKA = { nominal: 1, lat: 1, lng: 1, jarak: 1, akurasi: 1, lat_pulang: 1, lng_pulang: 1, jarak_pulang: 1, latitude: 1, longitude: 1, radius_m: 1,
  tahun: 1, urut: 1, percobaan: 1, total: 1, terkirim: 1, gagal: 1, ukuran_batch: 1, jumlah_pesan: 1 };
