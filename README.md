# Kalkulator Nilai UAS

Web statis (HTML, CSS, JavaScript murni, tanpa build) untuk menghitung nilai UAS minimal yang dibutuhkan agar mencapai target nilai akhir, lalu memprediksi IPS dari semua mata kuliah.

## Struktur

```
index.html          # kerangka halaman (3 tampilan: Kalkulator, Mata kuliah, IPS)
style.css           # seluruh tampilan, tema terang/gelap, gaya cetak
js/
  util.js           # fungsi bantu (format angka, pembuat elemen)
  calc.js           # hitungan murni: evaluasi nilai, IPS, prioritas (bisa diuji di Node)
  store.js          # data, localStorage, migrasi dari versi 1.x
  view-kalkulator.js# tampilan kalkulator satu mata kuliah
  view-matkul.js    # dashboard semua mata kuliah
  view-ips.js       # prediksi IPS dan prioritas
  export.js         # ekspor ringkasan IPS ke PNG
  app.js            # navigasi, tema, inisialisasi (dimuat terakhir)
```

Urutan `<script>` di `index.html` penting: `util`, `calc`, `store`, lalu tampilan, `export`, `app`.

## Jalankan lokal

Buka `index.html` di browser, atau pakai ekstensi Live Server di VS Code.

## Uji hitungan (opsional)

```bash
node -e "const C=require('./js/calc.js'); console.log(Object.keys(C))"
```

## Deploy ke Vercel

1. Push folder ini ke GitHub.
2. Di Vercel: Add New Project, pilih repo ini.
3. Framework Preset: **Other**. Build Command dan Output Directory dibiarkan kosong.
4. Deploy.

## Riwayat versi

- **1.0** Hitung UAS minimal untuk target A sampai D, skala nilai bisa diatur.
- **1.1** Tabel skenario, slider simulasi, template bobot, simpan otomatis, mode gelap.
- **2.0** (sekarang) Banyak mata kuliah, dashboard, prediksi IPS dari SKS, prioritas mata kuliah, syarat minimal per komponen, mode kehadiran, pembulatan nilai, poin huruf yang bisa diatur, ekspor PNG dan cetak PDF. Data dari versi 1.x dimigrasikan otomatis.
- **2.5** (rencana) Login dan sinkronisasi database.
- **3.0** (rencana) Saran belajar dengan AI.
