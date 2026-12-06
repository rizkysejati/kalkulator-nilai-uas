/*
 * Konfigurasi cloud (opsional).
 * Kosongkan kedua nilai ini kalau tidak mau memakai akun: aplikasi tetap jalan penuh
 * dengan data di perangkat, dan tombol "Masuk" tidak akan muncul.
 *
 * Cara mengisi: Supabase > Project Settings > API
 *   supabaseUrl     = "Project URL"
 *   supabaseAnonKey = kunci "anon public"
 *
 * Kunci anon memang dirancang tampil di kode web. Keamanan datamu dijaga oleh aturan
 * Row Level Security di supabase.sql. JANGAN PERNAH menaruh kunci "service_role" di sini.
 */
window.NU = window.NU || {};
window.NU.config = {
  supabaseUrl: '',
  supabaseAnonKey: ''
};
