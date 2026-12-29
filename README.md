<p align="center"><img src="assets/logo.svg" alt="Logo Kalkulator Nilai UAS" width="96"></p>

# Kalkulator Nilai UAS

Web statis (HTML, CSS, JavaScript murni, tanpa build) untuk menghitung nilai UAS minimal yang dibutuhkan agar mencapai target nilai akhir, lalu memprediksi IPS dari semua mata kuliah. Akun dan sinkronisasi cloud bersifat opsional.

## Struktur

```
index.html           # kerangka halaman (Kalkulator, Mata kuliah, IPS, link bagikan, dialog akun)
style.css            # seluruh tampilan, tema terang/gelap, gaya cetak
supabase.sql         # skema database + aturan keamanan (dijalankan sekali di Supabase)
js/
  util.js            # fungsi bantu (format angka, pembuat elemen, canon)
  calc.js            # hitungan murni: evaluasi nilai, IPS, prioritas (bisa diuji di Node)
  store.js           # data, localStorage, migrasi dari versi 1.x, ekspor/impor data
  view-kalkulator.js # tampilan kalkulator satu mata kuliah
  view-matkul.js     # dashboard semua mata kuliah
  view-ips.js        # prediksi IPS dan prioritas
  view-share.js      # tampilan baca-saja untuk link bagikan
  export.js          # ekspor ringkasan IPS ke PNG
  config.js          # URL dan kunci Supabase (kosong = fitur akun mati)
  cloud.js           # akun, sinkronisasi, link bagikan
  app.js             # navigasi, tema, inisialisasi (dimuat terakhir)
```

Urutan `<script>` di `index.html` penting. Jangan diubah.

## Jalankan lokal

Buka `index.html` di browser, atau pakai ekstensi Live Server di VS Code. Tanpa isi `js/config.js`, aplikasi berjalan penuh dengan data di perangkat.

## Deploy ke Vercel

1. Push folder ini ke GitHub.
2. Di Vercel: Add New Project, pilih repo ini.
3. Framework Preset: **Other**. Build Command dan Output Directory dibiarkan kosong.
4. Deploy.

## Mengaktifkan akun dan sinkronisasi (Supabase, gratis)

1. Buat akun di https://supabase.com, lalu **New project** (catat password database, simpan baik-baik).
2. Buka **SQL Editor > New query**, tempel seluruh isi `supabase.sql`, klik **Run**.
3. Buka **Authentication > Providers > Email**. Untuk memudahkan, matikan **Confirm email** (kalau dibiarkan menyala, pendaftar harus klik link di emailnya dulu).
4. Buka **Authentication > URL Configuration**, isi **Site URL** dengan alamat Vercel-mu.
5. Buka **Project Settings > API**. Salin **Project URL** dan kunci **anon public**.
6. Isi keduanya di `js/config.js`, lalu `git add .`, `git commit`, `git push`. Vercel akan deploy ulang.

Penting:
- Pakai kunci **anon public** saja. **Jangan** pernah menaruh kunci `service_role` di kode.
- Keamanan data dijaga aturan Row Level Security di `supabase.sql`: tiap akun hanya bisa membaca dan mengubah datanya sendiri.
- Proyek Supabase gratis otomatis dijeda kalau tidak dipakai sekitar satu minggu. Buka dashboard-nya lalu klik **Restore** kalau itu terjadi.
- Link bagikan hanya bisa dibuka lewat fungsi `get_share` berdasarkan id acak. Tabel `shares` tidak bisa dilihat publik. Pemilik bisa mencabut semua link dari dialog Akun.

## Cara kerja sinkronisasi

Perubahan data disimpan otomatis ke cloud sekitar 1,5 detik setelah berhenti mengetik. Saat masuk dari perangkat lain:
- cloud kosong: data perangkat dikirim ke cloud
- perangkat masih berisi data contoh, atau tidak berubah sejak sinkron terakhir: data cloud diambil
- cloud tidak berubah sejak sinkron terakhir: data perangkat dikirim
- keduanya berubah: kamu diminta memilih yang dipakai

## Uji hitungan (opsional)

```bash
node -e "const C=require('./js/calc.js'); console.log(Object.keys(C))"
```

## Riwayat versi

- **1.0** Hitung UAS minimal untuk target A sampai D, skala nilai bisa diatur.
- **1.1** Tabel skenario, slider simulasi, template bobot, simpan otomatis, mode gelap.
- **2.0** Banyak mata kuliah, dashboard, prediksi IPS dari SKS, prioritas, syarat minimal, mode kehadiran, pembulatan, poin huruf, ekspor PNG dan cetak PDF.
- **2.5** (sekarang) Login, sinkronisasi cloud antar perangkat, link bagikan baca-saja, watermark.
- **2.6**: tampilan dipisah jadi 5 halaman (Kalkulator, Skenario, Mata kuliah, IPS, Pengaturan); di HP menu pindah ke bawah; tombol mata di kata sandi; pesan galat sinkron/link lebih jelas (mis. "Tabel belum dibuat" atau "Izin akses belum diberikan"); animasi halus dan polesan lain.
- **3.0**: tombol "Minta saran AI" di halaman IPS (saran belajar dari Gemini). Lewat fungsi server `api/saran.js`; kunci API disimpan di environment variable Vercel, bukan di kode.
- **3.1**: AI jadi halaman sendiri (menu "AI"): saran cepat + obrolan bebas soal nilai dan belajar (`api/chat.js`), tombol "Tanya AI soal matkul ini" di Kalkulator, obrolan tersimpan di perangkat.
- **4.0**: banyak semester + IPK kumulatif + grafik IPS per semester; tanggal UAS per mata kuliah dengan banner pengingat, urutan belajar, dan ekspor kalender (.ics, pengingat H-7/H-3/H-1); isi komponen nilai dari foto/PDF silabus lewat AI (`api/silabus.js`); logo dan ikon baru (`assets/`).
- **3.0** (rencana) Saran belajar dengan AI.

---
Dibuat oleh Rizky Dwi Karunia Sejati. [GitHub](https://github.com/rizkysejati/) · [Instagram](https://www.instagram.com/iky.ikyy_/)


## Saran AI (v3.0)

1. Buat kunci gratis di https://aistudio.google.com/apikey.
2. Vercel: Project > Settings > Environment Variables > tambah `GEMINI_API_KEY` = kunci itu (centang Production, Preview, Development).
3. Opsional: `GEMINI_MODEL` untuk memaksa nama model tertentu. Tanpa ini, fungsi mencoba beberapa model Flash berurutan.
4. Deploy ulang (Deployments > titik tiga > Redeploy) agar variabel terbaca.

Kunci tidak pernah dikirim ke browser. Fitur ini hanya jalan di versi online (Vercel); di file lokal akan muncul pesan penjelasan. Ada jeda 20 detik di tombol dan batas 8 permintaan per 10 menit per alamat IP.


## Logo dan ikon

Semua ada di folder `assets/`: `logo.svg`, `favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, dan `og-image.png` (1200x630, pratinjau saat link dibagikan).
Untuk gambar pratinjau repo di GitHub: Settings > General > Social preview > Upload `assets/og-image.png`.

## Catatan data

Data disimpan per semester. Data lama (v1 sampai v3) otomatis dipindah menjadi "Semester 1". Isi `js/config.js` milikmu tidak diubah oleh pembaruan ini.
