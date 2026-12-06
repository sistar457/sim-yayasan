/* =====================================================================
 * config.js — SATU-SATUNYA konfigurasi frontend.
 * Isi GAS_API_URL dengan URL Web App (berakhiran /exec) setelah Deploy.
 * URL /exec bukan rahasia; keamanan dijaga token sesi + cek peran di server.
 * JANGAN menaruh token, sandi, atau API key apa pun di berkas ini.
 * ===================================================================== */
window.APP_CONFIG = {
  GAS_API_URL: 'https://script.google.com/macros/s/GANTI_DENGAN_ID_DEPLOYMENT/exec',
  // 'auto' = mode demo (data contoh di peramban) selama GAS_API_URL belum diisi.
  // true = paksa demo, false = selalu pakai server GAS.
  DEMO: 'auto'
};
